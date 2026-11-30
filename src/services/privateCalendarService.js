export const PRIVATE_TYPES = {
  closed: { label: 'Geschlossen', icon: '🔒' },
  private: { label: 'Privat', icon: '🏠' },
  unavailable: { label: 'Nicht verfügbar', icon: '🚫' },
  vacation: { label: 'Urlaub', icon: '🏖' },
};

async function request(profileId, body, signal) {
  const response = await fetch('/api/privateCalendar.php', {
    method: body ? 'POST' : 'GET',
    credentials: 'same-origin',
    headers: {
      'X-Expected-Profile-Id': String(profileId),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal,
  });
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error('Ungültige Antwort vom privaten Kalender.');
  }
  if (!response.ok || !data.success) {
    throw new Error(data.error || 'Der private Kalender ist nicht erreichbar.');
  }
  return data;
}

export const privateCalendarService = {
  list: async (profileId, signal) => {
    const data = await request(profileId, null, signal);
    if (!Array.isArray(data.entries) || !Array.isArray(data.events) || !Array.isArray(data.freeSpots)) {
      throw new Error('Die Antwort des privaten Kalenders ist unvollständig. Bitte die API aktualisieren.');
    }
    return data;
  },
  save: (profileId, date, type) => request(profileId, { action: 'save', date, type }),
  remove: (profileId, date) => request(profileId, { action: 'delete', date }),
};
