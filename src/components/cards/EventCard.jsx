import { useEffect, useState } from "react";
import { ArrowUpRight, Clock, MapPin } from "lucide-react";
import ReportContentLink from '../ReportContentLink';
import { distanceKm, geocodeAddress } from '../../services/geoService';

const geocodeCache = new Map();

function getCoordinates(address) {
  const key = address.trim().toLowerCase();
  if (!key) return Promise.resolve(null);

  if (!geocodeCache.has(key)) {
    const request = geocodeAddress(address).catch((error) => {
      geocodeCache.delete(key);
      throw error;
    });
    geocodeCache.set(key, request);
  }

  return geocodeCache.get(key);
}

export default function EventCard({ event, onViewEvent, distanceLocation }) {
  const [distance, setDistance] = useState(null);

  const eventLocation =
    distanceLocation ?? (event?.city ||
    event?.venue ||
    event?.location ||
    '');
  const eventLat = event?.lat;
  const eventLng = event?.lng;
  const distanceKey =
    eventLat != null && eventLng != null
      ? `${eventLat},${eventLng}`
      : eventLocation.trim().toLowerCase();

  useEffect(() => {
    let isCurrent = true;

    const getDistance = async () => {
      const latitude = Number(eventLat);
      const longitude = Number(eventLng);
      const hasEventCoordinates =
        eventLat != null &&
        eventLng != null &&
        Number.isFinite(latitude) &&
        Number.isFinite(longitude);

      const [origin, destination] = await Promise.all([
        getCoordinates('Braunau am Inn, Austria'),
        hasEventCoordinates
          ? Promise.resolve({ lat: latitude, lng: longitude })
          : getCoordinates(eventLocation),
      ]);

      if (!origin || !destination) return;

      const calculatedDistance = Math.round(
        distanceKm(origin.lat, origin.lng, destination.lat, destination.lng)
      );

      if (isCurrent) {
        setDistance({ key: distanceKey, kilometers: calculatedDistance });
      }
    };

    getDistance().catch((error) => {
      console.error('EVENT DISTANCE GEOCODING ERROR', error);
    });

    return () => {
      isCurrent = false;
    };
  }, [eventLat, eventLng, eventLocation, distanceKey]);

  if (!event) return null;

  const isVotingEvent =
    (event.event_type || event.type || event.category) === 'voting';
  const accentClasses = isVotingEvent
    ? {
        border: 'hover:border-emerald-400/70',
        shadow: 'hover:shadow-emerald-500/10',
        gradient: 'bg-gradient-to-r from-emerald-400 via-green-300 to-teal-500',
        dateBorder: 'border-emerald-500/30',
        dateText: 'text-emerald-400',
        category: 'text-emerald-400',
        clock: 'text-emerald-400/80',
        title: 'group-hover:text-emerald-300',
        mapPin: 'text-emerald-400',
        button:
          'bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 hover:border-emerald-400 text-emerald-300 hover:text-white',
      }
    : {
        border: 'hover:border-cyan-400/70',
        shadow: 'hover:shadow-cyan-500/10',
        gradient: 'bg-gradient-to-r from-cyan-400 via-cyan-300 to-sky-500',
        dateBorder: 'border-cyan-500/30',
        dateText: 'text-cyan-400',
        category: 'text-cyan-400',
        clock: 'text-cyan-400/80',
        title: 'group-hover:text-cyan-300',
        mapPin: 'text-cyan-400',
        button:
          'bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 hover:border-cyan-400 text-cyan-300 hover:text-white',
      };

  const eventDate = event.date || event.event_date;

  let weekday = '--';
  let dateLabel = '--.--';

  if (eventDate && /^\d{4}-\d{2}-\d{2}$/.test(eventDate)) {
    const [y, m, d] = eventDate.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    const weekdays = ['SO', 'MO', 'DI', 'MI', 'DO', 'FR', 'SA'];
    const months = ['JAN', 'FEB', 'MÄR', 'APR', 'MAI', 'JUN', 'JUL', 'AUG', 'SEP', 'OKT', 'NOV', 'DEZ'];

    weekday = weekdays[date.getDay()];
    dateLabel = `${String(date.getDate()).padStart(2, '0')}.${months[date.getMonth()]}`;
  }

  const venueParts = (event.city || '').split(',').map((v) => v.trim());
  const venueName = venueParts[0] || event.venue || 'Location folgt';
  const venueCity = venueParts[2] || venueParts[1] || '';

  return (
    <article
      onClick={() => onViewEvent?.(event)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onViewEvent?.(event);
        }
      }}
      className={`
        bg-[#081120] border border-slate-800/90 ${accentClasses.border}
        rounded-xl relative overflow-hidden flex flex-col
        group cursor-pointer select-none transition-all duration-200
        shadow-lg ${accentClasses.shadow}
      `}
    >
      {/* FARBBALKEN OBEN WIE BEI DEN CREW-KARTEN */}
      <div className={`h-[3px] w-full ${accentClasses.gradient}`} />

      {/* OBERES BANNER-BILD */}
      <div className="h-40 w-full relative overflow-hidden bg-slate-900 border-b border-slate-800/80">
        {event.slide1_url ? (
          <img
            src={event.slide1_url}
            alt={event.title || 'Event Banner'}
            loading="lazy"
            decoding="async"
            className="absolute top-1/2 -translate-y-1/2 w-full h-auto opacity-85 group-hover:opacity-100 transition-all duration-500"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-slate-900 to-slate-950" />
        )}

        {/* DATUM-BADGE OBEN LINKS */}
        <div className={`absolute top-2.5 left-2.5 z-10 bg-[#060c17]/95 border ${accentClasses.dateBorder} rounded-lg px-2.5 py-1.5 text-center font-mono leading-tight`}>
          <span className={`block text-[30px] font-bold ${accentClasses.dateText} tracking-widest`}>
            {weekday}
          </span>
          <span className="block text-sm font-black text-white tracking-tight">
            {dateLabel}
          </span>
        </div>

        {/* DISTANZ-BADGE OBEN RECHTS */}
        {distance?.key === distanceKey && (
          <div className="absolute top-2.5 right-2.5 z-10 bg-[#060c17]/90 border border-slate-700/80 rounded-lg px-2 py-1 text-[14px] font-mono text-cyan-300">
            {distance.kilometers} KM
          </div>
        )}
      </div>

      {/* KOMPAKTER KARTEN-INHALT */}
      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div>
          {/* EVENTTYPE + BEGINN */}
          <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-wider mb-1.5">
            <span className={`${accentClasses.category} font-bold truncate`}>
              #{event.category || 'EVENT'}
            </span>
            {(event.startTime || event.entryTime) && (
              <span className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                <Clock className={`w-3 h-3 ${accentClasses.clock}`} />
                {event.startTime || event.entryTime}
              </span>
            )}
          </div>

          {/* TITEL & ACT */}
          <h3 className={`text-sm font-black uppercase text-white tracking-tight line-clamp-1 ${accentClasses.title} transition-colors`}>
            {event.title}
          </h3>
          {event.shortDescription && (
            <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">
              {event.shortDescription}
            </p>
          )}
        </div>

        {/* LOCATION-ZEILE */}
        <div className="pt-2.5 border-t border-slate-800/80 flex items-center justify-between gap-2 text-xs text-slate-300">
          <div className="flex items-center gap-1.5 min-w-0">
            <MapPin className={`w-3.5 h-3.5 ${accentClasses.mapPin} shrink-0`} />
            <span className="font-semibold truncate">{venueName}</span>
            {venueCity && (
              <span className="text-slate-500 truncate hidden sm:inline">
                • {venueCity}
              </span>
            )}
          </div>
        </div>

        {/* FOOTER: REPORT DEZENT + MODAL-CTA */}
        <div
          className="pt-2.5 border-t border-slate-800/80 flex items-center justify-between gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          <ReportContentLink
            contentType="Event"
            contentId={event.id || event.eventId || event._id}
            title={event.title}
            className="text-[10px] font-mono uppercase tracking-wider text-slate-500 hover:text-slate-300 transition-colors"
          />

          <button
            type="button"
            onClick={() => onViewEvent?.(event)}
            className={`inline-flex items-center gap-1 ${accentClasses.button} font-bold text-[11px] font-mono uppercase tracking-wider px-3 py-1.5 rounded-lg transition-all`}
          >
            <span>Details</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
}