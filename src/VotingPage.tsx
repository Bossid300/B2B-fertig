type VotingPageProps = {
  setView: (view: string) => void;
};

export default function VotingPage({ setView }: VotingPageProps) {
  return (
    <div className="min-h-screen bg-[#030816] px-4 py-8 text-white sm:px-6">
      <main className="mx-auto max-w-5xl">
        <div className="mb-8">
          <div className="mb-1 text-xs uppercase tracking-[0.25em] text-cyan-400">
            GIGSDA
          </div>
          <h1 className="text-2xl font-black sm:text-3xl">Voting</h1>
        </div>

        <section className="rounded-2xl border border-slate-800 bg-[#07101f] p-6 sm:p-8">
          <div className="mb-4 inline-flex rounded-xl border border-purple-500/30 bg-purple-500/10 px-3 py-2 text-sm font-bold text-purple-300">
            Im Aufbau
          </div>
          <p className="text-slate-200">
            Diese Funktion befindet sich aktuell im Aufbau.
          </p>
          <p className="mt-2 text-sm text-slate-400">
            Free Spot Voting wird hier integriert.
          </p>

          <button
            type="button"
            onClick={() => setView('calendar')}
            className="mt-6 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-5 py-3 font-semibold text-cyan-300 transition hover:bg-cyan-500/20"
          >
            Zurück zum Kalender
          </button>
        </section>
      </main>
    </div>
  );
}
