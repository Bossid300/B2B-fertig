import { useEffect } from "react";
import QRCode from "react-qr-code";

export default function FlyerPrintPage({
  url = "https://gigsda.com",
  contact = "support@gigsda.com",
  autoPrint = false,
}) {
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

  return (
    <div className="flyer-print-document min-h-screen bg-slate-100 text-slate-900 py-8 px-4 print:bg-white print:p-0">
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
            background: #ffffff !important;
          }
          .flyer-print-document {
            min-height: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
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
      <div className="no-print max-w-[148mm] mx-auto mb-6 flex items-center justify-between gap-4 bg-white border border-slate-300 rounded-xl p-4 shadow-sm">
        <div>
          <p className="text-sm font-semibold text-slate-900">GIGSDA Info-Flyer (A5)</p>
          <p className="text-xs text-slate-500">
            Tipp im Druckdialog: Hintergrundgrafiken aktivieren (oder 2 Seiten pro A4-Blatt).
          </p>
        </div>
        <button
          onClick={() => window.print()}
          className="px-4 py-2 rounded-lg font-semibold text-sm text-white bg-gradient-to-r from-cyan-600 to-fuchsia-600 hover:opacity-90 transition cursor-pointer shrink-0"
        >
          Jetzt drucken / PDF
        </button>
      </div>

      {/* ================= SEITE 1: VORDERSEITE ================= */}
      <section className="flyer-sheet relative w-[148mm] h-[210mm] mx-auto mb-8 bg-white text-slate-900 overflow-hidden rounded-2xl shadow-xl border border-slate-300 print:border-none flex flex-col justify-between p-[12mm]">
        {/* Dekorative Akzent-Glows & obere Farblinie */}
        <div className="pointer-events-none absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-cyan-500 via-sky-500 to-fuchsia-600" />
        <div className="pointer-events-none absolute -top-20 -right-20 w-64 h-64 rounded-full bg-fuchsia-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-20 w-64 h-64 rounded-full bg-cyan-400/10 blur-3xl" />

        {/* Header */}
        <header className="relative z-10">
          <div className="flex items-center justify-between mb-6">
            <span className="text-2xl font-extrabold tracking-wider bg-gradient-to-r from-cyan-600 via-sky-600 to-fuchsia-600 bg-clip-text text-transparent">
              GIGSDA.COM
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-widest px-2.5 py-1 rounded-full border border-cyan-600/30 bg-cyan-50 text-cyan-800">
              Aus der Region • Für die Szene
            </span>
          </div>

          <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-slate-900 mb-3">
            Weniger Zettelwirtschaft.{" "}
            <span className="bg-gradient-to-r from-cyan-600 to-fuchsia-600 bg-clip-text text-transparent">
              Mehr Bühne.
            </span>
          </h1>

          <p className="text-sm text-slate-600 leading-relaxed">
            Das digitale Ökosystem für Events, Künstler &amp; Crews. Alle Beteiligten,
            Datenblätter und Abläufe an einem Ort.
          </p>
        </header>

        {/* Zielgruppen-Karten */}
        <div className="relative z-10 space-y-2.5 my-4">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 border-l-4 border-l-cyan-600">
            <p className="text-xs font-bold uppercase tracking-wider text-cyan-700 mb-0.5">
              Künstler &amp; Bands
            </p>
            <p className="text-xs text-slate-700 leading-snug">
              Stageplan, Tech-Rider &amp; Portfolio einmal anlegen und direkt mit
              Veranstaltern teilen.
            </p>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 border-l-4 border-l-fuchsia-600">
            <p className="text-xs font-bold uppercase tracking-wider text-fuchsia-700 mb-0.5">
              Technik, Crew &amp; Dienstleister
            </p>
            <p className="text-xs text-slate-700 leading-snug">
              Sichtbar werden, Skills zeigen und ohne Umwege in Event-Teams andocken.
            </p>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 border-l-4 border-l-amber-500">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-700 mb-0.5">
              Veranstalter &amp; Locations
            </p>
            <p className="text-xs text-slate-700 leading-snug">
              Events strukturiert planen, Crews zusammenstellen und Rückfragen vor dem
              Gig minimieren.
            </p>
          </div>
        </div>

        {/* Footer mit QR-Code */}
        <footer className="relative z-10 flex items-center justify-between gap-4 pt-3 border-t border-slate-200">
          <div>
            <p className="text-xs uppercase tracking-wider text-cyan-700 font-semibold mb-1">
              Jetzt reinschauen &amp; testen
            </p>
            <p className="text-lg font-bold text-slate-900 leading-tight">gigsda.com</p>
            <p className="text-[11px] text-slate-500 mt-1">
              QR-Code scannen &amp; eigenes Profil anlegen.
            </p>
          </div>

          <div className="p-2.5 bg-white border border-slate-200 rounded-xl shrink-0">
            <QRCode value={url} size={84} level="M" />
          </div>
        </footer>
      </section>

      {/* ================= SEITE 2: RÜCKSEITE ================= */}
      <section className="flyer-sheet relative w-[148mm] h-[210mm] mx-auto bg-white text-slate-900 overflow-hidden rounded-2xl shadow-xl border border-slate-300 print:border-none flex flex-col justify-between p-[12mm]">
        <div className="pointer-events-none absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-cyan-500 via-sky-500 to-fuchsia-600" />

        <div>
          <div className="flex items-center justify-between mb-6">
            <span className="text-sm font-bold tracking-wider text-cyan-700">
              SO FUNKTIONIERT’S
            </span>
            <span className="text-xs text-slate-500">gigsda.com</span>
          </div>

          <h2 className="text-2xl font-extrabold leading-snug text-slate-900 mb-3">
            Schluss mit verstreuten PDFs und endlosen Chatgruppen.
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed mb-6">
            Egal ob Club-Gig, Kulturhaus-Abend oder Festival: gigsda bringt alle
            Informationen zusammen, die vor und hinter der Bühne wirklich zählen.
          </p>

          <div className="space-y-4">
            <div className="flex gap-3 items-start">
              <span className="w-6 h-6 rounded-full bg-cyan-50 border border-cyan-600/40 text-cyan-800 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Standard-Datenblatt anlegen</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Dein digitales Portfolio für Band, Technik, Location, Catering oder
                  Service – immer aktuell.
                </p>
              </div>
            </div>

            <div className="flex gap-3 items-start">
              <span className="w-6 h-6 rounded-full bg-fuchsia-50 border border-fuchsia-600/40 text-fuchsia-800 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Crew &amp; Szene vernetzen</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Mit Mitwirkenden aus der Region verbinden oder direkt für kommende
                  Projekte angefragt werden.
                </p>
              </div>
            </div>

            <div className="flex gap-3 items-start">
              <span className="w-6 h-6 rounded-full bg-amber-50 border border-amber-600/40 text-amber-800 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                3
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Events auf dem Arbeitstisch planen</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Alle Beteiligten und Unterlagen übersichtlich für ein Event
                  zusammenführen.
                </p>
              </div>
            </div>

            {/* ZENTRIERTES LOGO */}
            <div
              className="w-full flex flex-col items-center justify-center my-8 font-mono select-none pointer-events-none"
              style={{
                marginBottom: "1.75rem",
                marginTop: "1.75rem",
              }}
            >
              <div className="relative flex items-center justify-center">
                <img
                  src="/logos/gigsda-logo-1.svg"
                  alt="Gigsda Portal Logo"
                  className="h-24 md:h-28 w-auto object-contain relative z-10"
                  onError={(e) => {
                    e.target.onerror = null;
                    e.target.style.display = "none";
                    e.target.parentNode.insertAdjacentHTML(
                      "beforeend",
                      `
                      <div class="h-14 w-14 bg-gradient-to-tr from-cyan-600 to-fuchsia-600 rounded-2xl flex items-center justify-center font-sans font-black text-xl text-white">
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
          <div className="p-4 rounded-xl bg-slate-50 border border-cyan-600/30">
            <p className="text-xs font-bold text-cyan-800 uppercase tracking-wider mb-1">
              Mitgestalten in der Startphase
            </p>
            <p className="text-xs text-slate-700 leading-relaxed">
              gigsda entsteht direkt aus der Praxis für die Live- und Kulturszene.
              Leg dein Profil an, probier es aus und gib gerne Feedback!
            </p>
          </div>

          <footer className="flex items-center justify-between text-xs text-slate-600 pt-3 border-t border-slate-200">
            <span>
              Web: <strong className="text-slate-900">https://gigsda.com</strong>
            </span>
            <span>
              Kontakt: <strong className="text-slate-900">{contact}</strong>
            </span>
          </footer>
        </div>
      </section>
    </div>
  );
}