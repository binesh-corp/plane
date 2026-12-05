# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

# Third party imports
from rest_framework import status
from rest_framework.response import Response

# Module imports
from ..base import BaseAPIView
from plane.app.permissions import ROLE, allow_permission
from plane.billing.services.entitlements import estimate_spend_rejection, multiple_estimates_rejection
from plane.db.models import Estimate, EstimatePoint, Issue, IssueEstimateValue, IssueSpendValue, Project, ProjectMember
from plane.db.models.estimate import EstimateType
from plane.utils.estimate_rollup import issue_rollup, summed_value_rejection
from plane.utils.estimate_spend import parse_spend
from plane.utils.member_rates import auto_cost_spend, can_see_auto_cost
from plane.utils.work_item_history import record_estimate_change


def _find_issue(slug, project_id, issue_id):
    return Issue.objects.filter(pk=issue_id, project_id=project_id, workspace__slug=slug).first()


def _hidden_from_guest(request, project_id, issue):
    """A guest without the "view all" setting only sees the values of work items they created."""
    project = Project.objects.get(pk=project_id)
    is_guest = ProjectMember.objects.filter(
        project_id=project_id, member=request.user, role=ROLE.GUEST.value, is_active=True
    ).exists()
    return is_guest and not project.guest_view_all_features and issue.created_by_id != request.user.id


def _stored_value(model, issue_id, estimate_id):
    """What is stored for one estimate of a work item, as the text its activity shows."""
    row = model.objects.filter(issue_id=issue_id, estimate_id=estimate_id).select_related("estimate_point").first()
    if row is None:
        return None
    if row.estimate_point is not None:
        return row.estimate_point.value
    return getattr(row, "amount", None)


def _auto_spend_row(user, issue, typed_estimate_ids):
    """The cost row worked out from logged time and rates, or None when there is none to show.

    A spend typed in by hand wins, and a parent takes its cost from its sub-work items.
    """
    estimate = Estimate.objects.filter(project_id=issue.project_id, type=EstimateType.COST, last_used=True).first()
    if estimate is None or estimate.pk in typed_estimate_ids or not can_see_auto_cost(user, issue.project):
        return None
    if summed_value_rejection(issue, estimate) is not None:
        return None
    total = auto_cost_spend(estimate, issue.workspace, [issue.pk]).get(issue.pk)
    if total is None:
        return None
    return {"estimate_id": estimate.pk, "estimate_point_id": None, "is_auto": True, **total}


class IssueEstimateValueEndpoint(BaseAPIView):
    """Values of one work item in the project's non primary estimates."""

    @allow_permission([ROLE.ADMIN, ROLE.MEMBER, ROLE.GUEST])
    def get(self, request, slug, project_id, issue_id):
        issue = _find_issue(slug, project_id, issue_id)
        if issue is None:
            return Response({"error": "Work item not found"}, status=status.HTTP_404_NOT_FOUND)
        if _hidden_from_guest(request, project_id, issue):
            return Response({"error": "You don't have the required permissions."}, status=status.HTTP_403_FORBIDDEN)
        rows = IssueEstimateValue.objects.filter(issue_id=issue_id).values("estimate_id", "estimate_point_id")
        return Response(list(rows), status=status.HTTP_200_OK)

    @allow_permission([ROLE.ADMIN, ROLE.MEMBER])
    def put(self, request, slug, project_id, issue_id, estimate_id):
        issue = _find_issue(slug, project_id, issue_id)
        estimate = Estimate.objects.filter(
            pk=estimate_id, project_id=project_id, workspace__slug=slug, last_used=True
        ).first()
        if issue is None or estimate is None:
            return Response({"error": "Work item or estimate not found"}, status=status.HTTP_404_NOT_FOUND)
        project = Project.objects.select_related("workspace").get(pk=project_id)
        if project.estimate_id == estimate.pk:
            return Response(
                {"error": "The primary estimate is set on the work item itself"}, status=status.HTTP_400_BAD_REQUEST
            )

        point_id = request.data.get("estimate_point_id")
        if not point_id:
            old = _stored_value(IssueEstimateValue, issue_id, estimate_id)
            IssueEstimateValue.objects.filter(issue_id=issue_id, estimate_id=estimate_id).delete(soft=False)
            record_estimate_change(issue, request.user.pk, "estimate_value", estimate.pk, old, None)
            return Response(status=status.HTTP_204_NO_CONTENT)

        summed = summed_value_rejection(issue, estimate)
        if summed is not None:
            return Response(summed, status=status.HTTP_400_BAD_REQUEST)
        rejection = multiple_estimates_rejection(project.workspace)
        if rejection is not None:
            return Response(rejection, status=status.HTTP_403_FORBIDDEN)
        point = EstimatePoint.objects.filter(pk=point_id, estimate_id=estimate_id).first()
        if point is None:
            return Response({"error": "Estimate point not found"}, status=status.HTTP_400_BAD_REQUEST)
        old = _stored_value(IssueEstimateValue, issue_id, estimate_id)
        IssueEstimateValue.objects.update_or_create(
            issue_id=issue_id,
            estimate_id=estimate_id,
            defaults={"estimate_point": point, "project_id": project_id, "workspace_id": project.workspace_id},
        )
        record_estimate_change(issue, request.user.pk, "estimate_value", estimate.pk, old, point.value)
        return Response({"estimate_id": estimate_id, "estimate_point_id": point.pk}, status=status.HTTP_200_OK)


