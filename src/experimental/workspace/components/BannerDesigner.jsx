import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BANNER_FORMATS, buildGeminiFlyerPrompt, buildImagePrompt, canvasToBlob, eventTextOptions, fitImageToCanvas, imageGenerator, imageToReferenceBlob, renderBanner } from './bannerDesigner.js';
import './bannerDesigner.css';

const fileTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export default function BannerDesigner({ event, promoData, date, toolsTarget, detailsTarget, eventTextTarget, preview, busy, setBusy, onClose, onAdopt }) {
  const [elements, setElements] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [background, setBackground] = useState('#0f172a');
  const [format, setFormat] = useState('banner');
  const [error, setError] = useState('');
  const [aiAvailable, setAiAvailable] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiMode, setAiMode] = useState('background');
  const [aiProvider, setAiProvider] = useState('huggingface');
  const [aiWishes, setAiWishes] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiPreview, setAiPreview] = useState(null);
  const [referenceId, setReferenceId] = useState(null);
  const [geminiOpen, setGeminiOpen] = useState(false);
  const [geminiPrompt, setGeminiPrompt] = useState('');
  const [geminiReference, setGeminiReference] = useState(false);
  const [copyStatus, setCopyStatus] = useState('');
  const canvasRef = useRef(null);
  const drag = useRef(null);
  const aiRequest = useRef(null);
  const aiUrls = useRef(new Set());
  const selected = elements.find((element) => element.id === selectedId);
  const { width, height } = BANNER_FORMATS[format];
  const hasOutsideElements = elements.some((item) => item.x < 0 || item.y < 0 || item.x + item.width > width || item.y + item.height > height);
  const useReference = selected?.type === 'image' && referenceId === selectedId;

  useEffect(() => {
    const controller = new AbortController();
    const urls = aiUrls.current;
    imageGenerator.available(controller.signal).then(setAiAvailable).catch((availabilityError) => {
      if (availabilityError.name !== 'AbortError') console.error('KI-Freigabe konnte nicht geprüft werden.', availabilityError);
    });
    return () => {
      controller.abort();
      aiRequest.current?.abort();
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  useEffect(() => {
    renderBanner(canvasRef.current, background, elements, selectedId);
  }, [background, elements, selectedId, width, height]);

  const changeFormat = (nextFormat) => {
    setFormat(nextFormat);
    if (geminiPrompt) {
      setGeminiPrompt(buildGeminiFlyerPrompt(event, promoData, date, aiWishes, geminiReference, nextFormat));
      setCopyStatus('');
    }
  };

  const update = (patch) => setElements((current) => current.map((item) => item.id === selectedId ? { ...item, ...patch } : item));
  const addText = (text = 'Neuer Text') => {
    const item = { id: newId(), type: 'text', text, x: 80, y: 80, width: 650, height: Math.max(70, text.split('\n').length * 68), fontSize: 56, fontFamily: 'Arial', color: '#ffffff', opacity: 1 };
    setElements((current) => [...current, item]);
    setSelectedId(item.id);
  };
  const addImage = (inputEvent) => {
    const file = inputEvent.target.files?.[0];
    inputEvent.target.value = '';
    if (!file) return;
    if (!fileTypes.includes(file.type) || file.size < 1 || file.size > 25 * 1024 * 1024) {
      setError('Bitte ein JPEG-, PNG-, GIF- oder WebP-Bild mit maximal 25 MB auswählen.');
      return;
    }
    setError('');
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(500 / image.naturalWidth, 350 / image.naturalHeight, 1);
      const item = { id: newId(), type: 'image', image, x: 80, y: 80, width: Math.max(20, image.naturalWidth * scale), height: Math.max(20, image.naturalHeight * scale), opacity: 1 };
      setElements((current) => [...current, item]);
      setSelectedId(item.id);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      setError('Das Bild konnte nicht gelesen werden.');
    };
    image.src = url;
  };
  const generateImage = async () => {
    if (aiRequest.current) return;
    const controller = new AbortController();
    aiRequest.current = controller;
    setAiBusy(true);
    setError('');
    setAiPreview(null);
    let url;
    try {
      const prompt = aiProvider === 'meta'
        ? buildGeminiFlyerPrompt(event, promoData, date, aiWishes, useReference, format)
          .replace('zusätzlich in Gemini hochgeladene Eventbild', 'als @Image1 übermittelte Eventbild')
        : buildImagePrompt(event, promoData, date, aiMode, aiWishes, useReference, format);
      const reference = useReference ? await imageToReferenceBlob(selected.image, format) : null;
      if (controller.signal.aborted) return;
      const blob = await imageGenerator.generate(prompt, controller.signal, reference, aiProvider, format);
      if (controller.signal.aborted) return;
      url = URL.createObjectURL(blob);
      aiUrls.current.add(url);
      const image = new Image();
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () => reject(new Error('Das KI-Bild konnte nicht gelesen werden.'));
        image.src = url;
      });
      if (controller.signal.aborted) return;
      setAiPreview({ url, image, format });
    } catch (generationError) {
      if (url) {
        URL.revokeObjectURL(url);
        aiUrls.current.delete(url);
      }
      if (generationError.name !== 'AbortError') {
        console.error('KI-Bildgenerierung fehlgeschlagen.', generationError);
        setError(generationError.message || 'Die Bildgenerierung konnte nicht abgeschlossen werden.');
      }
    } finally {
      if (aiRequest.current === controller) aiRequest.current = null;
      if (!controller.signal.aborted) setAiBusy(false);
    }
  };
  const insertAiImage = () => {
    if (!aiPreview) return;
    const image = aiPreview.image;
    const item = { id: newId(), type: 'image', image, ...fitImageToCanvas(image, width, height), opacity: 1 };
    setElements((current) => [item, ...current]);
    setSelectedId(item.id);
  };
  const createGeminiPrompt = () => {
    setGeminiPrompt(buildGeminiFlyerPrompt(event, promoData, date, aiWishes, geminiReference, format));
    setCopyStatus('');
  };
  const copyGeminiPrompt = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Zwischenablage nicht verfügbar.');
      await navigator.clipboard.writeText(geminiPrompt);
      setCopyStatus('Prompt kopiert.');
    } catch (copyError) {
      console.error('Prompt konnte nicht kopiert werden.', copyError);
      setCopyStatus('Kopieren nicht möglich. Bitte den Prompt markieren und manuell kopieren.');
    }
  };
  const point = (pointerEvent) => {
    const rect = canvasRef.current.getBoundingClientRect();
    return { x: (pointerEvent.clientX - rect.left) * width / rect.width, y: (pointerEvent.clientY - rect.top) * height / rect.height };
  };
  const pointerDown = (pointerEvent) => {
    if (busy) return;
    const position = point(pointerEvent);
    const resizing = selected && Math.abs(position.x - selected.x - selected.width) <= 24 && Math.abs(position.y - selected.y - selected.height) <= 24;
    const item = resizing ? selected : [...elements].reverse().find((element) =>
      position.x >= element.x && position.x <= element.x + element.width && position.y >= element.y && position.y <= element.y + element.height);
    setSelectedId(item?.id || null);
    if (!item) return;
    pointerEvent.currentTarget.setPointerCapture(pointerEvent.pointerId);
    drag.current = { id: item.id, start: position, item, resizing };
  };
  const pointerMove = (pointerEvent) => {
    if (!drag.current) return;
    const { id, start, item, resizing } = drag.current;
    const position = point(pointerEvent);
    const dx = position.x - start.x;
    const dy = position.y - start.y;
    setElements((current) => current.map((element) => {
      if (element.id !== id) return element;
      if (!resizing) return { ...element, x: Math.round(item.x + dx), y: Math.round(item.y + dy) };
      const height = Math.max(20, item.height + dy);
      return {
        ...element,
        width: Math.max(20, item.width + dx),
        height,
        ...(item.type === 'text' ? { fontSize: Math.max(8, Math.min(300, item.fontSize * height / item.height)) } : {})
      };
    }));
  };
  const moveLayer = (direction) => setElements((current) => {
    const index = current.findIndex((item) => item.id === selectedId);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= current.length) return current;
    const next = [...current];
    [next[index], next[target]] = [next[target], next[index]];
    return next;
  });
  const exportImage = async (role) => {
    setBusy(true);
    setError('');
    try {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      renderBanner(canvas, background, elements);
      const blob = await canvasToBlob(canvas);
      if (role) {
        await onAdopt(new File([blob], `event${role}.png`, { type: 'image/png' }), role);
        onClose();
      } else {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = format === 'ticket' ? 'eventticket.png' : 'eventbanner.png';
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch (exportError) {
      console.error('Banner konnte nicht verarbeitet werden.', exportError);
      setError(exportError.message || 'Das Banner konnte nicht verarbeitet werden.');
    } finally {
      setBusy(false);
    }
  };
  const numberField = (label, key, min, max) => (
    <label>{label}<input type="number" min={min} max={max} value={Math.round(selected[key])}
      onChange={(e) => {
        if (e.target.value === '') return;
        const value = Number(e.target.value);
        if (Number.isFinite(value)) {
          const next = Math.max(min, Math.min(max, value));
          update(key === 'fontSize'
            ? { fontSize: next, height: Math.max(20, selected.text.split('\n').length * next * 1.2) }
            : { [key]: next });
        }
      }} /></label>
  );

  return (
    <>
      {toolsTarget && createPortal(
        <div className="banner-designer banner-designer__panel">
          <h3>Elemente</h3>
          <label className="banner-designer__upload">Bild hochladen<input type="file" accept={fileTypes.join(',')} onChange={addImage} disabled={busy} /></label>
          <label className="banner-designer__upload">Logo hinzufügen<input type="file" accept={fileTypes.join(',')} onChange={addImage} disabled={busy} /></label>
          <button type="button" onClick={() => addText()} disabled={busy}>Text hinzufügen</button>
          <label>Hintergrund <input type="color" value={background} onChange={(e) => setBackground(e.target.value)} disabled={busy} /></label>
          {aiAvailable && <>
            <button type="button" className="banner-designer__toggle" disabled={busy} onClick={() => setAiOpen((open) => !open)} aria-expanded={aiOpen}>✨ KI-Motiv erstellen</button>
            {aiOpen && <div className="banner-designer__ai">
              <label>KI-Anbieter
                <select value={aiProvider} onChange={(e) => { setAiProvider(e.target.value); setAiPreview(null); }} disabled={aiBusy}>
                  <option value="huggingface">Hugging Face (bisherig)</option>
                  <option value="meta">Meta Muse Image</option>
                </select>
              </label>
              <label>Bildformat
                <select value={format} onChange={(e) => changeFormat(e.target.value)} disabled={aiBusy || busy}>
                  <option value="banner">Banner quer (2:1)</option>
                  <option value="flyer">Flyer hoch (2:3)</option>
                  <option value="ticket">Ticket quer (33:14)</option>
                </select>
              </label>
              {aiProvider === 'huggingface' ? <label>Generierungsart
                <select value={aiMode} onChange={(e) => setAiMode(e.target.value)} disabled={aiBusy}>
                  <option value="background">Hintergrundmotiv</option>
                  <option value="banner">{format === 'flyer' ? 'Vollständiger Flyerentwurf' : format === 'ticket' ? 'Vollständiger Ticketentwurf' : 'Vollständiger Bannerentwurf'}</option>
                </select>
              </label> : <p>Meta erstellt einen vollständigen {format === 'flyer' ? 'Flyerentwurf' : format === 'ticket' ? 'Ticketentwurf' : 'Bannerentwurf'}.</p>}
              <p>KI-Texte und Eventangaben können falsch sein. Bitte prüfe den Entwurf; eingebrannte Texte sind nicht einzeln bearbeitbar.</p>
              <label className="banner-designer__reference">
                <input type="checkbox" checked={Boolean(useReference)} disabled={aiBusy || selected?.type !== 'image'} onChange={(e) => setReferenceId(e.target.checked ? selectedId : null)} />
                Ausgewähltes Bild als KI-Vorlage verwenden
              </label>
              {useReference && <p>Das Motiv wird als Vorlage berücksichtigt, aber nicht pixelgenau übernommen.</p>}
              {useReference && <p>Die Bildvorlage wird proportional in das gewählte Format eingepasst.</p>}
              <label>Eigene Gestaltungswünsche
                <textarea rows="3" maxLength="2000" value={aiWishes} onChange={(e) => setAiWishes(e.target.value)} disabled={aiBusy} placeholder="Dunkle Rockbühne mit violettem Licht, dramatische Atmosphäre." />
              </label>
              <p>Beim Generieren werden Eventinformationen, Gestaltungswünsche und gegebenenfalls das ausgewählte Bild an {aiProvider === 'meta' ? 'Meta' : 'Hugging Face'} übermittelt.{aiProvider === 'meta' && ' Die Meta-Generierung ist kostenpflichtig.'}</p>
              <button type="button" onClick={generateImage} disabled={aiBusy || busy}>{aiBusy ? 'Motiv wird erstellt …' : 'Generieren'}</button>
              {aiBusy && <p role="status">Die Generierung kann einige Minuten dauern.</p>}
              {aiPreview && <>
                <img src={aiPreview.url} alt="Vorschau des generierten KI-Motivs" />
                {aiPreview.format !== format && <p>Dieses Motiv wurde für das andere Format erstellt und wird proportional eingepasst.</p>}
                <button type="button" onClick={insertAiImage} disabled={aiBusy || busy}>In Designer einfügen</button>
              </>}
            </div>}
          </>}
          <button type="button" className="banner-designer__toggle" aria-expanded={geminiOpen} onClick={() => {
            if (!geminiOpen && !geminiPrompt) createGeminiPrompt();
            setGeminiOpen((open) => !open);
          }}>✨ Gemini-Prompt erstellen</button>
          {geminiOpen && <div className="banner-designer__ai">
            <label>Prompt-Variante
              <select value={geminiReference ? 'reference' : 'new'} onChange={(e) => {
                const hasReference = e.target.value === 'reference';
                setGeminiReference(hasReference);
                setGeminiPrompt(buildGeminiFlyerPrompt(event, promoData, date, aiWishes, hasReference, format));
                setCopyStatus('');
              }}>
                <option value="new">Ohne Bildvorlage</option>
                <option value="reference">Mit Bildvorlage</option>
              </select>
            </label>
            {geminiReference && <p>Bitte lade das gewünschte Bild zusätzlich in Gemini hoch. Es wird nicht automatisch übertragen.</p>}
            {!aiOpen && <label>Eigene Gestaltungswünsche
              <textarea rows="3" maxLength="2000" value={aiWishes} onChange={(e) => setAiWishes(e.target.value)} placeholder="Dunkle Rockbühne mit violettem Licht, dramatische Atmosphäre." />
            </label>}
            <label>Gemini-Prompt
              <textarea rows="7" readOnly value={geminiPrompt} onFocus={(e) => e.target.select()} />
            </label>
            <p>Nach Änderungen an den Gestaltungswünschen den Prompt neu erstellen.</p>
            <button type="button" onClick={copyGeminiPrompt}>Prompt kopieren</button>
            <button type="button" onClick={createGeminiPrompt}>Prompt neu erstellen</button>
            {copyStatus && <p role="status">{copyStatus}</p>}
          </div>}
        </div>,
        toolsTarget
      )}
      {eventTextTarget && createPortal(
        <>
          <span>Eventdaten einfügen:</span>
          {eventTextOptions(event, promoData, date, format).map(([label, value]) => (
            <button key={label} type="button" className="workspace-canvas__sort-btn" onClick={() => addText(value)} disabled={busy}>{label}</button>
          ))}
        </>,
        eventTextTarget
      )}
      <section className="banner-designer banner-designer__canvas-area" aria-label="Banner-Arbeitsfläche">
          {error && <p role="alert" className="banner-designer__error">{error}</p>}
          <label className="banner-designer__format">Format der Arbeitsfläche
            <select value={format} onChange={(e) => changeFormat(e.target.value)} disabled={aiBusy || busy}>
              <option value="banner">Banner quer (2:1)</option>
              <option value="flyer">Flyer hoch (2:3)</option>
              <option value="ticket">Ticket quer (33:14)</option>
            </select>
          </label>
          {hasOutsideElements && <p role="status">Einige Elemente liegen teilweise außerhalb der Arbeitsfläche. Ihre Positionen bleiben unverändert.</p>}
          <p>Element auswählen und verschieben. Am Eckpunkt die Größe ändern.</p>
          <canvas ref={canvasRef} width={width} height={height} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} aria-label={format === 'ticket' ? 'Ticket-Vorschau' : 'Banner-Vorschau'} />
          <div className="banner-designer__actions">
            <button type="button" onClick={() => exportImage(null)} disabled={busy}>Als PNG exportieren</button>
            {format !== 'ticket' && <>
              <button type="button" onClick={() => exportImage('banner')} disabled={busy} className="banner-designer__primary">{busy ? 'Bitte warten …' : 'Als Eventbanner übernehmen'}</button>
              <button type="button" onClick={() => exportImage('flyer')} disabled={busy} className="banner-designer__primary">{busy ? 'Bitte warten …' : 'Als Eventflyer übernehmen'}</button>
            </>}
            {format === 'ticket' && <button type="button" onClick={() => exportImage('ticket')} disabled={busy} className="banner-designer__primary">{busy ? 'Bitte warten …' : 'Als Vorverkaufsticket übernehmen'}</button>}
          </div>
          {format === 'ticket' && <p>Dieses Ticketmotiv ist eine Gestaltungsvorlage ohne gültigen Einlasscode und wird nicht automatisch gespeichert.</p>}
          {format === 'flyer' && <p>Eventbanner werden an manchen Stellen zugeschnitten dargestellt. Für Bannerflächen eignet sich das Querformat.</p>}
      </section>
      {detailsTarget && createPortal(selected ? (
        <div className="banner-designer banner-designer__panel">
          <h3>Eigenschaften</h3>
          <fieldset disabled={busy}>
              {selected.type === 'text' && <>
                <label>Text<textarea rows="4" value={selected.text} onChange={(e) => update({ text: e.target.value, height: Math.max(20, e.target.value.split('\n').length * selected.fontSize * 1.2) })} /></label>
                <label>Schriftart<select value={selected.fontFamily} onChange={(e) => update({ fontFamily: e.target.value })}><option>Arial</option><option>Georgia</option><option>Verdana</option><option>Tahoma</option><option>Courier New</option></select></label>
                {numberField('Schriftgröße', 'fontSize', 8, 300)}
                <label>Farbe <input type="color" value={selected.color} onChange={(e) => update({ color: e.target.value })} /></label>
              </>}
              {numberField('Position X', 'x', -width, width)}
              {numberField('Position Y', 'y', -height, height)}
              {numberField('Breite', 'width', 20, width * 2)}
              {numberField('Höhe', 'height', 20, height * 2)}
              <label>Deckkraft: {Math.round(selected.opacity * 100)} %<input type="range" min="0" max="100" value={selected.opacity * 100} onChange={(e) => update({ opacity: Number(e.target.value) / 100 })} /></label>
              <div className="banner-designer__actions"><button type="button" onClick={() => moveLayer(-1)}>Eine Ebene zurück</button><button type="button" onClick={() => moveLayer(1)}>Eine Ebene vor</button></div>
              <button type="button" onClick={() => { setElements((current) => current.filter((item) => item.id !== selectedId)); setSelectedId(null); }}>Element entfernen</button>
          </fieldset>
        </div>
      ) : preview, detailsTarget)}
    </>
  );
}
