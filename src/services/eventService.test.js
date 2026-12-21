import { test } from 'node:test';
import { deepStrictEqual, strictEqual, rejects } from 'node:assert';
import { eventService } from './eventService.js';

Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  writable: true,
  value: null
});

test('sends updateOnly without storing it in the event cache', async (t) => {
  let cache = '[]';
  t.mock.property(globalThis, 'localStorage', {
    getItem: () => cache,
    setItem: (_key, value) => { cache = value; }
  });
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => ({
    json: async () => ({ success: true })
  }));
  const event = { id: 'EVT-2535', type: 'voting', status: 'application_open' };

  await eventService.saveEvent(event, { updateOnly: true });

  const [url, options] = fetchMock.mock.calls[0].arguments;
  strictEqual(url, '/api/saveEvent.php');
  strictEqual(JSON.parse(options.body).updateOnly, true);
  deepStrictEqual(JSON.parse(cache), [event]);
});

test('leaves the normal event save request unchanged', async (t) => {
  t.mock.property(globalThis, 'localStorage', {
    getItem: () => '[]',
    setItem: () => {}
  });
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => ({
    json: async () => ({ success: true })
  }));

  await eventService.saveEvent({ id: 'EVT-2', type: 'Clubshow' });

  const [, options] = fetchMock.mock.calls[0].arguments;
  strictEqual(Object.hasOwn(JSON.parse(options.body), 'updateOnly'), false);
});

test('promotion saves only promotion fields and uses the authoritative voting state', async (t) => {
  const event = {
    id: 'EVT-3', type: 'voting', status: 'application_open', winnerCandidateId: null,
    votingEndsAt: '2027-01-01T10:00:00Z', promotionData: { lineup: 'Band' },
    venue: 'Club', city: 'Linz'
  };
  let cache = JSON.stringify([event]);
  t.mock.property(globalThis, 'localStorage', {
    getItem: () => cache,
    setItem: (_key, value) => { cache = value; }
  });
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => ({
    json: async () => ({
      success: true,
      event: { ...event, status: 'finished', winnerCandidateId: 'artist' }
    })
  }));

  await eventService.saveEvent(event, { promotionOnly: true });

  const [, options] = fetchMock.mock.calls[0].arguments;
  const payload = JSON.parse(options.body);
  strictEqual(payload.promotionOnly, true);
  strictEqual(payload.updateOnly, true);
  strictEqual(Object.hasOwn(payload, 'status'), false);
  strictEqual(Object.hasOwn(payload, 'votingEndsAt'), false);
  strictEqual(Object.hasOwn(payload, 'winnerCandidateId'), false);
  strictEqual(JSON.parse(cache)[0].status, 'finished');
  strictEqual(JSON.parse(cache)[0].winnerCandidateId, 'artist');
});

test('a rejected promotion save does not alter the local cache', async (t) => {
  const original = JSON.stringify([{ id: 'EVT-4', promotionData: { lineup: 'Old' } }]);
  let cache = original;
  t.mock.property(globalThis, 'localStorage', {
    getItem: () => cache,
    setItem: (_key, value) => { cache = value; }
  });
  t.mock.method(globalThis, 'fetch', async () => ({
    json: async () => ({ success: false, error: 'Event beendet' })
  }));

  const result = await eventService.saveEvent({
    id: 'EVT-4', promotionData: { lineup: 'New' }
  }, { promotionOnly: true });
  strictEqual(result.success, false);
  strictEqual(cache, original);
});

test('ordinary promotion capacity is cached only after a successful save', async (t) => {
  const original = JSON.stringify([{ id: 'EVT-5', promotionData: { ticketCapacity: '10' } }]);
  let cache = original;
  t.mock.property(globalThis, 'localStorage', {
    getItem: () => cache,
    setItem: (_key, value) => { cache = value; }
  });

  const fetchMock = t.mock.method(globalThis, 'fetch', async () => ({
    json: async () => ({ success: false, error: 'Kontingent zu klein' })
  }));
  const changed = { id: 'EVT-5', promotionData: { ticketCapacity: '6' } };
  const rejected = await eventService.saveEvent(changed, { optimistic: false });
  strictEqual(rejected.success, false);
  strictEqual(cache, original);

  const availability = { capacity: 6, reservedTickets: 6, remaining: 0, status: 'Ausverkauft' };
  fetchMock.mock.mockImplementation(async () => ({
    json: async () => ({ success: true, reservationAvailability: availability })
  }));
  await eventService.saveEvent(changed, { optimistic: false });
  strictEqual(JSON.parse(cache)[0].promotionData.ticketStatus, 'Ausverkauft');
  deepStrictEqual(JSON.parse(cache)[0].reservationAvailability, availability);
});

test('saving a flyer updates only that image and revision in the latest cache', async (t) => {
  const original = {
    id: 'EVT-6', title: 'Event', promotionData: { promoImage: 'banner', flyerImage: 'old', lineup: 'Band' },
    imageRevisions: { banner: 3, flyer: 1 }
  };
  let cache = JSON.stringify([original]);
  t.mock.property(globalThis, 'localStorage', {
    getItem: () => cache,
    setItem: (_key, value) => { cache = value; }
  });
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => ({
    json: async () => ({ success: true, role: 'flyer', url: 'new', version: 2 })
  }));
  const result = await eventService.saveEventImage('EVT-6', 'flyer', 'new', 1);
  const [, options] = fetchMock.mock.calls[0].arguments;
  deepStrictEqual(JSON.parse(options.body), {
    id: 'EVT-6', imageUpdate: { role: 'flyer', url: 'new', version: 1 }
  });
  deepStrictEqual(result.event, {
    ...original, promotionData: { ...original.promotionData, flyerImage: 'new' },
    imageRevisions: { banner: 3, flyer: 2, ticket: 0 }
  });
  deepStrictEqual(JSON.parse(cache), [result.event]);
});

