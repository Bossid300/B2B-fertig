import { Trophy } from 'lucide-react';
import type { Candidate } from '../../types/voting';

type CandidateCardProps = {
  candidate: Candidate;
  index: number;
  totalVotes: number;
};

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}

export default function CandidateCard({
  candidate,
  index,
  totalVotes,
}: CandidateCardProps) {
  const percentage = totalVotes === 0 ? 0 : (candidate.votesCount / totalVotes) * 100;

  return (
    <article
      className="rounded-2xl border border-slate-800 bg-[#07101f] p-4 transition hover:border-cyan-500/40 sm:p-5"
    >
      <div className="flex gap-4">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl border border-purple-500/30 bg-gradient-to-br from-cyan-500/20 to-purple-600/30 font-mono text-xl font-black text-cyan-200 sm:h-24 sm:w-24">
          {getInitials(candidate.talentName)}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
                Act {String(index + 1).padStart(2, '0')}
              </span>
              <h3 className="mt-1 text-lg font-bold">{candidate.talentName}</h3>
            </div>
            <span className="rounded-lg border border-purple-500/30 bg-purple-500/10 px-2 py-1 text-xs font-semibold text-purple-300">
              {candidate.genre}
            </span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">{candidate.pitch}</p>
        </div>
      </div>

      <div className="mt-5 flex items-end justify-between gap-3">
        <div>
          <span className="block text-2xl font-black text-white">
            {percentage.toLocaleString('de-DE', {
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
            })}
            <span className="ml-1 text-sm font-bold text-cyan-300">%</span>
          </span>
          <span className="mt-1 inline-flex items-center gap-1.5 text-xs text-slate-400">
            <Trophy className="h-3.5 w-3.5 text-amber-400" />
            {candidate.votesCount.toLocaleString('de-DE')} Stimmen
          </span>
        </div>
        <span className="text-xs font-semibold text-slate-500">
          Platz {index + 1}
        </span>
      </div>
      <div
        className="mt-3 h-2 overflow-hidden rounded-full bg-slate-900"
        role="progressbar"
        aria-label={`Stimmenanteil für ${candidate.talentName}`}
        aria-valuenow={Number(percentage.toFixed(1))}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-purple-500 transition-all"
          style={{ width: `${percentage}%` }}
        />
      </div>
    </article>
  );
}
