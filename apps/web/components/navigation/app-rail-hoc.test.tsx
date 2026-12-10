/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ template: "modern" as string }));
const captured = vi.hoisted(() => ({ labels: [] as string[] }));

vi.mock("next/navigation", () => ({
  useParams: () => ({ workspaceSlug: "acme" }),
}));
vi.mock("@/hooks/use-platform-template", () => ({
  usePlatformTemplate: () => state.template,
}));
vi.mock("@/hooks/use-workspace-paths", () => ({
  useWorkspacePaths: () => ({
    isProjectsPath: true,
    isNotificationsPath: false,
    isProjectsHubPath: false,
    isWorkSpacesHubPath: false,
    isTeamsHubPath: false,
  }),
}));

import { withDockItems } from "./app-rail-hoc";

function Wrapped(props: { dockItems: { label: string; shouldRender: boolean }[] }) {
  captured.labels = props.dockItems.filter((item) => item.shouldRender).map((item) => item.label);
  return null;
}

const Rail = withDockItems(Wrapped);

describe("withDockItems", () => {
  beforeEach(() => {
    state.template = "modern";
    captured.labels = [];
  });

  it("lists Teams above Projects in the modern rail", () => {
    render(<Rail />);

    expect(captured.labels).toEqual(["Home", "Work Spaces", "Teams", "Projects"]);
  });

  it("keeps the single Projects item on the other templates", () => {
    state.template = "classic";

    render(<Rail />);

    expect(captured.labels).toEqual(["Projects"]);
  });
});