test('a rejected image update leaves the cache unchanged', async (t) => {
  const original = JSON.stringify([{ id: 'EVT-7', promotionData: { flyerImage: 'newer' }, imageRevisions: { flyer: 3 } }]);
  let cache = original;
  t.mock.property(globalThis, 'localStorage', {
    getItem: () => cache,
    setItem: (_key, value) => { cache = value; }
  });
  t.mock.method(globalThis, 'fetch', async () => ({
    json: async () => ({ success: false, error: 'Das Bild wurde zwischenzeitlich geändert.' })
  }));
  await rejects(eventService.saveEventImage('EVT-7', 'flyer', 'older', 1), /zwischenzeitlich/);
  strictEqual(cache, original);
});

test('a ticket image update preserves banner, flyer and their revisions', async (t) => {
  const original = {
    id: 'EVT-ticket',
    promotionData: { promoImage: 'banner', flyerImage: 'flyer', ticketImage: 'old', lineup: 'Band' },
    imageRevisions: { banner: 4, flyer: 3, ticket: 1 }
  };
  let cache = JSON.stringify([original]);
  t.mock.property(globalThis, 'localStorage', {
    getItem: () => cache,
    setItem: (_key, value) => { cache = value; }
  });
  t.mock.method(globalThis, 'fetch', async () => ({
    json: async () => ({ success: true, role: 'ticket', url: 'new', version: 2 })
  }));
  const result = await eventService.saveEventImage('EVT-ticket', 'ticket', 'new', 1);
  deepStrictEqual(result.event, {
    ...original,
    promotionData: { ...original.promotionData, ticketImage: 'new' },
    imageRevisions: { ...original.imageRevisions, ticket: 2 }
  });
  deepStrictEqual(JSON.parse(cache), [result.event]);
});

test('a delayed event save cannot roll back a newer ticket image', async (t) => {
  const event = { id: 'EVT-ticket-delay', type: 'concert', promotionData: { ticketImage: 'old' }, imageRevisions: { ticket: 1 } };
  let cache = JSON.stringify([event]);
  let finishSave;
  t.mock.property(globalThis, 'localStorage', {
    getItem: () => cache,
    setItem: (_key, value) => { cache = value; }
  });
  t.mock.method(globalThis, 'fetch', () => new Promise((resolve) => { finishSave = resolve; }));
  const save = eventService.saveEvent(event, { optimistic: false });
  cache = JSON.stringify([{ ...event, promotionData: { ticketImage: 'new' }, imageRevisions: { ticket: 2 } }]);
  finishSave({ json: async () => ({ success: true, imageState: { promotionData: event.promotionData, imageRevisions: event.imageRevisions } }) });
  await save;
  strictEqual(JSON.parse(cache)[0].promotionData.ticketImage, 'new');
  strictEqual(JSON.parse(cache)[0].imageRevisions.ticket, 2);
});

test('a delayed ordinary save response cannot roll back a newer image in the cache', async (t) => {
  const event = { id: 'EVT-8', type: 'concert', promotionData: { promoImage: 'banner', flyerImage: 'old' }, imageRevisions: { banner: 1, flyer: 1 } };
  let cache = JSON.stringify([event]);
  let finishSave;
  t.mock.property(globalThis, 'localStorage', {
    getItem: () => cache,
    setItem: (_key, value) => { cache = value; }
  });
  t.mock.method(globalThis, 'fetch', () => new Promise((resolve) => { finishSave = resolve; }));
  const save = eventService.saveEvent(event, { optimistic: false });
  cache = JSON.stringify([{ ...event, promotionData: { ...event.promotionData, flyerImage: 'new' }, imageRevisions: { banner: 1, flyer: 2 } }]);
  finishSave({ json: async () => ({ success: true, imageState: { promotionData: event.promotionData, imageRevisions: event.imageRevisions } }) });
  await save;
  strictEqual(JSON.parse(cache)[0].promotionData.flyerImage, 'new');
  strictEqual(JSON.parse(cache)[0].imageRevisions.flyer, 2);
});

test('a delayed voting promotion response cannot roll back a newer image in the cache', async (t) => {
  const event = { id: 'EVT-9', type: 'voting', promotionData: { promoImage: 'old' }, imageRevisions: { banner: 1 } };
  let cache = JSON.stringify([event]);
  let finishSave;
  t.mock.property(globalThis, 'localStorage', {
    getItem: () => cache,
    setItem: (_key, value) => { cache = value; }
  });
  t.mock.method(globalThis, 'fetch', () => new Promise((resolve) => { finishSave = resolve; }));
  const save = eventService.saveEvent(event, { promotionOnly: true });
  cache = JSON.stringify([{ ...event, promotionData: { promoImage: 'new' }, imageRevisions: { banner: 2 } }]);
  finishSave({ json: async () => ({ success: true, event }) });
  await save;
  strictEqual(JSON.parse(cache)[0].promotionData.promoImage, 'new');
  strictEqual(JSON.parse(cache)[0].imageRevisions.banner, 2);
});
