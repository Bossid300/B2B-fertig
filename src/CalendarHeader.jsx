import { ArrowUpRight, Plus } from 'lucide-react';

const FILTERS = [
  { id: 'all', label: 'Alle', icon: '📅' },
  { id: 'events', label: 'Events', icon: '⚡' },
  { id: 'freeSpots', label: 'Free Spots', icon: '●' },
  { id: 'voting', label: 'Voting', icon: '〽' },
  { id: 'private', label: 'Privat', icon: '🔒' },
];

const FILTER_STYLES = {
  all: {
    base: 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07] hover:text-white',
    selected: 'border-slate-400/50 bg-slate-800/90 text-white shadow-sm',
  },
  events: {
    base: 'border-cyan-500/25 bg-cyan-500/5 text-cyan-200/80 hover:bg-cyan-500/15',
    selected: 'border-cyan-400/60 bg-cyan-500/20 text-cyan-100 shadow-[0_0_15px_rgba(6,182,212,0.15)]',
  },
  freeSpots: {
    base: 'border-pink-500/25 bg-pink-500/5 text-pink-200/80 hover:bg-pink-500/15',
    selected: 'border-pink-400/60 bg-pink-500/20 text-pink-100 shadow-[0_0_15px_rgba(236,72,153,0.15)]',
  },
  voting: {
    base: 'border-emerald-500/25 bg-emerald-500/5 text-emerald-200/80 hover:bg-emerald-500/15',
    selected: 'border-emerald-400/60 bg-emerald-500/20 text-emerald-100 shadow-[0_0_15px_rgba(16,185,129,0.15)]',
  },
  private: {
    base: 'border-purple-500/25 bg-purple-500/5 text-purple-200/80 hover:bg-purple-500/15',
    selected: 'border-purple-400/60 bg-purple-500/20 text-purple-100 shadow-[0_0_15px_rgba(168,85,247,0.15)]',
  },
};

