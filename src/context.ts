import type { Locale } from 'date-fns';
import { createContext, useContext, type PointerEvent } from 'react';
import type { DEFAULT_FORMATS } from './constants';
import { createDateInfo } from './core/date';
import { formatItemTime } from './core/format';
import { isMultiDay, itemsInRange, type NormalizedItem } from './core/items';
import type { DragMode, DragState } from './hooks/useItemDrag';
import type { TooltipState } from './hooks/useTooltip';
import type {
  CalendarItem,
  CalendarProps,
  CalendarView,
  CellInfo,
  ColorDot,
  ItemRenderInfo,
  ResolvedLabels,
  WeekDay,
} from './types';

/** Everything the parts of the calendar share, resolved once per render. */
export interface CalendarContextValue {
  props: CalendarProps<CalendarItem>;
  view: CalendarView;
  /** Items in the visible period, in display order. */
  items: NormalizedItem[];
  currentDate: Date;
  weekStartsOn: WeekDay;
  locale: Locale | undefined;
  labels: ResolvedLabels;
  formats: Record<keyof typeof DEFAULT_FORMATS, string>;
  now: Date;
  todayKey: string;
  startHour: number;
  endHour: number;
  colorDotsByDate: ReadonlyMap<string, ColorDot>;
  /** Cells (`yyyy-MM-dd` or `yyyy-MM-dd HH:mm:ss`) collapsed by `cellDisplayMode`. */
  collapsedCells: ReadonlySet<string>;
  hoveredKey: string | null;
  setHoveredKey: (key: string | null) => void;
  /** Opens the list of a day's items next to `anchor`. */
  openMore: (date: Date, anchor: HTMLElement) => void;
  /** Shows the tooltip of an item after a short delay. */
  showTooltip: (tooltip: TooltipState) => void;
  hideTooltip: () => void;
  /** `yyyy-MM-dd` of the period before (-1) or after (1) the current one. */
  shift: (direction: -1 | 1) => string;
  /** The item being dragged and where it would land. */
  drag: DragState | null;
  canDrag: (n: NormalizedItem) => boolean;
  /** Whether the end of `n` can be dragged, on a piece that shows it. */
  canResize: (n: NormalizedItem) => boolean;
  /** Called on a press on an item that can be dragged, or on its resize handle. */
  startDrag: (
    event: PointerEvent<HTMLElement>,
    n: NormalizedItem,
    mode?: DragMode,
  ) => void;
}

export const CalendarContext = createContext<CalendarContextValue | null>(null);

export function useCalendar(): CalendarContextValue {
  const context = useContext(CalendarContext);
  if (!context) {
    throw new Error('Calendar parts must be rendered inside <Calendar>.');
  }
  return context;
}

/** How one drawn piece of an item looks; the rest of `info` comes from the item. */
export type ItemPiece = Pick<
  ItemRenderInfo,
  'isAllDay' | 'continuesBefore' | 'continuesAfter' | 'isCompact'
>;

/**
 * The `CellInfo` of `day`, or of one hour of it, with the items that overlap it: those
 * of `items`, or of every item in the view. `wholeDay` covers the whole day but keeps
 * `hour` (day headers report `hour: 0`).
 */
export function createCellInfo(
  ctx: CalendarContextValue,
  day: Date,
  options: {
    hour?: number;
    wholeDay?: boolean;
    currentMonth?: number;
    items?: NormalizedItem[];
  },
): CellInfo {
  const {
    hour,
    wholeDay = hour === undefined,
    currentMonth,
    items = ctx.items,
  } = options;
  // Local hours, so an hour cell is one hour long on daylight saving days too.
  const at = (h: number) =>
    new Date(day.getFullYear(), day.getMonth(), day.getDate(), h);
  const from = wholeDay ? 0 : (hour ?? 0);
  const start = at(from);
  const end = at(wholeDay ? 24 : from + 1);
  return {
    ...createDateInfo(day, { hour, currentMonth, today: ctx.now }),
    start,
    end,
    items: itemsInRange(items, start, end).map((n) => n.item),
  };
}

/** The `CellInfo` of one hour of `day`, with `hour` always set. */
export const createHourInfo = (
  ctx: CalendarContextValue,
  day: Date,
  hour: number,
  items: NormalizedItem[],
) => ({ ...createCellInfo(ctx, day, { hour, items }), hour });

/** The `info` argument of the item renderers. */
export function createItemInfo(
  n: NormalizedItem,
  ctx: CalendarContextValue,
  piece: ItemPiece,
): ItemRenderInfo {
  return {
    start: n.start,
    end: n.end,
    view: ctx.view,
    ...piece,
    isMultiDay: isMultiDay(n),
    isHovered: ctx.hoveredKey === n.key,
    ...formatItemTime(n, ctx.formats.time, ctx.locale),
  };
}
