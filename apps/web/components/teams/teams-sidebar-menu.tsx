/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { ShieldOutline, TeamspacesOutline } from "@makeplane/propel/icons";
// components
import { WORKSPACE_SETTINGS_ICONS } from "@/components/settings/workspace/sidebar/item-icon";

const MembersIcon = WORKSPACE_SETTINGS_ICONS.members;

/** The Teams hub sub-menus: Roles, Teams and Members. */
export function TeamsSidebarMenu() {
  const { workspaceSlug } = useParams();
  const pathname = usePathname();

  const items = [
    { key: "roles", label: "Roles", icon: <ShieldOutline className="size-4" /> },
    { key: "members", label: "Members", icon: <MembersIcon className="size-4" /> },
    { key: "teams", label: "Teams", icon: <TeamspacesOutline className="size-4" /> },
  ];

  return (
    <div className="flex w-full flex-col gap-px">
      {items.map((item) => {
        const href = `/${workspaceSlug}/teams/${item.key}/`;
        const isActive = pathname.includes(`/${workspaceSlug}/teams/${item.key}`);
        return (
          <Link
            key={item.key}
            href={href}
            className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-body-sm-medium ${
              isActive ? "bg-layer-1-hover text-primary" : "text-secondary hover:bg-layer-1-hover"
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
          </Link>
        );
      })}
    </div>
  );
}
