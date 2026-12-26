import React, { useState, useEffect } from 'react';
import { Search, MapPin, Star, Briefcase, Calendar, ChevronRight, X, Sparkles, Filter, ShieldCheck, Heart, User, Clock, ArrowRight, List, Map } from 'lucide-react';
import ProfileCard from './components/cards/ProfileCard';
import { getPublicProfiles } from './services/apiService';
import { saveCrewRequest } from './services/apiService';
import { eventService } from './services/eventService';
import { distanceKm } from './services/geoService';
import { useBaseCoordinates } from './hooks/useBaseCoordinates';
import SearchMap from './components/maps/SearchMap';
import ProgressiveCardGrid from './components/ProgressiveCardGrid';

import PortfolioRouter from './components/portfolio/PortfolioRouter';

import UserProfile from './UserProfile';
import LocationProfile from './LocationProfile';
import VerleiherProfile from './VerleiherProfile';
import TechnikerProfile from './TechnikerProfile';
import CaterProfile from './CaterProfile';
import VeranstalterProfile from './VeranstalterProfile';
import LogistikProfile from './LogistikProfile';
import SecurityProfile from './SecurityProfile';
import DesignProfile from './DesignProfile';
import FanProfile from './FanProfile';

export default function SearchExplorer({
  onNavigate,
  onOpenProfile,
  onOpenPortfolio,
  setFavorites,
  setActiveChat,
  initialLocation = 'Braunau',
  initialRadius = 500,
}) {
  const [allUsers, setAllUsers] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchRadius, setSearchRadius] = useState(initialRadius); // 📡 Live-Suchumkreis
  const [selectedRole, setSelectedRole] = useState('Alle');
  const [activeRequestUser, setActiveRequestUser] = useState(null); // Sichert das Anfrage-Popup!
  const [requestText, setRequestText] = useState(''); // Speichert euren eingetippten Text
  const [baseLocation, setBaseLocation] = useState(initialLocation);
  const [locationError, setLocationError] = useState('');
  const [locationRetry, setLocationRetry] = useState(0);
  const [coordinateLocation, setCoordinateLocation] = useState('');
  const baseCoordinates = useBaseCoordinates(baseLocation, {
    retryToken: locationRetry,
    onError: setLocationError,
    onResolved: setCoordinateLocation,
  });
  const [genreFilter, setGenreFilter] = useState('');
  const [formationFilter, setFormationFilter] = useState('');
  const [eventTypeFilter, setEventTypeFilter] = useState('');
  const [profileView, setProfileView] = useState('live');
  const [viewMode, setViewMode] = useState('list');
  const [selectedUser, setSelectedUser] = useState(null);
  const [selectedProfile, setSelectedProfile] = useState(null);
  const [selectedPortfolio, setSelectedPortfolio] = useState(null);

  useEffect(() => {
  }, [selectedUser]);

  const handleOpenPortfolio = (profile) => {
    if (typeof onOpenPortfolio === 'function') {
      onOpenPortfolio(profile.id);
    } else if (typeof setFavorites === 'function') {
      setFavorites(profile);
    }
  };

  // 🏟️ ECHTZEIT-PROJEKTLISTE FÜR DIE EXPLORER-DIREKTANFRAGE
  const [events, setEvents] = useState([]);
  const [showProjectSelect, setShowProjectSelect] = useState(false);
  const [currentProfileData, setCurrentProfileData] = useState(null);
  const isLoggedIn = localStorage.getItem('gigsda_logged_in') === 'true';

  useEffect(() => {
    try {
      const savedEvents = eventService.getEvents();

      
      const currentProfileId =
        currentProfileData?.id ||
        localStorage.getItem('gigsda_profile_id');

      const myEvents = savedEvents.filter(ev =>
        ev &&
        ev.archived !== true &&
        (
          ev.ownerId === currentProfileId ||
          ev.crewIds?.includes(currentProfileId)
        )
      );

      setEvents(myEvents);
    } catch (e) {
      console.error(
        "Fehler beim Laden der Events im Explorer:",
        e
      );
    }
  }, [activeRequestUser, currentProfileData]);


  // ⚡ AUTOMATISCHE DIREKT-PROJEKT-BUCHUNG BEIM ABSENDEN (PERFEKT SYNCED!)
  const handleSendRequestToProject = async (eventId) => {
    try {
      const savedEvents = eventService.getEvents();
            const targetEvent = savedEvents.find(ev => ev && (ev.id === eventId || ev.eventId === eventId || ev._id === eventId));
      if (!targetEvent) return;
      const eventTitle = targetEvent.title || targetEvent.name || "B2B Event";
      // 📡 LIVE-SPEICHER-KOPPLUNG: Zwingt den Browser, sofort reaktiv auf dieses aktive Projekt umzuschalten!
      localStorage.setItem('gigsda_active_event', JSON.stringify({
        id: eventId,
        title: eventTitle
      }));
      const now = Date.now();
      const requesterProfileId =
        currentProfileData?.id ||
        localStorage.getItem('gigsda_profile_id') || '';
      const requesterProfileName =
        currentProfileData?.name ||
        localStorage.getItem('gigsda_user_name') || "Veranstalter";
      const newRequest = {
        requestId:
          "REQ-" + Math.floor(Math.random() * 9000 + 1000),
        eventId: eventId,
        eventName: eventTitle,
        date:
          targetEvent.date ||
          "Termin auf Anfrage",
        requestedProfileId:
          activeRequestUser.id,
        requestedProfileName:
          activeRequestUser.name,
        requestedProfileRole:
          activeRequestUser.role ||
          activeRequestUser.type ||
          activeRequestUser.gewerk ||
          "Crew",
        requestedProfileCity:
          activeRequestUser.city ||
          activeRequestUser.ort ||
          "",
        requesterProfileId:
          requesterProfileId,
        requesterProfileName:
          requesterProfileName,
        requesterName:
          requesterProfileName,
        status: "pending",
        source: "search_explorer",
        createdAt: now,
        updatedAt: now,
        note:
          requestText ||
          "Standard-B2B Konditionen laut Profil."
      };

      const saveResult =
        await saveCrewRequest(newRequest);

      let eventIndex = savedEvents.findIndex(ev => ev && (
        (eventId && (ev.id === eventId || ev.eventId === eventId || ev._id === eventId)) ||
        (eventTitle && (ev.title === eventTitle || ev.name === eventTitle))
      ));

      // 🚨 AUTOMATISCHE INITIALISIERUNG: 
      if (eventIndex === -1) {
        const newEventPlaceholder = {
          id: eventId || "EVT-" + Math.floor(Math.random() * 9000 + 1000),
          title: eventTitle,
          name: eventTitle,
          date: targetEvent?.date || new Date().toLocaleDateString('de-DE'),
          crew: []
        };
        savedEvents.push(newEventPlaceholder);
        eventIndex = savedEvents.length - 1;
      }

      if (eventIndex > -1) {
        if (!savedEvents[eventIndex].crew) {
          savedEvents[eventIndex].crew = [];
        }
        
        // Klongeschützte Namens-Extraktion
        const targetProfileName = activeRequestUser?.name || activeRequestUser?.user?.name || activeRequestUser?.username || "Crew-Mitglied";
        const targetProfileRole = activeRequestUser?.role || activeRequestUser?.gewerk || "Crew";
        const targetProfileCity = activeRequestUser?.city || activeRequestUser?.ort || "";
        const targetProfileId = activeRequestUser?.id;

        const alreadyInCrew = savedEvents[eventIndex].crew.some(m =>
          m && m.id === targetProfileId
        );

        if (!alreadyInCrew) {
          savedEvents[eventIndex].crew.push({
            id: targetProfileId,
            name: targetProfileName,
            role: targetProfileRole,
            status: 'pending',
            city: targetProfileCity,
            addedAt: new Date().toLocaleDateString('de-DE')
          });

          eventService.saveEvents(savedEvents);

          const changedEvent =
            savedEvents[eventIndex];

          if (changedEvent) {
            eventService.saveEvent(changedEvent);
          }
        }
      }

      // 3. Globale Funksprüche abfeuern, damit alles reaktiv ohne F5 mitspringt
      window.dispatchEvent(new CustomEvent('request-sent'));
      window.dispatchEvent(new CustomEvent('route-change'));

      // 4. UI zurücksetzen & Schließen
      setRequestText('');
      setShowProjectSelect(false);
      setActiveRequestUser(null);

      alert(`B2B-Crew-Anfrage für "${eventTitle}" erfolgreich übermittelt! ↗️⚡`);
    } catch (e) {
      console.error("Fehler beim Absenden der Direkt-Projekt-Anfrage:", e);
    }
  };





  useEffect(() => {

    getPublicProfiles()
      .then(profiles => {

    const normalizedProfiles = profiles.map(profile => {
      
      let profileData = {};

      try {
        profileData =
          profile.profile_json
            ? JSON.parse(profile.profile_json)
            : {};
      } catch (e) {
        console.error("JSON FEHLER", e);
      }

      return {
        ...profile,
        ...profileData,
        role: profile.role,
        type: profile.type
      };
    });

    const currentUserName =
      localStorage.getItem('gigsda_user_name') || '';

    const currentProfile =
      normalizedProfiles.find(
        p =>
          p &&
          (p.name || p.user_name || p.display_name || '')
            .trim()
            .toLowerCase() ===
          currentUserName.trim().toLowerCase()
      );

    setCurrentProfileData(currentProfile || null);

    setAllUsers(
      normalizedProfiles.filter(
        user =>
          user &&
          (
            user.name?.trim() ||
            user.Klarname?.trim()
          )
      )
    );

      })
      .catch(err => {
        console.error("PROFILE API FEHLER ❌", err);
      });

  }, [onNavigate]);


