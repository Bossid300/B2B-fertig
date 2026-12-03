import React, { useEffect, useState } from 'react';
import { geocodeAddress } from '../services/geoService';
import { initialFreeSpotCity, resolveFreeSpotAddress } from '../freeSpotAddress';
import { budgetInputStep } from '../freeSpotDisplay';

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

const inputClass = `
  w-full
  bg-[#030816]
  border border-slate-700
  rounded-lg
  px-3 py-2
  text-xs sm:text-sm
  text-white
  placeholder:text-slate-600
  outline-none
  focus:border-pink-500
  focus:ring-1
  focus:ring-pink-500/30
  transition
`;

function Field({ label, required = false, className = '', children }) {
  return (
    <div className={`block min-w-0 ${className}`}>
      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1 truncate">
        {label}
        {required && <span className="text-pink-400 ml-1">*</span>}
      </div>
      {children}
    </div>
  );
}

export default function CreateFreeSpotForm({
  currentProfileId,
  onSubmit,
  onCancel,
  editSpot = null,
}) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!editSpot) {
      setForm(INITIAL_FORM);
      return;
    }

    setForm({
      title: editSpot.title || '',
      date_from: editSpot.spot_date || '',
      date_to: '',
      time_from: editSpot.time_from || '',
      time_to: editSpot.time_to || '',
      street: editSpot.street || '',
      plz: editSpot.plz || '',
      city: initialFreeSpotCity(editSpot),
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
    });
  }, [editSpot]);

  const updateField = (field, value) => {
    setForm((prev) => ({
      ...prev,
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
      <div className="bg-[#07101f] border border-pink-500/25 rounded-2xl overflow-hidden shadow-2xl">
        {/* KOMPAKTER HEADER */}
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between gap-4">
          <div className="flex flex-wrap items-baseline gap-3">
            <span className="text-[10px] font-mono uppercase tracking-[0.22em] text-pink-400 font-bold">
              GIGSDA FREE SPOT
            </span>
            <h2 className="text-lg sm:text-xl font-black text-white">
              {editSpot ? 'Free Spot bearbeiten' : 'Free Spot erstellen'}
            </h2>
            <span className="text-xs text-slate-400 hidden md:inline">
              Zeige anderen Mitgliedern, wann du verfügbar bist.
            </span>
          </div>

          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              disabled={saving}
              aria-label="Schließen"
              className="text-slate-400 hover:text-white text-xl leading-none px-1.5 py-0.5 rounded transition disabled:opacity-50 cursor-pointer"
            >
              ×
            </button>
          )}
        </div>

        {/* KOMPAKTES FORMULAR OHNE SCROLL-MARATHON */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-3">
          {/* REIHE 1: TITEL + KATEGORIE */}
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

          {/* REIHE 2: DATUM & UHRZEIT IN EINER ZEILE */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Field label="Verfügbar ab" required>
              <input
                type="date"
                value={form.date_from}
                onChange={(e) => updateField('date_from', e.target.value)}
                className={inputClass}
              />
            </Field>

            <Field label="Verfügbar bis">
              <input
                type="date"
                value={form.date_to}
                min={form.date_from || undefined}
                onChange={(e) => updateField('date_to', e.target.value)}
                className={inputClass}
              />
            </Field>

            <Field label="Uhrzeit von">
              <input
                type="time"
                value={form.time_from}
                onChange={(e) => updateField('time_from', e.target.value)}
                className={inputClass}
              />
            </Field>

            <Field label="Uhrzeit bis">
              <input
                type="time"
                value={form.time_to}
                onChange={(e) => updateField('time_to', e.target.value)}
                className={inputClass}
              />
            </Field>
          </div>

          {/* REIHE 3: ADRESSE & REGION IN EINER ZEILE */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Field label="Straße und Hausnummer">
              <input
                type="text"
                aria-label="Straße und Hausnummer"
                value={form.street}
                onChange={(e) => updateField('street', e.target.value)}
                placeholder="z. B. Hauptstraße 1"
                maxLength={255}
                autoComplete="street-address"
                className={inputClass}
              />
            </Field>

            <Field label="PLZ">
              <input
                type="text"
                aria-label="PLZ"
                value={form.plz}
                onChange={(e) => updateField('plz', e.target.value)}
                placeholder="z. B. 5280"
                maxLength={32}
                autoComplete="postal-code"
                className={inputClass}
              />
            </Field>

            <Field label="Ort">
              <input
                type="text"
                aria-label="Ort"
                value={form.city}
                onChange={(e) => updateField('city', e.target.value)}
                placeholder="z. B. Braunau am Inn"
                autoComplete="address-level2"
                className={inputClass}
              />
            </Field>

            <Field label="Region">
              <input
                type="text"
                value={form.region}
                onChange={(e) => updateField('region', e.target.value)}
                placeholder="z. B. Oberösterreich"
                className={inputClass}
              />
            </Field>
          </div>

          {/* REIHE 4: KONDITIONEN & TECHNIKSTATUS */}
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

          {/* REIHE 5: TECHNIKNOTIZEN & BESCHREIBUNG NEBENEINANDER */}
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

          {/* FEHLER */}
          {error && (
            <div className="border border-red-500/40 bg-red-500/10 text-red-300 rounded-lg px-3.5 py-2 text-xs">
              {error}
            </div>
          )}

          {/* KOMPAKTE ACTIONS */}
          <div className="pt-2.5 border-t border-slate-800 flex items-center justify-end gap-2.5">
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                disabled={saving}
                className="px-4 py-2 rounded-lg border border-slate-700 text-xs font-bold uppercase tracking-wider text-slate-300 hover:border-slate-500 hover:text-white disabled:opacity-50 transition cursor-pointer"
              >
                Abbrechen
              </button>
            )}

            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg text-xs font-bold uppercase tracking-wider text-white bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-400 hover:to-purple-500 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
            >
              {saving ? 'Wird gespeichert...' : '● Free Spot veröffentlichen'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}