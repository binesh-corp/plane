# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

"""The module tree over the API: levels, parents, project toggles, delete and the plan gate."""

from unittest import mock

import pytest
from rest_framework import status

from plane.billing.models import FeatureFlag
from plane.billing.services.entitlements import FEATURE_NOT_IN_PLAN_CODE, MODULE_HIERARCHY_FLAG_CODE
from plane.db.models import Issue, Module, ModuleIssue, Project, ProjectMember


@pytest.fixture(autouse=True)
def quiet_tasks():
    targets = [
        "plane.app.views.module.base.model_activity",
        "plane.app.views.module.base.issue_activity",
        "plane.api.views.module.model_activity",
        "plane.api.views.module.issue_activity",
        "plane.app.views.project.base.model_activity",
        "plane.bgtasks.deletion_task.soft_delete_related_objects.delay",
    ]
    patches = [mock.patch(target) for target in targets]
    for patch in patches:
        patch.start()
    yield
    for patch in patches:
        patch.stop()


@pytest.fixture
def project(db, workspace, create_user):
    project = Project.objects.create(
        name="Tree",
        identifier="TRE",
        workspace=workspace,
        created_by=create_user,
        module_view=True,
        module_epic_enabled=True,
        module_story_enabled=True,
    )
    ProjectMember.objects.create(project=project, member=create_user, workspace=workspace, role=20)
    return project


def _module(project, name, level="feature", parent=None):
    return Module.objects.create(name=name, project=project, level=level, parent=parent)


def _project_url(project):
    return f"/api/workspaces/{project.workspace.slug}/projects/{project.id}/"


def _modules_url(project, module=None):
    return _project_url(project) + "modules/" + (f"{module.id}/" if module else "")


def _refuse():
    FeatureFlag.objects.update_or_create(
        code=MODULE_HIERARCHY_FLAG_CODE, defaults={"name": "hierarchy", "is_active": True}
    )


@pytest.mark.contract
@pytest.mark.django_db
def test_create_and_list_carry_level_and_parent(session_client, project):
    epic = _module(project, "epic", "epic")

    created = session_client.post(
        _modules_url(project), {"name": "story", "level": "story", "parent_id": str(epic.id)}, format="json"
    )
    assert created.status_code == status.HTTP_201_CREATED, created.data
    assert created.data["level"] == "story"
    assert str(created.data["parent_id"]) == str(epic.id)

    rows = {row["name"]: row for row in session_client.get(_modules_url(project)).data}
    assert str(rows["story"]["parent_id"]) == str(epic.id)
    assert rows["epic"]["level"] == "epic"
    detail = session_client.get(_modules_url(project, epic))
    assert detail.data["level"] == "epic"


@pytest.mark.contract
@pytest.mark.django_db
def test_a_new_module_without_level_gets_the_lowest_enabled_one(session_client, project):
    project.module_feature_enabled = False
    project.save()

    created = session_client.post(_modules_url(project), {"name": "plain"}, format="json")

    assert created.data["level"] == "story"


@pytest.mark.contract
@pytest.mark.django_db
def test_wrong_order_is_refused_on_create_and_update(session_client, project):
    feature = _module(project, "feature")

    created = session_client.post(
        _modules_url(project), {"name": "story", "level": "story", "parent_id": str(feature.id)}, format="json"
    )
    assert created.status_code == status.HTTP_400_BAD_REQUEST

    story = _module(project, "kept", "story")
    response = session_client.patch(_modules_url(project, story), {"parent_id": str(feature.id)}, format="json")
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    story.refresh_from_db()
    assert story.parent_id is None


@pytest.mark.contract
@pytest.mark.django_db
def test_deleting_a_module_moves_its_children_up(session_client, project):
    epic = _module(project, "epic", "epic")
    story = _module(project, "story", "story", parent=epic)
    feature = _module(project, "feature", parent=story)

    response = session_client.delete(_modules_url(project, story))

    assert response.status_code == status.HTTP_204_NO_CONTENT
    feature.refresh_from_db()
    assert feature.parent_id == epic.id


