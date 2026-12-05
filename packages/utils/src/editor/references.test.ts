/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { describe, expect, it } from "vitest";
import { labelReferenceHref, moduleReferenceHref, newLabelName, workItemReferenceHref } from "./references";

describe("comment references", () => {
  it("links to the work item, the module and the filtered work items of a label", () => {
    expect(workItemReferenceHref("acme", "AAA", 12)).toBe("/acme/browse/AAA-12/");
    expect(moduleReferenceHref("acme", "p1", "m1")).toBe("/acme/projects/p1/modules/m1/");
    expect(labelReferenceHref("acme", "p1", "l1")).toBe("/acme/projects/p1/issues/?label=l1");
  });

  it("offers a new label unless the current project already has the name", () => {
    const labels = [
      { name: "Bug", project_id: "p1" },
      { name: "design", project_id: "p2" },
    ];

    expect(newLabelName("bug", labels, "p1")).toBeNull();
    expect(newLabelName("design", labels, "p1")).toBe("design");
    expect(newLabelName("  ", labels, "p1")).toBeNull();
  });
});
