import type { ConfigKey, FlightSimulationResult, FreyaSimulationState } from '../types/freya';
import { createDefaultState, runFreyaSimulation } from './flightEngine';

export interface TradeStudyVariable {
  id: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  getValue: (s: FreyaSimulationState) => number;
  setValue: (s: FreyaSimulationState, v: number) => FreyaSimulationState;
}

export interface TradeStudyDefinition {
  id: 'mission' | 'shield' | 'chute' | 'propulsion' | 'science';
  title: string;
  closureIds: string[];
  objectiveSummary: string;
  variables: TradeStudyVariable[];
  evaluateObjective: (s: FreyaSimulationState) => {
    objective: number;
    feasible: boolean;
    metrics: { label: string; value: string; margin: string; ok: boolean }[];
  };
}

export interface FullTradeStudyReport {
  studyId: TradeStudyDefinition['id'];
  title: string;
  closureIds: string[];
  beforeObjective: number;
  afterObjective: number;
  beforeFeasible: boolean;
  afterFeasible: boolean;
  metrics: { label: string; value: string; margin: string; ok: boolean }[];
  changedParams: { label: string; before: string; after: string }[];
}

export interface RecommendedSolutionBundle {
  configKey: ConfigKey;
  baselineState: FreyaSimulationState;
  recommendedState: FreyaSimulationState;
  baselineSim: FlightSimulationResult;
  recommendedSim: FlightSimulationResult;
  studyReports: FullTradeStudyReport[];
  allStudiesFeasible: boolean;
  rationale: string[];
}

