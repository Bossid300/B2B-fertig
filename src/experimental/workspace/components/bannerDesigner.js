import { formatTicketPrice, getTicketPriceRows } from '../../../utils/ticketPrices.js';

export const BANNER_WIDTH = 1200;
export const BANNER_HEIGHT = 600;
export const BANNER_FORMATS = {
  banner: { width: BANNER_WIDTH, height: BANNER_HEIGHT, referenceWidth: 1024, referenceHeight: 512 },
  flyer: { width: 1024, height: 1536, referenceWidth: 640, referenceHeight: 960 },
  ticket: { width: 1584, height: 672, referenceWidth: 1008, referenceHeight: 428 }
};

export const imageGenerator = {
  async available(signal) {
    const response = await fetch('/api/generateBannerImage.php', { credentials: 'same-origin', cache: 'no-store', signal });
    if (response.status === 401 || response.status === 403) return false;
    if (!response.ok) throw new Error('Die KI-Freigabe konnte nicht geprüft werden.');
    const data = await response.json();
    return data.available === true;
  },
  async generate(prompt, signal, reference = null, provider = 'huggingface', format) {
    if (format !== undefined && !Object.hasOwn(BANNER_FORMATS, format)) throw new Error('Ungültiges Bildformat.');
    let response;
    let body;
    let headers;
    if (reference) {
      body = new FormData();
      body.append('prompt', prompt);
      body.append('reference', reference, 'reference.png');
      if (provider !== 'huggingface') body.append('provider', provider);
      if (format !== undefined) body.append('format', format);
    } else {
      body = JSON.stringify({
        prompt,
        ...(provider !== 'huggingface' ? { provider } : {}),
        ...(format !== undefined ? { format } : {})
      });
      headers = { 'Content-Type': 'application/json' };
    }
    try {
      response = await fetch('/api/generateBannerImage.php', {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        body,
        signal
      });
    } catch (error) {
      if (error.name === 'AbortError') throw error;
      throw new Error('Der KI-Dienst ist momentan nicht erreichbar.', { cause: error });
    }
    if (!response.ok) {
      const data = await response.json().catch(() => null);
      throw new Error(data?.error || 'Die Bildgenerierung konnte nicht abgeschlossen werden.');
    }
    if (response.headers.get('content-type')?.split(';')[0].trim() !== 'image/png') {
      throw new Error('Der KI-Dienst hat kein gültiges PNG-Bild zurückgegeben.');
    }
    const blob = await response.blob();
    if (!blob.size || blob.size > 10 * 1024 * 1024) throw new Error('Das KI-Bild ist leer oder zu groß.');
    return blob;
  }
};

export function buildImagePrompt(event, promoData, date, mode, wishes, hasReference = false, format) {
  if (!['background', 'banner'].includes(mode)) throw new Error('Ungültige Generierungsart.');
  if (format !== undefined && !Object.hasOwn(BANNER_FORMATS, format)) throw new Error('Ungültiges Bildformat.');
  const details = [
    ['Eventname', promoData.title || event.title || event.name],
    ['Kategorie', promoData.category || event.category],
    ['Beschreibung', promoData.description || event.description],
    ...eventTextOptions(event, promoData, date, format).filter(([label]) => label !== 'Eventname')
  ].filter(([, value]) => typeof value === 'string' && value.trim())
    .map(([label, value]) => `${label}: ${value.trim()}`);
  const imageKind = format === 'ticket' ? 'ein professionelles Event-Ticketmotiv' : `einen professionellen Event-${format === 'flyer' ? 'Flyer' : 'Werbebanner'}`;
  const instruction = mode === 'background'
    ? 'Erstelle ein professionelles Event-Hintergrundmotiv ohne Schrift, Zahlen oder Logos.'
    : `Erstelle ${imageKind}. Stelle vorhandenen Eventnamen, Datum und Location möglichst korrekt dar.`;
  const accuracy = 'Verwende ausschließlich ausdrücklich angegebene Eventinformationen. Erfinde keine Veranstaltungsarten, Künstler, Daten, Uhrzeiten, Locations, Eintrittspreise, Sponsoren oder sonstige Veranstaltungsdetails. Fehlende Angaben weglassen; Gestaltungswünsche nicht als zusätzliche Fakten ausgeben.';
  const referenceInstruction = hasReference
    ? 'Nutze das Referenzbild als Motivgrundlage und berücksichtige darauf die Gestaltungswünsche und vorhandenen Eventinformationen.'
    : '';
  const formatInstruction = format === 'flyer' ? 'Hochformat 2:3.' : format === 'banner' ? 'Querformat 2:1.' : format === 'ticket' ? 'Ticket-Querformat 33:14.' : '';
  const ticketInstruction = format === 'ticket' ? 'Keine Barcodes, QR-Codes oder Ticketnummern erzeugen. Lasse dafür bei Bedarf Platz.' : '';
  const prompt = [instruction, formatInstruction, ticketInstruction, accuracy, referenceInstruction, ...details, wishes.trim() && `Eigene Gestaltungswünsche: ${wishes.trim()}`].filter(Boolean).join('\n');
  if (prompt.length > 12000) throw new Error('Die Eventinformationen und Gestaltungswünsche sind für die KI-Anfrage zu lang.');
  return prompt;
}

