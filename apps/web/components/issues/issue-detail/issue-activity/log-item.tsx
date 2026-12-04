/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { HierarchyOutline } from "@makeplane/propel/icons";
// plane imports
import { ActivityTimelineItem, ActivityTimelineTimestamp } from "@plane/blocks/activity";
import { useTranslation } from "@plane/i18n";
import type { TIssueLog } from "@plane/types";
import { calculateTimeAgo, reactionToEmoji, renderFormattedDate, renderFormattedTime } from "@plane/utils";
// hooks
import { useMember } from "@/hooks/store/use-member";
import { useUserProfile } from "@/hooks/store/user";
import { usePlatformOS } from "@/hooks/use-platform-os";

type Props = { log: TIssueLog; ends: "top" | "bottom" | undefined };

export const IssueLogItem = observer(function IssueLogItem(props: Props) {
  const { log, ends } = props;
  // hooks
  const { t } = useTranslation();
  const { workspaceSlug } = useParams();
  const { getUserDetails } = useMember();
  const { calendarSystem } = useUserProfile();
  const { isMobile } = usePlatformOS();
  // derived values
  const target = log.target_user_id ? getUserDetails(log.target_user_id)?.display_name : undefined;

  return (
    <ActivityTimelineItem
      icon={<HierarchyOutline />}
      showConnector={ends !== "bottom"}
      actor={
        log.actor ? (
          <Link href={`/${workspaceSlug?.toString()}/profile/${log.actor}`} className="text-primary hover:underline">
            {log.actor_name}
          </Link>
        ) : undefined
      }
      timestamp={
        <ActivityTimelineTimestamp
          tooltip={`${renderFormattedDate(log.created_at, undefined, calendarSystem)}, ${renderFormattedTime(log.created_at)}`}
          disableTooltip={isMobile}
        >
          {calculateTimeAgo(log.created_at, calendarSystem)}
        </ActivityTimelineTimestamp>
      }
    >
      {t(`issue.history_log.${log.event}`, { name: target ?? "", value: reactionToEmoji(log.value) })}
    </ActivityTimelineItem>
  );
});
