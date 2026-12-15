import { useState } from 'react';
import { Clock, Plus, Save, Trash2 } from 'lucide-react';

export default function WorkspaceTimelineEditor({
  event,
  item,
  order,
  canEdit,
  onAdd,
  onSave,
  onDelete,
}) {
  const [draft, setDraft] = useState(() => item ? {
    time: item.time || '',
    task: item.task || '',
    note: item.note || '',
  } : null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async (submitEvent) => {
    submitEvent.preventDefault();
    if (!item || !draft || !canEdit) return;
    setSaving(true);
    setError('');
    try {
      await onSave({ ...item, ...draft });
    } catch (saveError) {
      console.error('Programmpunkt konnte nicht gespeichert werden:', saveError);
      setError(saveError.message || 'Programmpunkt konnte nicht gespeichert werden.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!item || !canEdit) return;
    setSaving(true);
    setError('');
    try {
      await onDelete(item);
    } catch (deleteError) {
      console.error('Programmpunkt konnte nicht gelöscht werden:', deleteError);
      setError(deleteError.message || 'Programmpunkt konnte nicht gelöscht werden.');
    } finally {
      setSaving(false);
    }
  };

  if (!event) {
    return <section className="workspace-timeline-editor" aria-label="Tagesablauf">Kein Event ausgewählt.</section>;
  }

  if (!item || !draft) {
    return (
      <section className="workspace-timeline-editor" aria-labelledby="workspace-timeline-editor-title">
        <header className="workspace-timeline-editor__header">
          <p>TAGESABLAUF</p>
          <h2 id="workspace-timeline-editor-title">{event.title || 'Event-Ablauf'}</h2>
        </header>
        <div className="workspace-timeline-editor__empty">
          <Clock size={24} aria-hidden="true" />
          <p>Noch keine Programmpunkte geplant.</p>
          {canEdit && (
            <button type="button" onClick={onAdd}>
              <Plus size={16} aria-hidden="true" />
              Programmpunkt hinzufügen
            </button>
          )}
        </div>
      </section>
    );
  }

  const isDirty = draft.time !== (item.time || '')
    || draft.task !== (item.task || '')
    || draft.note !== (item.note || '');

  return (
    <section className="workspace-timeline-editor" aria-labelledby="workspace-timeline-editor-title">
      <header className="workspace-timeline-editor__header">
        <div>
          <p>TAGESABLAUF · PROGRAMMPUNKT {order}</p>
          <h2 id="workspace-timeline-editor-title">{item.task || 'Programmpunkt bearbeiten'}</h2>
        </div>
        {canEdit && (
          <button type="button" className="workspace-timeline-editor__add" disabled={saving} onClick={onAdd}>
            <Plus size={15} aria-hidden="true" />
            Neuer Programmpunkt
          </button>
        )}
      </header>

      <form className="workspace-timeline-editor__form" onSubmit={handleSave}>
        <label>
          <span>Uhrzeit</span>
          <input
            type="time"
            value={draft.time}
            disabled={!canEdit || saving}
            onChange={(changeEvent) => setDraft((current) => ({ ...current, time: changeEvent.target.value }))}
          />
        </label>
        <label>
          <span>Titel</span>
          <input
            type="text"
            value={draft.task}
            disabled={!canEdit || saving}
            onChange={(changeEvent) => setDraft((current) => ({ ...current, task: changeEvent.target.value }))}
          />
        </label>
        <label className="workspace-timeline-editor__notes">
          <span>Beschreibung / Notizen</span>
          <textarea
            rows={7}
            value={draft.note}
            disabled={!canEdit || saving}
            onChange={(changeEvent) => setDraft((current) => ({ ...current, note: changeEvent.target.value }))}
          />
        </label>
        {!canEdit && <p className="workspace-timeline-editor__readonly">Nur der Veranstalter kann den Ablauf bearbeiten.</p>}
        {error && <p className="workspace-timeline-editor__error" role="alert">{error}</p>}
        {canEdit && (
          <footer className="workspace-timeline-editor__actions">
            <button type="button" className="workspace-timeline-editor__delete" disabled={saving} onClick={handleDelete}>
              <Trash2 size={15} aria-hidden="true" />
              Löschen
            </button>
            <button type="submit" disabled={!isDirty || saving}>
              <Save size={15} aria-hidden="true" />
              {saving ? 'Wird gespeichert …' : 'Änderungen speichern'}
            </button>
          </footer>
        )}
      </form>
    </section>
  );
}
