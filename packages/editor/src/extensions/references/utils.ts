/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { Editor, Range } from "@tiptap/core";
import type { EditorState } from "@tiptap/pm/state";
// constants
import { CORE_EXTENSIONS } from "@/constants/extension";
// types
import type { TReferenceLink } from "@/types";

export type TReferenceTrigger = "!" | "#";

/** queries that mean the user is writing something else: `!!`, `![alt](…)`, `!=`, `##` */
const NOT_A_QUERY: Record<TReferenceTrigger, RegExp> = {
  "!": /^[![=]/,
  "#": /^#/,
};

/** Whether the trigger typed at `range` opens the suggestions: only at the start of a word, in ordinary text. */
export function isReferenceTriggerAllowed(state: EditorState, range: Range, char: TReferenceTrigger): boolean {
  const $from = state.doc.resolve(range.from);
  if ($from.parent.type.spec.code) return false;

  // the suggestion matcher only sees the last text node, so a mark boundary would pass for a word boundary
  const before = state.doc.textBetween($from.start(), range.from, "\n", " ").slice(-1);
  if (before !== "" && !/\s/.test(before)) return false;

  const query = state.doc.textBetween(range.from, range.to).slice(char.length);
  if (NOT_A_QUERY[char].test(query)) return false;

  return ![CORE_EXTENSIONS.CODE_INLINE, CORE_EXTENSIONS.CUSTOM_LINK].some((name) => {
    const mark = state.schema.marks[name];
    return !!mark && state.doc.rangeHasMark(range.from, range.to, mark);
  });
}

/** Replaces `range` with a link followed by an unlinked space. */
export function insertReferenceLink(editor: Editor, range: Range, link: TReferenceLink) {
  editor
    .chain()
    .focus()
    .insertContentAt(range, [
      { type: "text", text: link.text, marks: [{ type: CORE_EXTENSIONS.CUSTOM_LINK, attrs: { href: link.href } }] },
      { type: "text", text: " " },
    ])
    .run();
}
