import { useState } from 'react';
import { Clock, Search } from 'lucide-react';

export default function TimelineTab({
  items = [],
  selectedItemId,
  onSelect,
}) {
  const [search, setSearch] = useState('');
  const filteredItems = items.filter((item) => (
    `${item.task || ''} ${item.time || ''} ${item.note || ''}`
      .toLowerCase()
      .includes(search.trim().toLowerCase())
  ));

  return (
    <section className="workspace-timeline-list" aria-labelledby="workspace-timeline-list-title">
      <header className="workspace-timeline-list__header">
        <div>
          <p>EVENT-ABLAUF</p>
          <h2 id="workspace-timeline-list-title">Programmpunkte</h2>
        </div>
        <span>{items.length}</span>
      </header>
      <label className="workspace-timeline-list__search">
        <Search size={14} aria-hidden="true" />
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Ablauf durchsuchen"
          aria-label="Programmpunkte durchsuchen"
        />
      </label>
      {filteredItems.length > 0 ? (
        <ol className="workspace-timeline-list__items">
          {filteredItems.map((item, index) => (
            <li key={item.id ?? `${item.time}-${item.task}-${index}`}>
              <button
                type="button"
                className={String(selectedItemId) === String(item.id) ? 'is-selected' : ''}
                aria-pressed={String(selectedItemId) === String(item.id)}
                onClick={() => onSelect(item)}
              >
                <span className="workspace-timeline-list__time">
                  <Clock size={13} aria-hidden="true" />
                  {item.time || '—'}
                </span>
                <strong>{item.task || 'Unbenannter Programmpunkt'}</strong>
                {item.note && <span className="workspace-timeline-list__note">{item.note}</span>}
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <p className="workspace-timeline-list__empty">
          {items.length > 0 ? 'Keine passenden Programmpunkte gefunden.' : 'Noch keine Programmpunkte geplant.'}
        </p>
      )}
    </section>
  );
}
