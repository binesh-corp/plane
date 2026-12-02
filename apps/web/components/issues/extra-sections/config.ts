/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

export const WORK_ITEM_SECTIONS_FLAG_CODE = "work_item_extra_sections";

export const WORK_ITEM_SECTIONS = [
  {
    key: "technical_notes_html",
    labelKey: "issue.extra_sections.technical_notes.label",
    placeholderKey: "issue.extra_sections.technical_notes.placeholder",
  },
  {
    key: "agent_instructions_html",
    labelKey: "issue.extra_sections.agent_instructions.label",
    placeholderKey: "issue.extra_sections.agent_instructions.placeholder",
  },
] as const;
