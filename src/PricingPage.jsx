import React, { useState } from 'react';
import { PLAN_CONFIG } from '../moduls/subscriptions/subscriptionPlans';
import { PROMOTION_PLANS } from '../moduls/subscriptions/promotionPlans';
import { subscriptionService } from '../moduls/subscriptions/subscriptionService';
import { updateSubscriptionPlan } from './services/apiService';

export default function PricingPage({ setView }) {
  const currentPlan = subscriptionService.getPlan();
  const [showOrderSuccess, setShowOrderSuccess] = useState(false);
  const [selectedPlanName, setSelectedPlanName] = useState('');

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-12 text-slate-200">
      {/* HEADER BOX */}
      <div className="relative overflow-hidden rounded-3xl border border-purple-500/30 bg-slate-950/90 p-8 md:p-10 shadow-2xl">
        <div className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-purple-600/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-cyan-500/15 blur-3xl" />

        <div className="relative z-10 max-w-3xl space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3.5 py-1 text-xs font-mono uppercase tracking-widest text-cyan-300">
            <span>// GIGSDA MODEL &amp; TARIFE</span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-black uppercase tracking-tight text-white">
            💎 GIGSDA{' '}
            <span className="bg-gradient-to-r from-cyan-400 via-pink-500 to-purple-500 bg-clip-text text-transparent">
              MODEL
            </span>
          </h1>

          <p className="text-base sm:text-lg text-slate-300 leading-relaxed">
            Vom ersten Entdecken in deiner Szene bis zur eigenen Event-Organisation – flexibel und transparent.
          </p>
          <p className="text-base sm:text-lg text-slate-300 leading-relaxed">
            Vorraussichtliches ende der Testphase ist der 15. Januar 2027 – danach gelten die regulären Preise – flexibel und transparent.
            Bitte plane entsprechend.
          </p>
        </div>
      </div>

      {/* PREISTABELLE */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
        {Object.entries(PLAN_CONFIG).map(([key, plan]) => {
          const isCurrentPlan = currentPlan === key;

          const titleColor =
            plan.color === 'cyan'
              ? 'text-cyan-400'
              : plan.color === 'pink'
              ? 'text-pink-400'
              : 'text-amber-300';

          const accentRing =
            plan.color === 'cyan'
              ? 'border-cyan-400/35 hover:border-cyan-400/70'
              : plan.color === 'pink'
              ? 'border-pink-500/35 hover:border-pink-400/70'
              : 'border-amber-400/35 hover:border-amber-300/70';

          return (
            <div
              key={key}
              className={`relative flex flex-col justify-between overflow-hidden rounded-3xl bg-slate-950/90 p-7 shadow-2xl transition-all duration-300 hover:-translate-y-1 ${
                isCurrentPlan
                  ? 'border-2 border-transparent bg-[linear-gradient(#0b0f19,#0b0f19),linear-gradient(to_right,#22d3ee,#a855f7,#ec4899)] [background-origin:border-box] [background-clip:padding-box,border-box] shadow-cyan-500/15'
                  : `border ${accentRing}`
              }`}
            >
              {/* Subtiler Top-Glow */}
              <div className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 h-44 w-44 rounded-full bg-purple-600/15 blur-3xl" />

              <div className="relative z-10">
                {/* Status-Badges oben ohne Kollision */}
                <div className="min-h-[28px] mb-4 flex flex-wrap items-center gap-2">
                  {isCurrentPlan && (
                    <span className="inline-flex items-center rounded-full border border-cyan-400/40 bg-cyan-500/15 px-3 py-1 text-[11px] font-mono font-bold uppercase tracking-wider text-cyan-300">
                      Dein Plan
                    </span>
                  )}
                  {plan.badge && (
                    <span className="inline-flex items-center rounded-full border border-pink-400/40 bg-pink-500/15 px-3 py-1 text-[11px] font-mono font-bold uppercase tracking-wider text-pink-300">
                      {plan.badge}
                    </span>
                  )}
                </div>

                <h2 className={`${titleColor} text-2xl font-black uppercase tracking-tight`}>
                  {plan.title}
                </h2>

                <div className="mt-3 flex items-baseline gap-2">
                  <span className={`${titleColor} text-4xl font-black tracking-tight`}>
                    {plan.price}
                  </span>
                  <span className="text-xs font-mono uppercase tracking-widest text-slate-400">
                    / Monat
                  </span>
                </div>

                {(key === 'PRO' || key === 'PREMIUM') && (
                  <div className="-mx-7 mt-4 bg-gradient-to-r from-cyan-500/15 via-purple-500/15 to-pink-500/15 px-7 py-2 text-xs font-medium leading-relaxed text-slate-200">
                    Preise können sich bis zum Start noch ändern
                  </div>
                )}

                {/* Features */}
                <div className="mt-6 space-y-2.5 text-sm text-slate-200 leading-relaxed">
                  {plan.displayFeatures?.map((feature) => (
                    <div key={feature} className="flex items-start gap-2.5">
                      <span className="text-cyan-400 font-bold mt-0.5">✓</span>
                      <span>{feature}</span>
                    </div>
                  ))}

                  {plan.lockedFeatures?.length > 0 && (
                    <div className="border-t border-white/10 pt-4 mt-4 space-y-2 text-slate-400">
                      {plan.lockedFeatures.map((feature) => (
                        <div key={feature} className="flex items-start gap-2.5 text-rose-300/85">
                          <span className="font-bold mt-0.5">✗</span>
                          <span>{feature}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Action Button */}
              <div className="relative z-10 mt-8 pt-2">
                {isCurrentPlan ? (
                  <div className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-500/20 to-purple-500/20 border border-cyan-400/40 text-cyan-300 text-center text-xs font-bold uppercase tracking-widest">
                    ✅ Aktiver Tarif
                  </div>
                ) : (
                  <button
                    type="button"
                    className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-500 via-pink-500 to-purple-600 text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-pink-500/20 transition hover:scale-[1.02] hover:opacity-95 cursor-pointer"
                    onClick={() => {
                      setSelectedPlanName(key);
                      setShowOrderSuccess(true);
                    }}
                  >
                    Plan wechseln
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* GIGSDA ENTWICKLUNGS-PHASE (LANDINGPAGE-BOX) */}
      <section className="relative overflow-hidden rounded-3xl border border-cyan-500/30 bg-slate-950/90 p-8 md:p-10 shadow-2xl">
        <div className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-cyan-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-purple-600/15 blur-3xl" />

        <div className="relative z-10 space-y-5 max-w-4xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3.5 py-1 text-xs font-mono uppercase tracking-widest text-cyan-300">
            <span>// ENTWICKLUNGS- &amp; TESTPHASE</span>
          </div>

          <h2 className="text-2xl md:text-3xl font-black uppercase tracking-tight text-white">
            💙 GIGSDA{' '}
            <span className="bg-gradient-to-r from-cyan-400 to-pink-500 bg-clip-text text-transparent">
              Entwicklungs-Phase
            </span>
          </h2>

          <p className="text-sm md:text-base text-slate-300 leading-relaxed">
            GIGSDA befindet sich aktuell in der aktiven Entwicklungs- und Testphase. Neue Mitglieder starten automatisch in der <span className="text-white font-semibold">COMMUNITY-Stufe</span>. Ausgewählte Tester erhalten vorübergehend Zugriff auf <span className="text-cyan-300 font-semibold">TRIAL</span>, <span className="text-pink-300 font-semibold">PRO</span> oder <span className="text-amber-300 font-semibold">PREMIUM</span> Funktionen, um neue Werkzeuge und Systeme zu testen.
          </p>

          <p className="text-sm text-slate-300 leading-relaxed">
            Die angezeigten Tarifpreise und Tarifwechsel dienen derzeit ausschließlich der Entwicklung und dem Test. Eine Tarifauswahl kann als offener Auftrag vorgemerkt werden; über kostenpflichtige Mitgliedschaften werden aktuell keine Zahlungen eingezogen und keine automatischen Abbuchungen ausgelöst.
          </p>

          <p className="text-sm text-slate-400 leading-relaxed">
            Wenn du die Weiterentwicklung von GIGSDA freiwillig unterstützen möchtest, kannst du über den PayPal-Link eine freiwillige Unterstützung senden – unabhängig von den Mitgliedschaftstarifen. Jede Unterstützung hilft bei Hosting, Infrastruktur, Entwicklung und neuen Features wie der <span className="text-slate-200 font-medium">MATRIX SEARCH</span>.
          </p>

          <div className="pt-2">
            <button
              type="button"
              onClick={() => window.open('https://paypal.me/HJud', '_blank')}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-500 to-purple-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-cyan-500/20 transition hover:scale-[1.02] hover:opacity-95 cursor-pointer"
            >
              💙 GIGSDA über PayPal unterstützen
            </button>
          </div>
        </div>
      </section>

      {/* PROMOTION+ (LANDINGPAGE-BOX) */}
      <section className="relative overflow-hidden rounded-3xl border border-purple-500/30 bg-slate-950/90 p-8 md:p-10 shadow-2xl space-y-8">
        <div className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-pink-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-cyan-500/15 blur-3xl" />

        <div className="relative z-10 space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-purple-400/30 bg-purple-500/10 px-3.5 py-1 text-xs font-mono uppercase tracking-widest text-purple-300">
            <span>// REICHWEITE &amp; SICHTBARKEIT</span>
          </div>
          <h2 className="text-2xl md:text-3xl font-black uppercase tracking-tight text-white">
            🚀{' '}
            <span className="bg-gradient-to-r from-cyan-400 via-pink-500 to-purple-500 bg-clip-text text-transparent">
              PROMOTION+
            </span>
          </h2>
          <p className="text-sm md:text-base text-slate-300">
            Erweiterte Vermarktungsoptionen für mehr Reichweite bei Events, Projekten und Releases.
          </p>
        </div>

        <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-5">
          {PROMOTION_PLANS.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/[0.03] p-6 transition duration-300 hover:border-pink-400/50 hover:bg-white/[0.05]"
            >
              <div>
                <div className="text-lg font-black text-white uppercase tracking-tight mb-2">
                  <span className="mr-2">{item.icon}</span>
                  <span className="bg-gradient-to-r from-cyan-300 to-pink-400 bg-clip-text text-transparent">
                    {item.title}
                  </span>
                </div>
                <p className="text-sm text-slate-300 leading-relaxed">
                  {item.description}
                </p>
              </div>

              <div className="mt-6 pt-3 border-t border-white/10 text-base font-black text-pink-400">
                {item.price}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* TESTPHASE-HINWEIS (LANDINGPAGE-BOX) */}
      <section className="relative overflow-hidden rounded-3xl border border-pink-500/25 bg-slate-950/90 p-6 md:p-8 text-center shadow-xl">
        <div className="relative z-10 max-w-3xl mx-auto space-y-2">
          <div className="text-xs font-mono uppercase tracking-widest font-bold text-pink-400">
            🚧 Testphase – Hinweis
          </div>
          <p className="text-xs md:text-sm text-slate-400 leading-relaxed">
            Alle Tarifpreise sind unverbindliche Testwerte und dienen aktuell der internen Entwicklung. Eine Tarifauswahl kann einen offenen Testauftrag anlegen; Abonnementzahlungen werden derzeit nicht eingezogen. Preise können sich bis zum offiziellen Start ändern.
          </p>
        </div>
      </section>

      {/* UPGRADE-MODAL */}
      {showOrderSuccess && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-3xl border border-cyan-500/35 bg-slate-950 p-8 shadow-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3 py-1 text-[11px] font-mono uppercase tracking-widest text-cyan-300 mb-3">
              <span>// TARIFWECHSEL</span>
            </div>

            <div className="text-2xl font-black uppercase text-white mb-3">
              🚀 Upgrade bestätigen
            </div>

            <p className="text-sm text-slate-300 mb-6 leading-relaxed">
              Du bist dabei, auf{' '}
              <span className="text-cyan-400 font-bold">{selectedPlanName}</span>{' '}
              zu wechseln.
            </p>

            <div className="space-y-2 text-xs text-slate-400 mb-8 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <div>✓ Bestellung anlegen</div>
              <div>✓ Zahlungsart auswählen</div>
              <div>✓ Zahlung bestätigen</div>
              <div>✓ Abo sofort aktivieren</div>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowOrderSuccess(false)}
                className="flex-1 py-3 rounded-xl border border-white/15 bg-white/5 text-xs font-bold uppercase tracking-wider text-slate-300 hover:text-white transition cursor-pointer"
              >
                Abbrechen
              </button>
              <button
                type="button"
                onClick={async () => {
                  const profileId = localStorage.getItem('gigsda_profile_id');
                  await updateSubscriptionPlan(profileId, selectedPlanName);
                  setShowOrderSuccess(false);
                  setView('billing');
                }}
                className="flex-1 py-3 rounded-xl bg-gradient-to-r from-cyan-500 via-pink-500 to-purple-600 text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-pink-500/20 transition hover:opacity-95 cursor-pointer"
              >
                Bestätigen &amp; weiter
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}