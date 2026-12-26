import React, { useEffect, useMemo, useRef, useState } from 'react';
import { eventService } from './services/eventService';
import { freeSpotService } from './services/freeSpotService';
import { getProfiles, saveCrewRequest } from './services/apiService';
import { distanceKm } from './services/geoService';
import { useBaseCoordinates } from './hooks/useBaseCoordinates';
import { privateCalendarService } from './services/privateCalendarService';
import { sameDay, dateKey, parseEventDate, getCalendarMonthCounts, getCalendarMonthAvatars } from './calendarDates';
import { CalendarHeader, CalendarFilters } from './CalendarHeader';
import CalendarGrid from './CalendarGrid';
import CalendarDetails from './CalendarDetails';
import { CreateFreeSpotModal, CalendarModals } from './CalendarModals';
import CreateEventForm from './CreateEventForm';
import { createWorkspaceEvent } from './experimental/workspace/createWorkspaceEvent';
import { subscriptionService } from '../moduls/subscriptions/subscriptionService';

function createMonthGrid(monthDate) {
  const year = monthDate.getFullYear();
  const month = monthDate.getMonth();

  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);

  // JS: Sonntag = 0
  // Kalender: Montag = 0
  const startOffset = (firstDay.getDay() + 6) % 7;

  const daysInMonth = lastDay.getDate();
  const cells = [];

  for (let i = startOffset - 1; i >= 0; i--) {
    const date = new Date(year, month, -i);

    cells.push({
      date,
      currentMonth: false,
    });
  }

  for (let day = 1; day <= daysInMonth; day++) {
    cells.push({
      date: new Date(year, month, day),
      currentMonth: true,
    });
  }

  let nextDay = 1;

  while (cells.length < 42) {
    cells.push({
      date: new Date(year, month + 1, nextDay++),
      currentMonth: false,
    });
  }

  return cells;
}

