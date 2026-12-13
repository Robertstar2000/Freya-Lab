import type {
  ConfigKey,
  FlightOptions,
  MassAllocationRow,
  MassBudgetResult,
  MissionInputs,
  ProbeMassRow,
  ScadDerivedGeometry,
} from '../types/freya';

const R_NITROGEN = 296.8; // J/(kg·K)
const G_EARTH = 9.80665; // m/s^2

export interface RightSizedNitrogen {
  rawManeuverKg: number;
  usableWith20PctKg: number;
  residualHeelKg: number;
  totalRequiredKg: number;
  requiredTankLitres: number;
  sepRawKg: number;
  slew90RawKg: number;
  slew180RawKg: number;
  sepSec: number;
  slew90Sec: number;
  slew180Sec: number;
}

/**
 * Compute exact nitrogen mass required for host separation, 90° retro slew,
 * and 180° heat-shield alignment, plus exactly 20% usable margin and the
 * ideal-gas residual heel at minimum regulated pressure (P_min / P_init).
 */
export function computeRightSizedNitrogen(
  wetKg: number,
  o: FlightOptions,
  configKey: ConfigKey
): RightSizedNitrogen {
  const ve = o.jetIsp * G_EARTH;
  const sepThrust = o.separationJets * o.jetN;
  const sepSec = (wetKg * o.separationDv) / sepThrust;
  const sepRawKg = (wetKg * o.separationDv) / ve;

  const inertia = configKey === 'A' ? o.inertiaA : o.inertiaB;
  const torque = 2 * o.jetN * o.leverM;
  const alpha = torque / inertia;
  const slew90Sec = 2 * Math.sqrt(((o.slewDeg * Math.PI) / 180) / alpha);
  const slew180Sec = 2 * Math.sqrt(((o.heatSlewDeg * Math.PI) / 180) / alpha);

  const slew90RawKg = (2 * o.jetN * slew90Sec) / ve;
  const slew180RawKg = (2 * o.jetN * slew180Sec) / ve;

  const rawManeuverKg = sepRawKg + slew90RawKg + slew180RawKg;
  const marginFactor = 1 + o.gasMarginPct / 100; // Default 20% -> 1.20
  const usableWith20PctKg = rawManeuverKg * marginFactor;

  // Protect minimum regulated pressure against full 20-orbit wait (2.0 days) micro-leakage
  const leakSurvivalFactor = Math.exp((-o.leakPctDay / 100) * 2.0);
  const effectiveUsableFraction = Math.max(0.05, leakSurvivalFactor - o.tankMinBar / o.tankBar);
  const totalRequiredKg = usableWith20PctKg / effectiveUsableFraction;
  const residualHeelKg = totalRequiredKg - usableWith20PctKg;

  // Ideal gas volume: V (L) = 1000 * m * R_N2 * T / P_init(Pa) (ceiled to 0.1 mL so P_end >= P_min strictly)
  const rawLitres = (1000 * totalRequiredKg * R_NITROGEN * o.tankKelvin) / (o.tankBar * 1e5);
  const requiredTankLitres = Math.ceil(rawLitres * 10000) / 10000;

  return {
    rawManeuverKg,
    usableWith20PctKg,
    residualHeelKg,
    totalRequiredKg,
    requiredTankLitres,
    sepRawKg,
    slew90RawKg,
    slew180RawKg,
    sepSec,
    slew90Sec,
    slew180Sec,
  };
}

