import React, { useEffect, useMemo } from 'react';
import { BookOpen, Calculator, ExternalLink, X, ArrowRight, Database, FlaskConical } from 'lucide-react';
import { useFreya } from '../context/FreyaContext';
import { buildLiveFormulas, PHYSICAL_CONSTANTS } from '../physics/formulasCatalog';
import { HERITAGE_MISSIONS } from '../physics/heritageMissions';
import { ADDITIONAL_TECHNICAL_SOURCES } from '../data/additionalRequirements';
import simulationSources from '../data/simulation_sources.json';

export type CalcSourceSectionId =
  // Flight & EDL sections
  | 'edl-overview'
  | 'edl-aeroheating'
  | 'edl-tps-soak'
  | 'edl-dgb-chute'
  | 'edl-cg-stability'
  | 'edl-target-search'
  | 'edl-rcs-propulsion'
  // Trades & Mass sections
  | 'trades-executive'
  | 'trades-vehicle-mass'
  | 'trades-n2-supply'
  | 'trades-probe-mass'
  | 'trades-study-arrival'
  | 'trades-study-entry-tps'
  | 'trades-study-probe-soil'
  | 'trades-study-propulsion'
  | 'trades-study-science-rf';

interface SectionMetadata {
  title: string;
  subtitle: string;
  formulaIds: string[];
  constantSymbols: string[];
  sourceIds: string[];
  heritageIds?: string[];
  showVehicleMassBasis?: boolean;
  showProbeMassBasis?: boolean;
  extraNotes?: string[];
}

