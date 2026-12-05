/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import useSWR from "swr";
// plane imports
import { BILLING_WORKSPACE_FEATURE_FLAGS, BillingService } from "@plane/services";
// local imports
import { WORK_ITEM_SECTIONS_FLAG_CODE } from "./config";

/**
 * Whether the workspace may use the extra work item sections. Mirrors the server gate:
 * only active flags are listed, so a missing row means the capability is not gated.
 */
export const useWorkItemSections = (workspaceSlug: string | undefined): boolean => {
  const { data } = useSWR(workspaceSlug ? BILLING_WORKSPACE_FEATURE_FLAGS(workspaceSlug) : null, () =>
    BillingService.workspaceFeatureFlags(workspaceSlug as string)
  );

  if (!data) return false;
  const flag = data.results.find((row) => row.code === WORK_ITEM_SECTIONS_FLAG_CODE);
  return !flag || (flag.has_access && flag.is_enabled);
};
