import { after, before, test } from 'node:test';
import { deepStrictEqual, rejects, strictEqual } from 'node:assert/strict';

let geocodeAddress;
const originalWindow = globalThis.window;
const originalFetch = globalThis.fetch;

before(async () => {
  globalThis.window = { location: { hostname: 'example.test' } };
  ({ geocodeAddress } = await import('./geoService.js'));
});

after(() => {
  globalThis.window = originalWindow;
  globalThis.fetch = originalFetch;
});

function success(lat, lng) {
  return {
    status: 200,
    json: async () => ({ results: [{ geometry: { location: { lat, lng } } }] }),
  };
}

test('shares concurrent identical requests but does not cache completed results', async () => {
  let calls = 0;
  let resolveFetch;
  globalThis.fetch = () => {
    calls += 1;
    return new Promise(resolve => { resolveFetch = resolve; });
  };

  const first = geocodeAddress(' Braunau ');
  const second = geocodeAddress('braunau');
  strictEqual(first, second);
  strictEqual(calls, 1);
  resolveFetch(success(1, 2));
  deepStrictEqual(await first, { lat: 1, lng: 2 });
  deepStrictEqual(await second, { lat: 1, lng: 2 });

  const third = geocodeAddress('Braunau');
  strictEqual(calls, 2);
  resolveFetch(success(3, 4));
  deepStrictEqual(await third, { lat: 3, lng: 4 });
});

test('reports rate limits and unavailability without retrying or retaining failures', async () => {
  for (const status of [429, 503]) {
    let calls = 0;
    globalThis.fetch = async () => {
      calls += 1;
      return { status };
    };

    await rejects(geocodeAddress('Wien'), error => error.status === status);
    strictEqual(calls, 1);
    await rejects(geocodeAddress('Wien'), error => error.status === status);
    strictEqual(calls, 2);
  }
});

test('shares a pending failure and permits a later request', async () => {
  let calls = 0;
  let resolveFetch;
  globalThis.fetch = () => {
    calls += 1;
    return new Promise(resolve => { resolveFetch = resolve; });
  };

  const first = geocodeAddress('Linz');
  const second = geocodeAddress('linz');
  resolveFetch({ status: 429 });
  const results = await Promise.allSettled([first, second]);
  strictEqual(calls, 1);
  strictEqual(results.every(result => result.status === 'rejected' && result.reason.status === 429), true);

  const retry = geocodeAddress('Linz');
  strictEqual(calls, 2);
  resolveFetch(success(1, 2));
  deepStrictEqual(await retry, { lat: 1, lng: 2 });
});

test('does not cache no-result responses', async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return { status: 200, json: async () => ({ results: [] }) };
  };
  strictEqual(await geocodeAddress('Unbekannt'), null);
  strictEqual(await geocodeAddress('Unbekannt'), null);
  strictEqual(calls, 2);
});
