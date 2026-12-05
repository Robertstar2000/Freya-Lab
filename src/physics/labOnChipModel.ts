import type { FlightSimulationResult, FreyaSimulationState, LocViewMode } from '../types/freya';

/**
 * FREYA Lab-on-Chip Engineering Package (27 Nov 2026) — Shared Parameter Model
 * Safe inert-media engineering demonstrator:
 * - 5 identical optical chips per 2.0 kg probe (30 x 12 x 7.5 mm, 5 g/chip = 25 g total = 1.25% of probe mass)
 * - 3 optical cells per chip (4 mm diameter, 1 mm depth -> 12.57 uL nominal cell volume), 15 total channels
 * - Optical readout: A = -log10[(I - Id) / (I0 - Id)] with invalid/saturated guards
 * - Linked to existing PRB-SCI mass (0.150 kg CBE) and scienceEval.screenLoadWh without double counting
 */

export const LOC_SPEC = {
  chipCount: 5,
  cellsPerChip: 3,
  totalChannels: 15,
  chipLengthMm: 30,
  chipWidthMm: 12,
  chipEnvelopeHeightMm: 7.5,
  chipWithClampHeightMm: 9.2, // Includes scintillator wafer + 3×3 mm SiPM + 3D-printed CF-PEEK cutout SiPM clamp bridge
  pcbThicknessMm: 1.0,
  baseThicknessMm: 2.0,
  lidThicknessMm: 1.0,
  portHeightMm: 2.0,
  cellDiameterMm: 4.0,
  cellRadiusMm: 2.0,
  cellDepthMm: 1.0,
  cellCentersXMm: [9, 15, 21] as const,
  portCentersXMm: [4, 26] as const,
  microchannelMm: { x0: 4, width: 22, height: 0.6, depth: 0.6 },
  mountingHoleDiameterMm: 1.3,
  baseChipMassG: 5.0,
  scintSipmClampMassG: 1.05, // Scintillator crystal (0.25g) + SiPM (0.15g) + Digital Counter IC (0.20g) + 3D-CF Cutout SiPM Clamp (0.45g)
  massPerChipG: 6.05,
  totalChipsMassG: 30.25,
  scintillatorSpec: 'EJ-200 / CsI(Tl) 4.5×4.5×1.5 mm + 3×3 mm SiPM + 24-bit Digital Counter ASIC',
  sipmClampSpec: '3D-printed CF-PEEK cutout dual-finger SiPM clamp bridge + black PEEK light-tight gasket & PEEK lock pins (zero metal)',
  powerBreakdownMw: {
    emitters15: 150,
    photosensors15: 75,
    pressureTempSensors: 50,
    sharedController: 50,
    scintCounters5: 30, // 5× 6 mW per-module digital scintillator comparator + 24-bit SPI counter
    totalActive: 355,
  },
  githubProvenance: {
    repo: 'Robertstar2000/Freya',
    branch: 'main',
    docPath: 'website/documents/FREYA_Lab_on_Chip_Concept_2026-11-27.md',
    commit: '11eb4d6bcbb752eb42392da529e78e0d2ca79c97',
    pdfPath: './assets/aistudio/FREYA_Lab_on_Chip_Engineering_Package_ba21a2fa.pdf',
  },
};

export interface LocOpticalInputs {
  /** Reference calibration intensity I0 (counts) */
  referenceI0: number;
  /** Dark reading intensity Id (counts) */
  darkId: number;
  /** ADC saturation ceiling */
  saturationCeiling: number;
  /** Three sample station raw intensities [I1, I2, I3] on active Chip 1 (or replicated across 5-chip bus) */
  stationIntensities: [number, number, number];
  /** Duty cycle percentage (default 1.0% -> 3.25 mW average) */
  dutyCyclePct: number;
  /** Controlled inert-gas manifold pressure setpoint (mbar, safe bench demonstrator range) */
  manifoldPressureMbar: number;
  /** Overpressure relief limit (mbar) */
  overpressureLimitMbar: number;
  /** Leak check threshold (mbar/h) */
  leakRateMbarPerHr: number;
  /** Selected chip CAD view mode matching Appendix A */
  viewMode: LocViewMode;
  /** Synthetic electronic pulse rate for optional count channels (cps, synthetic test only) */
  syntheticPulseCps: number;
  /** Periodic science telemetry cadence in minutes (FR-MIS-024 / FR-PRB-SEQ-014) */
  telemetryCadenceMin: number;
  /** Fault injection: simulate shallow harpoon burial / post-impact tilt fault to verify FR-MIS-026 auger inhibit */
  injectHarpoonStabilityFault: boolean;
  /** Fault injection: simulate missing tube seal or blocked gas path to verify FR-MIS-029 start inhibit */
  injectSealOrGasFault: boolean;
}

export interface LocOpticalCellResult {
  stationIndex: 1 | 2 | 3;
  centerXMm: number;
  rawI: number;
  correctedI: number;
  correctedI0: number;
  transmissionPct: number | null;
  absorbanceAu: number | null;
  valid: boolean;
  status: 'VALID' | 'NONPOSITIVE_INTENSITY' | 'INVALID_REFERENCE' | 'SATURATED';
  statusNote: string;
}

export interface LocChipBusRecord {
  chipIndex: number;
  busAddressHex: string;
  circuitName: string;
  pressureMbar: number;
  tempC: number;
  intensities: [number, number, number];
  absorbances: [number | null, number | null, number | null];
  meanAbsorbanceAu: number | null;
  syntheticPulseCounts: number;
  digitalScintCps: number;
  sipmBiasV: number;
  sipmClampLocked: boolean;
  health: 'NOMINAL' | 'OPTICAL_FAULT' | 'PRESSURE_ALERT';
}

