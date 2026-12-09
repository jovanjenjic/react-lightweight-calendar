import { describe, expect, it } from 'vitest';
import type { CalendarItem } from '../types';
import {
  hasOwnEnd,
  moveItem,
  previewMove,
  resizeItem,
  type DropZone,
  type TimeZone,
} from './drag';
import { normalizeItems } from './items';

// Runs in America/New_York (see `test:unit`), which has daylight saving time.
const local = (y: number, m: number, d: number, h = 0, min = 0) =>
  new Date(y, m - 1, d, h, min);
const june = (d: number, h = 0, min = 0) => local(2025, 6, d, h, min);
const one = (item: CalendarItem, field = 'start-end') =>
  normalizeItems([item], field)[0];
const time = (d: number, h: number, min = 0): TimeZone => ({
  kind: 'time',
  day: june(d),
  minute: h * 60 + min,
});
const timed = (start: Date, end: Date) =>
  one({ start: start.toISOString(), end: end.toISOString() });

describe('moveItem', () => {
  it('moves a timed item by the snapped distance and keeps its length', () => {
    const n = timed(june(4, 9, 10), june(4, 10, 10));
    // Grabbed at 9:30 on Wednesday, dropped at 14:37 on Friday: 5 hours later.
    expect(moveItem(n, time(4, 9, 30), time(6, 14, 37))).toEqual({
      start: june(6, 14, 10),
      end: june(6, 15, 10),
      allDay: false,
    });
  });

  it('keeps a step of the item on the visible hours of its day', () => {
    const n = timed(june(4, 9), june(4, 12));
    const options = { startHour: 8, endHour: 24 };
    // Grabbed near its end and pulled to the top: it may start before the first
    // hour, but ends at least a step after it.
    expect(moveItem(n, time(4, 11, 59), time(4, 8), options)).toMatchObject({
      start: june(4, 5, 15),
      end: june(4, 8, 15),
    });
    // Pulled to the bottom: it may cross midnight, but starts on the day.
    expect(moveItem(n, time(4, 9), time(4, 23, 59), options)).toMatchObject({
      start: june(4, 23, 45),
      end: june(5, 2, 45),
    });
  });

  it('runs into the day before when pulled above midnight', () => {
    const n = timed(june(5, 0, 30), june(5, 1, 30));
    expect(moveItem(n, time(5, 1), time(5, 0))).toEqual({
      start: june(4, 23, 30),
      end: june(5, 0, 30),
      allDay: false,
    });
    // Like at the bottom, a step of it stays on the day it is dropped on.
    expect(moveItem(n, time(5, 1, 25), time(5, 0)).end).toEqual(june(5, 0, 15));
  });

  it('never pushes a start back onto the visible hours by itself', () => {
    // Starts after the last full step of the day (17:45 for endHour 18).
    const n = timed(june(4, 17, 50), june(4, 18, 30));
    const options = { startHour: 8, endHour: 18 };
    expect(
      moveItem(n, time(4, 17, 55), time(5, 17, 56), options).start,
    ).toEqual(june(5, 17, 50));
  });

  it('moves an item that starts before the visible hours freely', () => {
    const n = timed(june(4, 6), june(4, 10));
    const moved = moveItem(n, time(4, 9), time(4, 10), { startHour: 8 });
    expect(moved.start).toEqual(june(4, 7));
  });

  it('turns a timed item into an all-day item on the all-day row', () => {
    const n = timed(june(4, 9), june(4, 10));
    expect(moveItem(n, time(4, 9), { kind: 'allday', day: june(6) })).toEqual({
      start: june(6),
      end: june(7),
      allDay: true,
    });
  });

  it('turns an all-day item into an hour at the slot on a timeline', () => {
    const n = one({ start: '2025-06-02', end: '2025-06-04' });
    const grab: DropZone = { kind: 'allday', day: june(3) };
    expect(moveItem(n, grab, time(5, 10, 20))).toEqual({
      start: june(5, 10, 15),
      end: june(5, 11, 15),
      allDay: false,
    });
  });

  it('moves multi-day items by the days from where they were grabbed', () => {
    const n = one({ start: '2025-06-02', end: '2025-06-04' });
    // Grabbed on its second day and dropped on Saturday.
    const grab: DropZone = { kind: 'day', day: june(3) };
    expect(moveItem(n, grab, { kind: 'day', day: june(7) })).toEqual({
      start: june(6),
      end: june(9),
      allDay: true,
    });
  });

  it('turns a timed item of 24 hours or more into an hour on a timeline', () => {
    const n = timed(june(2, 10), june(4, 10));
    const grab: DropZone = { kind: 'allday', day: june(3) };
    expect(moveItem(n, grab, time(5, 15, 20))).toEqual({
      start: june(5, 15, 15),
      end: june(5, 16, 15),
      allDay: false,
    });
    // On the all-day row it keeps its length and its times.
    expect(moveItem(n, grab, { kind: 'allday', day: june(5) })).toEqual({
      start: june(4, 10),
      end: june(6, 10),
      allDay: false,
    });
  });

  it('moves the items of the in-place views by hours', () => {
    const n = timed(june(4, 9, 30), june(4, 10));
    const moved = moveItem(
      n,
      { kind: 'hour', day: june(4), hour: 9 },
      { kind: 'hour', day: june(5), hour: 14 },
    );
    expect(moved).toMatchObject({ start: june(5, 14, 30), end: june(5, 15) });
  });

  it('keeps the clock time across a daylight saving change', () => {
    // Clocks in New York moved forward on Sunday, March 9 2025.
    const n = one({
      start: local(2025, 3, 7, 9).toISOString(),
      end: local(2025, 3, 7, 10).toISOString(),
    });
    const friday = local(2025, 3, 7);
    const monday = local(2025, 3, 10);
    expect(
      moveItem(n, { kind: 'day', day: friday }, { kind: 'day', day: monday }),
    ).toMatchObject({
      start: local(2025, 3, 10, 9),
      end: local(2025, 3, 10, 10),
    });
    expect(
      moveItem(
        n,
        { kind: 'time', day: friday, minute: 9 * 60 },
        { kind: 'time', day: monday, minute: 9 * 60 },
      ).start,
    ).toEqual(local(2025, 3, 10, 9));
  });
});

