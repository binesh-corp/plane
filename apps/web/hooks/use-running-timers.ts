/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useEffect } from "react";
import useSWR from "swr";
// hooks
import { useWorkspaceFeatureFlag } from "@/hooks/use-workspace-feature-flag";
// services
import { timeTrackingService } from "@/services/time-tracking.service";

const REFRESH_MS = 20000;

/**
 * Everyone's running timers in the workspace. Every work item reads the same answer; only
 * `useRunningTimersSync`, mounted once, asks the server again.
 */
export function useRunningTimers(workspaceSlug: string | undefined, refreshInterval = 0) {
  const isOpen = useWorkspaceFeatureFlag(workspaceSlug)("running_timer_indicator");

  return useSWR(
    isOpen && workspaceSlug ? `RUNNING_TIMERS_${workspaceSlug}` : null,
    async () => ({
      timers: await timeTrackingService.getRunningTimers(workspaceSlug as string),
      fetchedAt: Date.now(),
    }),
    { refreshInterval, revalidateIfStale: false, revalidateOnFocus: refreshInterval > 0 }
  );
}

/** Keeps the running timers current: on an interval, and whenever a timer is changed here. */
export function useRunningTimersSync(workspaceSlug: string | undefined) {
  const { mutate } = useRunningTimers(workspaceSlug, REFRESH_MS);

  useEffect(() => {
    const refresh = () => void mutate();
    window.addEventListener("plane_timer_change", refresh);
    return () => window.removeEventListener("plane_timer_change", refresh);
  }, [mutate]);
}
