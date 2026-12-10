/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

// values follow the key, so a test can read what a sentence was filled with
const translate = vi.hoisted(
  () => (key: string, params?: Record<string, unknown>) => (params ? `${key}:${Object.values(params).join("/")}` : key)
);

vi.mock("@plane/i18n", () => ({ useTranslation: () => ({ t: translate }) }));
vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));

import type { TCompanyDashboard } from "./service";
import { CompanyDashboardView } from "./view";

const data: TCompanyDashboard = {
  days: 30,
  workspaces: [
    { slug: "acme", name: "Acme" },
    { slug: "jadid", name: "Jadid" },
  ],
  excluded_workspaces: [],
  summary: { projects: 2, open: 42, delivered: 18, overdue: 5 },
  trend: [
    { start: "2026-11-11", end: "2026-11-12", delivered: 2 },
    { start: "2026-11-13", end: "2026-11-19", delivered: 16 },
  ],
  projects: [
    {
      id: "p1",
      name: "Mobile app",
      identifier: "MOB",
      workspace_slug: "acme",
      is_member: true,
      progress: 62,
      open: 14,
      overdue: 4,
      delivered: 7,
      accuracy: { measured: 7, accurate_percent: 57 },
    },
    {
      id: "p2",
      name: "Website",
      identifier: "WEB",
      workspace_slug: "jadid",
      is_member: false,
      progress: 31,
      open: 9,
      overdue: 1,
      delivered: 2,
      accuracy: null,
    },
  ],
  members: [
    {
      id: "u1",
      display_name: "Ali",
      avatar_url: "",
      delivered: 11,
      on_time: 8,
      with_due_date: 10,
      overdue: 1,
      logged_seconds: 167400,
      accuracy: { measured: 11, accurate: 7, over: 3, under: 1 },
    },
    {
      id: "u2",
      display_name: "Sara",
      avatar_url: "",
      delivered: 17,
      on_time: 0,
      with_due_date: 0,
      overdue: 4,
      logged_seconds: 43200,
      accuracy: { measured: 0, accurate: 0, over: 0, under: 0 },
    },
  ],
  columns: { logged_time: true, accuracy: true },
};

const show = (changes: Partial<TCompanyDashboard> = {}) =>
  render(<CompanyDashboardView data={{ ...data, ...changes }} />);

const membersTable = () => screen.getByRole("table", { name: "company_dashboard.members" });
const memberNames = () =>
  within(membersTable())
    .getAllByRole("rowheader")
    .map((cell) => cell.textContent);

describe("CompanyDashboardView", () => {
  it("shows the four totals and one bar per week", () => {
    show();

    for (const total of ["42", "18", "5"]) expect(screen.getAllByText(total).length).toBeGreaterThan(0);
    const trend = screen.getByRole("list", { name: "company_dashboard.trend_title" });
    expect(within(trend).getAllByRole("listitem")).toHaveLength(2);
  });

  it("keeps the order of members until a column is picked, then sorts and reverses", () => {
    show();
    expect(memberNames()).toEqual(["Ali", "Sara"]);
    const delivered = within(membersTable()).getByRole("button", { name: "company_dashboard.delivered" });

    fireEvent.click(delivered);
    expect(memberNames()).toEqual(["Sara", "Ali"]);
    expect(delivered.closest("th")?.getAttribute("aria-sort")).toBe("descending");

    fireEvent.click(delivered);
    expect(memberNames()).toEqual(["Ali", "Sara"]);
    expect(delivered.closest("th")?.getAttribute("aria-sort")).toBe("ascending");
  });

  it("puts a share next to what it was taken from, and a dash for a share of nothing", () => {
    show();
    const [, ali, sara] = within(membersTable()).getAllByRole("row");

    expect(ali.textContent).toContain("company_dashboard.percent_of:80/10");
    expect(ali.textContent).toContain("company_dashboard.percent_of:64/11");
    expect(ali.textContent).toContain("company_dashboard.over_under:3/1");
    expect(ali.textContent).toContain("46h 30m");
    expect(within(sara).getAllByText("—")).toHaveLength(2);
  });

  it("shows a dash for time that could not be logged, apart from a real zero", () => {
    const [ali, sara] = data.members;
    show({
      members: [
        { ...ali, logged_seconds: null },
        { ...sara, logged_seconds: 0 },
      ],
    });
    const [, first, second] = within(membersTable()).getAllByRole("row");

    expect(first.textContent).not.toContain("0h 0m");
    expect(within(first).getByText("—")).toBeTruthy();
    expect(second.textContent).toContain("0h 0m");
  });

  it("leaves out the columns that have no source", () => {
    show({ columns: { logged_time: false, accuracy: false } });

    expect(screen.queryByText("company_dashboard.logged_time")).toBeNull();
    expect(screen.queryByText("company_dashboard.accuracy")).toBeNull();
  });

  it("links only the projects the viewer is in", () => {
    show();

    expect(screen.getByRole("link", { name: "Mobile app" }).getAttribute("href")).toBe("/acme/projects/p1/dashboard/");
    expect(screen.queryByRole("link", { name: "Website" })).toBeNull();
    expect(screen.getByText("Website")).toBeTruthy();
  });

  it("names the workspaces their plan leaves out", () => {
    show({ excluded_workspaces: [{ slug: "old", name: "Old" }] });

    expect(screen.getByText("company_dashboard.excluded:Old")).toBeTruthy();
  });

  it("says there are no projects instead of showing an empty table", () => {
    show({ projects: [] });

    expect(screen.getByText("company_dashboard.no_projects")).toBeTruthy();
    expect(screen.queryByRole("table", { name: "company_dashboard.projects" })).toBeNull();
  });

  it("warns how the member figures are to be read", () => {
    show();

    expect(screen.getByText("company_dashboard.footnote")).toBeTruthy();
  });
});