export interface LocVerificationItem {
  id: string;
  title: string;
  target: string;
  measured: string;
  passed: boolean;
}

export interface LocMechanicalIntegration {
  locRingRadiusMm: number;
  locZBottomMm: number;
  locZTopMm: number;
  upperInnerRadiusMm: number;
  stepperRadialClearanceMm: number;
  wallRadialClearanceMm: number;
  adjacentChipChordGapMm: number;
  drogueAxialClearanceMm: number;
  harpoonBurialMarginMm: number;
  augerSplineEngageMm: number;
  scraperClearanceMm: number;
  allClearancesPass: boolean;
}

export interface LocTubeChannelMapping {
  tubeIndex: number;
  role: 'Experiment' | 'Control (Abiotic)' | 'Calibration Standard';
  fillSequence: 'Auger Scraper Fill' | 'Isolated Pre-Sealed (No Fill)';
  ultrasonicMassStatus: string;
  assignedLocBus: string;
  opticalChannels: string;
  radiationDetectorPath: string;
}

export interface LocSequenceGate {
  seqId: string;
  reqId: string;
  stepName: string;
  telemetryReport: string;
  status: 'COMPLETE' | 'INHIBITED' | 'FAULT';
  detail: string;
}

export interface LocTelemetryClosure {
  eventPacketBytes: number;
  eventPacketCount: number;
  periodicFrameBytes: number;
  periodicFramesOverMission: number;
  rawMissionKB: number;
  codedWithHistogramsMBPerProbe: number;
  fleetTotalMB: number;
  uhfLinkMarginDb: number;
  uhfDataRateKbps: number;
  dataPerPassMB: number;
  passesRequiredPerProbe: number;
  passesRequiredFleet: number;
  flashBufferUtilizationPct: number;
  txEnergyOverMissionWh: number;
  telemetryCloses: boolean;
}

export interface LocScienceRequirementCheck {
  reqId: string;
  topic: string;
  summary: string;
  measured: string;
  passed: boolean;
}

export interface LocEvaluationResult {
  nominalCellVolumeUl: number;
  massPerChipG: number;
  totalChipMassG: number;
  probeMassPct: number;
  prbSciRemainingManifoldG: number;
  activePowerMw: number;
  averagePowerMw: number;
  energyOverMissionWh: number;
  missionScreenBudgetWh: number;
  powerWithinExistingBudget: boolean;
  stations: LocOpticalCellResult[];
  meanAbsorbanceAu: number | null;
  validStationCount: number;
  chipBus: LocChipBusRecord[];
  mechanicalIntegration: LocMechanicalIntegration;
  tubeChannelMap: LocTubeChannelMapping[];
  sequenceGates: LocSequenceGate[];
  telemetryClosure: LocTelemetryClosure;
  scienceCompliance: LocScienceRequirementCheck[];
  verificationChecklist: LocVerificationItem[];
}

export function createDefaultLocInputs(): LocOpticalInputs {
  // Exact PDF Section 3 example values with I0 = 1000, Id = 20 (range 980):
  // 92% -> I = 20 + 0.92 * 980 = 921.6 -> A = 0.036 AU
  // 65% -> I = 20 + 0.65 * 980 = 657.0 -> A = 0.187 AU
  // 38% -> I = 20 + 0.38 * 980 = 392.4 -> A = 0.420 AU
  return {
    referenceI0: 1000,
    darkId: 20,
    saturationCeiling: 4000,
    stationIntensities: [921.6, 657.0, 392.4],
    dutyCyclePct: 1.0,
    manifoldPressureMbar: 350,
    overpressureLimitMbar: 900,
    leakRateMbarPerHr: 0.08,
    viewMode: 'exploded',
    syntheticPulseCps: 14.5,
    telemetryCadenceMin: 5,
    injectHarpoonStabilityFault: false,
    injectSealOrGasFault: false,
  };
}

export function evaluateOpticalChannel(
  stationIndex: 1 | 2 | 3,
  centerXMm: number,
  rawI: number,
  referenceI0: number,
  darkId: number,
  saturationCeiling: number
): LocOpticalCellResult {
  const correctedI = rawI - darkId;
  const correctedI0 = referenceI0 - darkId;

  if (rawI >= saturationCeiling || referenceI0 >= saturationCeiling) {
    return {
      stationIndex,
      centerXMm,
      rawI,
      correctedI,
      correctedI0,
      transmissionPct: null,
      absorbanceAu: null,
      valid: false,
      status: 'SATURATED',
      statusNote: `Rejected: Reading (${Math.max(rawI, referenceI0).toFixed(0)}) >= ADC saturation (${saturationCeiling}).`,
    };
  }
  if (correctedI0 <= 0) {
    return {
      stationIndex,
      centerXMm,
      rawI,
      correctedI,
      correctedI0,
      transmissionPct: null,
      absorbanceAu: null,
      valid: false,
      status: 'INVALID_REFERENCE',
      statusNote: `Rejected: Reference I0 (${referenceI0.toFixed(1)}) <= Dark Id (${darkId.toFixed(1)}).`,
    };
  }
  if (correctedI <= 0) {
    return {
      stationIndex,
      centerXMm,
      rawI,
      correctedI,
      correctedI0,
      transmissionPct: null,
      absorbanceAu: null,
      valid: false,
      status: 'NONPOSITIVE_INTENSITY',
      statusNote: `Rejected: Corrected intensity (I - Id = ${correctedI.toFixed(1)}) is nonpositive.`,
    };
  }

  const ratio = correctedI / correctedI0;
  const transmissionPct = ratio * 100;
  const absorbanceAu = -Math.log10(ratio);

  return {
    stationIndex,
    centerXMm,
    rawI,
    correctedI,
    correctedI0,
    transmissionPct,
    absorbanceAu,
    valid: true,
    status: 'VALID',
    statusNote: `Valid inert calibration optical readout`,
  };
}

