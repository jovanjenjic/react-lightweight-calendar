import { useState } from 'react';
import Calendar, {
  type CalendarProps,
  type CalendarView,
  type CellInfo,
  type ItemDropInfo,
  type ItemRenderInfo,
} from './index';

// Wednesday, June 4 2025. Items are built in local time so the tests pass in any zone.
const DATE = '2025-06-04';
const at = (day: number, h: number, m = 0) =>
  new Date(2025, 5, day, h, m).toISOString();

type Item = {
  id: string | number;
  title: string;
  start: string;
  end: string;
  bgColor?: string;
  allDay?: boolean;
};

const items: Item[] = [
  { id: 'a', title: 'Overlap A', start: at(4, 9), end: at(4, 10, 30) },
  { id: 'b', title: 'Overlap B', start: at(4, 9, 30), end: at(4, 11) },
  { id: 'solo', title: 'Solo', start: at(5, 14), end: at(5, 15) },
  {
    id: 'conf',
    title: 'Conference',
    start: '2025-06-02',
    end: '2025-06-05',
    bgColor: '#8e24aa',
  },
  { id: 'night', title: 'Night shift', start: at(6, 22), end: at(7, 2) },
];

function Harness(
  props: Partial<CalendarProps<Item>> & {
    initialView?: CalendarView;
    height?: number;
  },
) {
  const { initialView = 'WEEK_TIME', height = 700, ...rest } = props;
  const [date, setDate] = useState<string | Date>(DATE);
  const [view, setView] = useState<CalendarView>(initialView);
  return (
    <div style={{ height }}>
      <Calendar<Item>
        data={items}
        activeTimeDateField="start-end"
        currentView={view}
        onViewChange={setView}
        currentDate={date}
        setCurrentDate={setDate}
        scrollToHour={8}
        {...rest}
      />
    </div>
  );
}

