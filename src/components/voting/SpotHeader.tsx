import { ArrowUpRight, MapPin, Share2, Users } from 'lucide-react';
import type { Spot, SpotPhase } from '../../types/voting';

type SpotHeaderProps = {
  spot: Spot;
  featured?: boolean;
  imageUrl?: string;
  onShare?: () => void;
  onViewEvent?: () => void;
};

const phaseLabels: Record<SpotPhase, string> = {
  application_open: 'Bewerbungsphase',
  voting_live: 'Abstimmung offen',
  finished: 'Voting beendet',
};

export default function SpotHeader({ spot, featured = false, imageUrl, onShare, onViewEvent }: SpotHeaderProps) {
  const eventDate = new Date(`${spot.eventDate}T12:00:00`).toLocaleDateString('de-DE', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <section className="relative overflow-hidden rounded-2xl border border-slate-800 bg-[#07101f]">
      {featured && imageUrl && (
        <img src={imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
      )}
      {featured && (
        <div className="absolute inset-0 bg-gradient-to-r from-[#030816] via-[#030816]/90 to-[#030816]/60" />
      )}
      <div className={`relative ${featured ? 'flex min-h-[260px] flex-col justify-end p-6 sm:min-h-[320px] sm:p-10' : 'p-5 sm:p-7'}`}>
        {(onShare || onViewEvent) && (
          <div className={`flex flex-wrap justify-end gap-2 ${featured ? 'mb-auto -mt-2 -mr-2 pb-4 sm:-mt-6 sm:-mr-6' : 'mb-4'}`}>
            {onViewEvent && (
              <button type="button" onClick={onViewEvent} className="inline-flex items-center gap-2 rounded-lg border border-slate-600 bg-slate-950/80 px-3 py-2 text-xs font-bold text-slate-200 transition hover:border-cyan-400 hover:text-white">
                Event ansehen <ArrowUpRight className="h-4 w-4" />
              </button>
            )}
            {onShare && (
              <button type="button" onClick={onShare} className="inline-flex items-center gap-2 rounded-lg border border-cyan-500/40 bg-slate-950/80 px-3 py-2 text-xs font-bold text-cyan-300 transition hover:border-cyan-400 hover:text-white">
                <Share2 className="h-4 w-4" /> Voting teilen
              </button>
            )}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider text-pink-300">
          <span className="rounded-full border border-pink-500/30 bg-pink-500/10 px-3 py-1">
            {spot.genre}
          </span>
          <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-slate-300">
            {phaseLabels[spot.phase]}
          </span>
        </div>
        {featured ? (
          <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-5xl">{spot.title}</h1>
        ) : (
          <h2 className="mt-4 text-2xl font-black sm:text-3xl">{spot.title}</h2>
        )}
        <p className="mt-2 text-sm text-slate-400">{spot.description}</p>
        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-3 text-sm text-slate-300">
          <span className="inline-flex items-center gap-2">
            <MapPin className="h-4 w-4 text-cyan-400" />
            {spot.venueName}
          </span>
          <span>{eventDate} · {spot.startTime} Uhr</span>
          <span className="inline-flex items-center gap-2">
            <Users className="h-4 w-4 text-cyan-400" />
            Kapazität {spot.capacity}
          </span>
        </div>
      </div>
    </section>
  );
}
