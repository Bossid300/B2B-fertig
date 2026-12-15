import { test } from 'node:test';
import { deepStrictEqual, strictEqual } from 'node:assert';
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
