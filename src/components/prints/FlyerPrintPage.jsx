import { useEffect, useState } from "react";
import QRCode from "react-qr-code";
import ShareButton from "../ShareButton";

export default function FlyerPrintPage({
  url = "https://gigsda.com",
  contact = "support@gigsda.com",
  defaultTemplate = "magazine", // "dark" | "light" | "magazine"
  autoPrint = false,
}) {
  const [template, setTemplate] = useState(defaultTemplate);

  useEffect(() => {
    if (!autoPrint) return;
    const runPrint = async () => {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
      window.print();
    };
    runPrint();
  }, [autoPrint]);

  const isDark = template === "dark";
  const isLight = template === "light";
  const isMag = template === "magazine";

  const printBg = isDark ? "#020617" : isMag ? "#0b0c10" : "#ffffff";

  return (
    <div
      className={`flyer-print-document min-h-screen py-8 px-4 transition-colors print:p-0 ${
        isDark
          ? "bg-slate-950 text-slate-100 print:bg-slate-950"
          : isMag
          ? "bg-neutral-950 text-neutral-100 print:bg-[#0b0c10]"
          : "bg-slate-100 text-slate-900 print:bg-white"
      }`}
    >
      {/* Druck-Styles für exaktes A5-Format */}
      <style>{`
        @media print {
          @page {
            size: A5 portrait;
            margin: 0;
          }
          body {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            background: ${printBg} !important;
          }
          .flyer-print-document {
            min-height: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
            background: ${printBg} !important;
          }
          .no-print {
            display: none !important;
          }
          .flyer-sheet {
            width: 148mm !important;
            height: 210mm !important;
            margin: 0 !important;
            box-shadow: none !important;
            border-radius: 0 !important;
            page-break-after: always;
            break-after: page;
          }
          .flyer-sheet:last-child {
            page-break-after: auto;
            break-after: auto;
          }
          .flyer-print-document .flyer-sheet header {
            display: block !important;
          }
          .flyer-print-document .flyer-sheet footer {
            display: flex !important;
          }
        }
      `}</style>

      {/* Steuerleiste (nur am Bildschirm sichtbar) */}
      <div className="no-print max-w-[148mm] mx-auto mb-6 flex flex-wrap items-center justify-between gap-3 bg-slate-900/95 border border-slate-800 rounded-xl p-3.5 text-white">
        <div>
          <p className="text-sm font-semibold text-white">GIGSDA Info-Flyer (A5)</p>
          <p className="text-xs text-slate-400">
            Style wählen &amp; mit Hintergrundgrafiken drucken / als PDF speichern.
          </p>
        </div>

        <div className="flex w-full flex-wrap items-center gap-1.5">
          {[
            { id: "dark", label: "Dunkel" },
            { id: "light", label: "Hell · Druck" },
            { id: "magazine", label: "Portfolio-Magazin" },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTemplate(item.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer border ${
                template === item.id
                  ? "bg-cyan-400 text-slate-950 border-cyan-400"
                  : "bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-1.5 rounded-lg font-semibold text-xs text-slate-950 bg-gradient-to-r from-cyan-400 to-fuchsia-500 hover:opacity-90 transition cursor-pointer shrink-0"
          >
            Jetzt drucken / PDF
          </button>
          <ShareButton
            path="/flyer"
            title="GIGSDA Info-Flyer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer border bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700"
          />
        </div>
      </div>

      {/* ================= SEITE 1: VORDERSEITE ================= */}
      <section
        className={`flyer-sheet relative w-[148mm] h-[210mm] mx-auto mb-8 overflow-hidden rounded-2xl shadow-2xl print:border-none flex flex-col justify-between ${
          isDark
            ? "bg-slate-950 text-white border border-slate-800 p-[12mm]"
            : isMag
            ? "bg-[#0b0c10] text-neutral-100 border border-neutral-800 p-[9mm]"
            : "bg-white text-slate-900 border border-slate-300 p-[12mm]"
        }`}
      >
        {isDark && (
          <>
            <div className="pointer-events-none absolute -top-20 -right-20 w-64 h-64 rounded-full bg-fuchsia-500/20 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-20 -left-20 w-64 h-64 rounded-full bg-cyan-400/20 blur-3xl" />
          </>
        )}
        {isLight && (
          <div className="pointer-events-none absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-cyan-500 via-sky-500 to-fuchsia-600" />
        )}

        {isMag ? (
          <div className="flex flex-col justify-between h-full">
            {/* Portfolio-Kopfzeile */}
            <header className="border-b border-neutral-800 pb-2.5">
              <div className="flex items-center justify-between text-[9px] font-mono uppercase tracking-[0.22em] text-neutral-400 mb-2">
                <span>GIGSDA.COM // ÖKOSYSTEM</span>
                <span className="text-amber-400">PAGE 01</span>
              </div>

              <div className="flex gap-3 items-stretch">
                {/* Vertikaler Magazin-Steg links */}
                <div className="w-7 bg-[#14161d] border border-neutral-800 flex items-center justify-center shrink-0">
                  <span
                    className="text-[9px] font-black tracking-[0.28em] uppercase text-amber-400"
                    style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
                  >
                    PORTFOLIO
                  </span>
                </div>

                <div className="flex-1">
                  <div className="text-[9px] font-mono uppercase tracking-widest text-cyan-400 mb-1">
                    LIVE • CREW • EVENTS • REGION
                  </div>
                  <h1 className="text-[24px] font-black uppercase leading-[1.02] tracking-tight text-white">
                    Weniger Zettelwirtschaft.{" "}
                    <span className="text-amber-400">Mehr Bühne.</span>
                  </h1>
                  <p className="text-[11px] text-neutral-300 leading-snug mt-1.5">
                    Das digitale Ökosystem für Events, Künstler &amp; Crews – Datenblätter,
                    Teams und Abläufe sauber gebündelt.
                  </p>
                </div>
              </div>
            </header>

            {/* Portfolio-Mitte: 3 Rubriken + CONTENTS-Box */}
            <div className="grid grid-cols-12 gap-3 my-2.5 items-start">
              <div className="col-span-7 space-y-2">
                <div className="p-2.5 bg-[#12141b] border border-neutral-800 border-l-2 border-l-cyan-400">
                  <p className="text-[10px] font-black uppercase tracking-wider text-cyan-400">
                    01 / Künstler &amp; Bands
                  </p>
                  <p className="text-[10.5px] text-neutral-300 leading-snug mt-0.5">
                    Stageplan, Tech-Rider &amp; Portfolio einmal anlegen und direkt teilen.
                  </p>
                </div>

                <div className="p-2.5 bg-[#12141b] border border-neutral-800 border-l-2 border-l-fuchsia-400">
                  <p className="text-[10px] font-black uppercase tracking-wider text-fuchsia-400">
                    02 / Technik, Crew &amp; Service
                  </p>
                  <p className="text-[10.5px] text-neutral-300 leading-snug mt-0.5">
                    Skills zeigen, sichtbar werden und direkt in Event-Teams andocken.
                  </p>
                </div>

                <div className="p-2.5 bg-[#12141b] border border-neutral-800 border-l-2 border-l-amber-400">
                  <p className="text-[10px] font-black uppercase tracking-wider text-amber-400">
                    03 / Veranstalter &amp; Locations
                  </p>
                  <p className="text-[10.5px] text-neutral-300 leading-snug mt-0.5">
                    Events planen, Crews zusammenstellen und Rückfragen minimieren.
                  </p>
                </div>
              </div>

              {/* CONTENTS-Box im Portfolio-Stil */}
              <div className="col-span-5 p-2.5 bg-[#12141b] border border-neutral-800 h-full flex flex-col justify-between">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.18em] text-white border-b border-neutral-800 pb-1.5 mb-2">
                    CONTENTS
                  </p>
                  <ul className="space-y-2 text-[10px] font-mono">
                    <li className="flex items-baseline justify-between gap-1">
                      <span className="text-neutral-200 truncate">01. Zielgruppen</span>
                      <span className="flex-1 border-b border-dotted border-neutral-700 mx-1" />
                      <span className="text-amber-400 font-bold">P.01</span>
                    </li>
                    <li className="flex items-baseline justify-between gap-1">
                      <span className="text-neutral-200 truncate">02. Datenblatt</span>
                      <span className="flex-1 border-b border-dotted border-neutral-700 mx-1" />
                      <span className="text-amber-400 font-bold">P.02</span>
                    </li>
                    <li className="flex items-baseline justify-between gap-1">
                      <span className="text-neutral-200 truncate">03. Crew-Netz</span>
                      <span className="flex-1 border-b border-dotted border-neutral-700 mx-1" />
                      <span className="text-amber-400 font-bold">P.02</span>
                    </li>
                    <li className="flex items-baseline justify-between gap-1">
                      <span className="text-neutral-200 truncate">04. Arbeitstisch</span>
                      <span className="flex-1 border-b border-dotted border-neutral-700 mx-1" />
                      <span className="text-amber-400 font-bold">P.02</span>
                    </li>
                  </ul>
                </div>

                <div className="mt-3 pt-2 border-t border-neutral-800 text-[9.5px] text-neutral-400 leading-tight">
                  Aus der Praxis für Bühnen, Clubs, Technik &amp; Kultur.
                </div>
              </div>
            </div>

            {/* Footer mit QR-Code */}
            <footer className="flex items-center justify-between gap-3 pt-2.5 border-t border-neutral-800">
              <div>
                <p className="text-[9.5px] font-mono uppercase tracking-[0.18em] text-amber-400 font-bold">
                  STARTPHASE • JETZT TESTEN
                </p>
                <p className="text-base font-black tracking-wide text-white">gigsda.com</p>
                <p className="text-[10px] text-neutral-400">
                  QR-Code scannen &amp; eigenes Profil anlegen.
                </p>
              </div>
              <div className="p-1.5 bg-white shrink-0">
                <QRCode value={url} size={74} level="M" />
              </div>
            </footer>
          </div>
        ) : (
          <>
            {/* Header */}
            <header className="relative z-10">
              <div className="flex items-center justify-between mb-6">
                <span
                  className={`text-2xl font-extrabold tracking-wider ${
                    isDark
                      ? "bg-gradient-to-r from-cyan-400 via-sky-300 to-fuchsia-500 bg-clip-text text-transparent"
                      : "text-cyan-700"
                  }`}
                >
                  GIGSDA
                  {!isDark && <span className="text-fuchsia-600">.COM</span>}
                </span>
                <span
                  className={`text-[10px] font-semibold uppercase tracking-widest px-2.5 py-1 rounded-full border ${
                    isDark
                      ? "border-cyan-400/40 bg-cyan-400/10 text-cyan-300"
                      : "border-cyan-600/30 bg-cyan-50 text-cyan-800"
                  }`}
                >
                  Aus der Region • Für die Szene
                </span>
              </div>

              <h1
                className={`text-3xl font-extrabold leading-tight tracking-tight mb-3 ${
                  isDark ? "text-white" : "text-slate-900"
                }`}
              >
                Weniger Zettelwirtschaft.{" "}
                <span
                  className={
                    isDark
                      ? "bg-gradient-to-r from-cyan-400 to-fuchsia-500 bg-clip-text text-transparent"
                      : "text-fuchsia-600"
                  }
                >
                  Mehr Bühne.
                </span>
              </h1>

              <p
                className={`text-sm leading-relaxed ${
                  isDark ? "text-slate-300" : "text-slate-600"
                }`}
              >
                Das digitale Ökosystem für Events, Künstler &amp; Crews. Alle Beteiligten,
                Datenblätter und Abläufe an einem Ort.
              </p>
            </header>

            {/* Zielgruppen-Karten */}
            <div className="relative z-10 space-y-2.5 my-4">
              <div
                className={`p-3 ${
                  isDark
                    ? "rounded-xl bg-slate-900/90 border border-slate-800"
                    : "rounded-xl bg-slate-50 border border-slate-200 border-l-4 border-l-cyan-600"
                }`}
              >
                <p
                  className={`text-xs font-bold uppercase tracking-wider mb-0.5 ${
                    isDark ? "text-cyan-400" : "text-cyan-700"
                  }`}
                >
                  Künstler &amp; Bands
                </p>
                <p
                  className={`text-xs leading-snug ${
                    isDark ? "text-slate-300" : "text-slate-700"
                  }`}
                >
                  Stageplan, Tech-Rider &amp; Portfolio einmal anlegen und direkt mit
                  Veranstaltern teilen.
                </p>
              </div>

              <div
                className={`p-3 ${
                  isDark
                    ? "rounded-xl bg-slate-900/90 border border-slate-800"
                    : "rounded-xl bg-slate-50 border border-slate-200 border-l-4 border-l-fuchsia-600"
                }`}
              >
                <p
                  className={`text-xs font-bold uppercase tracking-wider mb-0.5 ${
                    isDark ? "text-fuchsia-400" : "text-fuchsia-700"
                  }`}
                >
                  Technik, Crew &amp; Dienstleister
                </p>
                <p
                  className={`text-xs leading-snug ${
                    isDark ? "text-slate-300" : "text-slate-700"
                  }`}
                >
                  Sichtbar werden, Skills zeigen und ohne Umwege in Event-Teams andocken.
                </p>
              </div>

              <div
                className={`p-3 ${
                  isDark
                    ? "rounded-xl bg-slate-900/90 border border-slate-800"
                    : "rounded-xl bg-slate-50 border border-slate-200 border-l-4 border-l-amber-500"
                }`}
              >
                <p
                  className={`text-xs font-bold uppercase tracking-wider mb-0.5 ${
                    isDark ? "text-amber-400" : "text-amber-700"
                  }`}
                >
                  Veranstalter &amp; Locations
                </p>
                <p
                  className={`text-xs leading-snug ${
                    isDark ? "text-slate-300" : "text-slate-700"
                  }`}
                >
                  Events strukturiert planen, Crews zusammenstellen und Rückfragen vor dem
                  Gig minimieren.
                </p>
              </div>
            </div>

            {/* Footer mit QR-Code */}
            <footer
              className={`relative z-10 flex items-center justify-between gap-4 pt-3 border-t ${
                isDark ? "border-slate-800" : "border-slate-200"
              }`}
            >
              <div>
                <p
                  className={`text-xs uppercase tracking-wider font-semibold mb-1 ${
                    isDark ? "text-cyan-400" : "text-cyan-700"
                  }`}
                >
                  Jetzt reinschauen &amp; testen
                </p>
                <p
                  className={`text-lg font-bold leading-tight ${
                    isDark ? "text-white" : "text-slate-900"
                  }`}
                >
                  gigsda.com
                </p>
                <p
                  className={`text-[11px] mt-1 ${
                    isDark ? "text-slate-400" : "text-slate-500"
                  }`}
                >
                  QR-Code scannen &amp; eigenes Profil anlegen.
                </p>
              </div>

              <div
                className={`p-2.5 bg-white rounded-xl shrink-0 ${
                  isDark ? "" : "border border-slate-300"
                }`}
              >
                <QRCode value={url} size={84} level="M" />
              </div>
            </footer>
          </>
        )}
      </section>

      {/* ================= SEITE 2: RÜCKSEITE ================= */}
      <section
        className={`flyer-sheet relative w-[148mm] h-[210mm] mx-auto overflow-hidden rounded-2xl shadow-2xl print:border-none flex flex-col justify-between ${
          isDark
            ? "bg-slate-950 text-white border border-slate-800 p-[12mm]"
            : isMag
            ? "bg-[#0b0c10] text-neutral-100 border border-neutral-800 p-[9mm]"
            : "bg-white text-slate-900 border border-slate-300 p-[12mm]"
        }`}
      >
        {isLight && (
          <div className="pointer-events-none absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-cyan-500 via-sky-500 to-fuchsia-600" />
        )}

        {isMag ? (
          <div className="flex flex-col justify-between h-full">
            <div>
              <div className="flex items-center justify-between text-[9px] font-mono uppercase tracking-[0.22em] text-neutral-400 border-b border-neutral-800 pb-2 mb-3">
                <span>WORKFLOW // SO FUNKTIONIERT’S</span>
                <span className="text-amber-400">PAGE 02</span>
              </div>

              <div className="flex gap-3 items-stretch">
                <div className="w-7 bg-[#14161d] border border-neutral-800 flex items-center justify-center shrink-0">
                  <span
                    className="text-[9px] font-black tracking-[0.28em] uppercase text-cyan-400"
                    style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
                  >
                    SYSTEM
                  </span>
                </div>

                <div className="flex-1">
                  <h2 className="text-[20px] font-black uppercase leading-tight tracking-tight text-white mb-1.5">
                    Schluss mit verstreuten PDFs &amp; Chatgruppen.
                  </h2>
                  <p className="text-[11px] text-neutral-300 leading-snug mb-3">
                    Ob Club-Gig, Kulturhaus-Abend oder Festival: Alle Infos rund um Bühne
                    und Ablauf an einem Ort.
                  </p>

                  <div className="space-y-2.5">
                    <div className="flex gap-2.5 items-start p-2 bg-[#12141b] border border-neutral-800">
                      <span className="w-5 h-5 bg-cyan-400/15 border border-cyan-400/40 text-cyan-300 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                        01
                      </span>
                      <div>
                        <h3 className="text-[11.5px] font-bold text-white">
                          Standard-Datenblatt anlegen
                        </h3>
                        <p className="text-[10.5px] text-neutral-300 leading-snug">
                          Digitales Portfolio für Band, Technik, Location, Catering oder
                          Service – immer aktuell.
                        </p>
                      </div>
                    </div>

                    <div className="flex gap-2.5 items-start p-2 bg-[#12141b] border border-neutral-800">
                      <span className="w-5 h-5 bg-fuchsia-400/15 border border-fuchsia-400/40 text-fuchsia-300 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                        02
                      </span>
                      <div>
                        <h3 className="text-[11.5px] font-bold text-white">
                          Crew &amp; Szene vernetzen
                        </h3>
                        <p className="text-[10.5px] text-neutral-300 leading-snug">
                          Mit Mitwirkenden aus der Region verbinden oder direkt für
                          Projekte angefragt werden.
                        </p>
                      </div>
                    </div>

                    <div className="flex gap-2.5 items-start p-2 bg-[#12141b] border border-neutral-800">
                      <span className="w-5 h-5 bg-amber-400/15 border border-amber-400/40 text-amber-300 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                        03
                      </span>
                      <div>
                        <h3 className="text-[11.5px] font-bold text-white">
                          Events auf dem Arbeitstisch planen
                        </h3>
                        <p className="text-[10.5px] text-neutral-300 leading-snug">
                          Alle Beteiligten und Unterlagen übersichtlich für ein Event
                          zusammenführen.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Logo-Block */}
              <div className="w-full flex items-center justify-center my-4 select-none pointer-events-none">
                <img
                  src="/logos/gigsda-logo-1.svg"
                  alt="Gigsda Portal Logo"
                  className="h-20 w-auto object-contain drop-shadow-[0_0_14px_rgba(6,182,212,0.25)]"
                  onError={(e) => {
                    e.target.onerror = null;
                    e.target.style.display = "none";
                    e.target.parentNode.insertAdjacentHTML(
                      "beforeend",
                      `
                      <div class="h-12 w-12 bg-gradient-to-tr from-cyan-500 to-pink-500 rounded-xl flex items-center justify-center font-sans font-black text-lg text-white">
                        G
                      </div>
                    `
                    );
                  }}
                />
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="p-3 bg-[#12141b] border border-neutral-800 border-l-2 border-l-amber-400">
                <p className="text-[10px] font-black text-amber-400 uppercase tracking-wider mb-0.5">
                  Mitgestalten in der Startphase
                </p>
                <p className="text-[10.5px] text-neutral-300 leading-snug">
                  gigsda entsteht direkt aus der Praxis für die Live- und Kulturszene.
                  Leg dein Profil an, probier es aus und gib gerne Feedback!
                </p>
              </div>

              <footer className="flex items-center justify-between text-[10px] font-mono text-neutral-400 pt-2 border-t border-neutral-800">
                <span>
                  WEB: <strong className="text-white">https://gigsda.com</strong>
                </span>
                <span>
                  KONTAKT: <strong className="text-white">{contact}</strong>
                </span>
              </footer>
            </div>
          </div>
        ) : (
          <>
            <div>
              <div className="flex items-center justify-between mb-6">
                <span
                  className={`text-sm font-bold tracking-wider ${
                    isDark ? "text-cyan-400" : "text-cyan-700"
                  }`}
                >
                  SO FUNKTIONIERT’S
                </span>
                <span
                  className={`text-xs ${
                    isDark ? "text-slate-400" : "text-slate-500"
                  }`}
                >
                  gigsda.com
                </span>
              </div>

              <h2
                className={`text-2xl font-extrabold leading-snug mb-3 ${
                  isDark ? "text-white" : "text-slate-900"
                }`}
              >
                Schluss mit verstreuten PDFs und endlosen Chatgruppen.
              </h2>
              <p
                className={`text-xs leading-relaxed mb-6 ${
                  isDark ? "text-slate-300" : "text-slate-600"
                }`}
              >
                Egal ob Club-Gig, Kulturhaus-Abend oder Festival: gigsda bringt alle
                Informationen zusammen, die vor und hinter der Bühne wirklich zählen.
              </p>

              <div className="space-y-4">
                <div className="flex gap-3 items-start">
                  <span
                    className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 border ${
                      isDark
                        ? "bg-cyan-400/20 border-cyan-400/50 text-cyan-300"
                        : "bg-cyan-50 border-cyan-600/40 text-cyan-800"
                    }`}
                  >
                    1
                  </span>
                  <div>
                    <h3
                      className={`text-sm font-bold ${
                        isDark ? "text-white" : "text-slate-900"
                      }`}
                    >
                      Standard-Datenblatt anlegen
                    </h3>
                    <p
                      className={`text-xs leading-relaxed ${
                        isDark ? "text-slate-300" : "text-slate-600"
                      }`}
                    >
                      Dein digitales Portfolio für Band, Technik, Location, Catering oder
                      Service – immer aktuell.
                    </p>
                  </div>
                </div>

                <div className="flex gap-3 items-start">
                  <span
                    className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 border ${
                      isDark
                        ? "bg-fuchsia-400/20 border-fuchsia-400/50 text-fuchsia-300"
                        : "bg-fuchsia-50 border-fuchsia-600/40 text-fuchsia-800"
                    }`}
                  >
                    2
                  </span>
                  <div>
                    <h3
                      className={`text-sm font-bold ${
                        isDark ? "text-white" : "text-slate-900"
                      }`}
                    >
                      Crew &amp; Szene vernetzen
                    </h3>
                    <p
                      className={`text-xs leading-relaxed ${
                        isDark ? "text-slate-300" : "text-slate-600"
                      }`}
                    >
                      Mit Mitwirkenden aus der Region verbinden oder direkt für kommende
                      Projekte angefragt werden.
                    </p>
                  </div>
                </div>

                <div className="flex gap-3 items-start">
                  <span
                    className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 border ${
                      isDark
                        ? "bg-amber-400/20 border-amber-400/50 text-amber-300"
                        : "bg-amber-50 border-amber-600/40 text-amber-800"
                    }`}
                  >
                    3
                  </span>
                  <div>
                    <h3
                      className={`text-sm font-bold ${
                        isDark ? "text-white" : "text-slate-900"
                      }`}
                    >
                      Events auf dem Arbeitstisch planen
                    </h3>
                    <p
                      className={`text-xs leading-relaxed ${
                        isDark ? "text-slate-300" : "text-slate-600"
                      }`}
                    >
                      Alle Beteiligten und Unterlagen übersichtlich für ein Event
                      zusammenführen.
                    </p>
                  </div>
                </div>

                {/* ZENTRIERTES LOGO */}
                <div
                  className="w-full flex flex-col items-center justify-center my-8 font-mono select-none pointer-events-none"
                  style={{
                    marginBottom: "1.5rem",
                    marginTop: "1.5rem",
                  }}
                >
                  <div className="relative flex items-center justify-center">
                    {isDark && (
                      <span className="animate-ping absolute inline-flex h-20 w-20 md:h-24 md:w-24 rounded-full bg-cyan-500/10 border border-cyan-500/20 opacity-40"></span>
                    )}
                    <img
                      src="/logos/gigsda-logo-1.svg"
                      alt="Gigsda Portal Logo"
                      className={`h-24 w-auto object-contain relative z-10 ${
                        isDark ? "drop-shadow-[0_0_15px_rgba(6,182,212,0.25)]" : ""
                      }`}
                      onError={(e) => {
                        e.target.onerror = null;
                        e.target.style.display = "none";
                        e.target.parentNode.insertAdjacentHTML(
                          "beforeend",
                          `
                          <div class="h-14 w-14 bg-gradient-to-tr from-cyan-500 to-pink-500 rounded-2xl flex items-center justify-center font-sans font-black text-xl text-white">
                            G
                          </div>
                        `
                        );
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Callout & Kontakt */}
            <div className="space-y-4">
              <div
                className={`p-4 ${
                  isDark
                    ? "rounded-xl bg-gradient-to-br from-slate-900 to-slate-900/60 border border-cyan-500/30"
                    : "rounded-xl bg-slate-50 border border-cyan-600/30"
                }`}
              >
                <p
                  className={`text-xs font-bold uppercase tracking-wider mb-1 ${
                    isDark ? "text-cyan-300" : "text-cyan-800"
                  }`}
                >
                  Mitgestalten in der Startphase
                </p>
                <p
                  className={`text-xs leading-relaxed ${
                    isDark ? "text-slate-300" : "text-slate-700"
                  }`}
                >
                  gigsda entsteht direkt aus der Praxis für die Live- und Kulturszene.
                  Leg dein Profil an, probier es aus und gib gerne Feedback!
                </p>
              </div>

              <footer
                className={`flex items-center justify-between text-xs pt-3 border-t ${
                  isDark
                    ? "text-slate-400 border-slate-800"
                    : "text-slate-600 border-slate-200"
                }`}
              >
                <span>
                  Web:{" "}
                  <strong className={isDark ? "text-white" : "text-slate-900"}>
                    https://gigsda.com
                  </strong>
                </span>
                <span>
                  Kontakt:{" "}
                  <strong className={isDark ? "text-white" : "text-slate-900"}>
                    {contact}
                  </strong>
                </span>
              </footer>
            </div>
          </>
        )}
      </section>
    </div>
  );
}