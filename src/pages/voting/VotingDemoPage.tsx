import { Music2 } from 'lucide-react';
import CandidateCard from '../../components/voting/CandidateCard';
import SpotHeader from '../../components/voting/SpotHeader';
import VotingProgress from '../../components/voting/VotingProgress';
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

export default function VotingDemoPage() {
  const totalVotes = demoCandidates.reduce((total, candidate) => total + candidate.votesCount, 0);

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

        <SpotHeader spot={demoSpot} />
        <VotingProgress
          phase={demoSpot.phase}
          applicationEndsAt={demoSpot.applicationEndsAt}
          votingEndsAt={demoSpot.votingEndsAt}
          totalVotes={totalVotes}
          candidateCount={demoCandidates.length}
        />

        <section className="mt-8">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold sm:text-2xl">Die Talente im Rennen</h2>
              <p className="mt-1 text-sm text-slate-400">
                Eine Bühne, vier Acts – deine Stimme macht den Unterschied.
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {demoCandidates.map((candidate, index) => (
              <CandidateCard
                key={candidate.id}
                candidate={candidate}
                index={index}
                totalVotes={totalVotes}
              />
            ))}
          </div>

          <p className="mt-4 text-center text-xs text-slate-500">
            Demo-Anzeige mit statischen Kandidaten- und Stimmen-Daten.
          </p>
        </section>
      </main>
    </div>
  );
}
