# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

"""Gate and sanitation of the Technical Notes / Agent Instructions sections."""

# Third party imports
import pytest
from rest_framework import serializers

# Module imports
from plane.billing.models import FeatureFlag
from plane.billing.services.entitlements import FEATURE_NOT_IN_PLAN_CODE, WORK_ITEM_SECTIONS_FLAG_CODE
from plane.db.models import Project
from plane.utils.work_item_sections import validate_work_item_sections


def _project(workspace):
    return Project.objects.create(name="Sections", identifier="SEC", workspace=workspace)


@pytest.mark.django_db
def test_active_flag_without_grant_refuses_content(workspace_factory):
    project = _project(workspace_factory(name="gated"))
    FeatureFlag.objects.update_or_create(
        code=WORK_ITEM_SECTIONS_FLAG_CODE, defaults={"name": "sections", "is_active": True}
    )

    with pytest.raises(serializers.ValidationError) as error:
        validate_work_item_sections({"agent_instructions_html": "<p>do it</p>"}, project.id)
    assert FEATURE_NOT_IN_PLAN_CODE in str(error.value.detail)

    # clearing a section stays possible
    validate_work_item_sections({"agent_instructions_html": "<p></p>"}, project.id)


@pytest.mark.django_db
def test_inactive_flag_allows_and_sanitizes(workspace_factory):
    project = _project(workspace_factory(name="open"))
    FeatureFlag.objects.update_or_create(
        code=WORK_ITEM_SECTIONS_FLAG_CODE, defaults={"name": "sections", "is_active": False}
    )

    attrs = validate_work_item_sections(
        {"technical_notes_html": "<p>ok</p><script>alert(1)</script>"}, project.id
    )
    assert "<script" not in attrs["technical_notes_html"]
    assert "ok" in attrs["technical_notes_html"]
