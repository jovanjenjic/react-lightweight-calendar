import { addDays, differenceInCalendarDays } from 'date-fns';
import { DRAG_SNAP_MINUTES, DROP_ITEM_MINUTES } from '../constants';
import type { CalendarItem } from '../types';
import { MINUTE, minutesFrom, toDate } from './date';
import {
  belongsToAllDayRow,
  normalizeItems,
  parseActiveField,
  type NormalizedItem,
} from './items';
import { updateItemDates, type MovedDates } from './updateItem';

/** The part of the calendar under the pointer while an item is dragged. */
export type DropZone =
  /** A day of MONTH or WEEK. */
  | { kind: 'day'; day: Date }
  /** A day of the all-day row in WEEK_TIME and DAY. */
  | { kind: 'allday'; day: Date }
  /** A point on an hour timeline, in minutes from the day's midnight. */
  | { kind: 'time'; day: Date; minute: number }
  /** An hour cell of the in-place views. */
  | { kind: 'hour'; day: Date; hour: number };

/** A point on an hour timeline. */
export type TimeZone = Extract<DropZone, { kind: 'time' }>;

/** The hours the timelines show; by default the whole day. */
export interface VisibleHours {
  startHour?: number;
  endHour?: number;
}

const DAY_MINUTES = 24 * 60;

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

/** The first and the last visible minute after midnight. */
const visibleMinutes = ({ startHour = 0, endHour = 24 }: VisibleHours) => ({
  first: startHour * 60,
  last: endHour * 60,
});

/** Whole steps of `DRAG_SNAP_MINUTES` from `grab` to `drop`. */
const stepsBetween = (grab: TimeZone, drop: TimeZone) =>
  Math.round((drop.minute - grab.minute) / DRAG_SNAP_MINUTES);

/** Local wall-clock time `minute` minutes after the midnight of `day`. */
const atMinute = (day: Date, minute: number, seconds = 0, ms = 0) =>
  new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    0,
    minute,
    seconds,
    ms,
  );

/** A timed `n` that starts at `start` and is as long as it was. */
const startingAt = (n: NormalizedItem, start: Date): MovedDates => ({
  start,
  end: new Date(start.getTime() + n.end.getTime() - n.start.getTime()),
  allDay: false,
});

/**
 * Where an item grabbed at `grab` lands when it is dropped at `drop`, like in Google
 * Calendar: it keeps its length, and the point where it was grabbed stays under the
 * pointer. A timed item dropped on the all-day row becomes an all-day item of that day;
 * an all-day item dropped on a timeline becomes a `DROP_ITEM_MINUTES` item there.
 */
export function moveItem(
  n: NormalizedItem,
  grab: DropZone,
  drop: DropZone,
  hours: VisibleHours = {},
): MovedDates {
  const days = differenceInCalendarDays(drop.day, grab.day);
  // Whole days keep the wall-clock times, also across daylight saving changes.
  const shifted: MovedDates = {
    start: addDays(n.start, days),
    end: addDays(n.end, days),
    allDay: n.isAllDay,
  };
  switch (drop.kind) {
    case 'day':
      return shifted;
    case 'allday':
      return belongsToAllDayRow(n)
        ? shifted
        : { start: drop.day, end: addDays(drop.day, 1), allDay: true };
    case 'hour':
      return n.isAllDay || grab.kind !== 'hour'
        ? shifted
        : moveByHours(n, days, drop.hour - grab.hour);
    case 'time':
      if (n.isAllDay) return dropAllDayItem(drop, hours);
      // Grabbed in the all-day row, so 24 hours or longer: moves by days.
      return grab.kind === 'time'
        ? moveOnTimeline(n, grab, drop, hours)
        : shifted;
  }
}

/** The in-place views: whole days and hours, keeping the minutes. */
function moveByHours(n: NormalizedItem, days: number, hours: number) {
  const s = n.start;
  return startingAt(
    n,
    new Date(
      s.getFullYear(),
      s.getMonth(),
      s.getDate() + days,
      s.getHours() + hours,
      s.getMinutes(),
      s.getSeconds(),
      s.getMilliseconds(),
    ),
  );
}

