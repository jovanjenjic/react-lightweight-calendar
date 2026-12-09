import { toDate } from '../core/date';
import type { DropZone } from '../core/drag';

/** Near the edge of a scrolling view (px), dragging scrolls it, up to this fast (px per frame). */
const SCROLL_EDGE = 48;
const SCROLL_SPEED = 16;

/** A drop zone, and the element of the view that stands for it. */
export interface ZoneHit {
  zone: DropZone;
  el: HTMLElement;
}

interface Hours {
  startHour: number;
  endHour: number;
}

/**
 * The drop zone `el` stands for at a point. Views mark their zones with `data-rlc-zone`
 * and `data-rlc-day`, the hour cells also with `data-rlc-hour`, and the horizontal
 * timeline with `data-rlc-axis="x"`.
 */
export function zoneOf(
  el: HTMLElement,
  x: number,
  y: number,
  { startHour, endHour }: Hours,
): ZoneHit | null {
  const { rlcZone: kind, rlcDay, rlcHour, rlcAxis } = el.dataset;
  const day = toDate(rlcDay);
  if (!day) return null;
  switch (kind) {
    case 'day':
    case 'allday':
      return { zone: { kind, day }, el };
    case 'hour':
      return { zone: { kind, day, hour: Number(rlcHour) }, el };
    case 'time': {
      const box = el.getBoundingClientRect();
      const ratio =
        rlcAxis === 'x'
          ? (x - box.left) / box.width
          : (y - box.top) / box.height;
      const hour =
        startHour + Math.min(Math.max(ratio, 0), 1) * (endHour - startHour);
      const minute = Math.min(hour * 60, endHour * 60 - 1);
      return { zone: { kind, day, minute }, el };
    }
    default:
      return null;
  }
}

/** The drop zone of the calendar `root` under a point. */
export function zoneAt(
  root: HTMLElement,
  x: number,
  y: number,
  hours: Hours,
): ZoneHit | null {
  // The document, or the shadow root the calendar is rendered in.
  const scope = root.getRootNode() as Document | ShadowRoot;
  for (const el of scope.elementsFromPoint(x, y)) {
    if (!(el instanceof HTMLElement) || !root.contains(el)) continue;
    const hit = zoneOf(el, x, y, hours);
    if (hit) return hit;
  }
  return null;
}

/**
 * Scrolls a view marked `data-rlc-scroll` when the point is near its edge, faster the
 * nearer it is. `true` when it scrolled.
 */
export function scrollNearEdge(el: HTMLElement, x: number, y: number): boolean {
  const box = el.getBoundingClientRect();
  const horizontal = el.dataset.rlcScroll === 'x';
  const [pos, from, to] = horizontal
    ? [x, box.left, box.right]
    : [y, box.top, box.bottom];
  const [across, acrossFrom, acrossTo] = horizontal
    ? [y, box.top, box.bottom]
    : [x, box.left, box.right];
  if (across < acrossFrom || across > acrossTo) return false;
  const edge = Math.min(SCROLL_EDGE, (to - from) / 4);
  // Negative near the start, positive near the end.
  const depth = Math.max(pos - (to - edge), 0) - Math.max(from + edge - pos, 0);
  if (!depth) return false;
  const speed = Math.round(SCROLL_SPEED * Math.min(Math.abs(depth) / edge, 1));
  const key = horizontal ? 'scrollLeft' : 'scrollTop';
  const before = el[key];
  el[key] += Math.sign(depth) * Math.max(speed, 1);
  return el[key] !== before;
}

/** The click that follows a drop is not a click on the item or the cell under it. */
export function suppressNextClick() {
  const stop = (event: Event) => {
    event.stopPropagation();
    event.preventDefault();
  };
  window.addEventListener('click', stop, { capture: true, once: true });
  setTimeout(() => window.removeEventListener('click', stop, true));
}
