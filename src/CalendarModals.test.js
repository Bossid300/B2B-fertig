import { after, before, test } from 'node:test';
import { strictEqual, match, doesNotMatch } from 'node:assert';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

let server;
let CalendarModals;
let FreeSpotCard;
let EventCard;
let VotingCard;
let VotingCandidateCard;
let CalendarDetails;
let CalendarGrid;
let PortfolioActionBar;
let CreateFreeSpotForm;
let CalendarFilters;
let CalendarHeader;
let CreateEventForm;
let VotingCreatePage;

before(async () => {
  globalThis.window = { location: { hostname: 'example.com' } };
  server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
  ({ CalendarModals } = await server.ssrLoadModule('/src/CalendarModals.jsx'));
  ({ default: FreeSpotCard } = await server.ssrLoadModule('/src/components/cards/FreeSpotCard.jsx'));
  ({ default: EventCard } = await server.ssrLoadModule('/src/components/cards/EventCard.jsx'));
  ({ default: VotingCard } = await server.ssrLoadModule('/src/components/cards/VotingCard.jsx'));
  ({ default: VotingCandidateCard } = await server.ssrLoadModule('/src/components/voting/VotingCandidateCard.tsx'));
  ({ default: CalendarDetails } = await server.ssrLoadModule('/src/CalendarDetails.jsx'));
  ({ default: CalendarGrid } = await server.ssrLoadModule('/src/CalendarGrid.jsx'));
  ({ CalendarFilters, CalendarHeader } = await server.ssrLoadModule('/src/CalendarHeader.jsx'));
  ({ default: CreateEventForm } = await server.ssrLoadModule('/src/CreateEventForm.jsx'));
  ({ default: VotingCreatePage } = await server.ssrLoadModule('/src/pages/voting/VotingCreatePage.tsx'));
  ({ default: PortfolioActionBar } = await server.ssrLoadModule('/src/components/portfolio/shared/PortfolioActionBar.jsx'));
  ({ default: CreateFreeSpotForm } = await server.ssrLoadModule('/src/components/CreateFreeSpotForm.jsx'));
});

after(async () => {
  await server?.close();
  delete globalThis.window;
});

function findButton(node, text) {
  if (!node || typeof node !== 'object') return null;
  if (node.type === 'button' && node.props.children === text) return node;
  for (const child of React.Children.toArray(node.props?.children)) {
    const found = findButton(child, text);
    if (found) return found;
  }
  return null;
}

function findElements(node, type) {
  if (!node || typeof node !== 'object') return [];
  return [
    ...(node.type === type ? [node] : []),
    ...React.Children.toArray(node.props?.children).flatMap((child) => findElements(child, type)),
  ];
}

test('candidate portfolio and live vote actions remain separate', () => {
  const application = { applicant_profile_id: 'artist-1', applicant_name: 'Band', genre: 'Rock', pitch: 'Live-Musik' };
  let portfolioOpened = 0;
  let votes = 0;
  const props = {
    application, voteCount: 2, ownVoteCandidateProfileId: null,
    isAuthenticated: true, isCastingVote: false, onLogin: () => {},
    onPortfolio: () => { portfolioOpened += 1; },
    onVote: () => { votes += 1; },
  };
  const buttons = findElements(VotingCandidateCard(props), 'button');
  buttons.find((button) => button.props.onClick === props.onPortfolio).props.onClick();
  strictEqual(portfolioOpened, 1);
  strictEqual(votes, 0);
  buttons.find((button) => button.props.onClick === props.onVote).props.onClick();
  strictEqual(votes, 1);
});

test('finished candidate cards show the winner without offering a vote', () => {
  const markup = renderToStaticMarkup(React.createElement(VotingCandidateCard, {
    application: { applicant_profile_id: 'artist-1', applicant_name: 'Band', genre: 'Rock', pitch: 'Live-Musik' },
    voteCount: 2, isFinished: true, isWinner: true, ownVoteCandidateProfileId: null,
    isAuthenticated: true, isCastingVote: false, onLogin: () => {}, onPortfolio: () => {},
  }));
  match(markup, /Gewinner/);
  match(markup, /Portfolio/);
  doesNotMatch(markup, /Stimme abgeben/);
});

