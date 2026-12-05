/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// plane imports
import { MODULE_LEVELS } from "@plane/constants";
import type { IModule, IProject, TModuleLevel } from "@plane/types";

type TTreeModule = Pick<IModule, "id" | "name" | "level" | "parent_id" | "archived_at">;
type TModulesById = Record<string, TTreeModule | undefined>;
type TProjectLevels = Partial<
  Pick<IProject, "module_epic_enabled" | "module_story_enabled" | "module_feature_enabled">
>;

export const ALL_MODULE_LEVELS: TModuleLevel[] = MODULE_LEVELS.map((level) => level.value);

const rankOf = (level: TModuleLevel) => ALL_MODULE_LEVELS.indexOf(level);

/** The levels a project has switched on, highest first. Unknown switches mean the default: feature only. */
export const getProjectModuleLevels = (project: TProjectLevels | null | undefined): TModuleLevel[] =>
  MODULE_LEVELS.filter(({ value, projectProperty }) => project?.[projectProperty] ?? value === "feature").map(
    (level) => level.value
  );

/** The closest visible ancestor: its level is on and it is not archived. */
export const getEffectiveParentId = (moduleId: string, modules: TModulesById, levels: TModuleLevel[]) => {
  const seen = new Set([moduleId]);
  let parentId = modules[moduleId]?.parent_id;
  while (parentId && !seen.has(parentId)) {
    const parent = modules[parentId];
    if (!parent) return null;
    if (levels.includes(parent.level) && !parent.archived_at) return parentId;
    seen.add(parentId);
    parentId = parent.parent_id;
  }
  return null;
};

/** "Epic / Story / Feature": the visible ancestors of a module followed by the module itself. */
export const getModulePath = (moduleId: string, modules: TModulesById, levels: TModuleLevel[]) => {
  const names: string[] = [];
  let currentId: string | null = moduleId;
  while (currentId && modules[currentId]) {
    names.unshift(modules[currentId]!.name);
    currentId = getEffectiveParentId(currentId, modules, levels);
  }
  return names.join(" / ");
};

/** Visible modules in tree order, each parent before its children; siblings keep the order given. */
export const sortModulesAsTree = <T extends TTreeModule>(list: T[], modules: TModulesById, levels: TModuleLevel[]) => {
  const visible = list.filter((module) => levels.includes(module.level));
  const visibleIds = new Set(visible.map((module) => module.id));
  const children = new Map<string | null, T[]>();
  for (const module of visible) {
    const parentId = getEffectiveParentId(module.id, modules, levels);
    const key = parentId && visibleIds.has(parentId) ? parentId : null;
    children.set(key, [...(children.get(key) ?? []), module]);
  }
  const walk = (parentId: string | null): T[] =>
    (children.get(parentId) ?? []).flatMap((module) => [module].concat(walk(module.id)));
  return walk(null);
};

/** Modules that may become the parent of a module of the given level. */
export const getAllowedParentModules = <T extends TTreeModule>(
  list: T[],
  level: TModuleLevel,
  levels: TModuleLevel[],
  moduleId?: string
) =>
  list.filter(
    (module) =>
      module.id !== moduleId &&
      !module.archived_at &&
      levels.includes(module.level) &&
      rankOf(module.level) < rankOf(level)
  );

/** Levels an existing module may move to without ending up at or below one of its children. */
export const getAllowedModuleLevels = (
  levels: TModuleLevel[],
  list: TTreeModule[],
  module?: Pick<TTreeModule, "id" | "level">
) => {
  const childRanks = module ? list.filter((m) => m.parent_id === module.id).map((m) => rankOf(m.level)) : [];
  const lowest = Math.min(ALL_MODULE_LEVELS.length, ...childRanks);
  return ALL_MODULE_LEVELS.filter(
    (level) => level === module?.level || (levels.includes(level) && rankOf(level) < lowest)
  );
};

/** The level a new module starts with: right below its parent if it has one, else the lowest level on. */
export const getDefaultModuleLevel = (levels: TModuleLevel[], parentLevel?: TModuleLevel): TModuleLevel => {
  const below = parentLevel ? levels.filter((level) => rankOf(level) > rankOf(parentLevel)) : [];
  return below[0] ?? levels[levels.length - 1] ?? "feature";
};

export type TModuleTreeNode<T> = {
  module: T;
  children: TModuleTreeNode<T>[];
  /** The module and the hidden ones standing under it: their work items are listed in this branch. */
  sourceIds: string[];
  /** Kept only because something below it matches the current search and filters. */
  isContext: boolean;
};

/**
 * The tree of the modules to show and their ancestors; siblings keep the order of `list`.
 * `hidden` holds the modules of a switched-off level that no visible module stands above.
 */
export const buildModuleTree = <T extends TTreeModule>(
  list: T[],
  levels: TModuleLevel[],
  shownIds: string[]
): { roots: TModuleTreeNode<T>[]; hidden: T[] } => {
  const byId: Record<string, T> = Object.fromEntries(list.map((module) => [module.id, module]));
  const shown = new Set(shownIds);
  const included = new Set<string>();
  for (const id of shownIds) {
    let currentId: string | null = id;
    while (currentId && byId[currentId] && !included.has(currentId)) {
      included.add(currentId);
      currentId = getEffectiveParentId(currentId, byId, levels);
    }
  }

  const nodes = new Map<string, TModuleTreeNode<T>>(
    list
      .filter((module) => included.has(module.id) && levels.includes(module.level))
      .map((module) => [module.id, { module, children: [], sourceIds: [module.id], isContext: !shown.has(module.id) }])
  );
  const roots: TModuleTreeNode<T>[] = [];
  const hidden: T[] = [];
  for (const module of list) {
    const node = nodes.get(module.id);
    const isHiddenLevel = !levels.includes(module.level) && !module.archived_at;
    if (!node && !isHiddenLevel) continue;
    const parentId = getEffectiveParentId(module.id, byId, levels);
    const parent = parentId ? nodes.get(parentId) : undefined;
    if (node) (parent ? parent.children : roots).push(node);
    else if (parent) parent.sourceIds.push(module.id);
    else if (!parentId) hidden.push(module);
  }
  return { roots, hidden };
};
