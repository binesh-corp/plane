/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useState } from "react";
import Link from "next/link";
// plane imports
import { Icon } from "@makeplane/propel/components/icon";
import { IconButton } from "@makeplane/propel/components/icon-button";
import { Popover, PopoverContent, PopoverTrigger } from "@makeplane/propel/components/popover";
import { TextAreaField } from "@makeplane/propel/components/text-area-field";
import { ChevronDownOutline, DeleteOutline, PauseOutline, PlayOutline, StopOutline } from "@makeplane/propel/icons";
import { setToast } from "@plane/blocks/toast";
import { useTranslation } from "@plane/i18n";
import type { TActiveTimer } from "@plane/types";
import { cn, generateWorkItemLink } from "@plane/utils";
// hooks
import { useRunningTimersSync } from "@/hooks/use-running-timers";
import { useTimeTracking } from "@/hooks/use-time-tracking";
// components
import { formatTimerClock, TimeDialog } from "./time-dialog";
import { useStartTimer } from "./use-start-timer";

const isTicking = (timer: TActiveTimer) => timer.is_running && !timer.is_paused;

const identifierOf = (timer: TActiveTimer) => `${timer.project_identifier}-${timer.issue_sequence_id}`;

const linkOf = (workspaceSlug: string, timer: TActiveTimer) =>
  generateWorkItemLink({
    workspaceSlug,
    projectId: timer.project_id,
    issueId: timer.issue_id,
    projectIdentifier: timer.project_identifier,
    sequenceId: timer.issue_sequence_id,
  });

function StatusDot({ timer }: { timer: TActiveTimer }) {
  const { t } = useTranslation();
  const label = isTicking(timer) ? t("issue.time_log.running") : t("issue.time_log.paused");

  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={cn("size-2 shrink-0 rounded-full", isTicking(timer) ? "bg-success-primary" : "bg-warning-primary")}
    />
  );
}

type TControlsProps = {
  timer: TActiveTimer;
  onPause: (timer: TActiveTimer) => void;
  onResume: (timer: TActiveTimer) => void;
  onStop: (timer: TActiveTimer) => void;
};

function TimerControls(props: TControlsProps) {
  const { timer, onPause, onResume, onStop } = props;
  const { t } = useTranslation();
  const ticking = isTicking(timer);

  return (
    <>
      <IconButton
        type="button"
        variant="ghost"
        size="sm"
        aria-label={ticking ? t("issue.time_log.pause") : t("issue.time_log.resume")}
        onClick={() => (ticking ? onPause(timer) : onResume(timer))}
        icon={<Icon icon={ticking ? PauseOutline : PlayOutline} />}
      />
      <IconButton
        type="button"
        variant="ghost"
        size="sm"
        aria-label={t("issue.time_log.stop")}
        onClick={() => onStop(timer)}
        icon={<Icon icon={StopOutline} />}
      />
    </>
  );
}

type Props = {
  workspaceSlug: string;
};

