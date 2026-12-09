import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { checklistGroups, getChecklist } from './checklistItems.js';

export default function ChecklistTab({ event, onSave, saving }) {
  const [error, setError] = useState('');
  const [expandedGroups, setExpandedGroups] = useState({});
  const checklist = getChecklist(event.checklist);
  const checklistById = new Map(checklist.map((item) => [item.id, item]));

  const handleChange = async (id, checked) => {
    const updated = checklist.map((item) =>
      item.id === id ? { ...item, checked } : item
    );
    setError('');
    try {
      await onSave(event.id, updated);
    } catch (saveError) {
      console.error('Workspace: Checkliste konnte nicht gespeichert werden.', saveError);
      setError('Die Checkliste konnte nicht gespeichert werden. Bitte versuche es erneut.');
    }
  };

  return (
    <section className="workspace-checklist" aria-labelledby="workspace-checklist-title">
      <h2 id="workspace-checklist-title">Checkliste</h2>
      {error && <p role="alert" className="workspace-checklist__error">{error}</p>}
      {checklistGroups.map((group) => {
        const expanded = Boolean(expandedGroups[group.id]);
        const phase = checklistById.get(group.id);
        return (
          <section key={group.id} className="workspace-checklist__group">
            <div className="workspace-checklist__group-header">
              <input
                type="checkbox"
                aria-label={`${group.title} abgeschlossen`}
                checked={phase.checked}
                disabled={saving}
                onChange={(change) => handleChange(group.id, change.target.checked)}
              />
              <h3>
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-controls={`${group.id}-items`}
                  onClick={() => setExpandedGroups((current) => ({
                    ...current,
                    [group.id]: !current[group.id],
                  }))}
                >
                  {group.title}
                  <ChevronDown size={18} className={expanded ? 'is-expanded' : ''} aria-hidden="true" />
                </button>
              </h3>
            </div>
            <div id={`${group.id}-items`} className="workspace-checklist__items" hidden={!expanded}>
              {group.items.map(([id]) => {
                const item = checklistById.get(id);
                return (
                  <label key={item.id} className="workspace-checklist__item">
                    <input
                      type="checkbox"
                      checked={item.checked}
                      disabled={saving}
                      onChange={(change) => handleChange(item.id, change.target.checked)}
                    />
                    <span>{item.label}</span>
                  </label>
                );
              })}
            </div>
          </section>
        );
      })}
    </section>
  );
}
