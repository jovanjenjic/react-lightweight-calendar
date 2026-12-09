import { describe, expect, it } from 'vitest';
import type { CalendarItem } from '../types';
import { normalizeItems } from './items';
import { updateItemDates } from './updateItem';

// Runs in America/New_York (see `test:unit`), which has daylight saving time.
const june = (d: number, h = 0, min = 0) => new Date(2025, 5, d, h, min);
const one = (item: CalendarItem, field = 'start-end') =>
  normalizeItems([item], field)[0];
const timed = (start: Date, end: Date) =>
  one({ start: start.toISOString(), end: end.toISOString() });

describe('updateItemDates', () => {
  const later = { start: june(5, 10), end: june(5, 11), allDay: false };

  it('writes each date in the format it had', () => {
    const cases: [unknown, unknown][] = [
      [june(4, 9), june(5, 10)],
      [june(4, 9).getTime(), june(5, 10).getTime()],
      ['2025-06-04T13:00:00Z', '2025-06-05T14:00:00Z'],
      ['2025-06-04T13:00:00.000Z', '2025-06-05T14:00:00.000Z'],
      ['2025-06-04 09:00', '2025-06-05 10:00'],
      ['2025-06-04T09:00:00', '2025-06-05T10:00:00'],
      ['2025-06-04T15:00:00+02:00', '2025-06-05T10:00:00-04:00'],
    ];
    for (const [start, expected] of cases) {
      const n = one({ start, end: start }, 'start');
      expect(updateItemDates(n, later, 'start').start).toEqual(expected);
    }
  });

  it('shifts all-day dates and keeps a date-only end inclusive', () => {
    const item = { id: 1, start: '2025-06-02', end: '2025-06-04', x: 'kept' };
    const moved = { start: june(4), end: june(7), allDay: true };
    expect(updateItemDates(one(item), moved, 'start-end')).toEqual({
      id: 1,
      start: '2025-06-04',
      end: '2025-06-06',
      x: 'kept',
    });
    expect(item.start).toBe('2025-06-02');
  });

  it('keeps the times of all-day items that have them', () => {
    const item = {
      start: '2025-06-02T10:00',
      end: '2025-06-03T15:00',
      allDay: true,
    };
    const moved = { start: june(5), end: june(7), allDay: true };
    expect(updateItemDates(one(item), moved, 'start-end')).toMatchObject({
      start: '2025-06-05T10:00',
      end: '2025-06-06T15:00',
    });
  });

  it('marks a timed item dropped on the all-day row as all-day', () => {
    const n = timed(june(4, 9), june(4, 10));
    const moved = { start: june(6), end: june(7), allDay: true };
    const item = updateItemDates(n, moved, 'start-end');
    expect(item.allDay).toBe(true);
    expect(one(item)).toMatchObject({
      start: june(6),
      end: june(7),
      isAllDay: true,
    });
  });

  it('gives date-only all-day items a time when dropped on a timeline', () => {
    const n = one({ start: '2025-06-02', end: '2025-06-02', allDay: true });
    expect(updateItemDates(n, later, 'start-end')).toEqual({
      start: '2025-06-05T10:00:00',
      end: '2025-06-05T11:00:00',
      allDay: false,
    });
  });

  it('leaves the dates that did not change as they were', () => {
    const item = { start: '2025-06-04 09:00', end: '2025-06-04T10:00:00Z' };
    const n = one(item);
    const moved = { start: n.start, end: june(4, 11), allDay: false };
    expect(updateItemDates(n, moved, 'start-end')).toEqual({
      start: '2025-06-04 09:00',
      end: '2025-06-04T15:00:00Z',
    });
  });

  it('writes only the fields the item has', () => {
    const n = one({ start: '2025-06-04T09:00:00' }, 'start-end');
    expect(updateItemDates(n, later, 'start-end')).toEqual({
      start: '2025-06-05T10:00:00',
    });
  });
});