/** The user's active timer in the top bar, with any paused ones in its menu. */
export function HeaderTimer(props: Props) {
  const { workspaceSlug } = props;
  // translation
  const { t } = useTranslation();
  // states
  const [isListOpen, setIsListOpen] = useState(false);
  const [dialog, setDialog] = useState<{ type: "stop" | "discard"; timerId: string } | null>(null);
  const [note, setNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  // timers
  const { activeTimers, pauseTimer, stopTimer, cancelTimer, refetchTimers } = useTimeTracking(workspaceSlug);
  const { startTimer, switchTimerDialog } = useStartTimer(workspaceSlug);
  // the badges on work item views are kept current from here, as the header is always shown
  useRunningTimersSync(workspaceSlug);
  // derived values, the running timer first
  const timers = [...activeTimers.filter(isTicking), ...activeTimers.filter((timer) => !isTicking(timer))];
  const primary = timers[0];
  const dialogTimer = activeTimers.find((timer) => timer.id === dialog?.timerId);

  const showError = () => setToast({ type: "error", title: t("error"), message: t("issue.time_log.action_error") });

  const run = async (action: () => Promise<unknown>) => {
    try {
      setIsSubmitting(true);
      await action();
      return true;
    } catch {
      showError();
      // the timer may have changed elsewhere
      await refetchTimers();
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const openDialog = (type: "stop" | "discard", timer: TActiveTimer) => {
    setIsListOpen(false);
    setNote("");
    setDialog({ type, timerId: timer.id });
  };

  const handleSubmit = async () => {
    if (!dialog || !dialogTimer) return;
    const { project_id: projectId, issue_id: issueId } = dialogTimer;
    const succeeded = await run(() =>
      dialog.type === "stop" ? stopTimer(projectId, issueId, note) : cancelTimer(projectId, issueId)
    );
    if (succeeded) setDialog(null);
  };

  const controls = {
    onPause: (timer: TActiveTimer) => void run(() => pauseTimer(timer.project_id, timer.issue_id)),
    onResume: (timer: TActiveTimer) => {
      setIsListOpen(false);
      void run(() => startTimer(timer.project_id, timer.issue_id));
    },
    onStop: (timer: TActiveTimer) => openDialog("stop", timer),
  };

  return (
    <>
      {switchTimerDialog}
      {primary && (
        // a clock and its controls read left to right, whatever the text direction
        <div
          dir="ltr"
          className="flex h-7 shrink-0 items-center gap-1 rounded-lg border border-subtle-1 bg-layer-2 pr-0.5 pl-2"
        >
          <StatusDot timer={primary} />
          <Link
            href={linkOf(workspaceSlug, primary)}
            title={primary.issue_name}
            className="hidden text-caption-md-medium whitespace-nowrap text-secondary hover:text-primary xl:inline"
          >
            {identifierOf(primary)}
          </Link>
          <span className="text-body-xs-medium text-primary tabular-nums">
            {formatTimerClock(primary.elapsed_seconds)}
          </span>
          <div className="hidden items-center lg:flex">
            <TimerControls timer={primary} {...controls} />
          </div>
          <Popover open={isListOpen} onOpenChange={setIsListOpen}>
            <PopoverTrigger
              aria-label={t("issue.time_log.active_timers")}
              render={
                <button
                  type="button"
                  className="flex h-6 items-center gap-0.5 rounded-sm px-1 text-secondary outline-none hover:bg-layer-1-hover focus-visible:ring-2 focus-visible:ring-accent-strong"
                >
                  {timers.length > 1 && <span className="text-caption-sm-medium">{timers.length}</span>}
                  <ChevronDownOutline className="size-3.5" />
                </button>
              }
            />
            <PopoverContent variant="rich" side="bottom" align="end">
              <div className="w-80 space-y-2">
                <span className="text-body-xs-medium text-primary">{t("issue.time_log.active_timers")}</span>
                <ul className="max-h-72 divide-y divide-subtle overflow-y-auto">
                  {timers.map((timer) => (
                    <li key={timer.id} className="flex flex-col gap-1 py-2">
                      <Link
                        href={linkOf(workspaceSlug, timer)}
                        onClick={() => setIsListOpen(false)}
                        className="flex min-w-0 items-center gap-1.5 text-body-xs-regular text-primary hover:underline"
                      >
                        <span className="shrink-0 text-tertiary">{identifierOf(timer)}</span>
                        <span className="truncate">{timer.issue_name}</span>
                      </Link>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <StatusDot timer={timer} />
                          <span className="text-body-xs-medium text-primary tabular-nums">
                            {formatTimerClock(timer.elapsed_seconds)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <TimerControls timer={timer} {...controls} />
                          <IconButton
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-label={t("issue.time_log.discard")}
                            onClick={() => openDialog("discard", timer)}
                            icon={<Icon icon={DeleteOutline} />}
                          />
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </PopoverContent>
          </Popover>
        </div>
      )}

      <TimeDialog
        isOpen={dialog?.type === "stop" && !!dialogTimer}
        title={t("issue.time_log.stop_title")}
        submitLabel={t("save")}
        isSubmitting={isSubmitting}
        onClose={() => setDialog(null)}
        onSubmit={() => void handleSubmit()}
      >
        <p className="truncate text-body-xs-regular text-secondary">
          {dialogTimer && `${identifierOf(dialogTimer)} ${dialogTimer.issue_name}`}
        </p>
        <div className="flex items-center justify-between gap-3">
          <span className="text-body-xs-medium text-secondary">{t("issue.time_log.session_duration")}</span>
          <span className="text-h5-medium text-primary">{formatTimerClock(dialogTimer?.elapsed_seconds ?? 0)}</span>
        </div>
        <TextAreaField
          size="lg"
          autoResize
          maxRows={6}
          name="header-timer-note"
          label={t("issue.time_log.note")}
          placeholder={t("issue.time_log.note_placeholder")}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </TimeDialog>

      <TimeDialog
        isOpen={dialog?.type === "discard" && !!dialogTimer}
        title={t("issue.time_log.discard")}
        submitLabel={t("delete")}
        isDestructive
        isSubmitting={isSubmitting}
        onClose={() => setDialog(null)}
        onSubmit={() => void handleSubmit()}
      >
        <p className="text-body-xs-regular text-secondary">{t("issue.time_log.discard_confirm")}</p>
      </TimeDialog>
    </>
  );
}