describe('Calendar', () => {
  it('renders every view', () => {
    const views: CalendarView[] = [
      'MONTH',
      'WEEK',
      'WEEK_TIME',
      'DAY',
      'DAY_REVERSE',
      'WEEK_IN_PLACE',
      'DAY_IN_PLACE',
    ];
    cy.mount(<Harness initialView="MONTH" />);
    for (const view of views) {
      cy.get('.rlc-toolbar__view')
        .contains(new RegExp(`^${labelOf(view)}$`))
        .click();
      cy.get(`.rlc--view-${view.toLowerCase().replace(/_/g, '-')}`).should(
        'exist',
      );
      cy.get('.rlc-event').should('have.length.greaterThan', 0);
    }
  });

  it('does not style anything outside the calendar', () => {
    cy.mount(
      <div>
        <p id="outside" style={{ fontSize: 16 }}>
          Outside paragraph
        </p>
        <Harness />
      </div>,
    );
    cy.get('#outside').should('have.css', 'margin-top', '16px');
    cy.get('.rlc')
      .should('have.css', 'margin-top', '0px')
      .and('have.css', 'padding-top', '0px');
  });

  it('places overlapping items side by side and long items in the all-day row', () => {
    cy.mount(<Harness />);
    cy.get('.rlc-timegrid__events .rlc-event:contains("Overlap A")').then(
      ($a) => {
        cy.get('.rlc-timegrid__events .rlc-event:contains("Overlap B")').then(
          ($b) => {
            const a = $a[0].getBoundingClientRect();
            const b = $b[0].getBoundingClientRect();
            expect(b.left).to.be.greaterThan(a.left + 5);
            expect(b.top).to.be.greaterThan(a.top);
          },
        );
      },
    );
    cy.get('.rlc-timegrid__allday').contains('Conference');
    // The night shift crosses midnight: one piece on each day.
    cy.get('.rlc-timegrid__events .rlc-event:contains("Night shift")').should(
      'have.length',
      2,
    );
  });

  it('navigates and reports dates as yyyy-MM-dd', () => {
    const setCurrentDate = cy.stub().as('set');
    cy.mount(
      <Calendar
        data={items}
        activeTimeDateField="start-end"
        currentView="WEEK"
        currentDate={DATE}
        setCurrentDate={setCurrentDate}
      />,
    );
    cy.get('.rlc-toolbar__arrow').last().click();
    cy.get('@set').should('have.been.calledWith', '2025-06-11');
    cy.get('.rlc-toolbar__arrow').first().click();
    cy.get('@set').should('have.been.calledWith', '2025-05-28');
    cy.get('.rlc-toolbar__title').should('have.text', 'June 2025');
  });

  it('passes the original items and DateInfo to callbacks', () => {
    const onItemClick = cy.stub().as('item');
    const onCellClick = cy.stub().as('cell');
    const onHourClick = cy.stub().as('hour');
    const onDayNumberClick = cy.stub().as('number');
    cy.mount(
      <Harness
        onItemClick={onItemClick}
        onCellClick={onCellClick}
        onHourClick={onHourClick}
        onDayNumberClick={onDayNumberClick}
      />,
    );
    cy.get('.rlc-event:contains("Solo")').click();
    cy.get('@item')
      .should('have.been.calledOnce')
      .its('firstCall.args.0')
      .should('equal', items[2]);
    cy.get('@cell').should('not.have.been.called');
    cy.get('.rlc-timegrid__col')
      .eq(4)
      .find('.rlc-slot')
      .eq(10)
      .click({ force: true });
    cy.get('@cell').its('firstCall.args.0').should('include', {
      timeDate: '2025-06-06 10:00:00',
      hour: 10,
      date: '2025-06-06',
    });
    cy.get('.rlc-timegrid__gutter-cell')
      .eq(9)
      .find('.rlc-hour')
      .click({ force: true });
    cy.get('@hour').should('have.been.calledWith', 9);
    cy.get('.rlc-dayhead .rlc-daynum').first().click();
    cy.get('@number').should('have.been.calledWith', '2025-06-02');
  });

  it('passes DateInfo to onHourClick in day views', () => {
    const onHourClick = cy.stub().as('hour');
    cy.mount(<Harness initialView="DAY" onHourClick={onHourClick} />);
    cy.get('.rlc-timegrid__gutter-cell')
      .eq(9)
      .find('.rlc-hour')
      .click({ force: true });
    cy.get('@hour')
      .its('firstCall.args.0')
      .should('include', { hour: 9, timeDate: '2025-06-04 09:00:00' });
  });

  it('activates items with the keyboard', () => {
    const onItemClick = cy.stub().as('item');
    cy.mount(<Harness onItemClick={onItemClick} />);
    cy.get('.rlc-event:contains("Solo")').focus().type('{enter}');
    cy.get('@item').should('have.been.calledOnce');
  });

  it('shows "+N more" and the list of the day', () => {
    const busy = Array.from({ length: 6 }, (_, i) => ({
      id: `busy-${i}`,
      title: `Busy ${i + 1}`,
      start: at(10, 8 + i),
      end: at(10, 9 + i),
    }));
    cy.mount(
      <Harness
        initialView="MONTH"
        data={[...items, ...busy]}
        dayMaxItems={3}
      />,
    );
    cy.get('.rlc-more')
      .should('have.length', 1)
      .and('have.text', '+4 more')
      .click();
    cy.get('.rlc-popover')
      .should('be.visible')
      .find('.rlc-event')
      .should('have.length', 6);
    cy.get('body').type('{esc}');
    cy.get('.rlc-popover').should('not.exist');
  });

  it('fits more rows of smaller items with dayMaxItems="auto"', () => {
    const busy = Array.from({ length: 10 }, (_, i) => ({
      id: `busy-${i}`,
      title: `Busy ${i + 1}`,
      start: at(10, 8 + i),
      end: at(10, 9 + i),
    }));
    const visibleOnBusyWeek = (itemHeight?: string) => {
      cy.mount(
        <Harness
          initialView="MONTH"
          data={busy}
          dayMaxItems="auto"
          style={
            (itemHeight
              ? { '--rlc-item-height': itemHeight }
              : {}) as React.CSSProperties
          }
        />,
      );
      return cy.get('.rlc-event').its('length');
    };
    visibleOnBusyWeek().then((regular) => {
      visibleOnBusyWeek('12px').should('be.greaterThan', regular);
    });
  });

  it('keeps every week of MONTH equally tall and never cuts one off', () => {
    // June 30 is in the last week, which used to be cut off.
    const busy = Array.from({ length: 6 }, (_, i) => ({
      id: `busy-${i}`,
      title: `Busy ${i + 1}`,
      start: at(30, 8 + i),
      end: at(30, 9 + i),
    }));
    for (const dayMaxItems of [3, 'auto'] as const) {
      cy.mount(
        <Harness
          initialView="MONTH"
          height={420}
          data={[...items, ...busy]}
          dayMaxItems={dayMaxItems}
        />,
      );
      // Weeks that do not fit scroll instead.
      cy.get('.rlc-daygrid').scrollTo('bottom', { ensureScrollable: false });
      cy.get('.rlc-week').then((weeks) => {
        const box = (element: Element) => element.getBoundingClientRect();
        const contents = [...weeks].map((week) =>
          week.querySelector('.rlc-week__content')!,
        );
        const heights = contents.map((content) => box(content).height);
        expect(new Set(heights).size, 'week heights').to.equal(1);
        contents.forEach((content, i) => {
          expect(box(content).bottom).to.be.at.most(box(weeks[i]).bottom);
        });
        const grid = box(weeks[0].closest('.rlc-daygrid')!);
        expect(box(weeks[weeks.length - 1]).bottom).to.be.at.most(grid.bottom);
      });
    }
  });

  it('shrinks the weeks to the height with dayMaxItems="auto" instead of scrolling', () => {
    const expectScroll = (dayMaxItems: number | 'auto', scrolls: boolean) => {
      cy.mount(
        <Harness initialView="MONTH" height={520} dayMaxItems={dayMaxItems} />,
      );
      cy.get('.rlc-daygrid').should(([grid]) => {
        expect(grid.scrollHeight > grid.clientHeight).to.equal(scrolls);
      });
    };
    expectScroll(3, true);
    expectScroll('auto', false);
  });

  it('calls onMoreClick instead of opening the list when given', () => {
    const onMoreClick = cy.stub().as('more');
    const busy = Array.from({ length: 5 }, (_, i) => ({
      id: i,
      title: `B${i}`,
      start: at(10, 8 + i),
      end: at(10, 9 + i),
    }));
    cy.mount(
      <Harness
        initialView="MONTH"
        data={busy}
        dayMaxItems={2}
        onMoreClick={onMoreClick}
      />,
    );
    cy.get('.rlc-more').click();
    cy.get('@more').its('firstCall.args.1').should('have.length', 5);
    cy.get('.rlc-popover').should('not.exist');
  });

  it('keeps the "+N more" list in sync with data and restores focus', () => {
    const busy = Array.from({ length: 5 }, (_, i) => ({
      id: `busy-${i}`,
      title: `Busy ${i + 1}`,
      start: at(10, 8 + i),
      end: at(10, 9 + i),
    }));
    function Live() {
      const [data, setData] = useState<Item[]>(busy);
      (window as unknown as { dropOne: () => void }).dropOne = () =>
        setData((list) => list.slice(1));
      return <Harness initialView="MONTH" data={data} dayMaxItems={2} />;
    }
    cy.mount(<Live />);
    cy.get('.rlc-more').click();
    cy.get('.rlc-popover .rlc-event').should('have.length', 5);
    cy.window().then((win) =>
      (win as unknown as { dropOne: () => void }).dropOne(),
    );
    cy.get('.rlc-popover .rlc-event').should('have.length', 4);
    cy.get('body').type('{esc}');
    cy.get('.rlc-popover').should('not.exist');
    cy.focused().should('have.class', 'rlc-more');
  });

  it('reports weekdays of the current week in MONTH', () => {
    const onDayStringClick = cy.stub().as('weekday');
    cy.mount(
      <Harness initialView="MONTH" onDayStringClick={onDayStringClick} />,
    );
    cy.get('.rlc-weekday__button').eq(0).click();
    cy.get('@weekday').its('firstCall.args.0').should('equal', '2025-06-02');
    cy.get('.rlc-weekday__button').eq(6).click();
    cy.get('@weekday').its('secondCall.args.0').should('equal', '2025-06-08');
  });

  describe('callback arguments', () => {
    it('gives onItemClick the piece that was clicked', () => {
      const onItemClick = cy.stub().as('item');
      cy.mount(<Harness onItemClick={onItemClick} />);
      cy.get('.rlc-event:contains("Night shift")').first().click();
      cy.get('@item').its('firstCall.args.0').should('equal', items[4]);
      cy.get('@item')
        .its('firstCall.args.2')
        .then((info: ItemRenderInfo) => {
          expect(info.view).to.equal('WEEK_TIME');
          expect(info.start).to.deep.equal(new Date(2025, 5, 6, 22));
          expect(info.end).to.deep.equal(new Date(2025, 5, 7, 2));
          expect(info.continuesAfter).to.equal(true);
          expect(info.timeLabel).to.not.equal('');
        });
    });

    it('gives onCellClick the hour and the timed items in it', () => {
      const onCellClick = cy.stub().as('cell');
      cy.mount(<Harness onCellClick={onCellClick} />);
      cy.get('.rlc-timegrid__col')
        .eq(2)
        .find('.rlc-slot')
        .eq(10)
        .click({ force: true });
      cy.get('@cell')
        .its('firstCall.args.0')
        .then((info: CellInfo<Item>) => {
          expect(info).to.include({
            date: '2025-06-04',
            hour: 10,
            timeDate: '2025-06-04 10:00:00',
          });
          expect(info.start).to.deep.equal(new Date(2025, 5, 4, 10));
          expect(info.end).to.deep.equal(new Date(2025, 5, 4, 11));
          // The conference is in the all-day row, not in the hour.
          expect(info.items).to.have.members([items[0], items[1]]);
        });
    });

    it('gives onCellClick the whole day and its items in MONTH', () => {
      const onCellClick = cy.stub().as('cell');
      cy.mount(<Harness initialView="MONTH" onCellClick={onCellClick} />);
      cy.get('.rlc-cell').eq(9).click({ force: true }); // June 4
      cy.get('@cell')
        .its('firstCall.args.0')
        .then((info: CellInfo<Item>) => {
          expect(info).to.include({
            date: '2025-06-04',
            isCurrentMonth: true,
          });
          expect(info.hour).to.equal(undefined);
          expect(info.start).to.deep.equal(new Date(2025, 5, 4));
          expect(info.end).to.deep.equal(new Date(2025, 5, 5));
          expect(info.items).to.have.members([items[0], items[1], items[3]]);
        });
      cy.get('.rlc-cell').eq(10).click({ force: true }); // June 5
      cy.get('@cell')
        .its('secondCall.args.0.items')
        .should('have.members', [items[2], items[3]]);
    });

    it('gives the items listed in an in-place cell', () => {
      const onCellClick = cy.stub().as('cell');
      cy.mount(
        <Harness initialView="WEEK_IN_PLACE" onCellClick={onCellClick} />,
      );
      // 7 cells an hour: June 4 at 9:00, then at 10:00.
      cy.get('.rlc-inplace__cell')
        .eq(9 * 7 + 2)
        .click({ force: true });
      cy.get('.rlc-inplace__cell')
        .eq(10 * 7 + 2)
        .click({ force: true });
      cy.get('@cell')
        .its('firstCall.args.0.items')
        .should('have.members', [items[0], items[1]]);
      cy.get('@cell').its('secondCall.args.0.items').should('be.empty');
    });

    it('gives the whole day to day headers, day numbers and weekdays', () => {
      const onCellHeaderClick = cy.stub().as('header');
      const onDayNumberClick = cy.stub().as('number');
      const onDayStringClick = cy.stub().as('weekday');
      cy.mount(
        <Harness
          onCellHeaderClick={onCellHeaderClick}
          onDayNumberClick={onDayNumberClick}
          onDayStringClick={onDayStringClick}
        />,
      );
      cy.get('.rlc-dayhead').eq(4).click('bottom', { force: true }); // June 6
      cy.get('@header')
        .its('firstCall.args.0')
        .then((info: CellInfo<Item>) => {
          expect(info).to.include({ date: '2025-06-06', hour: 0 });
          expect(info.start).to.deep.equal(new Date(2025, 5, 6));
          expect(info.end).to.deep.equal(new Date(2025, 5, 7));
          expect(info.items).to.have.members([items[4]]);
        });
      cy.get('.rlc-dayhead .rlc-daynum').eq(0).click();
      cy.get('@number').should('have.been.calledWith', '2025-06-02');
      cy.get('@number')
        .its('firstCall.args.2')
        .then((info: CellInfo<Item>) => {
          expect(info.date).to.equal('2025-06-02');
          expect(info.items).to.have.members([items[3]]);
        });
      cy.get('.rlc-dayhead__weekday').eq(3).click();
      cy.get('@weekday').should('have.been.calledWith', '2025-06-05');
      cy.get('@weekday')
        .its('firstCall.args.2.items')
        .should('have.members', [items[2], items[3]]);
    });

    it('gives the day numbers and weekdays of MONTH their day', () => {
      const onDayNumberClick = cy.stub().as('number');
      const onDayStringClick = cy.stub().as('weekday');
      cy.mount(
        <Harness
          initialView="MONTH"
          onDayNumberClick={onDayNumberClick}
          onDayStringClick={onDayStringClick}
        />,
      );
      cy.get('.rlc-week__head .rlc-daynum').eq(0).click(); // May 26
      cy.get('@number')
        .its('firstCall.args.2')
        .then((info: CellInfo<Item>) => {
          expect(info).to.include({
            date: '2025-05-26',
            isCurrentMonth: false,
          });
          expect(info.items).to.have.length(0);
        });
      cy.get('.rlc-weekday__button').eq(1).click();
      cy.get('@weekday')
        .its('firstCall.args.2')
        .then((info: CellInfo<Item>) => {
          expect(info.date).to.equal('2025-06-03');
          expect(info.items).to.have.members([items[3]]);
        });
    });
  });

  it('keeps default labels for labels set to undefined', () => {
    const busy = Array.from({ length: 5 }, (_, i) => ({
      id: i,
      title: `B${i}`,
      start: at(10, 8 + i),
      end: at(10, 9 + i),
    }));
    cy.mount(
      <Harness
        initialView="MONTH"
        data={busy}
        dayMaxItems={2}
        labels={{
          today: undefined,
          more: undefined,
          views: { MONTH: undefined },
        }}
      />,
    );
    cy.get('.rlc-toolbar__today').should('have.text', 'Today');
    cy.get('.rlc-toolbar__view--active').should('have.text', 'Month');
    cy.get('.rlc-more').should('have.text', '+4 more');
  });

  it('renders custom parts through render props', () => {
    cy.mount(
      <Harness
        initialView="MONTH"
        colorDots={[{ color: 'red', text: 'Deadline', date: '2025-06-12' }]}
        renderNavigation={({ title, goToNext }) => (
          <button id="custom-nav" onClick={goToNext}>
            {title}
          </button>
        )}
        renderDayNumber={({ dayNumber }) => (
          <span className="custom-number">#{dayNumber}</span>
        )}
        renderItem={(item) => <span className="custom-item">{item.title}</span>}
        renderCellContent={({ date }) => (
          <span className="custom-cell">{date.getDate()}</span>
        )}
        renderLegend={(dots) => (
          <span id="custom-legend">{dots.length} dots</span>
        )}
      />,
    );
    cy.get('.custom-item').should('exist');
    cy.get('.custom-number').first().should('contain.text', '#');
    cy.get('.custom-cell').should('have.length', 42); // May 26 – July 6
    cy.get('#custom-legend').should('have.text', '1 dots');
    cy.get('#custom-nav')
      .should('have.text', 'June 2025')
      .click()
      .should('have.text', 'July 2025');
  });

  it('stretches custom content over the whole item', () => {
    cy.mount(
      <Harness
        renderHeaderItem={(item) => (
          <div className="custom-bar">{item.title}</div>
        )}
      />,
    );
    cy.get('.custom-bar')
      .first()
      .then(($bar) => {
        const item = $bar.parent()[0].getBoundingClientRect();
        const content = $bar[0].getBoundingClientRect();
        expect(content.width).to.be.closeTo(item.width, 1);
        expect(content.height).to.be.closeTo(item.height, 1);
      });
  });

  it('renders custom day headers and hour labels', () => {
    cy.mount(
      <Harness
        renderDayHeader={({ dayNumber }) => (
          <b className="custom-head">{dayNumber}</b>
        )}
        renderHourLabel={({ hour }) => <i className="custom-hour">{hour}h</i>}
      />,
    );
    cy.get('.custom-head')
      .should('have.length', 7)
      .first()
      .should('have.text', '2');
    cy.get('.custom-hour')
      .should('have.length', 24)
      .eq(9)
      .should('have.text', '9h');
  });

  it('renders custom weekday names in MONTH', () => {
    const onDayStringClick = cy.stub().as('weekday');
    cy.mount(
      <Harness
        initialView="MONTH"
        onDayStringClick={onDayStringClick}
        renderWeekday={({ weekdayLabel }) => (
          <span className="custom-weekday">{weekdayLabel}!</span>
        )}
      />,
    );
    cy.get('.custom-weekday')
      .should('have.length', 7)
      .first()
      .should('have.text', 'Mon!');
    cy.get('.custom-weekday').eq(2).click();
    cy.get('@weekday').should('have.been.calledWith', '2025-06-04');
  });

  it('renders content in every hour cell with renderSlotContent', () => {
    const slot = (cell: CellInfo<Item>) => (
      <span className="custom-slot">{`${cell.hour}:${cell.items.length}`}</span>
    );
    cy.mount(<Harness renderSlotContent={slot} />);
    cy.get('.rlc-slot .custom-slot').should('have.length', 7 * 24);
    // June 4 at 9:00 holds both overlapping items.
    cy.get('.rlc-timegrid__col')
      .eq(2)
      .find('.custom-slot')
      .eq(9)
      .should('have.text', '9:2');
    cy.mount(<Harness initialView="DAY_REVERSE" renderSlotContent={slot} />);
    cy.get('.rlc-dayrev__slot .custom-slot').should('have.length', 24);
    cy.mount(<Harness initialView="WEEK_IN_PLACE" renderSlotContent={slot} />);
    cy.get('.rlc-inplace__cell .custom-slot').should('have.length', 7 * 24);
  });

  it('collapses cells with cellDisplayMode', () => {
    const busy = Array.from({ length: 3 }, (_, i) => ({
      id: i,
      title: `Day item ${i}`,
      start: at(11, 8 + i),
      end: at(11, 9 + i),
    }));
    cy.mount(
      <Harness
        initialView="MONTH"
        data={busy}
        cellDisplayMode={{
          MONTH: { state: 'CUSTOM', inactiveCells: ['2025-06-11'] },
        }}
      />,
    );
    cy.get('.rlc-event')
      .should('have.length', 1)
      .and('contain.text', 'Day item 2');
  });

  it('applies themes and CSS variables', () => {
    cy.mount(
      <Harness
        theme="dark"
        style={{ ['--rlc-today-bg' as string]: 'rgb(255, 0, 0)' }}
        currentDate={new Date()}
      />,
    );
    cy.get('.rlc')
      .should('have.class', 'rlc--dark')
      .and('have.css', 'background-color', 'rgb(31, 31, 31)');
    cy.get('.rlc-daynum--today').should(
      'have.css',
      'background-color',
      'rgb(255, 0, 0)',
    );
  });

  it('never mutates data', () => {
    const frozen = Object.freeze(
      items.map((item) => Object.freeze({ ...item })).reverse(),
    );
    cy.mount(<Harness data={frozen as Item[]} />);
    cy.get('.rlc-event').should('have.length.greaterThan', 0);
    cy.wrap(frozen.map((i) => i.id)).should('deep.equal', [
      'night',
      'conf',
      'solo',
      'b',
      'a',
    ]);
  });

  it('fits a phone width without horizontal overflow', () => {
    cy.viewport(375, 740);
    for (const view of [
      'MONTH',
      'WEEK_TIME',
      'WEEK_IN_PLACE',
    ] as CalendarView[]) {
      cy.mount(<Harness initialView={view} />);
      cy.get('.rlc').then(($root) => {
        const root = $root[0];
        expect(root.scrollWidth).to.be.at.most(root.clientWidth + 1);
      });
      cy.get('.rlc-label-narrow').first().should('be.visible');
    }
  });

  describe('tooltip', () => {
    const LONG = 'Quarterly planning with the whole product and design team';
    const withLong: Item[] = [
      ...items,
      { id: 'long', title: LONG, start: at(10, 9), end: at(10, 10) },
    ];
    // React builds onPointerEnter / onPointerLeave from pointerover / pointerout.
    const pointer = { eventConstructor: 'PointerEvent', pointerType: 'mouse' };
    const enter = (text: string) =>
      cy.contains('.rlc-event', text).trigger('pointerover', pointer);

    beforeEach(() => cy.viewport(1200, 800));

    it('shows the full title and time of items whose text is cut off', () => {
      cy.mount(<Harness initialView="MONTH" data={withLong} />);
      enter('Quarterly');
      cy.get('.rlc-tooltip')
        .should('be.visible')
        .and('have.attr', 'aria-hidden', 'true');
      cy.get('.rlc-tooltip__title').should('have.text', LONG);
      cy.get('.rlc-tooltip__time').should('have.text', '9:00 AM – 10:00 AM');
      cy.get('.rlc-tooltip').then(($tooltip) => {
        const root = $tooltip.closest('.rlc')[0].getBoundingClientRect();
        const box = $tooltip[0].getBoundingClientRect();
        expect(box.left).to.be.at.least(root.left);
        expect(box.right).to.be.at.most(root.right + 1);
      });

      cy.contains('.rlc-event', 'Quarterly').trigger('pointerout', pointer);
      cy.get('.rlc-tooltip').should('not.exist');
    });

    it('shows nothing for items whose text fits', () => {
      cy.mount(<Harness initialView="MONTH" data={withLong} />);
      enter('Conference');
      cy.wait(600);
      cy.get('.rlc-tooltip').should('not.exist');
    });

    it('hides on Escape and on click', () => {
      cy.mount(<Harness initialView="MONTH" data={withLong} />);
      enter('Quarterly');
      cy.get('.rlc-tooltip').should('exist');
      cy.get('body').trigger('keydown', { key: 'Escape' });
      cy.get('.rlc-tooltip').should('not.exist');

      enter('Quarterly');
      cy.get('.rlc-tooltip').should('exist');
      cy.contains('.rlc-event', 'Quarterly').trigger('pointerdown', pointer);
      cy.get('.rlc-tooltip').should('not.exist');
    });

    it('ignores touch, which has no hover', () => {
      cy.mount(<Harness initialView="MONTH" data={withLong} />);
      cy.contains('.rlc-event', 'Quarterly').trigger('pointerover', {
        ...pointer,
        pointerType: 'touch',
      });
      cy.wait(600);
      cy.get('.rlc-tooltip').should('not.exist');
    });

    it('renders custom content with renderTooltip', () => {
      cy.mount(
        <Harness
          initialView="MONTH"
          data={withLong}
          renderTooltip={(item, info) => (
            <span id="custom-tooltip">
              {item.id} {info.startTimeLabel}
            </span>
          )}
        />,
      );
      enter('Quarterly');
      cy.get('#custom-tooltip').should('have.text', 'long 9:00 AM');
    });

    it('is turned off by disableTooltip', () => {
      cy.mount(<Harness initialView="MONTH" data={withLong} disableTooltip />);
      enter('Quarterly');
      cy.wait(600);
      cy.get('.rlc-tooltip').should('not.exist');
      cy.get('.rlc-event[title]').should('not.exist');
    });
  });

  describe('drag and drop', () => {
    /** Data in state, updated on drop like an app would. */
    function Draggable(
      props: Partial<CalendarProps<Item>> & {
        initialView?: CalendarView;
        onDrop?: (info: ItemDropInfo<Item>) => void;
        /** Turns on resizing too. */
        onResize?: (info: ItemDropInfo<Item>) => void;
      },
    ) {
      const { onDrop, onResize, data: initial = items, ...rest } = props;
      const [data, setData] = useState(initial);
      const update = (info: ItemDropInfo<Item>) =>
        setData((list) =>
          list.map((x) => (x === info.item ? info.updatedItem : x)),
        );
      return (
        <Harness
          data={data}
          onItemDrop={(info) => {
            onDrop?.(info);
            update(info);
          }}
          onItemResize={
            onResize &&
            ((info) => {
              onResize(info);
              update(info);
            })
          }
          {...rest}
        />
      );
    }

    type Point = [x: number, y: number];
    const fire = (
      target: EventTarget,
      type: string,
      [x, y]: Point,
      pointerType = 'mouse',
    ) =>
      target.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          pointerId: 1,
          isPrimary: true,
          button: 0,
          buttons: type === 'pointerup' ? 0 : 1,
          pointerType,
          clientX: x,
          clientY: y,
        }),
      );
    /** Presses `item` near its top-left corner and moves past the drag distance. */
    const grab = (item: Element, pointerType = 'mouse'): Point => {
      const box = item.getBoundingClientRect();
      const point: Point = [box.left + 6, box.top + 6];
      fire(item, 'pointerdown', point, pointerType);
      if (pointerType === 'mouse') {
        fire(window, 'pointermove', [point[0] + 8, point[1] + 8]);
      }
      return point;
    };
    const moveTo = (point: Point) => fire(window, 'pointermove', point);
    const release = (point: Point) => fire(window, 'pointerup', point);
    /** A point in the timeline column of `day`, at `minute` after midnight. */
    const timeline = (day: string, minute: number): Point => {
      const box = document
        .querySelector(`.rlc-timegrid__col[data-rlc-day="${day}"]`)!
        .getBoundingClientRect();
      return [box.left + 20, box.top + (minute / 60) * 48];
    };
    const cell = (selector: string): Point => {
      const box = document.querySelector(selector)!.getBoundingClientRect();
      return [box.left + 20, box.top + box.height / 2];
    };
    const solo = '.rlc-timegrid__events .rlc-event:contains("Solo")';

    beforeEach(() => cy.viewport(1200, 800));

    it('moves a timed item, with its new time where it lands', () => {
      const onDrop = cy.stub().as('drop');
      cy.mount(<Draggable onDrop={onDrop} />);
      let target: Point;
      cy.get(solo).then(($item) => {
        // Solo is Thursday 14:00-15:00, grabbed at about 14:07: two hours later.
        grab($item[0]);
        target = timeline('2025-06-06', 16 * 60 + 10);
        moveTo(target);
      });
      cy.get('.rlc').should('have.class', 'rlc--dragging');
      cy.get('.rlc-event--dragging').should('contain', 'Solo');
      cy.get(
        '.rlc-timegrid__col[data-rlc-day="2025-06-06"] .rlc-event--preview',
      )
        .should('contain', '4:00 PM – 5:00 PM')
        .and('have.attr', 'aria-hidden', 'true');
      cy.then(() => release(target));

      cy.get('@drop').should('have.been.calledOnce');
      cy.get('@drop')
        .its('firstCall.args.0')
        .should((info) => {
          expect(info.item.id).to.equal('solo');
          expect(info.start).to.deep.equal(new Date(2025, 5, 6, 16));
          expect(info.end).to.deep.equal(new Date(2025, 5, 6, 17));
          expect(info.allDay).to.equal(false);
          expect(info.view).to.equal('WEEK_TIME');
          expect(info.updatedItem).to.deep.equal({
            ...info.item,
            start: at(6, 16),
            end: at(6, 17),
          });
        });
      cy.get('.rlc--dragging, .rlc-event--preview').should('not.exist');
      cy.get(
        '.rlc-timegrid__col[data-rlc-day="2025-06-06"] .rlc-event:contains("Solo")',
      ).should('exist');
    });

    it('moves a timed item up past midnight into the day before', () => {
      const onDrop = cy.stub().as('drop');
      cy.mount(<Draggable onDrop={onDrop} />);
      cy.get('.rlc-timegrid__body').scrollTo('top');
      let target: Point;
      cy.get('.rlc-event:contains("Overlap A")').then(($item) => {
        // Overlap A is Wednesday 9:00-10:30, grabbed near its end (10:25).
        const box = $item[0].getBoundingClientRect();
        const point: Point = [box.left + 6, box.bottom - 4];
        fire($item[0], 'pointerdown', point);
        moveTo([point[0], point[1] - 8]);
        target = timeline('2025-06-04', 2);
        moveTo(target);
      });
      // A piece on each day, and a step of it left on Wednesday.
      cy.get(
        '.rlc-timegrid__col[data-rlc-day="2025-06-03"] .rlc-event--preview',
      ).should('exist');
      cy.get(
        '.rlc-timegrid__col[data-rlc-day="2025-06-04"] .rlc-event--preview',
      ).should('exist');
      cy.then(() => release(target));
      cy.get('@drop')
        .its('firstCall.args.0')
        .should((info) => {
          expect(info.start).to.deep.equal(new Date(2025, 5, 3, 22, 45));
          expect(info.end).to.deep.equal(new Date(2025, 5, 4, 0, 15));
        });
    });

    it('turns a timed item into an all-day item and back', () => {
      const onDrop = cy.stub().as('drop');
      cy.mount(<Draggable onDrop={onDrop} />);
      cy.get(solo).then(($item) => {
        grab($item[0]);
        const target = cell(
          '.rlc-timegrid__allday-cell[data-rlc-day="2025-06-07"]',
        );
        moveTo(target);
        release(target);
      });
      cy.get('@drop')
        .its('lastCall.args.0')
        .should('deep.include', { allDay: true });
      cy.get('.rlc-timegrid__allday .rlc-event:contains("Solo")').should(
        'have.css',
        'grid-column-start',
        '7',
      );

      // Back on the timeline it becomes an hour at the slot under the pointer.
      cy.get('.rlc-timegrid__allday .rlc-event:contains("Solo")').then(
        ($item) => {
          grab($item[0]);
          const target = timeline('2025-06-05', 10 * 60 + 20);
          moveTo(target);
          release(target);
        },
      );
      cy.get('@drop')
        .its('lastCall.args.0')
        .should((info) => {
          expect(info.allDay).to.equal(false);
          expect(info.start).to.deep.equal(new Date(2025, 5, 5, 10, 15));
          expect(info.end).to.deep.equal(new Date(2025, 5, 5, 11, 15));
          expect(info.updatedItem.allDay).to.equal(false);
        });
    });

    it('turns a timed item of 24 hours or more into an hour on the timeline', () => {
      const onDrop = cy.stub().as('drop');
      const workshop: Item = {
        id: 'workshop',
        title: 'Workshop',
        start: at(2, 10),
        end: at(4, 10),
      };
      cy.mount(<Draggable data={[...items, workshop]} onDrop={onDrop} />);
      cy.get('.rlc-timegrid__allday .rlc-event:contains("Workshop")').then(
        ($item) => {
          grab($item[0]);
          const target = timeline('2025-06-05', 15 * 60 + 20);
          moveTo(target);
          release(target);
        },
      );
      cy.get('@drop')
        .its('lastCall.args.0')
        .should((info) => {
          expect(info.allDay).to.equal(false);
          expect(info.start).to.deep.equal(new Date(2025, 5, 5, 15, 15));
          expect(info.end).to.deep.equal(new Date(2025, 5, 5, 16, 15));
        });
      cy.get('.rlc-timegrid__allday .rlc-event:contains("Workshop")').should(
        'not.exist',
      );
      cy.get('.rlc-timegrid__events .rlc-event:contains("Workshop")').should(
        'exist',
      );
    });

    it('keeps the grabbed day of a multi-day item under the pointer, across weeks', () => {
      const onDrop = cy.stub().as('drop');
      cy.mount(<Draggable initialView="MONTH" onDrop={onDrop} />);
      cy.get('.rlc-week__content .rlc-event:contains("Conference")').then(
        ($item) => {
          // Conference is Monday to Thursday; grab it on Wednesday the 4th.
          const wednesday = cell('.rlc-cell[data-rlc-day="2025-06-04"]');
          const y = $item[0].getBoundingClientRect().top + 6;
          fire($item[0], 'pointerdown', [wednesday[0], y]);
          moveTo([wednesday[0] + 10, y]);
          moveTo(cell('.rlc-cell[data-rlc-day="2025-06-09"]'));
        },
      );
      // Saturday to Tuesday: a piece in each week, and the days it covers.
      cy.get('.rlc-event--preview').should('have.length', 2);
      cy.get('.rlc-cell--drop').should('have.length', 4);
      cy.then(() => release(cell('.rlc-cell[data-rlc-day="2025-06-09"]')));
      cy.get('@drop')
        .its('firstCall.args.0.updatedItem')
        .should('deep.include', { start: '2025-06-07', end: '2025-06-10' });
    });

    it('cancels with Escape and never turns a drag into a click', () => {
      const onDrop = cy.stub().as('drop');
      const onItemClick = cy.stub().as('click');
      cy.mount(<Draggable onDrop={onDrop} onItemClick={onItemClick} />);
      cy.get(solo).then(($item) => {
        grab($item[0]);
        moveTo(timeline('2025-06-06', 16 * 60));
      });
      cy.get('.rlc-event--preview').should('exist');
      cy.get('body').trigger('keydown', { key: 'Escape' });
      cy.get('.rlc--dragging, .rlc-event--preview').should('not.exist');
      cy.get(solo).then(($item) => {
        release(timeline('2025-06-06', 16 * 60));
        $item[0].click();
      });
      cy.get('@drop').should('not.have.been.called');
      cy.get('@click').should('not.have.been.called');

      // A press without moving is still a click.
      cy.get(solo).then(($item) => {
        const box = $item[0].getBoundingClientRect();
        fire($item[0], 'pointerdown', [box.left + 6, box.top + 6]);
        release([box.left + 6, box.top + 6]);
        $item[0].click();
      });
      cy.get('@click').should('have.been.calledOnce');
    });

    it('drags only with onItemDrop, and only items that isItemDraggable allows', () => {
      cy.mount(<Harness />);
      cy.get('.rlc-event--draggable').should('not.exist');

      const onDrop = cy.stub().as('drop');
      cy.mount(
        <Draggable
          onDrop={onDrop}
          isItemDraggable={(item) => item.id !== 'solo'}
        />,
      );
      cy.get('.rlc-event--draggable').should('have.length.greaterThan', 0);
      cy.get(solo)
        .should('not.have.class', 'rlc-event--draggable')
        .then(($item) => {
          grab($item[0]);
          moveTo(timeline('2025-06-06', 16 * 60));
        });
      cy.get('.rlc--dragging').should('not.exist');
      cy.then(() => release(timeline('2025-06-06', 16 * 60)));
      cy.get('@drop').should('not.have.been.called');
    });

    /** Presses the resize handle of `item` near its middle, at the edge. */
    const grabEnd = (item: Element): Point => {
      const handle = item.querySelector('.rlc-event__resize')!;
      const box = handle.getBoundingClientRect();
      const point: Point = [box.left + box.width / 2, box.top + box.height / 2];
      fire(handle, 'pointerdown', point);
      return point;
    };

    it('resizes a timed item by its bottom edge, on its own day', () => {
      const onDrop = cy.stub().as('drop');
      const onResize = cy.stub().as('resize');
      cy.mount(<Draggable onDrop={onDrop} onResize={onResize} />);
      let target: Point;
      cy.get(solo).then(($item) => {
        // Solo is Thursday 14:00-15:00. Pulled to 16:00, over Friday's column.
        grabEnd($item[0]);
        const [, y] = timeline('2025-06-05', 16 * 60);
        target = [timeline('2025-06-06', 0)[0], y];
        moveTo(target);
      });
      cy.get('.rlc').should('have.class', 'rlc--resizing');
      cy.get(
        '.rlc-timegrid__col[data-rlc-day="2025-06-05"] .rlc-event--preview',
      ).should('contain', '2:00 PM – 4:00 PM');
      cy.get(
        '.rlc-timegrid__col[data-rlc-day="2025-06-06"] .rlc-event--preview',
      ).should('not.exist');
      cy.then(() => release(target));

      cy.get('@drop').should('not.have.been.called');
      cy.get('@resize')
        .its('firstCall.args.0')
        .should((info) => {
          expect(info.start).to.deep.equal(new Date(2025, 5, 5, 14));
          expect(info.end).to.deep.equal(new Date(2025, 5, 5, 16));
          expect(info.allDay).to.equal(false);
          // Only the end changes; the start is the same string.
          expect(info.updatedItem).to.deep.equal({
            ...info.item,
            end: at(5, 16),
          });
        });
      cy.get('.rlc--resizing, .rlc-event--preview').should('not.exist');
      cy.get(solo).should('contain', '2:00 PM – 4:00 PM');

      // Pushed up past its start, it stays one step long.
      cy.get(solo).then(($item) => {
        grabEnd($item[0]);
        target = timeline('2025-06-05', 9 * 60);
        moveTo(target);
        release(target);
      });
      cy.get('@resize')
        .its('lastCall.args.0.end')
        .should('deep.equal', new Date(2025, 5, 5, 14, 15));
    });

    it('resizes by the right edge in DAY_REVERSE', () => {
      const onResize = cy.stub().as('resize');
      cy.mount(<Draggable initialView="DAY_REVERSE" onResize={onResize} />);
      const a = '.rlc-dayrev__track .rlc-event:contains("Overlap A")';
      cy.get(`${a} .rlc-event__resize`).scrollIntoView();
      cy.get(a).then(($item) => {
        // Overlap A is 9:00-10:30, pulled to 12:00.
        grabEnd($item[0]);
        const track = document
          .querySelector('.rlc-dayrev__track')!
          .getBoundingClientRect();
        const point: Point = [
          track.left + (track.width * 12) / 24,
          track.top + 20,
        ];
        moveTo(point);
        release(point);
      });
      cy.get('@resize')
        .its('firstCall.args.0')
        .should((info) => {
          expect(info.start).to.deep.equal(new Date(2025, 5, 4, 9));
          expect(info.end).to.deep.equal(new Date(2025, 5, 4, 12));
        });
    });

    it('resizes only with onItemResize, timed items that isItemResizable allows', () => {
      cy.mount(<Draggable />);
      cy.get('.rlc-event__resize').should('not.exist');

      cy.mount(
        <Draggable
          onResize={cy.stub()}
          isItemResizable={(item) => item.id !== 'a'}
        />,
      );
      cy.get(solo).find('.rlc-event__resize').should('exist');
      cy.get('.rlc-event:contains("Overlap A") .rlc-event__resize').should(
        'not.exist',
      );
      // Not on all-day items, and only on the last day of an overnight item.
      cy.get('.rlc-timegrid__allday .rlc-event__resize').should('not.exist');
      const night = (day: string) =>
        `.rlc-timegrid__col[data-rlc-day="${day}"] .rlc-event:contains("Night shift")`;
      cy.get(night('2025-06-06'))
        .find('.rlc-event__resize')
        .should('not.exist');
      cy.get(night('2025-06-07')).find('.rlc-event__resize').should('exist');

      // Only on timelines.
      cy.mount(<Draggable initialView="MONTH" onResize={cy.stub()} />);
      cy.get('.rlc-event').should('have.length.greaterThan', 0);
      cy.get('.rlc-event__resize').should('not.exist');
    });

    it('picks an item up on touch after a long press, and lets a swipe scroll', () => {
      cy.mount(<Draggable />);
      // Moving right away is a scroll, not a drag.
      cy.get(solo).then(($item) => {
        const point = grab($item[0], 'touch');
        fire(window, 'pointermove', [point[0], point[1] + 30], 'touch');
      });
      cy.wait(400);
      cy.get('.rlc--dragging').should('not.exist');
      cy.then(() => fire(window, 'pointercancel', [0, 0], 'touch'));

      cy.get(solo).then(($item) => grab($item[0], 'touch'));
      cy.wait(400);
      cy.get('.rlc').should('have.class', 'rlc--dragging');
      cy.then(() => {
        const target = timeline('2025-06-06', 16 * 60 + 15);
        fire(window, 'pointermove', target, 'touch');
        fire(window, 'pointerup', target, 'touch');
      });
      cy.get(
        '.rlc-timegrid__col[data-rlc-day="2025-06-06"] .rlc-event:contains("Solo")',
      ).should('exist');
    });
  });
});

function labelOf(view: CalendarView) {
  return {
    MONTH: 'Month',
    WEEK: 'Week',
    WEEK_TIME: 'Week schedule',
    DAY: 'Day',
    DAY_REVERSE: 'Day timeline',
    WEEK_IN_PLACE: 'Week by hour',
    DAY_IN_PLACE: 'Day by hour',
  }[view];
}
