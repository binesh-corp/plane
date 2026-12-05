# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

"""Drop the points, time and cost that work items with sub-work items still hold.

From now on they show the sum of their sub-work items. This removes what was set
before that rule, and cannot be undone.
"""

# Django imports
from django.db import migrations

SUMMED_TYPES = ("points", "time", "cost")


def clear_parent_estimates(apps, schema_editor):
    Issue = apps.get_model("db", "Issue")
    # the sub-work items that count, as Issue.issue_objects picks them
    parents = (
        Issue._base_manager.filter(
            parent__isnull=False,
            deleted_at__isnull=True,
            archived_at__isnull=True,
            is_draft=False,
            project__archived_at__isnull=True,
        )
        .exclude(state__group="triage")
        .values("parent_id")
    )
    Issue._base_manager.filter(pk__in=parents, estimate_point__estimate__type__in=SUMMED_TYPES).update(
        estimate_point=None
    )
    for name in ("IssueEstimateValue", "IssueSpendValue"):
        apps.get_model("db", name)._base_manager.filter(
            issue_id__in=parents, estimate__type__in=SUMMED_TYPES
        ).delete()


class Migration(migrations.Migration):
    dependencies = [("db", "0138_module_hierarchy")]

    operations = [migrations.RunPython(clear_parent_estimates, migrations.RunPython.noop)]
