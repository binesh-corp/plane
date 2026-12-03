/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useEffect } from "react";
import { observer } from "mobx-react";
import useSWR from "swr";
// plane imports
import { useTranslation } from "@plane/i18n";
import { getModulePath } from "@plane/utils";
// hooks
import { useModule } from "@/hooks/store/use-module";
// services
import { ModuleService } from "@/services/module.service";

const moduleService = new ModuleService();

type Props = {
  workspaceSlug: string;
  projectId: string;
  issueId: string;
  parentId: string;
};

/** Under the module picker of a sub-work item without a module of its own: the one it counts in. */
export const InheritedModule = observer(function InheritedModule(props: Props) {
  const { workspaceSlug, projectId, issueId, parentId } = props;
  // hooks
  const { t } = useTranslation();
  const { getAllProjectModules, getVisibleModuleLevels, fetchModules, fetchedMap, ensureHierarchyAccess } = useModule();
  // the server walks the parents, which are not necessarily loaded here
  const { data } = useSWR(
    `ISSUE_EFFECTIVE_MODULES_${issueId}_${parentId}`,
    async () =>
      (await ensureHierarchyAccess(workspaceSlug))
        ? moduleService.getEffectiveModules(workspaceSlug, projectId, issueId)
        : null,
    { shouldRetryOnError: false }
  );
  const isInherited = !!data?.inherited_from && data.module_ids.length > 0;

  useEffect(() => {
    if (isInherited && !fetchedMap[projectId]) void fetchModules(workspaceSlug, projectId);
  }, [isInherited, fetchedMap, fetchModules, workspaceSlug, projectId]);

  if (!data || !isInherited) return null;

  const byId = Object.fromEntries(getAllProjectModules(projectId).map((m) => [m.id, m]));
  const levels = getVisibleModuleLevels(projectId);
  const paths = data.module_ids.map((id) => getModulePath(id, byId, levels)).filter(Boolean);
  if (paths.length === 0) return null;

  return (
    <p className="px-2 text-caption-md-regular text-tertiary">
      {t("module.hierarchy.inherited", { modules: paths.join(", ") })}
    </p>
  );
});
