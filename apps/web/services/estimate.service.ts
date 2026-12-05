/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

/* eslint-disable no-useless-catch */

// types
import { API_BASE_URL } from "@plane/constants";
import type { IEstimate, IEstimateFormData, IEstimatePoint } from "@plane/types";
// helpers
// services
import { APIService } from "@/services/api.service";

/** What a work item with sub-work items takes from them, per summed estimate. */
export type TIssueEstimateRollup = {
  has_sub_items: boolean;
  values: {
    estimate_id: string;
    estimate: string | null;
    spend: string | null;
    /** The spend includes cost worked out from logged time and members' rates. */
    is_auto?: boolean;
    uncovered_seconds?: number;
  }[];
};

export type TIssueSpendValue = {
  estimate_id: string;
  estimate_point_id: string | null;
  amount: string | number | null;
  /** Worked out from logged time and members' rates; nothing is stored for it. Only admins get these rows. */
  is_auto?: boolean;
  /** Logged time left out of the amount for want of a rate in the estimate's currency. */
  uncovered_seconds?: number;
};

export class EstimateService extends APIService {
  constructor() {
    super(API_BASE_URL);
  }

  async fetchWorkspaceEstimates(workspaceSlug: string): Promise<IEstimate[] | undefined> {
    try {
      const { data } = await this.get(`/api/workspaces/${workspaceSlug}/estimates/`);
      return data || undefined;
    } catch (error) {
      throw error;
    }
  }

  async fetchIssueEstimateValues(
    workspaceSlug: string,
    projectId: string,
    issueId: string
  ): Promise<{ estimate_id: string; estimate_point_id: string }[]> {
    const { data } = await this.get(
      `/api/workspaces/${workspaceSlug}/projects/${projectId}/issues/${issueId}/estimate-values/`
    );
    return data;
  }

  async setIssueEstimateValue(
    workspaceSlug: string,
    projectId: string,
    issueId: string,
    estimateId: string,
    estimatePointId: string | null
  ): Promise<void> {
    await this.put(
      `/api/workspaces/${workspaceSlug}/projects/${projectId}/issues/${issueId}/estimate-values/${estimateId}/`,
      { estimate_point_id: estimatePointId }
    );
  }

  async fetchIssueEstimateRollup(
    workspaceSlug: string,
    projectId: string,
    issueId: string
  ): Promise<TIssueEstimateRollup> {
    const { data } = await this.get(
      `/api/workspaces/${workspaceSlug}/projects/${projectId}/issues/${issueId}/estimate-rollup/`
    );
    return data;
  }

  async fetchIssueSpendValues(workspaceSlug: string, projectId: string, issueId: string): Promise<TIssueSpendValue[]> {
    const { data } = await this.get(
      `/api/workspaces/${workspaceSlug}/projects/${projectId}/issues/${issueId}/spend-values/`
    );
    return data;
  }

  async setIssueSpendValue(
    workspaceSlug: string,
    projectId: string,
    issueId: string,
    estimateId: string,
    payload: { estimate_point_id: string | null } | { amount: string }
  ): Promise<void> {
    await this.put(
      `/api/workspaces/${workspaceSlug}/projects/${projectId}/issues/${issueId}/spend-values/${estimateId}/`,
      payload
    );
  }

  async fetchProjectEstimates(workspaceSlug: string, projectId: string): Promise<IEstimate[] | undefined> {
    try {
      const { data } = await this.get(`/api/workspaces/${workspaceSlug}/projects/${projectId}/estimates/`);
      return data || undefined;
    } catch (error) {
      throw error;
    }
  }

  async fetchEstimateById(
    workspaceSlug: string,
    projectId: string,
    estimateId: string
  ): Promise<IEstimate | undefined> {
    try {
      const { data } = await this.get(
        `/api/workspaces/${workspaceSlug}/projects/${projectId}/estimates/${estimateId}/`
      );
      return data || undefined;
    } catch (error) {
      throw error;
    }
  }

  async createEstimate(
    workspaceSlug: string,
    projectId: string,
    payload: IEstimateFormData
  ): Promise<IEstimate | undefined> {
    try {
      const { data } = await this.post(`/api/workspaces/${workspaceSlug}/projects/${projectId}/estimates/`, payload);
      return data || undefined;
    } catch (error) {
      throw error;
    }
  }

  async deleteEstimate(workspaceSlug: string, projectId: string, estimateId: string): Promise<void> {
    try {
      await this.delete(`/api/workspaces/${workspaceSlug}/projects/${projectId}/estimates/${estimateId}/`);
    } catch (error) {
      throw error;
    }
  }

  async createEstimatePoint(
    workspaceSlug: string,
    projectId: string,
    estimateId: string,
    payload: Partial<IEstimatePoint>
  ): Promise<IEstimatePoint | undefined> {
    try {
      const { data } = await this.post(
        `/api/workspaces/${workspaceSlug}/projects/${projectId}/estimates/${estimateId}/estimate-points/`,
        payload
      );
      return data || undefined;
    } catch (error) {
      throw error;
    }
  }

  async updateEstimatePoint(
    workspaceSlug: string,
    projectId: string,
    estimateId: string,
    estimatePointId: string,
    payload: Partial<IEstimatePoint>
  ): Promise<IEstimatePoint | undefined> {
    try {
      const { data } = await this.patch(
        `/api/workspaces/${workspaceSlug}/projects/${projectId}/estimates/${estimateId}/estimate-points/${estimatePointId}/`,
        payload
      );
      return data || undefined;
    } catch (error) {
      throw error;
    }
  }
}
const estimateService = new EstimateService();

export default estimateService;
