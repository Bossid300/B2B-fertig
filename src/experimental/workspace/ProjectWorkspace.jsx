import { useEffect, useMemo, useRef, useState } from 'react';
import { 
  getEvents, 
  getVotingDrafts,
  getEventReservations,
  updateEventReservationStatus,
  getFavorites, 
  getPublicProfiles, 
  saveEvent, 
  saveEventChecklist,
  getCrewRequests, 
  saveCrewRequest, 
  updateCrewRequest,
  deleteCrewRequest
} from '../../services/apiService.js';
import { eventService } from '../../services/eventService.js';
import WorkspaceCanvas from './WorkspaceCanvas.jsx';
import WorkspaceDetailsPanel from './components/WorkspaceDetailsPanel.jsx';
import WorkspaceVoting from './components/WorkspaceVoting.jsx';
import { profileName } from './components/workspaceProfileLabels.js';
import EventInfoBlock from './components/EventInfoBlock.jsx';
import EventReservations, { ReservationCount } from './components/EventReservations.jsx';
import WorkspaceEventDashboard from './components/WorkspaceEventDashboard.jsx';
import WorkspaceTimelineEditor from './components/WorkspaceTimelineEditor.jsx';
import { filterReservations } from './components/reservationFilters.js';
import { hasReservationCapacity } from '../../utils/reservationCapacity.js';
import WorkspaceTabContainer from './WorkspaceTabContainer.jsx';
import ChecklistTab from './tabs/ChecklistTab.jsx';
import { sortTimelineItems } from './tabs/timelineItems.js';
import { createWorkspaceEvent } from './createWorkspaceEvent.js';
import SheetRouter from '../../components/sheets/SheetRouter.jsx';
import { getRoleSheet } from '../../components/sheets/roleSheetMap.js';
import CreateEventForm from '../../CreateEventForm.jsx';
import EventPromotion from '../../EventPromotion.jsx';
import './workspace.css';
import CommunityChat from '../../CommunityChat.jsx';
import BudgetPlanner from '../../components/BudgetPlanner.jsx';


import PortfolioRouter from '../../components/portfolio/PortfolioRouter.jsx';
import UserProfile from '../../UserProfile.jsx';
import LocationProfile from '../../LocationProfile.jsx';
import VerleiherProfile from '../../VerleiherProfile.jsx';
import TechnikerProfile from '../../TechnikerProfile.jsx';
import CaterProfile from '../../CaterProfile.jsx';
import VeranstalterProfile from '../../VeranstalterProfile.jsx';
import LogistikProfile from '../../LogistikProfile.jsx';
import SecurityProfile from '../../SecurityProfile.jsx';
import DesignProfile from '../../DesignProfile.jsx';
import FanProfile from '../../FanProfile.jsx';

const ignorePromotionProgress = () => {};

function parseProfile(profile) {
  if (!profile?.profile_json) return profile || {};

  try {
    const data = typeof profile.profile_json === 'string'
      ? JSON.parse(profile.profile_json)
      : profile.profile_json;
    return { ...profile, ...(data || {}), id: profile.id };
  } catch (error) {
    console.error('Workspace: Profilinformationen konnten nicht gelesen werden.', error);
    return profile;
  }
}

function readActiveEvent() {
  try {
    return JSON.parse(localStorage.getItem('gigsda_active_event') || 'null');
  } catch (error) {
    console.error('Workspace: Aktives Event konnte nicht ausgelesen werden.', error);
    return null;
  }
}

function getProfileEventStatus(profile, activeEvent, favoriteIds, requests) {
  const profileId = String(profile.id);
  
  const request = requests.find(
    r =>
        String(r.eventId) === String(activeEvent?.id) &&
        String(r.requestedProfileId) === profileId
  );

  const crewMember = (activeEvent?.crew || []).find(
    (member) => member?.id != null && String(member.id) === profileId
  );
  
const memberStatus =
    String(crewMember?.status || '')
        .trim()
        .toLowerCase();

  if (['pending', 'angefragt', 'requested'].includes(memberStatus)) {
      return 'Angefragt';
  }

  if (
      ['counter_offer', 'gegenangebot', 'negotiation', 'in_verhandlung']
          .includes(memberStatus)
  ) {
      return 'Verhandlung';
  }

  if (['removed'].includes(memberStatus)) {
      return 'Nicht benötigt';
  }

  if (
      crewMember?.confirmed === true ||
      (activeEvent?.crewIds || []).includes(profileId)
  ) {
      return 'Bestätigt';
  }

  if (['accepted'].includes(memberStatus)) {
      return 'Zusage';
  }

  if (request?.status === 'pending') {
    return 'Angefragt';
  }

  if (request?.status === 'counter_offer') {
      return 'Verhandlung';
  }

  if (request?.status === 'accepted') {
      return 'Zusage';
  }

  if (request?.status === 'declined') {
      return 'Abgesagt';
  }

  // Abgesagt
  if (['rejected', 'abgesagt', 'declined', 'cancelled'].includes(memberStatus)) {
    return 'Abgesagt';
  }

  // Bestätigt
  if (
    crewMember?.confirmed === true ||
    ['accepted', 'confirmed', 'gebucht'].includes(memberStatus) ||
    activeEvent?.acceptedDeals?.[profileId] === true
  ) {
    return 'Bestätigt';
  }

  // In Verhandlung
  if (
    ['counter_offer', 'gegenangebot', 'negotiation', 'in_verhandlung'].includes(memberStatus)
  ) {
    return 'In Verhandlung';
  }

  // Angefragt
  if (['pending', 'angefragt', 'requested'].includes(memberStatus)) {
    return 'Angefragt';
  }

  // Interessant (Default für Crew)
  return 'Interessant';
}

function getDrawerStatusIndicator(profiles, profileStatuses) {
  if (!profiles || profiles.length === 0) return 'gray';
  
  let hasRed = false;    // Offene Einträge
  let hasYellow = false; // Laufende Vorgänge

  for (const profile of profiles) {
    const status = profileStatuses?.get(String(profile.id)) || 'Nicht zugeordnet';
    
    // ROT: Offene Einträge (Nicht zugeordnet, Favorit, Interessant)
    if (['Nicht zugeordnet', 'Favorit', 'Interessant'].includes(status)) {
      hasRed = true;
    }
    // GELB: Laufende Vorgänge (Angefragt, In Verhandlung)
    else if (['Angefragt', 'In Verhandlung', 'Gegenangebot', 'Pending'].includes(status)) {
      hasYellow = true;
    }
    // GRÜN: Bestätigt (bleibt grün)
  }

  // Schlechtester Status gewinnt
  if (hasRed) return 'red';
  if (hasYellow) return 'yellow';
  return 'green';
}



