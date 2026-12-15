import { useEffect, useState } from 'react';
import { createEventReservation } from '../services/apiService.js';

export default function EventReservationModal({ eventId, onClose, onAvailabilityChanged }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !sending) onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose, sending]);

  const submit = async (e) => {
    e.preventDefault();
    if (sending) return;
    setError('');
    setSending(true);
    try {
      await createEventReservation({
        event_id: String(eventId), name: name.trim(), email: email.trim(),
        phone: phone.trim(), quantity: Number(quantity)
      });
      setSuccess(true);
      onAvailabilityChanged();
    } catch (err) {
      console.error('Reservierung fehlgeschlagen:', err);
      setError(err.message || 'Die Reservierung konnte nicht gespeichert werden.');
      onAvailabilityChanged();
    } finally {
      setSending(false);
    }
  };

  const inputClass = 'mt-1 w-full border border-zinc-600 bg-zinc-900 px-3 py-2 text-white';
  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/80 p-4" onClick={(e) => { e.stopPropagation(); if (!sending) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="reservation-title" className="w-full max-w-md max-h-[90vh] overflow-y-auto border border-zinc-700 bg-zinc-950 p-6 text-white shadow-xl" onClick={(e) => e.stopPropagation()}>
        <h2 id="reservation-title" className="text-xl font-bold">Ticket reservieren</h2>
        {success ? (
          <div className="mt-4">
            <p role="status">Deine Reservierung wurde gespeichert. Es wurde keine Zahlung durchgeführt.</p>
            <button type="button" onClick={onClose} className="mt-5 bg-amber-400 px-4 py-2 font-bold text-black">Schließen</button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-4 space-y-4">
            <label className="block text-sm">Name *<input autoFocus required maxLength={255} value={name} onChange={(e) => setName(e.target.value)} className={inputClass} /></label>
            <label className="block text-sm">E-Mail *<input required type="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} /></label>
            <label className="block text-sm">Telefon<input type="tel" maxLength={50} value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} /></label>
            <label className="block text-sm">Anzahl Tickets<input required type="number" min="1" max="4294967295" step="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} className={inputClass} /></label>
            <p className="text-xs text-zinc-400">Die Reservierung ist keine Zahlung. Deine Angaben werden an den Veranstalter weitergegeben.</p>
            {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
            <div className="flex flex-wrap gap-3">
              <button type="submit" disabled={sending} className="bg-amber-400 px-4 py-2 font-bold text-black disabled:opacity-50">{sending ? 'Wird gesendet …' : 'Reservierung senden'}</button>
              <button type="button" disabled={sending} onClick={onClose} className="border border-zinc-600 px-4 py-2 disabled:opacity-50">Abbrechen</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
