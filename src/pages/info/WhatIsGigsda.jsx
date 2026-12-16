import React, { useState } from 'react';
import { Printer, ShieldCheck, Sparkles, ChevronDown } from 'lucide-react';
import ShareButton from '../../components/ShareButton';

const ROLES = [
  {
    id: 'kuenstler',
    icon: '🎤',
    title: 'Künstler',
    summary: 'Werde für Locations, Veranstalter und Fans sichtbar und bewerbe dich gezielt auf Free Spots.',
    details:
      'Bei GIGSDA wirst du als Künstler sichtbar – für Locations, Veranstalter und Fans. Du kannst dich auf Free Spots bewerben, bei denen die Community mit abstimmt, und so leichter an echte Auftritte kommen. Statt endloser Anfragen hast du eine zentrale Anlaufstelle für Buchungen und neue Möglichkeiten.',
  },
  {
    id: 'locations',
    icon: '📍',
    title: 'Locations',
    summary: 'Fülle freie Termine mit Free Spots, Community-Voting oder passenden Acts aus deiner Region.',
    details:
      'Als Location kannst du freie Termine einfach als Free Spot einstellen und passende Künstler finden – oder die Community per Voting entscheiden lassen. So werden leere Abende gefüllt, ohne langen Suchaufwand. Gleichzeitig wirst du für Acts und Veranstalter in der Region besser auffindbar.',
  },
  {
    id: 'veranstalter',
    icon: '💼',
    title: 'Veranstalter',
    summary: 'Bündle Künstler, Locations und Technik an einem Ort und plane Events schneller.',
    details:
      'GIGSDA bringt Künstler, Locations und Technik an einem Ort zusammen. Du sparst Zeit bei der Suche und Planung, behältst den Überblick über mögliche Acts und kannst Free Spots oder Events gezielt bespielen. Die Community kann zusätzlich mitentscheiden, wer auf die Bühne kommt.',
  },
  {
    id: 'fans',
    icon: '🎉',
    title: 'Fans',
    summary: 'Entdecke lokale Gigs, stimme bei Free Spots ab und gestalte die Szene aktiv mit.',
    details:
      'Als Fan entdeckst du neue Bands und lokale Gigs, kannst bei Free Spots mitabstimmen und die Szene aktiv mitgestalten. Du bist näher dran an dem, was in deiner Region passiert – und hilfst mit deiner Stimme, dass die richtigen Acts auf die Bühne kommen.',
  },
  {
    id: 'techniker',
    icon: '🎛️',
    title: 'Techniker',
    summary: 'Werde für Veranstalter und Locations sichtbar und finde passende Einsätze in der Region.',
    details:
      'Als Techniker wirst du für Locations und Veranstalter sichtbar und kommst schneller an Einsätze. Statt ständiger Eigenakquise findest du über die Plattform passende Jobs in der Region – von einzelnen Gigs bis zu wiederkehrenden Zusammenarbeiten.',
  },
  {
    id: 'catering',
    icon: '🍽️',
    title: 'Catering',
    summary: 'Werde direkt gefunden, wo für Events und Crews Verpflegung gebraucht wird.',
    details:
      'Als Caterer wirst du direkt von Locations und Veranstaltern gefunden, die für Events Verpflegung brauchen. Statt über Umwege an Jobs zu kommen, erscheinst du genau dort, wo Live-Events geplant werden – unkompliziert und regional.',
  },
  {
    id: 'security',
    icon: '🛡️',
    title: 'Security',
    summary: 'Erhalte Anfragen für Events und baue langfristige Kontakte in der regionalen Szene auf.',
    details:
      'Als Security-Dienst wirst du für Veranstalter und Locations sichtbar, die für ihre Events Personal suchen. Über GIGSDA kommst du schneller an Einsätze und baust langfristige Verbindungen in der regionalen Event-Szene auf.',
  },
  {
    id: 'verleih',
    icon: '🔌',
    title: 'Verleih',
    summary: 'Werde von Acts, Crews und Veranstaltern gefunden, die PA, Licht oder Bühne suchen.',
    details:
      'Als Verleiher von PA, Licht, Bühne oder Equipment wirst du genau von den Leuten gefunden, die für Gigs und Events Technik brauchen. Weniger Kaltakquise, mehr direkte Anfragen aus der Live-Szene.',
  },
  {
    id: 'deko-stage',
    icon: '🎭',
    title: 'Deko / Stage',
    summary: 'Gestalte Bühnenbilder, Kulissen und Atmosphäre für Events, Festivals und Locations.',
    details:
      'Als Deko- oder Stage-Designer machst du Bühnen, Räume und Festivals visuell unvergesslich. Über GIGSDA finden dich Veranstalter und Locations, die kreative Konzepte, Bühnenbau oder stimmungsvolle Raumgestaltung für ihre Events suchen.',
  },
  {
    id: 'logistik',
    icon: '🚚',
    title: 'Logistik',
    summary: 'Unterstütze Events mit Transport, Aufbau-Koordination und reibungslosen Abläufen.',
    details:
      'In der Logistik sorgst du dafür, dass Equipment, Technik und Materialien pünktlich an den richtigen Ort kommen. Veranstalter, Verleiher und Crews finden dich über GIGSDA für zuverlässige Transporte und reibungslose Abläufe vor und nach dem Event.',
  },
];