const SECTION_CATALOG: Record<CalcSourceSectionId, SectionMetadata> = {
  'edl-overview': {
    title: 'Flight Dynamics, Aerothermal Heating & EDL Qualification',
    subtitle: 'End-to-end RK4 orbital de-boost, 2-body coast to 125 km EI, hypersonic heating, SLA-561V ablation soak, and DGB parachute extraction.',
    formulaIds: ['EQ-01', 'EQ-02', 'EQ-06', 'EQ-07', 'EQ-08', 'EQ-09', 'EQ-10'],
    constantSymbols: ['μ_Mars', 'R_Mars', 'ρ₀, H_s', 'C_D,entry', 'k_SG', 'SLA-561V', 'C_D,chute'],
    sourceIds: ['SIM-R1', 'SIM-R2', 'SIM-R6', 'SIM-R8', 'SIM-R9', 'SIM-R10', 'SIM-R12'],
    heritageIds: ['viking-1', 'pathfinder', 'mer', 'phoenix', 'msl'],
    extraNotes: [
      'Orbital burn and 2-body coast use 4th-order Runge-Kutta (RK4) integration in Mars-centered inertial coordinates down to Entry Interface (125 km).',
      'Entry atmospheric dynamics couple Mars sidereal co-rotation (ω_Mars) with exponential density ρ(h) = ρ₀·exp(−h/H_s) and 70° sphere-cone drag (C_D = 1.50).',
    ],
  },
  'edl-aeroheating': {
    title: 'Entry Heat Flux (MW/m²) & Deceleration (g₀)',
    subtitle: 'Sutton-Graves CO₂-N₂ stagnation convective heating, Tauber-Sutton radiative shock-layer flux, shoulder amplification, and aerodynamic deceleration loads.',
    formulaIds: ['EQ-06', 'EQ-07'],
    constantSymbols: ['k_SG', 'ρ₀, H_s', 'C_D,entry', 'γ_CO2', 'R_CO2', 'g₀'],
    sourceIds: ['SIM-R1', 'SIM-R6', 'SIM-R7', 'SIM-R8', 'SIM-R10'],
    heritageIds: ['viking-1', 'pathfinder', 'msl'],
    extraNotes: [
      'Total stagnation flux sums laminar convective heating q̇_conv = k_SG·√(ρ/R_n)·v_air³ and radiative CO₂ shock-layer heating q̇_rad, scaled by the active uncertainty flux factor.',
      'Ballistic coefficient β = m_entry / (C_D · A) determines altitude of peak deceleration and peak heating along the entry corridor.',
    ],
  },
  'edl-tps-soak': {
    title: 'SLA-561V Ablative Response & Post-Entry Thermal Soak',
    subtitle: 'Hot-wall radiative rejection, pyrolysis ablation recession, internal conduction, and 300 s post-entry soak across the adhesive glue bondline into the 1-piece 3D-CF honeycomb space-frame deck.',
    formulaIds: ['EQ-07', 'EQ-08', 'EQ-05B'],
    constantSymbols: ['SLA-561V', 'σ_SB', 'k_SG'],
    sourceIds: ['SIM-R1', 'SIM-R6', 'SIM-R8', 'SIM-R9'],
    heritageIds: ['pathfinder', 'mer', 'phoenix', 'msl'],
    extraNotes: [
      'Energy balance solves surface re-radiation ε·σ·(T_s⁴ − T_bg⁴), pyrolysis ablation recession Δt_rec = E_abl/(ρ·H_abl) above T_onset = 900 K, and conductive heat soak across remaining virgin/charred thickness.',
      'Bondline temperature is checked against the structural RTV-560 / EA-9394 adhesive glue bondline joining the 70° SLA-561V forebody heat shield directly to the conical honeycombed underside of the monolithic 1-piece 3D-CF space-frame avionics deck (zero TPS-penetrating screws).',
    ],
  },
  'edl-dgb-chute': {
    title: 'DGB Parachute Deployment Envelope vs NASA Mars Heritage',
    subtitle: 'Supersonic Disk-Gap-Band (DGB) canopy Mach & dynamic-pressure (q) qualification box and carrier/probe terminal velocity equilibria.',
    formulaIds: ['EQ-10', 'EQ-06'],
    constantSymbols: ['C_D,chute', 'γ_CO2', 'R_CO2', 'ρ₀, H_s', 'g_Mars'],
    sourceIds: ['SIM-R1', 'SIM-R2', 'SIM-R10'],
    heritageIds: ['viking-1', 'pathfinder', 'mer', 'phoenix', 'msl'],
    extraNotes: [
      'Local speed of sound a = √(γ_CO2 · R_CO2 · T) sets Mach = v_air / a and dynamic pressure q = ½ · ρ · v_air² at the carrier extraction trigger altitude.',
      'NASA heritage supersonic DGB qualification envelope spans Mach 1.1–2.2 and dynamic pressure 250–850 Pa (Viking, Pathfinder, MER, Phoenix, MSL).',
    ],
  },
  'edl-cg-stability': {
    title: '70° Sphere-Cone Static Stability Envelope (x_cg / D)',
    subtitle: 'Passive aerodynamic trim verification across hypersonic, supersonic, and transonic neutral points with 3σ uncertainty and static margin.',
    formulaIds: ['EQ-09', 'EQ-05', 'EQ-06'],
    constantSymbols: ['C_D,entry', 'ρ₀, H_s'],
    sourceIds: ['SIM-R1', 'SIM-R6', 'SIM-R10'],
    heritageIds: ['viking-1', 'pathfinder', 'msl'],
    extraNotes: [
      'Passive stability requires x_cg/D ≤ min(x_NP,hyp, x_NP,sup, x_NP,trans) − 3σ_NP − Δ_margin, where the transonic regime (0.27 D) is the limiting neutral point.',
      'Zero active RCS is used during atmospheric entry; mass placement (dense heat shield + low-seated 3D-CF avionics deck + aft probe carrier) maintains forward CG.',
    ],
  },
  'edl-target-search': {
    title: 'Orbit-Window Target Ground-Track Search',
    subtitle: 'Multi-orbit Mars rotation phasing (3–20 orbits), atmospheric entry downrange arc, and spherical great-circle target miss minimization.',
    formulaIds: ['EQ-01', 'EQ-02'],
    constantSymbols: ['μ_Mars', 'R_Mars', 'ω_Mars'],
    sourceIds: ['SIM-R1', 'SIM-R2', 'SIM-R12'],
    extraNotes: [
      'Each candidate parking orbit advances Mars longitude westward by Δλ = ω_Mars · T_orb before initiating the de-orbit burn and entry downrange ground arc.',
      'Great-circle miss distance is evaluated via the Haversine formula on the volumetric mean Mars sphere (R_Mars = 3,389.5 km).',
    ],
  },
  'edl-rcs-propulsion': {
    title: 'N₂ Cold-Gas RCS & Main De-Orbit Propulsion Ledger',
    subtitle: 'Variable-mass de-orbit motor sizing (+20% propellant reserve) and blowdown 200 bar micro-COPV N₂ budget for separation, 90° retro slew, and 180° entry slew.',
    formulaIds: ['EQ-01', 'EQ-02', 'EQ-03'],
    constantSymbols: ['g₀', 'R_N2', 'μ_Mars'],
    sourceIds: ['SIM-R1', 'SIM-R2', 'SIM-R4', 'SIM-R5', 'SIM-R11', 'STD-COPV', 'STD-DEBRIS'],
    extraNotes: [
      'Cold-gas mass sums host separation (Δv_sep), 90° retrograde pitch slew, and 180° heat-shield entry slew, adds 20% usable margin, and accounts for residual gas heel at P_min plus 2-day cruise leakage.',
      'Main motor uses Config A solid Star-4G class (Isp = 285 s) or Config B throttleable hybrid engine (Isp = 305 s) with variable-mass RK4 finite-burn verification.',
    ],
  },
  'trades-executive': {
    title: 'Full-Suite Multi-Disciplinary Trade Study & Optimal Solution',
    subtitle: 'Sequential coordinate-descent optimization across all 5 coupled disciplines while holding total vehicle and single-probe caps constant with +20% MGA.',
    formulaIds: ['EQ-01', 'EQ-03', 'EQ-04', 'EQ-05B', 'EQ-08', 'EQ-09', 'EQ-10', 'EQ-11', 'EQ-12', 'EQ-13'],
    constantSymbols: ['g₀', 'R_N2', 'SLA-561V', 'C_D,chute', 'N_nose', 'FSPL₀'],
    sourceIds: ['SIM-R1', 'SIM-R2', 'SIM-R3', 'SIM-R6', 'SIM-R13', 'SIM-R14', 'STD-GEVS', 'STD-COPV', 'STD-PROX1'],
    heritageIds: ['viking-1', 'pathfinder', 'msl', 'ds2'],
    extraNotes: [
      'The suite sweeps (1) Arrival & Extraction, (2) Entry TPS / SCAD / CG, (3) Probe Drogue & Subsurface Soil, (4) Propulsion & Right-Sized N₂, and (5) Science Power & 400 MHz UHF Relay.',
      'Every candidate solution is strictly penalized if any of the 15 OpenSCAD assertions (SCAD-01..15, including 3D-CF top cover mating ring bore clearance and ≤ 35 mm low-CG carrier recess), TPS bondline limits, DGB Mach/q gates, or +20% MGA mass caps are violated.',
    ],
  },
  'trades-vehicle-mass': {
    title: 'Vehicle Minimum-Mass Reallocation vs. Baseline SRS Target (+20% MGA)',
    subtitle: 'Bottom-up CBE × 1.20 MGA accounting for the smooth-OML 2-piece ultra-thin SS clamshell (inward 12+12 bent tabs, inward seam flanges & 12 vertical internal stiffeners), flush-OML 3D-CF top cover mating ring (MAS-RNG), glue-bonded 1-piece 3D-CF honeycomb deck, and zero-metal 3D-CF interior.',
    formulaIds: ['EQ-04', 'EQ-05', 'EQ-05B', 'EQ-02', 'EQ-03', 'EQ-08'],
    constantSymbols: ['SLA-561V', 'R_N2', 'g₀'],
    sourceIds: ['SIM-R1', 'SIM-R2', 'SIM-R5', 'STD-GEVS', 'STD-COPV'],
    showVehicleMassBasis: true,
    extraNotes: [
      'Every vehicle subsystem carries a uniform +20% AIAA S-120A conceptual Mass Growth Allowance (Allocated = 1.20 × CBE) with zero double-counting across assemblies.',
      'MAS-SHL explicitly sums the smooth-OML 2-piece 0.18/0.20 mm 301-FH stainless steel clamshell halves (strictly inward paired vertical mating flanges, inward 12 top + 12 bottom bent flange tabs, and 12 vertical longitudinal internal stiffener ribs running bottom-to-top to preserve entry aerodynamics), 52× M3 stainless fasteners, structural RTV-560/EA-9394 TPS glue bondline, and glued 1-piece 3D-CF honeycomb space-frame deck; MAS-RNG separately budgets the flush-OML 3D-CF Top Cover Mating Ring (wide bore clearing carrier+mortar + 24 M3 screw holes), and MAS-CHT budgets the Carrier-OD Integrated-Top Pancake Mortar (small top-side flange + 3× female REM latch fittings, eliminating any separate top cover).',
    ],
  },
  'trades-n2-supply': {
    title: 'Right-Sized N₂ Cold-Gas Supply (Needed + 20% + Heel)',
    subtitle: 'Exact blowdown ideal-gas sizing for twin 180°-opposed 200 bar micro-COPVs eliminating legacy 100 g over-allocation.',
    formulaIds: ['EQ-03', 'EQ-02'],
    constantSymbols: ['R_N2', 'g₀'],
    sourceIds: ['SIM-R1', 'SIM-R2', 'SIM-R4', 'SIM-R5', 'STD-COPV'],
    extraNotes: [
      'Tank volume is computed via V_COPV = m_N2 · R_N2 · T / P₀ (with R_N2 = 296.8 J/(kg·K), T = 293 K, P₀ = 200 bar MEOP) and split symmetrically across two 180°-opposed bottles for zero lateral CG offset.',
      'AIAA S-081B / AFSPCMAN 91-710 range safety mandates ≥ 1.5× proof pressure (300 bar) and ≥ 2.0× minimum burst factor of safety (400 bar, LBB).',
    ],
  },
  'trades-probe-mass': {
    title: 'Single Probe Minimum-Mass Reallocation vs. 2.000 kg Target',
    subtitle: 'Bottom-up probe CBE × 1.20 MGA incorporating 100% 3D-CF cutout interior mounts, 5× LoC digital scintillators with 3D-CF SiPM clamps (30.25 g), and rabbit-ear UHF.',
    formulaIds: ['EQ-04', 'EQ-05', 'EQ-11', 'EQ-12', 'EQ-13'],
    constantSymbols: ['g_Mars', 'T_sol', 'N_nose', 'FSPL₀'],
    sourceIds: ['SIM-R1', 'SIM-R3', 'SIM-R13', 'SIM-R14', 'SIM-R15', 'SIM-R16', 'STD-PP-IVB', 'STD-DS2'],
    heritageIds: ['insight', 'ds2'],
    showProbeMassBasis: true,
    extraNotes: [
      'Each of the 5 Lab-on-Chip cartridges weighs 6.05 g (30.25 g total) using 3D-printed CF-PEEK cutout SiPM clamps and PEEK lock pins (zero interior metal), replacing the legacy 95 g standalone SiPM block.',
      'Probe impact mechanics strictly hold effective design mass at the 2.000 kg cap while preserving internal mass savings as verified growth margin.',
    ],
  },
  'trades-study-arrival': {
    title: 'Trade Study: Arrival Orbit, De-Orbit Targeting & DGB Extraction',
    subtitle: 'Joint optimization of parking inclination, periapsis target, and DGB extraction altitude for minimum target miss inside the NASA DGB Mach/q box.',
    formulaIds: ['EQ-01', 'EQ-06', 'EQ-10'],
    constantSymbols: ['μ_Mars', 'R_Mars', 'ω_Mars', 'C_D,chute', 'γ_CO2', 'R_CO2'],
    sourceIds: ['SIM-R1', 'SIM-R2', 'SIM-R10', 'SIM-R12'],
    heritageIds: ['viking-1', 'pathfinder', 'mer', 'phoenix', 'msl'],
  },
  'trades-study-entry-tps': {
    title: 'Trade Study: Entry TPS Thickness, SCAD Fit & Static CG Stability',
    subtitle: 'Minimizing forebody SLA-561V mass while keeping glue-bondline soak ≤ 150 °C, residual char ≥ 4 mm, SCAD-01..15 PASS (including 3D-CF mating ring bore & ≤ 35 mm low-CG carrier recess), and 3σ static CG margin positive.',
    formulaIds: ['EQ-05', 'EQ-05B', 'EQ-07', 'EQ-08', 'EQ-09'],
    constantSymbols: ['SLA-561V', 'k_SG', 'σ_SB', 'C_D,entry', 'ρ₀, H_s'],
    sourceIds: ['SIM-R1', 'SIM-R6', 'SIM-R8', 'SIM-R9', 'SIM-R10'],
    heritageIds: ['pathfinder', 'mer', 'phoenix', 'msl'],
  },
  'trades-study-probe-soil': {
    title: 'Trade Study: Probe Drogue Sizing & Subsurface Regolith Penetration',
    subtitle: 'Balancing probe drogue diameter and terminal speed to reach the 2–5 cm Martian duricrust sampling zone while capping peak impact shock well below DS2 levels.',
    formulaIds: ['EQ-10', 'EQ-11'],
    constantSymbols: ['g_Mars', 'C_D,chute', 'N_nose', 'g₀'],
    sourceIds: ['SIM-R1', 'SIM-R13', 'SIM-R14', 'SIM-R15', 'SIM-R16', 'STD-DS2'],
    heritageIds: ['insight', 'ds2'],
  },
  'trades-study-propulsion': {
    title: 'Trade Study: Main De-Orbit Propulsion & Right-Sized N₂ Cold-Gas',
    subtitle: 'Optimizing de-orbit propellant allocation, burn reserve, and 200 bar N₂ COPV pressure/volume to satisfy Δv + 20% reserve and end-of-coast blowdown pressure.',
    formulaIds: ['EQ-01', 'EQ-02', 'EQ-03', 'EQ-04'],
    constantSymbols: ['μ_Mars', 'g₀', 'R_N2'],
    sourceIds: ['SIM-R1', 'SIM-R2', 'SIM-R4', 'SIM-R5', 'SIM-R11', 'STD-COPV', 'STD-DEBRIS'],
  },
  'trades-study-science-rf': {
    title: 'Trade Study: 72-Hour Science Energy, SiPM Thermal Envelope & 400 MHz UHF Link',
    subtitle: 'Closing 72-hour assay battery energy, SiPM dark-count thermal limits, and ≥ 6 dB CCSDS Proximity-1 UHF relay link margin across all probes.',
    formulaIds: ['EQ-12', 'EQ-13'],
    constantSymbols: ['T_sol', 'FSPL₀'],
    sourceIds: ['SIM-R1', 'SIM-R3', 'STD-PROX1', 'STD-PP-IVB'],
    heritageIds: ['mer', 'phoenix', 'msl'],
  },
};

