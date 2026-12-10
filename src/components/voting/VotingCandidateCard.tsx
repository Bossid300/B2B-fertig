import { ArrowUpRight, MapPin, Music, Trophy, Vote } from 'lucide-react';
import type { VotingApplication } from '../../types/voting';

export type CandidateProfile = {
  id: string | number;
  city?: string;
  slide1_url?: string;
  gallery_slot1_url?: string;
  bannerUrl?: string;
  avatarMediaUrl?: string;
  avatarUrl?: string;
};

type VotingCandidateCardProps = {
  application: VotingApplication;
  profile?: CandidateProfile;
  voteCount: number;
  ownVoteCandidateProfileId: string | null;
  isAuthenticated: boolean;
  isCastingVote: boolean;
  onLogin: () => void;
  onPortfolio: () => void;
} & (
  | { isFinished: true; isWinner: boolean; onVote?: never }
  | { isFinished?: false; isWinner?: false; onVote: () => void }
);

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] || '')
    .join('')
    .toUpperCase();
}

export default function VotingCandidateCard({
  application,
  profile,
  voteCount,
  isFinished = false,
  isWinner = false,
  ownVoteCandidateProfileId,
  isAuthenticated,
  isCastingVote,
  onVote,
  onLogin,
  onPortfolio,
}: VotingCandidateCardProps) {
  const isSelectedByVoter =
    ownVoteCandidateProfileId === application.applicant_profile_id;
  const bannerSrc = profile?.slide1_url || profile?.gallery_slot1_url;
  const avatarSrc = profile?.avatarMediaUrl || profile?.avatarUrl;

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-slate-800/90 bg-[#081120] shadow-lg transition-all duration-200 hover:border-cyan-400/70 hover:shadow-cyan-500/10">
      <div className="h-[3px] w-full bg-cyan-400" />
      <div className="relative h-28 overflow-hidden border-b border-slate-800/80 bg-slate-900">
        {bannerSrc ? (
          <img src={bannerSrc} alt="" className="h-full w-full object-cover opacity-85 transition-all duration-500 group-hover:scale-105 group-hover:opacity-100" />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-slate-900 via-[#0b162a] to-slate-950" />
        )}
        {isWinner && (
          <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300 backdrop-blur-sm">
            <Trophy className="h-3 w-3" /> Gewinner
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4 pt-1">
        <div className="flex items-start gap-3">
          <div className="relative z-10 -mt-6 h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 border-[#081120] bg-slate-900 shadow-xl">
            {avatarSrc ? (
              <img src={avatarSrc} alt="" className="h-full w-full object-cover" />
            ) : (
              <div aria-hidden="true" className="flex h-full w-full items-center justify-center font-mono text-sm font-black text-slate-400">
                {getInitials(application.applicant_name)}
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1 pt-0.5">
            <h3 className="truncate text-sm font-black uppercase tracking-tight text-white">
              {application.applicant_name}
            </h3>
          </div>
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5 text-xs text-slate-300">
          <span className="inline-flex min-w-0 items-center gap-1">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
            <span className="truncate">{profile?.city || 'Kein Ort'}</span>
          </span>
          {application.genre && (
            <span className="inline-flex min-w-0 items-center gap-1 text-slate-400">
              <Music className="h-3.5 w-3.5 shrink-0 text-slate-500" />
              <span className="truncate">{application.genre}</span>
            </span>
          )}
        </div>
        {application.pitch && (
          <p className="flex-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-300">
            {application.pitch}
          </p>
        )}
        <div className="space-y-3 border-t border-slate-800/80 pt-3">
          <p className="inline-flex items-center gap-2 text-sm text-slate-400">
            <Vote className="h-4 w-4 text-cyan-400" />
            <strong className="text-xl font-black text-white">{voteCount.toLocaleString('de-DE')}</strong>
            {voteCount === 1 ? 'Stimme' : 'Stimmen'}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onPortfolio}
              className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-2 font-mono text-xs font-bold uppercase tracking-wider text-cyan-300 transition hover:border-cyan-400 hover:bg-cyan-500/25 hover:text-white"
            >
              Portfolio <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
            {!isFinished && (ownVoteCandidateProfileId ? (
              <button
                type="button"
                disabled
                className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                  isSelectedByVoter
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                    : 'border-slate-700 text-slate-500'
                }`}
              >
                {isSelectedByVoter ? '✓ Du hast abgestimmt' : 'Du hast bereits abgestimmt'}
              </button>
            ) : isAuthenticated ? (
              <button
                type="button"
                onClick={onVote}
                disabled={isCastingVote}
                className="rounded-lg bg-cyan-400 px-3 py-2 text-xs font-bold text-slate-950 transition hover:bg-cyan-300 disabled:cursor-wait disabled:opacity-50"
              >
                {isCastingVote ? 'Stimme wird gespeichert …' : 'Stimme abgeben'}
              </button>
            ) : (
              <button
                type="button"
                onClick={onLogin}
                className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:border-cyan-400 hover:text-cyan-200"
              >
                Anmelden zum Abstimmen
              </button>
            ))}
          </div>
        </div>
      </div>
    </article>
  );
}
