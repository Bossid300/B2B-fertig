import EventCard from '../../../components/cards/EventCard.jsx';
import { createPortal } from 'react-dom';
import { useState } from 'react';
import { getTicketPriceRows, getTicketPricing } from '../../../utils/ticketPrices.js';
import { AmenitySelector } from '../../../components/AmenityTags.jsx';
import EventPromotionView from '../../../components/EventPromotionView.jsx';
import EventImageActions from '../../../components/EventImageActions.jsx';
import BannerDesigner from '../components/BannerDesigner.jsx';

const BANNER_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
const MAX_BANNER_SIZE = 25 * 1024 * 1024;
const CHECK_SECTIONS = [
  { id: 'basics', label: '01 // Basisdaten & Zeitplan' },
  { id: 'venue', label: '02 // Veranstaltungsort' },
  { id: 'tickets', label: '03 // Tickets & Eventstatus' },
  { id: 'description', label: '04 // Beschreibungen & Line-Up' },
  { id: 'images', label: '05 // Banner, Flyer, Ticket' }
];

function hasValue(value) {
  return value != null && String(value).trim() !== '';
}

function PromotionSection({ title, color, open, onToggle, missingRequired, children }) {
  return (
    <details className="workspace-promotion__section bg-slate-900/70 border border-slate-800 rounded-2xl" open={open}>
      <summary className="workspace-promotion__section-toggle" onClick={(event) => {
        event.preventDefault();
        onToggle();
      }}>
        <h3 className={`text-sm font-mono uppercase tracking-widest font-bold ${color}`}>{title}</h3>
        {missingRequired && <span className="workspace-promotion__section-missing">Pflichtfelder fehlen</span>}
        <span className="workspace-promotion__section-indicator" aria-hidden="true">{open ? '−' : '+'}</span>
      </summary>
      <div className="workspace-promotion__section-content space-y-4">{children}</div>
    </details>
  );
}

