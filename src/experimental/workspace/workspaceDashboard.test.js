import { after, before, test } from 'node:test';
import { deepEqual, doesNotMatch, match, strictEqual } from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { categorizeEvents } from './tabs/eventCategories.js';
import { checklistGroups } from './tabs/checklistItems.js';
import { movePersonalTask, normalizePersonalTasks } from './components/personalTasks.js';

let server;
let Dashboard;
let Canvas;

before(async () => {
  server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
  ({ default: Dashboard } = await server.ssrLoadModule('/src/experimental/workspace/components/WorkspaceEventDashboard.jsx'));
  ({ default: Canvas } = await server.ssrLoadModule('/src/experimental/workspace/WorkspaceCanvas.jsx'));
});

after(async () => { await server?.close(); });

function renderDashboard(overrides = {}) {
  return renderToStaticMarkup(React.createElement(Dashboard, {
    event: { id: '1', crewIds: ['a'], promotionData: { ticketCapacity: 10 } },
    ownsEvent: true,
    requests: [],
    reservations: [],
    reservationError: '',
    invitations: null,
    invitationError: '',
    ...overrides,
  }));
}

test('dashboard uses individual checklist items and occupied ticket quantities', () => {
  const markup = renderDashboard({
    event: {
      id: '1', crewIds: ['a'], promotionData: { ticketCapacity: 10 },
      checklist: [{ id: 'phase-preparation', checked: true }, { id: 'concept', checked: true }],
    },
    requests: [
      { eventId: '1', status: 'pending', requestedProfileId: 'b' },
      { eventId: '1', status: 'pending', requestedProfileId: 'a' },
      { eventId: '2', status: 'pending', requestedProfileId: 'c' },
    ],
    reservations: [
      { status: 'PAID', quantity: 3 },
      { status: 'RESERVED', quantity: 2 },
      { status: 'CANCELLED', quantity: 5 },
    ],
  });
  match(markup, /1 besetzt · Sollzahl nicht festgelegt/);
  match(markup, /1 von 68 erledigt/);
  match(markup, /5 von 10 reserviert/);
  match(markup, /50%/);
  match(markup, /1 Crew-Anfrage offen/);
  match(markup, /67 Checklistenpunkte offen/);
});

test('dashboard reports the number of saved timeline program points', () => {
  const markup = renderDashboard({
    event: {
      id: '1',
      timeline: Array.from({ length: 12 }, (_, index) => ({
        id: index + 1,
        time: '18:00',
        task: `Punkt ${index + 1}`,
      })),
    },
  });
  match(markup, /data-workspace-section="timeline"[\s\S]*?<span>12<\/span>[\s\S]*?<p>12 Programmpunkte<\/p>/);

  const empty = renderDashboard({ event: { id: '1', timeline: [] } });
  match(empty, /data-workspace-section="timeline"[\s\S]*?<span>0<\/span>[\s\S]*?<p>0 Programmpunkte<\/p>/);
});

test('personal event tasks are empty by default and private to the event owner', () => {
  const empty = renderDashboard({ event: { id: '1' } });
  match(empty, /Aufgabe hinzufügen/);
  doesNotMatch(empty, /workspace-dashboard__column/);

  const event = {
    id: '1',
    personalTasks: [
      { id: 'security', text: 'Security anrufen', status: 'open' },
      { id: 'flyer', text: 'Flyer drucken', status: 'done' },
    ],
  };
  const ownerMarkup = renderDashboard({ event });
  match(ownerMarkup, /aria-label="Offen"/);
  match(ownerMarkup, /aria-label="In Arbeit"/);
  match(ownerMarkup, /aria-label="Erledigt"/);
  match(ownerMarkup, /Security anrufen/);
  match(ownerMarkup, /Flyer drucken/);
  match(ownerMarkup, /draggable="true"/);
  doesNotMatch(ownerMarkup, /type="checkbox"/);
  match(ownerMarkup, /aria-label="Aufgabe löschen: Security anrufen"/);

  const memberMarkup = renderDashboard({ event, ownsEvent: false });
  doesNotMatch(memberMarkup, /Security anrufen|workspace-dashboard__board|Aufgabe hinzufügen/);
});

