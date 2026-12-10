import { AudioLines, Check, Clock3, Trophy, Users } from 'lucide-react';
import type { SpotPhase } from '../../types/voting';
import Countdown from './Countdown';

type VotingProgressProps = {
  phase: SpotPhase;
  applicationEndsAt: string;
  votingEndsAt: string;
  totalVotes: number;
  candidateCount: number;
  showStats?: boolean;
};

const phases: { id: SpotPhase; label: string; icon: typeof Check }[] = [
  { id: 'application_open', label: 'Bewerbungsphase', icon: Check },
  { id: 'voting_live', label: 'Live Voting', icon: AudioLines },
  { id: 'finished', label: 'Gewinner', icon: Trophy },
];

export default function VotingProgress({
  phase,
  applicationEndsAt,
  votingEndsAt,
  totalVotes,
  candidateCount,
  showStats = true,
}: VotingProgressProps) {
  const countdownTarget = phase === 'application_open' ? applicationEndsAt : votingEndsAt;
  const countdownLabel = phase === 'application_open' ? 'Bewerbung endet in' : 'Voting endet in';

  return (
    <section className="mt-5 rounded-2xl border border-slate-800 bg-[#07101f] p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
        {phases.map(({ id, label, icon: Icon }, index) => {
          const currentIndex = phases.findIndex((item) => item.id === phase);
          const isCurrent = id === phase;
          const isComplete = index < currentIndex;

          return (
            <div key={id} className="flex items-center gap-3">
              <span
                className={`inline-flex items-center gap-2 text-xs font-semibold sm:text-sm ${
                  isCurrent
                    ? 'text-cyan-300'
                    : isComplete
                      ? 'text-slate-300'
                      : 'text-slate-500'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </span>
              {index < phases.length - 1 && <span className="h-px w-5 bg-slate-700 sm:w-10" />}
            </div>
          );
        })}
      </div>

      {showStats && <div className="mt-6 grid gap-4 border-t border-slate-800 pt-5 sm:grid-cols-[1fr_auto_auto] sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-300">
            <Clock3 className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
              {phase === 'finished' ? 'Abstimmung beendet' : countdownLabel}
            </p>
            {phase !== 'finished' && (
              <p className="mt-1 text-sm text-slate-500">
                {new Date(countdownTarget).toLocaleString('de-DE', {
                  day: 'numeric',
                  month: 'long',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            )}
          </div>
        </div>
        {phase !== 'finished' && <Countdown target={countdownTarget} />}
        <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-[#030816] px-4 py-3">
          <Users className="h-4 w-4 text-cyan-400" />
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-widest text-slate-500">
              Talente · Stimmen
            </span>
            <span className="font-mono text-sm font-bold text-white">
              {candidateCount} · {totalVotes.toLocaleString('de-DE')}
            </span>
          </div>
        </div>
      </div>}
    </section>
  );
}