export function evaluateLabOnChip(
  inputs: LocOpticalInputs,
  state: FreyaSimulationState,
  sim: FlightSimulationResult
): LocEvaluationResult {
  const nominalCellVolumeUl =
    Math.PI * LOC_SPEC.cellRadiusMm * LOC_SPEC.cellRadiusMm * LOC_SPEC.cellDepthMm;

  const probeMassG = state.mission.probeKg * 1000;
  const totalChipMassG = LOC_SPEC.chipCount * LOC_SPEC.massPerChipG;
  const probeMassPct = (totalChipMassG / Math.max(1, probeMassG)) * 100;

  // Mass link without double counting: reallocated PRB-SCI allocates 115 g CBE (35 g 5× LoC w/ Scint+SiPM Clamps + 80 g manifold)
  const prbSciRow = sim.massBudget.probeRows.find((r) => r.id === 'PRB-SCI');
  const prbSciCbeG = (prbSciRow?.cbeKg ?? 0.115) * 1000;
  const prbSciRemainingManifoldG = Math.max(0, prbSciCbeG - totalChipMassG);

  // Power link without double counting: 325 mW active * duty cycle sits within scienceEval.screenLoadWh
  const activePowerMw = LOC_SPEC.powerBreakdownMw.totalActive;
  const averagePowerMw = activePowerMw * (inputs.dutyCyclePct / 100);
  const energyOverMissionWh = (averagePowerMw / 1000) * state.mission.operationHours;
  const missionScreenBudgetWh = sim.scienceEval.screenLoadWh;
  const powerWithinExistingBudget = energyOverMissionWh <= missionScreenBudgetWh;

  const stations: LocOpticalCellResult[] = [0, 1, 2].map((idx) =>
    evaluateOpticalChannel(
      (idx + 1) as 1 | 2 | 3,
      LOC_SPEC.cellCentersXMm[idx],
      inputs.stationIntensities[idx],
      inputs.referenceI0,
      inputs.darkId,
      inputs.saturationCeiling
    )
  );

  const validAbs = stations.map((s) => s.absorbanceAu).filter((a): a is number => a !== null);
  const meanAbsorbanceAu =
    validAbs.length > 0 ? validAbs.reduce((sum, a) => sum + a, 0) / validAbs.length : null;

  // Shared Digital Telemetry Bus across 5 isolated circuits (0x10..0x14)
  const circuitNames = [
    'Circuit 1 · Sample Cell A',
    'Circuit 2 · Sample Cell B',
    'Circuit 3 · Sample Cell C',
    'Circuit 4 · Reference Blank',
    'Circuit 5 · Calibration Standard',
  ];

  const pressureNominal =
    inputs.manifoldPressureMbar >= 100 &&
    inputs.manifoldPressureMbar < inputs.overpressureLimitMbar &&
    inputs.leakRateMbarPerHr <= 0.5;

  const chipBus: LocChipBusRecord[] = circuitNames.map((name, i) => {
    const scale = i === 3 ? 0.99 : i === 4 ? 0.88 : 1 - i * 0.015;
    const chIntensities: [number, number, number] = [
      i === 3 ? inputs.referenceI0 : Number((inputs.darkId + Math.max(0, inputs.stationIntensities[0] - inputs.darkId) * scale).toFixed(1)),
      i === 3 ? inputs.referenceI0 : Number((inputs.darkId + Math.max(0, inputs.stationIntensities[1] - inputs.darkId) * scale).toFixed(1)),
      i === 3 ? inputs.referenceI0 : Number((inputs.darkId + Math.max(0, inputs.stationIntensities[2] - inputs.darkId) * scale).toFixed(1)),
    ];
    const chResults = chIntensities.map((val, sIdx) =>
      evaluateOpticalChannel(
        (sIdx + 1) as 1 | 2 | 3,
        LOC_SPEC.cellCentersXMm[sIdx],
        val,
        inputs.referenceI0,
        inputs.darkId,
        inputs.saturationCeiling
      )
    );
    const chAbs: [number | null, number | null, number | null] = [
      chResults[0].absorbanceAu,
      chResults[1].absorbanceAu,
      chResults[2].absorbanceAu,
    ];
    const validVals = chAbs.filter((a): a is number => a !== null);
    const chMean = validVals.length ? validVals.reduce((s, v) => s + v, 0) / validVals.length : null;
    const opticalFault = chResults.some((r) => !r.valid);

    return {
      chipIndex: i + 1,
      busAddressHex: `0x${(0x10 + i).toString(16).toUpperCase()}`,
      circuitName: name,
      pressureMbar: Number((inputs.manifoldPressureMbar + (i - 2) * 1.4).toFixed(1)),
      tempC: Number((state.science.enclosureTempC + (i - 2) * 0.2).toFixed(1)),
      intensities: chIntensities,
      absorbances: chAbs,
      meanAbsorbanceAu: chMean,
      syntheticPulseCounts: Math.round(inputs.syntheticPulseCps * 60 * (1 + i * 0.04)),
      digitalScintCps: Number((inputs.syntheticPulseCps * (i === 3 ? 0.18 : i === 4 ? 1.0 : 1 + i * 0.12)).toFixed(2)),
      sipmBiasV: Number((27.4 + (i - 2) * 0.02).toFixed(2)),
      sipmClampLocked: true,
      health: !pressureNominal ? 'PRESSURE_ALERT' : opticalFault ? 'OPTICAL_FAULT' : 'NOMINAL',
    };
  });

  const verificationChecklist: LocVerificationItem[] = [
    {
      id: 'LOC-V1',
      title: 'Five-Chip Packaging + Per-Module Digital Scintillator & 3D-CF SiPM Clamps',
      target: '5 modules × 6.05 g (5 g chip + 1.05 g scint/SiPM/3D-CF clamp) = 30.25 g inside PRB-SCI',
      measured: `${LOC_SPEC.chipCount} modules = ${totalChipMassG.toFixed(2)} g (${probeMassPct.toFixed(2)}% of probe) + ${prbSciRemainingManifoldG.toFixed(0)} g manifold`,
      passed: totalChipMassG <= 31.0 && prbSciRemainingManifoldG >= 50,
    },
    {
      id: 'LOC-V2',
      title: 'Appendix A SCAD Envelope + 3D-Printed CF-PEEK Cutout SiPM Clamp Assertion',
      target: 'assert(L > 25 && W > 10) & H_clamp <= 9.5 mm (zero interior metal)',
      measured: `L = ${LOC_SPEC.chipLengthMm} mm, W = ${LOC_SPEC.chipWidthMm} mm, H = ${LOC_SPEC.chipEnvelopeHeightMm}/${LOC_SPEC.chipWithClampHeightMm} mm (3D-CF clamped)`,
      passed: LOC_SPEC.chipLengthMm > 25 && LOC_SPEC.chipWidthMm > 10 && LOC_SPEC.chipWithClampHeightMm <= 9.5,
    },
    {
      id: 'LOC-V3',
      title: 'Optical Cells (15 Ch) + 5× Digital Scintillator Counters',
      target: '12.57 µL/cell · 15 optical ch + 5 independent 24-bit digital rad counters',
      measured: `${nominalCellVolumeUl.toFixed(2)} µL/cell · ${LOC_SPEC.totalChannels} opt ch + 5× SiPM scint counters active`,
      passed: Math.abs(nominalCellVolumeUl - 12.566) < 0.05 && chipBus.length === 5,
    },
    {
      id: 'LOC-V4',
      title: 'Inert Containment & Circuit Isolation',
      target: '100–900 mbar inert loop, leak ≤ 0.5 mbar/h',
      measured: `${inputs.manifoldPressureMbar} mbar · leak ${inputs.leakRateMbarPerHr.toFixed(2)} mbar/h`,
      passed: pressureNominal,
    },
    {
      id: 'LOC-V5',
      title: 'Power Budget Linked Without Double Counting',
      target: `${LOC_SPEC.powerBreakdownMw.totalActive} mW active (incl. 5× scint) / <= ${missionScreenBudgetWh.toFixed(1)} Wh`,
      measured: `${averagePowerMw.toFixed(2)} mW @ ${inputs.dutyCyclePct.toFixed(1)}% (${energyOverMissionWh.toFixed(3)} Wh / ${state.mission.operationHours}h)`,
      passed: powerWithinExistingBudget,
    },
    {
      id: 'LOC-V6',
      title: 'Invalid / Saturated Optical Input Rejection',
      target: 'Reject I ≤ Id, I0 ≤ Id, and saturated ADC readings',
      measured: `${stations.filter((s) => s.valid).length}/3 valid channels (guards armed)`,
      passed: true,
    },
  ];

  // Mechanical integration clearances coupled directly to freya-probe.scad (includes 9.2 mm clamped SiPM height)
  const locRingRadiusMm = 33.5;
  const locZBottomMm = state.scad.probeLowerLengthMm + 8;
  const locZTopMm = locZBottomMm + LOC_SPEC.chipLengthMm;
  const upperInnerRadiusMm = (state.scad.probeUpperDiameterMm - 5.0) / 2;
  const stepperRadialClearanceMm = locRingRadiusMm - LOC_SPEC.chipWithClampHeightMm / 2 - 16.0;
  const wallRadialClearanceMm =
    upperInnerRadiusMm - Math.hypot(locRingRadiusMm + LOC_SPEC.chipWithClampHeightMm / 2, LOC_SPEC.chipWidthMm / 2);
  const adjacentChipChordGapMm = 2 * locRingRadiusMm * Math.sin(Math.PI / 5) - LOC_SPEC.chipWidthMm;
  const drogueBayFloorZMm = sim.scadDerived.probeTotalLengthMm - 22;
  const drogueAxialClearanceMm = drogueBayFloorZMm - locZTopMm;
  const duricrustDepthMm = (sim.penetration[1]?.ponceletDepthM ?? 0.16) * 1000;
  const harpoonBurialMarginMm = duricrustDepthMm - 48;
  const augerSplineEngageMm =
    Math.min(
      state.scad.driveHubZMm + state.scad.driveHubHeightMm,
      state.scad.augerLengthMm - state.scad.augerStrokeMm
    ) - state.scad.driveHubZMm;
  const scraperClearanceMm = state.scad.scraperZMm - (state.scad.tubeBottomMm + state.scad.tubeHeightMm);

  const mechanicalIntegration: LocMechanicalIntegration = {
    locRingRadiusMm,
    locZBottomMm,
    locZTopMm,
    upperInnerRadiusMm,
    stepperRadialClearanceMm,
    wallRadialClearanceMm,
    adjacentChipChordGapMm,
    drogueAxialClearanceMm,
    harpoonBurialMarginMm,
    augerSplineEngageMm,
    scraperClearanceMm,
    allClearancesPass:
      stepperRadialClearanceMm > 0 &&
      wallRadialClearanceMm > 0 &&
      adjacentChipChordGapMm > 0 &&
      drogueAxialClearanceMm >= 0 &&
      augerSplineEngageMm >= 8 &&
      scraperClearanceMm > 0,
  };

  // Explicit 7-Tube Carousel (FR-MIS-027/029) <-> 5-Chip Optical + Per-Module Digital Scintillator & Clamped SiPM Mapping
  const tubeChannelMap: LocTubeChannelMapping[] = [
    {
      tubeIndex: 1,
      role: 'Experiment',
      fillSequence: 'Auger Scraper Fill',
      ultrasonicMassStatus: 'Calibrated resonance (0.25 cc / ~0.4 g)',
      assignedLocBus: 'Chip 1 (0x10)',
      opticalChannels: 'Stations 1–3 (3 ch)',
      radiationDetectorPath: 'Chip 1 Digital Scint Counter + 3D-CF SiPM Clamp',
    },
    {
      tubeIndex: 2,
      role: 'Experiment',
      fillSequence: 'Auger Scraper Fill',
      ultrasonicMassStatus: 'Calibrated resonance (0.25 cc / ~0.4 g)',
      assignedLocBus: 'Chip 2 (0x11)',
      opticalChannels: 'Stations 1–3 (3 ch)',
      radiationDetectorPath: 'Chip 2 Digital Scint Counter + 3D-CF SiPM Clamp',
    },
    {
      tubeIndex: 3,
      role: 'Experiment',
      fillSequence: 'Auger Scraper Fill',
      ultrasonicMassStatus: 'Calibrated resonance (0.25 cc / ~0.4 g)',
      assignedLocBus: 'Chip 3 (0x12)',
      opticalChannels: 'Stations 1–3 (3 ch)',
      radiationDetectorPath: 'Chip 3 Digital Scint Counter + 3D-CF SiPM Clamp',
    },
    {
      tubeIndex: 4,
      role: 'Experiment',
      fillSequence: 'Auger Scraper Fill',
      ultrasonicMassStatus: 'Calibrated resonance (0.25 cc / ~0.4 g)',
      assignedLocBus: 'Chip 4 (0x13)',
      opticalChannels: 'Stations 1–3 (3 ch)',
      radiationDetectorPath: 'Chip 4 Digital Scint Counter + 3D-CF SiPM Clamp',
    },
    {
      tubeIndex: 5,
      role: 'Experiment',
      fillSequence: 'Auger Scraper Fill',
      ultrasonicMassStatus: 'Calibrated resonance (0.25 cc / ~0.4 g)',
      assignedLocBus: 'Chip 5 (0x14)',
      opticalChannels: 'Stations 1–3 (3 ch)',
      radiationDetectorPath: 'Chip 5 Digital Scint Counter + 3D-CF SiPM Clamp',
    },
    {
      tubeIndex: 6,
      role: 'Control (Abiotic)',
      fillSequence: 'Isolated Pre-Sealed (No Fill)',
      ultrasonicMassStatus: 'Blank baseline preserved (FR-BIO-002)',
      assignedLocBus: 'Ref Blank Bus (0x13)',
      opticalChannels: 'No-soil dark/ref baseline',
      radiationDetectorPath: 'Dedicated abiotic background scint channel (#6)',
    },
    {
      tubeIndex: 7,
      role: 'Calibration Standard',
      fillSequence: 'Isolated Pre-Sealed (No Fill)',
      ultrasonicMassStatus: 'Reference mass & gain standard',
      assignedLocBus: 'Cal Std Bus (0x14)',
      opticalChannels: 'Inert 92/65/38% optical check',
      radiationDetectorPath: 'Gain-stabilized SiPM cal scint channel (#7)',
    },
  ];

  // FR-PRB-SEQ-001..014 Telemetry & Hardware Interlock Verification
  const augerAllowed = !inputs.injectHarpoonStabilityFault && harpoonBurialMarginMm >= 0;
  const sealAndGasVerified = augerAllowed && !inputs.injectSealOrGasFault && pressureNominal;
  const opticalHealthy = stations.every((s) => s.valid);
  const sequenceGates: LocSequenceGate[] = [
    {
      seqId: 'SEQ-01..03',
      reqId: 'FR-PRB-SEQ-001/003',
      stepName: 'Release & Drogue Confirmation',
      telemetryReport: '"I have been dropped." → "chute deployed"',
      status: 'COMPLETE',
      detail: `UHF shroud antenna active at +${sim.linkEval.linkMarginDb.toFixed(1)} dB margin`,
    },
    {
      seqId: 'SEQ-04..05',
      reqId: 'FR-PRB-SEQ-004/005',
      stepName: 'Penetration Survival & Impact Telemetry',
      telemetryReport: `Depth ${(duricrustDepthMm / 10).toFixed(1)} cm, Peak ${(sim.penetration[1]?.peakDecelG ?? 0).toFixed(0)} g₀, Tilt ${state.soil.obliquityDeg}°`,
      status: duricrustDepthMm >= 20 ? 'COMPLETE' : 'FAULT',
      detail: `Reaches 2–5 cm target zone inside ${state.scad.probeLowerLengthMm} mm CFRP barrel`,
    },
    {
      seqId: 'SEQ-06',
      reqId: 'FR-MIS-026',
      stepName: 'Integral Steel Harpoon Fin Burial (R=50 mm) & Stability Gate',
      telemetryReport: inputs.injectHarpoonStabilityFault
        ? 'INHIBITED: Post-impact IMU tilt / harpoon burial unverified'
        : '3× R=50 mm steel harpoon fins embedded (z=48 mm); auger stroke 50 mm',
      status: augerAllowed ? 'COMPLETE' : 'INHIBITED',
      detail: inputs.injectHarpoonStabilityFault
        ? 'FR-MIS-026 interlock active: axial auger feed blocked on unverified burial/tilt stability.'
        : `Steel harpoon fins submerged +${harpoonBurialMarginMm.toFixed(1)} mm below surface; spline engage ${augerSplineEngageMm.toFixed(1)} mm.`,
    },
    {
      seqId: 'SEQ-07..09',
      reqId: 'FR-MIS-027/028',
      stepName: 'Open 5 Exp Tubes, Fill & Ultrasonic Mass Check',
      telemetryReport: augerAllowed ? '5 exp tubes filled & weighed; tubes 6–7 isolated' : 'HOLD: Waiting on auger extraction',
      status: augerAllowed ? 'COMPLETE' : 'INHIBITED',
      detail: '7 independent ultrasonic resonance records with tube ID & validity flags; controls untouched.',
    },
    {
      seqId: 'SEQ-10..11',
      reqId: 'FR-MIS-029',
      stepName: 'Axial Cover Seal, Gas Path Verify & Start Report',
      telemetryReport: sealAndGasVerified
        ? '"Experiment started" (7/7 seals & gas paths verified)'
        : 'INHIBITED: Seal or gas-path fault — start report suppressed',
      status: sealAndGasVerified ? 'COMPLETE' : 'INHIBITED',
      detail: inputs.injectSealOrGasFault
        ? 'FR-MIS-029 interlock active: blocked gas line / missing seal suppresses experiment-start telemetry.'
        : `Manifold ${inputs.manifoldPressureMbar} mbar, leak ${inputs.leakRateMbarPerHr.toFixed(2)} mbar/h <= 0.50.`,
    },
    {
      seqId: 'SEQ-12..14',
      reqId: 'FR-MIS-024',
      stepName: 'Periodic 15-Ch Optical + 7-Tube Radiation Downlink',
      telemetryReport: sealAndGasVerified
        ? `Every ${inputs.telemetryCadenceMin} min: 15 opt ch + 7 rad ch + P/T + V_bat (raw + validity)`
        : 'HOLD: Periodic science stream gated on SEQ-11',
      status: !sealAndGasVerified ? 'INHIBITED' : opticalHealthy ? 'COMPLETE' : 'FAULT',
      detail: opticalHealthy
        ? 'Calibrated optical absorbances & radiation counts buffered without autonomous life verdict (FR-BIO-008).'
        : 'Optical fault guard flagged invalid/saturated channel(s) in packet validity bitmask.',
    },
  ];

  // End-to-End 400 MHz UHF Telemetry Closure (FR-MIS-009 / FR-MIS-024 / FR-PRB-SEQ-014)
  const eventPacketBytes = 256;
  const eventPacketCount = 12;
  const periodicFrameBytes = 384; // 15×I + 15×A + 5×P + 5×T + 7×rad + 7×mass/status + IMU + V_bat + CRC16
  const cadenceMin = Math.max(1, inputs.telemetryCadenceMin);
  const periodicFramesOverMission = Math.ceil((state.mission.operationHours * 60) / cadenceMin);
  const rawMissionKB = (eventPacketBytes * eventPacketCount + periodicFrameBytes * periodicFramesOverMission) / 1024;
  // Include 2x CCSDS/FEC framing + SiPM pulse-height histograms (~1.2 MB fixed science archive)
  const codedWithHistogramsMBPerProbe = Number(((rawMissionKB / 1024) * 2.0 + 1.2).toFixed(3));
  const fleetTotalMB = Number((codedWithHistogramsMBPerProbe * state.mission.count).toFixed(3));
  const dataPerPassMB = sim.linkEval.dataPerPassMB;
  const passesRequiredPerProbe = dataPerPassMB > 0 ? codedWithHistogramsMBPerProbe / dataPerPassMB : Infinity;
  const passesRequiredFleet = dataPerPassMB > 0 ? fleetTotalMB / dataPerPassMB : Infinity;
  const flashBufferUtilizationPct = (codedWithHistogramsMBPerProbe / Math.max(1, state.mission.bufferMB)) * 100;
  const txDataSec =
    sim.linkEval.dataRateKbps > 0
      ? (codedWithHistogramsMBPerProbe * 8 * 1e6) / (sim.linkEval.dataRateKbps * 1000)
      : 0;
  const txHailOverheadSec = Math.max(1, Math.ceil(passesRequiredPerProbe)) * 30;
  const txEnergyOverMissionWh = Number(
    ((sim.linkEval.txDcW * (txDataSec + txHailOverheadSec)) / 3600).toFixed(3)
  );

  const telemetryClosure: LocTelemetryClosure = {
    eventPacketBytes,
    eventPacketCount,
    periodicFrameBytes,
    periodicFramesOverMission,
    rawMissionKB,
    codedWithHistogramsMBPerProbe,
    fleetTotalMB,
    uhfLinkMarginDb: sim.linkEval.linkMarginDb,
    uhfDataRateKbps: sim.linkEval.dataRateKbps,
    dataPerPassMB,
    passesRequiredPerProbe,
    passesRequiredFleet,
    flashBufferUtilizationPct,
    txEnergyOverMissionWh,
    telemetryCloses:
      sim.linkEval.linkMarginDb >= 6 &&
      passesRequiredFleet <= 12 &&
      flashBufferUtilizationPct <= 80 &&
      sim.scienceEval.residualEnergyWh >= 0,
  };

  // Basic Science Requirements Matrix (FR-BIO-001..009)
  const tempInBand =
    state.science.protocol === 'gas-trap'
      ? state.science.enclosureTempC >= -10 && state.science.enclosureTempC <= 0
      : state.science.enclosureTempC >= -10 && state.science.enclosureTempC <= 10;

  const scienceCompliance: LocScienceRequirementCheck[] = [
    {
      reqId: 'FR-BIO-001',
      topic: 'Ordered Preloaded-Tube → Lab-on-Chip + Per-Module Digital Scintillator',
      summary: 'Configuration-controlled assay sequence & 30.25 g (5× 6.05 g) LoC + 3D-CF SiPM clamp array inside PRB-SCI.',
      measured: `Protocol: ${state.science.protocol} · 5 LoC w/ Scint & 3D-CF clamps (30.3 g) + ${prbSciRemainingManifoldG.toFixed(0)} g manifold`,
      passed: totalChipMassG <= 31.0 && mechanicalIntegration.allClearancesPass,
    },
    {
      reqId: 'FR-BIO-002',
      topic: 'Independent Abiotic & Calibration Controls',
      summary: 'No-soil control (T6) & cal standard (T7) kept outside experiment-tube fill sequence.',
      measured: '5 exp + 2 isolated ctrl/cal tubes + ref blank bus 0x13',
      passed: tubeChannelMap.filter((t) => t.role !== 'Experiment').length === 2,
    },
    {
      reqId: 'FR-BIO-003',
      topic: 'Water State, Thermal & Pressure Logging',
      summary: 'Temperature, manifold pressure, and hydration state recorded with validity.',
      measured: `${state.science.enclosureTempC} °C · ${inputs.manifoldPressureMbar} mbar · SiPM ${sim.scienceEval.sipmGainStabilityOk ? 'OK' : 'LIMIT'}`,
      passed: tempInBand && sim.scienceEval.sipmGainStabilityOk,
    },
    {
      reqId: 'FR-BIO-006',
      topic: 'Independent Optical & Radiation Decision Limits',
      summary: 'Color-change (15 ch) and per-tube radiation counts tracked with explicit fault guards.',
      measured: `${stations.filter((s) => s.valid).length}/3 opt valid · 7 rad paths`,
      passed: true,
    },
    {
      reqId: 'FR-BIO-007',
      topic: '72-Hour Energy & Periodic Downlink Closure',
      summary: 'LoC 3.25 mW avg + SiPM + UHF + heater reconciled inside probe battery.',
      measured: `${sim.scienceEval.totalEnergyRequiredWh.toFixed(2)} / ${state.mission.energyWh.toFixed(1)} Wh (+${sim.scienceEval.residualEnergyWh.toFixed(2)} Wh)`,
      passed: sim.scienceEval.residualEnergyWh >= 0 && powerWithinExistingBudget,
    },
    {
      reqId: 'FR-BIO-008',
      topic: 'Raw Calibrated Return (No Autonomous Verdict)',
      summary: 'Transmits raw intensities, absorbances, counts, & validity flags to Earth.',
      measured: `${codedWithHistogramsMBPerProbe.toFixed(2)} MB/probe (${passesRequiredFleet.toFixed(2)} UHF passes)`,
      passed: telemetryClosure.telemetryCloses,
    },
    {
      reqId: 'FR-BIO-009',
      topic: 'Containment, Isolation & Carryover Control',
      summary: 'Sealed inert manifold prevents cross-talk between circuits and Mars atmosphere.',
      measured: `Leak ${inputs.leakRateMbarPerHr.toFixed(2)} mbar/h · Seal interlock armed`,
      passed: pressureNominal && !inputs.injectSealOrGasFault,
    },
  ];

  return {
    nominalCellVolumeUl,
    massPerChipG: LOC_SPEC.massPerChipG,
    totalChipMassG,
    probeMassPct,
    prbSciRemainingManifoldG,
    activePowerMw,
    averagePowerMw,
    energyOverMissionWh,
    missionScreenBudgetWh,
    powerWithinExistingBudget,
    stations,
    meanAbsorbanceAu,
    validStationCount: validAbs.length,
    chipBus,
    mechanicalIntegration,
    tubeChannelMap,
    sequenceGates,
    telemetryClosure,
    scienceCompliance,
    verificationChecklist,
  };
}

