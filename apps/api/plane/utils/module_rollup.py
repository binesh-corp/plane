# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

"""What a module of the tree holds, its descendants and inheriting sub-work items included.

Every rolled-up number, chart and list reads ``module_scope`` so that they agree.
The stored tree is walked as it is: hidden and archived modules still count.
"""

# Django imports
from django.db import connection

# Module imports
from plane.db.models import Issue, Module, ModuleIssue, Project
from plane.utils.estimate_rollup import parents_among

STATE_GROUPS = ("backlog", "unstarted", "started", "completed", "cancelled")

# A work item belongs to the modules it is linked to; one without any link of its
# own inherits its parent's. UNION (not UNION ALL) also stops on a parent loop.
_SCOPE_SQL = """
WITH RECURSIVE tree(root_id, module_id) AS (
    SELECT id, id FROM {modules}
    WHERE project_id = %(project)s AND deleted_at IS NULL AND id = ANY(%(roots)s::uuid[])
    UNION
    SELECT tree.root_id, child.id FROM {modules} child
    JOIN tree ON child.parent_id = tree.module_id
    WHERE child.project_id = %(project)s AND child.deleted_at IS NULL
),
scope(root_id, issue_id) AS (
    SELECT tree.root_id, link.issue_id FROM tree
    JOIN {links} link ON link.module_id = tree.module_id AND link.deleted_at IS NULL
    UNION
    SELECT scope.root_id, child.id FROM {issues} child
    JOIN scope ON child.parent_id = scope.issue_id
    WHERE child.project_id = %(project)s AND child.deleted_at IS NULL
      AND NOT EXISTS (
          SELECT 1 FROM {links} own
          JOIN {modules} target ON target.id = own.module_id AND target.deleted_at IS NULL
          WHERE own.issue_id = child.id AND own.deleted_at IS NULL
      )
)
SELECT root_id, issue_id FROM scope
"""


def wants_descendants(request) -> bool:
    """``?include_descendants=true`` asks for the rolled-up scope; off by default."""
    return request.query_params.get("include_descendants") == "true"


def module_scope(project_id, module_ids) -> dict:
    """Map each module id to the ids of the work items it holds, each one once.

    Drafts, triage and archived work items are left out, as ``Issue.issue_objects`` does.
    """
    scope = {module_id: set() for module_id in module_ids}
    if not scope:
        return scope
    sql = _SCOPE_SQL.format(
        modules=Module._meta.db_table, links=ModuleIssue._meta.db_table, issues=Issue._meta.db_table
    )
    with connection.cursor() as cursor:
        cursor.execute(sql, {"project": str(project_id), "roots": [str(module_id) for module_id in scope]})
        rows = cursor.fetchall()
    live = set(
        Issue.issue_objects.filter(project_id=project_id, pk__in={issue_id for _, issue_id in rows}).values_list(
            "id", flat=True
        )
    )
    by_text = {str(module_id): module_id for module_id in scope}
    for root_id, issue_id in rows:
        if issue_id in live:
            scope[by_text[str(root_id)]].add(issue_id)
    return scope


def scope_issue_ids(project_id, module_id) -> list:
    return list(module_scope(project_id, [module_id])[module_id])


def rollups(project_id, module_ids) -> dict:
    """Per module id (as text), counts and estimate points of its scope by state group."""
    scope = module_scope(project_id, module_ids)
    every_issue = set().union(*scope.values()) if scope else set()
    facts = {
        issue_id: (group, point if kind == "points" else None)
        for issue_id, group, point, kind in Issue.issue_objects.filter(pk__in=every_issue).values_list(
            "id", "state__group", "estimate_point__value", "estimate_point__estimate__type"
        )
    }

    # a parent's points are the sum of its sub-work items, which are in the scope themselves
    project = Project.objects.select_related("workspace").filter(pk=project_id).first()
    parents = parents_among(project.workspace if project else None, every_issue)

    result = {}
    for module_id, issue_ids in scope.items():
        row = {"total_issues": 0, "total_estimate_points": 0.0}
        for group in STATE_GROUPS:
            row[f"{group}_issues"] = 0
            row[f"{group}_estimate_points"] = 0.0
        for issue_id in issue_ids:
            group, point = facts[issue_id]
            value = 0.0 if issue_id in parents else _number(point)
            row["total_issues"] += 1
            row["total_estimate_points"] += value
            if group in STATE_GROUPS:
                row[f"{group}_issues"] += 1
                row[f"{group}_estimate_points"] += value
        result[str(module_id)] = row
    return result


def project_rollups(project_id) -> dict:
    return rollups(project_id, list(Module.objects.filter(project_id=project_id).values_list("id", flat=True)))


def effective_modules(issue) -> tuple:
    """The modules a work item counts in, and the ancestor they come from (``None``: its own)."""
    seen = set()
    current = issue
    while current is not None and current.pk not in seen:
        seen.add(current.pk)
        module_ids = list(
            ModuleIssue.objects.filter(issue_id=current.pk, module__deleted_at__isnull=True)
            .order_by("created_at")
            .values_list("module_id", flat=True)
        )
        if module_ids:
            return module_ids, None if current.pk == issue.pk else current.pk
        if current.parent_id is None:
            break
        current = Issue.objects.filter(pk=current.parent_id, project_id=issue.project_id).first()
    return [], None


def _number(value) -> float:
    try:
        return float(value)
    except (TypeError, ValueError):
        return 0.0
