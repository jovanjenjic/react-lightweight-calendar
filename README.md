# React Lightweight Calendar

[![npm version](https://img.shields.io/npm/v/react-lightweight-calendar.svg)](https://www.npmjs.com/package/react-lightweight-calendar)
[![npm downloads](https://img.shields.io/npm/dm/react-lightweight-calendar.svg)](https://www.npmjs.com/package/react-lightweight-calendar)
[![types](https://img.shields.io/npm/types/react-lightweight-calendar.svg)](https://www.npmjs.com/package/react-lightweight-calendar)
[![bundle size](https://img.shields.io/bundlephobia/minzip/react-lightweight-calendar)](https://bundlephobia.com/package/react-lightweight-calendar)
[![license](https://img.shields.io/npm/l/react-lightweight-calendar.svg)](./LICENSE)

A lightweight, customizable event calendar and scheduler for React, with drag and drop.
Give it an array of objects with dates and it lays them out the way Google Calendar
does: a month grid, week and day timelines, a horizontal day timeline and hour-by-hour
views. Drag items to another day or time, or resize them, like in Google Calendar. Use
it for events, bookings, shifts or any other dated items.

**[Documentation](https://calendar-react.com)** ·
**[Examples & playground](https://calendar-react.com/examples)** ·
[npm](https://www.npmjs.com/package/react-lightweight-calendar) ·
[Changelog](./CHANGELOG.md)

- **Seven views** with a built-in toolbar and view switcher.
- **Google Calendar layout**: overlapping items share the width and cascade, multi-day
  items sit in lanes that never overlap, busy days show "+N more".
- **Render any part**: items, toolbar, day headers, day numbers, hour labels, "+N more",
  cell content and the legend. The calendar does the layout, you render the content.
- **Themeable** with CSS variables, plus light, dark and automatic themes.
- **Responsive**: adapts to the width it gets, not the window, down to phones.
- **No side effects on your page**: no global CSS, no outer margin or padding.
- **Drag and drop** in every view, like Google Calendar: see where an item lands before
  you drop it, with mouse or touch. Resize timed items by their bottom edge.
- **Tooltips** with the full text of items that are cut off.
- **Accessible**: items and controls work with the keyboard and have labels.
- **TypeScript**, React 18 and 19, ESM and CommonJS, `date-fns` as its only dependency.

## Install

```bash
npm install react-lightweight-calendar
```

React 18 or 19 is a peer dependency. The stylesheet is imported with the component;
it is also available as `react-lightweight-calendar/styles.css`. In Jest, map `\.css$`
to a stub with `moduleNameMapper`, as for any package that imports CSS.

## Quick start

```jsx
import { useState } from 'react';
import Calendar from 'react-lightweight-calendar';

const events = [
  {
    id: 1,
    title: 'Design review',
    start: '2025-06-02T09:00:00',
    end: '2025-06-02T10:30:00',
  },
  { id: 2, title: 'Conference', start: '2025-06-03', end: '2025-06-05' },
];

export default function App() {
  const [view, setView] = useState('WEEK_TIME');
  const [date, setDate] = useState('2025-06-02');

  return (
    // The calendar fills its parent: give the parent a height.
    <div style={{ height: 700 }}>
      <Calendar
        data={events}
        activeTimeDateField="start-end"
        currentView={view}
        onViewChange={setView}
        currentDate={date}
        setCurrentDate={setDate}
      />
    </div>
  );
}
```

- `activeTimeDateField` names the fields that hold the dates: `"start-end"` for a range,
  or a single field such as `"start"` for a moment.
- `setCurrentDate` shows the navigation (today, previous, next) and `onViewChange` the
  view switcher. Leave them out for a calendar without a toolbar.
- Give the parent a `height`, or the calendar one through `style` (`max-height` alone
  is not enough). The calendar fills it and scrolls what does not fit; `MONTH` with
  `dayMaxItems="auto"` shrinks its weeks instead. Without a height, it takes the height
  of its content.

More in the [examples](https://calendar-react.com/examples), each with its source.

## Views

| View            | Shows                                                                         |
| --------------- | ----------------------------------------------------------------------------- |
| `MONTH`         | The month in weeks. Bars for multi-day items, dots for timed ones, "+N more". |
| `WEEK`          | One week of day cells.                                                        |
| `WEEK_TIME`     | One week on an hour timeline with an all-day row.                             |
| `DAY`           | One day on an hour timeline with an all-day row.                              |
| `DAY_REVERSE`   | One day with hours running horizontally, items in lanes.                      |
| `WEEK_IN_PLACE` | One week, a cell per hour listing the items that start in it.                 |
| `DAY_IN_PLACE`  | The same for one day.                                                         |

## Data

Items can be any objects. The calendar reads these fields and passes the original
objects back to your callbacks; the `data` array is never sorted or changed.

| Field                  | Used for                                                                                |
| ---------------------- | --------------------------------------------------------------------------------------- |
| your date fields       | Position. Named by `activeTimeDateField`: `"startTime"` or `"startTime-endTime"`.       |
| `id`                   | Keeping hover and rendering stable. Recommended; missing or duplicate ids still work.   |
| `title`                | Text of the default item.                                                               |
| `bgColor`, `textColor` | Colors of the default item. With only `bgColor`, the text color is picked for contrast. |
| `allDay`               | `true` shows the item as a whole-day bar, whatever the times.                           |

Dates can be ISO 8601 strings, `Date` objects or timestamps.

- Date-only values like `2025-06-02` are whole days in local time and include their end
  day: `start: '2025-06-02', end: '2025-06-05'` covers four days.
- An end with a time is exclusive, so an `allDay` item ending at `2025-06-05T00:00`
  covers three days.
- Items of 24 hours or more and whole-day items go in the all-day row. Shorter items that
  cross midnight are split across their days.

## Props

| Prop                   | Type                                             | Default                                                      | Description                                                                                     |
| ---------------------- | ------------------------------------------------ | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| `data`                 | `T[]`                                            | `[]`                                                         | Items to show.                                                                                  |
| `activeTimeDateField`  | `string`                                         | —                                                            | Date field, or two fields joined by `-` for a range.                                            |
| `currentView`          | `CalendarView`                                   | `'MONTH'`                                                    | One of the [views](#views). Lowercase names work too.                                           |
| `currentDate`          | `string \| Date`                                 | today                                                        | A day in the period to show; `yyyy-MM-dd` or a `Date`.                                          |
| `setCurrentDate`       | `(date: string \| Date) => void`                 | —                                                            | Shows the navigation. Called with the new date as `yyyy-MM-dd`.                                 |
| `onViewChange`         | `(view: CalendarView) => void`                   | —                                                            | Shows the view switcher.                                                                        |
| `views`                | `CalendarView[]`                                 | all seven                                                    | Views offered by the switcher.                                                                  |
| `weekStartsOn`         | `0`–`6`                                          | `1`                                                          | First day of the week, `0` is Sunday.                                                           |
| `locale`               | date-fns `Locale`                                | `enUS`                                                       | Month and weekday names, and date formats.                                                      |
| `timeDateFormat`       | `{ day?, narrowDay?, hour?, monthYear?, time? }` | `{ day: 'EEE', narrowDay: 'EEEEE', hour: 'h a', time: 'p' }` | date-fns patterns for weekdays, narrow weekdays, hour labels, the toolbar title and item times. |
| `labels`               | `CalendarLabels`                                 | English                                                      | `{ today, previous, next, allDay, close, viewSwitcher, more, views }`, all optional.            |
| `todayLabel`           | `string`                                         | `'Today'`                                                    | Shortcut for `labels.today`; wins when both are set.                                            |
| `startHour`, `endHour` | `number`                                         | `0`, `24`                                                    | Hours shown in the timelines; `endHour` is exclusive.                                           |
| `scrollToHour`         | `number \| 'now'`                                | `'now'` on today, otherwise `8`                              | Hour the timelines scroll to when the view or period changes.                                   |
| `dayMaxItems`          | `number \| 'auto'`                               | `3`                                                          | Rows of items per week in `MONTH`, including "+N more"; `'auto'` fits the height.               |
| `colorDots`            | `ColorDot[]`                                     | —                                                            | Colored dots on days: `{ color, text, date }`.                                                  |
| `showColorDotsLegend`  | `boolean`                                        | `true`                                                       | Lists the dot colors under the calendar.                                                        |
| `cellDisplayMode`      | `CellDisplayMode`                                | all expanded                                                 | Cells that show only their last item, per view. See below.                                      |
| `disableHoverEffect`   | `boolean`                                        | `false`                                                      | Turns off the hover highlight of items.                                                         |
| `disableTooltip`       | `boolean`                                        | `false`                                                      | Turns off the tooltip with the full text of cut-off items. See [Tooltips](#tooltips).           |
| `isItemDraggable`      | `(item: T) => boolean`                           | all items                                                    | Items that can be dragged when `onItemDrop` is set. See [Drag and drop](#drag-and-drop).        |
| `isItemResizable`      | `(item: T) => boolean`                           | all timed items with an end                                  | Items that can be resized when `onItemResize` is set. See [Resizing](#resizing).                |
| `theme`                | `'light' \| 'dark' \| 'auto'`                    | `'light'`                                                    | `'auto'` follows the system setting.                                                            |
| `className`, `style`   |                                                  |                                                              | On the root element, for example for [CSS variables](#theming).                                 |

`cellDisplayMode` collapses cells: `{ MONTH: { state: 'ALL_COLLAPSED' } }` for a whole
view, or `{ WEEK_IN_PLACE: { state: 'CUSTOM', inactiveCells: ['2025-06-02 09:00:00'] } }`
for single cells (`yyyy-MM-dd`, or `yyyy-MM-dd HH:mm:ss` for hour cells).

### Callbacks

| Prop                | Receives                                                                                          |
| ------------------- | ------------------------------------------------------------------------------------------------- |
| `onItemClick`       | `(item, event, info)`: your original object, and the [`info`](#render-props) of the clicked piece |
| `onCellClick`       | `(cell, event)` from a day cell or an hour slot                                                   |
| `onCellHeaderClick` | `(cell, event)` for the whole day, from day headers and the all-day row                           |
| `onDayNumberClick`  | `('yyyy-MM-dd', event, cell)`                                                                     |
| `onDayStringClick`  | `('yyyy-MM-dd', event, cell)` from weekday names; `currentDate` as given in day views             |
| `onHourClick`       | `(hour, event)` in week views, `(dateInfo, event)` in day views                                   |
| `onColorDotClick`   | `(dot, event)`                                                                                    |
| `onMoreClick`       | `(date, items, event)`; without it, a list of the day opens                                       |
| `onItemDrop`        | `(info)` when an item was dragged to a new day or time. See [Drag and drop](#drag-and-drop)       |
| `onItemResize`      | `(info)` when the end of an item was dragged to a new time. See [Resizing](#resizing)             |

`cell` is a `CellInfo`, a `DateInfo` with the cell's period and your items in it:

```ts
interface CellInfo<T> extends DateInfo {
  start: Date; // the start of the cell, local time
  end: Date; // exclusive: an hour after start, or the next midnight for days
  items: T[]; // your items in the cell; for a whole day, every item on that day
}
```

`DateInfo` is `{ date, timeDate, timeDateUTC, day, month, year, hour?, isCurrentDay,
isCurrentMonth? }`. `timeDate` is the local key of the cell, `yyyy-MM-dd` or
`yyyy-MM-dd HH:mm:ss` in hour cells, and `timeDateUTC` the start of the cell as an ISO
string.

```jsx
<Calendar
  data={events}
  activeTimeDateField="start-end"
  // A new event in an empty cell, or the list of what is already there.
  onCellClick={({ start, end, items }) =>
    items.length ? openList(items) : openNewEvent({ start, end })
  }
  onItemClick={(item, _event, info) => openEvent(item.id, info.start)}
/>
```

### Drag and drop

Pass `onItemDrop` and items can be dragged to another day or time in every view, like
in Google Calendar. While you drag, the item is drawn where it would land, with its new
time, and stays faded in its place until you drop it.

- On the timelines items move in steps of 15 minutes, and the point where you grabbed
  one stays under the pointer. They can run past midnight into the day before or after.
- Multi-day items move by whole days and keep their length, also across weeks. Items
  in the "+N more" list can be dragged out of it.
- A timed item dropped on the all-day row becomes an all-day item of that day. An item
  of the all-day row dropped on a timeline becomes an hour there: all-day items, and
  timed items of 24 hours or more.
- Near the edge of a view that scrolls, dragging scrolls it. Escape cancels. On touch
  screens, press and hold an item to pick it up.

The calendar does not change your data. Put `info.updatedItem` in place of `info.item`:
a copy with the date fields moved, each in the format it had (`Date`, timestamp or
string), and `allDay` set when that changed. Until you do, the item stays where it was,
which is also how to refuse a drop. `isItemDraggable` picks the items that can move.

```jsx
const [events, setEvents] = useState(initialEvents);

<Calendar
  data={events}
  activeTimeDateField="start-end"
  onItemDrop={({ item, updatedItem }) =>
    setEvents((list) => list.map((e) => (e === item ? updatedItem : e)))
  }
  isItemDraggable={(event) => !event.locked}
/>;
```

`info` is `{ item, updatedItem, start, end, allDay, view }`. `end` is exclusive: for
all-day items, the midnight after the last day. Send `start` and `end` to your server,
or the whole `updatedItem`.

#### Resizing

Pass `onItemResize` and timed items get a handle on their bottom edge in `WEEK_TIME`
and `DAY` (the right edge in `DAY_REVERSE`): drag it to make the item longer or
shorter, like in Google Calendar. The end moves in steps of 15 minutes on the day of
that edge, and the item stays at least 15 minutes long. Only the end field changes;
the start is left as it was.

`info` is the same as for `onItemDrop`, so one function can handle both.
`isItemResizable` picks the items that can be resized. Items without an end field of
their own, all-day items, items that end after `endHour` and the views without a
timeline have no handle.

```jsx
const update = ({ item, updatedItem }) =>
  setEvents((list) => list.map((e) => (e === item ? updatedItem : e)));

<Calendar
  data={events}
  activeTimeDateField="start-end"
  onItemDrop={update}
  onItemResize={update}
/>;
```

### Render props

| Prop                             | Renders                                           | Arguments                                                                                                          |
| -------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `renderItem`                     | Every item outside the all-day row                | `(item, isHovered, info)`                                                                                          |
| `renderItemText`                 | The content of the default item                   | `(item, info)`                                                                                                     |
| `renderHeaderItem`               | An item in the all-day row                        | `(item, { gridColumn, isFromPrevious, isFromNext, ...info })`                                                      |
| `renderHeaderItemText`           | Its content                                       | `(item, info)`                                                                                                     |
| `renderNavigation`               | The toolbar                                       | `{ title, currentDate, view, range, goToToday, goToPrevious, goToNext, canNavigate, views, onViewChange, labels }` |
| `renderDayHeader`                | Column headers of the hour views                  | `{ date, dateInfo, weekdayLabel, dayNumber, isToday, view, colorDot, onWeekdayClick, onDayNumberClick }`           |
| `renderDayNumber`                | Day numbers in `MONTH` and `WEEK`                 | `{ date, dateInfo, dayNumber, isToday, isCurrentMonth, colorDot }`                                                 |
| `renderWeekday`                  | Weekday names above `MONTH` and `WEEK`            | `{ date, weekdayLabel }`                                                                                           |
| `renderHourLabel`                | Hour labels                                       | `{ hour, label, view }`                                                                                            |
| `renderMoreLink`                 | "+N more"                                         | `{ count, date, items }`                                                                                           |
| `renderCellContent`              | Extra content in `MONTH` and `WEEK` cells         | `{ date, dateInfo, items, isToday, isCurrentMonth }`                                                               |
| `renderSlotContent`              | Extra content in the hour cells of the hour views | `(cell)`, the same `CellInfo` as `onCellClick`                                                                     |
| `renderColorDot`, `renderLegend` | Color dots and their legend                       | `(dot)`, `(dots)`                                                                                                  |
| `renderTooltip`                  | The tooltip of a cut-off item                     | `(item, info)`                                                                                                     |

The calendar still positions and sizes everything; what a render prop returns fills its
place. Two parts have no render prop: the "+N more" list, which `onMoreClick` replaces
with your own, and the current-time line, colored with `--rlc-now-color`.

`info` describes the piece being drawn: `start`, `end`, `view`, `timeLabel`
(`9:00 AM – 10:30 AM`), `startTimeLabel` (`9:00 AM`), `isAllDay`, `isMultiDay`,
`continuesBefore`, `continuesAfter`, `isCompact` and `isHovered`. The time labels are
empty for all-day items.

```jsx
<Calendar
  data={events}
  activeTimeDateField="start-end"
  renderItem={(event, isHovered, info) => (
    <div className={isHovered ? 'event event--hovered' : 'event'}>
      <strong>{event.title}</strong>
      {!info.isCompact && <span>{info.timeLabel}</span>}
    </div>
  )}
/>
```

### Tooltips

Items whose text does not fit, cut off with an ellipsis, wrapping out of a short item,
or with the time hidden on a narrow screen, show a tooltip with the full title and
time. It appears when the pointer rests on the item or the item gets keyboard focus.
Items whose text fits show none, and touch, which has no hover, never does.

`renderTooltip` sets the content, for example for items whose text is not in `title`,
and `disableTooltip` turns the tooltip off. The tooltip is visual only: the item's
accessible name already holds the full text.

```jsx
<Calendar
  renderTooltip={(event, info) => (
    <>
      <strong>{event.name}</strong>
      <div>{info.timeLabel}</div>
      <div>{event.location}</div>
    </>
  )}
/>
```

## Theming

`theme` picks the light or dark palette, or follows the system with `'auto'`. CSS
variables change the rest. Set them with `style` or `className`, or on any element
around the calendar:

| Variable                                 | Default          | Used for                              |
| ---------------------------------------- | ---------------- | ------------------------------------- |
| `--rlc-primary`                          | `#1a73e8`        | Accent: today, active view, focus     |
| `--rlc-bg`                               | `#ffffff`        | Background                            |
| `--rlc-surface`                          | `#f1f3f4`        | Hovered controls                      |
| `--rlc-border`                           | `#dadce0`        | Grid lines                            |
| `--rlc-text`                             | `#1f1f1f`        | Text                                  |
| `--rlc-text-muted`                       | `#5f6368`        | Weekdays, hours, other months         |
| `--rlc-event-bg`                         | `#039be5`        | Items without `bgColor`               |
| `--rlc-event-text`                       | `#ffffff`        | Their text                            |
| `--rlc-today-bg`, `--rlc-today-text`     | primary, white   | Today's date                          |
| `--rlc-now-color`                        | `#ea4335`        | Current-time line                     |
| `--rlc-tooltip-bg`, `--rlc-tooltip-text` | `#3c4043`, white | [Tooltips](#tooltips)                 |
| `--rlc-radius`                           | `8px`            | Corner radius                         |
| `--rlc-font-family`                      | inherited        | Font                                  |
| `--rlc-font-size`                        | `14px`           | Base size; everything scales with it  |
| `--rlc-hour-height`                      | `48px`           | An hour in the timelines              |
| `--rlc-gutter-width`                     | `56px`           | The hour column                       |
| `--rlc-item-height`                      | `22px`           | Items in month, week and all-day rows |
| `--rlc-month-row-height`                 | `7.5em`          | Minimum height of a week in `MONTH`   |
| `--rlc-hour-width`                       | `88px`           | An hour in `DAY_REVERSE`              |

The dark theme has its own defaults; variables you set win in both.

```tsx
import type { CSSProperties } from 'react';

<Calendar
  theme="dark"
  style={
    { '--rlc-primary': '#7c3aed', '--rlc-radius': '16px' } as CSSProperties
  }
/>;
```

Class names start with `rlc-` for anything the variables do not cover.

## Localization

Pass a [date-fns locale](https://date-fns.org/docs/I18n) for month and weekday names,
and `labels` for the calendar's own texts:

```jsx
import { de } from 'date-fns/locale';

<Calendar
  locale={de}
  weekStartsOn={1}
  timeDateFormat={{ hour: 'HH:mm', time: 'HH:mm' }}
  labels={{
    today: 'Heute',
    allDay: 'Ganztägig',
    more: (count) => `+${count} weitere`,
    views: { MONTH: 'Monat', WEEK_TIME: 'Woche', DAY: 'Tag' },
  }}
/>;
```

## TypeScript

Types and enums are exported. Pass your item type to `Calendar` to type the items in
every callback and render prop. `setCurrentDate` is typed `(date: string | Date) => void`,
so keep the date in `useState<string | Date>`:

```tsx
import { useState } from 'react';
import Calendar, { type CalendarView } from 'react-lightweight-calendar';

interface Event {
  id: string;
  title: string;
  start: string;
  end: string;
}

export function Schedule({
  events,
  onOpen,
}: {
  events: Event[];
  onOpen: (id: string) => void;
}) {
  const [view, setView] = useState<CalendarView>('WEEK_TIME');
  const [date, setDate] = useState<string | Date>(new Date());

  return (
    <Calendar<Event>
      data={events}
      activeTimeDateField="start-end"
      currentView={view}
      onViewChange={setView}
      currentDate={date}
      setCurrentDate={setDate}
      onItemClick={(event) => onOpen(event.id)} // event: Event
    />
  );
}
```

Inline callbacks get their types from `data`. To write one on its own, take its type
from `CalendarProps`:

```tsx
import type { CalendarProps } from 'react-lightweight-calendar';

const onCellClick: CalendarProps<Event>['onCellClick'] = (cell, event) => {
  console.log(cell.start, cell.items); // items: Event[]
};
```

Among the exported types: `CalendarProps<T>`, `CalendarView`, `CalendarItem`,
`DateInfo`, `CellInfo<T>`, `ItemRenderInfo`, `ItemDropInfo<T>`, `ColorDot`,
`CalendarLabels`, `TimeFormat`, `CellDisplayMode`, `CalendarTheme` and the argument
types of every render prop and callback.

## Constants and helpers

The defaults are exported, so your own controls can reuse or extend them:

```js
import { CALENDAR_VIEWS, DEFAULT_LABELS } from 'react-lightweight-calendar';

const labels = { ...DEFAULT_LABELS, today: 'Now' };
```

| Constant                                    | Value                                                                |
| ------------------------------------------- | -------------------------------------------------------------------- |
| `CALENDAR_VIEWS`, `WEEK_VIEWS`, `DAY_VIEWS` | All views, the one-week views, the one-day views                     |
| `DEFAULT_LABELS`                            | English texts of every label                                         |
| `DEFAULT_FORMATS`                           | date-fns patterns for weekdays, hours and item times                 |
| `DEFAULT_VIEW`, `DEFAULT_WEEK_STARTS_ON`    | `'MONTH'`, `1` (Monday)                                              |
| `DEFAULT_DAY_MAX_ITEMS`                     | Rows per week in `MONTH`, including "+N more" (`3`)                  |
| `DEFAULT_SCROLL_HOUR`                       | Hour the timelines scroll to when today is not shown (`8`)           |
| `MIN_ITEM_MINUTES`, `MOMENT_ITEM_MINUTES`   | Shortest drawn timeline item (`20`), item without an end (`30`)      |
| `COMPACT_ITEM_MINUTES`                      | Timeline items shorter than this are drawn on one line (`45`)        |
| `DRAG_SNAP_MINUTES`, `DROP_ITEM_MINUTES`    | Dragging step on timelines (`15`), all-day item dropped there (`60`) |

The functions the calendar uses are exported too, for your own controls or views. They
are pure and never modify their arguments. For example, to load only the visible days:

```js
import { getViewRange, toDateKey } from 'react-lightweight-calendar';

const { start, end } = getViewRange('WEEK_TIME', new Date(), 1);
fetch(`/api/events?from=${toDateKey(start)}&to=${toDateKey(end)}`);
```

| Group  | Functions                                                                                                                                                                                                                   |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dates  | `toDate`, `toDateKey`, `toDateTimeKey`, `isDateOnlyString`, `minutesFrom`, `getViewRange`, `shiftDate`, `getTitle`, `createDateInfo`, `normalizeView`, `normalizeWeekStartsOn`, `normalizeHours`, `isWeekView`, `isDayView` |
| Items  | `normalizeItems`, `compareItems`, `parseActiveField`, `firstDayOf`, `lastDayOf`, `isMultiDay`, `belongsToAllDayRow`, `itemsOnDay`                                                                                           |
| Layout | `layoutTimeGrid`, `layoutDayRow`, `layoutHorizontal`, `groupByStartHour`, `getCollapsedCells`                                                                                                                               |
| Format | `formatItemTime`, `readableTextColor`                                                                                                                                                                                       |

## Next.js

The package is marked `'use client'`, so Server Components can render it. The calendar
shows "today" and places items in the visitor's time zone, which the server cannot
know, so render it in the browser only:

```tsx
'use client';

import dynamic from 'next/dynamic';

const Calendar = dynamic(() => import('react-lightweight-calendar'), {
  ssr: false,
});
```

## Browser support

Current versions of Chrome, Edge, Firefox and Safari: Chrome and Edge 111+, Firefox
113+, Safari 16.2+. The layout uses CSS container queries and `color-mix()`.

## Upgrading from 2.x

The props and callbacks are the same. What changed (step by step in the
[migration guide](https://calendar-react.com/migration)):

- **Styles**: new class names (`rlc-*`) and CSS variables (`--rlc-*`); the old ones are
  gone. The calendar no longer resets margins on the whole page and has no outer margin.
- **Layout**: overlapping items cascade like Google Calendar; month cells show
  "+N more" after `dayMaxItems` (3) items; timed items in the month are dots.
- **Dates**: `yyyy-MM-dd` strings are local dates everywhere (2.x read them as UTC,
  which showed the wrong day west of UTC). `timeDateUTC` of whole-day cells is local
  midnight. An item ending exactly at midnight no longer spills into the next day.
- **Items**: callbacks receive your original objects; `data` is never sorted or changed.
  Custom header items (`renderHeaderItem`) now call `onItemClick` too.
- **Defaults**: hour labels use `h a` (`9 AM`), item times use the locale's short time.
- **Package**: types, enums, constants and helpers are exported; `cellDisplayMode`
  accepts plain strings.

## Development

```bash
nvm use              # Node 24, see .nvmrc
npm install
npm start            # examples app on http://localhost:3000
npm test             # unit tests (Vitest) and component tests (Cypress)
npm run lint
npm run build
npm run storybook
```

Releases are published with `npm run release -- <patch|minor|major>`; see
[RELEASING.md](./RELEASING.md). To contribute, see [CONTRIBUTING.md](./CONTRIBUTING.md).

## License

[MIT](./LICENSE)
