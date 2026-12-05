# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

# Django imports
from django.conf import settings
from django.db import models

# Module imports
from .project import ProjectBaseModel


class IssueLogEvent(models.TextChoices):
    VIEWED = "viewed", "Opened"
    TIMER_STARTED = "timer_started", "Timer started"
    TIMER_RESUMED = "timer_resumed", "Timer resumed"
    TIMER_PAUSED = "timer_paused", "Timer paused"
    TIMER_CANCELLED = "timer_cancelled", "Timer cancelled"
    SUBSCRIBED = "subscribed", "Subscribed"
    UNSUBSCRIBED = "unsubscribed", "Unsubscribed"
    SUBSCRIBER_ADDED = "subscriber_added", "Subscriber added"
    SUBSCRIBER_REMOVED = "subscriber_removed", "Subscriber removed"


class IssueLog(ProjectBaseModel):
    """History of a work item that changes nothing on it, such as who opened it.

    Kept apart from ``IssueActivity``, whose rows feed notifications, profile feeds and
    description versions and are meant for changes.
    """

    issue = models.ForeignKey("db.Issue", on_delete=models.CASCADE, related_name="logs")
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="issue_logs"
    )
    event = models.CharField(max_length=32, choices=IssueLogEvent.choices)
    # the other user an event is about, such as the subscriber that was added
    target_user_id = models.UUIDField(null=True, blank=True)

    class Meta:
        verbose_name = "Issue Log"
        verbose_name_plural = "Issue Logs"
        db_table = "issue_logs"
        ordering = ("created_at",)
        indexes = [models.Index(fields=["issue", "actor", "event", "created_at"], name="issue_log_issue_actor_idx")]

    def __str__(self):
        return f"{self.issue_id} {self.event} {self.actor_id}"
