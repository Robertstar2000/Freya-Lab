import React, { useMemo, useState } from 'react';
import { useFreya } from '../context/FreyaContext';
import { DGB_CHUTE_ENVELOPE, HERITAGE_MISSIONS } from '../physics/heritageMissions';
import { ParamSlider } from './ControlDeck';

export const FlightEdlSection: React.FC = () => {
  const { state, sim, updateMission, updateFlight, updateEntryDesign } = useFreya();
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [soakHoverIdx, setSoakHoverIdx] = useState<number | null>(null);

  const entryRows = sim.entry?.rows ?? [];
  const soakTrace = sim.thermalSoak?.trace ?? [];

  // Downsample entryRows cleanly to <= 120 points for fast crisp SVG rendering
  const sampledEntry = useMemo(() => {
    if (entryRows.length <= 120) return entryRows;
    const step = Math.ceil(entryRows.length / 120);
    return entryRows.filter((_, i) => i % step === 0 || i === entryRows.length - 1);
  }, [entryRows]);

  const sampledSoak = useMemo(() => {
    if (soakTrace.length <= 120) return soakTrace;
    const step = Math.ceil(soakTrace.length / 120);
    return soakTrace.filter((_, i) => i % step === 0 || i === soakTrace.length - 1);
  }, [soakTrace]);

  const maxT = sampledEntry[sampledEntry.length - 1]?.t || 1;
  const maxQ = Math.max(1e4, ...sampledEntry.map((r) => r.qCenter));
  const maxG = Math.max(1, ...sampledEntry.map((r) => r.loadG));
  const maxV = Math.max(100, ...sampledEntry.map((r) => r.airV));

  const maxSoakT = sampledSoak[sampledSoak.length - 1]?.t || 1;
  const maxSurfC = Math.max(300, ...sampledSoak.map((r) => r.surfaceC));

  const hoveredEntry = hoverIdx !== null && sampledEntry[hoverIdx] ? sampledEntry[hoverIdx] : null;
  const hoveredSoak = soakHoverIdx !== null && sampledSoak[soakHoverIdx] ? sampledSoak[soakHoverIdx] : null;

  const chuteHeritage = HERITAGE_MISSIONS.filter((h) => h.chuteDeployMach > 0);

  return (
    <div className="space-y-6">
      {/* Header & Summary */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Flight Dynamics, Aerothermal Heating & EDL Qualification Envelope
            </h2>
            <p className="text-xs text-slate-600 mt-1 max-w-3xl">
              RK4 variable-mass de-orbit burn, 2-body coast to 125 km Mars entry interface, Sutton-Graves convective +
              Tauber-Sutton CO₂ radiative heating, SLA-561V ablation with 300 s thermal soak, and supersonic DGB chute
              comparison against Viking, Pathfinder, MER, Phoenix, and MSL.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500">
            Config {state.configKey} · Entry Mass {sim.entryMassKg.toFixed(2)} kg · β = {sim.screening.ballisticCoeff.toFixed(1)} kg/m²
          </span>
        </div>
      </div>

      {/* Interactive Dual Aerothermal & Entry Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 1: Heat Flux & Load-G vs Time */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Entry Heat Flux (MW/m²) & Deceleration (g₀)
              </h3>
              <p className="text-[11px] font-mono text-slate-500">
                Solid: Total Stagnation Flux · Dashed: Convective Only · Blue: Deceleration g₀
              </p>
            </div>
            {hoveredEntry && (
              <div className="text-[11px] font-mono tabular-nums bg-slate-900 text-slate-100 px-2.5 py-1 rounded">
                t={hoveredEntry.t.toFixed(1)}s · {(hoveredEntry.qCenter / 1e6).toFixed(2)} MW/m² · {hoveredEntry.loadG.toFixed(1)} g₀
              </div>
            )}
          </div>

          <div className="relative">
            <svg
              viewBox="0 0 540 230"
              className="w-full h-auto cursor-crosshair select-none bg-slate-50 rounded border border-slate-200"
              onMouseMove={(e) => {
                if (!sampledEntry.length) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const relX = (e.clientX - rect.left) / rect.width;
                const idx = Math.max(0, Math.min(sampledEntry.length - 1, Math.round(((relX * 540 - 46) / 474) * (sampledEntry.length - 1))));
                setHoverIdx(idx);
              }}
              onMouseLeave={() => setHoverIdx(null)}
            >
              {/* Grid lines */}
              {[0.25, 0.5, 0.75, 1].map((f) => {
                const y = 195 - f * 165;
                return (
                  <g key={f}>
                    <line x1={46} y1={y} x2={520} y2={y} stroke="#e2e8f0" strokeWidth={1} />
                    <text x={42} y={y + 4} textAnchor="end" fontSize={9} fill="#64748b" fontFamily="IBM Plex Mono">
                      {((maxQ * f) / 1e6).toFixed(2)}
                    </text>
                  </g>
                );
              })}
              {/* Axes */}
              <line x1={46} y1={30} x2={46} y2={195} stroke="#94a3b8" strokeWidth={1.2} />
              <line x1={46} y1={195} x2={520} y2={195} stroke="#94a3b8" strokeWidth={1.2} />

              {sampledEntry.length > 1 && (
                <>
                  {/* Total heat flux */}
                  <path
                    fill="none"
                    stroke="#ea580c"
                    strokeWidth={2}
                    d={sampledEntry
                      .map((r, i) => {
                        const x = 46 + (r.t / maxT) * 474;
                        const y = 195 - (r.qCenter / maxQ) * 165;
                        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                      })
                      .join(' ')}
                  />
                  {/* Convective component */}
                  <path
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth={1.5}
                    strokeDasharray="4 3"
                    d={sampledEntry
                      .map((r, i) => {
                        const x = 46 + (r.t / maxT) * 474;
                        const y = 195 - (r.qConv / maxQ) * 165;
                        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                      })
                      .join(' ')}
                  />
                  {/* Decel G */}
                  <path
                    fill="none"
                    stroke="#0284c7"
                    strokeWidth={2}
                    d={sampledEntry
                      .map((r, i) => {
                        const x = 46 + (r.t / maxT) * 474;
                        const y = 195 - (r.loadG / maxG) * 165;
                        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                      })
                      .join(' ')}
                  />
                </>
              )}

              {hoveredEntry && (
                <line
                  x1={46 + (hoveredEntry.t / maxT) * 474}
                  y1={24}
                  x2={46 + (hoveredEntry.t / maxT) * 474}
                  y2={195}
                  stroke="#0f172a"
                  strokeWidth={1}
                  strokeDasharray="3 3"
                />
              )}

              <text x={280} y={218} textAnchor="middle" fontSize={10} fill="#475569" fontFamily="IBM Plex Mono">
                Entry Elapsed Time (0 → {maxT.toFixed(0)} s)
              </text>
            </svg>
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums pt-1">
            <div className="bg-slate-50 p-2 rounded border border-slate-200">
              <div className="text-[10px] text-slate-500">CONVECTIVE PEAK</div>
              <div className="font-semibold text-slate-900">{((sim.entry?.peakQConv ?? 0) / 1e6).toFixed(3)} MW/m²</div>
            </div>
            <div className="bg-slate-50 p-2 rounded border border-slate-200">
              <div className="text-[10px] text-slate-500">RADIATIVE PEAK</div>
              <div className="font-semibold text-slate-900">{((sim.entry?.peakQRad ?? 0) / 1e6).toFixed(3)} MW/m²</div>
            </div>
            <div className="bg-slate-50 p-2 rounded border border-slate-200">
              <div className="text-[10px] text-slate-500">PEAK DECEL / V_EI</div>
              <div className="font-semibold text-slate-900">
                {(sim.entry?.peakDecelG ?? 0).toFixed(1)} g₀ · {sim.coast.entryV.toFixed(0)} m/s
              </div>
            </div>
          </div>
        </div>

        {/* Chart 2: SLA-561V Surface & Bondline Bulk Temp + Soak */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                SLA-561V Ablative Response & {state.entryDesign.soakSec}s Post-Entry Soak
              </h3>
              <p className="text-[11px] font-mono text-slate-500">
                Red: Peak Surface (°C) · Teal: Bondline Bulk (°C) · Limit: {state.entryDesign.bulkLimitC} °C
              </p>
            </div>
            {hoveredSoak && (
              <div className="text-[11px] font-mono tabular-nums bg-slate-900 text-slate-100 px-2.5 py-1 rounded">
                t={hoveredSoak.t.toFixed(0)}s · Surf {hoveredSoak.surfaceC.toFixed(0)}°C · Bulk {hoveredSoak.bulkC.toFixed(1)}°C
              </div>
            )}
          </div>

          <svg
            viewBox="0 0 540 230"
            className="w-full h-auto cursor-crosshair select-none bg-slate-50 rounded border border-slate-200"
            onMouseMove={(e) => {
              if (!sampledSoak.length) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const relX = (e.clientX - rect.left) / rect.width;
              const idx = Math.max(0, Math.min(sampledSoak.length - 1, Math.round(((relX * 540 - 46) / 474) * (sampledSoak.length - 1))));
              setSoakHoverIdx(idx);
            }}
            onMouseLeave={() => setSoakHoverIdx(null)}
          >
            {[0.25, 0.5, 0.75, 1].map((f) => {
              const y = 195 - f * 165;
              return (
                <g key={f}>
                  <line x1={46} y1={y} x2={520} y2={y} stroke="#e2e8f0" strokeWidth={1} />
                  <text x={42} y={y + 4} textAnchor="end" fontSize={9} fill="#64748b" fontFamily="IBM Plex Mono">
                    {(maxSurfC * f).toFixed(0)}°
                  </text>
                </g>
              );
            })}
            <line x1={46} y1={30} x2={46} y2={195} stroke="#94a3b8" strokeWidth={1.2} />
            <line x1={46} y1={195} x2={520} y2={195} stroke="#94a3b8" strokeWidth={1.2} />

            {/* Bulk limit line */}
            <line
              x1={46}
              y1={195 - (state.entryDesign.bulkLimitC / maxSurfC) * 165}
              x2={520}
              y2={195 - (state.entryDesign.bulkLimitC / maxSurfC) * 165}
              stroke="#059669"
              strokeWidth={1}
              strokeDasharray="4 4"
            />

            {sampledSoak.length > 1 && (
              <>
                <path
                  fill="none"
                  stroke="#dc2626"
                  strokeWidth={2}
                  d={sampledSoak
                    .map((r, i) => {
                      const x = 46 + (r.t / maxSoakT) * 474;
                      const y = 195 - (Math.max(0, r.surfaceC) / maxSurfC) * 165;
                      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                />
                <path
                  fill="none"
                  stroke="#0d9488"
                  strokeWidth={2}
                  d={sampledSoak
                    .map((r, i) => {
                      const x = 46 + (r.t / maxSoakT) * 474;
                      const y = 195 - (Math.max(0, r.bulkC) / maxSurfC) * 165;
                      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                />
              </>
            )}

            {hoveredSoak && (
              <line
                x1={46 + (hoveredSoak.t / maxSoakT) * 474}
                y1={24}
                x2={46 + (hoveredSoak.t / maxSoakT) * 474}
                y2={195}
                stroke="#0f172a"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
            )}

            <text x={280} y={218} textAnchor="middle" fontSize={10} fill="#475569" fontFamily="IBM Plex Mono">
              Entry + Soak Time (0 → {maxSoakT.toFixed(0)} s · ×{state.entryDesign.fluxFactor} Flux Factor)
            </text>
          </svg>

          <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums pt-1">
            <div className="bg-slate-50 p-2 rounded border border-slate-200">
              <div className="text-[10px] text-slate-500">PEAK SURFACE</div>
              <div className="font-semibold text-slate-900">{(sim.thermalSoak?.peakSurfaceC ?? 0).toFixed(0)} °C</div>
            </div>
            <div className="bg-slate-50 p-2 rounded border border-slate-200">
              <div className="text-[10px] text-slate-500">PEAK BULK</div>
              <div className="font-semibold text-slate-900">{(sim.thermalSoak?.peakBulkC ?? 0).toFixed(1)} °C</div>
            </div>
            <div className="bg-slate-50 p-2 rounded border border-slate-200">
              <div className="text-[10px] text-slate-500">RECESSION / LEFT</div>
              <div className="font-semibold text-slate-900">
                {(sim.thermalSoak?.centerRecessionMm ?? 0).toFixed(1)} / {(sim.thermalSoak?.minRemainingMm ?? 0).toFixed(1)} mm
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: DGB Parachute Heritage Qualification Box + Static CG Margin */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* DGB Chute Qualification Box */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              DGB Parachute Deployment Envelope vs NASA Mars Heritage
            </h3>
            <span
              className={`text-xs font-mono font-semibold ${
                sim.entry?.pathfinderChuteEnvelopeOk ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {sim.entry?.pathfinderChuteEnvelopeOk ? '● INSIDE HERITAGE BOX' : '▲ OUTSIDE BOX'}
            </span>
          </div>

          <svg viewBox="0 0 540 240" className="w-full h-auto bg-slate-50 rounded border border-slate-200">
            {/* Axes: X = Mach 0.5..2.8, Y = q 0..1100 Pa */}
            <line x1={55} y1={20} x2={55} y2={200} stroke="#94a3b8" strokeWidth={1.2} />
            <line x1={55} y1={200} x2={515} y2={200} stroke="#94a3b8" strokeWidth={1.2} />

            {/* Qualified DGB Box: M 1.1..2.2, q 250..850 Pa */}
            {(() => {
              const x1 = 55 + ((DGB_CHUTE_ENVELOPE.minMach - 0.5) / 2.3) * 460;
              const x2 = 55 + ((DGB_CHUTE_ENVELOPE.maxMach - 0.5) / 2.3) * 460;
              const y1 = 200 - (DGB_CHUTE_ENVELOPE.maxQPa / 1100) * 180;
              const y2 = 200 - (DGB_CHUTE_ENVELOPE.minQPa / 1100) * 180;
              return (
                <>
                  <rect
                    x={x1}
                    y={y1}
                    width={x2 - x1}
                    height={y2 - y1}
                    fill="rgba(16, 185, 129, 0.12)"
                    stroke="#059669"
                    strokeDasharray="4 3"
                  />
                  <text x={x1 + 6} y={y1 + 14} fontSize={10} fill="#065f46" fontFamily="IBM Plex Mono">
                    Viking/Pathfinder/MSL DGB Envelope
                  </text>
                </>
              );
            })()}

            {/* Heritage Mission Points */}
            {chuteHeritage.map((h) => {
              const hx = 55 + ((h.chuteDeployMach - 0.5) / 2.3) * 460;
              const hy = 200 - (h.chuteDeployQPa / 1100) * 180;
              return (
                <g key={h.id}>
                  <circle cx={hx} cy={hy} r={4.5} fill="#475569" />
                  <text x={hx + 7} y={hy + 3} fontSize={9.5} fill="#334155" fontFamily="IBM Plex Mono">
                    {h.name.split(' ')[0]} ({h.year})
                  </text>
                </g>
              );
            })}

            {/* Live FREYA Point */}
            {sim.entry && (
              <g>
                {(() => {
                  const fx = Math.max(55, Math.min(515, 55 + ((sim.entry.extractionMach - 0.5) / 2.3) * 460));
                  const fy = Math.max(20, Math.min(200, 200 - (sim.entry.extractionQPa / 1100) * 180));
                  return (
                    <>
                      <circle cx={fx} cy={fy} r={7} fill="#0284c7" stroke="#ffffff" strokeWidth={2} />
                      <text x={fx} y={fy - 11} textAnchor="middle" fontSize={10.5} fontWeight="bold" fill="#0369a1" fontFamily="IBM Plex Mono">
                        FREYA ({sim.entry.extractionMach.toFixed(2)}, {sim.entry.extractionQPa.toFixed(0)} Pa)
                      </text>
                    </>
                  );
                })()}
              </g>
            )}

            <text x={285} y={225} textAnchor="middle" fontSize={10} fill="#475569" fontFamily="IBM Plex Mono">
              Mach Number at Chute Extraction (0.5 → 2.8)
            </text>
          </svg>
        </div>

        {/* 70-deg Sphere-Cone Static Stability & Neutral Point Screen */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              70° Sphere-Cone Static Stability Envelope (x_cg / D)
            </h3>
            <span
              className={`text-xs font-mono font-semibold ${
                sim.cgStability.meets ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {sim.cgStability.meets ? '● STATICALLY STABLE' : '▲ CG EXCEEDS 3σ LIMIT'}
            </span>
          </div>

          <div className="space-y-2 text-xs font-mono">
            {[
              { label: 'Hypersonic Neutral Point', val: state.entryDesign.hypersonicNpD, color: 'bg-slate-400' },
              { label: 'Supersonic Neutral Point', val: state.entryDesign.supersonicNpD, color: 'bg-slate-500' },
              { label: 'Transonic Limiting NP', val: state.entryDesign.transonicNpD, color: 'bg-amber-600' },
              { label: 'Max Allowed CG (NP - 3σ - Margin)', val: sim.cgStability.maxCgD, color: 'bg-emerald-600' },
              { label: 'Active FREYA Vehicle CG', val: sim.cgStability.cgD, color: sim.cgStability.meets ? 'bg-sky-600' : 'bg-rose-600' },
            ].map((row) => (
              <div key={row.label} className="space-y-1">
                <div className="flex justify-between text-slate-700">
                  <span>{row.label}</span>
                  <span className="tabular-nums font-semibold">
                    {row.val.toFixed(3)} D ({(row.val * state.mission.diameterM * 1000).toFixed(0)} mm)
                  </span>
                </div>
                <div className="h-2 bg-slate-100 rounded overflow-hidden">
                  <div className={`h-full ${row.color}`} style={{ width: `${Math.min(100, (row.val / 0.45) * 100)}%` }} />
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
            <ParamSlider
              label="CG Offset (x_cg / D)"
              value={state.entryDesign.cgD}
              min={0.1}
              max={0.3}
              step={0.005}
              unit="D"
              onChange={(v) => updateEntryDesign({ cgD: v })}
            />
            <ParamSlider
              label="Atmosphere ρ₀"
              value={state.flight.rho0}
              min={0.008}
              max={0.025}
              step={0.001}
              unit="kg/m³"
              onChange={(v) => updateFlight({ rho0: v })}
            />
          </div>
        </div>
      </div>

      {/* Row 3: Orbit-Window Target Search & Cold-Gas Budget */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">
              Orbit-Window Target Ground-Track Search (Orbits {state.flight.minOrbits}–{state.flight.maxOrbits})
            </h3>
            <span className="text-xs font-mono text-slate-600">
              Best: Orbit {sim.target?.best.orbit ?? '-'} · Miss {sim.target?.best.missKm.toFixed(1) ?? '-'} km
            </span>
          </div>
          <div className="p-3 border-b border-slate-100 grid grid-cols-3 gap-3">
            <ParamSlider
              label="Inclination"
              value={state.flight.inclinationDeg}
              min={0}
              max={90}
              step={1}
              unit="°"
              onChange={(v) => updateFlight({ inclinationDeg: v })}
            />
            <ParamSlider
              label="Target Lat"
              value={state.flight.targetLatDeg}
              min={-60}
              max={60}
              step={1}
              unit="°"
              onChange={(v) => updateFlight({ targetLatDeg: v })}
            />
            <ParamSlider
              label="Target Lon"
              value={state.flight.targetLonDeg}
              min={-180}
              max={180}
              step={5}
              unit="°"
              onChange={(v) => updateFlight({ targetLonDeg: v })}
            />
          </div>
          <div className="max-h-60 overflow-y-auto">
            <table className="w-full text-xs text-left font-mono tabular-nums">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                <tr>
                  <th className="px-3 py-2">Orbit</th>
                  <th className="px-3 py-2 text-right">Wait (h)</th>
                  <th className="px-3 py-2 text-right">Landing Lat</th>
                  <th className="px-3 py-2 text-right">Landing Lon</th>
                  <th className="px-3 py-2 text-right">Miss (km)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(sim.target?.candidates ?? []).slice(0, 12).map((c) => {
                  const isBest = c.orbit === sim.target?.best.orbit;
                  return (
                    <tr key={c.orbit} className={isBest ? 'bg-sky-50 font-semibold' : ''}>
                      <td className="px-3 py-1.5">Orbit {c.orbit} {isBest ? '★' : ''}</td>
                      <td className="px-3 py-1.5 text-right">{(c.waitSec / 3600).toFixed(2)}</td>
                      <td className="px-3 py-1.5 text-right">{c.landingLat.toFixed(2)}°</td>
                      <td className="px-3 py-1.5 text-right">{c.landingLon.toFixed(2)}°</td>
                      <td className={`px-3 py-1.5 text-right ${c.missKm <= state.flight.targetToleranceKm ? 'text-emerald-700' : 'text-amber-700'}`}>
                        {c.missKm.toFixed(1)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Cold-Gas N2 & Heritage Reference Summary */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-4 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">N₂ Cold-Gas RCS & Propulsion Ledger</h3>
          <div className="space-y-2 text-xs font-mono tabular-nums">
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-600">Initial N₂ Stored ({state.flight.tankBar} bar)</span>
              <span className="font-semibold">{(sim.gas.initialKg * 1000).toFixed(1)} g</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-600">Host Separation (Δv = {state.flight.separationDv} m/s)</span>
              <span>{(sim.gas.sepKg * 1000).toFixed(1)} g ({sim.gas.sepSec.toFixed(1)} s)</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-600">90° Retro Attitude Slew</span>
              <span>{(sim.gas.slewKg * 1000).toFixed(1)} g ({sim.gas.slewSec.toFixed(1)} s)</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-600">180° Heat-Shield Entry Slew</span>
              <span>{(sim.gas.heatSlewKg * 1000).toFixed(1)} g ({sim.gas.heatSlewSec.toFixed(1)} s)</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-600">End-of-Coast Tank Pressure</span>
              <span className={sim.gas.reserveKg >= 0 ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-semibold'}>
                {sim.gas.remainingBar.toFixed(1)} bar (min {state.flight.tankMinBar} bar)
              </span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-600">Main De-orbit Propellant</span>
              <span className="font-semibold">
                {sim.propellantUsedKg.toFixed(3)} kg ({sim.burn.duration.toFixed(1)} s @ {sim.burn.isp} s Isp)
              </span>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100">
            <ParamSlider
              label="Entry Ballistic Cd"
              value={state.flight.entryCd}
              min={1.1}
              max={1.8}
              step={0.05}
              unit=""
              onChange={(v) => updateFlight({ entryCd: v })}
            />
          </div>
          <div className="pt-1">
            <ParamSlider
              label="Orbit Inclination / Wet Mass"
              value={state.mission.wetKg}
              min={12}
              max={75}
              step={0.5}
              unit="kg"
              onChange={(v) => updateMission({ wetKg: v, suspendedKg: v })}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
