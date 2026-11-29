import React, { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Play, Sparkles, XCircle } from 'lucide-react';
import { useFreya } from '../context/FreyaContext';
import { runCoordinateOptimizer, TRADE_STUDIES } from '../physics/tradeOptimizer';
import { CalcSourcesButton, CalcSourcesModal, type CalcSourceSectionId } from './CalcSourcesModal';

const STUDY_TO_CALC_SECTION: Record<string, CalcSourceSectionId> = {
  mission: 'trades-study-arrival',
  shield: 'trades-study-entry-tps',
  chute: 'trades-study-probe-soil',
  propulsion: 'trades-study-propulsion',
  science: 'trades-study-science-rf',
};

export const TradeStudiesSection: React.FC = () => {
  const {
    state,
    sim,
    applyFullState,
    setActiveView,
    updateFlight,
    lastOptimalBundle,
    runAllTradeStudies,
    applyRecommendedSolution,
  } = useFreya();
  const [selectedStudyId, setSelectedStudyId] = useState<string>(TRADE_STUDIES[0].id);
  const [iterations, setIterations] = useState<number>(8);
  const [activeCalcSection, setActiveCalcSection] = useState<CalcSourceSectionId | null>(null);
  const [optOutput, setOptOutput] = useState<{
    studyId: string;
    bestState: typeof state;
    history: { step: number; objective: number; feasible: boolean }[];
  } | null>(null);

  const study = useMemo(
    () => TRADE_STUDIES.find((s) => s.id === selectedStudyId) ?? TRADE_STUDIES[0],
    [selectedStudyId]
  );

  const currentEval = useMemo(() => study.evaluateObjective(state), [study, state]);
  const optimizedEval = useMemo(
    () => (optOutput && optOutput.studyId === study.id ? study.evaluateObjective(optOutput.bestState) : null),
    [optOutput, study]
  );

  const activeBundle = lastOptimalBundle && lastOptimalBundle.configKey === state.configKey ? lastOptimalBundle : null;
  const mb = sim.massBudget;

  return (
    <div className="space-y-6">
      {/* Executive Full-Suite Trade Study & Recommended Optimal Solution */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="space-y-1">
            <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-orange-700 font-semibold">
              Multi-Disciplinary Design Optimization · Config {state.configKey}
            </div>
            <h2 className="text-lg font-semibold text-slate-900">
              Run Every Trade Study &amp; Recommend Optimal Solution
            </h2>
            <p className="text-xs text-slate-600 max-w-3xl">
              Executes all 5 coupled trade studies sequentially (Arrival/Extraction, TPS/SCAD/CG, Probe Drogue/Penetration, Propulsion/N₂, Science/UHF) while holding Total FREYA wet mass constant ({mb.targetTotalWetKg.toFixed(1)} kg), Individual Probe mass constant ({mb.targetProbeKg.toFixed(3)} kg), and 20% margin across N₂ and every subsystem.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <CalcSourcesButton onClick={() => setActiveCalcSection('trades-executive')} />
            <button
              type="button"
              onClick={() => runAllTradeStudies()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded hover:bg-slate-800 transition-colors"
            >
              <Play className="w-3.5 h-3.5" />
              Run All 5 Trade Studies (Config {state.configKey})
            </button>
            {activeBundle && (
              <button
                type="button"
                onClick={() => applyRecommendedSolution()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-emerald-700 text-white rounded hover:bg-emerald-800 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Apply Recommended Solution
              </button>
            )}
          </div>
        </div>

        {activeBundle ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 px-4 py-2.5 text-xs font-mono">
              <span className={activeBundle.allStudiesFeasible ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
                {activeBundle.allStudiesFeasible ? '✓ ALL 5 TRADE STUDIES CLOSED & FEASIBLE' : '▲ PARTIAL CLOSURE — INSPECT CONSTRAINTS'}
              </span>
              <span className="text-slate-600">
                SCAD {activeBundle.recommendedSim.scadDerived.assertions.filter((a) => a.passed).length}/{activeBundle.recommendedSim.scadDerived.assertions.length} PASS · Reserve +
                {activeBundle.recommendedSim.massBudget.unallocatedReserveKg.toFixed(3)} kg · N₂{' '}
                {(activeBundle.recommendedSim.massBudget.n2TotalRequiredKg * 1000).toFixed(1)} g
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
              {activeBundle.studyReports.map((rep) => (
                <div key={rep.studyId} className="border border-slate-200 rounded p-3 space-y-2 bg-white">
                  <div className="flex items-center justify-between gap-1 text-[11px] font-mono">
                    <span className="font-semibold text-slate-900 uppercase">{rep.studyId}</span>
                    {rep.afterFeasible ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> PASS
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-rose-700 font-semibold">
                        <XCircle className="w-3.5 h-3.5" /> OPEN
                      </span>
                    )}
                  </div>
                  <div className="space-y-1 text-[11px] font-mono tabular-nums text-slate-700">
                    {rep.metrics.map((m) => (
                      <div key={m.label} className="flex flex-col border-t border-slate-100 pt-1">
                        <span className="font-sans text-[10px] text-slate-500">{m.label}</span>
                        <span className={m.ok ? 'font-semibold text-slate-900' : 'font-semibold text-rose-700'}>
                          {m.value}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="pt-1 border-t border-slate-100">
                    <CalcSourcesButton
                      compact
                      label="Calcs & Sources"
                      onClick={() => setActiveCalcSection(STUDY_TO_CALC_SECTION[rep.studyId] ?? 'trades-executive')}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="border border-emerald-200 bg-emerald-50/60 rounded p-4 space-y-2">
              <div className="text-xs font-mono font-semibold uppercase tracking-wider text-emerald-900">
                Recommended Optimal Solution Rationale (Config {activeBundle.configKey})
              </div>
              <ul className="space-y-1.5 text-xs text-slate-800 list-disc list-inside">
                {activeBundle.rationale.map((line, i) => (
                  <li key={i} className="leading-relaxed">
                    {line}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : (
          <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <span>
              Click <strong>Run All 5 Trade Studies</strong> above to sweep all coupled variables and compute the verified optimal configuration for Config {state.configKey}.
            </span>
            <button
              type="button"
              onClick={() => setActiveView('requirements')}
              className="text-sky-700 font-medium hover:underline inline-flex items-center gap-1"
            >
              Inspect Linked TBDs in SRS <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Minimum-Mass Reallocation vs. Baseline SRS Target Allocation Comparison */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg px-4 py-2.5">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Mass Reallocation &amp; Target Cap Executive Summary (Config {state.configKey})
            </h3>
            <p className="text-[11px] font-mono text-slate-500">
              Bottom-up CBE × 1.20 AIAA S-120A MGA vs. Baseline SRS Vehicle &amp; Single-Probe Allocation Caps
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <CalcSourcesButton compact label="Vehicle Mass Calcs & Sources" onClick={() => setActiveCalcSection('trades-vehicle-mass')} />
            <CalcSourcesButton compact label="Probe Mass Calcs & Sources" onClick={() => setActiveCalcSection('trades-probe-mass')} />
          </div>
        </div>

        {/* 4-KPI Reallocation vs Target Executive Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 font-mono tabular-nums">
          <div className="bg-white border border-slate-200 rounded-lg p-3.5">
            <div className="text-[10px] uppercase tracking-wider text-slate-500">SRS Target Allocation Cap</div>
            <div className="mt-1 text-lg font-bold text-slate-900">{mb.targetTotalWetKg.toFixed(3)} kg</div>
            <div className="text-[11px] text-slate-500">
              Subsystems {mb.targetSubsystemsTotalKg.toFixed(2)} kg + {mb.targetReserveKg.toFixed(2)} kg rsv
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-3.5">
            <div className="text-[10px] uppercase tracking-wider text-slate-500">Reallocated Min Mass (+20% MGA)</div>
            <div className="mt-1 text-lg font-bold text-sky-700">{mb.reallocatedTotalWithMgaKg.toFixed(3)} kg</div>
            <div className="text-[11px] text-slate-500">
              Bottom-up CBE {mb.sumCbeKg.toFixed(3)} kg × 1.20 MGA
            </div>
          </div>
          <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg p-3.5">
            <div className="text-[10px] uppercase tracking-wider text-emerald-800">Net Vehicle Savings vs Target</div>
            <div className="mt-1 text-lg font-bold text-emerald-700">
              {mb.totalSavingsVsTargetKg >= 0 ? '−' : '+'}
              {Math.abs(mb.totalSavingsVsTargetKg).toFixed(3)} kg ({mb.totalSavingsVsTargetKg >= 0 ? '−' : '+'}
              {Math.abs(mb.totalSavingsVsTargetPct).toFixed(1)}%)
            </div>
            <div className="text-[11px] text-emerald-800">
              Total margin under {mb.targetTotalWetKg.toFixed(1)} kg cap
            </div>
          </div>
          <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg p-3.5">
            <div className="text-[10px] uppercase tracking-wider text-emerald-800">Single Probe vs 2.000 kg Target</div>
            <div className="mt-1 text-lg font-bold text-emerald-700">
              {mb.probeSumAllocatedKg.toFixed(3)} kg{' '}
              <span className="text-xs font-semibold">
                ({mb.probeSavingsVsTargetKg >= 0 ? '−' : '+'}
                {Math.abs(mb.probeSavingsVsTargetPct).toFixed(1)}%)
              </span>
            </div>
            <div className="text-[11px] text-emerald-800">
              CBE {mb.probeSumCbeKg.toFixed(3)} kg · Saves {(mb.probeSavingsVsTargetKg * 1000).toFixed(0)} g/probe
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Vehicle Minimum-Mass Reallocation vs Target Allocation Ledger */}
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Minimum-Mass Reallocation vs. Target Allocation (Config {state.configKey} · {mb.targetTotalWetKg.toFixed(1)} kg Target)
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Reallocated for the smooth-OML 2-piece ultra-thin stainless steel clamshell (strictly inward 12+12 bent flange tabs, inward seam flanges &amp; 12 vertical longitudinal internal stiffeners), flush-OML 3D-CF top cover mating ring (MAS-RNG, 24 M3 screw holes), Carrier-OD Integrated-Top 3D-CF Pancake Mortar (small top-side ring flange &amp; 3× female REM latch fittings), structural adhesive glue-bonded 1-piece 3D-CF honeycomb space-frame avionics deck (carrier recessed ≤ 35 mm above TPS), and 100% 3D-CF zero-metal interior (+20% MGA on every item).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`text-xs font-mono font-semibold ${mb.closesWithinTarget ? 'text-emerald-700' : 'text-rose-700'}`}>
                  {mb.closesWithinTarget ? '✓ UNDER TARGET' : '✕ EXCEEDS TARGET'} · {mb.reallocatedTotalWithMgaKg.toFixed(3)} / {mb.targetTotalWetKg.toFixed(3)} kg
                </span>
                <CalcSourcesButton compact onClick={() => setActiveCalcSection('trades-vehicle-mass')} />
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded">
              <table className="w-full text-xs text-left font-mono tabular-nums">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 text-[11px]">
                  <tr>
                    <th className="px-2.5 py-2">Subsystem &amp; Minimum-Mass Basis</th>
                    <th className="px-2 py-2">Req</th>
                    <th className="px-2 py-2 text-right">CBE (kg)</th>
                    <th className="px-2 py-2 text-right">Realloc +20%</th>
                    <th className="px-2 py-2 text-right">Target (kg)</th>
                    <th className="px-2.5 py-2 text-right">Δ vs Target</th>
                    <th className="px-2 py-2 text-right">Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {mb.vehicleRows.map((r) => {
                    const isReserve = r.category === 'reserve';
                    const isSavings = !isReserve ? r.deltaVsTargetKg <= 0 : r.deltaVsTargetKg >= 0;
                    return (
                      <tr key={r.id} className={isReserve ? 'bg-emerald-50/50' : ''}>
                        <td className="px-2.5 py-2">
                          <div className="font-sans font-medium text-slate-900">{r.name}</div>
                          <div className="text-[10px] text-slate-500 mt-0.5">{r.basisFormula}</div>
                        </td>
                        <td className="px-2 py-2 text-orange-700">{r.requirementId}</td>
                        <td className="px-2 py-2 text-right text-slate-600">
                          {isReserve ? '—' : r.cbeKg.toFixed(3)}
                        </td>
                        <td className="px-2 py-2 text-right font-semibold text-slate-900">
                          {r.allocatedKg.toFixed(3)}
                        </td>
                        <td className="px-2 py-2 text-right text-slate-500">
                          {r.targetAllocatedKg.toFixed(3)}
                        </td>
                        <td
                          className={`px-2.5 py-2 text-right font-semibold ${
                            isSavings ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {r.deltaVsTargetKg >= 0 ? '+' : ''}
                          {r.deltaVsTargetKg.toFixed(3)} kg
                          <span className="block text-[10px] font-normal">
                            ({r.deltaVsTargetPct >= 0 ? '+' : ''}
                            {r.deltaVsTargetPct.toFixed(1)}%)
                          </span>
                        </td>
                        <td className="px-2 py-2 text-right text-slate-600">{r.sharePct.toFixed(1)}%</td>
                      </tr>
                    );
                  })}
                  <tr className="bg-slate-100 font-semibold text-slate-900 border-t border-slate-300">
                    <td className="px-2.5 py-2 font-sans">Reallocated Subsystems Total (+20% MGA)</td>
                    <td className="px-2 py-2 text-sky-700">MIN-MASS</td>
                    <td className="px-2 py-2 text-right">{mb.sumCbeKg.toFixed(3)}</td>
                    <td className="px-2 py-2 text-right text-sky-800">{mb.reallocatedTotalWithMgaKg.toFixed(3)}</td>
                    <td className="px-2 py-2 text-right text-slate-600">{mb.targetSubsystemsTotalKg.toFixed(3)}</td>
                    <td className="px-2.5 py-2 text-right text-emerald-700">
                      {(mb.reallocatedTotalWithMgaKg - mb.targetSubsystemsTotalKg) >= 0 ? '+' : ''}
                      {(mb.reallocatedTotalWithMgaKg - mb.targetSubsystemsTotalKg).toFixed(3)} kg
                    </td>
                    <td className="px-2 py-2 text-right">
                      {((mb.reallocatedTotalWithMgaKg / mb.targetTotalWetKg) * 100).toFixed(1)}%
                    </td>
                  </tr>
                  <tr className="bg-slate-900 text-white font-semibold">
                    <td className="px-2.5 py-2 font-sans">Total Vehicle vs. SRS Target Allocation Cap</td>
                    <td className="px-2 py-2 text-amber-300">FR-MIS-004</td>
                    <td className="px-2 py-2 text-right">{mb.sumCbeKg.toFixed(3)}</td>
                    <td className="px-2 py-2 text-right text-emerald-300">{mb.reallocatedTotalWithMgaKg.toFixed(3)}</td>
                    <td className="px-2 py-2 text-right">{mb.targetTotalWetKg.toFixed(3)}</td>
                    <td className="px-2.5 py-2 text-right text-emerald-300">
                      {mb.totalSavingsVsTargetKg >= 0 ? '−' : '+'}
                      {Math.abs(mb.totalSavingsVsTargetKg).toFixed(3)} kg ({mb.totalSavingsVsTargetKg >= 0 ? '−' : '+'}
                      {Math.abs(mb.totalSavingsVsTargetPct).toFixed(1)}%)
                    </td>
                    <td className="px-2 py-2 text-right">100.0%</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Subsystem Reallocated vs Target Visual Bar Comparison */}
            <div className="border border-slate-200 rounded bg-slate-50/70 p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                <span className="font-semibold uppercase tracking-wider text-slate-700">
                  Subsystem Comparison: Reallocated Minimum (+20% MGA) vs. Baseline Target
                </span>
                <div className="flex items-center gap-3 text-[10px] text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-3 bg-emerald-600 inline-block" /> Under Target
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-3 bg-amber-500 inline-block" /> Physics Growth (TPS)
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-3 bg-slate-300 inline-block" /> Baseline Target
                  </span>
                </div>
              </div>
              <div className="space-y-1.5">
                {mb.vehicleRows
                  .filter((r) => r.category !== 'reserve')
                  .map((r) => {
                    const maxVal = Math.max(
                      ...mb.vehicleRows
                        .filter((x) => x.category !== 'reserve')
                        .map((x) => Math.max(x.allocatedKg, x.targetAllocatedKg))
                    );
                    const reallocPct = Math.min(100, (r.allocatedKg / Math.max(0.1, maxVal)) * 100);
                    const targetPct = Math.min(100, (r.targetAllocatedKg / Math.max(0.1, maxVal)) * 100);
                    const underTarget = r.allocatedKg <= r.targetAllocatedKg;
                    return (
                      <div key={r.id} className="grid grid-cols-12 items-center gap-2 text-[11px] font-mono">
                        <div className="col-span-4 truncate font-sans text-slate-800">{r.name}</div>
                        <div className="col-span-6 space-y-0.5">
                          <div className="h-2 w-full bg-slate-200/70 overflow-hidden">
                            <div
                              className={`h-full ${underTarget ? 'bg-emerald-600' : 'bg-amber-500'}`}
                              style={{ width: `${reallocPct}%` }}
                            />
                          </div>
                          <div className="h-1.5 w-full bg-slate-200/40 overflow-hidden">
                            <div className="h-full bg-slate-400" style={{ width: `${targetPct}%` }} />
                          </div>
                        </div>
                        <div className="col-span-2 text-right tabular-nums text-[10px]">
                          <span className={underTarget ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
                            {r.allocatedKg.toFixed(2)}
                          </span>
                          <span className="text-slate-400"> / {r.targetAllocatedKg.toFixed(2)}</span>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>

          {/* Right Column: Right-Sized N2 Card + Single Probe Reallocation vs Target Table */}
          <div className="lg:col-span-4 space-y-5">
            {/* Right-Sized N2 Cold-Gas Card */}
            <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                <h3 className="text-sm font-semibold text-slate-900">N₂ Cold-Gas Supply (Needed + 20%)</h3>
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-1.5 text-[11px] font-mono text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={state.flight.autoSizeNitrogen20Pct}
                      onChange={(e) => updateFlight({ autoSizeNitrogen20Pct: e.target.checked })}
                      className="accent-orange-600"
                    />
                    Auto-Size
                  </label>
                  <CalcSourcesButton compact label="Calcs & Sources" onClick={() => setActiveCalcSection('trades-n2-supply')} />
                </div>
              </div>
              <div className="space-y-1.5 text-xs font-mono tabular-nums">
                <div className="flex justify-between text-slate-600">
                  <span>Raw Maneuvers (Sep+90°+180°):</span>
                  <span className="font-semibold text-slate-900">{(mb.n2NeededManeuverKg * 1000).toFixed(2)} g</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Usable N₂ (+20% Margin):</span>
                  <span className="font-semibold text-slate-900">{(mb.n2UsableWith20PctKg * 1000).toFixed(2)} g</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Residual Heel (20 bar + 2d leak):</span>
                  <span className="font-semibold text-slate-900">{(mb.n2ResidualHeelKg * 1000).toFixed(2)} g</span>
                </div>
                <div className="flex justify-between border-t border-slate-100 pt-1.5 text-slate-900 font-semibold">
                  <span>Total Right-Sized N₂:</span>
                  <span className="text-emerald-700">
                    {(mb.n2TotalRequiredKg * 1000).toFixed(2)} g ({mb.n2TankRequiredLitres.toFixed(4)} L)
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>End Tank Pressure:</span>
                  <span className={sim.gas.reserveKg >= 0 ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-semibold'}>
                    {sim.gas.remainingBar.toFixed(2)} bar (&gt;= {state.flight.tankMinBar} bar)
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Reduction vs Legacy 100 g:</span>
                  <span className="font-semibold text-orange-700">−{mb.n2SavingsVsLegacyPct.toFixed(1)}%</span>
                </div>
              </div>
            </div>

            {/* Single Probe Minimum-Mass Reallocation vs 2.000 kg Target */}
            <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Single Probe Reallocation vs Target</h3>
                  <div className="text-[10px] font-mono text-slate-500">
                    100% 3D-CF Cutout Interior (Zero Metal) · 5× LoC + 3D-CF SiPM Clamps
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono text-emerald-700 font-semibold">
                    −{mb.probeSavingsVsTargetPct.toFixed(1)}%
                  </span>
                  <CalcSourcesButton compact label="Calcs & Sources" onClick={() => setActiveCalcSection('trades-probe-mass')} />
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-[11px] font-mono tabular-nums text-left">
                  <thead className="border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-1.5 pr-1">Probe Element</th>
                      <th className="py-1.5 text-right">CBE</th>
                      <th className="py-1.5 text-right">+20%</th>
                      <th className="py-1.5 text-right">Target</th>
                      <th className="py-1.5 text-right">Δ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {mb.probeRows.map((p) => (
                      <tr key={p.id}>
                        <td className="py-1.5 pr-1 font-sans text-slate-800 leading-tight">{p.name}</td>
                        <td className="py-1.5 text-right text-slate-500">{(p.cbeKg * 1000).toFixed(0)}g</td>
                        <td className="py-1.5 text-right font-semibold text-slate-900">{(p.allocatedKg * 1000).toFixed(0)}g</td>
                        <td className="py-1.5 text-right text-slate-400">{(p.targetAllocatedKg * 1000).toFixed(0)}g</td>
                        <td
                          className={`py-1.5 text-right font-semibold ${
                            p.deltaVsTargetKg <= 0 ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {p.deltaVsTargetKg > 0 ? '+' : ''}
                          {(p.deltaVsTargetKg * 1000).toFixed(0)}g
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-slate-100 font-semibold text-slate-900 border-t border-slate-300">
                      <td className="py-1.5 pr-1 font-sans">Reallocated Probe Total</td>
                      <td className="py-1.5 text-right">{mb.probeSumCbeKg.toFixed(3)}</td>
                      <td className="py-1.5 text-right text-sky-800">{mb.probeSumAllocatedKg.toFixed(3)}</td>
                      <td className="py-1.5 text-right text-slate-500">{mb.targetProbeKg.toFixed(3)}</td>
                      <td className="py-1.5 text-right text-emerald-700">
                        −{(mb.probeSavingsVsTargetKg * 1000).toFixed(0)}g
                      </td>
                    </tr>
                    <tr className="bg-emerald-50/70">
                      <td className="py-1.5 pr-1 font-sans text-emerald-900">Unallocated Savings vs 2 kg</td>
                      <td className="py-1.5 text-right">—</td>
                      <td className="py-1.5 text-right font-semibold text-emerald-700">
                        +{(mb.probeReserveKg * 1000).toFixed(0)}g
                      </td>
                      <td className="py-1.5 text-right text-slate-400">8g</td>
                      <td className="py-1.5 text-right font-semibold text-emerald-700">
                        −{mb.probeSavingsVsTargetPct.toFixed(1)}%
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Individual Trade Study Explorer */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
        <div className="border-b border-slate-100 pb-3 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Interactive Single-Discipline Trade Study Explorer</h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Inspect or run coordinate-descent optimization on any individual discipline below.
            </p>
          </div>
          <CalcSourcesButton
            label={`Calculations & Sources (${study.id.toUpperCase()})`}
            onClick={() => setActiveCalcSection(STUDY_TO_CALC_SECTION[study.id] ?? 'trades-executive')}
          />
        </div>

        <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 rounded-lg">
          {TRADE_STUDIES.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setSelectedStudyId(st.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
                selectedStudyId === st.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {st.title}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 space-y-4">
            <div className="bg-slate-50 border border-slate-200 rounded p-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="font-semibold text-slate-900">{study.title}</span>
                <span className="text-slate-500">Closures: {study.closureIds.join(', ')}</span>
              </div>
              <p className="text-xs text-slate-700">{study.objectiveSummary}</p>
            </div>

            <div className="border border-slate-200 rounded divide-y divide-slate-100 text-xs font-mono tabular-nums">
              {study.variables.map((v) => (
                <div key={v.id} className="px-3 py-2 flex items-center justify-between">
                  <span className="font-sans text-slate-700">{v.label}</span>
                  <span>
                    Current: <strong>{v.getValue(state).toFixed(2)}</strong> {v.unit} ({v.min}–{v.max})
                  </span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <label className="flex items-center gap-2 text-xs text-slate-700">
                <span>Max iterations</span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={iterations}
                  onChange={(e) => setIterations(Math.max(1, Math.min(20, parseInt(e.target.value, 10) || 8)))}
                  className="w-16 px-2 py-1 border border-slate-300 rounded font-mono text-xs"
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  const res = runCoordinateOptimizer(study, state, iterations);
                  setOptOutput({ studyId: study.id, ...res });
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-sky-600 text-white rounded hover:bg-sky-700 transition-colors"
              >
                <Play className="w-3.5 h-3.5" />
                Run Single Study
              </button>
              {optOutput && optOutput.studyId === study.id && (
                <button
                  type="button"
                  onClick={() => applyFullState(optOutput.bestState)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-emerald-600 text-white rounded hover:bg-emerald-700 transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Apply Candidate
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-6 space-y-4">
            <div className="border border-slate-200 rounded overflow-hidden">
              <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                <span>Active State vs Optimized Candidate</span>
                <div className="flex items-center gap-2">
                  <span className={currentEval.feasible ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-semibold'}>
                    Active: {currentEval.feasible ? '✓ FEASIBLE' : '✕ INFEASIBLE'}
                  </span>
                  <CalcSourcesButton
                    compact
                    label="Calcs & Sources"
                    onClick={() => setActiveCalcSection(STUDY_TO_CALC_SECTION[study.id] ?? 'trades-executive')}
                  />
                </div>
              </div>
              <table className="w-full text-xs text-left font-mono tabular-nums">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-3 py-2">Metric</th>
                    <th className="px-3 py-2 text-right">Current</th>
                    <th className="px-3 py-2 text-right">Optimized</th>
                    <th className="px-3 py-2 text-right">Margin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {currentEval.metrics.map((m, idx) => {
                    const optM = optimizedEval?.metrics[idx];
                    return (
                      <tr key={m.label}>
                        <td className="px-3 py-2 font-sans text-slate-800">{m.label}</td>
                        <td className={`px-3 py-2 text-right ${m.ok ? 'text-slate-900' : 'text-rose-700 font-semibold'}`}>
                          {m.value}
                        </td>
                        <td className={`px-3 py-2 text-right ${optM ? (optM.ok ? 'text-emerald-700 font-semibold' : 'text-amber-700') : 'text-slate-400'}`}>
                          {optM ? optM.value : '—'}
                        </td>
                        <td className="px-3 py-2 text-right text-slate-600">{optM ? optM.margin : m.margin}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      <CalcSourcesModal sectionId={activeCalcSection} onClose={() => setActiveCalcSection(null)} />
    </div>
  );
};
