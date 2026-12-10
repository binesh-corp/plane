/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

/**
 * The team's members who are not yet in the project. A member listed twice is returned once.
 */
export const membersToAdd = (teamMemberIds: string[], isProjectMember: (memberId: string) => boolean): string[] => {
  const seen = new Set<string>();
  return teamMemberIds.filter((memberId) => {
    if (seen.has(memberId) || isProjectMember(memberId)) return false;
    seen.add(memberId);
    return true;
  });
};

/**
 * The project role a team member is added with: their workspace role, but never above the role of the
 * person adding them. Role values are the numeric permission levels (guest 5, member 15, admin 20).
 */
export const projectRoleForWorkspaceMember = (workspaceRole: number, currentProjectRole: number): number =>
  Math.min(workspaceRole, currentProjectRole);
