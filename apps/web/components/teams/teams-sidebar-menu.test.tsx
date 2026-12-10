/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ pathname: "/acme/teams/roles/" }));

// The compat Link needs the router context; the menu only needs a plain anchor with the same href.
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode; className?: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock("next/navigation", () => ({
  useParams: () => ({ workspaceSlug: "acme" }),
  usePathname: () => nav.pathname,
}));

import { TeamsSidebarMenu } from "./teams-sidebar-menu";

const linkFor = (label: string) => screen.getByRole("link", { name: label });
// Compare whole class tokens: the inactive state has "hover:bg-layer-1-hover", which contains the active class as a substring.
const isHighlighted = (label: string) => linkFor(label).className.split(/\s+/).includes("bg-layer-1-hover");

describe("TeamsSidebarMenu", () => {
  beforeEach(() => {
    nav.pathname = "/acme/teams/roles/";
  });

  it("lists Roles, Members and Teams in that order with their workspace-scoped links", () => {
    render(<TeamsSidebarMenu />);

    expect(linkFor("Roles").getAttribute("href")).toBe("/acme/teams/roles/");
    expect(linkFor("Members").getAttribute("href")).toBe("/acme/teams/members/");
    expect(linkFor("Teams").getAttribute("href")).toBe("/acme/teams/teams/");

    const labels = screen.getAllByRole("link").map((link) => link.textContent);
    expect(labels).toEqual(["Roles", "Members", "Teams"]);
  });

  it("highlights only the sub-menu of the open page", () => {
    nav.pathname = "/acme/teams/members/";
    render(<TeamsSidebarMenu />);

    expect(isHighlighted("Members")).toBe(true);
    expect(isHighlighted("Roles")).toBe(false);
    expect(isHighlighted("Teams")).toBe(false);
  });
});
