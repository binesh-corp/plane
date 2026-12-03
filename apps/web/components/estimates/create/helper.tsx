/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import useSWR from "swr";
// plane imports
import { BILLING_WORKSPACE_FEATURE_FLAGS, BillingService } from "@plane/services";
import type { TEstimateSystemKeys } from "@plane/types";
import { EEstimateSystem } from "@plane/types";

const GATED_SYSTEM_FLAGS: Partial<Record<TEstimateSystemKeys, string>> = {
  [EEstimateSystem.TIME]: "estimate_time",
  [EEstimateSystem.COST]: "estimate_cost",
};

/**
 * Which estimate systems the workspace may create. Mirrors the server gate: only active
 * flags are listed, so a missing row means the system is not gated.
 */
export const useEnabledEstimateSystems = (workspaceSlug: string | undefined) => {
  const isFlagOn = useEstimateFlag(workspaceSlug);

  return (system: TEstimateSystemKeys) => {
    const code = GATED_SYSTEM_FLAGS[system];
    return !code || isFlagOn(code);
  };
};

/** Whether a project in the workspace may run more than one estimate system. */
export const useCanUseMultipleEstimates = (workspaceSlug: string | undefined) =>
  useEstimateFlag(workspaceSlug)("multiple_estimates");

/** Whether work items in the workspace may record actual spend next to their estimates. */
export const useCanTrackSpend = (workspaceSlug: string | undefined) => useEstimateFlag(workspaceSlug)("estimate_spend");

const useEstimateFlag = (workspaceSlug: string | undefined) => {
  const { data } = useSWR(workspaceSlug ? BILLING_WORKSPACE_FEATURE_FLAGS(workspaceSlug) : null, () =>
    BillingService.workspaceFeatureFlags(workspaceSlug as string)
  );

  return (code: string) => {
    if (!data) return false;
    const flag = data.results.find((row) => row.code === code);
    return !flag || (flag.has_access && flag.is_enabled);
  };
};
