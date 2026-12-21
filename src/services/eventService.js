const API_BASE = '/api';

import {
  getProfilesDb,
  saveEvent as saveEventDb
} from './apiService.js';

const EVENTS_KEY = 'gigsda_events';

const imageFields = { banner: 'promoImage', flyer: 'flyerImage', ticket: 'ticketImage' };

function mergeImageState(event, incoming) {
  const promotionData = { ...event.promotionData };
  const imageRevisions = { ...event.imageRevisions };
  for (const [role, field] of Object.entries(imageFields)) {
    const currentVersion = imageRevisions[role] ?? 0;
    const incomingVersion = incoming.imageRevisions?.[role] ?? 0;
    if (incomingVersion < currentVersion) continue;
    if (Object.hasOwn(incoming.promotionData || {}, field)) {
      promotionData[field] = incoming.promotionData[field];
    } else {
      delete promotionData[field];
    }
    imageRevisions[role] = incomingVersion;
  }
  return { ...event, promotionData, imageRevisions };
}

const normalizeEventDate = (value) => {
  if (!value) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value;
  }

  return null;
};

const prepareEventForDb = (event) => {
  const normalizedDate =
    normalizeEventDate(
      event.date ||
      event.event_date
    );

  return {
    ...event,
    owner_id:
      event.ownerId ||
      event.owner_id ||
      null,

    event_date:
      normalizedDate,

    event_type:
      event.type ||
      event.event_type ||
      null,

    updatedAt:
      Date.now()
  };
};

const isMissingOwnerName = (name) =>
  typeof name !== 'string' ||
  !name.trim() ||
  name.trim().toLowerCase() === 'unbekannt';

const getProfileData = (profile) => {
  if (!profile?.profile_json) return profile || {};

  try {
    const data = typeof profile.profile_json === 'string'
      ? JSON.parse(profile.profile_json)
      : profile.profile_json;

    return {
      ...profile,
      ...(data || {}),
      id: profile.id
    };
  } catch {
    return profile;
  }
};

