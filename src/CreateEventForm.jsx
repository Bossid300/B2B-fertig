import { useEffect, useRef, useState } from 'react';
import { geocodeAddress } from './services/geoService';
import { createEventId } from './services/eventId';
import { loadProfileVenue } from './services/profileVenue';
import { GermanInput } from './components/GermanDateTimeField';

const CATEGORIES = [
  { id: 'Clubshows', label: 'Clubshow', icon: '🎛️' },
  { id: 'Festivals', label: 'Festival', icon: '🎪' },
  { id: 'OpenAirs', label: 'Open Air', icon: '☀️' }
];

const inputClass = 'w-full rounded-xl border border-white/10 bg-slate-900/90 px-3.5 py-2.5 text-sm font-normal text-white placeholder:text-slate-500 focus:border-cyan-400/60 focus:outline-none transition';
const labelClass = 'text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-1.5 block';

export default function CreateEventForm({ onBack, onCreateEvent, event, onSaveEvent, initialDate = '' }) {
  const initialCategory = event?.category || event?.type || event?.event_type;
  const categoryId = CATEGORIES.find(
    (item) => item.id === initialCategory || item.label === initialCategory
  )?.id || initialCategory;
  const categories = categoryId && !CATEGORIES.some((item) => item.id === categoryId)
    ? [...CATEGORIES, { id: categoryId, label: initialCategory, icon: '🎵' }]
    : CATEGORIES;
  const venueParts = (event?.venue || event?.location || '').split(',').map((part) => part.trim());
  const postalAddress = venueParts.length >= 2
    ? venueParts[venueParts.length - 1].match(/^(\d{4,5})\s+(.+)$/)
    : null;
  const initialVenueName = event?.venueName || venueParts[0] || '';
  const initialStreet = event?.street || event?.address || (postalAddress && venueParts.length >= 3 ? venueParts[1] : '');
  const initialZip = event?.zip || postalAddress?.[1] || '';
  const initialCity = event?.city || postalAddress?.[2] || '';
  const [category, setCategory] = useState(event ? categoryId || '' : 'Clubshows');
  const [title, setTitle] = useState(event?.title || event?.name || '');

  const [venueName, setVenueName] = useState(initialVenueName);
  const [street, setStreet] = useState(initialStreet);
  const [zip, setZip] = useState(initialZip);
  const [city, setCity] = useState(initialCity);

  const [calendarDate, setCalendarDate] = useState(event?.date || event?.event_date || initialDate);
  const [time, setTime] = useState(event?.time || '20:00');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [profileError, setProfileError] = useState('');
  const editedVenueFields = useRef(new Set());

  useEffect(() => {
    if (event) return;
    const profileId = localStorage.getItem('gigsda_profile_id');
    if (!profileId) return;

    let cancelled = false;
    const loadProfile = async () => {
      try {
        const venue = await loadProfileVenue(profileId);
        if (cancelled) return;

        if (!editedVenueFields.current.has('venueName')) setVenueName(venue.venueName);
        if (!editedVenueFields.current.has('street')) setStreet(venue.street);
        if (!editedVenueFields.current.has('zip')) setZip(venue.zip);
        if (!editedVenueFields.current.has('city')) setCity(venue.city);
      } catch (error) {
        console.error('Eventformular: Profildaten konnten nicht geladen werden.', error);
        if (!cancelled) setProfileError('Die Profildaten konnten nicht geladen werden. Bitte gib Location und Adresse selbst ein.');
      }
    };
    loadProfile();
    return () => { cancelled = true; };
  }, [event]);

  // Wandelt YYYY-MM-DD in DD.MM.YYYY um
  const formatDateDe = (isoDate) => {
    if (!isoDate) return '';
    const [year, month, day] = isoDate.split('-');
    if (!year || !month || !day) return isoDate;
    return `${day}.${month}.${year}`;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || !venueName.trim() || !calendarDate || !category || isSubmitting) return;

    setIsSubmitting(true);
    setSubmitError('');

    try {
      const addressCandidates = [
        [street, [zip, city].filter(Boolean).join(' ')].filter(Boolean).join(', '),
        [zip, city].filter(Boolean).join(' '),
        city
      ].filter(Boolean);

      const addressChanged = !event ||
        street !== initialStreet ||
        zip !== initialZip ||
        city !== initialCity;
      let geo = event && !addressChanged ? { lat: event.lat, lng: event.lng } : null;
      if (addressChanged) {
        for (const address of addressCandidates) {
          geo = await geocodeAddress(address);
          if (geo) break;
        }
      }

      const values = {
        title,
        date: calendarDate,
        displayDate: formatDateDe(calendarDate),
        time,
        category,
        venueName,
        street,
        zip,
        city,
        venue: event && !addressChanged &&
          venueName === initialVenueName
          ? (event.venue || event.location || venueName)
          : [venueName, street, [zip, city].filter(Boolean).join(' ')].filter(Boolean).join(', '),
        lat: geo?.lat ?? null,
        lng: geo?.lng ?? null
      };

      if (event) {
        const categoryLabel = categories.find((item) => item.id === category).label;
        await onSaveEvent({
          ...event,
          ...values,
          name: title,
          event_date: calendarDate,
          category: categoryLabel,
          type: categoryLabel,
          event_type: categoryLabel,
          location: values.venue,
          ...(event.address != null ? { address: street } : {})
        });
      } else if (onCreateEvent) {
        await onCreateEvent({
          id: createEventId(),
          ...values,
          doneProgress: 0
        });
      }
    } catch (error) {
      console.error('Event konnte nicht gespeichert werden.', error);
      setSubmitError(error.message || 'Das Event konnte nicht gespeichert werden.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const isFormValid = title.trim() && venueName.trim() && calendarDate && category;

  return (
    <div className="relative mx-auto flex max-h-[90vh] max-w-2xl flex-col overflow-hidden rounded-3xl border border-white/10 bg-slate-950/95 text-slate-200 shadow-2xl backdrop-blur-xl animate-fade-in">
      <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-20 h-48 w-48 rounded-full bg-cyan-500/10 blur-3xl" />
      
      {/* HEADER */}
      <div className="relative flex shrink-0 items-start justify-between gap-4 border-b border-white/10 p-5 sm:px-6">
        <div>
          <span className="inline-block text-xs font-mono text-cyan-400 font-semibold uppercase tracking-widest mb-1">
            // GIGSDA MANAGEMENT
          </span>
          <h2 className="text-2xl font-black text-white tracking-tight">
            {event ? 'Event bearbeiten' : 'Neues Event anlegen'}
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Lege Eckdaten, Location und Zeitplan für die Produktion fest.
          </p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="shrink-0 rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2 font-mono text-xs text-slate-400 transition hover:border-white/20 hover:text-white"
        >
          ✕ Schließen
        </button>
      </div>

      <form onSubmit={handleSubmit} className="relative flex min-h-0 flex-col">
        <div className="min-h-0 space-y-4 overflow-y-auto p-5 sm:px-6">
        
        {/* BLOCK 1: WAS */}
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.6)]" />
            <h3 className="text-xs font-mono text-cyan-400 uppercase tracking-widest font-bold">
              01 // Was (Event-Details)
            </h3>
          </div>

          <div>
            <label className={labelClass}>
              Event-Kategorie
            </label>
            <div className="grid grid-cols-3 gap-3">
              {categories.map((cat) => {
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl border text-sm font-bold transition-all cursor-pointer ${
                      active
                        ? 'bg-cyan-500/15 border-cyan-400 text-white shadow-[0_0_15px_rgba(34,211,238,0.15)]'
                        : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                    }`}
                  >
                    <span className="text-base">{cat.icon}</span>
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className={labelClass}>
              Name des Events / Headliner <span className="text-cyan-400">*</span>
            </label>
            <input
              type="text"
              placeholder="z.B. Winston Jud Live in Concert"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className={inputClass}
            />
          </div>
        </div>

        {/* BLOCK 2: WO */}
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-purple-400 shadow-[0_0_8px_rgba(192,132,252,0.6)]" />
            <h3 className="text-xs font-mono text-purple-400 uppercase tracking-widest font-bold">
              02 // Wo (Location & Adresse)
            </h3>
          </div>

          {!event && (
            <p className="text-xs text-slate-400">
              Location und Adresse werden aus deinem Profil übernommen und können für dieses Event geändert werden.
            </p>
          )}
          {profileError && <p role="alert" className="text-sm text-amber-400">{profileError}</p>}

          <div>
            <label className={labelClass}>
              Name der Location <span className="text-purple-400">*</span>
            </label>
            <input
              type="text"
              placeholder="z.B. Burgkeller Bar"
              value={venueName}
              onChange={(e) => { editedVenueFields.current.add('venueName'); setVenueName(e.target.value); }}
              required
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-6">
              <label className={labelClass}>
                Straße & Hausnummer
              </label>
              <input
                type="text"
                placeholder="z.B. Stadtplatz 61"
                value={street}
                onChange={(e) => { editedVenueFields.current.add('street'); setStreet(e.target.value); }}
                className={inputClass}
              />
            </div>

            <div className="sm:col-span-2">
              <label className={labelClass}>
                PLZ
              </label>
              <input
                type="text"
                placeholder="84489"
                value={zip}
                onChange={(e) => { editedVenueFields.current.add('zip'); setZip(e.target.value); }}
                className={inputClass}
              />
            </div>

            <div className="sm:col-span-4">
              <label className={labelClass}>
                Ort
              </label>
              <input
                type="text"
                placeholder="Burghausen"
                value={city}
                onChange={(e) => { editedVenueFields.current.add('city'); setCity(e.target.value); }}
                className={inputClass}
              />
            </div>
          </div>
        </div>

        {/* BLOCK 3: WANN */}
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.6)]" />
              <h3 className="text-xs font-mono text-amber-400 uppercase tracking-widest font-bold">
                03 // Wann (Terminierung)
              </h3>
            </div>
            {calendarDate && (
              <span className="text-xs font-mono bg-amber-400/10 text-amber-300 border border-amber-400/30 px-2.5 py-1 rounded-lg">
                📅 {formatDateDe(calendarDate)} • {time} Uhr
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <GermanInput
              id="create-event-date"
              label="Datum (TT.MM.JJJJ) *"
              type="date"
              value={calendarDate}
              onChange={setCalendarDate}
              inputClass={inputClass}
              labelClass={labelClass}
              required
            />
            <GermanInput
              id="create-event-time"
              label="Einlass / Beginn (Uhrzeit)"
              type="time"
              value={time}
              onChange={setTime}
              inputClass={inputClass}
              labelClass={labelClass}
            />
          </div>
        </div>

        {/* FOOTER BUTTONS */}
        {submitError && <p role="alert" className="text-sm text-red-400">{submitError}</p>}
        {event && !category && <p role="alert" className="text-sm text-amber-400">Bitte wähle eine Event-Kategorie.</p>}
        </div>
        <div className="flex shrink-0 flex-col-reverse gap-3 border-t border-white/10 p-5 sm:flex-row sm:px-6">
          <button
            type="button"
            onClick={onBack}
            className="h-12 rounded-xl border border-white/10 bg-slate-900/80 px-5 text-sm font-semibold text-slate-300 transition hover:border-white/20 hover:text-white sm:w-1/3"
          >
            Abbrechen
          </button>

          <button
            type="submit"
            disabled={!isFormValid || isSubmitting}
            className="h-12 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-5 text-sm font-black uppercase tracking-wider text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:brightness-110 disabled:pointer-events-none disabled:opacity-35 sm:w-2/3"
          >
            {isSubmitting ? 'Event wird gespeichert...' : event ? 'Änderungen speichern' : 'Event jetzt anlegen'}
          </button>
        </div>

      </form>
    </div>
  );
}