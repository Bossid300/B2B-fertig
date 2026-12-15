import React, { useState, useEffect, useRef } from 'react';
import ManagerOverview from './components/ManagerOverview';
import CreateEventForm from './CreateEventForm';
import CommunityChat from './CommunityChat';
import IncomingMessages from './IncomingMessages';

import { eventService } from './services/eventService';
import {
  getProfilesDb,
  getCrewRequests,
  saveEvent
} from './services/apiService';

import { subscriptionService }
from '../moduls/subscriptions/subscriptionService';


export default function ProjectDashboard({ 
  onNavigateToStep, progress, onSelectEvent, 
  events: propsEvents, onCreateEvent, setView }) {

  const [showArchived, setShowArchived] = useState(false);

  const [isCreatingEvent, setIsCreatingEvent] = useState(false);

  const skipNextEventSave = useRef(false);
  const hasMountedEvents = useRef(false);

  const [events, setEvents] = useState(() => {
    return eventService.getEvents();
  });

  useEffect(() => {
    const syncEvents = async () => {
      try {
        const dbEvents =
          await eventService.syncFromDb();


        skipNextEventSave.current = true;
        setEvents(dbEvents);
      } catch (e) {
        console.error(
          'PROJECTDASHBOARD EVENTS SYNC DB FEHLER ❌',
          e
        );
      }
    };

    syncEvents();
  }, []);


  useEffect(() => {
    if (!hasMountedEvents.current) {
      hasMountedEvents.current = true;
      return;
    }

    if (skipNextEventSave.current) {
      skipNextEventSave.current = false;
      return;
    }

    eventService.saveEvents(events);
  }, [events]);


const handleDelete = (eventId, e) => {
  e.stopPropagation();

  if (
    window.confirm(
      "Möchtest du dieses Event aus deinem aktiven Dashboard archivieren? Es bleibt als Referenz erhalten. 🗂️"
    )
  ) {
    const now = Date.now();

    const updated = events.map(evt => {
      if (evt.id !== eventId) return evt;

      return {
        ...evt,
        archived: true,
        archivedAt: now,
        archivedBy:
          currentProfileData?.id ||
          localStorage.getItem('gigsda_profile_id') ||
          '',
        changed: true,
        changedAt: now
      };
    });

    setEvents(updated);

    eventService.saveEvents(updated);

    const archivedEvent =
      updated.find(evt => evt.id === eventId);

    if (archivedEvent) {
      eventService.saveEvent(archivedEvent);
    }

    window.dispatchEvent(
      new CustomEvent('route-change')
    );
  }
};


  const [requests, setRequests] = useState([]);
  const [currentProfileData, setCurrentProfileData] = useState(null);

  useEffect(() => {
    const loadRequests = async () => {
      try {
        const data =
          await getCrewRequests();

        setRequests(data);
      } catch (e) {
        console.error(
          "Fehler beim Laden der Requests:",
          e
        );
      }
    };

    loadRequests();

    window.addEventListener(
      'request-sent',
      loadRequests
    );

    window.addEventListener(
      'route-change',
      loadRequests
    );

    return () => {
      window.removeEventListener(
        'request-sent',
        loadRequests
      );

      window.removeEventListener(
        'route-change',
        loadRequests
      );
    };
  }, []);


  const currentProfileId =
    localStorage.getItem('gigsda_profile_id');

  useEffect(() => {
    if (!currentProfileId) return;

    getProfilesDb()
      .then(profiles => {

        const found = profiles.find(
          p => p.id === currentProfileId
        );


        if (!found) return;

        const profileData =
          found?.profile_json
            ? JSON.parse(found.profile_json)
            : found;

        setCurrentProfileData(profileData);
      })
      .catch(console.error);
  }, [currentProfileId]);


  const formatEventDateDe = (isoDate) => {
    if (!isoDate) return '';

    if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
      return isoDate;
    }

  const [year, month, day] = isoDate.split('-');

  const date = new Date(
    Number(year),
    Number(month) - 1,
    Number(day)
  );

  const weekdays = [
    'So.',
    'Mo.',
    'Di.',
    'Mi.',
    'Do.',
    'Fr.',
    'Sa.'
  ];

  return `${weekdays[date.getDay()]} ${day}.${month}.${year}`;
};