export async function imageToReferenceBlob(image, format) {
  if (!image?.naturalWidth || !image?.naturalHeight) throw new Error('Das ausgewählte Bild ist nicht verfügbar.');
  if (format !== undefined && !Object.hasOwn(BANNER_FORMATS, format)) throw new Error('Ungültiges Bildformat.');
  const target = format === undefined ? null : BANNER_FORMATS[format];
  const scale = target
    ? Math.min(target.referenceWidth / image.naturalWidth, target.referenceHeight / image.naturalHeight)
    : Math.min(1, 1024 / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = target ? target.referenceWidth : Math.max(256, width);
  canvas.height = target ? target.referenceHeight : Math.max(256, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Das Referenzbild konnte nicht vorbereitet werden.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
  const blob = await canvasToBlob(canvas);
  if (blob.size > 5 * 1024 * 1024) throw new Error('Das Referenzbild ist zu groß.');
  return blob;
}

export function fitImageToCanvas(image, width, height) {
  if (!image?.naturalWidth || !image?.naturalHeight || width <= 0 || height <= 0) {
    throw new Error('Das Bild konnte nicht in die Arbeitsfläche eingepasst werden.');
  }
  const scale = Math.min(width / image.naturalWidth, height / image.naturalHeight);
  const imageWidth = image.naturalWidth * scale;
  const imageHeight = image.naturalHeight * scale;
  return { x: (width - imageWidth) / 2, y: (height - imageHeight) / 2, width: imageWidth, height: imageHeight };
}

export function eventTextOptions(event, promoData, date, format) {
  return [
    ['Eventname', promoData.title || event.title || event.name],
    ['Datum', /^\d{4}-\d{2}-\d{2}$/.test(date || '') ? date.split('-').reverse().join('.') : date],
    ['Uhrzeit', promoData.startTime || event.startTime],
    ['Location', [promoData.venueName || event.venueName || event.venue, promoData.city].filter(Boolean).join(', ')],
    ['Künstler', promoData.lineup || event.lineup],
    ...(format === 'ticket'
      ? getTicketPriceRows({ ...event, promotionData: promoData }).map(({ label, value }) => [label, formatTicketPrice(value)])
      : [])
  ].filter(([, value]) => typeof value === 'string' && value.trim());
}

export function buildGeminiFlyerPrompt(event, promoData, date, wishes, hasReference = false, format = 'flyer') {
  if (!Object.hasOwn(BANNER_FORMATS, format)) throw new Error('Ungültiges Bildformat.');
  const isBanner = format === 'banner';
  const isTicket = format === 'ticket';
  const textKind = isBanner ? 'Banner' : isTicket ? 'Ticket' : 'Flyer';
  const formattedDate = /^\d{4}-\d{2}-\d{2}$/.test(date || '') ? date.split('-').reverse().join('.') : date;
  const prices = getTicketPriceRows({ ...event, promotionData: promoData });
  const details = [
    ['Eventname', promoData.title || event.title || event.name],
    ['Datum', formattedDate],
    ['Einlass', promoData.entryTime || event.entryTime],
    ['Beginn', promoData.startTime || event.startTime],
    ['Location', promoData.venueName || event.venueName || event.venue],
    ['Ort', promoData.city || event.city],
    ['Künstler', promoData.lineup || event.lineup],
    ...prices.map(({ label, value }) => [label, formatTicketPrice(value)]),
    ['Altersfreigabe', promoData.fsk || event.fsk]
  ].filter(([, value]) => typeof value === 'string' && value.trim())
    .map(([label, value]) => `- ${label}: ${value.trim()}`);
  const context = [
    ['Kategorie', promoData.category || event.category],
    ['Kurzbeschreibung', promoData.shortDescription || event.shortDescription],
    ['Ausführliche Beschreibung', promoData.description || event.description]
  ].filter(([, value]) => typeof value === 'string' && value.trim())
    .map(([label, value]) => `- ${label}: ${value.trim()}`);

  return [
    isTicket
      ? 'Erstelle ein vollständiges, professionelles Ticketmotiv im Querformat 33:14.'
      : isBanner
      ? 'Erstelle einen vollständigen, professionellen Eventbanner im Querformat 2:1.'
      : 'Erstelle einen vollständigen, professionellen Eventflyer im Hochformat 2:3.',
    hasReference
      ? 'Nutze das zusätzlich in Gemini hochgeladene Eventbild als visuelle Referenz. Berücksichtige sein Motiv, ohne eine pixelgenaue Übernahme vorauszusetzen.'
      : isTicket ? 'Gestalte das Ticket vollständig neu, ohne Bildvorlage.' : `Gestalte den ${textKind} vollständig neu, ohne Bildvorlage.`,
    `Verbindliche ${textKind}texte:\n${details.length ? details.join('\n') : '- Keine Angaben vorhanden.'}`,
    `Hintergrundinformationen ausschließlich für den Gestaltungsstil, nicht als ${textKind}text:\n${context.length ? context.join('\n') : '- Keine Angaben vorhanden.'}`,
    'Gestaltungsstil und Farbkonzept: Entwickle eine hochwertige, stimmige Bildsprache und Farbpalette passend zu vorhandener Kategorie und Beschreibung. Fehlen diese, wähle einen neutralen Stil.',
    'Bildkomposition: Schaffe einen klaren visuellen Blickfang, eine ausgewogene Anordnung und ausreichend Freiraum für die Informationen.',
    isTicket && 'Gestalte einen erkennbaren Ticketabschnitt und lasse bei Bedarf Platz für einen späteren Code. Erzeuge keine Barcodes, QR-Codes oder Ticketnummern.',
    'Typografie und Anordnung: Verwende gut lesbare, hochwertige Schriften und klare Kontraste. Der vorhandene Eventname ist die dominante Hauptüberschrift. Ordne vorhandene Angaben zu Künstlern, Datum, Einlass, Beginn, Location, Ort und Eintrittspreisen übersichtlich an.',
    wishes.trim() && `Eigene Gestaltungswünsche:\n${wishes.trim()}`,
    `Verwende ausschließlich die ausdrücklich aufgelisteten ${textKind}texte. Jede Information darf nur einmal erscheinen; eine vorhandene Altersfreigabe genau einmal, ohne zusätzliche Varianten oder Bezeichnungen. Die Feldbezeichnungen dienen nur der Zuordnung und sind nicht automatisch ${textKind}text. Keine zusätzlichen Überschriften, Werbeslogans oder Beschreibungstexte; insbesondere die Kategorie nicht als Überschrift oder Text darstellen. Verwende als Künstler ausschließlich die ausdrücklich im Line-up genannten Namen und leite keine Künstler aus Beschreibungen ab. Lasse fehlende Angaben weg. Erfinde keine Künstler, Sponsoren, Veranstaltungsarten, Eintrittspreise, Daten, Uhrzeiten, Orte, Logos oder sonstige Veranstaltungsdetails. Leite aus Gestaltungswünschen keine zusätzlichen Fakten oder ${textKind}texte ab.`
  ].filter(Boolean).join('\n\n');
}

export function renderBanner(canvas, background, elements, selectedId = null) {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Die Bannerfläche ist nicht verfügbar.');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (const element of elements) {
    ctx.save();
    ctx.globalAlpha = element.opacity;
    if (element.type === 'image') {
      ctx.drawImage(element.image, element.x, element.y, element.width, element.height);
    } else {
      ctx.fillStyle = element.color;
      ctx.font = `${element.fontSize}px ${element.fontFamily}`;
      ctx.textBaseline = 'top';
      element.text.split('\n').forEach((line, index) => {
        ctx.fillText(line, element.x, element.y + index * element.fontSize * 1.2, element.width);
      });
    }
    ctx.restore();
  }
  const selected = elements.find((element) => element.id === selectedId);
  if (selected) {
    ctx.save();
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 3;
    ctx.strokeRect(selected.x, selected.y, selected.width, selected.height);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(selected.x + selected.width - 12, selected.y + selected.height - 12, 24, 24);
    ctx.restore();
  }
}

export function canvasToBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Das Banner konnte nicht exportiert werden.')), 'image/png');
  });
}
