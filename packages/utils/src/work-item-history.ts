/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

/** Logged time as hours, minutes and, under a minute, seconds. */
export const formatLoggedTime = (value: string | null | undefined): string => {
  const total = Math.max(0, Math.floor(Number(value) || 0));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  if (total < 60) return `${total}s`;
  return [hours ? `${hours}h` : "", minutes ? `${minutes}m` : ""].filter(Boolean).join(" ");
};

/** A reaction is stored as its code points joined with dashes. */
export const reactionToEmoji = (value: string | null | undefined): string => {
  if (!value) return "";
  if (!/^[1-9]\d*(-[1-9]\d*)*$/.test(value)) return value;
  return String.fromCodePoint(...value.split("-").map(Number));
};
