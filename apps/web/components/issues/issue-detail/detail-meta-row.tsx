/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
// plane imports
import { useTranslation } from "@plane/i18n";
// components
import { MemberSelect } from "@/components/dropdowns/member/member-select";
import { PrioritySelect } from "@/components/dropdowns/priority/priority-select";
import { StateSelect } from "@/components/dropdowns/state/state-select";
// hooks
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
import { useProject } from "@/hooks/store/use-project";
// local imports
import { IssueCycleSelect } from "./cycle-select";
import type { TIssueOperations } from "./root";

type Props = {
  workspaceSlug: string;
  projectId: string;
  issueId: string;
  issueOperations: TIssueOperations;
  disabled: boolean;
};

function PropertyDivider() {
  return <div data-divider aria-hidden className="h-7 shrink-0 border-l border-subtle" />;
}

/**
 * Inline bar of the primary work item properties (state, priority, assignees and cycle),
 * rendered under the title on the detail page and in the peek overview.
 */
export const IssueDetailMetaRow = observer(function IssueDetailMetaRow(props: Props) {
  const { workspaceSlug, projectId, issueId, issueOperations, disabled } = props;
  // hooks
  const { t } = useTranslation();
  const {
    issue: { getIssueById },
  } = useIssueDetail();
  const { getProjectById } = useProject();
  // derived values
  const issue = getIssueById(issueId);
  if (!issue) return null;

  return (
    <div className="-ml-3">
      <div className="flex w-full flex-wrap items-center gap-y-2 rounded-lg py-0.5 [&>*:not([data-divider])]:min-w-24 [&>*:not([data-divider])]:flex-1">
        <div className="flex w-full items-center px-1">
          <StateSelect
            testId="work-item-state-select"
            value={issue.state_id}
            onChange={(val) => issueOperations.update(workspaceSlug, projectId, issueId, { state_id: val })}
            projectId={projectId}
            disabled={disabled}
            variant="select-ghost-lg"
            tooltip
          />
        </div>

        <PropertyDivider />

        <div className="flex w-full items-center px-1">
          <PrioritySelect
            testId="work-item-priority-select"
            value={issue.priority}
            onChange={(val) => issueOperations.update(workspaceSlug, projectId, issueId, { priority: val })}
            disabled={disabled}
            className="w-full"
            variant="select-ghost-lg"
            tooltip
          />
        </div>

        <PropertyDivider />

        <div className="flex w-full items-center px-1">
          <MemberSelect
            testId="work-item-assignee-select"
            value={issue.assignee_ids ?? []}
            onChange={(val) => issueOperations.update(workspaceSlug, projectId, issueId, { assignee_ids: val })}
            disabled={disabled}
            projectId={projectId}
            placeholder={t("issue.add.assignee")}
            multiple
            variant="select-ghost-lg"
            multipleLabel={(count) => t("issue.assignee_count", { count })}
            tooltip={{ heading: t("common.assignees") }}
          />
        </div>

        {getProjectById(projectId)?.cycle_view && (
          <>
            <PropertyDivider />

            <div className="flex w-full items-center px-1">
              <IssueCycleSelect
                workspaceSlug={workspaceSlug}
                projectId={projectId}
                issueId={issueId}
                issueOperations={issueOperations}
                disabled={disabled}
                variant="select-ghost-lg"
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
});
