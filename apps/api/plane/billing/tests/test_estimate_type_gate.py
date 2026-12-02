# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

"""Gate and currency rules of the Time and Cost estimate systems."""

# Third party imports
import pytest
from rest_framework import serializers

# Module imports
from plane.billing.models import FeatureFlag
from plane.billing.services.entitlements import ESTIMATE_COST_FLAG_CODE, FEATURE_NOT_IN_PLAN_CODE
from plane.db.models import Project
from plane.utils.estimate_types import validate_estimate_type, validate_time_unit


def _project(workspace):
    return Project.objects.create(name="Estimates", identifier="EST", workspace=workspace)


def _flag(is_active):
    FeatureFlag.objects.update_or_create(
        code=ESTIMATE_COST_FLAG_CODE, defaults={"name": "cost", "is_active": is_active}
    )


@pytest.mark.django_db
def test_active_cost_flag_without_grant_refuses(workspace_factory):
    project = _project(workspace_factory(name="gated"))
    _flag(True)

    with pytest.raises(serializers.ValidationError) as error:
        validate_estimate_type("cost", "USD", project.id)
    assert FEATURE_NOT_IN_PLAN_CODE in str(error.value.detail)
    # other systems are not affected
    assert validate_estimate_type("points", "USD", project.id) == ""


@pytest.mark.django_db
def test_cost_needs_a_supported_currency(workspace_factory):
    project = _project(workspace_factory(name="open"))
    _flag(False)

    assert validate_estimate_type("cost", "IRR", project.id) == "IRR"
    for currency in ("", None, "GBP"):
        with pytest.raises(serializers.ValidationError):
            validate_estimate_type("cost", currency, project.id)
    with pytest.raises(serializers.ValidationError):
        validate_estimate_type("weight", "", project.id)


def test_time_unit_rules():
    assert validate_time_unit("time", "week") == "week"
    assert validate_time_unit("time", None) == "hour"
    assert validate_time_unit("points", "week") == ""
    with pytest.raises(serializers.ValidationError):
        validate_time_unit("time", "year")
