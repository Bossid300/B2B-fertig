import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';

const offerOptions = [
  'Kostenfrei für Kultur/Newcomer',
  'Partnerschaftlich/Umsatzbeteiligung',
  'Günstige Miete',
];

const inputClass = 'w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white outline-none focus:border-cyan-400';

export default function LocationInterestModal({ onClose, onCreateAccount }) {
  const dialogRef = useRef(null);
  const [offers, setOffers] = useState([]);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const location = String(form.get('location')).trim();
    const contact = String(form.get('contact')).trim();
    const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact);
    const phone = /^[+()\d\s./-]+$/.test(contact) && contact.replace(/\D/g, '').length >= 6;

    if (!location || !offers.length || (!email && !phone)) {
      setError('Bitte fülle alle Felder aus, wähle mindestens eine Angebotsart und gib eine gültige E-Mail-Adresse oder Telefonnummer an.');
      return;
    }

    setError('');
    setSending(true);
    try {
      const response = await fetch('/api/locationInterest.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ location, type: form.get('type'), offers, contact }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error('Anfrage konnte nicht versendet werden.');
      setSent(true);
    } catch (err) {
      console.error('Location-Anfrage fehlgeschlagen:', err);
      setError('Das hat leider nicht geklappt. Bitte versuche es erneut oder schreibe an support@gigsda.com.');
    } finally {
      setSending(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="location-interest-title"
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          if (!sending) onClose();
        }
      }}
      onCancel={(event) => {
        event.preventDefault();
        if (!sending) onClose();
      }}
      className="m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-3xl border border-purple-500/30 bg-slate-950 p-6 text-white shadow-2xl backdrop:bg-black/80 sm:p-8"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-widest text-cyan-400">Unverbindlicher Quick-Check</p>
          <h2 id="location-interest-title" className="text-2xl font-bold">
            {sent ? 'Vielen Dank!' : 'Location anbieten'}
          </h2>
        </div>
        <button type="button" onClick={onClose} disabled={sending} aria-label="Schließen" className="cursor-pointer rounded-lg p-1 text-slate-400 hover:text-white disabled:opacity-50">
          <X size={22} />
        </button>
      </div>

      {sent ? (
        <div className="mt-6 space-y-5" role="status">
          <CheckCircle2 className="h-10 w-10 text-cyan-400" aria-hidden="true" />
          <p className="text-slate-300">Danke! Wir melden uns innerhalb von 24 Stunden bei dir.</p>
          {typeof onCreateAccount === 'function' && (
            <button type="button" onClick={() => { onClose(); onCreateAccount(''); }} className="cursor-pointer rounded-xl bg-gradient-to-r from-cyan-500 to-purple-600 px-5 py-3 text-sm font-bold text-white">
              Oder direkt selbst Account anlegen
            </button>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <p className="text-sm text-slate-400">Erzähl uns kurz von deiner Location – ganz ohne Account.</p>
          <label className="block space-y-1.5 text-sm font-semibold">
            <span>Name der Location &amp; Stadt</span>
            <input name="location" required maxLength={200} placeholder="Café Central, Wien" className={inputClass} />
          </label>
          <label className="block space-y-1.5 text-sm font-semibold">
            <span>Art der Location</span>
            <select name="type" required defaultValue="" className={inputClass}>
              <option value="" disabled>Bitte auswählen</option>
              {['Bar/Club', 'Café/Restaurant', 'Galerie/Atelier', 'Kulturraum', 'Sonstiges'].map((type) => <option key={type} value={type}>{type}</option>)}
            </select>
          </label>
          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-semibold">Wie möchtest du sie anbieten?</legend>
            {offerOptions.map((option) => (
              <label key={option} className="flex cursor-pointer items-center gap-3 text-sm text-slate-300">
                <input type="checkbox" checked={offers.includes(option)} onChange={(event) => setOffers(event.target.checked ? [...offers, option] : offers.filter((item) => item !== option))} className="h-4 w-4 accent-cyan-400" />
                {option}
              </label>
            ))}
          </fieldset>
          <label className="block space-y-1.5 text-sm font-semibold">
            <span>E-Mail oder Telefonnummer für Rückfragen</span>
            <input name="contact" required maxLength={200} autoComplete="email" placeholder="E-Mail oder Telefonnummer" className={inputClass} />
          </label>
          <p className="text-xs text-slate-400">Deine Angaben nutzen wir zur Bearbeitung deiner Anfrage. Mehr dazu in der <a href="/datenschutz" target="_blank" rel="noreferrer" className="text-cyan-400 underline">Datenschutzerklärung</a>.</p>
          {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
          <button type="submit" disabled={sending} className="w-full cursor-pointer rounded-xl bg-gradient-to-r from-cyan-500 via-pink-500 to-purple-600 px-6 py-3 text-sm font-bold text-white disabled:cursor-wait disabled:opacity-50">
            {sending ? 'Wird gesendet …' : 'Interesse senden'}
          </button>
        </form>
      )}
    </dialog>
  );
}
