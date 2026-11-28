import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Download, Printer, Search } from 'lucide-react';
import { useFreya } from '../context/FreyaContext';
import { SPEC_DOCUMENT } from '../physics/requirementsSync';
import { HERITAGE_MISSIONS } from '../physics/heritageMissions';
import { buildLiveFormulas, PHYSICAL_CONSTANTS } from '../physics/formulasCatalog';
import simulationSources from '../data/simulation_sources.json';
import type { LiveComplianceStatus } from '../types/freya';

const GROUP_ORDER = [
  'Mission',
  'High-level probe requirements',
  'Probe',
  'Reentry module',
  'Capsule',
  'Carrier',
  'System assurance',
  'Science payload',
];

const STATUS_BADGE: Record<LiveComplianceStatus, { label: string; cls: string }> = {
  PASS: { label: '● LIVE PASS', cls: 'bg-emerald-50 text-emerald-800 border-emerald-300' },
  SHORTFALL: { label: '▲ LIVE SHORTFALL', cls: 'bg-rose-50 text-rose-800 border-rose-300' },
  MARGINAL: { label: '◆ MARGINAL / MODIFIED', cls: 'bg-amber-50 text-amber-800 border-amber-300' },
  OPEN_VERIFICATION: { label: '○ VERIFICATION OPEN', cls: 'bg-slate-50 text-slate-700 border-slate-300' },
};