test('personal task data migrates completed flags to board columns and moves by status', () => {
  const tasks = normalizePersonalTasks([
    { id: 'open', text: 'Flyer', completed: false },
    { id: 'done', text: 'Location', completed: true },
  ]);
  deepEqual(tasks, [
    { id: 'open', text: 'Flyer', status: 'open' },
    { id: 'done', text: 'Location', status: 'done' },
  ]);
  deepEqual(movePersonalTask(tasks, 'open', 'in_progress'), [
    { id: 'open', text: 'Flyer', status: 'in_progress' },
    { id: 'done', text: 'Location', status: 'done' },
  ]);
  strictEqual(movePersonalTask(tasks, 'open', 'invalid'), tasks);
});

test('tasks show event-specific open requests and occupied tickets with distinct statuses', () => {
  const markup = renderDashboard({
    requests: [
      { eventId: '1', status: 'pending', requestedProfileId: 'b' },
      { eventId: '1', status: 'counter_offer', requestedProfileId: 'c' },
      { eventId: 'other', status: 'pending', requestedProfileId: 'd' },
    ],
    reservations: [
      { status: 'RESERVED', quantity: 3 },
      { status: 'PAID', quantity: 4 },
      { status: 'CANCELLED', quantity: 9 },
    ],
  });
  match(markup, /workspace-dashboard__task--pending[^>]*>[\s\S]*?68 Checklistenpunkte offen/);
  match(markup, /workspace-dashboard__task--pending[^>]*>[\s\S]*?2 Crew-Anfragen offen/);
  match(markup, /workspace-dashboard__task--info[^>]*>[\s\S]*?7 Tickets reserviert/);
  match(markup, /Promotion: Veröffentlichungsstatus nicht verfügbar/);
  doesNotMatch(markup, /Promotion veröffentlicht/);
});

test('tasks distinguish completed checklists and unavailable ticket counts', () => {
  const checklist = checklistGroups.flatMap((group) =>
    group.items.map(([id]) => ({ id, checked: true })));
  const event = { id: '1', checklist, promotionData: { ticketCapacity: 10 } };
  const completed = renderDashboard({ event, reservations: [] });
  match(completed, /workspace-dashboard__task--complete[^>]*>[\s\S]*?Checkliste vollständig erledigt/);
  match(completed, /0 Tickets reserviert/);
  const loading = renderDashboard({ event, reservations: null });
  match(loading, /Ticketreservierungen werden geladen/);
  const failed = renderDashboard({ event, reservations: null, reservationError: 'Fehler' });
  match(failed, /Ticketreservierungen konnten nicht geladen werden/);
  doesNotMatch(failed, /0 Tickets reserviert/);
  const nonOwner = renderDashboard({ event, ownsEvent: false });
  doesNotMatch(nonOwner, /Promotion: Veröffentlichungsstatus|Tickets reserviert|Checkliste vollständig erledigt/);
});

test('dashboard shows totals for all workspace events below the tasks', () => {
  const markup = renderDashboard({
    events: [
      { id: 'planning', date: '2999-01-01' },
      { id: 'no-date' },
      { id: 'upcoming', date: new Date(Date.now() + 86400000).toISOString() },
      { id: 'archived', date: '2000-01-01' },
      { id: 'invalid', date: 'not-a-date' },
    ],
  });
  match(markup, /Nächste Aufgaben[\s\S]*Meine Events/);
  match(markup, /<dt>Gesamt<\/dt><dd>5<\/dd>/);
  match(markup, /<dt>In Planung<\/dt><dd>2<\/dd>/);
  match(markup, /<dt>Bevorstehend<\/dt><dd>1<\/dd>/);
  match(markup, /<dt>Archiv<\/dt><dd>1<\/dd>/);
  match(markup, /<dt>Ungültiges Datum<\/dt><dd>1<\/dd>/);
});

