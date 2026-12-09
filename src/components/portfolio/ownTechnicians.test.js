import { after, before, test } from 'node:test';
import { deepEqual, match, strictEqual } from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { renderToBuffer } from '@react-pdf/renderer';
import { createServer } from 'vite';
import { hasOwnTechnicians, ownTechniciansLabel } from '../../utils/ownTechnicians.js';
import { getProfilesDb, saveProfile } from '../../services/apiService.js';

let server;
let VerleiherPortfolio;
let VerleiherPortfolioDocument;
let VerleiherSheet;

before(async () => {
  globalThis.localStorage = { getItem: () => null };
  globalThis.window = { location: { href: 'http://localhost/', origin: 'http://localhost' } };
  server = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
    plugins: [{
      name: 'stub-web-pdf-link',
      enforce: 'pre',
      resolveId(source, importer) {
        if (source === './VerleiherPortfolioPdf' && importer?.endsWith('VerleiherPortfolio.jsx')) {
          return '\0test-pdf-link';
        }
      },
      load(id) {
        if (id === '\0test-pdf-link') return 'export const DownloadVerleiherPdfButton = () => null;';
      },
    }],
  });
  ({ default: VerleiherPortfolio } = await server.ssrLoadModule('/src/components/portfolio/VerleiherPortfolio.jsx'));
  ({ VerleiherPortfolioDocument } = await server.ssrLoadModule('/src/components/portfolio/VerleiherPortfolioPdf.jsx'));
  ({ default: VerleiherSheet } = await server.ssrLoadModule('/src/components/sheets/VerleiherSheet.jsx'));
});

after(async () => {
  await server?.close();
  delete globalThis.localStorage;
  delete globalThis.window;
});

test('own technicians defaults to false and respects canonical values over legacy values', () => {
  for (const [profile, expected] of [
    [{}, false],
    [{ has_own_technicians: true }, true],
    [{ has_own_technicians: false, own_technicians: true }, false],
    [{ own_technicians: 'Ja' }, true],
    [{ own_technicians: 'false' }, false],
    [{ has_own_technicians: '0' }, false],
    [{ has_own_technicians: null, own_technicians: 1 }, true],
  ]) {
    strictEqual(hasOwnTechnicians(profile), expected);
    strictEqual(ownTechniciansLabel(profile), expected ? 'Ja' : 'Nein');
  }
});

test('profile API retains the boolean through JSON save and reload', async () => {
  const originalFetch = globalThis.fetch;
  let stored = { id: 'rental', role: 'Verleiher', own_technicians: true };
  globalThis.fetch = async (url, options) => {
    if (url.endsWith('saveProfile.php')) {
      const { profile } = JSON.parse(options.body);
      stored = { ...stored, ...profile };
      return { json: async () => ({ success: true }) };
    }
    return { json: async () => ({
      success: true,
      profile: { id: 'rental', profile_json: JSON.stringify(stored) },
    }) };
  };
  try {
    for (const value of [false, true]) {
      await saveProfile({ profileId: 'rental', profile: { has_own_technicians: value } });
      const [row] = await getProfilesDb('rental');
      const profile = JSON.parse(row.profile_json);
      strictEqual(profile.has_own_technicians, value);
      strictEqual(hasOwnTechnicians(profile), value);
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

function textContent(node) {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textContent).join('');
  return textContent(node.props?.children);
}

test('web, sheet and PDF show the same value in the requested sections', async () => {
  for (const [fields, label] of [
    [{ has_own_technicians: true }, 'Ja'],
    [{ has_own_technicians: false, own_technicians: true }, 'Nein'],
    [{ own_technicians: 'ja' }, 'Ja'],
    [{}, 'Nein'],
  ]) {
    const profile = { id: 'rental', name: 'Rental', role: 'Verleiher', ...fields };
    const web = renderToStaticMarkup(React.createElement(VerleiherPortfolio, { profile }));
    match(web, new RegExp(`Eigene Techniker vorhanden</span><span class="font-medium">${label}</span>`));
    match(web, new RegExp(`Eigene Techniker vorhanden: ${label}`));
    const sheet = renderToStaticMarkup(React.createElement(VerleiherSheet, { profile }));
    match(sheet, new RegExp(`Eigene Techniker vorhanden</dt><dd class="text-slate-200">${label}</dd>`));

    const document = VerleiherPortfolioDocument({ profile });
    const pages = React.Children.toArray(document.props.children);
    match(textContent(pages[1]), new RegExp(`Eigene Techniker vorhanden${label}`));
    match(textContent(pages[2]), new RegExp(`Eigene Techniker vorhanden: ${label}`));
  }

  const pdf = await renderToBuffer(React.createElement(VerleiherPortfolioDocument, {
    profile: { id: 'rental', name: 'Rental', has_own_technicians: true },
  }));
  deepEqual(pdf.subarray(0, 5).toString(), '%PDF-');
});
