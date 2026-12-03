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
import { EEstimateSystem } from "@plane/types";
import { cn, formatEstimateValue } from "@plane/utils";
// components
import { EstimateSelect } from "@/components/dropdowns/estimate/estimate-select";
import { useCanTrackSpend } from "@/components/estimates/create/helper";
import { getEstimateIcon } from "@/components/estimates/estimate-icon";
import { SpendAmountInput } from "@/components/estimates/spend-amount-input";
// hooks
import { useProjectEstimates } from "@/hooks/store/estimates";
// services
import estimateService from "@/services/estimate.service";

const ROW_GRID = "grid items-center gap-1";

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

  const canTrackSpend = useCanTrackSpend(workspaceSlug);
  const { data: spendValues, mutate: mutateSpend } = useSWR(
    canTrackSpend && estimateIds.length > 0 ? `ISSUE_SPEND_VALUES_${issueId}` : null,
    () => estimateService.fetchIssueSpendValues(workspaceSlug, projectId, issueId)
  );

  const showError = () =>
    setToast({
      type: "error",
      title: t("error"),
      message: t("project_settings.estimates.validation.unable_to_process"),
    });

  const handleSpendChange = async (
    estimateId: string,
    payload: { estimate_point_id: string | null } | { amount: string }
  ) => {
    try {
      await estimateService.setIssueSpendValue(workspaceSlug, projectId, issueId, estimateId, payload);
    } catch {
      showError();
    }
    await mutateSpend();
  };

  // the primary id is part of the key: values move between the two places when it changes
  const { data: values, mutate } = useSWR(hasSeveral ? `ISSUE_ESTIMATE_VALUES_${issueId}_${primaryId}` : null, () =>
    estimateService.fetchIssueEstimateValues(workspaceSlug, projectId, issueId)
  );

  const handleChange = async (estimateId: string, pointId: string | null) => {
    try {
      await estimateService.setIssueEstimateValue(workspaceSlug, projectId, issueId, estimateId, pointId);
    } catch {
      showError();
    }
    await mutate();
  };

  const columns = canTrackSpend ? "grid-cols-[6.5rem_minmax(0,1fr)_minmax(0,1fr)]" : "grid-cols-[6.5rem_minmax(0,1fr)]";

  return (
    <>
      {/* column header, on the same grid as the rows so it lines up with the values */}
      <div className={cn(ROW_GRID, columns, "text-caption-sm-medium text-placeholder")}>
        <span />
        <span className="px-2">{t("common.estimate")}</span>
        {canTrackSpend && <span className="px-2">{t("issue.spend")}</span>}
      </div>
      {estimateIds.map((estimateId) => {
        const estimate = estimateById(estimateId);
        const type = estimate?.type;
        const spend = spendValues?.find((row) => row.estimate_id === estimateId);
        const isPrimary = estimateId === primaryId;
        const label = hasSeveral && type ? t(`project_settings.estimates.systems.${type}.label`) : t("common.estimate");

        const EstimateIcon = getEstimateIcon(type);

        return (
          <div key={estimateId} className={cn(ROW_GRID, columns, "min-h-8")}>
            <div className="flex min-w-0 items-center gap-1.5 text-body-xs-regular text-tertiary">
              <EstimateIcon className="size-4 shrink-0" />
              <span className="truncate" title={label}>
                {label}
              </span>
            </div>
            <div className="min-w-0">
              <EstimateSelect
                estimateId={estimateId}
                showTriggerIcon={false}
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
            </div>
            {canTrackSpend && (
              <div className="flex min-w-0 items-center">
                {type === EEstimateSystem.TIME || type === EEstimateSystem.COST ? (
                  <SpendAmountInput
                    // the field keeps its own draft, so a new stored value remounts it
                    key={`${estimateId}-${spend?.amount ?? ""}`}
                    value={spend?.amount ?? ""}
                    suffix={formatEstimateValue("1", estimate).replace(/^1\s?/, "")}
                    label={`${t("issue.spend")} ${label}`}
                    disabled={disabled || !spendValues}
                    onSave={(amount) => void handleSpendChange(estimateId, { amount })}
                  />
                ) : (
                  <EstimateSelect
                    estimateId={estimateId}
                    showTriggerIcon={false}
                    value={spend?.estimate_point_id ?? undefined}
                    onChange={(pointId: string | null) =>
                      void handleSpendChange(estimateId, { estimate_point_id: pointId })
                    }
                    projectId={projectId}
                    disabled={disabled}
                    variant="select-ghost-md"
                    className="h-8"
                    placeholder={t("common.none")}
                    tooltip={{ heading: `${t("issue.spend")} ${label}` }}
                  />
                )}
              </div>
            )}
          </div>
        );
      })}
    </>
  );
});