export const eventService = {
  getEvents() {
    return JSON.parse(
      localStorage.getItem(EVENTS_KEY) || '[]'
    );
  },

  saveEvents(events) {
    // Nur lokaler Cache.
    // Keine komplette DB-Massensynchronisierung mehr.
    localStorage.setItem(
      EVENTS_KEY,
      JSON.stringify(events)
    );
  },

  async saveEventImage(eventId, role, url, version) {
    const field = Object.hasOwn(imageFields, role) ? imageFields[role] : null;
    if (!field || !Number.isSafeInteger(version) || version < 0 || typeof url !== 'string') {
      throw new Error('Ungültige Bildänderung.');
    }
    const result = await saveEventDb({ id: eventId, imageUpdate: { role, url, version } });
    if (!result?.success) throw new Error(result?.error || 'Das Eventbild konnte nicht gespeichert werden.');
    if (result.role !== role || result.url !== url || result.version !== version + 1) {
      throw new Error('Der Server hat die Bildänderung nicht eindeutig bestätigt. Bitte lade das Event neu.');
    }
    let event;
    let cacheError = '';
    try {
      const events = this.getEvents();
      event = events.find((item) => String(item?.id) === String(eventId));
      if (!event) throw new Error('Event fehlt im lokalen Cache.');
      const incoming = {
        promotionData: { ...event.promotionData, [field]: url },
        imageRevisions: { ...event.imageRevisions, [role]: result.version }
      };
      event = mergeImageState(event, incoming);
      this.saveEvents(events.map((item) => String(item?.id) === String(eventId) ? event : item));
    } catch (error) {
      console.error('Eventbild gespeichert, aber der lokale Cache konnte nicht aktualisiert werden.', error);
      cacheError = 'Das Bild wurde gespeichert, aber der lokale Cache konnte nicht aktualisiert werden. Bitte lade das Event neu.';
    }
    return { ...result, event, cacheError };
  },

  async saveEvent(event, { updateOnly = false, promotionOnly = false, promotionDateChanged = false, optimistic = true } = {}) {
    if (promotionOnly) {
      try {
        const payload = {
          id: event.id,
          type: 'voting',
          updateOnly: true,
          promotionOnly: true,
          promotionData: event.promotionData,
          venueName: event.venueName,
          venue: event.venue,
          street: event.street,
          zip: event.zip,
          city: event.city,
          lat: event.lat,
          lng: event.lng,
          ...(promotionDateChanged ? {
            event_date: event.event_date,
            displayDate: event.displayDate
          } : {})
        };
        const result = await saveEventDb(payload);
        if (result?.success && result.event) {
          const events = this.getEvents();
          const cachedEvent = events.find((item) => String(item.id) === String(event.id));
          const savedEvent = mergeImageState({ ...event, ...result.event }, cachedEvent || result.event);
          this.saveEvents(events.some((item) => String(item.id) === String(event.id))
            ? events.map((item) => String(item.id) === String(event.id) ? { ...item, ...savedEvent } : item)
            : [savedEvent, ...events]);
          return { ...result, event: savedEvent };
        }
        return result?.success
          ? { success: false, error: 'Der Server hat das aktualisierte Event nicht zurückgegeben.' }
          : result;
      } catch (error) {
        console.error('EVENTSERVICE PROMOTION SAVE FEHLER', error);
        return { success: false, error };
      }
    }

    const events =
      this.getEvents();

    const eventId =
      event.id ||
      event.eventId ||
      event._id;

    const updatedEvents =
      events.some(ev =>
        ev &&
        (
          ev.id === eventId ||
          ev.eventId === eventId ||
          ev._id === eventId
        )
      )
        ? events.map(ev => {
            const evId =
              ev.id ||
              ev.eventId ||
              ev._id;

            return String(evId) === String(eventId)
              ? mergeImageState({ ...ev, ...event }, ev)
              : ev;
          })
        : [
            event,
            ...events
          ];

    if (optimistic) {
      localStorage.setItem(EVENTS_KEY, JSON.stringify(updatedEvents));
    }

    try {
      const result =
        await saveEventDb(
          {
            ...prepareEventForDb(event),
            ...(updateOnly ? { updateOnly: true } : {})
          }
        );

      if (result?.success && (!optimistic || result.imageState)) {
        try {
          const latestEvents = this.getEvents();
          let savedEvent = result.reservationAvailability
            ? {
                ...event,
                promotionData: { ...event.promotionData, ticketStatus: result.reservationAvailability.status || '' },
                reservationAvailability: result.reservationAvailability
              }
            : event;
          if (result.imageState) {
            const cachedEvent = latestEvents.find((item) => item && String(item.id || item.eventId || item._id) === String(eventId));
            const currentImages = cachedEvent || savedEvent;
            savedEvent = mergeImageState(savedEvent, mergeImageState(currentImages, result.imageState));
          }
          this.saveEvents(latestEvents.some((item) => item && String(item.id || item.eventId || item._id) === String(eventId))
            ? latestEvents.map((item) => item && String(item.id || item.eventId || item._id) === String(eventId) ? { ...item, ...savedEvent } : item)
            : [...latestEvents, savedEvent]);
          return { ...result, event: savedEvent };
        } catch (error) {
          console.error('Event wurde gespeichert, aber der lokale Cache konnte nicht aktualisiert werden.', error);
          return { ...result, cacheError: 'Das Event wurde gespeichert, aber der lokale Cache konnte nicht aktualisiert werden.' };
        }
      }
      return result;
    } catch (e) {
      console.error(
        'EVENTSERVICE SAVE SINGLE EVENT DB FEHLER ❌',
        e
      );

      return {
        success: false,
        error: e
      };
    }
  },

  async syncFromDb() {
    try {

      const response = await fetch(
        `${API_BASE}/getEvents.php`
      );

      const text = await response.text();

      const data = JSON.parse(text);

      const dbEvents =
        data.events || [];

      const eventsNeedingOwnerName = dbEvents.some(event =>
        isMissingOwnerName(event.ownerName) &&
        (event.ownerId || event.owner_id)
      );

      let profilesById = new Map();
      if (eventsNeedingOwnerName) {
        try {
          const profiles = await getProfilesDb();
          profilesById = new Map(
            profiles
              .filter(profile => profile?.id != null)
              .map(profile => [
                String(profile.id),
                getProfileData(profile)
              ])
          );
        } catch (e) {
          console.error(
            'EVENT OWNER PROFILE LOOKUP FEHLER',
            e
          );
        }
      }

      const eventsWithOwnerNames = dbEvents.map(event => {
        if (!isMissingOwnerName(event.ownerName)) return event;

        const ownerId = event.ownerId || event.owner_id;
        const ownerProfile = ownerId != null
          ? profilesById.get(String(ownerId))
          : null;
        const ownerName =
          ownerProfile?.name ||
          ownerProfile?.display_name ||
          ownerProfile?.Klarname ||
          ownerProfile?.user_name ||
          ownerProfile?.project_name;

        return ownerName
          ? {
              ...event,
              ownerName
            }
          : event;
      });

      localStorage.setItem(
        EVENTS_KEY,
        JSON.stringify(eventsWithOwnerNames)
      );

      return eventsWithOwnerNames;

    } catch (e) {
      console.error(
        'EVENTSERVICE SYNC DB FEHLER ❌',
        e
      );

      return this.getEvents();
    }
  }
};