test('calendar uses VotingCard for votings and preserves their detail action', () => {
  const voting = {
    id: 'voting-1', event_type: 'voting', title: 'Voting',
    venue: 'Club', city: 'Musterstadt',
    promotionData: { title: 'Voting-Promotion', promoImage: '/banner.jpg' },
  };
  const event = { id: 'event-1', event_type: 'concert', title: 'Konzert' };
  let selectedEvent;
  let selectedVotingId;
  const tree = CalendarDetails({
    isGuest: false, activeFilter: 'all', selectedDayEvents: [voting, event],
    selectedDayFreeSpots: [], setSelectedEvent: (value) => { selectedEvent = value; },
    setSelectedVotingId: (value) => { selectedVotingId = value; },
  });
  const [votingCard] = findElements(tree, VotingCard);
  const [eventCard] = findElements(tree, EventCard);

  strictEqual(votingCard.props.event.title, 'Voting-Promotion');
  strictEqual(votingCard.props.event.slide1_url, '/banner.jpg');
  votingCard.props.onViewVoting(votingCard.props.event);
  strictEqual(selectedEvent, null);
  strictEqual(selectedVotingId, 'voting-1');
  votingCard.props.onViewEvent(votingCard.props.event);
  strictEqual(selectedVotingId, null);
  strictEqual(selectedEvent.id, 'voting-1');
  strictEqual(selectedEvent.city, 'Musterstadt');
  eventCard.props.onViewEvent(eventCard.props.event);
  strictEqual(selectedEvent.id, 'event-1');
});

test('guests can open event and voting cards but not free spots', () => {
  const voting = {
    id: 'voting-1', event_type: 'voting', title: 'Voting',
    promotionData: { title: 'Voting-Promotion' },
  };
  const event = { id: 'event-1', event_type: 'concert', title: 'Konzert' };
  let selectedVotingId;
  let selectedEvent;
  const tree = CalendarDetails({
    isGuest: true, activeFilter: 'all', selectedDayEvents: [voting, event],
    selectedDayFreeSpots: [{ id: 'spot-1', title: 'Free Spot' }],
    setSelectedEvent: (value) => { selectedEvent = value; },
    setSelectedVotingId: (value) => { selectedVotingId = value; },
  });
  const cards = findElements(tree, VotingCard);
  strictEqual(cards.length, 1);
  strictEqual(cards[0].props.event.title, 'Voting-Promotion');
  strictEqual(cards[0].props.onViewEvent, undefined);
  cards[0].props.onViewVoting();
  strictEqual(selectedVotingId, 'voting-1');
  const [eventCard] = findElements(tree, EventCard);
  strictEqual(eventCard.props.event.title, 'Konzert');
  eventCard.props.onViewEvent(eventCard.props.event);
  strictEqual(selectedEvent.id, 'event-1');
  strictEqual(selectedVotingId, null);
  strictEqual(findElements(tree, FreeSpotCard).length, 0);
  const markup = renderToStaticMarkup(cards[0]);
  doesNotMatch(markup, />Event<\/button>/);
});

test('calendar keeps free spot details behind login for guests', () => {
  const tree = CalendarDetails({
    isGuest: true, activeFilter: 'all',
    selectedDayEvents: [],
    selectedDayFreeSpots: [{ id: 'spot-1', title: 'Free Spot' }],
  });
  const markup = renderToStaticMarkup(tree);
  match(markup, /Anmelden \/ Registrieren/);
  doesNotMatch(markup, /Konzert|Free Spot<\/h3>/);
  strictEqual(findElements(tree, EventCard).length, 0);
  strictEqual(findElements(tree, FreeSpotCard).length, 0);
});

test('guest calendar grid shows event titles within the selected 50 km radius', () => {
  const date = new Date(2026, 11, 17);
  const markup = renderToStaticMarkup(React.createElement(CalendarGrid, {
    currentMonth: date, calendarDays: [{ date, currentMonth: true }],
    selectedDate: date, today: date, privateEntries: [], privateEvents: [],
    privateFreeSpots: [], activeFilter: 'all',
    events: [
      { id: 'near', event_date: '2026-12-17', title: 'Konzert', lat: 48.4, lng: 13 },
      { id: 'far', event_date: '2026-12-17', title: 'Fernkonzert', lat: 48.5, lng: 13 },
    ],
    freeSpots: [], baseCoordinates: { lat: 48, lng: 13 }, searchRadius: 50, isGuest: true,
  }));
  match(markup, /Konzert/);
  doesNotMatch(markup, /Fernkonzert/);
});

test('calendar header shows owner images and initials underneath each category', () => {
  const markup = renderToStaticMarkup(React.createElement(CalendarHeader, {
    monthCounts: { events: 1, freeSpots: 1, votings: 0, privateEntries: 0 },
    monthAvatars: {
      events: [{ id: 'owner-1', name: 'Venue', avatarUrl: '/avatar.png' }],
      freeSpots: [{ id: 'owner-2', name: 'Band', avatarUrl: '' }],
      votings: [],
    },
    privateStatus: 'ready',
  }));
  match(markup, /aria-label="Venue"[\s\S]*?VE[\s\S]*?src="\/avatar.png"/);
  match(markup, /aria-label="Band"[\s\S]*?BA/);
});

