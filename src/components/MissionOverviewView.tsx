import React from 'react';
import { AlertTriangle, ArrowRight } from 'lucide-react';
import { useFreya } from '../context/FreyaContext';
import { MissionCanvasStage } from './MissionCanvasStage';
import { ControlDeck } from './ControlDeck';

export const MissionOverviewView: React.FC = () => {
  const { state, sim, frame } = useFreya();
  const duricrust = sim.penetration[1];

  return (
    <div className="space-y-6">
      <header className="rounded-xl border border-slate-200 bg-white p-5"><h1 className="text-2xl font-bold">Mission simulation · Config {state.configKey}</h1><p className="mt-2 text-sm text-slate-700">The interactive case shows one modeled capsule and its {state.mission.count} probe tracks. Controls change the numerical case, not the governing mission configuration. A result does not qualify flight hardware.</p></header>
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
              {sim.entry?.peakDecelG.toFixed(1)??'—'}
            </span>
            <span className="text-xs font-mono text-slate-500">g₀</span>
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-slate-600 tabular-nums">
            q_peak {sim.entry ? (sim.entry.peakQTotal / 1e6).toFixed(2) : '—'} MW/m²
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500">TPS Residual</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-mono font-semibold tabular-nums text-slate-900">
              {sim.thermalSoak?.minRemainingMm.toFixed(1)??'—'}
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
            Bulk {sim.thermalSoak?.peakBulkC.toFixed(0)??'—'} °C (lim {state.entryDesign.bulkLimitC} °C)
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500">Chute Extraction</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-mono font-semibold tabular-nums text-slate-900">
              M {sim.entry?.reached ? sim.entry.extractionMach.toFixed(2) : '—'}
            </span>
            <span className="text-xs font-mono text-slate-500">
              {sim.entry?.reached ? sim.entry.extractionQPa.toFixed(0) : '—'} Pa
            </span>
          </div>
          <div
            className={`mt-0.5 text-[11px] font-mono ${
              sim.entry?.pathfinderChuteEnvelopeOk ? 'text-emerald-700' : 'text-amber-700'
            }`}
          >
            {!sim.entry?.reached ? 'Extraction not reached' : sim.entry.pathfinderChuteEnvelopeOk ? 'Inside modeled screen' : 'Outside modeled screen'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500">Predicted duricrust depth</div>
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
          <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500">Model status</div>
          <p className="mt-1 font-semibold text-sm">{!sim.valid ? 'Invalid case' : !sim.coast.reached ? 'Entry not reached' : 'Screening only'}</p>
          <button
            type="button"
            onClick={() => window.location.assign('/?view=requirements')}
            className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-mono text-sky-700 hover:underline"
          >
            Open master requirements <ArrowRight className="w-3 h-3" />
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
                    <th className="px-3 py-2 text-right">Modeled Duricrust Depth</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {frame.probes.map((pr) => {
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
                        <td className="px-3 py-1.5 text-right">{pr.impactSpeedMps?.toFixed(2)??'—'}</td>
                        <td className="px-3 py-1.5 text-right">{pr.status==='landed' ? (duricrust.ponceletDepthM * 100).toFixed(1)+' cm' : '—'}</td>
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

      <nav className="flex flex-wrap gap-4 rounded-xl border border-slate-200 bg-white p-4 text-sm font-semibold text-sky-800" aria-label="Follow-on model tools">
        <a className="underline" href="/?view=science">Probe animation</a>
        <a className="underline" href="/?view=science&science=assay">Pressure simulation</a>
        <a className="underline" href="/?view=flight">Flight &amp; EDL</a>
        <a className="underline" href="/?view=flight&flight=trades">Current trade studies</a>
      </nav>
    </div>
  );
};
