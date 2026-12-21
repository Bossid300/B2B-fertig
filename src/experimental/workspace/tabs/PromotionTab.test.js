import { after, before, test } from 'node:test';
import { deepStrictEqual, strictEqual } from 'node:assert';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

let server;
let PromotionTab;

before(async () => {
  globalThis.localStorage = { getItem: () => null };
  globalThis.window = { location: { hostname: 'example.com' } };
  server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
  ({ default: PromotionTab } = await server.ssrLoadModule('/src/experimental/workspace/tabs/PromotionTab.jsx'));
});

after(async () => {
  await server?.close();
  delete globalThis.localStorage;
  delete globalThis.window;
});

function renderPromotion(promoData, promotionDateValid) {
  return renderToStaticMarkup(React.createElement(PromotionTab, {
    activeEvent: { id: 'event-1' },
    promoData,
    isOwner: true,
    promotionDate: promotionDateValid ? '2026-12-01' : '',
    promotionDateValid
  }));
}

test('sections initially open only the first section and identify missing required fields', () => {
  const markup = renderPromotion({}, false);
  const sections = [...markup.matchAll(/<details class="workspace-promotion__section[^"]*"([^>]*)><summary[^>]*>(.*?)<\/summary>/g)];

  strictEqual(sections.length, 5);
  deepStrictEqual(sections.map((section) => section[1].includes('open=""')), [true, false, false, false, false]);
  deepStrictEqual(sections.map((section) => section[2].includes('Pflichtfelder fehlen')), [true, true, false, true, true]);
});

test('complete required fields do not show missing-field indicators', () => {
  const markup = renderPromotion({
    title: 'Konzert',
    category: 'Musik',
    city: 'Berlin',
    description: 'Beschreibung',
    promoImage: '/banner.png'
  }, true);

  strictEqual(markup.includes('Pflichtfelder fehlen'), false);
});

test('image section includes the separate optional ticket image inputs', () => {
  const markup = renderPromotion({ ticketImage: 'https://example.test/ticket.png' }, true);
  strictEqual(markup.includes('05 // Banner, Flyer, Ticket'), true);
  strictEqual(markup.includes('Vorverkaufsticketbild hochladen'), true);
  strictEqual(markup.includes('https://example.test/ticket.png'), true);
});

test('the short and detailed descriptions appear consecutively', () => {
  const markup = renderPromotion({}, false);
  const short = markup.indexOf('<span>Kurzbeschreibung</span>');
  const detailed = markup.indexOf('<span>Ausführliche Beschreibung *</span>');
  const amenities = markup.indexOf('Fan-Annehmlichkeiten');
  strictEqual(short >= 0 && short < detailed && detailed < amenities, true);
});
