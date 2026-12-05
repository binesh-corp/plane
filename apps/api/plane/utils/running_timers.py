# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

"""The timers running right now, limited to the work items a user can see."""

from django.db.models import Q
from django.utils import timezone

from plane.db.models import IssueWorklog, ProjectMember
from plane.db.models.project import ROLE


def running_timers_visible_to(user, workspace):
    everything, own_only = [], []
    memberships = ProjectMember.objects.filter(
        workspace=workspace, member=user, is_active=True, project__archived_at__isnull=True
    ).values_list("project_id", "role", "project__guest_view_all_features")
    for project_id, role, guests_see_all in memberships:
        # a guest of a closed project sees only the work items they created
        (own_only if role == ROLE.GUEST.value and not guests_see_all else everything).append(project_id)

    worklogs = (
        IssueWorklog.objects.filter(
            Q(project_id__in=everything) | Q(project_id__in=own_only, issue__created_by=user),
            workspace=workspace,
            is_running=True,
            deleted_at__isnull=True,
            issue__deleted_at__isnull=True,
        )
        .exclude(project__time_tracking_setting__is_enabled=False)
        .select_related("user")
        .order_by("started_at")
    )

    now = timezone.now()
    return [
        {
            "issue_id": str(worklog.issue_id),
            "project_id": str(worklog.project_id),
            "user_id": str(worklog.user_id),
            "user_name": worklog.user.display_name,
            "elapsed_seconds": worklog.duration_seconds
            + (max(0, int((now - worklog.started_at).total_seconds())) if worklog.started_at else 0),
        }
        for worklog in worklogs
    ]
