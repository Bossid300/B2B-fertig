import { test } from 'node:test';
import { deepStrictEqual, match, doesNotMatch, rejects, strictEqual, throws } from 'node:assert';
import { BANNER_FORMATS, buildGeminiFlyerPrompt, buildImagePrompt, canvasToBlob, eventTextOptions, fitImageToCanvas, imageGenerator, imageToReferenceBlob, renderBanner } from './bannerDesigner.js';

test('offers existing event data as editable text without inventing missing values', () => {
  deepStrictEqual(eventTextOptions(
    { title: 'Event', venue: 'Club' },
    { startTime: '20:30', lineup: 'Band A\nBand B' },
    '2027-03-15'
  ), [['Eventname', 'Event'], ['Datum', '15.03.2027'], ['Uhrzeit', '20:30'], ['Location', 'Club'], ['Künstler', 'Band A\nBand B']]);
  deepStrictEqual(eventTextOptions({}, {}, ''), []);
});

test('offers existing ticket prices as editable text only in ticket format', () => {
  const promo = { ticketPricing: 'paid', ticketPrice: '10', boxOfficePrice: '12' };
  deepStrictEqual(eventTextOptions({}, promo, '', 'ticket'), [['Vorverkauf', '10 €'], ['Abendkasse', '12 €']]);
  deepStrictEqual(eventTextOptions({}, promo, '', 'banner'), []);
  deepStrictEqual(eventTextOptions({}, { ticketPricing: 'free' }, '', 'ticket'), [['Eintritt', 'Eintritt frei']]);
});

test('renders in layer order and exports without selection handles', async () => {
  const calls = [];
  const ctx = {
    clearRect() {}, fillRect(...args) { calls.push(['rect', ...args]); },
    save() {}, restore() {}, drawImage(image) { calls.push(['image', image]); },
    fillText(text) { calls.push(['text', text]); }, strokeRect() { calls.push(['selection']); }
  };
  const canvas = { getContext: () => ctx, toBlob: (callback) => callback('png') };
  renderBanner(canvas, '#000000', [
    { id: 'a', type: 'text', text: 'Hallo', x: 0, y: 0, width: 100, height: 50, color: '#ffffff', fontSize: 20, fontFamily: 'Arial', opacity: 1 },
    { id: 'b', type: 'image', image: 'logo', x: 1, y: 1, width: 20, height: 20, opacity: 0.5 }
  ]);
  deepStrictEqual(calls.map((call) => call[0]), ['rect', 'text', 'image']);
  strictEqual(await canvasToBlob(canvas), 'png');
});

test('reports an export failure when the browser cannot produce an image', async () => {
  await rejects(canvasToBlob({ toBlob: (callback) => callback(null) }), /nicht exportiert/);
});

test('fills the actual canvas dimensions for every format', () => {
  for (const { width, height } of Object.values(BANNER_FORMATS)) {
    const calls = [];
    const canvas = {
      width, height,
      getContext: () => ({ clearRect: (...args) => calls.push(args), fillRect: (...args) => calls.push(args) })
    };
    renderBanner(canvas, '#000', []);
    deepStrictEqual(calls, [[0, 0, width, height], [0, 0, width, height]]);
  }
});

test('builds both prompts from present event data and user wishes only', () => {
  const background = buildImagePrompt(
    { title: 'Konzert', category: 'Rock' },
    { lineup: 'Band', startTime: '20:00' }, '2027-03-15', 'background', 'Violettes Licht'
  );
  match(background, /ohne Schrift, Zahlen oder Logos/);
  match(background, /Eventname: Konzert/);
  match(background, /Kategorie: Rock/);
  match(background, /Datum: 15\.03\.2027/);
  match(background, /Künstler: Band/);
  match(background, /Violettes Licht/);
  doesNotMatch(background, /Beschreibung:|Location:/);
  const banner = buildImagePrompt({}, {}, '', 'banner', '', true);
  match(banner, /keine Veranstaltungsarten, Künstler, Daten, Uhrzeiten, Locations, Eintrittspreise, Sponsoren/);
  match(banner, /Referenzbild als Motivgrundlage/);
  doesNotMatch(banner, /Eventname:|Datum:|Location:/);
  doesNotMatch(buildImagePrompt({ type: 'voting' }, {}, '', 'banner', ''), /Kategorie:/);
});

