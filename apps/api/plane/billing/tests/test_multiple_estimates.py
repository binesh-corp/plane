# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

"""One estimate per type in a project, and values that survive a change of primary."""

# Third party imports
import pytest
from rest_framework import serializers

# Module imports
from plane.billing.models import FeatureFlag
from plane.billing.services.entitlements import FEATURE_NOT_IN_PLAN_CODE, MULTIPLE_ESTIMATES_FLAG_CODE
from plane.db.models import Estimate, EstimatePoint, Issue, IssueEstimateValue, Project, State
from plane.utils.project_estimates import check_can_activate, estimate_added, remove_estimate


@pytest.fixture
def project(workspace_factory):
    project = Project.objects.create(name="Multi", identifier="MUL", workspace=workspace_factory(name="multi"))
    State.objects.create(name="Todo", project=project, default=True, color="#000000")
    return project


def _estimate(project, kind, value):
    estimate = Estimate.objects.create(name=kind, type=kind, project=project, last_used=True)
    point = EstimatePoint.objects.create(estimate=estimate, project=project, key=1, value=value)
    return estimate, point


def _flag(is_active):
    FeatureFlag.objects.update_or_create(
        code=MULTIPLE_ESTIMATES_FLAG_CODE, defaults={"name": "multi", "is_active": is_active}
    )


@pytest.mark.django_db
def test_each_type_only_once(project):
    _flag(False)
    _estimate(project, "time", "2")

    with pytest.raises(serializers.ValidationError):
        check_can_activate(project.id, "time")
    check_can_activate(project.id, "points")


@pytest.mark.django_db
def test_second_estimate_needs_the_plan(project):
    _flag(True)
    check_can_activate(project.id, "time")
    _estimate(project, "time", "2")

    with pytest.raises(serializers.ValidationError) as error:
        check_can_activate(project.id, "points")
    assert FEATURE_NOT_IN_PLAN_CODE in str(error.value.detail)


@pytest.mark.django_db
def test_values_follow_the_primary_estimate(project):
    _flag(False)
    time, two_days = _estimate(project, "time", "2")
    Project.objects.filter(pk=project.pk).update(estimate=time)
    issue = Issue.objects.create(name="task", project=project, estimate_point=two_days)

    # points outrank time: they become primary and the time value moves aside
    points, _five = _estimate(project, "points", "5")
    estimate_added(points)
    issue.refresh_from_db()
    assert Project.objects.get(pk=project.pk).estimate_id == points.pk
    assert issue.estimate_point_id is None
    assert IssueEstimateValue.objects.get(issue=issue).estimate_point_id == two_days.pk

    # removing points hands time its value back
    remove_estimate(points)
    issue.refresh_from_db()
    assert Project.objects.get(pk=project.pk).estimate_id == time.pk
    assert issue.estimate_point_id == two_days.pk
    assert not IssueEstimateValue.objects.filter(issue=issue).exists()
