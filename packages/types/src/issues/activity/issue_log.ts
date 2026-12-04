/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

export type TIssueLogEvent =
  | "viewed"
  | "timer_started"
  | "timer_resumed"
  | "timer_paused"
  | "timer_cancelled"
  | "subscribed"
  | "unsubscribed"
  | "subscriber_added"
  | "subscriber_removed"
  | "reaction_added"
  | "reaction_removed"
  | "vote_added"
  | "vote_removed"
  | "comment_edited"
  | "comment_deleted"
  | "draft_updated";

/** One entry of a work item's log: history that changed nothing on the work item. */
export type TIssueLog = {
  id: string;
  event: TIssueLogEvent;
  actor: string | null;
  actor_name: string | null;
  /** The reaction, as the decimal code points it is stored with. */
  value: string | null;
  target_user_id: string | null;
  created_at: string;
};
