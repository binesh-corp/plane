/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useState } from "react";
import { observer } from "mobx-react";
// plane imports
import { Switch } from "@makeplane/propel/components/switch";
import { ConfirmDialog } from "@plane/blocks/dialog";
import { setToast } from "@plane/blocks/toast";
import { MODULE_LEVELS } from "@plane/constants";
import { useTranslation } from "@plane/i18n";
import type { TModuleLevel, TModuleLevelSummary } from "@plane/types";
import { getProjectModuleLevels } from "@plane/utils";
// components
import { SettingsBoxedControlItem } from "@/components/settings/boxed-control-item";
// hooks
import { useProject } from "@/hooks/store/use-project";
import { useWorkspaceFeatureFlag } from "@/hooks/use-workspace-feature-flag";
// services
import { ModuleService } from "@/services/module.service";

const moduleService = new ModuleService();

type Props = {
  workspaceSlug: string;
  projectId: string;
};

type TPending = { level: (typeof MODULE_LEVELS)[number]; counts: TModuleLevelSummary[TModuleLevel] };

/** The Epic / Story / Feature switches of a project, shown under the modules toggle. */
export const ProjectModuleLevelSettings = observer(function ProjectModuleLevelSettings(props: Props) {
  const { workspaceSlug, projectId } = props;
  // states
  const [pending, setPending] = useState<TPending | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  // hooks
  const { t } = useTranslation();
  const { getProjectById, updateProject, fetchProjectDetails } = useProject();
  const isInPlan = useWorkspaceFeatureFlag(workspaceSlug)("module_hierarchy");
  // derived values
  const project = getProjectById(projectId);
  const levels = getProjectModuleLevels(project);
  const chain = [
    ...MODULE_LEVELS.filter((level) => levels.includes(level.value)).map((level) => t(level.i18n_label)),
    t("project_settings.features.modules.hierarchy.work_item"),
    t("project_settings.features.modules.hierarchy.sub_work_item"),
  ].join(" › ");

  const showError = (error: unknown) =>
    setToast({
      type: "error",
      title: t("toast.error"),
      message:
        (error as { error?: string } | undefined)?.error ??
        t("project_settings.features.modules.hierarchy.update_failed"),
    });

  const save = async (level: (typeof MODULE_LEVELS)[number], value: boolean) => {
    setIsSaving(true);
    try {
      await updateProject(workspaceSlug, projectId, { [level.projectProperty]: value });
      // a revalidation started before the save may have overwritten the store with the old value
      await fetchProjectDetails(workspaceSlug, projectId);
    } catch (error) {
      showError(error);
    } finally {
      setIsSaving(false);
      setPending(null);
    }
  };

  // switching off a level that holds modules asks first
  const handleToggle = async (level: (typeof MODULE_LEVELS)[number]) => {
    const isOn = levels.includes(level.value);
    if (!isOn) return save(level, true);
    try {
      const counts = (await moduleService.getLevelSummary(workspaceSlug, projectId))[level.value];
      if (counts.modules === 0) return save(level, false);
      setPending({ level, counts });
    } catch (error) {
      showError(error);
    }
  };

  return (
    <div className="mt-6 flex flex-col gap-3">
      <div>
        <h4 className="text-body-sm-semibold text-primary">{t("project_settings.features.modules.hierarchy.title")}</h4>
        <p className="text-body-xs-regular text-tertiary">
          {t("project_settings.features.modules.hierarchy.description")}
        </p>
        <p className="mt-2 text-body-xs-medium text-secondary">{chain}</p>
        {!isInPlan && (
          <p className="mt-1 text-body-xs-regular text-tertiary">
            {t("project_settings.features.modules.hierarchy.not_in_plan")}
          </p>
        )}
      </div>
      {MODULE_LEVELS.map((level) => {
        const isOn = levels.includes(level.value);
        const isLast = isOn && levels.length === 1;
        // without the plan only the way back to the default stays open
        const leavesDefault = level.value === "feature" ? isOn : !isOn;
        return (
          <SettingsBoxedControlItem
            key={level.value}
            title={t(level.i18n_label)}
            description={isLast ? t("project_settings.features.modules.hierarchy.last_level") : undefined}
            control={
              <Switch
                size="sm"
                checked={isOn}
                onCheckedChange={() => void handleToggle(level)}
                disabled={isSaving || isLast || !project?.module_view || (!isInPlan && leavesDefault)}
                aria-label={t(level.i18n_label)}
              />
            }
          />
        );
      })}
      <ConfirmDialog
        isOpen={!!pending}
        variant="warning"
        title={t("project_settings.features.modules.hierarchy.disable_title", {
          level: pending ? t(pending.level.i18n_label) : "",
        })}
        content={
          pending
            ? t("project_settings.features.modules.hierarchy.disable_body", {
                modules: pending.counts.modules,
                children: pending.counts.child_modules,
                items: pending.counts.work_items,
              })
            : ""
        }
        isSubmitting={isSaving}
        primaryButtonText={{
          loading: t("updating"),
          default: t("project_settings.features.modules.hierarchy.disable_confirm"),
        }}
        handleClose={() => setPending(null)}
        handleSubmit={async () => {
          if (pending) await save(pending.level, false);
        }}
      />
    </div>
  );
});
