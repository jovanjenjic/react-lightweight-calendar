import { addDays, differenceInCalendarDays, format, formatISO } from 'date-fns';
import type { CalendarItem } from '../types';
import { isDateOnlyString, toDate, toDateKey } from './date';
import { parseActiveField, type NormalizedItem } from './items';

/** The new dates of a moved or resized item. `end` is exclusive. */
export interface MovedDates {
  start: Date;
  end: Date;
  allDay: boolean;
}

/**
 * `n.item` with its date fields set to `moved`, each written in the format it had, so
 * it can replace the item in your data. Dates that did not change are left as they are.
 */
export function updateItemDates<T extends CalendarItem>(
  n: NormalizedItem<T>,
  moved: MovedDates,
  activeTimeDateField: string | undefined,
): T {
  const [startKey, endKey] = parseActiveField(activeTimeDateField);
  const { item } = n;
  const next: CalendarItem = { ...item };
  const rawStart = item[startKey];
  const rawEnd = item[endKey];
  const oldEnd = endKey === startKey ? null : toDate(rawEnd);

  if (moved.allDay && n.isAllDay) {
    // Still all-day: shift the stored values by whole days, which keeps their own
    // way of giving the end (the last day, the midnight after it, or a time).
    const days = differenceInCalendarDays(moved.start, n.start);
    const oldStart = toDate(rawStart) ?? n.start;
    next[startKey] = formatLike(rawStart, addDays(oldStart, days), true);
    if (oldEnd) next[endKey] = formatLike(rawEnd, addDays(oldEnd, days), true);
    return next as T;
  }

  const sameKind = moved.allDay === n.isAllDay;
  const changed = (a: Date, b: Date) =>
    !sameKind || a.getTime() !== b.getTime();
  if (moved.allDay) next.allDay = true;
  else if (item.allDay === true) next.allDay = false;
  if (changed(moved.start, n.start)) {
    next[startKey] = formatLike(rawStart, moved.start, moved.allDay);
  }
  if (oldEnd && changed(moved.end, n.end)) {
    // A date-only end is the last day itself.
    const end =
      moved.allDay && isDateOnlyString(rawEnd)
        ? addDays(moved.end, -1)
        : moved.end;
    next[endKey] = formatLike(rawEnd, end, moved.allDay);
  }
  return next as T;
}

const LOCAL_DATE_TIME = /^\d{4}-\d{2}-\d{2}([T ])\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/;

/** `date` written like `raw`: a `Date`, a timestamp, or a string of the same kind. */
function formatLike(raw: unknown, date: Date, allDay: boolean): unknown {
  if (raw instanceof Date) return date;
  if (typeof raw === 'number') return date.getTime();
  const value = String(raw).trim();
  if (allDay && isDateOnlyString(value)) return toDateKey(date);
  if (/z$/i.test(value)) {
    const iso = date.toISOString();
    return /\.\d+z$/i.test(value) ? iso : iso.replace(/\.\d{3}Z$/, 'Z');
  }
  if (/[+-]\d{2}:?\d{2}$/.test(value)) return formatISO(date);
  // Local time: the same separator and precision, or a full local date-time.
  const match = LOCAL_DATE_TIME.exec(value);
  const seconds = !match || match[2] ? ':ss' : '';
  const ms = match?.[3] ? '.SSS' : '';
  return format(date, `yyyy-MM-dd'${match?.[1] ?? 'T'}'HH:mm${seconds}${ms}`);
}
