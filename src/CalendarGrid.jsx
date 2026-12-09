import React from 'react';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Lock, Pin, Sparkles } from 'lucide-react';
import { distanceKm } from './services/geoService';
import { PRIVATE_TYPES } from './services/privateCalendarService';
import { sameDay, dateKey, parseEventDate } from './calendarDates';

const WEEKDAYS = ['MO', 'DI', 'MI', 'DO', 'FR', 'SA', 'SO'];

const MONTHS = [
  'Januar',
  'Februar',
  'März',
  'April',
  'Mai',
  'Juni',
  'Juli',
  'August',
  'September',
  'Oktober',
  'November',
  'Dezember',
];

export default function CalendarGrid({
  currentMonth,
  previousMonth,
  nextMonth,
  goToday,
  calendarDays,
  selectedDate,
  today,
  privateEntries,
  privateEvents,
  privateFreeSpots,
  activeFilter,
  events,
  freeSpots,
  baseCoordinates,
  searchRadius,
  selectDate,
  isGuest,
}) {
  const isWithinRadius = (lat, lng) => {
    if (!baseCoordinates?.lat || !baseCoordinates?.lng) return true;
    if (!lat || !lng) return true;
    return distanceKm(baseCoordinates.lat, baseCoordinates.lng, lat, lng) <= searchRadius;
  };

  return (
    <section className="bg-[#080d17] border border-slate-800/80 rounded-2xl overflow-hidden shadow-2xl">
      {/* MONTH NAV HEADER */}
      <div className="flex items-center justify-between px-4 sm:px-6 py-4 bg-[#0b111e] border-b border-slate-800/80">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={previousMonth}
            aria-label="Vorheriger Monat"
            className="w-9 h-9 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 hover:border-cyan-500/40 text-slate-300 hover:text-cyan-400 flex items-center justify-center transition-all active:scale-95"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={nextMonth}
            aria-label="Nächster Monat"
            className="w-9 h-9 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 hover:border-cyan-500/40 text-slate-300 hover:text-cyan-400 flex items-center justify-center transition-all active:scale-95"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
            {MONTHS[currentMonth.getMonth()]}
          </h2>
          <span className="text-sm font-mono px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-cyan-400">
            {currentMonth.getFullYear()}
          </span>
        </div>

        <button
          type="button"
          onClick={goToday}
          className="flex items-center gap-1.5 bg-slate-900/90 hover:bg-cyan-500/15 border border-slate-700/80 hover:border-cyan-500/50 text-slate-200 hover:text-cyan-300 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all active:scale-95"
        >
          <CalendarIcon className="w-5 h-5 text-cyan-400" />
          <span>Heute</span>
        </button>
      </div>

      {/* WEEKDAYS */}
      <div className="grid grid-cols-7 bg-[#070b14] border-b border-slate-800/80">
        {WEEKDAYS.map((day, idx) => {
          const isWeekend = idx >= 5;
          return (
            <div
              key={day}
              className={`text-center text-[10px] sm:text-xs font-mono tracking-widest py-2.5 ${
                isWeekend ? 'text-cyan-400/70' : 'text-slate-500'
              }`}
            >
              {day}
            </div>
          );
        })}
      </div>

      {/* DAYS GRID */}
      <div className="grid grid-cols-7">
        {calendarDays.map(({ date, currentMonth: isCurrent }, index) => {
          const selected = sameDay(date, selectedDate);
          const isToday = sameDay(date, today);
          const isLastCol = (index + 1) % 7 === 0;

          const currentKey = dateKey(date);
          const privateEntry = privateEntries.find((entry) => entry.date === currentKey);
          const privateType = privateEntry && PRIVATE_TYPES[privateEntry.type];
          const dayPrivateEvents = privateEvents.filter((event) => event.event_date === currentKey);
          const dayPrivateFreeSpots = privateFreeSpots.filter((spot) => spot.spot_date === currentKey);

          const dayEvents =
            activeFilter === 'all' ||
            activeFilter === 'events' ||
            activeFilter === 'voting'
              ? events.filter((event) => {
                  const isVotingEvent =
                    (event.event_type || event.type) === 'voting';
                  if (activeFilter === 'voting' && !isVotingEvent) return false;
                  if (activeFilter === 'events' && isVotingEvent) return false;

                  const eventDate = parseEventDate(event.event_date);
                  return (
                    eventDate &&
                    sameDay(eventDate, date) &&
                    isWithinRadius(event?.lat, event?.lng)
                  );
                })
              : [];

          const dayFreeSpots =
            activeFilter === 'all' || activeFilter === 'freeSpots'
              ? freeSpots.filter((spot) => {
                  const spotDate = parseEventDate(spot.spot_date);
                  return (
                    spotDate &&
                    sameDay(spotDate, date) &&
                    isWithinRadius(spot?.lat, spot?.lng)
                  );
                })
              : [];

          // Alle sichtbaren Items des Tages für einheitliches Rendering & sauberes Limit bündeln
          const cellItems = [
            ...(privateType
              ? [
                  {
                    key: `priv-status-${currentKey}`,
                    type: 'privateStatus',
                    label: `${privateType.icon} ${privateType.label}`,
                  },
                ]
              : []),
            ...dayEvents.map((ev) => ({
              key: `ev-${ev.id}`,
              type: (ev.event_type || ev.type) === 'voting' ? 'voting' : 'event',
              label: isGuest && (ev.event_type || ev.type) !== 'voting'
                ? 'Event'
                : ev.title || ev.name,
            })),
            ...dayFreeSpots.map((sp) => ({
              key: `sp-${sp.id}`,
              type: 'freeSpot',
              label: isGuest ? 'Free Spot' : sp.title,
            })),
            ...dayPrivateEvents.map((ev) => ({
              key: `pev-${ev.id}`,
              type: 'privateEvent',
              label: ev.title,
            })),
            ...dayPrivateFreeSpots.map((sp) => ({
              key: `psp-${sp.id}`,
              type: 'privateSpot',
              label: sp.title,
            })),
          ];

          const visibleItems = cellItems.slice(0, 3);
          const hiddenCount = cellItems.length - visibleItems.length;

          return (
            <button
              key={index}
              type="button"
              onClick={() => selectDate(date)}
              className={`
                group relative min-h-[78px] sm:min-h-[104px] lg:min-h-[118px]
                ${!isLastCol ? 'border-r' : ''} border-b border-slate-800/60
                p-1.5 sm:p-2.5 text-left flex flex-col justify-start transition-all
                ${
                  !isCurrent
                    ? 'bg-[#050810] opacity-35 hover:opacity-60'
                    : 'bg-[#080d17] hover:bg-slate-900/50'
                }
                ${
                  selected
                    ? 'bg-gradient-to-b from-cyan-500/12 to-purple-500/10 shadow-[inset_0_0_0_1.5px_rgba(34,211,238,0.75)] z-10'
                    : ''
                }
              `}
            >
              {/* TAG-KOPFZEILE */}
              <div className="w-full flex items-center justify-between mb-1.5">
                <span
                  className={`inline-flex items-center justify-center w-6 h-6 sm:w-7 sm:h-7 rounded-lg text-xs sm:text-sm font-mono transition-colors ${
                    isToday
                      ? 'bg-cyan-500 text-slate-950 font-black shadow-md shadow-cyan-500/25'
                      : selected
                      ? 'bg-slate-800 text-cyan-300 font-bold'
                      : 'text-slate-300 group-hover:text-white'
                  }`}
                >
                  {date.getDate()}
                </span>

                {cellItems.length > 0 && (
                  <span className="hidden sm:inline-block text-[9px] font-mono text-slate-500">
                    {cellItems.length}
                  </span>
                )}
              </div>

              {/* EINTRÄGE ALS KOMPAKTE BADGES */}
              {visibleItems.length > 0 && (
                <div className="w-full space-y-1">
                  {visibleItems.map((item) => {
                    if (item.type === 'event') {
                      return (
                        <div
                          key={item.key}
                          className="flex items-center gap-1.5 px-1.5 py-0.5 rounded-md bg-cyan-500/10 border-l-2 border-cyan-400 text-[10px] sm:text-[11px] text-cyan-200 truncate"
                        >
                          <span className="truncate font-medium">{item.label}</span>
                        </div>
                      );
                    }

                    if (item.type === 'voting') {
                      return (
                        <div
                          key={item.key}
                          className="flex items-center gap-1.5 px-1.5 py-0.5 rounded-md bg-emerald-500/10 border-l-2 border-emerald-400 text-[10px] sm:text-[11px] text-emerald-200 truncate"
                        >
                          <span className="truncate font-medium">{item.label}</span>
                        </div>
                      );
                    }

                    if (item.type === 'freeSpot') {
                      return (
                        <div
                          key={item.key}
                          className="flex items-center gap-1.5 px-1.5 py-0.5 rounded-md bg-pink-500/10 border-l-2 border-pink-500 text-[10px] sm:text-[11px] text-pink-200 truncate"
                        >
                          <span className="truncate font-medium">{item.label}</span>
                        </div>
                      );
                    }

                    if (item.type === 'privateStatus') {
                      return (
                        <div
                          key={item.key}
                          className="flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-purple-500/15 border-l-2 border-purple-400 text-[10px] sm:text-[11px] text-purple-200 truncate"
                        >
                          <Lock className="w-2.5 h-2.5 shrink-0 text-purple-400" />
                          <span className="truncate">{item.label}</span>
                        </div>
                      );
                    }

                    if (item.type === 'privateEvent') {
                      return (
                        <div
                          key={item.key}
                          className="flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-500/10 border-l-2 border-amber-400 text-[10px] sm:text-[11px] text-amber-200 truncate"
                        >
                          <Pin className="w-2.5 h-2.5 shrink-0 text-amber-400" />
                          <span className="truncate">{item.label}</span>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={item.key}
                        className="flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-fuchsia-500/10 border-l-2 border-fuchsia-400 text-[10px] sm:text-[11px] text-fuchsia-200 truncate"
                      >
                        <Sparkles className="w-2.5 h-2.5 shrink-0 text-fuchsia-400" />
                        <span className="truncate">{item.label}</span>
                      </div>
                    );
                  })}

                  {hiddenCount > 0 && (
                    <div className="text-[10px] font-mono text-slate-400 pl-1">
                      +{hiddenCount} weitere
                    </div>
                  )}
                </div>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}