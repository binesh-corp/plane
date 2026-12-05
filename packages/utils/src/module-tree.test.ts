/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { describe, expect, it } from "vitest";
import type { TModuleLevel } from "@plane/types";
import {
  buildModuleTree,
  getAllowedModuleLevels,
  getAllowedParentModules,
  getDefaultModuleLevel,
  getEffectiveParentId,
  getModulePath,
  getProjectModuleLevels,
  sortModulesAsTree,
} from "./module-tree";

const node = (id: string, level: TModuleLevel, parent_id: string | null = null, archived_at: string | null = null) => ({
  id,
  name: id.toUpperCase(),
  level,
  parent_id,
  archived_at,
});

const list = [node("f", "feature", "s"), node("s", "story", "e"), node("e", "epic"), node("loose", "feature")];
const byId = Object.fromEntries(list.map((m) => [m.id, m]));
const all: TModuleLevel[] = ["epic", "story", "feature"];

describe("module tree", () => {
  it("treats a project without switches as feature only", () => {
    expect(getProjectModuleLevels(undefined)).toEqual(["feature"]);
    expect(getProjectModuleLevels({ module_epic_enabled: true, module_feature_enabled: false })).toEqual(["epic"]);
  });

  it("skips a hidden or archived level and brings it back", () => {
    expect(getEffectiveParentId("f", byId, all)).toBe("s");
    expect(getEffectiveParentId("f", byId, ["epic", "feature"])).toBe("e");
    expect(getEffectiveParentId("f", byId, ["feature"])).toBeNull();
    expect(getEffectiveParentId("f", { ...byId, s: node("s", "story", "e", "2026-01-01") }, all)).toBe("e");
    expect(getModulePath("f", byId, ["epic", "feature"])).toBe("E / F");
  });

  it("does not loop on a broken chain", () => {
    const broken = { a: node("a", "epic", "b"), b: node("b", "epic", "a") };
    expect(getEffectiveParentId("a", broken, ["feature"])).toBeNull();
  });

  it("orders parents before children and leaves hidden levels out", () => {
    expect(sortModulesAsTree(list, byId, all).map((m) => m.id)).toEqual(["e", "s", "f", "loose"]);
    expect(sortModulesAsTree(list, byId, ["epic", "feature"]).map((m) => m.id)).toEqual(["e", "f", "loose"]);
  });

  it("offers only higher levels as parents", () => {
    expect(getAllowedParentModules(list, "story", all).map((m) => m.id)).toEqual(["e"]);
    expect(getAllowedParentModules(list, "epic", all)).toEqual([]);
  });

  it("keeps a module above its children and below its parent", () => {
    expect(getAllowedModuleLevels(all, list, byId.s)).toEqual(["epic", "story"]);
    expect(getAllowedModuleLevels(["feature"], list, byId.s)).toEqual(["story"]);
    expect(getAllowedModuleLevels(all, list)).toEqual(all);
    expect(getDefaultModuleLevel(all)).toBe("feature");
    expect(getDefaultModuleLevel(all, "epic")).toBe("story");
  });

  it("builds the tree of the shown modules, keeping their ancestors as context", () => {
    const { roots, hidden } = buildModuleTree(list, all, ["f", "loose"]);
    expect(roots.map((n) => [n.module.id, n.isContext])).toEqual([
      ["e", true],
      ["loose", false],
    ]);
    expect(roots[0].children[0].children[0].module.id).toBe("f");
    expect(hidden).toEqual([]);
  });

  it("hands the work of a hidden level to the visible module above it", () => {
    const withoutStory = buildModuleTree(list, ["epic", "feature"], ["e", "f", "loose"]);
    expect(withoutStory.roots[0].sourceIds).toEqual(["e", "s"]);
    expect(withoutStory.roots[0].children.map((n) => n.module.id)).toEqual(["f"]);

    const featureOnly = buildModuleTree(list, ["feature"], ["f", "loose"]);
    expect(featureOnly.roots.map((n) => n.module.id)).toEqual(["f", "loose"]);
    expect(featureOnly.hidden.map((m) => m.id)).toEqual(["s", "e"]);
  });
});
