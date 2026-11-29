import type { FlightSimulationResult, FreyaSimulationState } from '../types/freya';
import { MARS } from './flightEngine';

export interface PhysicalConstantRow {
  symbol: string;
  name: string;
  value: string;
  units: string;
  discipline: 'Orbital & Propulsion' | 'Aerothermal & TPS' | 'SCAD & Mass Budget' | 'Penetration & Science' | 'RF Link';
  source: string;
  explanation: string;
}

export interface LiveFormulaCard {
  id: string;
  discipline: 'Orbital & Propulsion' | 'Aerothermal & TPS' | 'SCAD & Mass Budget' | 'Penetration & Science' | 'RF Link';
  title: string;
  symbolic: string;
  variables: string;
  substituted: string;
  liveResult: string;
  explanation: string;
  requirementIds: string[];
  heritageRef: string;
}

export const PHYSICAL_CONSTANTS: PhysicalConstantRow[] = [
  {
    symbol: 'μ_Mars',
    name: 'Mars Gravitational Parameter',
    value: '4.282837 × 10¹³',
    units: 'm³/s²',
    discipline: 'Orbital & Propulsion',
    source: 'NASA JPL Mars Astrodynamics (DE440)',
    explanation: 'Product G·M_Mars governing circular parking velocity, Hohmann de-orbit transfer Δv, and 2-body gravity in RK4 integration.',
  },
  {
    symbol: 'R_Mars',
    name: 'Mars Volumetric Mean Radius',
    value: '3,389,500',
    units: 'm',
    discipline: 'Orbital & Propulsion',
    source: 'IAU / JPL Mars Fact Sheet',
    explanation: 'Reference planetary radius for 400 km parking orbit, 125 km atmospheric Entry Interface (EI), and great-circle target miss distance.',
  },
  {
    symbol: 'ω_Mars',
    name: 'Mars Sidereal Rotation Rate',
    value: '7.088218 × 10⁻⁵',
    units: 'rad/s',
    discipline: 'Orbital & Propulsion',
    source: 'IAU (T_sidereal = 88,642.685 s)',
    explanation: 'Governs atmospheric co-rotation velocity (v_air = v_t − ω·r·cos i) and ground-track westward precession per parking orbit.',
  },
  {
    symbol: 'T_sol',
    name: 'Martian Mean Solar Day (Sol)',
    value: '88,775.244 (24.66 h)',
    units: 's',
    discipline: 'Penetration & Science',
    source: 'NASA Mars24 / Allison & McEwen',
    explanation: 'Defines 1-sol (24.66 h), 2.92-sol (72 h primary screening), and 5-sol extended surface battery endurance gates.',
  },
  {
    symbol: 'g_Mars',
    name: 'Mars Surface Gravity',
    value: '3.72076',
    units: 'm/s²',
    discipline: 'Penetration & Science',
    source: 'μ_Mars / R_Mars²',
    explanation: 'Drives carrier DGB parachute and probe drogue terminal velocity equilibria during subsonic descent.',
  },
  {
    symbol: 'g₀',
    name: 'Standard Earth Gravity',
    value: '9.80665',
    units: 'm/s²',
    discipline: 'Orbital & Propulsion',
    source: 'CGPM / ISO 80000-3',
    explanation: 'Standard reference acceleration converting specific impulse (I_sp) to exhaust velocity (v_e = I_sp·g₀) and expressing entry/impact loads in g₀.',
  },
  {
    symbol: 'R_N2',
    name: 'Specific Gas Constant (Nitrogen)',
    value: '296.8',
    units: 'J/(kg·K)',
    discipline: 'SCAD & Mass Budget',
    source: 'NIST Chemistry WebBook (M = 28.0134 g/mol)',
    explanation: 'Links cold-gas N₂ storage mass, COPV tank volume (L), regulated pressure (200 bar -> 20 bar), and tank temperature (293 K).',
  },
  {
    symbol: 'γ_CO2',
    name: 'Mars Atmosphere Specific Heat Ratio',
    value: '1.294',
    units: '—',
    discipline: 'Aerothermal & TPS',
    source: 'Mars-GRAM (95.3% CO₂, 2.6% N₂, 1.9% Ar)',
    explanation: 'Sets local speed of sound a = √(γ·R_CO2·T) used for Mach number and supersonic DGB parachute deployment gating.',
  },
  {
    symbol: 'R_CO2',
    name: 'Mars Atmosphere Specific Gas Constant',
    value: '188.92',
    units: 'J/(kg·K)',
    discipline: 'Aerothermal & TPS',
    source: 'NASA Mars Atmosphere Model',
    explanation: 'Couples atmospheric temperature profile (215 K surface to 145 K upper) to speed of sound across the 125 km–0 km corridor.',
  },
  {
    symbol: 'ρ₀, H_s',
    name: 'Surface Density & Scale Height',
    value: '0.015 kg/m³ · 11,100 m',
    units: 'kg/m³ · m',
    discipline: 'Aerothermal & TPS',
    source: 'Viking / Pathfinder Reference Profile',
    explanation: 'Exponential atmospheric model ρ(h) = ρ₀·exp(−h/H_s) governing aerodynamic drag, dynamic pressure q, and heating rate.',
  },
  {
    symbol: 'k_SG',
    name: 'Sutton-Graves Mars Convective Constant',
    value: '1.9027 × 10⁻⁴',
    units: 'W/(m^(3/2)·(kg/m³)^(1/2)·(m/s)³)',
    discipline: 'Aerothermal & TPS',
    source: 'Sutton & Graves (NASA TR R-376, CO₂-N₂)',
    explanation: 'Stagnation-point laminar convective heating correlation for Mars CO₂ entry capsules (validated against Viking, Pathfinder, and MSL).',
  },
  {
    symbol: 'σ_SB',
    name: 'Stefan-Boltzmann Constant',
    value: '5.670374 × 10⁻⁸',
    units: 'W/(m²·K⁴)',
    discipline: 'Aerothermal & TPS',
    source: 'CODATA 2018 (exact)',
    explanation: 'Governs hot-wall radiative cooling ε·σ·(T_s⁴ − T_bg⁴) that rejects the majority of peak entry heat flux from the SLA-561V char layer.',
  },
  {
    symbol: 'SLA-561V',
    name: 'Ablative TPS Material Properties',
    value: 'ρ=250 kg/m³, k=0.070 W/(m·K), H_abl=6.5 MJ/kg',
    units: 'SI',
    discipline: 'Aerothermal & TPS',
    source: 'NASA Pathfinder / MER / Phoenix / MSL (TP-2000-210105)',
    explanation: 'Flight-proven silicone-cork-phenolic honeycomb ablator (c_p = 1200 J/kg·K, ε = 0.85, T_onset = 900 K) protecting the 70° sphere-cone forebody.',
  },
  {
    symbol: 'C_D,entry',
    name: '70° Sphere-Cone Hypersonic Drag Coeff.',
    value: '1.50',
    units: '—',
    discipline: 'Aerothermal & TPS',
    source: 'Viking / Pathfinder / MSL Aerodatabase',
    explanation: 'Blunt-body hypersonic drag coefficient setting ballistic coefficient β = m/(C_D·A) and peak deceleration g-load.',
  },
  {
    symbol: 'C_D,chute',
    name: 'Disk-Gap-Band (DGB) Canopy Drag Coeff.',
    value: '0.62',
    units: '—',
    discipline: 'Penetration & Science',
    source: 'Viking / Pathfinder / MSL Supersonic DGB Heritage',
    explanation: 'Nominal reference-area drag coefficient for Mars DGB parachutes qualified across M = 1.0–2.2 and q = 120–850 Pa.',
  },
  {
    symbol: 'N_nose',
    name: 'Sandia/Young Penetrator Nose Factor',
    value: '0.72 (conical Ti/Al)',
    units: '—',
    discipline: 'Penetration & Science',
    source: 'Young SAND97-2426 Penetration Equations',
    explanation: 'Empirical nose performance coefficient matching the freya-probe.scad 42 mm conical metal nose for cross-checking Poncelet soil depth.',
  },
  {
    symbol: 'FSPL₀',
    name: 'Free-Space Path Loss Constant (MHz·km)',
    value: '32.44',
    units: 'dB',
    discipline: 'RF Link',
    source: 'Friis Transmission Equation (4πd/λ)²',
    explanation: 'Constant offset in FSPL = 32.44 + 20 log₁₀(f_MHz) + 20 log₁₀(d_km) for 400 MHz Electra UHF Mars orbiter proximity links.',
  },
];

