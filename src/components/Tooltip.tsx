import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useCalendar } from '../context';
import { useIsomorphicLayoutEffect } from '../hooks/useIsomorphicLayoutEffect';
import type { TooltipState } from '../hooks/useTooltip';

/** Space between the tooltip and its item, in px. */
const GAP = 6;

/**
 * Whether some of an element's text is cut off: by its own overflow, by a part that
 * clips its text (an ellipsis), or by an item time that narrow layouts hide.
 */
export function isTextClipped(element: HTMLElement): boolean {
  if (overflows(element)) return true;
  for (const part of element.querySelectorAll<HTMLElement>('*')) {
    const style = getComputedStyle(part);
    if (style.display === 'none') {
      if (part.classList.contains('rlc-event__time')) return true;
      continue;
    }
    const clips =
      style.overflowX !== 'visible' || style.overflowY !== 'visible';
    if (clips && overflows(part)) return true;
  }
  return false;
}

// Heights get a pixel of slack: line boxes round up without cutting any text.
const overflows = (element: Element) =>
  element.scrollWidth > element.clientWidth ||
  element.scrollHeight > element.clientHeight + 1;

/** The full text of a cut-off item, next to the item. */
export function Tooltip({
  anchor,
  item,
  info,
  onClose,
}: TooltipState & { onClose: () => void }) {
  const { props } = useCalendar();
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ top: number; left: number }>();

  // Above the item, aligned with its start, or below it when there is no room above.
  // Kept inside the calendar.
  useIsomorphicLayoutEffect(() => {
    const tooltip = ref.current;
    const root = tooltip?.closest<HTMLElement>('.rlc');
    if (!tooltip || !root) return;
    const rootBox = root.getBoundingClientRect();
    const box = anchor.getBoundingClientRect();
    // Only the part of the item inside the calendar counts.
    const top = Math.max(box.top, rootBox.top) - rootBox.top;
    const bottom = Math.min(box.bottom, rootBox.bottom) - rootBox.top;
    const { offsetWidth: width, offsetHeight: height } = tooltip;
    const above = top - GAP - height;
    setPosition({
      top:
        above >= 0
          ? above
          : Math.min(bottom + GAP, Math.max(root.clientHeight - height, 0)),
      left: Math.min(
        Math.max(box.left - rootBox.left, 0),
        Math.max(root.clientWidth - width, 0),
      ),
    });
  }, [anchor, item]);

  // The item can disappear while hovered, when the data or the period changes.
  useEffect(() => {
    if (!anchor.isConnected) onClose();
  });

  const content: ReactNode = props.renderTooltip ? (
    props.renderTooltip(item, info)
  ) : (
    <DefaultContent title={item.title} timeLabel={info.timeLabel} />
  );
  if (content === null || content === undefined || content === false) {
    return null;
  }

  return (
    <div
      ref={ref}
      className="rlc-tooltip"
      // The item's accessible name already has the full text.
      aria-hidden="true"
      style={position ?? { top: 0, left: 0, visibility: 'hidden' }}
    >
      {content}
    </div>
  );
}

function DefaultContent({
  title,
  timeLabel,
}: {
  title: unknown;
  timeLabel: string;
}) {
  const text = title == null ? '' : String(title);
  return (
    <>
      {text && <span className="rlc-tooltip__title">{text}</span>}
      {timeLabel && <span className="rlc-tooltip__time">{timeLabel}</span>}
    </>
  );
}
