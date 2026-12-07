import { useCallback, useEffect, useRef, useState } from 'react';
import type { CalendarItem, ItemRenderInfo } from '../types';

/** How long the pointer rests on an item before its tooltip shows, in ms. */
export const TOOLTIP_DELAY = 400;

/** The item whose tooltip is shown, and the element it belongs to. */
export interface TooltipState {
  anchor: HTMLElement;
  item: CalendarItem;
  info: ItemRenderInfo;
}

/**
 * State of the tooltip with the full text of a cut-off item: shown after a short
 * delay, hidden at once. Escape and scrolling hide it too.
 */
export function useTooltip(enabled: boolean) {
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const hideTooltip = useCallback(() => {
    clearTimeout(timer.current);
    setTooltip(null);
  }, []);

  const showTooltip = useCallback((next: TooltipState) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setTooltip(next), TOOLTIP_DELAY);
  }, []);

  useEffect(() => {
    if (!tooltip) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') hideTooltip();
    };
    // Any scroll moves the item away from the tooltip.
    const onScroll = () => hideTooltip();
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('scroll', onScroll, true);
    };
  }, [tooltip, hideTooltip]);

  useEffect(() => {
    if (!enabled) hideTooltip();
  }, [enabled, hideTooltip]);

  useEffect(() => () => clearTimeout(timer.current), []);

  return { tooltip, showTooltip, hideTooltip };
}