/**
 * Compute physics-derived & bottom-up hardware Minimum-Mass Reallocation Budget
 * compared directly against the FREYA SRS Target Allocation:
 * - Uses concept planning inputs for the vehicle; the probe retains metal load-path hardware:
 *   1. Monolithic 1-piece 3D-printed CF filament space-frame Aeroshell Avionics & Heat-Shield Deck w/ honeycombed cone & recessed carrier depression (<= 35 mm to TPS)
 *   2. Unenclosed bare FR-4 PWB COTS avionics on flat outer deck mounting pads & 3D-printed CF-PEEK cutout rails/cradles
 *   3. Equilateral triangular 3-square open space-frame Reentry Module + 180°-opposed N2 COPVs
 *   4. Carrier-OD Integrated-Top 3D-printed CF-PEEK pancake DGB parachute mortar (small top-side ring flange + 3× female REM latch fittings)
 *   5. 3D-printed CF-PEEK cutout release mechanisms (both probe carrier & aeroshell interior) + separate carrier communications and one proposed probe wire antenna
 *   6. Fourteen-vial pressure assay modeled as a planning sensitivity, not a closed flight mass budget
 * - Retains uniform 20% Mass Growth Allowance (MGA) on EVERY subsystem and probe element
 * - Compares every reallocated subsystem & probe element line-by-line against Target Allocation
 */