test('builds a Gemini flyer prompt using only public event fields and existing ticket prices', () => {
  const prompt = buildGeminiFlyerPrompt(
    { title: 'Konzert', category: 'Rock', ownerId: 'private-id', venue: 'Club' },
    { entryTime: '19:00', startTime: '20:00', city: 'Wien', lineup: 'Band',
      shortDescription: 'Mit Band', description: 'Live-Musik mit Band',
      ticketPricing: 'paid', ticketPrice: '12', boxOfficePrice: '15 €', fsk: 'Ab 16 Jahren' },
    '2027-03-15', 'Violettes Licht'
  );
  const [flyerTexts, context] = prompt.split('Verbindliche Flyertexte:\n')[1].split('\n\n');
  for (const value of ['Eventname: Konzert', 'Datum: 15.03.2027', 'Einlass: 19:00',
    'Beginn: 20:00', 'Location: Club', 'Ort: Wien', 'Künstler: Band',
    'Vorverkauf: 12 €', 'Abendkasse: 15 €', 'Altersfreigabe: Ab 16 Jahren']) {
    strictEqual(flyerTexts.includes(value), true, value);
  }
  doesNotMatch(flyerTexts, /Kategorie:|Beschreibung:/);
  match(context, /Kategorie: Rock/);
  match(context, /Kurzbeschreibung: Mit Band/);
  match(context, /Ausführliche Beschreibung: Live-Musik mit Band/);
  match(prompt, /Eventname ist die dominante Hauptüberschrift/);
  match(prompt, /Jede Information darf nur einmal erscheinen; eine vorhandene Altersfreigabe genau einmal/);
  match(prompt, /Kategorie nicht als Überschrift oder Text darstellen/);
  match(prompt, /Violettes Licht/);
  match(prompt, /Hochformat 2:3/);
  match(prompt, /ohne Bildvorlage/);
  doesNotMatch(prompt, /private-id/);
});

test('Gemini reference and missing data are handled without inventing event details', () => {
  const prompt = buildGeminiFlyerPrompt({}, { ticketPricing: 'free' }, '', '', true);
  match(prompt, /zusätzlich in Gemini hochgeladene Eventbild/);
  match(prompt, /Eintritt: Eintritt frei/);
  doesNotMatch(prompt, /- (Eventname|Datum|Ort|Künstler|Vorverkauf):/);
  match(prompt, /Erfinde keine Künstler/);
});

test('Gemini prompt does not derive artists from descriptions without a line-up', () => {
  const prompt = buildGeminiFlyerPrompt({}, {
    shortDescription: 'Mit Inferno Live',
    description: 'Ein Inferno des Schlagers mit Inferno Live.'
  }, '', '');
  const [flyerTexts, context] = prompt.split('Verbindliche Flyertexte:\n')[1].split('\n\n');
  doesNotMatch(flyerTexts, /Künstler:|Inferno/);
  match(context, /Kurzbeschreibung: Mit Inferno Live/);
  match(context, /Ausführliche Beschreibung: Ein Inferno des Schlagers mit Inferno Live\./);
  match(prompt, /leite keine Künstler aus Beschreibungen ab/);
});

test('uses the selected format in generator and Gemini prompts', () => {
  match(buildImagePrompt({}, {}, '', 'banner', '', false, 'flyer'), /Event-Flyer.*\nHochformat 2:3/);
  match(buildImagePrompt({}, {}, '', 'background', '', false, 'banner'), /Querformat 2:1/);
  const prompt = buildGeminiFlyerPrompt({ title: 'Event' }, {}, '', '', false, 'banner');
  match(prompt, /Eventbanner im Querformat 2:1/);
  match(prompt, /Verbindliche Bannertexte/);
  doesNotMatch(prompt, /Hochformat|Flyer/);
  const withFlyerInData = buildGeminiFlyerPrompt({ title: 'Flyer Fest' }, {}, '', 'Wie ein Flyer', false, 'banner');
  match(withFlyerInData, /Eventname: Flyer Fest/);
  match(withFlyerInData, /Wie ein Flyer/);
});

