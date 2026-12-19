import React, { useState, useEffect } from 'react';
import { Search, MapPin, Star, Briefcase, Calendar, ChevronRight, X, Sparkles, Filter, ShieldCheck, Heart, User, Clock, ArrowRight, List, Map } from 'lucide-react';
import EventCard from './components/cards/EventCard';
import { eventService } from './services/eventService';
import { distanceKm, geocodeAddress } from './services/geoService';
import { getProfilesDb } from './services/apiService';
import { matchesGuestEventCategory } from './guestEventFilters.js';
import SearchMap from './components/maps/SearchMap';
import EventPromotionView from './components/EventPromotionView';

export default function GuestEvents({ onNavigate, directEventId }) {
const [viewMode, setViewMode] = useState('list');

const [selectedEvent, setSelectedEvent] = useState(null);
const [selectedPromoEvent, setSelectedPromoEvent] = useState(null);

const [currentProfile, setCurrentProfile] = useState(null);

useEffect(() => {

  const currentUserName =
    localStorage.getItem(
      'gigsda_user_name'
    );

  if (!currentUserName) return;

  getProfilesDb()
    .then(profiles => {

      const found =
        profiles.find(
          p =>
            p &&
            (
              p.name ||
              p.user_name ||
              ''
            )
            .toLowerCase()
            .trim() ===
            currentUserName
              .toLowerCase()
              .trim()
        );

      if (!found) return;

      const profileData =
        found.profile_json
          ? JSON.parse(
              found.profile_json
            )
          : found;

      setCurrentProfile(
        profileData
      );

    })
    .catch(console.error);

}, []);


  const [events, setEvents] = useState([]);
  const [eventView, setEventView] = useState('live');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Alle');
  const [searchRadius, setSearchRadius] = useState(500); // 📡 Live-Suchumkreis
  const [baseLocation, setBaseLocation] = useState('Braunau');
  const [baseCoordinates, setBaseCoordinates] = useState(null);


  useEffect(() => {
    const loadBaseCoordinates = async () => {
      if (!baseLocation?.trim()) return;
      try {
        const geo =
          await geocodeAddress(
            baseLocation
          );
        setBaseCoordinates(geo);
      } catch (e) {
        console.error(e);
      }
    };
    loadBaseCoordinates();
  }, [baseLocation]);


  useEffect(() => {
    const loadEvents = async () => {
      try {
        const dbEvents =
          await eventService.syncFromDb();
        const availableEvents = dbEvents.filter(
          evt => evt && evt.title
        );
        setEvents(availableEvents);

        if (directEventId) {
          const directEvent = availableEvents.find(event =>
            [event.id, event.eventId, event._id]
              .some(id => id != null && String(id) === directEventId)
          );
          if (directEvent) setSelectedPromoEvent(directEvent);
        }
      } catch (e) {
        console.error(
          'EVENT RADAR DB SYNC FEHLER',
          e
        );
      }
    };
    loadEvents();
  }, [directEventId]);




  const CATEGORIES_LIST = ['Alle', 'Konzerte', 'Festivals', 'Club-Gigs', 'B2B-Messen', 'Voting'];

  // 🗺️ DIE LIVE-ENTFERNUNGSMATRIX (Exakt identisch zum SearchExplorer von eurer Heimatbasis Braunau)


  // ⚡ DIE ZWILLINGS-FILTER-SCHLEIFE (Filtert nach Name, Kategorie UND Radius!)
  const filteredEvents = events.filter(event => {


    const isDemoEvent =
      event.promotionData?.is_demo === true;

    const matchesDemoMode =
      eventView === 'demo'
        ? isDemoEvent
        : !isDemoEvent;

    if (!matchesDemoMode) {
      return false;
    }


    const searchValue =
      searchTerm.toLowerCase();

    const matchesName =
      event.title?.toLowerCase()
        .includes(searchValue);

    const matchesId =
      event.id?.toLowerCase().includes(searchValue) ||
      event.eventId?.toLowerCase().includes(searchValue);

    const matchesCategory = matchesGuestEventCategory(event, selectedCategory);

    const hasCoordinates =
      baseCoordinates?.lat != null &&
      baseCoordinates?.lng != null &&
      event?.lat != null &&
      event?.lng != null &&
      Number.isFinite(Number(baseCoordinates.lat)) &&
      Number.isFinite(Number(baseCoordinates.lng)) &&
      Number.isFinite(Number(event.lat)) &&
      Number.isFinite(Number(event.lng));

    const matchesRadius =
      !hasCoordinates ||
      distanceKm(
        Number(baseCoordinates.lat),
        Number(baseCoordinates.lng),
        Number(event.lat),
        Number(event.lng)
      ) <= searchRadius;

    return (
      (matchesName || matchesId) &&
      matchesCategory &&
      matchesRadius
    );

  });

return (
    <div className="max-w-6xl mx-auto p-6 bg-slate-950 border border-slate-900 rounded-3xl font-mono text-white shadow-2xl relative space-y-6">
      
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
              <span>GIGSDA EVENT RADAR</span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-black uppercase tracking-tight text-white leading-tight">
              Events, Gigs &amp;{' '}
              <span className="bg-gradient-to-r from-cyan-400 via-pink-500 to-purple-500 bg-clip-text text-transparent">
                Konzerte
              </span>
            </h1>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
              Durchsuche anstehende Veranstaltungen, Free Spots und regionale Gigs rund um{' '}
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
              <span>{filteredEvents.length} Treffer</span>
            </div>

            <button
              type="button"
              onClick={() => setEventView(eventView === 'live' ? 'demo' : 'live')}
              title={eventView === 'live' ? 'LIVE Events aktiv – klicken für DEMO' : 'DEMO Events aktiv – klicken für LIVE'}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-mono font-bold uppercase tracking-wider transition cursor-pointer ${
                eventView === 'live'
                  ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                  : 'border-rose-400/35 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
              }`}
            >
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  eventView === 'live'
                    ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]'
                    : 'bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.9)]'
                }`}
              />
              <span>{eventView === 'live' ? 'Live' : 'Demo'}</span>
            </button>

            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-200 transition hover:border-cyan-400/50 hover:text-white cursor-pointer"
              >
                <Calendar size={14} className="text-cyan-400" />
                <span>Kalender</span>
              </button>
            )}
          </div>
        </div>
      </div>


      {/* 🎛️ FILTER-LEISTE (KATEGORIEN) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
        {CATEGORIES_LIST.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`text-xs uppercase font-bold tracking-widest px-3 py-1.5 rounded-xl border transition-all duration-300 cursor-pointer ${
              selectedCategory === cat
                ? 'bg-cyan-500/10 border-cyan-500 text-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.2)]'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-white'
            }`}
          >
            {cat === 'Alle' ? ' ALLES ANZEIGEN' : ` ${cat}`}
          </button>
        ))}
      </div>


      {/* Zeile 1: Künstlersuche, Standort, Genre */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4 pt-6">
        
        {/* 1. Künstlersuche */}
        <div>
          <label className="text-xs font-mono text-slate-500 uppercase block mb-1.5">
            // Events durchsuchen
          </label>
          <div className="relative">
            <input
              type="text"
              placeholder="Nach Namen suchen..."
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
            onChange={(e) => setBaseLocation(e.target.value)}
            className="
            w-full bg-slate-900/60 border border-slate-800 
            focus:border-cyan-500/50 rounded-xl px-4 py-2.5 
            text-sm text-white focus:outline-none transition-all 
            placeholder:text-slate-600
            "
          />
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

      </div>


      {/* 💳 EVENT-KARTEN-GRID (Zwillings-Struktur) */}
      {viewMode === 'list' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredEvents.length > 0 ? (
            filteredEvents.map((event, index) => (

            <EventCard
              key={`${event.id || 'event'}-${index}`}
              event={{
                ...event,

                title:
                  event.promotionData?.title ||
                  event.title,

                category:
                  event.promotionData?.category ||
                  event.category,

                shortDescription:
                  event.promotionData?.shortDescription,

                description:
                  event.promotionData?.description ||
                  event.promotionData?.longDescription ||
                  event.description,

                slide1_url:
                  event.promotionData?.promoImage ||
                  event.slide1_url,

                entryTime:
                  event.promotionData?.entryTime,

                startTime:
                  event.promotionData?.startTime,

                endTime:
                  event.promotionData?.endTime,

                ticketPrice:
                  event.promotionData?.ticketPrice,

                ticketStatus:
                  event.promotionData?.ticketStatus,

                fsk:
                  event.promotionData?.fsk,

                lineup:
                  event.promotionData?.lineup,

                amenities:
                  event.promotionData?.amenities,

                city:
                  event.venue ||
                  event.city
              }}

              onViewEvent={setSelectedPromoEvent}
            />
            ))

          ) : (

            <div className="col-span-full bg-slate-900/10 border border-dashed border-slate-900 rounded-2xl p-12 text-center text-xs text-slate-600 font-mono">
              // KEINE EVENTS IM GEWÄHLTEN UMKREIS GEFUNDEN 🧹
            </div>
          )}
        </div>

      ) : (

      <div className="relative">
        <SearchMap
          users={filteredEvents}
          center={baseCoordinates}
          radius={searchRadius}
          onUserSelect={setSelectedEvent}
        />

        {selectedEvent && (
          <div
            className="
              absolute
              left-1/2
              top-6
              -translate-x-1/2
              z-50
              w-full
              max-w-xl
              px-4
            "
          >
            <div className="relative">
              <button
                onClick={() => setSelectedEvent(null)}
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
                  font-bold
                "
              >
                ✕
              </button>
                <EventCard
                  event={{
                    ...selectedEvent,

                    title:
                      selectedEvent?.promotionData?.title ||
                      selectedEvent?.title,

                    category:
                      selectedEvent?.promotionData?.category ||
                      selectedEvent?.category,

                    shortDescription:
                      selectedEvent?.promotionData?.shortDescription,

                    slide1_url:
                      selectedEvent?.promotionData?.promoImage ||
                      selectedEvent?.slide1_url,

                    entryTime:
                      selectedEvent?.promotionData?.entryTime,

                    startTime:
                      selectedEvent?.promotionData?.startTime,
                    
                    endTime:
                      selectedEvent?.promotionData?.endTime,

                    ticketPrice:
                      selectedEvent?.promotionData?.ticketPrice,

                    ticketStatus:
                      selectedEvent?.promotionData?.ticketStatus,

                    fsk:
                      selectedEvent?.promotionData?.fsk,

                    lineup:
                      selectedEvent?.promotionData?.lineup,

                    amenities:
                      selectedEvent?.promotionData?.amenities,

                    city:
                      selectedEvent?.venue ||
                      selectedEvent?.city
                  }}
                />
            </div>
          </div>
        )}
      </div>
      )}

      {selectedPromoEvent && (
        <EventPromotionView
          event={selectedPromoEvent}
          allowReservations
          onClose={() => setSelectedPromoEvent(null)}
          onNavigate={onNavigate}
        />
      )}

    </div>
  );



}
