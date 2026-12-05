/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { Command } from "cmdk";
import { observer } from "mobx-react";
import { useParams } from "next/navigation";
import { EstimateOutline } from "@makeplane/propel/icons";
// plane types
import { useTranslation } from "@plane/i18n";
import type { TIssue } from "@plane/types";
import { Spinner } from "@plane/blocks/spinner";
import { formatEstimateValue } from "@plane/utils";
// components
import { isSummedEstimateType, useCanSumEstimates } from "@/components/estimates/create/helper";
// hooks
import { useEstimate, useProjectEstimates } from "@/hooks/store/estimates";
// local imports
import { PowerKModalCommandItem } from "../../../modal/command-item";

type Props = {
  handleSelect: (estimatePointId: string | null) => void;
  workItemDetails: TIssue;
};

export const PowerKWorkItemEstimatesMenu = observer(function PowerKWorkItemEstimatesMenu(props: Props) {
  const { handleSelect, workItemDetails } = props;
  // store hooks
  const { currentActiveEstimateIdByProjectId, getEstimateById } = useProjectEstimates();
  const currentActiveEstimateId = workItemDetails.project_id
    ? currentActiveEstimateIdByProjectId(workItemDetails.project_id)
    : undefined;
  const { estimatePointIds, estimatePointById } = useEstimate(currentActiveEstimateId);
  // derived values
  const currentActiveEstimate = currentActiveEstimateId ? getEstimateById(currentActiveEstimateId) : undefined;
  // translation
  const { t } = useTranslation();
  const { workspaceSlug } = useParams();
  const canSum = useCanSumEstimates(workspaceSlug?.toString());

  if (!estimatePointIds) return <Spinner />;
  if (canSum && !!workItemDetails.sub_issues_count && isSummedEstimateType(currentActiveEstimate?.type))
    return <div className="p-3 text-center text-tertiary">{t("issue.estimate_rollup_hint")}</div>;

  return (
    <Command.Group>
      <PowerKModalCommandItem
        icon={EstimateOutline}
        label={t("project_settings.estimates.no_estimate")}
        isSelected={workItemDetails.estimate_point === null}
        onSelect={() => handleSelect(null)}
      />
      {estimatePointIds.length > 0 ? (
        estimatePointIds.map((estimatePointId) => {
          const estimatePoint = estimatePointById(estimatePointId);
          if (!estimatePoint) return null;

          return (
            <PowerKModalCommandItem
              key={estimatePoint.id}
              icon={EstimateOutline}
              label={formatEstimateValue(estimatePoint.value, currentActiveEstimate)}
              isSelected={workItemDetails.estimate_point === estimatePoint.id}
              onSelect={() => handleSelect(estimatePoint.id ?? null)}
            />
          );
        })
      ) : (
        <div className="text-center">No estimate found</div>
      )}
    </Command.Group>
  );
});
