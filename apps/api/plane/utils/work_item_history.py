# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

"""Writes the history of a work item.

A change to the work item goes to its activity. Anything that leaves the work item as it
was goes to its log, so that no event is listed in both.
"""

# Python imports
from datetime import timedelta
from decimal import Decimal

# Django imports
from django.db import connection, transaction
from django.utils import timezone

# Module imports
from plane.billing.services.entitlements import work_item_log_rejection
from plane.db.models import Issue, IssueActivity, IssueLog, IssueLogEvent

# opening a work item again within this window adds no second record
VIEW_WINDOW = timedelta(minutes=30)


def history_value(value):
    """A stored value as text: decimals without trailing zeros, nothing as None."""
    if value is None:
        return None
    if isinstance(value, Decimal):
        return format(value.normalize(), "f")
    return str(value)


def record_change(issue, actor_id, field, verb, comment, old=None, new=None, old_id=None, new_id=None):
    """Add a row to the activity of a work item."""
    now = timezone.now()
    IssueActivity.objects.create(
        issue_id=issue.pk,
        project_id=issue.project_id,
        workspace_id=issue.workspace_id,
        actor_id=actor_id,
        field=field,
        verb=verb,
        comment=comment,
        old_value=history_value(old),
        new_value=history_value(new),
        old_identifier=old_id,
        new_identifier=new_id,
        epoch=int(now.timestamp()),
    )
    # an update, so that recording history does not run the save hooks of the work item
    Issue.objects.filter(pk=issue.pk).update(updated_at=now)


def record_estimate_change(issue, actor_id, field, estimate_id, old, new):
    """A value of one estimate system changed; nothing is recorded when it stayed the same."""
    old, new = history_value(old), history_value(new)
    if old == new:
        return
    verb = "removed" if new is None else "updated"
    record_change(
        issue,
        actor_id,
        field,
        verb,
        f"{verb} the {field.replace('_', ' ')}",
        old=old,
        new=new,
        old_id=estimate_id,
        new_id=estimate_id,
    )


def record_log(issue, actor_id, event, target_user_id=None):
    """Add a row to the log of a work item, unless the workspace has no log."""
    if work_item_log_rejection(issue.workspace) is not None:
        return None
    return IssueLog.objects.create(
        issue_id=issue.pk,
        project_id=issue.project_id,
        workspace_id=issue.workspace_id,
        actor_id=actor_id,
        event=event,
        target_user_id=target_user_id,
    )


def record_view(issue, user):
    """Note that the user opened the work item, once per window."""
    with transaction.atomic():
        # opening the same work item twice at once must not write two rows
        with connection.cursor() as cursor:
            cursor.execute("SELECT pg_advisory_xact_lock(hashtext(%s))", [f"issue_view:{issue.pk}:{user.pk}"])
        recent = IssueLog.objects.filter(
            issue_id=issue.pk,
            actor_id=user.pk,
            event=IssueLogEvent.VIEWED,
            created_at__gte=timezone.now() - VIEW_WINDOW,
        )
        if recent.exists():
            return None
        return record_log(issue, user.pk, IssueLogEvent.VIEWED)


# activity rows that change nothing on the work item: (field, verb) to the event the log shows
_ACTIVITY_LOG_EVENTS = {
    ("reaction", "created"): "reaction_added",
    ("reaction", "deleted"): "reaction_removed",
    ("vote", "created"): "vote_added",
    ("vote", "updated"): "vote_added",
    ("vote", "deleted"): "vote_removed",
    ("comment", "updated"): "comment_edited",
    ("comment", "deleted"): "comment_deleted",
    ("draft", "created"): "draft_updated",
    ("draft", "updated"): "draft_updated",
}


def _row(row_id, event, actor, created_at, value=None, target_user_id=None):
    return {
        "id": str(row_id),
        "event": event,
        "actor": str(actor.pk) if actor else None,
        "actor_name": actor.display_name if actor else None,
        "value": value,
        "target_user_id": str(target_user_id) if target_user_id else None,
        "created_at": created_at,
    }


def log_rows(issue_id):
    """Everything the log of a work item lists, oldest first."""
    rows = [
        _row(log.pk, log.event, log.actor, log.created_at, target_user_id=log.target_user_id)
        for log in IssueLog.objects.filter(issue_id=issue_id).select_related("actor")
    ]
    activities = IssueActivity.objects.filter(
        issue_id=issue_id, field__in={field for field, _ in _ACTIVITY_LOG_EVENTS}
    ).select_related("actor")
    for activity in activities:
        event = _ACTIVITY_LOG_EVENTS.get((activity.field, activity.verb))
        if event is None:
            # writing a comment is listed as the comment itself
            continue
        # the text of a comment is never repeated here: a deleted one has to stay deleted
        value = (activity.new_value or activity.old_value) if activity.field == "reaction" else None
        rows.append(_row(activity.pk, event, activity.actor, activity.created_at, value=value))
    return sorted(rows, key=lambda row: row["created_at"])
