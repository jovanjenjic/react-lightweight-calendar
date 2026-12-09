import { useMemo, type CSSProperties, type MouseEvent } from 'react';
import { DayHeader } from '../components/DayHeader';
import { EventItem } from '../components/EventItem';
import { HourLabel } from '../components/HourLabel';
import { COMPACT_ITEM_MINUTES } from '../constants';
import { createCellInfo, createHourInfo, useCalendar } from '../context';
import { cn } from '../core/cn';
import { toDateKey, type ViewRange } from '../core/date';
import { belongsToAllDayRow, type NormalizedItem } from '../core/items';
import { layoutDayRow, layoutTimeGrid } from '../core/layout';
import { useHours } from '../hooks/useHours';
import { useScrollToHour } from '../hooks/useScrollToHour';

/** WEEK_TIME and DAY: an hour timeline with an all-day row on top. */
export function TimeGridView({
  items,
  range,
}: {
  items: NormalizedItem[];
  range: ViewRange;
}) {
  const ctx = useCalendar();
  const { props, labels, startHour, endHour } = ctx;
  const { days } = range;
  const hours = useHours(startHour, endHour);

  const allDay = useMemo(
    () => layoutDayRow(items.filter(belongsToAllDayRow), days),
    [items, days],
  );
  const timed = useMemo(
    () => items.filter((n) => !belongsToAllDayRow(n)),
    [items],
  );
  const columns = useMemo(
    () => days.map((day) => layoutTimeGrid(timed, day, { startHour, endHour })),
    [timed, days, startHour, endHour],
  );

  // Where a dragged item would land: in the all-day row, or on the timeline.
  const drop = ctx.drag?.preview;
  const dropInAllDay = !!drop && belongsToAllDayRow(drop);
  // A resized item keeps its place among the items beside it.
  const resizedKey = ctx.drag?.mode === 'resize' ? ctx.drag.n.key : null;
  const dropAllDay = useMemo(
    () => (drop && dropInAllDay ? layoutDayRow([drop], days).segments : []),
    [drop, dropInAllDay, days],
  );
  const dropColumns = useMemo(
    () =>
      days.map((day) =>
        drop && !dropInAllDay
          ? layoutTimeGrid([drop], day, { startHour, endHour })
          : [],
      ),
    [drop, dropInAllDay, days, startHour, endHour],
  );

  const bodyRef = useScrollToHour(range);
  const nowMinutes =
    ctx.now.getHours() * 60 + ctx.now.getMinutes() - startHour * 60;
  const showNow = nowMinutes >= 0 && nowMinutes < (endHour - startHour) * 60;

  const slotInfo = (day: Date, hour: number) =>
    createHourInfo(ctx, day, hour, timed);
  const onSlotClick =
    (day: Date, hour: number) => (event: MouseEvent<HTMLElement>) =>
      props.onCellClick?.(slotInfo(day, hour), event);

  return (
    <div
      className="rlc-timegrid"
      style={{ '--_days': days.length } as CSSProperties}
    >
      <div className="rlc-timegrid__head">
        <div className="rlc-timegrid__row rlc-timegrid__dayheads">
          <div className="rlc-timegrid__corner" />
          {days.map((day, i) => (
            <DayHeader key={toDateKey(day)} day={day} column={i} />
          ))}
        </div>
        <div
          className="rlc-timegrid__row rlc-timegrid__allday"
          style={{
            gridTemplateRows: `repeat(${Math.max(allDay.laneCount, 1)}, var(--_lane-height))`,
          }}
        >
          <div
            className="rlc-timegrid__allday-label"
            style={{ gridRow: '1 / -1' }}
          >
            {labels.allDay}
          </div>
          {days.map((day, i) => (
            <div
              key={toDateKey(day)}
              className={cn(
                'rlc-timegrid__allday-cell',
                dropAllDay.some(
                  (s) => i >= s.startCol && i < s.startCol + s.span,
                ) && 'rlc-timegrid__allday-cell--drop',
              )}
              style={{ gridColumn: i + 2, gridRow: '1 / -1' }}
              data-rlc-zone="allday"
              data-rlc-day={toDateKey(day)}
              onClick={(event) =>
                props.onCellHeaderClick?.(
                  createCellInfo(ctx, day, { hour: 0, wholeDay: true }),
                  event,
                )
              }
            />
          ))}
          {allDay.segments.map((s) => {
            const gridColumn = `${s.startCol + 2} / span ${s.span}`;
            return (
              <EventItem
                key={`${s.n.key}@${s.startCol}`}
                n={s.n}
                variant="bar"
                isAllDay
                continuesBefore={s.continuesBefore}
                continuesAfter={s.continuesAfter}
                header={{ gridColumn }}
                style={{ gridColumn, gridRow: s.lane + 1 }}
              />
            );
          })}
          {dropAllDay.map((s) => {
            const gridColumn = `${s.startCol + 2} / span ${s.span}`;
            return (
              <EventItem
                key={`preview@${s.startCol}`}
                n={s.n}
                variant="bar"
                isAllDay
                continuesBefore={s.continuesBefore}
                continuesAfter={s.continuesAfter}
                header={{ gridColumn }}
                preview
                style={{ gridColumn, gridRow: 1 }}
              />
            );
          })}
        </div>
      </div>

      <div className="rlc-timegrid__body" ref={bodyRef} data-rlc-scroll="y">
        <div
          className="rlc-timegrid__grid"
          style={{ '--_hours': hours.length } as CSSProperties}
        >
          <div className="rlc-timegrid__gutter">
            {hours.map((hour) => (
              <div
                key={hour}
                className="rlc-timegrid__gutter-cell"
                data-rlc-hour={hour}
              >
                <HourLabel
                  hour={hour}
                  day={days.length === 1 ? days[0] : undefined}
                />
              </div>
            ))}
          </div>
          {days.map((day, i) => {
            const isToday = toDateKey(day) === ctx.todayKey;
            return (
              <div
                key={toDateKey(day)}
                className={cn(
                  'rlc-timegrid__col',
                  isToday && 'rlc-timegrid__col--today',
                )}
                style={{ gridColumn: i + 2 }}
                data-rlc-zone="time"
                data-rlc-day={toDateKey(day)}
              >
                {hours.map((hour) => (
                  <div
                    key={hour}
                    className="rlc-slot"
                    onClick={onSlotClick(day, hour)}
                  >
                    {props.renderSlotContent && (
                      <div className="rlc-slot__content">
                        {props.renderSlotContent(slotInfo(day, hour))}
                      </div>
                    )}
                  </div>
                ))}
                <div className="rlc-timegrid__events">
                  {columns[i].map((s) => (
                    <EventItem
                      key={s.n.key}
                      n={s.n}
                      variant="timed"
                      continuesBefore={s.continuesBefore}
                      continuesAfter={s.continuesAfter}
                      isCompact={s.height < COMPACT_ITEM_MINUTES}
                      style={
                        {
                          '--_top': s.top,
                          '--_height': s.height,
                          '--_left': s.left,
                          '--_width': s.width,
                          zIndex: s.column + 1,
                        } as CSSProperties
                      }
                    />
                  ))}
                  {dropColumns[i].map((s) => {
                    const source =
                      resizedKey &&
                      columns[i].find((c) => c.n.key === resizedKey);
                    return (
                      <EventItem
                        key="preview"
                        n={s.n}
                        variant="timed"
                        continuesBefore={s.continuesBefore}
                        continuesAfter={s.continuesAfter}
                        isCompact={s.height < COMPACT_ITEM_MINUTES}
                        preview
                        style={
                          {
                            '--_top': s.top,
                            '--_height': s.height,
                            '--_left': source ? source.left : 0,
                            '--_width': source ? source.width : 1,
                          } as CSSProperties
                        }
                      />
                    );
                  })}
                </div>
                {isToday && showNow && (
                  <div
                    className="rlc-now"
                    style={{ '--_top': nowMinutes } as CSSProperties}
                    aria-hidden="true"
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