describe('resizeItem', () => {
  it('moves the end by the snapped distance and keeps the start', () => {
    const n = timed(june(4, 9, 10), june(4, 10, 10));
    // Grabbed at 10:05 and pulled to 11:42: 1 hour 37 minutes, so 6 steps of 15.
    expect(resizeItem(n, time(4, 10, 5), time(4, 11, 42))).toEqual({
      start: june(4, 9, 10),
      end: june(4, 11, 40),
      allDay: false,
    });
  });

  it('keeps the item at least one step long', () => {
    const n = timed(june(4, 9, 10), june(4, 10, 10));
    expect(resizeItem(n, time(4, 10), time(4, 6)).end).toEqual(june(4, 9, 25));
  });

  it('keeps the end on the visible hours of the day it was grabbed on', () => {
    const n = timed(june(4, 21), june(4, 22));
    const options = { startHour: 8, endHour: 23 };
    expect(resizeItem(n, time(4, 22), time(4, 22, 59), options).end).toEqual(
      june(4, 23),
    );
    // Starting before the visible hours, it ends a step after the first one.
    const early = timed(june(4, 6), june(4, 9));
    expect(resizeItem(early, time(4, 9), time(4, 8), options).end).toEqual(
      june(4, 8, 15),
    );
  });

  it('resizes the last day of an item that crosses midnight, under a day', () => {
    const n = timed(june(4, 22), june(5, 1));
    expect(resizeItem(n, time(5, 1), time(5, 3)).end).toEqual(june(5, 3));
    // Never a day or longer, or it would leave the timeline.
    expect(resizeItem(n, time(5, 1), time(5, 23, 59)).end).toEqual(
      june(5, 21, 45),
    );
  });

  it('never moves the end the other way to keep it within the limits', () => {
    // Shorter than a step: pulled up, it stays as it is.
    const n = timed(june(4, 9), june(4, 9, 5));
    expect(resizeItem(n, time(4, 9, 5), time(4, 8)).end).toEqual(june(4, 9, 5));
  });

  it('resizes items of a day or longer on the day timeline', () => {
    // DAY_REVERSE draws them on the line; they may grow until midnight.
    const n = timed(june(2, 10), june(4, 12));
    expect(resizeItem(n, time(4, 12), time(4, 15)).end).toEqual(june(4, 15));
    expect(resizeItem(n, time(4, 12), time(4, 23, 59)).end).toEqual(june(5));
    expect(resizeItem(n, time(4, 12), time(4, 0)).end).toEqual(june(4, 0, 15));
  });

  it('keeps the clock time across a daylight saving change', () => {
    // March 9, 2025 has 23 hours in New York.
    const day = local(2025, 3, 9);
    const n = timed(local(2025, 3, 9, 1), local(2025, 3, 9, 4));
    const zone = (h: number): TimeZone => ({
      kind: 'time',
      day,
      minute: h * 60,
    });
    expect(resizeItem(n, zone(4), zone(6)).end).toEqual(local(2025, 3, 9, 6));
  });
});

describe('hasOwnEnd', () => {
  it('is true for timed items with an end field of their own', () => {
    expect(hasOwnEnd(timed(june(4, 9), june(4, 10)), 'start-end')).toBe(true);
    expect(hasOwnEnd(one({ start: june(4, 9) }), 'start-end')).toBe(false);
    expect(hasOwnEnd(one({ start: june(4, 9) }, 'start'), 'start')).toBe(false);
    expect(
      hasOwnEnd(one({ start: '2025-06-04', end: '2025-06-05' }), 'start-end'),
    ).toBe(false);
  });
});

describe('previewMove', () => {
  it('draws the moved item as it will be shown, with the same key', () => {
    const n = one({ id: 'a', start: '2025-06-02', end: '2025-06-04' });
    const moved = { start: june(4), end: june(7), allDay: true };
    const preview = previewMove(n, moved, 'start-end');
    expect(preview?.n).toMatchObject({
      key: 'a',
      start: june(4),
      end: june(7),
      isAllDay: true,
      firstKey: '2025-06-04',
      lastKey: '2025-06-06',
    });
    expect(preview?.item).toMatchObject({ start: '2025-06-04' });
  });
});
