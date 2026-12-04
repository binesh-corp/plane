/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
// plane imports
import { useTranslation } from "@plane/i18n";
import { formatEstimateValue, formatLoggedTime } from "@plane/utils";
// hooks
import { useProjectEstimates } from "@/hooks/store/estimates";

type TChange = {
  field?: string | null;
  verb: string;
  old_value?: string | null;
  new_value?: string | null;
  new_identifier?: string | null;
};

/**
 * The sentence of a logged time, estimate value, spend or extra section change. Shared by the work
 * item's activity and the profile feeds.
 */
export const WorkItemChangeMessage = observer(function WorkItemChangeMessage({ change }: { change: TChange }) {
  const { t } = useTranslation();
  const { estimateById } = useProjectEstimates();
  const { field, verb, old_value, new_value, new_identifier } = change;

  if (field === "technical_notes") return <>{t("issue.history_change.technical_notes")}</>;
  if (field === "agent_instructions") return <>{t("issue.history_change.agent_instructions")}</>;
  if (field === "worklog_description") return <>{t("issue.history_change.worklog_description")}</>;
  if (field === "worklog") {
    if (verb === "created")
      return <>{t("issue.history_change.worklog_created", { value: formatLoggedTime(new_value) })}</>;
    if (verb === "deleted")
      return <>{t("issue.history_change.worklog_deleted", { value: formatLoggedTime(old_value) })}</>;
    return (
      <>
        {t("issue.history_change.worklog_updated", {
          old: formatLoggedTime(old_value),
          new: formatLoggedTime(new_value),
        })}
      </>
    );
  }

  const estimate = new_identifier ? estimateById(new_identifier) : undefined;
  const name = estimate?.type ? t(`project_settings.estimates.systems.${estimate.type}.label`) : t("common.estimate");
  const value = formatEstimateValue((new_value ?? old_value) || undefined, estimate);
  const kind = field === "spend" ? "spend" : "estimate_value";
  const action = new_value ? "set" : "removed";

  return <>{t(`issue.history_change.${kind}_${action}`, { name, value })}</>;
});