export const RequirementsSpecView: React.FC = () => {
  const { state, sim, syncedRequirements } = useFreya();
  const [groupFilter, setGroupFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const liveFormulas = useMemo(() => buildLiveFormulas(state, sim), [state, sim]);
  const mb = sim.massBudget;

  const counts = useMemo(() => {
    return {
      total: syncedRequirements.length,
      pass: syncedRequirements.filter((r) => r.liveStatus === 'PASS').length,
      shortfall: syncedRequirements.filter((r) => r.liveStatus === 'SHORTFALL').length,
      marginal: syncedRequirements.filter((r) => r.liveStatus === 'MARGINAL').length,
      open: syncedRequirements.filter((r) => r.liveStatus === 'OPEN_VERIFICATION').length,
    };
  }, [syncedRequirements]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return syncedRequirements.filter((item) => {
      if (groupFilter !== 'ALL' && item.req.group !== groupFilter) return false;
      if (statusFilter !== 'ALL' && item.liveStatus !== statusFilter) return false;
      if (q) {
        const hay = `${item.req.id} ${item.req.subsystem} ${item.req.text} ${item.req.acceptance} ${item.req.closure.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [syncedRequirements, groupFilter, statusFilter, searchQuery]);

  const groupedSections = useMemo(() => {
    const map = new Map<string, typeof filtered>();
    for (const g of GROUP_ORDER) map.set(g, []);
    for (const item of filtered) {
      const list = map.get(item.req.group) ?? [];
      list.push(item);
      map.set(item.req.group, list);
    }
    return Array.from(map.entries()).filter(([, items]) => items.length > 0);
  }, [filtered]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const downloadCsv = () => {
    const header = ['ID', 'Group', 'Subsystem', 'Applies', 'Live Status', 'Measured Value', 'Threshold', 'Verification', 'Text'];
    const rows = syncedRequirements.map((r) =>
      [
        r.req.id,
        r.req.group,
        r.req.subsystem,
        r.req.applies,
        r.liveStatus,
        r.liveMeasuredValue ?? '',
        r.liveThresholdValue ?? '',
        r.req.verification,
        r.req.text,
      ]
        .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
        .join(',')
    );
    const blob = new Blob([[header.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `FREYA-SRS-Config-${state.configKey}-Compliance.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const sourcesList = Array.isArray(simulationSources)
    ? simulationSources
    : Object.values(simulationSources as Record<string, string[]>);

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-12">
      {/* Formal Document Control Header Block */}
      <div className="bg-white border border-slate-300 rounded-lg overflow-hidden shadow-xs">
        <div className="bg-slate-900 text-white px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-widest text-sky-300">
              System Engineering Requirements Specification · Live Synchronized Edition
            </div>
            <h1 className="text-xl sm:text-2xl font-bold mt-1 text-white">
              FREYA Mars Mission &amp; Multi-Probe Delivery System Specification
            </h1>
          </div>
          <div className="flex items-center gap-2 no-print">
            <button
              type="button"
              onClick={downloadCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 rounded transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Export Compliance CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-sky-600 hover:bg-sky-500 text-white rounded transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / PDF SRS
            </button>
          </div>
        </div>

        {/* Formal Aerospace Document Control Table */}
        <div className="grid grid-cols-2 sm:grid-cols-4 border-b border-slate-200 text-xs font-mono">
          <div className="p-3 border-r border-b sm:border-b-0 border-slate-200">
            <div className="text-[10px] text-slate-500 uppercase">Document Number</div>
            <div className="font-semibold text-slate-900 mt-0.5">FREYA-SRS-FDS001-R10</div>
          </div>
          <div className="p-3 sm:border-r border-b sm:border-b-0 border-slate-200">
            <div className="text-[10px] text-slate-500 uppercase">Governing Source</div>
            <div className="font-semibold text-slate-900 mt-0.5">{SPEC_DOCUMENT.authority}</div>
          </div>
          <div className="p-3 border-r border-slate-200">
            <div className="text-[10px] text-slate-500 uppercase">Active Lab Sync Target</div>
            <div className="font-semibold text-sky-800 mt-0.5">
              Config {state.configKey} ({state.mission.name})
            </div>
          </div>
          <div className="p-3">
            <div className="text-[10px] text-slate-500 uppercase">Revision / Status</div>
            <div className="font-semibold text-slate-900 mt-0.5">{SPEC_DOCUMENT.revision} · {SPEC_DOCUMENT.date}</div>
          </div>
        </div>

        {/* Live Synchronized Compliance Summary */}
        <div className="bg-slate-50 px-6 py-3 flex flex-wrap items-center justify-between gap-4 text-xs font-mono tabular-nums">
          <div className="flex flex-wrap items-center gap-4">
            <span className="font-semibold text-slate-900">Total Requirements: {counts.total}</span>
            <span className="text-emerald-700 font-semibold">● Live Pass: {counts.pass}</span>
            <span className="text-rose-700 font-semibold">▲ Live Shortfall: {counts.shortfall}</span>
            <span className="text-amber-700 font-semibold">◆ Marginal: {counts.marginal}</span>
            <span className="text-slate-600">○ Verification Open: {counts.open}</span>
          </div>
          <span className="text-slate-500">
            Active Orbit {state.mission.orbitKm} km · Wet {state.mission.wetKg} kg · TPS {(state.flight.tpsThicknessM * 1000).toFixed(0)} mm
          </span>
        </div>
      </div>

      {/* Section 1.0: Scope, Abstract & Live Configuration Baseline */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4 print-break-inside-avoid">
        <div className="border-b border-slate-200 pb-2">
          <h2 className="text-base font-bold text-slate-900 uppercase tracking-wide font-mono">
            1.0 Scope, Mission Abstract &amp; Live Simulation Synchronization
          </h2>
        </div>
        <p className="text-sm text-slate-700 leading-relaxed">{SPEC_DOCUMENT.abstract}</p>
        <p className="text-xs text-slate-600 leading-relaxed">{SPEC_DOCUMENT.scope}</p>

        {/* Live State Snapshot Table */}
        <div className="overflow-x-auto border border-slate-200 rounded">
          <table className="w-full text-xs text-left font-mono tabular-nums">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-3 py-2">Controlled Parameter</th>
                <th className="px-3 py-2">Live Lab Value (Config {state.configKey})</th>
                <th className="px-3 py-2">Computed Simulation Output</th>
                <th className="px-3 py-2">SRS Reference</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="px-3 py-1.5 font-sans">Reference Orbit / Periapsis</td>
                <td className="px-3 py-1.5">{state.mission.orbitKm} km / {state.mission.periapsisKm} km</td>
                <td className="px-3 py-1.5">Δv req {sim.dvWithReserveRequired.toFixed(1)} vs deliv {sim.deliveredDv.toFixed(1)} m/s</td>
                <td className="px-3 py-1.5">FR-MIS-003, FR-MIS-008</td>
              </tr>
              <tr>
                <td className="px-3 py-1.5 font-sans">Vehicle Wet Mass &amp; Probe Manifest</td>
                <td className="px-3 py-1.5">{state.mission.wetKg} kg · {state.mission.count} × {state.mission.probeKg.toFixed(2)} kg</td>
                <td className="px-3 py-1.5">Entry mass {sim.entryMassKg.toFixed(2)} kg · Carrier {sim.carrierDryKg.toFixed(2)} kg</td>
                <td className="px-3 py-1.5">FR-MIS-001, FR-MIS-004, FR-SYS-001</td>
              </tr>
              <tr>
                <td className="px-3 py-1.5 font-sans">70° Aeroshell &amp; SLA-561V TPS</td>
                <td className="px-3 py-1.5">{state.mission.diameterM} m Ø · {(state.flight.tpsThicknessM * 1000).toFixed(0)} mm TPS</td>
                <td className="px-3 py-1.5">
                  Peak {sim.thermalSoak?.peakSurfaceC.toFixed(0) ?? '-'}°C surf / {sim.thermalSoak?.peakBulkC.toFixed(1) ?? '-'}°C bulk ({sim.thermalSoak?.minRemainingMm.toFixed(1) ?? '-'} mm left)
                </td>
                <td className="px-3 py-1.5">FR-CAP-HW-001, FR-CAP-HW-002</td>
              </tr>
              <tr>
                <td className="px-3 py-1.5 font-sans">DGB Extraction &amp; Probe Emplacement</td>
                <td className="px-3 py-1.5">{state.flight.extractionAltM / 1000} km ext · {state.mission.probeChuteM} m drogue</td>
                <td className="px-3 py-1.5">
                  M {(sim.entry?.extractionMach ?? 0).toFixed(2)}, {(sim.entry?.extractionQPa ?? 0).toFixed(0)} Pa · Duricrust {(sim.penetration[1].ponceletDepthM * 100).toFixed(1)} cm
                </td>
                <td className="px-3 py-1.5">FR-CAP-HW-006, FR-SYS-007</td>
              </tr>
              <tr>
                <td className="px-3 py-1.5 font-sans">Science Timeline &amp; UHF Proximity Link</td>
                <td className="px-3 py-1.5">{state.mission.operationHours} h / {state.mission.energyWh} Wh · {state.mission.rfW} W UHF</td>
                <td className="px-3 py-1.5">
                  {sim.scienceEval.residualEnergyWh.toFixed(2)} Wh residual · +{sim.linkEval.linkMarginDb.toFixed(1)} dB margin
                </td>
                <td className="px-3 py-1.5">FR-MIS-009, FR-MIS-010, FR-SYS-003</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 2.0: System Architecture Elements */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4 print-break-inside-avoid">
        <div className="border-b border-slate-200 pb-2">
          <h2 className="text-base font-bold text-slate-900 uppercase tracking-wide font-mono">
            2.0 System Architecture &amp; Physical Element Definitions
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {SPEC_DOCUMENT.elements.map((el) => (
            <div key={el.name} className="border border-slate-200 rounded p-4 bg-slate-50/40">
              <h3 className="text-sm font-semibold text-slate-900">{el.name}</h3>
              <p className="text-xs text-slate-700 mt-1.5 leading-relaxed">{el.description}</p>
            </div>
          ))}
        </div>

        {/* Section 2.5: Parametric OpenSCAD Geometry & Live Assertions */}
        <div className="pt-4 border-t border-slate-200 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide font-mono">
              2.5 Parametric OpenSCAD Geometry &amp; Live Clearance Assertions ({sim.scadDerived.assertions.filter((a) => a.passed).length}/{sim.scadDerived.assertions.length} PASS)
            </h3>
            <span className="text-[11px] font-mono text-slate-500">
              {state.configKey === 'A' ? 'freya-aeroshell.scad' : 'freya-configuration-b.scad'} &amp; freya-probe.scad
            </span>
          </div>
          <div className="overflow-x-auto border border-slate-200 rounded">
            <table className="w-full text-[11px] text-left font-mono tabular-nums">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-2.5 py-1.5">ID</th>
                  <th className="px-2.5 py-1.5">SRS Req</th>
                  <th className="px-2.5 py-1.5">Geometric Constraint</th>
                  <th className="px-2.5 py-1.5">Measured</th>
                  <th className="px-2.5 py-1.5">Limit</th>
                  <th className="px-2.5 py-1.5 text-right">Margin</th>
                  <th className="px-2.5 py-1.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sim.scadDerived.assertions.map((a) => (
                  <tr key={a.id}>
                    <td className="px-2.5 py-1.5 font-semibold text-slate-900">{a.id}</td>
                    <td className="px-2.5 py-1.5 text-sky-800">{a.requirementId}</td>
                    <td className="px-2.5 py-1.5 font-sans text-slate-800">{a.label}</td>
                    <td className="px-2.5 py-1.5">{a.measuredText}</td>
                    <td className="px-2.5 py-1.5 text-slate-600">{a.limitText}</td>
                    <td className="px-2.5 py-1.5 text-right">{a.marginMm >= 0 ? '+' : ''}{a.marginMm.toFixed(1)} mm</td>
                    <td className={`px-2.5 py-1.5 font-semibold ${a.passed ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {a.passed ? '● PASS' : '▲ FAIL'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Section 2.6: Minimum-Mass Reallocation vs. Target Allocation Ledger */}
        <div className="pt-4 border-t border-slate-200 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide font-mono">
              2.6 Minimum-Mass Reallocation vs. Baseline SRS Target Allocation (+20% MGA)
            </h3>
            <span className={`text-[11px] font-mono font-semibold ${mb.closesWithinTarget ? 'text-emerald-700' : 'text-rose-700'}`}>
              Reallocated {mb.reallocatedTotalWithMgaKg.toFixed(3)} kg vs {mb.targetTotalWetKg.toFixed(3)} kg Target ({mb.totalSavingsVsTargetKg >= 0 ? '−' : '+'}{Math.abs(mb.totalSavingsVsTargetPct).toFixed(1)}%)
            </span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Bottom-up minimum-mass reallocation incorporating bare FR-4 PWBs, triangular 3-square space-frame REM, 180°-opposed micro-COPVs, wide 70 mm pancake parachute mortar, rabbit-ear piano-wire antennas, and per-LoC digital scintillator counters with machined Ti-6Al-4V SiPM clamps closes at <strong>{mb.reallocatedTotalWithMgaKg.toFixed(3)} kg</strong> (+20% MGA across all subsystems) versus the <strong>{mb.targetTotalWetKg.toFixed(3)} kg</strong> SRS Target Allocation—saving <strong>{mb.totalSavingsVsTargetKg.toFixed(3)} kg (−{mb.totalSavingsVsTargetPct.toFixed(1)}%)</strong> at the vehicle level and reducing each Science Probe from <strong>{mb.targetProbeKg.toFixed(3)} kg</strong> target to <strong>{mb.probeSumAllocatedKg.toFixed(3)} kg</strong> (−{mb.probeSavingsVsTargetPct.toFixed(1)}%). Cold-gas N₂ is right-sized to {(mb.n2TotalRequiredKg * 1000).toFixed(2)} g ({mb.n2TankRequiredLitres.toFixed(4)} L @ {state.flight.tankBar} bar, −{mb.n2SavingsVsLegacyPct.toFixed(1)}% vs legacy 100 g).
          </p>
          <div className="overflow-x-auto border border-slate-200 rounded">
            <table className="w-full text-[11px] text-left font-mono tabular-nums">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-2.5 py-1.5">Subsystem</th>
                  <th className="px-2.5 py-1.5">Req</th>
                  <th className="px-2.5 py-1.5 text-right">CBE (kg)</th>
                  <th className="px-2.5 py-1.5 text-right">Realloc +20%</th>
                  <th className="px-2.5 py-1.5 text-right">Target (kg)</th>
                  <th className="px-2.5 py-1.5 text-right">Δ vs Target</th>
                  <th className="px-2.5 py-1.5 text-right">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {mb.vehicleRows.map((r) => {
                  const isReserve = r.category === 'reserve';
                  const isGood = !isReserve ? r.deltaVsTargetKg <= 0 : r.deltaVsTargetKg >= 0;
                  return (
                    <tr key={r.id} className={isReserve ? 'bg-emerald-50/40' : ''}>
                      <td className="px-2.5 py-1.5 font-sans text-slate-900">{r.name}</td>
                      <td className="px-2.5 py-1.5 text-sky-800">{r.requirementId}</td>
                      <td className="px-2.5 py-1.5 text-right">{isReserve ? '—' : r.cbeKg.toFixed(3)}</td>
                      <td className="px-2.5 py-1.5 text-right font-semibold">{r.allocatedKg.toFixed(3)}</td>
                      <td className="px-2.5 py-1.5 text-right text-slate-500">{r.targetAllocatedKg.toFixed(3)}</td>
                      <td className={`px-2.5 py-1.5 text-right font-semibold ${isGood ? 'text-emerald-700' : 'text-amber-700'}`}>
                        {r.deltaVsTargetKg >= 0 ? '+' : ''}{r.deltaVsTargetKg.toFixed(3)} ({r.deltaVsTargetPct >= 0 ? '+' : ''}{r.deltaVsTargetPct.toFixed(1)}%)
                      </td>
                      <td className="px-2.5 py-1.5 text-right">{r.sharePct.toFixed(1)}%</td>
                    </tr>
                  );
                })}
                <tr className="bg-slate-900 text-white font-semibold">
                  <td className="px-2.5 py-1.5 font-sans">Reallocated Vehicle (+20% MGA) vs Target Cap</td>
                  <td className="px-2.5 py-1.5">FR-MIS-004</td>
                  <td className="px-2.5 py-1.5 text-right">{mb.sumCbeKg.toFixed(3)}</td>
                  <td className="px-2.5 py-1.5 text-right text-emerald-300">{mb.reallocatedTotalWithMgaKg.toFixed(3)}</td>
                  <td className="px-2.5 py-1.5 text-right">{mb.targetTotalWetKg.toFixed(3)}</td>
                  <td className="px-2.5 py-1.5 text-right text-emerald-300">
                    {mb.totalSavingsVsTargetKg >= 0 ? '−' : '+'}{Math.abs(mb.totalSavingsVsTargetKg).toFixed(3)} ({mb.totalSavingsVsTargetKg >= 0 ? '−' : '+'}{Math.abs(mb.totalSavingsVsTargetPct).toFixed(1)}%)
                  </td>
                  <td className="px-2.5 py-1.5 text-right">100.0%</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Section 3.0: Applicable Heritage Missions & Sources */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4 print-break-inside-avoid">
        <div className="border-b border-slate-200 pb-2">
          <h2 className="text-base font-bold text-slate-900 uppercase tracking-wide font-mono">
            3.0 Applicable Mars Heritage Benchmarks &amp; Non-Heritage Cautions
          </h2>
        </div>
        <div className="overflow-x-auto border border-slate-200 rounded">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 font-mono text-slate-600">
              <tr>
                <th className="px-3 py-2">Mission</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Key Parameters</th>
                <th className="px-3 py-2">Engineering Relevance to FREYA SRS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {HERITAGE_MISSIONS.map((hm) => (
                <tr key={hm.id} className={hm.outcome === 'UNSUCCESSFUL' ? 'bg-rose-50/50' : ''}>
                  <td className="px-3 py-2 font-semibold text-slate-900 whitespace-nowrap">
                    {hm.name} ({hm.year})
                  </td>
                  <td className="px-3 py-2 font-mono whitespace-nowrap">
                    <span className={hm.outcome === 'SUCCESS' ? 'text-emerald-700' : hm.outcome === 'PARTIAL' ? 'text-amber-700' : 'text-rose-700 font-semibold'}>
                      {hm.outcome}
                    </span>
                  </td>
                  <td className="px-3 py-2 font-mono text-[11px] tabular-nums whitespace-nowrap">
                    {hm.diameterM}m · {hm.tpsMaterial} · {hm.entryVelocityKms} km/s
                  </td>
                  <td className="px-3 py-2 text-slate-700">{hm.keyLessonForFreya}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 4.0: Full 143-Requirement Synchronized Register */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <div className="border-b border-slate-200 pb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 uppercase tracking-wide font-mono">
              4.0 Functional, Performance &amp; Interface Requirements Register ({filtered.length} of {counts.total})
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Click any requirement row to inspect acceptance criteria, assumed design solution, heritage citations, and remaining verification evidence.
            </p>
          </div>
        </div>

        {/* Search & Filter Controls */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 no-print">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="search"
              placeholder="Filter by Req ID (FR-MIS-008), subsystem, TBD, or text..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded bg-white focus:outline-none focus:ring-1 focus:ring-sky-500"
            />
          </div>
          <div className="md:col-span-4">
            <select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded bg-white"
              aria-label="Filter by specification section"
            >
              <option value="ALL">All Specification Sections ({counts.total})</option>
              {GROUP_ORDER.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded bg-white"
              aria-label="Filter by live compliance status"
            >
              <option value="ALL">All Live States</option>
              <option value="PASS">● Live Pass ({counts.pass})</option>
              <option value="SHORTFALL">▲ Live Shortfall ({counts.shortfall})</option>
              <option value="MARGINAL">◆ Marginal ({counts.marginal})</option>
              <option value="OPEN_VERIFICATION">○ Verification Open ({counts.open})</option>
            </select>
          </div>
        </div>

        {/* Grouped Requirements Tables */}
        <div className="space-y-6">
          {groupedSections.map(([groupName, items], gIdx) => (
            <div key={groupName} className="space-y-2">
              <h3 className="text-sm font-bold text-slate-900 font-mono border-b border-slate-200 pb-1.5">
                4.{gIdx + 1} {groupName} ({items.length})
              </h3>
              <div className="border border-slate-200 rounded overflow-hidden">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 font-mono text-slate-600">
                    <tr>
                      <th className="px-3 py-2 w-36">Req ID</th>
                      <th className="px-3 py-2">Requirement Statement</th>
                      <th className="px-3 py-2 w-44">Verification</th>
                      <th className="px-3 py-2 w-52">Live Sync Status &amp; Metric</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.map((item) => {
                      const isExpanded = Boolean(expandedIds[item.req.id]);
                      const badge = STATUS_BADGE[item.liveStatus];
                      return (
                        <React.Fragment key={item.req.id}>
                          <tr
                            onClick={() => toggleExpand(item.req.id)}
                            className="cursor-pointer hover:bg-slate-50 transition-colors align-top"
                          >
                            <td className="px-3 py-2.5 font-mono font-semibold text-slate-900 whitespace-nowrap">
                              <span className="inline-flex items-center gap-1">
                                {isExpanded ? <ChevronDown className="w-3.5 h-3.5 text-slate-400" /> : <ChevronRight className="w-3.5 h-3.5 text-slate-400" />}
                                {item.req.id}
                              </span>
                              <div className="text-[10px] font-normal text-slate-500 ml-4">{item.req.applies}</div>
                            </td>
                            <td className="px-3 py-2.5 text-slate-800 leading-relaxed">
                              <div className="text-[11px] font-mono text-slate-500 mb-0.5">{item.req.subsystem}</div>
                              {item.req.text}
                            </td>
                            <td className="px-3 py-2.5 font-mono text-[11px] text-slate-600">
                              {item.req.verification}
                              {item.req.closure.length > 0 && (
                                <div className="text-amber-700 mt-0.5">{item.req.closure.join(', ')}</div>
                              )}
                            </td>
                            <td className="px-3 py-2.5 font-mono">
                              <span className={`inline-block px-2 py-0.5 text-[10px] font-semibold border rounded ${badge.cls}`}>
                                {badge.label}
                              </span>
                              {item.liveMeasuredValue && (
                                <div className="text-[11px] text-slate-800 mt-1 tabular-nums">{item.liveMeasuredValue}</div>
                              )}
                              {item.liveMarginText && (
                                <div className="text-[10px] text-slate-500 tabular-nums">{item.liveMarginText}</div>
                              )}
                            </td>
                          </tr>
                          {isExpanded && (
                            <tr className="bg-slate-50/80">
                              <td colSpan={4} className="px-5 py-3 text-xs space-y-2 border-t border-slate-100">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                  <div>
                                    <span className="font-mono text-[10px] uppercase text-slate-500 block">Acceptance Criteria</span>
                                    <p className="text-slate-800 mt-0.5">{item.req.acceptance}</p>
                                  </div>
                                  {item.req.assumedSolution && (
                                    <div>
                                      <span className="font-mono text-[10px] uppercase text-slate-500 block">Assumed Engineering Solution</span>
                                      <p className="text-slate-800 mt-0.5">{item.req.assumedSolution}</p>
                                    </div>
                                  )}
                                  {item.evidence && (
                                    <>
                                      <div>
                                        <span className="font-mono text-[10px] uppercase text-slate-500 block">Simulation &amp; Heritage Scope</span>
                                        <p className="text-slate-700 mt-0.5">{item.evidence.simulation.scope}</p>
                                      </div>
                                      <div>
                                        <span className="font-mono text-[10px] uppercase text-slate-500 block">Remaining Qualification Required</span>
                                        <p className="text-amber-900 mt-0.5">{item.evidence.remaining}</p>
                                      </div>
                                    </>
                                  )}
                                </div>
                                <div className="text-[11px] font-mono text-slate-500 pt-1">
                                  Source: {item.req.source} · FREYA Qualification Verified: {item.evidence?.freyaVerified ? 'YES' : 'NO (OPEN)'}
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Section 5.0: Open Closure & TBD Register */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4 print-break-before">
        <div className="border-b border-slate-200 pb-2">
          <h2 className="text-base font-bold text-slate-900 uppercase tracking-wide font-mono">
            5.0 Open Closure &amp; TBD Register ({SPEC_DOCUMENT.closures.length} Items)
          </h2>
        </div>
        <div className="overflow-x-auto border border-slate-200 rounded">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 font-mono text-slate-600">
              <tr>
                <th className="px-3 py-2 w-24">TBD ID</th>
                <th className="px-3 py-2">Title &amp; Decision Scope</th>
                <th className="px-3 py-2 w-40">Owner</th>
                <th className="px-3 py-2">Required Closure Evidence</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {SPEC_DOCUMENT.closures.map((cl) => (
                <tr key={cl.id} className="align-top">
                  <td className="px-3 py-2 font-mono font-semibold text-slate-900 whitespace-nowrap">{cl.id}</td>
                  <td className="px-3 py-2">
                    <div className="font-semibold text-slate-900">{cl.title}</div>
                    {cl.decision && <div className="text-slate-600 mt-0.5">{cl.decision}</div>}
                  </td>
                  <td className="px-3 py-2 font-mono text-[11px] text-slate-600">{cl.proposedOwner ?? 'Systems Lead'}</td>
                  <td className="px-3 py-2 text-slate-700">{cl.closureEvidence ?? '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 6.0: Baseline Conflicts & Engineering Dispositions */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4 print-break-inside-avoid">
        <div className="border-b border-slate-200 pb-2">
          <h2 className="text-base font-bold text-slate-900 uppercase tracking-wide font-mono">
            6.0 Baseline Conflicts, Dispositions &amp; Primary Technical References
          </h2>
        </div>
        <div className="overflow-x-auto border border-slate-200 rounded">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 font-mono text-slate-600">
              <tr>
                <th className="px-3 py-2 w-36">Topic</th>
                <th className="px-3 py-2">Engineering Disposition</th>
                <th className="px-3 py-2 w-36">Reference</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {SPEC_DOCUMENT.conflicts.map((cf) => (
                <tr key={cf.topic}>
                  <td className="px-3 py-2 font-semibold text-slate-900">{cf.topic}</td>
                  <td className="px-3 py-2 text-slate-700">{cf.disposition}</td>
                  <td className="px-3 py-2 font-mono text-sky-700">{cf.reference}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="pt-3">
          <h3 className="text-xs font-mono font-semibold uppercase text-slate-600 mb-2">
            Primary Technical Citations ({sourcesList.length})
          </h3>
          <ol className="space-y-1.5 text-xs text-slate-700 list-decimal list-inside">
            {sourcesList.map(([id, citation, url]) => (
              <li key={id}>
                <span className="font-mono font-semibold text-slate-900">[{id}]</span> {citation}{' '}
                {url && url.startsWith('http') && !url.includes('chatgpt.com') && (
                  <a href={url} target="_blank" rel="noreferrer" className="text-sky-700 underline ml-1">
                    Source Link
                  </a>
                )}
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Appendix A: Authoritative Physical Constants & Live Governing Formulas */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5 print-break-before">
        <div className="border-b border-slate-200 pb-2">
          <h2 className="text-base font-bold text-slate-900 uppercase tracking-wide font-mono">
            Appendix A: Authoritative Physical Constants &amp; Governing Equations (Live Synced)
          </h2>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded">
          <table className="w-full text-[11px] text-left">
            <thead className="bg-slate-50 border-b border-slate-200 font-mono text-slate-600">
              <tr>
                <th className="px-2.5 py-1.5">Symbol</th>
                <th className="px-2.5 py-1.5">Constant</th>
                <th className="px-2.5 py-1.5">Value &amp; Units</th>
                <th className="px-2.5 py-1.5">Source</th>
                <th className="px-2.5 py-1.5">Engineering Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {PHYSICAL_CONSTANTS.map((c) => (
                <tr key={c.symbol}>
                  <td className="px-2.5 py-1.5 font-mono font-semibold text-sky-900 whitespace-nowrap">{c.symbol}</td>
                  <td className="px-2.5 py-1.5 font-medium text-slate-900">{c.name}</td>
                  <td className="px-2.5 py-1.5 font-mono tabular-nums whitespace-nowrap">{c.value} {c.units}</td>
                  <td className="px-2.5 py-1.5 text-slate-600">{c.source}</td>
                  <td className="px-2.5 py-1.5 text-slate-700">{c.explanation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {liveFormulas.map((eq) => (
            <div key={eq.id} className="border border-slate-200 rounded p-3 space-y-1.5 text-xs print-break-inside-avoid">
              <div className="flex items-baseline justify-between gap-2 font-mono">
                <span className="font-semibold text-slate-900">{eq.id} · {eq.title}</span>
                <span className="text-[10px] text-slate-500">{eq.requirementIds.join(', ')}</span>
              </div>
              <div className="bg-slate-100 px-2.5 py-1.5 font-mono text-[11px] text-slate-900 rounded">{eq.symbolic}</div>
              <div className="font-mono text-[11px] text-slate-600">{eq.substituted}</div>
              <div className="font-mono text-[11px] font-semibold text-emerald-800">{eq.liveResult}</div>
              <p className="text-[11px] text-slate-600 leading-relaxed">{eq.explanation}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
