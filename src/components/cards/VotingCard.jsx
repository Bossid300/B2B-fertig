import { useEffect, useState } from 'react';
import { Check, Clock, MapPin, Users, Vote } from 'lucide-react';
import { distanceKm, geocodeAddress } from '../../services/geoService';

const phases = [
  { status: 'application_open', label: 'Bewerbungsphase' },
  { status: 'voting_live', label: 'Live-Voting' },
  { status: 'finished', label: 'Gewinner & Event' },
];

const geocodeCache = new Map();

function getCoordinates(address) {
  const key = address.trim().toLowerCase();
  if (!key) return Promise.resolve(null);
  if (!geocodeCache.has(key)) {
    geocodeCache.set(key, geocodeAddress(address).catch((error) => {
      geocodeCache.delete(key);
      throw error;
    }));
  }
  return geocodeCache.get(key);
}

function EventDistance({ event }) {
  const [distance, setDistance] = useState(null);
  const location = event.city || event.venue || event.location || event.venueName || '';
  const { lat, lng } = event;
  const distanceKey = lat != null && lng != null
    ? `${lat},${lng}`
    : location.trim().toLowerCase();

  useEffect(() => {
    let active = true;
    const latitude = Number(lat);
    const longitude = Number(lng);
    const hasCoordinates = lat != null && lng != null
      && Number.isFinite(latitude) && Number.isFinite(longitude);

    Promise.all([
      getCoordinates('Braunau am Inn, Austria'),
      hasCoordinates
        ? Promise.resolve({ lat: latitude, lng: longitude })
        : getCoordinates(location),
    ]).then(([origin, destination]) => {
      if (active && origin && destination) {
        setDistance({
          key: distanceKey,
          kilometers: Math.round(distanceKm(origin.lat, origin.lng, destination.lat, destination.lng)),
        });
      }
    }).catch((error) => {
      console.error('VOTING DISTANCE GEOCODING ERROR', error);
    });

    return () => { active = false; };
  }, [lat, lng, location, distanceKey]);

  if (distance?.key !== distanceKey) return null;
  return (
    <div className="absolute right-2.5 top-2.5 rounded-lg border border-slate-700/80 bg-[#060c17]/90 px-2 py-1 font-mono text-[14px] text-cyan-300">
      {distance.kilometers} KM
    </div>
  );
}

