/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// hoc/withDockItems.tsx
import React from "react";
import { observer } from "mobx-react";
import { useParams } from "next/navigation";
import { HomeOutline, Projects, WorkspaceOutline } from "@makeplane/propel/icons";
import type { AppSidebarItemData } from "@/components/sidebar/sidebar-item";
import { usePlatformTemplate } from "@/hooks/use-platform-template";
import { useWorkspacePaths } from "@/hooks/use-workspace-paths";

type WithDockItemsProps = {
  dockItems: (AppSidebarItemData & { shouldRender: boolean })[];
};

export function withDockItems<P extends WithDockItemsProps>(WrappedComponent: React.ComponentType<P>) {
  const ComponentWithDockItems = observer(function ComponentWithDockItems(props: Omit<P, keyof WithDockItemsProps>) {
    const { workspaceSlug } = useParams();
    const { isProjectsPath, isNotificationsPath, isProjectsHubPath, isWorkSpacesHubPath } = useWorkspacePaths();
    const template = usePlatformTemplate();

    const isInHubs = isProjectsPath && !isNotificationsPath;

    // The Modern template splits the rail into hubs (Home, Work Spaces, Projects); each hub shows its own sidebar.
    // Every other template keeps the single Projects item.
    const dockItems: (AppSidebarItemData & { shouldRender: boolean })[] =
      template === "modern"
        ? [
            {
              label: "Home",
              icon: <HomeOutline className="size-5" />,
              href: `/${workspaceSlug}/`,
              isActive: isInHubs && !isProjectsHubPath && !isWorkSpacesHubPath,
              shouldRender: true,
            },
            {
              label: "Work Spaces",
              icon: <WorkspaceOutline className="size-5" />,
              href: `/${workspaceSlug}/workspace-views/all-issues/`,
              isActive: isInHubs && isWorkSpacesHubPath,
              shouldRender: true,
            },
            {
              label: "Projects",
              icon: <Projects className="size-5" />,
              href: `/${workspaceSlug}/projects/`,
              isActive: isInHubs && isProjectsHubPath,
              shouldRender: true,
            },
          ]
        : [
            {
              label: "Projects",
              icon: <Projects className="size-5" />,
              href: `/${workspaceSlug}/`,
              isActive: isInHubs,
              shouldRender: true,
            },
          ];

    return <WrappedComponent {...(props as P)} dockItems={dockItems} />;
  });

  return ComponentWithDockItems;
}
