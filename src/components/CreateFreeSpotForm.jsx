import React, { useEffect, useRef, useState } from 'react';
import { geocodeAddress } from '../services/geoService';
import { loadProfileVenue } from '../services/profileVenue';
import { initialFreeSpotCity, resolveFreeSpotAddress } from '../freeSpotAddress';
import { budgetInputStep } from '../freeSpotDisplay';
import { GermanInput } from './GermanDateTimeField';

const CATEGORIES = [
  'Künstler',
  'Technik',
  'Verleih',
  'Catering',
  'Security',
  'Logistik',
  'Design',
  'Location',
  'Veranstalter',
  'Sonstiges',
];

const INITIAL_FORM = {
  title: '',
  date_from: '',
  date_to: '',
  time_from: '',
  time_to: '',
  location: '',
  street: '',
  plz: '',
  city: '',
  region: '',
  category: '',
  description: '',
  budget_type: '',
  budget_min: '',
  budget_max: '',
  duration_info: '',
  capacity: '',
  tech_status: '',
  tech_notes: '',
};

const inputClass = 'w-full rounded-xl border border-white/10 bg-slate-900/90 px-3.5 py-2.5 text-sm font-normal text-white placeholder:text-slate-500 focus:border-cyan-400/60 focus:outline-none transition';
const labelClass = 'text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-1.5 block';

function Field({ label, required = false, className = '', children }) {
  return (
    <div className={`block min-w-0 ${className}`}>
      <div className={labelClass}>
        {label}
        {required && <span className="text-pink-400 ml-1">*</span>}
      </div>
      {children}
    </div>
  );
}

function initialForm(editSpot, initialDate) {
  if (!editSpot) {
    return { ...INITIAL_FORM, date_from: initialDate, time_from: '20:00' };
  }
  const city = initialFreeSpotCity(editSpot);
  return {
    title: editSpot.title || '',
    date_from: editSpot.spot_date || '',
    date_to: '',
    time_from: editSpot.time_from || '',
    time_to: editSpot.time_to || '',
    location: editSpot.location || '',
    street: editSpot.street || '',
    plz: editSpot.plz || '',
    city,
    region: editSpot.region || '',
    category: editSpot.category || '',
    description: editSpot.description || '',
    budget_type: editSpot.budget_type || '',
    budget_min: editSpot.budget_min ?? '',
    budget_max: editSpot.budget_max ?? '',
    duration_info: editSpot.duration_info || '',
    capacity: editSpot.capacity ?? '',
    tech_status: editSpot.tech_status || '',
    tech_notes: editSpot.tech_notes || '',
  };
}

