/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useEffect, useState } from "react";
// plane imports
import { TextAreaField } from "@makeplane/propel/components/text-area-field";
import { setToast } from "@plane/blocks/toast";
import { useTranslation } from "@plane/i18n";
import type { TTimerConflict } from "@plane/types";
// services
import { timeTrackingService } from "@/services/time-tracking.service";
// components
import { formatTimerClock, TimeDialog } from "./time-dialog";

type TTarget = { projectId: string; issueId: string };
type TPendingSwitch = { running: TTimerConflict; target: TTarget };

/** The timer in the way, when a start was refused because another one is running. */
const conflictOf = (error: unknown): TTimerConflict | undefined => {
  const data = error as { code?: string; active_timer?: TTimerConflict } | undefined;
  return data?.code === "timer_already_running" ? data.active_timer : undefined;
};

const announceChange = () => window.dispatchEvent(new CustomEvent("plane_timer_change"));

/**
 * Starts or resumes a timer. A user has one running timer at a time, so when another one
 * is running the returned dialog asks to stop it first.
 */
export function useStartTimer(workspaceSlug: string) {
  // translation
  const { t } = useTranslation();
  // states
  const [pending, setPending] = useState<TPendingSwitch | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [note, setNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // the timer in the way keeps running while the dialog is open
  useEffect(() => {
    if (!pending) return;
    const openedAt = Date.now();
    const base = pending.running.elapsed_seconds;
    setElapsed(base);
    const interval = setInterval(() => setElapsed(base + Math.floor((Date.now() - openedAt) / 1000)), 1000);
    return () => clearInterval(interval);
  }, [pending]);

  const startTimer = async (projectId: string, issueId: string) => {
    try {
      await timeTrackingService.startTimer(workspaceSlug, projectId, issueId);
    } catch (error) {
      const running = conflictOf(error);
      if (!running) throw error;
      setNote("");
      setPending({ running, target: { projectId, issueId } });
      return;
    }
    setPending(null);
    announceChange();
  };

  const handleSwitch = async () => {
    if (!pending) return;
    const { running, target } = pending;
    try {
      setIsSubmitting(true);
      await timeTrackingService.stopTimer(running.workspace_slug, running.project_id, running.issue_id, note);
      announceChange();
      // asks again should yet another timer be running
      await startTimer(target.projectId, target.issueId);
    } catch {
      setToast({ type: "error", title: t("error"), message: t("issue.time_log.action_error") });
    } finally {
      setIsSubmitting(false);
    }
  };

  const switchTimerDialog = (
    <TimeDialog
      isOpen={pending !== null}
      title={t("issue.time_log.switch_title")}
      submitLabel={t("issue.time_log.switch_confirm")}
      isSubmitting={isSubmitting}
      onClose={() => setPending(null)}
      onSubmit={() => void handleSwitch()}
    >
      <p className="text-body-xs-regular text-secondary">
        {t("issue.time_log.switch_message", {
          workItem: `${pending?.running.issue_identifier} ${pending?.running.issue_name}`,
        })}
      </p>
      <div className="flex items-center justify-between gap-3">
        <span className="text-body-xs-medium text-secondary">{t("issue.time_log.session_duration")}</span>
        <span className="text-h5-medium text-primary">{formatTimerClock(elapsed)}</span>
      </div>
      <TextAreaField
        size="lg"
        autoResize
        maxRows={6}
        name="switch-note"
        label={t("issue.time_log.note")}
        placeholder={t("issue.time_log.note_placeholder")}
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />
    </TimeDialog>
  );

  return { startTimer, switchTimerDialog };
}
