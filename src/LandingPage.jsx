import React, { useEffect, useRef, useState } from 'react';
import { Search, MapPin, Ticket, Shield, Sliders, Calendar, ArrowRight, CheckCircle2, ChevronDown, Users, Layers, Award } from 'lucide-react';
import GuestPass from './GuestPass';
import Roadmap from "./pages/info/Roadmap";
import LandingEventPromo from "./components/LandingEventPromo";
import LandingNetworkShowcase from "./components/LandingNetworkShowcase";
import LandingVideoPanel from "./components/LandingVideoPanel";
import LocationInterestModal from "./components/LocationInterestModal";
import ShareButton from "./components/ShareButton";
import ASoFunktioniertEs from "./components/a_SoFunktioniertEs";
import A3bildernetzwerk from "./components/a_3bilder_netzwerk";
import './LandingPage.css';


// 📡 Daniels originale Testdaten (Bands, Termine und geile Locations)
const initialGigs = [
  { id: 1, title: "Band", date: "27.08.2026", location: "Bambug", img: "/profiles/Jud-Herbert/banner.jpg" },
  { id: 2, title: "Band", date: "23.09.2026", location: "Bombug", img: "/profiles/Jud-Herbert/banner.jpg" },
  { id: 3, title: "Band", date: "27.08.2026", location: "Exrnwkug", img: "/profiles/Jud-Herbert/banner.jpg" }
];

