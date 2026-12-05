# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

"""Rules for the actual spend recorded against a work item."""

# Python imports
from decimal import Decimal, InvalidOperation

# Third party imports
from rest_framework import serializers

# Module imports
from plane.db.models import EstimatePoint
from plane.db.models.estimate import EstimateType

# systems whose spend is typed in; the others pick from the estimate's scale
TYPED_SPEND_TYPES = (EstimateType.TIME, EstimateType.COST)
MAX_AMOUNT = Decimal("9999999999999999.99")


def parse_spend(estimate, data):
    """Return the fields to store for this estimate, or None when the spend is being cleared."""
    if estimate.type in TYPED_SPEND_TYPES:
        raw = data.get("amount")
        if raw in (None, ""):
            return None
        try:
            amount = Decimal(str(raw))
        except InvalidOperation:
            raise serializers.ValidationError({"error": "Spend must be a number"})
        if not amount.is_finite() or amount < 0 or amount > MAX_AMOUNT:
            raise serializers.ValidationError({"error": "Spend is out of range"})
        return {"amount": amount.quantize(Decimal("0.01")), "estimate_point": None}

    point_id = data.get("estimate_point_id")
    if not point_id:
        return None
    point = EstimatePoint.objects.filter(pk=point_id, estimate_id=estimate.pk).first()
    if point is None:
        raise serializers.ValidationError({"error": "Estimate point not found"})
    return {"estimate_point": point, "amount": None}
