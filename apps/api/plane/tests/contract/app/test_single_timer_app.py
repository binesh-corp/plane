# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

"""A user has one running timer at a time."""

import pytest
from rest_framework import status

from plane.db.models import Issue, IssueWorklog, Project, ProjectMember, ProjectTimeTrackingSetting, User


@pytest.fixture
def make_issue(db, workspace, create_user):
    def make(identifier):
        project = Project.objects.create(
            name=identifier, identifier=identifier, workspace=workspace, created_by=create_user
        )
        ProjectMember.objects.create(project=project, member=create_user, workspace=workspace, role=20)
        # the old per-project allowance for overlapping timers no longer counts
        ProjectTimeTrackingSetting.objects.create(project=project, workspace=workspace, allow_overlap=True)
        return Issue.objects.create(name=f"{identifier} item", project=project)

    return make


def _post(client, issue, action, body=None):
    url = (
        f"/api/workspaces/{issue.workspace.slug}/projects/{issue.project_id}"
        f"/issues/{issue.id}/time-logs/timer/{action}/"
    )
    return client.post(url, body or {}, format="json")


def _running(user):
    return list(IssueWorklog.objects.filter(user=user, is_running=True).values_list("issue_id", flat=True))


@pytest.mark.contract
@pytest.mark.django_db
def test_a_second_timer_is_refused_and_names_the_running_one(session_client, create_user, make_issue):
    first, second = make_issue("ONE"), make_issue("TWO")
    assert _post(session_client, first, "start").status_code == status.HTTP_201_CREATED

    refused = _post(session_client, second, "start")

    assert refused.status_code == status.HTTP_400_BAD_REQUEST
    assert refused.data["code"] == "timer_already_running"
    running = refused.data["active_timer"]
    assert (running["workspace_slug"], running["issue_id"]) == (first.workspace.slug, str(first.id))
    assert running["issue_identifier"] == f"ONE-{first.sequence_id}"
    assert _running(create_user) == [first.id]


@pytest.mark.contract
@pytest.mark.django_db
def test_stopping_the_running_timer_lets_the_next_one_start(session_client, create_user, make_issue):
    first, second = make_issue("ONE"), make_issue("TWO")
    _post(session_client, first, "start")

    assert _post(session_client, first, "stop", {"description": "done"}).status_code == status.HTTP_200_OK
    assert _post(session_client, second, "start").status_code == status.HTTP_201_CREATED
    assert _running(create_user) == [second.id]


@pytest.mark.contract
@pytest.mark.django_db
def test_a_paused_timer_is_not_in_the_way_but_cannot_resume_beside_another(session_client, create_user, make_issue):
    first, second = make_issue("ONE"), make_issue("TWO")
    _post(session_client, first, "start")
    _post(session_client, first, "pause")

    assert _post(session_client, second, "start").status_code == status.HTTP_201_CREATED
    resumed = _post(session_client, first, "start")

    assert resumed.status_code == status.HTTP_400_BAD_REQUEST
    assert resumed.data["active_timer"]["issue_id"] == str(second.id)
    assert _running(create_user) == [second.id]


@pytest.mark.contract
@pytest.mark.django_db
def test_starting_the_running_timer_again_changes_nothing(session_client, create_user, make_issue):
    issue = make_issue("ONE")
    _post(session_client, issue, "start")

    assert _post(session_client, issue, "start").status_code == status.HTTP_200_OK
    assert _running(create_user) == [issue.id]


@pytest.mark.contract
@pytest.mark.django_db
def test_another_users_timer_is_not_in_the_way(session_client, make_issue):
    first, second = make_issue("ONE"), make_issue("TWO")
    other = User.objects.create(email="other@plane.so", username="other")
    IssueWorklog.objects.create(issue=first, project=first.project, user=other, is_running=True)

    assert _post(session_client, second, "start").status_code == status.HTTP_201_CREATED


@pytest.mark.contract
@pytest.mark.django_db
def test_a_timer_the_user_cannot_reach_is_paused(session_client, create_user, make_issue):
    first, second = make_issue("ONE"), make_issue("TWO")
    _post(session_client, first, "start")
    ProjectMember.objects.filter(project=first.project, member=create_user).update(is_active=False)

    assert _post(session_client, second, "start").status_code == status.HTTP_201_CREATED
    assert IssueWorklog.objects.get(issue=first).is_paused
    assert _running(create_user) == [second.id]
