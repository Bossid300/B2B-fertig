import React, { useState } from 'react';
import { Search, MapPin, Ticket, Shield, Sliders, Calendar, ArrowRight, CheckCircle2, ChevronDown, Users, Layers, Award } from 'lucide-react';
import GuestPass from './GuestPass';
import Roadmap from "./pages/info/Roadmap";
import LandingEventPromo from "./components/LandingEventPromo";
import LandingVideoPanel from "./components/LandingVideoPanel";
import ASoFunktioniertEs from "./components/a_SoFunktioniertEs";
import A3bildernetzwerk from "./components/a_3bilder_netzwerk";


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

  return (
    <div className="w-full min-h-screen bg-[#070913] text-white font-sans relative overflow-x-hidden antialiased">
      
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

      {/* 🛠️ SPERREN-SEKTION: "SO FUNKTIONIERT ES" */}
       <ASoFunktioniertEs onEnterCenter={onEnterCenter} />


      {/* ================================================================ */}
      {/* FÜR ALLE BESUCHER */}
      {/* ================================================================ */}

      <section className="mt-12 max-w-6xl mx-auto pt-6 px-4 md:px-8 space-y-10">
        <div className="relative overflow-hidden rounded-3xl border border-cyan-500/20 bg-slate-950/60 backdrop-blur-sm p-8 md:p-12">

          <div className="absolute inset-0 bg-gradient-to-r from-cyan-500/5 via-transparent to-purple-500/5 pointer-events-none" />

          <div className="relative z-10 max-w-4xl">
            <div className="text-xs font-mono uppercase tracking-[0.3em] text-yellow-400 mb-4">
              // Für alle Besucher
            </div>

            <h2 className="text-4xl md:text-4xl font-black text-white uppercase leading-tight">
              Erlebe die Eventwelt
              <br />
              hinter den Kulissen.
            </h2>

            <p className="text-slate-500 text-grey text-xd font-sans leading-relaxed max-w-3xl mt-6">
              GIGSDA ist mehr als ein Eventkalender.
              Entdecke Veranstaltungen, lerne Künstler kennen und verfolge
              Projekte bereits lange bevor die erste Bühne aufgebaut wird.
              Die Plattform verbindet Besucher mit den Menschen, Teams und
              Ideen, die Live-Events möglich machen.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              {[
                "Events entdecken",
                "Künstler kennenlernen",
                "Projekte verfolgen",
                "Die Szene erleben",
              ].map((item) => (
                <div
                  key={item}
                  className="
                    px-4 py-2 rounded-full
                    border border-cyan-500/20
                    bg-slate-900/60
                    text-cyan-300
                    text-sm
                    uppercase
                    tracking-wide
                  "
                >
                  {item}
                </div>
              ))}
            </div>

            <div className="mt-10 flex items-center gap-4">
              <div className="h-px w-20 bg-gradient-to-r from-cyan-400 to-purple-500" />
              <span className="text-white font-bold uppercase tracking-widest">
                Live. Lokal. Vernetzt.
              </span>
            </div>

            <p className="mt-4 text-sm text-slate-500">
              Kostenlos als Gast nutzbar.
            </p>
          </div>
        </div>
      </section>



      <section>
        {/* 🌌 ZENTRIERTES CYBERPUNK-LOGO-ZENTRUM */}
        <div className="w-full flex flex-col items-center justify-center my-12 md:my-16 font-mono select-none pointer-events-none">
        {/* DER LEUCHTENDE HINTERGRUND-AURA-RING */}
        <div className="relative flex items-center justify-center">
          {/* 📡 PULSIERENDE RADAR-NEON-WELLE IM HINTERGRUND */}
          <span className="animate-ping absolute inline-flex h-24 w-24 md:h-36 md:w-36 rounded-full bg-cyan-500/10 border border-cyan-500/20 opacity-40"></span>
          {/* DAS ECHTE LOGO (Frisch aus eurem Assets-Ordner!) */}
          <img 
            src="/logos/gigsda-logo-1.svg" 
            alt="Gigsda Portal Logo" 
            className="h-36 md:h-48 w-auto object-contain relative z-10 drop-shadow-[0_0_15px_rgba(6,182,212,0.25)]"
            onError={(e) => {
              // 🚨 SECURITY-FALLBACK: Falls Daniels Pfad anders heißt, zeichnet der Code ein edles SVG-Ersatz-Icon, damit nichts abstürzt!
              e.target.onerror = null;
              e.target.style.display = 'none';
              e.target.parentNode.insertAdjacentHTML('beforeend', `
                <div class="h-16 w-16 md:h-20 md:w-20 bg-gradient-to-tr from-cyan-500 to-pink-500 rounded-2xl flex items-center justify-center font-sans font-black text-xl text-white border border-cyan-400/40 shadow-[0_0_20px_rgba(6,182,212,0.3)] animate-pulse">
                  G
                </div>
              `);
            }}
          />
          </div>
          {/* REAKTIVE DESIGN-TRENNDOTTS */}
          <div className="flex gap-1.5 mt-4 opacity-20">
            <span className="h-1 w-1 bg-cyan-400 rounded-full"></span>
            <span className="h-1 w-6 bg-gradient-to-r from-cyan-400 to-pink-500 rounded-full"></span>
            <span className="h-1 w-1 bg-pink-500 rounded-full"></span>
          </div>
        </div>
      </section>


      <section className="max-w-6xl mx-auto space-y-10">
        <div className="text-center max-w-4xl mx-auto space-y-3 mt-12">
          <h2 className="text-4xl font-black text-white uppercase tracking-tight leading-none">
            Fans, Künstler, Veranstalter, Verleiher, Techniker, Locations, Catering und viele mehr ...
          </h2>
          <p className="text-slate-500 text-xl font-sans leading-relaxed">
            „Gigsda“ schafft einfache Wege, um die Planung für eine Veranstaltung zu vollziehen. 
          </p>  
          <p className="text-slate-500 text-xl font-sans leading-relaxed">
            Du musst nicht zwingend ein Veranstalter sein, um ein Projekt zu starten.
          </p>
        </div>
      </section>



      {/* ================================================================ */}
      {/* DAS GIGSDA NETZWERK */}
      {/* ================================================================ */}

      <section className="mt-12 max-w-6xl mx-auto pt-6 px-4 md:px-8 space-y-10">
        <div className="relative overflow-hidden rounded-3xl border border-purple-500/20 bg-slate-950/60 backdrop-blur-sm p-8 md:p-12">

          <div className="absolute inset-0 bg-gradient-to-r from-purple-500/5 via-transparent to-cyan-500/5 pointer-events-none" />

          <div className="relative z-10 max-w-4xl">
            <div className="text-xs font-mono uppercase tracking-[0.3em] text-purple-400 mb-4">
              // Das GIGSDA Netzwerk
            </div>

            <h2 className="text-4xl md:text-4xl font-black text-white uppercase leading-tight">
              Werde Teil der Event-Community.
            </h2>

            <p className="text-slate-500 text-grey text-xd font-sans leading-relaxed max-w-3xl mt-6">
              Mit einem kostenlosen GIGSDA-Profil wirst du Teil eines
              wachsenden Netzwerks aus Künstlern, Bands, DJs,
              Technikern, Dienstleistern, Veranstaltern und Event-Crews.
              Vernetze dich mit anderen Mitgliedern, entdecke neue
              Möglichkeiten und baue deine Präsenz in der Live-Event-Szene aus.
            </p>

{/*             <div className="grid md:grid-cols-2 gap-3 mt-8">
 */}
{/*               <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
                🎤 Künstler & Bands finden
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
                🤝 Neue Kontakte knüpfen
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
                🚀 Für Projekte angefragt werden
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
                📍 Regional sichtbar werden
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
                💬 Community nutzen
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
                🎪 Teil echter Event-Crews werden
              </div> */}
              <div className="gigsda-grid pt-6 md:pt-8 gap-4 md:gap-6">
                <div className="gigsda-box">
                <svg className="gigsda-icon" viewBox="0 0 24 24">
                <path d="M2 12h3l3-9 4 18 3-9h3" />
                </svg>
                    Crew & Bühne finden
                </div>
                
                <div className="gigsda-box">
                <svg className="gigsda-icon" viewBox="0 0 24 24">
                <circle cx="5" cy="6" r="2" />
                <circle cx="19" cy="8" r="2" />
                <circle cx="12" cy="18" r="2" />
                <line x1="6.5" y1="7.2" x2="10.5" y2="16.5" />
                <line x1="17.5" y1="9" x2="13.5" y2="16.5" />
                <line x1="7" y1="6" x2="17" y2="8" />
                </svg>
                    Neue Kontakte knüpfen
                </div>
                
                <div className="gigsda-box">
                <svg className="gigsda-icon" viewBox="0 0 24 24">
                <polyline points="9 18 15 12 9 6" />
                <line x1="16" y1="18" x2="20" y2="18" />
                </svg>
                    Für Projekte angefragt werden
                </div>
                
                <div className="gigsda-box">
                <svg className="gigsda-icon" viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="8" />
                <line x1="12" y1="2" x2="12" y2="6" />
                <line x1="12" y1="18" x2="12" y2="22" />
                <line x1="2" y1="12" x2="6" y2="12" />
                <line x1="18" y1="12" x2="22" y2="12" />
                <circle cx="12" cy="12" r="1" fill="#00e5ff" />
                </svg>
                    Regional sichtbar werden
                </div>
                
                <div className="gigsda-box">
                <svg className="gigsda-icon" viewBox="0 0 24 24">
                <circle cx="18" cy="5" r="3" />
                <circle cx="6" cy="12" r="3" />
                <circle cx="18" cy="19" r="3" />
                <line x1="8.5" y1="10.5" x2="15.5" y2="6.8" />
                <line x1="8.5" y1="13.5" x2="15.5" y2="17.2" />
                </svg>
                    Community nutzen
                </div>
                
                <div className="gigsda-box">
                <svg className="gigsda-icon" viewBox="0 0 24 24">
                <rect x="2" y="6" width="20" height="12" rx="2" />
                <line x1="6" y1="12" x2="8" y2="12" />
                <circle cx="18" cy="12" r="1" fill="#00e5ff" />
                </svg>
                    Teil echter Event-Crews werden
                </div>
              
              </div>
{/*             </div>
 */}
            <div className="mt-10 flex items-center gap-4">
              <div className="h-px w-20 bg-gradient-to-r from-purple-400 to-cyan-400" />
              <span className="text-white font-bold uppercase tracking-widest">
                Verbinden. Zusammenarbeiten. Wachsen.
              </span>
            </div>

            <p className="mt-4 text-sm text-slate-500">
              Kostenlos registrieren und Netzwerk aufbauen.
            </p>
          </div>
        </div>
      </section>




      {/* 🛠️ SPERREN-SEKTION: "SO FUNKTIONIERT ES" */}
      <A3bildernetzwerk onEnterCenter={onEnterCenter} />


      {/* ========================================================================= */}
      {/* SEKTION 3: DAS MANIFEST FÜR MITGLIEDER (DAS CORE-ÖKOSYSTEM)               */}
      {/* ========================================================================= */}
      <section className="max-w-6xl mx-auto space-y-10 p-8 md:p-8">
            

        {/* Das 3-Spalten-Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          
          {/* Card A */}
          <div className="bg-slate-900/40 border border-slate-900 rounded-2xl p-5 space-y-3 flex flex-col justify-between hover:border-slate-800 transition-all">
            <div className="space-y-2">
              <div className="text-cyan-400 font-bold text-mx uppercase border-b border-slate-950/40 pb-1.5">
              // EIGENSTÄNDIGKEIT
              </div>
              <h4 className="text-sm font-black text-white uppercase tracking-tight">
                Wähle Deine Bühne
              </h4>
              <p className="text-slate-400 text-xm font-sans leading-relaxed">
                Hier bist du in der Lage, dein Event selbst zu organisieren. Suche einen Künstler, finde Veranstalter, Techniker oder Locations. Alle, die du auf, hinter und vor der Bühne brauchst, um durchzustarten.
              </p>
            </div>
            <span className="text-[12px] text-slate-600 font-mono tracking-widest mt-4 block">#NETZWERK</span>
          </div>

          {/* Card B */}
          <div className="bg-slate-900/40 border border-slate-900 rounded-2xl p-5 space-y-3 flex flex-col justify-between hover:border-slate-800 transition-all">
            <div className="space-y-2">
              <div className="text-purple-400 font-bold text-mx uppercase border-b border-slate-950/40 pb-1.5">
              // OPTIMIERUNG
              </div>
              <h4 className="text-sm font-black text-white uppercase tracking-tight">
                Mit wenigen Klicks zum Gig
              </h4>
              <p className="text-slate-400 text-xm font-sans leading-relaxed">
                Minimiere lange Wartezeiten mit unseren Tools, zugeschnitten auf beste Erfolgschancen und Effizienz. Hier wirst du gefunden und machst dich sichtbar für Veranstalter und Fans.
              </p>
            </div>
            <span className="text-[12px] text-slate-600 font-mono tracking-widest mt-4 block">#EFFIZIENZ</span>
          </div>

          {/* Card C */}
          <div className="bg-slate-900/40 border border-slate-900 rounded-2xl p-5 space-y-3 flex flex-col justify-between hover:border-slate-800 transition-all">
            <div className="space-y-2">
              <div className="text-emerald-400 font-bold text-mx uppercase border-b border-slate-950/40 pb-1.5">
              // ZUSAGE-DEAL
              </div>
              <h4 className="text-sm font-black text-white uppercase tracking-tight">
                Bring deinen Gig zum Abschluss
              </h4>
              <p className="text-slate-400 text-xm font-sans leading-relaxed">
                Durch interaktive Vernetzung und Kommunikation von Künstlern, Veranstaltern, Locations, Technikern und Fans ist gigsda die Lösung, um eigenständige Gigs schnellstmöglich zum Abschluss zu bringen.
              </p>
            </div>
            <span className="text-[12px] text-slate-600 font-mono tracking-widest mt-4 block">#ZUSAGE_DEAL</span>
          </div>

        </div>
      </section>


      {/* ========================================================================= */}
      {/* SEKTION 4: DAS KÜNSTLER- & PLANER-VERSPRECHEN                             */}
      {/* ========================================================================= */}
      <section className="mt-12 max-w-6xl mx-auto pt-6 px-4 md:px-8 space-y-10">
        
        {/* Block 1: Die Bühne für Künstler */}
        <div className="bg-slate-900/40 border border-slate-900 rounded-3xl p-6 space-y-4 flex flex-col justify-between hover:border-slate-800 transition-all shadow-xl">
          <div className="space-y-3">
            <div className="text-xl font-black text-cyan-400 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-950 pb-2">
              <Award className="w-4 h-4" /> 
              Die Bühne für Künstler!
            </div>
            <p className="text-slate-400 text-xm font-sans leading-relaxed">
              In erster Linie wollen wir Brücken erstellen, um Bands oder Künstler zu unterstützen, damit Bands und Künstler mehr aus ihrenAuftritten machen. Einmal das Profil informativ ausgefüllt, und jeder Veranstalter sieht auf einen Blick, welche Anforderungen ihr habt (Technical Rider).
            </p>
          </div>
          <p className="text-xs text-slate-500 italic font-sans leading-relaxed pt-2">
            „Durch gigsda bekommen semiprofessionelle Künstler schneller die Chance auf bessere Gigs, mehr Gage und mehr Fans.“
          </p>
        </div>

        {/* Block 2: Eventplanung */}
        <div className="bg-slate-900/40 border border-slate-900 rounded-3xl p-6 space-y-4 flex flex-col justify-between hover:border-slate-800 transition-all shadow-xl">
          <div className="space-y-3">
            <div className="text-xl font-black text-purple-400 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-950 pb-2">
              <Layers className="w-4 h-4" /> 
              Eventplanung!
            </div>
            <p className="text-slate-400 text-xm font-sans leading-relaxed">
              Durch einige Tools schaffen wir neue Wege, um einem Künstler dabei zu helfen, sein Ziel schneller durch vereinfachte Planung zu erreichen. All dies mit geringstem Zeitaufwand, damit er sich wieder auf seine eigentliche Kunst konzentrieren kann.
            </p>
          </div>
          <div className="bg-slate-950/80 border border-slate-900 rounded-xl p-3 text-xs text-emerald-400 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
            <span>
              Organisiere deine Projekte mit dem Schritt-für-Schritt-System.
            </span>
          </div>
        </div>
      </section>
      




      {/* Der Locationaufruf. */}
      <section className="mt-12 max-w-6xl mx-auto pt-6 px-4 md:px-8 space-y-10 mb-10">
              
        <div className="relative overflow-hidden rounded-3xl border border-purple-500/20 bg-slate-950/60 backdrop-blur-sm p-8 md:p-12">
        <div className="absolute inset-0 bg-gradient-to-r from-purple-500/5 via-transparent to-cyan-500/5 pointer-events-none" />

          <h2 className="font-[Orbitron] text-xs tracking-[0.25em] text-yellow-400/80 uppercase mb-10">
            // Der Locationaufruf, gib Talenten eine Bühne..
          </h2>

          <div className="gap-12 items-center">
            <div>
              <p className="text-mx md:text-mx text-slate-100 leading-relaxed mb-6 text-yellow-400/80">
                🏟️ Deine Location kann der Beginn von etwas Großem sein
              </p>

              <p className="text-mx md:text-mx text-slate-100 leading-relaxed mb-6">
                Jede erfolgreiche Veranstaltung beginnt mit einer einzigen Entscheidung:
              </p>
              <p className="text-mx md:text-mx text-slate-100 leading-relaxed mb-6">
                Jemand stellt einen Raum zur Verfügung und macht Möglichkeiten sichtbar.
              </p>
              <p className="text-mx md:text-mx text-slate-100 leading-relaxed mb-6">
                Viele Locations stehen an einzelnen Tagen, Abenden oder in bestimmten Zeiträumen leer. 
                Gleichzeitig suchen Künstler, Veranstalter, Techniker und 
                kreative Projekte nach dem passenden Ort, um Ideen Wirklichkeit werden zu lassen.
              </p>
              <p className="text-mx md:text-mx text-slate-100 leading-relaxed mb-6">
                Warum Potenzial ungenutzt lassen?
              </p>
              <p className="text-mx md:text-mx text-slate-100 leading-relaxed mb-6">
                Ob vergünstigt, partnerschaftlich oder sogar kostenfrei für ausgewählte Projekte: 
                Wer seine Location öffnet, schafft Chancen 
                für neue Veranstaltungen, neue Kontakte und neue Geschichten.
              </p>
              <p className="text-mx md:text-mx text-slate-100 leading-relaxed mb-6 text-yellow-400/80">
                🚀 Räume schaffen Erlebnisse
              </p>
              <p className="text-mx md:text-mx text-slate-100 leading-relaxed mb-6 text-orange-400/80">
                Mit jeder geöffneten Tür entsteht die Möglichkeit für:
              </p>
              <p className="text-mx md:text-mx text-slate-100 leading-relaxed mb-1">
                ✨ neue Künstler und Talente
              </p>
              <p className="text-mx md:text-mx text-slate-100 leading-relaxed mb-1">
                ✨ lokale Veranstaltungen
              </p>
              <p className="text-mx md:text-mx text-slate-100 leading-relaxed mb-1">
                ✨ langfristige Kooperationen
              </p>
              <p className="text-mx md:text-mx text-slate-100 leading-relaxed mb-1">
                ✨ neue Gäste und Netzwerke
              </p>
              <p className="text-mx md:text-mx text-slate-100 leading-relaxed mb-8">
                ✨ eine aktive Event-Community
              </p>
              <p className="text-mx md:text-mx text-slate-100 leading-relaxed mb-8">
                Eine ungenutzte Location bleibt ein Raum.
              </p>
              <p className="text-mx md:text-mx text-slate-100 leading-relaxed mb-8">
                Eine geöffnete Location wird zur Bühne.
              </p>
              <p className="text-mx md:text-mx text-slate-100 leading-relaxed mb-6 text-yellow-400/80">
                🤝 Gemeinsam die Eventszene stärken
              </p>
              <p className="text-mx md:text-mx text-slate-100 leading-relaxed mb-8">
                GIGSDA bringt Menschen zusammen, die etwas bewegen wollen.
              </p>
              <p className="text-mx md:text-mx text-slate-100 leading-relaxed mb-8">
                Wenn du über freie Zeiten, ungenutzte Flächen oder verfügbare Räume verfügst, 
                kannst du einen wichtigen Beitrag leisten und gleichzeitig die Sichtbarkeit deiner Location erhöhen.
              </p>
              <p className="text-mx md:text-mx text-slate-100 leading-relaxed mb-8">
                Denn jede Bühne, die nicht leer bleibt, kann der Anfang eines unvergesslichen Events sein. 🎵✨
              </p>
              <p className="text-mx md:text-mx text-slate-100 leading-relaxed mb-8">
                Öffne deine Türen. Entdecke neue Möglichkeiten. Werde Teil des GIGSDA-Netzwerks. 🚀
              </p>


              <div className="relative">
                <div className="absolute -inset-[2px] bg-gradient-to-br from-cyan-400 via-pink-500 to-purple-500 rounded-2xl blur-[2px] opacity-75 animate-[borderGlow_5s_linear_infinite] bg-[length:300%_300%]" />
                <div className="relative rounded-2xl overflow-hidden border border-white/10 shadow-2xl">
                  <img
                    src="/profiles/location_aufruf.png"
                    alt="Live Stage"
                    className="w-full max-w-full h-auto"
                  />
                </div>
                
              </div>


            </div>
          </div>
        </div>
      </section>
      
      
      {/* ================================================================ */}
      {/* // DEINE REGION. DEINE SZENE. */}
      {/* ================================================================ */}

      <section className="mt-12 max-w-6xl mx-auto pt-6 px-4 md:px-8 space-y-10 mb-10">
        <div className="relative overflow-hidden rounded-3xl border border-purple-500/20 bg-slate-950/60 backdrop-blur-sm p-8 md:p-12">

          <div className="absolute inset-0 bg-gradient-to-r from-purple-500/5 via-transparent to-cyan-500/5 pointer-events-none" />

          <div className="relative z-10 max-w-4xl">
            <div className="text-xs font-mono uppercase tracking-[0.3em] text-purple-400 mb-4">
              // DEINE REGION. DEINE SZENE.
            </div>

            <h2 className="text-3xl md:text-3xl font-black text-white uppercase leading-tight">
              Erlebe die Eventwelt vor dem ersten Song.
            </h2>
            <h2 className="text-3xl md:text-3xl font-black text-white uppercase leading-tight">
              Finde Freie Locations in Deriner Nähe.
            </h2>

            <p className="text-slate-500 text-grey text-xd font-sans leading-relaxed max-w-3xl mt-6">
              Finde Konzerte, Festivals und Veranstaltungen in deiner Nähe. 
              Entdecke die Menschen hinter den Events und verfolge die Entwicklung von 
              Projekten von der Idee bis zur Veranstaltung und dem Tag danach.
            </p>



            {/* 🎫 DEIN NEUER GAST-PASS (PERFEKT WEITER UNTEN PLATZIERT) */}
                    
            <GuestPass onEnterCenter={onEnterCenter} />


            <div className="mt-10 flex items-center gap-4">
              <div className="h-px w-20 bg-gradient-to-r from-purple-400 to-cyan-400" />
              <span className="text-white font-bold uppercase tracking-widest">
                Live. Lokal. Vernetzt.
              </span>
            </div>

            <p className="mb-4 mt-4 text-sm text-slate-500">
              EVENTS KÜNSTLER CREWS VENUES
            </p>
          </div>

        <div className="flex justify-center w-full">
          <button className="
          mb-4 px-8 py-3.5 rounded-full bg-gradient-to-r from-pink-500 
          via-fuchsia-500 to-purple-500 bg-[length:300%_100%] text-white 
          font-semibold tracking-wide text-sm shadow-[0_0_25px_rgba(236,72,153,0.7)] 
          hover:shadow-[0_0_40px_rgba(236,72,153,1)] hover:scale-105 transition-all 
          duration-300 animate-[gradientMove_3.5s_linear_infinite]">
            „Starte jetzt! Registriere dich, beobachte und wachse mit!“
          </button>
        </div>
        </div>
      </section>




    </div>
  );
}