export function computeCoupledMassBudget(params: {
  configKey: ConfigKey;
  mission: MissionInputs;
  flight: FlightOptions;
  scadDerived: ScadDerivedGeometry;
  nominalPropKg: number;
  rightSizedN2: RightSizedNitrogen;
}): MassBudgetResult {
  const { configKey, mission: m, flight: f, scadDerived, nominalPropKg, rightSizedN2 } = params;
  const M = 0.2; // Uniform 20% mass allocation margin across every subsystem
  const marginPct = 20;

  const targetTotalWetKg = configKey === 'A' ? 20.0 : 40.0;
  const targetProbeKg = m.probeKg; // B uses a delivery-model proxy, not an approved probe mass.

  // Concept planning targets, not individually approved subsystem allocations.
  const targets =
    configKey === 'A'
      ? {
          probes: m.count * targetProbeKg, // 6.000 kg
          tps: 2.0,
          prop: 2.3, // 2.500 kg propulsion split: 2.300 retro + 0.200 N2
          n2: 0.2,
          aeroshell: 2.65, // 3.000 kg aeroshell envelope split: 2.65 shell/cover/deck + 0.35 3D-CF mating ring
          matingRing: 0.35,
          carrier: 1.5,
          chute: 1.2,
          avionics: 2.4, // 1.7 GNC/Power + 0.7 Comms/Harness
          reserve: 1.4,
        }
      : {
          probes: m.count * targetProbeKg, // 14.000 kg
          tps: 6.5,
          prop: 6.8,
          n2: 0.45,
          aeroshell: 6.55, // 7.250 kg aeroshell envelope split: 6.55 shell/cover/deck + 0.70 3D-CF mating ring
          matingRing: 0.70,
          carrier: 3.75,
          chute: 3.0,
          avionics: 4.75,
          reserve: 3.5,
        };
  if(configKey === 'B'){
    // Fit the provisional non-probe subdivisions to the governing 40 kg vehicle cap.
    const keys=['tps','prop','n2','aeroshell','matingRing','carrier','chute','avionics','reserve'] as const;
    const weight=keys.reduce((sum,k)=>sum+targets[k],0);
    const available=Math.max(0,targetTotalWetKg-targets.probes);
    keys.forEach(k=>{targets[k]*=available/weight;});
  }
  const targetSubsystemsTotalKg =
    targets.probes +
    targets.tps +
    targets.prop +
    targets.n2 +
    targets.aeroshell +
    targets.matingRing +
    targets.carrier +
    targets.chute +
    targets.avionics;
  const targetReserveKg = targets.reserve;

  // 1. Forebody TPS & Insulation CBE from SCAD conical area & SLA-561V thickness (physics-driven)
  const tpsCbeKg = scadDerived.forebodyAreaM2 * f.tpsThicknessM * f.tpsDensity;
  const tpsAllocKg = tpsCbeKg * (1 + M);

  // 2. De-orbit Propellant (Tsiolkovsky CBE) + Open Triangular 3-Square Space-Frame REM & Motor Dry CBE
  const motorDryCbeKg = configKey === 'A' ? 0.54 : 1.85;
  const propCbeKg = nominalPropKg + motorDryCbeKg;
  const propAllocKg = propCbeKg * (1 + M);

  // 3. Nitrogen Cold-Gas Supply (Needed + 20% usable + heel) + Two Micro-COPVs and a provisional allowance for the 10-thruster system
  // Concept allowance, not a measured ten-thruster mass or plumbing closure.
  const copvHardwareCbeKg = 0.068 + 0.2 * rightSizedN2.requiredTankLitres;
  const n2CbeKg = rightSizedN2.rawManeuverKg + rightSizedN2.residualHeelKg + copvHardwareCbeKg;
  const n2AllocKg = rightSizedN2.totalRequiredKg + copvHardwareCbeKg * (1 + M);

  // 4. 2-Piece Ultra-Thin Stainless Steel Clamshell Backshell (12 top + 12 bottom bent tabs, long internal seam flanges & screws),
  //    Structural Adhesive Glue Bondline & 1-Piece 3D-CF Space-Frame Honeycomb Avionics Deck (SEPARATE TOP COVER ELIMINATED)
  const deckAreaM2 = Math.PI * (0.94 * (scadDerived.radiusMm / 1000)) ** 2;
  const deckCbeKg = deckAreaM2 * (configKey === 'A' ? 0.52 : 0.84);
  const aeroshellCbeKg =
    scadDerived.clamshellSsCbeKg +
    scadDerived.fastenersCbeKg +
    scadDerived.deckGlueBondCbeKg +
    deckCbeKg;
  const aeroshellAllocKg = aeroshellCbeKg * (1 + M);

  // 4b. Dedicated 3D-Printed Carbon-Fiber Top Cover Mating Ring (exact fit to Integrated-Top Pancake DGB Mortar + 24 M3 screw holes)
  const matingRingCbeKg = scadDerived.matingRingCbeKg;
  const matingRingAllocKg = matingRingCbeKg * (1 + M);

  // 5. Taller Full-Fill Probe Carrier (H=373 A / 633 B mm), Rohacell-31 Foam & Simplified Single-Bar 3D-CF Latch + Small Trigger Actuator
  const carrierFoamKg = scadDerived.carrierFoamVolumeL * 0.032;
  const carrierMechKg = (configKey === 'A' ? 0.21 : 0.88) + m.count * 0.026 + 0.028; // Simplified single-bar latches + compact trigger actuator
  const carrierCbeKg = carrierFoamKg + carrierMechKg;
  const carrierAllocKg = carrierCbeKg * (1 + M);

  // 6. Parachutes & Carrier-OD Integrated-Top 3D-CF Pancake DGB Mortar (small top-side ring flange + 3× female REM latch fittings)
  const carrierChuteArea = (Math.PI * m.pcmChuteM ** 2) / 4;
  const probeChuteArea = m.count * ((Math.PI * m.probeChuteM ** 2) / 4);
  const mortarHeightScale = scadDerived.mortarHeightMm / 70;
  const integratedTopLidAndLatchesCbeKg = configKey === 'A' ? 0.125 : 0.245; // Integrated top lid, small top-side flange & 3× female REM latch fittings
  const pancakeMortarCbeKg =
    ((configKey === 'A' ? 0.088 : 0.195) + (scadDerived.mortarOuterDiameterMm / 1000) * 0.058) *
      (0.65 + 0.35 * mortarHeightScale) +
    integratedTopLidAndLatchesCbeKg;
  const chuteCbeKg = (carrierChuteArea + probeChuteArea) * 0.15 + pancakeMortarCbeKg;
  const chuteAllocKg = chuteCbeKg * (1 + M);

  // 7. Bare-PWB COTS Avionics on 3D-Printed CF-PEEK Cutout Mounts & CF Battery Cradles (zero metal standoffs/cradles)
  const avionicsCbeKg = configKey === 'A' ? 0.49 : 0.94;
  const avionicsAllocKg = avionicsCbeKg * (1 + M);

  // 8. Individual Probe Bottom-Up Low-Mass Reallocation vs 2.000 kg SRS Target Allocation
  // Replace structural planning rows with a concept sensitivity; retain assay envelopes until hardware is weighed.
  const probeScale = targetProbeKg / 2.0;
  const probeRawItems: {
    id: string;
    name: string;
    baseCbe: number;
    targetAlloc: number;
    formula: string;
    req: string;
  }[] = [
    {
      id: 'PRB-STR',
      name: 'Steel head, printed carbon-composite shell & load rings',
      baseCbe: 0.660,
      targetAlloc: 0.456,
      formula: 'Planning sensitivity only: 0.440 kg gross Ø65/45 × 182 mm shell at 1.4 g/cm³ + 0.220 kg unverified nose, top-hat and load-ring allowance',
      req: 'FR-MIS-031',
    },
    {
      id: 'PRB-AUG',
      name: 'Axial auger, lowered drive & stationary load sleeve',
      baseCbe: 0.258,
      targetAlloc: 0.288,
      formula: 'Planning sensitivity only: 0.113 kg gross Ø18/12 × 180 mm sleeve + 0.145 kg carried drive/auger placeholder; no load credit for the screw',
      req: 'FR-MIS-025',
    },
    {
      id: 'PRB-CAR',
      name: 'Fourteen-vial carousel, lids, seals and sonic transducers',
      baseCbe: 0.142,
      targetAlloc: 0.252,
      formula: '142 g carried planning placeholder for rotor, 14 wedge vials, seals and 14 bottom dual-mode piezos; not a mass estimate for the revised design',
      req: 'FR-MIS-027',
    },
    {
      id: 'PRB-SCI',
      name: 'MEMS pressure sensors & mounting allowance',
      baseCbe: 0.105,
      targetAlloc: 0.18,
      formula: '105 g carried planning placeholder for 14 lid MEMS sensors, carriers and wiring; not a mass estimate for the revised design',
      req: 'FR-BIO-001',
    },
    {
      id: 'PRB-DET',
      name: 'Pressure acquisition & sonic-drive electronics allowance',
      baseCbe: 0.022,
      targetAlloc: 0.114,
      formula: 'Provisional 22 g planning allowance for MEMS readout and sonic-drive electronics; unweighed',
      req: 'FR-PRB-HW-005',
    },
    {
      id: 'PRB-THM',
      name: 'Aerogel Thermal Blanket & Kapton Film Heater',
      baseCbe: 0.085,
      targetAlloc: 0.138,
      formula: 'Silica aerogel sleeve + flexible Kapton heater (-10..0 °C assay band)',
      req: 'FR-PRB-HW-008',
    },
    {
      id: 'PRB-PWR',
      name: '8-Cell Primary Li-SOCl₂ Pack (20+ Wh) in 3D-CF Cutout Carriage',
      baseCbe: 0.172,
      targetAlloc: 0.264,
      formula: '8 Kapton-wrapped Li-SOCl₂ cells (2×4) in 3D-printed CF-PEEK open-truss carriage + bare BMS PWB (no metal)',
      req: 'FR-PRB-HW-003',
    },
    {
      id: 'PRB-COM',
      name: 'Bare-PWB MCU/UHF/IMU on 3D-CF Cutout Rack + Probe Wire Antenna (allocation)',
      baseCbe: 0.076,
      targetAlloc: 0.192,
      formula: 'Bare FR-4 MCU + 400 MHz UHF + IMU on 3D-printed CF standoffs + one groove-stowed wire antenna and breakaway line; inherited mass allocation not re-estimated',
      req: 'FR-PRB-HW-009',
    },
    {
      id: 'PRB-CHT',
      name: 'Probe Stabilization Drogue Chute & 3D-CF Bay Floor',
      baseCbe: 0.068,
      targetAlloc: 0.108,
      formula: `${m.probeChuteM.toFixed(2)} m ripstop drogue canopy + Kevlar swivel & 3D-printed CF cutout bay floor`,
      req: 'FR-PRB-HW-007',
    },
  ];

  const probeRows: ProbeMassRow[] = probeRawItems.map((item) => {
    const cbe = item.baseCbe * probeScale;
    const allocated = cbe * (1 + M);
    const targetAlloc = item.targetAlloc * probeScale;
    return {
      id: item.id,
      name: item.name,
      cbeKg: cbe,
      marginPct,
      allocatedKg: allocated,
      targetAllocatedKg: targetAlloc,
      deltaVsTargetKg: allocated - targetAlloc,
      basisFormula: item.formula,
      requirementId: item.req,
    };
  });
  const probeSumCbeKg = probeRows.reduce((s, r) => s + r.cbeKg, 0);
  const probeSumAllocatedKg = probeRows.reduce((s, r) => s + r.allocatedKg, 0);
  const probeReserveKg = targetProbeKg - probeSumAllocatedKg;
  const probeSavingsVsTargetKg = targetProbeKg - probeSumAllocatedKg;
  const probeSavingsVsTargetPct = (probeSavingsVsTargetKg / Math.max(0.001, targetProbeKg)) * 100;

  // Total probes mass uses the actual reallocated low-mass probes (+20% MGA), compared against N × 2.000 kg Target!
  const probeTotalCbeKg = m.count * probeSumCbeKg;
  const totalProbeAllocatedKg = m.count * probeSumAllocatedKg;

  const mkVehicleRow = (row: {
    id: string;
    name: string;
    category: MassAllocationRow['category'];
    cbeKg: number;
    marginPct: number;
    allocatedKg: number;
    targetAllocatedKg: number;
    basisFormula: string;
    requirementId: string;
  }): MassAllocationRow => {
    const delta = row.allocatedKg - row.targetAllocatedKg;
    const deltaPct = row.targetAllocatedKg > 0 ? (delta / row.targetAllocatedKg) * 100 : 0;
    return {
      ...row,
      deltaVsTargetKg: delta,
      deltaVsTargetPct: deltaPct,
      sharePct: (row.allocatedKg / targetTotalWetKg) * 100,
    };
  };

  const vehicleRowsBase: MassAllocationRow[] = [
    mkVehicleRow({
      id: 'MAS-PRB',
      name: `Science Probes (${m.count} × ${probeSumAllocatedKg.toFixed(3)} kg Realloc vs ${targetProbeKg.toFixed(1)} kg Target)`,
      category: 'fixed-payload',
      cbeKg: probeTotalCbeKg,
      marginPct,
      allocatedKg: totalProbeAllocatedKg,
      targetAllocatedKg: targets.probes,
      basisFormula: `${m.count} × (${probeSumCbeKg.toFixed(3)} kg CBE × 1.20) with planning-only shell/sleeve and assay allowances; 2 kg flight mass remains unverified`,
      requirementId: 'FR-MIS-001',
    }),
    mkVehicleRow({
      id: 'MAS-TPS',
      name: `Forebody SLA-561V TPS (${(f.tpsThicknessM * 1000).toFixed(1)} mm)`,
      category: 'thermal',
      cbeKg: tpsCbeKg,
      marginPct,
      allocatedKg: tpsAllocKg,
      targetAllocatedKg: targets.tps,
      basisFormula: `1.20 × A_cone (${scadDerived.forebodyAreaM2.toFixed(3)} m²) × t (${(f.tpsThicknessM * 1000).toFixed(1)} mm) × ρ (${f.tpsDensity} kg/m³)`,
      requirementId: 'FR-CAP-HW-002',
    }),
    mkVehicleRow({
      id: 'MAS-PRO',
      name: configKey === 'A' ? 'De-Orbit Solid Motor & Tri-Truss REM Dry' : 'De-Orbit Hybrid Engine & Tri-Truss REM Dry',
      category: 'propulsion',
      cbeKg: propCbeKg,
      marginPct,
      allocatedKg: propAllocKg,
      targetAllocatedKg: targets.prop,
      basisFormula: `1.20 × (m_prop ${nominalPropKg.toFixed(3)} kg + open tri-truss/motor dry ${motorDryCbeKg.toFixed(2)} kg)`,
      requirementId: 'FR-REM-HW-003',
    }),
    mkVehicleRow({
      id: 'MAS-N2',
      name: 'N₂ Cold-Gas Supply (+20%) & 2× 180° Micro-COPVs',
      category: 'propulsion',
      cbeKg: n2CbeKg,
      marginPct,
      allocatedKg: n2AllocKg,
      targetAllocatedKg: targets.n2,
      basisFormula: `N₂ ${(rightSizedN2.totalRequiredKg * 1000).toFixed(1)} g (${rightSizedN2.requiredTankLitres.toFixed(3)} L @ ${f.tankBar} bar) + 1.20 × twin COPVs`,
      requirementId: 'FR-REM-HW-002',
    }),
    mkVehicleRow({
      id: 'MAS-SHL',
      name: `2× 180° Thin SS Clamshell (${scadDerived.clamshellWallMm.toFixed(2)} mm, Raw Bot Edge, 90° Inward Flanges, 12 U-Stringers) & Glued 3D-CF Deck`,
      category: 'structure',
      cbeKg: aeroshellCbeKg,
      marginPct,
      allocatedKg: aeroshellAllocKg,
      targetAllocatedKg: targets.aeroshell,
      basisFormula: `1.20 × (2× 180° ${scadDerived.clamshellWallMm.toFixed(2)} mm SS clamshell + raw bot edge + 90° inward vertical mating flanges/24 discrete tabs + 12 vertical inward U-stringers ${scadDerived.clamshellSsCbeKg.toFixed(3)} kg + 52× M3 ${(scadDerived.fastenersCbeKg * 1000).toFixed(0)} g + TPS glue ${(scadDerived.deckGlueBondCbeKg * 1000).toFixed(0)} g + 1-pc 3D-CF deck ${deckCbeKg.toFixed(2)} kg)`,
      requirementId: 'FR-CAP-HW-001',
    }),
    mkVehicleRow({
      id: 'MAS-RNG',
      name: `3D-CF Top Cover Mating Ring (Flush OML Ø${(scadDerived.matingRingOuterRadiusMm * 2).toFixed(0)} / Bore Ø${(scadDerived.matingRingInnerRadiusMm * 2).toFixed(0)}, Top Seat)`,
      category: 'structure',
      cbeKg: matingRingCbeKg,
      marginPct,
      allocatedKg: matingRingAllocKg,
      targetAllocatedKg: targets.matingRing,
      basisFormula: `1.20 × flush-OML 3D-CF ring (Bore Ø${(scadDerived.matingRingInnerRadiusMm * 2).toFixed(0)} clears Carrier-OD mortar +15 mm / Flush OD Ø${(scadDerived.matingRingOuterRadiusMm * 2).toFixed(0)} × ${scadDerived.matingRingHeightMm} mm, 12+12 M3 holes)`,
      requirementId: 'FR-CAP-HW-011',
    }),
    mkVehicleRow({
      id: 'MAS-CAR',
      name: `Full-Fill Carrier (H=${scadDerived.carrierHeightMm.toFixed(0)} mm) & Simplified Single-Bar Release + Actuator`,
      category: 'structure',
      cbeKg: carrierCbeKg,
      marginPct,
      allocatedKg: carrierAllocKg,
      targetAllocatedKg: targets.carrier,
      basisFormula: `1.20 × (Cored Rohacell-31 ${scadDerived.carrierFoamVolumeL.toFixed(1)} L × 32 g/L + 3D-CF roof + ${m.count}× simplified single-bar CF latches + compact trigger actuator)`,
      requirementId: 'FR-CAR-HW-001',
    }),
    mkVehicleRow({
      id: 'MAS-CHT',
      name: `DGB Chute & Carrier-OD Integrated-Top Mortar (Ø${scadDerived.mortarOuterDiameterMm.toFixed(0)}×${scadDerived.mortarHeightMm.toFixed(0)}, 3× Female Latches)`,
      category: 'structure',
      cbeKg: chuteCbeKg,
      marginPct,
      allocatedKg: chuteAllocKg,
      targetAllocatedKg: targets.chute,
      basisFormula: `1.20 × (Canopy ${(carrierChuteArea + probeChuteArea).toFixed(2)} m² × 0.15 + carrier-OD Ø${scadDerived.mortarOuterDiameterMm.toFixed(0)} 3D-CF mortar w/ small top-side flange Ø${scadDerived.mortarFlangeOuterDiameterMm} & 3× top female REM latch fittings)`,
      requirementId: 'FR-CAR-HW-003',
    }),
    mkVehicleRow({
      id: 'MAS-AVN',
      name: 'Bare-PWB Avionics on 3D-CF Cutout Mounts & CF Battery Cradles',
      category: 'avionics',
      cbeKg: avionicsCbeKg,
      marginPct,
      allocatedKg: avionicsAllocKg,
      targetAllocatedKg: targets.avionics,
      basisFormula: `1.20 × (${avionicsCbeKg.toFixed(2)} kg CBE bare FR-4 PWBs on 3D-CF standoffs/racks & cutout CF battery cradles, zero metal)`,
      requirementId: 'FR-SYS-001',
    }),
  ];

  const sumCbeKg = vehicleRowsBase.reduce((s, r) => s + r.cbeKg, 0);
  const sumAllocatedBeforeReserveKg = vehicleRowsBase.reduce((s, r) => s + r.allocatedKg, 0);
  const unallocatedReserveKg = targetTotalWetKg - sumAllocatedBeforeReserveKg;
  const totalSavingsVsTargetKg = targetTotalWetKg - sumAllocatedBeforeReserveKg;
  const totalSavingsVsTargetPct = (totalSavingsVsTargetKg / targetTotalWetKg) * 100;

  const vehicleRows: MassAllocationRow[] = [
    ...vehicleRowsBase,
    mkVehicleRow({
      id: 'MAS-RSV',
      name: 'Net Unallocated Mass Savings / Growth Margin vs Target Cap',
      category: 'reserve',
      cbeKg: 0,
      marginPct: 0,
      allocatedKg: unallocatedReserveKg,
      targetAllocatedKg: targetReserveKg,
      basisFormula: `Target Cap (${targetTotalWetKg.toFixed(1)} kg) − Reallocated +20% MGA (${sumAllocatedBeforeReserveKg.toFixed(3)} kg)`,
      requirementId: 'FR-MIS-004',
    }),
  ];


  return {
    configKey,
    targetTotalWetKg,
    targetSubsystemsTotalKg,
    targetReserveKg,
    targetProbeKg,
    probeCount: m.count,
    totalProbeAllocatedKg,
    reallocatedTotalWithMgaKg: sumAllocatedBeforeReserveKg,
    totalSavingsVsTargetKg,
    totalSavingsVsTargetPct,
    probeSavingsVsTargetKg,
    probeSavingsVsTargetPct,
    subsystemMarginPct: marginPct,
    sumCbeKg,
    sumAllocatedBeforeReserveKg,
    unallocatedReserveKg,
    closesWithinTarget: unallocatedReserveKg >= -1e-4 && probeReserveKg >= -1e-4,
    n2NeededManeuverKg: rightSizedN2.rawManeuverKg,
    n2UsableWith20PctKg: rightSizedN2.usableWith20PctKg,
    n2ResidualHeelKg: rightSizedN2.residualHeelKg,
    n2TotalRequiredKg: rightSizedN2.totalRequiredKg,
    n2TankRequiredLitres: rightSizedN2.requiredTankLitres,
    vehicleRows,
    probeRows,
    probeSumCbeKg,
    probeSumAllocatedKg,
    probeReserveKg,
  };
}
