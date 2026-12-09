export function sameDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function parseEventDate(value) {
  if (!value) return null;

  const [year, month, day] = value.split('-').map(Number);

  if (!year || !month || !day) return null;

  return new Date(year, month - 1, day);
}

export function getCalendarMonthCounts({ month, events, freeSpots, privateEntries, isWithinRadius }) {
  const isInMonth = (value) => {
    const date = parseEventDate(value);
    return date && date.getFullYear() === month.getFullYear() && date.getMonth() === month.getMonth();
  };
  const counts = { events: 0, freeSpots: 0, votings: 0, privateEntries: 0 };

  for (const event of events) {
    if (!isInMonth(event.event_date) || !isWithinRadius(event.lat, event.lng)) continue;
    if ((event.event_type || event.type) === 'voting') counts.votings++;
    else counts.events++;
  }
  for (const spot of freeSpots) {
    if (isInMonth(spot.spot_date) && isWithinRadius(spot.lat, spot.lng)) counts.freeSpots++;
  }
  counts.privateEntries = privateEntries.filter((entry) => isInMonth(entry.date)).length;
  return counts;
}
