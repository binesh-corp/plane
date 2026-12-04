/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { Extension } from "@tiptap/core";
import type { Editor } from "@tiptap/core";
import { PluginKey } from "@tiptap/pm/state";
import { ReactRenderer } from "@tiptap/react";
import { Suggestion } from "@tiptap/suggestion";
import type { SuggestionOptions, SuggestionProps } from "@tiptap/suggestion";
// constants
import { CORE_EXTENSIONS } from "@/constants/extension";
// helpers
import { updateFloatingUIFloaterPosition } from "@/helpers/floating-ui";
import type { CommandListInstance } from "@/helpers/tippy";
// types
import type { TReferenceHandler, TReferenceSuggestion } from "@/types";
// local imports
import { ReferencesDropdown } from "./dropdown";
import type { ReferencesDropdownProps } from "./dropdown";
import { insertReferenceLink, isReferenceTriggerAllowed } from "./utils";
import type { TReferenceTrigger } from "./utils";

const noCleanup = () => {};

const renderDropdown =
  (handler: TReferenceHandler, search: TReferenceHandler["searchItems"]): SuggestionOptions["render"] =>
  () => {
    let component: ReactRenderer<CommandListInstance, ReferencesDropdownProps> | null = null;
    let cleanup: () => void = noCleanup;
    let editorRef: Editor | null = null;

    // while armed, Enter picks the highlighted row instead of submitting the comment
    const setArmed = (isArmed: boolean) => {
      if (isArmed) editorRef?.commands.addActiveDropbarExtension(CORE_EXTENSIONS.REFERENCES);
      else editorRef?.commands.removeActiveDropbarExtension(CORE_EXTENSIONS.REFERENCES);
    };

    const handleClose = () => {
      cleanup();
      component?.element.remove();
      component?.destroy();
      component = null;
      setArmed(false);
    };

    const buildProps = (props: SuggestionProps<unknown, TReferenceSuggestion>): ReferencesDropdownProps => ({
      query: props.query,
      onSelect: props.command,
      onArmedChange: setArmed,
      onClose: handleClose,
      search,
      loadingText: handler.loadingText,
      emptyText: handler.emptyText,
    });

    return {
      onStart: (props) => {
        editorRef = props.editor;
        component = new ReactRenderer<CommandListInstance, ReferencesDropdownProps>(ReferencesDropdown, {
          props: buildProps(props),
          editor: props.editor,
          className: "fixed z-[100]",
        });
        if (!props.clientRect) return;
        cleanup = updateFloatingUIFloaterPosition(props.editor, component.element as HTMLElement).cleanup;
      },
      onUpdate: (props) => {
        if (!component) return;
        component.updateProps(buildProps(props));
        if (!props.clientRect) return;
        cleanup();
        cleanup = updateFloatingUIFloaterPosition(props.editor, component.element as HTMLElement).cleanup;
      },
      onKeyDown: ({ event }) => {
        if (!component) return false;
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          handleClose();
          return true;
        }
        const isHandled = component.ref?.onKeyDown({ event }) ?? false;
        if (isHandled) {
          event.preventDefault();
          event.stopPropagation();
        }
        return isHandled;
      },
      onExit: handleClose,
    };
  };

const buildSuggestion = (editor: Editor, handler: TReferenceHandler, char: TReferenceTrigger) =>
  Suggestion<unknown, TReferenceSuggestion>({
    editor,
    char,
    pluginKey: new PluginKey(`${CORE_EXTENSIONS.REFERENCES}-${char}`),
    allowedPrefixes: [" "],
    allow: ({ state, range }) => handler.isEnabled() && isReferenceTriggerAllowed(state, range, char),
    command: ({ editor: currentEditor, range, props }) => {
      const typed = currentEditor.state.doc.textBetween(range.from, range.to);
      void (async () => {
        const link = await props.select();
        if (!link || currentEditor.isDestroyed) return;
        // creating a tag takes a moment; if the text moved meanwhile, leave it and insert at the cursor
        const { doc, selection } = currentEditor.state;
        const isUnchanged = range.to <= doc.content.size && doc.textBetween(range.from, range.to) === typed;
        insertReferenceLink(currentEditor, isUnchanged ? range : { from: selection.from, to: selection.to }, link);
      })();
    },
    render: renderDropdown(handler, char === "!" ? handler.searchItems : handler.searchTags),
  });

/** `!` links to a work item or module, `#` links to a tag. */
export const ReferenceSuggestionsExtension = (handler: TReferenceHandler) =>
  Extension.create({
    name: CORE_EXTENSIONS.REFERENCES,

    addProseMirrorPlugins() {
      return [buildSuggestion(this.editor, handler, "!"), buildSuggestion(this.editor, handler, "#")];
    },
  });
