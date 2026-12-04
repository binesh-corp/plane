# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

# Third party imports
from rest_framework import status
from rest_framework.response import Response

# Module imports
from .. import BaseAPIView
from .relation import issue_in_project
from plane.app.permissions import ROLE, ProjectEntityPermission, allow_permission, issue_hidden_from_guest
from plane.billing.services.entitlements import work_item_log_rejection
from plane.db.models import Issue
from plane.utils.work_item_history import log_rows, record_view


def _rejection(request, slug, project_id, issue_id):
    """The response refusing the log of this work item, or None. Same visibility as its activity."""
    if not issue_in_project(issue_id, slug, project_id, include_archived=True):
        return Response({"error": "Issue not found"}, status=status.HTTP_404_NOT_FOUND)
    if issue_hidden_from_guest(request, slug, project_id, issue_id):
        return Response({"error": "You are not allowed to view this issue"}, status=status.HTTP_403_FORBIDDEN)
    issue = Issue.objects.select_related("workspace").get(pk=issue_id)
    rejection = work_item_log_rejection(issue.workspace)
    if rejection is not None:
        return Response(rejection, status=status.HTTP_403_FORBIDDEN)
    return None


class IssueLogEndpoint(BaseAPIView):
    permission_classes = [ProjectEntityPermission]

    @allow_permission([ROLE.ADMIN, ROLE.MEMBER, ROLE.GUEST])
    def get(self, request, slug, project_id, issue_id):
        return _rejection(request, slug, project_id, issue_id) or Response(
            log_rows(issue_id), status=status.HTTP_200_OK
        )


class IssueViewLogEndpoint(BaseAPIView):
    """Called by the app when a user opens a work item."""

    # opening is open to everyone who can read the work item, guests included
    @allow_permission([ROLE.ADMIN, ROLE.MEMBER, ROLE.GUEST])
    def post(self, request, slug, project_id, issue_id):
        rejection = _rejection(request, slug, project_id, issue_id)
        if rejection is not None:
            return rejection
        record_view(Issue.objects.select_related("workspace").get(pk=issue_id), request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)