export default function CreateFreeSpotForm({
  currentProfileId,
  onSubmit,
  onCancel,
  editSpot = null,
  initialDate = '',
}) {
  const [form, setForm] = useState(() => initialForm(editSpot, initialDate));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [profileError, setProfileError] = useState('');
  const editedFields = useRef(new Set());

  useEffect(() => {
    editedFields.current.clear();
    setForm(initialForm(editSpot, initialDate));
    setProfileError('');
  }, [editSpot, initialDate]);

  useEffect(() => {
    if (editSpot || !currentProfileId) return undefined;
    let cancelled = false;
    const loadVenue = async () => {
      try {
        const venue = await loadProfileVenue(currentProfileId);
        if (cancelled) return;
        const defaults = { location: venue.venueName, street: venue.street, plz: venue.zip, city: venue.city };
        setForm((previous) => {
          const next = { ...previous };
          for (const [field, value] of Object.entries(defaults)) {
            if (!editedFields.current.has(field)) next[field] = value;
          }
          return next;
        });
      } catch (loadError) {
        console.error('Free-Spot-Formular: Profildaten konnten nicht geladen werden.', loadError);
        if (!cancelled) setProfileError('Die Profildaten konnten nicht geladen werden. Bitte gib Location und Adresse selbst ein.');
      }
    };
    loadVenue();
    return () => { cancelled = true; };
  }, [currentProfileId, editSpot]);

  const updateField = (field, value) => {
    editedFields.current.add(field);
    setForm((prev) => ({
      ...prev,
      ...(field === 'city' && editSpot && !editedFields.current.has('location') && prev.location === prev.city
        ? { location: value }
        : {}),
      [field]: value,
    }));
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!currentProfileId) {
      setError('Kein aktives Profil gefunden.');
      return;
    }

    if (!form.title.trim()) {
      setError('Bitte einen Titel eingeben.');
      return;
    }

    if (!form.date_from) {
      setError('Bitte ein Startdatum auswählen.');
      return;
    }

    if (form.date_to && form.date_to < form.date_from) {
      setError('Das Enddatum darf nicht vor dem Startdatum liegen.');
      return;
    }

    if (
      form.budget_type === 'range' &&
      form.budget_min !== '' &&
      form.budget_max !== '' &&
      Number(form.budget_min) > Number(form.budget_max)
    ) {
      setError('Das Mindestbudget darf nicht über dem Maximalbudget liegen.');
      return;
    }

    try {
      setSaving(true);
      setError('');
      const address = await resolveFreeSpotAddress(form, editSpot, geocodeAddress);
      const freeSpot = {
        ...(editSpot?.id && { id: editSpot.id }),
        owner_id: currentProfileId,
        title: form.title.trim(),
        spot_date: form.date_from,
        time_from: form.time_from || null,
        time_to: form.time_to || null,
        ...address,
        region: form.region.trim(),
        category: form.category,
        description: form.description.trim(),
        budget_type: form.budget_type || null,
        budget_min:
          ['fixed', 'range'].includes(form.budget_type) && form.budget_min !== ''
            ? form.budget_min
            : null,
        budget_max:
          form.budget_type === 'range' && form.budget_max !== ''
            ? form.budget_max
            : null,
        duration_info: form.duration_info.trim() || null,
        capacity: form.capacity !== '' ? form.capacity : null,
        tech_status: form.tech_status || null,
        tech_notes: form.tech_notes.trim() || null,
        visibility: 'registered',
      };

      if (typeof onSubmit === 'function') {
        await onSubmit(freeSpot);
      }

      setForm(INITIAL_FORM);
    } catch (err) {
      console.error('FREE SPOT SAVE ERROR:', err);
      setError(err?.message || 'Free Spot konnte nicht gespeichert werden.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full max-w-5xl mx-auto">
      <div className="relative flex max-h-[90vh] flex-col overflow-hidden rounded-3xl border border-white/10 bg-slate-950/95 shadow-2xl backdrop-blur-xl">
        <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-20 h-48 w-48 rounded-full bg-pink-500/10 blur-3xl" />
        <div className="relative flex shrink-0 items-start justify-between gap-4 border-b border-white/10 p-5 sm:px-6">
          <div>
            <span className="mb-1 inline-block text-xs font-mono font-semibold uppercase tracking-widest text-pink-400">
              // GIGSDA FREE SPOT
            </span>
            <h2 className="text-2xl font-black tracking-tight text-white">
              {editSpot ? 'Free Spot bearbeiten' : 'Free Spot erstellen'}
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Zeige anderen Mitgliedern, wann du verfügbar bist.
            </p>
          </div>

          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              disabled={saving}
              aria-label="Schließen"
              className="shrink-0 rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2 font-mono text-xs text-slate-400 transition hover:border-white/20 hover:text-white disabled:opacity-50"
            >
              ✕ Schließen
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="relative flex min-h-0 flex-col">
          <div className="min-h-0 space-y-4 overflow-y-auto p-5 sm:px-6">
          <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-pink-400 shadow-[0_0_8px_rgba(244,114,182,0.6)]" />
            <h3 className="text-xs font-mono font-bold uppercase tracking-widest text-pink-400">01 // Was (Free-Spot-Details)</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Field label="Titel" required className="md:col-span-2">
              <input
                type="text"
                value={form.title}
                onChange={(e) => updateField('title', e.target.value)}
                placeholder="z. B. Verfügbar für Live-Gigs"
                maxLength={120}
                className={inputClass}
              />
            </Field>

            <Field label="Kategorie">
              <select
                value={form.category}
                onChange={(e) => updateField('category', e.target.value)}
                className={inputClass}
              >
                <option value="">Kategorie auswählen</option>
                {CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Field label="Kosten/Gage">
              <select
                aria-label="Kosten/Gage"
                value={form.budget_type}
                onChange={(e) => updateField('budget_type', e.target.value)}
                className={inputClass}
              >
                <option value="">Keine Angabe</option>
                <option value="free">Kostenlos</option>
                <option value="fixed">Festbetrag</option>
                <option value="range">Budgetspanne</option>
              </select>
            </Field>

            {['fixed', 'range'].includes(form.budget_type) && (
              <Field
                label={
                  form.budget_type === 'fixed'
                    ? 'Betrag (€)'
                    : 'Mindestbetrag (€)'
                }
              >
                <input
                  aria-label={
                    form.budget_type === 'fixed'
                      ? 'Betrag (€)'
                      : 'Mindestbetrag (€)'
                  }
                  type="number"
                  min="0"
                  max="9999999999.99"
                  step={budgetInputStep(form.budget_min, editSpot?.budget_min)}
                  value={form.budget_min}
                  onChange={(e) => updateField('budget_min', e.target.value)}
                  className={inputClass}
                />
              </Field>
            )}

            {form.budget_type === 'range' && (
              <Field label="Höchstbetrag (€)">
                <input
                  aria-label="Höchstbetrag (€)"
                  type="number"
                  min="0"
                  max="9999999999.99"
                  step={budgetInputStep(form.budget_max, editSpot?.budget_max)}
                  value={form.budget_max}
                  onChange={(e) => updateField('budget_max', e.target.value)}
                  className={inputClass}
                />
              </Field>
            )}

            <Field label="Spieldauer">
              <input
                aria-label="Spieldauer"
                type="text"
                maxLength={255}
                value={form.duration_info}
                onChange={(e) => updateField('duration_info', e.target.value)}
                placeholder="z. B. 2 Std"
                className={inputClass}
              />
            </Field>

            <Field label="Kapazität">
              <input
                aria-label="Kapazität"
                type="number"
                min="0"
                max="4294967295"
                step="1"
                value={form.capacity}
                onChange={(e) => updateField('capacity', e.target.value)}
                placeholder="z. B. 200"
                className={inputClass}
              />
            </Field>

            <Field
              label="Technikstatus"
              className={
                form.budget_type === 'range'
                  ? 'sm:col-span-2 lg:col-span-2'
                  : ['fixed', 'range'].includes(form.budget_type)
                    ? ''
                    : 'sm:col-span-2 lg:col-span-1'
              }
            >
              <select
                aria-label="Technikstatus"
                value={form.tech_status}
                onChange={(e) => updateField('tech_status', e.target.value)}
                className={inputClass}
              >
                <option value="">Keine Angabe</option>
                <option value="available">Vorhanden</option>
                <option value="partial">Teilweise vorhanden</option>
                <option value="none">Nicht vorhanden</option>
              </select>
            </Field>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label="Techniknotizen">
              <textarea
                aria-label="Techniknotizen"
                value={form.tech_notes}
                onChange={(e) => updateField('tech_notes', e.target.value)}
                placeholder="z. B. 2 Topteile als Reserve, Mischpult vorhanden..."
                rows={2}
                className={`${inputClass} resize-none`}
              />
            </Field>

            <Field label="Beschreibung">
              <textarea
                value={form.description}
                onChange={(e) => updateField('description', e.target.value)}
                placeholder="Was möchtest du anbieten? Für welche Jobs oder Projekte bist du verfügbar?"
                rows={2}
                maxLength={1000}
                className={`${inputClass} resize-none`}
              />
              <div className="flex items-center justify-between text-[10px] text-slate-500 mt-0.5">
                <span>Sichtbar für registrierte Mitglieder im Kalender</span>
                <span>{form.description.length} / 1000</span>
              </div>
            </Field>
          </div>
              </section>

              <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-purple-400 shadow-[0_0_8px_rgba(192,132,252,0.6)]" />
                  <h3 className="text-xs font-mono font-bold uppercase tracking-widest text-purple-400">02 // Wo (Location &amp; Adresse)</h3>
                </div>
                {profileError && <p role="alert" className="text-xs text-amber-400">{profileError}</p>}
                <Field label="Name der Location">
                  <input type="text" aria-label="Name der Location" value={form.location} onChange={(e) => updateField('location', e.target.value)} placeholder="z. B. Burgkeller Bar" className={inputClass} />
                </Field>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <Field label="Straße und Hausnummer">
                    <input type="text" aria-label="Straße und Hausnummer" value={form.street} onChange={(e) => updateField('street', e.target.value)} placeholder="z. B. Hauptstraße 1" maxLength={255} autoComplete="street-address" className={inputClass} />
                  </Field>
                  <Field label="PLZ">
                    <input type="text" aria-label="PLZ" value={form.plz} onChange={(e) => updateField('plz', e.target.value)} placeholder="z. B. 5280" maxLength={32} autoComplete="postal-code" className={inputClass} />
                  </Field>
                  <Field label="Ort">
                    <input type="text" aria-label="Ort" value={form.city} onChange={(e) => updateField('city', e.target.value)} placeholder="z. B. Braunau am Inn" autoComplete="address-level2" className={inputClass} />
                  </Field>
                  <Field label="Region">
                    <input type="text" value={form.region} onChange={(e) => updateField('region', e.target.value)} placeholder="z. B. Oberösterreich" className={inputClass} />
                  </Field>
                </div>
              </section>

              <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.6)]" />
                  <h3 className="text-xs font-mono font-bold uppercase tracking-widest text-amber-400">03 // Wann (Terminierung)</h3>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <GermanInput label="Verfügbar ab *" type="date" value={form.date_from} onChange={(value) => updateField('date_from', value)} inputClass={inputClass} labelClass={labelClass} required />
                  <GermanInput label="Verfügbar bis" type="date" value={form.date_to} min={form.date_from || undefined} onChange={(value) => updateField('date_to', value)} inputClass={inputClass} labelClass={labelClass} />
                  <GermanInput label="Uhrzeit von" type="time" value={form.time_from} onChange={(value) => updateField('time_from', value)} inputClass={inputClass} labelClass={labelClass} />
                  <GermanInput label="Uhrzeit bis" type="time" value={form.time_to} onChange={(value) => updateField('time_to', value)} inputClass={inputClass} labelClass={labelClass} />
                </div>
              </section>
          {error && (
            <div className="border border-red-500/40 bg-red-500/10 text-red-300 rounded-lg px-3.5 py-2 text-xs">
              {error}
            </div>
          )}
          </div>

          <div className="flex shrink-0 flex-col-reverse gap-3 border-t border-white/10 p-5 sm:flex-row sm:px-6">
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                disabled={saving}
                className="h-12 rounded-xl border border-white/10 bg-slate-900/80 px-5 text-sm font-semibold text-slate-300 transition hover:border-white/20 hover:text-white disabled:opacity-50 sm:w-1/3"
              >
                Abbrechen
              </button>
            )}

            <button
              type="submit"
              disabled={saving}
              className="h-12 rounded-xl bg-gradient-to-r from-pink-500 to-purple-600 px-5 text-sm font-black uppercase tracking-wider text-white shadow-lg shadow-pink-500/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-1"
            >
              {saving ? 'Wird gespeichert...' : 'Free Spot veröffentlichen'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}