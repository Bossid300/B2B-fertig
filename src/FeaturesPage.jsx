import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

const featureCategories = [
  {
    title: 'Events planen',
    features: [
      {
        title: 'Eventkalender',
        image: 'Event_Kalender.png',
        description: 'Behalte Termine und anstehende Veranstaltungen übersichtlich im Blick.'
      },
      {
        title: 'Eventcheckliste',
        image: 'Event_Checkliste.png',
        planned: true,
        description: 'Strukturiere Aufgaben und wichtige Schritte rund um dein Event.'
      },
      {
        title: 'Budgetplaner',
        image: 'Budgetplaner.png',
        description: 'Plane und organisiere die Kosten deiner Veranstaltungen.'
      },
      {
        title: 'Routen- & Tourenplaner',
        image: 'Routen_Tourenplaner.png',
        planned: true,
        description: 'Koordiniere Routen und Touren für deine Events und Teams.'
      }
    ]
  },
  {
    title: 'Team & Organisation',
    features: [
      {
        title: 'Crewmanagement',
        image: 'Crewmanagement.png',
        description: 'Finde passende Crew-Mitglieder und organisiere dein Event-Team.'
      },
      {
        title: 'Kommunikationschat',
        image: 'Kommunikations_Chat.png',
        description: 'Halte die Kommunikation mit deinem Team an einem Ort zusammen.'
      },
      {
        title: 'Komprimierte Sheets',
        image: 'Komprimierte_Data_Sheets.png',
        description: 'Wichtige Profil- und Projektdaten kompakt und übersichtlich aufbereitet.'
      },
      {
        title: 'Dokumentenverwaltung',
        image: 'Dokumentenverwaltung.png',
        planned: true,
        description: 'Verwalte wichtige Dokumente zentral für deine Zusammenarbeit.'
      }
    ]
  },
  {
    title: 'Künstler & Netzwerk',
    features: [
      {
        title: 'Portfolio',
        image: 'Portfolio_Minipage.png',
        description: 'Präsentiere dein Profil, deine Arbeit und deine Referenzen.'
      },
      {
        title: 'Künstlersuche',
        image: 'Künstler_Suche.png',
        description: 'Entdecke Künstlerinnen und Künstler für dein nächstes Event.'
      },
      {
        title: 'Dienstleister-Suche',
        image: 'Dienstleister_Suche.png',
        description: 'Finde passende Dienstleister aus der Eventbranche.'
      },
      {
        title: 'Matrix Search & Crew Matching',
        image: 'Matrix_Suche_Matching.png',
        planned: true,
        description: 'Finde und vergleiche passende Profile für deine Crew.'
      }
    ]
  },
  {
    title: 'Eventvermarktung',
    features: [
      {
        title: 'Eventsuche',
        image: 'Event_Suche.png',
        description: 'Entdecke Veranstaltungen und finde passende Events.'
      },
      {
        title: 'Free Spot Voting',
        image: 'Free_Spot_Voting.png',
        description: 'Binde deine Community in die Auswahl für freie Slots ein.'
      },
      {
        title: 'Ticketreservierung',
        image: 'Ticketreservierung.png',
        description: 'Ermögliche Interessierten, Tickets für dein Event anzufragen.'
      },
      {
        title: 'Ticketvorverkauf',
        image: 'Ticketvorverkauf.png',
        planned: true,
        description: 'Informiere über Tickets und den Vorverkauf deiner Veranstaltung.'
      }
    ]
  },
  {
    title: 'GIGSDA Ökosystem',
    features: [
      {
        title: 'Riderzentrale & Stageplaner',
        image: 'Riderzentrale_Stageplaner.png',
        description: 'Stimme technische Anforderungen und Bühnenplanung aufeinander ab.'
      },
      {
        title: 'GIGSDA Pass',
        image: 'Gigsda_Pass.png',
        planned: true,
        description: 'Bündele wichtige Informationen und Nachweise in deinem GIGSDA Pass.'
      }
    ]
  }
];

function PlannedRibbon() {
  return (
    <span className="pointer-events-none absolute -right-10 top-4 z-10 w-36 rotate-45 bg-gradient-to-r from-cyan-500 to-pink-500 px-2 py-1 text-center font-mono text-[9px] font-black uppercase tracking-widest text-white shadow-lg">
      IN PLANUNG
    </span>
  );
}

