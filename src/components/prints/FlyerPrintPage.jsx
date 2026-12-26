import { useEffect, useState } from "react";
import QRCode from "react-qr-code";
import ShareButton from "../ShareButton";

// Bilder: public/images/flyer-stage-1.jpg + flyer-stage-2.jpg
const AUDIENCE=[
 {n:"01",c:"text-cyan-400 border-l-cyan-400",t:"Künstler & Bands",d:"Stageplan, Tech-Rider & Portfolio einmal anlegen und direkt teilen."},
 {n:"02",c:"text-fuchsia-400 border-l-fuchsia-400",t:"Technik, Crew & Service",d:"Skills zeigen, sichtbar werden und direkt in Event-Teams andocken."},
 {n:"03",c:"text-amber-400 border-l-amber-400",t:"Veranstalter & Locations",d:"Events planen, Crews zusammenstellen und Rückfragen minimieren."}];
const STEPS=[
 {n:"01",c:"text-cyan-300 border-cyan-400/40 bg-cyan-400/15",t:"Standard-Datenblatt anlegen",d:"Digitales Portfolio für Band, Technik, Location, Catering oder Service – immer aktuell."},
 {n:"02",c:"text-fuchsia-300 border-fuchsia-400/40 bg-fuchsia-400/15",t:"Crew & Szene vernetzen",d:"Mit Mitwirkenden aus der Region verbinden oder direkt für Projekte angefragt werden."},
 {n:"03",c:"text-amber-300 border-amber-400/40 bg-amber-400/15",t:"Events auf dem Arbeitstisch planen",d:"Alle Beteiligten und Unterlagen übersichtlich für ein Event zusammenführen."}];

