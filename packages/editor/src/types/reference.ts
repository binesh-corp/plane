/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

export type TReferenceLink = {
  href: string;
  text: string;
};

export type TReferenceSuggestion = {
  key: string;
  title: string;
  subTitle?: string;
  icon: React.ReactNode;
  /** the link to insert, which may have to be created first; null inserts nothing */
  select: () => TReferenceLink | Promise<TReferenceLink | null>;
};

export type TReferenceSection = {
  key: string;
  title?: string;
  items: TReferenceSuggestion[];
};

export type TReferenceHandler = {
  /** read every time a trigger is typed, so it may change after the editor is created */
  isEnabled: () => boolean;
  /** `!` */
  searchItems: (query: string) => Promise<TReferenceSection[]>;
  /** `#` */
  searchTags: (query: string) => Promise<TReferenceSection[]>;
  loadingText: string;
  emptyText: string;
};
