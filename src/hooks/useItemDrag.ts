import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { toDate } from '../core/date';
import {
  isSameMove,
  moveItem,
  previewMove,
  resizeItem,
  type DropZone,
} from '../core/drag';
import type { NormalizedItem } from '../core/items';
import type { CalendarItem, CalendarProps, CalendarView } from '../types';
import { scrollNearEdge, suppressNextClick, zoneAt, zoneOf } from './dragDom';
import { useIsomorphicLayoutEffect } from './useIsomorphicLayoutEffect';

/** How far the mouse moves (px) before a press becomes a drag instead of a click. */
const DRAG_DISTANCE = 4;
/** On touch, a press this long (ms) picks the item up; moving further first scrolls. */
const LONG_PRESS = 300;
const LONG_PRESS_TOLERANCE = 8;

/** Moving a whole item, or its end by the bottom edge. */
export type DragMode = 'move' | 'resize';

/** The item being dragged, and how it would look dropped where the pointer is. */
export interface DragState {
  n: NormalizedItem;
  mode: DragMode;
  /** `null` while the pointer is not over a day or a time of the calendar. */
  preview: NormalizedItem | null;
}

interface DragOptions {
  props: CalendarProps<CalendarItem>;
  view: CalendarView;
  startHour: number;
  endHour: number;
  /** An item was picked up, or put down (not called for a click). */
  onStart: () => void;
  onEnd: () => void;
}

/** One press on an item, from the pointer going down until it is released. */
interface Session {
  n: NormalizedItem;
  mode: DragMode;
  root: HTMLElement;
  /** Where it was grabbed, and the element of that zone (none in "+N more"). */
  grab: DropZone;
  grabEl: HTMLElement | null;
  pointerId: number;
  touch: boolean;
  startX: number;
  startY: number;
  x: number;
  y: number;
  /** Picked up: moved past `DRAG_DISTANCE`, or held for `LONG_PRESS`. */
  active: boolean;
  /** Escape was pressed: nothing happens until the pointer is released. */
  cancelled: boolean;
  /** Where it would land, or `null` off the calendar. */
  target: { item: CalendarItem; n: NormalizedItem } | null;
  scroller: HTMLElement | null;
  timer?: ReturnType<typeof setTimeout>;
  frame?: number;
}

type Listener = [EventTarget, string, EventListener, AddEventListenerOptions?];

/**
 * Drag and drop, and resizing, of items with the mouse, pen or touch (after a long
 * press). How views mark where items can land is in `dragDom`.
 */
export function useItemDrag(options: DragOptions) {
  const latest = useRef(options);
  useIsomorphicLayoutEffect(() => {
    latest.current = options;
  });
  const [drag, setDrag] = useState<DragState | null>(null);
  const [engine] = useState(() => createEngine(() => latest.current, setDrag));
  useEffect(() => engine.cancel, [engine]);
  return { drag, startDrag: engine.start, cancelDrag: engine.cancel };
}

