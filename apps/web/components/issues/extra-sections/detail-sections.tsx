/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
// plane imports
import { useTranslation } from "@plane/i18n";
import type { TIssue, TNameDescriptionLoader } from "@plane/types";
import { EFileAssetType } from "@plane/types";
// components
import { DescriptionInput } from "@/components/editor/rich-text/description-input";
import type { TIssueOperations } from "@/components/issues/issue-detail/root";
// local imports
import { WORK_ITEM_SECTIONS } from "./config";
import { useWorkItemSections } from "./use-work-item-sections";

type Props = {
  issue: TIssue;
  workspaceSlug: string;
  disabled: boolean;
  containerClassName: string;
  issueOperations: TIssueOperations;
  setIsSubmitting: (value: TNameDescriptionLoader) => void;
};

export const IssueDetailExtraSections = observer(function IssueDetailExtraSections(props: Props) {
  const { issue, workspaceSlug, disabled, containerClassName, issueOperations, setIsSubmitting } = props;
  const { t } = useTranslation();
  const isEnabled = useWorkItemSections(workspaceSlug);
  const projectId = issue.project_id;

  if (!isEnabled || !projectId) return null;

  return (
    <>
      {WORK_ITEM_SECTIONS.map((section) => {
        const value = issue[section.key];
        // the editor reads its initial value once, so it mounts only after the details arrived
        if (value === undefined) return null;
        return (
          <section key={section.key} className="flex flex-col gap-1 border-t border-subtle pt-3">
            <h3 className="text-body-xs-medium text-secondary">{t(section.labelKey)}</h3>
            <DescriptionInput
              key={`${issue.id}-${section.key}`}
              editorId={`${issue.id}-${section.key}`}
              entityId={issue.id}
              fileAssetType={EFileAssetType.ISSUE_DESCRIPTION}
              initialValue={value || "<p></p>"}
              placeholder={t(section.placeholderKey)}
              containerClassName={containerClassName}
              disabled={disabled}
              projectId={projectId}
              workspaceSlug={workspaceSlug}
              setIsSubmitting={setIsSubmitting}
              onSubmit={async (submitted, isMigrationUpdate) => {
                const payload: Partial<TIssue> & { skip_activity?: string } = {};
                payload[section.key] = submitted.description_html;
                if (isMigrationUpdate) payload.skip_activity = "true";
                await issueOperations.update(workspaceSlug, projectId, issue.id, payload);
              }}
            />
          </section>
        );
      })}
    </>
  );
});
