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

function getCalendarMonthItems({ month, events, freeSpots, isWithinRadius }) {
  const isInMonth = (value) => {
    const date = parseEventDate(value);
    return date && date.getFullYear() === month.getFullYear() && date.getMonth() === month.getMonth();
  };
  const items = { events: [], freeSpots: [], votings: [] };

  for (const event of events) {
    if (!isInMonth(event.event_date) || !isWithinRadius(event.lat, event.lng)) continue;
    if ((event.event_type || event.type) === 'voting') items.votings.push(event);
    else items.events.push(event);
  }
  for (const spot of freeSpots) {
    if (isInMonth(spot.spot_date) && isWithinRadius(spot.lat, spot.lng)) items.freeSpots.push(spot);
  }
  return items;
}

export function getCalendarMonthCounts({ month, events, freeSpots, privateEntries, isWithinRadius }) {
  const items = getCalendarMonthItems({ month, events, freeSpots, isWithinRadius });
  return {
    events: items.events.length,
    freeSpots: items.freeSpots.length,
    votings: items.votings.length,
    privateEntries: privateEntries.filter((entry) => {
      const date = parseEventDate(entry.date);
      return date && date.getFullYear() === month.getFullYear() && date.getMonth() === month.getMonth();
    }).length,
  };
}

export function getCalendarMonthAvatars({ month, events, freeSpots, profiles, isWithinRadius }) {
  const items = getCalendarMonthItems({ month, events, freeSpots, isWithinRadius });
  const profilesById = new Map(profiles.map((profile) => [String(profile.id), profile]));
  const avatars = {};

  for (const [type, entries] of Object.entries(items)) {
    const seen = new Set();
    avatars[type] = [];
    for (const entry of entries) {
      const ownerId = entry.owner_id ?? entry.ownerId;
      if (ownerId == null || seen.has(String(ownerId))) continue;
      const profile = profilesById.get(String(ownerId));
      if (!profile) continue;
      seen.add(String(ownerId));
      avatars[type].push({
        id: profile.id,
        name: profile.name || profile.display_name || profile.Klarname || profile.project_name || profile.user_name || 'Profil',
        avatarUrl: profile.show_stamm === false || profile.show_avatarUrl === false
          ? ''
          : profile.avatarMediaUrl || profile.avatarUrl || '',
      });
    }
  }
  return avatars;
}
