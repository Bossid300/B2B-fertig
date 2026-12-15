const API_BASE = '/api';

import {
  getProfilesDb,
  saveEvent as saveEventDb
} from './apiService.js';

const EVENTS_KEY = 'gigsda_events';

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
          const savedEvent = { ...event, ...result.event };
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
              ? {
                  ...ev,
                  ...event
                }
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

      if (!optimistic && result?.success) {
        try {
          const latestEvents = this.getEvents();
          const savedEvent = result.reservationAvailability
            ? {
                ...event,
                promotionData: { ...event.promotionData, ticketStatus: result.reservationAvailability.status || '' },
                reservationAvailability: result.reservationAvailability
              }
            : event;
          this.saveEvents(latestEvents.some((item) => item && String(item.id || item.eventId || item._id) === String(eventId))
            ? latestEvents.map((item) => item && String(item.id || item.eventId || item._id) === String(eventId) ? { ...item, ...savedEvent } : item)
            : [...latestEvents, savedEvent]);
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