export function buildLiveFormulas(
  state: FreyaSimulationState,
  sim: FlightSimulationResult
): LiveFormulaCard[] {
  const { configKey, mission: m, flight: f, entryDesign: ed, soil, scad } = state;
  const rA = (MARS.radius + m.orbitKm * 1000) / 1000;
  const rP = (MARS.radius + m.periapsisKm * 1000) / 1000;
  const isp = configKey === 'A' ? f.Aisp : f.Bisp;
  const inertia = configKey === 'A' ? f.inertiaA : f.inertiaB;
  const duricrust = sim.penetration[1];
  const probeAreaCm2 = ((Math.PI * soil.bodyDiameterM ** 2) / 4) * 1e4;
  const th = sim.thermalSoak;
  const mb = sim.massBudget;

  return [
    {
      id: 'EQ-01',
      discipline: 'Orbital & Propulsion',
      title: 'Circular Orbit & Hohmann De-Orbit Δv',
      symbolic: 'Δv = √(μ/r_a) − √(μ·(2/r_a − 2/(r_a + r_p)))',
      variables: 'r_a = R_Mars + h_orb, r_p = R_Mars + h_p, μ = 4.2828×10¹³ m³/s²',
      substituted: `r_a = ${rA.toFixed(1)} km, r_p = ${rP.toFixed(1)} km -> v_c = ${sim.screening.circularV.toFixed(1)} m/s`,
      liveResult: `Δv_req = ${sim.requiredDv.toFixed(2)} m/s | +${f.propReservePct}% demand = ${sim.dvWithReserveRequired.toFixed(2)} m/s`,
      explanation: 'Computes the impulsive retrograde velocity change required to drop periapsis from the 400 km parking orbit into the Mars atmospheric entry corridor.',
      requirementIds: ['FR-MIS-003', 'FR-MIS-008'],
      heritageRef: 'Mars orbit de-boost mechanics (Viking / Mars Polar Orbiter transfer)',
    },
    {
      id: 'EQ-02',
      discipline: 'Orbital & Propulsion',
      title: 'Tsiolkovsky Rocket Equation & 20% Reserve Sizing',
      symbolic: 'm_prop = m₀ · (1 − exp(−Δv / (I_sp · g₀)))',
      variables: 'm₀ = post-separation mass, I_sp = engine specific impulse, g₀ = 9.80665 m/s²',
      substituted: `m₀ = ${(m.wetKg - sim.gas.sepKg - sim.gas.slewKg).toFixed(2)} kg, I_sp = ${isp} s, Δv = ${sim.requiredDv.toFixed(1)} m/s`,
      liveResult: `m_nom = ${sim.nominalPropKg.toFixed(3)} kg | m_+20% = ${sim.reservePropKg.toFixed(3)} kg | Delivered Δv = ${sim.deliveredDv.toFixed(1)} m/s`,
      explanation: 'Determines nominal and 20%-margined de-orbit propellant mass for Config A solid motor or Config B hybrid engine.',
      requirementIds: ['FR-REM-HW-003', 'FR-MIS-008'],
      heritageRef: 'Classic Tsiolkovsky formulation verified by RK4 finite-burn integration',
    },
    {
      id: 'EQ-03',
      discipline: 'SCAD & Mass Budget',
      title: 'Right-Sized Cold-Gas N₂ Supply (Needed + 20% + Heel)',
      symbolic: 'm_N2,tot = [1.20 · (m_sep + m_slew90 + m_slew180)] / (exp(−λ·t) − P_min/P₀)',
      variables: 'm_sep = m·Δv_sep/(I_sp·g₀), m_slew = 2F·t_slew/(I_sp·g₀), V = m_N2·R_N2·T/P₀',
      substituted: `Raw = ${(mb.n2NeededManeuverKg * 1000).toFixed(2)} g × 1.20 = ${(mb.n2UsableWith20PctKg * 1000).toFixed(2)} g usable + ${(mb.n2ResidualHeelKg * 1000).toFixed(2)} g heel @ ${f.tankBar}->${f.tankMinBar} bar`,
      liveResult: `m_N2 = ${(mb.n2TotalRequiredKg * 1000).toFixed(2)} g | V_COPV = ${mb.n2TankRequiredLitres.toFixed(4)} L (${mb.n2SavingsVsLegacyPct.toFixed(0)}% less than legacy 100 g)`,
      explanation: 'Eliminates over-sized legacy N₂ tanks by computing exact cold-gas impulse for 0.1 m/s host separation + 90° retro slew + 180° heat-shield slew, adding exactly 20% usable margin plus minimum-pressure residual heel.',
      requirementIds: ['FR-REM-HW-002', 'FR-MIS-004'],
      heritageRef: 'Ideal-gas blowdown COPV sizing (I = ' + inertia.toFixed(2) + ' kg·m²)',
    },
    {
      id: 'EQ-04',
      discipline: 'SCAD & Mass Budget',
      title: '20%-Margined Vehicle & Probe Constant-Cap Closure',
      symbolic: 'M_reserve = M_req − [N·M_probe + Σ 1.20·m_CBE,i]  with  M_probe = 2.000 kg',
      variables: 'M_req = 20.000 kg (A) / 50.000 kg (B), N = 3 (A) / 7 (B), 20% uniform subsystem margin',
      substituted: `${m.count}×${m.probeKg.toFixed(3)} kg (${mb.totalProbeAllocatedKg.toFixed(3)} kg) + 1.20×non-probe CBE (${(mb.sumAllocatedBeforeReserveKg - mb.totalProbeAllocatedKg).toFixed(3)} kg)`,
      liveResult: `Σ Alloc = ${mb.sumAllocatedBeforeReserveKg.toFixed(3)} kg | Unallocated Reserve = ${mb.unallocatedReserveKg >= 0 ? '+' : ''}${mb.unallocatedReserveKg.toFixed(3)} kg (Total = ${mb.targetTotalWetKg.toFixed(3)} kg exact)`,
      explanation: 'Enforces strict AIAA/NASA 20% mass growth allowance on every vehicle subsystem and every internal probe component while holding total vehicle and individual probe masses strictly constant to SRS caps.',
      requirementIds: ['FR-MIS-004', 'FR-SYS-001', 'FR-SYS-002'],
      heritageRef: 'AIAA S-120A Mass Properties Control standard (20% conceptual MGA)',
    },
    {
      id: 'EQ-05',
      discipline: 'SCAD & Mass Budget',
      title: 'OpenSCAD Conical Forebody Area & Carrier Pocket Geometry',
      symbolic: 'A_cone = π·R² / cos(90° − θ_c)  |  c_pocket = 2·R_pitch·sin(180°/N) > D_pocket',
      variables: 'R = D/2, θ_c = 70° sphere-cone half-angle, R_pitch = pocket pitch radius, N = probe count',
      substituted: `R = ${(sim.scadDerived.radiusMm / 1000).toFixed(2)} m, θ_c = ${scad.forebodyHalfAngleDeg}°, R_pitch = ${scad.pocketPitchRadiusMm} mm, N = ${m.count}`,
      liveResult: `A_cone = ${sim.scadDerived.forebodyAreaM2.toFixed(3)} m² | Foam = ${sim.scadDerived.carrierFoamVolumeL.toFixed(1)} L | ${sim.scadDerived.assertions.filter((a) => a.passed).length}/${sim.scadDerived.assertions.length} SCAD assertions PASS`,
      explanation: 'Directly couples OpenSCAD CAD geometry to TPS mass (A_cone·t·ρ), carrier foam mass, COPV tank packaging dimensions, low-CG carrier clearance (SCAD-15 ≤ 35 mm), and all 15 hard geometric clearance assertions.',
      requirementIds: ['FR-CAP-HW-001', 'FR-CAP-HW-011', 'FR-CAR-HW-001', 'FR-CAP-HW-006'],
      heritageRef: 'freya-aeroshell.scad / freya-configuration-b.scad / freya-probe.scad',
    },
    {
      id: 'EQ-05B',
      discipline: 'SCAD & Mass Budget',
      title: '2× 180° Thin SS Clamshell (Raw Bot Edge, 90° Inward Flanges, 12 U-Stringers), TPS Glue Bond & Flush-OML 3D-CF Ring',
      symbolic: 'm_SS = ρ_SS·t_ss·(A_frust + 4·A_seam + 24·A_tab + 12·A_rib) + m_52M3 + m_glue  |  m_ring = ρ_CF·π·(R_OML² − R_in²)·h_ring·f_step',
      variables: 'ρ_SS = 7,900 kg/m³ (301-FH), t_ss = 0.18/0.20 mm, 2× 180° halves, raw bot edge, 90° inw seam flanges, 12 inward 30° U-stringers, ρ_CF = 1,450 kg/m³, 52× M3 screws',
      substituted: `t_ss = ${sim.scadDerived.clamshellWallMm.toFixed(2)} mm · 2× 180° · 12 U-stringers · Flush OML Ring ID Ø${(sim.scadDerived.matingRingInnerRadiusMm * 2).toFixed(0)} / OD Ø${(sim.scadDerived.matingRingOuterRadiusMm * 2).toFixed(0)} × ${sim.scadDerived.matingRingHeightMm} mm (${sim.scadDerived.matingRingScrewCount} M3)`,
      liveResult: `SS Clamshell ${(sim.scadDerived.clamshellSsCbeKg * 1000).toFixed(0)} g + 52×M3 ${(sim.scadDerived.fastenersCbeKg * 1000).toFixed(0)} g + Glue ${(sim.scadDerived.deckGlueBondCbeKg * 1000).toFixed(0)} g | 3D-CF Ring ${(sim.scadDerived.matingRingCbeKg * 1000).toFixed(0)} g CBE (${(sim.scadDerived.matingRingCbeKg * 1200).toFixed(0)} g +20% MGA)`,
      explanation: 'Computes exact sheet-metal mass of the 2× strictly 180° ultra-thin stainless steel clamshell halves with a smooth unbroken conical OML and a raw unbent bottom edge (NO continuous bottom flange)—including twin full-height 90° inward-bent vertical mating flanges (16 internal M3 screws), 12 inward top tabs + 12 discrete 90°-perpendicular inward bottom tabs screwing into 12 matching slanted perimeter M3 bosses on the 1-piece glued 3D-CF deck, and 12 vertical virtual stringers formed via inward U-shaped sheet-metal bends every 30°—plus the RTV-560/EA-9394 TPS adhesive bond and the flush-OML 3D-CF Top Cover Mating Ring (MAS-RNG) clearing the carrier and Carrier-OD Integrated-Top Pancake Mortar together.',
      requirementIds: ['FR-CAP-HW-001', 'FR-CAP-HW-004', 'FR-CAP-HW-011', 'FR-MIS-004'],
      heritageRef: '301-FH Thin Stainless Sheet (2× 180° Raw Bot Edge + 90° Inward Flanges + 30° U-Stringers) + RTV-560/EA-9394 + Continuous CF-PEEK',
    },
    {
      id: 'EQ-06',
      discipline: 'Aerothermal & TPS',
      title: 'Ballistic Coefficient & Aerodynamic Deceleration',
      symbolic: 'β = m / (C_D · A)  |  a_drag / g₀ = (½ · ρ · v_air² · C_D · A) / (m · g₀)',
      variables: 'A = π·D²/4, C_D = 1.50, ρ(h) = ρ₀·exp(−h/H_s)',
      substituted: `m_entry = ${sim.entryMassKg.toFixed(2)} kg, A = ${sim.screening.areaM2.toFixed(3)} m², C_D = ${f.entryCd}`,
      liveResult: `β = ${(sim.entryMassKg / (f.entryCd * sim.screening.areaM2)).toFixed(1)} kg/m² | Peak Load = ${sim.entry?.peakDecelG.toFixed(2) ?? '-'} g₀`,
      explanation: 'Low ballistic coefficient decelerates FREYA high in the Martian atmosphere, drastically lowering peak stagnation heating and keeping peak entry loads under 10 g₀.',
      requirementIds: ['FR-CAP-HW-001', 'FR-SYS-006'],
      heritageRef: 'Pathfinder (63 kg/m²) & Viking (64 kg/m²) 70° sphere-cones',
    },
    {
      id: 'EQ-07',
      discipline: 'Aerothermal & TPS',
      title: 'Sutton-Graves Convective + Tauber-Sutton Radiative Heating',
      symbolic: 'q̇_tot = k_SG·√(ρ / R_n)·v_air³ + q̇_rad(ρ, v_air, R_n)',
      variables: 'k_SG = 1.9027×10⁻⁴, R_n = nose radius, q̇_shoulder = f_sh·√(R_n/R_sh)·q̇_tot',
      substituted: `R_n = ${f.noseRadiusM.toFixed(2)} m, R_sh = ${f.shoulderRadiusM.toFixed(3)} m, Flux factor = ${ed.fluxFactor.toFixed(2)}×`,
      liveResult: `Peak q̇ = ${((sim.entry?.peakQTotal ?? 0) / 1e4).toFixed(2)} W/cm² | Heat Load = ${th?.heatLoadCenterMJm2.toFixed(2) ?? '-'} MJ/m²`,
      explanation: 'Predicts stagnation and shoulder heat flux throughout hypersonic entry across CO₂-dominated Mars shock layers.',
      requirementIds: ['FR-CAP-HW-002', 'FR-SYS-006'],
      heritageRef: 'Sutton-Graves (NASA TR R-376) + Tauber-Sutton (J. Spacecraft 1991)',
    },
    {
      id: 'EQ-08',
      discipline: 'Aerothermal & TPS',
      title: 'Lumped Ablative Energy Balance & Bondline Conduction',
      symbolic: 'q̇_net = q̇_in − εσ(T_s⁴ − T_bg⁴) − 2k(T_s − T_b)/t_rem  |  Δt_rec = E_abl / (ρ·H_abl)',
      variables: 'k = 0.070 W/(m·K), H_abl = 6.5 MJ/kg, T_onset = 900 K, soak = 300 s',
      substituted: `t₀ = ${(f.tpsThicknessM * 1000).toFixed(1)} mm SLA-561V, ρ = ${f.tpsDensity} kg/m³, ε = ${f.emissivity}`,
      liveResult: `T_surf = ${th?.peakSurfaceC.toFixed(0) ?? '-'} °C | T_bulk = ${th?.peakBulkC.toFixed(1) ?? '-'} °C (<= ${ed.bulkLimitC}°C) | Left = ${th?.minRemainingMm.toFixed(1) ?? '-'} mm`,
      explanation: 'Tracks char surface re-radiation, pyrolysis ablation recession, and 300 s post-entry heat soak into the structural bondline.',
      requirementIds: ['FR-CAP-HW-002', 'FR-SYS-006'],
      heritageRef: 'NASA Pathfinder SLA-561V flight thermocouple reconstruction',
    },
    {
      id: 'EQ-09',
      discipline: 'Aerothermal & TPS',
      title: 'Passive 3σ Static Pitch Stability (CG/D Envelope)',
      symbolic: 'x_cg/D <= min(x_NP,hyp, x_NP,sup, x_NP,trans) − 3σ_NP − Δ_margin',
      variables: 'x_NP = [0.35, 0.31, 0.27]D, σ_NP = 0.01D, Δ_margin = 0.05D',
      substituted: `x_cg/D = ${ed.cgD.toFixed(3)} vs limiting 3σ NP = ${sim.cgStability.limitingNeutralD.toFixed(3)}D − ${ed.requiredMarginD.toFixed(2)}D`,
      liveResult: `Max x_cg/D = ${sim.cgStability.maxCgD.toFixed(3)}D | Surplus = ${sim.cgStability.surplusMarginD >= 0 ? '+' : ''}${sim.cgStability.surplusMarginD.toFixed(3)}D (${sim.cgStability.meets ? 'STABLE' : 'UNSTABLE'})`,
      explanation: 'Guarantees the unguided 70° sphere-cone passively trims nose-first through hypersonic, supersonic, and transonic regimes without RCS intervention.',
      requirementIds: ['FR-CAP-HW-005'],
      heritageRef: 'Viking / Pathfinder / MSL transonic stability qualification',
    },
    {
      id: 'EQ-10',
      discipline: 'Penetration & Science',
      title: 'Parachute Terminal Equilibrium & Supersonic DGB Box',
      symbolic: 'v_term = √(2 · m · g_Mars / (ρ · C_D · A_chute))  |  q = ½ · ρ · v_air²',
      variables: 'D_carrier = ' + m.pcmChuteM.toFixed(2) + ' m, D_probe = ' + m.probeChuteM.toFixed(2) + ' m, C_D = ' + m.cd,
      substituted: `Extraction @ ${(f.extractionAltM / 1000).toFixed(1)} km: M = ${sim.entry?.extractionMach.toFixed(2) ?? '-'}, q = ${sim.entry?.extractionQPa.toFixed(0) ?? '-'} Pa`,
      liveResult: `Probe impact = ${duricrust.impactSpeedMps.toFixed(1)} m/s | Carrier = ${sim.descent?.carrierImpactV.toFixed(1) ?? '-'} m/s`,
      explanation: 'Sizes both the supersonic DGB carrier canopy (qualified against Pathfinder/MSL Mach & q limits) and the individual probe drogue for controlled subsurface emplacement.',
      requirementIds: ['FR-CAP-HW-006', 'FR-CAR-HW-003'],
      heritageRef: 'NASA Pathfinder / MER / Phoenix supersonic DGB envelope',
    },
    {
      id: 'EQ-11',
      discipline: 'Penetration & Science',
      title: 'Poncelet & Sandia/Young Subsurface Penetration Physics',
      symbolic: 'z_P = (m / 2B)·ln(1 + B·v_n² / A_b)  |  a_peak = (A_b + B·v_n²) / (m·g₀)',
      variables: 'A_b = R·A_probe, B = ½·ρ_soil·C_d·A_probe, v_n = v·cos(θ), A_probe = π·d_lower²/4',
      substituted: `m = ${m.probeKg.toFixed(3)} kg, d_SCAD = ${scad.probeLowerDiameterMm} mm (${probeAreaCm2.toFixed(1)} cm²), v_n = ${duricrust.normalSpeedMps.toFixed(1)} m/s`,
      liveResult: `Duricrust = ${(duricrust.ponceletDepthM * 100).toFixed(2)} cm (Young: ${(duricrust.youngDepthM * 100).toFixed(2)} cm) | Shock = ${duricrust.peakDecelG.toFixed(0)} g₀`,
      explanation: 'Couples the SCAD 65 mm lower probe barrel diameter and 2.000 kg constant probe mass to Mars regolith resistance across Sand, Duricrust, and Sandstone, guarding against DS2-style over-shock.',
      requirementIds: ['FR-SYS-007', 'FR-MIS-015', 'FR-PRB-SEQ-004'],
      heritageRef: 'Poncelet cavity expansion + Young SAND97-2426 + InSight duricrust',
    },
    {
      id: 'EQ-12',
      discipline: 'Penetration & Science',
      title: '72-Hour Science Energy & SiPM Dark-Count Temperature Scaling',
      symbolic: 'E_tot = (P_avg + P_htr)·t_ops <= E_batt  |  DCR(T) = DCR_21°C · 2^((T − 21)/8)',
      variables: 'P_avg = ' + m.averageW + ' W, t_ops = ' + m.operationHours + ' h, T_encl = ' + state.science.enclosureTempC + ' °C',
      substituted: `Screen ${sim.scienceEval.screenLoadWh.toFixed(2)} Wh + Heater ${sim.scienceEval.heaterLoadWh.toFixed(2)} Wh vs ${m.energyWh} Wh Li-SOCl₂ battery`,
      liveResult: `E_req = ${sim.scienceEval.totalEnergyRequiredWh.toFixed(2)} Wh (+${sim.scienceEval.residualEnergyWh.toFixed(2)} Wh margin) | SiPM DCR = ${(sim.scienceEval.sipmDarkCountHz / 1000).toFixed(1)} kHz`,
      explanation: 'Verifies 2.92-sol (72 h) assay closure and models the exponential 2×-per-8K reduction in SiPM thermal dark noise at Martian subsurface temperatures.',
      requirementIds: ['FR-MIS-010', 'FR-BIO-005', 'FR-PRB-HW-005'],
      heritageRef: 'Onsemi MicroFC / Broadcom AFBR SiPM datasheets + Benner assay plan',
    },
    {
      id: 'EQ-13',
      discipline: 'RF Link',
      title: '400 MHz Electra UHF Proximity Link Budget (Friis)',
      symbolic: 'P_rx = EIRP + G_rx − [32.44 + 20 log₁₀(f_MHz) + 20 log₁₀(d_km)] − L_misc',
      variables: 'f = ' + m.frequencyMHz + ' MHz, d = ' + m.rangeKm + ' km, P_tx = ' + m.rfW + ' W, sens = ' + m.receiverDbm + ' dBm',
      substituted: `EIRP ${sim.linkEval.eirpDbm.toFixed(1)} dBm + G_rx ${m.rxGain} dBi − FSPL ${sim.linkEval.fsplDb.toFixed(1)} dB − L ${m.lossDb} dB = ${sim.linkEval.rxDbm.toFixed(1)} dBm`,
      liveResult: `Margin = +${sim.linkEval.linkMarginDb.toFixed(1)} dB | ${sim.linkEval.dataRateKbps} kbps (${sim.linkEval.dataPerPassMB.toFixed(1)} MB/pass, ${sim.linkEval.bufferPassesToClear.toFixed(1)} passes)`,
      explanation: 'Closes surface-to-orbiter UHF proximity relay from the probe shroud-integrated piano-wire antenna to MRO / Mars Odyssey Electra transceivers.',
      requirementIds: ['FR-MIS-009', 'FR-SYS-003', 'FR-PRB-HW-009'],
      heritageRef: 'MER / Phoenix / MSL 400 MHz Electra UHF Proximity-1 link standard',
    },
  ];
}