function getCalendarWeek(date) {
  const thursday = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  thursday.setUTCDate(thursday.getUTCDate() + 4 - (thursday.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(thursday.getUTCFullYear(), 0, 1));

  return Math.ceil(((thursday - yearStart) / 86400000 + 1) / 7);
}

function AvatarStack({ items = [], accentClass = 'ring-cyan-400/50', max = 4 }) {
  if (!items.length) return null;

  const visible = items.slice(0, max);
  const rest = items.length - visible.length;

  return (
    <div className="mt-1.5 flex items-center justify-center -space-x-2">
      {visible.map((item, idx) => {
        const initials = (item.name || '?').substring(0, 2).toUpperCase();
        return (
          <div
            key={item.id || `${item.name}-${idx}`}
            title={item.name}
            role="img"
            aria-label={item.name || 'Profil'}
            className={`relative h-8 w-8 rounded-full overflow-hidden bg-slate-800 border-2 border-slate-950 ring-1 ${accentClass} flex items-center justify-center text-[9px] font-bold text-slate-200 shrink-0`}
          >
            <span aria-hidden="true">{initials}</span>
            {item.avatarUrl ? (
              <img
                key={item.avatarUrl}
                src={item.avatarUrl}
                alt=""
                onError={(e) => {
                  console.warn('Kalender: Profilbild konnte nicht geladen werden.', item.id);
                  e.currentTarget.style.display = 'none';
                }}
                className="absolute inset-0 h-full w-full object-cover"
              />
            ) : null}
          </div>
        );
      })}
      {rest > 0 && (
        <div className="h-8 w-8 rounded-full bg-slate-900 border-2 border-slate-950 ring-1 ring-white/15 flex items-center justify-center text-[9px] font-mono font-bold text-slate-300 shrink-0">
          +{rest}
        </div>
      )}
    </div>
  );
}

export function CalendarHeader({
  monthCounts,
  monthAvatars,
  eventsLoading,
  freeSpotsLoading,
  privateStatus,
  onPrivateRetry,
  onSelectFilter,
}) {
  const calendarWeek = getCalendarWeek(new Date());

  return (
    <div className="px-4 sm:px-6 pt-6 pb-4">
      <div className="max-w-[1600px] mx-auto">
        <div className="relative overflow-hidden rounded-3xl border border-purple-500/30 bg-slate-950/90 p-6 sm:p-8 shadow-2xl">
          {/* Subtile Hintergrund-Glows im Landingpage-Stil */}
          <div className="pointer-events-none absolute -top-20 -left-20 h-64 w-64 rounded-full bg-cyan-500/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 -right-20 h-64 w-64 rounded-full bg-purple-600/15 blur-3xl" />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
            {/* Titel-Bereich */}
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3 py-1 text-[11px] font-mono uppercase tracking-widest text-cyan-300">
                <span>// GIGSDA KALENDER</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-black uppercase tracking-tight text-white">
                Events &amp;{' '}
                <span className="bg-gradient-to-r from-cyan-400 via-pink-500 to-purple-500 bg-clip-text text-transparent">
                  Termine
                </span>
              </h1>
            </div>

            {/* Status-Pills rechts */}
            <div
              aria-label="Kalenderstatus"
              className="flex flex-wrap items-start gap-2.5 text-xs font-semibold text-slate-200"
            >
              {/* Events Pill + Avatare */}
              <div className="flex flex-col items-center">
                <button
                  type="button"
                  onClick={() => onSelectFilter?.('events')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/25 bg-cyan-500/10 px-3.5 py-2 text-cyan-200 transition hover:bg-cyan-500/20 cursor-pointer"
                >
                  <span aria-hidden="true">📅</span>
                  <span>{eventsLoading ? '–' : monthCounts.events} Events</span>
                </button>
                <AvatarStack items={monthAvatars?.events} accentClass="ring-cyan-400/40" />
              </div>

              {/* Free Spots Pill + Avatare */}
              <div className="flex flex-col items-center">
                <button
                  type="button"
                  onClick={() => onSelectFilter?.('freeSpots')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-pink-500/25 bg-pink-500/10 px-3.5 py-2 text-pink-200 transition hover:bg-pink-500/20 cursor-pointer"
                >
                  <span aria-hidden="true">🎤</span>
                  <span>{freeSpotsLoading ? '–' : monthCounts.freeSpots} Free Spots</span>
                </button>
                <AvatarStack items={monthAvatars?.freeSpots} accentClass="ring-pink-400/40" />
              </div>

              {/* Votings Pill + Avatare */}
              <div className="flex flex-col items-center">
                <button
                  type="button"
                  onClick={() => onSelectFilter?.('voting')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2 text-emerald-200 transition hover:bg-emerald-500/20 cursor-pointer"
                >
                  <span aria-hidden="true">🗳</span>
                  <span>{eventsLoading ? '–' : monthCounts.votings} Voting{monthCounts.votings === 1 ? '' : 's'}</span>
                </button>
                <AvatarStack items={monthAvatars?.votings} accentClass="ring-emerald-400/40" />
              </div>

              {privateStatus === 'error' ? (
                <button
                  type="button"
                  onClick={onPrivateRetry}
                  title="Private Einträge konnten nicht geladen werden. Erneut versuchen."
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 py-2 text-rose-200 underline cursor-pointer hover:bg-rose-500/25 transition"
                >
                  🔒 – Privat
                </button>
              ) : (
                <span
                  title={
                    privateStatus === 'unavailable'
                      ? 'Nur angemeldet verfügbar'
                      : privateStatus === 'loading'
                      ? 'Private Einträge werden geladen'
                      : 'Manuelle private Kalendereinträge'
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-purple-500/25 bg-purple-500/10 px-3.5 py-2 text-purple-200"
                >
                  <span aria-hidden="true">🔒</span>
                  <span>{privateStatus === 'ready' ? monthCounts.privateEntries : '–'} Privat</span>
                </span>
              )}

              <span
                aria-label={`Kalenderwoche ${calendarWeek}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 font-mono text-slate-300"
              >
                <span aria-hidden="true">📆</span>
                <span>KW {String(calendarWeek).padStart(2, '0')}</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function CalendarFilters({
  activeFilter, setActiveFilter, baseLocation, setBaseLocation,
  searchRadius, setSearchRadius, isGuest, currentProfileType, setShowFreeSpotForm,
  setShowVotingForm, setShowVotingOverview, setShowEventForm,
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-slate-950/90 p-2.5 mb-4 shadow-xl flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5 overflow-x-auto">
      {/* Filter-Buttons */}
      <div className="flex items-center gap-2 shrink-0">
        {FILTERS.map((filter) => {
          const hasPlus =
            (filter.id === 'events' && !isGuest) ||
            (filter.id === 'freeSpots' && !isGuest && currentProfileType === 'Location') ||
            (filter.id === 'voting' && !isGuest && ['Veranstalter', 'Location'].includes(currentProfileType));

          return (
            <div key={filter.id} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setActiveFilter(filter.id)}
                aria-pressed={activeFilter === filter.id}
                className={`whitespace-nowrap rounded-xl border py-2.5 pl-4 ${
                  hasPlus ? 'pr-9' : 'pr-4'
                } text-xs sm:text-sm font-semibold transition cursor-pointer ${
                  FILTER_STYLES[filter.id].base
                } ${activeFilter === filter.id ? FILTER_STYLES[filter.id].selected : ''}`}
              >
                <span className="mr-1.5">{filter.icon}</span>
                {filter.label}
              </button>

              {filter.id === 'events' && !isGuest && (
                <button
                  type="button"
                  aria-label="Neues Event erstellen"
                  title="Neues Event erstellen"
                  onClick={() => setShowEventForm(true)}
                  className="absolute bottom-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full border border-cyan-400/40 bg-cyan-500/20 text-cyan-200 transition hover:bg-cyan-500/35 cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                </button>
              )}

              {filter.id === 'freeSpots' && !isGuest && currentProfileType === 'Location' && (
                <button
                  type="button"
                  aria-label="Neuen Free Spot erstellen"
                  title="Neuen Free Spot erstellen"
                  onClick={() => setShowFreeSpotForm(true)}
                  className="absolute bottom-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full border border-pink-400/40 bg-pink-500/20 text-pink-200 transition hover:bg-pink-500/35 cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                </button>
              )}

              {filter.id === 'voting' && !isGuest && ['Veranstalter', 'Location'].includes(currentProfileType) && (
                <button
                  type="button"
                  aria-label="Neues Voting erstellen"
                  title="Neues Voting erstellen"
                  onClick={() => setShowVotingForm(true)}
                  className="absolute bottom-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full border border-emerald-400/40 bg-emerald-500/20 text-emerald-200 transition hover:bg-emerald-500/35 cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                </button>
              )}
            </div>
          );
        })}

        {!isGuest && (
          <button
            type="button"
            onClick={() => setShowVotingOverview(true)}
            aria-haspopup="dialog"
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-500/25 bg-emerald-500/5 px-4 py-2.5 text-xs sm:text-sm font-semibold text-emerald-200/85 transition hover:bg-emerald-500/15"
          >
            Voting-Übersicht
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Region & Umkreis */}
      <div className="flex items-center gap-3 shrink-0 pl-1">
        <input
          type="text"
          value={baseLocation}
          onChange={(e) => setBaseLocation(e.target.value)}
          placeholder="Standort"
          className="w-40 sm:w-48 bg-slate-900/90 border border-white/10 rounded-xl px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/50 transition"
        />

        <div className="flex items-center gap-2">
          <input
            type="range"
            min="0"
            max="500"
            step="10"
            value={searchRadius}
            onChange={(e) => setSearchRadius(Number(e.target.value))}
            className="w-24 accent-cyan-400 cursor-pointer"
          />

          <span className="w-14 text-right text-sm font-bold font-mono text-cyan-400 shrink-0">
            {searchRadius} km
          </span>
        </div>
      </div>
    </div>
  );
}