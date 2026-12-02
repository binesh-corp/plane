# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

"""Register the Time and Cost estimate system flags.

Same convention as 0012: granted to every plan, and the catalogue rows start
inactive so nothing is gated until an operator turns them on.
"""

# Django imports
from django.db import migrations

FLAGS = [
    ("estimate_time", "تخمین زمانی (Time Estimates)", "سیستم تخمین بر پایه ساعت و دقیقه."),
    ("estimate_cost", "تخمین هزینه (Cost Estimates)", "سیستم تخمین بر پایه مبلغ با واحد پول."),
]


def register_flags(apps, schema_editor):
    FeatureFlag = apps.get_model("billing", "FeatureFlag")
    Plan = apps.get_model("billing", "Plan")
    PlanFeatureFlag = apps.get_model("billing", "PlanFeatureFlag")
    for code, name, description in FLAGS:
        flag, _ = FeatureFlag.objects.get_or_create(
            code=code,
            defaults={
                "name": name,
                "description": description,
                "category": "project",
                "limit_type": "boolean",
                "unit_label": "",
                "is_active": False,
                "is_public": True,
            },
        )
        for plan in Plan.objects.all():
            PlanFeatureFlag.objects.get_or_create(plan=plan, feature_flag=flag, defaults={"is_enabled": True})


def unregister_flags(apps, schema_editor):
    apps.get_model("billing", "FeatureFlag").objects.filter(code__in=[code for code, _, _ in FLAGS]).delete()


class Migration(migrations.Migration):
    dependencies = [("billing", "0013_register_work_item_sections_flag")]

    operations = [migrations.RunPython(register_flags, unregister_flags)]
