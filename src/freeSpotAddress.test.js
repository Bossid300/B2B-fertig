import { test } from 'node:test';
import { deepStrictEqual, rejects, strictEqual } from 'node:assert';
import { initialFreeSpotCity, resolveFreeSpotAddress } from './freeSpotAddress.js';

test('geocodes the complete new address and returns matching coordinates', async () => {
  let query;
  const result = await resolveFreeSpotAddress(
    { street: ' Hauptstraße 1 ', plz: ' 5280 ', city: ' Braunau ' },
    null,
    async (value) => { query = value; return { lat: 48.256789, lng: 13.034567 }; },
  );
  strictEqual(query, 'Hauptstraße 1, 5280 Braunau');
  deepStrictEqual(result, { street: 'Hauptstraße 1', plz: '5280', city: 'Braunau', location: 'Braunau', lat: 48.256789, lng: 13.034567 });
});

test('preserves legacy locations and coordinates when the address is unchanged', async () => {
  const legacy = { location: 'Braunau', lat: '48.1234', lng: '13.1234' };
  strictEqual(initialFreeSpotCity(legacy), 'Braunau');
  const result = await resolveFreeSpotAddress(
    { street: '', plz: '', city: 'Braunau' }, legacy,
    () => { throw new Error('Unchanged address must not be geocoded'); },
  );
  deepStrictEqual(result, { street: '', plz: '', city: 'Braunau', location: 'Braunau', lat: '48.1234', lng: '13.1234' });
});

test('replaces coordinates when an existing address changes and clears them with the address', async () => {
  const spot = { location: 'Alt', city: 'Alt', street: 'Alt 1', plz: '1234', lat: 1, lng: 2 };
  let query;
  const changed = await resolveFreeSpotAddress(
    { street: 'Neu 2', plz: '5678', city: 'Neu' }, spot,
    async (value) => { query = value; return { lat: 0, lng: 12 }; },
  );
  strictEqual(query, 'Neu 2, 5678 Neu');
  deepStrictEqual(changed, { street: 'Neu 2', plz: '5678', city: 'Neu', location: 'Neu', lat: 0, lng: 12 });
  const cleared = await resolveFreeSpotAddress(
    { street: '', plz: '', city: '' }, spot,
    () => { throw new Error('Empty address must not be geocoded'); },
  );
  deepStrictEqual(cleared, { street: '', plz: '', city: '', location: '', lat: null, lng: null });
});

test('does not save changed addresses that cannot be geocoded', async () => {
  const form = { street: 'Unbekannt 1', plz: '1234', city: 'Ort' };
  await rejects(resolveFreeSpotAddress(form, null, async () => null), /Adresse konnte nicht/);
  await rejects(resolveFreeSpotAddress(form, null, async () => { throw new Error('Netzwerkfehler'); }), /Netzwerkfehler/);
});

test('stores an explicit venue name separately from the city without re-geocoding an unchanged address', async () => {
  const spot = { location: 'Alte Location', city: 'Braunau', street: 'Hauptstraße 1', plz: '5280', lat: 1, lng: 2 };
  const result = await resolveFreeSpotAddress(
    { location: ' Neue Location ', city: 'Braunau', street: 'Hauptstraße 1', plz: '5280' },
    spot,
    () => { throw new Error('Unchanged address must not be geocoded'); },
  );
  deepStrictEqual(result, { location: 'Neue Location', city: 'Braunau', street: 'Hauptstraße 1', plz: '5280', lat: 1, lng: 2 });
  const withoutVenue = await resolveFreeSpotAddress(
    { location: '', city: 'Braunau', street: 'Hauptstraße 1', plz: '5280' }, spot,
    () => { throw new Error('Unchanged address must not be geocoded'); },
  );
  strictEqual(withoutVenue.location, 'Braunau');
});
