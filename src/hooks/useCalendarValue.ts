import { useCallback, useEffect, useMemo, useState } from 'react';
import { DEFAULT_FORMATS, DEFAULT_LABELS } from '../constants';
import type { CalendarContextValue } from '../context';
import {
  getTitle,
  getViewRange,
  normalizeHours,
  normalizeView,
  normalizeWeekStartsOn,
  shiftDate,
  toDate,
  toDateKey,
} from '../core/date';
import { hasOwnEnd } from '../core/drag';
import { itemsOnDay, normalizeItems } from '../core/items';
import { getCollapsedCells } from '../core/layout';
import type {
  CalendarItem,
  CalendarLabels,
  CalendarProps,
  ColorDot,
  ResolvedLabels,
} from '../types';
import { useItemDrag } from './useItemDrag';
import { useNow } from './useNow';
import { useTooltip } from './useTooltip';

interface MoreState {
  date: Date;
  anchor: HTMLElement;
}

/**
 * Resolves the props of <Calendar> into the shared context value, the visible period
 * and its items, and the state of the "+N more" list.
 */
export function useCalendarValue<T extends CalendarItem>(
  props: CalendarProps<T>,
) {
  const view = normalizeView(props.currentView);
  const weekStartsOn = normalizeWeekStartsOn(props.weekStartsOn);
  const { startHour, endHour } = normalizeHours(props.startHour, props.endHour);
  const now = useNow();
  const todayKey = toDateKey(now);

  // Recompute when the prop changes, or at midnight when it defaults to today.
  const dateDependency =
    props.currentDate instanceof Date
      ? props.currentDate.getTime()
      : (props.currentDate ?? todayKey);
  const currentDate = useMemo(
    () => toDate(props.currentDate) ?? toDate(todayKey)!,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dateDependency],
  );
  const range = useMemo(
    () => getViewRange(view, currentDate, weekStartsOn),
    [view, currentDate, weekStartsOn],
  );

  const allItems = useMemo(
    () => normalizeItems(props.data, props.activeTimeDateField),
    [props.data, props.activeTimeDateField],
  );
  const items = useMemo(() => {
    const first = toDateKey(range.start);
    const last = toDateKey(range.end);
    return allItems.filter((n) => n.firstKey <= last && n.lastKey >= first);
  }, [allItems, range]);

  const colorDotsByDate = useMemo(
    () =>
      new Map<string, ColorDot>(props.colorDots?.map((dot) => [dot.date, dot])),
    [props.colorDots],
  );
  const collapsedCells = useMemo(
    () => getCollapsedCells(props.cellDisplayMode, view, range.days),
    [props.cellDisplayMode, view, range],
  );

  const labels = useMemo(
    () => resolveLabels(props.labels, props.todayLabel),
    [props.labels, props.todayLabel],
  );
  const { day, narrowDay, hour, time, monthYear } = props.timeDateFormat ?? {};
  const formats = useMemo(
    () => ({
      day: day ?? DEFAULT_FORMATS.day,
      narrowDay: narrowDay ?? DEFAULT_FORMATS.narrowDay,
      hour: hour ?? DEFAULT_FORMATS.hour,
      time: time ?? DEFAULT_FORMATS.time,
    }),
    [day, narrowDay, hour, time],
  );

  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const { tooltip, showTooltip, hideTooltip } = useTooltip(
    !props.disableTooltip,
  );

  // "+N more": the list is derived from the current items, so it follows data changes.
  const [more, setMore] = useState<MoreState | null>(null);
  const openMore = useCallback(
    (date: Date, anchor: HTMLElement) => setMore({ date, anchor }),
    [],
  );
  const closeMore = useCallback(
    (restoreFocus = false) => {
      // Back to the "+N more" link when closed with the keyboard or the close button.
      if (restoreFocus && more?.anchor.isConnected) more.anchor.focus();
      setMore(null);
    },
    [more],
  );
  const moreItems = useMemo(
    () => (more ? itemsOnDay(items, more.date) : []),
    [items, more],
  );

  const { drag, startDrag, cancelDrag } = useItemDrag({
    props: props as CalendarProps<CalendarItem>,
    view,
    startHour,
    endHour,
    onStart: hideTooltip,
    // The "+N more" list is hidden while its item is dragged, and closed after.
    onEnd: () => setMore(null),
  });

  // Closed when the period changes, or when its day has no items left.
  useEffect(() => {
    setMore(null);
    hideTooltip();
    cancelDrag();
  }, [view, range, hideTooltip, cancelDrag]);
  useEffect(() => {
    if (more && !moreItems.length) setMore(null);
  }, [more, moreItems]);

  const value: CalendarContextValue = {
    props: props as CalendarProps<CalendarItem>,
    view,
    items,
    currentDate,
    weekStartsOn,
    locale: props.locale,
    labels,
    formats,
    now,
    todayKey,
    startHour,
    endHour,
    colorDotsByDate,
    collapsedCells,
    hoveredKey: props.disableHoverEffect || drag ? null : hoveredKey,
    setHoveredKey,
    openMore,
    showTooltip: drag ? hideTooltip : showTooltip,
    hideTooltip,
    shift: (direction) => toDateKey(shiftDate(view, currentDate, direction)),
    drag,
    canDrag: (n) =>
      !!props.onItemDrop &&
      (props.isItemDraggable?.(n.item as T) ?? true) &&
      // One day on a line has nowhere to move an all-day item to.
      !(view === 'DAY_REVERSE' && n.isAllDay),
    canResize: (n) =>
      !!props.onItemResize &&
      hasOwnEnd(n, props.activeTimeDateField) &&
      (props.isItemResizable?.(n.item as T) ?? true),
    startDrag,
  };

  return {
    value,
    range,
    items,
    title: getTitle(view, currentDate, range, props.locale, monthYear),
    more: more && moreItems.length ? { ...more, items: moreItems } : null,
    closeMore,
    tooltip,
    hideTooltip,
    drag,
  };
}

/** `labels` over the defaults; `undefined` values keep the default. */
function resolveLabels(
  labels: CalendarLabels = {},
  todayLabel: string | undefined,
): ResolvedLabels {
  return {
    ...DEFAULT_LABELS,
    ...definedOnly(labels),
    ...definedOnly({ today: todayLabel }),
    views: { ...DEFAULT_LABELS.views, ...definedOnly(labels.views ?? {}) },
  };
}

const definedOnly = <T extends object>(value: T): Partial<T> =>
  Object.fromEntries(
    Object.entries(value).filter(([, entry]) => entry !== undefined),
  ) as Partial<T>;