function FeatureCard({ feature, onOpenImage }) {
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70 transition-colors hover:border-cyan-500/40">
      <div className="relative flex aspect-video items-center justify-center bg-slate-950 p-3">
        <button
          type="button"
          onClick={() => onOpenImage(feature)}
          className="relative h-full w-full cursor-zoom-in rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400"
          aria-label={`Bild vergrößern${feature.planned ? ', in Planung' : ''}: ${feature.title}`}
        >
          <img
            src={`/pictures/features/${encodeURIComponent(feature.image)}`}
            alt={`${feature.title} – GIGSDA Feature`}
            loading="lazy"
            className="h-full w-full object-contain"
          />
          {feature.planned && <PlannedRibbon />}
        </button>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-lg font-black text-white">{feature.title}</h3>
        <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-400">
          {feature.description}
        </p>
        <button
          type="button"
          disabled
          className="mt-5 w-full cursor-not-allowed rounded-xl border border-cyan-500/30 px-4 py-2.5 text-xs font-black uppercase tracking-widest text-cyan-400/70"
          aria-label={`${feature.title}: Mehr erfahren (demnächst verfügbar)`}
        >
          Mehr erfahren
        </button>
      </div>
    </article>
  );
}

export default function FeaturesPage() {
  const [selectedFeature, setSelectedFeature] = useState(null);

  useEffect(() => {
    if (!selectedFeature) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setSelectedFeature(null);
      }
    };

    window.addEventListener('keydown', closeOnEscape);
    return () => {
      window.removeEventListener('keydown', closeOnEscape);
      document.body.style.overflow = previousOverflow;
    };
  }, [selectedFeature]);

  return (
    <div className="min-h-screen bg-[#070913] px-4 py-12 text-white sm:px-6">
      <div className="mx-auto max-w-7xl">
        <header className="mb-14 text-center">
          <p className="mb-4 font-mono text-xs font-black uppercase tracking-[0.3em] text-cyan-400">
            Tools für deine Eventwelt
          </p>
          <h1 className="text-3xl font-black uppercase tracking-wide sm:text-5xl">
            <span className="bg-gradient-to-r from-cyan-400 to-pink-500 bg-clip-text text-transparent">
              GEPLANTE FEATURES
            </span>
          </h1>
          <h1 className="text-3xl font-black uppercase tracking-wide sm:text-5xl">
            <span className="bg-gradient-to-r from-cyan-400 to-pink-500 bg-clip-text text-transparent">
              TOOLS | WORKFLOWS
            </span>
          </h1>
          <p className="mx-auto mt-5 max-w-3xl text-base leading-relaxed text-slate-300 sm:text-lg">
            Entdecke die Werkzeuge von GIGSDA für Veranstalter, Künstler, Locations, Techniker, Dienstleister und Event-Teams.
          </p>
        </header>

        <div className="space-y-14">
          {featureCategories.map((category, categoryIndex) => (
            <section key={category.title} aria-labelledby={`feature-category-${categoryIndex}`}>
              <div className="mb-6 flex items-center gap-4">
                <h2
                  id={`feature-category-${categoryIndex}`}
                  className="shrink-0 font-mono text-lg font-black uppercase tracking-widest text-cyan-300 sm:text-xl"
                >
                  {category.title}
                </h2>
                <div className="h-px flex-1 bg-gradient-to-r from-cyan-500/40 to-transparent" />
              </div>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
                {category.features.map((feature) => (
                  <FeatureCard
                    key={feature.title}
                    feature={feature}
                    onOpenImage={setSelectedFeature}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>

      {selectedFeature && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-sm sm:p-8"
          onClick={() => setSelectedFeature(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="feature-image-title"
            className="relative flex max-h-full max-w-full flex-col items-center"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelectedFeature(null)}
              className="absolute -right-2 -top-2 z-10 rounded-full border border-slate-600 bg-slate-900 p-2 text-white transition-colors hover:border-cyan-400 hover:text-cyan-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400 sm:-right-4 sm:-top-4"
              aria-label="Bildvorschau schließen"
            >
              <X size={20} aria-hidden="true" />
            </button>
            <div className="relative">
              <img
                src={`/pictures/features/${encodeURIComponent(selectedFeature.image)}`}
                alt={`${selectedFeature.title} – GIGSDA Feature`}
                className="max-h-[calc(100vh-7rem)] max-w-[calc(100vw-2rem)] rounded-xl object-contain shadow-2xl sm:max-h-[calc(100vh-9rem)] sm:max-w-[calc(100vw-4rem)]"
              />
              {selectedFeature.planned && <PlannedRibbon />}
            </div>
            <p
              id="feature-image-title"
              className="mt-3 text-center font-mono text-sm font-bold text-white"
            >
              {selectedFeature.title}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