export default function CalendarPage({
  setView,
  currentProfileId,
  currentProfileType,
  currentProfile,
  isGuest = false,
}) {

  const [events, setEvents] = useState([]);
  const [eventsLoading, setEventsLoading] = useState(true);

  const [freeSpots, setFreeSpots] = useState([]);
  const [freeSpotsLoading, setFreeSpotsLoading] = useState(true);

  const [showFreeSpotForm, setShowFreeSpotForm] = useState(false);
  const [showEventForm, setShowEventForm] = useState(false);
  const [eventCreationNotice, setEventCreationNotice] = useState('');
  const [showVotingForm, setShowVotingForm] = useState(false);
  const [showVotingOverview, setShowVotingOverview] = useState(false);
  const [editingFreeSpot, setEditingFreeSpot] = useState(null);

  const [profiles, setProfiles] = useState([]);
  const [portfolioProfileId, setPortfolioProfileId] = useState(null);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [selectedVotingId, setSelectedVotingId] = useState(null);
  const [selectedFreeSpot, setSelectedFreeSpot] = useState(null);
  const [activeFreeSpotRequest, setActiveFreeSpotRequest] = useState(null);
  const [freeSpotRequestNote, setFreeSpotRequestNote] = useState('');
  const [freeSpotRequestError, setFreeSpotRequestError] = useState('');
  const [isSendingFreeSpotRequest, setIsSendingFreeSpotRequest] = useState(false);

  useEffect(() => {
    const loadCalendarData = async () => {
      try {
        const [dbEvents, dbFreeSpots, dbProfiles] = await Promise.all([
          eventService.syncFromDb(),
          freeSpotService.getFreeSpots(),
          getProfiles(),
        ]);

        setEvents(
          dbEvents.filter((evt) => evt && evt.title)
        );

        setFreeSpots(
          dbFreeSpots.filter((spot) => spot && spot.title)
        );

        
        const normalizedProfiles = dbProfiles.map((profile) => {
          let profileData = {};

          try {
            profileData = profile.profile_json
              ? JSON.parse(profile.profile_json)
              : {};
          } catch (e) {
            console.error('PROFILE JSON FEHLER', e);
          }

          return {
            ...profile,
            ...profileData,
            role: profile.role,
            type: profile.type,
          };
        });

        setProfiles(normalizedProfiles);


      } catch (e) {
        console.error('CALENDAR DATEN FEHLER', e);
      } finally {
        setEventsLoading(false);
        setFreeSpotsLoading(false);
      }
    };

    loadCalendarData();
  }, []);


  const today = new Date();

  const [currentMonth, setCurrentMonth] = useState(
    new Date(today.getFullYear(), today.getMonth(), 1)
  );

  const [selectedDate, setSelectedDate] = useState(today);
  const [activeFilter, setActiveFilter] = useState('all');
  const [privateData, setPrivateData] = useState(null);
  const [privateRetry, setPrivateRetry] = useState(0);
  const detailPanelRef = useRef(null);

  useEffect(() => {
    if (isGuest || !currentProfileId) return undefined;
    const controller = new AbortController();
    const loadPrivateEntries = async () => {
      setPrivateData({ profileId: currentProfileId, status: 'loading', entries: [] });
      try {
        const result = await privateCalendarService.list(currentProfileId, controller.signal);
        if (!controller.signal.aborted) {
          setPrivateData({
            profileId: currentProfileId,
            status: 'ready',
            entries: result.entries,
            events: result.events,
            freeSpots: result.freeSpots,
          });
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setPrivateData({ profileId: currentProfileId, status: 'error', entries: [], error: error.message });
        }
      }
    };
    loadPrivateEntries();
    return () => controller.abort();
  }, [currentProfileId, isGuest, privateRetry]);

  const privateStatus = isGuest || !currentProfileId
    ? 'unavailable'
    : privateData?.profileId === currentProfileId
      ? privateData.status
      : 'loading';
  const privateReady = activeFilter === 'private' && !isGuest &&
    privateData?.profileId === currentProfileId && privateData.status === 'ready';
  const privateEntries = privateReady ? privateData.entries : [];
  const privateEvents = privateReady ? privateData.events : [];
  const privateFreeSpots = privateReady ? privateData.freeSpots : [];
  const selectedPrivateEntry = privateEntries.find((entry) => entry.date === dateKey(selectedDate));
  const selectedPrivateEvents = privateEvents.filter((event) => event.event_date === dateKey(selectedDate));
  const selectedPrivateFreeSpots = privateFreeSpots.filter((spot) => spot.spot_date === dateKey(selectedDate));

  const updatePrivateEntry = (date, entry) => {
    setPrivateData((previous) => {
      if (!previous || previous.profileId !== currentProfileId) return previous;
      return {
        ...previous,
        entries: [...previous.entries.filter((item) => item.date !== date), ...(entry ? [entry] : [])],
      };
    });
  };

  const [searchRadius, setSearchRadius] = useState(50);
  const [baseLocation, setBaseLocation] = useState('Braunau');
  const baseCoordinates = useBaseCoordinates(baseLocation);


  const calendarDays = useMemo(
    () => createMonthGrid(currentMonth),
    [currentMonth]
  );

  const { monthCounts, monthAvatars } = useMemo(() => {
    const options = {
      month: currentMonth,
      events,
      freeSpots,
      privateEntries: privateStatus === 'ready' ? privateData.entries : [],
      isWithinRadius: (lat, lng) => {
        if (!baseCoordinates?.lat || !baseCoordinates?.lng || !lat || !lng) return true;
        return distanceKm(baseCoordinates.lat, baseCoordinates.lng, lat, lng) <= searchRadius;
      },
    };
    return {
      monthCounts: getCalendarMonthCounts(options),
      monthAvatars: getCalendarMonthAvatars({ ...options, profiles }),
    };
  }, [currentMonth, events, freeSpots, privateStatus, privateData, baseCoordinates, searchRadius, profiles]);

  const previousMonth = () => {
    setCurrentMonth(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
    );
  };

  const nextMonth = () => {
    setCurrentMonth(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
    );
  };

  const goToday = () => {
    const now = new Date();

    setCurrentMonth(
      new Date(now.getFullYear(), now.getMonth(), 1)
    );

    setSelectedDate(now);
  };

  const selectDate = (date) => {
    setSelectedDate(date);
    if (activeFilter === 'private' && window.innerWidth < 1280) {
      detailPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    if (
      date.getMonth() !== currentMonth.getMonth() ||
      date.getFullYear() !== currentMonth.getFullYear()
    ) {
      setCurrentMonth(
        new Date(date.getFullYear(), date.getMonth(), 1)
      );
    }
  };

  const selectedDateLabel = selectedDate.toLocaleDateString('de-DE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });



  const selectedDayEvents =
    activeFilter === 'all' ||
    activeFilter === 'events' ||
    activeFilter === 'voting'
      ? events.filter((event) => {

          const isVotingEvent =
            (event.event_type || event.type) === 'voting';
          if (activeFilter === 'voting' && !isVotingEvent) return false;
          if (activeFilter === 'events' && isVotingEvent) return false;

          const eventDate =
            parseEventDate(event.event_date);

          const sameDate =
            eventDate &&
            sameDay(eventDate, selectedDate);

          if (!sameDate) return false;

          // Noch keine Basis-Koordinaten?
          if (
            !baseCoordinates?.lat ||
            !baseCoordinates?.lng
          ) {
            return true;
          }

          // Event hat keine Koordinaten?
          if (
            !event?.lat ||
            !event?.lng
          ) {
            return true;
          }

          const eventDistance =
            distanceKm(
              baseCoordinates.lat,
              baseCoordinates.lng,
              event.lat,
              event.lng
            );

          return eventDistance <= searchRadius;

        })
      : [];


  const selectedDayFreeSpots =
    activeFilter === 'all' || activeFilter === 'freeSpots'
      ? freeSpots.filter((spot) => {

          const spotDate =
            parseEventDate(spot.spot_date);

          const sameDate =
            spotDate &&
            sameDay(spotDate, selectedDate);

          if (!sameDate) return false;

          if (
            !baseCoordinates?.lat ||
            !baseCoordinates?.lng
          ) {
            return true;
          }

          // alte Spots ohne Koordinaten
          if (
            !spot?.lat ||
            !spot?.lng
          ) {
            return true;
          }

          const spotDistance =
            distanceKm(
              baseCoordinates.lat,
              baseCoordinates.lng,
              spot.lat,
              spot.lng
            );

          return spotDistance <= searchRadius;

      })
      : [];

  const getFreeSpotOwner = (spot) => {
    return profiles.find(
      (profile) =>
        String(profile.id) === String(spot.owner_id)
    );
  };

  const handleFreeSpotRequest = async (event) => {
    event.preventDefault();

    if (!activeFreeSpotRequest || !currentProfileId) {
      setFreeSpotRequestError('Bitte melde dich an, um eine Anfrage zu senden.');
      return;
    }

    const spot = activeFreeSpotRequest;
    const owner = getFreeSpotOwner(spot);
    const requester =
      profiles.find(
        (profile) => String(profile.id) === String(currentProfileId)
      );
    const now = Date.now();

    setIsSendingFreeSpotRequest(true);
    setFreeSpotRequestError('');

    try {
      const result = await saveCrewRequest({
        requestId: `REQ-${now}-${Math.floor(Math.random() * 1000)}`,
        requestType: 'free_spot',
        source: 'calendar_free_spot',
        eventId: `free-spot-${spot.id}`,
        eventName: `Free Spot: ${spot.title}`,
        date: spot.spot_date || 'Termin auf Anfrage',
        requestedProfileId: spot.owner_id,
        requestedProfileName:
          owner?.name ||
          owner?.klarname ||
          owner?.display_name ||
          String(spot.owner_id),
        requestedProfileRole:
          owner?.role ||
          owner?.type ||
          owner?.gewerk ||
          'Location',
        requestedProfileCity:
          owner?.city ||
          owner?.ort ||
          spot.region ||
          '',
        requesterProfileId: currentProfileId,
        requesterProfileName:
          requester?.name ||
          requester?.klarname ||
          localStorage.getItem('gigsda_user_name') ||
          'Mitglied',
        requesterName:
          requester?.name ||
          requester?.klarname ||
          localStorage.getItem('gigsda_user_name') ||
          'Mitglied',
        status: 'pending',
        createdAt: now,
        updatedAt: now,
        note:
          freeSpotRequestNote.trim() ||
          `Anfrage zum Free Spot "${spot.title}".`,
      });

      if (!result?.success) {
        throw new Error(result?.error || 'Die Anfrage konnte nicht gesendet werden.');
      }

      window.dispatchEvent(new CustomEvent('request-sent'));
      window.dispatchEvent(new CustomEvent('route-change'));
      setActiveFreeSpotRequest(null);
      setFreeSpotRequestNote('');
    } catch (error) {
      console.error('FREE SPOT ANFRAGE FEHLER', error);
      setFreeSpotRequestError(
        error.message || 'Die Anfrage konnte nicht gesendet werden.'
      );
    } finally {
      setIsSendingFreeSpotRequest(false);
    }
  };

  const refreshVotingEvents = async () => {
    const updatedEvents = await eventService.syncFromDb();
    setEvents(updatedEvents.filter((event) => event && event.title));
  };

  const handleVotingPublished = async () => {
    setShowVotingForm(false);
    setActiveFilter('voting');
    await refreshVotingEvents();
  };

  const openEventForm = () => {
    setEventCreationNotice('');
    if (eventsLoading) {
      setEventCreationNotice('Events werden noch geladen. Bitte versuche es gleich erneut.');
      return;
    }
    const activeEvents = events.filter((event) =>
      event.archived !== true &&
      (!event.ownerId || String(event.ownerId) === String(currentProfileId) ||
        event.crewIds?.some((id) => String(id) === String(currentProfileId)))
    );
    if (!subscriptionService.canCreateEvent() || activeEvents.length >= subscriptionService.getLimit('maxEvents')) {
      setEventCreationNotice('Event-Limit erreicht oder Event-Erstellung im aktuellen Tarif nicht verfügbar.');
      return;
    }
    setShowEventForm(true);
  };

  const handleCreateEvent = async (values) => {
    const event = await createWorkspaceEvent(
      values,
      currentProfileId,
      localStorage.getItem('gigsda_user_name')
    );
    const calendarEvent = { ...event, event_date: event.date, event_type: event.type };
    setEvents((current) => [calendarEvent, ...current]);
    try {
      const cachedEvents = eventService.getEvents();
      eventService.saveEvents([calendarEvent, ...cachedEvents]);
    } catch (error) {
      console.error('Kalender: Event wurde gespeichert, aber der lokale Cache konnte nicht aktualisiert werden.', error);
      setEventCreationNotice('Das Event wurde gespeichert, aber der lokale Cache konnte nicht aktualisiert werden.');
    }
    const eventDate = parseEventDate(event.date);
    if (eventDate) {
      setSelectedDate(eventDate);
      setCurrentMonth(new Date(eventDate.getFullYear(), eventDate.getMonth(), 1));
    }
    setActiveFilter('events');
    setShowEventForm(false);
  };

  return (
    <div className="min-h-screen bg-[#030816] text-white">

      <CalendarHeader
        monthCounts={monthCounts}
        monthAvatars={monthAvatars}
        eventsLoading={eventsLoading}
        freeSpotsLoading={freeSpotsLoading}
        privateStatus={privateStatus}
        onPrivateRetry={() => setPrivateRetry((value) => value + 1)}
      />

      <main className="max-w-[1600px] mx-auto p-3 sm:p-6">

        <CalendarFilters
          activeFilter={activeFilter}
          setActiveFilter={setActiveFilter}
          baseLocation={baseLocation}
          setBaseLocation={setBaseLocation}
          searchRadius={searchRadius}
          setSearchRadius={setSearchRadius}
          isGuest={isGuest}
          currentProfileType={currentProfileType}
          setShowFreeSpotForm={setShowFreeSpotForm}
          setShowVotingForm={setShowVotingForm}
          setShowVotingOverview={setShowVotingOverview}
          setShowEventForm={openEventForm}
        />
        {eventCreationNotice && (
          <p role="alert" className="mb-4 text-sm text-amber-300">{eventCreationNotice}</p>
        )}
        {!isGuest && showEventForm && (
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-6"
            onClick={() => setShowEventForm(false)}
          >
            <div className="w-full max-w-2xl" onClick={(event) => event.stopPropagation()}>
              <CreateEventForm
                initialDate={dateKey(selectedDate)}
                onBack={() => setShowEventForm(false)}
                onCreateEvent={handleCreateEvent}
              />
            </div>
          </div>
        )}
        <CreateFreeSpotModal
          isGuest={isGuest}
          currentProfileType={currentProfileType}
          showFreeSpotForm={showFreeSpotForm}
          editingFreeSpot={editingFreeSpot}
          currentProfileId={currentProfileId}
          initialDate={dateKey(selectedDate)}
          setShowFreeSpotForm={setShowFreeSpotForm}
          setEditingFreeSpot={setEditingFreeSpot}
          setFreeSpots={setFreeSpots}
          setSelectedDate={setSelectedDate}
          setCurrentMonth={setCurrentMonth}
          setActiveFilter={setActiveFilter}
        />

        {/* CONTENT */}
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_380px] gap-4">

          <CalendarGrid
            currentMonth={currentMonth}
            previousMonth={previousMonth}
            nextMonth={nextMonth}
            goToday={goToday}
            calendarDays={calendarDays}
            selectedDate={selectedDate}
            today={today}
            privateEntries={privateEntries}
            privateEvents={privateEvents}
            privateFreeSpots={privateFreeSpots}
            activeFilter={activeFilter}
            events={events}
            freeSpots={freeSpots}
            baseCoordinates={baseCoordinates}
            searchRadius={searchRadius}
            selectDate={selectDate}
            isGuest={isGuest}
          />
          <CalendarDetails
            detailPanelRef={detailPanelRef}
            isGuest={isGuest}
            setView={setView}
            selectedDateLabel={selectedDateLabel}
            setSelectedDate={setSelectedDate}
            today={today}
            activeFilter={activeFilter}
            privateData={privateData}
            currentProfileId={currentProfileId}
            setPrivateRetry={setPrivateRetry}
            selectedPrivateEvents={selectedPrivateEvents}
            selectedPrivateFreeSpots={selectedPrivateFreeSpots}
            selectedDate={selectedDate}
            selectedPrivateEntry={selectedPrivateEntry}
            updatePrivateEntry={updatePrivateEntry}
            selectedDayEvents={selectedDayEvents}
            selectedDayFreeSpots={selectedDayFreeSpots}
            setSelectedEvent={setSelectedEvent}
            setSelectedVotingId={setSelectedVotingId}
            getFreeSpotOwner={getFreeSpotOwner}
            setSelectedFreeSpot={setSelectedFreeSpot}
            setPortfolioProfileId={setPortfolioProfileId}
          />
        </div>
      </main>

      <style>{`
        .calendar-nav-btn {
          width: 40px;
          height: 40px;
          border: 1px solid rgb(51 65 85);
          border-radius: 10px;
          color: rgb(203 213 225);
          transition: 0.2s;
        }

        .calendar-nav-btn:hover {
          border-color: rgb(34 211 238);
          color: white;
          background: rgba(34, 211, 238, 0.08);
        }
      `}</style>


      <CalendarModals
        selectedFreeSpot={selectedFreeSpot}
        setSelectedFreeSpot={setSelectedFreeSpot}
        currentProfileId={currentProfileId}
        currentProfile={currentProfile}
        initialVotingDate={dateKey(selectedDate)}
        setEditingFreeSpot={setEditingFreeSpot}
        setShowFreeSpotForm={setShowFreeSpotForm}
        showVotingForm={showVotingForm}
        setShowVotingForm={setShowVotingForm}
        showVotingOverview={showVotingOverview}
        setShowVotingOverview={setShowVotingOverview}
        onVotingPublished={handleVotingPublished}
        onVotingCancelled={refreshVotingEvents}
        onVotingClosed={refreshVotingEvents}
        setFreeSpots={setFreeSpots}
        activeFreeSpotRequest={activeFreeSpotRequest}
        setActiveFreeSpotRequest={setActiveFreeSpotRequest}
        isSendingFreeSpotRequest={isSendingFreeSpotRequest}
        handleFreeSpotRequest={handleFreeSpotRequest}
        getFreeSpotOwner={getFreeSpotOwner}
        freeSpotRequestNote={freeSpotRequestNote}
        setFreeSpotRequestNote={setFreeSpotRequestNote}
        freeSpotRequestError={freeSpotRequestError}
        setFreeSpotRequestError={setFreeSpotRequestError}
        selectedEvent={selectedEvent}
        setSelectedEvent={setSelectedEvent}
        selectedVotingId={selectedVotingId}
        setSelectedVotingId={setSelectedVotingId}
        setView={setView}
        portfolioProfileId={portfolioProfileId}
        setPortfolioProfileId={setPortfolioProfileId}
      />
    </div>
  );
}