/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useState } from "react";
import { observer } from "mobx-react";
import Link from "next/link";
import useSWR from "swr";
// plane imports
import { StateGroupIcon } from "@plane/blocks/icons";
import { useTranslation } from "@plane/i18n";
import type { TBaseIssue } from "@plane/types";
import { generateWorkItemLink } from "@plane/utils";
// hooks
import { useModule } from "@/hooks/store/use-module";
import { useProject } from "@/hooks/store/use-project";
import { useProjectState } from "@/hooks/store/use-project-state";
// services
import { IssueService } from "@/services/issue";
import { ModuleService } from "@/services/module.service";
// local imports
import { TreeRow, TreeNote } from "./row";

const moduleService = new ModuleService();
const issueService = new IssueService();
const PAGE_SIZE = 100;

type TScope = {
  workspaceSlug: string;
  projectId: string;
  /** The modules whose work items this branch lists. */
  sourceIds: string[];
};

/** The direct work items of a branch, fetched when it is first opened. */
export const ModuleTreeWorkItems = observer(function ModuleTreeWorkItems(props: TScope & { depth: number }) {
  const { workspaceSlug, projectId, sourceIds, depth } = props;
  const { t } = useTranslation();
  const { data, error } = useSWR(`MODULE_TREE_ITEMS_${sourceIds.join("_")}`, async () => {
    const pages = await Promise.all(
      sourceIds.map((id) =>
        moduleService.getModuleIssues(workspaceSlug, projectId, id, {
          per_page: PAGE_SIZE,
          cursor: `${PAGE_SIZE}:0:0`,
          order_by: "sort_order",
        })
      )
    );
    const byId = new Map(pages.flatMap((page) => page.results as TBaseIssue[]).map((issue) => [issue.id, issue]));
    return {
      // a work item whose parent is listed too shows under that parent
      issues: [...byId.values()].filter((issue) => !issue.parent_id || !byId.has(issue.parent_id)),
      hasMore: pages.some((page) => page.next_page_results),
    };
  });

  if (error) return <TreeNote depth={depth}>{t("module.hierarchy.tree.load_failed")}</TreeNote>;
  if (!data) return <TreeNote depth={depth}>{t("common.loading")}</TreeNote>;

  return (
    <>
      {data.issues.map((issue) => (
        <WorkItemRow key={issue.id} {...props} issue={issue} depth={depth} />
      ))}
      {data.hasMore && <TreeNote depth={depth}>{t("module.hierarchy.tree.more_items")}</TreeNote>}
    </>
  );
});

const WorkItemRow = observer(function WorkItemRow(props: TScope & { issue: TBaseIssue; depth: number }) {
  const { issue, depth, workspaceSlug, projectId, sourceIds } = props;
  const [isOpen, setIsOpen] = useState(false);
  const { getStateById } = useProjectState();
  const { getProjectIdentifierById } = useProject();
  const { getModuleById } = useModule();
  const state = getStateById(issue.state_id);
  const identifier = getProjectIdentifierById(projectId);
  // a sub-work item with a module of its own counts there, not in this branch
  const elsewhere =
    !!issue.module_ids?.length && !issue.module_ids.some((id) => sourceIds.includes(id)) ? issue.module_ids : [];
  const href = generateWorkItemLink({
    workspaceSlug,
    projectId,
    issueId: issue.id,
    projectIdentifier: identifier,
    sequenceId: issue.sequence_id,
  });

  return (
    <>
      <TreeRow
        depth={depth}
        isOpen={isOpen}
        onToggle={issue.sub_issues_count > 0 ? () => setIsOpen(!isOpen) : undefined}
        toggleLabel={issue.name}
        className={elsewhere.length > 0 ? "opacity-60" : undefined}
      >
        {state && <StateGroupIcon stateGroup={state.group} color={state.color} className="size-3.5 shrink-0" />}
        <span className="shrink-0 text-tertiary">
          {identifier}-{issue.sequence_id}
        </span>
        <Link href={href} className="min-w-0 truncate text-primary hover:underline">
          {issue.name}
        </Link>
        {elsewhere.length > 0 && (
          <span className="ml-auto max-w-48 shrink-0 truncate rounded-sm bg-surface-2 px-1.5 text-tertiary">
            {elsewhere.map((id) => getModuleById(id)?.name).join(", ")}
          </span>
        )}
      </TreeRow>
      {isOpen && <SubWorkItems {...props} parentId={issue.id} depth={depth + 1} />}
    </>
  );
});

function SubWorkItems(props: TScope & { parentId: string; depth: number }) {
  const { workspaceSlug, projectId, parentId, depth } = props;
  const { t } = useTranslation();
  const { data, error } = useSWR(`MODULE_TREE_SUB_ITEMS_${parentId}`, () =>
    issueService.subIssues(workspaceSlug, projectId, parentId)
  );

  if (error) return <TreeNote depth={depth}>{t("module.hierarchy.tree.load_failed")}</TreeNote>;
  if (!data) return <TreeNote depth={depth}>{t("common.loading")}</TreeNote>;

  return (
    <>
      {(data.sub_issues as TBaseIssue[]).map((issue) => (
        <WorkItemRow key={issue.id} {...props} issue={issue} depth={depth} />
      ))}
    </>
  );
}
