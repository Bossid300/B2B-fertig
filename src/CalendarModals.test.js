import { after, before, test } from 'node:test';
import { strictEqual, match, doesNotMatch } from 'node:assert';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

let server;
let CalendarModals;
let FreeSpotCard;
let PortfolioActionBar;
let CreateFreeSpotForm;

before(async () => {
  globalThis.window = { location: { hostname: 'example.com' } };
  server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
  ({ CalendarModals } = await server.ssrLoadModule('/src/CalendarModals.jsx'));
  ({ default: FreeSpotCard } = await server.ssrLoadModule('/src/components/cards/FreeSpotCard.jsx'));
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
  for (const label of ['Straße und Hausnummer', 'PLZ', 'Ort']) {
    match(markup, new RegExp(`aria-label="${label}"`));
  }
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