export default function WhatIsGigsda({ setView }) {
  const [openIds, setOpenIds] = useState([]);

  const toggleRole = (id) => {
    setOpenIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const allExpanded = openIds.length === ROLES.length;

  const toggleAll = () => {
    setOpenIds(allExpanded ? [] : ROLES.map((r) => r.id));
  };

  return (
    <div className="relative min-h-screen bg-[#05050a] text-slate-200 font-sans overflow-x-hidden">
      {/* Hintergrundbild */}
      <div
        className="fixed inset-0 bg-cover bg-top bg-no-repeat opacity-[0.62] blur-[1.5px] brightness-[0.85] contrast-[1.05] z-0 pointer-events-none"
        style={{ backgroundImage: "url('/s.jpg')" }}
      />

      {/* Overlay */}
      <div
        className="fixed inset-0 z-[1] pointer-events-none"
        style={{
          background: `
            radial-gradient(ellipse 100% 80% at 20% 20%, rgba(236, 72, 153, 0.12), transparent 50%),
            radial-gradient(ellipse 80% 70% at 80% 30%, rgba(6, 182, 212, 0.12), transparent 45%),
            linear-gradient(to bottom, rgba(5,5,10,0.35), rgba(5,5,10,0.65))
          `,
        }}
      />

      {/* Noise Overlay */}
      <div
        className="fixed inset-0 z-[2] pointer-events-none opacity-[0.03]"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.7' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
        }}
      />

      {/* Content */}
      <div className="relative z-10">
        <main className="pt-10 pb-24 px-4">
          <div className="max-w-6xl mx-auto space-y-12">
            {/* BANNER HEADER */}
            <div className="relative rounded-3xl bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 border border-slate-800/80 p-8 shadow-2xl">
              <div className="absolute inset-0 overflow-hidden rounded-3xl pointer-events-none">
                <div className="absolute top-0 right-0 p-6 text-slate-800 opacity-20">
                  <Sparkles size={160} />
                </div>
              </div>
              <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
                <div className="max-w-2xl">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-950/40 border border-cyan-500/30 text-cyan-400 text-[10px] font-black uppercase tracking-widest mb-4 shadow-[0_0_15px_rgba(6,182,212,0.15)]">
                    <ShieldCheck size={12} /> Gigsda Engine V3.0 Activated
                  </div>
                  <h1 className="text-3xl sm:text-4xl font-black uppercase tracking-tight mb-2 bg-gradient-to-r from-white via-slate-200 to-slate-500 bg-clip-text text-transparent">
                    Was ist Gigsda für dich?
                  </h1>
                  <p className="text-xs text-slate-400 leading-relaxed max-w-lg uppercase tracking-wide">
                    und wie du die Live-Musik- und Eventbranche mitgestalten kannst!
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <ShareButton
                    path="/was-ist-gigsda"
                    title="Was ist GIGSDA für dich?"
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-cyan-400/40 bg-cyan-400/10 px-4 py-3 text-xs font-black uppercase tracking-wider text-cyan-300 transition hover:border-cyan-300 hover:bg-cyan-400/20 cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={toggleAll}
                    className="inline-flex items-center justify-center rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-200 transition hover:border-cyan-400/50 hover:text-white cursor-pointer"
                  >
                    {allExpanded ? 'Alle zuklappen' : 'Alle aufklappen'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setView('flyerPrint')}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-cyan-400/40 bg-cyan-400/10 px-4 py-3 text-xs font-black uppercase tracking-wider text-cyan-300 transition hover:border-cyan-300 hover:bg-cyan-400/20 cursor-pointer"
                  >
                    <Printer size={16} />
                    Flyer drucken
                  </button>
                </div>
              </div>
            </div>

            {/* ROLLEN-GRID MIT "MEHR LESEN" */}
            <section className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
              {ROLES.map((role) => {
                const isOpen = openIds.includes(role.id);

                return (
                  <div
                    key={role.id}
                    className={`rounded-2xl bg-slate-950/85 backdrop-blur-xl border p-6 shadow-xl transition-all duration-300 ${
                      isOpen
                        ? 'border-cyan-400/50 shadow-[0_0_25px_rgba(6,182,212,0.12)]'
                        : 'border-cyan-400/20 hover:border-cyan-400/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <h2 className="text-xl md:text-2xl font-black uppercase tracking-tight">
                        <span className="bg-gradient-to-r from-cyan-400 to-pink-500 bg-clip-text text-transparent">
                          {role.icon} {role.title}
                        </span>
                      </h2>

                      <button
                        type="button"
                        onClick={() => toggleRole(role.id)}
                        aria-expanded={isOpen}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-cyan-300 transition hover:border-cyan-400/40 hover:bg-cyan-400/10 cursor-pointer"
                      >
                        <span>{isOpen ? 'Weniger' : 'Mehr lesen'}</span>
                        <ChevronDown
                          size={14}
                          className={`transition-transform duration-200 ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                    </div>

                    <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">
                      {role.summary}
                    </p>

                    {isOpen && (
                      <div className="mt-3.5 pt-3.5 border-t border-white/10 text-sm text-slate-400 leading-relaxed">
                        {role.details}
                      </div>
                    )}
                  </div>
                );
              })}
            </section>

            {/* GIGSDA MISSIONS-PRINZIP */}
            <section className="pt-4">
              <div className="grid md:grid-cols-3 gap-6">
                {/* Card 1 */}
                <div className="relative bg-gradient-to-br from-slate-900/90 to-slate-900/50 backdrop-blur-xl border border-cyan-400/25 rounded-2xl p-7 shadow-2xl hover:border-cyan-400/55 hover:-translate-y-1.5 transition-all duration-400 group">
                  <div className="absolute left-0 top-[15%] bottom-[15%] w-[3px] bg-gradient-to-b from-cyan-400 to-pink-500 rounded-full shadow-[0_0_12px_rgba(34,211,238,0.5)]" />
                  <div className="w-12 h-12 rounded-2xl bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center mb-6 text-2xl shadow-[0_0_25px_rgba(34,211,238,0.35)]">
                    ⚡
                  </div>
                  <h3 className="font-[Space_Grotesk] text-base font-bold text-cyan-300 mb-3 drop-shadow-[0_0_10px_rgba(34,211,238,0.9)]">
                    Schluss mit dem Organisations-Chaos:
                  </h3>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    Die Mission ist es, jegliche Reibungsverluste und nervige Zettelwirtschaft in
                    der Musik- und Eventbranche radikal auszurotten und durch glasklare,
                    digitale Effizienz zu ersetzen! ⚡
                  </p>
                </div>

                {/* Card 2 */}
                <div className="relative bg-gradient-to-br from-slate-900/90 to-slate-900/50 backdrop-blur-xl border border-cyan-400/25 rounded-2xl p-7 shadow-2xl hover:border-cyan-400/55 hover:-translate-y-1.5 transition-all duration-400 group">
                  <div className="absolute left-0 top-[15%] bottom-[15%] w-[3px] bg-gradient-to-b from-cyan-400 to-pink-500 rounded-full shadow-[0_0_12px_rgba(34,211,238,0.5)]" />
                  <div className="w-12 h-12 rounded-2xl bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center mb-6 text-2xl shadow-[0_0_25px_rgba(34,211,238,0.35)]">
                    📡
                  </div>
                  <h3 className="font-[Space_Grotesk] text-base font-bold text-cyan-300 mb-3 drop-shadow-[0_0_10px_rgba(34,211,238,0.9)]">
                    Bühne frei für jeden:
                  </h3>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    GIGSDA will Barrieren einreißen und jedem – vom leidenschaftlichen
                    Newcomer-Act bis zum lokalen Technik-Profi – sofortigen, unkomplizierten Zugang
                    zum großen Markt verschaffen! Alle sollen die Chance bekommen, durchzustarten.
                  </p>
                </div>

                {/* Card 3 */}
                <div className="relative bg-gradient-to-br from-slate-900/90 to-slate-900/50 backdrop-blur-xl border border-cyan-400/25 rounded-2xl p-7 shadow-2xl hover:border-cyan-400/55 hover:-translate-y-1.5 transition-all duration-400 group">
                  <div className="absolute left-0 top-[15%] bottom-[15%] w-[3px] bg-gradient-to-b from-cyan-400 to-pink-500 rounded-full shadow-[0_0_12px_rgba(34,211,238,0.5)]" />
                  <div className="w-12 h-12 rounded-2xl bg-pink-500/20 border border-pink-400/40 flex items-center justify-center mb-6 text-2xl shadow-[0_0_25px_rgba(236,72,153,0.35)]">
                    🔏
                  </div>
                  <h3 className="font-[Space_Grotesk] text-base font-bold text-cyan-300 mb-3 drop-shadow-[0_0_10px_rgba(34,211,238,0.9)]">
                    Volle Power für das Wesentliche:
                  </h3>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    Die Plattform hat die Mission, den gesamten administrativen Papierkrieg so
                    drastisch zu automatisieren und zu bündeln, dass Veranstaltern und Künstlern
                    nur eins bleibt: Ihre ganze Energie in unvergessliche Live-Momente und
                    pure musikalische Magie zu stecken! 🎤🎸
                  </p>
                </div>
              </div>
            </section>
          </div>
        </main>
      </div>

      {/* Custom Animations */}
      <style jsx global>{`
        @keyframes gradientMove {
          0% { background-position: 0% 50%; }
          100% { background-position: 300% 50%; }
        }
        @keyframes borderGlow {
          0% { background-position: 0% 50%; }
          100% { background-position: 300% 50%; }
        }
        @keyframes float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-10px); }
        }
      `}</style>
    </div>
  );
}