export const CalcSourcesButton: React.FC<{
  onClick: () => void;
  label?: string;
  compact?: boolean;
}> = ({ onClick, label = 'Calculations & Sources', compact = false }) => (
  <button
    type="button"
    onClick={onClick}
    className={`inline-flex items-center gap-1.5 font-mono font-medium rounded border border-sky-300 bg-sky-50 text-sky-900 hover:bg-sky-100 hover:border-sky-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
      compact ? 'px-2 py-1 text-[10.5px]' : 'px-2.5 py-1.5 text-[11px]'
    }`}
    title="Open relevant live formulas, constants, and authoritative data sources for this section"
  >
    <Calculator className={compact ? 'w-3 h-3 text-sky-700' : 'w-3.5 h-3.5 text-sky-700'} />
    <span>{label}</span>
  </button>
);

export const CalcSourcesModal: React.FC<{
  sectionId: CalcSourceSectionId | null;
  onClose: () => void;
}> = ({ sectionId, onClose }) => {
  const { state, sim, setFlightSubTab, setActiveView } = useFreya();

  useEffect(() => {
    if (!sectionId) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [sectionId, onClose]);

  const allFormulas = useMemo(() => buildLiveFormulas(state, sim), [state, sim]);

  const allSourcesMap = useMemo(() => {
    const base = Array.isArray(simulationSources)
      ? (simulationSources as [string, string, string][])
      : (Object.values(simulationSources as Record<string, string[]>) as [string, string, string][]);
    const combined: [string, string, string][] = [...base, ...ADDITIONAL_TECHNICAL_SOURCES];
    return new Map(combined.map(([id, citation, url]) => [id, { id, citation, url }]));
  }, []);

  if (!sectionId) return null;

  const meta = SECTION_CATALOG[sectionId];
  const formulas = meta.formulaIds
    .map((id) => allFormulas.find((f) => f.id === id))
    .filter((f): f is NonNullable<typeof f> => Boolean(f));

  const constants = meta.constantSymbols
    .map((sym) => PHYSICAL_CONSTANTS.find((c) => c.symbol === sym))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  const sources = meta.sourceIds
    .map((id) => allSourcesMap.get(id))
    .filter((s): s is NonNullable<typeof s> => Boolean(s));

  const heritage = (meta.heritageIds ?? [])
    .map((id) => HERITAGE_MISSIONS.find((h) => h.id === id))
    .filter((h): h is NonNullable<typeof h> => Boolean(h));

  const reqIds = Array.from(new Set(formulas.flatMap((f) => f.requirementIds)));
  const mb = sim.massBudget;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-[2px] p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${meta.title} — Calculations and Data Sources`}
    >
      <div
        className="bg-white border border-slate-300 rounded-lg shadow-2xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Modal Header */}
        <div className="bg-slate-900 text-white px-5 py-4 flex items-start justify-between gap-4 shrink-0">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-[10.5px] font-mono uppercase tracking-wider text-sky-300">
              <span className="inline-flex items-center gap-1">
                <BookOpen className="w-3.5 h-3.5" />
                Live Calculations &amp; Data Sources
              </span>
              <span>·</span>
              <span>Config {state.configKey} ({state.mission.name})</span>
            </div>
            <h3 className="text-base sm:text-lg font-semibold text-white leading-snug">{meta.title}</h3>
            <p className="text-xs text-slate-300 leading-relaxed">{meta.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded text-slate-300 hover:text-white hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
            aria-label="Close calculations and sources dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto p-5 space-y-6 text-slate-900">
          {/* Governing SRS IDs & Model Notes */}
          {(reqIds.length > 0 || (meta.extraNotes && meta.extraNotes.length > 0)) && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2">
              {reqIds.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
                  <span className="text-slate-500 uppercase mr-1">Coupled SRS IDs:</span>
                  {reqIds.map((id) => (
                    <span
                      key={id}
                      className="px-1.5 py-0.5 bg-white border border-slate-300 rounded text-sky-800 font-semibold"
                    >
                      {id}
                    </span>
                  ))}
                </div>
              )}
              {meta.extraNotes && meta.extraNotes.length > 0 && (
                <ul className="list-disc list-inside space-y-1 text-xs text-slate-700">
                  {meta.extraNotes.map((note, idx) => (
                    <li key={idx}>{note}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* 1. Live Governing Equations */}
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
              <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                <Calculator className="w-3.5 h-3.5 text-sky-700" />
                Live Governing Equations ({formulas.length})
              </h4>
              <span className="text-[11px] font-mono text-slate-500">Synchronized with active sliders</span>
            </div>

            <div className="space-y-3">
              {formulas.map((eq) => (
                <div key={eq.id} className="border border-slate-200 rounded-lg overflow-hidden bg-white">
                  <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-bold text-sky-800">{eq.id}</span>
                      <span className="text-xs font-semibold text-slate-900">{eq.title}</span>
                    </div>
                    <span className="text-[10.5px] font-mono text-slate-500">{eq.discipline}</span>
                  </div>
                  <div className="p-3.5 space-y-2">
                    <div className="bg-slate-900 text-sky-200 font-mono text-xs px-3 py-2 rounded overflow-x-auto">
                      {eq.symbolic}
                    </div>
                    <div className="text-[11px] font-mono text-slate-600">{eq.variables}</div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs font-mono">
                      <div className="bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5">
                        <span className="block text-[10px] uppercase text-slate-500">Live Substituted Inputs</span>
                        <span className="text-slate-800">{eq.substituted}</span>
                      </div>
                      <div className="bg-emerald-50/70 border border-emerald-200 rounded px-2.5 py-1.5">
                        <span className="block text-[10px] uppercase text-emerald-800">Computed Live Result</span>
                        <span className="font-semibold text-emerald-900">{eq.liveResult}</span>
                      </div>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">{eq.explanation}</p>
                    <div className="text-[11px] font-mono text-slate-500">
                      Heritage / Method Basis: <span className="text-slate-700">{eq.heritageRef}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Optional: Live Vehicle or Probe Bottom-Up Mass Basis Table */}
          {meta.showVehicleMassBasis && (
            <div className="space-y-2">
              <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-800 border-b border-slate-200 pb-1.5">
                Live Vehicle Subsystem Mass Basis Equations (CBE × 1.20 MGA)
              </h4>
              <div className="overflow-x-auto border border-slate-200 rounded">
                <table className="w-full text-[11px] font-mono tabular-nums text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-2.5 py-1.5">Subsystem</th>
                      <th className="px-2.5 py-1.5">Engineering Basis Formula</th>
                      <th className="px-2.5 py-1.5 text-right">CBE</th>
                      <th className="px-2.5 py-1.5 text-right">+20% MGA</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {mb.vehicleRows.map((row) => (
                      <tr key={row.id}>
                        <td className="px-2.5 py-1.5 font-sans font-medium text-slate-900">{row.name}</td>
                        <td className="px-2.5 py-1.5 text-slate-600">{row.basisFormula}</td>
                        <td className="px-2.5 py-1.5 text-right">{row.category === 'reserve' ? '—' : `${row.cbeKg.toFixed(3)} kg`}</td>
                        <td className="px-2.5 py-1.5 text-right font-semibold text-slate-900">{row.allocatedKg.toFixed(3)} kg</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {meta.showProbeMassBasis && (
            <div className="space-y-2">
              <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-800 border-b border-slate-200 pb-1.5">
                Live Single-Probe Bottom-Up Mass Basis (CBE × 1.20 MGA)
              </h4>
              <div className="overflow-x-auto border border-slate-200 rounded">
                <table className="w-full text-[11px] font-mono tabular-nums text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-2.5 py-1.5">Probe Element</th>
                      <th className="px-2.5 py-1.5">Engineering Basis Formula</th>
                      <th className="px-2.5 py-1.5 text-right">CBE</th>
                      <th className="px-2.5 py-1.5 text-right">+20% MGA</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {mb.probeRows.map((row) => (
                      <tr key={row.id}>
                        <td className="px-2.5 py-1.5 font-sans font-medium text-slate-900">{row.name}</td>
                        <td className="px-2.5 py-1.5 text-slate-600">{row.basisFormula}</td>
                        <td className="px-2.5 py-1.5 text-right">{(row.cbeKg * 1000).toFixed(0)} g</td>
                        <td className="px-2.5 py-1.5 text-right font-semibold text-slate-900">{(row.allocatedKg * 1000).toFixed(0)} g</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 2. Physical Constants Used */}
          {constants.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-800 border-b border-slate-200 pb-1.5 flex items-center gap-1.5">
                <FlaskConical className="w-3.5 h-3.5 text-emerald-700" />
                Physical Constants &amp; Material Properties ({constants.length})
              </h4>
              <div className="overflow-x-auto border border-slate-200 rounded">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 font-mono text-[11px] text-slate-600">
                    <tr>
                      <th className="px-2.5 py-1.5">Symbol</th>
                      <th className="px-2.5 py-1.5">Parameter</th>
                      <th className="px-2.5 py-1.5">Value &amp; Units</th>
                      <th className="px-2.5 py-1.5">Authoritative Source</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {constants.map((c) => (
                      <tr key={c.symbol} className="align-top">
                        <td className="px-2.5 py-2 font-mono font-semibold text-sky-800 whitespace-nowrap">{c.symbol}</td>
                        <td className="px-2.5 py-2">
                          <div className="font-medium text-slate-900">{c.name}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">{c.explanation}</div>
                        </td>
                        <td className="px-2.5 py-2 font-mono text-[11px] text-slate-800 whitespace-nowrap">
                          {c.value} <span className="text-slate-500">{c.units}</span>
                        </td>
                        <td className="px-2.5 py-2 font-mono text-[11px] text-slate-600">{c.source}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. NASA Heritage Benchmarks (if relevant) */}
          {heritage.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-800 border-b border-slate-200 pb-1.5">
                Mars Heritage Calibration Benchmarks ({heritage.length})
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {heritage.map((hm) => (
                  <div key={hm.id} className="border border-slate-200 rounded p-2.5 bg-slate-50/70 space-y-1 text-xs">
                    <div className="flex items-center justify-between font-mono">
                      <span className="font-semibold text-slate-900">{hm.name} ({hm.year})</span>
                      <span className="text-[10.5px] text-slate-500">{hm.tpsMaterial} · {hm.tpsThicknessMm} mm</span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-600">
                      Ø{hm.diameterM} m · {hm.entryMassKg} kg · Peak {hm.peakDecelG} g₀
                      {hm.chuteDiameterM > 0 ? ` · Chute M=${hm.chuteDeployMach} @ ${hm.chuteDeployQPa} Pa` : ' · No chute'}
                    </div>
                    <p className="text-[11px] text-slate-700 leading-snug">{hm.keyLessonForFreya}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. Authoritative Data Sources & Citations */}
          {sources.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-800 border-b border-slate-200 pb-1.5 flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5 text-amber-700" />
                Authoritative Data Sources &amp; Technical Citations ({sources.length})
              </h4>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded bg-white">
                {sources.map((src) => (
                  <div key={src.id} className="px-3 py-2.5 flex items-start justify-between gap-3 text-xs">
                    <div className="space-y-0.5">
                      <span className="font-mono font-semibold text-slate-900 mr-2">[{src.id}]</span>
                      <span className="text-slate-700 leading-relaxed">{src.citation}</span>
                    </div>
                    {src.url && (
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-mono text-sky-700 hover:underline whitespace-nowrap shrink-0 mt-0.5"
                      >
                        Reference <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sticky Modal Footer */}
        <div className="border-t border-slate-200 bg-slate-50 px-5 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setActiveView('flight');
                setFlightSubTab('formulas');
                onClose();
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 hover:text-sky-900 hover:underline cursor-pointer"
            >
              Open Full Formulas &amp; Constants Tab <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveView('requirements');
                onClose();
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:underline cursor-pointer"
            >
              Inspect Requirements Spec <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold bg-slate-900 text-white rounded hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
