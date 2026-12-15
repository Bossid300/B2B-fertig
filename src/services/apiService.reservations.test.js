import { test } from 'node:test';
import { deepStrictEqual, rejects, strictEqual } from 'node:assert';
import { createEventReservation, getEventAvailability, getEventReservations, updateEventReservationStatus } from './apiService.js';

test('sends a reservation with the existing event ID', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => ({
    ok: true, status: 200, text: async () => JSON.stringify({ success: true })
  }));
  const reservation = { event_id: 'EVT-1', name: 'Max', email: 'max@example.invalid', phone: '', quantity: 2 };
  await createEventReservation(reservation);
  const [url, options] = fetchMock.mock.calls[0].arguments;
  strictEqual(url, '/api/createEventReservation.php');
  strictEqual(options.method, 'POST');
  deepStrictEqual(JSON.parse(options.body), reservation);
});

test('does not treat failed reservation requests as successful', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => ({
    ok: false, status: 400, text: async () => JSON.stringify({ success: false, error: 'Ungültige Angaben' })
  }));
  await rejects(createEventReservation({}), /Ungültige Angaben/);
});

test('updates reservation status and rejects conflicts or invalid success responses', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => ({
    ok: true, text: async () => JSON.stringify({ success: true, status: 'PAID' })
  }));
  await updateEventReservationStatus('EVT-1', 42, 'PAID', 'RESERVED');
  const [url, options] = fetchMock.mock.calls[0].arguments;
  strictEqual(url, '/api/updateEventReservationStatus.php');
  deepStrictEqual(JSON.parse(options.body), { event_id: 'EVT-1', reservation_id: '42', status: 'PAID', previous_status: 'RESERVED' });
  fetchMock.mock.mockImplementation(async () => ({
    ok: false, status: 409, text: async () => JSON.stringify({ success: false, error: 'Status geändert' })
  }));
  await rejects(updateEventReservationStatus('EVT-1', 42, 'CHECKED_IN', 'CHECKED_OUT'), /Status geändert/);
  fetchMock.mock.mockImplementation(async () => ({
    ok: true, text: async () => JSON.stringify({ success: true, status: 'PAID' })
  }));
  await rejects(updateEventReservationStatus('EVT-1', 42, 'CHECKED_IN', 'CHECKED_OUT'), /ungültigen Reservierungsstatus/);
});

test('loads owner reservations and surfaces access errors', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => ({
    ok: true, text: async () => JSON.stringify({ success: true, reservations: [{ name: 'Max', quantity: 2 }] })
  }));
  deepStrictEqual(await getEventReservations('event 1'), [{ name: 'Max', quantity: 2 }]);
  strictEqual(fetchMock.mock.calls[0].arguments[0], '/api/getEventReservations.php?event_id=event%201');
  fetchMock.mock.mockImplementation(async () => ({
    ok: false, text: async () => JSON.stringify({ success: false, error: 'Kein Zugriff' })
  }));
  await rejects(getEventReservations('event 1'), /Kein Zugriff/);
  fetchMock.mock.mockImplementation(async () => ({ ok: false, text: async () => '<html>' }));
  await rejects(getEventReservations('event 1'), /Ungültige Serverantwort/);
});

test('loads public availability and rejects invalid server responses', async (t) => {
  const availability = { capacity: 100, reservedTickets: 80, remaining: 20, status: 'Fast ausverkauft' };
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => ({
    ok: true, text: async () => JSON.stringify({ success: true, availability })
  }));
  deepStrictEqual(await getEventAvailability('event 1'), availability);
  strictEqual(fetchMock.mock.calls[0].arguments[0], '/api/getEventAvailability.php?event_id=event%201');
  fetchMock.mock.mockImplementation(async () => ({
    ok: true, text: async () => JSON.stringify({ success: true, availability: {} })
  }));
  await rejects(getEventAvailability('event 1'), /Ticketverfügbarkeit/);
});
