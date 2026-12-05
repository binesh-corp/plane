/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

/** where the links inserted by `!` and `#` in a comment lead */

export const workItemReferenceHref = (workspaceSlug: string, projectIdentifier: string, sequenceId: number) =>
  `/${workspaceSlug}/browse/${projectIdentifier}-${sequenceId}/`;

export const moduleReferenceHref = (workspaceSlug: string, projectId: string, moduleId: string) =>
  `/${workspaceSlug}/projects/${projectId}/modules/${moduleId}/`;

export const LABEL_REFERENCE_PARAM = "label";

export const labelReferenceHref = (workspaceSlug: string, projectId: string, labelId: string) =>
  `/${workspaceSlug}/projects/${projectId}/issues/?${LABEL_REFERENCE_PARAM}=${labelId}`;

/**
 * The name a new label would get from what was typed after `#`, or null when the project being
 * written in already has it. Labels of other projects do not count: each project has its own.
 */
export const newLabelName = (
  query: string,
  labels: { name: string; project_id: string }[],
  projectId: string
): string | null => {
  const name = query.trim();
  if (!name || name.length > 255) return null;
  const isTaken = labels.some(
    (label) => label.project_id === projectId && label.name.toLocaleLowerCase() === name.toLocaleLowerCase()
  );
  return isTaken ? null : name;
};