export default function PromotionTab({
  activeEvent,
  promoData,
  setPromoData,
  isOwner,
  canEdit = isOwner,
  promotionRestriction = '',
  saveError,
  ticketStatus,
  isVoting,
  promotionDate,
  promotionDateValid,
  onPromotionDateChange,
  distanceLocation,
  checkTarget,
  previewTarget,
  onImageUrlChange,
  onAdoptImage
}) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [designerOpen, setDesignerOpen] = useState(false);
  const [designerBusy, setDesignerBusy] = useState(false);
  const [eventTextTarget, setEventTextTarget] = useState(null);
  const [openSection, setOpenSection] = useState('basics');
  const showDesigner = designerOpen && canEdit;

  const [selectedPromoEvent, setSelectedPromoEvent] = useState(null);

  const location = [
    promoData.venueName,
    promoData.street,
    [promoData.zip, promoData.city].filter(hasValue).join(' ')
  ].filter(hasValue).join(', ');

  const title = promoData.title || activeEvent.title;
  const category = promoData.category || activeEvent.category || activeEvent.type || activeEvent.event_type;
  const description = promoData.description || activeEvent.description;
  const banner = promoData.promoImage || activeEvent.slide1_url;
  const ticketPricing = getTicketPricing(promoData);

  const checks = [
    { label: 'Eventtitel', complete: hasValue(title), required: true, section: 'basics' },
    { label: 'Kategorie', complete: hasValue(category), required: true, section: 'basics' },
    { label: 'Datum', complete: promotionDateValid, required: true, section: 'basics' },
    { label: 'Ort', complete: hasValue(promoData.venueName) || hasValue(promoData.city), required: true, section: 'venue' },
    { label: 'Ticketpreis', complete: getTicketPriceRows({ promotionData: promoData }).length > 0, section: 'tickets' },
    { label: 'FSK', complete: hasValue(promoData.fsk), section: 'tickets' },
    { label: 'Ticketlink', complete: hasValue(promoData.ticketLink), section: 'tickets' },
    { label: 'Beschreibung', complete: hasValue(description), required: true, section: 'description' },
    { label: 'Line-Up', complete: hasValue(promoData.lineup), section: 'description' },
    { label: 'Bannerbild', complete: hasValue(banner), required: true, section: 'images' }
  ];

  const requiredComplete = checks.every((check) => !check.required || check.complete);
  const hasMissingRequired = (section) => checks.some((check) => check.section === section && check.required && !check.complete);
  const toggleSection = (section) => setOpenSection((current) => current === section ? null : section);

  const update = (field) => (event) => {
    setPromoData((current) => ({ ...current, [field]: event.target.value }));
  };
  const updatePrice = (field) => (event) => {
    setPromoData((current) => ({ ...current, ticketPricing: 'paid', [field]: event.target.value }));
  };

  const handleImageUpload = async (event, role) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setUploadError('');
    if ((file.type && !BANNER_TYPES.includes(file.type)) || file.size < 1 || file.size > MAX_BANNER_SIZE) {
      setUploadError('Bitte ein Bild im Format JPEG, PNG, GIF oder WebP mit maximal 25 MB auswählen.');
      return;
    }

    setUploading(true);
    try {
      await onAdoptImage(file, role);
    } catch (error) {
      console.error('Eventbild konnte nicht hochgeladen werden.', error);
      setUploadError(error.message || 'Das Eventbild konnte nicht hochgeladen werden.');
    } finally {
      setUploading(false);
    }
  };


  const cardEvent = {
    ...activeEvent,
    promotionData: promoData,
    date: promotionDateValid ? promotionDate : '',
    event_date: promotionDateValid ? promotionDate : '',
    title,
    category,
    shortDescription: promoData.shortDescription,
    description,
    slide1_url: banner,
    entryTime: promoData.entryTime,
    startTime: promoData.startTime,
    endTime: promoData.endTime, // <-- NEU hinzugefügt
    ticketPrice: promoData.ticketPrice,
    ticketStatus,
    fsk: promoData.fsk,
    lineup: promoData.lineup,
    amenities: promoData.amenities,
    city: location
  };

  const labelClass = 'flex flex-col gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300';
  const inputClass = 'w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20 transition-all';
  const selectClass = 'w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20 transition-all cursor-pointer';
  const textareaClass = 'w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20 transition-all';

  const preview = (
    <section className="workspace-promotion__panel workspace-promotion__preview" aria-labelledby="promotion-preview-heading">
      <h2 id="promotion-preview-heading">Live-Vorschau</h2>
      <EventCard
        event={cardEvent}
        distanceLocation={distanceLocation}
        onViewEvent={setSelectedPromoEvent}
      />
      <EventImageActions
        banner={banner}
        flyer={promoData.flyerImage}
        ticket={promoData.ticketImage}
        className="workspace-promotion__image-actions"
        buttonClassName="workspace-promotion__image-button"
      />
      <div className="workspace-promotion__status">
        <strong>Status</strong>
        <span>🟡 In Planung</span>
      </div>
      <button type="button" className="workspace-promotion__publish" disabled>
        Veröffentlichen
      </button>
      <p>Status ist ein Platzhalter; die Sichtbarkeit bleibt unverändert.</p>
      <p>{requiredComplete
        ? 'Veröffentlichen ist noch nicht verfügbar.'
        : 'Pflichtfelder ergänzen. Veröffentlichen ist noch nicht verfügbar.'}</p>
    </section>
  );

  return (
    <>
      {checkTarget && !showDesigner && createPortal(
        <section className="workspace-promotion__panel" aria-labelledby="promotion-check-heading">
          <h2 id="promotion-check-heading">Promotion-Prüfung</h2>
          <p>Pflichtfelder sind mit * gekennzeichnet.</p>
          <div className="workspace-promotion__check-groups">
            {CHECK_SECTIONS.map((section) => (
              <section className="workspace-promotion__check-group" key={section.id} aria-label={section.label}>
                <h3>{section.label}</h3>
                <ul className="workspace-promotion__checks">
                  {checks.filter((check) => check.section === section.id).map((check) => (
                    <li key={check.label} className={check.complete ? 'is-complete' : check.required ? 'is-missing' : 'is-optional'}>
                      <span aria-hidden="true">{check.complete ? '✓' : check.required ? '✕' : '–'}</span>
                      <span>{check.label}{check.required ? ' *' : ''}</span>
                      <span className="workspace-promotion__sr-only">{check.complete ? ' vorhanden' : ' fehlt'}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </section>,
        checkTarget
      )}

      <div className="workspace-canvas__toolbar workspace-promotion__toolbar" role="toolbar" aria-label="Promotion-Aktionen">
        <button
          type="button"
          className="workspace-canvas__sort-btn"
          onClick={() => setDesignerOpen((open) => !open)}
          disabled={!canEdit || uploading || designerBusy}
          aria-pressed={showDesigner}
        >
          {showDesigner ? 'Zurück zur Promotion' : 'Banner gestalten'}
        </button>
        <button type="button" className="workspace-canvas__sort-btn" disabled>
          Event generieren (in Planung)
        </button>
        {showDesigner && <div ref={setEventTextTarget} className="banner-designer__event-actions" role="group" aria-label="Eventdaten einfügen" />}
      </div>

      <section className="workspace-promotion__panel workspace-promotion__editor space-y-6 text-slate-200" aria-labelledby="promotion-editor-heading" hidden={showDesigner}>
        <div className="border-slate-800 pb-4">
          {!isOwner && (
            <p className="text-sm text-amber-400 mt-1">
              Nur der Veranstalter kann die Promotion bearbeiten.
            </p>
          )}
          {isOwner && promotionRestriction && (
            <p className="text-sm text-amber-400 mt-1" role="status">{promotionRestriction}</p>
          )}
          {saveError && (
            <p className="workspace-promotion__error mt-2 text-sm text-rose-400" role="alert">
              {saveError}
            </p>
          )}
        </div>

        <fieldset disabled={!canEdit} className="workspace-promotion__sections disabled:opacity-75">
          {/* 1. BASISDATEN & ZEITPLAN */}
          <PromotionSection title="01 // Basisdaten & Zeitplan" color="text-cyan-400" open={openSection === 'basics'} onToggle={() => toggleSection('basics')} missingRequired={hasMissingRequired('basics')}>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <label className={`${labelClass} md:col-span-8`}>
                <span>Eventtitel *</span>
                <input
                  type="text"
                  value={promoData.title ?? ''}
                  onChange={update('title')}
                  className={`${inputClass} text-base font-medium`}
                />
              </label>

              <label className={`${labelClass} md:col-span-4`}>
                <span>Kategorie *</span>
                <input
                  type="text"
                  value={promoData.category ?? ''}
                  onChange={update('category')}
                  className={inputClass}
                />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className={labelClass}>
                <span>Datum (TT.MM.JJJJ) *</span>
                <input
                  type="date"
                  lang="de-DE"
                  min="1000-01-01"
                  max="9999-12-31"
                  value={promotionDate}
                  onChange={(event) => onPromotionDateChange(event.target.value)}
                  required
                  className={`${inputClass} font-mono scheme-dark`}
                />
                {promotionDateValid && (
                  <span className="workspace-promotion__date-hint text-xs font-mono normal-case tracking-normal text-emerald-400">
                    Ausgewählt: {promotionDate.split('-').reverse().join('.')}
                  </span>
                )}
                {!promotionDateValid && (
                  <span className="workspace-promotion__error text-xs normal-case tracking-normal text-rose-400">
                    Bitte ein gültiges Datum auswählen.
                  </span>
                )}
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <label className={labelClass}>
                <span>Einlass</span>
                <input
                  type="time"
                  lang="de-DE"
                  value={promoData.entryTime ?? ''}
                  onChange={update('entryTime')}
                  className={`${inputClass} font-mono scheme-dark`}
                />
              </label>

              <label className={labelClass}>
                <span>Beginn</span>
                <input
                  type="time"
                  lang="de-DE"
                  value={promoData.startTime ?? ''}
                  onChange={update('startTime')}
                  className={`${inputClass} font-mono scheme-dark`}
                />
              </label>

              <label className={labelClass}>
                <span>Ende (ca.)</span>
                <input
                  type="time"
                  lang="de-DE"
                  value={promoData.endTime ?? ''}
                  onChange={update('endTime')}
                  className={`${inputClass} font-mono scheme-dark`}
                />
              </label>
            </div>
          </PromotionSection>

          {/* 2. LOCATION */}
          <PromotionSection title="02 // Veranstaltungsort" color="text-purple-400" open={openSection === 'venue'} onToggle={() => toggleSection('venue')} missingRequired={hasMissingRequired('venue')}>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <label className={`${labelClass} md:col-span-12`}>
                <span>Locationname</span>
                <input
                  type="text"
                  value={promoData.venueName ?? ''}
                  onChange={update('venueName')}
                  className={inputClass}
                />
              </label>

              <label className={`${labelClass} md:col-span-6`}>
                <span>Adresse</span>
                <input
                  type="text"
                  value={promoData.street ?? ''}
                  onChange={update('street')}
                  className={inputClass}
                />
              </label>

              <label className={`${labelClass} md:col-span-2`}>
                <span>PLZ</span>
                <input
                  type="text"
                  value={promoData.zip ?? ''}
                  onChange={update('zip')}
                  className={`${inputClass} font-mono`}
                />
              </label>

              <label className={`${labelClass} md:col-span-4`}>
                <span>Ort</span>
                <input
                  type="text"
                  value={promoData.city ?? ''}
                  onChange={update('city')}
                  className={inputClass}
                />
              </label>
            </div>
          </PromotionSection>

          {/* 3. TICKETS & STATUS */}
          <PromotionSection title="03 // Tickets & Eventstatus" color="text-emerald-400" open={openSection === 'tickets'} onToggle={() => toggleSection('tickets')}>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <label className={labelClass}>
                <span>Eintritt</span>
                <select value={ticketPricing} onChange={update('ticketPricing')} className={selectClass}>
                  <option value="paid">Ticketpreise</option>
                  <option value="free">Eintritt frei</option>
                  <option value="donation">Freiwillige Spende</option>
                </select>
              </label>

              <label className={labelClass}>
                <span>Eventstatus</span>
                {isVoting ? (
                  <select value={promoData.ticketStatus ?? ''} onChange={update('ticketStatus')} className={selectClass}>
                    <option value="">Bitte wählen</option>
                    <option value="Verfügbar">Verfügbar</option>
                    <option value="Fast ausverkauft">Fast ausverkauft</option>
                    <option value="Ausverkauft">Ausverkauft</option>
                  </select>
                ) : (
                  <div className={inputClass}>{ticketStatus || 'Kein Kontingent'}</div>
                )}
              </label>

              <label className={labelClass}>
                <span>FSK</span>
                <select value={promoData.fsk ?? ''} onChange={update('fsk')} className={selectClass}>
                  <option value="">Keine Angabe</option>
                  <option value="Ohne Altersbeschränkung">0</option>
                  <option value="Ab 12 Jahren">12</option>
                  <option value="Ab 16 Jahren">16</option>
                  <option value="Ab 18 Jahren">18</option>
                </select>
              </label>

              {!isVoting && (
                <label className={labelClass}>
                  <span>Kontingent</span>
                  <input type="number" min="1" max="4294967295" step="1" value={promoData.ticketCapacity ?? ''} onChange={update('ticketCapacity')} placeholder="Anzahl Tickets" className={inputClass} />
                </label>
              )}

              {ticketPricing === 'paid' && (
                <>
                  <label className={labelClass}>
                    <span>Vorverkauf</span>
                    <input
                      value={promoData.ticketPrice ?? ''}
                      onChange={updatePrice('ticketPrice')}
                      placeholder="z.B. 39,50 € zzgl. Gebühren"
                      className={inputClass}
                    />
                  </label>
                  <label className={labelClass}>
                    <span>Abendkasse</span>
                    <input
                      value={promoData.boxOfficePrice ?? ''}
                      onChange={updatePrice('boxOfficePrice')}
                      placeholder="z.B. 45,00 €"
                      className={inputClass}
                    />
                  </label>
                </>
              )}

              <label className={`${labelClass} md:col-span-3`}>
                <span>Ticketlink</span>
                <input
                  type="text"
                  placeholder="https://..."
                  value={promoData.ticketLink ?? ''}
                  onChange={update('ticketLink')}
                  className={inputClass}
                />
              </label>
            </div>
          </PromotionSection>

          {/* 4. BESCHREIBUNGEN & LINE-UP */}
          <PromotionSection title="04 // Beschreibungen & Line-Up" color="text-amber-400" open={openSection === 'description'} onToggle={() => toggleSection('description')} missingRequired={hasMissingRequired('description')}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className={`${labelClass} workspace-promotion__field--full`}>
                <span>Kurzbeschreibung</span>
                <textarea
                  rows={3}
                  value={promoData.shortDescription ?? ''}
                  onChange={update('shortDescription')}
                  className={textareaClass}
                />
              </label>

              <label className={`${labelClass} workspace-promotion__field--full`}>
                <span>Ausführliche Beschreibung *</span>
                <textarea
                  rows={5}
                  value={promoData.description ?? ''}
                  onChange={update('description')}
                  className={textareaClass}
                />
              </label>

              <div className="workspace-promotion__field--full space-y-3">
                <span className={labelClass}>Fan-Annehmlichkeiten</span>
                <AmenitySelector promoData={promoData} setPromoData={setPromoData} disabled={!canEdit} />
                <label className={labelClass}>
                  <span>Weitere Annehmlichkeiten / Specials</span>
                  <textarea
                    rows={3}
                    value={promoData.amenities ?? ''}
                    onChange={update('amenities')}
                    placeholder="z.B. Freibier für alle"
                    className={textareaClass}
                  />
                </label>
              </div>

              <label className={`${labelClass} workspace-promotion__field--full`}>
                <span>Line-Up</span>
                <textarea
                  rows={4}
                  value={promoData.lineup ?? ''}
                  onChange={update('lineup')}
                  className={textareaClass}
                />
              </label>

            </div>
          </PromotionSection>

          {/* 5. BANNER, FLYER, TICKET */}
          <PromotionSection title="05 // Banner, Flyer, Ticket" color="text-amber-400" open={openSection === 'images'} onToggle={() => toggleSection('images')} missingRequired={hasMissingRequired('images')}>
            <div className="workspace-promotion__banner grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className={labelClass}>
                <span>Bannerbild *</span>
                <input
                  type="text"
                  placeholder="https://..."
                  value={promoData.promoImage ?? ''}
                  onChange={(event) => onImageUrlChange('banner', event.target.value)}
                  disabled={uploading}
                  className={inputClass}
                />
              </label>

              <label className={labelClass}>
                <span>Bannerbild hochladen</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  onChange={(event) => handleImageUpload(event, 'banner')}
                  disabled={uploading}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-300 file:mr-4 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-800 file:text-cyan-400 file:font-semibold file:cursor-pointer hover:file:bg-slate-700 transition-all"
                />
              </label>

              <label className={labelClass}>
                <span>Flyerbild</span>
                <input
                  type="text"
                  placeholder="https://..."
                  value={promoData.flyerImage ?? ''}
                  onChange={(event) => onImageUrlChange('flyer', event.target.value)}
                  disabled={uploading}
                  className={inputClass}
                />
              </label>

              <label className={labelClass}>
                <span>Flyerbild hochladen</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  onChange={(event) => handleImageUpload(event, 'flyer')}
                  disabled={uploading}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-300 file:mr-4 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-800 file:text-cyan-400 file:font-semibold file:cursor-pointer hover:file:bg-slate-700 transition-all"
                />
              </label>

              <label className={labelClass}>
                <span>Vorverkaufsticketbild</span>
                <input
                  type="text"
                  placeholder="https://..."
                  value={promoData.ticketImage ?? ''}
                  onChange={(event) => onImageUrlChange('ticket', event.target.value)}
                  disabled={uploading}
                  className={inputClass}
                />
              </label>

              <label className={labelClass}>
                <span>Vorverkaufsticketbild hochladen</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  onChange={(event) => handleImageUpload(event, 'ticket')}
                  disabled={uploading}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-300 file:mr-4 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-800 file:text-cyan-400 file:font-semibold file:cursor-pointer hover:file:bg-slate-700 transition-all"
                />
              </label>

              {(uploading || uploadError) && (
                <div className="md:col-span-2">
                  {uploading && <p role="status" className="text-sm text-cyan-400">Eventbild wird hochgeladen …</p>}
                  {uploadError && <p className="workspace-promotion__error text-sm text-rose-400" role="alert">{uploadError}</p>}
                </div>
              )}
              <button type="button" className="banner-designer__button md:col-span-2" onClick={() => setDesignerOpen(true)} disabled={uploading}>
                Banner gestalten
              </button>
            </div>

          </PromotionSection>
        </fieldset>
      </section>

      {previewTarget && !showDesigner && createPortal(preview, previewTarget)}

      {selectedPromoEvent && (
        <EventPromotionView
          event={selectedPromoEvent}
          onClose={() => setSelectedPromoEvent(null)}
        />
      )}
      {showDesigner && (
        <BannerDesigner
          event={activeEvent}
          promoData={promoData}
          date={promotionDate}
          toolsTarget={checkTarget}
          detailsTarget={previewTarget}
          eventTextTarget={eventTextTarget}
          preview={preview}
          busy={designerBusy}
          setBusy={setDesignerBusy}
          onClose={() => setDesignerOpen(false)}
          onAdopt={onAdoptImage}
        />
      )}

    </>
  );
}