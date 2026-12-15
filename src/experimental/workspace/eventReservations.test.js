import { after, before, test } from 'node:test';
import { deepEqual, doesNotMatch, match } from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { filterReservations, reservationStatuses } from './components/reservationFilters.js';

let server;
let WorkspaceTabContainer;
let EventReservations;
let ReservationCount;
let WorkspaceDetailsPanel;
let EventInfoBlock;
let EventsTab;

before(async () => {
  globalThis.window = { location: { hostname: 'example.com' } };
  server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' });
  ({ default: WorkspaceTabContainer } = await server.ssrLoadModule('/src/experimental/workspace/WorkspaceTabContainer.jsx'));
  ({ default: EventReservations, ReservationCount } = await server.ssrLoadModule('/src/experimental/workspace/components/EventReservations.jsx'));
  ({ default: WorkspaceDetailsPanel } = await server.ssrLoadModule('/src/experimental/workspace/components/WorkspaceDetailsPanel.jsx'));
  ({ default: EventInfoBlock } = await server.ssrLoadModule('/src/experimental/workspace/components/EventInfoBlock.jsx'));
  ({ default: EventsTab } = await server.ssrLoadModule('/src/experimental/workspace/tabs/EventsTab.jsx'));
});

after(async () => {
  await server?.close();
  delete globalThis.window;
});

test('reservation tab is visible only when enabled for the event owner', () => {
  for (const enabled of [true, false]) {
    const markup = renderToStaticMarkup(React.createElement(WorkspaceTabContainer, {
      showReservationsTab: enabled, activeTab: 'events',
    }));
    if (enabled) match(markup, />Reservierungen<\/span>/);
    else doesNotMatch(markup, />Reservierungen<\/span>/);
  }
});

