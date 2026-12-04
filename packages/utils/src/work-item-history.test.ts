/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { describe, expect, it } from "vitest";
import { EActivityFilterType, filterActivityOnSelectedFilters } from "@plane/constants";
import type { TIssueActivityComment } from "@plane/types";
import { formatLoggedTime, reactionToEmoji } from "./work-item-history";

describe("formatLoggedTime", () => {
  it("shows hours and minutes, and seconds only under a minute", () => {
    expect(formatLoggedTime("5400")).toBe("1h 30m");
    expect(formatLoggedTime("7200")).toBe("2h");
    expect(formatLoggedTime("45")).toBe("45s");
    expect(formatLoggedTime(null)).toBe("0s");
  });
});

describe("reactionToEmoji", () => {
  it("turns stored code points into the emoji and leaves other text alone", () => {
    expect(reactionToEmoji("128077")).toBe("👍");
    expect(reactionToEmoji("+1")).toBe("+1");
    expect(reactionToEmoji(null)).toBe("");
  });
});

describe("work item history tabs", () => {
  const items: TIssueActivityComment[] = [
    { id: "created", activity_type: "DEFAULT" },
    { id: "change", activity_type: "ACTIVITY" },
    { id: "state", activity_type: "STATE" },
    { id: "comment", activity_type: "COMMENT" },
    { id: "opened", activity_type: "LOG" },
  ];
  const ids = (filters: EActivityFilterType[]) =>
    filterActivityOnSelectedFilters(items, filters).map((item) => item.id);

  it("lists every entry in exactly one of comments, activity and log", () => {
    const comment = ids([EActivityFilterType.COMMENT]);
    const activity = ids([EActivityFilterType.ACTIVITY, EActivityFilterType.STATE, EActivityFilterType.ASSIGNEE]);
    const log = ids([EActivityFilterType.LOG]);

    expect(comment).toEqual(["comment"]);
    expect(activity).toEqual(["created", "change", "state"]);
    expect(log).toEqual(["opened"]);
    expect([...comment, ...activity, ...log]).toHaveLength(items.length);
  });

  it("lists everything under all", () => {
    expect(ids(Object.values(EActivityFilterType))).toHaveLength(items.length);
  });
});
