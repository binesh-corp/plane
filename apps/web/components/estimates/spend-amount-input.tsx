/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useState } from "react";
// plane imports
import { Input, InputGroup } from "@makeplane/propel/components/input";

type Props = {
  /** The stored amount, as the API sends it (e.g. "27.50"), or empty. */
  value: string;
  /** Unit or currency shown after the number. */
  suffix: string;
  label: string;
  /** Shown while nothing is typed, e.g. an amount worked out elsewhere. */
  placeholder?: string;
  disabled: boolean;
  onSave: (amount: string) => void;
};

const trimZeros = (value: string) => (value ? String(Number(value)) : "");

/** A typed spend amount, saved when the field loses focus or on Enter. Remount it when the stored value changes. */
export function SpendAmountInput(props: Props) {
  const { value, suffix, label, placeholder = "0", disabled, onSave } = props;
  const [draft, setDraft] = useState(trimZeros(value));

  const commit = () => {
    if (draft === trimZeros(value)) return;
    if (draft !== "" && !(Number(draft) >= 0)) {
      setDraft(trimZeros(value));
      return;
    }
    onSave(draft);
  };

  return (
    <div className="flex w-full min-w-0 items-center gap-1" dir="ltr">
      <div className="min-w-0 flex-1">
        <InputGroup size="md">
          <Input
            size="md"
            type="number"
            min={0}
            step="any"
            aria-label={label}
            placeholder={placeholder}
            disabled={disabled}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={commit}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
            }}
          />
        </InputGroup>
      </div>
      <span className="shrink-0 text-caption-sm-regular text-tertiary">{suffix}</span>
    </div>
  );
}
