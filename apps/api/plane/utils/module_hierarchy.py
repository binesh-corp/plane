# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

"""Rules of the module tree: Epic > Story > Feature > work items.

The order of the levels is written here only. A project switches levels on and
off; switching one off rewrites nothing, readers skip it with
``effective_parent_id`` so that switching it back on restores the tree.
"""

# Python imports
from contextlib import contextmanager

# Django imports
from django.db import connection, transaction

# Third party imports
from rest_framework import serializers
from rest_framework.exceptions import PermissionDenied

# Module imports
from plane.billing.services.entitlements import module_hierarchy_rejection
from plane.db.models import Issue, Module, ModuleLevel, Project

# Highest first. A parent must sit strictly earlier than its child, which also rules out cycles.
LEVEL_ORDER = (ModuleLevel.EPIC.value, ModuleLevel.STORY.value, ModuleLevel.FEATURE.value)
LEVEL_RANK = {level: rank for rank, level in enumerate(LEVEL_ORDER)}
# What every project starts with, and what stays reachable without the plan.
DEFAULT_PROJECT_LEVELS = {
    "module_epic_enabled": False,
    "module_story_enabled": False,
    "module_feature_enabled": True,
}


def enabled_levels(project) -> tuple:
    """The levels the project has switched on, highest first."""
    return tuple(level for level in LEVEL_ORDER if getattr(project, f"module_{level}_enabled"))


def default_level(project) -> str:
    """The level a new module gets when none is named: the lowest one switched on."""
    return enabled_levels(project)[-1]


def validate_module_placement(*, project, level, parent, module=None, levels=None) -> None:
    """Refuse a level and parent that would break the tree.

    Pass ``module`` when editing: only what actually changes is checked, so a
    module under a hidden or archived parent can still be renamed.
    """
    level_changed = module is None or level != module.level
    parent_changed = module is None or (parent.pk if parent else None) != module.parent_id
    if not level_changed and not parent_changed:
        return

    enabled = enabled_levels(project) if levels is None else levels
    # Detaching is always possible, even for a module whose own level is hidden.
    if (level_changed or parent is not None) and level not in enabled:
        raise serializers.ValidationError({"level": "This level is switched off in the project."})

    if parent is not None:
        if module is not None and parent.pk == module.pk:
            raise serializers.ValidationError({"parent": "A module cannot be its own parent."})
        if parent_changed:
            if parent.project_id != project.pk or parent.deleted_at or parent.archived_at:
                raise serializers.ValidationError({"parent": "The parent must be an active module of this project."})
            if parent.level not in enabled:
                raise serializers.ValidationError({"parent": "The parent's level is switched off in the project."})
        if LEVEL_RANK[parent.level] >= LEVEL_RANK[level]:
            key = "parent" if parent_changed else "level"
            raise serializers.ValidationError({key: "The parent must be of a higher level than the module."})

    if level_changed and module is not None:
        blocking = [
            str(child_id)
            for child_id, child_level in Module.objects.filter(parent_id=module.pk).values_list("id", "level")
            if LEVEL_RANK[child_level] <= LEVEL_RANK[level]
        ]
        if blocking:
            raise serializers.ValidationError({"level": ["Child modules must stay below this level.", *blocking]})


def effective_parent_id(module_id, modules, levels):
    """The closest ancestor that is visible: its level is on and it is not archived.

    ``modules`` maps id to anything carrying ``level``, ``parent_id`` and
    ``archived_at``; a parent missing from it (deleted) ends the walk.
    """
    seen = {module_id}
    parent_id = modules[module_id].parent_id
    while parent_id in modules and parent_id not in seen:
        parent = modules[parent_id]
        if parent.level in levels and not parent.archived_at:
            return parent_id
        seen.add(parent_id)
        parent_id = parent.parent_id
    return None


@contextmanager
def module_tree_lock(project_id):
    """Serialise writes to one project's tree, so two edits cannot together break the order."""
    with transaction.atomic():
        with connection.cursor() as cursor:
            cursor.execute("SELECT pg_advisory_xact_lock(hashtext(%s))", [f"module_tree:{project_id}"])
        yield


def clean_module_hierarchy(project, data, module=None) -> None:
    """Gate and validate the ``level`` and ``parent`` of a module being written; fills in a new module's level.

    Without the plan only the flat default is writable: new Feature modules and
    detaching. The project's switches are ignored then, so nothing disappears.
    """
    if module is not None:
        if "level" not in data and "parent" not in data:
            return
        module.refresh_from_db(fields=["level", "parent"])

    rejection = module_hierarchy_rejection(project.workspace)
    level = data.get("level") or (module.level if module else None)
    if level is None:
        level = default_level(project) if rejection is None else ModuleLevel.FEATURE.value
    parent = data["parent"] if "parent" in data else (module.parent if module else None)

    if rejection is not None:
        new_level = (module is None or level != module.level) and level != ModuleLevel.FEATURE.value
        new_parent = parent is not None and (module is None or parent.pk != module.parent_id)
        if new_level or new_parent:
            raise PermissionDenied(rejection)

    validate_module_placement(
        project=project,
        level=level,
        parent=parent,
        module=module,
        levels=None if rejection is None else LEVEL_ORDER,
    )
    if module is None:
        data["level"] = level


def clean_project_levels(workspace, data, project=None) -> None:
    """Keep one level switched on, and gate any switch away from the default."""
    current = {name: getattr(project, name) if project else default for name, default in DEFAULT_PROJECT_LEVELS.items()}
    if not any(data.get(name, value) for name, value in current.items()):
        raise serializers.ValidationError({"module_levels": "At least one module level must stay switched on."})

    leaving_default = any(
        name in data and data[name] != current[name] and data[name] != default
        for name, default in DEFAULT_PROJECT_LEVELS.items()
    )
    if leaving_default:
        rejection = module_hierarchy_rejection(workspace)
        if rejection is not None:
            raise PermissionDenied(rejection)


def save_in_tree(serializer, project_id) -> None:
    """Save a validated module, checking its place once more while the tree is locked."""
    with module_tree_lock(project_id):
        data = serializer.validated_data
        if data.get("parent"):
            data["parent"].refresh_from_db()
        module = serializer.instance
        project = module.project if module else Project.objects.get(pk=project_id)
        clean_module_hierarchy(project, data, module=module)
        serializer.save()


def move_children_up(module) -> None:
    """Before a module is deleted, hand its children to its own parent."""
    Module.objects.filter(parent_id=module.pk).update(parent_id=module.parent_id)


def level_summary(project_id) -> dict:
    """Per level, what switching it off would hide: its modules, their children and their work items."""
    live = Module.objects.filter(project_id=project_id, archived_at__isnull=True)
    return {
        level: {
            "modules": live.filter(level=level).count(),
            "child_modules": live.filter(parent__level=level, parent__in=live).count(),
            "work_items": Issue.issue_objects.filter(
                issue_module__module__in=live.filter(level=level), issue_module__deleted_at__isnull=True
            )
            .distinct()
            .count(),
        }
        for level in LEVEL_ORDER
    }
