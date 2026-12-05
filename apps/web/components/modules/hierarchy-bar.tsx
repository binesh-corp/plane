/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useEffect } from "react";
import { observer } from "mobx-react";
import Link from "next/link";
// plane imports
import { Switch } from "@makeplane/propel/components/switch";
import { useTranslation } from "@plane/i18n";
import { EIssuesStoreType } from "@plane/types";
import { getEffectiveParentId } from "@plane/utils";
// hooks
import { useIssues } from "@/hooks/store/use-issues";
import { useModule } from "@/hooks/store/use-module";

type Props = {
  workspaceSlug: string;
  projectId: string;
  moduleId: string;
};

/** Above a module's work items: where it sits in the tree, its sub-modules and the roll-up switch. */
export const ModuleHierarchyBar = observer(function ModuleHierarchyBar(props: Props) {
  const { workspaceSlug, projectId, moduleId } = props;
  // hooks
  const { t } = useTranslation();
  const {
    getAllProjectModules,
    getVisibleModuleLevels,
    getModuleById,
    hasHierarchyPlan,
    showDescendants,
    setShowDescendants,
    fetchModules,
    fetchedMap,
  } = useModule();
  const { issues } = useIssues(EIssuesStoreType.MODULE);
  // derived values
  const all = getAllProjectModules(projectId);
  const byId = Object.fromEntries(all.map((m) => [m.id, m]));
  const levels = getVisibleModuleLevels(projectId);
  const ancestors: string[] = [];
  let currentId = byId[moduleId] ? getEffectiveParentId(moduleId, byId, levels) : null;
  while (currentId && byId[currentId]) {
    ancestors.unshift(currentId);
    currentId = getEffectiveParentId(currentId, byId, levels);
  }
  const children = all.filter(
    (m) => !m.archived_at && levels.includes(m.level) && getEffectiveParentId(m.id, byId, levels) === moduleId
  );
  const isInPlan = hasHierarchyPlan(workspaceSlug);

  useEffect(() => {
    if (!fetchedMap[projectId]) void fetchModules(workspaceSlug, projectId);
  }, [workspaceSlug, projectId, fetchedMap, fetchModules]);

  if (!isInPlan && ancestors.length === 0 && children.length === 0) return null;

  const link = (id: string) => (
    <Link
      key={id}
      href={`/${workspaceSlug}/projects/${projectId}/modules/${id}`}
      className="max-w-48 truncate text-secondary hover:text-primary hover:underline"
    >
      {getModuleById(id)?.name}
    </Link>
  );

  const toggle = () => {
    setShowDescendants(!showDescendants);
    void issues.fetchIssuesWithExistingPagination(workspaceSlug, projectId, "mutation", moduleId);
  };

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-subtle px-4 py-2 text-body-xs-regular">
      {ancestors.length > 0 && (
        <nav aria-label={t("module.hierarchy.parent")} className="flex items-center gap-1 text-tertiary">
          {ancestors.map((id) => (
            <span key={id} className="flex items-center gap-1">
              {link(id)} ›
            </span>
          ))}
          <span className="max-w-48 truncate text-primary">{getModuleById(moduleId)?.name}</span>
        </nav>
      )}
      {children.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-tertiary">
          <span>{t("module.hierarchy.sub_modules")}:</span>
          {children.map((m) => link(m.id))}
        </div>
      )}
      {isInPlan && (
        // not pushed to the far edge: the details panel overlays that side
        <div className="flex items-center gap-2 text-secondary">
          <span>{t("module.hierarchy.show_descendants")}</span>
          <Switch
            size="sm"
            checked={showDescendants}
            onCheckedChange={toggle}
            aria-label={t("module.hierarchy.show_descendants")}
          />
        </div>
      )}
    </div>
  );
});
