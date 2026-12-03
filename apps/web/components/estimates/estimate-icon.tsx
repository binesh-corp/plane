/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { Wallet } from "lucide-react";
// plane imports
import { ClockOutline, EstimateOutline, MenuOutline } from "@makeplane/propel/icons";

/** The icon kit has no wallet, so lucide's is used at a stroke matching the outline icons. */
function CostEstimateIcon({ className }: { className?: string }) {
  return <Wallet className={className} strokeWidth={1.5} width="1em" height="1em" aria-hidden />;
}

const ESTIMATE_ICONS = {
  categories: MenuOutline,
  time: ClockOutline,
  cost: CostEstimateIcon,
};

/** Points, and anything not listed, keep the estimate triangle. */
export const getEstimateIcon = (estimateType: string | undefined) =>
  ESTIMATE_ICONS[estimateType as keyof typeof ESTIMATE_ICONS] ?? EstimateOutline;
