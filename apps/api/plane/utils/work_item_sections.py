# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

"""Validation shared by every serializer that writes the extra work item sections."""

# Third party imports
from rest_framework import serializers

# Module imports
from plane.billing.services.entitlements import work_item_sections_rejection
from plane.db.models import Project
from plane.utils.content_validator import validate_html_content

WORK_ITEM_SECTION_FIELDS = ("technical_notes_html", "agent_instructions_html")
EMPTY_HTML = ("", "<p></p>")


def validate_work_item_sections(attrs, project_id):
    """Gate the sections by plan and sanitize their HTML, in place.

    Clearing a section is always allowed, only writing content is gated.
    """
    written = [field for field in WORK_ITEM_SECTION_FIELDS if attrs.get(field) not in (None, *EMPTY_HTML)]
    if not written:
        return attrs

    project = Project.objects.select_related("workspace").filter(pk=project_id).first() if project_id else None
    rejection = work_item_sections_rejection(project.workspace if project else None)
    if rejection is not None:
        raise serializers.ValidationError(rejection)

    for field in written:
        is_valid, _error, sanitized_html = validate_html_content(attrs[field])
        if not is_valid:
            raise serializers.ValidationError({"error": "html content is not valid"})
        if sanitized_html is not None:
            attrs[field] = sanitized_html

    return attrs
