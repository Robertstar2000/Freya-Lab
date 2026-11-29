import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useFreya } from '../context/FreyaContext';
import { computePenetrationCases } from '../physics/flightEngine';
import { PENETRATOR_ANALOGS, SIPM_CATALOG } from '../physics/heritageMissions';
import { ParamSlider } from './ControlDeck';
import type { ScienceProtocolId, SiPmId } from '../types/freya';

export const ProbeScienceSection: React.FC = () => {
  const { state, sim, updateMission, updateSoil, updateScience } = useFreya();
  const [sweepHoverV, setSweepHoverV] = useState<number | null>(null);

  const repSpeed = sim.descent?.probes[0]?.impactSpeedMps ?? sim.screening.probeTerminalMps;

  // Compute speed sweep 20..160 m/s for Poncelet across Sand, Duricrust, Sandstone
  const speedSweep = useMemo(() => {
    const pts = [];
    for (let v = 20; v <= 160; v += 5) {
      const res = computePenetrationCases(v, state.mission.probeKg, state.soil);
      pts.push({
        v,
        sandCm: res[0].ponceletDepthM * 100,
        soilCm: res[1].ponceletDepthM * 100,
        rockCm: res[2].ponceletDepthM * 100,
      });
    }
    return pts;
  }, [state.mission.probeKg, state.soil]);

  const maxDepthCm = Math.max(30, ...speedSweep.map((p) => p.sandCm));

  return (
    <div className="space-y-6">
      {/* Section 1: Subsurface Penetration Physics */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Subsurface Impact & Regolith Penetration Physics
            </h2>
            <p className="text-xs text-slate-600 mt-0.5 max-w-3xl">
              Analytical Poncelet stopping (<span className="font-mono">F = a + bv²</span>) cross-checked against
              Sandia/Young empirical penetration (<span className="font-mono">SAND97-2426</span>) across Soft Sand,
              Cohesive Duricrust (InSight HP³ lesson), and Basaltic Sandstone.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-600 tabular-nums">
            P1 Impact: {repSpeed.toFixed(1)} m/s · Obliquity {state.soil.obliquityDeg}° · Mass {state.mission.probeKg.toFixed(2)} kg
          </span>
        </div>

        {/* 3 Regolith Case Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {sim.penetration.map((pc) => (
            <div key={pc.id} className="border border-slate-200 rounded-lg p-4 bg-slate-50/50 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">{pc.label}</h3>
                <span
                  className={`text-[11px] font-mono font-semibold ${
                    pc.reachesSampleZone2to5Cm && !pc.exceedsProbeLength
                      ? 'text-emerald-700'
                      : pc.exceedsProbeLength
                        ? 'text-amber-700'
                        : 'text-rose-700'
                  }`}
                >
                  {pc.exceedsProbeLength
                    ? '▲ EXCEEDS 20cm BODY'
                    : pc.reachesSampleZone2to5Cm
                      ? '● REACHES 2–5cm ZONE'
                      : '▲ SHALLOW (<2cm)'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
                <div>
                  <div className="text-[10px] text-slate-500">PONCELET DEPTH</div>
                  <div className="text-base font-semibold text-slate-900">{(pc.ponceletDepthM * 100).toFixed(2)} cm</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">SANDIA / YOUNG</div>
                  <div className="text-base font-semibold text-sky-800">{(pc.youngDepthM * 100).toFixed(2)} cm</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">PEAK DECEL</div>
                  <div className="font-semibold text-slate-800">{pc.peakDecelG.toFixed(0)} g₀</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">STOPPING TIME</div>
                  <div className="font-semibold text-slate-800">{pc.stoppingTimeMs.toFixed(2)} ms</div>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200">
                <ParamSlider
                  label="Bearing Resistance"
                  value={pc.resistanceMPa}
                  min={pc.id === 'sand' ? 0.1 : pc.id === 'soil' ? 0.5 : 5}
                  max={pc.id === 'sand' ? 2.0 : pc.id === 'soil' ? 10 : 40}
                  step={pc.id === 'sand' ? 0.05 : pc.id === 'soil' ? 0.25 : 1}
                  unit="MPa"
                  onChange={(v) => {
                    if (pc.id === 'sand') updateSoil({ sandResistanceMPa: v });
                    else if (pc.id === 'soil') updateSoil({ soilResistanceMPa: v });
                    else updateSoil({ sandstoneResistanceMPa: v });
                  }}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Speed Sweep Chart + Penetrator Analogs */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Poncelet Penetration Depth vs Impact Speed (20–160 m/s)
              </h3>
              {sweepHoverV !== null && (
                <span className="text-xs font-mono bg-slate-900 text-white px-2 py-0.5 rounded">
                  v = {sweepHoverV} m/s
                </span>
              )}
            </div>
            <svg
              viewBox="0 0 540 242"
              className="w-full h-auto bg-slate-50 rounded border border-slate-200 cursor-crosshair"
              onMouseMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const x = ((e.clientX - rect.left) / rect.width) * 540;
                const v = Math.round(20 + ((x - 56) / 462) * 140);
                setSweepHoverV(Math.max(20, Math.min(160, v)));
              }}
              onMouseLeave={() => setSweepHoverV(null)}
            >
              {/* Horizontal grid lines & Y-axis scale numbers (Depth cm) */}
              {[0, 0.25, 0.5, 0.75, 1].map((f) => {
                const y = 186 - f * 154;
                return (
                  <g key={f}>
                    {f > 0 && <line x1={56} y1={y} x2={518} y2={y} stroke="#e2e8f0" strokeWidth={1} />}
                    <line x1={51} y1={y} x2={56} y2={y} stroke="#94a3b8" strokeWidth={1} />
                    <text x={48} y={y + 3} textAnchor="end" fontSize={8.5} fill="#475569" fontFamily="IBM Plex Mono">
                      {(maxDepthCm * f).toFixed(0)}
                    </text>
                  </g>
                );
              })}

              {/* Vertical grid lines & X-axis scale numbers (Impact Speed m/s) */}
              {[20, 40, 60, 80, 100, 120, 140, 160].map((vTick) => {
                const x = 56 + ((vTick - 20) / 140) * 462;
                return (
                  <g key={vTick}>
                    {vTick > 20 && <line x1={x} y1={32} x2={x} y2={186} stroke="#e2e8f0" strokeWidth={1} />}
                    <line x1={x} y1={186} x2={x} y2={191} stroke="#94a3b8" strokeWidth={1} />
                    <text x={x} y={203} textAnchor="middle" fontSize={8.5} fill="#475569" fontFamily="IBM Plex Mono">
                      {vTick}
                    </text>
                  </g>
                );
              })}

              {/* Benner 2-5 cm target band */}
              {(() => {
                const y5 = 186 - (5 / maxDepthCm) * 154;
                const y2 = 186 - (2 / maxDepthCm) * 154;
                return (
                  <rect x={56} y={y5} width={462} height={Math.max(2, y2 - y5)} fill="rgba(16,185,129,0.18)" />
                );
              })()}

              {/* Axes */}
              <line x1={56} y1={32} x2={56} y2={186} stroke="#94a3b8" strokeWidth={1.2} />
              <line x1={56} y1={186} x2={518} y2={186} stroke="#94a3b8" strokeWidth={1.2} />

              {/* Y-axis Title */}
              <text
                x={14}
                y={109}
                textAnchor="middle"
                fontSize={9}
                fontWeight={600}
                fill="#475569"
                fontFamily="IBM Plex Mono"
                transform="rotate(-90 14 109)"
              >
                Penetration Depth (cm)
              </text>

              {/* Curves */}
              {(['sandCm', 'soilCm', 'rockCm'] as const).map((key, idx) => {
                const colors = ['#d97706', '#0284c7', '#475569'];
                return (
                  <path
                    key={key}
                    fill="none"
                    stroke={colors[idx]}
                    strokeWidth={2}
                    d={speedSweep
                      .map((pt, i) => {
                        const x = 56 + ((pt.v - 20) / 140) * 462;
                        const y = 186 - (Math.min(maxDepthCm, pt[key]) / maxDepthCm) * 154;
                        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                      })
                      .join(' ')}
                  />
                );
              })}

              {/* Current probe impact speed marker */}
              {(() => {
                const vx = Math.max(56, Math.min(518, 56 + ((repSpeed - 20) / 140) * 462));
                return (
                  <>
                    <line x1={vx} y1={26} x2={vx} y2={186} stroke="#0f172a" strokeDasharray="3 3" strokeWidth={1.3} />
                    <text x={vx} y={20} textAnchor="middle" fontSize={9.5} fontWeight={600} fill="#0f172a" fontFamily="IBM Plex Mono">
                      Active {repSpeed.toFixed(1)} m/s
                    </text>
                  </>
                );
              })()}

              <text x={287} y={219} textAnchor="middle" fontSize={9} fontWeight={600} fill="#475569" fontFamily="IBM Plex Mono">
                Impact Speed (m/s)
              </text>
              <text x={287} y={233} textAnchor="middle" fontSize={8.5} fill="#64748b" fontFamily="IBM Plex Mono">
                Sand (Amber) · Duricrust (Blue) · Sandstone (Slate) · Green Band: 2–5 cm Sample Zone
              </text>
            </svg>
          </div>

          <div className="lg:col-span-6 space-y-2">
            <h3 className="text-sm font-semibold text-slate-900">
              Comparative Planetary Penetrator Heritage & Cautionary Data
            </h3>
            <div className="overflow-x-auto border border-slate-200 rounded">
              <table className="w-full text-xs text-left font-mono tabular-nums">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-2.5 py-2">Program</th>
                    <th className="px-2.5 py-2 text-right">Mass</th>
                    <th className="px-2.5 py-2 text-right">Speed</th>
                    <th className="px-2.5 py-2 text-right">Depth</th>
                    <th className="px-2.5 py-2">Disposition</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {PENETRATOR_ANALOGS.map((pa) => (
                    <tr key={pa.id} className={pa.id === 'ds2' ? 'bg-rose-50/60' : ''}>
                      <td className="px-2.5 py-1.5 font-sans font-medium text-slate-900">{pa.name}</td>
                      <td className="px-2.5 py-1.5 text-right">{pa.massKg} kg</td>
                      <td className="px-2.5 py-1.5 text-right">{pa.impactMps} m/s</td>
                      <td className="px-2.5 py-1.5 text-right">
                        {pa.depthRangeM[0] === pa.depthRangeM[1]
                          ? `${pa.depthRangeM[0]} m`
                          : `${pa.depthRangeM[0]}–${pa.depthRangeM[1]} m`}
                      </td>
                      <td className="px-2.5 py-1.5 font-sans text-[11px] text-slate-700">{pa.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Section 2: Benner Nov 12 Science Package, SiPM & 72h Energy Closure */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Science Package Trade (Benner Nov 12 Outline & FR-PRB-SEQ-001..014)
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Compare candidate assay architectures, mandatory blank/killed controls, and Mars Sol battery closure.
              </p>
            </div>
          </div>

          {/* Interactive Protocol Selector */}
          <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 rounded-lg">
            {(
              [
                ['gas-trap', 'Slide 4 · Sealed Gas & Trap (³H₂ / ¹⁴CO)'],
                ['extract', 'Slide 3 · Incubation & Extraction'],
                ['oxidant', '2028 Alternate Oxidant Screen'],
              ] as [ScienceProtocolId, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => updateScience({ protocol: id })}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
                  state.science.protocol === id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="border border-slate-200 rounded p-3 space-y-1.5">
              <div className="font-mono text-[11px] uppercase text-sky-700 font-semibold">
                Probe Mechanical Sequence (FR-MIS-025..032)
              </div>
              <ul className="space-y-1 text-slate-700 list-disc list-inside">
                <li>3 radial spring anchor pins at 120° resist auger torque</li>
                <li>Single axial nose auger lifts regolith to 7-tube carousel</li>
                <li>Per-tube ultrasonic transducer verifies regolith mass</li>
                <li>3 micro-photosensors + separate gas routing to SiPM</li>
              </ul>
            </div>
            <div className="border border-slate-200 rounded p-3 space-y-1.5">
              <div className="font-mono text-[11px] uppercase text-amber-700 font-semibold">
                Viking / Phoenix Abiotic Control Rules (FR-BIO-002)
              </div>
              <ul className="space-y-1 text-slate-700 list-disc list-inside">
                <li>Separate test, heat-killed, matrix, &amp; no-soil control tubes</li>
                <li>Acidification check discriminates carbonate abiotic release</li>
                <li>Perchlorate/superoxide screen avoids Viking GEx/LR ambiguity</li>
                <li>Raw calibrated records returned; no onboard "life" verdict</li>
              </ul>
            </div>
          </div>

          {/* SiPM Detector Selector */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-800">
              SiPM Scintillation Readout Candidate Comparison (C-Series / NUV-HD)
            </div>
            <div className="overflow-x-auto border border-slate-200 rounded">
              <table className="w-full text-xs text-left font-mono tabular-nums">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-2.5 py-2">Select</th>
                    <th className="px-2.5 py-2">Part</th>
                    <th className="px-2.5 py-2 text-right">Area</th>
                    <th className="px-2.5 py-2 text-right">PDE</th>
                    <th className="px-2.5 py-2 text-right">DCR @ 21°C</th>
                    <th className="px-2.5 py-2 text-right">Temp Limit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {SIPM_CATALOG.map((sp) => {
                    const selected = state.science.sipmId === sp.id;
                    return (
                      <tr
                        key={sp.id}
                        onClick={() => updateScience({ sipmId: sp.id as SiPmId })}
                        className={`cursor-pointer transition-colors ${selected ? 'bg-sky-50' : 'hover:bg-slate-50'}`}
                      >
                        <td className="px-2.5 py-1.5">
                          <input
                            type="radio"
                            name="sipm-select"
                            checked={selected}
                            onChange={() => updateScience({ sipmId: sp.id as SiPmId })}
                          />
                        </td>
                        <td className="px-2.5 py-1.5 font-sans font-medium text-slate-900">
                          {sp.vendor} {sp.partNumber}
                        </td>
                        <td className="px-2.5 py-1.5 text-right">{sp.activeAreaMm2} mm²</td>
                        <td className="px-2.5 py-1.5 text-right">{sp.pdePeakPct}%</td>
                        <td className="px-2.5 py-1.5 text-right">{sp.darkCount21CKhz} kHz</td>
                        <td className="px-2.5 py-1.5 text-right">
                          {sp.operatingTempC[0]}..+{sp.operatingTempC[1]}°C
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Energy Closure & UHF Proximity Link Budget */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">72-Hour Surface Energy & Sol Closure</h3>
              <span
                className={`text-xs font-mono font-semibold inline-flex items-center gap-1 ${
                  sim.scienceEval.residualEnergyWh >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {sim.scienceEval.residualEnergyWh >= 0 ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5" />
                )}
                {sim.scienceEval.residualEnergyWh.toFixed(2)} Wh residual
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums bg-slate-50 p-3 rounded border border-slate-200">
              <div>Operation: {state.mission.operationHours} h ({sim.scienceEval.availableSols.toFixed(2)} sols)</div>
              <div>1–5 Sols: {sim.scienceEval.coversOneSol ? 'Covers 1 sol' : 'Short of 1 sol'}</div>
              <div>Base Load: {sim.scienceEval.screenLoadWh.toFixed(2)} Wh</div>
              <div>Heater Load: {sim.scienceEval.heaterLoadWh.toFixed(2)} Wh</div>
              <div>Total Load: {sim.scienceEval.totalEnergyRequiredWh.toFixed(2)} Wh</div>
              <div>SiPM DCR: {(sim.scienceEval.sipmDarkCountHz / 1000).toFixed(0)} kHz</div>
            </div>

            <ParamSlider
              label="Probe Usable Battery"
              value={state.mission.energyWh}
              min={10}
              max={45}
              step={1}
              unit="Wh"
              onChange={(v) => updateMission({ energyWh: v })}
            />
            <ParamSlider
              label="Operation Timeline"
              value={state.mission.operationHours}
              min={12}
              max={140}
              step={4}
              unit="h"
              onChange={(v) => updateMission({ operationHours: v })}
            />
            <ParamSlider
              label="Assay Enclosure Temp"
              value={state.science.enclosureTempC}
              min={-45}
              max={25}
              step={1}
              unit="°C"
              onChange={(v) => updateScience({ enclosureTempC: v })}
            />
          </div>

          {/* UHF Link Budget */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">400 MHz Electra UHF Proximity Link</h3>
              <span className="text-xs font-mono font-semibold text-emerald-700">
                +{sim.linkEval.linkMarginDb.toFixed(1)} dB margin
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums bg-slate-50 p-3 rounded border border-slate-200">
              <div>FSPL: {sim.linkEval.fsplDb.toFixed(1)} dB</div>
              <div>RX Power: {sim.linkEval.rxDbm.toFixed(1)} dBm</div>
              <div>Rate: {sim.linkEval.dataRateKbps} kbps</div>
              <div>Pass Vol: {sim.linkEval.dataPerPassMB.toFixed(1)} MB/pass</div>
              <div>Buffer: {state.mission.bufferMB} MB</div>
              <div>Passes: {sim.linkEval.bufferPassesToClear.toFixed(1)} passes</div>
            </div>

            <ParamSlider
              label="UHF TX Power"
              value={state.mission.rfW}
              min={1}
              max={25}
              step={1}
              unit="W"
              onChange={(v) => updateMission({ rfW: v })}
            />
            <ParamSlider
              label="Slant Range to Orbiter"
              value={state.mission.rangeKm}
              min={250}
              max={1200}
              step={25}
              unit="km"
              onChange={(v) => updateMission({ rangeKm: v })}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
