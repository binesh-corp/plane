/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
import { AlignLeftOutline, EstimateOutline } from "@makeplane/propel/icons";
// hooks
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
// local imports
import { WorkItemChangeMessage } from "../../change-message";
import { IssueActivityBlockComponent } from "./helpers/activity-block";

type Props = { activityId: string; ends: "top" | "bottom" | undefined };

export const IssueWorkItemChangeActivity = observer(function IssueWorkItemChangeActivity(props: Props) {
  const { activityId, ends } = props;
  // hooks
  const {
    activity: { getActivityById },
  } = useIssueDetail();

  const activity = getActivityById(activityId);

  if (!activity) return <></>;
  const isSection = activity.field === "technical_notes" || activity.field === "agent_instructions";
  const Icon = isSection ? AlignLeftOutline : EstimateOutline;

  return (
    <IssueActivityBlockComponent
      icon={<Icon className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />}
      activityId={activityId}
      ends={ends}
    >
      <WorkItemChangeMessage change={activity} />
    </IssueActivityBlockComponent>
  );
});
