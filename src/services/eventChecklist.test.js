import { test } from 'node:test';
import { deepStrictEqual, rejects, strictEqual } from 'node:assert';
import { saveEventChecklist } from './apiService.js';

test('saves the checklist for the requested event', async (t) => {
  const checklist = [{ id: 'location', label: 'Location bestätigt', checked: true }];
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => ({
    ok: true,
    json: async () => ({ success: true, checklist })
  }));
  deepStrictEqual(await saveEventChecklist('EVT-1', checklist), checklist);
  const [url, options] = fetchMock.mock.calls[0].arguments;
  strictEqual(url, '/api/saveEventChecklist.php');
  deepStrictEqual(JSON.parse(options.body), { id: 'EVT-1', checklist });
});

test('reports rejected and malformed checklist saves', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => ({
    ok: false,
    json: async () => ({ success: false, error: 'Keine Berechtigung' })
  }));
  await rejects(saveEventChecklist('EVT-1', []), /Keine Berechtigung/);
  fetchMock.mock.mockImplementation(async () => ({
    ok: true,
    json: async () => ({ success: true })
  }));
  await rejects(saveEventChecklist('EVT-1', []), /nicht gespeichert/);
});
