const FILTERS = [
  { id: 'all', label: 'Alle', icon: '📅' },
  { id: 'events', label: 'Events', icon: '⚡' },
  { id: 'freeSpots', label: 'Free Spots', icon: '●' },
  { id: 'voting', label: 'Voting', icon: '〽' },
  { id: 'private', label: 'Privat', icon: '🔒' },
];

function getCalendarWeek(date) {
  const thursday = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  thursday.setUTCDate(thursday.getUTCDate() + 4 - (thursday.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(thursday.getUTCFullYear(), 0, 1));

  return Math.ceil(((thursday - yearStart) / 86400000 + 1) / 7);
}

export function CalendarHeader({ setView }) {
  const calendarWeek = getCalendarWeek(new Date());

  return (
    <>
      {/* HEADER */}
      <div className="border-b border-slate-800/80 px-4 sm:px-6 py-5">
        <div className="max-w-[1600px] mx-auto flex items-center justify-between gap-5">

          <div>
            <div className="text-xs uppercase tracking-[0.25em] text-cyan-400 mb-1">
              GIGSDA
            </div>

            <h1 className="text-2xl sm:text-3xl font-black">
              Kalender
            </h1>
          </div>

          <div
            aria-label={`Kalenderwoche ${calendarWeek}`}
            className="rounded-xl border border-cyan-500/30 bg-cyan-500/5 px-4 py-2 text-right"
          >
            <div className="text-[10px] uppercase tracking-widest text-slate-400">
              Kalenderwoche
            </div>
            <div className="font-mono text-lg font-bold text-cyan-300">
              KW {String(calendarWeek).padStart(2, '0')}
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
  setView,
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
            <button
              key={filter.id}
              onClick={() => setActiveFilter(filter.id)}
              aria-pressed={activeFilter === filter.id}
              className={`
                whitespace-nowrap
                px-4 sm:px-6
                py-3
                rounded-xl
                border
                font-semibold
                transition
                ${
                  activeFilter === filter.id
                    ? 'bg-gradient-to-r from-cyan-500 to-purple-600 border-cyan-400 text-white'
                    : 'border-slate-700 text-slate-300 hover:border-slate-500'
                }
              `}
            >
              <span className="mr-2">{filter.icon}</span>
              {filter.label}
            </button>
          ))}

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

          {!isGuest && currentProfileType === 'Location' && (
            <button
              onClick={() => setShowFreeSpotForm(true)}
              className="
                whitespace-nowrap
                px-5 py-3
                rounded-xl
                border border-pink-500/40
                bg-pink-500/10
                text-pink-300
                font-bold
                hover:bg-pink-500/20
                transition
              "
            >
              + Free Spot
            </button>
          )}

          <button
            type="button"
            onClick={() => setView('freeSpotVoting')}
            className="
              whitespace-nowrap
              px-5 py-3
              rounded-xl
              border border-purple-500/40
              bg-purple-500/10
              text-purple-300
              font-bold
              hover:bg-purple-500/20
              transition
            "
          >
            + Voting
          </button>

          <button
            className="
              ml-auto
              whitespace-nowrap
              border border-slate-700
              rounded-xl
              px-5
              text-slate-300
              hover:border-purple-500
              transition
            "
          >
            ☰ Filter
          </button>
        </div>
    </>
  );
}
