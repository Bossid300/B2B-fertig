import React from 'react';
import {
  Calendar as CalendarIcon,
  Lock,
  RotateCcw,
  Sparkles,
  Pin,
  AlertCircle,
  RefreshCw
} from 'lucide-react';
import FreeSpotCard from './components/cards/FreeSpotCard';
import EventCard from './components/cards/EventCard';
import VotingCard from './components/cards/VotingCard';
import PrivateCalendarPanel from './components/PrivateCalendarPanel';
import { PRIVATE_TYPES } from './services/privateCalendarService';
import { dateKey, sameDay } from './calendarDates';

function getCardEvent(event) {
  return {
    ...event,
    title: event.promotionData?.title || event.title || event.name,
    category: event.promotionData?.category || event.category || event.event_type || event.type,
    shortDescription: event.promotionData?.shortDescription || event.shortDescription,
    description: event.promotionData?.description || event.promotionData?.longDescription || event.description,
    slide1_url: event.promotionData?.promoImage || event.slide1_url,
    entryTime: event.promotionData?.entryTime || event.entryTime,
    startTime: event.promotionData?.startTime || event.startTime,
    endTime: event.promotionData?.endTime || event.endTime,
    ticketPrice: event.promotionData?.ticketPrice ?? event.ticketPrice,
    ticketStatus: event.promotionData?.ticketStatus || event.ticketStatus,
    fsk: event.promotionData?.fsk || event.fsk,
    lineup: event.promotionData?.lineup || event.lineup,
    amenities: event.promotionData?.amenities || event.amenities,
    city: event.venue || event.city || event.location,
  };
}

