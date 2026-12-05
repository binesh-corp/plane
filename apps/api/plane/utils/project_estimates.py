# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

"""Rules for a project that runs several estimate systems side by side."""

# Django imports
from django.db import transaction

# Third party imports
from rest_framework import serializers

# Module imports
from plane.billing.services.entitlements import multiple_estimates_rejection
from plane.db.models import Estimate, Issue, IssueEstimateValue, IssueSpendValue, Project
from plane.db.models.estimate import EstimateType

# the first type a project has, in this order, is its primary estimate
PRIMARY_ORDER = [EstimateType.POINTS, EstimateType.CATEGORIES, EstimateType.TIME, EstimateType.COST]


def check_can_activate(project_id, estimate_type, exclude_id=None):
    """Raise unless the project may have one more active estimate of this type."""
    active = Estimate.objects.filter(project_id=project_id, last_used=True).exclude(pk=exclude_id)
    if active.filter(type=estimate_type).exists():
        raise serializers.ValidationError({"error": "This project already has an estimate of this type"})
    if active.exists():
        project = Project.objects.select_related("workspace").get(pk=project_id)
        rejection = multiple_estimates_rejection(project.workspace)
        if rejection is not None:
            raise serializers.ValidationError(rejection)


def preferred_estimate(project_id, exclude_id=None):
    estimates = list(Estimate.objects.filter(project_id=project_id, last_used=True).exclude(pk=exclude_id))
    return min(estimates, key=lambda item: PRIMARY_ORDER.index(item.type), default=None)


@transaction.atomic
def set_primary_estimate(project_id, estimate, discard_id=None):
    """Make ``estimate`` (or none) the primary one, moving work item values with it.

    Values of any other estimate leave ``Issue.estimate_point`` for the side table and the
    new primary's values come the other way, so nothing is lost. ``discard_id`` is an
    estimate being deleted, whose values are dropped.
    """
    project = Project.objects.select_for_update().get(pk=project_id)
    displaced = Issue.objects.filter(project_id=project_id, estimate_point__isnull=False)
    if estimate is not None:
        displaced = displaced.exclude(estimate_point__estimate_id=estimate.pk)
    displaced = list(displaced.select_related("estimate_point"))

    kept = [issue for issue in displaced if str(issue.estimate_point.estimate_id) != str(discard_id)]
    IssueEstimateValue.objects.filter(
        issue_id__in=[issue.pk for issue in kept],
        estimate_id__in=[issue.estimate_point.estimate_id for issue in kept],
    ).delete(soft=False)
    IssueEstimateValue.objects.bulk_create(
        [
            IssueEstimateValue(
                issue_id=issue.pk,
                estimate_id=issue.estimate_point.estimate_id,
                estimate_point_id=issue.estimate_point_id,
                project_id=project_id,
                workspace_id=project.workspace_id,
            )
            for issue in kept
        ]
    )
    Issue.objects.filter(pk__in=[issue.pk for issue in displaced]).update(estimate_point=None)

    if estimate is not None:
        rows = IssueEstimateValue.objects.filter(project_id=project_id, estimate_id=estimate.pk)
        for row in rows:
            Issue.objects.filter(pk=row.issue_id).update(estimate_point_id=row.estimate_point_id)
        rows.delete(soft=False)

    Project.objects.filter(pk=project_id).update(estimate=estimate)


def estimate_added(estimate):
    """Hand the primary role over when estimates are on and the new one ranks higher."""
    project = Project.objects.select_related("estimate").get(pk=estimate.project_id)
    current = project.estimate
    if current is None or current.pk == estimate.pk:
        return
    if PRIMARY_ORDER.index(estimate.type) < PRIMARY_ORDER.index(current.type):
        set_primary_estimate(project.pk, estimate)


@transaction.atomic
def remove_estimate(estimate):
    """Delete an estimate with its values, promoting another one if it was primary."""
    project_id = estimate.project_id
    was_primary = Project.objects.filter(pk=project_id, estimate_id=estimate.pk).exists()
    IssueEstimateValue.objects.filter(estimate_id=estimate.pk).delete(soft=False)
    IssueSpendValue.objects.filter(estimate_id=estimate.pk).delete(soft=False)
    if was_primary:
        set_primary_estimate(project_id, preferred_estimate(project_id, exclude_id=estimate.pk), estimate.pk)
    else:
        Issue.objects.filter(project_id=project_id, estimate_point__estimate_id=estimate.pk).update(
            estimate_point=None
        )
    estimate.delete()