test('private calendar legend explains the colors of all private entries', () => {
  const date = new Date(2026, 11, 17);
  const props = {
    currentMonth: date, calendarDays: [{ date, currentMonth: true }],
    selectedDate: date, today: date, activeFilter: 'private', isGuest: false,
    privateEntries: [{ date: '2026-12-17', type: 'vacation' }],
    privateEvents: [{ id: 'event-1', event_date: '2026-12-17', title: 'Konzert' }],
    privateFreeSpots: [{ id: 'spot-1', spot_date: '2026-12-17', title: 'Spot' }],
    events: [], freeSpots: [],
  };
  const grid = renderToStaticMarkup(React.createElement(CalendarGrid, props));
  match(grid, /border-purple-400/);
  match(grid, /border-amber-400/);
  match(grid, /border-fuchsia-400/);
  doesNotMatch(grid, /Legende für den privaten Kalender/);

  const details = {
    isGuest: false, activeFilter: 'private', currentProfileId: 'owner-1',
    privateData: { profileId: 'owner-1', status: 'ready' },
    selectedDate: date, today: date, selectedDateLabel: '17. Dezember',
    selectedPrivateEvents: props.privateEvents, selectedPrivateFreeSpots: props.privateFreeSpots,
    selectedPrivateEntry: props.privateEntries[0], selectedDayEvents: [], selectedDayFreeSpots: [],
  };
  const markup = renderToStaticMarkup(React.createElement(CalendarDetails, details));
  match(markup, /bg-purple-400[^"]*"[^>]*><\/span>Privater Status/);
  match(markup, /bg-amber-400[^"]*"[^>]*><\/span>Eigenes Event \/ Crew/);
  match(markup, /bg-fuchsia-400[^"]*"[^>]*><\/span>Eigener Free Spot/);
  match(markup, /Geschlossen.*Privat.*Nicht verfügbar.*Urlaub/);
  match(markup, /Privaten Eintrag bearbeiten[\s\S]*Legende für den privaten Kalender/);
  const otherFilter = renderToStaticMarkup(React.createElement(CalendarDetails, { ...details, activeFilter: 'all' }));
  doesNotMatch(otherFilter, /Legende für den privaten Kalender/);
});

test('calendar keeps the voting overview available during workspace migration', () => {
  const tree = CalendarFilters({
    isGuest: false, currentProfileType: 'Veranstalter',
    activeFilter: 'all', baseLocation: '', searchRadius: 500,
    setShowVotingOverview: (value) => { opened = value; },
  });
  let opened = false;
  const overviewButton = findElements(tree, 'button').find((button) =>
    React.Children.toArray(button.props.children).includes('Voting-Übersicht')
  );
  overviewButton.props.onClick();
  strictEqual(opened, true);
});

test('calendar hides the voting overview from guests but keeps the events filter', () => {
  const tree = CalendarFilters({
    isGuest: true, activeFilter: 'all', baseLocation: '', searchRadius: 500,
  });
  const buttons = findElements(tree, 'button');
  strictEqual(buttons.some((button) =>
    React.Children.toArray(button.props.children).includes('Voting-Übersicht')
  ), false);
  strictEqual(buttons.some((button) =>
    React.Children.toArray(button.props.children).includes('Events')
  ), true);
});

test('calendar offers event creation only to signed-in users', () => {
  let opened = false;
  const props = {
    activeFilter: 'all', baseLocation: '', searchRadius: 500,
    setShowEventForm: (value) => { opened = value; },
  };
  const signedIn = findElements(CalendarFilters({ ...props, isGuest: false }), 'button');
  signedIn.find((button) => button.props['aria-label'] === 'Neues Event erstellen').props.onClick();
  strictEqual(opened, true);
  const guest = findElements(CalendarFilters({ ...props, isGuest: true }), 'button');
  strictEqual(guest.some((button) => button.props['aria-label'] === 'Neues Event erstellen'), false);
});

test('event creation defaults to the chosen calendar date without changing edit values', () => {
  const create = renderToStaticMarkup(React.createElement(CreateEventForm, { initialDate: '2027-01-03' }));
  match(create, /type="date"[^>]*value="2027-01-03"/);
  match(create, /type="time"[^>]*value="20:00"/);
  const edit = renderToStaticMarkup(React.createElement(CreateEventForm, {
    initialDate: '2027-01-03',
    event: { date: '2026-12-31', time: '21:15' },
  }));
  match(edit, /type="date"[^>]*value="2026-12-31"/);
  match(edit, /type="time"[^>]*value="21:15"/);
});

test('VotingCard shows phase-specific details and separate actions', () => {
  const base = {
    id: 'voting-1', title: 'Bandabend', venueName: 'Club',
    promotionData: { promoImage: '/banner.jpg' }, applicantCount: 3,
    totalVoteCount: 42, applicationEndsAt: '2026-12-10T09:05:00',
    winnerCandidateId: 'artist', winnerName: 'Die Band', winnerVoteCount: 17,
  };
  for (const [status, expected, absent, button] of [
    ['application_open', ['BEWERBUNG OFFEN', 'Bewerber:', '10.12.2026 09:05', '>3</dd>'], ['Kandidaten:', 'Gewinner:'], 'Voting'],
    ['voting_live', ['LIVE VOTING', 'Kandidaten:', '>3</dd>', 'Stimmen:', '>42</dd>'], ['Bewerbungsende:', 'Gewinner:'], 'Voting'],
    ['finished', ['GEWINNER', 'Gewinner:', 'Die Band', 'Stimmen:', '>17</dd>'], ['Kandidaten:', 'Bewerbungsende:', '>42</dd>'], 'Ergebnis'],
  ]) {
    const event = { ...base, status };
    let votingAction;
    let eventAction;
    const props = {
      event,
      onViewVoting: (value) => { votingAction = value; },
      onViewEvent: (value) => { eventAction = value; },
    };
    const markup = renderToStaticMarkup(React.createElement(VotingCard, props));
    for (const text of ['Bandabend', 'Club', '/banner.jpg', ...expected]) {
      strictEqual(markup.includes(text), true, `${status}: ${text}`);
    }
    for (const text of absent) strictEqual(markup.includes(text), false, `${status}: ${text}`);
    const card = VotingCard(props);
    findButton(card, button).props.onClick();
    findButton(card, 'Event').props.onClick();
    strictEqual(votingAction, event);
    strictEqual(eventAction, event);
  }
});

test('VotingCard distinguishes zero votes and missing winner data', () => {
  const noWinner = renderToStaticMarkup(React.createElement(VotingCard, {
    event: { title: 'Voting', status: 'finished', winnerCandidateId: null },
  }));
  match(noWinner, /Kein Gewinner/);
  const winner = renderToStaticMarkup(React.createElement(VotingCard, {
    event: { title: 'Voting', status: 'finished', winnerCandidateId: 'artist', winnerName: 'Band', winnerVoteCount: 0 },
  }));
  match(winner, />0<\/dd>/);
  const missing = renderToStaticMarkup(React.createElement(VotingCard, {
    event: { title: 'Voting', status: 'finished', winnerCandidateId: 'artist' },
  }));
  match(missing, /Nicht verfügbar/);
});

test('shows booking details, map and actions for a new spot', () => {
  const spot = {
    id: 8, owner_id: 'owner', booking_contact_user_id: 'contact', title: 'Bühne',
    spot_date: '2026-12-10', time_from: '10:00:00', time_to: '02:00:00',
    location: 'Ort', street: 'Hauptstraße 1', plz: '5280', city: 'Ort',
    region: 'Region', category: 'Musik', budget_type: 'range',
    budget_min: '100', budget_max: '250', duration_info: '90 Minuten', capacity: 0,
    tech_status: 'partial', tech_notes: 'Mikrofone', description: 'Beschreibung',
    lat: 0, lng: 12.5,
  };
  let request;
  const props = {
    selectedFreeSpot: spot, currentProfileId: 'other',
    setActiveFreeSpotRequest: (value) => { request = value; },
    setFreeSpotRequestNote: () => {}, setFreeSpotRequestError: () => {}, setSelectedFreeSpot: () => {},
  };
  const markup = renderToStaticMarkup(React.createElement(CalendarModals, props));
  for (const value of ['2026-12-10', '10:00 - 02:00 Uhr', 'Hauptstraße 1', '5280', 'Ort', 'Region', 'Musik', 'Kosten/Gage', '90 Minuten', 'Kapazität', 'Teilweise vorhanden', 'Mikrofone', 'Beschreibung', 'Standort anzeigen', 'Portfolio', 'Anfragen']) {
    match(markup, new RegExp(value));
  }
  match(markup, /https:\/\/www\.google\.com\/maps\?q=0,12\.5/);
  findButton(CalendarModals(props), 'Anfragen').props.onClick();
  strictEqual(request.id, 8);
  strictEqual(request.owner_id, 'owner');
  strictEqual(request.booking_contact_user_id, 'contact');
});

test('offers separate address fields in the free spot form', () => {
  const markup = renderToStaticMarkup(React.createElement(CreateFreeSpotForm, { currentProfileId: 'owner' }));
  for (const label of ['Name der Location', 'Straße und Hausnummer', 'PLZ', 'Ort']) {
    match(markup, new RegExp(`aria-label="${label}"`));
  }
});

test('free spot creation uses the selected date and keeps existing spot values when editing', () => {
  const create = renderToStaticMarkup(React.createElement(CreateFreeSpotForm, { initialDate: '2027-01-03' }));
  match(create, /type="date"[^>]*value="2027-01-03"/);
  match(create, /type="time"[^>]*value="20:00"/);
  const edit = renderToStaticMarkup(React.createElement(CreateFreeSpotForm, {
    initialDate: '2027-01-03',
    editSpot: { spot_date: '2026-12-31', time_from: '18:30', time_to: '22:00', location: 'Club', city: 'Braunau' },
  }));
  match(edit, /type="date"[^>]*value="2026-12-31"/);
  match(edit, /type="time"[^>]*value="18:30"/);
  match(edit, /type="time"[^>]*value="22:00"/);
  match(edit, /aria-label="Name der Location"[^>]*value="Club"/);
});

test('calendar voting starts with the selected date and suggested deadlines but preserves drafts', () => {
  const create = renderToStaticMarkup(React.createElement(VotingCreatePage, { initialDate: '2099-12-20' }));
  match(create, /id="event-date"[^>]*value="20\.12\.2099"/);
  match(create, /id="event-time"[^>]*value="20:00"/);
  match(create, /id="application-deadline-date"[^>]*value="10\.12\.2099"/);
  match(create, /id="voting-deadline-date"[^>]*value="17\.12\.2099"/);

  const draft = {
    id: 'voting-1', title: 'Entwurf', venueName: 'Anderer Club',
    street: 'Musterstraße 1', zip: '1234', city: 'Musterstadt',
    eventDate: '2099-11-25', startTime: '19:30', applicationEndsAt: '', votingEndsAt: '',
    applicationEndsAtDate: '2099-11-01', applicationEndsAtTime: '18:00',
    votingEndsAtDate: '2099-11-15', votingEndsAtTime: '19:00',
  };
  const edit = renderToStaticMarkup(React.createElement(VotingCreatePage, { initialDate: '2099-12-20', draft }));
  match(edit, /id="event-date"[^>]*value="25\.11\.2099"/);
  match(edit, /id="event-time"[^>]*value="19:30"/);
  match(edit, /value="Anderer Club"/);
  match(edit, /value="Musterstraße 1"/);
});

test('uses the same Google Maps link as the portfolio for identical coordinates', () => {
  const lat = '48.12345678';
  const lng = '13.01234567';
  globalThis.localStorage = { getItem: () => null };
  try {
    const portfolio = renderToStaticMarkup(React.createElement(PortfolioActionBar, { profile: { lat, lng } }));
    const modal = renderToStaticMarkup(React.createElement(CalendarModals, {
      selectedFreeSpot: { id: 1, title: 'Spot', owner_id: 'owner', lat, lng },
      currentProfileId: 'other',
    }));
    const portfolioUrl = portfolio.match(/href="(https:\/\/www\.google\.com\/maps\?q=[^"]+)"/)?.[1];
    const modalUrl = modal.match(/href="(https:\/\/www\.google\.com\/maps\?q=[^"]+)"/)?.[1];
    strictEqual(portfolioUrl, `https://www.google.com/maps?q=${lat},${lng}`);
    strictEqual(modalUrl, portfolioUrl);
  } finally {
    delete globalThis.localStorage;
  }
});

test('supports legacy spots and keeps owner actions out of sidebar', () => {
  const spot = { id: 1, title: 'Alt', owner_id: 'owner', spot_date: '2026-12-10' };
  const markup = renderToStaticMarkup(React.createElement(CalendarModals, { selectedFreeSpot: spot, currentProfileId: 'owner' }));
  match(markup, /Bearbeiten/);
  match(markup, /Löschen/);
  doesNotMatch(markup, /Standort anzeigen|Anfragen/);
  const card = renderToStaticMarkup(React.createElement(FreeSpotCard, { spot, isOwner: true }));
  match(card, /Details/);
  match(card, /Portfolio/);
  doesNotMatch(card, /Anfragen|Bearbeiten|Löschen/);
});
