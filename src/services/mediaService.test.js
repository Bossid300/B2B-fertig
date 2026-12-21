import { test } from 'node:test';
import { deepStrictEqual, strictEqual } from 'node:assert';
import { File } from 'node:buffer';
import { uploadEventBanner, uploadEventFlyer, uploadEventTicket, discardUnusedEventFlyer, discardUnusedEventTicket } from './mediaService.js';

test('uploads banner and flyer through their existing event media roles', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => ({
    ok: true, text: async () => JSON.stringify({ success: true, asset: { id: 'asset' } })
  }));
  const file = new File(['image'], 'image.png', { type: 'image/png' });
  await uploadEventBanner(file, 'event 1');
  await uploadEventFlyer(file, 'event 1');
  await uploadEventTicket(file, 'event 1');
  const calls = fetchMock.mock.calls.map(({ arguments: args }) => args);
  deepStrictEqual(calls.map(([url]) => url), ['/api/media.php?action=event-banner', '/api/media.php?action=event-flyer', '/api/media.php?action=event-ticket']);
  strictEqual(calls[1][1].body.get('event_id'), 'event 1');
  strictEqual(calls[1][1].body.get('file').name, 'image.png');
  strictEqual(calls[2][1].body.get('event_id'), 'event 1');
});

test('discards an unused ticket through its own media action', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => ({
    ok: true, text: async () => JSON.stringify({ success: true, in_use: false })
  }));
  await discardUnusedEventTicket('asset', 'event 1');
  const [url, options] = fetchMock.mock.calls[0].arguments;
  strictEqual(url, '/api/media.php?action=discard-event-ticket&id=asset&event_id=event%201');
  strictEqual(options.method, 'DELETE');
});

test('discards an unused flyer through the flyer-specific media action', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => ({
    ok: true, text: async () => JSON.stringify({ success: true, in_use: false })
  }));
  await discardUnusedEventFlyer('asset', 'event 1');
  const [url, options] = fetchMock.mock.calls[0].arguments;
  strictEqual(url, '/api/media.php?action=discard-event-flyer&id=asset&event_id=event%201');
  strictEqual(options.method, 'DELETE');
});
