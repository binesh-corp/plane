/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useEffect } from "react";
import useSWR from "swr";
// plane imports
import { EIssueServiceType } from "@plane/types";
// hooks
import { useWorkspaceFeatureFlag } from "@/hooks/use-workspace-feature-flag";
// services
import { IssueActivityService } from "@/services/issue";

const issueActivityService = new IssueActivityService(EIssueServiceType.ISSUES);

/** How often a visible log is read again. */
const REFRESH_MS = 15000;

/**
 * The log of an open work item. Mounting it records that the user opened the work item.
 * `isVisible` says whether a tab that lists the log is on screen.
 */
export function useIssueLogs(workspaceSlug: string, projectId: string, issueId: string, isVisible: boolean) {
  const isEnabled = useWorkspaceFeatureFlag(workspaceSlug)("work_item_log");
  const { data, mutate } = useSWR(
    isEnabled ? `ISSUE_LOGS_${issueId}` : null,
    () => issueActivityService.getIssueLogs(workspaceSlug, projectId, issueId),
    { refreshInterval: isVisible ? REFRESH_MS : 0 }
  );

  useEffect(() => {
    if (!isEnabled) return;
    const record = async () => {
      try {
        await issueActivityService.recordIssueView(workspaceSlug, projectId, issueId);
        await mutate();
      } catch (error) {
        console.error("Failed to record that the work item was opened", error);
      }
    };
    void record();
  }, [isEnabled, workspaceSlug, projectId, issueId, mutate]);

  return { isEnabled, logs: isEnabled ? data : undefined, refreshLogs: mutate };
}
