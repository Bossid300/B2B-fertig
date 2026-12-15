import { afterEach, test } from 'node:test';
import { deepStrictEqual, equal, rejects } from 'node:assert/strict';
import { createWorkspaceEvent } from './createWorkspaceEvent.js';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

test('creates an event with its owner and submitted fields through the existing API', async () => {
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return { json: async () => ({ success: true }) };
  };

  const event = await createWorkspaceEvent({
    id: 'EVT-1234',
    title: 'Test',
    date: '2030-01-01',
    time: '20:00',
    category: 'Festivals',
    venue: 'Testort'
  }, 'owner-1', 'Testname');

  equal(request.url, '/api/saveEvent.php');
  equal(request.options.method, 'POST');
  deepStrictEqual(JSON.parse(request.options.body), { ...event, createOnly: true });
  equal(event.ownerId, 'owner-1');
  deepStrictEqual(event.crewIds, ['owner-1']);
  equal(event.category, 'Festival');
  equal(event.type, 'Festival');
  equal(event.venue, 'Testort');
  equal(event.time, '20:00');
  equal(event.id, 'EVT-1234');
});

test('does not save without an owner', async () => {
  globalThis.fetch = () => {
    throw new Error('Unexpected request');
  };
  await rejects(createWorkspaceEvent({}, null, ''), /melde dich an/);
});

test('surfaces server and network failures', async () => {
  globalThis.fetch = async () => ({
    json: async () => ({ success: false, error: 'Keine Berechtigung' })
  });
  await rejects(createWorkspaceEvent({ id: 'EVT-1234', category: 'Clubshows' }, 'owner-1'), /Keine Berechtigung/);
  globalThis.fetch = async () => { throw new Error('Netzwerkfehler'); };
  await rejects(createWorkspaceEvent({ id: 'EVT-1234', category: 'Clubshows' }, 'owner-1'), /Netzwerkfehler/);
});

test('rejects invalid or oversized IDs before saving', async () => {
  globalThis.fetch = () => {
    throw new Error('Unexpected request');
  };
  await rejects(createWorkspaceEvent({ id: 'EVT-1234567890' }, 'owner-1'), /Event-ID ist ungültig/);
  await rejects(createWorkspaceEvent({}, 'owner-1'), /Event-ID ist ungültig/);
});