const ROLES_LIST = ['Alle', 'Künstler', 'Caterer', 'Verleiher', 'Location', 'Veranstalter', 'Techniker', 'Logistik', 'Security', 'Design', 'Fan'];

  // ⚡ DIE ERWEITERTE FILTER-SCHLEIFE (Filtert nach Name, Rolle UND Radius!)
  const filteredUsers = allUsers.filter(user => {

    const matchesDemoMode =
      profileView === 'demo'
        ? user.is_demo === true
        : user.is_demo !== true;

    if (!matchesDemoMode) {
      return false;
    }

  const searchValue = searchTerm.toLowerCase();
  const matchesSearch = [user.name, user.Klarname, user.id].some(value =>
    value?.toLowerCase().includes(searchValue)
  );
  const matchesGenre =
  !genreFilter ||
  (user.genre || '')
    .toLowerCase()
    .includes(
      genreFilter.toLowerCase()
    );
  const matchesFormation =
  !formationFilter ||
  (user.formation || '')
    .toLowerCase()
    .includes(
      formationFilter.toLowerCase()
    );
  const matchesEventType =
  !eventTypeFilter ||
  (user.event_types || '')
    .toLowerCase()
    .includes(
      eventTypeFilter.toLowerCase()
    );


    // 1. Rollen-Filter (original von Daniel)
    const userRole = (user.role || user.type || 'Künstler').toLowerCase();
    let matchesRole = false;
    if (selectedRole === 'Alle') { matchesRole = true;

    } else if (selectedRole === 'Caterer') {
      matchesRole = userRole.includes('cater');
    } else if (selectedRole === 'Verleiher') {
      matchesRole = userRole.includes('verleiher');
    } else if (selectedRole === 'Location') {
      matchesRole = userRole.includes('location');
    } else if (selectedRole === 'Veranstalter') {
      matchesRole = userRole.includes('veranstalter');
    } else if (selectedRole === 'Techniker') {
      matchesRole = userRole.includes('technik');
    } else if (selectedRole === 'Logistik') {
      matchesRole = userRole.includes('logistik');
    } else if (selectedRole === 'Security') {
      matchesRole = userRole.includes('security');
    } else if (selectedRole === 'Design') {
      matchesRole = userRole.includes('design');
    } else if (selectedRole === 'Fan') {
      matchesRole = userRole.includes('fan');
    } else {
      matchesRole = userRole.includes(selectedRole.toLowerCase());
    }

    // 2. 🛰️ DER REAKTIVE RADIUS-FILTER: Prüft die km-Distanz gegen den Schieberegler!
    const hasValidBaseCoordinates =
      Number.isFinite(baseCoordinates?.lat) &&
      Number.isFinite(baseCoordinates?.lng) &&
      Math.abs(baseCoordinates.lat) <= 90 &&
      Math.abs(baseCoordinates.lng) <= 180;

    const matchesRadius =
      !hasValidBaseCoordinates || (
        user?.lat &&
        user?.lng &&
        distanceKm(
          baseCoordinates.lat,
          baseCoordinates.lng,
          user.lat,
          user.lng
        ) <= searchRadius
      );

    return matchesSearch &&
       matchesRole &&
       matchesRadius &&
       matchesGenre &&
       matchesFormation &&
       matchesEventType;
    });



