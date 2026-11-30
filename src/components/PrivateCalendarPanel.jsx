import { useState } from 'react';
import { PRIVATE_TYPES, privateCalendarService } from '../services/privateCalendarService';

export default function PrivateCalendarPanel({ date, entry, profileId, onChange }) {
  const [type, setType] = useState(entry?.type || 'closed');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = await privateCalendarService.save(profileId, date, type);
      onChange(date, result.entry);
    } catch (err) {
      setError(err.message || 'Eintrag konnte nicht gespeichert werden.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm('Diesen privaten Eintrag wirklich löschen?')) return;
    setBusy(true);
    setError('');
    try {
      await privateCalendarService.remove(profileId, date);
      onChange(date, null);
    } catch (err) {
      setError(err.message || 'Eintrag konnte nicht gelöscht werden.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-4">
      <h4 className="font-bold">{entry ? 'Privaten Eintrag bearbeiten' : 'Neuen Eintrag erstellen'}</h4>
      <p className="text-sm text-slate-400">Nur du kannst diesen Eintrag sehen.</p>
      <label className="block text-sm text-slate-300">
        Typ
        <select
          value={type}
          onChange={(event) => setType(event.target.value)}
          disabled={busy}
          className="mt-2 w-full rounded-xl border border-slate-700 bg-[#07101f] p-3 text-white"
        >
          {Object.entries(PRIVATE_TYPES).map(([value, option]) => (
            <option key={value} value={value}>{option.icon} {option.label}</option>
          ))}
        </select>
      </label>
      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button disabled={busy} className="rounded-xl bg-cyan-600 px-4 py-2 font-semibold disabled:opacity-50">
          {busy ? 'Bitte warten …' : 'Speichern'}
        </button>
        {entry && (
          <button type="button" onClick={remove} disabled={busy} className="rounded-xl border border-red-800 px-4 py-2 text-red-300 disabled:opacity-50">
            Löschen
          </button>
        )}
      </div>
    </form>
  );
}