test('shared event categories preserve the seven-day boundary', () => {
  const now = Date.parse('2026-01-01T12:00:00Z');
  const day = 86400000;
  const events = [
    { id: 'past', date: new Date(now - 1).toISOString() },
    { id: 'now', date: new Date(now).toISOString() },
    { id: 'seven', date: new Date(now + 7 * day).toISOString() },
    { id: 'later', date: new Date(now + 7 * day + 1).toISOString() },
    { id: 'undated' },
  ];
  const groups = categorizeEvents(events, now);
  deepEqual(Object.fromEntries(Object.entries(groups).map(([key, items]) => [key, items.map((item) => item.id)])), {
    'In Planung': ['later', 'undated'], 'Bevorstehend': ['now', 'seven'], 'Archiv': ['past'],
  });
});

test('draft voting displays the invitation count', () => {
  const markup = renderDashboard({
    event: { id: 'vote', type: 'voting', status: 'draft' },
    invitations: [{ status: 'pending' }, { status: 'accepted' }, { status: 'declined' }],
  });
  match(markup, /data-workspace-section="voting"[\s\S]*?<span>3<\/span>[\s\S]*?<p>Einladungen<\/p>/);
  match(markup, /1 Voting-Einladung offen/);
  match(markup, /Voting veröffentlichen/);
});

test('voting card displays the count appropriate to each phase', () => {
  for (const [event, value, detail] of [
    [{ status: 'application_open', applicantCount: 7 }, '7', 'Bewerbungen'],
    [{ status: 'voting_live', totalVoteCount: 34 }, '34', 'Stimmen'],
    [{ status: 'finished', winnerCandidateId: 'artist', winnerName: 'Band' }, '1', 'Gewinner: Band'],
    [{ status: 'finished', winnerCandidateId: null }, '0', 'Gewinner'],
    [{ status: 'finished' }, '—', 'Gewinnerdaten nicht verfügbar'],
    [{ status: 'voting_live' }, '—', 'Stimmen nicht verfügbar'],
  ]) {
    const markup = renderDashboard({
      event: { id: 'vote', type: 'voting', ...event },
      invitations: [{ status: 'pending' }],
      invitationError: 'Fehler',
    });
    match(markup, new RegExp(`data-workspace-section="voting"[\\s\\S]*?<span>${value}</span>[\\s\\S]*?<p>${detail}</p>`));
    if (event.status === 'finished') doesNotMatch(markup, /Voting-Einladung offen/);
  }
});

test('draft voting distinguishes loading and errors from an empty invitation list', () => {
  const event = { id: 'vote', type: 'voting', status: 'draft' };
  match(renderDashboard({ event, invitations: null }), /Einladungen werden geladen/);
  match(renderDashboard({ event, invitations: null, invitationError: 'Fehler' }), /Einladungen konnten nicht geladen werden/);
  match(renderDashboard({ event, invitations: [] }), /<span>0<\/span><\/div><p>Einladungen<\/p>/);
});

test('missing permissions, capacity, loading and failures never appear as zero progress', () => {
  const noCapacity = renderDashboard({ event: { id: '1' } });
  match(noCapacity, /Kein gültiges Kontingent festgelegt/);
  const error = renderDashboard({ reservations: null, reservationError: 'Fehler' });
  match(error, /Reservierungen konnten nicht geladen werden/);
  const loading = renderDashboard({ reservations: null });
  match(loading, /Reservierungen werden geladen/);
  const member = renderDashboard({ ownsEvent: false });
  match(member, /Nur für Veranstalter verfügbar/);
  doesNotMatch(member, /0 von 10 reserviert/);
});

test('empty canvas shows the event dashboard only for an active event', () => {
  const dashboard = React.createElement('span', null, 'Dashboard-Inhalt');
  const base = { dashboard, profiles: [], requests: [] };
  const active = renderToStaticMarkup(React.createElement(Canvas, { ...base, activeEvent: { id: '1' } }));
  const inactive = renderToStaticMarkup(React.createElement(Canvas, base));
  const crew = renderToStaticMarkup(React.createElement(Canvas, {
    ...base, dashboard: null, populateCrew: true, activeEvent: { id: '1' },
  }));
  match(active, /Dashboard-Inhalt/);
  doesNotMatch(inactive, /Dashboard-Inhalt/);
  match(inactive, /Ziehe ein Event auf den Tisch/);
  doesNotMatch(crew, /Dashboard-Inhalt/);
  match(crew, /Ziehe ein Profil auf die Arbeitsfläche/);
});