test('optional event modules follow the standard workspace areas', () => {
  const render = (showReservationsTab, showVotingTab) =>
    renderToStaticMarkup(React.createElement(WorkspaceTabContainer, {
      activeEvent: { id: '1' }, activeTab: 'events', showChecklistTab: true,
      showReservationsTab, showVotingTab,
    }));
  const markup = render(true, true);
  match(markup, /Meine Events<\/span>[\s\S]*Checkliste<\/span>[\s\S]*Promotion<\/span>[\s\S]*Crew<\/span>[\s\S]*Kommunikation<\/span>[\s\S]*Budget<\/span>[\s\S]*Dokumente<\/span>[\s\S]*Reservierungen<\/span>[\s\S]*Voting<\/span>[\s\S]*Tagesablauf<\/span>/);
  match(markup, /class="workspace-tab workspace-tab--module">[\s\S]*?class="lucide lucide-ticket workspace-tab__icon"/);
  match(markup, /class="workspace-tab workspace-tab--module">[\s\S]*?class="lucide lucide-vote workspace-tab__icon"/);
  match(markup, /class="workspace-tab workspace-tab--module">[\s\S]*?class="lucide lucide-clock workspace-tab__icon"/);
  const tabButtons = markup.match(/<button type="button" class="workspace-tab[\s\S]*?<\/button>/g);
  for (const button of tabButtons) {
    match(button, /class="lucide lucide-[^"]+ workspace-tab__icon"/);
  }
  doesNotMatch(render(false, false), />Reservierungen<\/span>/);
  doesNotMatch(render(false, true), />Reservierungen<\/span>/);
  doesNotMatch(render(true, false), />Voting<\/span>/);
});

test('timeline tab shows the chronologically sorted program points and is hidden for votings', () => {
  const markup = renderToStaticMarkup(React.createElement(WorkspaceTabContainer, {
    activeEvent: { id: 'event' },
    activeTab: 'timeline',
    timelineItems: [
      { id: 'late', time: '20:00', task: 'Showbeginn' },
      { id: 'early', time: '02:00', task: 'Load In' },
    ].sort((left, right) => left.time.localeCompare(right.time)),
    selectedTimelineItemId: 'early',
  }));
  match(markup, /02:00[\s\S]*Load In[\s\S]*20:00[\s\S]*Showbeginn/);
  match(markup, /aria-pressed="true"/);

  const votingMarkup = renderToStaticMarkup(React.createElement(WorkspaceTabContainer, {
    activeEvent: { id: 'vote', event_type: 'voting' },
    activeTab: 'events',
  }));
  doesNotMatch(votingMarkup, /Tagesablauf/);
});

test('event cards mark votings and configured ticket reservations', () => {
  const markup = renderToStaticMarkup(React.createElement(EventsTab, {
    events: [
      { id: 'vote', title: 'Voting', event_type: 'voting', status: 'draft' },
      { id: 'ticket', title: 'Ticketevent', promotionData: { ticketCapacity: '50' } },
      { id: 'invalid', title: 'Ohne Ticketkontingent', promotionData: { ticketCapacity: '0' } },
      { id: 'plain', title: 'Ohne Module' },
    ],
  }));
  const cards = markup.match(/<button type="button" class="workspace-event-card"[\s\S]*?<\/button>/g);
  match(cards[0], /aria-label="Voting vorhanden"[^>]*>V<\/span>/);
  doesNotMatch(cards[0], /Ticketreservierung eingerichtet/);
  match(cards[1], /aria-label="Ticketreservierung eingerichtet"[^>]*>T<\/span>/);
  doesNotMatch(cards[1], /Voting vorhanden/);
  doesNotMatch(cards[2], /workspace-event-card__module/);
  doesNotMatch(cards[3], /workspace-event-card__module/);
});

test('only the active event is marked in the workspace event list', () => {
  const events = [
    { id: 1, title: 'Erstes Event' },
    { id: '2', title: 'Zweites Event' },
    { eventId: '3', _id: 'alternate-3', title: 'Drittes Event' },
    { _id: '4', title: 'Viertes Event' },
  ];
  const render = (activeEvent) => renderToStaticMarkup(React.createElement(WorkspaceTabContainer, {
    events, activeEvent, activeTab: 'events',
  }));
  const markup = render({ id: 2 });
  const cards = markup.match(/<button type="button" class="workspace-event-card[^"]*"[^>]*>[\s\S]*?<\/button>/g);
  match(cards[0], /class="workspace-event-card" aria-pressed="false"/);
  match(cards[1], /class="workspace-event-card is-active" aria-pressed="true"/);
  match(cards[2], /class="workspace-event-card" aria-pressed="false"/);
  match(cards[3], /class="workspace-event-card" aria-pressed="false"/);
  match(render({ id: 3 }), /class="workspace-event-card is-active" aria-pressed="true"[^>]*>[\s\S]*?Drittes Event/);
  match(render({ id: 4 }), /class="workspace-event-card is-active" aria-pressed="true"[^>]*>[\s\S]*?Viertes Event/);
  doesNotMatch(render(null), /workspace-event-card is-active|aria-pressed="true"/);
  doesNotMatch(render({}), /workspace-event-card is-active|aria-pressed="true"/);
});

test('reservation count is not an interactive popup trigger', () => {
  const markup = renderToStaticMarkup(React.createElement(ReservationCount, {
    capacity: '200',
    reservations: [
      { id: 1, quantity: 2, status: 'RESERVED' },
      { id: 2, quantity: 4, status: 'CHECKED_IN' },
      { id: 3, quantity: 9, status: 'CANCELLED' },
      { id: 4, quantity: 3, status: 'PAID' },
      { id: 5, quantity: 1, status: 'CHECKED_OUT' },
    ],
  }));
  match(markup, /Reserviert<\/span><strong class="event-info__kpi-value">5<\/strong>/);
  match(markup, /Bezahlt<\/span><strong class="event-info__kpi-value">3<\/strong>/);
  match(markup, /Tickets/);
  match(markup, /Tickets<\/span><strong class="event-info__kpi-value">10<\/strong>/);
  match(markup, /Kontingent<\/span><strong class="event-info__kpi-value">200<\/strong>/);
  match(markup, /Frei<\/span><strong class="event-info__kpi-value">190<\/strong>/);
  doesNotMatch(markup, /<button|role="dialog"/);
});

test('header groups crew and ticket KPIs separately', () => {
  const markup = renderToStaticMarkup(React.createElement(EventInfoBlock, {
    event: { id: 'EVT-1', title: 'Event' },
    children: React.createElement(ReservationCount, { reservations: [], capacity: 10 }),
  }));
  match(markup, /<section class="event-info__kpi-group" aria-label="Crew">(?:(?!<\/section>).)*Crew(?:(?!<\/section>).)*Anfragen(?:(?!<\/section>).)*Zusagen/);
  match(markup, /<section class="event-info__kpi-group" aria-label="Tickets">(?:(?!<\/section>).)*Reserviert(?:(?!<\/section>).)*Kontingent(?:(?!<\/section>).)*Frei/);
});

test('header places the date before event information without changing KPI groups', () => {
  const markup = renderToStaticMarkup(React.createElement(EventInfoBlock, {
    event: { id: 'EVT-1', title: 'Testevent', owner: 'Veranstaltername', date: '2027-01-16T12:00:00', crewIds: ['p'] },
    children: React.createElement(ReservationCount, { reservations: [], capacity: 10 }),
  }));
  match(markup, /Datum<\/span><strong class="event-info__kpi-value">16\.01\.27<\/strong>/);
  match(markup, /Datum[\s\S]*Event-ID[\s\S]*Veranstalter:[\s\S]*Testevent[\s\S]*aria-label="Crew"[\s\S]*aria-label="Tickets"/);
  match(markup, /Crew<\/span><strong class="event-info__kpi-value">1<\/strong>/);
  const withoutDate = renderToStaticMarkup(React.createElement(EventInfoBlock, {
    event: { id: 'EVT-2', title: 'Ohne Datum' },
  }));
  doesNotMatch(withoutDate, /event-info__date|>Datum</);
});

test('capacity KPI remains independent of reservation loading and distinguishes missing or invalid values', () => {
  const render = (capacity) => renderToStaticMarkup(React.createElement(ReservationCount, {
    reservations: null, error: 'Fehler', capacity,
  }));
  match(render(50), /Kontingent<\/span><strong class="event-info__kpi-value">50<\/strong>/);
  match(render(50), /Frei<\/span><strong class="event-info__kpi-value" aria-label="Laden fehlgeschlagen">!<\/strong>/);
  match(render(''), /Kontingent<\/span><strong class="event-info__kpi-value">—<\/strong>/);
  match(render(''), /Frei<\/span><strong class="event-info__kpi-value">—<\/strong>/);
  match(render('0'), /Kontingent<\/span><strong class="event-info__kpi-value">Ungültig<\/strong>/);
  match(render('0'), /Frei<\/span><strong class="event-info__kpi-value">Ungültig<\/strong>/);
  const loading = renderToStaticMarkup(React.createElement(ReservationCount, { reservations: null, capacity: 10 }));
  match(loading, /Frei<\/span><strong class="event-info__kpi-value">…<\/strong>/);
  const full = renderToStaticMarkup(React.createElement(ReservationCount, {
    reservations: [{ quantity: 11, status: 'RESERVED' }], capacity: 10,
  }));
  match(full, /Frei<\/span><strong class="event-info__kpi-value">0<\/strong>/);
});

test('reservation list remains in the workspace with selectable entries and empty states', () => {
  const render = (props) => renderToStaticMarkup(React.createElement(EventReservations, props));
  const markup = render({ selectedId: 1, reservations: [
    { id: 1, name: 'Max', quantity: 2, status: 'RESERVED', email: 'max@example.invalid' },
    { id: 2, name: 'Andrea', quantity: 1, status: 'CHECKED_IN', email: 'andrea@example.invalid' },
  ] });
  match(markup, /Max/);
  match(markup, /2 Tickets/);
  match(markup, /Andrea/);
  match(markup, /aria-pressed="true"/);
  match(markup, /Reserviert/);
  doesNotMatch(markup, /role="dialog"/);
  match(render({ reservations: [] }), /Noch keine Reservierungen/);
  match(render({ reservations: [], filtered: true }), /Keine passenden Reservierungen/);
  match(render({ reservations: null }), /werden geladen/);
  match(render({ reservations: null, error: 'Fehler' }), /role="alert"/);
});

test('reservation cards show ticket count and color-coded status without private details or dates', () => {
  const markup = renderToStaticMarkup(React.createElement(EventReservations, {
    reservations: [
      { id: 1, name: 'Max', quantity: 2, status: 'RESERVED', created_at: '2026-12-10 23:59:59', email: 'max@example.invalid', phone: '12345', notes: 'Private Notiz' },
      { id: 2, name: 'Andrea', quantity: 1, status: 'CHECKED_IN', created_at: '2026-12-11T00:00:00Z' },
      { id: 3, name: 'Thomas', quantity: 4, status: 'CANCELLED', created_at: 'invalid' },
      { id: 4, name: 'Lisa', quantity: 1, status: 'CHECKED_OUT' },
    ],
  }));
  match(markup, /2 Tickets/);
  match(markup, /1 Ticket</);
  match(markup, /status--yellow[^"]*"[^>]*><\/span>Reserviert/);
  match(markup, /status--green[^"]*"[^>]*><\/span>Eingecheckt/);
  match(markup, /status--purple[^"]*"[^>]*><\/span>Ausgecheckt/);
  match(markup, /status--red[^"]*"[^>]*><\/span>Storniert/);
  doesNotMatch(markup, /10\.12\.2026|11\.12\.2026|2026-12|Datum nicht verfügbar|max@example\.invalid|12345|Private Notiz/);
});

test('status and search filters apply together without changing reservations', () => {
  const rows = [
    { id: 1, name: 'Max', email: 'max@example.invalid', status: 'RESERVED' },
    { id: 2, name: 'Andrea', email: 'andrea@example.invalid', status: 'CHECKED_IN' },
    { id: 3, name: 'Thomas', email: 'thomas@example.invalid', status: 'PAID' },
    { id: 4, name: 'Lisa', email: 'lisa@example.invalid', status: 'CHECKED_OUT' },
  ];
  deepEqual(filterReservations(rows, 'all', ' EXAMPLE '), rows);
  deepEqual(filterReservations(rows, 'RESERVED', 'max'), [rows[0]]);
  deepEqual(filterReservations(rows, 'CHECKED_IN', 'max'), []);
  deepEqual(filterReservations(rows, 'PAID', ''), [rows[2]]);
  deepEqual(filterReservations(rows, 'CHECKED_OUT', 'lisa'), [rows[3]]);
  deepEqual(filterReservations(rows, 'CANCELLED', ''), []);
  deepEqual(reservationStatuses.map((status) => status.value), ['all', 'RESERVED', 'PAID', 'CANCELLED', 'CHECKED_IN', 'CHECKED_OUT']);
});

test('reservation details offer the allowed actions and expose failures', () => {
  const render = (status, extra = {}) => renderToStaticMarkup(React.createElement(WorkspaceDetailsPanel, {
    activeTab: 'reservations', selectedReservation: { name: 'Max', status }, ...extra,
  }));
  match(render('RESERVED'), />Als bezahlt markieren<\/button>/);
  doesNotMatch(render('RESERVED'), />Check-In<\/button>/);
  match(render('PAID'), />Check-In<\/button>/);
  match(render('PAID'), />Zurück zu Reserviert<\/button>/);
  match(render('CHECKED_IN'), />Check-Out<\/button>/);
  match(render('CHECKED_IN'), />Zurück zu Bezahlt<\/button>/);
  match(render('CHECKED_OUT'), />Check-In<\/button>/);
  doesNotMatch(render('CANCELLED'), /<button/);
  match(render('PAID', { reservationStatusPending: true }), /disabled=""[^>]*>Wird gespeichert/);
  match(render('PAID', { reservationStatusError: 'Status geändert' }), /role="alert">Status geändert/);
});

test('reservation details use the existing details panel instead of the selected profile or event', () => {
  const props = { activeTab: 'reservations', profile: { name: 'Profil' }, event: { title: 'Event' } };
  const empty = renderToStaticMarkup(React.createElement(WorkspaceDetailsPanel, props));
  match(empty, /Reservierung auswählen/);
  doesNotMatch(empty, /Projektmappe: Profil/);
  const selected = renderToStaticMarkup(React.createElement(WorkspaceDetailsPanel, {
    ...props, selectedReservation: { name: 'Max', email: 'max@example.invalid', quantity: 2, status: 'RESERVED', phone: '', created_at: '2026-12-10 23:59:59' },
  }));
  match(selected, /Reservierungsdetails/);
  match(selected, /Max/);
  match(selected, /max@example.invalid/);
  match(selected, /Nicht angegeben/);
  match(selected, /<dt>Reserviert am<\/dt><dd>10\.12\.2026<\/dd>/);

  const withoutDate = renderToStaticMarkup(React.createElement(WorkspaceDetailsPanel, {
    ...props, selectedReservation: { name: 'Andrea', quantity: 1, status: 'RESERVED' },
  }));
  match(withoutDate, /<dt>Reserviert am<\/dt><dd>Datum nicht verfügbar<\/dd>/);
});
