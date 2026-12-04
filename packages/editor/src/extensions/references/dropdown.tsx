/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { FloatingOverlay } from "@floating-ui/react";
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
// propel imports
import {
  SuggestionMenu,
  SuggestionMenuGroup,
  SuggestionMenuItem,
  SuggestionMenuItemIcon,
  SuggestionMenuItemTitle,
  SuggestionMenuLabel,
} from "@makeplane/propel/elements/suggestion-menu";
// plane imports
import { useOutsideClickDetector } from "@plane/hooks";
// helpers
import { DROPDOWN_NAVIGATION_KEYS, getNextValidIndex } from "@/helpers/tippy";
import type { CommandListInstance } from "@/helpers/tippy";
// types
import type { TReferenceHandler, TReferenceSection, TReferenceSuggestion } from "@/types";

const SEARCH_DELAY_MS = 250;

export type ReferencesDropdownProps = Pick<TReferenceHandler, "loadingText" | "emptyText"> & {
  query: string;
  search: TReferenceHandler["searchItems"];
  onSelect: (item: TReferenceSuggestion) => void;
  /** whether Enter belongs to the dropdown */
  onArmedChange: (isArmed: boolean) => void;
  onClose: () => void;
};

export const ReferencesDropdown = forwardRef(function ReferencesDropdown(
  props: ReferencesDropdownProps,
  ref: React.ForwardedRef<CommandListInstance>
) {
  const { query, search, onSelect, onArmedChange, onClose, loadingText, emptyText } = props;
  // states
  const [result, setResult] = useState<{ query: string; sections: TReferenceSection[] } | null>(null);
  const [selectedIndex, setSelectedIndex] = useState({ section: 0, item: 0 });
  const [hasNavigated, setHasNavigated] = useState(false);
  // refs
  const containerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef(search);
  searchRef.current = search;
  // derived values
  const isLoading = result?.query !== query;
  const sections = useMemo(() => result?.sections ?? [], [result]);
  const hasItems = sections.some((section) => section.items.length > 0);
  // a bare "!" or "#" ending a sentence must not take over Enter until the user moves in the list
  const isArmed = (query !== "" || hasNavigated) && (isLoading || hasItems);

  useEffect(() => {
    let isStale = false;
    const timer = setTimeout(async () => {
      let found: TReferenceSection[] = [];
      try {
        found = await searchRef.current(query);
      } catch (error) {
        console.error("Failed to fetch suggestions:", error);
      }
      if (isStale) return;
      setResult({ query, sections: found });
      setSelectedIndex({ section: 0, item: 0 });
    }, SEARCH_DELAY_MS);
    return () => {
      isStale = true;
      clearTimeout(timer);
    };
  }, [query]);

  useEffect(() => {
    onArmedChange(isArmed);
  }, [isArmed, onArmedChange]);

  const selectItem = useCallback(
    (sectionIndex: number, itemIndex: number) => {
      const item = sections[sectionIndex]?.items[itemIndex];
      if (item) onSelect(item);
    },
    [sections, onSelect]
  );

  useImperativeHandle(ref, () => ({
    onKeyDown: ({ event }) => {
      if (!DROPDOWN_NAVIGATION_KEYS.includes(event.key)) return false;
      if (event.key === "Enter") {
        if (!isArmed) return false;
        if (!isLoading) selectItem(selectedIndex.section, selectedIndex.item);
        return true;
      }
      if (!hasItems) return false;
      const nextIndex = getNextValidIndex({ event, sections, selectedIndex });
      if (nextIndex) setSelectedIndex(nextIndex);
      setHasNavigated(true);
      return true;
    },
  }));

  useLayoutEffect(() => {
    containerRef.current
      ?.querySelector(`#reference-item-${selectedIndex.section}-${selectedIndex.item}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [selectedIndex]);

  useOutsideClickDetector(containerRef, onClose);

  return (
    <>
      <FloatingOverlay style={{ zIndex: 99 }} lockScroll />
      <SuggestionMenu
        width="fit"
        render={
          <div
            role="presentation"
            ref={containerRef}
            className="relative"
            style={{ zIndex: 100 }}
            onClick={(e) => e.stopPropagation()}
            // keeps the cursor in the editor while a row is clicked
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
          />
        }
      >
        {!hasItems ? (
          <div className="p-2 text-center text-body-sm-regular text-placeholder">
            {isLoading ? loadingText : emptyText}
          </div>
        ) : (
          sections.map((section, sectionIndex) => (
            <SuggestionMenuGroup key={section.key}>
              {section.title && <SuggestionMenuLabel>{section.title}</SuggestionMenuLabel>}
              {section.items.map((item, itemIndex) => (
                <SuggestionMenuItem
                  key={item.key}
                  data-highlighted={
                    sectionIndex === selectedIndex.section && itemIndex === selectedIndex.item ? "" : undefined
                  }
                  render={
                    <button
                      id={`reference-item-${sectionIndex}-${itemIndex}`}
                      type="button"
                      className="focus-visible:ring-2 focus-visible:ring-accent-strong focus-visible:ring-inset"
                      style={{ textAlign: "start" }}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (!isLoading) selectItem(sectionIndex, itemIndex);
                      }}
                      onMouseEnter={() => setSelectedIndex({ section: sectionIndex, item: itemIndex })}
                    />
                  }
                >
                  <SuggestionMenuItemIcon>{item.icon}</SuggestionMenuItemIcon>
                  <SuggestionMenuItemTitle>
                    <span className="flex items-center gap-1.5">
                      {item.subTitle && (
                        <span className="shrink-0 text-caption-md-regular whitespace-nowrap text-tertiary">
                          {item.subTitle}
                        </span>
                      )}
                      <span dir="auto" className="max-w-80 truncate">
                        {item.title}
                      </span>
                    </span>
                  </SuggestionMenuItemTitle>
                </SuggestionMenuItem>
              ))}
            </SuggestionMenuGroup>
          ))
        )}
      </SuggestionMenu>
    </>
  );
});
