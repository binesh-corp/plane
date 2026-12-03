/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
import useSWR from "swr";
// plane imports
import { setToast } from "@plane/blocks/toast";
import { useTranslation } from "@plane/i18n";
// components
import { SidebarPropertyListItem } from "@/components/common/layout/sidebar/property-list-item";
import { EstimateSelect } from "@/components/dropdowns/estimate/estimate-select";
import { getEstimateIcon } from "@/components/estimates/estimate-icon";
// hooks
import { useProjectEstimates } from "@/hooks/store/estimates";
// services
import estimateService from "@/services/estimate.service";

type Props = {
  workspaceSlug: string;
  projectId: string;
  issueId: string;
  /** The work item's value in the primary estimate. */
  primaryValue: string | null | undefined;
  disabled: boolean;
  onPrimaryChange: (value: string | null) => void;
};

/** One property row per estimate the project uses. */
export const IssueEstimateRows = observer(function IssueEstimateRows(props: Props) {
  const { workspaceSlug, projectId, issueId, primaryValue, disabled, onPrimaryChange } = props;
  const { t } = useTranslation();
  const { activeEstimateIdsByProjectId, currentActiveEstimateIdByProjectId, estimateById } = useProjectEstimates();
  const estimateIds = activeEstimateIdsByProjectId(projectId);
  const primaryId = currentActiveEstimateIdByProjectId(projectId);
  const hasSeveral = estimateIds.length > 1;

  // the primary id is part of the key: values move between the two places when it changes
  const { data: values, mutate } = useSWR(hasSeveral ? `ISSUE_ESTIMATE_VALUES_${issueId}_${primaryId}` : null, () =>
    estimateService.fetchIssueEstimateValues(workspaceSlug, projectId, issueId)
  );

  const handleChange = async (estimateId: string, pointId: string | null) => {
    try {
      await estimateService.setIssueEstimateValue(workspaceSlug, projectId, issueId, estimateId, pointId);
    } catch {
      setToast({
        type: "error",
        title: t("error"),
        message: t("project_settings.estimates.validation.unable_to_process"),
      });
    }
    await mutate();
  };

  return (
    <>
      {estimateIds.map((estimateId) => {
        const type = estimateById(estimateId)?.type;
        const isPrimary = estimateId === primaryId;
        const label = hasSeveral && type ? t(`project_settings.estimates.systems.${type}.label`) : t("common.estimate");

        return (
          <SidebarPropertyListItem key={estimateId} icon={getEstimateIcon(type)} label={label}>
            <EstimateSelect
              estimateId={estimateId}
              value={
                isPrimary
                  ? (primaryValue ?? undefined)
                  : values?.find((row) => row.estimate_id === estimateId)?.estimate_point_id
              }
              onChange={(pointId: string | null) => {
                if (isPrimary) onPrimaryChange(pointId);
                else void handleChange(estimateId, pointId);
              }}
              projectId={projectId}
              disabled={disabled}
              variant="select-ghost-md"
              className="h-8"
              placeholder={t("common.none")}
              tooltip={{ heading: label }}
            />
          </SidebarPropertyListItem>
        );
      })}
    </>
  );
});
