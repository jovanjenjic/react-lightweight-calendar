# Changelog

## 3.3.0

### Changed

- Timed items of 24 hours or more, which are in the all-day row, become an hour long
  when dropped on a timeline, like all-day items. Before, they kept their length and
  moved by days, so there was no way to shorten them. On the all-day row they still
  keep their length and their times.

## 3.2.0

### New

- Drag and drop, like Google Calendar, in every view. `onItemDrop(info)` turns it on and
  receives `updatedItem`, a copy of the item with its dates moved in the format they
  had, and the new `start`, `end` and `allDay`. `isItemDraggable(item)` picks the items
  that can move.
  - While dragging, the item is drawn where it would land, with its new time, and the
    days it would cover are tinted. The item stays faded in its place until dropped.
  - Timelines move in steps of 15 minutes and keep the grabbed point under the pointer;
    items can run past midnight into the day before or after. Multi-day items keep
    their length and the day they were grabbed by, across weeks.
  - Timed items dropped on the all-day row become all-day; all-day items dropped on a
    timeline become an hour long.
  - Views that scroll follow the pointer near their edges. Escape cancels, a drag never
    counts as a click, and on touch screens a long press picks an item up. Items in the
    "+N more" list can be dragged out of it.
- Resizing, like Google Calendar: `onItemResize(info)` gives timed items a handle on
  their bottom edge in `WEEK_TIME` and `DAY`, and on their right edge in `DAY_REVERSE`.
  Dragging it moves the end in steps of 15 minutes; only the end field changes. `info`
  is the same as for `onItemDrop`. `isItemResizable(item)` picks the items that can be
  resized.
- The `ItemDropInfo` type and the `DRAG_SNAP_MINUTES` and `DROP_ITEM_MINUTES` constants
  are exported.

## 3.1.0

### New

- A tooltip with the full title and time of items whose text is cut off: by an
  ellipsis, by a short timeline item, or by a narrow layout that hides the time. It
  shows after the pointer rests on the item, or on keyboard focus, and is styled with
  the theme (`--rlc-tooltip-bg`, `--rlc-tooltip-text`, `.rlc-tooltip`).
- `renderTooltip(item, info)` sets its content; `disableTooltip` turns it off.
- Callbacks pass more about what was clicked. Existing arguments are unchanged:
  - `onCellClick` and `onCellHeaderClick` receive a `CellInfo`: the `DateInfo` plus the
    cell's `start`, `end` and your `items` in it.
  - `onDayNumberClick` and `onDayStringClick` get the day's `CellInfo` as a third
    argument.
  - `onItemClick` gets the clicked piece's `info` as a third argument.
- The `CellInfo` and `WeekdayRenderProps` types are exported.
- `renderWeekday` replaces the weekday names above `MONTH` and `WEEK`.
- `renderSlotContent(cell)` adds content to the hour cells of the hour views, such as
  working hours or prices, under the items.

### Changed

- Items no longer have a `title` attribute, so the browser's own tooltip does not show
  next to the new one. Tests that found items by `[title^="..."]` can match their text
  instead.
- `classnames` is no longer a dependency: `date-fns` is the only one.

### Fixed

- In `MONTH` the last row of items could be cut off, and busy weeks spilled into the
  next one. Weeks are now as tall as their items and equally tall. When they do not fit
  the calendar's height, they scroll under the weekday names.
- `dayMaxItems="auto"` shrinks the weeks to the calendar's height, below
  `--rlc-month-row-height`, and scrolls only when not even one row fits. It no longer
  counts a row that only partly fits.

## 3.0.2

### Documentation

- The README covers the whole 3.0 API: views, data, every prop, callback and render
  prop, theming, localization, TypeScript, the exported constants and helpers, Next.js
  and upgrading from 2.x. No code changes.

## 3.0.1

### Fixed

- Content from `renderItem` and `renderHeaderItem` shrank to its own width in bars,
  dots and chips. It now fills the item, as it already did on the timelines.
- `dayMaxItems="auto"` counted rows as 24px high whatever the item height, so smaller
  items (`--rlc-item-height`, or phone widths) showed only "+N more".

## 3.0.0

A rewrite of the rendering, with the same props and callbacks.

### New

- Google Calendar style layout: overlapping timeline items share the width and cascade;
  multi-day items sit in lanes; month cells show "+N more" with a list of the day.
- Built-in view switcher (`onViewChange`, `views`) and toolbar titles per view.
- Render props for every part: `renderNavigation`, `renderDayHeader`, `renderDayNumber`,
  `renderHourLabel`, `renderMoreLink`, `renderCellContent`, `renderColorDot`,
  `renderLegend`. Item renderers get an `info` argument with times and positions.
- `theme` (`light`, `dark`, `auto`), CSS variables (`--rlc-*`), `className`, `style`.
- Responsive layout through container queries, down to phone widths.
- `startHour`, `endHour`, `scrollToHour`, `dayMaxItems`, `labels`, `onMoreClick`,
  `showColorDotsLegend`, `timeDateFormat.time`, `allDay` on items.
- A current-time line that updates every minute.
- Keyboard support for items, accessible labels for controls.
- Exported types, enums, defaults (`CALENDAR_VIEWS`, `DEFAULT_LABELS`, `DEFAULT_FORMATS`,
  ...) and the pure date, item, layout and format helpers. `Calendar<T>` types your items.
- `info.startTimeLabel`, `labels.viewSwitcher`, `timeDateFormat.narrowDay`, and
  `onWeekdayClick` / `onDayNumberClick` in `renderDayHeader`.
- `cellDisplayMode` is typed per view, and `inactiveCells` is only needed with `CUSTOM`.
- `'use client'` for the Next.js App Router.

### Fixed

- Date-only strings (`2025-06-02`) were read as UTC and showed the previous day west of
  UTC.
- The stylesheet reset margins and paddings of every element on the page.
- `data` was sorted in place.
- Hover broke for items with `id: 0` or duplicate ids.
- Items ending exactly at midnight spilled into the next day.
- The current-time line did not move.
- `cellDisplayMode.state` did not accept plain strings in TypeScript.
- The month view crashed without `IntersectionObserver` (jsdom tests).
- `startHour` / `endHour` outside 0–24 broke the timelines; they are now clamped.
- Date-only values that do not exist (`2025-02-31`) rolled over to the next month; such
  items are now left out.

### Changed

- New class names (`rlc-*`) and CSS variables; the old ones are removed.
- No outer margin, padding or fixed font: the calendar inherits your font.
- Timed items in the month are dots; `dayMaxItems` defaults to 3.
- Hour labels default to `h a`; item times to the locale's short time.
- `timeDateUTC` of whole-day cells is local midnight.
- One bundle per format: `dist/index.mjs`, `dist/index.cjs`, `dist/styles.css`.
