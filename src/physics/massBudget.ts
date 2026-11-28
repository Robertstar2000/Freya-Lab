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
 * - Incorporates actual hardware architecture:
 *   1. Unenclosed bare FR-4 PWB COTS avionics on M2.5 Ti standoffs (zero heavy metal boxes)
 *   2. Equilateral triangular 3-square open space-frame Reentry Module + 180°-opposed N2 COPVs
 *   3. Short, wide 70 mm tall thin-wall pancake DGB parachute mortar (full top-cover bore width)
 *   4. Working SMA pin-puller bellcrank probe release latches & 2× spring-straight rabbit-ear piano-wire antennas
 *   5. 5× Lab-on-Chip modules with integrated per-module Digital Scintillator Counter & Ti SiPM Clamps (35 g total),
 *      eliminating the separate bulky standalone SiPM detector block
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

  const targetTotalWetKg = configKey === 'A' ? 20.0 : 50.0;
  const targetProbeKg = m.probeKg; // 2.000 kg SRS Target Allocation per probe

  // Baseline SRS Target Allocations (Config A from FREYA precursorAllocation.sourceKg = 20.0 kg; Config B = 50.0 kg)
  const targets =
    configKey === 'A'
      ? {
          probes: m.count * targetProbeKg, // 6.000 kg
          tps: 2.0,
          prop: 2.3, // 2.500 kg propulsion split: 2.300 retro + 0.200 N2
          n2: 0.2,
          aeroshell: 3.0,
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
          aeroshell: 7.25,
          carrier: 3.75,
          chute: 3.0,
          avionics: 4.75,
          reserve: 3.5,
        };
  const targetSubsystemsTotalKg =
    targets.probes +
    targets.tps +
    targets.prop +
    targets.n2 +
    targets.aeroshell +
    targets.carrier +
    targets.chute +
    targets.avionics;
  const targetReserveKg = targets.reserve;

  // 1. Forebody TPS & Insulation CBE from SCAD conical area & SLA-561V thickness (physics-driven)
  const tpsCbeKg = scadDerived.forebodyAreaM2 * f.tpsThicknessM * f.tpsDensity;
  const tpsAllocKg = tpsCbeKg * (1 + M);

  // 2. De-orbit Propellant (Tsiolkovsky CBE) + Open Triangular 3-Square Space-Frame REM & Motor Dry CBE
  // Open tri-truss tubular frame + struts saves mass vs closed cylindrical shell: 0.54 kg dry (A) / 1.85 kg dry (B)
  const motorDryCbeKg = configKey === 'A' ? 0.54 : 1.85;
  const propCbeKg = nominalPropKg + motorDryCbeKg;
  const propAllocKg = propCbeKg * (1 + M);

  // 3. Nitrogen Cold-Gas Supply (Needed + 20% usable + heel) + Twin 180°-Opposed Micro-COPVs & 8-Jet Manifold
  const copvHardwareCbeKg = 0.068 + 0.2 * rightSizedN2.requiredTankLitres;
  const n2CbeKg = rightSizedN2.rawManeuverKg + rightSizedN2.residualHeelKg + copvHardwareCbeKg;
  const n2AllocKg = rightSizedN2.totalRequiredKg + copvHardwareCbeKg * (1 + M);

  // 4. Aeroshell Backshell, Top Cover & Lightened Honeycomb Deck (0.7 mm thin-ply CFRP sandwich from SCAD area)
  const arealShellKgM2 = configKey === 'A' ? 1.12 : 1.78;
  const deckAreaM2 = Math.PI * (0.92 * (scadDerived.radiusMm / 1000)) ** 2;
  const aeroshellCbeKg = scadDerived.backshellAreaM2 * arealShellKgM2 + deckAreaM2 * (configKey === 'A' ? 0.85 : 1.32);
  const aeroshellAllocKg = aeroshellCbeKg * (1 + M);

  // 5. Probe Carrier Frame, Rohacell-31 Structural Foam (32 kg/m^3) & Working SMA Bellcrank Latches
  const carrierFoamKg = scadDerived.carrierFoamVolumeL * 0.032;
  const carrierMechKg = (configKey === 'A' ? 0.28 : 1.28) + m.count * 0.062;
  const carrierCbeKg = carrierFoamKg + carrierMechKg;
  const carrierAllocKg = carrierCbeKg * (1 + M);

  // 6. Parachutes & Short Wide 70 mm Pancake Mortar (thin-wall spun Al/CFRP pan + 3× forged Ti shroud clevises)
  const carrierChuteArea = (Math.PI * m.pcmChuteM ** 2) / 4;
  const probeChuteArea = m.count * ((Math.PI * m.probeChuteM ** 2) / 4);
  const pancakeMortarCbeKg =
    (configKey === 'A' ? 0.145 : 0.34) + (scadDerived.mortarOuterDiameterMm / 1000) * 0.095;
  const chuteCbeKg = (carrierChuteArea + probeChuteArea) * 0.15 + pancakeMortarCbeKg;
  const chuteAllocKg = chuteCbeKg * (1 + M);

  // 7. Bare-PWB COTS Avionics (REM: RPi0+IMU+UHF+Camera+Batt; Carrier: Arduino+Altimeter+RF TX+Batt+2× Rabbit-Ear Ant)
  // Eliminating enclosures & flight boxes drops combined vehicle avionics + harness CBE to 0.580 kg (A) / 1.120 kg (B)
  const avionicsCbeKg = configKey === 'A' ? 0.58 : 1.12;
  const avionicsAllocKg = avionicsCbeKg * (1 + M);

  // 8. Individual Probe Bottom-Up Low-Mass Reallocation vs 2.000 kg SRS Target Allocation
  // Per-module Digital Scintillator Counter + Ti SiPM Clamp (7 g/chip × 5 = 35 g) eliminates bulky 95 g standalone SiPM block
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
      name: 'Hollow Ti Nose Cone & Thin-Wall CFRP Body (SCAD)',
      baseCbe: 0.32,
      targetAlloc: 0.456,
      formula: 'Hollow Ti-6Al-4V nose (42 mm) + continuous CFRP 65/100 mm stepped barrel',
      req: 'FR-MIS-031',
    },
    {
      id: 'PRB-AUG',
      name: 'Axial Auger, Hollow-Shaft Stepper & 3× Anchors',
      baseCbe: 0.195,
      targetAlloc: 0.288,
      formula: '10 mm Ti/SS auger (252 mm) + pancake stepper + 3× 120° spring anchor pins',
      req: 'FR-MIS-025',
    },
    {
      id: 'PRB-CAR',
      name: '7-Tube Through-Bore Carousel & Ultrasonic Piezos',
      baseCbe: 0.165,
      targetAlloc: 0.252,
      formula: '7× thin-wall 10 mm vials + 7 piezo mass discs + scraper/seal cover',
      req: 'FR-MIS-027',
    },
    {
      id: 'PRB-SCI',
      name: '5× LoC + Digital Scintillator & SiPM Clamps (35 g) + Manifold',
      baseCbe: 0.115,
      targetAlloc: 0.18,
      formula: '5× LoC w/ digital scintillator & Ti SiPM clamps (35 g) + 80 g micro-manifold & media',
      req: 'FR-BIO-001',
    },
    {
      id: 'PRB-DET',
      name: 'Shared SiPM HV-Bias & Digital Counter SPI Bus Bare PWB',
      baseCbe: 0.028,
      targetAlloc: 0.114,
      formula: 'Bare FR-4 HV-bias boost + SPI bus PWB (replaces 95 g standalone SiPM optical block)',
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
      name: 'Primary Li-SOCl₂ Pack (20+ Wh) & Bare BMS PWB',
      baseCbe: 0.19,
      targetAlloc: 0.264,
      formula: 'Bare-wrapped Li-SOCl₂ cells + exposed BMS PWB + EPDM shock pads (no metal box)',
      req: 'FR-PRB-HW-003',
    },
    {
      id: 'PRB-COM',
      name: 'Bare-PWB MCU/UHF/IMU + 2× Rabbit-Ear Piano-Wire Ant',
      baseCbe: 0.088,
      targetAlloc: 0.192,
      formula: 'Bare FR-4 RPi0/MCU + 400 MHz UHF + IMU on M2.5 Ti + 2× spring-straight piano wires',
      req: 'FR-PRB-HW-009',
    },
    {
      id: 'PRB-CHT',
      name: 'Probe Stabilization Drogue Chute & Top Bay Liner',
      baseCbe: 0.074,
      targetAlloc: 0.108,
      formula: `${m.probeChuteM.toFixed(2)} m ripstop drogue canopy + Kevlar swivel & bay floor`,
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
      basisFormula: `${m.count} × (${probeSumCbeKg.toFixed(3)} kg CBE × 1.20) w/ per-LoC digital scintillator & bare PWBs`,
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
      name: 'Aeroshell Backshell, Top Cover & Lightened Deck',
      category: 'structure',
      cbeKg: aeroshellCbeKg,
      marginPct,
      allocatedKg: aeroshellAllocKg,
      targetAllocatedKg: targets.aeroshell,
      basisFormula: `1.20 × (0.7 mm CFRP frustum ${scadDerived.backshellAreaM2.toFixed(2)} m² + lightened deck ${deckAreaM2.toFixed(2)} m²)`,
      requirementId: 'FR-CAP-HW-001',
    }),
    mkVehicleRow({
      id: 'MAS-CAR',
      name: 'Carrier Rohacell-31 Foam & Working SMA Latches',
      category: 'structure',
      cbeKg: carrierCbeKg,
      marginPct,
      allocatedKg: carrierAllocKg,
      targetAllocatedKg: targets.carrier,
      basisFormula: `1.20 × (Rohacell-31 ${scadDerived.carrierFoamVolumeL.toFixed(1)} L × 32 g/L + CFRP roof & ${m.count}× SMA bellcranks)`,
      requirementId: 'FR-CAR-HW-001',
    }),
    mkVehicleRow({
      id: 'MAS-CHT',
      name: `DGB Parachute, 70 mm × Ø${scadDerived.mortarOuterDiameterMm.toFixed(0)} Pancake Mortar & Shrouds`,
      category: 'structure',
      cbeKg: chuteCbeKg,
      marginPct,
      allocatedKg: chuteAllocKg,
      targetAllocatedKg: targets.chute,
      basisFormula: `1.20 × (Canopy ${(carrierChuteArea + probeChuteArea).toFixed(2)} m² × 0.15 + thin-wall 70 mm mortar & 3× Ti shackles)`,
      requirementId: 'FR-CAR-HW-003',
    }),
    mkVehicleRow({
      id: 'MAS-AVN',
      name: 'Bare-PWB Avionics (REM + Carrier), Camera, Rabbit-Ear Ant & Harness',
      category: 'avionics',
      cbeKg: avionicsCbeKg,
      marginPct,
      allocatedKg: avionicsAllocKg,
      targetAllocatedKg: targets.avionics,
      basisFormula: `1.20 × (${avionicsCbeKg.toFixed(2)} kg CBE bare FR-4 PWBs: RPi0, IMU, Arduino, Altimeter, UHF, Batt, Camera)`,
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

  // Legacy N2 baseline was 0.4348 L (~100 g N2)
  const legacyN2Kg = 0.1;
  const n2SavingsVsLegacyPct = Math.max(0, ((legacyN2Kg - rightSizedN2.totalRequiredKg) / legacyN2Kg) * 100);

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
    n2SavingsVsLegacyPct,
    vehicleRows,
    probeRows,
    probeSumCbeKg,
    probeSumAllocatedKg,
    probeReserveKg,
  };
}
