import { after, before, test } from 'node:test';
import { doesNotMatch, match, strictEqual } from 'node:assert';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

let server;
let EventImageActions;
let EventPromotionView;

before(async () => {
  globalThis.localStorage = { getItem: () => null };
  server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
  ({ default: EventImageActions } = await server.ssrLoadModule('/src/components/EventImageActions.jsx'));
  ({ default: EventPromotionView } = await server.ssrLoadModule('/src/components/EventPromotionView.jsx'));
});

after(async () => {
  await server?.close();
  delete globalThis.localStorage;
});

test('only offers actions for images that are actually present', () => {
  const bannerOnly = renderToStaticMarkup(React.createElement(EventImageActions, { banner: '/banner.png', flyer: '  ' }));
  match(bannerOnly, /Banner ansehen/);
  doesNotMatch(bannerOnly, /Flyer ansehen/);

  const flyerOnly = renderToStaticMarkup(React.createElement(EventImageActions, { flyer: '/flyer.png' }));
  doesNotMatch(flyerOnly, /Banner ansehen/);
  match(flyerOnly, /Flyer ansehen/);
  doesNotMatch(flyerOnly, /Ticket ansehen/);

  const ticketOnly = renderToStaticMarkup(React.createElement(EventImageActions, { ticket: '/ticket.png' }));
  match(ticketOnly, /Ticket ansehen/);
  doesNotMatch(ticketOnly, /Banner ansehen|Flyer ansehen/);
  strictEqual(renderToStaticMarkup(React.createElement(EventImageActions, { ticket: '  ' })), '');
  strictEqual(renderToStaticMarkup(React.createElement(EventImageActions, {})), '');
});

test('the event magazine offers both images to guests without substituting a banner for a flyer', () => {
  const event = { id: 'event-1', title: 'Konzert', promotionData: { promoImage: '/banner.png', flyerImage: '/flyer.png', ticketImage: '/ticket.png' } };
  const markup = renderToStaticMarkup(React.createElement(EventPromotionView, { event }));
  match(markup, /Banner ansehen/);
  match(markup, /Flyer ansehen/);
  doesNotMatch(markup, /Ticket ansehen/);

  const oldEvent = { id: 'event-2', title: 'Konzert', slide1_url: '/old-banner.png' };
  const oldMarkup = renderToStaticMarkup(React.createElement(EventPromotionView, { event: oldEvent }));
  match(oldMarkup, /Banner ansehen/);
  doesNotMatch(oldMarkup, /Flyer ansehen/);
});
