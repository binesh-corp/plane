# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

"""Module hierarchy: levels, placement rules, hidden levels and the plan gate."""

# Python imports
from importlib import import_module

# Third party imports
import pytest
from rest_framework import serializers

# Django imports
from django.apps import apps
from django.db import IntegrityError, transaction
from django.utils import timezone

# Module imports
from plane.billing.models import FeatureFlag, Plan, PlanFeatureFlag
from plane.billing.services.entitlements import (
    FEATURE_NOT_IN_PLAN_CODE,
    MODULE_HIERARCHY_FLAG_CODE,
    module_hierarchy_rejection,
)
from plane.db.models import Module, Project
from plane.utils.module_hierarchy import (
    default_level,
    effective_parent_id,
    enabled_levels,
    validate_module_placement,
)


def _project(workspace, name="Tree", identifier="TRE", **levels):
    return Project.objects.create(name=name, identifier=identifier, workspace=workspace, **levels)


@pytest.fixture
def project(workspace_factory):
    return _project(
        workspace_factory(name="tree"),
        module_epic_enabled=True,
        module_story_enabled=True,
        module_feature_enabled=True,
    )


def _module(project, name, level="feature", parent=None, **extra):
    return Module.objects.create(name=name, project=project, level=level, parent=parent, **extra)


def _errors(**kwargs):
    with pytest.raises(serializers.ValidationError) as error:
        validate_module_placement(**kwargs)
    return error.value.detail


@pytest.mark.django_db
def test_defaults_keep_todays_behaviour(workspace_factory):
    project = _project(workspace_factory(name="plain"))
    module = Module.objects.create(name="old", project=project)

    assert enabled_levels(project) == ("feature",)
    assert default_level(project) == "feature"
    assert module.level == "feature"
    assert module.parent_id is None


@pytest.mark.django_db
def test_at_least_one_level_stays_on(workspace_factory):
    with pytest.raises(IntegrityError), transaction.atomic():
        _project(workspace_factory(name="none"), module_feature_enabled=False)


@pytest.mark.django_db
def test_parent_must_be_a_higher_level_and_levels_may_be_skipped(project):
    epic = _module(project, "epic", "epic")
    story = _module(project, "story", "story")
    feature = _module(project, "feature")

    validate_module_placement(project=project, level="story", parent=epic)
    validate_module_placement(project=project, level="feature", parent=epic)
    validate_module_placement(project=project, level="feature", parent=story)
    validate_module_placement(project=project, level="feature", parent=None)

    assert "parent" in _errors(project=project, level="story", parent=story)
    assert "parent" in _errors(project=project, level="story", parent=feature)
    assert "parent" in _errors(project=project, level="epic", parent=epic, module=epic)


@pytest.mark.django_db
def test_parent_must_be_a_live_module_of_the_same_project(project, workspace_factory):
    other = _project(workspace_factory(name="other"), name="Other", identifier="OTH", module_epic_enabled=True)
    foreign = _module(other, "foreign", "epic")
    archived = _module(project, "archived", "epic", archived_at=timezone.now())
    deleted = _module(project, "deleted", "epic")
    Module.all_objects.filter(pk=deleted.pk).update(deleted_at=timezone.now())
    deleted.refresh_from_db(from_queryset=Module.all_objects.all())

    for parent in (foreign, archived, deleted):
        assert "parent" in _errors(project=project, level="feature", parent=parent)


@pytest.mark.django_db
def test_new_placement_needs_enabled_levels(project):
    epic = _module(project, "epic", "epic")
    story = _module(project, "story", "story", parent=epic)
    project.module_story_enabled = False
    project.save()

    assert "level" in _errors(project=project, level="story", parent=None)
    assert "parent" in _errors(project=project, level="feature", parent=story)


@pytest.mark.django_db
def test_untouched_placement_is_not_revalidated(project):
    epic = _module(project, "epic", "epic")
    story = _module(project, "story", "story", parent=epic)
    feature = _module(project, "feature", parent=story)
    project.module_story_enabled = False
    project.save()

    # renaming either module sends the same level and parent back
    validate_module_placement(project=project, level="feature", parent=story, module=feature)
    validate_module_placement(project=project, level="story", parent=epic, module=story)
    # leaving a parent is always possible
    validate_module_placement(project=project, level="story", parent=None, module=story)


@pytest.mark.django_db
def test_a_hidden_module_may_move_to_an_enabled_level(project):
    epic = _module(project, "epic", "epic")
    story = _module(project, "story", "story", parent=epic)
    project.module_story_enabled = False
    project.save()

    validate_module_placement(project=project, level="feature", parent=epic, module=story)


@pytest.mark.django_db
def test_changing_level_keeps_parent_and_children_consistent(project):
    epic = _module(project, "epic", "epic")
    story = _module(project, "story", "story", parent=epic)
    child = _module(project, "child", parent=story)

    assert "level" in _errors(project=project, level="epic", parent=epic, module=story)
    detail = _errors(project=project, level="feature", parent=epic, module=story)
    assert str(child.id) in str(detail["level"])


@pytest.mark.django_db
def test_hidden_levels_are_skipped_and_come_back(project):
    epic = _module(project, "epic", "epic")
    story = _module(project, "story", "story", parent=epic)
    feature = _module(project, "feature", parent=story)
    nodes = {module.id: module for module in Module.objects.filter(project=project)}

    assert effective_parent_id(feature.id, nodes, ("epic", "story", "feature")) == story.id
    assert effective_parent_id(feature.id, nodes, ("epic", "feature")) == epic.id
    assert effective_parent_id(feature.id, nodes, ("feature",)) is None

    # an archived ancestor is skipped the same way, and nothing was rewritten
    nodes[story.id].archived_at = timezone.now()
    assert effective_parent_id(feature.id, nodes, ("epic", "story", "feature")) == epic.id
    assert Module.objects.get(pk=feature.pk).parent_id == story.pk


def _flag(is_active):
    FeatureFlag.objects.update_or_create(
        code=MODULE_HIERARCHY_FLAG_CODE, defaults={"name": "hierarchy", "is_active": is_active}
    )


@pytest.mark.django_db
def test_gate_refuses_only_an_active_flag_without_a_grant(workspace_factory):
    workspace = workspace_factory(name="gated")

    assert module_hierarchy_rejection(workspace) is None
    _flag(False)
    assert module_hierarchy_rejection(workspace) is None
    _flag(True)
    assert module_hierarchy_rejection(workspace)["code"] == FEATURE_NOT_IN_PLAN_CODE


@pytest.mark.django_db
def test_flag_migration_grants_every_plan_and_ships_inactive():
    plan = Plan.objects.create(code="any", name="any")
    migration = import_module("plane.billing.migrations.0017_register_module_hierarchy_flag")

    migration.register_flag(apps, None)

    flag = FeatureFlag.objects.get(code=MODULE_HIERARCHY_FLAG_CODE)
    assert flag.is_active is False
    assert flag.limit_type == "boolean"
    assert PlanFeatureFlag.objects.get(plan=plan, feature_flag=flag).is_enabled is True
