import React from 'react';
import { AlertTriangle, CheckCircle2, ArrowRight } from 'lucide-react';
import { useFreya } from '../context/FreyaContext';
import { MissionCanvasStage } from './MissionCanvasStage';
import { ControlDeck } from './ControlDeck';
import { HERITAGE_MISSIONS } from '../physics/heritageMissions';

export const MissionOverviewView: React.FC = () => {
  const { state, sim, frame, syncedRequirements, setActiveView, setScienceSubTab } = useFreya();

  const passCount = syncedRequirements.filter((r) => r.liveStatus === 'PASS').length;
  const shortfallCount = syncedRequirements.filter((r) => r.liveStatus === 'SHORTFALL').length;
  const duricrust = sim.penetration[1];

  return (
    <div className="space-y-6">
      {/* Live Physics Telemetry Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500">De-Orbit Δv</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-mono font-semibold tabular-nums text-slate-900">
              {sim.deliveredDv.toFixed(1)}
            </span>
            <span className="text-xs font-mono text-slate-500">m/s</span>
          </div>
          <div className={`mt-0.5 text-[11px] font-mono ${sim.dvMarginMps >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
            {sim.dvMarginMps >= 0 ? '●' : '▲'} {sim.dvMarginMps >= 0 ? '+' : ''}
            {sim.dvMarginMps.toFixed(1)} m/s vs {state.flight.propReservePct}% rsv
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500">Peak Entry Load</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-mono font-semibold tabular-nums text-slate-900">
              {(sim.entry?.peakDecelG ?? 0).toFixed(1)}
            </span>
            <span className="text-xs font-mono text-slate-500">g₀</span>
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-slate-600 tabular-nums">
            q_peak {((sim.entry?.peakQTotal ?? 0) / 1e6).toFixed(2)} MW/m²
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500">TPS Residual</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-mono font-semibold tabular-nums text-slate-900">
              {(sim.thermalSoak?.minRemainingMm ?? 0).toFixed(1)}
            </span>
            <span className="text-xs font-mono text-slate-500">mm</span>
          </div>
          <div
            className={`mt-0.5 text-[11px] font-mono ${
              (sim.thermalSoak?.minRemainingMm ?? 0) >= state.entryDesign.minResidualMm
                ? 'text-emerald-700'
                : 'text-rose-700'
            }`}
          >
            Bulk {(sim.thermalSoak?.peakBulkC ?? 0).toFixed(0)} °C (lim {state.entryDesign.bulkLimitC} °C)
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500">Chute Extraction</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-mono font-semibold tabular-nums text-slate-900">
              M {(sim.entry?.extractionMach ?? 0).toFixed(2)}
            </span>
            <span className="text-xs font-mono text-slate-500">
              {(sim.entry?.extractionQPa ?? 0).toFixed(0)} Pa
            </span>
          </div>
          <div
            className={`mt-0.5 text-[11px] font-mono ${
              sim.entry?.pathfinderChuteEnvelopeOk ? 'text-emerald-700' : 'text-amber-700'
            }`}
          >
            {sim.entry?.pathfinderChuteEnvelopeOk ? '● Inside DGB Box' : '▲ Outside DGB Box'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500">Duricrust Depth</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-mono font-semibold tabular-nums text-slate-900">
              {(duricrust.ponceletDepthM * 100).toFixed(1)}
            </span>
            <span className="text-xs font-mono text-slate-500">cm</span>
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-slate-600 tabular-nums">
            {duricrust.impactSpeedMps.toFixed(1)} m/s · {duricrust.peakDecelG.toFixed(0)} g₀
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500">SRS Live Sync</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-mono font-semibold tabular-nums text-slate-900">
              {passCount}
            </span>
            <span className="text-xs font-mono text-slate-500">pass</span>
            {shortfallCount > 0 && (
              <span className="text-xs font-mono text-rose-700 ml-1">· {shortfallCount} shortfall</span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setActiveView('requirements')}
            className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-mono text-sky-700 hover:underline"
          >
            Open SRS Document <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Simulation Warnings Banner (if any active coupled constraint fails) */}
      {sim.warnings.length > 0 && (
        <div className="bg-amber-50 border border-amber-300 rounded-lg p-3.5 text-xs text-amber-950">
          <div className="flex items-center gap-2 font-semibold text-amber-900 mb-1">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700" />
            Active Physics & Margin Advisories ({sim.warnings.length})
          </div>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1 list-disc list-inside text-amber-900/90">
            {sim.warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Main Split Stage: 60fps Orbital Mission Simulation Viewport + Coupled Parameter Deck */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 space-y-4">
          <MissionCanvasStage />

          {/* Live Per-Probe Descent & Emplacement Status Table */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-800 uppercase tracking-wider font-mono">
                Live Probe & Carrier Deployment State (T+{frame.physicalTimeSec.toFixed(1)} s)
              </h3>
              <span className="text-xs font-mono text-slate-500">
                Carrier: {frame.carrierStatus.toUpperCase()} · {frame.carrierAltM.toFixed(0)} m ·{' '}
                {frame.carrierSpeedMps.toFixed(1)} m/s
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 font-mono text-slate-600">
                  <tr>
                    <th className="px-3 py-2">Probe</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2 text-right">Altitude (m)</th>
                    <th className="px-3 py-2 text-right">Speed (m/s)</th>
                    <th className="px-3 py-2 text-right">Drift (m)</th>
                    <th className="px-3 py-2 text-right">Impact (m/s)</th>
                    <th className="px-3 py-2 text-right">Duricrust Depth</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {frame.probes.map((pr) => {
                    const track = sim.descent?.probes.find((d) => d.id === pr.id);
                    const impV = pr.impactSpeedMps ?? track?.impactSpeedMps ?? sim.screening.probeTerminalMps;
                    return (
                      <tr key={pr.id} className="hover:bg-slate-50">
                        <td className="px-3 py-1.5 font-semibold text-slate-900">Probe {pr.id}</td>
                        <td className="px-3 py-1.5">
                          <span
                            className={
                              pr.status === 'landed'
                                ? 'text-emerald-700'
                                : pr.status === 'descending'
                                  ? 'text-sky-700'
                                  : 'text-slate-500'
                            }
                          >
                            {pr.status === 'landed' ? '● LANDED' : pr.status === 'descending' ? '▼ DESCENDING' : '○ STOWED'}
                          </span>
                        </td>
                        <td className="px-3 py-1.5 text-right">{pr.altM.toFixed(1)}</td>
                        <td className="px-3 py-1.5 text-right">{pr.speedMps.toFixed(2)}</td>
                        <td className="px-3 py-1.5 text-right">{pr.xOffsetM.toFixed(1)}</td>
                        <td className="px-3 py-1.5 text-right">{impV.toFixed(2)}</td>
                        <td className="px-3 py-1.5 text-right">{(duricrust.ponceletDepthM * 100).toFixed(1)} cm</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="xl:col-span-4">
          <ControlDeck />
        </div>
      </div>

      {/* Heritage Mission Reference Anchor Strip */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Mars Heritage Benchmarks & Lessons Applied to FREYA
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Successful NASA 70° sphere-cone EDL & UHF relay missions anchor FREYA’s assumptions; Deep Space 2 is retained strictly as an unsuccessful cautionary case.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => {
                setScienceSubTab('animation');
                setActiveView('science');
              }}
              className="text-xs font-medium text-emerald-700 hover:underline inline-flex items-center gap-1"
            >
              Open Probe Science Sim <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setScienceSubTab('assay');
                setActiveView('science');
              }}
              className="text-xs font-medium text-emerald-700 hover:underline inline-flex items-center gap-1"
            >
              Open Option A Soil Assay Sim <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setActiveView('flight')}
              className="text-xs font-medium text-sky-700 hover:underline inline-flex items-center gap-1"
            >
              Compare Flight &amp; EDL Curves <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {HERITAGE_MISSIONS.slice(0, 4).map((hm) => (
            <div key={hm.id} className="border border-slate-200 rounded p-3.5 bg-slate-50/50 space-y-2">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="font-semibold text-slate-900">{hm.name}</span>
                <span className="text-emerald-700 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> {hm.year}
                </span>
              </div>
              <div className="text-[11px] font-mono text-slate-600 tabular-nums">
                {hm.diameterM} m · {hm.tpsMaterial} ({hm.tpsThicknessMm} mm) · M {hm.chuteDeployMach}
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">{hm.keyLessonForFreya}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
