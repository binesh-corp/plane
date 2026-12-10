/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SWRConfig } from "swr";
import { beforeEach, describe, expect, it, vi } from "vitest";

const spies = vi.hoisted(() => ({ add: vi.fn(), remove: vi.fn(), toast: vi.fn(), listTeams: vi.fn() }));

// me and the owner are admins, sara is a member; ali and neda are not in the project
const PROJECT_ROLES: Record<string, number> = { me: 15, owner: 20, sara: 15 };

vi.mock("@plane/blocks/toast", () => ({ setToast: spies.toast }));
vi.mock("@/services/team.service", () => ({ teamService: { listTeams: spies.listTeams } }));
vi.mock("@/hooks/store/use-member", () => ({
  useMember: () => ({
    project: {
      getProjectMemberDetails: (id: string) =>
        PROJECT_ROLES[id] ? { member: { id }, original_role: PROJECT_ROLES[id] } : null,
      bulkAddMembersToProject: spies.add,
      removeMemberFromProject: spies.remove,
    },
    workspace: { getWorkspaceMemberDetails: (id: string) => ({ role: 15, member: { display_name: id } }) },
  }),
}));
vi.mock("@/hooks/store/user", () => ({
  useUser: () => ({ data: { id: "me" } }),
  useUserPermissions: () => ({ getProjectRoleByWorkspaceSlugAndProjectId: () => 15 }),
}));

import { AddTeamToProjectModal } from "./add-team-to-project-modal";

const onClose = vi.fn();

const open = async () => {
  render(
    <SWRConfig value={{ provider: () => new Map() }}>
      <AddTeamToProjectModal isOpen onClose={onClose} projectId="p1" workspaceSlug="acme" />
    </SWRConfig>
  );
  fireEvent.change(await screen.findByRole("combobox"), { target: { value: "t1" } });
};

const box = (name: string) => screen.getByRole("checkbox", { name }) as HTMLInputElement;

describe("AddTeamToProjectModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    spies.add.mockResolvedValue([]);
    spies.remove.mockResolvedValue(undefined);
    spies.listTeams.mockResolvedValue([
      { id: "t1", name: "Frontend", members: ["me", "owner", "sara", "ali", "neda"].map((id) => ({ member_id: id })) },
    ]);
  });

  it("ticks everyone and locks yourself and anyone with a higher role", async () => {
    await open();

    for (const name of ["me", "owner", "sara", "ali", "neda"]) expect(box(name).checked).toBe(true);
    expect(box("me").disabled).toBe(true);
    expect(box("owner").disabled).toBe(true);
    expect(box("sara").disabled).toBe(false);
    expect(screen.getByRole("button", { name: "Add 2 members" })).toBeTruthy();
  });

  it("adds the ticked newcomers and removes the unticked members", async () => {
    await open();
    fireEvent.click(box("sara"));
    fireEvent.click(box("neda"));
    fireEvent.click(screen.getByRole("button", { name: "Apply: add 1, remove 1" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(spies.add).toHaveBeenCalledWith("acme", "p1", { members: [{ member_id: "ali", role: 15 }] });
    expect(spies.remove).toHaveBeenCalledWith("acme", "p1", "sara");
    expect(spies.remove).toHaveBeenCalledTimes(1);
  });

  it("offers to remove on its own, and nothing when there is nothing to change", async () => {
    await open();
    fireEvent.click(box("ali"));
    fireEvent.click(box("neda"));
    expect((screen.getByRole("button", { name: "No changes" }) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(box("sara"));
    fireEvent.click(screen.getByRole("button", { name: "Remove 1 member" }));

    await waitFor(() => expect(spies.remove).toHaveBeenCalledWith("acme", "p1", "sara"));
    expect(spies.add).not.toHaveBeenCalled();
  });

  it("stays open and says what failed when a change is refused", async () => {
    spies.remove.mockRejectedValue({ error: "You cannot remove a user having role higher than you" });
    await open();
    fireEvent.click(box("sara"));
    fireEvent.click(screen.getByRole("button", { name: "Apply: add 2, remove 1" }));

    await waitFor(() =>
      expect(spies.toast).toHaveBeenCalledWith(
        expect.objectContaining({ type: "error", message: "You cannot remove a user having role higher than you" })
      )
    );
    expect(onClose).not.toHaveBeenCalled();
  });
});
