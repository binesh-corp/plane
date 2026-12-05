/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { FormEvent } from "react";
// plane imports
import { Button } from "@makeplane/propel/components/button";
import {
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogHeading,
  DialogMain,
  DialogTitle,
} from "@makeplane/propel/components/dialog";
import { useTranslation } from "@plane/i18n";

export const formatTimerClock = (totalSeconds: number) =>
  [Math.floor(totalSeconds / 3600), Math.floor((totalSeconds % 3600) / 60), totalSeconds % 60]
    .map((part) => part.toString().padStart(2, "0"))
    .join(":");

type TTimeDialogProps = {
  isOpen: boolean;
  title: string;
  submitLabel: string;
  isSubmitting: boolean;
  isSubmitDisabled?: boolean;
  isDestructive?: boolean;
  onClose: () => void;
  onSubmit: () => void;
  children: React.ReactNode;
};

export function TimeDialog(props: TTimeDialogProps) {
  const { isOpen, title, submitLabel, isSubmitting, isSubmitDisabled, isDestructive, onClose, onSubmit, children } =
    props;
  const { t } = useTranslation();

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit();
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent size="xs">
        {/* `data-compact-dialog` narrows this popup below the kit's smallest width, see globals.css */}
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col" data-compact-dialog>
          <DialogMain>
            <DialogHeader>
              <DialogHeading>
                <DialogTitle>{title}</DialogTitle>
              </DialogHeading>
            </DialogHeader>
            <DialogBody tabIndex={0}>
              <div className="space-y-4">{children}</div>
            </DialogBody>
          </DialogMain>
          <DialogActions>
            <Button type="button" variant="secondary" size="md" stretch="auto" label={t("cancel")} onClick={onClose} />
            <Button
              type="submit"
              variant={isDestructive ? "danger" : "primary"}
              size="md"
              stretch="auto"
              label={submitLabel}
              loading={isSubmitting}
              disabled={isSubmitDisabled}
            />
          </DialogActions>
        </form>
      </DialogContent>
    </Dialog>
  );
}