class IssueSpendValueEndpoint(BaseAPIView):
    """Actual spend of one work item, per estimate system of the project."""

    @allow_permission([ROLE.ADMIN, ROLE.MEMBER, ROLE.GUEST])
    def get(self, request, slug, project_id, issue_id):
        issue = _find_issue(slug, project_id, issue_id)
        if issue is None:
            return Response({"error": "Work item not found"}, status=status.HTTP_404_NOT_FOUND)
        if _hidden_from_guest(request, project_id, issue):
            return Response({"error": "You don't have the required permissions."}, status=status.HTTP_403_FORBIDDEN)
        rows = list(
            IssueSpendValue.objects.filter(issue_id=issue_id).values("estimate_id", "estimate_point_id", "amount")
        )
        auto = _auto_spend_row(request.user, issue, {row["estimate_id"] for row in rows})
        if auto is not None:
            rows.append(auto)
        return Response(rows, status=status.HTTP_200_OK)

    @allow_permission([ROLE.ADMIN, ROLE.MEMBER])
    def put(self, request, slug, project_id, issue_id, estimate_id):
        issue = _find_issue(slug, project_id, issue_id)
        estimate = Estimate.objects.filter(
            pk=estimate_id, project_id=project_id, workspace__slug=slug, last_used=True
        ).first()
        if issue is None or estimate is None:
            return Response({"error": "Work item or estimate not found"}, status=status.HTTP_404_NOT_FOUND)

        fields = parse_spend(estimate, request.data)
        if fields is None:
            old = _stored_value(IssueSpendValue, issue_id, estimate_id)
            IssueSpendValue.objects.filter(issue_id=issue_id, estimate_id=estimate_id).delete(soft=False)
            record_estimate_change(issue, request.user.pk, "spend", estimate.pk, old, None)
            return Response(status=status.HTTP_204_NO_CONTENT)

        summed = summed_value_rejection(issue, estimate)
        if summed is not None:
            return Response(summed, status=status.HTTP_400_BAD_REQUEST)
        project = Project.objects.select_related("workspace").get(pk=project_id)
        rejection = estimate_spend_rejection(project.workspace)
        if rejection is not None:
            return Response(rejection, status=status.HTTP_403_FORBIDDEN)
        old = _stored_value(IssueSpendValue, issue_id, estimate_id)
        row, _created = IssueSpendValue.objects.update_or_create(
            issue_id=issue_id,
            estimate_id=estimate_id,
            defaults={**fields, "project_id": project_id, "workspace_id": project.workspace_id},
        )
        record_estimate_change(
            issue, request.user.pk, "spend", estimate.pk, old, _stored_value(IssueSpendValue, issue_id, estimate_id)
        )
        return Response(
            {"estimate_id": row.estimate_id, "estimate_point_id": row.estimate_point_id, "amount": row.amount},
            status=status.HTTP_200_OK,
        )


class IssueEstimateRollupEndpoint(BaseAPIView):
    """Points, time and cost a work item takes from its sub-work items."""

    @allow_permission([ROLE.ADMIN, ROLE.MEMBER, ROLE.GUEST])
    def get(self, request, slug, project_id, issue_id):
        issue = _find_issue(slug, project_id, issue_id)
        if issue is None:
            return Response({"error": "Work item not found"}, status=status.HTTP_404_NOT_FOUND)
        if _hidden_from_guest(request, project_id, issue):
            return Response({"error": "You don't have the required permissions."}, status=status.HTTP_403_FORBIDDEN)
        return Response(issue_rollup(issue, viewer=request.user), status=status.HTTP_200_OK)
