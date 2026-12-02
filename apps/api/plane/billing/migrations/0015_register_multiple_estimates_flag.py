# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

"""Register the flag for running several estimate systems in one project.

Same convention as 0012: granted to every plan, and the catalogue row starts
inactive so nothing is gated until an operator turns it on.
"""

# Django imports
from django.db import migrations

CODE = "multiple_estimates"


def register_flag(apps, schema_editor):
    FeatureFlag = apps.get_model("billing", "FeatureFlag")
    Plan = apps.get_model("billing", "Plan")
    PlanFeatureFlag = apps.get_model("billing", "PlanFeatureFlag")
    flag, _ = FeatureFlag.objects.get_or_create(
        code=CODE,
        defaults={
            "name": "چند سیستم تخمین (Multiple Estimates)",
            "description": "استفاده هم‌زمان از چند سیستم تخمین در یک پروژه، از هر نوع یکی.",
            "category": "project",
            "limit_type": "boolean",
            "unit_label": "",
            "is_active": False,
            "is_public": True,
        },
    )
    for plan in Plan.objects.all():
        PlanFeatureFlag.objects.get_or_create(plan=plan, feature_flag=flag, defaults={"is_enabled": True})


def unregister_flag(apps, schema_editor):
    apps.get_model("billing", "FeatureFlag").objects.filter(code=CODE).delete()


class Migration(migrations.Migration):
    dependencies = [("billing", "0014_register_estimate_type_flags")]

    operations = [migrations.RunPython(register_flag, unregister_flag)]
