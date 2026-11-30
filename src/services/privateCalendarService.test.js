import { test } from 'node:test';
import { deepStrictEqual, rejects, strictEqual } from 'node:assert';
import { privateCalendarService } from './privateCalendarService.js';

test('sends the expected profile as a session check, not as the entry owner', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => ({
    ok: true,
    json: async () => ({ success: true, entry: { date: '2026-11-28', type: 'vacation' } }),
  }));
  await privateCalendarService.save('profile-1', '2026-11-28', 'vacation');
  const [url, options] = fetchMock.mock.calls[0].arguments;
  strictEqual(url, '/api/privateCalendar.php');
  strictEqual(options.credentials, 'same-origin');
  strictEqual(options.headers['X-Expected-Profile-Id'], 'profile-1');
  deepStrictEqual(JSON.parse(options.body), { action: 'save', date: '2026-11-28', type: 'vacation' });
});

test('loads all three kinds of private calendar entries', async (t) => {
  const calendar = {
    success: true,
    entries: [{ date: '2026-12-24', type: 'closed' }],
    events: [{ id: 'event-1', title: 'Event', event_date: '2026-12-27' }],
    freeSpots: [{ id: 1, title: 'Free Spot', spot_date: '2026-12-20' }],
  };
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => ({
    ok: true,
    json: async () => calendar,
  }));
  deepStrictEqual(await privateCalendarService.list('profile-1'), calendar);
  const [, options] = fetchMock.mock.calls[0].arguments;
  strictEqual(options.headers['X-Expected-Profile-Id'], 'profile-1');
  strictEqual(options.method, 'GET');
});

test('rejects an outdated private calendar API instead of hiding occupations', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => ({
    ok: true,
    json: async () => ({ success: true, entries: [] }),
  }));
  await rejects(privateCalendarService.list('profile-1'), /API aktualisieren/);
});

test('reports expired sessions and invalid server responses', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => ({
    ok: false,
    json: async () => ({ success: false, error: 'Bitte erneut anmelden.' }),
  }));
  await rejects(privateCalendarService.list('profile-1'), /Bitte erneut anmelden/);
  globalThis.fetch.mock.mockImplementation(async () => ({
    ok: true,
    json: async () => { throw new SyntaxError('invalid JSON'); },
  }));
  await rejects(privateCalendarService.list('profile-1'), /Ungültige Antwort/);
});
