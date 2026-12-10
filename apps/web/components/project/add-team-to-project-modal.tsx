/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useState } from "react";
import { observer } from "mobx-react";
import useSWR from "swr";
// plane imports
import { EUserPermissions, ROLE } from "@plane/constants";
import { setToast } from "@plane/blocks/toast";
import { Button } from "@makeplane/propel/components/button";
import {
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogHeading,
  DialogMain,
  DialogTitle,
} from "@makeplane/propel/components/dialog";
// components
import { describeTeamsError } from "@/components/teams/team-errors";
// hooks
import { useMember } from "@/hooks/store/use-member";
import { useUserPermissions } from "@/hooks/store/user";
// services
import { teamService, type TWorkspaceTeam } from "@/services/team.service";
// local imports
import { membersToAdd, projectRoleForWorkspaceMember } from "./team-members-to-add";

type Props = {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
  workspaceSlug: string;
};

/** Adds the members of a workspace team to the project. Members already in the project are skipped. */
export const AddTeamToProjectModal = observer(function AddTeamToProjectModal(props: Props) {
  const { isOpen, onClose, projectId, workspaceSlug } = props;
  // state
  const [selectedTeamId, setSelectedTeamId] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  // store hooks
  const {
    project: { getProjectMemberDetails, bulkAddMembersToProject },
    workspace: { getWorkspaceMemberDetails },
  } = useMember();
  const { getProjectRoleByWorkspaceSlugAndProjectId } = useUserPermissions();
  // teams, fetched only while the dialog is open
  const {
    data: teams,
    error: teamsError,
    isLoading,
  } = useSWR<TWorkspaceTeam[]>(isOpen && workspaceSlug ? ["workspaceTeams", workspaceSlug] : null, () =>
    teamService.listTeams(workspaceSlug)
  );
  // derived values
  const selectedTeam = teams?.find((team) => team.id === selectedTeamId) ?? null;
  const currentProjectRole = getProjectRoleByWorkspaceSlugAndProjectId(workspaceSlug, projectId);
  const isProjectMember = (memberId: string) => {
    const details = getProjectMemberDetails(memberId, projectId);
    return !!(details?.member.id && details?.original_role);
  };
  const idsToAdd = selectedTeam
    ? membersToAdd(
        selectedTeam.members.map((member) => member.member_id),
        isProjectMember
      )
    : [];
  const roleOf = (memberId: string) =>
    projectRoleForWorkspaceMember(
      getWorkspaceMemberDetails(memberId)?.role ?? EUserPermissions.MEMBER,
      currentProjectRole ?? EUserPermissions.GUEST
    );
  const nameOf = (memberId: string) => getWorkspaceMemberDetails(memberId)?.member.display_name ?? memberId;

  const handleClose = () => {
    setSelectedTeamId("");
    onClose();
  };

  const handleAdd = async () => {
    if (!selectedTeam || idsToAdd.length === 0 || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await bulkAddMembersToProject(workspaceSlug, projectId, {
        members: idsToAdd.map((memberId) => ({ member_id: memberId, role: roleOf(memberId) })),
      });
      setToast({
        title: "Success!",
        type: "success",
        message: `${idsToAdd.length} members from ${selectedTeam.name} added to the project.`,
      });
      handleClose();
    } catch (err) {
      setToast({
        title: "Could not add the team",
        type: "error",
        message: describeTeamsError(err).message,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const addLabel =
    idsToAdd.length === 0 ? "Add members" : `Add ${idsToAdd.length} ${idsToAdd.length === 1 ? "member" : "members"}`;

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) handleClose();
      }}
    >
      <DialogContent size="md">
        <DialogMain>
          <DialogHeader>
            <DialogHeading>
              <DialogTitle>Add team</DialogTitle>
              <DialogDescription>
                Pick a team. Its members who are not in this project yet are added with their workspace role, up to your
                own project role.
              </DialogDescription>
            </DialogHeading>
          </DialogHeader>
          <DialogBody>
            <div className="flex flex-col gap-3">
              {teamsError && (
                <p className="text-body-xs-regular text-danger-primary">{describeTeamsError(teamsError).message}</p>
              )}
              {isLoading && <p className="text-body-sm-regular text-tertiary">Loading teams…</p>}
              {teams && teams.length === 0 && (
                <p className="text-body-sm-regular text-tertiary">No teams yet. Create one under Teams first.</p>
              )}
              {teams && teams.length > 0 && (
                <>
                  <label className="flex flex-col gap-1 text-body-xs-medium text-secondary">
                    Team
                    <select
                      value={selectedTeamId}
                      onChange={(event) => setSelectedTeamId(event.target.value)}
                      className="rounded-md border border-subtle bg-layer-1 px-2 py-1.5 text-body-sm-regular text-primary"
                    >
                      <option value="">Select a team</option>
                      {teams.map((team) => (
                        <option key={team.id} value={team.id}>
                          {team.name} ({team.members.length})
                        </option>
                      ))}
                    </select>
                  </label>
                  {selectedTeam && (
                    <ul className="flex max-h-64 flex-col gap-1 overflow-y-auto">
                      {selectedTeam.members.map((member) => (
                        <li
                          key={member.member_id}
                          className="flex items-center justify-between gap-2 text-body-sm-regular text-primary"
                        >
                          <span className="truncate">{nameOf(member.member_id)}</span>
                          <span className="shrink-0 text-body-xs-regular text-tertiary">
                            {isProjectMember(member.member_id)
                              ? "Already in project"
                              : ROLE[roleOf(member.member_id) as keyof typeof ROLE]}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </div>
          </DialogBody>
        </DialogMain>
        <DialogActions>
          <div className="flex w-full items-center justify-end gap-2">
            <Button variant="secondary" size="md" stretch="auto" label="Cancel" onClick={handleClose} />
            <Button
              variant="primary"
              size="md"
              stretch="auto"
              label={addLabel}
              disabled={!selectedTeam || idsToAdd.length === 0 || isSubmitting}
              loading={isSubmitting}
              onClick={handleAdd}
            />
          </div>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
});
