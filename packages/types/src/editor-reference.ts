/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

type TEditorReferenceRow = {
  id: string;
  name: string;
  project_id: string;
  project__identifier: string;
};

/** answer of the search behind `!` and `#` in comments */
export type TEditorReferenceResponse = {
  work_items?: (TEditorReferenceRow & { sequence_id: number })[];
  modules?: TEditorReferenceRow[];
  labels?: (TEditorReferenceRow & { color: string })[];
};
