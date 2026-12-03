import { ArrowUpRight, MapPin } from 'lucide-react';
import BaseCard from './BaseCard';

export default function FreeSpotCard({
  spot,
  owner,
  onDetails,
  onPortfolio,
}) {
  if (!spot) return null;

  const bannerImage = owner?.slide1_url || owner?.bannerUrl || '';
  const avatarImage = owner?.avatarMediaUrl || owner?.avatarUrl || '';
  const ownerName =
    owner?.klarname ||
    owner?.name ||
    String(spot.owner_id || '') ||
    'Gigsda-Mitglied';
  const initials = String(ownerName).substring(0, 2).toUpperCase();

  return (
    <BaseCard className="group overflow-hidden rounded-xl border border-slate-800/90 bg-[#081120] transition-all duration-200 hover:border-pink-400/70 shadow-lg">
      {/* FARBBALKEN OBEN FÜR FREE SPOTS */}
      <div className="h-[3px] w-full bg-gradient-to-r from-pink-500 via-fuchsia-400 to-pink-400" />

      {/* BANNER-BEREICH (OHNE ÜBERLAGERTEN KLAPP-TEXT) */}
      <div
        onClick={onDetails}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onDetails?.();
          }
        }}
        className="relative h-24 w-full cursor-pointer overflow-hidden border-b border-slate-800/80 bg-slate-900"
      >
        {bannerImage ? (
          <img
            src={bannerImage}
            alt={spot.title || 'Free Spot Banner'}
            className="h-full w-full object-cover opacity-85 transition-transform duration-500 group-hover:scale-105 group-hover:opacity-100"
          />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-pink-950/70 via-slate-900 to-slate-950" />
        )}

        <span className="absolute right-2.5 top-2.5 z-10 rounded border border-pink-500/40 bg-[#060c17]/90 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-pink-300 backdrop-blur-sm">
          Free Spot
        </span>
      </div>

      {/* KOMPAKTER INHALT */}
      <div className="p-4 pt-3">
        <div className="flex items-start gap-3">
          <div className="-mt-8 relative z-20 h-14 w-14 shrink-0 overflow-hidden rounded-xl border-2 border-[#081120] bg-slate-900 shadow-lg">
            {avatarImage ? (
              <img
                src={avatarImage}
                alt={ownerName}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-slate-900 font-mono text-xs font-black text-pink-300">
                {initials}
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <h4 className="truncate text-sm font-black uppercase tracking-tight text-white transition-colors group-hover:text-pink-300">
              {spot.title}
            </h4>
            <p className="truncate font-mono text-[11px] text-slate-400">
              {spot.category || 'Free Spot'} · {ownerName}
            </p>
          </div>
        </div>

        {spot.location && (
          <div className="mt-3 flex items-center gap-1.5 border-t border-slate-800/80 pt-2.5 text-xs text-slate-300">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-pink-400" />
            <span className="truncate">{spot.location}</span>
          </div>
        )}
      </div>

      {/* AKTIONEN */}
      <div className="space-y-2 border-t border-slate-800/80 p-3">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onDetails}
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-pink-500/40 bg-pink-500/15 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-pink-200 transition hover:border-pink-400 hover:bg-pink-500/25 hover:text-white cursor-pointer"
          >
            <span>Details</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onPortfolio}
            className="rounded-lg border border-slate-800 bg-slate-900/90 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-slate-300 transition hover:border-slate-700 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            Portfolio
          </button>
        </div>
      </div>
    </BaseCard>
  );
}