function createEngine(
  getOptions: () => DragOptions,
  setDrag: (drag: DragState | null) => void,
) {
  let session: Session | null = null;

  const hours = () => {
    const { startHour, endHour } = getOptions();
    return { startHour, endHour };
  };

  /** The zone under the pointer. A resize follows its own timeline, also off it. */
  const zoneUnderPointer = (s: Session) =>
    s.mode === 'resize' && s.grabEl
      ? zoneOf(s.grabEl, s.x, s.y, hours())
      : zoneAt(s.root, s.x, s.y, hours());

  /** Where the item lands at `zone`. */
  const land = (s: Session, zone: DropZone) => {
    if (s.mode === 'move') return moveItem(s.n, s.grab, zone, hours());
    // Only the end moves, along the timeline it was grabbed on.
    return s.grab.kind === 'time' && zone.kind === 'time'
      ? resizeItem(s.n, s.grab, zone, hours())
      : null;
  };

  /** Moves the preview to where the pointer is. */
  const update = () => {
    const s = session;
    if (!s) return;
    const hit = zoneUnderPointer(s);
    // Past the edge of a scrolling view, keep scrolling it.
    if (hit) s.scroller = hit.el.closest<HTMLElement>('[data-rlc-scroll]');
    const moved = hit && land(s, hit.zone);
    const { activeTimeDateField } = getOptions().props;
    const target = moved && previewMove(s.n, moved, activeTimeDateField);
    const same =
      target && s.target
        ? isSameMove(target.n, s.target.n)
        : target === s.target;
    if (same) return;
    s.target = target;
    setDrag({ n: s.n, mode: s.mode, preview: target?.n ?? null });
  };

  // Every frame, so the preview also follows the wheel and the auto-scroll.
  const tick = () => {
    const s = session;
    if (!s) return;
    update();
    if (s.scroller && scrollNearEdge(s.scroller, s.x, s.y)) update();
    s.frame = requestAnimationFrame(tick);
  };

  /** Picks the item up. */
  const activate = () => {
    const s = session;
    if (!s || s.active) return;
    clearTimeout(s.timer);
    s.active = true;
    getOptions().onStart();
    setDrag({ n: s.n, mode: s.mode, preview: null });
    tick();
  };

  /** Escape: puts the item back; the release that follows is not a click. */
  const putBack = () => {
    const s = session;
    if (!s?.active) return;
    if (s.frame) cancelAnimationFrame(s.frame);
    s.frame = undefined;
    s.active = false;
    s.cancelled = true;
    s.target = null;
    setDrag(null);
    getOptions().onEnd();
  };

  /** Ends the session; drops the item when `drop` is set. */
  const finish = (drop: boolean) => {
    const s = session;
    if (!s) return;
    session = null;
    clearTimeout(s.timer);
    if (s.frame) cancelAnimationFrame(s.frame);
    listen(false);
    if (drop && (s.active || s.cancelled)) suppressNextClick();
    if (!s.active) return;
    setDrag(null);
    const { props, view, onEnd } = getOptions();
    onEnd();
    const { n, target } = s;
    if (!drop || !target || isSameMove(target.n, n)) return;
    const callback =
      s.mode === 'resize' ? props.onItemResize : props.onItemDrop;
    callback?.({
      item: n.item,
      updatedItem: target.item,
      start: target.n.start,
      end: target.n.end,
      allDay: target.n.isAllDay,
      view,
    });
  };

  /** The session a pointer event belongs to. */
  const sessionOf = (event: globalThis.PointerEvent) =>
    session?.pointerId === event.pointerId ? session : null;

  const onMove = (event: globalThis.PointerEvent) => {
    const s = sessionOf(event);
    if (!s) return;
    s.x = event.clientX;
    s.y = event.clientY;
    if (s.active || s.cancelled) return;
    const distance = Math.hypot(s.x - s.startX, s.y - s.startY);
    // A finger that moves before the long press scrolls the page instead.
    if (s.touch) {
      if (distance > LONG_PRESS_TOLERANCE) finish(false);
    } else if (distance >= DRAG_DISTANCE) {
      activate();
    }
  };
  const onUp = (event: globalThis.PointerEvent) => {
    const s = sessionOf(event);
    if (!s) return;
    s.x = event.clientX;
    s.y = event.clientY;
    if (s.active) update();
    finish(true);
  };
  const onCancel = (event: globalThis.PointerEvent) => {
    if (sessionOf(event)) finish(false);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') putBack();
  };
  const onBlur = () => finish(false);
  // While dragging, the finger moves the item, not the page.
  const onTouchMove = (event: TouchEvent) => {
    if (session?.active || session?.cancelled) event.preventDefault();
  };
  const preventDefault = (event: Event) => event.preventDefault();

  /** Adds or removes the page-wide listeners of a session. */
  const listen = (add: boolean) => {
    // Built here, not up front: there is no window on a server.
    const listeners: Listener[] = [
      [window, 'pointermove', onMove as EventListener],
      [window, 'pointerup', onUp as EventListener],
      [window, 'pointercancel', onCancel as EventListener],
      [window, 'keydown', onKeyDown as EventListener],
      [window, 'blur', onBlur],
      [document, 'touchmove', onTouchMove as EventListener, { passive: false }],
      // A long press opens neither the context menu nor a text selection.
      [document, 'contextmenu', preventDefault],
      [document, 'selectstart', preventDefault],
    ];
    for (const [target, type, listener, options] of listeners) {
      if (add) target.addEventListener(type, listener, options);
      else target.removeEventListener(type, listener, options);
    }
  };

  /** A press on an item, or on its resize handle. */
  const start = (
    event: PointerEvent<HTMLElement>,
    n: NormalizedItem,
    mode: DragMode = 'move',
  ) => {
    // Ctrl+click opens the context menu on a Mac.
    if (session || !event.isPrimary || event.button !== 0 || event.ctrlKey) {
      return;
    }
    const element = event.currentTarget;
    const root = element.closest<HTMLElement>('.rlc');
    if (!root) return;
    const { clientX: x, clientY: y } = event;
    // The "+N more" list covers the grid: the day is that of the list.
    const list = element.closest<HTMLElement>('.rlc-popover');
    const listDay = toDate(list?.dataset.rlcDay);
    const hit = listDay ? null : zoneAt(root, x, y, hours());
    const grab: DropZone | undefined = listDay
      ? { kind: 'day', day: listDay }
      : hit?.zone;
    // Only items on a timeline have an end to drag.
    if (!grab || (mode === 'resize' && grab.kind !== 'time')) return;

    session = {
      n,
      mode,
      root,
      grab,
      grabEl: hit?.el ?? null,
      pointerId: event.pointerId,
      touch: event.pointerType === 'touch',
      startX: x,
      startY: y,
      x,
      y,
      active: false,
      cancelled: false,
      target: null,
      scroller: null,
    };
    listen(true);
    if (session.touch) session.timer = setTimeout(activate, LONG_PRESS);
  };

  return { start, cancel: () => finish(false) };
}
