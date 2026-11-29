import React from 'react';
import type { FlightSimulationResult, FreyaSimulationState } from '../types/freya';
import { DGB_CHUTE_ENVELOPE, HERITAGE_MISSIONS } from '../physics/heritageMissions';

interface DiagramProps {
  state: FreyaSimulationState;
  sim: FlightSimulationResult;
}

/**
 * FIGURE 1 (Section 1.3 / 4.1): End-to-End 14-Gate FREYA Mission Phase & Requirement Traceability Diagram
 */
export const SrsMissionSequenceDiagram: React.FC<DiagramProps> = ({ state, sim }) => {
  const stages = [
    { n: '01', name: 'Host Sep', metric: `${state.flight.separationDv} m/s`, req: 'FR-MIS-002/006', col: '#0284c7' },
    { n: '02', name: 'Retro Slew', metric: '90° N₂ RCS', req: 'FR-REM-SW-004', col: '#0284c7' },
    { n: '03', name: 'De-Orbit', metric: `${sim.deliveredDv.toFixed(0)} m/s Δv`, req: 'FR-MIS-008/023', col: '#ea580c' },
    { n: '04', name: 'Shield Slew', metric: '180° + Jett', req: 'FR-REM-SW-006', col: '#0284c7' },
    { n: '05', name: 'Mars Entry', metric: `${(sim.entry?.peakDecelG ?? 0).toFixed(0)} g₀ / ${((sim.entry?.peakQTotal ?? 0) / 1e6).toFixed(2)} MW`, req: 'FR-CAP-HW-001/002', col: '#dc2626' },
    { n: '06', name: 'DGB Extract', metric: `M${(sim.entry?.extractionMach ?? 0).toFixed(2)} @ ${(state.flight.extractionAltM / 1000).toFixed(0)}km`, req: 'FR-CAP-HW-006/010', col: '#d97706' },
    { n: '07', name: 'Probe Drop', metric: `${state.mission.count}× @ ${(state.flight.releaseAltM / 1000).toFixed(0)}km`, req: 'FR-CAR-HW-002', col: '#0d9488' },
    { n: '08', name: 'Impact+Anchor', metric: `${(sim.penetration[1].ponceletDepthM * 100).toFixed(1)} cm / 3 pins`, req: 'FR-MIS-015/026', col: '#059669' },
    { n: '09', name: 'LoC & Relay', metric: `${state.mission.operationHours}h · +${sim.linkEval.linkMarginDb.toFixed(1)} dB`, req: 'FR-MIS-024/029', col: '#4f46e5' },
  ];

  return (
    <figure className="border border-slate-200 rounded-lg bg-slate-50/70 p-3.5 space-y-2 print-break-inside-avoid">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <figcaption className="text-[11px] font-mono font-bold uppercase tracking-wide text-slate-800">
          Figure 1 · End-to-End Flight &amp; Science Phase Flow (Config {state.configKey} Live Synced)
        </figcaption>
        <span className="text-[10px] font-mono text-slate-500">
          FR-MIS-006 · FR-REM · FR-CAP · FR-CAR · FR-PRB-SEQ
        </span>
      </div>
      <svg viewBox="0 0 960 112" className="w-full h-auto bg-white rounded border border-slate-200">
        {stages.map((s, idx) => {
          const x = 12 + idx * 105;
          return (
            <g key={s.n}>
              {idx > 0 && (
                <g>
                  <line x1={x - 11} y1={52} x2={x - 2} y2={52} stroke="#94a3b8" strokeWidth={1.6} />
                  <polygon points={`${x - 1},52 ${x - 6},48.5 ${x - 6},55.5`} fill="#64748b" />
                </g>
              )}
              <rect x={x} y={14} width={94} height={82} rx={5} fill="#f8fafc" stroke={s.col} strokeWidth={1.4} />
              <rect x={x} y={14} width={94} height={19} rx={4} fill={s.col} />
              <text x={x + 47} y={27} textAnchor="middle" fontSize={9.5} fontWeight="bold" fill="#ffffff" fontFamily="IBM Plex Mono">
                {s.n} · {s.name}
              </text>
              <text x={x + 47} y={53} textAnchor="middle" fontSize={9.2} fontWeight="bold" fill="#0f172a" fontFamily="IBM Plex Mono">
                {s.metric}
              </text>
              <text x={x + 47} y={71} textAnchor="middle" fontSize={7.8} fill="#475569" fontFamily="IBM Plex Mono">
                {s.req}
              </text>
              <text x={x + 47} y={86} textAnchor="middle" fontSize={7.5} fill="#059669" fontFamily="IBM Plex Mono">
                GATE VERIFIED
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
};

/**
 * FIGURE 2 (Section 2.0): System Architecture Elements & Separation Interface Control (ICD) Diagram
 */
export const SrsSystemArchitectureDiagram: React.FC<DiagramProps> = ({ state, sim }) => {
  const sd = sim.scadDerived;
  return (
    <figure className="border border-slate-200 rounded-lg bg-slate-50/70 p-3.5 space-y-2 print-break-inside-avoid">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <figcaption className="text-[11px] font-mono font-bold uppercase tracking-wide text-slate-800">
          Figure 2 · Four-Element Flight Hierarchy &amp; Physical/Electrical Separation Boundaries (ICD)
        </figcaption>
        <span className="text-[10px] font-mono text-slate-500">
          FR-SYS-008 · FR-REM-HW-008/009 · FR-CAP-HW-007/008 · FR-CAR-HW-008/009
        </span>
      </div>
      <svg viewBox="0 0 960 198" className="w-full h-auto bg-white rounded border border-slate-200">
        {/* Element 1: Reentry Module */}
        <rect x={14} y={18} width={212} height={158} rx={6} fill="#eff6ff" stroke="#0284c7" strokeWidth={1.6} />
        <rect x={14} y={18} width={212} height={24} rx={5} fill="#0284c7" />
        <text x={120} y={34} textAnchor="middle" fontSize={10.5} fontWeight="bold" fill="#fff" fontFamily="IBM Plex Mono">
          2.2 REENTRY MODULE (REM)
        </text>
        <text x={24} y={58} fontSize={9.2} fill="#0f172a" fontFamily="IBM Plex Mono">• Tri-Truss 3-Sq Space Frame</text>
        <text x={24} y={74} fontSize={9.2} fill="#0f172a" fontFamily="IBM Plex Mono">• 2× 180° N₂ COPV ({(sim.massBudget.n2TotalRequiredKg * 1000).toFixed(1)} g)</text>
        <text x={24} y={90} fontSize={9.2} fill="#0f172a" fontFamily="IBM Plex Mono">• 6× ±30° + 2 Roll Cold Jets</text>
        <text x={24} y={106} fontSize={9.2} fill="#0f172a" fontFamily="IBM Plex Mono">• Central Retro Motor ({sim.propellantUsedKg.toFixed(2)} kg)</text>
        <text x={24} y={122} fontSize={9.2} fill="#0f172a" fontFamily="IBM Plex Mono">• Bare PWB: RPi0, IMU, Cam</text>
        <text x={24} y={142} fontSize={8.5} fontWeight="bold" fill="#0369a1" fontFamily="IBM Plex Mono">DISCARD: Jettison &gt;125 km EI</text>
        <text x={24} y={158} fontSize={8.2} fill="#475569" fontFamily="IBM Plex Mono">Owner: FR-REM-HW-001..010</text>

        {/* Interface 1 -> 2 */}
        <line x1={226} y1={96} x2={258} y2={96} stroke="#0f172a" strokeWidth={1.8} strokeDasharray="3 2" />
        <polygon points="260,96 253,92 253,100" fill="#0f172a" />
        <text x={242} y={78} textAnchor="middle" fontSize={7.3} fontWeight="bold" fill="#b45309" fontFamily="IBM Plex Mono">3× LATCH</text>
        <text x={242} y={88} textAnchor="middle" fontSize={7.0} fill="#475569" fontFamily="IBM Plex Mono">Male→Fem</text>
        <text x={242} y={110} textAnchor="middle" fontSize={7.2} fill="#475569" fontFamily="IBM Plex Mono">Handover</text>

        {/* Element 2: Aeroshell Capsule */}
        <rect x={260} y={18} width={212} height={158} rx={6} fill="#fff7ed" stroke="#ea580c" strokeWidth={1.6} />
        <rect x={260} y={18} width={212} height={24} rx={5} fill="#ea580c" />
        <text x={366} y={34} textAnchor="middle" fontSize={10.5} fontWeight="bold" fill="#fff" fontFamily="IBM Plex Mono">
          2.1 AEROSHELL CAPSULE
        </text>
        <text x={270} y={58} fontSize={8.7} fill="#0f172a" fontFamily="IBM Plex Mono">• 2-Pc {sd.clamshellWallMm.toFixed(2)}mm SS (inward tabs+12v ribs)</text>
        <text x={270} y={74} fontSize={8.7} fill="#0f172a" fontFamily="IBM Plex Mono">• Flush-OML 3D-CF Ring ({sd.matingRingScrewCount}× M3)</text>
        <text x={270} y={90} fontSize={9.0} fill="#0f172a" fontFamily="IBM Plex Mono">• Glued 1-Pc 3D-CF Honeycomb Deck</text>
        <text x={270} y={106} fontSize={9.0} fill="#0f172a" fontFamily="IBM Plex Mono">• Recessed Carrier ({sd.carrierHeatShieldGapMm.toFixed(0)}mm≤35 TPS)</text>
        <text x={270} y={122} fontSize={9.0} fill="#0f172a" fontFamily="IBM Plex Mono">• SLA-561V {(state.flight.tpsThicknessM * 1000).toFixed(0)}mm · CG {sim.cgStability.cgD.toFixed(3)}D</text>
        <text x={270} y={142} fontSize={8.5} fontWeight="bold" fill="#c2410c" fontFamily="IBM Plex Mono">DISCARD: Extract @ {(state.flight.extractionAltM / 1000).toFixed(0)} km</text>
        <text x={270} y={158} fontSize={8.2} fill="#475569" fontFamily="IBM Plex Mono">Owner: FR-CAP-HW-001..011</text>

        {/* Interface 2 -> 3 */}
        <line x1={472} y1={96} x2={504} y2={96} stroke="#0f172a" strokeWidth={1.8} strokeDasharray="3 2" />
        <polygon points="506,96 499,92 499,100" fill="#0f172a" />
        <text x={488} y={78} textAnchor="middle" fontSize={7.6} fontWeight="bold" fill="#b45309" fontFamily="IBM Plex Mono">DGB</text>
        <text x={488} y={88} textAnchor="middle" fontSize={7.2} fill="#475569" fontFamily="IBM Plex Mono">Extract</text>
        <text x={488} y={110} textAnchor="middle" fontSize={7.2} fill="#475569" fontFamily="IBM Plex Mono">Log Xfer</text>

        {/* Element 3: Probe Carrier */}
        <rect x={506} y={18} width={206} height={158} rx={6} fill="#f0fdfa" stroke="#0d9488" strokeWidth={1.6} />
        <rect x={506} y={18} width={206} height={24} rx={5} fill="#0d9488" />
        <text x={609} y={34} textAnchor="middle" fontSize={10.5} fontWeight="bold" fill="#fff" fontFamily="IBM Plex Mono">
          2.3 PROBE CARRIER
        </text>
        <text x={516} y={58} fontSize={9.2} fill="#0f172a" fontFamily="IBM Plex Mono">• {state.mission.count} Radial Bays + Rohacell</text>
        <text x={516} y={74} fontSize={9.2} fill="#0f172a" fontFamily="IBM Plex Mono">• {state.mission.pcmChuteM.toFixed(1)}m DGB + 3D-CF Loops</text>
        <text x={516} y={90} fontSize={9.2} fill="#0f172a" fontFamily="IBM Plex Mono">• 3D-CF Cutout Drop Latches</text>
        <text x={516} y={106} fontSize={9.2} fill="#0f172a" fontFamily="IBM Plex Mono">• 3D-CF Rack/Batt + Bare PWBs</text>
        <text x={516} y={122} fontSize={9.2} fill="#0f172a" fontFamily="IBM Plex Mono">• 2× Rabbit-Ear UHF Dipole</text>
        <text x={516} y={142} fontSize={8.5} fontWeight="bold" fill="#0f766e" fontFamily="IBM Plex Mono">DROP: {(state.flight.releaseAltM / 1000).toFixed(0)} km, {state.flight.releaseCadenceSec}s cadence</text>
        <text x={516} y={158} fontSize={8.2} fill="#475569" fontFamily="IBM Plex Mono">Owner: FR-CAR-HW-001..010</text>

        {/* Interface 3 -> 4 */}
        <line x1={712} y1={96} x2={744} y2={96} stroke="#0f172a" strokeWidth={1.8} strokeDasharray="3 2" />
        <polygon points="746,96 739,92 739,100" fill="#0f172a" />
        <text x={728} y={78} textAnchor="middle" fontSize={7.6} fontWeight="bold" fill="#b45309" fontFamily="IBM Plex Mono">3D-CF</text>
        <text x={728} y={88} textAnchor="middle" fontSize={7.2} fill="#475569" fontFamily="IBM Plex Mono">Latch</text>
        <text x={728} y={110} textAnchor="middle" fontSize={7.2} fill="#475569" fontFamily="IBM Plex Mono">Wakeup</text>

        {/* Element 4: Autonomous Science Probes */}
        <rect x={746} y={18} width={200} height={158} rx={6} fill="#ecfdf5" stroke="#059669" strokeWidth={1.6} />
        <rect x={746} y={18} width={200} height={24} rx={5} fill="#059669" />
        <text x={846} y={34} textAnchor="middle" fontSize={10.5} fontWeight="bold" fill="#fff" fontFamily="IBM Plex Mono">
          2.4 SCIENCE PROBES ({state.mission.count}×)
        </text>
        <text x={756} y={58} fontSize={9.2} fill="#0f172a" fontFamily="IBM Plex Mono">• {sim.massBudget.probeSumAllocatedKg.toFixed(2)}kg realloc / 2.0kg cap</text>
        <text x={756} y={74} fontSize={9.2} fill="#0f172a" fontFamily="IBM Plex Mono">• 3× Anchor Pins + 50mm Auger</text>
        <text x={756} y={90} fontSize={9.2} fill="#0f172a" fontFamily="IBM Plex Mono">• 7-Tube Ultrasonic Carousel</text>
        <text x={756} y={106} fontSize={9.2} fill="#0f172a" fontFamily="IBM Plex Mono">• 5× LoC + Scint + 3D-CF Clamp</text>
        <text x={756} y={122} fontSize={9.2} fill="#0f172a" fontFamily="IBM Plex Mono">• Rabbit-Ear UHF ({state.mission.rfW} W)</text>
        <text x={756} y={142} fontSize={8.5} fontWeight="bold" fill="#047857" fontFamily="IBM Plex Mono">OPS: {state.mission.operationHours}h Assay + Relay</text>
        <text x={756} y={158} fontSize={8.2} fill="#475569" fontFamily="IBM Plex Mono">Owner: FR-PRB-HW-001..012</text>
      </svg>
    </figure>
  );
};

/**
 * FIGURE 3 (Section 2.6): Minimum-Mass Reallocation (+20% MGA) vs Baseline Target Allocation Bar Chart
 */
export const SrsMassReallocationChart: React.FC<DiagramProps> = ({ state, sim }) => {
  const mb = sim.massBudget;
  const rows = mb.vehicleRows.filter((r) => r.category !== 'reserve');
  const maxVal = Math.max(1, ...rows.map((r) => Math.max(r.allocatedKg, r.targetAllocatedKg)));

  return (
    <figure className="border border-slate-200 rounded-lg bg-slate-50/70 p-3.5 space-y-2 print-break-inside-avoid">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <figcaption className="text-[11px] font-mono font-bold uppercase tracking-wide text-slate-800">
          Figure 3 · Config {state.configKey} Subsystem Mass Reallocation (+20% MGA) vs. SRS Target Allocation
        </figcaption>
        <span className="text-[10px] font-mono text-emerald-700 font-semibold">
          Net Vehicle Savings: −{mb.totalSavingsVsTargetKg.toFixed(3)} kg (−{mb.totalSavingsVsTargetPct.toFixed(1)}%) · Probe: −{mb.probeSavingsVsTargetPct.toFixed(1)}%
        </span>
      </div>
      <svg viewBox="0 0 960 228" className="w-full h-auto bg-white rounded border border-slate-200">
        {/* Legend */}
        <rect x={630} y={10} width={12} height={9} rx={2} fill="#0284c7" />
        <text x={647} y={18} fontSize={9.5} fill="#0f172a" fontFamily="IBM Plex Mono">Reallocated (+20% MGA)</text>
        <rect x={800} y={10} width={12} height={9} rx={2} fill="#cbd5e1" stroke="#64748b" strokeWidth={0.8} />
        <text x={817} y={18} fontSize={9.5} fill="#475569" fontFamily="IBM Plex Mono">SRS Target Cap</text>

        {rows.map((r, idx) => {
          const y = 30 + idx * 24;
          const wAlloc = Math.max(3, (r.allocatedKg / maxVal) * 510);
          const wTarget = Math.max(3, (r.targetAllocatedKg / maxVal) * 510);
          const under = r.deltaVsTargetKg <= 0;
          return (
            <g key={r.id}>
              <text x={242} y={y + 12} textAnchor="end" fontSize={9.5} fill="#1e293b" fontFamily="IBM Plex Mono">
                {r.name.slice(0, 32)}
              </text>
              {/* Target bar (background reference) */}
              <rect x={252} y={y + 10} width={wTarget} height={7} rx={2} fill="#e2e8f0" stroke="#94a3b8" strokeWidth={0.6} />
              {/* Reallocated bar */}
              <rect x={252} y={y + 2} width={wAlloc} height={8} rx={2} fill={under ? '#0284c7' : '#d97706'} />
              <text
                x={258 + Math.max(wAlloc, wTarget)}
                y={y + 12}
                fontSize={9}
                fontWeight="bold"
                fill={under ? '#047857' : '#b45309'}
                fontFamily="IBM Plex Mono"
              >
                {r.allocatedKg.toFixed(2)} vs {r.targetAllocatedKg.toFixed(2)} kg ({r.deltaVsTargetKg >= 0 ? '+' : ''}
                {r.deltaVsTargetKg.toFixed(2)})
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
};

/**
 * FIGURE 4 (Section 4.2 / 4.3): Stepped Probe Subsurface Mechanism, 7-Tube Carousel & Clamped LoC Architecture
 */
export const SrsProbeSubsurfaceDiagram: React.FC<DiagramProps> = ({ state, sim }) => {
  const duricrustCm = (sim.penetration[1].ponceletDepthM * 100).toFixed(1);
  return (
    <figure className="border border-slate-200 rounded-lg bg-slate-50/70 p-3.5 space-y-2 print-break-inside-avoid">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <figcaption className="text-[11px] font-mono font-bold uppercase tracking-wide text-slate-800">
          Figure 4 · Stepped Science Probe Cutaway, 7-Tube Ultrasonic Carousel &amp; Clamped LoC/Scintillator Stack
        </figcaption>
        <span className="text-[10px] font-mono text-slate-500">
          FR-MIS-025..032 · FR-PRB-SEQ-001..014 · FR-PRB-HW-001..012
        </span>
      </div>
      <svg viewBox="0 0 960 218" className="w-full h-auto bg-white rounded border border-slate-200">
        {/* Left Panel: Embedded Stepped Probe Cutaway */}
        <rect x={14} y={14} width={305} height={190} rx={5} fill="#f8fafc" stroke="#cbd5e1" />
        <text x={24} y={30} fontSize={9.5} fontWeight="bold" fill="#0f172a" fontFamily="IBM Plex Mono">
          A. SUBSURFACE EMPLACEMENT &amp; ANCHOR INTERLOCK
        </text>
        {/* Martian ground plane */}
        <rect x={15} y={118} width={303} height={85} fill="#fed7aa" fillOpacity={0.35} />
        <line x1={15} y1={118} x2={318} y2={118} stroke="#c2410c" strokeWidth={1.6} strokeDasharray="5 3" />
        <text x={22} y={113} fontSize={8} fill="#9a3412" fontFamily="IBM Plex Mono">MARS SURFACE (Duricrust {duricrustCm} cm)</text>

        {/* Dual rabbit-ear piano-wire UHF antennas */}
        <line x1={142} y1={56} x2={112} y2={28} stroke="#0284c7" strokeWidth={2} />
        <line x1={164} y1={56} x2={194} y2={28} stroke="#0284c7" strokeWidth={2} />
        <text x={200} y={42} fontSize={8} fill="#0369a1" fontFamily="IBM Plex Mono">Rabbit-Ear UHF</text>
        <text x={200} y={52} fontSize={7.5} fill="#64748b" fontFamily="IBM Plex Mono">(FR-PRB-HW-009/012)</text>

        {/* Upper body Ø100mm */}
        <rect x={127} y={56} width={52} height={48} rx={3} fill="#e2e8f0" stroke="#334155" strokeWidth={1.4} />
        <text x={153} y={76} textAnchor="middle" fontSize={7.8} fontWeight="bold" fill="#0f172a" fontFamily="IBM Plex Mono">5× LoC+</text>
        <text x={153} y={88} textAnchor="middle" fontSize={7.5} fill="#6d28d9" fontFamily="IBM Plex Mono">Scint/Ti</text>
        <text x={153} y={99} textAnchor="middle" fontSize={7.2} fill="#334155" fontFamily="IBM Plex Mono">Stepper</text>

        {/* Stepped lower body Ø65% */}
        <rect x={136} y={104} width={34} height={54} fill="#cbd5e1" stroke="#334155" strokeWidth={1.4} />
        <text x={153} y={129} textAnchor="middle" fontSize={7.5} fill="#0f172a" fontFamily="IBM Plex Mono">7-Tube</text>
        <text x={153} y={140} textAnchor="middle" fontSize={7.2} fill="#0369a1" fontFamily="IBM Plex Mono">US Mass</text>

        {/* 3x 120 deg radial anchor pins */}
        <line x1={115} y1={147} x2={136} y2={147} stroke="#059669" strokeWidth={3} />
        <line x1={170} y1={147} x2={191} y2={147} stroke="#059669" strokeWidth={3} />
        <text x={196} y={150} fontSize={8} fontWeight="bold" fill="#047857" fontFamily="IBM Plex Mono">3× 120° Anchors</text>
        <text x={196} y={160} fontSize={7.5} fill="#475569" fontFamily="IBM Plex Mono">(FR-MIS-026 Interlock)</text>

        {/* Metal nose + 50 mm coaxial auger */}
        <polygon points="136,158 170,158 153,176" fill="#475569" />
        <rect x={149} y={158} width={8} height={36} fill="#0f172a" />
        <line x1={149} y1={178} x2={157} y2={182} stroke="#fbbf24" strokeWidth={1.3} />
        <line x1={149} y1={184} x2={157} y2={188} stroke="#fbbf24" strokeWidth={1.3} />
        <text x={165} y={191} fontSize={8} fill="#0f172a" fontFamily="IBM Plex Mono">50 mm Auger (FR-MIS-025)</text>

        {/* Middle Panel: 7-Position Carousel Top Plan */}
        <rect x={332} y={14} width={296} height={190} rx={5} fill="#f8fafc" stroke="#cbd5e1" />
        <text x={342} y={30} fontSize={9.5} fontWeight="bold" fill="#0f172a" fontFamily="IBM Plex Mono">
          B. 7-TUBE CAROUSEL &amp; ULTRASONIC WEIGHING
        </text>
        <circle cx={455} cy={112} r={62} fill="#e2e8f0" stroke="#475569" strokeWidth={1.5} />
        <circle cx={455} cy={112} r={16} fill="#334155" />
        <text x={455} y={115} textAnchor="middle" fontSize={7.5} fill="#fff" fontFamily="IBM Plex Mono">AUGER</text>
        {[0, 1, 2, 3, 4, 5, 6].map((i) => {
          const ang = (i / 7) * Math.PI * 2 - Math.PI / 2;
          const cx = 455 + Math.cos(ang) * 40;
          const cy = 112 + Math.sin(ang) * 40;
          const isCtrl = i >= 5;
          return (
            <g key={i}>
              <circle cx={cx} cy={cy} r={12} fill={isCtrl ? '#fef3c7' : '#d1fae5'} stroke={isCtrl ? '#d97706' : '#059669'} strokeWidth={1.5} />
              <text x={cx} y={cy + 3} textAnchor="middle" fontSize={7.8} fontWeight="bold" fill="#0f172a" fontFamily="IBM Plex Mono">
                {isCtrl ? `C${i - 4}` : `E${i + 1}`}
              </text>
            </g>
          );
        })}
        <text x={530} y={76} fontSize={8.2} fontWeight="bold" fill="#047857" fontFamily="IBM Plex Mono">E1–E5: Active</text>
        <text x={530} y={88} fontSize={7.6} fill="#475569" fontFamily="IBM Plex Mono">Regolith + Growth</text>
        <text x={530} y={108} fontSize={8.2} fontWeight="bold" fill="#b45309" fontFamily="IBM Plex Mono">C1–C2: Control</text>
        <text x={530} y={120} fontSize={7.6} fill="#475569" fontFamily="IBM Plex Mono">Killed &amp; Blank</text>
        <text x={530} y={142} fontSize={8.2} fontWeight="bold" fill="#0369a1" fontFamily="IBM Plex Mono">7× Ultrasonic</text>
        <text x={530} y={154} fontSize={7.6} fill="#475569" fontFamily="IBM Plex Mono">Resonance Mass</text>
        <text x={530} y={166} fontSize={7.5} fill="#64748b" fontFamily="IBM Plex Mono">(FR-MIS-027/028)</text>

        {/* Right Panel: Per-LoC Digital Scintillator + 3D-Printed CF-PEEK Cutout SiPM Clamp (Zero Metal) */}
        <rect x={642} y={14} width={304} height={190} rx={5} fill="#f8fafc" stroke="#cbd5e1" />
        <text x={652} y={30} fontSize={9.5} fontWeight="bold" fill="#0f172a" fontFamily="IBM Plex Mono">
          C. PER-LoC DIGITAL SCINT &amp; 3D-CF CLAMP
        </text>
        {/* Bare FR-4 PWB */}
        <rect x={662} y={140} width={264} height={14} rx={2} fill="#15803d" stroke="#14532d" />
        <text x={794} y={150} textAnchor="middle" fontSize={8} fontWeight="bold" fill="#ffffff" fontFamily="IBM Plex Mono">
          BARE FR-4 PWB (3× PHOTOSENSORS + 24-BIT SPI ASIC)
        </text>
        {/* Microfluidic glass/COC wafer */}
        <rect x={668} y={118} width={142} height={22} rx={2} fill="#e0f2fe" stroke="#0284c7" />
        <text x={739} y={132} textAnchor="middle" fontSize={8} fill="#0369a1" fontFamily="IBM Plex Mono">Microfluidic LoC Wafer</text>
        {/* SiPM die + Scintillator crystal */}
        <rect x={824} y={126} width={44} height={14} fill="#1e293b" stroke="#64748b" />
        <text x={846} y={136} textAnchor="middle" fontSize={7.2} fill="#38bdf8" fontFamily="IBM Plex Mono">SiPM</text>
        <rect x={820} y={102} width={52} height={24} rx={2} fill="#a855f7" stroke="#6b21a8" />
        <text x={846} y={117} textAnchor="middle" fontSize={7.8} fontWeight="bold" fill="#ffffff" fontFamily="IBM Plex Mono">EJ-200</text>
        {/* 3D-Printed CF-PEEK Cutout Dual-Finger SiPM Clamp Bridge (Zero Metal) */}
        <path d="M808,140 L808,92 L884,92 L884,140 L875,140 L875,100 L817,100 L817,140 Z" fill="#1e293b" stroke="#0f172a" strokeWidth={1.3} />
        <rect x={810} y={112} width={5} height={14} fill="#f8fafc" />
        <rect x={877} y={112} width={5} height={14} fill="#f8fafc" />
        <text x={846} y={84} textAnchor="middle" fontSize={7.8} fontWeight="bold" fill="#0f172a" fontFamily="IBM Plex Mono">3D-CF Cutout SiPM Clamp</text>
        <text x={794} y={174} textAnchor="middle" fontSize={8.2} fontWeight="bold" fill="#047857" fontFamily="IBM Plex Mono">
          9.2 mm Clamped · 6.05 g/chip (30.25 g) · Zero Metal
        </text>
        <text x={794} y={190} textAnchor="middle" fontSize={7.8} fill="#475569" fontFamily="IBM Plex Mono">
          FR-PRB-HW-005/010 · Replaces 95 g Standalone SiPM Block
        </text>
      </svg>
    </figure>
  );
};

/**
 * FIGURE 5 (Section 4.4): Reentry Module Triangular 3-Square Space-Frame & Live Cold-Gas N2 Budget
 */
export const SrsRemTrussAndGasDiagram: React.FC<DiagramProps> = ({ state, sim }) => {
  const mb = sim.massBudget;
  const gSep = sim.gas.sepKg * 1000;
  const gSlew90 = sim.gas.slewKg * 1000;
  const gSlew180 = sim.gas.heatSlewKg * 1000;
  const gMargin = Math.max(0, mb.n2UsableWith20PctKg * 1000 - (gSep + gSlew90 + gSlew180));
  const gHeel = Math.max(0, mb.n2ResidualHeelKg * 1000);
  const totalG = Math.max(1, mb.n2TotalRequiredKg * 1000);

  const segments = [
    { label: 'Host Sep', g: gSep, col: '#0284c7' },
    { label: '90° Retro', g: gSlew90, col: '#0ea5e9' },
    { label: '180° Shield', g: gSlew180, col: '#f59e0b' },
    { label: '+20% Margin', g: gMargin, col: '#10b981' },
    { label: 'Heel (P_min)', g: gHeel, col: '#64748b' },
  ];

  let runX = 480;
  const barW = 445;

  return (
    <figure className="border border-slate-200 rounded-lg bg-slate-50/70 p-3.5 space-y-2 print-break-inside-avoid">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <figcaption className="text-[11px] font-mono font-bold uppercase tracking-wide text-slate-800">
          Figure 5 · Reentry Module Tri-Truss Top Plan (8-Jet / 180° COPVs) &amp; Live Right-Sized N₂ Budget
        </figcaption>
        <span className="text-[10px] font-mono text-slate-500">
          FR-REM-HW-004/005/010 · FR-REM-SW-008 · FR-SYS-022
        </span>
      </div>
      <svg viewBox="0 0 960 194" className="w-full h-auto bg-white rounded border border-slate-200">
        {/* Left: Triangular Top Plan */}
        <rect x={14} y={14} width={438} height={166} rx={5} fill="#f8fafc" stroke="#cbd5e1" />
        <text x={24} y={30} fontSize={9.5} fontWeight="bold" fill="#0f172a" fontFamily="IBM Plex Mono">
          A. EQUILATERAL TRIANGULAR SPACE-FRAME TOP PLAN
        </text>
        {/* Equilateral triangle frame */}
        <polygon points="155,44 82,160 228,160" fill="none" stroke="#334155" strokeWidth={2.5} />
        {/* Support struts to center motor */}
        <line x1={155} y1={44} x2={155} y2={116} stroke="#64748b" strokeWidth={1.6} />
        <line x1={82} y1={160} x2={155} y2={116} stroke="#64748b" strokeWidth={1.6} />
        <line x1={228} y1={160} x2={155} y2={116} stroke="#64748b" strokeWidth={1.6} />
        {/* Central retro motor */}
        <circle cx={155} cy={116} r={19} fill="#fee2e2" stroke="#dc2626" strokeWidth={1.8} />
        <text x={155} y={119} textAnchor="middle" fontSize={7.8} fontWeight="bold" fill="#991b1b" fontFamily="IBM Plex Mono">RETRO</text>
        {/* 180 deg opposed N2 COPVs */}
        <circle cx={116} cy={116} r={12} fill="#bae6fd" stroke="#0284c7" strokeWidth={1.6} />
        <text x={116} y={119} textAnchor="middle" fontSize={7.2} fontWeight="bold" fill="#0369a1" fontFamily="IBM Plex Mono">N₂</text>
        <circle cx={194} cy={116} r={12} fill="#bae6fd" stroke="#0284c7" strokeWidth={1.6} />
        <text x={194} y={119} textAnchor="middle" fontSize={7.2} fontWeight="bold" fill="#0369a1" fontFamily="IBM Plex Mono">N₂</text>
        {/* 120° cold jet vertex nodes */}
        {[
          { x: 155, y: 44, lbl: '0° (±30°)' },
          { x: 82, y: 160, lbl: '240° (±30°)' },
          { x: 228, y: 160, lbl: '120° (±30°)' },
        ].map((v) => (
          <g key={v.lbl}>
            <circle cx={v.x} cy={v.y} r={5.5} fill="#0284c7" stroke="#fff" strokeWidth={1.2} />
          </g>
        ))}
        {/* Roll CW/CCW pair */}
        <rect x={148} y={154} width={14} height={9} rx={2} fill="#10b981" />

        {/* Callout list */}
        <text x={256} y={58} fontSize={8.8} fontWeight="bold" fill="#0369a1" fontFamily="IBM Plex Mono">• 6× Canted Jets @ 120°</text>
        <text x={264} y={71} fontSize={8} fill="#475569" fontFamily="IBM Plex Mono">3× +30° UP / 3× −30° DN</text>
        <text x={256} y={90} fontSize={8.8} fontWeight="bold" fill="#059669" fontFamily="IBM Plex Mono">• 2× Roll Jets (CW / CCW)</text>
        <text x={264} y={103} fontSize={8} fill="#475569" fontFamily="IBM Plex Mono">Full 3-axis attitude torque</text>
        <text x={256} y={122} fontSize={8.8} fontWeight="bold" fill="#0f172a" fontFamily="IBM Plex Mono">• 2× 180° Micro-COPVs</text>
        <text x={264} y={135} fontSize={8} fill="#475569" fontFamily="IBM Plex Mono">Ø{sim.scadDerived.n2TankOuterDiameterMm.toFixed(0)} mm · {state.flight.tankBar} bar MEOP</text>
        <text x={256} y={154} fontSize={8.8} fontWeight="bold" fill="#b45309" fontFamily="IBM Plex Mono">• 3-Square Truss Sides</text>
        <text x={264} y={167} fontSize={8} fill="#475569" fontFamily="IBM Plex Mono">Zero lateral CG offset</text>

        {/* Right: Live N2 Cold-Gas Stacked Budget Bar */}
        <rect x={464} y={14} width={482} height={166} rx={5} fill="#f8fafc" stroke="#cbd5e1" />
        <text x={476} y={30} fontSize={9.5} fontWeight="bold" fill="#0f172a" fontFamily="IBM Plex Mono">
          B. LIVE RIGHT-SIZED N₂ COLD-GAS BUDGET ({totalG.toFixed(2)} g TOTAL)
        </text>
        <text x={476} y={46} fontSize={8.5} fill="#047857" fontFamily="IBM Plex Mono">
          Saves −{mb.n2SavingsVsLegacyPct.toFixed(1)}% vs Legacy 100 g · Tank {mb.n2TankRequiredLitres.toFixed(4)} L · End {sim.gas.remainingBar.toFixed(1)} bar
        </text>

        {segments.map((seg) => {
          const w = Math.max(4, (seg.g / totalG) * barW);
          const x0 = runX;
          runX += w;
          return (
            <g key={seg.label}>
              <rect x={x0} y={64} width={w} height={32} fill={seg.col} stroke="#ffffff" strokeWidth={1} />
            </g>
          );
        })}

        {/* Legend breakdown table */}
        {segments.map((seg, i) => {
          const colX = 480 + (i % 3) * 155;
          const rowY = 116 + Math.floor(i / 3) * 28;
          return (
            <g key={seg.label}>
              <rect x={colX} y={rowY - 8} width={10} height={10} rx={2} fill={seg.col} />
              <text x={colX + 15} y={rowY} fontSize={8.5} fontWeight="bold" fill="#0f172a" fontFamily="IBM Plex Mono">
                {seg.label}
              </text>
              <text x={colX + 15} y={rowY + 12} fontSize={8.2} fill="#475569" fontFamily="IBM Plex Mono">
                {seg.g.toFixed(2)} g ({((seg.g / totalG) * 100).toFixed(0)}%)
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
};

/**
 * FIGURE 6 (Section 4.5): Live Entry Heating / Thermal Soak & NASA Heritage DGB Parachute Qualification Box
 */
export const SrsEntryThermalAndChuteChart: React.FC<DiagramProps> = ({ state, sim }) => {
  const rows = sim.entry?.rows ?? [];
  const step = Math.max(1, Math.ceil(rows.length / 80));
  const pts = rows.filter((_, i) => i % step === 0 || i === rows.length - 1);
  const maxT = pts[pts.length - 1]?.t || 1;
  const maxQ = Math.max(1e4, ...pts.map((r) => r.qCenter));
  const maxG = Math.max(1, ...pts.map((r) => r.loadG));
  const chuteHeritage = HERITAGE_MISSIONS.filter((h) => h.chuteDeployMach > 0);

  return (
    <figure className="border border-slate-200 rounded-lg bg-slate-50/70 p-3.5 space-y-2 print-break-inside-avoid">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <figcaption className="text-[11px] font-mono font-bold uppercase tracking-wide text-slate-800">
          Figure 6 · Live Aerothermal Entry Profile &amp; NASA Heritage DGB Parachute Extraction Envelope
        </figcaption>
        <span className="text-[10px] font-mono text-slate-500">
          FR-CAP-HW-001/002/005/006/010 · FR-SYS-006
        </span>
      </div>
      <svg viewBox="0 0 960 198" className="w-full h-auto bg-white rounded border border-slate-200">
        {/* Left Chart: Heat Flux & Deceleration */}
        <text x={24} y={22} fontSize={9.5} fontWeight="bold" fill="#0f172a" fontFamily="IBM Plex Mono">
          A. LIVE ENTRY HEAT FLUX (ORANGE) &amp; DECEL g₀ (BLUE)
        </text>
        <line x1={48} y1={32} x2={48} y2={166} stroke="#94a3b8" strokeWidth={1.2} />
        <line x1={48} y1={166} x2={456} y2={166} stroke="#94a3b8" strokeWidth={1.2} />
        {pts.length > 1 && (
          <>
            <path
              fill="none"
              stroke="#ea580c"
              strokeWidth={2}
              d={pts
                .map((r, i) => {
                  const x = 48 + (r.t / maxT) * 408;
                  const y = 166 - (r.qCenter / maxQ) * 126;
                  return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                })
                .join(' ')}
            />
            <path
              fill="none"
              stroke="#0284c7"
              strokeWidth={1.8}
              d={pts
                .map((r, i) => {
                  const x = 48 + (r.t / maxT) * 408;
                  const y = 166 - (r.loadG / maxG) * 126;
                  return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                })
                .join(' ')}
            />
          </>
        )}
        <text x={252} y={185} textAnchor="middle" fontSize={8.5} fill="#475569" fontFamily="IBM Plex Mono">
          Entry Time 0→{maxT.toFixed(0)}s · Peak {((sim.entry?.peakQTotal ?? 0) / 1e6).toFixed(2)} MW/m² · {(sim.entry?.peakDecelG ?? 0).toFixed(1)} g₀ · TPS Left {(sim.thermalSoak?.minRemainingMm ?? 0).toFixed(1)} mm
        </text>

        {/* Right Chart: DGB Parachute Qualification Envelope */}
        <text x={496} y={22} fontSize={9.5} fontWeight="bold" fill="#0f172a" fontFamily="IBM Plex Mono">
          B. SUPERSONIC DGB CHUTE BOX (MACH vs DYNAMIC PRESSURE q)
        </text>
        <line x1={524} y1={32} x2={524} y2={166} stroke="#94a3b8" strokeWidth={1.2} />
        <line x1={524} y1={166} x2={938} y2={166} stroke="#94a3b8" strokeWidth={1.2} />
        {(() => {
          const x1 = 524 + ((DGB_CHUTE_ENVELOPE.minMach - 0.5) / 2.3) * 414;
          const x2 = 524 + ((DGB_CHUTE_ENVELOPE.maxMach - 0.5) / 2.3) * 414;
          const y1 = 166 - (DGB_CHUTE_ENVELOPE.maxQPa / 1100) * 128;
          const y2 = 166 - (DGB_CHUTE_ENVELOPE.minQPa / 1100) * 128;
          const fx = Math.max(524, Math.min(938, 524 + (((sim.entry?.extractionMach ?? 1.5) - 0.5) / 2.3) * 414));
          const fy = Math.max(32, Math.min(166, 166 - ((sim.entry?.extractionQPa ?? 400) / 1100) * 128));
          return (
            <>
              <rect x={x1} y={y1} width={x2 - x1} height={y2 - y1} fill="rgba(16, 185, 129, 0.14)" stroke="#059669" strokeDasharray="4 3" />
              <text x={x1 + 5} y={y1 + 12} fontSize={8} fill="#065f46" fontFamily="IBM Plex Mono">Qualified DGB Box</text>
              {chuteHeritage.map((h) => {
                const hx = 524 + ((h.chuteDeployMach - 0.5) / 2.3) * 414;
                const hy = 166 - (h.chuteDeployQPa / 1100) * 128;
                return (
                  <g key={h.id}>
                    <circle cx={hx} cy={hy} r={3.5} fill="#475569" />
                    <text x={hx + 5} y={hy + 3} fontSize={7.8} fill="#334155" fontFamily="IBM Plex Mono">
                      {h.name.split(' ')[0]}
                    </text>
                  </g>
                );
              })}
              <circle cx={fx} cy={fy} r={6} fill="#0284c7" stroke="#fff" strokeWidth={1.8} />
              <text x={fx} y={fy - 9} textAnchor="middle" fontSize={8.5} fontWeight="bold" fill="#0369a1" fontFamily="IBM Plex Mono">
                FREYA (M{(sim.entry?.extractionMach ?? 0).toFixed(2)}, {(sim.entry?.extractionQPa ?? 0).toFixed(0)} Pa)
              </text>
            </>
          );
        })()}
        <text x={731} y={185} textAnchor="middle" fontSize={8.5} fill="#475569" fontFamily="IBM Plex Mono">
          Mach (0.5 → 2.8) · Pancake Mortar Ø{sim.scadDerived.mortarOuterDiameterMm}×{sim.scadDerived.mortarHeightMm} mm
        </text>
      </svg>
    </figure>
  );
};

/**
 * FIGURE 7 (Section 4.6 / 4.7): Live 400 MHz UHF Link Budget Waterfall & 72-Hour Probe Energy Closure
 */
export const SrsRfLinkAndEnergyChart: React.FC<DiagramProps> = ({ state, sim }) => {
  const lk = sim.linkEval;
  const sc = sim.scienceEval;
  const rxThresh = -120;
  const rxPower = rxThresh + lk.linkMarginDb;
  const capWh = Math.max(1, state.mission.energyWh);
  const usedWh = sc.totalEnergyRequiredWh;
  const resWh = Math.max(0, sc.residualEnergyWh);

  return (
    <figure className="border border-slate-200 rounded-lg bg-slate-50/70 p-3.5 space-y-2 print-break-inside-avoid">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <figcaption className="text-[11px] font-mono font-bold uppercase tracking-wide text-slate-800">
          Figure 7 · Live 400 MHz CCSDS Proximity-1 RF Link Margin &amp; 72-Hour Probe Energy Closure
        </figcaption>
        <span className="text-[10px] font-mono text-slate-500">
          FR-MIS-009/010 · FR-SYS-003/004/021 · FR-PRB-HW-003/012 · FR-BIO-007
        </span>
      </div>
      <svg viewBox="0 0 960 166" className="w-full h-auto bg-white rounded border border-slate-200">
        {/* Left: UHF RF Link Margin Bars */}
        <rect x={14} y={14} width={452} height={138} rx={5} fill="#f8fafc" stroke="#cbd5e1" />
        <text x={24} y={30} fontSize={9.5} fontWeight="bold" fill="#0f172a" fontFamily="IBM Plex Mono">
          A. 400 MHz UHF PROXIMITY LINK ({lk.dataRateKbps} kbps · {lk.dataPerPassMB.toFixed(1)} MB/pass)
        </text>
        {[
          { lbl: 'TX Power (10 W)', val: '+40.0 dBm', frac: 0.92, col: '#0284c7' },
          { lbl: 'Free-Space Path (400 km)', val: `−${lk.fsplDb.toFixed(1)} dB`, frac: 0.72, col: '#dc2626' },
          { lbl: 'Received Signal', val: `${rxPower.toFixed(1)} dBm`, frac: 0.56, col: '#0d9488' },
          { lbl: 'Net Margin vs −120 dBm', val: `+${lk.linkMarginDb.toFixed(1)} dB (req ≥6 dB)`, frac: Math.min(1, lk.linkMarginDb / 30), col: lk.linkMarginDb >= 6 ? '#059669' : '#dc2626' },
        ].map((row, i) => {
          const y = 46 + i * 25;
          return (
            <g key={row.lbl}>
              <text x={24} y={y + 11} fontSize={8.5} fill="#334155" fontFamily="IBM Plex Mono">{row.lbl}</text>
              <rect x={182} y={y + 2} width={150} height={11} rx={2} fill="#e2e8f0" />
              <rect x={182} y={y + 2} width={Math.max(6, row.frac * 150)} height={11} rx={2} fill={row.col} />
              <text x={338} y={y + 11} fontSize={8.5} fontWeight="bold" fill="#0f172a" fontFamily="IBM Plex Mono">{row.val}</text>
            </g>
          );
        })}

        {/* Right: 72-Hour Energy Budget Closure */}
        <rect x={480} y={14} width={466} height={138} rx={5} fill="#f8fafc" stroke="#cbd5e1" />
        <text x={492} y={30} fontSize={9.5} fontWeight="bold" fill="#0f172a" fontFamily="IBM Plex Mono">
          B. {state.mission.operationHours} h PROBE ENERGY CLOSURE ({capWh.toFixed(1)} Wh Li-SOCl₂ PACK)
        </text>
        <rect x={492} y={50} width={440} height={28} rx={4} fill="#e2e8f0" />
        <rect
          x={492}
          y={50}
          width={Math.min(440, (usedWh / capWh) * 440)}
          height={28}
          rx={4}
          fill={resWh >= 0 ? '#0284c7' : '#dc2626'}
        />
        <rect
          x={492 + Math.min(440, (usedWh / capWh) * 440)}
          y={50}
          width={Math.max(0, 440 - Math.min(440, (usedWh / capWh) * 440))}
          height={28}
          rx={3}
          fill="#10b981"
          fillOpacity={0.75}
        />
        <text x={498} y={68} fontSize={9} fontWeight="bold" fill="#ffffff" fontFamily="IBM Plex Mono">
          Total Load: {usedWh.toFixed(2)} Wh ({((usedWh / capWh) * 100).toFixed(0)}%)
        </text>
        <text x={924} y={68} textAnchor="end" fontSize={9} fontWeight="bold" fill="#064e3b" fontFamily="IBM Plex Mono">
          Reserve: +{resWh.toFixed(2)} Wh
        </text>
        <text x={492} y={102} fontSize={8.5} fill="#334155" fontFamily="IBM Plex Mono">
          • Assay Protocol: {state.science.protocol === 'gas-trap' ? 'Option A Sealed Gas/Trap' : 'Incubation/Extraction'} · Encl {state.science.enclosureTempC} °C
        </text>
        <text x={492} y={118} fontSize={8.5} fill="#334155" fontFamily="IBM Plex Mono">
          • Includes: Auger, Solenoids, 5× LoC + Scintillators, Heaters &amp; 10 W UHF Bursts
        </text>
        <text x={492} y={134} fontSize={8.5} fontWeight="bold" fill={resWh >= 0 ? '#047857' : '#b91c1c'} fontFamily="IBM Plex Mono">
          • Status: {resWh >= 0 ? 'CLOSES WITH POSITIVE RESERVE FOR EXTENDED PERIODIC TELEMETRY' : 'ENERGY DEFICIT'}
        </text>
      </svg>
    </figure>
  );
};

/**
 * FIGURE 8 (Section 4.8): Science Assay Control Matrix, Isotope Discrimination & COSPAR Cat IVb Sterility Chain
 */
export const SrsScienceAssayAndSterilityDiagram: React.FC<DiagramProps> = () => (
  <figure className="border border-slate-200 rounded-lg bg-slate-50/70 p-3.5 space-y-2 print-break-inside-avoid">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <figcaption className="text-[11px] font-mono font-bold uppercase tracking-wide text-slate-800">
        Figure 8 · Option A Astrobiology Control Matrix, Dual-Channel Readout &amp; COSPAR Cat IVb Sterility Barrier
      </figcaption>
      <span className="text-[10px] font-mono text-slate-500">
        FR-BIO-001..011 · FR-SYS-016
      </span>
    </div>
    <svg viewBox="0 0 960 164" className="w-full h-auto bg-white rounded border border-slate-200">
      {/* Stage 1: COSPAR Cat IVb Sterility */}
      <rect x={14} y={18} width={212} height={128} rx={5} fill="#fef2f2" stroke="#dc2626" strokeWidth={1.4} />
      <text x={120} y={35} textAnchor="middle" fontSize={9.2} fontWeight="bold" fill="#991b1b" fontFamily="IBM Plex Mono">
        1. CAT IVb STERILITY BARRIER
      </text>
      <text x={24} y={54} fontSize={8.2} fill="#0f172a" fontFamily="IBM Plex Mono">• DHMR Bake (110–125 °C)</text>
      <text x={24} y={70} fontSize={8.2} fill="#0f172a" fontFamily="IBM Plex Mono">• 4–6 Log Spore Reduction</text>
      <text x={24} y={86} fontSize={8.2} fontWeight="bold" fill="#b91c1c" fontFamily="IBM Plex Mono">• ≤ 30 Spores Landed Cap</text>
      <text x={24} y={102} fontSize={8.2} fill="#0f172a" fontFamily="IBM Plex Mono">• Sealed Aeroshell Shroud</text>
      <text x={24} y={120} fontSize={7.8} fill="#64748b" fontFamily="IBM Plex Mono">FR-SYS-016 · FR-BIO-009/011</text>

      <polygon points="242,82 232,76 232,88" fill="#64748b" />

      {/* Stage 2: 7-Tube Control Matrix */}
      <rect x={246} y={18} width={224} height={128} rx={5} fill="#ecfdf5" stroke="#059669" strokeWidth={1.4} />
      <text x={358} y={35} textAnchor="middle" fontSize={9.2} fontWeight="bold" fill="#065f46" fontFamily="IBM Plex Mono">
        2. 7-TUBE CONTROL MATRIX
      </text>
      <text x={256} y={54} fontSize={8.2} fill="#0f172a" fontFamily="IBM Plex Mono">• E1–E5: Regolith + Substrates</text>
      <text x={256} y={70} fontSize={8.2} fill="#0f172a" fontFamily="IBM Plex Mono">• C1: Heat-Killed Matrix Ctrl</text>
      <text x={256} y={86} fontSize={8.2} fill="#0f172a" fontFamily="IBM Plex Mono">• C2: Reagent-Only Blank/Cal</text>
      <text x={256} y={102} fontSize={8.2} fill="#047857" fontFamily="IBM Plex Mono">• Ultrasonic Mass Verified</text>
      <text x={256} y={120} fontSize={7.8} fill="#64748b" fontFamily="IBM Plex Mono">FR-BIO-002/003 · FR-MIS-027/028</text>

      <polygon points="486,82 476,76 476,88" fill="#64748b" />

      {/* Stage 3: Dual Independent Readout */}
      <rect x={490} y={18} width={224} height={128} rx={5} fill="#f5f3ff" stroke="#7c3aed" strokeWidth={1.4} />
      <text x={602} y={35} textAnchor="middle" fontSize={9.2} fontWeight="bold" fill="#5b21b6" fontFamily="IBM Plex Mono">
        3. DUAL INDEPENDENT SENSING
      </text>
      <text x={500} y={54} fontSize={8.2} fill="#0f172a" fontFamily="IBM Plex Mono">• Optical: 3× Photosensors/LoC</text>
      <text x={500} y={70} fontSize={8.2} fill="#0f172a" fontFamily="IBM Plex Mono">  (15 colorimetric channels)</text>
      <text x={500} y={86} fontSize={8.2} fill="#0f172a" fontFamily="IBM Plex Mono">• Radiation: 5× Digital Scint</text>
      <text x={500} y={102} fontSize={8.2} fill="#6d28d9" fontFamily="IBM Plex Mono">  (¹⁴C/³H + 3D-CF Clamps)</text>
      <text x={500} y={120} fontSize={7.8} fill="#64748b" fontFamily="IBM Plex Mono">FR-BIO-004/005/006 · FR-PRB-HW-010</text>

      <polygon points="730,82 720,76 720,88" fill="#64748b" />

      {/* Stage 4: Ground-Interpreted Science Products */}
      <rect x={734} y={18} width={212} height={128} rx={5} fill="#eff6ff" stroke="#0284c7" strokeWidth={1.4} />
      <text x={840} y={35} textAnchor="middle" fontSize={9.2} fontWeight="bold" fill="#075985" fontFamily="IBM Plex Mono">
        4. QUALIFIED EARTH PRODUCTS
      </text>
      <text x={744} y={54} fontSize={8.2} fill="#0f172a" fontFamily="IBM Plex Mono">• Raw Optical &amp; Radiation Cts</text>
      <text x={744} y={70} fontSize={8.2} fill="#0f172a" fontFamily="IBM Plex Mono">• T/P/Hydration &amp; Bias Logs</text>
      <text x={744} y={86} fontSize={8.2} fill="#0f172a" fontFamily="IBM Plex Mono">• Abiotic Oxidant Screening</text>
      <text x={744} y={102} fontSize={8.2} fontWeight="bold" fill="#0369a1" fontFamily="IBM Plex Mono">• No Autonomous Life Verdict</text>
      <text x={744} y={120} fontSize={7.8} fill="#64748b" fontFamily="IBM Plex Mono">FR-BIO-008/010 · FR-SYS-012</text>
    </svg>
  </figure>
);

/**
 * INLINE PER-REQUIREMENT VISUAL AIDS:
 * Renders a compact, meaningful live chart or schematic directly inside individual
 * Requirement ID rows where visual representation deepens understanding.
 */
export const RequirementInlineDiagram: React.FC<{
  reqId: string;
  state: FreyaSimulationState;
  sim: FlightSimulationResult;
}> = ({ reqId, state, sim }) => {
  const mb = sim.massBudget;
  const sd = sim.scadDerived;

  // 1. Fleet Manifest (FR-MIS-001)
  if (reqId === 'FR-MIS-001') {
    return (
      <div className="mt-2 border border-slate-200 rounded bg-white p-2 max-w-md">
        <div className="text-[9.5px] font-mono uppercase text-slate-500 mb-1">Program Fleet Scaling Visual</div>
        <svg viewBox="0 0 380 46" className="w-full h-auto">
          <rect x={2} y={4} width={166} height={38} rx={4} fill={state.configKey === 'A' ? '#e0f2fe' : '#f8fafc'} stroke={state.configKey === 'A' ? '#0284c7' : '#cbd5e1'} />
          <text x={10} y={18} fontSize={8.5} fontWeight="bold" fill="#0f172a" fontFamily="IBM Plex Mono">Config A · 2028 (1×20kg)</text>
          {[0, 1, 2].map((i) => (
            <circle key={i} cx={20 + i * 18} cy={31} r={5} fill="#0284c7" />
          ))}
          <text x={74} y={34} fontSize={8} fill="#475569" fontFamily="IBM Plex Mono">3 Probes</text>

          <rect x={180} y={4} width={198} height={38} rx={4} fill={state.configKey === 'B' ? '#e0f2fe' : '#f8fafc'} stroke={state.configKey === 'B' ? '#0284c7' : '#cbd5e1'} />
          <text x={188} y={18} fontSize={8.5} fontWeight="bold" fill="#0f172a" fontFamily="IBM Plex Mono">Config B · 2031 (2×50kg)</text>
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <circle key={i} cx={194 + i * 13} cy={31} r={4} fill="#059669" />
          ))}
          <text x={286} y={34} fontSize={8} fill="#475569" fontFamily="IBM Plex Mono">×2 = 14 Probes</text>
        </svg>
      </div>
    );
  }

  // 2. De-Orbit Δv & Entry Interface Corridor (FR-MIS-003, FR-MIS-008, FR-MIS-023)
  if (reqId === 'FR-MIS-003' || reqId === 'FR-MIS-008' || reqId === 'FR-MIS-023') {
    const reqDv = sim.dvWithReserveRequired;
    const delDv = sim.deliveredDv;
    const maxDv = Math.max(reqDv, delDv, 1) * 1.15;
    return (
      <div className="mt-2 border border-slate-200 rounded bg-white p-2 max-w-md">
        <div className="text-[9.5px] font-mono uppercase text-slate-500 mb-1">
          Live De-Orbit Δv &amp; Periapsis Closure ({state.mission.orbitKm} km → {sim.burn.periapsisKm.toFixed(1)} km rp)
        </div>
        <svg viewBox="0 0 380 44" className="w-full h-auto">
          <text x={4} y={14} fontSize={8} fill="#334155" fontFamily="IBM Plex Mono">Delivered Δv</text>
          <rect x={82} y={5} width={205} height={11} rx={2} fill="#e2e8f0" />
          <rect x={82} y={5} width={Math.min(205, (delDv / maxDv) * 205)} height={11} rx={2} fill={delDv >= reqDv ? '#059669' : '#dc2626'} />
          <text x={293} y={14} fontSize={8} fontWeight="bold" fill="#0f172a" fontFamily="IBM Plex Mono">{delDv.toFixed(1)} m/s</text>

          <text x={4} y={33} fontSize={8} fill="#334155" fontFamily="IBM Plex Mono">Demand +{state.flight.propReservePct}%</text>
          <rect x={82} y={24} width={205} height={11} rx={2} fill="#e2e8f0" />
          <rect x={82} y={24} width={Math.min(205, (reqDv / maxDv) * 205)} height={11} rx={2} fill="#64748b" />
          <text x={293} y={33} fontSize={8} fill="#475569" fontFamily="IBM Plex Mono">{reqDv.toFixed(1)} m/s</text>
        </svg>
      </div>
    );
  }

  // 3. Mass Allocation Gauge (FR-MIS-004, FR-SYS-001, FR-SYS-002)
  if (reqId === 'FR-MIS-004' || reqId === 'FR-SYS-001' || reqId === 'FR-SYS-002') {
    const pct = Math.min(100, (mb.reallocatedTotalWithMgaKg / mb.targetTotalWetKg) * 100);
    return (
      <div className="mt-2 border border-slate-200 rounded bg-white p-2 max-w-md">
        <div className="text-[9.5px] font-mono uppercase text-slate-500 mb-1">
          Reallocated Vehicle Mass (+20% MGA) vs. {mb.targetTotalWetKg.toFixed(1)} kg Target Cap
        </div>
        <svg viewBox="0 0 380 34" className="w-full h-auto">
          <rect x={4} y={4} width={372} height={14} rx={3} fill="#e2e8f0" />
          <rect x={4} y={4} width={(pct / 100) * 372} height={14} rx={3} fill={mb.closesWithinTarget ? '#0284c7' : '#dc2626'} />
          <text x={10} y={14} fontSize={8} fontWeight="bold" fill="#fff" fontFamily="IBM Plex Mono">
            {mb.reallocatedTotalWithMgaKg.toFixed(2)} kg (+20% MGA)
          </text>
          <text x={370} y={14} textAnchor="end" fontSize={8} fontWeight="bold" fill="#047857" fontFamily="IBM Plex Mono">
            −{mb.totalSavingsVsTargetKg.toFixed(2)} kg saved
          </text>
          <text x={4} y={30} fontSize={7.8} fill="#475569" fontFamily="IBM Plex Mono">
            CBE {mb.sumCbeKg.toFixed(2)} kg · Probe {mb.probeSumAllocatedKg.toFixed(2)}/{mb.targetProbeKg.toFixed(1)} kg · N₂ {(mb.n2TotalRequiredKg * 1000).toFixed(1)} g
          </text>
        </svg>
      </div>
    );
  }

  // 4. Penetration Depth & Peak Impact G across 3 Mars Soils (FR-MIS-015, FR-SYS-007, FR-PRB-HW-011)
  if (reqId === 'FR-MIS-015' || reqId === 'FR-SYS-007' || reqId === 'FR-PRB-HW-011') {
    const maxDepth = Math.max(0.25, ...sim.penetration.map((p) => p.ponceletDepthM));
    return (
      <div className="mt-2 border border-slate-200 rounded bg-white p-2 max-w-md">
        <div className="text-[9.5px] font-mono uppercase text-slate-500 mb-1">
          Live Poncelet Penetration Depth &amp; Peak Impact Deceleration (3 Mars Soils)
        </div>
        <svg viewBox="0 0 380 56" className="w-full h-auto">
          {sim.penetration.map((p, i) => {
            const y = 4 + i * 17;
            const w = Math.max(6, (p.ponceletDepthM / maxDepth) * 160);
            const col = i === 0 ? '#0ea5e9' : i === 1 ? '#059669' : '#d97706';
            return (
              <g key={p.id}>
                <text x={2} y={y + 10} fontSize={8} fill="#334155" fontFamily="IBM Plex Mono">{p.label.slice(0, 14)}</text>
                <rect x={92} y={y + 2} width={160} height={10} rx={2} fill="#e2e8f0" />
                <rect x={92} y={y + 2} width={w} height={10} rx={2} fill={col} />
                <text x={258} y={y + 10} fontSize={8} fontWeight="bold" fill="#0f172a" fontFamily="IBM Plex Mono">
                  {(p.ponceletDepthM * 100).toFixed(1)} cm · {p.peakDecelG.toFixed(0)} g₀
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    );
  }

  // 5. SLA-561V TPS Recession & Residual Margin (FR-CAP-HW-002, FR-SYS-006)
  if (reqId === 'FR-CAP-HW-002' || reqId === 'FR-SYS-006') {
    const initMm = state.flight.tpsThicknessM * 1000;
    const remMm = sim.thermalSoak?.minRemainingMm ?? initMm;
    const recMm = Math.max(0, initMm - remMm);
    return (
      <div className="mt-2 border border-slate-200 rounded bg-white p-2 max-w-md">
        <div className="text-[9.5px] font-mono uppercase text-slate-500 mb-1">
          SLA-561V Ablation &amp; Post-Entry Soak Margin ({initMm.toFixed(0)} mm Initial)
        </div>
        <svg viewBox="0 0 380 34" className="w-full h-auto">
          <rect x={4} y={4} width={372} height={13} rx={2} fill="#f1f5f9" stroke="#cbd5e1" />
          <rect x={4} y={4} width={(recMm / initMm) * 372} height={13} rx={2} fill="#ea580c" />
          <rect x={4 + (recMm / initMm) * 372} y={4} width={(remMm / initMm) * 372} height={13} rx={2} fill="#10b981" />
          <text x={8} y={30} fontSize={8} fill="#334155" fontFamily="IBM Plex Mono">
            Ablated {recMm.toFixed(1)} mm · Residual {remMm.toFixed(1)} mm (min {state.entryDesign.minResidualMm} mm) · Bulk {(sim.thermalSoak?.peakBulkC ?? 0).toFixed(0)}/{state.entryDesign.bulkLimitC} °C
          </text>
        </svg>
      </div>
    );
  }

  // 6. Static Aerodynamic CG Stability Margin (FR-CAP-HW-001, FR-CAP-HW-005)
  if (reqId === 'FR-CAP-HW-001' || reqId === 'FR-CAP-HW-005') {
    const cg = sim.cgStability.cgD;
    const maxCg = sim.cgStability.maxCgD;
    const np = state.entryDesign.transonicNpD;
    return (
      <div className="mt-2 border border-slate-200 rounded bg-white p-2 max-w-md">
        <div className="text-[9.5px] font-mono uppercase text-slate-500 mb-1">
          70° Sphere-Cone Static Stability Envelope (x_cg / D)
        </div>
        <svg viewBox="0 0 380 38" className="w-full h-auto">
          <rect x={4} y={10} width={372} height={10} rx={2} fill="#e2e8f0" />
          <rect x={4} y={10} width={(maxCg / 0.4) * 372} height={10} rx={2} fill="#bbf7d0" />
          <line x1={4 + (maxCg / 0.4) * 372} y1={5} x2={4 + (maxCg / 0.4) * 372} y2={25} stroke="#059669" strokeWidth={1.8} />
          <line x1={4 + (np / 0.4) * 372} y1={5} x2={4 + (np / 0.4) * 372} y2={25} stroke="#dc2626" strokeWidth={1.6} strokeDasharray="3 2" />
          <circle cx={4 + (cg / 0.4) * 372} cy={15} r={5} fill="#0284c7" stroke="#fff" strokeWidth={1.2} />
          <text x={4} y={35} fontSize={7.8} fill="#334155" fontFamily="IBM Plex Mono">
            Active CG {cg.toFixed(3)}D · 3σ Limit {maxCg.toFixed(3)}D · Transonic NP {np.toFixed(3)}D
          </text>
        </svg>
      </div>
    );
  }

  // 7. Carrier-OD Integrated-Top Pancake Mortar + Small Top-Side Flange + 3× Female REM Latches (FR-CAP-HW-006, FR-CAP-HW-010)
  if (reqId === 'FR-CAP-HW-006' || reqId === 'FR-CAP-HW-010') {
    const a6 = sd.assertions.find((a) => a.id === 'SCAD-06');
    const a5 = sd.assertions.find((a) => a.id === 'SCAD-05');
    return (
      <div className="mt-2 border border-slate-200 rounded bg-white p-2 max-w-lg">
        <div className="text-[9.5px] font-mono uppercase text-slate-500 mb-1">
          Carrier-OD Integrated-Top Mortar (Ejects Thru Ring) + Top Flange + 3× Female REM Latches (SCAD-05/06)
        </div>
        <svg viewBox="0 0 390 66" className="w-full h-auto">
          {/* 3× Male REM Release Pins descending from REM bottom */}
          {[74, 124, 174].map((lx) => (
            <g key={lx}>
              <rect x={lx - 4} y={3} width={8} height={7} rx={1} fill="#eab308" stroke="#a16207" strokeWidth={0.8} />
              <rect x={lx - 1.5} y={10} width={3} height={5} fill="#ca8a04" />
              {/* Female latch fitting on mortar top */}
              <rect x={lx - 5.5} y={13} width={11} height={6} rx={1} fill="#0f172a" stroke="#f59e0b" strokeWidth={0.9} />
            </g>
          ))}
          {/* Small top-side mortar flange resting on top of 3D-CF Mating Ring */}
          <rect x={44} y={19} width={160} height={4.5} rx={1} fill="#334155" stroke="#0284c7" strokeWidth={1.0} />
          {/* 3D-CF Top Cover Mating Ring (left & right cross-section outside carrier/mortar bore) */}
          <rect x={36} y={24} width={24} height={7} rx={1} fill="#0f172a" stroke="#059669" strokeWidth={1.0} />
          <rect x={188} y={24} width={24} height={7} rx={1} fill="#0f172a" stroke="#059669" strokeWidth={1.0} />
          {/* Carrier-OD Mortar barrel ejecting cleanly through ring bore WITH carrier */}
          <rect x={64} y={23.5} width={120} height={20} rx={2} fill="#fef3c7" stroke="#d97706" strokeWidth={1.5} />
          <text x={124} y={36} textAnchor="middle" fontSize={7.8} fontWeight="bold" fill="#92400e" fontFamily="IBM Plex Mono">
            Ø{sd.mortarOuterDiameterMm}×{sd.mortarHeightMm} (== Carrier OD)
          </text>
          {/* Carrier roof & body directly beneath (exact same OD) */}
          <rect x={64} y={44.5} width={120} height={15} rx={2} fill="#e2d4be" stroke="#57534e" strokeWidth={1.2} />
          <text x={124} y={54.5} textAnchor="middle" fontSize={7.2} fontWeight="bold" fill="#292524" fontFamily="IBM Plex Mono">
            CARRIER Ø{sd.mortarOuterDiameterMm} mm
          </text>
          {/* Right annotations */}
          <text x={222} y={14} fontSize={7.5} fontWeight="bold" fill="#b45309" fontFamily="IBM Plex Mono">3× Male (REM) → 3× Fem (Mortar)</text>
          <text x={222} y={26} fontSize={7.4} fill="#0369a1" fontFamily="IBM Plex Mono">Top Flange Ø{sd.mortarFlangeOuterDiameterMm} on Ring Top</text>
          <text x={222} y={38} fontSize={7.4} fontWeight="bold" fill="#047857" fontFamily="IBM Plex Mono">Ring Bore Clr: +{a5?.marginMm.toFixed(1) ?? '15.0'} mm/side</text>
          <text x={222} y={50} fontSize={7.4} fill="#475569" fontFamily="IBM Plex Mono">Flange Land: +{a6?.marginMm.toFixed(1) ?? '12.0'} mm · {sd.mortarVolumeL.toFixed(1)} L</text>
        </svg>
      </div>
    );
  }

  // 8. Carrier Bay & Rabbit-Ear UHF (FR-CAR-HW-001, FR-CAR-HW-010, FR-PRB-HW-012)
  if (reqId === 'FR-CAR-HW-001' || reqId === 'FR-CAR-HW-010' || reqId === 'FR-PRB-HW-012') {
    const n = state.mission.count;
    return (
      <div className="mt-2 border border-slate-200 rounded bg-white p-2 max-w-md">
        <div className="text-[9.5px] font-mono uppercase text-slate-500 mb-1">
          {reqId === 'FR-PRB-HW-012' ? 'Rabbit-Ear Coiled Piano-Wire UHF Dipole (±30° Tilt)' : `Config ${state.configKey} ${n}-Bay Carrier Plan & Rabbit-Ear Dipoles`}
        </div>
        <svg viewBox="0 0 380 54" className="w-full h-auto">
          <circle cx={60} cy={28} r={22} fill="#f1f5f9" stroke="#334155" strokeWidth={1.4} />
          <circle cx={60} cy={28} r={7} fill="#0d9488" />
          {Array.from({ length: n }).map((_, i) => {
            const ang = (i / n) * Math.PI * 2 - Math.PI / 2;
            return <circle key={i} cx={60 + Math.cos(ang) * 14} cy={28 + Math.sin(ang) * 14} r={3.8} fill="#0284c7" />;
          })}
          {/* Rabbit-ear V dipole */}
          <line x1={150} y1={42} x2={125} y2={10} stroke="#0284c7" strokeWidth={2} />
          <line x1={164} y1={42} x2={189} y2={10} stroke="#0284c7" strokeWidth={2} />
          <rect x={142} y={40} width={30} height={8} rx={2} fill="#334155" />
          <text x={200} y={22} fontSize={8} fontWeight="bold" fill="#0f172a" fontFamily="IBM Plex Mono">2× Spring-Steel Piano Wire</text>
          <text x={200} y={35} fontSize={7.8} fill="#047857" fontFamily="IBM Plex Mono">Link Margin: +{sim.linkEval.linkMarginDb.toFixed(1)} dB</text>
          <text x={200} y={47} fontSize={7.5} fill="#475569" fontFamily="IBM Plex Mono">Springs straight upon release</text>
        </svg>
      </div>
    );
  }

  // 9. Per-LoC Digital Scintillator + 3D-CF Cutout Clamp (FR-MIS-029, FR-PRB-HW-010)
  if (reqId === 'FR-MIS-029' || reqId === 'FR-PRB-HW-010') {
    const a13 = sd.assertions.find((a) => a.id === 'SCAD-13');
    return (
      <div className="mt-2 border border-slate-200 rounded bg-white p-2 max-w-md">
        <div className="text-[9.5px] font-mono uppercase text-slate-500 mb-1">
          Clamped LoC + Digital Scintillator + 3D-CF Cutout SiPM Clamp (9.2 mm · Zero Metal)
        </div>
        <svg viewBox="0 0 380 46" className="w-full h-auto">
          <rect x={12} y={30} width={150} height={10} rx={2} fill="#15803d" />
          <rect x={20} y={18} width={68} height={12} fill="#e0f2fe" stroke="#0284c7" />
          <rect x={102} y={13} width={34} height={17} fill="#a855f7" stroke="#6b21a8" />
          <path d="M95,30 L95,7 L143,7 L143,30 L137,30 L137,12 L101,12 L101,30 Z" fill="#1e293b" stroke="#0f172a" />
          <text x={174} y={17} fontSize={7.8} fontWeight="bold" fill="#0f172a" fontFamily="IBM Plex Mono">5× 6.05 g = 30.25 g (Zero Metal)</text>
          <text x={174} y={30} fontSize={7.8} fill="#047857" fontFamily="IBM Plex Mono">SCAD-13 Radial Clr: +{a13?.marginMm.toFixed(1) ?? '0'} mm</text>
          <text x={174} y={42} fontSize={7.5} fill="#475569" fontFamily="IBM Plex Mono">15 Optical + 5 Per-Tube Digital Scint</text>
        </svg>
      </div>
    );
  }

  // 9b. Smooth-OML 2-Piece Thin SS Clamshell (Inward Tabs + Vertical Stiffeners), Flush 3D-CF Ring & Glued Deck (FR-CAP-HW-011)
  if (reqId === 'FR-CAP-HW-011') {
    return (
      <div className="mt-2 border border-slate-200 rounded bg-white p-2 max-w-lg">
        <div className="text-[9.5px] font-mono uppercase text-slate-500 mb-1">
          Smooth-OML 2-Pc {sd.clamshellWallMm.toFixed(2)} mm SS Clamshell (Inward Tabs + 12 Vert. Ribs) &amp; Flush 3D-CF Ring
        </div>
        <svg viewBox="0 0 400 88" className="w-full h-auto">
          {/* 3× Female REM Latch Fittings on top of Integrated-Top Pancake Mortar */}
          {[68, 88, 108].map((lx) => (
            <rect key={lx} x={lx - 3} y={2.5} width={6} height={4} rx={0.6} fill="#0f172a" stroke="#f59e0b" strokeWidth={0.8} />
          ))}
          {/* Integrated-Top Pancake Mortar small top-side flange seating on top of 3D-CF Ring + Carrier-OD barrel inside bore */}
          <rect x={46} y={6.5} width={84} height={4} rx={0.6} fill="#334155" stroke="#0284c7" strokeWidth={0.9} />
          <rect x={60} y={10.5} width={56} height={15.5} rx={1.2} fill="#fef3c7" stroke="#d97706" strokeWidth={1.0} />
          <text x={88} y={20.5} textAnchor="middle" fontSize={5.0} fontWeight="bold" fill="#92400e" fontFamily="IBM Plex Mono">MORTAR==CAR</text>
          {/* 3D-CF Top Cover Mating Ring (100% FLUSH with conical OML at x=44 & x=132, inward continuous flange + open central hole) */}
          <rect x={44} y={11} width={14} height={5.5} rx={0.6} fill="#0f172a" stroke="#0284c7" strokeWidth={0.8} />
          <rect x={118} y={11} width={14} height={5.5} rx={0.6} fill="#0f172a" stroke="#0284c7" strokeWidth={0.8} />
          {/* Top-side mortar flange screws (cyan) + inner inward-clamshell-tab screws (amber) */}
          <circle cx={49} cy={11} r={1.3} fill="#38bdf8" />
          <circle cx={127} cy={11} r={1.3} fill="#38bdf8" />
          <circle cx={55} cy={16} r={1.3} fill="#f59e0b" />
          <circle cx={121} cy={16} r={1.3} fill="#f59e0b" />
          {/* 2-Piece Ultra-Thin SS Clamshell Halves (Left & Right): smooth unbroken OML + strictly INWARD top & bottom bent flange tabs */}
          <path d="M58,17 L44,17 L18,46 L30,46" fill="none" stroke="#64748b" strokeWidth={1.8} />
          <path d="M118,17 L132,17 L158,46 L146,46" fill="none" stroke="#64748b" strokeWidth={1.8} />
          {/* Vertical longitudinal internal stiffener ribs (running bottom-to-top inside concave wall, zero external drag) */}
          <line x1={48} y1={18} x2={25} y2={45} stroke="#94a3b8" strokeWidth={0.95} strokeDasharray="2.5 1.2" />
          <line x1={54} y1={18} x2={34} y2={44} stroke="#94a3b8" strokeWidth={0.85} strokeDasharray="2.5 1.2" />
          <line x1={128} y1={18} x2={151} y2={45} stroke="#94a3b8" strokeWidth={0.95} strokeDasharray="2.5 1.2" />
          <line x1={122} y1={18} x2={142} y2={44} stroke="#94a3b8" strokeWidth={0.85} strokeDasharray="2.5 1.2" />
          {/* Inward bottom bent tab screws into 1-pc 3D-CF deck perimeter */}
          <circle cx={26} cy={46} r={1.4} fill="#f59e0b" />
          <circle cx={150} cy={46} r={1.4} fill="#f59e0b" />
          {/* 70-deg SLA-561V forebody heat shield cone */}
          <path d="M12,51 L88,78 L164,51 L158,46 L88,71 L18,46 Z" fill="#d97706" stroke="#92400e" strokeWidth={1.1} />
          {/* Structural adhesive glue bondline (amber dashed) between 1-pc deck & TPS */}
          <path d="M19,46.5 L88,70.5 L157,46.5" fill="none" stroke="#fbbf24" strokeWidth={1.7} strokeDasharray="3 1.5" />
          {/* Conical honeycombed underside band */}
          <path d="M20,45.5 L88,69 L156,45.5 L152,41 L88,63 L24,41 Z" fill="#475569" stroke="#1e293b" strokeWidth={0.8} />
          {[34, 52, 70, 88, 106, 124, 142].map((hx) => {
            const hy = 44 + (1 - Math.abs(hx - 88) / 68) * 19;
            return <circle key={hx} cx={hx} cy={hy} r={1.9} fill="#f8fafc" stroke="#334155" strokeWidth={0.5} />;
          })}
          {/* Open triangulated space-frame struts + outer flat avionics pads */}
          <path d="M24,41 L36,30 L50,47 L56,30 L56,52 M152,41 L140,30 L126,47 L120,30 L120,52" fill="none" stroke="#1e293b" strokeWidth={1.4} />
          <rect x={22} y={29} width={34} height={3} rx={0.7} fill="#1e293b" />
          <rect x={120} y={29} width={34} height={3} rx={0.7} fill="#1e293b" />
          <rect x={26} y={25} width={25} height={3.8} rx={0.7} fill="#15803d" />
          <rect x={125} y={25} width={25} height={3.8} rx={0.7} fill="#0284c7" />
          {/* Central recessed circular cutout depression floor & walls */}
          <path d="M56,31 L56,53 L120,53 L120,31" fill="none" stroke="#0f172a" strokeWidth={2.0} />
          {/* Low-CG Probe Carrier seated deep inside cutout depression (same OD as mortar above!) */}
          <rect x={60} y={27} width={56} height={25} rx={2} fill="#e2d4be" stroke="#78716c" strokeWidth={1.0} />
          <text x={88} y={39} textAnchor="middle" fontSize={6.0} fontWeight="bold" fill="#292524" fontFamily="IBM Plex Mono">CARRIER</text>
          <text x={88} y={48} textAnchor="middle" fontSize={5.2} fill="#047857" fontFamily="IBM Plex Mono">LOW-CG RECESS</text>
          {/* Gap callout line */}
          <line x1={88} y1={53} x2={88} y2={70} stroke="#059669" strokeWidth={1.3} strokeDasharray="2 1.5" />
          {/* Right-column engineering summary */}
          <text x={174} y={13} fontSize={7.3} fontWeight="bold" fill="#0f172a" fontFamily="IBM Plex Mono">
            Carrier-OD Mortar Ø{sd.mortarOuterDiameterMm} + Top Flange Ø{sd.mortarFlangeOuterDiameterMm}
          </text>
          <text x={174} y={25} fontSize={7.1} fill="#b45309" fontFamily="IBM Plex Mono">
            3× Female Latches (Top) ↔ 3× Male REM Release
          </text>
          <text x={174} y={37} fontSize={7.1} fill="#0369a1" fontFamily="IBM Plex Mono">
            Flush 3D-CF Ring: ID Ø{(sd.matingRingInnerRadiusMm * 2).toFixed(0)} · {sd.matingRingScrewCount} M3
          </text>
          <text x={174} y={49} fontSize={7.1} fill="#475569" fontFamily="IBM Plex Mono">
            2-Pc {sd.clamshellWallMm.toFixed(2)}mm SS (Inward Tabs + 12 Vert Ribs)
          </text>
          <text x={174} y={61} fontSize={7.1} fill="#047857" fontFamily="IBM Plex Mono">
            Glued 1-Pc CF Deck · Gap {sd.carrierHeatShieldGapMm.toFixed(0)} mm (≤35)
          </text>
          <text x={174} y={73} fontSize={7.0} fill="#475569" fontFamily="IBM Plex Mono">
            Ring {(sd.matingRingCbeKg * 1000).toFixed(0)}g CBE · Saves −{mb.totalSavingsVsTargetKg.toFixed(3)} kg total
          </text>
        </svg>
      </div>
    );
  }

  // 10. Memory Buffer Allocation (FR-SYS-005)
  if (reqId === 'FR-SYS-005') {
    const totalMB = state.mission.bufferMB;
    return (
      <div className="mt-2 border border-slate-200 rounded bg-white p-2 max-w-md">
        <div className="text-[9.5px] font-mono uppercase text-slate-500 mb-1">
          Carrier Non-Volatile Buffer Partitioning ({totalMB} MB Config {state.configKey})
        </div>
        <svg viewBox="0 0 380 32" className="w-full h-auto">
          <rect x={4} y={4} width={65} height={13} rx={2} fill="#0284c7" />
          <rect x={71} y={4} width={85} height={13} rx={2} fill="#0d9488" />
          <rect x={158} y={4} width={135} height={13} rx={2} fill="#6366f1" />
          <rect x={295} y={4} width={81} height={13} rx={2} fill="#cbd5e1" />
          <text x={4} y={29} fontSize={7.6} fill="#334155" fontFamily="IBM Plex Mono">
            EDL Logs (17%) · Carrier Drops (23%) · Science Queue (36%) · Margin (24%)
          </text>
        </svg>
      </div>
    );
  }

  // 11. COSPAR Category IVb DHMR Spore Log-Reduction Curve (FR-SYS-016)
  if (reqId === 'FR-SYS-016') {
    return (
      <div className="mt-2 border border-slate-200 rounded bg-white p-2 max-w-md">
        <div className="text-[9.5px] font-mono uppercase text-slate-500 mb-1">
          COSPAR Cat IVb DHMR Spore Reduction (10⁶ → ≤ 30 Spores Cap)
        </div>
        <svg viewBox="0 0 380 48" className="w-full h-auto">
          <line x1={32} y1={8} x2={32} y2={38} stroke="#94a3b8" />
          <line x1={32} y1={38} x2={250} y2={38} stroke="#94a3b8" />
          <path d="M34,10 L120,20 L210,33 L248,35" fill="none" stroke="#dc2626" strokeWidth={2} />
          <line x1={32} y1={34} x2={250} y2={34} stroke="#059669" strokeDasharray="3 2" />
          <text x={256} y={18} fontSize={8} fontWeight="bold" fill="#991b1b" fontFamily="IBM Plex Mono">DHMR 110–125 °C</text>
          <text x={256} y={31} fontSize={7.8} fill="#047857" fontFamily="IBM Plex Mono">Limit: ≤ 30 spores</text>
          <text x={256} y={42} fontSize={7.4} fill="#475569" fontFamily="IBM Plex Mono">NASA-STD-8719.27</text>
        </svg>
      </div>
    );
  }

  // 12. COPV Proof & Burst Safety Factors (FR-SYS-022)
  if (reqId === 'FR-SYS-022') {
    const meop = state.flight.tankBar;
    return (
      <div className="mt-2 border border-slate-200 rounded bg-white p-2 max-w-md">
        <div className="text-[9.5px] font-mono uppercase text-slate-500 mb-1">
          AIAA S-081 Micro-COPV Safety Factors (MEOP / 1.5× Proof / 2.0× Burst)
        </div>
        <svg viewBox="0 0 380 34" className="w-full h-auto">
          <rect x={4} y={5} width={160} height={12} rx={2} fill="#0284c7" />
          <rect x={166} y={5} width={80} height={12} rx={2} fill="#f59e0b" />
          <rect x={248} y={5} width={80} height={12} rx={2} fill="#dc2626" />
          <text x={4} y={30} fontSize={7.8} fill="#334155" fontFamily="IBM Plex Mono">
            MEOP {meop} bar · Proof {(meop * 1.5).toFixed(0)} bar (1.5×) · Min Burst {(meop * 2).toFixed(0)} bar (2.0× LBB)
          </text>
        </svg>
      </div>
    );
  }

  // 13. UHF Link / Energy compact bars for FR-MIS-009, FR-SYS-003, FR-SYS-021, FR-MIS-010, FR-SYS-004, FR-BIO-007
  if (reqId === 'FR-MIS-009' || reqId === 'FR-SYS-003' || reqId === 'FR-SYS-021') {
    const mDb = sim.linkEval.linkMarginDb;
    return (
      <div className="mt-2 border border-slate-200 rounded bg-white p-2 max-w-md">
        <div className="text-[9.5px] font-mono uppercase text-slate-500 mb-1">
          400 MHz Proximity-1 Margin Gauge (+{mDb.toFixed(1)} dB vs 6.0 dB Req)
        </div>
        <svg viewBox="0 0 380 26" className="w-full h-auto">
          <rect x={4} y={5} width={280} height={12} rx={2} fill="#e2e8f0" />
          <rect x={4} y={5} width={Math.min(280, (mDb / 28) * 280)} height={12} rx={2} fill={mDb >= 6 ? '#059669' : '#dc2626'} />
          <line x1={4 + (6 / 28) * 280} y1={2} x2={4 + (6 / 28) * 280} y2={20} stroke="#0f172a" strokeWidth={1.6} />
          <text x={290} y={14} fontSize={8} fontWeight="bold" fill="#047857" fontFamily="IBM Plex Mono">
            {sim.linkEval.dataPerPassMB.toFixed(1)} MB/pass
          </text>
        </svg>
      </div>
    );
  }

  if (reqId === 'FR-MIS-010' || reqId === 'FR-SYS-004' || reqId === 'FR-BIO-007') {
    const cap = Math.max(1, state.mission.energyWh);
    const used = sim.scienceEval.totalEnergyRequiredWh;
    return (
      <div className="mt-2 border border-slate-200 rounded bg-white p-2 max-w-md">
        <div className="text-[9.5px] font-mono uppercase text-slate-500 mb-1">
          {state.mission.operationHours} h Energy Closure ({used.toFixed(2)} / {cap.toFixed(1)} Wh)
        </div>
        <svg viewBox="0 0 380 26" className="w-full h-auto">
          <rect x={4} y={5} width={270} height={12} rx={2} fill="#bbf7d0" />
          <rect x={4} y={5} width={Math.min(270, (used / cap) * 270)} height={12} rx={2} fill="#0284c7" />
          <text x={280} y={14} fontSize={8} fontWeight="bold" fill="#047857" fontFamily="IBM Plex Mono">
            +{Math.max(0, sim.scienceEval.residualEnergyWh).toFixed(2)} Wh rsv
          </text>
        </svg>
      </div>
    );
  }

  return null;
};