const isEventAccessibleBy = (event, profileId) => {
  if (!profileId) return false;
  const id = String(profileId);
  return (
    String(event.ownerId || event.owner_id) === id ||
    (Array.isArray(event.crewIds) && event.crewIds.some((crewId) => String(crewId) === id))
  );
};

const filterWorkspaceEvents = (eventList = []) => {
  const profileId = localStorage.getItem('gigsda_profile_id');
  return eventList.filter((event) => isEventAccessibleBy(event, profileId));
};

const getWorkspaceEvents = async () => {
  const [events, votingDrafts] = await Promise.all([
    getEvents(),
    localStorage.getItem('gigsda_profile_id')
      ? getVotingDrafts()
      : Promise.resolve([])
  ]);
  return filterWorkspaceEvents([...events, ...votingDrafts]);
};

export default function ProjectWorkspace({
  onOpenProfile,
  onOpenPortfolio,
  onLogin
}) {
  const [profiles, setProfiles] = useState([]);
  const [favoriteIds, setFavoriteIds] = useState([]);
  const [events, setEvents] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [eventCreationNotice, setEventCreationNotice] = useState('');
  const [votingRefreshError, setVotingRefreshError] = useState('');
  const [selectedProfile, setSelectedProfile] = useState(null);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [selectedCardId, setSelectedCardId] = useState(null);
  const [activeEventRef, setActiveEventRef] = useState(() => readActiveEvent());
  const [openSheetProfile, setOpenSheetProfile] = useState(null);
  const [openPortfolioProfile, setOpenPortfolioProfile] = useState(null);
  const [chatTarget, setChatTarget] = useState(null);
  const [openProfileModal, setOpenProfileModal] = useState(null);
  const [openEventCreation, setOpenEventCreation] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [activeTab, setActiveTab] = useState('events');
  const [hasCommunicationUnread, setHasCommunicationUnread] = useState(false);
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [promotionEventId, setPromotionEventId] = useState(null);
  const [promotionCheckTarget, setPromotionCheckTarget] = useState(null);
  const [votingContentTarget, setVotingContentTarget] = useState(null);
  const [promotionPreviewTarget, setPromotionPreviewTarget] = useState(null);
  const [selectedDocument, setSelectedDocument] = useState(null);
  const [tableDocuments, setTableDocuments] = useState([]);
  const [savingChecklistIds, setSavingChecklistIds] = useState([]);
  const [reservationResult, setReservationResult] = useState(null);
  const [votingInvitationsResult, setVotingInvitationsResult] = useState(null);
  const [reservationRefresh, setReservationRefresh] = useState(0);
  const [reservationStatus, setReservationStatus] = useState('all');
  const [reservationSearch, setReservationSearch] = useState('');
  const [reservationSelection, setReservationSelection] = useState(null);
  const [timelineSelection, setTimelineSelection] = useState({ eventId: null, itemId: null });
  const [reservationMutation, setReservationMutation] = useState(null);
  const reservationMutationBusy = useRef(false);
  const chatRequestSequence = useRef(0);
  const checklistSaves = useRef(new Set());
  
  useEffect(() => {
    // Höre auf Änderungen in localStorage (für externe Updates)
    const handleStorageChange = () => {
      setActiveEventRef(readActiveEvent());
    };
    
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const profileId = localStorage.getItem('gigsda_profile_id');

    async function loadWorkspaceData() {
      try {
        const [publicProfiles, workspaceEvents, favorites, requestsList] = await Promise.all([
          getPublicProfiles(),
          getWorkspaceEvents(),
          profileId ? getFavorites(profileId) : Promise.resolve([]),
          getCrewRequests()
        ]);

        if (cancelled) return;
        setProfiles(publicProfiles.map(parseProfile));

        setEvents(workspaceEvents);
        setFavoriteIds(favorites.map((item) => String(item.favorite_profile_id)));
        setRequests(requestsList);
      } catch (error) {
        console.error('Workspace: Daten konnten nicht geladen werden.', error);
        if (!cancelled) setLoadError('Die Workspace-Daten konnten nicht geladen werden.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadWorkspaceData();
    return () => {
      cancelled = true;
    };
  }, []);

  const activeEvent = useMemo(() => {
    if (!activeEventRef?.id) return null;
    return events.find((event) =>
      [event.id, event.eventId, event._id]
        .some((id) => id != null && String(id) === String(activeEventRef.id))
    ) || null;
  }, [activeEventRef, events]);
  const profileId = localStorage.getItem('gigsda_profile_id');
  const ownsActiveEvent = Boolean(
    activeEvent && profileId &&
    String(activeEvent.ownerId || activeEvent.owner_id) === String(profileId)
  );
  const ownsActiveVoting = Boolean(
    activeEvent &&
    (activeEvent.type === 'voting' || activeEvent.event_type === 'voting') &&
    profileId &&
    String(activeEvent.ownerId || activeEvent.owner_id) === String(profileId)
  );
  const timelineItems = useMemo(
    () => sortTimelineItems(activeEvent?.timeline),
    [activeEvent?.timeline]
  );
  const selectedTimelineItem = timelineSelection.eventId === String(activeEvent?.id)
    ? timelineItems.find((item) => String(item.id) === timelineSelection.itemId) || timelineItems[0] || null
    : timelineItems[0] || null;
  const selectedTimelineOrder = selectedTimelineItem
    ? timelineItems.findIndex((item) => String(item.id) === String(selectedTimelineItem.id)) + 1
    : null;
  const reservationEventId = ownsActiveEvent && (activeEvent.event_type || activeEvent.type) !== 'voting'
    ? String(activeEvent.id)
    : null;
  const reservationsEnabled = Boolean(reservationEventId && hasReservationCapacity(activeEvent?.promotionData?.ticketCapacity));
  const currentReservationResult = reservationResult?.eventId === reservationEventId
    && reservationResult.refresh === reservationRefresh
    ? reservationResult
    : null;
  const reservations = currentReservationResult?.reservations ?? null;
  const reservationError = currentReservationResult?.error || '';
  const currentVotingInvitations = votingInvitationsResult?.eventId === String(activeEvent?.id)
    ? votingInvitationsResult : null;
  const visibleReservations = reservations === null
    ? null
    : filterReservations(reservations, reservationStatus, reservationSearch);
  const selectedReservation = reservationSelection?.eventId === reservationEventId
    ? visibleReservations?.find((item) => String(item.id) === reservationSelection.id) || null
    : null;
  const selectedReservationMutation = reservationMutation?.eventId === reservationEventId
    && reservationMutation?.reservationId === String(selectedReservation?.id)
    ? reservationMutation
    : null;

  useEffect(() => {
    if (!reservationEventId) return undefined;
    let cancelled = false;
    getEventReservations(reservationEventId).then((items) => {
      if (!cancelled) {
        setReservationResult({ eventId: reservationEventId, refresh: reservationRefresh, reservations: items, error: '' });
      }
    }).catch((error) => {
      console.error('Reservierungen konnten nicht geladen werden:', error);
      if (!cancelled) {
        setReservationResult({
          eventId: reservationEventId, refresh: reservationRefresh, reservations: null,
          error: error.message || 'Die Reservierungen konnten nicht geladen werden.'
        });
      }
    });
    return () => { cancelled = true; };
  }, [reservationEventId, reservationRefresh]);

  useEffect(() => {
    if (!ownsActiveVoting) return undefined;
    let cancelled = false;
    let sequence = 0;
    const eventId = String(activeEvent.id);
    const loadInvitations = async () => {
      const current = ++sequence;
      try {
        const allRequests = await getCrewRequests({ includeVotingInvitations: true });
        if (!cancelled && current === sequence) {
          setVotingInvitationsResult({
            eventId,
            invitations: allRequests.filter((request) =>
              request.requestType === 'voting_invitation' &&
              String(request.eventId) === eventId &&
              String(request.requesterProfileId) === String(profileId) &&
              ['pending', 'accepted', 'declined'].includes(request.status)),
            error: '',
          });
        }
      } catch (error) {
        console.error('Workspace: Voting-Einladungen konnten nicht geladen werden.', error);
        if (!cancelled && current === sequence) {
          setVotingInvitationsResult({ eventId, invitations: null, error: 'Einladungen konnten nicht geladen werden.' });
        }
      }
    };
    loadInvitations();
    window.addEventListener('request-sent', loadInvitations);
    return () => {
      cancelled = true;
      window.removeEventListener('request-sent', loadInvitations);
    };
  }, [ownsActiveVoting, activeEvent?.id, profileId, activeTab]);

  const handleReservationStatusChange = async (status) => {
    if (!selectedReservation || !reservationEventId || reservationMutationBusy.current) return;
    const eventId = reservationEventId;
    const reservationId = String(selectedReservation.id);
    reservationMutationBusy.current = true;
    setReservationMutation({ eventId, reservationId, pending: true, error: '' });
    try {
      await updateEventReservationStatus(eventId, reservationId, status, selectedReservation.status);
      setReservationResult((current) => current?.eventId === eventId && current.reservations
        ? { ...current, reservations: current.reservations.map((item) =>
          String(item.id) === reservationId ? { ...item, status } : item) }
        : current);
      setReservationMutation({ eventId, reservationId, pending: false, error: '' });
    } catch (error) {
      console.error('Reservierungsstatus konnte nicht gespeichert werden:', error);
      setReservationMutation({
        eventId, reservationId, pending: false,
        error: error instanceof Error ? error.message : 'Der Reservierungsstatus konnte nicht gespeichert werden.'
      });
    } finally {
      reservationMutationBusy.current = false;
    }
  };

  useEffect(() => {
    if (!loading && (
      (activeTab === 'voting' && !ownsActiveVoting) ||
      (activeTab === 'checklist' && !ownsActiveEvent) ||
      (activeTab === 'reservations' && !reservationsEnabled) ||
      (activeTab === 'timeline' && (!activeEvent || (activeEvent.event_type || activeEvent.type) === 'voting'))
    )) {
      setActiveTab('events');
    }
  }, [activeTab, loading, ownsActiveVoting, ownsActiveEvent, reservationsEnabled, activeEvent]);

  const refreshWorkspaceVotings = async () => {
    setVotingRefreshError('');
    try {
      setEvents(await getWorkspaceEvents());
    } catch (error) {
      console.error('Workspace: Votings konnten nicht aktualisiert werden.', error);
      setVotingRefreshError('Votings konnten nicht aktualisiert werden. Bitte versuche es erneut.');
    }
  };

  const favorites = useMemo(() => {
    const favoriteIdSet = new Set(favoriteIds);
    return profiles.filter((profile) => favoriteIdSet.has(String(profile.id)));
  }, [favoriteIds, profiles]);

  const crew = useMemo(() => {
    const crewIdSet = new Set((activeEvent?.crewIds || []).map(String));
    return profiles.filter((profile) => crewIdSet.has(String(profile.id)));
  }, [activeEvent, profiles]);


  
  const profileStatuses = useMemo(() => new Map(
    profiles.map((profile) => [
      String(profile.id),
      getProfileEventStatus(profile, activeEvent, favoriteIds, requests)
    ])
  ), [activeEvent, favoriteIds, profiles, requests]);

  const eventTitle =
    activeEvent?.title ||
    activeEvent?.name ||
    activeEventRef?.title ||
    'Kein aktives Event ausgewählt';

  const drawerStatus = useMemo(() => {
    const allProfiles = [...profiles];
    return getDrawerStatusIndicator(allProfiles, profileStatuses);
  }, [profiles, profileStatuses]);

  const handleEventSelect = (event) => {
    console.log('Event Details anzeigen:', event.title || event.id);
    localStorage.setItem('gigsda_active_event', JSON.stringify(event));
    setActiveEventRef(event);
    setSelectedEvent(event);
    setSelectedProfile(null);
    setSelectedCardId(null);
  };

  const handleProfileSelect = (profile) => {
    console.log('Profil Details anzeigen:', profile.name || profile.id);
    setSelectedProfile(profile);
    setSelectedEvent(null);
    setSelectedCardId(null);
  };

  const handleEventOpen = (event) => {
    console.log('Event öffnen:', event.title || event.id);
    localStorage.setItem('gigsda_active_event', JSON.stringify(event));
    setActiveEventRef(event);
    setSelectedEvent(event);
  };

  const handleSheetOpen = (profile) => {
    const sheetProfile = profile?.profile || profile;
    const roleLabel = profile?.roleLabel
      || sheetProfile?.role
      || sheetProfile?.type
      || sheetProfile?.gewerk
      || 'Crew';
    const SheetComponent = profile?.profile
      ? profile.SheetComponent
      : getRoleSheet(roleLabel);

    console.log('Sheet öffnen für:', sheetProfile?.name);
    setOpenSheetProfile({ profile: sheetProfile, SheetComponent, roleLabel });
  };

  const handleProfileOpen = (profile) => {
      setOpenProfileModal(profile);
  };
  
  const handlePortfolioOpen = (profile) => {
    console.log('Portfolio öffnen für:', profile.name);
    setOpenPortfolioProfile(profile);
  };

  const openCommunication = (profile = null) => {
    if (profile && profile.id == null) {
      console.error('Workspace: Kommunikation kann ohne Profil-ID nicht geöffnet werden.');
      return;
    }

    setChatTarget({
      profileId: profile ? String(profile.id) : null,
      profile,
      requestId: ++chatRequestSequence.current
    });
    setActiveTab('communication');
  };

  const handleChatOpen = (profile) => openCommunication(profile);
  const handleMessagesOpen = () => openCommunication();

  const handleEventCreate = () => {
    setEventCreationNotice('');
    setEditingEvent(null);
    setOpenEventCreation(true);
  };

  const handleCreateEvent = async (values) => {
    const event = await createWorkspaceEvent(
      values,
      localStorage.getItem('gigsda_profile_id'),
      localStorage.getItem('gigsda_user_name')
    );

    setEvents((current) => [event, ...current]);
    setLoadError('');
    try {
      const cachedEvents = eventService.getEvents();
      eventService.saveEvents([event, ...cachedEvents]);
    } catch (error) {
      console.error('Workspace: Event wurde gespeichert, aber der lokale Cache konnte nicht aktualisiert werden.', error);
      setEventCreationNotice('Das Event wurde gespeichert, aber der lokale Cache konnte nicht aktualisiert werden.');
    }
    handleEventCreationClose();
  };

  const handleEventEdit = (event) => {
    setEditingEvent(event);
    setOpenEventCreation(true);
  };

  const handleEventCreationClose = () => {
    setOpenEventCreation(false);
    setEditingEvent(null);
  };

  const handleTabChange = (tab) => {
    if (tab === 'promotion' && activeEvent && String(promotionEventId) !== String(activeEvent.id)) {
      try {
        const cachedEvents = eventService.getEvents();
        eventService.saveEvents(cachedEvents.some((item) => String(item.id) === String(activeEvent.id))
          ? cachedEvents.map((item) => String(item.id) === String(activeEvent.id) ? activeEvent : item)
          : [activeEvent, ...cachedEvents]);
        setPromotionEventId(activeEvent.id);
      } catch (error) {
        console.error('Workspace: Promotion konnte nicht geöffnet werden.', error);
        window.alert('Die Promotion konnte nicht geöffnet werden. Bitte versuche es erneut.');
        return;
      }
    }
    if (tab === 'reservations' && activeTab !== 'reservations') {
      setReservationRefresh((value) => value + 1);
    }
    setActiveTab(tab);
  };

  const handlePromotionSaved = (event) => {
    setEvents((current) => current.map((item) =>
      String(item.id) === String(event.id) ? event : item
    ));
    setSelectedEvent((current) =>
      current && String(current.id) === String(event.id) ? event : current
    );
    const currentActiveEvent = readActiveEvent();
    if (currentActiveEvent && String(currentActiveEvent.id) === String(event.id)) {
      localStorage.setItem('gigsda_active_event', JSON.stringify(event));
      setActiveEventRef(event);
    }
  };

  const handleEventSave = async (event) => {
    const updatedEvent = { ...event, updatedAt: Date.now() };
    const cachedEvents = eventService.getEvents();
    const result = await saveEvent({ ...updatedEvent, updateOnly: true });
    if (!result.success) {
      throw new Error(result.error || 'Das Event konnte nicht gespeichert werden.');
    }

    setEvents((current) => current.map((item) =>
      String(item.id) === String(updatedEvent.id) ? updatedEvent : item
    ));
    setSelectedEvent(updatedEvent);
    eventService.saveEvents(cachedEvents.some((item) => String(item.id) === String(updatedEvent.id))
      ? cachedEvents.map((item) => String(item.id) === String(updatedEvent.id) ? updatedEvent : item)
      : [updatedEvent, ...cachedEvents]);
    if (activeEventRef && String(activeEventRef.id) === String(updatedEvent.id)) {
      localStorage.setItem('gigsda_active_event', JSON.stringify(updatedEvent));
      setActiveEventRef(updatedEvent);
    }
    handleEventCreationClose();
  };

  const handlePersonalTasksChange = async (personalTasks) => {
    if (!activeEvent || !ownsActiveEvent || (activeEvent.event_type || activeEvent.type) === 'voting') {
      throw new Error('Nur der Veranstalter kann persönliche Aufgaben für dieses Event speichern.');
    }
    await handleEventSave({ ...activeEvent, personalTasks });
  };

  const handleTimelineItemSelect = (item) => {
    setTimelineSelection({ eventId: String(activeEvent.id), itemId: String(item.id) });
    setRightCollapsed(false);
  };

  const handleTimelineItemSave = async (item) => {
    if (!activeEvent || !ownsActiveEvent) return;
    const updatedTimeline = sortTimelineItems(timelineItems.map((current) => (
      String(current.id) === String(item.id) ? { ...current, ...item } : current
    )));
    await handleEventSave({ ...activeEvent, timeline: updatedTimeline });
  };

  const handleTimelineItemAdd = async () => {
    if (!activeEvent || !ownsActiveEvent) return;
    const item = {
      id: Date.now(),
      time: '21:00',
      task: 'Neuer Programmpunkt',
      note: 'Beschreibung ergänzen',
      editable: true,
    };
    await handleEventSave({
      ...activeEvent,
      timeline: sortTimelineItems([...timelineItems, item]),
    });
    setTimelineSelection({ eventId: String(activeEvent.id), itemId: String(item.id) });
    setRightCollapsed(false);
  };

  const handleTimelineItemDelete = async (item) => {
    if (!activeEvent || !ownsActiveEvent) return;
    const remainingItems = sortTimelineItems(
      timelineItems.filter((current) => String(current.id) !== String(item.id))
    );
    await handleEventSave({ ...activeEvent, timeline: remainingItems });
    setTimelineSelection({
      eventId: String(activeEvent.id),
      itemId: remainingItems[0] ? String(remainingItems[0].id) : null,
    });
  };

  const handleChecklistSave = async (eventId, checklist) => {
    const key = String(eventId);
    if (checklistSaves.current.has(key)) {
      throw new Error('Die Checkliste wird bereits gespeichert.');
    }
    checklistSaves.current.add(key);
    setSavingChecklistIds((current) => [...current, key]);
    try {
      const savedChecklist = await saveEventChecklist(eventId, checklist);
      const updateEvent = (event) =>
        event && String(event.id) === key
          ? { ...event, checklist: savedChecklist }
          : event;

      setEvents((current) => current.map(updateEvent));
      setSelectedEvent(updateEvent);
      const cachedEvents = eventService.getEvents();
      eventService.saveEvents(cachedEvents.map(updateEvent));
      const currentActiveEvent = readActiveEvent();
      if (currentActiveEvent && String(currentActiveEvent.id) === key) {
        const updatedActiveEvent = updateEvent(currentActiveEvent);
        localStorage.setItem('gigsda_active_event', JSON.stringify(updatedActiveEvent));
        setActiveEventRef(updatedActiveEvent);
      }
    } finally {
      checklistSaves.current.delete(key);
      setSavingChecklistIds((current) => current.filter((id) => id !== key));
    }
  };

  const handleAddToCrew = async (profile) => {
      if (!activeEventRef) return;

      if (
          !window.confirm(
              `${profile.name} wirklich in die Crew übernehmen?`
          )
      ) {
          return;
      }

      const crewExists =
          (activeEventRef.crew || []).some(
              member => String(member.id) === String(profile.id)
          );

      const updatedEvent = {
          ...activeEventRef,
          crewIds: Array.from(
              new Set([
                  ...(activeEventRef.crewIds || []),
                  profile.id
              ])
          ),
          crew: crewExists
              ? (activeEventRef.crew || []).map(member =>
                  String(member.id) === String(profile.id)
                      ? {
                          ...member,
                          status: 'accepted',
                          confirmed: true,
                          changed: true,
                          changedAt: Date.now()
                      }
                      : member
                )
              : [
                  ...(activeEventRef.crew || []),
                  {
                      id: profile.id,
                      name: profile.name,
                      role:
                          profile.role ||
                          profile.type ||
                          profile.gewerk ||
                          'Crew',
                      status: 'accepted',
                      confirmed: true,
                      changed: true,
                      changedAt: Date.now()
                  }
      ]
      };
      const existingRequest = requests.find(
          request =>
              String(request.eventId) === String(activeEventRef.id) &&
              String(request.requestedProfileId) === String(profile.id)
      );
      if (existingRequest) {
          await deleteCrewRequest(existingRequest.requestId);

          setRequests(current =>
              current.filter(
                  request =>
                      request.requestId !== existingRequest.requestId
              )
          );
      }
      await handleEventSave(updatedEvent);
  };
  
  const handleNotNeeded = async (profile) => {

      if (
          !window.confirm(
              `${profile.name} wirklich als nicht benötigt markieren?`
          )
      ) {
          return;
      }
      if (
          !activeEventRef?.crew?.length ||
          !activeEventRef?.crewIds?.length
      ) {
          alert(
              'Crewdaten fehlen. Stornieren wurde zur Sicherheit abgebrochen.'
          );
          return;
      }
      // FALL 1:
      // Profil ist eine Zusage (accepted Request),
      // aber noch nicht in der Crew.
      const targetRequest = requests.find(
          request =>
              String(request.eventId) === String(activeEventRef.id) &&
              String(request.requestedProfileId) === String(profile.id) &&
              request.status === 'accepted'
      );

      if (targetRequest) {

          await deleteCrewRequest(
              targetRequest.requestId
          );

          setRequests(current =>
              current.filter(
                  request =>
                      request.requestId !== targetRequest.requestId
              )
          );
          setEvents(await getWorkspaceEvents());
          alert(
              `${profile.name} als nicht benötigt markiert`
          );

          return;
      }

      // FALL 2:
      // Profil ist bereits bestätigte Crew.
      const updatedEvent = {
          ...activeEventRef,

          crewIds: (activeEventRef.crewIds || []).filter(
              id => String(id) !== String(profile.id)
          ),

          crew: (activeEventRef.crew || []).map(
              member =>
                  String(member.id) === String(profile.id)
                      ? {
                          ...member,
                          status: 'removed',
                          changed: true,
                          changedAt: Date.now()
                      }
                      : member
          )
      };

      await handleEventSave(updatedEvent);

      alert(
          `${profile.name} als nicht benötigt markiert`
      );
  };

  const handleRequest = async (profile) => {
      if (!activeEventRef) {
          alert('Bitte zuerst ein Event auswählen.');
          return;
      }

      const name = profileName(profile);

      if (
          !window.confirm(
              `${name} wirklich anfragen?`
          )
      ) {
          return;
      }

      const alreadyRequested = requests.some(
          request =>
              String(request.eventId) === String(activeEventRef.id) &&
              String(request.requestedProfileId) === String(profile.id) &&
              ['pending', 'accepted'].includes(request.status)
      );

      if (alreadyRequested) {
          alert(`${name} wurde bereits angefragt`);
          return;
      }
      const requesterProfileId =
          localStorage.getItem('gigsda_profile_id') || '';

      const requesterProfileName =
          localStorage.getItem('gigsda_user_name') || 'Veranstalter';

      const now = Date.now();

      const newRequest = {
          requestId: `REQ-${Math.floor(Math.random() * 9000 + 1000)}`,
          eventId: activeEventRef.id,
          eventName: activeEventRef.title,
          date: activeEventRef.date || 'Termin auf Anfrage',
          requestedProfileId: profile.id,
          requestedProfileName: name,
          requesterProfileId,
          requesterProfileName,
          requesterName: requesterProfileName,
          status: 'pending',
          note: `Hallo ${name},
          wir möchten dich gerne für unser Event "${activeEventRef.title}" anfragen.
          Rolle: ${profile.role || profile.type || profile.gewerk || 'Crew'}
          Viele Grüße
          ${requesterProfileName}`,
          source: 'workspace',
          createdAt: now,
          updatedAt: now
      };

      try {
          const result = await saveCrewRequest(newRequest);
          if (!result.success) throw new Error(result.error || 'Anfrage konnte nicht gespeichert werden.');
      } catch (error) {
          console.error('Workspace: Anfrage konnte nicht gesendet werden.', error);
          alert('Die Anfrage konnte nicht gesendet werden. Bitte versuche es erneut.');
          return;
      }
      setRequests(current => [
          newRequest,
          ...current
      ]);
      try {
          setEvents(await getWorkspaceEvents());
      } catch (error) {
          console.error('Workspace: Events konnten nach der Anfrage nicht aktualisiert werden.', error);
          alert('Die Anfrage wurde gesendet, aber die Events konnten nicht aktualisiert werden.');
          return;
      }

      alert(`Anfrage an ${name} gesendet`);
  };

  const handleWithdrawRequest = async (profile) => {
      if (
          !window.confirm(
              `Anfrage an ${profile.name} zurückziehen?`
          )
      ) {
          return;
      }
      const targetRequest = requests.find(
          request =>
              String(request.eventId) === String(activeEventRef.id) &&
              String(request.requestedProfileId) === String(profile.id) &&
              request.status === 'pending'
      );
      if (!targetRequest) {
          alert('Keine offene Anfrage gefunden');
          return;
      }
      await deleteCrewRequest(
          targetRequest.requestId
      );

      setRequests(current =>
          current.filter(
              request =>
                  request.requestId !== targetRequest.requestId
          )
      );
      setEvents(await getWorkspaceEvents());
      alert(
          `Anfrage an ${profile.name} zurückgezogen`
      );
    };


  const dashboard = activeEvent && (
    <WorkspaceEventDashboard
      key={activeEvent.id}
      event={activeEvent}
      events={events}
      ownsEvent={ownsActiveEvent}
      requests={requests}
      reservations={reservations}
      reservationError={reservationError}
      invitations={currentVotingInvitations?.invitations ?? null}
      invitationError={currentVotingInvitations?.error || ''}
      onPersonalTasksChange={handlePersonalTasksChange}
    />
  );

  return (
    <div
      className={`workspace-app mt-2${leftCollapsed ? ' is-left-collapsed' : ''}${rightCollapsed ? ' is-right-collapsed' : ''}`}
    >
      <WorkspaceTabContainer
        events={events}
        loading={loading}
        loadError={loadError}
        onEventSelect={handleEventSelect}
        onProfileSelect={handleProfileSelect}
        activeEvent={activeEventRef}
        showVotingTab={ownsActiveVoting}
        showChecklistTab={ownsActiveEvent}
        showReservationsTab={reservationsEnabled}
        timelineItems={timelineItems}
        selectedTimelineItemId={selectedTimelineItem?.id}
        onTimelineItemSelect={handleTimelineItemSelect}
        reservationStatus={reservationStatus}
        onReservationStatusChange={setReservationStatus}
        reservationSearch={reservationSearch}
        onReservationSearchChange={setReservationSearch}
        profiles={profiles}
        favoriteIds={favoriteIds}
        profileStatuses={profileStatuses}
        requests={requests}
        onCreateEvent={handleEventCreate}
        activeTab={activeTab}
        onTabChange={handleTabChange}
        promotionCheckRef={setPromotionCheckTarget}
        votingContentRef={setVotingContentTarget}
        selectedDocument={selectedDocument}
        setSelectedDocument={setSelectedDocument}
        hasCommunicationUnread={hasCommunicationUnread}
        collapsed={leftCollapsed}
        onToggleCollapse={() => setLeftCollapsed((value) => !value)}
      />
      <div className="workspace-main">
        <header className="workspace-header">
          <EventInfoBlock event={activeEvent} crew={crew} profiles={profiles} requests={requests}>
            {reservationEventId && (
              <ReservationCount reservations={reservations} error={reservationError} capacity={activeEvent.promotionData?.ticketCapacity} />
            )}
          </EventInfoBlock>
          {eventCreationNotice && (
            <p role="alert" className="m-4 text-sm text-amber-300">
              {eventCreationNotice}
            </p>
          )}
          {votingRefreshError && (
            <p role="alert" className="m-4 text-sm text-rose-300">
              {votingRefreshError}
            </p>
          )}
        </header>
        <div className="workspace-workbench">
          {activeTab !== 'checklist' && (
            <button
              type="button"
              className="workspace-collapse-toggle workspace-collapse-toggle--right"
              aria-expanded={!rightCollapsed}
              aria-label={rightCollapsed ? 'Details einblenden' : 'Details ausblenden'}
              title={rightCollapsed ? 'Details einblenden' : 'Details ausblenden'}
              onClick={() => setRightCollapsed((value) => !value)}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={rightCollapsed ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6'} />
              </svg>
            </button>
          )}
          {activeEvent && (
            <div
              className="workspace-communication"
              style={{ display: activeTab === 'communication' ? undefined : 'none' }}
            >
              <CommunityChat
                isVisible={activeTab === 'communication'}
                onUnreadChange={setHasCommunicationUnread}
                chatTarget={chatTarget}
              />
            </div>
          )}
          {activeTab === 'budget' && (
              <BudgetPlanner />
          )}
          {activeTab === 'checklist' && ownsActiveEvent && (
            <ChecklistTab
              key={activeEvent.id}
              event={activeEvent}
              onSave={handleChecklistSave}
              saving={savingChecklistIds.includes(String(activeEvent.id))}
            />
          )}
          {activeTab === 'reservations' && reservationsEnabled && (
            <EventReservations
              reservations={visibleReservations}
              error={reservationError}
              onRetry={() => setReservationRefresh((value) => value + 1)}
              filtered={reservationStatus !== 'all' || Boolean(reservationSearch.trim())}
              selectedId={selectedReservation?.id}
              onSelect={(reservation) => {
                setReservationSelection({ eventId: reservationEventId, id: String(reservation.id) });
                setRightCollapsed(false);
              }}
            />
          )}
          {activeTab === 'timeline' && activeEvent && (
            <WorkspaceTimelineEditor
              key={JSON.stringify([
                activeEvent.id,
                selectedTimelineItem?.id,
                selectedTimelineItem?.time,
                selectedTimelineItem?.task,
                selectedTimelineItem?.note,
              ])}
              event={activeEvent}
              item={selectedTimelineItem}
              order={selectedTimelineOrder}
              canEdit={ownsActiveEvent}
              onAdd={handleTimelineItemAdd}
              onSave={handleTimelineItemSave}
              onDelete={handleTimelineItemDelete}
            />
          )}
          {activeTab === 'documents' && (
            <div
              className="workspace-canvas"
              style={{
                  position: 'relative',
                  padding: '24px',
                  minHeight: '100%'
              }}
              onDragOver={(event) => {
                  event.preventDefault();
              }}
              onDrop={(event) => {

              event.preventDefault();
                const tableDocumentId =
                  event.dataTransfer.getData(
                    'application/x-table-document'
                );

            if (tableDocumentId) {
                const rect =
                  event.currentTarget.getBoundingClientRect();
                const x =
                  event.clientX - rect.left;
                const y =
                  event.clientY - rect.top;
                setTableDocuments(current =>
                  current.map(doc =>
                    String(doc.id) === String(tableDocumentId)
                      ? {
                          ...doc,
                          x,
                          y
                      }
                      : doc
                  )
                );
                return;
            }
            const workspaceData =
                event.dataTransfer.getData(
                    'application/x-gigsda-workspace'
                );
            if (!workspaceData) {
                return;
            }
            const payload =
                JSON.parse(workspaceData);
            const rect =
                event.currentTarget.getBoundingClientRect();
            const x =
                event.clientX - rect.left;
            const y =
                event.clientY - rect.top;

            if (payload.type === 'document') {
              setTableDocuments(current => {

                const exists =
                  current.some(
                    doc => doc.id === payload.document.id
                  );
                if (exists) {
                  return current;
                }
                return [
                  ...current,
                  {
                    ...payload.document,
                    x,
                    y
                  }
                ];
            });
          }
        }}
        >
        {tableDocuments.length === 0 ? (dashboard || (
<div
    className="workspace-canvas"
    style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
    }}
  >
  <div
      style={{
          width: '640px',
          padding: '32px',
          border: '1px solid #1e3a5f',
          borderRadius: '18px',
          background: 'rgba(8,21,39,.85)',
          textAlign: 'center',
          boxShadow:
              '0 0 30px rgba(0,0,0,.35)'
      }}
  >
        <div
          style={{
              fontSize: '48px',
              marginBottom: '20px'
          }}
        >
            📄
        </div>

        <h2>Dokumente</h2>

        <p>
            Dokumentenverwaltung befindet sich in Vorbereitung.
        </p>

        <br />

        <p>Geplante Funktionen:</p>

        <p>• Dokumentenablage pro Event</p>
        <p>• Rechnungsverwaltung</p>
        <p>• KI-gestützte Belegerkennung</p>
        <p>• Budget-Verknüpfung</p>
    </div>
</div>
        )) : (
          tableDocuments.map(doc => (
            <div
                key={doc.id}
                className="workspace-document-card"
                draggable
                onClick={() => setSelectedDocument(doc)}
                onDragStart={(event) => {
                    event.dataTransfer.effectAllowed = 'move';

                    event.dataTransfer.setData(
                        'application/x-table-document',
                        String(doc.id)
                    );
                }}
                style={{
                    position: 'absolute',
                    left: `${doc.x}px`,
                    top: `${doc.y}px`
                }}
            >
                <button
                    type="button"
                    onClick={(event) => {
                        event.stopPropagation();

                        setTableDocuments(current =>
                            current.filter(
                                item => item.id !== doc.id
                            )
                        );
                    }}
                    style={{
                        position: 'absolute',
                        top: '4px',
                        right: '4px',
                        width: '20px',
                        height: '20px',
                        border: 'none',
                        borderRadius: '50%',
                        cursor: 'pointer',
                        zIndex: 10
                    }}
                >
                    ×
                </button>

                <strong>{doc.name}</strong>

                <div>{doc.category}</div>

                <div>{doc.size}</div>
            </div>
          ))
        )}
    </div>
)}
          {['crew', 'events'].includes(activeTab) && (
            ['events', 'crew'].map((tab) => (
              <WorkspaceCanvas
                key={`${tab}-${activeEvent?.id ?? 'none'}`}
                activeEvent={activeEvent}
                profiles={profiles}
                requests={requests}
                selectedCardId={selectedCardId}
                profileStatuses={profileStatuses}
                onProfileSelect={(profile, cardId) => {
                    setSelectedProfile(profile);
                    setSelectedCardId(cardId);
                }}
                onRequest={handleRequest}
                onWithdrawRequest={handleWithdrawRequest}
                onAddToCrew={handleAddToCrew}
                onNotNeeded={handleNotNeeded}
                onSheetOpen={handleSheetOpen}
                onPortfolioOpen={handlePortfolioOpen}
                onChatOpen={handleChatOpen}
                onMessagesOpen={handleMessagesOpen}
                onEventOpen={handleEventOpen}
                hidden={activeTab !== tab}
                dashboard={tab === 'events' ? dashboard : null}
                populateCrew={tab === 'crew'}
              />
            ))
          )}
          {activeEvent && String(activeEvent.id) === String(promotionEventId) && (
            <div className="workspace-promotion-container" style={{ display: activeTab === 'promotion' ? undefined : 'none' }}>
              <EventPromotion
                key={activeEvent.id}
                activeEvent={activeEvent}
                workspace
                setProgress={ignorePromotionProgress}
                onPromotionSaved={handlePromotionSaved}
                promotionCheckTarget={promotionCheckTarget}
                promotionPreviewTarget={promotionPreviewTarget}
              />
            </div>
          )}
          {activeTab === 'voting' && ownsActiveVoting && (
            <WorkspaceVoting
              key={activeEvent.id}
              event={activeEvent}
              profileId={profileId}
              onBack={() => setActiveTab('events')}
              onLogin={onLogin}
              onRefresh={refreshWorkspaceVotings}
              onPortfolioOpen={handlePortfolioOpen}
              onSheetOpen={handleSheetOpen}
              profiles={profiles}
              favoriteIds={favoriteIds}
              profileStatuses={profileStatuses}
              onProfileOpen={handleProfileOpen}
              onShowDetails={() => setRightCollapsed(false)}
              contentTarget={votingContentTarget}
            />
          )}
          {activeTab !== 'promotion' && activeTab !== 'voting' && activeTab !== 'checklist' && (
            <WorkspaceDetailsPanel
                selectedDocument={selectedDocument}
                selectedTimelineItem={selectedTimelineItem}
                selectedTimelineOrder={selectedTimelineOrder}
                selectedReservation={selectedReservation}
                onReservationStatusChange={handleReservationStatusChange}
                reservationStatusPending={Boolean(reservationMutation?.pending)}
                reservationStatusError={selectedReservationMutation?.error || ''}
                onReservationRefresh={() => {
                  setReservationMutation(null);
                  setReservationRefresh((value) => value + 1);
                }}
                activeTab={activeTab}
              profile={selectedProfile} 
              event={activeEvent}
              workspaceStatus={
                selectedProfile
                  ? profileStatuses?.get(String(selectedProfile.id))
                  : null
              }
              onAddToCrew={handleAddToCrew}
              onNotNeeded={handleNotNeeded}
              showEventPreview={activeTab === 'events'}
              onEventEdit={handleEventEdit}
              onSheetOpen={handleSheetOpen}
              onPortfolioOpen={handlePortfolioOpen}
              onChatOpen={handleChatOpen}
              onProfileOpen={handleProfileOpen}
              allProfiles={profiles}
            />
          )}
          <aside
            ref={setPromotionPreviewTarget}
            className="workspace-details"
            style={{ display: activeTab === 'promotion' ? undefined : 'none' }}
            aria-label="Promotion-Vorschau"
          />
        </div>
      </div>

      {openSheetProfile && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.5)',
          zIndex: 1000,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'auto'
        }}>
          <div style={{
            position: 'relative',
            width: '90%',
            maxHeight: '90vh',
            backgroundColor: 'transparent'
          }}>
            <button
              onClick={() => setOpenSheetProfile(null)}
              style={{
                position: 'absolute',
                top: '-40px',
                right: 0,
                backgroundColor: 'transparent',
                border: 'none',
                color: '#67e8f9',
                fontSize: '28px',
                cursor: 'pointer',
                zIndex: 1001
              }}
            >
              ✕
            </button>
            <SheetRouter 
              profile={openSheetProfile.profile} 
              SheetComponent={openSheetProfile.SheetComponent}
              roleLabel={openSheetProfile.roleLabel}
              onBack={() => setOpenSheetProfile(null)}
            />
          </div>
        </div>
      )}

      {openPortfolioProfile && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.5)',
          zIndex: 1000,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'auto'
        }}>
          <div style={{
            position: 'relative',
            width: '90%',
            maxHeight: '90vh',
            backgroundColor: 'transparent'
          }}>
            <button
              onClick={() => setOpenPortfolioProfile(null)}
              style={{
                position: 'absolute',
                top: '-40px',
                right: 0,
                backgroundColor: 'transparent',
                border: 'none',
                color: '#67e8f9',
                fontSize: '28px',
                cursor: 'pointer',
                zIndex: 1001
              }}
            >
              ✕
            </button>
            <PortfolioRouter 
              profileId={openPortfolioProfile.id} 
              onBack={() => setOpenPortfolioProfile(null)}
            />
          </div>
        </div>
      )}

      {openEventCreation && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.5)',
          zIndex: 1000,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'auto'
        }}>
          <div style={{
            position: 'relative',
            width: '90%',
            maxHeight: '90vh',
            backgroundColor: 'transparent'
          }}>
            <button
              onClick={handleEventCreationClose}
              style={{
                position: 'absolute',
                top: '-40px',
                right: 0,
                backgroundColor: 'transparent',
                border: 'none',
                color: '#67e8f9',
                fontSize: '28px',
                cursor: 'pointer',
                zIndex: 1001
              }}
            >
              ✕
            </button>
            <CreateEventForm 
              event={editingEvent}
              onBack={handleEventCreationClose}
              onSaveEvent={handleEventSave}
              onCreateEvent={handleCreateEvent}
            />
          </div>
        </div>
      )}

      {openProfileModal && (
        <div className="fixed inset-0 z-[9999] bg-black/80 flex items-center justify-center p-6">

          <button
            onClick={() => setOpenProfileModal(null)}
            className="absolute top-4 right-4 z-[10000] bg-slate-900 border border-cyan-500/30 rounded-full w-10 h-10"
          >
            ✕
          </button>

          <div className="w-full h-full max-w-6xl overflow-auto rounded-2xl">
            {(() => {
              const profileProps = {
                currentProfileId: openProfileModal.id,
                isOwner: false,
                onBack: () => setOpenProfileModal(null)
              };

              if (openProfileModal.role === 'Location') {
                return <LocationProfile {...profileProps} />;
              }

              if (openProfileModal.role === 'Fan') {
                return <FanProfile {...profileProps} />;
              }

              if (
                openProfileModal.role === 'Material' ||
                openProfileModal.role === 'Verleiher'
              ) {
                return <VerleiherProfile {...profileProps} />;
              }

              if (openProfileModal.role === 'Techniker') {
                return <TechnikerProfile {...profileProps} />;
              }

              if (openProfileModal.role === 'Catering') {
                return <CaterProfile {...profileProps} />;
              }

              if (openProfileModal.role === 'Veranstalter') {
                return <VeranstalterProfile {...profileProps} />;
              }

              if (openProfileModal.role === 'Logistik') {
                return <LogistikProfile {...profileProps} />;
              }

              if (openProfileModal.role === 'Security') {
                return <SecurityProfile {...profileProps} />;
              }

              if (
                openProfileModal.role === 'Design' ||
                openProfileModal.role === 'Deko'
              ) {
                return <DesignProfile {...profileProps} />;
              }

              return <UserProfile {...profileProps} />;
            })()}
          </div>

        </div>
      )}
    </div>
  );
}
