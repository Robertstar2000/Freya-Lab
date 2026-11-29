import React, { useMemo, useState } from 'react';
import { useFreya } from '../context/FreyaContext';
import { DGB_CHUTE_ENVELOPE, HERITAGE_MISSIONS } from '../physics/heritageMissions';
import { ParamSlider } from './ControlDeck';
import { CalcSourcesButton, CalcSourcesModal, type CalcSourceSectionId } from './CalcSourcesModal';

export const FlightEdlSection: React.FC = () => {
  const { state, sim, updateMission, updateFlight, updateEntryDesign } = useFreya();
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [soakHoverIdx, setSoakHoverIdx] = useState<number | null>(null);
  const [activeCalcSection, setActiveCalcSection] = useState<CalcSourceSectionId | null>(null);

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
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-mono text-slate-500">
              Config {state.configKey} · Entry Mass {sim.entryMassKg.toFixed(2)} kg · β = {sim.screening.ballisticCoeff.toFixed(1)} kg/m²
            </span>
            <CalcSourcesButton onClick={() => setActiveCalcSection('edl-overview')} />
          </div>
        </div>
      </div>

      {/* Interactive Dual Aerothermal & Entry Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 1: Heat Flux & Load-G vs Time */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Entry Heat Flux (MW/m²) & Deceleration (g₀)
              </h3>
              <p className="text-[11px] font-mono text-slate-500">
                Solid: Total Stagnation Flux · Dashed: Convective Only · Blue: Deceleration g₀
              </p>
            </div>
            <div className="flex items-center gap-2">
              {hoveredEntry && (
                <div className="text-[11px] font-mono tabular-nums bg-slate-900 text-slate-100 px-2.5 py-1 rounded">
                  t={hoveredEntry.t.toFixed(1)}s · {(hoveredEntry.qCenter / 1e6).toFixed(2)} MW/m² · {hoveredEntry.loadG.toFixed(1)} g₀
                </div>
              )}
              <CalcSourcesButton compact onClick={() => setActiveCalcSection('edl-aeroheating')} />
            </div>
          </div>

          <div className="relative">
            <svg
              viewBox="0 0 540 242"
              className="w-full h-auto cursor-crosshair select-none bg-slate-50 rounded border border-slate-200"
              onMouseMove={(e) => {
                if (!sampledEntry.length) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const relX = (e.clientX - rect.left) / rect.width;
                const idx = Math.max(0, Math.min(sampledEntry.length - 1, Math.round(((relX * 540 - 52) / 436) * (sampledEntry.length - 1))));
                setHoverIdx(idx);
              }}
              onMouseLeave={() => setHoverIdx(null)}
            >
              {/* Horizontal grid lines + Left Y (MW/m²) & Right Y (g₀) scale numbers */}
              {[0, 0.25, 0.5, 0.75, 1].map((f) => {
                const y = 190 - f * 162;
                return (
                  <g key={f}>
                    {f > 0 && <line x1={52} y1={y} x2={488} y2={y} stroke="#e2e8f0" strokeWidth={1} />}
                    <line x1={48} y1={y} x2={52} y2={y} stroke="#94a3b8" strokeWidth={1} />
                    <text x={45} y={y + 3} textAnchor="end" fontSize={8.5} fill="#c2410c" fontFamily="IBM Plex Mono">
                      {((maxQ * f) / 1e6).toFixed(2)}
                    </text>
                    <line x1={488} y1={y} x2={492} y2={y} stroke="#94a3b8" strokeWidth={1} />
                    <text x={495} y={y + 3} textAnchor="start" fontSize={8.5} fill="#0369a1" fontFamily="IBM Plex Mono">
                      {(maxG * f).toFixed(1)}
                    </text>
                  </g>
                );
              })}

              {/* Vertical grid lines + X-axis time scale numbers */}
              {[0, 0.25, 0.5, 0.75, 1].map((f) => {
                const x = 52 + f * 436;
                return (
                  <g key={f}>
                    {f > 0 && f < 1 && <line x1={x} y1={28} x2={x} y2={190} stroke="#e2e8f0" strokeWidth={1} />}
                    <line x1={x} y1={190} x2={x} y2={194} stroke="#94a3b8" strokeWidth={1} />
                    <text x={x} y={206} textAnchor="middle" fontSize={8.5} fill="#475569" fontFamily="IBM Plex Mono">
                      {(maxT * f).toFixed(0)}s
                    </text>
                  </g>
                );
              })}

              {/* Axes */}
              <line x1={52} y1={28} x2={52} y2={190} stroke="#94a3b8" strokeWidth={1.2} />
              <line x1={488} y1={28} x2={488} y2={190} stroke="#94a3b8" strokeWidth={1.2} />
              <line x1={52} y1={190} x2={488} y2={190} stroke="#94a3b8" strokeWidth={1.2} />

              {/* Y-axis unit labels */}
              <text
                x={12}
                y={109}
                textAnchor="middle"
                fontSize={8.5}
                fontWeight={600}
                fill="#c2410c"
                fontFamily="IBM Plex Mono"
                transform="rotate(-90 12 109)"
              >
                Heat Flux (MW/m²)
              </text>
              <text
                x={530}
                y={109}
                textAnchor="middle"
                fontSize={8.5}
                fontWeight={600}
                fill="#0369a1"
                fontFamily="IBM Plex Mono"
                transform="rotate(90 530 109)"
              >
                Decel (g₀)
              </text>

              {sampledEntry.length > 1 && (
                <>
                  {/* Total heat flux */}
                  <path
                    fill="none"
                    stroke="#ea580c"
                    strokeWidth={2}
                    d={sampledEntry
                      .map((r, i) => {
                        const x = 52 + (r.t / maxT) * 436;
                        const y = 190 - (r.qCenter / maxQ) * 162;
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
                        const x = 52 + (r.t / maxT) * 436;
                        const y = 190 - (r.qConv / maxQ) * 162;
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
                        const x = 52 + (r.t / maxT) * 436;
                        const y = 190 - (r.loadG / maxG) * 162;
                        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                      })
                      .join(' ')}
                  />
                </>
              )}

              {hoveredEntry && (
                <line
                  x1={52 + (hoveredEntry.t / maxT) * 436}
                  y1={24}
                  x2={52 + (hoveredEntry.t / maxT) * 436}
                  y2={190}
                  stroke="#0f172a"
                  strokeWidth={1}
                  strokeDasharray="3 3"
                />
              )}

              <text x={270} y={228} textAnchor="middle" fontSize={9.5} fill="#475569" fontFamily="IBM Plex Mono">
                Entry Elapsed Time (s)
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
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                SLA-561V Ablative Response & {state.entryDesign.soakSec}s Post-Entry Soak
              </h3>
              <p className="text-[11px] font-mono text-slate-500">
                Red: Peak Surface (°C) · Teal: Bondline Bulk (°C) · Limit: {state.entryDesign.bulkLimitC} °C
              </p>
            </div>
            <div className="flex items-center gap-2">
              {hoveredSoak && (
                <div className="text-[11px] font-mono tabular-nums bg-slate-900 text-slate-100 px-2.5 py-1 rounded">
                  t={hoveredSoak.t.toFixed(0)}s · Surf {hoveredSoak.surfaceC.toFixed(0)}°C · Bulk {hoveredSoak.bulkC.toFixed(1)}°C
                </div>
              )}
              <CalcSourcesButton compact onClick={() => setActiveCalcSection('edl-tps-soak')} />
            </div>
          </div>

          <svg
            viewBox="0 0 540 242"
            className="w-full h-auto cursor-crosshair select-none bg-slate-50 rounded border border-slate-200"
            onMouseMove={(e) => {
              if (!sampledSoak.length) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const relX = (e.clientX - rect.left) / rect.width;
              const idx = Math.max(0, Math.min(sampledSoak.length - 1, Math.round(((relX * 540 - 56) / 464) * (sampledSoak.length - 1))));
              setSoakHoverIdx(idx);
            }}
            onMouseLeave={() => setSoakHoverIdx(null)}
          >
            {/* Horizontal grid lines & Y-axis scale numbers (°C) */}
            {[0, 0.25, 0.5, 0.75, 1].map((f) => {
              const y = 190 - f * 162;
              return (
                <g key={f}>
                  {f > 0 && <line x1={56} y1={y} x2={520} y2={y} stroke="#e2e8f0" strokeWidth={1} />}
                  <line x1={52} y1={y} x2={56} y2={y} stroke="#94a3b8" strokeWidth={1} />
                  <text x={49} y={y + 3} textAnchor="end" fontSize={8.5} fill="#64748b" fontFamily="IBM Plex Mono">
                    {(maxSurfC * f).toFixed(0)}°
                  </text>
                </g>
              );
            })}

            {/* Vertical grid lines & X-axis scale numbers (s) */}
            {[0, 0.25, 0.5, 0.75, 1].map((f) => {
              const x = 56 + f * 464;
              return (
                <g key={f}>
                  {f > 0 && f < 1 && <line x1={x} y1={28} x2={x} y2={190} stroke="#e2e8f0" strokeWidth={1} />}
                  <line x1={x} y1={190} x2={x} y2={194} stroke="#94a3b8" strokeWidth={1} />
                  <text x={x} y={206} textAnchor="middle" fontSize={8.5} fill="#475569" fontFamily="IBM Plex Mono">
                    {(maxSoakT * f).toFixed(0)}s
                  </text>
                </g>
              );
            })}

            <line x1={56} y1={28} x2={56} y2={190} stroke="#94a3b8" strokeWidth={1.2} />
            <line x1={56} y1={190} x2={520} y2={190} stroke="#94a3b8" strokeWidth={1.2} />

            <text
              x={13}
              y={109}
              textAnchor="middle"
              fontSize={8.5}
              fontWeight={600}
              fill="#475569"
              fontFamily="IBM Plex Mono"
              transform="rotate(-90 13 109)"
            >
              Temperature (°C)
            </text>

            {/* Bulk limit line */}
            {(() => {
              const yLim = 190 - (state.entryDesign.bulkLimitC / maxSurfC) * 162;
              return (
                <g>
                  <line
                    x1={56}
                    y1={yLim}
                    x2={520}
                    y2={yLim}
                    stroke="#059669"
                    strokeWidth={1.1}
                    strokeDasharray="4 4"
                  />
                  <text x={516} y={yLim - 4} textAnchor="end" fontSize={8.5} fontWeight={600} fill="#047857" fontFamily="IBM Plex Mono">
                    Bondline Limit {state.entryDesign.bulkLimitC}°C
                  </text>
                </g>
              );
            })()}

            {sampledSoak.length > 1 && (
              <>
                <path
                  fill="none"
                  stroke="#dc2626"
                  strokeWidth={2}
                  d={sampledSoak
                    .map((r, i) => {
                      const x = 56 + (r.t / maxSoakT) * 464;
                      const y = 190 - (Math.max(0, r.surfaceC) / maxSurfC) * 162;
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
                      const x = 56 + (r.t / maxSoakT) * 464;
                      const y = 190 - (Math.max(0, r.bulkC) / maxSurfC) * 162;
                      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                />
              </>
            )}

            {hoveredSoak && (
              <line
                x1={56 + (hoveredSoak.t / maxSoakT) * 464}
                y1={24}
                x2={56 + (hoveredSoak.t / maxSoakT) * 464}
                y2={190}
                stroke="#0f172a"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
            )}

            <text x={288} y={228} textAnchor="middle" fontSize={9.5} fill="#475569" fontFamily="IBM Plex Mono">
              Entry + Soak Time (s · ×{state.entryDesign.fluxFactor} Flux Factor)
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
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">
              DGB Parachute Deployment Envelope vs NASA Mars Heritage
            </h3>
            <div className="flex items-center gap-2">
              <span
                className={`text-xs font-mono font-semibold ${
                  sim.entry?.pathfinderChuteEnvelopeOk ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {sim.entry?.pathfinderChuteEnvelopeOk ? '● INSIDE HERITAGE BOX' : '▲ OUTSIDE BOX'}
              </span>
              <CalcSourcesButton compact onClick={() => setActiveCalcSection('edl-dgb-chute')} />
            </div>
          </div>

          <svg viewBox="0 0 540 256" className="w-full h-auto bg-slate-50 rounded border border-slate-200">
            {/* Horizontal grid lines & Y-axis scale numbers: q = 0..1200 Pa */}
            {[0, 200, 400, 600, 800, 1000, 1200].map((qVal) => {
              const y = 204 - (qVal / 1200) * 182;
              return (
                <g key={qVal}>
                  {qVal > 0 && <line x1={62} y1={y} x2={518} y2={y} stroke="#e2e8f0" strokeWidth={1} />}
                  <line x1={57} y1={y} x2={62} y2={y} stroke="#94a3b8" strokeWidth={1} />
                  <text x={54} y={y + 3} textAnchor="end" fontSize={8.5} fill="#475569" fontFamily="IBM Plex Mono">
                    {qVal}
                  </text>
                </g>
              );
            })}

            {/* Vertical grid lines & X-axis scale numbers: Mach = 0.5..3.0 */}
            {[0.5, 1.0, 1.5, 2.0, 2.5, 3.0].map((mVal) => {
              const x = 62 + ((mVal - 0.5) / 2.5) * 456;
              return (
                <g key={mVal}>
                  {mVal > 0.5 && <line x1={x} y1={22} x2={x} y2={204} stroke="#e2e8f0" strokeWidth={1} />}
                  <line x1={x} y1={204} x2={x} y2={209} stroke="#94a3b8" strokeWidth={1} />
                  <text x={x} y={221} textAnchor="middle" fontSize={8.5} fill="#475569" fontFamily="IBM Plex Mono">
                    {mVal.toFixed(1)}
                  </text>
                </g>
              );
            })}

            {/* Axes */}
            <line x1={62} y1={22} x2={62} y2={204} stroke="#94a3b8" strokeWidth={1.2} />
            <line x1={62} y1={204} x2={518} y2={204} stroke="#94a3b8" strokeWidth={1.2} />

            {/* Y-axis Title */}
            <text
              x={15}
              y={113}
              textAnchor="middle"
              fontSize={9}
              fontWeight={600}
              fill="#475569"
              fontFamily="IBM Plex Mono"
              transform="rotate(-90 15 113)"
            >
              Dynamic Pressure q (Pa)
            </text>

            {/* Qualified DGB Box: M 1.1..2.2, q 250..850 Pa */}
            {(() => {
              const x1 = 62 + ((DGB_CHUTE_ENVELOPE.minMach - 0.5) / 2.5) * 456;
              const x2 = 62 + ((DGB_CHUTE_ENVELOPE.maxMach - 0.5) / 2.5) * 456;
              const y1 = 204 - (DGB_CHUTE_ENVELOPE.maxQPa / 1200) * 182;
              const y2 = 204 - (DGB_CHUTE_ENVELOPE.minQPa / 1200) * 182;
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
                  <text x={x1 + 5} y={y1 + 13} fontSize={8.8} fontWeight={600} fill="#065f46" fontFamily="IBM Plex Mono">
                    DGB Qualified (M 1.1–2.2 · 250–850 Pa)
                  </text>
                </>
              );
            })()}

            {/* Heritage Mission Points */}
            {chuteHeritage.map((h) => {
              const hx = 62 + ((h.chuteDeployMach - 0.5) / 2.5) * 456;
              const hy = 204 - (h.chuteDeployQPa / 1200) * 182;
              return (
                <g key={h.id}>
                  <circle cx={hx} cy={hy} r={4.5} fill="#475569" />
                  <text x={hx + 7} y={hy + 3} fontSize={9} fill="#334155" fontFamily="IBM Plex Mono">
                    {h.name.split(' ')[0]} ({h.year})
                  </text>
                </g>
              );
            })}

            {/* Live FREYA Point */}
            {sim.entry && (
              <g>
                {(() => {
                  const fx = Math.max(62, Math.min(518, 62 + ((sim.entry.extractionMach - 0.5) / 2.5) * 456));
                  const fy = Math.max(22, Math.min(204, 204 - (sim.entry.extractionQPa / 1200) * 182));
                  return (
                    <>
                      <circle cx={fx} cy={fy} r={7} fill="#0284c7" stroke="#ffffff" strokeWidth={2} />
                      <text x={fx} y={fy - 11} textAnchor="middle" fontSize={10} fontWeight="bold" fill="#0369a1" fontFamily="IBM Plex Mono">
                        FREYA (M{sim.entry.extractionMach.toFixed(2)}, {sim.entry.extractionQPa.toFixed(0)} Pa)
                      </text>
                    </>
                  );
                })()}
              </g>
            )}

            <text x={290} y={244} textAnchor="middle" fontSize={9.5} fill="#475569" fontFamily="IBM Plex Mono">
              Mach Number at Chute Extraction
            </text>
          </svg>
        </div>

        {/* 70-deg Sphere-Cone Static Stability & Neutral Point Screen */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">
              70° Sphere-Cone Static Stability Envelope (x_cg / D)
            </h3>
            <div className="flex items-center gap-2">
              <span
                className={`text-xs font-mono font-semibold ${
                  sim.cgStability.meets ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {sim.cgStability.meets ? '● STATICALLY STABLE' : '▲ CG EXCEEDS 3σ LIMIT'}
              </span>
              <CalcSourcesButton compact onClick={() => setActiveCalcSection('edl-cg-stability')} />
            </div>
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
            {/* Numeric X-axis scale ruler for 0.00 D .. 0.45 D */}
            <div className="pt-1.5 border-t border-slate-200">
              <div className="relative h-4 text-[10px] font-mono text-slate-500 tabular-nums">
                {[0, 0.1, 0.2, 0.3, 0.4, 0.45].map((tick) => {
                  const pct = (tick / 0.45) * 100;
                  const alignClass =
                    tick === 0 ? 'translate-x-0' : tick === 0.45 ? '-translate-x-full' : '-translate-x-1/2';
                  return (
                    <span
                      key={tick}
                      className={`absolute top-0 ${alignClass}`}
                      style={{ left: `${pct}%` }}
                    >
                      {tick.toFixed(2)}D
                    </span>
                  );
                })}
              </div>
            </div>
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
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-slate-600">
                Best: Orbit {sim.target?.best.orbit ?? '-'} · Miss {sim.target?.best.missKm.toFixed(1) ?? '-'} km
              </span>
              <CalcSourcesButton compact onClick={() => setActiveCalcSection('edl-target-search')} />
            </div>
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
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">N₂ Cold-Gas RCS &amp; Propulsion Ledger</h3>
            <CalcSourcesButton compact onClick={() => setActiveCalcSection('edl-rcs-propulsion')} />
          </div>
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

      <CalcSourcesModal sectionId={activeCalcSection} onClose={() => setActiveCalcSection(null)} />
    </div>
  );
};
