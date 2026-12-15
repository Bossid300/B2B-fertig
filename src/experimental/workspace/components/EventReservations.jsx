import { Search, Ticket } from 'lucide-react';
import { hasReservationCapacity } from '../../../utils/reservationCapacity.js';
import { reservationStatusLabel, reservationStatuses } from './reservationFilters.js';

const statusColors = {
  RESERVED: 'yellow',
  PAID: 'blue',
  CHECKED_IN: 'green',
  CHECKED_OUT: 'purple',
  CANCELLED: 'red',
};

export function ReservationCount({ reservations, error, capacity }) {
  const tickets = reservations?.reduce((total, reservation) =>
    ['RESERVED', 'PAID', 'CHECKED_IN', 'CHECKED_OUT'].includes(reservation.status)
      ? total + Number(reservation.quantity)
      : total, 0);
  const paid = reservations?.filter((reservation) =>
    ['PAID', 'CHECKED_IN', 'CHECKED_OUT'].includes(reservation.status)).length;
  const capacityMissing = capacity == null || capacity === '';
  const capacityValid = hasReservationCapacity(capacity);
  const free = capacityMissing ? '—'
    : !capacityValid ? 'Ungültig'
      : error ? '!'
        : reservations === null ? '…' : Math.max(0, Number(capacity) - tickets);
  return (
    <>
      <div className="event-info__kpi-card">
        <span className="event-info__kpi-label">Reserviert</span>
        <strong className="event-info__kpi-value" aria-label={error ? 'Laden fehlgeschlagen' : undefined}>
          {error ? '!' : reservations === null ? '…' : reservations.length}
        </strong>
      </div>
      <div className="event-info__kpi-card">
        <span className="event-info__kpi-label">Bezahlt</span>
        <strong className="event-info__kpi-value" aria-label={error ? 'Laden fehlgeschlagen' : undefined}>
          {error ? '!' : reservations === null ? '…' : paid}
        </strong>
      </div>
      <div className="event-info__kpi-card">
        <span className="event-info__kpi-label">Tickets</span>
        <strong className="event-info__kpi-value" aria-label={error ? 'Laden fehlgeschlagen' : undefined}>
          {error ? '!' : reservations === null ? '…' : tickets}
        </strong>
      </div>
      <div className="event-info__kpi-card">
        <span className="event-info__kpi-label">Kontingent</span>
        <strong className="event-info__kpi-value">
          {capacityMissing ? '—' : capacityValid ? capacity : 'Ungültig'}
        </strong>
      </div>
      <div className="event-info__kpi-card">
        <span className="event-info__kpi-label">Frei</span>
        <strong className="event-info__kpi-value" aria-label={capacityValid && error ? 'Laden fehlgeschlagen' : undefined}>
          {free}
        </strong>
      </div>
    </>
  );
}

export function ReservationFilters({ status, onStatusChange, search, onSearchChange }) {
  return (
    <div className="workspace-tab-panel">
      <label className="workspace-search">
        <Search size={16} aria-hidden="true" />
        <input type="search" value={search} onChange={(event) => onSearchChange(event.target.value)} placeholder="Reservierungen durchsuchen" aria-label="Reservierungen durchsuchen" />
      </label>
      <nav className="workspace-tabs workspace-reservation-filters" aria-label="Reservierungen filtern">
        {reservationStatuses.map((item) => (
          <button type="button" key={item.value} className={`workspace-tab${status === item.value ? ' is-active' : ''}`} aria-pressed={status === item.value} onClick={() => onStatusChange(item.value)}>
            {item.label}
          </button>
        ))}
      </nav>
    </div>
  );
}

export default function EventReservations({ reservations, error, onRetry, selectedId, onSelect, filtered }) {
  return (
    <section className="workspace-canvas workspace-reservations" aria-labelledby="workspace-reservations-title">
      <h2 id="workspace-reservations-title">Reservierungen</h2>
      {error ? (
        <div>
          <p role="alert" className="text-rose-300">{error}</p>
          <button type="button" onClick={onRetry} className="mt-3 underline">Erneut versuchen</button>
        </div>
      ) : reservations === null ? (
        <p role="status">Reservierungen werden geladen …</p>
      ) : reservations.length === 0 ? (
        <p>{filtered ? 'Keine passenden Reservierungen gefunden.' : 'Noch keine Reservierungen vorhanden.'}</p>
      ) : (
        <ul className="workspace-reservations__list">
          {reservations.map((reservation) => (
            <li key={reservation.id}>
              <button type="button" className={`workspace-source-card workspace-source-card--no-drag workspace-reservations__card${selectedId != null && String(selectedId) === String(reservation.id) ? ' is-selected' : ''}`} aria-pressed={selectedId != null && String(selectedId) === String(reservation.id)} onClick={() => onSelect(reservation)}>
                <span className="workspace-source-card__text">
                  <strong>{reservation.name}</strong>
                  <span className="workspace-reservations__meta">
                    <Ticket size={14} aria-hidden="true" />
                    {reservation.quantity} {Number(reservation.quantity) === 1 ? 'Ticket' : 'Tickets'}
                  </span>
                  <span className="workspace-reservations__meta">
                    <span aria-hidden="true" className={`workspace-source-card__status workspace-source-card__status--${statusColors[reservation.status] || 'gray'}`} />
                    {reservationStatusLabel(reservation.status)}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
