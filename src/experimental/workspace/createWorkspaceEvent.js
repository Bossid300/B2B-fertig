import { saveEvent } from '../../services/apiService.js';

export async function createWorkspaceEvent(values, profileId, ownerName) {
  if (!profileId) {
    throw new Error('Bitte melde dich an, um ein Event anzulegen.');
  }

  if (!/^EVT-\d{4}$/.test(values.id || '')) {
    throw new Error('Die Event-ID ist ungültig. Bitte versuche es erneut.');
  }

  const category = {
    Clubshows: 'Clubshow',
    Festivals: 'Festival',
    OpenAirs: 'Open Air'
  }[values.category] || values.category;

  const event = {
    ...values,
    type: category,
    category,
    ownerId: profileId,
    ownerName: ownerName || 'Unbekannt',
    crewIds: [profileId],
    logistics: {
      setup: false,
      power: false,
      catering: false,
      security: false
    }
  };

  const result = await saveEvent({ ...event, createOnly: true });
  if (result?.success !== true) {
    throw new Error(result?.error || 'Das Event konnte nicht gespeichert werden.');
  }

  return event;
}
