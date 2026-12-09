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
    base: 'border-slate-700/80 bg-slate-900/50 text-slate-300 hover:bg-slate-800/70',
    selected: 'border-slate-500 bg-slate-800/80 text-white',
  },
  events: {
    base: 'border-cyan-500/25 bg-cyan-500/5 text-cyan-200/80 hover:bg-cyan-500/10',
    selected: 'border-cyan-400/50 bg-cyan-500/15 text-cyan-100',
  },
  freeSpots: {
    base: 'border-pink-500/25 bg-pink-500/5 text-pink-200/80 hover:bg-pink-500/10',
    selected: 'border-pink-400/50 bg-pink-500/15 text-pink-100',
  },
  voting: {
    base: 'border-emerald-500/25 bg-emerald-500/5 text-emerald-200/80 hover:bg-emerald-500/10',
    selected: 'border-emerald-400/50 bg-emerald-500/15 text-emerald-100',
  },
  private: {
    base: 'border-purple-500/25 bg-purple-500/5 text-purple-200/80 hover:bg-purple-500/10',
    selected: 'border-purple-400/50 bg-purple-500/15 text-purple-100',
  },
};

function getCalendarWeek(date) {
  const thursday = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  thursday.setUTCDate(thursday.getUTCDate() + 4 - (thursday.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(thursday.getUTCFullYear(), 0, 1));

  return Math.ceil(((thursday - yearStart) / 86400000 + 1) / 7);
}

export function CalendarHeader({ monthCounts, eventsLoading, freeSpotsLoading, privateStatus, onPrivateRetry }) {
  const calendarWeek = getCalendarWeek(new Date());

  return (
    <>
      {/* HEADER */}
      <div className="border-b border-slate-800/80 px-4 sm:px-6 py-5">
        <div className="max-w-[1600px] mx-auto">

          <div>
            <div className="text-xs uppercase tracking-[0.25em] text-cyan-400 mb-1">
              GIGSDA
            </div>

            <h1 className="text-2xl sm:text-3xl font-black">
              Kalender
            </h1>
          </div>

          <div className="mt-4 flex overflow-x-auto">
            <div aria-label="Kalenderstatus" className="mx-auto flex w-max items-center gap-5 whitespace-nowrap text-xs font-semibold text-slate-300 sm:gap-8 sm:text-sm">
              <span><span aria-hidden="true">📅</span> {eventsLoading ? '–' : monthCounts.events} Events</span>
              <span><span aria-hidden="true">🎤</span> {freeSpotsLoading ? '–' : monthCounts.freeSpots} Free Spots</span>
              <span><span aria-hidden="true">🗳</span> {eventsLoading ? '–' : monthCounts.votings} Voting{monthCounts.votings === 1 ? '' : 's'}</span>
              {privateStatus === 'error' ? (
                <button type="button" onClick={onPrivateRetry} className="text-rose-300 underline" title="Private Einträge konnten nicht geladen werden. Erneut versuchen.">
                  🔒 – Privat
                </button>
              ) : (
                <span title={privateStatus === 'unavailable' ? 'Nur angemeldet verfügbar' : privateStatus === 'loading' ? 'Private Einträge werden geladen' : 'Manuelle private Kalendereinträge'}>
                  <span aria-hidden="true">🔒</span> {privateStatus === 'ready' ? monthCounts.privateEntries : '–'} Privat
                </span>
              )}
              <span aria-label={`Kalenderwoche ${calendarWeek}`}><span aria-hidden="true">📅</span> KW {String(calendarWeek).padStart(2, '0')}</span>
            </div>
          </div>

        </div>
      </div>

    </>
  );
}

export function CalendarFilters({
  activeFilter, setActiveFilter, baseLocation, setBaseLocation,
  searchRadius, setSearchRadius, isGuest, currentProfileType, setShowFreeSpotForm,
  setShowVotingForm, setShowVotingOverview,
}) {
  return (
    <>
        {/* FILTER */}
        <div className="
          bg-[#07101f]
          border border-slate-800
          rounded-2xl
          p-2
          mb-4
          flex
          gap-2
          overflow-x-auto
        ">

          {FILTERS.map((filter) => (
            <div key={filter.id} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setActiveFilter(filter.id)}
                aria-pressed={activeFilter === filter.id}
                className={`whitespace-nowrap rounded-xl border py-2.5 pl-4 pr-9 text-sm font-semibold transition sm:pl-5 ${
                  FILTER_STYLES[filter.id].base
                } ${
                  activeFilter === filter.id
                    ? FILTER_STYLES[filter.id].selected
                    : ''
                }`}
              >
                <span className="mr-2">{filter.icon}</span>
                {filter.label}
              </button>
              {filter.id === 'freeSpots' && !isGuest && currentProfileType === 'Location' && (
                <button
                  type="button"
                  aria-label="Neuen Free Spot erstellen"
                  title="Neuen Free Spot erstellen"
                  onClick={() => setShowFreeSpotForm(true)}
                  className="absolute bottom-1 right-1 flex h-5 w-5 items-center justify-center rounded-full border border-pink-400/30 bg-pink-500/15 text-pink-200 transition hover:bg-pink-500/25"
                >
                  <Plus className="h-3 w-3" />
                </button>
              )}
              {filter.id === 'voting'
                && !isGuest
                && ['Veranstalter', 'Location'].includes(currentProfileType) && (
                <button
                  type="button"
                  aria-label="Neues Voting erstellen"
                  title="Neues Voting erstellen"
                  onClick={() => setShowVotingForm(true)}
                  className="absolute bottom-1 right-1 flex h-5 w-5 items-center justify-center rounded-full border border-emerald-400/30 bg-emerald-500/15 text-emerald-200 transition hover:bg-emerald-500/25"
                >
                  <Plus className="h-3 w-3" />
                </button>
                )}
            </div>
          ))}

          <button
            type="button"
            onClick={() => setShowVotingOverview(true)}
            aria-haspopup="dialog"
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-500/25 bg-emerald-500/5 px-4 py-2.5 text-sm font-semibold text-emerald-200/80 transition hover:bg-emerald-500/10"
          >
            Voting-Übersicht
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>

          {/* REGION */}
          <div className="flex items-center gap-3">

            <input
              type="text"
              value={baseLocation}
              onChange={(e) => setBaseLocation(e.target.value)}
              placeholder="Standort"
              className="
                w-50
                bg-[#07101f]
                border border-slate-700
                rounded-xl
                px-3 py-2
                text-xm
                text-white
              "
            />

            <div className="flex items-center gap-2">

              <input
                type="range"
                min="0"
                max="500"
                step="10"
                value={searchRadius}
                onChange={(e) =>
                  setSearchRadius(Number(e.target.value))
                }
                className="w-24 accent-cyan-500"
              />

              <span
                className="
                  w-14
                  text-right
                  text-xm
                  font-bold
                  text-cyan-400
                  shrink-0
                "
              >
                {searchRadius} km
              </span>

            </div>

          </div>

        </div>
    </>
  );
}
