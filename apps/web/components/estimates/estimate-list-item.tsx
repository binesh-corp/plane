/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
// plane imports
import { formatEstimateValue } from "@plane/utils";
// components
import { getEstimateIcon } from "./estimate-icon";
import { EstimateListItemButtons } from "./estimate-list-item-buttons";
import { SettingsBoxedControlItem } from "@/components/settings/boxed-control-item";
// hooks
import { useProjectEstimates } from "@/hooks/store/estimates";
import { useEstimate } from "@/hooks/store/estimates/use-estimate";

type TEstimateListItem = {
  estimateId: string;
  isAdmin: boolean;
  isEstimateEnabled: boolean;
  isEditable: boolean;
  onEditClick?: (estimateId: string) => void;
  onDeleteClick?: (estimateId: string) => void;
};

export const EstimateListItem = observer(function EstimateListItem(props: TEstimateListItem) {
  const { estimateId } = props;
  // store hooks
  const { estimateById } = useProjectEstimates();
  const { estimatePointIds, estimatePointById } = useEstimate(estimateId);
  const currentEstimate = estimateById(estimateId);
  // derived values
  const estimatePointValues = estimatePointIds?.map((estimatePointId) => {
    const estimatePoint = estimatePointById(estimatePointId);
    if (estimatePoint) return estimatePoint.value;
  });

  if (!currentEstimate) return null;

  const EstimateIcon = getEstimateIcon(currentEstimate.type);

  return (
    <SettingsBoxedControlItem
      icon={<EstimateIcon className="size-4 text-secondary" />}
      title={currentEstimate.name}
      description={estimatePointValues
        ?.map((estimatePointValue) => formatEstimateValue(estimatePointValue, currentEstimate))
        .join(", ")}
      control={<EstimateListItemButtons {...props} />}
    />
  );
});