export default function FlyerPrintPage({url="https://gigsda.com",contact="support@gigsda.com",defaultTemplate="dark",autoPrint=false,onBack}){
 const [template,setTemplate]=useState(defaultTemplate);
 const light=template==="light";
 useEffect(()=>{ if(autoPrint) document.fonts?.ready.then(()=>window.print()); },[autoPrint]);
 const sheet=`flyer-sheet relative w-[148mm] h-[210mm] mx-auto mb-8 overflow-hidden shadow-2xl flex flex-col p-[10mm] font-sans antialiased ${light?"bg-white text-slate-900":"bg-[#0b0c10] text-neutral-100"}`;
 const card=light?"bg-slate-50 border-slate-200":"bg-[#12141b] border-neutral-800";
 const muted=light?"text-slate-600":"text-neutral-300";
 const Photo=({src,label})=>(
  <div className="relative flex-1 min-h-[48mm] my-3 overflow-hidden border border-neutral-800">
   <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover"/>
   <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent"/>
   <p className="absolute bottom-2.5 left-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-white">{label}</p>
  </div>);
 return(
 <div className={`flyer-print-document min-h-screen py-8 px-4 font-sans print:p-0 ${light?"bg-slate-100":"bg-neutral-950"}`}>
  <style>{`@media print{@page{size:A5 portrait;margin:0}body{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}.flyer-print-document{min-height:0!important;margin:0!important;padding:0!important}.no-print{display:none!important}.flyer-sheet{width:148mm!important;height:210mm!important;margin:0!important;box-shadow:none!important;break-after:page}.flyer-sheet:last-child{break-after:auto}.flyer-print-document .flyer-sheet header{display:block!important}.flyer-print-document .flyer-sheet footer{display:flex!important}.flyer-accent{-webkit-text-fill-color:${light?"#0e7490":"#22d3ee"}!important}}`}</style>

  <div className="no-print max-w-[148mm] mx-auto mb-6 flex flex-wrap gap-2 items-center justify-between bg-slate-900 border border-slate-800 rounded-xl p-3.5 text-white">
   <div><p className="text-sm font-semibold">GIGSDA Info-Flyer (A5)</p><p className="text-xs text-slate-400">Mit Hintergrundgrafiken drucken / als PDF speichern.</p></div>
   <div className="flex flex-wrap gap-1.5">{[["dark","Dunkel · Druck"],["light","Hell · Druck"]].map(([id,label])=>(
    <button key={id} onClick={()=>setTemplate(id)} className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${template===id?"bg-cyan-400 text-slate-950 border-cyan-400":"bg-slate-800 border-slate-700"}`}>{label}</button>))}
    <button onClick={()=>window.print()} className="px-3.5 py-1.5 rounded-lg font-semibold text-xs text-slate-950 bg-gradient-to-r from-cyan-400 to-fuchsia-500">Jetzt drucken / PDF</button>
    <ShareButton path="/flyer" title="GIGSDA Info-Flyer" className="px-3 py-1.5 rounded-lg text-xs font-semibold border bg-slate-800 border-slate-700"/>
    <button type="button" onClick={onBack} className="px-3 py-1.5 rounded-lg text-xs font-semibold border bg-slate-800 border-slate-700 hover:bg-slate-700 cursor-pointer">Zurück</button>
   </div>
  </div>

  {/* SEITE 1 */}
  <section className={sheet}>
   <header className="border-b border-neutral-800 pb-3">
    <div className="flex justify-between text-[9px] font-mono uppercase tracking-[0.22em] text-neutral-400 mb-2"><span>GIGSDA.COM // ÖKOSYSTEM</span><span className="text-amber-400">PAGE 01</span></div>
    <p className="text-[10px] font-semibold uppercase tracking-widest text-cyan-400 mb-1">Live • Crew • Events • Region</p>
    <h1 className="text-[30px] font-black uppercase leading-[1.05] tracking-tight">Weniger Zettelwirtschaft. <span className="flyer-accent bg-gradient-to-r from-cyan-400 to-pink-500 bg-clip-text text-transparent">Mehr Bühne.</span></h1>
    <p className={`text-[12px] font-medium leading-snug tracking-wide mt-2 ${muted}`}>Das digitale Ökosystem für Events, Künstler & Crews – Datenblätter, Teams und Abläufe sauber gebündelt.</p>
   </header>
   <div className="space-y-2 mt-3">{AUDIENCE.map(a=>(
    <div key={a.n} className={`p-3 border border-l-2 ${card} ${a.c}`}>
     <p className={`text-[11px] font-black uppercase tracking-wider ${a.c.split(" ")[0]}`}>{a.n} / {a.t}</p>
     <p className={`text-[11.5px] leading-snug mt-0.5 ${muted}`}>{a.d}</p></div>))}
   </div>
   <Photo src="/images/flyer-stage-1.jpg" label="Aus der Praxis für Bühnen, Clubs, Technik & Kultur"/>
   <footer className="flex items-center justify-between gap-3 pt-3 border-t border-neutral-800">
    <div><p className="text-[10px] uppercase tracking-[0.18em] text-amber-400 font-bold">Startphase • Jetzt testen</p>
     <p className="text-xl font-extrabold">gigsda.com</p>
     <p className={`text-[11px] ${muted}`}>QR-Code scannen & eigenes Profil anlegen.</p></div>
    <div className="p-2 bg-white shrink-0"><QRCode value={url} size={96} level="M"/></div>
   </footer>
  </section>

  {/* SEITE 2 */}
  <section className={sheet}>
   <div className="flex justify-between text-[9px] font-mono uppercase tracking-[0.22em] text-neutral-400 border-b border-neutral-800 pb-2 mb-3"><span>WORKFLOW // SO FUNKTIONIERT’S</span><span className="text-amber-400">PAGE 02</span></div>
   <h2 className="text-[24px] font-black uppercase leading-tight tracking-tight">Schluss mit verstreuten PDFs & Chatgruppen.</h2>
   <p className={`text-[12px] leading-snug mt-2 mb-3 ${muted}`}>Ob Club-Gig, Kulturhaus-Abend oder Festival: Alle Infos rund um Bühne und Ablauf an einem Ort.</p>
   <div className="space-y-2">{STEPS.map(s=>(
    <div key={s.n} className={`flex gap-3 p-3 border ${card}`}>
     <span className={`w-6 h-6 border text-[10px] font-bold flex items-center justify-center shrink-0 ${s.c}`}>{s.n}</span>
     <div><h3 className="text-[12.5px] font-bold tracking-wide">{s.t}</h3><p className={`text-[11.5px] leading-snug ${muted}`}>{s.d}</p></div></div>))}
   </div>
   <Photo src="/images/flyer-stage-2.jpg" label="Von Planung bis zur Bühne – alles an einem Ort"/>
   <div className="flex items-center gap-4 mb-3">
    <img src="/logos/gigsda-logo-1.svg" alt="Gigsda" className="h-14 w-auto object-contain" onError={e=>e.currentTarget.style.display="none"}/>
    <div className={`flex-1 p-3 border border-l-2 border-l-amber-400 ${card}`}>
     <p className="text-[11px] font-bold text-amber-400 uppercase tracking-wider">Mitgestalten in der Startphase</p>
     <p className={`text-[11.5px] leading-snug ${muted}`}>gigsda entsteht direkt aus der Praxis für die Live- und Kulturszene. Leg dein Profil an, probier es aus und gib gerne Feedback!</p></div>
   </div>
   <footer className="flex justify-between text-[11px] pt-2 border-t border-neutral-800">
    <span>Web: <strong>https://gigsda.com</strong></span><span>Kontakt: <strong>{contact}</strong></span>
   </footer>
  </section>
 </div>);
}