const currentUserId =
  currentProfileData?.id;

const getEventSortValue = (ev) => {
  const rawDate =
    ev.event_date ||
    ev.date ||
    '';

  if (/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
    return new Date(rawDate).getTime();
  }

  return Number.MAX_SAFE_INTEGER;
};


const visibleEvents = events
.filter(ev => {

  const archiveFilter =
    showArchived
      ? ev.archived === true
      : ev.archived !== true;

  return (
    archiveFilter &&
    (
      !currentUserId ||
      !ev.ownerId ||
      ev.ownerId === currentUserId ||
      ev.crewIds?.includes(currentUserId)
    )
  );
});

const currentEvents = visibleEvents.length;

const maxEvents =
subscriptionService.getLimit('maxEvents');

const eventLimitReached =
currentEvents >= maxEvents;

  return (
    <div className="max-w-6xl mx-auto p-6 bg-slate-950 border border-slate-900 rounded-3xl font-mono text-white shadow-2xl relative space-y-6">
      
      {/* 📊 DIE NEUE MANAGER-KOMMANDOZENTRALE */}
{/* 
      <ManagerOverview
        setView={setView}
      />
       */}

      {/* Ab hier folgt eure originale Überschrift "Übersicht deiner Events" und die .map-Schleife ... */}
      <div className="flex justify-between items-center border-b border-slate-900 pb-1.5 mb-4">
        <span className="text-[9px] text-slate-500 uppercase tracking-widest font-black">// Ubersicht deiner Events</span>
      </div>

      {isCreatingEvent && (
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
              onClick={() => setIsCreatingEvent(false)}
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
              onBack={() => setIsCreatingEvent(false)}
              onCreateEvent={async (newEvent) => {
                  const currentUserName =
                    localStorage.getItem('gigsda_user_name');

                  const currentUserId =
                    currentProfileData?.id ||
                    localStorage.getItem('gigsda_profile_id') ||
                    '';

                  const eventCategory =
                    newEvent.category === 'Festivals'
                      ? 'Festival'
                      : newEvent.category === 'OpenAirs'
                        ? 'Open Air'
                        : 'Clubshow';

                  const fresh = {
                    id: newEvent.id || "EVT-" + Date.now().toString().slice(-4),
                    title: `${newEvent.title}`,
                    date: newEvent.date,
                    displayDate: newEvent.displayDate,
                    type: eventCategory,
                    category: eventCategory,
                    text: "Event frisch angelegt. Starte die Crew-Suche im Radar.",
                    venue: newEvent.venue || "Stadtpark Wiese, Braunau",

                    venueName: newEvent.venueName || '',
                    street: newEvent.street || '',
                    zip: newEvent.zip || '',
                    city: newEvent.city || '',

                    lat: newEvent.lat || null,
                    lng: newEvent.lng || null,
                    
                    doneProgress: 0,
                    ownerId: currentUserId,
                    ownerName:
                      currentProfileData?.name ||
                      currentUserName ||
                      "Unbekannt",
                    crewIds: [currentUserId],
                    logistics: {
                      setup: false,
                      power: false,
                      catering: false,
                      security: false
                    }
                  };

                  const updatedList = [fresh, ...events];

                  setEvents(updatedList);

                  eventService.saveEvents(updatedList);

                  await eventService.saveEvent(fresh);

                  if (onCreateEvent) {
                    onCreateEvent(fresh);
                  }

                  setIsCreatingEvent(false);
                }}
              />
          </div>
        </div>
      )}

      {!isCreatingEvent && (
        <>
          <div className="bg-slate-900 border border-slate-800 p-6 rounded-3xl shadow-xl">
            <div className="flex flex-wrap justify-between items-center gap-3">
              <div>
                <span className="text-[10px] text-cyan-400 font-bold uppercase tracking-wider">// Backstage-Ebene</span>
                <h2 className="text-xl font-bold text-white mt-0.5">Übersicht deiner Events</h2>
              </div>

              <div className="px-4 py-2 rounded-xl border border-cyan-500/30 text-cyan-300 text-[11px] uppercase tracking-wider font-mono">

                Events:
                {' '}
                {visibleEvents.length}
                {' / '}
                {subscriptionService.getLimit('maxEvents')}
              </div>

              <button
                type="button"
                onClick={() => setShowArchived(!showArchived)}
                className={`px-4 py-2 rounded-xl text-[11px] uppercase tracking-wider font-mono border transition-all cursor-pointer ${
                  showArchived
                    ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                    : 'bg-slate-800 border-slate-700 text-slate-300'
                }`}
              >
                {showArchived
                  ? '🗂️ Archiv'
                  : '📂 Aktive'}
              </button>

              <button
                type="button"
                onClick={() => {
                  localStorage.removeItem('gigsda_chat_target_profile_id');
                  localStorage.setItem('gigsda_chat_target_scope', 'personal');
                  setView('communitychat');
                }}
                className="bg-slate-800 border border-cyan-500/40 text-cyan-300 hover:border-cyan-400 hover:text-white font-black px-4 py-2 rounded-xl text-[11px] uppercase tracking-wider transition-all cursor-pointer"
              >
                💬 Privater Chat
              </button>

              <button
                type="button"
                onClick={() => setView('budgetplanner')}
                className="bg-cyan-500 text-slate-950 font-black px-4 py-2 rounded-xl text-[11px] uppercase tracking-wider"
              >
                💰 Budget planen
              </button>

              {
                subscriptionService.canCreateEvent() &&
                !eventLimitReached ? (
  
                <button 
                type="button" 
                onClick={() => setIsCreatingEvent(true)} 
                className=
                "bg-emerald-400 text-slate-950 font-black px-4 py-2 rounded-xl text-[11px] uppercase tracking-wider shadow-[0_0_15px_rgba(52,211,153,0.2)] hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
                >
                  ✅ Event erstellen (Frei)
                </button>
                ) : (
                <button 
                type="button" 
                onClick={() => {
                    alert('GIGSDA PRO erforderlich');
                  }} 
                className=
                "bg-emerald-400 text-slate-950 font-black px-4 py-2 rounded-xl text-[11px] uppercase tracking-wider shadow-[0_0_15px_rgba(52,211,153,0.2)] hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
                >
                  🔒 Event erstellen (PRO)
                </button>
                )
              }
            </div>
          </div>


          <div className="space-y-4">
            {visibleEvents.map((evt) => {
              const ownerName =
                evt.ownerId === currentUserId
                  ? currentProfileData?.name || currentUserName || "Unbekannt"
                  : evt.ownerName || "Unbekannt";

              const teamSize = evt.crewIds?.length || 0;
              
              const isOwner =
                evt.ownerId === currentUserId;



              // Dynamische Prozentberechnung basierend auf der echten Team-Auswahl für dieses Event
              const crewProgress =
                evt.crewIds?.length > 1 ? 100 : 50;

              const riderProgress =
                evt.crewIds?.length > 0
                  ? Math.round(
                      (
                        Object.values(evt.riderCenter || {})
                          .filter(r => r?.confirmed).length /
                        evt.crewIds.length
                      ) * 100
                    )
                  : 0;

              const dealProgress =
                evt.dealSent
                  ? Math.round(
                      (
                        Object.keys(evt.acceptedDeals || {}).length /
                        (evt.crewIds?.length || 1)
                      ) * 100
                    )
                  : 0;

              const plannerProgress =
                evt.plannerLocked ? 100 : 50;

              const promotionProgress =
                evt.promotionData?.title ? 100 : 0;

              const dynamicProgress = Math.round(
                (
                  crewProgress +
                  riderProgress +
                  dealProgress +
                  plannerProgress +
                  promotionProgress
                ) / 5
              );

const eventOpenRequests = requests.filter(r =>
  r &&
  (
    r.status === "pending" ||
    r.status === "counter_offer"
  ) &&
  (
    r.eventId === evt.id ||
    r.eventName === evt.title
  )
);

              return (
                  <div
                    key={evt.id}
                    className="
                      relative
                      overflow-hidden
                      bg-slate-900/40
                      border border-slate-900
                      rounded-3xl
                      p-5
                      flex flex-col sm:flex-row
                      justify-between
                      items-start sm:items-center
                      gap-4
                    "
                  style={{
                    backgroundImage: evt?.promotionData?.promoImage
                      ? `url(${evt.promotionData.promoImage})`
                      : "none",
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                  }}
                  >

                  <div className="
                    absolute inset-0
                    bg-gradient-to-r
                    from-slate-950
                    via-slate-950/95
                    to-slate-950/25
                  "/>

                  <div className="relative z-10 flex items-center gap-4">
                      <div className={`w-11 h-11 rounded-2xl flex flex-col items-center justify-center font-black border text-xs ${
                      dynamicProgress === 100 ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : 'bg-cyan-500/10 border-cyan-500/30 text-cyan-400'
                    }`}>
                      {dynamicProgress}%
                    </div>
                    <div>
                      <span className="text-[9px] text-slate-500 block uppercase font-bold">#{evt.id} // {evt.type}</span>
                      <h4 className="text-sm font-black text-white mt-0.5">
                        {evt.title}
                      </h4>
 
                      <p className="text-[10px] text-slate-400">
                        👥 {teamSize} Crew • von {ownerName}
                      </p>

                      <p className="text-[10px]">
                        {isOwner ? '👑 Owner' : '👥 Crew'}
                      </p>

                      <p className="text-[10px] text-slate-400">
                        📍 Ort: {evt.venue} ({formatEventDateDe(evt.date || evt.event_date)})
                      </p>
                    </div>
                  </div>
                  
                  <div className="relative z-10 flex items-center gap-2">

                    {/* 🔴 INCOMMING REQUEST KUGEL */}
                    {eventOpenRequests.length > 0 && (
                      <span
                        onClick={(e) => {
                          e.stopPropagation();

                          const el = document.getElementById('incoming-requests');

                          if (el) {
                            el.scrollIntoView({ behavior: 'smooth', block: 'start' });

                            // 🔥 NEON RAHMEN (dein Style)
                            el.style.boxShadow = `
                              0 0 0 2px rgba(34,211,238,0.7),     /* cyan */
                              0 0 12px rgba(34,211,238,0.6),
                              0 0 20px rgba(236,72,153,0.4)       /* pink */
                            `;

                            setTimeout(() => {
                              el.style.boxShadow = '';
                            }, 2400);
                          }
                        }}

                        className="bg-red-500 text-white text-[8px] font-black px-1.5 py-0.5 rounded-full animate-pulse cursor-pointer hover:scale-110 transition"
                      >
                        {eventOpenRequests.length}
                      </span>
                    )}

                    {/* 🎛️ TARGETED B2B ACCESS: WEIST JEDEM BUTTON REAKTIV SEIN EIGENES PROJEKT ZU */}
                    <button 
                      type="button"
                      onClick={() => {
                        // 📡 1. Holt die Variablen aus der aktuellen Zeile (Sicherheits-Fallback für alle Benennungen)
                        const currentEvt = typeof evt !== 'undefined' ? evt : (typeof event !== 'undefined' ? event : project);
                        
                        if (!currentEvt) {
                          alert("Fehler: Das Projekt-Objekt konnte in der Schleife nicht identifiziert werden.");
                          return;
                        }

                        const eventId = currentEvt.id || currentEvt.eventId || currentEvt._id;
                        const eventTitle = currentEvt.title || currentEvt.name || "B2B Event";

                        // 📡 2. Schaltet EXAKT dieses eine Projekt plattformweit im Speicher scharf!
                        localStorage.setItem('gigsda_active_event', JSON.stringify({
                          id: eventId,
                          title: eventTitle
                        }));
                        
                        // 📡 3. Löst Daniels originalen Event-Auswahl-Trigger aus, falls vorhanden
                        if (typeof onSelectEvent === 'function') {
                          onSelectEvent(currentEvt);
                        } else if (typeof setActiveEvent === 'function') {
                          setActiveEvent(currentEvt);
                        }

                        // 📡 4. Jagt das Navigations-Signal direkt zur RiderZentrale durch die Rohre
                        if (typeof onNavigateToStep === 'function') {
                          onNavigateToStep('riderzentrale');
                        } else if (typeof setView === 'function') {
                          setView('riderzentrale');
                        }
                      }}
                      className="px-3 py-1.5 bg-gradient-to-r from-purple-600/20 to-cyan-600/20 border border-cyan-500/40 hover:border-cyan-400 text-cyan-400 hover:text-white text-[9px] font-bold uppercase tracking-wider rounded-xl transition-all cursor-pointer font-mono mr-2 shadow-[0_0_10px_rgba(6,182,212,0.05)]"
                    >
                      🎛️ Rider & Gewerke
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        localStorage.setItem('gigsda_active_event', JSON.stringify({
                          id: evt.id || evt.eventId || evt._id,
                          title: evt.title || evt.name || 'B2B Event'
                        }));
                        onSelectEvent?.(evt);
                        setView('workspaceTest');
                      }}
                      className="px-3 py-1.5 bg-gradient-to-r from-cyan-600/20 to-purple-600/20 border border-purple-500/40 hover:border-purple-400 text-purple-300 hover:text-white text-[9px] font-bold uppercase tracking-wider rounded-xl transition-all cursor-pointer font-mono"
                    >
                      Arbeitsplatz
                    </button>

                    {/* DEIN ECHTER LÖSCH-HEBEL PRO EVENT */}
                    {isOwner  && (                    
                    <button
                      type="button"
                      title="Dieses Event unwiderruflich löschen"
                      onClick={(e) => handleDelete(evt.id, e)}
                      className="bg-slate-950 border border-slate-900 text-slate-600 hover:text-rose-400 hover:border-rose-950/50 w-10 h-10 rounded-xl flex items-center justify-center transition-all active:scale-95 font-mono font-bold text-sm shrink-0 cursor-pointer"
                    >
                      ✕
                    </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        const eventId = evt.id;
                        const eventTitle = evt.title;

                        localStorage.setItem(
                          'gigsda_active_event',
                          JSON.stringify({
                            id: eventId,
                            title: eventTitle
                          })
                        );

                        if (typeof onSelectEvent === 'function') {
                          onSelectEvent(evt);
                        }

                        if (typeof onNavigateToStep === 'function') {
                          onNavigateToStep('communitychat');
                        }
                      }}
                      className="px-3 py-1.5 bg-gradient-to-r from-cyan-600/20 to-emerald-600/20 border border-cyan-500/40 hover:border-cyan-400 text-cyan-400 hover:text-white text-[9px] font-bold uppercase tracking-wider rounded-xl transition-all cursor-pointer font-mono"
                    >
                      💬 Crew Chat
                    </button>

                    {/* ⚙️ DANIELS REPARIERTE TÜR ZUM EVENT: ÜBERGEBT ID UND ÖFFNET DIE CREWLISTE */}
                    <button 
                      type="button"
                      onClick={() => {
                        if (evt) {
                          const eventId = evt.id || evt.eventId || evt._id;
                          const eventTitle = evt.title || evt.name || "B2B Event";

                          // 📡 1. Schreibt haargenau die ID dieses Projekts reaktiv in den Speicher!
                          localStorage.setItem('gigsda_active_event', JSON.stringify({
                            id: eventId,
                            title: eventTitle
                          }));

                          // 📡 2. Zündet Daniels originalen Event-Wechsler im RAM
                          if (typeof onSelectEvent === 'function') {
                            onSelectEvent(evt);
                          }

                          // 📡 3. Öffnet die Crew-Shortlist-Ebene, genau wie du es gestern geplant hast!
                          if (typeof onNavigateToStep === 'function') {
                            onNavigateToStep('shortlist'); // oder Daniels Navigations-Key für eure Crew-Ansicht
                          } else if (typeof setView === 'function') {
                            setView('shortlist');
                          }
                        }
                      }}
                      className="px-4 py-2.5 bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-300 hover:text-white text-[10px] font-bold uppercase tracking-wider rounded-xl transition-all cursor-pointer font-mono shadow-md flex items-center gap-1.5"
                    >
                      
                      <span>
                        {isOwner
                          ? '⚙️ VERWALTEN'
                          : '👁️ PROJEKTSTATUS'}
                      </span>

                    </button>



                  </div>
                </div>
              );
            })}
          </div>


          <div>
          {/* 📥 DEIN NEUER POSTEINGANG (PERFEKT UNTER DER EVENT-LISTE PLATZIERT) */}
            <IncomingMessages />   
          </div>



        </>
      )}
      
    </div>
  );
}