import React from 'react';

export default function ASoFunktioniertEs({ onEnterCenter }) {
  const steps = [
    {
      step: "01",
      title: "DEIN NÄCHSTER GIG IST NUR EINEN KLICK ENTFERNT.",
      subtitle: "Finde, wer heute in deiner Nähe spielt.",
      img: "/landing/standort_waehlen.png", // <-- Hier deinen bestehenden Bildpfad einsetzen
    },
    {
      step: "02",
      title: "DEINE MUSIK. DEINE LOCATION. DIE AUSWAHL.",
      subtitle: "Alle Gigs, alle Künstler, alle Venues auf einen Blick.",
      img: "/landing/gig_finden.png", // <-- Hier deinen bestehenden Bildpfad einsetzen
    },
    {
      step: "03",
      title: "DEIN VIBE. ERLEBE ES LIVE.",
      subtitle: "Jetzt auf GIGSDA – direkt dabei sein.",
      img: "/landing/dabei_sein.png", // <-- Hier deinen bestehenden Bildpfad einsetzen
    },
  ];

  return (
    <section className="mt-16 max-w-6xl mx-auto px-4">
      <div className="relative overflow-hidden rounded-3xl border border-purple-500/30 bg-slate-950/90 p-8 md:p-12 shadow-2xl">
        {/* Subtiler Hintergrund-Glow */}
        <div className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-pink-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-96 w-96 rounded-full bg-cyan-500/15 blur-3xl" />

        {/* Header-Bereich */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-purple-400/30 bg-purple-500/10 px-3.5 py-1 text-xs font-mono uppercase tracking-widest text-purple-300 mb-4">
              <span>// SO FUNKTIONIERT ES.</span>
            </div>
            <h2 className="text-3xl md:text-4xl font-black text-white uppercase tracking-tight">
              In 3 Schritten{" "}
              <span className="bg-gradient-to-r from-cyan-400 via-pink-500 to-purple-500 bg-clip-text text-transparent">
                mitten ins Geschehen.
              </span>
            </h2>
          </div>

          <button
            onClick={() => onEnterCenter?.()}
            className="self-start md:self-auto rounded-xl border border-cyan-400/40 bg-cyan-500/10 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-cyan-300 transition hover:bg-cyan-500/20 hover:text-white cursor-pointer"
          >
            Plattform starten →
          </button>
        </div>

        {/* 3-Spalten Grid für die Smartphone-Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {steps.map((item) => (
            <div
              key={item.step}
              className="group relative flex flex-col justify-between rounded-2xl border border-white/10 bg-white/[0.03] p-5 transition duration-300 hover:border-purple-500/40 hover:bg-white/[0.05]"
            >
              {/* Step-Nummer & Text */}
              <div className="mb-5">
                <span className="inline-block font-mono text-xs font-bold text-cyan-400 mb-2">
                  STEP {item.step}
                </span>
                <h3 className="text-lg font-black text-white uppercase leading-snug">
                  {item.title}
                </h3>
                <p className="text-xs text-slate-400 mt-1.5">
                  {item.subtitle}
                </p>
              </div>

              {/* Bild-Container */}
              <div className="relative overflow-hidden rounded-xl border border-white/10 bg-slate-900">
                <img
                  src={item.img}
                  alt={item.title}
                  className="w-full h-auto object-cover transition duration-500 group-hover:scale-[1.03]"
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