return (
  <div className="max-w-6xl mx-auto p-6 bg-slate-950/75 border border-slate-900 rounded-3xl font-mono text-white shadow-2xl relative space-y-6">

{/* BANNER HEADER (NEUER GIGSDA-STYLE) */}
      <div className="relative overflow-hidden rounded-3xl border border-purple-500/30 bg-slate-950/90 p-6 sm:p-8 md:p-10 shadow-2xl">
        {/* Subtile Hintergrund-Glows */}
        <div className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-cyan-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-purple-600/15 blur-3xl" />

        {/* Dekoratives Icon im Hintergrund */}
        <div className="absolute -right-6 -top-6 text-cyan-400/10 pointer-events-none">
          <Sparkles size={180} />
        </div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-2xl space-y-3 font-sans">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3.5 py-1 text-[11px] font-mono font-bold uppercase tracking-widest text-cyan-300 shadow-[0_0_15px_rgba(6,182,212,0.15)]">
              <ShieldCheck size={13} />
              <span>GIGSDA SEARCH Explorer</span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-black uppercase tracking-tight text-white leading-tight">
              Portfolios, Profil &amp;{' '}
              <span className="bg-gradient-to-r from-cyan-400 via-pink-500 to-purple-500 bg-clip-text text-transparent">
                Netzwerk
              </span>
            </h1>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
              Durchsuche das verifizierte GIGSDA-Netzwerk nach Künstlern, Technikern, Locations, Crews und Fans rund um{' '}
              <span className="text-white font-semibold">{baseLocation || 'deine Region'}</span>.
            </p>
          </div>

          {/* Kompakte Live-Status-Chips rechts */}
          <div className="flex flex-wrap items-center gap-2.5 font-sans shrink-0">
            <div
              className="inline-flex items-center gap-1 rounded-xl border border-slate-700/80 bg-slate-950/70 p-1"
              role="group"
              aria-label="Ansicht wählen"
            >
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-pressed={viewMode === 'list'}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold uppercase tracking-wider transition cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-cyan-500/20 text-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.12)]'
                    : 'text-slate-400 hover:bg-white/5 hover:text-white'
                }`}
              >
                <List size={14} />
                <span>Liste</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('map')}
                aria-pressed={viewMode === 'map'}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold uppercase tracking-wider transition cursor-pointer ${
                  viewMode === 'map'
                    ? 'bg-cyan-500/20 text-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.12)]'
                    : 'text-slate-400 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Map size={14} />
                <span>Karte</span>
              </button>
            </div>

            <div className="inline-flex items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-amber-300">
              <span className="animate-pulse">⚡</span>
              <span>{filteredUsers.length} Treffer</span>
            </div>

            <button
              type="button"
              onClick={() => setProfileView(profileView === 'live' ? 'demo' : 'live')}
              title={profileView === 'live' ? 'LIVE Profile aktiv – klicken für DEMO' : 'DEMO Profile aktiv – klicken für LIVE'}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-mono font-bold uppercase tracking-wider transition cursor-pointer ${
                profileView === 'live'
                  ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                  : 'border-rose-400/35 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
              }`}
            >
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  profileView === 'live'
                    ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]'
                    : 'bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.9)]'
                }`}
              />
              <span>{profileView === 'live' ? 'Live' : 'Demo'}</span>
            </button>

            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('events')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-200 transition hover:border-cyan-400/50 hover:text-white cursor-pointer"
              >
                <Calendar size={14} className="text-cyan-400" />
                <span>Events</span>
              </button>
            )}
          </div>
        </div>
      </div>


      {/* 🎛️ FILTER-LEISTE */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
        {ROLES_LIST.map((role) => (
          <button
            key={role}
            onClick={() => setSelectedRole(role)}
            className={`text-xs uppercase font-bold tracking-widest px-3 py-1.5 rounded-xl 
              border transition-all duration-300 cursor-pointer 
              ${
              selectedRole === role
                ? 'bg-cyan-500/10 border-cyan-500 text-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.2)]'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-white'
            }`}
          >
            {role === 'Alle' ? 'ALLES ANZEIGEN' : ` ${role}`}
          </button>
        ))}
      </div>


      {/* Zeile 1: Künstlersuche, Standort, Genre */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4 pt-6">
        
        {/* 1. Künstlersuche */}
        <div>
          <label className="text-xs font-mono text-slate-500 uppercase block mb-1.5">
            // Netzwerk durchsuchen
          </label>
          <div className="relative">
            <input
              type="text"
              placeholder="Firmen-/Künstlername oder ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="
              w-full bg-slate-900/60 border border-slate-800 focus:border-cyan-500/50 
              rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none transition-all 
              placeholder:text-slate-600
              "
            />
          </div>
        </div>

        {/* 2. Basis-Standort */}
        <div>
          <label className="text-xs font-mono text-slate-500 uppercase block mb-1.5">
            // Basis-Standort
          </label>
          <input
            type="text"
            placeholder="z.B. Braunau, Linz..."
            value={baseLocation}
            onChange={(e) => {
              setBaseLocation(e.target.value);
              setLocationError('');
            }}
            className="
            w-full bg-slate-900/60 border border-slate-800 
            focus:border-cyan-500/50 rounded-xl px-4 py-2.5 
            text-sm text-white focus:outline-none transition-all 
            placeholder:text-slate-600
            "
          />
          {locationError && (
            <p role="alert" className="mt-2 text-xs text-amber-300">
              {locationError}{' '}
              <button
                type="button"
                onClick={() => setLocationRetry((previous) => previous + 1)}
                className="underline"
              >
                Erneut versuchen
              </button>
            </p>
          )}
        </div>

        {/* 3. Genre */}
        <div>
          <label className="text-xs font-mono text-slate-500 uppercase block mb-1.5">
            // Genre durchsuchen
          </label>
          <input
            type="text"
            placeholder="Genre durchsuchen"
            value={genreFilter}
            onChange={(e) => setGenreFilter(e.target.value)}
            className="
            w-full bg-slate-900/60 border border-slate-800 focus:border-cyan-500/50 
            rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none transition-all 
            placeholder:text-slate-600
            "
          />
        </div>

      </div>


      {/* Zeile 2: Besetzung, Aktionsradius, Passend für (Type) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        
        {/* 1. Besetzung */}
        <div>
          <label className="text-xs font-mono text-slate-500 uppercase block mb-1.5">
            // Besetzung
          </label>
          <select 
            value={formationFilter}
            onChange={(e) =>
              setFormationFilter(e.target.value)
            }
            className="
            w-full bg-slate-900/60 border border-slate-800 focus:border-cyan-500/50 
            rounded-xl px-4 py-2.5 text-sm text-slate-300 focus:outline-none transition-all cursor-pointer appearance-none
            ">
            <option value="">Alle Formationen</option>
            <option value="solo">🎙 Solo-Act</option>
            <option value="duo">👥 Duo / Trio</option>
            <option value="band">🎸 Band / Musikgruppe</option>
            <option value="dj">🎧 DJ / Producer</option>
          </select>
        </div>

        {/* 2. Aktionsradius */}
        <div>
          <div className="flex justify-between items-center mb-1.5">
            <label className="text-xs font-mono text-slate-500 uppercase">
              // Aktionsradius
            </label>
            <span className="text-xs font-mono font-bold text-cyan-400">
              🛰️ {searchRadius} km
            </span>
          </div>
          <div className="pt-2">
            <input
              type="range"
              min="0"
              max="500"
              step="10"
              value={searchRadius}
              onChange={(e) => setSearchRadius(Number(e.target.value))}
              className="w-full accent-cyan-500 bg-slate-900 h-1.5 rounded-lg cursor-pointer"
            />
          </div>
        </div>

        {/* 3. Passend für (Type) */}
        <div>
          <label className="text-xs font-mono text-slate-500 uppercase block mb-1.5">
            // Passend für
          </label>
          <select 
            value={eventTypeFilter}
            onChange={(e) =>
              setEventTypeFilter(e.target.value)
            }
            className="
            w-full bg-slate-900/60 border border-slate-800 focus:border-cyan-500/50 
            rounded-xl px-4 py-2.5 text-sm text-slate-300 focus:outline-none transition-all cursor-pointer appearance-none
            ">
            <option value="">Jeder Event-Typ</option>
            <option value="club">Club / Festival</option>
            <option value="corporate">Firmenevent / Gala</option>
            <option value="wedding">Hochzeit / Privat</option>
            <option value="bar">Bar / Lounge</option>
          </select>
        </div>

      </div>

      {/* 💳 VISITENKARTEN-GRID / KARTEN-ANSICHT */}
      {viewMode === 'list' ? (
        <ProgressiveCardGrid
          key={JSON.stringify([
            searchTerm,
            selectedRole,
            genreFilter,
            formationFilter,
            eventTypeFilter,
            baseLocation,
            searchRadius,
            profileView,
          ])}
          items={filteredUsers}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
          renderItem={(user, index) => (
            <ProfileCard
              key={`${user.id || 'user'}-${index}`}
              user={user}
              isGuest={!isLoggedIn}

              onProfile={() => setSelectedProfile(user)}

              onPortfolio={() => setSelectedPortfolio(user)}

              onRequest={() => {
                setActiveRequestUser(user);
                setRequestText(
                  `Hallo ${user.name}, wir hätten Interesse an einer B2B-Zusammenarbeit für ein anstehendes Event in Region Gigsda!`
                );
              }}
            />
          )}
          emptyState={
            <div className="col-span-full bg-slate-900/10 border border-dashed border-slate-900 rounded-2xl p-12 text-center text-sm text-slate-600 font-mono">
              // KEINE PASSENDEN B2B-PARTNER GEFUNDEN 🧹
            </div>
          }
        />
      ) : (

          <>
            <div className="relative">
              <SearchMap
                users={filteredUsers}
                center={!locationError && coordinateLocation === baseLocation?.trim().toLowerCase()
                  ? baseCoordinates
                  : null}
                radius={searchRadius}
                onUserSelect={setSelectedUser}
              />
              {selectedUser && (
                <div
                  className="
                    absolute
                    left-1/2
                    top-6
                    -translate-x-1/2
                    z-50
                    w-full
                    max-w-lg
                    px-4
                  "
                >
                  <div className="relative">
                    <button
                      onClick={() => setSelectedUser(null)}
                      className="
                        absolute
                        -top-3
                        -right-3
                        z-[60]
                        w-8
                        h-8
                        rounded-full
                        bg-slate-950
                        border
                        border-cyan-500/30
                        text-cyan-400
                        hover:text-white
                        hover:border-cyan-500
                        font-bold
                      "
                    >
                      ✕
                    </button>
                    <ProfileCard
                      user={selectedUser}
                      isGuest={!isLoggedIn}

                      onProfile={() => onOpenProfile(selectedUser.id)}

                      onPortfolio={() => onOpenPortfolio(selectedUser.id)}

                      onRequest={() => {
                        setActiveRequestUser(selectedUser);

                        setRequestText(
                          `Hallo ${selectedUser.name}, wir hätten Interesse an einer B2B-Zusammenarbeit für ein anstehendes Event in Region Gigsda!`
                        );
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          </>
        )}

      
      
      {/* 🌌 DAS ECHTE NEON-ANFRAGETERMINAL (OVERLAY POPUP) */}
      {activeRequestUser && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center z-50 p-4 font-mono">
          <div className="bg-slate-950 border-2 border-cyan-500/30 rounded-2xl p-6 max-w-md w-full shadow-[0_0_50px_rgba(34,211,238,0.15)] relative animate-fade-in">
            
            {/* Header */}
            <div className="mb-4 border-b border-slate-900 pb-3">
              <span className="text-[8px] text-cyan-500 block tracking-widest font-black">// GIGSDA B2B PROTOCOL v2.6</span>
              <h2 className="text-sm font-black text-white uppercase tracking-wider mt-1">
                Anfrage an: <span className="text-cyan-400">{activeRequestUser.name}</span>
              </h2>
            </div>

            {/* Infobox */}
            <div className="bg-slate-900/40 border border-slate-900 p-2.5 rounded-xl mb-4 text-[9px] text-slate-400 flex flex-col gap-0.5">
              <p>📍 REGION: <strong className="text-slate-200">{activeRequestUser.city || 'Nicht hinterlegt'}</strong></p>
              <p>🗂️ SPARTE: <strong className="text-slate-200">{activeRequestUser.role || activeRequestUser.type || 'Künstler'}</strong></p>
            </div>

            {/* Nachrichtentext */}
            <div className="space-y-1.5 mb-5">
              <label className="text-[8px] text-slate-500 uppercase block font-black">// Nachrichtentext</label>
              <textarea
                rows="4"
                value={requestText}
                onChange={(e) => setRequestText(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 focus:border-cyan-500/40 rounded-xl p-3 text-xs outline-none text-white font-mono resize-none placeholder-slate-600"
              />
            </div>

            {/* Buttons */}
            <div className="grid grid-cols-2 gap-2 border-t border-slate-900 pt-4">
              <button
                onClick={() => setActiveRequestUser(null)}
                className="bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-400 hover:text-white text-[10px] font-bold uppercase py-2 rounded-xl transition-all duration-300 cursor-pointer text-center"
              >
                ✕ ABBRECHEN
              </button>
              {/* 🏟️ REAKTIVE PROJEKT-AUSWAHL-MATRIX DIREKT IM RADAR-POPUP */}
              <div className="pt-2 font-mono text-[9px] w-full space-y-2">
                <span className="text-[7px] text-cyan-400 block font-black uppercase tracking-widest">// WÄHLE DAS ZIEL-PROJEKT FÜR DIE ANFRAGE:</span>
                
                {events.length === 0 ? (
                  <div className="text-center py-4 border border-dashed border-slate-900 rounded-xl text-slate-600 uppercase text-[8px]">
                    // Keine aktiven Events im Dashboard gefunden.
                  </div>
                ) : (
                  <div className="max-h-32 overflow-y-auto space-y-1 pr-1 border border-slate-900 p-1.5 rounded-xl bg-slate-950/40">
                    {events.map(ev => {
                      if (!ev) return null;
                      return (
                        <button 
                          key={ev.id || ev.eventId || ev._id} 
                          onClick={() => handleSendRequestToProject(ev.id || ev.eventId || ev._id)}
                          className="w-full text-left px-3 py-2 bg-slate-900 hover:bg-cyan-500/10 border border-slate-800 hover:border-cyan-500/40 text-slate-300 hover:text-white rounded-xl text-[9px] transition-all truncate cursor-pointer block font-bold"
                        >
                          📅 {ev.title || ev.name || "Unbenanntes Event"}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

            </div>

          </div>
        </div>
      )}

      {selectedPortfolio && (
        <div className="fixed inset-0 z-[9999] bg-black/80 flex items-center justify-center p-6">

          <button
            onClick={() => setSelectedPortfolio(null)}
            className="absolute top-4 right-4 z-[10000] bg-slate-900 border border-cyan-500/30 rounded-full w-10 h-10"
          >
            ✕
          </button>

          <div className="w-full h-full overflow-auto rounded-2xl">
            <PortfolioRouter
              profileId={selectedPortfolio.id}
            />
          </div>

        </div>
      )}

      {selectedProfile && (
        <div className="fixed inset-0 z-[9999] bg-black/80 flex items-center justify-center p-6">

          <button
            onClick={() => setSelectedProfile(null)}
            className="absolute top-4 right-4 z-[10000] bg-slate-900 border border-cyan-500/30 rounded-full w-10 h-10"
          >
            ✕
          </button>

          <div className="w-full h-full max-w-6xl overflow-auto rounded-2xl">
            {(() => {
              const profileProps = {
                currentProfileId: selectedProfile.id,
                isOwner: false,
                onBack: () => setSelectedProfile(null)
              };

              if (selectedProfile.role === 'Location') {
                return <LocationProfile {...profileProps} />;
              }

              if (selectedProfile.role === 'Fan') {
                return <FanProfile {...profileProps} />;
              }

              if (
                selectedProfile.role === 'Material' ||
                selectedProfile.role === 'Verleiher'
              ) {
                return <VerleiherProfile {...profileProps} />;
              }

              if (selectedProfile.role === 'Techniker') {
                return <TechnikerProfile {...profileProps} />;
              }

              if (selectedProfile.role === 'Catering') {
                return <CaterProfile {...profileProps} />;
              }

              if (selectedProfile.role === 'Veranstalter') {
                return <VeranstalterProfile {...profileProps} />;
              }

              if (selectedProfile.role === 'Logistik') {
                return <LogistikProfile {...profileProps} />;
              }

              if (selectedProfile.role === 'Security') {
                return <SecurityProfile {...profileProps} />;
              }

              if (
                selectedProfile.role === 'Design' ||
                selectedProfile.role === 'Deko'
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