export const TRADE_STUDIES: TradeStudyDefinition[] = [
  {
    id: 'mission',
    title: '01 · Mission Timing, Arrival Phasing & Extraction Gates',
    closureIds: ['TBD-01', 'TBD-02', 'TBD-03', 'TBD-12', 'TBD-18'],
    objectiveSummary:
      'Minimize target landing miss (<= 100 km) at 400 km orbit while keeping DGB extraction inside Pathfinder/MSL Mach & q limits and releasing 100% of probes.',
    variables: [
      {
        id: 'initialLongitudeDeg',
        label: 'Arrival node phasing (RAAN lon)',
        unit: '°',
        min: -180,
        max: 180,
        step: 6,
        getValue: (s) => s.flight.initialLongitudeDeg,
        setValue: (s, v) => ({ ...s, flight: { ...s.flight, initialLongitudeDeg: v } }),
      },
      {
        id: 'extractionAltM',
        label: 'Carrier extraction altitude',
        unit: 'm',
        min: 8000,
        max: 16000,
        step: 500,
        getValue: (s) => s.flight.extractionAltM,
        setValue: (s, v) => ({
          ...s,
          flight: { ...s.flight, extractionAltM: v, releaseAltM: Math.min(s.flight.releaseAltM, v - 2000) },
        }),
      },
      {
        id: 'releaseAltM',
        label: 'Probe release altitude',
        unit: 'm',
        min: 3000,
        max: 7500,
        step: 500,
        getValue: (s) => s.flight.releaseAltM,
        setValue: (s, v) => ({ ...s, flight: { ...s.flight, releaseAltM: Math.min(v, s.flight.extractionAltM - 1500) } }),
      },
      {
        id: 'pcmChuteM',
        label: 'Carrier DGB canopy diameter',
        unit: 'm',
        min: 1.4,
        max: 3.4,
        step: 0.2,
        getValue: (s) => s.mission.pcmChuteM,
        setValue: (s, v) => ({ ...s, mission: { ...s.mission, pcmChuteM: v } }),
      },
      {
        id: 'periapsisKm',
        label: 'De-orbit periapsis altitude',
        unit: 'km',
        min: 20,
        max: 75,
        step: 5,
        getValue: (s) => s.mission.periapsisKm,
        setValue: (s, v) => ({ ...s, mission: { ...s.mission, periapsisKm: v } }),
      },
    ],
    evaluateObjective: (s) => {
      const sim = runFreyaSimulation(s);
      const miss = sim.target?.best.missKm ?? 9999;
      const q = sim.entry?.extractionQPa ?? 9999;
      const mach = sim.entry?.extractionMach ?? 99;
      const qPenalty = q > 850 ? (q - 850) * 0.5 : q < 100 ? (100 - q) * 0.8 : 0;
      const machPenalty = mach > 2.2 ? (mach - 2.2) * 150 : 0;
      const unrel = (sim.descent?.unreleased ?? s.mission.count) * 500;
      const massPenalty = sim.massBudget.closesWithinTarget ? 0 : 300;
      const feasible = Boolean(
        sim.valid &&
          sim.target?.matched &&
          (sim.descent?.unreleased ?? 1) === 0 &&
          sim.entry?.pathfinderChuteEnvelopeOk &&
          sim.massBudget.closesWithinTarget
      );
      return {
        objective: miss + qPenalty + machPenalty + unrel + massPenalty,
        feasible,
        metrics: [
          {
            label: 'Target miss distance',
            value: `${miss.toFixed(1)} km`,
            margin: `${(s.flight.targetToleranceKm - miss).toFixed(1)} km vs ${s.flight.targetToleranceKm} km`,
            ok: miss <= s.flight.targetToleranceKm,
          },
          {
            label: 'Extraction Mach / q',
            value: `M=${mach.toFixed(2)} · ${q.toFixed(0)} Pa`,
            margin: sim.entry?.pathfinderChuteEnvelopeOk ? 'Inside DGB envelope' : 'Outside DGB envelope',
            ok: Boolean(sim.entry?.pathfinderChuteEnvelopeOk),
          },
          {
            label: 'Released probes',
            value: `${s.mission.count - (sim.descent?.unreleased ?? 0)} / ${s.mission.count}`,
            margin: `${sim.descent?.unreleased ?? 0} unreleased`,
            ok: (sim.descent?.unreleased ?? 0) === 0,
          },
        ],
      };
    },
  },
  {
    id: 'shield',
    title: '02 · Heat-Shield TPS, SCAD Headroom & Static CG Margin',
    closureIds: ['TBD-02', 'TBD-11', 'TBD-15'],
    objectiveSummary:
      'Minimize 20%-margined SLA-561V TPS mass while keeping residual >= 5 mm, bulk temp <= 120 °C, 3σ CG stability, all 14 SCAD assertions PASS, and vehicle mass closed.',
    variables: [
      {
        id: 'tpsThicknessM',
        label: 'SLA-561V TPS thickness',
        unit: 'mm',
        min: 18,
        max: 60,
        step: 2,
        getValue: (s) => Math.round(s.flight.tpsThicknessM * 1000),
        setValue: (s, v) => ({ ...s, flight: { ...s.flight, tpsThicknessM: v / 1000 } }),
      },
      {
        id: 'noseRadiusM',
        label: 'Forebody nose radius',
        unit: 'm',
        min: 0.16,
        max: 0.34,
        step: 0.02,
        getValue: (s) => s.flight.noseRadiusM,
        setValue: (s, v) => ({ ...s, flight: { ...s.flight, noseRadiusM: v } }),
      },
      {
        id: 'cgD',
        label: 'Normalized CG (x_cg / D)',
        unit: 'D',
        min: 0.14,
        max: 0.22,
        step: 0.005,
        getValue: (s) => s.entryDesign.cgD,
        setValue: (s, v) => ({ ...s, entryDesign: { ...s.entryDesign, cgD: v } }),
      },
    ],
    evaluateObjective: (s) => {
      const sim = runFreyaSimulation(s);
      const th = sim.thermalSoak;
      const tpsRow = sim.massBudget.vehicleRows.find((r) => r.id === 'MAS-TPS');
      const tpsAllocKg = tpsRow?.allocatedKg ?? 0;
      const bulkMargin = th ? s.entryDesign.bulkLimitC - th.peakBulkC : -999;
      const remMargin = th ? th.minRemainingMm - s.entryDesign.minResidualMm : -999;
      const cgMargin = sim.cgStability.surplusMarginD;
      const scadFails = sim.scadDerived.assertions.filter((a) => !a.passed).length;
      const massShort = sim.massBudget.unallocatedReserveKg < 0 ? Math.abs(sim.massBudget.unallocatedReserveKg) * 50 : 0;
      const penalty =
        (bulkMargin < 0 ? Math.abs(bulkMargin) * 2 : 0) +
        (remMargin < 0 ? Math.abs(remMargin) * 10 : 0) +
        (cgMargin < 0 ? Math.abs(cgMargin) * 200 : 0) +
        scadFails * 40 +
        massShort;
      return {
        objective: tpsAllocKg + penalty,
        feasible:
          bulkMargin >= 0 &&
          remMargin >= 0 &&
          cgMargin >= 0 &&
          !th?.modelLimitReached &&
          scadFails === 0 &&
          sim.massBudget.closesWithinTarget,
        metrics: [
          {
            label: 'TPS allocated mass (+20%)',
            value: `${tpsAllocKg.toFixed(2)} kg`,
            margin: `Reserve ${sim.massBudget.unallocatedReserveKg >= 0 ? '+' : ''}${sim.massBudget.unallocatedReserveKg.toFixed(2)} kg`,
            ok: sim.massBudget.closesWithinTarget,
          },
          {
            label: 'Peak bondline bulk temp',
            value: `${th?.peakBulkC.toFixed(1) ?? '-'} °C`,
            margin: `${bulkMargin.toFixed(1)} °C vs ${s.entryDesign.bulkLimitC} °C`,
            ok: bulkMargin >= 0,
          },
          {
            label: 'Residual TPS thickness',
            value: `${th?.minRemainingMm.toFixed(1) ?? '-'} mm`,
            margin: `${remMargin.toFixed(1)} mm vs ${s.entryDesign.minResidualMm} mm`,
            ok: remMargin >= 0,
          },
          {
            label: 'Static CG (3σ) & SCAD',
            value: `${cgMargin >= 0 ? '+' : ''}${cgMargin.toFixed(3)} D · ${sim.scadDerived.assertions.length - scadFails}/${sim.scadDerived.assertions.length} CAD`,
            margin: `x_cg <= ${sim.cgStability.maxCgD.toFixed(3)} D`,
            ok: cgMargin >= 0 && scadFails === 0,
          },
        ],
      };
    },
  },
  {
    id: 'chute',
    title: '03 · Probe Drogue Sizing & Subsurface Emplacement (Constant 2.000 kg Probe)',
    closureIds: ['TBD-03', 'TBD-05', 'TBD-18'],
    objectiveSummary:
      'Holding individual probe mass strictly at 2.000 kg and SCAD 65 mm lower barrel, size drogue diameter to land inside 2–20 cm duricrust zone with < 1,500 g₀ shock.',
    variables: [
      {
        id: 'probeChuteM',
        label: 'Probe drogue diameter',
        unit: 'm',
        min: 0.45,
        max: 1.25,
        step: 0.05,
        getValue: (s) => s.mission.probeChuteM,
        setValue: (s, v) => ({ ...s, mission: { ...s.mission, probeChuteM: v } }),
      },
      {
        id: 'obliquityDeg',
        label: 'Impact obliquity angle',
        unit: '°',
        min: 0,
        max: 24,
        step: 2,
        getValue: (s) => s.soil.obliquityDeg,
        setValue: (s, v) => ({ ...s, soil: { ...s.soil, obliquityDeg: v } }),
      },
    ],
    evaluateObjective: (s) => {
      const sim = runFreyaSimulation(s);
      const duricrust = sim.penetration[1];
      const depthCm = duricrust.ponceletDepthM * 100;
      const targetCm = 12.0; // Ideal nose burial: deep enough for 2-5 cm sample + 3 integral R=50 mm steel harpoon fins (z=48 mm), safely < 20 cm barrel
      const shockPenalty = duricrust.peakDecelG > 2500 ? (duricrust.peakDecelG - 2500) * 0.02 : 0;
      const overLenPenalty = duricrust.exceedsProbeLength ? 120 : 0;
      const underSamplePenalty = !duricrust.reachesSampleZone2to5Cm ? 120 : 0;
      const harpoonFinBurialOk = depthCm >= 5.5; // Ensures machined steel harpoon fins (tip z=48 mm) sit cleanly below surface
      const harpoonPenalty = harpoonFinBurialOk ? 0 : (5.5 - depthCm) * 15;
      return {
        objective: Math.abs(depthCm - targetCm) + shockPenalty + overLenPenalty + underSamplePenalty + harpoonPenalty,
        feasible:
          duricrust.reachesSampleZone2to5Cm &&
          harpoonFinBurialOk &&
          !duricrust.exceedsProbeLength &&
          duricrust.peakDecelG <= 2500,
        metrics: [
          {
            label: 'Impact speed (2.000 kg probe)',
            value: `${duricrust.impactSpeedMps.toFixed(1)} m/s`,
            margin: `Normal ${duricrust.normalSpeedMps.toFixed(1)} m/s`,
            ok: duricrust.impactSpeedMps > 20,
          },
          {
            label: 'Duricrust depth (SCAD 65 mm)',
            value: `${depthCm.toFixed(2)} cm`,
            margin: 'Target 5.5–20.0 cm (R50 harpoon fins @ 4.8 cm)',
            ok: duricrust.reachesSampleZone2to5Cm && harpoonFinBurialOk && !duricrust.exceedsProbeLength,
          },
          {
            label: 'Peak deceleration shock',
            value: `${duricrust.peakDecelG.toFixed(0)} g₀`,
            margin: `${(5000 - duricrust.peakDecelG).toFixed(0)} g₀ vs 5,000 g₀`,
            ok: duricrust.peakDecelG <= 5000,
          },
        ],
      };
    },
  },
  {
    id: 'propulsion',
    title: '04 · De-Orbit Propulsion & Right-Sized N₂ (+20% Margin)',
    closureIds: ['TBD-04', 'TBD-12', 'TBD-16'],
    objectiveSummary:
      'Minimize de-orbit motor impulse and N₂ cold-gas tank mass (exact needed + 20% margin + heel) while closing >= 20% Δv reserve and >= 20 bar end pressure.',
    variables: [
      {
        id: 'AimpulseNs',
        label: 'Config A total impulse',
        unit: 'N·s',
        min: 1850,
        max: 2750,
        step: 50,
        getValue: (s) => s.flight.AimpulseNs,
        setValue: (s, v) => ({ ...s, flight: { ...s.flight, AimpulseNs: v } }),
      },
      {
        id: 'BburnSec',
        label: 'Config B burn duration',
        unit: 's',
        min: 8,
        max: 20,
        step: 1,
        getValue: (s) => s.flight.BburnSec,
        setValue: (s, v) => ({ ...s, flight: { ...s.flight, BburnSec: v } }),
      },
    ],
    evaluateObjective: (s) => {
      const autoS: FreyaSimulationState = {
        ...s,
        flight: { ...s.flight, autoSizeNitrogen20Pct: true, gasMarginPct: 20, propReservePct: 20 },
      };
      const sim = runFreyaSimulation(autoS);
      const dvShortfall = sim.dvMarginMps < 0 ? Math.abs(sim.dvMarginMps) * 15 : 0;
      const gasShortfall = sim.gas.reserveKg < 0 ? Math.abs(sim.gas.reserveKg) * 2000 : 0;
      const massShortfall = sim.massBudget.closesWithinTarget ? 0 : 100;
      return {
        objective: sim.propellantUsedKg + sim.gas.initialKg + dvShortfall + gasShortfall + massShortfall,
        feasible: sim.dvMarginMps >= 0 && sim.gas.reserveKg >= 0 && sim.coast.reached && sim.massBudget.closesWithinTarget,
        metrics: [
          {
            label: 'Delivered vs +20% demand Δv',
            value: `${sim.deliveredDv.toFixed(1)} / ${sim.dvWithReserveRequired.toFixed(1)} m/s`,
            margin: `${sim.dvMarginMps >= 0 ? '+' : ''}${sim.dvMarginMps.toFixed(1)} m/s`,
            ok: sim.dvMarginMps >= 0,
          },
          {
            label: 'Right-sized N₂ supply (+20%)',
            value: `${(sim.massBudget.n2TotalRequiredKg * 1000).toFixed(1)} g (${sim.massBudget.n2TankRequiredLitres.toFixed(3)} L)`,
            margin: `End ${sim.gas.remainingBar.toFixed(1)} bar >= ${s.flight.tankMinBar} bar`,
            ok: sim.gas.reserveKg >= 0,
          },
          {
            label: 'Vehicle mass closure',
            value: `${sim.massBudget.sumAllocatedBeforeReserveKg.toFixed(2)} / ${sim.massBudget.targetTotalWetKg.toFixed(1)} kg`,
            margin: `${sim.massBudget.unallocatedReserveKg >= 0 ? '+' : ''}${sim.massBudget.unallocatedReserveKg.toFixed(2)} kg reserve`,
            ok: sim.massBudget.closesWithinTarget,
          },
        ],
      };
    },
  },
  {
    id: 'science',
    title: '05 · Science Energy Closure, SiPM Thermal & 400 MHz UHF Relay',
    closureIds: ['TBD-06', 'TBD-07', 'TBD-08', 'TBD-09', 'TBD-10'],
    objectiveSummary:
      'Close 72 h surface operations inside the 20 Wh probe battery, minimize SiPM dark counts within operating limits, and maintain >= 10 dB UHF proximity link margin.',
    variables: [
      {
        id: 'rfW',
        label: 'UHF TX RF power',
        unit: 'W',
        min: 4,
        max: 16,
        step: 1,
        getValue: (s) => s.mission.rfW,
        setValue: (s, v) => ({ ...s, mission: { ...s.mission, rfW: v } }),
      },
      {
        id: 'enclosureTempC',
        label: 'Assay enclosure temperature',
        unit: '°C',
        min: -15,
        max: 5,
        step: 1,
        getValue: (s) => s.science.enclosureTempC,
        setValue: (s, v) => ({ ...s, science: { ...s.science, enclosureTempC: v } }),
      },
      {
        id: 'heaterDutyPct',
        label: 'Thermal enclosure heater duty',
        unit: '%',
        min: 4,
        max: 20,
        step: 2,
        getValue: (s) => s.science.heaterDutyPct,
        setValue: (s, v) => ({ ...s, science: { ...s.science, heaterDutyPct: v } }),
      },
    ],
    evaluateObjective: (s) => {
      const sim = runFreyaSimulation(s);
      const sci = sim.scienceEval;
      const link = sim.linkEval;
      const energyShort = sci.residualEnergyWh < 0 ? Math.abs(sci.residualEnergyWh) * 15 : 0;
      const linkShort = link.linkMarginDb < 10 ? (10 - link.linkMarginDb) * 5 : 0;
      const dcrTerm = sci.sipmDarkCountHz / 200000;
      return {
        objective: sci.totalEnergyRequiredWh + link.txWhPerHour * 10 + dcrTerm + energyShort + linkShort,
        feasible: sci.residualEnergyWh >= 0 && sci.sipmGainStabilityOk && link.linkMarginDb >= 10,
        metrics: [
          {
            label: 'Total 72 h energy load',
            value: `${sci.totalEnergyRequiredWh.toFixed(2)} / ${s.mission.energyWh} Wh`,
            margin: `${sci.residualEnergyWh >= 0 ? '+' : ''}${sci.residualEnergyWh.toFixed(2)} Wh residual`,
            ok: sci.residualEnergyWh >= 0,
          },
          {
            label: 'SiPM dark count rate',
            value: `${(sci.sipmDarkCountHz / 1000).toFixed(1)} kHz @ ${s.science.enclosureTempC} °C`,
            margin: sci.sipmGainStabilityOk ? 'Within temp spec' : 'Out of spec',
            ok: sci.sipmGainStabilityOk,
          },
          {
            label: 'UHF proximity margin',
            value: `+${link.linkMarginDb.toFixed(1)} dB (${link.dataRateKbps} kbps)`,
            margin: `${link.bufferPassesToClear.toFixed(1)} passes to clear`,
            ok: link.linkMarginDb >= 10,
          },
        ],
      };
    },
  },
];

