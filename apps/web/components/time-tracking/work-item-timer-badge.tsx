/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
// plane imports
import { useTranslation } from "@plane/i18n";
import { cn } from "@plane/utils";
// hooks
import { useUser } from "@/hooks/store/user";
import { useRunningTimers } from "@/hooks/use-running-timers";
// components
import { formatTimerClock } from "./time-dialog";

/** The current time, moving once a second while `isActive`. */
function useNow(isActive: boolean) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!isActive) return;
    setNow(Date.now());
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [isActive]);

  return now;
}

type Props = {
  issueId: string;
  className?: string;
};

/** Marks a work item someone is tracking time on, with the length of that session. */
export function WorkItemTimerBadge(props: Props) {
  const { issueId, className } = props;
  // translation
  const { t } = useTranslation();
  // router
  const { workspaceSlug } = useParams();
  // hooks
  const { data: currentUser } = useUser();
  const { data } = useRunningTimers(workspaceSlug?.toString());
  // derived values
  const timers = data?.timers.filter((timer) => timer.issue_id === issueId) ?? [];
  const now = useNow(timers.length > 0);

  if (!data || timers.length === 0) return null;

  // the user's own session first, otherwise the longest one
  const shown =
    timers.find((timer) => timer.user_id === currentUser?.id) ??
    timers.reduce((longest, timer) => (timer.elapsed_seconds > longest.elapsed_seconds ? timer : longest));
  const elapsed = shown.elapsed_seconds + Math.max(0, Math.floor((now - data.fetchedAt) / 1000));
  const label = t("issue.time_log.tracked_by", { names: timers.map((timer) => timer.user_name).join(", ") });

  return (
    <span
      // a clock reads left to right, whatever the text direction
      dir="ltr"
      title={label}
      className={cn(
        "inline-flex h-5 shrink-0 items-center gap-1 rounded-sm bg-success-subtle px-1.5 text-caption-sm-medium whitespace-nowrap text-success-primary",
        className
      )}
    >
      <span aria-hidden className="size-1.5 animate-pulse rounded-full bg-success-primary" />
      <span className="sr-only">{label}</span>
      <span className="tabular-nums">{formatTimerClock(elapsed)}</span>
      {timers.length > 1 && <span>+{timers.length - 1}</span>}
    </span>
  );
}
