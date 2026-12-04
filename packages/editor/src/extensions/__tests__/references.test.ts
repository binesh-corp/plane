/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { Editor } from "@tiptap/core";
import { PluginKey } from "@tiptap/pm/state";
import { StarterKit } from "@tiptap/starter-kit";
import { Suggestion } from "@tiptap/suggestion";
import { afterEach, describe, expect, it } from "vitest";
// extensions
import { CustomLinkExtension } from "@/extensions/custom-link";
import { insertReferenceLink, isReferenceTriggerAllowed } from "@/extensions/references/utils";
import type { TReferenceTrigger } from "@/extensions/references/utils";

let editor: Editor;

afterEach(() => editor?.destroy());

const make = (content: string) => {
  editor = new Editor({ extensions: [StarterKit.configure({ link: false }), CustomLinkExtension], content });
  editor.commands.focus("end");
  return editor;
};

/** the range of the trigger and what follows it at the end of the document */
const lastRange = (typed: string) => {
  const to = editor.state.selection.to;
  return { from: to - typed.length, to };
};

const isAllowed = (content: string, typed: string) => {
  make(content);
  return isReferenceTriggerAllowed(editor.state, lastRange(typed), typed[0] as TReferenceTrigger);
};

describe("reference triggers", () => {
  it("opens at the start of a word", () => {
    expect(isAllowed("<p>!log</p>", "!log")).toBe(true);
    expect(isAllowed("<p>see #bug</p>", "#bug")).toBe(true);
    expect(isAllowed("<p>سلام !ورود</p>", "!ورود")).toBe(true);
  });

  it("stays closed in the middle of a word, even across a formatting boundary", () => {
    expect(isAllowed("<p>wow!log</p>", "!log")).toBe(false);
    expect(isAllowed("<p><strong>issue</strong>#12</p>", "#12")).toBe(false);
  });

  it("leaves markdown and code alone", () => {
    expect(isAllowed("<p>##</p>", "##")).toBe(false);
    expect(isAllowed("<p>![alt</p>", "![alt")).toBe(false);
    expect(isAllowed("<p>a !=</p>", "!=")).toBe(false);
    expect(isAllowed("<pre><code>#include</code></pre>", "#include")).toBe(false);
    expect(isAllowed("<p><code>#tag</code></p>", "#tag")).toBe(false);
    expect(isAllowed('<p><a href="/x">#bug</a></p>', "#bug")).toBe(false);
  });

  it("is dismissed by a space, so `# ` still starts a heading", () => {
    const queries: string[] = [];
    let isOpen = false;
    make("<p></p>");
    editor.registerPlugin(
      Suggestion({
        editor,
        char: "#",
        pluginKey: new PluginKey("test"),
        allowedPrefixes: [" "],
        render: () => ({
          onStart: (props) => {
            isOpen = true;
            queries.push(props.query);
          },
          onExit: () => {
            isOpen = false;
          },
        }),
      })
    );
    const type = (text: string) => {
      const { from, to } = editor.state.selection;
      const handled = editor.view.someProp("handleTextInput", (handle) =>
        handle(editor.view, from, to, text, () => editor.state.tr.insertText(text))
      );
      if (!handled) editor.commands.insertContent(text);
    };

    type("#");
    type(" ");

    // the second paragraph is the editor's trailing node
    expect(editor.getHTML()).toBe("<h1></h1><p></p>");
    expect(isOpen).toBe(false);
  });
});

describe("inserting a reference", () => {
  it("replaces the typed text with a link and an unlinked space", () => {
    make("<p>see !log</p>");

    insertReferenceLink(editor, lastRange("!log"), { href: "/acme/browse/AAA-1/", text: "AAA-1 login" });
    editor.commands.insertContent("now");

    const html = editor.getHTML();
    expect(html).toContain('href="/acme/browse/AAA-1/"');
    expect(html).toMatch(/>AAA-1 login<\/a> now<\/p>/);

    // saved and loaded again
    editor.commands.setContent(html);
    expect(editor.getHTML()).toContain('href="/acme/browse/AAA-1/"');
  });
});