function formatDeadline(value) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return 'Nicht verfügbar';
  return `${String(date.getDate()).padStart(2, '0')}.${String(date.getMonth() + 1).padStart(2, '0')}.${date.getFullYear()} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export default function VotingCard({ event, onViewVoting, onViewEvent }) {
  if (!event) return null;

  const currentPhase = phases.findIndex((phase) => phase.status === event.status);
  const banner = event.promotionData?.promoImage || event.slide1_url;
  const location = event.promotionData?.venueName || event.venueName || event.venue || event.location || event.city;
  const winnerName = event.winnerName || (event.winnerCandidateId ? 'Nicht verfügbar' : 'Kein Gewinner');
  const eventDate = event.date || event.event_date || event.eventDate;
  let weekday = '--';
  let dateLabel = '--.--';
  if (typeof eventDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(eventDate)) {
    const [year, month, day] = eventDate.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    if (date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day) {
      const weekdays = ['SO', 'MO', 'DI', 'MI', 'DO', 'FR', 'SA'];
      const months = ['JAN', 'FEB', 'MÄR', 'APR', 'MAI', 'JUN', 'JUL', 'AUG', 'SEP', 'OKT', 'NOV', 'DEZ'];
      weekday = weekdays[date.getDay()];
      dateLabel = `${String(day).padStart(2, '0')}.${months[month - 1]}`;
    }
  }
  const startTime = event.promotionData?.startTime || event.startTime || event.promotionData?.entryTime || event.entryTime;
  const candidateCount = event.candidateCount ?? event.applicantCount;
  const voteCount = event.totalVoteCount;

  return (
    <article className="overflow-hidden rounded-xl border border-slate-800/90 bg-[#081120] shadow-lg">
      <div className="h-[3px] w-full bg-gradient-to-r from-emerald-400 via-green-300 to-teal-500" />
      <div className="relative h-28 overflow-hidden border-b border-slate-800/80 bg-slate-900">
        {banner ? (
          <img src={banner} alt={event.title || 'Voting Banner'} className="h-full w-full object-cover" />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-slate-900 to-slate-950" />
        )}
        <div className="absolute left-2.5 top-2.5 rounded-lg border border-emerald-500/30 bg-[#060c17]/95 px-2.5 py-1.5 text-center font-mono leading-tight">
          <span className="block text-[30px] font-bold tracking-widest text-emerald-400">{weekday}</span>
          <span className="block text-sm font-black tracking-tight text-white">{dateLabel}</span>
        </div>
        <EventDistance event={event} />
      </div>
      <div className="space-y-3 p-4">
        <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-wider">
          <span className="font-bold text-emerald-400">#VOTING</span>
          {startTime && (
            <span className="inline-flex items-center gap-1 text-slate-400">
              <Clock className="h-3 w-3 text-emerald-400/80" />
              {startTime}
            </span>
          )}
        </div>
        <h3 className="text-sm font-black uppercase tracking-tight text-white">{event.title || event.name || 'Unbenanntes Voting'}</h3>
        <div className="flex items-center gap-1.5 text-xs text-slate-300">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          <span>{location || 'Location folgt'}</span>
        </div>
        <section aria-label="Voting-Phasen" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-3">
          <ol className="grid grid-cols-3">
            {phases.map((phase, index) => {
              const isCurrent = index === currentPhase;
              const isComplete = currentPhase >= 0 && index < currentPhase;

              return (
                <li key={phase.status} aria-current={isCurrent ? 'step' : undefined} className="relative flex min-w-0 flex-col items-center text-center">
                  {index < phases.length - 1 && (
                    <span aria-hidden="true" className={`absolute left-1/2 right-[-50%] top-3 h-px ${isComplete ? 'bg-emerald-400' : 'bg-slate-600'}`} />
                  )}
                  <span className={`relative z-10 flex h-6 w-6 items-center justify-center rounded-full border text-[10px] font-bold ${
                    isCurrent
                      ? 'border-emerald-400 bg-emerald-400 text-slate-950'
                      : isComplete
                        ? 'border-emerald-400 bg-emerald-950 text-emerald-300'
                        : 'border-slate-600 bg-slate-900 text-slate-400'
                  }`}>
                    {isComplete ? <Check aria-hidden="true" className="h-3.5 w-3.5" /> : index + 1}
                  </span>
                  <span className={`mt-1.5 text-[10px] leading-tight ${isCurrent ? 'font-bold text-emerald-300' : isComplete ? 'text-slate-300' : 'text-slate-500'}`}>
                    {phase.label}
                    <span className="sr-only">{isCurrent ? ' – aktuell' : isComplete ? ' – erledigt' : ' – ausstehend'}</span>
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
        <dl className="space-y-1 border-t border-slate-800/80 pt-3 text-xs text-slate-300">
          {event.status === 'application_open' && (
            <>
              <div><dt className="inline">Bewerber: </dt><dd className="inline font-bold text-white">{event.applicantCount ?? '–'}</dd></div>
              <div><dt className="inline">Bewerbungsende: </dt><dd className="inline font-bold text-white">{formatDeadline(event.applicationEndsAt)}</dd></div>
            </>
          )}
          {event.status === 'voting_live' && (
            <div className="flex items-center gap-x-3 whitespace-nowrap">
              <div className="inline-flex items-center gap-1.5">
                <Users aria-hidden="true" className="h-3.5 w-3.5 text-emerald-400" />
                <dt className="sr-only">Kandidaten</dt>
                <dd><strong className="text-white">{candidateCount ?? '–'}</strong> {candidateCount != null && Number(candidateCount) === 1 ? 'Kandidat' : 'Kandidaten'}</dd>
              </div>
              <div className="inline-flex items-center gap-1.5">
                <Vote aria-hidden="true" className="h-3.5 w-3.5 text-emerald-400" />
                <dt className="sr-only">Stimmen</dt>
                <dd><strong className="text-white">{voteCount ?? '–'}</strong> {voteCount != null && Number(voteCount) === 1 ? 'Stimme' : 'Stimmen'}</dd>
              </div>
            </div>
          )}
          {event.status === 'finished' && (
            <>
              <div><dt className="inline">Gewinner: </dt><dd className="inline font-bold text-white">{winnerName}</dd></div>
              <div><dt className="inline">Stimmen: </dt><dd className="inline font-bold text-white">{event.winnerVoteCount ?? '–'}</dd></div>
            </>
          )}
        </dl>
        <div className={`grid ${onViewEvent ? 'grid-cols-2' : 'grid-cols-1'} gap-2 border-t border-slate-800/80 pt-3`}>
          <button type="button" onClick={() => onViewVoting?.(event)} className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/25 hover:text-white">
            {event.status === 'finished' ? 'Ergebnis' : 'Voting'}
          </button>
          {onViewEvent && (
            <button type="button" onClick={() => onViewEvent(event)} className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-200 transition hover:bg-slate-800 hover:text-white">
              Event
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
