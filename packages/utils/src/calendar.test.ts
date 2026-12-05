/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { addDays } from "date-fns";
import { describe, expect, it } from "vitest";
import { EStartOfTheWeek } from "@plane/types";
import { generateCalendarData, getCalendarPayloadBucket } from "./calendar";
import { renderFormattedPayloadDate } from "./datetime";

const gridFor = (date: Date, system: "gregorian" | "persian") => {
  const payload = generateCalendarData(null, date, EStartOfTheWeek.SATURDAY, system);
  const { year, month } = getCalendarPayloadBucket(date, system);
  return Object.values(payload[`y-${year}`]?.[`m-${month}`] ?? {}).flatMap((week) => Object.keys(week));
};

describe("getCalendarPayloadBucket", () => {
  it("points at the month a Persian month starts in", () => {
    // 4 December 2026 is in Azar 1405, which starts on 22 November
    const date = new Date(2026, 11, 4);

    expect(getCalendarPayloadBucket(date, "persian")).toEqual({ year: 2026, month: 10 });
    expect(gridFor(date, "persian")).toContain("2026-12-04");
  });

  it("crosses the Gregorian year boundary", () => {
    // 5 January 2027 is in Dey 1405, which starts on 22 December 2026
    expect(getCalendarPayloadBucket(new Date(2027, 0, 5), "persian")).toEqual({ year: 2026, month: 11 });
  });

  it("is the date's own month in the Gregorian calendar", () => {
    expect(getCalendarPayloadBucket(new Date(2026, 11, 4), "gregorian")).toEqual({ year: 2026, month: 11 });
  });

  it.each(["gregorian", "persian"] as const)("finds every day of two years in its %s grid", (system) => {
    for (let offset = 0; offset < 731; offset++) {
      const date = addDays(new Date(2026, 0, 1), offset);
      expect(gridFor(date, system)).toContain(renderFormattedPayloadDate(date));
    }
  });
});
