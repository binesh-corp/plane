/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// plane imports
import type { TEstimateSystemKeys } from "@plane/types";
import { EEstimateSystem } from "@plane/types";
// hooks
import { useWorkspaceFeatureFlag } from "@/hooks/use-workspace-feature-flag";

const GATED_SYSTEM_FLAGS: Partial<Record<TEstimateSystemKeys, string>> = {
  [EEstimateSystem.TIME]: "estimate_time",
  [EEstimateSystem.COST]: "estimate_cost",
};

/**
 * Which estimate systems the workspace may create. Mirrors the server gate: only active
 * flags are listed, so a missing row means the system is not gated.
 */
export const useEnabledEstimateSystems = (workspaceSlug: string | undefined) => {
  const isFlagOn = useWorkspaceFeatureFlag(workspaceSlug);

  return (system: TEstimateSystemKeys) => {
    const code = GATED_SYSTEM_FLAGS[system];
    return !code || isFlagOn(code);
  };
};

/** Whether a project in the workspace may run more than one estimate system. */
export const useCanUseMultipleEstimates = (workspaceSlug: string | undefined) =>
  useWorkspaceFeatureFlag(workspaceSlug)("multiple_estimates");

/** Whether work items in the workspace may record actual spend next to their estimates. */
export const useCanTrackSpend = (workspaceSlug: string | undefined) =>
  useWorkspaceFeatureFlag(workspaceSlug)("estimate_spend");

/** Whether a work item with sub-work items takes points, time and cost from their sum. */
export const useCanSumEstimates = (workspaceSlug: string | undefined) =>
  useWorkspaceFeatureFlag(workspaceSlug)("estimate_rollup");

/** Categories cannot be added up, so they stay a choice on every work item. */
export const isSummedEstimateType = (type: string | undefined) =>
  type === EEstimateSystem.POINTS || type === EEstimateSystem.TIME || type === EEstimateSystem.COST;
