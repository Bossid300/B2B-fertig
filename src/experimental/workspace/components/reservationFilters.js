export const reservationStatuses = [
  { value: 'all', label: 'Alle' },
  { value: 'RESERVED', label: 'Reserviert' },
  { value: 'PAID', label: 'Bezahlt' },
  { value: 'CANCELLED', label: 'Storniert' },
  { value: 'CHECKED_IN', label: 'Eingecheckt' },
  { value: 'CHECKED_OUT', label: 'Ausgecheckt' },
];

export function reservationStatusLabel(status) {
  return reservationStatuses.find((item) => item.value === status)?.label || status;
}

export function reservationDate(createdAt) {
  const datePart = typeof createdAt === 'string' && createdAt.match(/^\d{4}-\d{2}-\d{2}(?=[ T]|$)/)?.[0];
  if (!datePart) return 'Datum nicht verfügbar';
  const date = new Date(`${datePart}T00:00:00`);
  if (Number.isNaN(date.getTime())) return 'Datum nicht verfügbar';
  return date.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function filterReservations(reservations, status, search) {
  const term = search.trim().toLocaleLowerCase();
  return reservations.filter((reservation) =>
    (status === 'all' || reservation.status === status) &&
    (!term || [reservation.name, reservation.email, reservation.phone]
      .some((value) => String(value || '').toLocaleLowerCase().includes(term)))
  );
}
