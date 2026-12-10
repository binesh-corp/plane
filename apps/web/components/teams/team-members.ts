/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { TTeamMemberInput } from "@/services/team.service";

/**
 * The changes needed to turn a team's current members into the wanted set.
 * `toUpsert` holds members who are new to the team or whose role changed; `toRemove` holds member ids.
 * Saving an unchanged team produces no changes.
 */
export const diffTeamMembers = (
  current: TTeamMemberInput[],
  next: TTeamMemberInput[]
): { toUpsert: TTeamMemberInput[]; toRemove: string[] } => {
  const currentRoles = new Map(current.map((member) => [member.member_id, member.role_id]));
  const nextIds = new Set(next.map((member) => member.member_id));
  return {
    toUpsert: next.filter(
      (member) => !currentRoles.has(member.member_id) || currentRoles.get(member.member_id) !== member.role_id
    ),
    toRemove: current.filter((member) => !nextIds.has(member.member_id)).map((member) => member.member_id),
  };
};

/** Adds the member with no role when absent, and removes them when present. */
export const toggleAssignment = (list: TTeamMemberInput[], memberId: string): TTeamMemberInput[] =>
  list.some((member) => member.member_id === memberId)
    ? list.filter((member) => member.member_id !== memberId)
    : [...list, { member_id: memberId, role_id: null }];

/** Sets the role of a member already in the list. */
export const setAssignmentRole = (
  list: TTeamMemberInput[],
  memberId: string,
  roleId: string | null
): TTeamMemberInput[] =>
  list.map((member) => (member.member_id === memberId ? { ...member, role_id: roleId } : member));