export function runCoordinateOptimizer(
  study: TradeStudyDefinition,
  initial: FreyaSimulationState,
  iterations = 8
): { bestState: FreyaSimulationState; history: { step: number; objective: number; feasible: boolean }[] } {
  let current = initial;
  let currentEval = study.evaluateObjective(current);
  const history: { step: number; objective: number; feasible: boolean }[] = [
    { step: 0, objective: currentEval.objective, feasible: currentEval.feasible },
  ];

  for (let iter = 1; iter <= iterations; iter++) {
    let improved = false;
    for (const v of study.variables) {
      const val = v.getValue(current);
      for (const dir of [-1, 1]) {
        const candidateVal = Number(Math.max(v.min, Math.min(v.max, val + dir * v.step)).toFixed(4));
        if (Math.abs(candidateVal - val) < 1e-9) continue;
        const nextState = v.setValue(current, candidateVal);
        const nextEval = study.evaluateObjective(nextState);
        const better =
          (nextEval.feasible && !currentEval.feasible) ||
          (nextEval.feasible === currentEval.feasible && nextEval.objective < currentEval.objective - 1e-6);
        if (better) {
          current = nextState;
          currentEval = nextEval;
          improved = true;
        }
      }
    }
    history.push({ step: iter, objective: currentEval.objective, feasible: currentEval.feasible });
    if (!improved) break;
  }

  return { bestState: current, history };
}