@pytest.mark.contract
@pytest.mark.django_db
def test_project_levels_can_be_switched_but_not_all_off(session_client, project):
    off = {"module_epic_enabled": False, "module_story_enabled": False, "module_feature_enabled": False}
    assert session_client.patch(_project_url(project), off, format="json").status_code == status.HTTP_400_BAD_REQUEST

    response = session_client.patch(_project_url(project), {"module_story_enabled": False}, format="json")
    assert response.status_code == status.HTTP_200_OK, response.data
    assert response.data["module_story_enabled"] is False
    listed = session_client.get(f"/api/workspaces/{project.workspace.slug}/projects/")
    assert listed.data[0]["module_epic_enabled"] is True


@pytest.mark.contract
@pytest.mark.django_db
def test_level_summary_counts_what_switching_off_would_hide(session_client, project):
    story = _module(project, "story", "story")
    _module(project, "feature", parent=story)
    issue = Issue.objects.create(name="task", project=project)
    ModuleIssue.objects.create(module=story, issue=issue, project=project)

    response = session_client.get(_modules_url(project) + "level-summary/")

    assert response.status_code == status.HTTP_200_OK
    assert response.data["story"] == {"modules": 1, "child_modules": 1, "work_items": 1}
    assert response.data["epic"] == {"modules": 0, "child_modules": 0, "work_items": 0}


@pytest.mark.contract
@pytest.mark.django_db
def test_without_the_plan_every_hierarchy_write_is_refused(session_client, project):
    epic = _module(project, "epic", "epic")
    story = _module(project, "story", "story", parent=epic)
    feature = _module(project, "feature")
    Project.objects.filter(pk=project.pk).update(module_epic_enabled=False)
    _refuse()

    refused = [
        session_client.post(_modules_url(project), {"name": "e2", "level": "epic"}, format="json"),
        session_client.patch(_modules_url(project, feature), {"parent_id": str(epic.id)}, format="json"),
        session_client.patch(_modules_url(project, feature), {"level": "story"}, format="json"),
        session_client.patch(_project_url(project), {"module_epic_enabled": True}, format="json"),
        session_client.patch(_project_url(project), {"module_feature_enabled": False}, format="json"),
    ]
    for response in refused:
        assert response.status_code == status.HTTP_403_FORBIDDEN, response.data
        assert response.data["code"] == FEATURE_NOT_IN_PLAN_CODE

    # ordinary work, detaching and going back to the default stay possible
    plain = session_client.post(_modules_url(project), {"name": "plain"}, format="json")
    assert plain.data["level"] == "feature"
    renamed = session_client.patch(_modules_url(project, story), {"name": "renamed"}, format="json")
    assert renamed.status_code == status.HTTP_200_OK
    detached = session_client.patch(_modules_url(project, story), {"parent_id": None}, format="json")
    assert detached.status_code == status.HTTP_200_OK
    off = session_client.patch(_project_url(project), {"module_story_enabled": False}, format="json")
    assert off.status_code == status.HTTP_200_OK
    assert Module.objects.get(pk=story.pk).level == "story"


@pytest.mark.contract
@pytest.mark.django_db
def test_public_api_applies_the_same_rules(api_key_client, project):
    url = f"/api/v1/workspaces/{project.workspace.slug}/projects/{project.id}/modules/"
    epic = _module(project, "epic", "epic")

    created = api_key_client.post(url, {"name": "story", "level": "story", "parent": str(epic.id)}, format="json")
    assert created.status_code == status.HTTP_201_CREATED, created.data
    assert Module.objects.get(name="story").parent_id == epic.id

    wrong = api_key_client.patch(f"{url}{epic.id}/", {"parent": str(epic.id)}, format="json")
    assert wrong.status_code == status.HTTP_400_BAD_REQUEST

    _refuse()
    refused = api_key_client.post(url, {"name": "e2", "level": "epic"}, format="json")
    assert refused.status_code == status.HTTP_403_FORBIDDEN

    story = Module.objects.get(name="story")
    feature = _module(project, "feature", parent=story)
    assert api_key_client.delete(f"{url}{story.id}/").status_code == status.HTTP_204_NO_CONTENT
    feature.refresh_from_db()
    assert feature.parent_id == epic.id