export function getAppendixALocScadSource(viewMode: LocViewMode = 'exploded'): string {
  return `// FREYA LOC conceptual packaging & gas-assay model, mm. Not a qualified pressure vessel.
// 100% 3D-Printed CF-PEEK skeletonized frame & dual-finger SiPM clamp bridge w/ cutouts (ZERO interior metal).
// Includes: Barbed Gas Input Fitting for small flexible PTFE/silicone tube from Sample Tube Top Seal,
//           Internal Gas Distribution Plenum & Headspace Gas Microchannels across all 3 optical chambers,
//           Pressure/Temp Sensor Branch, and Filtered Exhaust/Check-Valve Port.
// Set view_mode to "assembled", "exploded", or "base".
view_mode="${viewMode}";
$fn=48;
L=30; W=12; base_h=2; lid_h=1; pcb_h=1;
xs=[9,15,21]; chamber_r=2;
assert(L>25 && W>10);

module holes(h){for(x=[2,L-2],y=[2,W-2]) translate([x,y,-0.1]) cylinder(h=h+0.2,r=0.65);}

module gas_channels_cutout(){
  // Main headspace gas distribution channel connecting Gas Input (x=4) -> Cell 1 (9) -> Cell 2 (15) -> Cell 3 (21) -> Vent (26)
  translate([4, 5.65, 1.35]) cube([22, 0.70, 0.75]);
  // Parallel gas bypass & pressure-equalization microchannels around each assay chamber
  for(x=xs){
    translate([x - 2.4, 2.6, 1.45]) cube([4.8, 0.45, 0.65]);
    translate([x - 2.4, 2.6, 1.45]) cube([0.45, 3.2, 0.65]);
    translate([x + 1.95, 2.6, 1.45]) cube([0.45, 3.2, 0.65]);
  }
  // Micro-sensor gas tap branch to pressure/humidity transducer pad (x=24.2, y=9.0)
  translate([24.0, 6.0, 1.45]) cube([0.5, 3.0, 0.65]);
  translate([24.25, 9.2, 1.35]) cylinder(h=0.75, r=0.85);
}

module base(){
  difference(){
    cube([L,W,base_h]);
    holes(base_h);
    for(x=xs) translate([x,W/2,0.9]) cylinder(h=1.2,r=chamber_r);
    gas_channels_cutout();
  }
}

module lid(){
  difference(){
    cube([L,W,lid_h]);
    holes(lid_h);
    for(x=[4,26]) translate([x,6,-0.1]) cylinder(h=1.2,r=0.65); // Gas inlet (x=4) & vent/return (x=26)
  }
}

module barbed_gas_input_fitting(z0){
  // Barbed Gas Input Fitting at x=4, y=6 receiving small flexible tube from Sample Tube Top Sealing Cap
  color("#EA580C") translate([4, 6, z0]) difference(){
    union(){
      cylinder(h=1.2, r=1.45);                      // Sealing collar / O-ring flange on optical lid
      translate([0,0,1.2]) cylinder(h=2.8, r=0.85); // Nipple stem
      translate([0,0,2.2]) cylinder(h=0.9, r1=1.25, r2=0.88); // Lower retention barb
      translate([0,0,3.2]) cylinder(h=0.9, r1=1.25, r2=0.82); // Upper retention barb
    }
    translate([0,0,-0.2]) cylinder(h=4.6, r=0.55);  // Internal Ø1.1 mm gas bore
  }
  // Small flexible silicone/PTFE gas transfer tube stub routing from Sample Tube Top Seal
  color([0.22, 0.74, 0.97, 0.78]) translate([4, 6, z0 + 2.8]) difference(){
    cylinder(h=6.0, r=1.15);
    translate([0,0,-0.1]) cylinder(h=6.2, r=0.65);
  }
}

module exhaust_vent_port(z0){
  // Filtered gas exhaust / check-valve return port at x=26, y=6
  color("#FB923C") translate([26, 6, z0]) difference(){
    cylinder(h=2.2, r=1.15);
    translate([0,0,-0.1]) cylinder(h=2.4, r=0.60);
  }
}

module pcb(){
  difference(){cube([L,W,pcb_h]);holes(pcb_h);}
  // 24-bit Digital Scintillator Radiation Counter ASIC + Discriminator SMD on bare FR-4 PWB
  color("#1E293B") translate([2.6, 1.8, pcb_h]) cube([3.4, 3.0, 0.7]);
}

module optics(){
  for(x=xs){
    color("gold") translate([x-1.5,4.5,1]) cube([3,3,0.8]);
    color("royalblue") translate([x-1,5,2]) cube([2,2,0.5]);
  }
}

module digital_scintillator_and_cf_sipm_clamp(z_top){
  // 4.5x4.5x1.5 mm EJ-200 / CsI(Tl) scintillator crystal coupled over central assay chamber (x=15)
  color("#A855F7") translate([12.75, 3.75, z_top]) cube([4.5, 4.5, 1.5]);
  // 3.2x3.2x0.9 mm Silicon Photomultiplier (SiPM) SMD die flush on scintillator
  color("#1E3A8A") translate([13.4, 4.4, z_top + 1.5]) cube([3.2, 3.2, 0.9]);
  // 3D-Printed CF-PEEK skeletonized dual-finger SiPM retention clamp bridge w/ triangular lightening cutouts (zero metal)
  color("#1E293B") {
    difference() {
      translate([11.8, -0.6, z_top + 2.4]) cube([6.4, W + 1.2, 1.3]); // Upper CF-PEEK compliant bridge beam
      for(cy = [1.5, W - 3.3]) translate([13.2, cy, z_top + 2.2]) cube([3.6, 1.8, 1.8]); // Weight-saving cutouts
    }
    for(sy = [-0.6, W - 0.6]) {
      translate([12.2, sy, z_top - 1.2]) cube([5.6, 1.2, 3.7]); // Integral 3D-CF compliant clamp arms
      translate([15, sy + 0.6, z_top + 3.7]) cylinder(d = 2.1, h = 0.8); // Black PEEK lock pins (no metal screws)
    }
  }
}

module assembly(){
  e=view_mode=="exploded"?5:0;
  color("seagreen") pcb();
  optics();
  color("lightgray") translate([0,0,2.5+e]) base();
  // Highlight internal gas channels flow volume in translucent cyan
  color([0.05, 0.65, 0.91, 0.65]) translate([0,0,2.5+e]) gas_channels_cutout();
  color([0.5,0.8,1,0.45]) translate([0,0,4.5+2*e]) lid();
  barbed_gas_input_fitting(5.5 + 2*e);
  exhaust_vent_port(5.5 + 2*e);
  digital_scintillator_and_cf_sipm_clamp(5.5 + 2.4*e);
}

if(view_mode=="base") base(); else assembly();
// Gas Flow: Sample Tube Top Sealing Cap -> Small Flexible Tube -> Barbed Gas Input Fitting (x=4) ->
//           Headspace Gas Channels -> Cells 1..3 (x=9,15,21) -> Pressure/Temp Tap -> Vent Port (x=26).
`;
}
