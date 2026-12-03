import { useEffect, useState } from 'react';
import { Clock3, MapPin, Music2, Trophy, Users } from 'lucide-react';
import type { Candidate, Spot } from '../../types/voting';

const demoSpot: Spot = {
  id: 'demo-free-spot-001',
  title: 'Indie Night – Dein Moment auf der Bühne',
  description: 'Ein Abend für neue Sounds und frische Live-Acts.',
  venueName: 'Club Neon',
  genre: 'Indie & Alternative',
  capacity: 250,
  eventDate: '2026-12-18',
  startTime: '20:00',
  applicationEndsAt: '2026-12-01T20:00:00+01:00',
  votingEndsAt: '2026-12-10T20:00:00+01:00',
  phase: 'voting_live',
  isDemo: true,
  winnerCandidateId: null,
};

const demoCandidates: Candidate[] = [
  {
    id: 'candidate-echo',
    talentName: 'Echo Avenue',
    imageUrl: '',
    genre: 'Indie Rock',
    pitch: 'Gitarren, große Refrains und Songs über alles, was nachts wach hält.',
    votesCount: 84,
    createdAt: '2026-11-25T10:00:00Z',
  },
  {
    id: 'candidate-nova',
    talentName: 'Nova June',
    imageUrl: '',
    genre: 'Dream Pop',
    pitch: 'Schwebende Synths und eine Stimme zwischen Melancholie und Aufbruch.',
    votesCount: 62,
    createdAt: '2026-11-26T10:00:00Z',
  },
  {
    id: 'candidate-midnight',
    talentName: 'Midnight Radio',
    imageUrl: '',
    genre: 'Alternative',
    pitch: 'Druckvolle Live-Energie mit einem Sound für die letzte Zugabe.',
    votesCount: 47,
    createdAt: '2026-11-27T10:00:00Z',
  },
  {
    id: 'candidate-luna',
    talentName: 'Luna & The Satellites',
    imageUrl: '',
    genre: 'Indie Pop',
    pitch: 'Eingängige Melodien, mehrstimmiger Gesang und ein bisschen Sternenstaub.',
    votesCount: 31,
    createdAt: '2026-11-28T10:00:00Z',
  },
];

function getCountdown(target: string, now: number) {
  const secondsLeft = Math.max(0, Math.floor((Date.parse(target) - now) / 1000));

  return [
    { value: Math.floor(secondsLeft / 86400), label: 'Tage' },
    { value: Math.floor(secondsLeft / 3600) % 24, label: 'Std' },
    { value: Math.floor(secondsLeft / 60) % 60, label: 'Min' },
    { value: secondsLeft % 60, label: 'Sek' },
  ];
}

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}

export default function VotingDemoPage() {
  const [now, setNow] = useState(() => Date.now());
  const totalVotes = demoCandidates.reduce((total, candidate) => total + candidate.votesCount, 0);
  const countdown = getCountdown(demoSpot.votingEndsAt, now);
  const eventDate = new Date(`${demoSpot.eventDate}T12:00:00`).toLocaleDateString('de-DE', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(intervalId);
  }, []);

  return (
    <div className="min-h-screen bg-[#030816] px-4 py-8 text-white sm:px-6 lg:py-12">
      <main className="mx-auto max-w-6xl">
        <header className="mb-8 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.25em] text-cyan-400">
              <Music2 className="h-4 w-4" />
              GIGSDA · Free Spot Voting
            </div>
            <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Voting</h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-400 sm:text-base">
              Entdecke neue Talente und entscheide, wer auf die Bühne kommt.
            </p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-cyan-300">
            <span className="h-2 w-2 animate-pulse rounded-full bg-cyan-400" />
            Demo · Live Voting
          </span>
        </header>

        <section className="overflow-hidden rounded-2xl border border-slate-800 bg-[#07101f]">
          <div className="border-b border-slate-800 p-5 sm:p-7">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider text-pink-300">
              <span className="rounded-full border border-pink-500/30 bg-pink-500/10 px-3 py-1">
                {demoSpot.genre}
              </span>
              <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-slate-300">
                Abstimmung offen
              </span>
            </div>
            <h2 className="mt-4 text-2xl font-black sm:text-3xl">{demoSpot.title}</h2>
            <p className="mt-2 text-sm text-slate-400">{demoSpot.description}</p>
            <div className="mt-5 flex flex-wrap gap-x-6 gap-y-3 text-sm text-slate-300">
              <span className="inline-flex items-center gap-2">
                <MapPin className="h-4 w-4 text-cyan-400" />
                {demoSpot.venueName}
              </span>
              <span>{eventDate} · {demoSpot.startTime} Uhr</span>
              <span className="inline-flex items-center gap-2">
                <Users className="h-4 w-4 text-cyan-400" />
                Kapazität {demoSpot.capacity}
              </span>
            </div>
          </div>

          <div className="grid gap-4 p-5 sm:grid-cols-[1fr_auto] sm:items-center sm:p-7">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-300">
                <Clock3 className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
                  Voting endet in
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  {new Date(demoSpot.votingEndsAt).toLocaleString('de-DE', {
                    day: 'numeric',
                    month: 'long',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
            </div>
            <div className="flex gap-2 sm:gap-3">
              {countdown.map(({ value, label }) => (
                <div
                  key={label}
                  className="min-w-14 rounded-xl border border-slate-800 bg-[#030816] px-2 py-2 text-center sm:min-w-16 sm:px-3"
                >
                  <span className="block font-mono text-xl font-bold text-white sm:text-2xl">
                    {String(value).padStart(2, '0')}
                  </span>
                  <span className="mt-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    {label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mt-8">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold sm:text-2xl">Die Talente im Rennen</h2>
              <p className="mt-1 text-sm text-slate-400">
                Eine Bühne, vier Acts – deine Stimme macht den Unterschied.
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#07101f] px-4 py-2 text-right">
              <span className="block text-[10px] font-bold uppercase tracking-widest text-slate-500">
                Stimmen gesamt
              </span>
              <span className="font-mono text-lg font-bold text-cyan-300">
                {totalVotes.toLocaleString('de-DE')}
              </span>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {demoCandidates.map((candidate, index) => {
              const percentage = totalVotes === 0 ? 0 : (candidate.votesCount / totalVotes) * 100;

              return (
                <article
                  key={candidate.id}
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
            })}
          </div>

          <p className="mt-4 text-center text-xs text-slate-500">
            Demo-Anzeige mit statischen Kandidaten- und Stimmen-Daten.
          </p>
        </section>
      </main>
    </div>
  );
}
