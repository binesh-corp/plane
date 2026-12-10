/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// plane imports
import { useTranslation } from "@plane/i18n";
import { renderFormattedDate } from "@plane/utils";
// components
import { StatWidget } from "@/components/home/home-project-report-charts";
import { STATE_CHART_COLORS } from "@/components/project/dashboard/helpers";
// local imports
import type { TCompanyDashboard } from "./service";
import { MembersTable, ProjectsTable } from "./tables";

const CARD = "flex flex-col gap-3 rounded-lg border border-subtle bg-layer-1 p-4";

const dayLabel = (date: string) => renderFormattedDate(date, "MMM dd") ?? date;

/** Delivered work per week: one series, so each bar carries its own count and there is no legend. */
const TrendChart = ({ trend }: { trend: TCompanyDashboard["trend"] }) => {
  const { t } = useTranslation();
  const highest = Math.max(...trend.map((week) => week.delivered), 1);

  return (
    <div className="flex flex-col gap-1">
      <ul className="flex h-32 items-end gap-1" aria-label={t("company_dashboard.trend_title")}>
        {trend.map((week) => {
          const label = `${dayLabel(week.start)} – ${dayLabel(week.end)}: ${week.delivered}`;
          return (
            <li
              key={week.end}
              className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
              aria-label={label}
              title={label}
            >
              <span className="text-body-xs-regular text-secondary">{week.delivered}</span>
              <span
                className="w-full max-w-10 rounded-t"
                style={{
                  height: `${(week.delivered / highest) * 75}%`,
                  backgroundColor: STATE_CHART_COLORS.completed,
                }}
              />
            </li>
          );
        })}
      </ul>
      {/* only the ends are dated: thirteen dates do not fit a phone */}
      <div className="flex justify-between gap-2 text-body-xs-regular text-tertiary">
        <span>{trend.length > 0 ? dayLabel(trend[0].start) : ""}</span>
        <span>{trend.length > 0 ? dayLabel(trend[trend.length - 1].end) : ""}</span>
      </div>
    </div>
  );
};

export const CompanyDashboardView = ({ data }: { data: TCompanyDashboard }) => {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-4">
      {data.excluded_workspaces.length > 0 && (
        <div className="text-body-xs-regular text-tertiary">
          {t("company_dashboard.excluded", {
            names: data.excluded_workspaces.map((workspace) => workspace.name).join(", "),
          })}
        </div>
      )}
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatWidget label={t("company_dashboard.projects")} value={String(data.summary.projects)} tone="info" />
        <StatWidget label={t("company_dashboard.open")} value={String(data.summary.open)} tone="warning" />
        <StatWidget label={t("company_dashboard.delivered")} value={String(data.summary.delivered)} tone="success" />
        <StatWidget
          label={t("company_dashboard.overdue")}
          value={String(data.summary.overdue)}
          tone={data.summary.overdue > 0 ? "danger" : "success"}
        />
      </section>
      <section className={CARD}>
        <h2 className="text-body-sm-semibold text-primary">{t("company_dashboard.trend_title")}</h2>
        <TrendChart trend={data.trend} />
      </section>
      <section className={CARD}>
        <h2 className="text-body-sm-semibold text-primary">{t("company_dashboard.projects")}</h2>
        {data.projects.length === 0 ? (
          <div className="text-body-sm-regular text-tertiary">{t("company_dashboard.no_projects")}</div>
        ) : (
          <ProjectsTable data={data} />
        )}
      </section>
      <section className={CARD}>
        <h2 className="text-body-sm-semibold text-primary">{t("company_dashboard.members")}</h2>
        <MembersTable data={data} />
        <p className="text-body-xs-regular text-tertiary">{t("company_dashboard.footnote")}</p>
      </section>
    </div>
  );
};
