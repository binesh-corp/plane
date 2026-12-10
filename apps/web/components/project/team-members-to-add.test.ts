/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { describe, expect, it } from "vitest";
import { membersToAdd, projectRoleForWorkspaceMember } from "./team-members-to-add";

const GUEST = 5;
const MEMBER = 15;
const ADMIN = 20;

describe("membersToAdd", () => {
  it("skips members who are already in the project", () => {
    const inProject = new Set(["a"]);

    expect(membersToAdd(["a", "b", "c"], (id) => inProject.has(id))).toEqual(["b", "c"]);
  });

  it("returns each member once even when the team lists them twice", () => {
    expect(membersToAdd(["a", "a", "b"], () => false)).toEqual(["a", "b"]);
  });

  it("returns nothing when every team member is already in the project", () => {
    expect(membersToAdd(["a"], () => true)).toEqual([]);
  });
});

describe("projectRoleForWorkspaceMember", () => {
  it("uses the workspace role when the person adding them can grant it", () => {
    expect(projectRoleForWorkspaceMember(MEMBER, ADMIN)).toBe(MEMBER);
  });

  it("caps the role at the adding person's project role", () => {
    expect(projectRoleForWorkspaceMember(ADMIN, MEMBER)).toBe(MEMBER);
    expect(projectRoleForWorkspaceMember(ADMIN, GUEST)).toBe(GUEST);
  });
});
