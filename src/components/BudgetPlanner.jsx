import React, { useState, useEffect } from 'react';
import {
  Wallet,
  Plus,
  Trash2,
  FolderOpen,
  Save,
  ArrowLeft,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  FileText
} from 'lucide-react';
import { saveBudgetPlan, getBudgetPlans, deleteBudgetPlan } from '../services/apiService';

const DEFAULT_COSTS = {
  location: '',
  technology: '',
  artists: '',
  crew: '',
  security: '',
  catering: '',
  logistics: '',
  marketing: '',
  other: ''
};

const COST_LABELS = {
  location: { label: 'Location', emoji: '🏢' },
  technology: { label: 'Technik', emoji: '🎛️' },
  artists: { label: 'Künstler', emoji: '🎤' },
  crew: { label: 'Crew', emoji: '👷' },
  security: { label: 'Security', emoji: '🛡️' },
  catering: { label: 'Catering', emoji: '🍔' },
  logistics: { label: 'Logistik', emoji: '🚚' },
  marketing: { label: 'Marketing', emoji: '📢' },
  other: { label: 'Sonstiges', emoji: '📦' }
};

export default function BudgetPlanner({ currentProfileId, setView }) {
  const [editingPlanId, setEditingPlanId] = useState(null);
  const [planTitle, setPlanTitle] = useState('');
  const [capital, setCapital] = useState('');
  const [tickets, setTickets] = useState('');
  const [ticketPrice, setTicketPrice] = useState('');
  const [sponsors, setSponsors] = useState('');
  const [otherIncome, setOtherIncome] = useState('');
  const [costs, setCosts] = useState(DEFAULT_COSTS);
  const [customCosts, setCustomCosts] = useState([]);
  const [notes, setNotes] = useState('');
  const [savedPlans, setSavedPlans] = useState([]);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    loadPlans();
  }, [currentProfileId]);

  async function loadPlans() {
    if (!currentProfileId) return;
    const result = await getBudgetPlans(currentProfileId);
    if (result?.success) {
      setSavedPlans(result.plans || []);
    }
  }

  function addCustomCost() {
    setCustomCosts((prev) => [
      ...prev,
      { id: Date.now(), name: '', amount: '' }
    ]);
  }

  function resetForm() {
    setEditingPlanId(null);
    setPlanTitle('');
    setCapital('');
    setTickets('');
    setTicketPrice('');
    setSponsors('');
    setOtherIncome('');
    setCosts(DEFAULT_COSTS);
    setCustomCosts([]);
    setNotes('');
  }

  // Berechnungen
  const numCapital = Number(capital || 0);
  const numTickets = Number(tickets || 0);
  const numTicketPrice = Number(ticketPrice || 0);
  const numSponsors = Number(sponsors || 0);
  const numOtherIncome = Number(otherIncome || 0);

  const availableFunds = numCapital + numSponsors + numOtherIncome;
  const ticketRevenue = numTickets * numTicketPrice;
  const totalIncome = availableFunds + ticketRevenue;

  const customCostsTotal = customCosts.reduce(
    (sum, item) => sum + Number(item.amount || 0),
    0
  );

  const standardCostsTotal = Object.values(costs).reduce(
    (sum, value) => sum + Number(value || 0),
    0
  );

  const totalCosts = standardCostsTotal + customCostsTotal;
  const eventResult = ticketRevenue - totalCosts;
  const buffer = numCapital - totalCosts;
  const reserve = totalIncome - totalCosts;

  const breakEvenVisitors =
    numTicketPrice > 0 ? Math.ceil(totalCosts / numTicketPrice) : 0;

  const visitorRatio =
    breakEvenVisitors > 0 ? numTickets / breakEvenVisitors : 0;

  const visitorDifference = numTickets - breakEvenVisitors;
  const breakEvenProgress =
    breakEvenVisitors > 0
      ? Math.min(100, Math.round((numTickets / breakEvenVisitors) * 100))
      : 0;

  let ratingLabel = 'Hohes Risiko';
  let ratingStyle = 'text-rose-400 bg-rose-500/10 border-rose-500/25';
  if (visitorRatio >= 2) {
    ratingLabel = 'Sehr realistisch';
    ratingStyle = 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25';
  } else if (visitorRatio >= 1) {
    ratingLabel = 'Knapp kalkuliert';
    ratingStyle = 'text-amber-400 bg-amber-500/10 border-amber-500/25';
  }

  function openPlan(plan) {
    let data = {};
    try {
      data = plan.plan_json ? JSON.parse(plan.plan_json) : plan;
    } catch {
      data = plan;
    }

    setEditingPlanId(plan.id);
    setPlanTitle(plan.title || '');
    setCapital(data.capital ?? '');
    setTickets(data.tickets ?? '');
    setTicketPrice(data.ticketPrice ?? '');
    setSponsors(data.sponsors ?? '');
    setOtherIncome(data.otherIncome ?? '');
    setCosts({ ...DEFAULT_COSTS, ...(data.costs || {}) });
    setCustomCosts(data.customCosts || []);
    setNotes(data.notes || '');
  }

  async function removePlan(id) {
    const result = await deleteBudgetPlan(id);
    if (result?.success) {
      if (editingPlanId === id) {
        resetForm();
      }
      await loadPlans();
    }
  }

  async function savePlan() {
    if (!planTitle.trim()) {
      alert('Bitte zuerst einen Planungsnamen eingeben.');
      return;
    }

    setIsSaving(true);
    try {
      const budgetPlan = {
        id: editingPlanId || Date.now(),
        title: planTitle.trim(),
        ownerId: currentProfileId,
        capital: numCapital,
        tickets: numTickets,
        ticketPrice: numTicketPrice,
        sponsors: numSponsors,
        otherIncome: numOtherIncome,
        costs,
        customCosts,
        notes,
        totalCosts,
        reserve,
        breakEvenVisitors,
        createdAt: editingPlanId ? undefined : Date.now(),
        updatedAt: Date.now()
      };

      const result = await saveBudgetPlan(budgetPlan);
      if (result?.success) {
        setEditingPlanId(budgetPlan.id);
        await loadPlans();
        alert('Budgetplanung gespeichert');
      }
    } finally {
      setIsSaving(false);
    }
  }

  const formatEuro = (val) =>
    `${Number(val || 0).toLocaleString('de-DE', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    })} €`;

  return (
    <div className="w-full space-y-6 text-slate-200">
      {/* TOP HEADER */}
      <div className="bg-[#0b111e] border border-slate-800/80 rounded-2xl p-4 lg:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono text-cyan-400 uppercase tracking-widest">
                // Kalkulation & Risiko
              </span>
              {editingPlanId && (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  Bearbeitungsmodus
                </span>
              )}
            </div>
            <h1 className="text-xl font-bold text-white tracking-tight">
              Budget Planner
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 flex-1 lg:max-w-xl lg:justify-end">
          <div className="relative flex-1 min-w-[210px]">
            <FileText className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={planTitle}
              onChange={(e) => setPlanTitle(e.target.value)}
              placeholder="Planungsname, z.B. Clubshow Braunau 2027"
              className="w-full bg-slate-900/90 border border-slate-800 focus:border-cyan-400 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none"
            />
          </div>

          {editingPlanId && (
            <button
              type="button"
              onClick={resetForm}
              className="bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 px-3 py-2 rounded-xl text-xs font-semibold transition-colors"
            >
              Neu
            </button>
          )}

          <button
            type="button"
            onClick={() => setView('projects')}
            className="flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-slate-200 hover:text-white px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-cyan-400" />
            Zurück
          </button>
        </div>
      </div>

      {/* HAUPTGRID: EINGABEN LINKS / AUSWERTUNG RECHTS */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LINKE SPALTE: FINANZIERUNG & KOSTEN (7 Spalten) */}
        <div className="xl:col-span-7 space-y-6">
          {/* FINANZIERUNG */}
          <div className="bg-[#080d17] border border-slate-800/80 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800/70 pb-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-cyan-400">
                Finanzierung & Ticketkalkulation
              </h2>
              <span className="text-xs font-mono text-slate-400">
                Gesamteinnahmen: <strong className="text-white">{formatEuro(totalIncome)}</strong>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="bg-slate-900/50 border border-slate-800/80 rounded-xl p-3">
                <label className="block text-xs text-slate-400 mb-1.5">
                  💰 Verfügbares Kapital
                </label>
                <div className="relative">
                  <input
                    type="number"
                    value={capital}
                    onChange={(e) => setCapital(e.target.value)}
                    placeholder="0"
                    className="w-full bg-slate-950 border border-slate-800 focus:border-cyan-400 rounded-lg pl-3 pr-8 py-2 text-xs font-mono text-right text-white focus:outline-none no-spinner"
                  />
                  <span className="text-xs text-slate-500 absolute right-3 top-1/2 -translate-y-1/2">
                    €
                  </span>
                </div>
              </div>

              <div className="bg-slate-900/50 border border-slate-800/80 rounded-xl p-3">
                <label className="block text-xs text-slate-400 mb-1.5">
                  🤝 Sponsoren
                </label>
                <div className="relative">
                  <input
                    type="number"
                    value={sponsors}
                    onChange={(e) => setSponsors(e.target.value)}
                    placeholder="0"
                    className="w-full bg-slate-950 border border-slate-800 focus:border-cyan-400 rounded-lg pl-3 pr-8 py-2 text-xs font-mono text-right text-white focus:outline-none no-spinner"
                  />
                  <span className="text-xs text-slate-500 absolute right-3 top-1/2 -translate-y-1/2">
                    €
                  </span>
                </div>
              </div>

              <div className="bg-slate-900/50 border border-slate-800/80 rounded-xl p-3">
                <label className="block text-xs text-slate-400 mb-1.5">
                  🎟 Erwartete Besucher
                </label>
                <input
                  type="number"
                  value={tickets}
                  onChange={(e) => setTickets(e.target.value)}
                  placeholder="0"
                  className="w-full bg-slate-950 border border-slate-800 focus:border-cyan-400 rounded-lg px-3 py-2 text-xs font-mono text-right text-white focus:outline-none no-spinner"
                />
              </div>

              <div className="bg-slate-900/50 border border-slate-800/80 rounded-xl p-3">
                <label className="block text-xs text-slate-400 mb-1.5">
                  🎫 Ticketpreis
                </label>
                <div className="relative">
                  <input
                    type="number"
                    value={ticketPrice}
                    onChange={(e) => setTicketPrice(e.target.value)}
                    placeholder="0"
                    className="w-full bg-slate-950 border border-slate-800 focus:border-cyan-400 rounded-lg pl-3 pr-8 py-2 text-xs font-mono text-right text-white focus:outline-none no-spinner"
                  />
                  <span className="text-xs text-slate-500 absolute right-3 top-1/2 -translate-y-1/2">
                    €
                  </span>
                </div>
              </div>

              <div className="bg-slate-900/50 border border-slate-800/80 rounded-xl p-3 sm:col-span-2">
                <label className="block text-xs text-slate-400 mb-1.5">
                  💵 Sonstige Einnahmen (Bar, Merch, etc.)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    value={otherIncome}
                    onChange={(e) => setOtherIncome(e.target.value)}
                    placeholder="0"
                    className="w-full bg-slate-950 border border-slate-800 focus:border-cyan-400 rounded-lg pl-3 pr-8 py-2 text-xs font-mono text-right text-white focus:outline-none no-spinner"
                  />
                  <span className="text-xs text-slate-500 absolute right-3 top-1/2 -translate-y-1/2">
                    €
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* STANDARDKOSTEN & EIGENE POSITIONEN */}
          <div className="bg-[#080d17] border border-slate-800/80 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800/70 pb-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-cyan-400">
                Kostenpositionen
              </h2>
              <span className="text-xs font-mono text-slate-400">
                Gesamtkosten: <strong className="text-rose-300">{formatEuro(totalCosts)}</strong>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {Object.keys(DEFAULT_COSTS).map((key) => {
                const item = COST_LABELS[key];
                return (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-3 bg-slate-900/40 border border-slate-800/70 rounded-xl px-3 py-2"
                  >
                    <label className="text-xs text-slate-300 flex items-center gap-2 truncate">
                      <span>{item.emoji}</span>
                      <span className="truncate">{item.label}</span>
                    </label>
                    <div className="relative w-28 shrink-0">
                      <input
                        type="number"
                        value={costs[key]}
                        onChange={(e) =>
                          setCosts({ ...costs, [key]: e.target.value })
                        }
                        placeholder="0"
                        className="w-full bg-slate-950 border border-slate-800 focus:border-cyan-400 rounded-lg pl-2.5 pr-6 py-1.5 text-xs font-mono text-right text-white focus:outline-none no-spinner"
                      />
                      <span className="text-[11px] text-slate-500 absolute right-2 top-1/2 -translate-y-1/2">
                        €
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* INDIVIDUELLE KOSTEN */}
            <div className="pt-3 border-t border-slate-800/70 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-300">
                  Eigene Kostenpositionen ({customCosts.length})
                </span>
                <button
                  type="button"
                  onClick={addCustomCost}
                  className="flex items-center gap-1.5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs px-3.5 py-2 rounded-xl transition-all active:scale-95"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Position hinzufügen
                </button>
              </div>

              {customCosts.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-2.5 bg-slate-900/40 border border-slate-800/70 rounded-xl p-2"
                >
                  <input
                    type="text"
                    placeholder="Bezeichnung (z.B. GEMA, Bühne)"
                    value={item.name}
                    onChange={(e) =>
                      setCustomCosts(
                        customCosts.map((c) =>
                          c.id === item.id ? { ...c, name: e.target.value } : c
                        )
                      )
                    }
                    className="flex-1 bg-slate-950 border border-slate-800 focus:border-cyan-400 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none"
                  />
                  <div className="relative w-28 shrink-0">
                    <input
                      type="number"
                      placeholder="0"
                      value={item.amount}
                      onChange={(e) =>
                        setCustomCosts(
                          customCosts.map((c) =>
                            c.id === item.id ? { ...c, amount: e.target.value } : c
                          )
                        )
                      }
                      className="w-full bg-slate-950 border border-slate-800 focus:border-cyan-400 rounded-lg pl-2.5 pr-6 py-1.5 text-xs font-mono text-right text-white focus:outline-none no-spinner"
                    />
                    <span className="text-[11px] text-slate-500 absolute right-2 top-1/2 -translate-y-1/2">
                      €
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setCustomCosts(customCosts.filter((c) => c.id !== item.id))
                    }
                    title="Position entfernen"
                    className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* RECHTE SPALTE: LIVE-AUSWERTUNG, NOTIZEN & SPEICHERN (5 Spalten) */}
        <div className="xl:col-span-5 space-y-6">
          <div className="bg-[#080d17] border border-slate-800/80 rounded-2xl p-5 space-y-5">
            {/* MACHBARKEITS-BANNER */}
            <div
              className={`rounded-xl p-3.5 border flex items-center justify-between gap-3 ${
                reserve >= 0
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
              }`}
            >
              <div className="flex items-center gap-2.5">
                {reserve >= 0 ? (
                  <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-400" />
                ) : (
                  <XCircle className="w-5 h-5 shrink-0 text-rose-400" />
                )}
                <div>
                  <div className="text-xs font-bold">
                    {reserve >= 0
                      ? 'Event wirtschaftlich machbar'
                      : 'Budget überschritten'}
                  </div>
                  <div className="text-[11px] opacity-80">
                    Event-Ergebnis (Tickets minus Kosten): {formatEuro(eventResult)}
                  </div>
                </div>
              </div>
              <span
                className={`text-[10px] font-mono font-bold px-2.5 py-1 rounded-full border shrink-0 ${ratingStyle}`}
              >
                {ratingLabel}
              </span>
            </div>

            {/* KAPITAL & FINANZIERUNG */}
            <div className="space-y-2 text-xs border-b border-slate-800/70 pb-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-400 mb-2">
                Kapital & Finanzierung
              </h3>
              <div className="flex justify-between text-slate-400">
                <span>Startkapital</span>
                <span className="font-mono text-slate-200">{formatEuro(numCapital)}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Sponsoren</span>
                <span className="font-mono text-slate-200">{formatEuro(numSponsors)}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Sonstige Einnahmen</span>
                <span className="font-mono text-slate-200">{formatEuro(numOtherIncome)}</span>
              </div>
              <div className="flex justify-between font-bold text-white pt-2 border-t border-slate-800/50">
                <span>Verfügbare Mittel (ohne Tickets)</span>
                <span className="font-mono text-cyan-400">{formatEuro(availableFunds)}</span>
              </div>
            </div>

            {/* EVENT-ERTRAG & BREAK-EVEN */}
            <div className="space-y-2 text-xs border-b border-slate-800/70 pb-4">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5" />
                  Event-Ertrag & Break-Even
                </h3>
                <span className="text-[10px] font-mono text-slate-400">
                  {breakEvenProgress}% Ziel
                </span>
              </div>

              <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-800 mb-2">
                <div
                  className={`h-full transition-all duration-300 ${
                    breakEvenProgress >= 100
                      ? 'bg-emerald-400'
                      : breakEvenProgress >= 60
                      ? 'bg-cyan-400'
                      : 'bg-amber-400'
                  }`}
                  style={{ width: `${breakEvenProgress}%` }}
                />
              </div>

              <div className="flex justify-between text-slate-400">
                <span>Erwarteter Ticketumsatz</span>
                <span className="font-mono text-emerald-400">{formatEuro(ticketRevenue)}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Break-Even Besucher</span>
                <span className="font-mono text-slate-200">{breakEvenVisitors}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Geplante Besucher</span>
                <span className="font-mono text-slate-200">{numTickets}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Besucherpuffer</span>
                <span
                  className={`font-mono ${
                    visitorDifference >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {visitorDifference > 0 ? `+${visitorDifference}` : visitorDifference}
                </span>
              </div>
            </div>

            {/* ERGEBNIS & RESERVE */}
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between text-slate-400">
                <span>Gesamtkosten</span>
                <span className="font-mono text-rose-300">{formatEuro(totalCosts)}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Startkapital-Puffer (ohne Tickets)</span>
                <span className="font-mono text-slate-200">{formatEuro(buffer)}</span>
              </div>

              <div className="flex items-center justify-between pt-3 mt-2 border-t border-slate-800">
                <span className="text-sm font-bold text-white">Kapital nach Event</span>
                <span
                  className={`text-xl font-black font-mono ${
                    reserve >= 0 ? 'text-cyan-400' : 'text-rose-400'
                  }`}
                >
                  {formatEuro(reserve)}
                </span>
              </div>
            </div>

            {/* NOTIZEN */}
            <div className="pt-2">
              <label className="block text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-1.5">
                Planungsnotizen
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Annahmen zu Gagen, Sponsorenzusage oder Sicherheitsauflagen..."
                className="w-full h-28 bg-slate-900/80 border border-slate-800 focus:border-cyan-400 rounded-xl p-3 text-xs text-slate-200 placeholder:text-slate-600 resize-none focus:outline-none"
              />
            </div>

            {/* SPEICHERN */}
            <button
              type="button"
              onClick={savePlan}
              disabled={isSaving}
              className="w-full bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-bold py-3 rounded-xl text-xs flex items-center justify-center gap-2 transition-all active:scale-[0.99] shadow-lg shadow-cyan-500/15"
            >
              <Save className="w-4 h-4" />
              <span>
                {isSaving
                  ? 'Speichert...'
                  : editingPlanId
                  ? 'Änderungen speichern'
                  : 'Planung speichern'}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* UNTERER BEREICH: GESPEICHERTE PLANUNGEN ÜBER VOLLE BREITE */}
      <div className="bg-[#080d17] border border-slate-800/80 rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-cyan-400">
            Gespeicherte Budgetplanungen ({savedPlans.length})
          </h2>
        </div>

        {savedPlans.length === 0 ? (
          <div className="text-center py-8 text-xs text-slate-500 border border-dashed border-slate-800 rounded-xl">
            Noch keine Budgetplanungen gespeichert.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {savedPlans.map((plan) => {
              let parsed = {};
              try {
                parsed = plan.plan_json ? JSON.parse(plan.plan_json) : plan;
              } catch {
                parsed = plan;
              }

              const dateLabel = parsed.updatedAt || parsed.createdAt || plan.id;
              const formattedDate =
                typeof dateLabel === 'number' && dateLabel > 1000000000000
                  ? new Date(dateLabel).toLocaleDateString('de-DE', {
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric'
                    })
                  : String(plan.id);

              const isActive = editingPlanId === plan.id;

              return (
                <div
                  key={plan.id}
                  className={`rounded-xl p-4 border transition-all flex flex-col justify-between gap-3 ${
                    isActive
                      ? 'bg-cyan-500/10 border-cyan-500/40'
                      : 'bg-slate-900/50 border-slate-800/80 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-white truncate">
                        {plan.title}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                        Stand: {formattedDate}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openPlan(plan)}
                        title="Planung laden"
                        className="p-2 rounded-lg text-cyan-400 hover:bg-cyan-500/15 transition-colors"
                      >
                        <FolderOpen className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removePlan(plan.id)}
                        title="Planung löschen"
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/15 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {typeof parsed.reserve === 'number' && (
                    <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-800/70">
                      <span className="text-slate-400">Kapital nach Event</span>
                      <span
                        className={`font-mono font-bold ${
                          parsed.reserve >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {formatEuro(parsed.reserve)}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}