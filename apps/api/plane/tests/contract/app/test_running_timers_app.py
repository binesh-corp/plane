# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

"""Work item views show who is tracking time right now, behind a plan flag."""

from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework import status

from plane.billing.models import FeatureFlag
from plane.billing.services.entitlements import RUNNING_TIMER_INDICATOR_FLAG_CODE
from plane.db.models import Issue, IssueWorklog, Project, ProjectMember, ProjectTimeTrackingSetting, User


@pytest.fixture
def teammate(db):
    return User.objects.create(email="mate@plane.so", username="mate", display_name="mate")


@pytest.fixture
def make_issue(db, workspace, create_user):
    def make(identifier, role=20):
        project = Project.objects.create(
            name=identifier, identifier=identifier, workspace=workspace, created_by=create_user
        )
        if role:
            ProjectMember.objects.create(project=project, member=create_user, workspace=workspace, role=role)
        return Issue.objects.create(name=f"{identifier} item", project=project)

    return make


def _track(issue, user, running=True):
    return IssueWorklog.objects.create(
        issue=issue,
        project=issue.project,
        user=user,
        is_running=running,
        is_paused=not running,
        duration_seconds=60,
        started_at=timezone.now() - timedelta(seconds=30) if running else None,
    )


def _get(client, workspace):
    return client.get(f"/api/workspaces/{workspace.slug}/time-logs/running-timers/")


def _seen(client, workspace):
    response = _get(client, workspace)
    assert response.status_code == status.HTTP_200_OK, response.data
    return {row["issue_id"]: row for row in response.data["timers"]}


@pytest.mark.contract
@pytest.mark.django_db
def test_a_member_sees_a_teammates_running_timer(session_client, workspace, teammate, make_issue):
    issue = make_issue("ONE")
    _track(issue, teammate)

    row = _seen(session_client, workspace)[str(issue.id)]

    assert (row["user_id"], row["user_name"]) == (str(teammate.id), "mate")
    # the minute already recorded plus the half minute since the timer started
    assert row["elapsed_seconds"] >= 90


@pytest.mark.contract
@pytest.mark.django_db
def test_paused_hidden_and_switched_off_timers_are_left_out(session_client, workspace, teammate, make_issue):
    paused = make_issue("PAU")
    _track(paused, teammate, running=False)
    elsewhere = make_issue("OUT", role=None)
    _track(elsewhere, teammate)
    off = make_issue("OFF")
    ProjectTimeTrackingSetting.objects.create(project=off.project, workspace=workspace, is_enabled=False)
    _track(off, teammate)

    assert _seen(session_client, workspace) == {}


@pytest.mark.contract
@pytest.mark.django_db
def test_a_guest_sees_only_timers_on_work_items_they_may_open(
    session_client, workspace, create_user, teammate, make_issue
):
    hidden = make_issue("HID", role=5)
    Issue.objects.filter(pk=hidden.pk).update(created_by=teammate)
    own = make_issue("OWN", role=5)
    Issue.objects.filter(pk=own.pk).update(created_by=create_user)
    other = User.objects.create(email="third@plane.so", username="third")
    _track(hidden, teammate)
    _track(own, other)

    assert list(_seen(session_client, workspace)) == [str(own.id)]


@pytest.mark.contract
@pytest.mark.django_db
def test_without_the_plan_nothing_is_shown(session_client, workspace, teammate, make_issue):
    FeatureFlag.objects.update_or_create(
        code=RUNNING_TIMER_INDICATOR_FLAG_CODE, defaults={"name": "running", "is_active": True}
    )
    _track(make_issue("ONE"), teammate)

    assert _get(session_client, workspace).status_code == status.HTTP_403_FORBIDDEN
