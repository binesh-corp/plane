/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// plane imports
import type { TEstimateCurrency, TEstimateSystems, TEstimateTimeUnit } from "@plane/types";

export const MAX_ESTIMATE_POINT_INPUT_LENGTH = 20;

export enum EEstimateSystem {
  POINTS = "points",
  CATEGORIES = "categories",
  TIME = "time",
  COST = "cost",
}

export enum EEstimateUpdateStages {
  CREATE = "create",
  EDIT = "edit",
  SWITCH = "switch",
}

export const estimateCount = {
  min: 2,
  max: 8,
};

export const ESTIMATE_CURRENCIES: TEstimateCurrency[] = ["IRR", "USD", "EUR", "CNY", "RUB", "AED"];

export const ESTIMATE_TIME_UNITS: TEstimateTimeUnit[] = ["hour", "day", "week", "month"];

/** Order in which a project's estimates are listed; the first one is preferred as primary. */
export const ESTIMATE_SYSTEM_ORDER = ["points", "categories", "time", "cost"] as const;

export const ESTIMATE_SYSTEMS: TEstimateSystems = {
  points: {
    name: "Points",
    i18n_name: "project_settings.estimates.systems.points.label",
    templates: {
      fibonacci: {
        title: "Fibonacci",
        i18n_title: "project_settings.estimates.systems.points.fibonacci",
        values: [
          { id: undefined, key: 1, value: "1" },
          { id: undefined, key: 2, value: "2" },
          { id: undefined, key: 3, value: "3" },
          { id: undefined, key: 4, value: "5" },
          { id: undefined, key: 5, value: "8" },
          { id: undefined, key: 6, value: "13" },
          { id: undefined, key: 7, value: "21" },
          { id: undefined, key: 8, value: "34" },
        ],
      },
      linear: {
        title: "Linear",
        i18n_title: "project_settings.estimates.systems.points.linear",
        values: [
          { id: undefined, key: 1, value: "1" },
          { id: undefined, key: 2, value: "2" },
          { id: undefined, key: 3, value: "3" },
          { id: undefined, key: 4, value: "4" },
          { id: undefined, key: 5, value: "5" },
          { id: undefined, key: 6, value: "6" },
          { id: undefined, key: 7, value: "7" },
          { id: undefined, key: 8, value: "8" },
        ],
      },
      squares: {
        title: "Squares",
        i18n_title: "project_settings.estimates.systems.points.squares",
        values: [
          { id: undefined, key: 1, value: "1" },
          { id: undefined, key: 2, value: "4" },
          { id: undefined, key: 3, value: "9" },
          { id: undefined, key: 4, value: "16" },
          { id: undefined, key: 5, value: "25" },
          { id: undefined, key: 6, value: "36" },
          { id: undefined, key: 7, value: "49" },
          { id: undefined, key: 8, value: "64" },
        ],
      },
      custom: {
        title: "Custom",
        i18n_title: "project_settings.estimates.systems.points.custom",
        values: [
          { id: undefined, key: 1, value: "1" },
          { id: undefined, key: 2, value: "2" },
        ],
        hide: true,
      },
    },
    is_available: true,
    is_ee: false,
  },
  categories: {
    name: "Categories",
    i18n_name: "project_settings.estimates.systems.categories.label",
    templates: {
      t_shirt_sizes: {
        title: "Sizes",
        i18n_title: "project_settings.estimates.systems.categories.t_shirt_sizes",
        values: [
          { id: undefined, key: 1, value: "XXS" },
          { id: undefined, key: 2, value: "XS" },
          { id: undefined, key: 3, value: "S" },
          { id: undefined, key: 4, value: "M" },
          { id: undefined, key: 5, value: "L" },
          { id: undefined, key: 6, value: "XL" },
          { id: undefined, key: 7, value: "XXL" },
          { id: undefined, key: 8, value: "XXXL" },
        ],
      },
      easy_to_hard: {
        title: "Easy to hard",
        i18n_title: "project_settings.estimates.systems.categories.easy_to_hard",
        values: [
          { id: undefined, key: 1, value: "Trivial" },
          { id: undefined, key: 2, value: "Very Easy" },
          { id: undefined, key: 3, value: "Easy" },
          { id: undefined, key: 4, value: "Medium" },
          { id: undefined, key: 5, value: "Challenging" },
          { id: undefined, key: 6, value: "Hard" },
          { id: undefined, key: 7, value: "Very Hard" },
          { id: undefined, key: 8, value: "Extreme" },
        ],
      },
      custom: {
        title: "Custom",
        i18n_title: "project_settings.estimates.systems.categories.custom",
        values: [
          { id: undefined, key: 1, value: "Easy" },
          { id: undefined, key: 2, value: "Hard" },
        ],
        hide: true,
      },
    },
    is_available: true,
    is_ee: false,
  },
  time: {
    name: "Time",
    i18n_name: "project_settings.estimates.systems.time.label",
    // values are counted in the unit chosen for the estimate (hour, day, week or month)
    templates: {
      fibonacci: {
        title: "Fibonacci",
        i18n_title: "project_settings.estimates.systems.points.fibonacci",
        values: [
          { id: undefined, key: 1, value: "1" },
          { id: undefined, key: 2, value: "2" },
          { id: undefined, key: 3, value: "3" },
          { id: undefined, key: 4, value: "5" },
          { id: undefined, key: 5, value: "8" },
          { id: undefined, key: 6, value: "13" },
          { id: undefined, key: 7, value: "21" },
          { id: undefined, key: 8, value: "34" },
        ],
      },
      linear: {
        title: "Linear",
        i18n_title: "project_settings.estimates.systems.points.linear",
        values: [
          { id: undefined, key: 1, value: "1" },
          { id: undefined, key: 2, value: "2" },
          { id: undefined, key: 3, value: "3" },
          { id: undefined, key: 4, value: "4" },
          { id: undefined, key: 5, value: "5" },
          { id: undefined, key: 6, value: "6" },
          { id: undefined, key: 7, value: "7" },
          { id: undefined, key: 8, value: "8" },
        ],
      },
      squares: {
        title: "Squares",
        i18n_title: "project_settings.estimates.systems.points.squares",
        values: [
          { id: undefined, key: 1, value: "1" },
          { id: undefined, key: 2, value: "4" },
          { id: undefined, key: 3, value: "9" },
          { id: undefined, key: 4, value: "16" },
          { id: undefined, key: 5, value: "25" },
          { id: undefined, key: 6, value: "36" },
          { id: undefined, key: 7, value: "49" },
          { id: undefined, key: 8, value: "64" },
        ],
      },
      custom: {
        title: "Custom",
        i18n_title: "project_settings.estimates.systems.points.custom",
        values: [
          { id: undefined, key: 1, value: "1" },
          { id: undefined, key: 2, value: "2" },
        ],
        hide: true,
      },
    },
    is_available: true,
    is_ee: false,
  },
  cost: {
    name: "Cost",
    i18n_name: "project_settings.estimates.systems.cost.label",
    templates: {
      basic: {
        title: "Basic",
        i18n_title: "project_settings.estimates.systems.cost.basic",
        values: [
          { id: undefined, key: 1, value: "100" },
          { id: undefined, key: 2, value: "200" },
          { id: undefined, key: 3, value: "500" },
          { id: undefined, key: 4, value: "1000" },
          { id: undefined, key: 5, value: "2000" },
          { id: undefined, key: 6, value: "5000" },
          { id: undefined, key: 7, value: "10000" },
          { id: undefined, key: 8, value: "20000" },
        ],
      },
      custom: {
        title: "Custom",
        i18n_title: "project_settings.estimates.systems.points.custom",
        values: [
          { id: undefined, key: 1, value: "100" },
          { id: undefined, key: 2, value: "200" },
        ],
        hide: true,
      },
    },
    is_available: true,
    is_ee: false,
  },
};