/** An all-day item on a timeline: `DROP_ITEM_MINUTES` from the slot under the pointer. */
function dropAllDayItem(drop: TimeZone, hours: VisibleHours): MovedDates {
  const { first, last } = visibleMinutes(hours);
  const slot = Math.floor(drop.minute / DRAG_SNAP_MINUTES) * DRAG_SNAP_MINUTES;
  const start = atMinute(
    drop.day,
    clamp(slot, first, last - DRAG_SNAP_MINUTES),
  );
  return {
    start,
    end: new Date(start.getTime() + DROP_ITEM_MINUTES * MINUTE),
    allDay: false,
  };
}

/**
 * A timed item moved along a timeline in steps of `DRAG_SNAP_MINUTES`. At least a step
 * of it stays on the visible hours of the day it lands on, so it can run into the day
 * before or after. These limits never push it the other way.
 */
function moveOnTimeline(
  n: NormalizedItem,
  grab: TimeZone,
  drop: TimeZone,
  hours: VisibleHours,
): MovedDates {
  const { first, last } = visibleMinutes(hours);
  const from = Math.floor(minutesFrom(grab.day, n.start));
  const length = (n.end.getTime() - n.start.getTime()) / MINUTE;
  const minute = clamp(
    from + stepsBetween(grab, drop) * DRAG_SNAP_MINUTES,
    Math.min(first - Math.max(length - DRAG_SNAP_MINUTES, 0), from),
    Math.max(last - DRAG_SNAP_MINUTES, from),
  );
  return startingAt(
    n,
    atMinute(drop.day, minute, n.start.getSeconds(), n.start.getMilliseconds()),
  );
}

/**
 * Where the end of an item lands when its bottom edge (the right edge in DAY_REVERSE)
 * is dragged from `grab` to `drop`, like in Google Calendar. The end moves in steps of
 * `DRAG_SNAP_MINUTES` on the day it was grabbed; the start does not change.
 */
export function resizeItem(
  n: NormalizedItem,
  grab: TimeZone,
  drop: TimeZone,
  hours: VisibleHours = {},
): MovedDates {
  const { first, last } = visibleMinutes(hours);
  const from = minutesFrom(grab.day, n.start);
  const to = minutesFrom(grab.day, n.end);
  const end = Math.floor(to);
  // At least a step long, on the visible hours, and under a day if it was, so it stays
  // on the week timeline. These limits never move the end the other way.
  const shortest = Math.ceil(Math.max(from, first)) + DRAG_SNAP_MINUTES;
  const longest =
    to - from < DAY_MINUTES
      ? Math.min(last, Math.floor(from) + DAY_MINUTES - DRAG_SNAP_MINUTES)
      : last;
  const minute = clamp(
    end + stepsBetween(grab, drop) * DRAG_SNAP_MINUTES,
    Math.min(shortest, end),
    Math.max(longest, end),
  );
  return {
    start: n.start,
    end: atMinute(
      grab.day,
      minute,
      n.end.getSeconds(),
      n.end.getMilliseconds(),
    ),
    allDay: false,
  };
}

/** Whether the end of `n` can be dragged: a timed item with an end field of its own. */
export function hasOwnEnd(
  n: NormalizedItem,
  activeTimeDateField: string | undefined,
): boolean {
  const [startKey, endKey] = parseActiveField(activeTimeDateField);
  return !n.isAllDay && endKey !== startKey && !!toDate(n.item[endKey]);
}

/** The item as it would be drawn with the new dates, and its updated object. */
export function previewMove<T extends CalendarItem>(
  n: NormalizedItem<T>,
  moved: MovedDates,
  activeTimeDateField: string | undefined,
): { item: T; n: NormalizedItem<T> } | null {
  const item = updateItemDates(n, moved, activeTimeDateField);
  const [normalized] = normalizeItems([item], activeTimeDateField);
  return normalized
    ? { item, n: { ...normalized, key: n.key, index: n.index } }
    : null;
}

/** The item would be drawn the same: same start, end and kind. */
export const isSameMove = (a: NormalizedItem, b: NormalizedItem) =>
  a.start.getTime() === b.start.getTime() &&
  a.end.getTime() === b.end.getTime() &&
  a.isAllDay === b.isAllDay;