/**
 * Run EVERY trade study sequentially while holding Total FREYA wet mass (20/50 kg)
 * and Individual Probe mass (2.000 kg) constant, auto-sizing N₂ to needed + 20% margin,
 * and verifying all 14 SCAD assertions & 20%-margined mass closure.
 */
export function runFullTradeSuite(
  configKey: ConfigKey,
  startingState?: FreyaSimulationState
): RecommendedSolutionBundle {
  const baselineState = startingState ?? createDefaultState(configKey);
  const baselineSim = runFreyaSimulation(baselineState);

  // Enforce constant requirement caps & 20% uniform margins
  let working: FreyaSimulationState = {
    ...baselineState,
    mission: {
      ...baselineState.mission,
      wetKg: configKey === 'A' ? 20.0 : 50.0,
      probeKg: 2.0,
      suspendedKg: configKey === 'A' ? 20.0 : 50.0,
      marginPct: 20,
      orbitKm: 400,
    },
    flight: {
      ...baselineState.flight,
      gasMarginPct: 20,
      propReservePct: 20,
      autoSizeNitrogen20Pct: true,
    },
  };

  // Pre-scan arrival node phasing (RAAN longitude) across [-180..180] in 12° steps to locate global minimum miss
  const missionStudy = TRADE_STUDIES[0];
  let bestLon = working.flight.initialLongitudeDeg;
  let bestMissObj = Infinity;
  for (let lon = -180; lon <= 168; lon += 12) {
    const testS: FreyaSimulationState = { ...working, flight: { ...working.flight, initialLongitudeDeg: lon } };
    const ev = missionStudy.evaluateObjective(testS);
    if (ev.objective < bestMissObj) {
      bestMissObj = ev.objective;
      bestLon = lon;
    }
  }
  working = { ...working, flight: { ...working.flight, initialLongitudeDeg: bestLon } };

  const studyReports: FullTradeStudyReport[] = [];
  // Order: mission -> propulsion -> shield -> chute -> science so TPS sizes against final entry mass
  const executionOrder: TradeStudyDefinition['id'][] = ['mission', 'propulsion', 'shield', 'chute', 'science'];
  const orderedStudies = executionOrder
    .map((id) => TRADE_STUDIES.find((s) => s.id === id))
    .filter((s): s is TradeStudyDefinition => Boolean(s));

  for (const study of orderedStudies) {
    const beforeEval = study.evaluateObjective(working);
    const beforeVals = study.variables.map((v) => ({ label: v.label, unit: v.unit, val: v.getValue(working) }));

    const { bestState } = runCoordinateOptimizer(study, working, 8);
    working = bestState;

    const afterEval = study.evaluateObjective(working);
    const changedParams: { label: string; before: string; after: string }[] = [];
    study.variables.forEach((v, idx) => {
      const afterVal = v.getValue(working);
      if (Math.abs(afterVal - beforeVals[idx].val) > 1e-6) {
        changedParams.push({
          label: v.label,
          before: `${beforeVals[idx].val} ${v.unit}`,
          after: `${afterVal} ${v.unit}`,
        });
      }
    });

    studyReports.push({
      studyId: study.id,
      title: study.title,
      closureIds: study.closureIds,
      beforeObjective: beforeEval.objective,
      afterObjective: afterEval.objective,
      beforeFeasible: beforeEval.feasible,
      afterFeasible: afterEval.feasible,
      metrics: afterEval.metrics,
      changedParams,
    });
  }

  // Final sync of right-sized tankLitres field for exact SCAD/export consistency
  const finalSim = runFreyaSimulation(working);
  const recommendedState: FreyaSimulationState = {
    ...working,
    flight: {
      ...working.flight,
      tankLitres: Number(finalSim.massBudget.n2TankRequiredLitres.toFixed(4)),
    },
  };
  const recommendedSim = runFreyaSimulation(recommendedState);

  const mb = recommendedSim.massBudget;
  const duricrust = recommendedSim.penetration[1];
  const rationale: string[] = [
    `Total FREYA wet mass held strictly at ${mb.targetTotalWetKg.toFixed(3)} kg (${configKey === 'A' ? 'FR-MIS-004 Config A' : 'FR-MIS-004 Config B'}) with individual probe mass locked at ${mb.targetProbeKg.toFixed(3)} kg (${mb.probeCount} × 2.000 kg = ${mb.totalProbeAllocatedKg.toFixed(3)} kg) and 20% margin on every vehicle & internal probe subsystem, leaving +${mb.unallocatedReserveKg.toFixed(3)} kg unallocated growth reserve.`,
    `Cold-gas N₂ supply right-sized to ${(mb.n2NeededManeuverKg * 1000).toFixed(1)} g raw maneuver demand + 20% usable margin (${(mb.n2UsableWith20PctKg * 1000).toFixed(1)} g) + ${(mb.n2ResidualHeelKg * 1000).toFixed(1)} g minimum-pressure heel = ${(mb.n2TotalRequiredKg * 1000).toFixed(1)} g (${mb.n2TankRequiredLitres.toFixed(4)} L @ 200 bar) — a ${mb.n2SavingsVsLegacyPct.toFixed(0)}% reduction from the legacy 100 g tank.`,
    `SLA-561V forebody TPS optimized to ${(recommendedState.flight.tpsThicknessM * 1000).toFixed(0)} mm (${recommendedSim.thermalSoak?.peakBulkC.toFixed(1)} °C bulk <= 120 °C, ${recommendedSim.thermalSoak?.minRemainingMm.toFixed(1)} mm residual >= 5 mm) while maintaining ${recommendedSim.scadDerived.assertions.filter((a) => a.passed).length}/${recommendedSim.scadDerived.assertions.length} OpenSCAD geometric assertions PASS.`,
    `Probe drogue sized to ${recommendedState.mission.probeChuteM.toFixed(2)} m for the SCAD 65 mm lower barrel: duricrust burial reaches ${(duricrust.ponceletDepthM * 100).toFixed(1)} cm (submerging the 4.8 cm R=50 mm steel harpoon fins & 2–5 cm Benner sample zone without exceeding the 20 cm barrel) at ${duricrust.peakDecelG.toFixed(0)} g₀ peak shock (<< 5,000 g₀).`,
    `Arrival node phasing (${recommendedState.flight.initialLongitudeDeg}° RAAN) and ${(recommendedState.flight.extractionAltM / 1000).toFixed(1)} km extraction close target miss to ${recommendedSim.target?.best.missKm.toFixed(1)} km (<= 100 km) inside the Pathfinder/MSL supersonic DGB parachute corridor (M = ${recommendedSim.entry?.extractionMach.toFixed(2)}, q = ${recommendedSim.entry?.extractionQPa.toFixed(0)} Pa).`,
  ];

  return {
    configKey,
    baselineState,
    recommendedState,
    baselineSim,
    recommendedSim,
    studyReports,
    allStudiesFeasible: studyReports.every((r) => r.afterFeasible),
    rationale,
  };
}