test('uses ticket dimensions and event data without inventing admission codes', () => {
  deepStrictEqual([BANNER_FORMATS.ticket.width, BANNER_FORMATS.ticket.height], [1584, 672]);
  const promo = { title: 'Konzert', ticketPricing: 'paid', ticketPrice: '10' };
  const prompt = buildImagePrompt({}, promo, '2027-01-16', 'banner', '', false, 'ticket');
  match(prompt, /Event-Ticketmotiv/);
  match(prompt, /Ticket-Querformat 33:14/);
  match(prompt, /Vorverkauf: 10 €/);
  match(prompt, /Keine Barcodes, QR-Codes oder Ticketnummern erzeugen/);

  const gemini = buildGeminiFlyerPrompt({}, promo, '2027-01-16', '', false, 'ticket');
  match(gemini, /Ticketmotiv im Querformat 33:14/);
  match(gemini, /Verbindliche Tickettexte/);
  match(gemini, /Vorverkauf: 10 €/);
  match(gemini, /Erzeuge keine Barcodes, QR-Codes oder Ticketnummern/);
  doesNotMatch(gemini, /Eventflyer im Hochformat/);
});

test('prepares the selected image without stretching and limits its dimensions', async (t) => {
  const calls = [];
  const canvas = {
    getContext: () => ({ fillRect() {}, drawImage: (...args) => calls.push(args) }),
    toBlob: (callback) => callback(new Blob(['png'], { type: 'image/png' }))
  };
  globalThis.document = { createElement: () => canvas };
  t.after(() => { delete globalThis.document; });
  const image = { naturalWidth: 2048, naturalHeight: 128 };
  const blob = await imageToReferenceBlob(image);
  strictEqual(blob.type, 'image/png');
  strictEqual(canvas.width, 1024);
  strictEqual(canvas.height, 256);
  deepStrictEqual(calls[0], [image, 0, 96, 1024, 64]);
  await rejects(imageToReferenceBlob({ naturalWidth: 0, naturalHeight: 100 }), /nicht verfügbar/);
});

test('fits a reference proportionally into each selected format without cropping', async (t) => {
  const calls = [];
  const canvas = {
    getContext: () => ({ fillRect() {}, drawImage: (...args) => calls.push(args) }),
    toBlob: (callback) => callback(new Blob(['png'], { type: 'image/png' }))
  };
  globalThis.document = { createElement: () => canvas };
  t.after(() => { delete globalThis.document; });
  const image = { naturalWidth: 400, naturalHeight: 400 };
  await imageToReferenceBlob(image, 'banner');
  deepStrictEqual([canvas.width, canvas.height], [1024, 512]);
  deepStrictEqual(calls[0], [image, 256, 0, 512, 512]);
  await imageToReferenceBlob(image, 'flyer');
  deepStrictEqual([canvas.width, canvas.height], [640, 960]);
  deepStrictEqual(calls[1], [image, 0, 160, 640, 640]);
  await imageToReferenceBlob(image, 'ticket');
  deepStrictEqual([canvas.width, canvas.height], [1008, 428]);
  deepStrictEqual(calls[2], [image, 290, 0, 428, 428]);
  await rejects(imageToReferenceBlob(image, 'invalid'), /Bildformat/);
});

test('fits generated images into the selected canvas without distortion or cropping', () => {
  deepStrictEqual(fitImageToCanvas({ naturalWidth: 1024, naturalHeight: 1536 }, 1024, 1536),
    { x: 0, y: 0, width: 1024, height: 1536 });
  deepStrictEqual(fitImageToCanvas({ naturalWidth: 1024, naturalHeight: 1024 }, 1200, 600),
    { x: 300, y: 0, width: 600, height: 600 });
  deepStrictEqual(fitImageToCanvas({ naturalWidth: 1536, naturalHeight: 768 }, 800, 1200),
    { x: 0, y: 400, width: 800, height: 400 });
  throws(() => fitImageToCanvas({ naturalWidth: 0, naturalHeight: 10 }, 800, 1200), /eingepasst/);
});

