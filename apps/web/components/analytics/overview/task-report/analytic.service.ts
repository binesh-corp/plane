/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { API_BASE_URL } from "@plane/constants";
import { APIService } from "@/services/api.service";

/** Reads the Analytic page's spend data. */
export class AnalyticService extends APIService {
  constructor() {
    super(API_BASE_URL);
  }

  /**
   * Finished logged seconds per work item of a project. Resolves to null when time tracking is
   * switched off for the workspace (the server answers 403), so the spend chart can say so.
   */
  async loggedSeconds(workspaceSlug: string, projectId: string): Promise<Record<string, number> | null> {
    return this.get(`/api/workspaces/${workspaceSlug}/projects/${projectId}/time-logs/logged-seconds/`)
      .then((response) => (response?.data ?? {}) as Record<string, number>)
      .catch((error) => {
        if (error?.response?.status === 403) return null;
        throw error?.response?.data ?? error;
      });
  }

  /**
   * Work item values in the project's non primary estimates. The primary estimate's values are
   * on the work items themselves, so they are not listed here.
   */
  async estimateValues(
    workspaceSlug: string,
    projectId: string
  ): Promise<{ issue_id: string; estimate_id: string; estimate_point_id: string }[]> {
    return this.get(`/api/workspaces/${workspaceSlug}/projects/${projectId}/estimate-values/`).then(
      (response) => (response?.data ?? []) as { issue_id: string; estimate_id: string; estimate_point_id: string }[]
    );
  }
}
