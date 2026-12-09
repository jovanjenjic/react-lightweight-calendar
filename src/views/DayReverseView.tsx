import { useMemo, type CSSProperties, type MouseEvent } from 'react';
import { DayHeader } from '../components/DayHeader';
import { EventItem } from '../components/EventItem';
import { HourLabel } from '../components/HourLabel';
import { createHourInfo, useCalendar } from '../context';
import { toDateKey, type ViewRange } from '../core/date';
import type { NormalizedItem } from '../core/items';
import { layoutHorizontal } from '../core/layout';
import { useHours } from '../hooks/useHours';
import { useScrollToHour } from '../hooks/useScrollToHour';

/** DAY_REVERSE: one day on a horizontal hour axis, items in lanes. */
export function DayReverseView({
  items,
  range,
}: {
  items: NormalizedItem[];
  range: ViewRange;
}) {
  const ctx = useCalendar();
  const { props, startHour, endHour } = ctx;
  const day = range.days[0];
  const hours = useHours(startHour, endHour);
  const total = hours.length * 60;
  const { segments, laneCount } = useMemo(
    () => layoutHorizontal(items, day, { startHour, endHour }),
    [items, day, startHour, endHour],
  );
  // Where a dragged item would land, on the lane it was on.
  const drop = ctx.drag?.preview;
  const dragKey = ctx.drag?.n.key;
  const dropSegments = useMemo(() => {
    if (!drop) return [];
    const lane = segments.find((s) => s.n.key === dragKey)?.lane ?? 0;
    return layoutHorizontal([drop], day, { startHour, endHour }).segments.map(
      (s) => ({ ...s, lane }),
    );
  }, [drop, dragKey, segments, day, startHour, endHour]);
  const scrollRef = useScrollToHour(range, 'x');
  const isToday = toDateKey(day) === ctx.todayKey;
  const nowMinutes =
    ctx.now.getHours() * 60 + ctx.now.getMinutes() - startHour * 60;

  const slotInfo = (hour: number) => createHourInfo(ctx, day, hour, items);
  const onSlotClick = (hour: number) => (event: MouseEvent<HTMLElement>) =>
    props.onCellClick?.(slotInfo(hour), event);

  return (
    <div className="rlc-dayrev">
      <DayHeader day={day} column={0} />
      <div className="rlc-dayrev__scroll" ref={scrollRef} data-rlc-scroll="x">
        <div
          className="rlc-dayrev__inner"
          style={
            {
              '--_hours': hours.length,
              '--_lanes': Math.max(laneCount, 1),
            } as CSSProperties
          }
        >
          <div className="rlc-dayrev__hours">
            {hours.map((hour) => (
              <div key={hour} className="rlc-dayrev__hour" data-rlc-hour={hour}>
                <HourLabel hour={hour} day={day} />
              </div>
            ))}
          </div>
          <div
            className="rlc-dayrev__track"
            data-rlc-zone="time"
            data-rlc-axis="x"
            data-rlc-day={toDateKey(day)}
          >
            {hours.map((hour) => (
              <div
                key={hour}
                className="rlc-dayrev__slot"
                onClick={onSlotClick(hour)}
              >
                {props.renderSlotContent && (
                  <div className="rlc-slot__content">
                    {props.renderSlotContent(slotInfo(hour))}
                  </div>
                )}
              </div>
            ))}
            {segments.map((s) => (
              <EventItem
                key={s.n.key}
                n={s.n}
                variant="timed"
                isCompact
                continuesBefore={s.continuesBefore}
                continuesAfter={s.continuesAfter}
                style={
                  {
                    '--_left': s.left / total,
                    '--_width': s.width / total,
                    '--_lane': s.lane,
                  } as CSSProperties
                }
              />
            ))}
            {dropSegments.map((s) => (
              <EventItem
                key="preview"
                n={s.n}
                variant="timed"
                isCompact
                continuesBefore={s.continuesBefore}
                continuesAfter={s.continuesAfter}
                preview
                style={
                  {
                    '--_left': s.left / total,
                    '--_width': s.width / total,
                    '--_lane': s.lane,
                  } as CSSProperties
                }
              />
            ))}
            {isToday && nowMinutes >= 0 && nowMinutes < total && (
              <div
                className="rlc-now rlc-now--vertical"
                style={{ '--_left': nowMinutes / total } as CSSProperties}
                aria-hidden="true"
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