test('sends an optional reference as multipart without changing the existing JSON request', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => new Response(new Blob(['png'], { type: 'image/png' }), {
    status: 200, headers: { 'Content-Type': 'image/png' }
  }));
  const reference = new Blob(['reference'], { type: 'image/png' });
  await imageGenerator.generate('Test', undefined, reference);
  const options = fetchMock.mock.calls[0].arguments[1];
  strictEqual(options.body.get('prompt'), 'Test');
  strictEqual(options.body.get('reference').type, 'image/png');
  strictEqual(await options.body.get('reference').text(), 'reference');
  strictEqual(options.headers, undefined);
  await imageGenerator.generate('Test');
  strictEqual(JSON.parse(fetchMock.mock.calls[1].arguments[1].body).prompt, 'Test');
});

test('selects Meta for both flyer generation and reference edits without additional requests', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => new Response(new Blob(['png'], { type: 'image/png' }), {
    status: 200, headers: { 'Content-Type': 'image/png' }
  }));
  await imageGenerator.generate('Flyer', undefined, null, 'meta');
  deepStrictEqual(JSON.parse(fetchMock.mock.calls[0].arguments[1].body), { prompt: 'Flyer', provider: 'meta' });
  await imageGenerator.generate('Flyer mit Vorlage', undefined, new Blob(['reference'], { type: 'image/png' }), 'meta');
  const body = fetchMock.mock.calls[1].arguments[1].body;
  strictEqual(body.get('prompt'), 'Flyer mit Vorlage');
  strictEqual(body.get('provider'), 'meta');
  strictEqual(await body.get('reference').text(), 'reference');
  strictEqual(fetchMock.mock.callCount(), 2);
});

test('sends the selected format for JSON and reference requests', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => new Response(new Blob(['png'], { type: 'image/png' }), {
    status: 200, headers: { 'Content-Type': 'image/png' }
  }));
  await imageGenerator.generate('Banner', undefined, null, 'huggingface', 'banner');
  deepStrictEqual(JSON.parse(fetchMock.mock.calls[0].arguments[1].body), { prompt: 'Banner', format: 'banner' });
  await imageGenerator.generate('Flyer', undefined, new Blob(['reference'], { type: 'image/png' }), 'meta', 'flyer');
  const body = fetchMock.mock.calls[1].arguments[1].body;
  strictEqual(body.get('provider'), 'meta');
  strictEqual(body.get('format'), 'flyer');
  await imageGenerator.generate('Ticket', undefined, null, 'huggingface', 'ticket');
  deepStrictEqual(JSON.parse(fetchMock.mock.calls[2].arguments[1].body), { prompt: 'Ticket', format: 'ticket' });
  await imageGenerator.generate('Ticket mit Vorlage', undefined, new Blob(['reference'], { type: 'image/png' }), 'meta', 'ticket');
  strictEqual(fetchMock.mock.calls[3].arguments[1].body.get('format'), 'ticket');
  await rejects(imageGenerator.generate('Test', undefined, null, 'meta', 'invalid'), /Bildformat/);
  strictEqual(fetchMock.mock.callCount(), 4);
});

test('rejects invalid AI responses and sends just one generation request', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => new Response('bad', {
    status: 200, headers: { 'Content-Type': 'text/html' }
  }));
  await rejects(imageGenerator.generate('Test', undefined), /kein gültiges PNG/);
  strictEqual(fetchMock.mock.callCount(), 1);
  strictEqual(fetchMock.mock.calls[0].arguments[1].method, 'POST');
  strictEqual(JSON.parse(fetchMock.mock.calls[0].arguments[1].body).prompt, 'Test');
});

test('fails closed for unauthorized accounts and reports quota errors', async (t) => {
  t.mock.method(globalThis, 'fetch', async (_url, options) => options.method === 'POST'
    ? new Response(JSON.stringify({ error: 'Das kostenlose Kontingent ist ausgeschöpft.' }), { status: 429 })
    : new Response('', { status: 403 }));
  strictEqual(await imageGenerator.available(), false);
  await rejects(imageGenerator.generate('Test'), /Kontingent/);
});

test('reports connection failures without retrying', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('network failure'); });
  await rejects(imageGenerator.generate('Test'), /momentan nicht erreichbar/);
  strictEqual(fetchMock.mock.callCount(), 1);
});