export default function CalendarDetails({
  detailPanelRef,
  isGuest,
  setView,
  selectedDateLabel,
  setSelectedDate,
  today,
  activeFilter,
  privateData,
  currentProfileId,
  setPrivateRetry,
  selectedPrivateEvents,
  selectedPrivateFreeSpots,
  selectedDate,
  selectedPrivateEntry,
  updatePrivateEntry,
  selectedDayEvents,
  selectedDayFreeSpots,
  setSelectedEvent,
  setSelectedVotingId,
  getFreeSpotOwner,
  setSelectedFreeSpot,
  setPortfolioProfileId,
}) {
  const isTodaySelected = selectedDate && today && sameDay(selectedDate, today);
  const handleViewVoting = (event) => {
    const votingId = event.id || event.eventId || event._id;
    if (!votingId) {
      console.error(
        'Voting-Kalendereintrag hat keine ID und kann nicht geöffnet werden.',
        event
      );
      return;
    }

    setSelectedEvent(null);
    setSelectedVotingId(String(votingId));
  };
  const handleViewEvent = (event) => {
    setSelectedVotingId(null);
    setSelectedEvent(event);
  };

  return (
    <aside
      ref={detailPanelRef}
      className="bg-[#080d17] border border-slate-800/80 rounded-2xl overflow-hidden shadow-2xl h-fit xl:sticky xl:top-4"
    >
      {isGuest && selectedDayEvents.length > 0 ? (
        <div className="space-y-3 p-4">
          <div className="text-[11px] font-mono uppercase tracking-wider text-cyan-400">
            Events &amp; Votings · {selectedDateLabel}
          </div>
          {selectedDayEvents.map((event, index) => (
            (event.event_type || event.type) === 'voting' ? (
              <VotingCard
                key={`${event.id || 'voting'}-${index}`}
                event={getCardEvent(event)}
                onViewVoting={() => handleViewVoting(event)}
              />
            ) : (
              <EventCard
                key={`${event.id || 'event'}-${index}`}
                event={getCardEvent(event)}
                onViewEvent={handleViewEvent}
              />
            )
          ))}
          {selectedDayFreeSpots.length > 0 && (
            <p className="text-xs text-slate-400">Melde dich an, um Free Spots zu sehen.</p>
          )}
        </div>
      ) : isGuest && activeFilter !== 'private' && selectedDayFreeSpots.length === 0 ? (
        <div className="min-h-[260px] flex items-center justify-center p-6 text-center text-xs text-slate-400">
          Für diesen Tag sind aktuell keine Events oder Votings geladen.
        </div>
      ) : isGuest ? (
        <div className="min-h-[340px] flex flex-col items-center justify-center text-center p-6">
          <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 border border-cyan-500/25 flex items-center justify-center text-cyan-400 mb-4">
            <Lock className="w-5 h-5" />
          </div>

          <h3 className="text-base font-bold text-white">
            Informationen nur für registrierte User
          </h3>

          <p className="text-xs text-slate-400 mt-2 max-w-[270px] leading-relaxed">
            Melde dich an, um Details zu Free Spots und privaten Einträgen zu sehen.
          </p>

          <button
            type="button"
            onClick={() => setView?.('login')}
            className="mt-5 px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold transition-all active:scale-95 shadow-lg shadow-cyan-500/15"
          >
            Anmelden / Registrieren
          </button>
        </div>
      ) : (
        <>
          {/* TOP-HEADER DES DETAIL-PANELS */}
          <div className="px-4 py-3.5 bg-[#0b111e] border-b border-slate-800/80 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0">
                <CalendarIcon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <span className="block text-[10px] font-mono uppercase tracking-wider text-cyan-400">
                  // Tagesdetails
                </span>
                <h3 className="text-sm font-bold text-white capitalize truncate">
                  {selectedDateLabel}
                </h3>
              </div>
            </div>

            {!isTodaySelected && (
              <button
                type="button"
                onClick={() => setSelectedDate(today)}
                title="Zurück zu Heute"
                className="flex items-center gap-1 text-[11px] font-mono text-slate-400 hover:text-cyan-300 bg-slate-900/90 hover:bg-slate-800 border border-slate-800 px-2.5 py-1.5 rounded-lg transition-colors shrink-0"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Heute</span>
              </button>
            )}
          </div>

          {/* INHALTSBEREICH */}
          <div className="p-4">
            {activeFilter === 'private' ? (
              <>
              {privateData?.profileId !== currentProfileId || privateData?.status === 'loading' ? (
                <div
                  role="status"
                  className="py-10 text-center text-xs font-mono text-cyan-400 animate-pulse"
                >
                  // Private Einträge werden geladen …
                </div>
              ) : privateData?.status === 'error' ? (
                <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-4 text-center space-y-3">
                  <div className="flex items-center justify-center gap-2 text-xs text-rose-300" role="alert">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{privateData.error || 'Private Einträge konnten nicht geladen werden.'}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPrivateRetry((value) => value + 1)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-cyan-400" />
                    Erneut versuchen
                  </button>
                </div>
              ) : (
                <div className="space-y-5">
                  {(selectedPrivateEvents.length > 0 || selectedPrivateFreeSpots.length > 0) && (
                    <div className="space-y-2">
                      <h4 className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                        Eigene Belegungen
                      </h4>
                      {selectedPrivateEvents.map((event) => (
                        <div
                          key={`event-${event.id}`}
                          className="flex items-center gap-2 rounded-xl bg-amber-500/10 border border-amber-500/30 px-3 py-2.5 text-xs text-amber-200"
                        >
                          <Pin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          <span className="truncate font-medium">{event.title}</span>
                        </div>
                      ))}
                      {selectedPrivateFreeSpots.map((spot) => (
                        <div
                          key={`spot-${spot.id}`}
                          className="flex items-center gap-2 rounded-xl bg-fuchsia-500/10 border border-fuchsia-500/30 px-3 py-2.5 text-xs text-fuchsia-200"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-fuchsia-400 shrink-0" />
                          <span className="truncate font-medium">{spot.title}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <PrivateCalendarPanel
                    key={`${dateKey(selectedDate)}-${selectedPrivateEntry?.type || 'new'}`}
                    date={dateKey(selectedDate)}
                    entry={selectedPrivateEntry}
                    profileId={currentProfileId}
                    onChange={updatePrivateEntry}
                  />
                </div>
              )}
              <div aria-label="Legende für den privaten Kalender" className="mt-5 border-t border-slate-800/80 pt-4">
                <div className="mb-2.5 text-[10px] font-mono uppercase tracking-widest text-slate-500">
                  Legende
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-400">
                  <span className="flex items-center gap-2">
                    <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-sm bg-purple-400" />
                    Privater Status
                  </span>
                  <span className="flex items-center gap-2">
                    <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-sm bg-amber-400" />
                    Eigenes Event / Crew
                  </span>
                  <span className="flex items-center gap-2">
                    <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-sm bg-fuchsia-400" />
                    Eigener Free Spot
                  </span>
                </div>
                <p className="mt-2 text-[11px] text-slate-500">
                  Privater Status: {Object.values(PRIVATE_TYPES).map(({ icon, label }) => `${icon} ${label}`).join(' · ')}
                </p>
              </div>
              </>
            ) : (
              <>
                {/* EVENTS DES AUSGEWÄHLTEN TAGES */}
                {selectedDayEvents.length > 0 ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-cyan-400">
                      <span>Events</span>
                      <span className="text-slate-500">{selectedDayEvents.length}</span>
                    </div>

                    {selectedDayEvents.map((event, index) => {
                      const Card = (event.event_type || event.type) === 'voting'
                        ? VotingCard
                        : EventCard;
                      return <Card
                        key={`${event.id || 'event'}-${index}`}
                        event={getCardEvent(event)}
                        onViewEvent={Card === VotingCard ? () => handleViewEvent(event) : handleViewEvent}
                        onViewVoting={() => handleViewVoting(event)}
                      />;
                    })}
                  </div>
                ) : selectedDayFreeSpots.length === 0 ? (
                  <div className="min-h-[260px] border border-dashed border-slate-800 rounded-xl flex flex-col items-center justify-center text-center p-6 bg-slate-900/20">
                    <div className="w-11 h-11 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-500 mb-3">
                      <CalendarIcon className="w-5 h-5" />
                    </div>

                    <div className="text-xs font-bold text-slate-200 mb-1">
                      Noch keine Einträge
                    </div>

                    <p className="text-[11px] text-slate-500 max-w-[230px] leading-relaxed">
                      Für diesen Tag sind aktuell keine Events, Free Spots oder Votings geladen.
                    </p>
                  </div>
                ) : null}

                {/* FREE SPOTS DES AUSGEWÄHLTEN TAGES */}
                {selectedDayFreeSpots.length > 0 && (
                  <div className={`space-y-3 ${selectedDayEvents.length > 0 ? 'mt-5 pt-4 border-t border-slate-800/70' : ''}`}>
                    <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-pink-400">
                      <span>Free Spots</span>
                      <span className="text-slate-500">{selectedDayFreeSpots.length}</span>
                    </div>

                    {selectedDayFreeSpots.map((spot) => (
                        <FreeSpotCard
                          key={spot.id}
                          spot={spot}
                          owner={getFreeSpotOwner(spot)}
                          onDetails={() => setSelectedFreeSpot(spot)}
                          onPortfolio={() => setPortfolioProfileId(spot.owner_id)}
                        />
                    ))}
                  </div>
                )}

                {/* FARBCODIERUNG / LEGENDE */}
                <div className="mt-5 pt-4 border-t border-slate-800/80">
                  <div className="text-[10px] font-mono uppercase tracking-widest text-slate-500 mb-2.5">
                    Legende
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-400">
                    <span className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 bg-cyan-400 rounded-sm shrink-0" />
                      Events
                    </span>

                    <span className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 bg-emerald-400 rounded-sm shrink-0" />
                      Voting
                    </span>

                    <span className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 bg-pink-500 rounded-sm shrink-0" />
                      Free Spots
                    </span>

                    <span className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 bg-purple-400 rounded-sm shrink-0" />
                      Privat / Status
                    </span>

                    <span className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 bg-amber-400 rounded-sm shrink-0" />
                      Eigene Termine
                    </span>
                  </div>
                </div>
              </>
            )}
          </div>
        </>
      )}
    </aside>
  );
}