export default function LandingPage({ onEnterCenter, onLandingSearch, onCreateAccount, setView }) {
  // Zustand für den interaktiven Gast-Pass auf der rechten Seite
  const [guestName, setGuestName] = useState('');

  const handleCreateAccountWithPassName = (e) => {
    e.preventDefault();
    // Übergibt den eingetippten Namen direkt an die Registrierungs-Zentrale
    if (typeof onCreateAccount === 'function') {
      onCreateAccount(guestName);
    }
  };
  const [searchQuery, setSearchQuery] = useState('');
  const [showLocationInterest, setShowLocationInterest] = useState(false);
  const landingRef = useRef(null);

  useEffect(() => {
    if (!('IntersectionObserver' in window)) return;

    const boxes = landingRef.current.querySelectorAll('[data-landing-reveal]');
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.remove('landing-reveal-pending');
          observer.unobserve(entry.target);
        }
      });
    });

    boxes.forEach((box) => {
      if (box.getBoundingClientRect().top >= window.innerHeight) {
        box.classList.add('landing-reveal-pending');
        observer.observe(box);
      }
    });

    return () => {
      observer.disconnect();
      boxes.forEach((box) => box.classList.remove('landing-reveal-pending'));
    };
  }, []);

  useEffect(() => {
    const scrollToLocationCall = () => {
      if (window.location.pathname.replace(/\/+$/, '') === '/locationaufruf') {
        document.getElementById('locationaufruf')?.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
    };

    scrollToLocationCall();
    window.addEventListener('popstate', scrollToLocationCall);
    return () => window.removeEventListener('popstate', scrollToLocationCall);
  }, []);

  return (
    <div ref={landingRef} className="w-full min-h-screen bg-[#070913] text-white font-sans relative overflow-x-hidden antialiased">
      
      {/* 🌌 DAS REAKTIVE LIVE-KONZERT HINTERGRUNDBILD (UNZERSTÖRBAR VERANKERT!) */}
      <div 
        className="absolute inset-0 w-full h-[550px] md:h-[650px] bg-cover bg-center bg-no-repeat pointer-events-none opacity-40 select-none z-0 mix-blend-screen"
        style={{ 
          // Holt das Bild direkt aus eurem public/logos/ oder assets-Ordner, falls lokal abgelegt. 
          // Hier als absolut sicherer, kristallklarer Live-Konzert-Stream eingesetzt!
          backgroundImage: `url('/profiles/vibrant-concert-scene-stockcake.jpg')` 
        }}
      >
        {/* SCHWARZE VERLAUFS-BLENDE NACH UNTEN (Verhindert harte Kanten bei den Kacheln!) */}
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#070913]/60 to-[#070913]"></div>
      </div>

      <aside
        aria-label="Neuigkeiten zu GIGSDA"
        className="landing-announcement relative z-10 mx-auto mt-4 max-w-5xl overflow-hidden rounded-2xl border border-cyan-400/30 bg-slate-950/80 py-3 shadow-[0_0_24px_rgba(34,211,238,0.12)] md:py-4"
      >
        <div className="landing-announcement-track" aria-live="off">
          <p className="landing-announcement-message">
            <strong className="font-bold text-cyan-300">🚀 GIGSDA wächst!</strong>{' '}
            Die erste Entwicklungsphase läuft bis zum 15. Januar 2027. Werde Teil
            unserer Community und gestalte die Zukunft der Eventszene mit!
          </p>
          <p className="landing-announcement-message" aria-hidden="true">
            <strong className="font-bold text-cyan-300">✨ Jetzt bei GIGSDA dabei sein!</strong>{' '}
            Unsere erste Entwicklungsphase geht am 15. Januar 2027 in die nächste Runde.
            Entdecke die Plattform und werde Teil der Community!
          </p>
        </div>
      </aside>
      
      {/* 🌌 HERO-SECTION MIT GIGANTISCHEM LIVE-KONZERT HINTERGRUNDBILD */}
      <div className="relative w-full pt-20 pb-16 px-4 md:px-8 max-w-6xl mx-auto flex flex-col md:flex-row justify-between items-center gap-8 z-10">
        
        {/* LINKE TEXT-SPALTE & SCHALTZENTRALE */}
        <div className="w-full md:w-7/12 text-left space-y-6 z-20">
          <div className="space-y-2">
            <h1 className="text-4xl md:text-5xl font-black uppercase tracking-tight leading-tight select-none">
                FINDE DEINEN VIBE.<br />
              <span className="bg-gradient-to-r from-cyan-400 to-pink-500 bg-clip-text text-transparent">
                ERLEBE LIVE-MUSIK.
              </span>
            </h1>
            <p className="text-sm md:text-base text-slate-300 font-medium tracking-wide">
              Die Gig-Datenbank für deine Region.
            </p>
          </div>

          {/* 🔍 UNZERSTÖRBARE NEON-GRADIENT SUCHLEISTE */}
          {/* INTERAKTIVE GEOSUCHE MIT AUTOMATISCHEM GEORADAR */}
          <form 
            onSubmit={(e) => {
              e.preventDefault();
              const formData = new FormData(e.currentTarget);
              const city = formData.get('geocity') || 'Braunau';
              if (typeof onLandingSearch === 'function') {
                onLandingSearch(city);
              } else if (typeof onEnterCenter === 'function') {
                onEnterCenter(city); 
              }
            }}
            className="pt-4 max-w-md"
          >
            <div className="space-y-2">
              <label className="text-[12px] text-slate-500 uppercase tracking-widest block font-mono flex justify-between items-center">
                <span>// Regional-Radar Status</span>
                <span id="radar-status" className="text-cyan-400">Ready</span>
              </label>
              
              <div className="w-full max-w-3xl mx-auto p-[2px] bg-gradient-to-r from-cyan-400 via-purple-500 to-pink-500 rounded-2xl shadow-[0_0_20px_rgba(6,182,212,0.15)] mb-8 font-mono">
                <div className="w-full bg-[#0b0f19] rounded-[14px] p-1.5 flex items-center justify-between gap-2 relative">
                  {/* Das klickbare Ortungs-Icon für den Gast */}
                  <button
                    type="button"
                    title="Standort automatisch ermitteln"
                    onClick={() => {
                      const statusLabel = document.getElementById('radar-status');
                      const inputField = document.getElementsByName('geocity')[0];
                      
                      if (!navigator.geolocation) {
                        const error = new Error("Browser-Geolocation wird nicht unterstützt.");
                        console.error("Standortermittlung fehlgeschlagen:", error);
                        if (inputField) inputField.value = "Braunau";
                        if (statusLabel) statusLabel.innerText = "Nicht unterstützt – Braunau";
                        return;
                      }

                      if (statusLabel) statusLabel.innerHTML = "📡 Scanne GPS...";
                      
                      navigator.geolocation.getCurrentPosition(
                        async (position) => {
                          try {
                            const lat = position.coords.latitude;
                            const lon = position.coords.longitude;
                            
                            // Holt den echten Stadtnamen rückwärts aus den Koordinaten (Reverse Geocoding)
                            const params = new URLSearchParams({
                              format: "jsonv2",
                              lat: String(lat),
                              lon: String(lon),
                              addressdetails: "1"
                            });
                            const response = await fetch(
                              `https://nominatim.openstreetmap.org/reverse?${params}`
                            );
                            if (!response.ok) {
                              throw new Error(`Nominatim antwortete mit HTTP ${response.status}.`);
                            }
                            const data = await response.json();
                            
                            const address = data.address || {};
                            const detectedCity =
                              address.city ||
                              address.town ||
                              address.village ||
                              address.municipality ||
                              address.hamlet ||
                              address.suburb;
                            const resolvedCity = detectedCity || "Braunau";
                            if (!detectedCity) {
                              console.warn("Nominatim lieferte keine Stadt oder Gemeinde für den ermittelten Standort.");
                            }
                            
                            if (inputField) inputField.value = resolvedCity;
                            if (statusLabel) {
                              statusLabel.innerText = detectedCity
                                ? "✓ Geortet: " + detectedCity
                                : "Ort nicht gefunden – Braunau";
                            }
                          } catch (err) {
                            console.error("Reverse-Geocoding fehlgeschlagen:", err);
                            if (statusLabel) statusLabel.innerText = "API Fehler – Braunau";
                            if (inputField) inputField.value = "Braunau";
                          }
                        },
                        (err) => {
                          console.error("Standortermittlung fehlgeschlagen:", err);
                          if (statusLabel) statusLabel.innerText = "Standort nicht verfügbar – Braunau";
                          if (inputField) inputField.value = "Braunau";
                        }
                      );
                    }}
                    className="absolute left-3 top-2.5 text-cyan-500/60 hover:text-cyan-400 transition-colors cursor-pointer bg-transparent border-none p-0 z-10"
                  >
                    <MapPin className="w-6 h-6 animate-pulse" />
                  </button>
                  
                  <input
                    type="text"
                    name="geocity"
                    placeholder="Stadt eingeben oder Pin klicken ➔"
                    required
                    className="w-full bg-transparent pl-8 pr-2 py-2 text-sm text-slate-300 placeholder-slate-600 outline-none border-none focus:ring-0 font-medium tracking-wide"
                  />
                  <button
                  type="submit"
                  className="bg-gradient-to-r from-cyan-500 to-purple-500 text-slate-950 font-mono font-black px-4 h-9 rounded-xl text-[14px] text-white uppercase tracking-wider shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer shrink-0 flex items-center justify-center"
                  >
                  Suchen
                  </button>
                </div>
              </div>
            </div>
          </form>

        </div>

        <LandingVideoPanel />
      </div>

      {/* LIVE EVENT PROMOTION */}
      <LandingEventPromo />
      <LandingNetworkShowcase />



      {/* ===================================================================== */}
      {/* // FÜR ALLE BESUCHER                                                  */}
      {/* ===================================================================== */}
      <section data-landing-reveal className="mt-16 max-w-6xl mx-auto px-4">
        <div className="relative overflow-hidden rounded-3xl border border-cyan-500/30 bg-slate-950/90 p-8 md:p-12 shadow-2xl">
          {/* Subtiler Hintergrund-Glow */}
          <div className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-cyan-500/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-purple-600/15 blur-3xl" />

          {/* Badge */}
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3.5 py-1 text-xs font-mono uppercase tracking-widest text-cyan-300 mb-6">
            <span>// FÜR ALLE BESUCHER</span>
          </div>

          {/* 2-Spalten-Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            
            {/* Linke Spalte: Story & Gast-CTA (6 Spalten) */}
            <div className="lg:col-span-6 space-y-6">
              <h2 className="text-3xl md:text-4xl font-black text-white uppercase leading-tight tracking-tight">
                Erlebe die Eventwelt{" "}
                <span className="bg-gradient-to-r from-cyan-400 via-pink-500 to-purple-500 bg-clip-text text-transparent">
                  hinter den Kulissen.
                </span>
              </h2>

              <p className="text-slate-300 text-base md:text-lg leading-relaxed">
                GIGSDA ist mehr als ein Eventkalender. Entdecke Veranstaltungen, lerne Künstler kennen und verfolge Projekte bereits lange bevor die erste Bühne aufgebaut wird. Die Plattform verbindet Besucher direkt mit den Menschen, Teams und Ideen, die Live-Events möglich machen.
              </p>

              {/* Tagline */}
              <div className="flex items-center gap-4 pt-1">
                <div className="h-px w-14 bg-gradient-to-r from-cyan-400 to-purple-400" />
                <span className="text-white font-bold uppercase tracking-widest text-sm">
                  Live. Lokal. Vernetzt.
                </span>
              </div>

              {/* Call to Action */}
              <div className="pt-2 flex flex-wrap items-center gap-4">
                <button
                  onClick={() => onLandingSearch?.()}
                  className="rounded-xl bg-gradient-to-r from-cyan-500 via-blue-500 to-purple-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-cyan-500/25 transition hover:scale-[1.02] hover:opacity-95 cursor-pointer"
                >
                  Jetzt als Gast stöbern 🎟️
                </button>
                <span className="text-xs text-slate-400">
                  Kostenlos & ohne Anmeldung als Gast nutzbar.
                </span>
              </div>
            </div>

            {/* Rechte Spalte: 2x2 Feature-Cards statt leerer Fläche (6 Spalten) */}
            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                {
                  icon: "🗓️",
                  title: "Events entdecken",
                  desc: "Konzerte, Clubnächte und Geheimtipps direkt in deiner Region finden.",
                  accent: "hover:border-cyan-400/50",
                },
                {
                  icon: "🎸",
                  title: "Künstler kennenlernen",
                  desc: "Schau dir Portfolios, Hörproben und kommende Gigs lokaler Acts an.",
                  accent: "hover:border-pink-400/50",
                },
                {
                  icon: "🚀",
                  title: "Projekte verfolgen",
                  desc: "Begleite Events von der ersten Idee über die Planung bis zur Show.",
                  accent: "hover:border-purple-400/50",
                },
                {
                  icon: "🔥",
                  title: "Die Szene erleben",
                  desc: "Vernetze dich mit Crews, Locations und Gleichgesinnten vor Ort.",
                  accent: "hover:border-yellow-400/50",
                },
              ].map((card, idx) => (
                <div
                  key={idx}
                  className={`rounded-2xl border border-white/10 bg-white/[0.03] p-5 transition duration-300 ${card.accent}`}
                >
                  <div className="text-2xl mb-3">{card.icon}</div>
                  <h3 className="font-bold text-white text-base mb-1">{card.title}</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">{card.desc}</p>
                </div>
              ))}
            </div>

          </div>
        </div>
      </section>

      {/* "SO FUNKTIONIERT ES" */}
      <div data-landing-reveal>
        <ASoFunktioniertEs onEnterCenter={onEnterCenter} />
      </div>

      {/* ===================================================================== */}
      {/* // LOGO & SZENE-ÜBERBLICK (ZUSAMMENGEFÜHRT)                          */}
      {/* ===================================================================== */}
      <section data-landing-reveal className="mt-16 max-w-6xl mx-auto px-4">
        <div className="relative overflow-hidden rounded-3xl border border-purple-500/30 bg-slate-950/90 p-8 md:p-12 shadow-2xl text-center">
          {/* Subtiler Hintergrund-Glow */}
          <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-80 w-80 rounded-full bg-cyan-500/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 right-1/4 h-80 w-80 rounded-full bg-pink-500/15 blur-3xl" />

          <div className="relative z-10 max-w-4xl mx-auto space-y-6">
            {/* Zentriertes Logo mit Puls-Aura */}
            <div className="flex flex-col items-center justify-center select-none">
              <div className="relative flex items-center justify-center">
                <span className="animate-ping absolute inline-flex h-20 w-20 rounded-full bg-cyan-400/10 border border-cyan-400/20 opacity-60" />
                <img
                  src="/logos/gigsda-logo-1.svg"
                  alt="GIGSDA Logo"
                  className="h-20 md:h-24 w-auto object-contain relative z-10 drop-shadow-[0_0_18px_rgba(6,182,212,0.35)]"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.style.display = "none";
                    e.currentTarget.parentNode.insertAdjacentHTML(
                      "beforeend",
                      '<div class="h-16 w-28 bg-gradient-to-tr from-cyan-500 to-pink-500 rounded-2xl flex items-center justify-center font-black text-2xl text-white">GIGSDA</div>'
                    );
                  }}
                />
              </div>

              {/* Dekorative Design-Trennlinie */}
              <div className="flex items-center gap-1.5 mt-4 opacity-80">
                <span className="h-1 w-4 bg-cyan-400 rounded-full" />
                <span className="h-1 w-10 bg-gradient-to-r from-cyan-400 via-pink-500 to-purple-500 rounded-full" />
                <span className="h-1 w-4 bg-pink-500 rounded-full" />
              </div>
            </div>

            {/* Haupt-Headline */}
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-black text-white uppercase tracking-tight leading-tight">
              Fans, Künstler, Veranstalter, Verleiher, Techniker, Locations, Catering{" "}
              <span className="bg-gradient-to-r from-cyan-400 via-pink-500 to-purple-500 bg-clip-text text-transparent">
                &amp; viele mehr …
              </span>
            </h2>

            {/* Kompakte Rollen-Chips für schnelle Erfassbarkeit */}
            <div className="flex flex-wrap justify-center gap-2 text-xs font-mono uppercase tracking-wider">
              {[
                "Fans",
                "Künstler & DJs",
                "Veranstalter",
                "Verleiher",
                "Techniker",
                "Locations",
                "Catering & Crews",
              ].map((role) => (
                <span
                  key={role}
                  className="rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1 text-slate-300"
                >
                  {role}
                </span>
              ))}
            </div>

            {/* Kern-Statements */}
            <div className="space-y-2 max-w-2xl mx-auto pt-1">
              <p className="text-slate-200 text-base md:text-lg font-medium leading-relaxed">
                GIGSDA schafft einfache Wege, um die Planung für eine Veranstaltung zu vollziehen.
              </p>
              <p className="text-slate-400 text-sm md:text-base leading-relaxed">
                Du musst nicht zwingend ein Veranstalter sein, um ein Projekt zu starten.
              </p>
            </div>

            {/* Subtiler CTA */}
            <div className="pt-2">
              <button
                onClick={() => onCreateAccount?.()}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 via-pink-500 to-purple-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-purple-500/25 transition hover:scale-[1.02] hover:opacity-95 cursor-pointer"
              >
                Projekt oder Profil starten ✨
              </button>
            </div>
          </div>
        </div>
      </section>


      {/* ===================================================================== */}
      {/* // DAS GIGSDA NETZWERK & VORTEILE (ZUSAMMENGEFÜHRT)                    */}
      {/* ===================================================================== */}
      <section data-landing-reveal className="mt-16 max-w-6xl mx-auto px-4">
        <div className="relative overflow-hidden rounded-3xl border border-purple-500/30 bg-slate-950/90 p-8 md:p-12 shadow-2xl space-y-12">
          {/* Subtile Hintergrund-Glows */}
          <div className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-purple-600/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-cyan-500/15 blur-3xl" />

          {/* OBERER TEIL: Pitch & 6 Netzwerk-Vorteile */}
          <div className="relative z-10">
            <div className="inline-flex items-center gap-2 rounded-full border border-purple-400/30 bg-purple-500/10 px-3.5 py-1 text-xs font-mono uppercase tracking-widest text-purple-300 mb-6">
              <span>// DAS GIGSDA NETZWERK</span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              {/* Linke Spalte (6 Spalten): Pitch, Claim & CTA */}
              <div className="lg:col-span-6 space-y-6">
                <h2 className="text-3xl md:text-4xl font-black text-white uppercase leading-tight tracking-tight">
                  Werde Teil der{" "}
                  <span className="bg-gradient-to-r from-cyan-400 via-pink-500 to-purple-500 bg-clip-text text-transparent">
                    Event-Community.
                  </span>
                </h2>

                <p className="text-slate-300 text-base md:text-lg leading-relaxed">
                  Mit einem kostenlosen GIGSDA-Profil wirst du Teil eines wachsenden Netzwerks aus Künstlern, Bands, DJs, Technikern, Dienstleistern, Veranstaltern und Event-Crews. Vernetze dich mit anderen Mitgliedern, entdecke neue Möglichkeiten und baue deine Präsenz in der Live-Event-Szene aus.
                </p>

                {/* Claim */}
                <div className="pt-1 space-y-1.5">
                  <div className="flex items-center gap-4">
                    <div className="h-px w-14 bg-gradient-to-r from-cyan-400 to-pink-500" />
                    <span className="text-white font-extrabold uppercase tracking-widest text-sm">
                      Verbinden. Zusammenarbeiten. Wachsen.
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 pl-[4.5rem]">
                    Kostenlos registrieren und Netzwerk aufbauen.
                  </p>
                </div>

                {/* Call to Action */}
                <div className="pt-2 flex flex-wrap items-center gap-4">
                  <button
                    onClick={() => onCreateAccount?.()}
                    className="rounded-xl bg-gradient-to-r from-pink-500 via-fuchsia-500 to-purple-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-pink-500/25 transition hover:scale-[1.02] hover:opacity-95 cursor-pointer"
                  >
                    Jetzt Profil anlegen 🤝
                  </button>
                  {onEnterCenter && (
                    <button
                      onClick={() => onEnterCenter?.()}
                      className="rounded-xl border border-white/15 bg-white/5 px-5 py-3.5 text-sm font-semibold text-slate-200 transition hover:border-cyan-400/50 hover:text-white cursor-pointer"
                    >
                      Netzwerk entdecken →
                    </button>
                  )}
                </div>
              </div>

              {/* Rechte Spalte (6 Spalten): 6 Vorteile im 2x3-Raster */}
              <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {[
                  {
                    icon: "⚡",
                    title: "Crew & Bühne finden",
                    desc: "Passende Mitstreiter und Spielorte für dein nächstes Event.",
                    accent: "hover:border-cyan-400/50",
                  },
                  {
                    icon: "▽",
                    title: "Neue Kontakte knüpfen",
                    desc: "Direkter Draht zu Acts, Technik, Locations & Veranstaltern.",
                    accent: "hover:border-pink-400/50",
                  },
                  {
                    icon: "›_",
                    title: "Für Projekte angefragt werden",
                    desc: "Lass dich gezielt für passende Gigs und Produktionen anfragen.",
                    accent: "hover:border-purple-400/50",
                  },
                  {
                    icon: "◎",
                    title: "Regional sichtbar werden",
                    desc: "Werde dort gefunden, wo Events und Szenen wirklich stattfinden.",
                    accent: "hover:border-cyan-400/50",
                  },
                  {
                    icon: "⑂",
                    title: "Community nutzen",
                    desc: "Austausch, Ideen und Support rund um Planung & Umsetzung.",
                    accent: "hover:border-pink-400/50",
                  },
                  {
                    icon: "▭",
                    title: "Teil echter Event-Crews werden",
                    desc: "Wachse in feste Teams hinein und realisiere größere Projekte.",
                    accent: "hover:border-purple-400/50",
                  },
                ].map((item, idx) => (
                  <div
                    key={idx}
                    className={`rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition duration-300 ${item.accent}`}
                  >
                    <div className="flex items-center gap-2.5 mb-1.5">
                      <span className="font-mono text-sm font-bold text-cyan-400">
                        {item.icon}
                      </span>
                      <h3 className="font-bold text-white text-sm">{item.title}</h3>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Feine Trennlinie */}
          <div className="relative z-10 h-px w-full bg-gradient-to-r from-transparent via-white/15 to-transparent" />

          {/* UNTERER TEIL: Die 3 Visual-Cards ("So profitiert ihr vom Netzwerk") */}
          <div className="relative z-10 space-y-6">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono uppercase tracking-widest text-cyan-300">
                // SO PROFITIERT IHR VOM NETZWERK
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  title: "REGIONAL SICHTBAR WERDEN.",
                  desc: "Alle Gigs, alle Künstler, alle Venues auf einen Blick.",
                  img: "/landing/regional_sichtbar_werden.png", // <-- Hier deinen Bildpfad aus ABilderNetzwerk einsetzen
                },
                {
                  title: "FÜR PROJEKTE COMMUNITY NUTZEN.",
                  desc: "Entdecke neue Möglichkeiten und baue deine Präsenz in der Live-Event-Szene aus.",
                  img: "/landing/community_nutzen.png", // <-- Hier deinen Bildpfad aus ABilderNetzwerk einsetzen
                },
                {
                  title: "NEUE KONTAKTE & CREWS.",
                  desc: "Vernetze dich mit anderen Mitgliedern und werde Teil echter Event-Crews.",
                  img: "/landing/neue_kontakte_crew.png", // <-- Hier deinen Bildpfad aus ABilderNetzwerk einsetzen
                },
              ].map((card, idx) => (
                <div
                  key={idx}
                  className="group relative overflow-hidden rounded-2xl border border-white/10 bg-slate-900/80 p-5 flex flex-col justify-between transition duration-300 hover:border-cyan-400/40"
                >
                  <div className="mb-4 text-center">
                    <h3 className="text-base font-black text-white uppercase tracking-wide">
                      {card.title}
                    </h3>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      {card.desc}
                    </p>
                  </div>

                  <div className="relative overflow-hidden rounded-xl border border-white/10 bg-slate-950">
                    <img
                      src={card.img}
                      alt={card.title}
                      className="w-full h-auto object-cover transition duration-500 group-hover:scale-[1.03]"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>


      {/* 🛠️ SPERREN-SEKTION: "SO FUNKTIONIERT ES" 
      <A3bildernetzwerk onEnterCenter={onEnterCenter} />
*/}

      {/* ===================================================================== */}
      {/* // TOOLS & PRAXIS (ZUSAMMENGEFÜHRT AUS DEN 5 BLÖCKEN)                  */}
      {/* ===================================================================== */}

      <section data-landing-reveal className="mt-16 max-w-6xl mx-auto px-4">
        <div className="relative overflow-hidden rounded-3xl border border-cyan-500/30 bg-slate-950/90 p-8 md:p-12 shadow-2xl space-y-10">
          {/* Subtile Hintergrund-Glows */}
          <div className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-cyan-500/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-24 h-96 w-96 rounded-full bg-purple-600/15 blur-3xl" />

          {/* Header */}
          <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3.5 py-1 text-xs font-mono uppercase tracking-widest text-cyan-300 mb-4">
                <span>// TOOLS &amp; EVENTPLANUNG</span>
              </div>
              <h2 className="text-3xl md:text-4xl font-black text-white uppercase tracking-tight leading-tight">
                Weniger Papierkram.{" "}
                <span className="bg-gradient-to-r from-cyan-400 via-pink-500 to-purple-500 bg-clip-text text-transparent">
                  Mehr Zeit für die Bühne.
                </span>
              </h2>
            </div>

            <button
              onClick={() => onCreateAccount?.()}
              className="self-start md:self-auto rounded-xl bg-gradient-to-r from-cyan-500 via-pink-500 to-purple-600 px-5 py-3 text-xs font-bold uppercase tracking-wider text-white shadow-lg shadow-cyan-500/20 transition hover:scale-[1.02] hover:opacity-95 cursor-pointer"
            >
              Projekt starten →
            </button>
          </div>

          {/* Obere Reihe: Die 3 Kern-Vorteile (Eigenständigkeit, Optimierung, Zusage-Deal) */}
          <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                tag: "// EIGENSTÄNDIGKEIT",
                title: "Wähle deine Bühne",
                desc: "Organisiere dein Event selbst. Finde Künstler, Veranstalter, Techniker und Locations – alles, was du auf, hinter und vor der Bühne brauchst.",
                accent: "text-cyan-400",
                border: "hover:border-cyan-400/50",
              },
              {
                tag: "// OPTIMIERUNG",
                title: "Mit wenigen Klicks zum Gig",
                desc: "Minimiere lange Wartezeiten mit smarten Tools für beste Erfolgschancen und Effizienz. Werde gefunden und mach dich sichtbar.",
                accent: "text-pink-400",
                border: "hover:border-pink-400/50",
              },
              {
                tag: "// ZUSAGE-DEAL",
                title: "Bring deinen Gig zum Abschluss",
                desc: "Direkte Vernetzung und klare Kommunikation zwischen Künstlern, Veranstaltern, Locations und Technik – für schnelle Zusagen ohne Umwege.",
                accent: "text-purple-400",
                border: "hover:border-purple-400/50",
              },
            ].map((item, idx) => (
              <div
                key={idx}
                className={`rounded-2xl border border-white/10 bg-white/[0.03] p-6 transition duration-300 ${item.border}`}
              >
                <div className={`text-[11px] font-mono uppercase tracking-widest mb-2 ${item.accent}`}>
                  {item.tag}
                </div>
                <h3 className="text-lg font-black text-white uppercase mb-2">
                  {item.title}
                </h3>
                <p className="text-xs md:text-sm text-slate-300 leading-relaxed">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>

          {/* Untere Reihe: Bühne für Künstler (Technical Rider) & Eventplanung (Arbeitstisch) */}
          <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="rounded-2xl border border-white/10 bg-slate-900/75 p-6 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-cyan-300 font-bold text-sm uppercase tracking-wider">
                  <span>🎤</span>
                  <span>Die Bühne für Künstler</span>
                </div>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Wir bauen Brücken, damit Bands und Solo-Artists mehr aus ihren Auftritten machen. Einmal das Profil sauber ausgefüllt, sieht jeder Veranstalter sofort eure Anforderungen inklusive <span className="text-white font-semibold">Technical Rider</span>.
                </p>
              </div>
              <div className="text-xs font-mono text-cyan-400/90">
                ✓ Portfolio · Hörproben · Technical Rider auf einen Blick
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-slate-900/75 p-6 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-pink-300 font-bold text-sm uppercase tracking-wider">
                  <span>⚙️</span>
                  <span>Strukturierte Eventplanung</span>
                </div>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Durch smarte Tools erreichst du dein Ziel schneller – mit minimalem Zeitaufwand, damit wieder mehr Raum für die eigentliche Kunst und Musik bleibt.
                </p>
              </div>
              <div>
                <button
                  onClick={() => onEnterCenter?.()}
                  className="text-xs font-mono text-pink-400 hover:text-pink-300 transition cursor-pointer"
                >
                  → Organisiere dein Projekt mit dem Schritt-für-Schritt-System
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
      

      {/* ========================================================================= */}
      {/* DER LOCATIONAUFRUF – GIB TALENTEN EINE BÜHNE                              */}
      {/* ========================================================================= */}
      <section id="locationaufruf" data-landing-reveal className="scroll-mt-20 py-16 px-4 max-w-6xl mx-auto">
        <div className="relative rounded-3xl border border-purple-500/30 bg-slate-950/90 p-8 md:p-12 shadow-2xl">
          {/* Subtiler Hintergrund-Glow */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl">
            <div className="absolute -top-24 -left-24 h-96 w-96 rounded-full bg-purple-600/15 blur-3xl" />
            <div className="absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-cyan-500/15 blur-3xl" />
          </div>

          {/* Badge */}
          <div className="inline-flex items-center gap-2 rounded-full border border-yellow-400/30 bg-yellow-400/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-widest text-yellow-300 mb-6">
            <span>// DER LOCATIONAUFRUF – GIB TALENTEN EINE BÜHNE</span>
          </div>

          {/* Haupt-Grid: Links Text & Vorteile, Rechts Visual & CTA */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            
            {/* Linke Spalte (7 Spalten) */}
            <div className="lg:col-span-7 space-y-6">
              <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight text-white leading-tight">
                Deine Location kann der Beginn von{" "}
                <span className="bg-gradient-to-r from-cyan-400 via-pink-500 to-purple-500 bg-clip-text text-transparent">
                  etwas Großem
                </span>{" "}
                sein.
              </h2>

              <p className="text-base md:text-lg text-slate-300 leading-relaxed">
                Jede erfolgreiche Veranstaltung beginnt mit einer einzigen Entscheidung: Jemand stellt einen Raum zur Verfügung. Viele Locations stehen an einzelnen Tagen oder Abenden leer – gleichzeitig suchen Künstler, Veranstalter und kreative Projekte genau diesen Ort, um ihre Ideen Wirklichkeit werden zu lassen.
              </p>

              {/* Konditionen / Flexibilität Highlight */}
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 text-sm text-slate-300">
                <span className="font-semibold text-white">Warum Potenzial ungenutzt lassen?</span>{" "}
                Ob <span className="text-cyan-400 font-medium">vergünstigt</span>,{" "}
                <span className="text-pink-400 font-medium">partnerschaftlich</span> oder{" "}
                <span className="text-purple-400 font-medium">kostenfrei</span> für ausgewählte Projekte – du entscheidest, wann und wie sich deine Türen öffnen.
              </div>

              {/* Vorteils-Grid statt langer Emoji-Liste */}
              <div>
                <h3 className="text-sm font-semibold uppercase tracking-wider text-yellow-400 mb-3">
                  Räume schaffen Erlebnisse – deine Vorteile:
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { icon: "🎤", title: "Neue Künstler & Talente", desc: "Frischer Wind und kreative Energie für deine Räume." },
                    { icon: "✨", title: "Lokale Veranstaltungen", desc: "Belebe ruhige Tage und Abende mit echten Events." },
                    { icon: "🤝", title: "Langfristige Kooperationen", desc: "Starke Netzwerke mit Veranstaltern & Kreativen." },
                    { icon: "📈", title: "Mehr Gäste & Sichtbarkeit", desc: "Erreiche neue Zielgruppen und stärke die Szene." },
                  ].map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-3 rounded-xl border border-white/5 bg-white/[0.03] p-3.5 transition hover:border-purple-500/40"
                    >
                      <span className="text-xl">{item.icon}</span>
                      <div>
                        <div className="font-semibold text-white text-sm">{item.title}</div>
                        <div className="text-xs text-slate-400 mt-0.5">{item.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Zitat / Abschluss-Punchline */}
              <blockquote className="border-l-2 border-cyan-400 pl-4 italic text-slate-300 text-sm md:text-base">
                „Eine ungenutzte Location bleibt ein Raum. Eine geöffnete Location wird zur Bühne.“
              </blockquote>

              {/* Call to Action Buttons */}
              <div className="pt-2 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => setShowLocationInterest(true)}
                  className="rounded-xl bg-gradient-to-r from-cyan-500 via-pink-500 to-purple-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-pink-500/25 transition hover:scale-[1.02] hover:opacity-95 cursor-pointer"
                >
                  Location jetzt anbieten 🚀
                </button>
                <ShareButton
                  path="/locationaufruf"
                  title="GIGSDA Locationaufruf"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-3.5 text-sm font-semibold text-slate-200 transition hover:border-cyan-400/50 hover:text-white cursor-pointer"
                />
                <span className="text-xs text-slate-400">
                  Unverbindlich & flexibel – werde Teil des GIGSDA-Netzwerks.
                </span>
              </div>
            </div>

            {/* Rechte Spalte (5 Spalten): Dein bisheriges Banner-Bild */}
            <div className="lg:col-span-5">
              <div className="relative group">
                <div className="absolute -inset-1 rounded-2xl bg-gradient-to-r from-cyan-400 via-pink-500 to-purple-600 opacity-75 blur transition duration-500 group-hover:opacity-100" />
                <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-slate-900 shadow-2xl">
                  <img
                    src="/profiles/location_aufruf.png"
                    alt="GIGSDA Live Stage - Die Mission"
                    className="w-full h-auto object-cover"
                  />
                </div>
              </div>
            </div>

          </div>
        </div>
      </section>
      {showLocationInterest && (
        <LocationInterestModal
          onClose={() => setShowLocationInterest(false)}
          onCreateAccount={onCreateAccount}
        />
      )}
      
      

      {/* ===================================================================== */}
      {/* // DEINE REGION. DEINE SZENE.                                         */}
      {/* ===================================================================== */}

      <section data-landing-reveal className="mt-16 max-w-6xl mx-auto px-4 mb-20">
        <div className="relative overflow-hidden rounded-3xl border border-purple-500/30 bg-slate-950/90 p-8 md:p-12 shadow-2xl">
          {/* Subtiler Hintergrund-Glow passend zum Locationaufruf */}
          <div className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-purple-600/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-24 h-96 w-96 rounded-full bg-cyan-500/15 blur-3xl" />

          {/* Badge */}
          <div className="inline-flex items-center gap-2 rounded-full border border-purple-400/30 bg-purple-500/10 px-3.5 py-1 text-xs font-mono uppercase tracking-widest text-purple-300 mb-6">
            <span>// DEINE REGION. DEINE SZENE.</span>
          </div>

          {/* 2-Spalten-Grid: Links Pitch & CTA, Rechts GuestPass */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            
            {/* Linke Spalte (7 Spalten) */}
            <div className="lg:col-span-7 space-y-6">
              <h2 className="text-3xl md:text-4xl font-black text-white uppercase leading-tight tracking-tight">
                Erlebe die Eventwelt{" "}
                <span className="bg-gradient-to-r from-cyan-400 via-pink-500 to-purple-500 bg-clip-text text-transparent">
                  vor dem ersten Song.
                </span>
                <span className="block text-2xl md:text-3xl text-slate-200 mt-1">
                  Finde freie Locations in deiner Nähe.
                </span>
              </h2>

              <p className="text-slate-300 text-base md:text-lg leading-relaxed max-w-2xl">
                Finde Konzerte, Festivals und Veranstaltungen in deiner Nähe. Entdecke die Menschen hinter den Events und verfolge die Entwicklung von Projekten von der Idee bis zur Veranstaltung – und dem Tag danach.
              </p>

              {/* Trenner & Tagline */}
              <div className="pt-2 space-y-3">
                <div className="flex items-center gap-4">
                  <div className="h-px w-16 bg-gradient-to-r from-purple-400 to-cyan-400" />
                  <span className="text-white font-bold uppercase tracking-widest text-sm">
                    Live. Lokal. Vernetzt.
                  </span>
                </div>

                {/* 3 Mini-Badges statt plain text */}
                <div className="flex flex-wrap gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
                  <span className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-cyan-300">
                    🎵 Events
                  </span>
                  <span className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-pink-300">
                    🎤 Künstler & Crews
                  </span>
                  <span className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-purple-300">
                    📍 Venues & Locations
                  </span>
                </div>
              </div>

              {/* Call to Action */}
              <div className="pt-4 flex flex-wrap items-center gap-4">
                <button
                  onClick={() => onCreateAccount?.()}
                  className="rounded-xl bg-gradient-to-r from-pink-500 via-fuchsia-500 to-purple-600 px-7 py-3.5 text-sm font-bold text-white shadow-[0_0_25px_rgba(236,72,153,0.45)] transition hover:scale-[1.02] hover:shadow-[0_0_35px_rgba(236,72,153,0.7)] cursor-pointer"
                >
                  Starte jetzt! Registriere dich, beobachte & wachse mit 🚀
                </button>

                {setView && (
                  <button
                    onClick={() => setView('guestEvents')}
                    className="rounded-xl border border-white/15 bg-white/5 px-5 py-3.5 text-sm font-semibold text-slate-200 transition hover:border-cyan-400/50 hover:text-white cursor-pointer"
                  >
                    Events entdecken →
                  </button>
                )}
              </div>
            </div>

            {/* Rechte Spalte (5 Spalten): Dein GuestPass im passenden Rahmen */}
            <div className="lg:col-span-5">
              <div className="relative group">
                <div className="absolute -inset-1 rounded-2xl bg-gradient-to-r from-purple-500 via-pink-500 to-cyan-400 opacity-30 blur transition duration-500 group-hover:opacity-60" />
                <div className="relative rounded-2xl border border-white/10 bg-slate-900/90 p-4 shadow-2xl">
                  <GuestPass onEnterCenter={onEnterCenter} />
                </div>
              </div>
            </div>

          </div>
        </div>
      </section>




    </div>
  );
}
