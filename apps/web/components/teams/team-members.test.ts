/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { describe, expect, it } from "vitest";
import { diffTeamMembers, setAssignmentRole, toggleAssignment } from "./team-members";

describe("diffTeamMembers", () => {
  it("returns no changes when the team is unchanged", () => {
    const current = [
      { member_id: "a", role_id: "r1" },
      { member_id: "b", role_id: null },
    ];

    expect(diffTeamMembers(current, [current[1], current[0]])).toEqual({ toUpsert: [], toRemove: [] });
  });

  it("lists only the members that are new", () => {
    expect(
      diffTeamMembers(
        [{ member_id: "a", role_id: null }],
        [
          { member_id: "a", role_id: null },
          { member_id: "c", role_id: "r1" },
        ]
      )
    ).toEqual({ toUpsert: [{ member_id: "c", role_id: "r1" }], toRemove: [] });
  });

  it("lists a member whose role changed, and only that member", () => {
    const current = [
      { member_id: "a", role_id: "r1" },
      { member_id: "b", role_id: null },
    ];
    const next = [
      { member_id: "a", role_id: "r2" },
      { member_id: "b", role_id: null },
    ];

    expect(diffTeamMembers(current, next)).toEqual({
      toUpsert: [{ member_id: "a", role_id: "r2" }],
      toRemove: [],
    });
  });

  it("lists a member whose role was cleared", () => {
    expect(diffTeamMembers([{ member_id: "a", role_id: "r1" }], [{ member_id: "a", role_id: null }])).toEqual({
      toUpsert: [{ member_id: "a", role_id: null }],
      toRemove: [],
    });
  });

  it("lists only the members that were removed", () => {
    expect(
      diffTeamMembers(
        [
          { member_id: "a", role_id: null },
          { member_id: "b", role_id: null },
        ],
        [{ member_id: "a", role_id: null }]
      )
    ).toEqual({ toUpsert: [], toRemove: ["b"] });
  });

  it("handles adds, role changes and removes together", () => {
    expect(
      diffTeamMembers(
        [
          { member_id: "a", role_id: null },
          { member_id: "b", role_id: "r1" },
        ],
        [
          { member_id: "b", role_id: "r2" },
          { member_id: "c", role_id: null },
        ]
      )
    ).toEqual({
      toUpsert: [
        { member_id: "b", role_id: "r2" },
        { member_id: "c", role_id: null },
      ],
      toRemove: ["a"],
    });
  });
});

describe("toggleAssignment", () => {
  it("adds a member with no role, then removes them", () => {
    const added = toggleAssignment([], "a");
    expect(added).toEqual([{ member_id: "a", role_id: null }]);
    expect(toggleAssignment(added, "a")).toEqual([]);
  });
});

describe("setAssignmentRole", () => {
  it("sets the role of one member and leaves the others alone", () => {
    const list = [
      { member_id: "a", role_id: null },
      { member_id: "b", role_id: null },
    ];

    expect(setAssignmentRole(list, "a", "r1")).toEqual([
      { member_id: "a", role_id: "r1" },
      { member_id: "b", role_id: null },
    ]);
  });
});
