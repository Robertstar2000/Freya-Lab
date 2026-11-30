import defaultBaseline from '../data/default-baseline.json';
import type {
  BurnRow,
  CgStabilityResult,
  ConfigKey,
  DescentRow,
  EntryDesignParams,
  EntryRow,
  FlightOptions,
  FlightSimulationResult,
  FreyaSimulationState,
  GasBudgetResult,
  LinkBudgetResult,
  MissionInputs,
  PenetrationCaseResult,
  ProbeDescentResult,
  ScienceEvaluationResult,
  ScienceInputs,
  SoilCaseId,
  SoilParams,
  TargetCandidate,
  TelemetryEdacInfo,
  TelemetryFrame,
  ThermalSoakResult,
  TimelinePhaseWindow,
} from '../types/freya';
import { DGB_CHUTE_ENVELOPE, SIPM_CATALOG } from './heritageMissions';
import { computeCoupledMassBudget, computeRightSizedNitrogen } from './massBudget';
import { createDefaultScad, evaluateScadGeometry } from './scadModel';

export const MARS = {
  mu: 4.282837e13, // m^3/s^2 (JPL Mars astrodynamic parameter)
  radius: 3389500, // m (volumetric mean radius)
  rotation: (2 * Math.PI) / 88642.6848, // rad/s (sidereal rotation)
  solSec: 88775.244, // s (solar sol)
  surfaceG: 3.72076, // m/s^2
  gEarth: 9.80665, // m/s^2 (Isp reference gravity)
  gammaCO2: 1.294, // Mars CO2-dominated atmosphere specific heat ratio
  rSpecificCO2: 188.92, // J/(kg*K)
  tempSurfaceK: 215, // K representative mean scale temperature for speed of sound
  meanFreePath0M: 6.5e-6, // m at 0.015 kg/m^3 reference surface density
};

export const TIMELINE_PHASES: TimelinePhaseWindow[] = [
  {
    id: 'rideshare',
    index: 0,
    title: '01 · Host Stage 2 & Cold-Gas Separation',
    shortTitle: '01 Stage 2 Sep',
    heritageRef: 'Host Launch Vehicle Stage 2 (fairing jettisoned) + N₂ separation',
    summary: 'FREYA arrives in Mars parking orbit mated to the exposed host second stage (outer payload fairing already jettisoned during Earth ascent); clamp-band opens and N₂ cold-gas jets separate FREYA 20 m clear.',
    startNorm: 0.0,
    endNorm: 0.14,
  },
  {
    id: 'orient',
    index: 1,
    title: '02 · Retro Attitude Acquisition',
    shortTitle: '02 Orient',
    heritageRef: 'Pathfinder optical/MEMS Sun + star attitude gating',
    summary: 'Optical/MEMS attitude estimation commands paired N₂ cold-gas jets to slew 90° to the retrograde burn attitude.',
    startNorm: 0.14,
    endNorm: 0.22,
  },
  {
    id: 'deorbit',
    index: 2,
    title: '03 · Retrograde Burn & Module Jettison',
    shortTitle: '03 Deorbit',
    heritageRef: 'Mars orbit de-boost + expendable cruise stage jettison',
    summary: 'Deorbit engine lowers periapsis into the entry corridor; capsule slews 180° heat-shield forward and jettisons the expendable module before 125 km EI.',
    startNorm: 0.22,
    endNorm: 0.35,
  },
  {
    id: 'entry',
    index: 3,
    title: '04 · Passive Hypersonic Entry & Ablation',
    shortTitle: '04 Entry',
    heritageRef: 'Viking / Pathfinder / MSL 70° sphere-cone + SLA-561V',
    summary: '70° sphere-cone passively stabilizes with low CG/D margin; Sutton-Graves convective + CO₂ radiative heating peaks while SLA-561V chars and insulates.',
    startNorm: 0.34,
    endNorm: 0.5,
  },
  {
    id: 'extraction',
    index: 4,
    title: '05 · Simultaneous Cover Eject & DGB Extraction',
    shortTitle: '05 Extraction',
    heritageRef: 'Pathfinder / MER / Phoenix supersonic DGB deployment',
    summary: 'At the extraction gate, the DGB parachute mortar fires simultaneously with top-cover ejection; the inflating canopy extracts the probe carrier and integrated mortar cleanly through the top ring as the spent aeroshell falls away.',
    startNorm: 0.5,
    endNorm: 0.62,
  },
  {
    id: 'release',
    index: 5,
    title: '06 · Sequential Probe Release',
    shortTitle: '06 Release',
    heritageRef: 'Multi-probe radial bay deployment (FREYA architecture)',
    summary: 'At the release gate, probes eject sequentially at 2 s cadence and deploy individual stabilization drogues.',
    startNorm: 0.62,
    endNorm: 0.74,
  },
  {
    id: 'delivery',
    index: 6,
    title: '07 · Terminal Descent & Subsurface Impact',
    shortTitle: '07 Impact',
    heritageRef: 'InSight duricrust & IMPRESS / DS2 cautionary lessons',
    summary: 'Probes stabilize nose-first under drogues, penetrate Martian regolith (Sand / Duricrust / Sandstone), and retain shroud-integrated UHF antennas at the surface.',
    startNorm: 0.74,
    endNorm: 0.84,
  },
  {
    id: 'science',
    index: 7,
    title: '08 · Subsurface Assay & SiPM Readout',
    shortTitle: '08 Science',
    heritageRef: 'Viking LR/GEx + Phoenix perchlorate + Benner Nov 12 outline',
    summary: 'Test, killed, and matrix blanks run under sealed gas-trap, wet extraction, or oxidant-screen protocols with SiPM scintillation pulse readout.',
    startNorm: 0.84,
    endNorm: 0.93,
  },
  {
    id: 'return',
    index: 8,
    title: '09 · UHF Proximity Relay & Earth Return',
    shortTitle: '09 Return',
    heritageRef: 'MER / Phoenix / MSL 400 MHz Electra UHF via MRO / Odyssey',
    summary: 'Probes & carrier transmit buffered science records and the SECDED + CRC-4 error-protected cumulative status frame over 400 MHz UHF to Mars orbiters for DSN relay to Earth.',
    startNorm: 0.93,
    endNorm: 1.0,
  },
];

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const rad = (x: number) => (x * Math.PI) / 180;
const deg = (x: number) => (x * 180) / Math.PI;
export const wrapDegrees = (x: number) => ((((x + 180) % 360) + 360) % 360) - 180;

export function createDefaultState(configKey: ConfigKey = 'A'): FreyaSimulationState {
  const cfg = defaultBaseline.configurations[configKey];
  const m = cfg.mission;
  const f = cfg.flight;
  const scad = createDefaultScad(configKey);

  // Hold Total FREYA wet mass constant (20 kg A, 50 kg B) and Individual Probe constant (2.000 kg)
  const wetKg = configKey === 'A' ? 20.0 : 50.0;
  const probeKg = 2.0;

  const flightDraft: FlightOptions = {
    minOrbits: f.minOrbits,
    maxOrbits: f.maxOrbits,
    inclinationDeg: f.inclinationDeg,
    initialLongitudeDeg: configKey === 'A' ? 36 : 36,
    targetLatDeg: f.targetLatDeg,
    targetLonDeg: f.targetLonDeg,
    targetToleranceKm: f.targetToleranceKm,
    initialArgumentDeg: f.initialArgumentDeg,
    jetN: f.jetN,
    jetIsp: f.jetIsp,
    separationJets: f.separationJets,
    separationDv: f.separationDv,
    separationClearanceM: f.separationClearanceM,
    slewDeg: f.slewDeg,
    heatSlewDeg: f.heatSlewDeg,
    inertiaA: f.inertiaA,
    inertiaB: f.inertiaB,
    leverM: f.leverM,
    gasMarginPct: 20, // Uniform 20% N2 usable margin
    autoSizeNitrogen20Pct: true,
    tankLitres: f.tankLitres,
    tankBar: f.tankBar,
    tankMinBar: f.tankMinBar,
    tankKelvin: f.tankKelvin,
    leakPctDay: f.leakPctDay,
    AthrustN: f.AthrustN,
    AimpulseNs: 2150, // Delivers ~110 m/s >= 101.2 m/s (+20% reserve) for 400->35 km de-orbit
    Aisp: f.Aisp,
    BburnSec: f.BburnSec,
    Bisp: f.Bisp,
    BoxidizerFuel: f.BoxidizerFuel,
    propReservePct: 20, // Uniform 20% propellant & mass margin
    moduleDryA: 1.85,
    moduleDryB: 4.5,
    extractionAltM: 13500,
    releaseAltM: 5000,
    releaseCadenceSec: f.releaseCadenceSec,
    carrierDryA: 2.3,
    carrierDryB: 5.8,
    probeDelaySec: f.probeDelaySec,
    inflateSec: f.inflateSec,
    windMps: f.windMps,
    rho0: f.rho0,
    scaleHeightM: f.scaleHeightM,
    sampleStep: f.sampleStep,
    entryStep: f.entryStep,
    entryCd: f.entryCd,
    tpsDensity: 250, // SLA-561V (NASA Pathfinder / MER heritage)
    tpsCp: 1200,
    tpsK: 0.07, // SLA-561V effective conductivity (NASA TP-2000-210105)
    tpsThicknessM: configKey === 'A' ? 0.03 : 0.035,
    surfaceLayerM: f.surfaceLayerM,
    ablationOnsetK: f.ablationOnsetK,
    ablationHeatJkg: 6.5e6, // SLA-561V effective heat of ablation
    emissivity: f.emissivity,
    initialTempK: f.initialTempK,
    noseRadiusM: f.noseRadiusM,
    shoulderRadiusM: f.shoulderRadiusM,
    shoulderFlowFactor: f.shoulderFlowFactor,
  };

  // Right-size initial tankLitres directly from needed N2 + 20% margin + heel
  const rightSized = computeRightSizedNitrogen(wetKg, flightDraft, configKey);
  flightDraft.tankLitres = Number(rightSized.requiredTankLitres.toFixed(4));

  return {
    configKey,
    mission: {
      name: m.name,
      vehicles: m.vehicles,
      count: m.count,
      wetKg,
      probeKg,
      diameterM: m.diameterM,
      heightM: Number((m.diameterM * 0.75).toFixed(3)),
      pcmChuteM: configKey === 'A' ? 1.8 : 2.8,
      probeChuteM: 0.85, // Sized for 65 mm SCAD barrel: ~18 cm duricrust, < 900 g0 shock
      orbitKm: 400,
      periapsisKm: 35,
      marginPct: 20,
      rho: m.rho,
      cd: m.cd,
      frequencyMHz: m.frequencyMHz,
      rangeKm: m.rangeKm,
      rfW: m.rfW,
      txGain: m.txGain,
      rxGain: m.rxGain,
      lossDb: m.lossDb,
      receiverDbm: m.receiverDbm,
      dutySec: m.dutySec,
      periodSec: m.periodSec,
      paEfficiency: m.paEfficiency,
      inertia: configKey === 'A' ? f.inertiaA : f.inertiaB,
      jetN: m.jetN,
      leverM: m.leverM,
      ispSec: m.ispSec,
      jetSeconds: m.jetSeconds,
      averageW: m.averageW,
      energyWh: m.energyWh,
      operationHours: m.operationHours,
      bufferMB: m.bufferMB,
      targetRadiusKm: m.targetRadiusKm,
      suspendedKg: wetKg,
    },
    flight: flightDraft,
    entryDesign: {
      cgD: 0.155,
      hypersonicNpD: 0.35,
      supersonicNpD: 0.31,
      transonicNpD: 0.27,
      sigmaD: 0.01,
      requiredMarginD: 0.05,
      fluxFactor: 1.5,
      soakSec: 300,
      residualFluxKWm2: 0,
      minResidualMm: 5,
      bulkLimitC: 120,
      surfaceLimitC: 1500,
    },
    soil: {
      probeLengthM: scad.probeLowerLengthMm / 1000, // Coupled to freya-probe.scad lower_length (200 mm)
      bodyDiameterM: scad.probeLowerDiameterMm / 1000, // Coupled to freya-probe.scad lower_diameter (65 mm)
      obliquityDeg: 5,
      sandResistanceMPa: 0.45,
      sandDensityKgm3: 1350,
      sandDragCoeff: 0.85,
      sandSNumber: 8.5,
      soilResistanceMPa: 3.0,
      soilDensityKgm3: 1650,
      soilDragCoeff: 1.0,
      soilSNumber: 3.6,
      sandstoneResistanceMPa: 18.0,
      sandstoneDensityKgm3: 2200,
      sandstoneDragCoeff: 1.2,
      sandstoneSNumber: 1.2,
    },
    science: {
      protocol: 'gas-trap',
      sipmId: 'microfc-60035',
      enclosureTempC: -10,
      sampleDepthTargetCm: 3.5,
      heaterDutyPct: 8,
      solsPlanned: 2.9,
    },
    scad,
  };
}

function rk4(state: number[], dt: number, derivative: (s: number[]) => number[]): number[] {
  const a = derivative(state);
  const b = derivative(state.map((x, i) => x + (a[i] * dt) / 2));
  const c = derivative(state.map((x, i) => x + (b[i] * dt) / 2));
  const d = derivative(state.map((x, i) => x + c[i] * dt));
  return state.map((x, i) => x + (dt * (a[i] + 2 * b[i] + 2 * c[i] + d[i])) / 6);
}

export function rocketPropellant(mass: number, dv: number, isp: number): number {
  return mass * (1 - Math.exp(-dv / (isp * MARS.gEarth)));
}

export function gasBudget(wetKg: number, o: FlightOptions, configKey: ConfigKey): GasBudgetResult {
  const rNitrogen = 296.8;
  const rightSized = computeRightSizedNitrogen(wetKg, o, configKey);
  const effectiveTankLitres = o.autoSizeNitrogen20Pct ? rightSized.requiredTankLitres : o.tankLitres;
  const volM3 = effectiveTankLitres / 1000;
  const initialKg = (o.tankBar * 1e5 * volM3) / (rNitrogen * o.tankKelvin);
  const minimumKg = (o.tankMinBar * 1e5 * volM3) / (rNitrogen * o.tankKelvin);
  const sepThrust = o.separationJets * o.jetN;
  const sepSec = (wetKg * o.separationDv) / sepThrust;
  const sepDistance = 0.5 * o.separationDv * sepSec;
  const coastSec = Math.max(0, (o.separationClearanceM - sepDistance) / o.separationDv);
  const inertia = configKey === 'A' ? o.inertiaA : o.inertiaB;
  const torque = 2 * o.jetN * o.leverM;
  const alpha = torque / inertia;
  const slewSec = 2 * Math.sqrt(rad(o.slewDeg) / alpha);
  const factor = 1 + o.gasMarginPct / 100;
  const heatSlewSec = 2 * Math.sqrt(rad(o.heatSlewDeg) / alpha);
  const rawSepKg = (wetKg * o.separationDv) / (o.jetIsp * MARS.gEarth);
  const rawSlewKg = (2 * o.jetN * slewSec) / (o.jetIsp * MARS.gEarth);
  const rawHeatSlewKg = (2 * o.jetN * heatSlewSec) / (o.jetIsp * MARS.gEarth);
  const rawManeuverKg = rawSepKg + rawSlewKg + rawHeatSlewKg;
  const sepKg = rawSepKg * factor;
  const slewKg = rawSlewKg * factor;
  const heatSlewKg = rawHeatSlewKg * factor;

  return {
    initialKg,
    effectiveTankLitres,
    sepKg,
    sepSec,
    clearanceSec: sepSec + coastSec,
    sepThrust,
    slewKg,
    slewSec,
    heatSlewKg,
    heatSlewSec,
    rawManeuverKg,
    totalManeuverKg: sepKg + slewKg + heatSlewKg,
    minimumKg,
    leakageKg: 0,
    remainingKg: initialKg - (sepKg + slewKg + heatSlewKg),
    remainingBar: 0,
    reserveKg: 0,
    pressureForMass: (kg: number) => (kg * rNitrogen * o.tankKelvin) / volM3 / 1e5,
  };
}

function marsArrival(orbitKm: number, burnStart: number) {
  const radius = MARS.radius + orbitKm * 1000;
  const angularRate = Math.sqrt(MARS.mu / radius ** 3);
  const circularSpeed = angularRate * radius;
  const period = (2 * Math.PI) / angularRate;
  const captureTime = -period / 4;
  const approachTime = captureTime - 1800;
  const excessSpeed = 3000;
  const captureSpeed = Math.sqrt(excessSpeed ** 2 + (2 * MARS.mu) / radius);
  const captureAngle = (captureTime - burnStart) * angularRate;
  const cos = Math.cos(captureAngle);
  const sin = Math.sin(captureAngle);
  let state = [radius * cos, radius * sin, -captureSpeed * sin, captureSpeed * cos];

  const gravity = ([x, y, vx, vy]: number[]) => {
    const factor = -MARS.mu / Math.hypot(x, y) ** 3;
    return [vx, vy, factor * x, factor * y];
  };

  const approach: { t: number; alt: number; v: number; theta: number }[] = [];
  for (let t = captureTime; ; ) {
    const [x, y, vx, vy] = state;
    const angle = Math.atan2(y, x);
    approach.push({
      t,
      alt: Math.hypot(x, y) - MARS.radius,
      v: Math.hypot(vx, vy),
      theta: captureAngle + Math.atan2(Math.sin(angle - captureAngle), Math.cos(angle - captureAngle)),
    });
    if (t <= approachTime) break;
    const step = Math.min(10, t - approachTime);
    state = rk4(state, -step, gravity);
    t = Math.max(approachTime, t - step);
  }
  return {
    approach: approach.reverse(),
    approachTime,
    captureTime,
    angularRate,
    period,
    excessSpeed,
    captureSpeed,
    circularSpeed,
    captureDeltaV: captureSpeed - circularSpeed,
    alt: orbitKm * 1000,
  };
}

function integrateBurn(params: { orbitKm: number; wetKg: number; thrustN: number; burnSec: number; isp: number }) {
  const { orbitKm, wetKg, thrustN, burnSec, isp } = params;
  const r0 = MARS.radius + orbitKm * 1000;
  const vc = Math.sqrt(MARS.mu / r0);
  const mDot = thrustN / (isp * MARS.gEarth);
  let s = [r0, 0, 0, vc, wetKg];
  let t = 0;
  const step = 0.1;

  const deriv = (a: number[]) => {
    const r = Math.hypot(a[0], a[1]);
    const g = -MARS.mu / r ** 3;
    const v = Math.hypot(a[2], a[3]);
    const thrustAccel = a[4] > 0 ? thrustN / a[4] : 0;
    return [a[2], a[3], g * a[0] - (thrustAccel * a[2]) / v, g * a[1] - (thrustAccel * a[3]) / v, -mDot];
  };

  const makeRow = (): BurnRow => ({
    t,
    alt: Math.hypot(s[0], s[1]) - MARS.radius,
    v: Math.hypot(s[2], s[3]),
    theta: Math.atan2(s[1], s[0]),
    mass: s[4],
    propellant: wetKg - s[4],
  });

  const rows: BurnRow[] = [makeRow()];
  while (t < burnSec - 1e-9) {
    const dt = Math.min(step, burnSec - t);
    s = rk4(s, dt, deriv);
    t += dt;
    rows.push(makeRow());
  }

  const radius = Math.hypot(s[0], s[1]);
  const v = Math.hypot(s[2], s[3]);
  const h = s[0] * s[3] - s[1] * s[2];
  const energy = (v * v) / 2 - MARS.mu / radius;
  const a = -MARS.mu / (2 * energy);
  const ecc = Math.sqrt(Math.max(0, 1 + (2 * energy * h * h) / MARS.mu ** 2));

  return {
    rows,
    state: s,
    duration: burnSec,
    thrustN,
    isp,
    propellant: wetKg - s[4],
    idealDv: isp * MARS.gEarth * Math.log(wetKg / s[4]),
    initialV: vc,
    finalV: v,
    periapsisKm: (a * (1 - ecc) - MARS.radius) / 1000,
    impulse: thrustN * burnSec,
  };
}

function coastToInterface(burnState: number[], periapsisKm: number, interfaceAlt = 125000) {
  let s = burnState.slice();
  let t = 0;
  const step = 2;
  const target = MARS.radius + interfaceAlt;
  const makeRow = () => ({
    t,
    alt: Math.hypot(s[0], s[1]) - MARS.radius,
    v: Math.hypot(s[2], s[3]),
    theta: Math.atan2(s[1], s[0]),
  });
  const rows = [makeRow()];

  if (periapsisKm * 1000 > interfaceAlt) {
    return { reached: false, rows, duration: 0, state: s, theta: 0, vr: 0, vt: 0, entryV: 0, flightPathDeg: 0 };
  }

  const deriv = (a: number[]) => {
    const r = Math.hypot(a[0], a[1]);
    const g = -MARS.mu / r ** 3;
    return [a[2], a[3], g * a[0], g * a[1], 0];
  };

  while (t < 15000) {
    const prev = s;
    s = rk4(s, step, deriv);
    t += step;
    const r = Math.hypot(s[0], s[1]);
    const vr = (s[0] * s[2] + s[1] * s[3]) / r;
    if (r <= target && vr < 0) {
      const prevR = Math.hypot(prev[0], prev[1]);
      const q = clamp((prevR - target) / (prevR - r), 0, 1);
      s = s.map((v, i) => prev[i] + q * (v - prev[i]));
      t -= step * (1 - q);
      const rr = Math.hypot(s[0], s[1]);
      rows.push(makeRow());
      const vrFinal = (s[0] * s[2] + s[1] * s[3]) / rr;
      const vtFinal = (s[0] * s[3] - s[1] * s[2]) / rr;
      return {
        reached: true,
        rows,
        state: s,
        duration: t,
        theta: Math.atan2(s[1], s[0]),
        vr: vrFinal,
        vt: vtFinal,
        entryV: Math.hypot(s[2], s[3]),
        flightPathDeg: deg(Math.atan2(vrFinal, vtFinal)),
      };
    }
    if (Math.round(t) % 20 === 0) rows.push(makeRow());
  }

  return { reached: false, rows, duration: t, state: s, theta: 0, vr: 0, vt: 0, entryV: 0, flightPathDeg: 0 };
}

export function ablativeStep(state: [number, number, number], heatFlux: number, dt: number, o: FlightOptions): [number, number, number] {
  const {
    tpsDensity: density,
    tpsCp: cp,
    tpsK: conductivity,
    tpsThicknessM: initialThickness,
    surfaceLayerM: surfaceLayer,
    ablationOnsetK: onset,
    ablationHeatJkg: heatOfAblation,
    emissivity,
    initialTempK: background,
  } = o;

  let [surface, bulk, recession] = state;
  const surfaceCapacity = density * cp * surfaceLayer;
  const minimumBulkM = 0.0005;
  const recessionLimit = Math.max(0, initialThickness - surfaceLayer - minimumBulkM);
  const steps = Math.max(1, Math.ceil(dt / 0.1));
  const step = dt / steps;

  for (let i = 0; i < steps; i++) {
    const remaining = initialThickness - recession;
    const bulkCapacity = density * cp * Math.max(minimumBulkM, remaining - surfaceLayer);
    const conduction = (2 * conductivity * (surface - bulk)) / remaining;
    const radiation = emissivity * 5.670374419e-8 * (surface ** 4 - background ** 4);
    const netEnergy = step * (heatFlux - radiation - conduction);
    const energyAboveOnset = Math.min(netEnergy, netEnergy - surfaceCapacity * (onset - surface));
    const removed = Math.min(Math.max(0, energyAboveOnset) / (density * heatOfAblation), recessionLimit - recession);
    surface += (netEnergy - removed * density * heatOfAblation) / surfaceCapacity;
    bulk += (step * conduction) / bulkCapacity;
    recession += removed;
  }
  return [surface, bulk, recession];
}

function marsSpeedOfSound(altM: number): number {
  // Representative Mars atmospheric temperature profile (215 K near surface, ~150 K upper)
  const tempK = Math.max(145, MARS.tempSurfaceK - 0.0014 * clamp(altM, 0, 50000));
  return Math.sqrt(MARS.gammaCO2 * MARS.rSpecificCO2 * tempK);
}

function tauberSuttonRadiativeFlux(rho: number, vAir: number, noseRadiusM: number): number {
  // Scaled Tauber-Sutton Mars CO2 shock-layer radiative heating (activates above ~3200 m/s)
  if (vAir <= 3000) return 0;
  const cRad = 2.35e4;
  const vFactor = Math.pow(vAir / 6000, 5.26);
  const rhoFactor = Math.pow(rho / 1e-4, 1.22);
  const rnFactor = Math.pow(Math.max(0.05, noseRadiusM), 0.54);
  return Math.min(8e6, cRad * rnFactor * rhoFactor * vFactor);
}

function integrateEntry(
  coast: ReturnType<typeof coastToInterface>,
  entryMass: number,
  diameterM: number,
  o: FlightOptions
) {
  let s = [MARS.radius + 125000, coast.theta, coast.vr, coast.vt];
  let t = 0;
  const area = (Math.PI * diameterM ** 2) / 4;
  const cd = o.entryCd;
  const corotate = MARS.rotation * Math.cos(rad(o.inclinationDeg));
  let center: [number, number, number] = [o.initialTempK, o.initialTempK, 0];
  let shoulder: [number, number, number] = [o.initialTempK, o.initialTempK, 0];
  const rows: EntryRow[] = [];

  const evalState = (a: number[]) => {
    const alt = a[0] - MARS.radius;
    const rho = o.rho0 * Math.exp(-Math.max(0, alt) / o.scaleHeightM);
    const relT = a[3] - corotate * a[0];
    const vAir = Math.hypot(a[2], relT);
    const drag = (0.5 * rho * vAir * vAir * cd * area) / entryMass;
    const qConv = 1.9027e-4 * Math.sqrt(rho / o.noseRadiusM) * vAir ** 3;
    const qRad = tauberSuttonRadiativeFlux(rho, vAir, o.noseRadiusM);
    const qCenter = qConv + qRad;
    const qShoulder = qCenter * o.shoulderFlowFactor * Math.sqrt(o.noseRadiusM / o.shoulderRadiusM);
    const soundSpeed = marsSpeedOfSound(alt);
    const mach = vAir / soundSpeed;
    const mfp = (MARS.meanFreePath0M * o.rho0) / Math.max(1e-12, rho);
    const knudsen = mfp / diameterM;
    const flowRegime =
      knudsen > 10
        ? 'Free Molecular'
        : knudsen > 0.01
          ? 'Transitional Rarefied'
          : mach > 5
            ? 'Hypersonic Continuum'
            : mach > 1
              ? 'Supersonic'
              : 'Subsonic';
    const dynamicPressure = 0.5 * rho * vAir * vAir;
    const loadG = (dynamicPressure * cd * area) / entryMass / MARS.gEarth;
    return { alt, rho, relT, vAir, drag, qConv, qRad, qCenter, qShoulder, mach, knudsen, flowRegime, dynamicPressure, loadG };
  };

  const deriv = (a: number[]) => {
    const v = evalState(a);
    const r = a[0];
    const vr = a[2];
    const vt = a[3];
    return [
      vr,
      vt / r,
      (vt * vt) / r - MARS.mu / r ** 2 - (v.drag * vr) / Math.max(1e-6, v.vAir),
      (-vr * vt) / r - (v.drag * v.relT) / Math.max(1e-6, v.vAir),
    ];
  };

  const pushSample = () => {
    const a = evalState(s);
    rows.push({
      t,
      alt: a.alt,
      v: Math.hypot(s[2], s[3]),
      airV: a.vAir,
      vr: s[2],
      vt: s[3],
      theta: s[1],
      rho: a.rho,
      mach: a.mach,
      knudsen: a.knudsen,
      flowRegime: a.flowRegime,
      qConv: a.qConv,
      qRad: a.qRad,
      qCenter: a.qCenter,
      qShoulder: a.qShoulder,
      centerC: center[0] - 273.15,
      shoulderC: shoulder[0] - 273.15,
      centerBackC: center[1] - 273.15,
      shoulderBackC: shoulder[1] - 273.15,
      centerRecessionM: center[2],
      shoulderRecessionM: shoulder[2],
      minRemainingM: o.tpsThicknessM - Math.max(center[2], shoulder[2]),
      dynamicPressure: a.dynamicPressure,
      loadG: a.loadG,
    });
  };

  pushSample();
  let reached = false;
  const entryDt = Math.max(0.5, o.entryStep);
  while (t < 4000) {
    const dt = entryDt;
    const prev = s;
    s = rk4(s, dt, deriv);
    let actual = dt;
    if (s[0] <= MARS.radius + o.extractionAltM) {
      const f = clamp((prev[0] - MARS.radius - o.extractionAltM) / (prev[0] - s[0]), 0, 1);
      s = s.map((v, i) => prev[i] + f * (v - prev[i]));
      actual *= f;
      reached = true;
    }
    const heat = evalState(s);
    center = ablativeStep(center, heat.qCenter, actual, o);
    shoulder = ablativeStep(shoulder, heat.qShoulder, actual, o);
    t += actual;
    pushSample();
    if (reached || s[0] > MARS.radius + 180000) break;
  }

  const last = rows[rows.length - 1];
  const pathfinderChuteEnvelopeOk =
    last.mach >= DGB_CHUTE_ENVELOPE.minMach - 0.5 &&
    last.mach <= DGB_CHUTE_ENVELOPE.maxMach &&
    last.dynamicPressure >= DGB_CHUTE_ENVELOPE.minQPa * 0.5 &&
    last.dynamicPressure <= DGB_CHUTE_ENVELOPE.maxQPa;

  return {
    rows,
    duration: t,
    reached,
    last,
    peakCenterC: Math.max(...rows.map((r) => r.centerC)),
    peakShoulderC: Math.max(...rows.map((r) => r.shoulderC)),
    peakQConv: Math.max(...rows.map((r) => r.qConv)),
    peakQRad: Math.max(...rows.map((r) => r.qRad)),
    peakQTotal: Math.max(...rows.map((r) => r.qCenter)),
    peakDecelG: Math.max(...rows.map((r) => r.loadG)),
    extractionMach: last.mach,
    extractionQPa: last.dynamicPressure,
    pathfinderChuteEnvelopeOk,
  };
}

function integrateLowAltDescent(
  entryLast: EntryRow,
  count: number,
  probeKg: number,
  chuteM: number,
  probeChuteM: number,
  carrierDryKg: number,
  chuteCd: number,
  o: FlightOptions
) {
  const corotate = MARS.rotation * (MARS.radius + o.extractionAltM) * Math.cos(rad(o.inclinationDeg));
  let s = [0, o.extractionAltM, entryLast.vt - corotate, entryLast.vr];
  let t = 0;
  let remaining = count;
  let nextRelease: number | null = null;
  let releaseTime: number | null = null;
  const bodyCdA = 0.4 * 0.12;
  const releases: { id: number; t: number; state: number[] }[] = [];
  const rows: DescentRow[] = [];

  const makeRow = (time: number, st: number[], mass: number, chute: number, areaCd: number): DescentRow => {
    const rho = o.rho0 * Math.exp(-Math.max(0, st[1]) / o.scaleHeightM);
    const rx = st[2] - o.windMps;
    const vAir = Math.hypot(rx, st[3]);
    const q = 0.5 * rho * vAir * vAir;
    const canopyDragN = q * areaCd;
    return {
      t: time,
      x: st[0],
      alt: Math.max(0, st[1]),
      vx: st[2],
      vy: st[3],
      v: Math.hypot(st[2], st[3]),
      verticalSpeed: -st[3],
      mass,
      chute,
      mach: vAir / marsSpeedOfSound(st[1]),
      dynamicPressure: q,
      canopyDragN,
      loadG: canopyDragN / mass / MARS.gEarth,
    };
  };

  const deriv = (mass: number, areaCd: number) => (st: number[]) => {
    const [, h, vx, vy] = st;
    const rho = o.rho0 * Math.exp(-Math.max(0, h) / o.scaleHeightM);
    const rx = vx - o.windMps;
    const v = Math.hypot(rx, vy);
    const k = (0.5 * rho * v * areaCd) / mass;
    const g = MARS.mu / (MARS.radius + Math.max(0, h)) ** 2;
    return [vx, vy, -k * rx, -g - k * vy];
  };

  rows.push(makeRow(0, s, carrierDryKg + remaining * probeKg, 0, bodyCdA));

  while (t < 4000 && s[1] > 0) {
    let dt = Math.max(0.4, Math.min(0.5, o.sampleStep));
    if (nextRelease !== null) dt = Math.min(dt, Math.max(1e-5, nextRelease - t));
    const prev = s;
    const prevT = t;
    const chute = clamp((t - 1) / o.inflateSec, 0, 1);
    const mass = carrierDryKg + remaining * probeKg;
    const areaCd = bodyCdA + chuteCd * ((Math.PI * chuteM * chuteM) / 4) * chute;

    s = rk4(s, dt, deriv(mass, areaCd));
    t += dt;

    if (releaseTime === null && s[1] <= o.releaseAltM) {
      const f = clamp((prev[1] - o.releaseAltM) / (prev[1] - s[1]), 0, 1);
      s = s.map((v, i) => prev[i] + f * (v - prev[i]));
      t = prevT + f * dt;
      releaseTime = t;
      nextRelease = t;
    }

    if (remaining > 0 && nextRelease !== null && t >= nextRelease - 1e-6 && s[1] > 0) {
      const id = count - remaining + 1;
      releases.push({ id, t, state: s.slice() });
      remaining--;
      nextRelease = remaining > 0 ? t + o.releaseCadenceSec : null;
    }

    if (s[1] <= 0) {
      const f = clamp(prev[1] / (prev[1] - s[1]), 0, 1);
      s = s.map((v, i) => prev[i] + f * (v - prev[i]));
      t = prevT + dt * f;
      s[1] = 0;
    }
    const postMass = carrierDryKg + remaining * probeKg;
    const postAreaCd = bodyCdA + chuteCd * ((Math.PI * chuteM * chuteM) / 4) * clamp((t - 1) / o.inflateSec, 0, 1);
    rows.push(makeRow(t, s, postMass, clamp((t - 1) / o.inflateSec, 0, 1), postAreaCd));
  }

  // Integrate each released probe separately
  const probes: ProbeDescentResult[] = releases.map((rel) => {
    let ps = rel.state.slice();
    let pt = rel.t;
    const pRows: DescentRow[] = [makeRow(pt, ps, probeKg, 0, 0.4 * 0.008)];
    const pAreaChute = chuteCd * ((Math.PI * probeChuteM * probeChuteM) / 4);
    const pBodyCdA = 0.4 * 0.008;

    while (pt - rel.t < 4000 && ps[1] > 0) {
      const dt = Math.max(0.4, Math.min(0.5, o.sampleStep));
      const prev = ps;
      const prevT = pt;
      const chute = clamp((pt - rel.t - o.probeDelaySec) / o.inflateSec, 0, 1);
      const areaCd = pBodyCdA + pAreaChute * chute;
      ps = rk4(ps, dt, deriv(probeKg, areaCd));
      pt += dt;

      if (ps[1] <= 0) {
        const f = clamp(prev[1] / (prev[1] - ps[1]), 0, 1);
        ps = ps.map((v, i) => prev[i] + f * (v - prev[i]));
        pt = prevT + dt * f;
        ps[1] = 0;
      }
      const postChute = clamp((pt - rel.t - o.probeDelaySec) / o.inflateSec, 0, 1);
      pRows.push(makeRow(pt, ps, probeKg, postChute, pBodyCdA + pAreaChute * postChute));
    }

    const lastP = pRows[pRows.length - 1];
    const openRow = pRows.find((r) => r.chute > 0.05) ?? pRows[0];
    return {
      id: rel.id,
      releaseT: rel.t,
      impactT: lastP.t,
      impactSpeedMps: lastP.v,
      impactVerticalMps: lastP.verticalSpeed,
      impactAngleDeg: deg(Math.atan2(Math.abs(lastP.vx), Math.max(1e-6, lastP.verticalSpeed))),
      peakCanopyDragN: Math.max(...pRows.map((r) => r.canopyDragN)),
      openingMach: openRow.mach,
      openingQPa: openRow.dynamicPressure,
      rows: pRows,
    };
  });

  return {
    duration: t,
    unreleased: remaining,
    rows,
    releases: releases.map((r) => ({ id: r.id, t: r.t, alt: r.state[1], vx: r.state[2], vy: r.state[3] })),
    probes,
    carrierImpactV: rows[rows.length - 1].v,
  };
}

function searchGroundTarget(params: { orbitKm: number; coastAngle: number; flightSeconds: number; options: FlightOptions }) {
  const { orbitKm, coastAngle, flightSeconds, options: o } = params;
  const r = MARS.radius + orbitKm * 1000;
  const period = 2 * Math.PI * Math.sqrt(r ** 3 / MARS.mu);
  const incl = rad(o.inclinationDeg);
  const targetLat = rad(o.targetLatDeg);
  const targetLon = rad(o.targetLonDeg);
  const u0 = rad(o.initialArgumentDeg);
  const lon0 = rad(o.initialLongitudeDeg);

  let best: TargetCandidate | null = null;
  const candidates: TargetCandidate[] = [];

  const better = (a: TargetCandidate, b: TargetCandidate | null) => {
    if (!b) return true;
    const aMet = a.missKm <= o.targetToleranceKm;
    const bMet = b.missKm <= o.targetToleranceKm;
    if (aMet !== bMet) return aMet;
    return a.missKm < b.missKm;
  };

  for (let orbit = o.minOrbits; orbit <= o.maxOrbits; orbit++) {
    let orbitBest: TargetCandidate | null = null;
    const evalFrac = (fraction: number): TargetCandidate => {
      const wait = (orbit + fraction) * period;
      const u = u0 + fraction * 2 * Math.PI + coastAngle;
      const lat = Math.asin(Math.sin(incl) * Math.sin(u));
      const lon = lon0 + Math.atan2(Math.cos(incl) * Math.sin(u), Math.cos(u)) - MARS.rotation * (wait + flightSeconds);
      const cosAng = clamp(Math.sin(lat) * Math.sin(targetLat) + Math.cos(lat) * Math.cos(targetLat) * Math.cos(lon - targetLon), -1, 1);
      const missKm = (MARS.radius * Math.acos(cosAng)) / 1000;
      return {
        orbit,
        orbitsElapsed: orbit + fraction,
        waitSec: wait,
        landingLat: deg(lat),
        landingLon: wrapDegrees(deg(lon)),
        missKm,
        burnArgumentDeg: wrapDegrees(deg(u0 + fraction * 2 * Math.PI)),
      };
    };

    const coarseSamples = orbit === o.maxOrbits ? 1 : 90;
    let bestFrac = 0;
    for (let k = 0; k < coarseSamples; k++) {
      const fraction = k / coarseSamples;
      const row = evalFrac(fraction);
      if (better(row, orbitBest)) {
        orbitBest = row;
        bestFrac = fraction;
      }
    }
    if (orbit < o.maxOrbits) {
      const span = 1 / coarseSamples;
      for (let m = -6; m <= 6; m++) {
        const f = ((bestFrac + (m / 6) * span) % 1 + 1) % 1;
        const row = evalFrac(f);
        if (better(row, orbitBest)) orbitBest = row;
      }
    }
    if (orbitBest) {
      candidates.push(orbitBest);
      if (better(orbitBest, best)) best = orbitBest;
    }
  }

  const latitudeReachable = Math.abs(o.targetLatDeg) <= Math.min(Math.abs(o.inclinationDeg), 180 - Math.abs(o.inclinationDeg));
  const fallback: TargetCandidate = best ?? {
    orbit: o.minOrbits,
    orbitsElapsed: o.minOrbits,
    waitSec: o.minOrbits * period,
    landingLat: 0,
    landingLon: 0,
    missKm: 9999,
    burnArgumentDeg: 0,
  };

  return {
    period,
    candidates,
    best: fallback,
    matched: latitudeReachable && fallback.missKm <= o.targetToleranceKm,
    latitudeReachable,
  };
}

export function computeThermalSoak(rows: EntryRow[], o: FlightOptions, ed: EntryDesignParams): ThermalSoakResult {
  const thicknessM = o.tpsThicknessM;
  let center: [number, number, number] = [o.initialTempK, o.initialTempK, 0];
  let shoulder: [number, number, number] = [o.initialTempK, o.initialTempK, 0];
  let peakSurfaceC = o.initialTempK - 273.15;
  let peakBulkC = peakSurfaceC;
  let heatLoadCenter = 0;
  let heatLoadShoulder = 0;
  const trace: { t: number; surfaceC: number; bulkC: number; minRemainingMm: number }[] = [
    { t: 0, surfaceC: peakSurfaceC, bulkC: peakBulkC, minRemainingMm: thicknessM * 1000 },
  ];

  const stepFn = (dt: number, qc: number, qs: number, t: number) => {
    center = ablativeStep(center, qc, dt, o);
    shoulder = ablativeStep(shoulder, qs, dt, o);
    const sC = Math.max(center[0], shoulder[0]) - 273.15;
    const bC = Math.max(center[1], shoulder[1]) - 273.15;
    peakSurfaceC = Math.max(peakSurfaceC, sC);
    peakBulkC = Math.max(peakBulkC, bC);
    const remMm = (thicknessM - Math.max(center[2], shoulder[2])) * 1000;
    trace.push({ t, surfaceC: sC, bulkC: bC, minRemainingMm: remMm });
  };

  for (let i = 1; i < rows.length; i++) {
    const dt = rows[i].t - rows[i - 1].t;
    if (dt <= 0) continue;
    const qc = rows[i].qCenter * ed.fluxFactor;
    const qs = rows[i].qShoulder * ed.fluxFactor;
    stepFn(dt, qc, qs, rows[i].t);
    heatLoadCenter += qc * dt;
    heatLoadShoulder += qs * dt;
  }

  const endT = rows[rows.length - 1]?.t ?? 0;
  const resFlux = ed.residualFluxKWm2 * 1000;
  for (let t = 0; t < ed.soakSec; ) {
    const dt = Math.min(2, ed.soakSec - t);
    t += dt;
    stepFn(dt, resFlux, resFlux, endT + t);
  }

  const minRemainingMm = trace[trace.length - 1].minRemainingMm;
  return {
    thicknessM,
    peakSurfaceC,
    peakBulkC,
    heatLoadCenterMJm2: heatLoadCenter / 1e6,
    heatLoadShoulderMJm2: heatLoadShoulder / 1e6,
    centerRecessionMm: center[2] * 1000,
    shoulderRecessionMm: shoulder[2] * 1000,
    minRemainingMm,
    modelLimitReached: minRemainingMm <= (o.surfaceLayerM + 0.0005) * 1000 + 1e-6,
    trace,
  };
}

export function computeCgStability(diameterM: number, ed: EntryDesignParams): CgStabilityResult {
  const nps = [ed.hypersonicNpD, ed.supersonicNpD, ed.transonicNpD];
  const limitingNeutralD = Math.min(...nps) - 3 * ed.sigmaD;
  const maxCgD = limitingNeutralD - ed.requiredMarginD;
  return {
    cgD: ed.cgD,
    cgM: ed.cgD * diameterM,
    limitingNeutralD,
    maxCgD,
    maxCgM: maxCgD * diameterM,
    lowerMarginD: limitingNeutralD - ed.cgD,
    surplusMarginD: maxCgD - ed.cgD,
    meets: maxCgD >= ed.cgD,
    nominalMarginsD: nps.map((np) => np - ed.cgD),
  };
}

export function computePenetrationCases(
  impactSpeedMps: number,
  probeKg: number,
  soil: SoilParams
): PenetrationCaseResult[] {
  const area = (Math.PI * soil.bodyDiameterM ** 2) / 4;
  const cosTheta = Math.cos(rad(soil.obliquityDeg));
  const normalSpeed = impactSpeedMps * cosTheta;

  const cases: {
    id: SoilCaseId;
    label: string;
    resistanceMPa: number;
    densityKgm3: number;
    dragCoeff: number;
    sandiaSNumber: number;
  }[] = [
    {
      id: 'sand',
      label: 'Soft Aeolian Sand',
      resistanceMPa: soil.sandResistanceMPa,
      densityKgm3: soil.sandDensityKgm3,
      dragCoeff: soil.sandDragCoeff,
      sandiaSNumber: soil.sandSNumber,
    },
    {
      id: 'soil',
      label: 'Cohesive Duricrust / Hard Soil',
      resistanceMPa: soil.soilResistanceMPa,
      densityKgm3: soil.soilDensityKgm3,
      dragCoeff: soil.soilDragCoeff,
      sandiaSNumber: soil.soilSNumber,
    },
    {
      id: 'sandstone',
      label: 'Fractured Basaltic Sandstone',
      resistanceMPa: soil.sandstoneResistanceMPa,
      densityKgm3: soil.sandstoneDensityKgm3,
      dragCoeff: soil.sandstoneDragCoeff,
      sandiaSNumber: soil.sandstoneSNumber,
    },
  ];

  return cases.map((c) => {
    const rPa = c.resistanceMPa * 1e6;
    const a = rPa * area; // Static bearing force N
    const b = 0.5 * c.densityKgm3 * c.dragCoeff * area; // Inertial drag factor kg/m
    const ponceletDepthM =
      normalSpeed > 0 && a > 0 && b > 0 ? (probeKg / (2 * b)) * Math.log(1 + (b * normalSpeed * normalSpeed) / a) : 0;

    // Sandia / Young empirical equation (SAND97-2426 SI form, nose factor N=0.72):
    // D = 0.0008 * S * N * (m / A_m2)^0.7 * ln(1 + 2e-5 * v^2)
    const youngDepthM =
      normalSpeed > 0
        ? 0.0008 * c.sandiaSNumber * 0.72 * Math.pow(probeKg / area, 0.7) * Math.log(1 + 2e-5 * normalSpeed * normalSpeed)
        : 0;

    const peakForceN = a + b * normalSpeed * normalSpeed;
    const peakDecelG = peakForceN / probeKg / MARS.gEarth;
    const avgDecelMps2 = ponceletDepthM > 1e-5 ? (normalSpeed * normalSpeed) / (2 * ponceletDepthM) : 0;
    const stoppingTimeMs = avgDecelMps2 > 0 ? (normalSpeed / avgDecelMps2) * 1000 : 0;

    return {
      ...c,
      impactSpeedMps,
      normalSpeedMps: normalSpeed,
      ponceletDepthM,
      youngDepthM,
      peakDecelG,
      stoppingTimeMs,
      kineticEnergyJ: 0.5 * probeKg * normalSpeed * normalSpeed,
      exceedsProbeLength: ponceletDepthM > soil.probeLengthM,
      reachesSampleZone2to5Cm: ponceletDepthM >= 0.02,
    };
  });
}

export function computeScienceEval(m: MissionInputs, sci: ScienceInputs): ScienceEvaluationResult {
  const solHours = MARS.solSec / 3600;
  const availableSols = m.operationHours / solHours;
  const coversOneSol = m.operationHours >= solHours;
  const coversFiveSols = m.operationHours >= 5 * solHours;
  const screenLoadWh = m.averageW * m.operationHours;
  // Additional thermal control heater estimate when enclosure is kept above -5 °C against -60 °C Martian soil
  const deltaT = Math.max(0, sci.enclosureTempC - -60);
  const heaterPowerW = (sci.heaterDutyPct / 100) * (0.012 * deltaT);
  const heaterLoadWh = heaterPowerW * m.operationHours;
  const totalEnergyRequiredWh = screenLoadWh + heaterLoadWh;
  const residualEnergyWh = m.energyWh - totalEnergyRequiredWh;
  const averagePowerCeilingW = m.operationHours > 0 ? m.energyWh / m.operationHours : 0;

  const sipm = SIPM_CATALOG.find((s) => s.id === sci.sipmId) ?? SIPM_CATALOG[0];
  // SiPM dark count doubles roughly every 8 K from 21 °C reference
  const dcrScale = Math.pow(2, (sci.enclosureTempC - 21) / 8);
  const sipmDarkCountHz = sipm.darkCount21CKhz * 1000 * dcrScale;
  const sipmGainStabilityOk =
    sci.enclosureTempC >= sipm.operatingTempC[0] && sci.enclosureTempC <= sipm.operatingTempC[1];

  return {
    solHours,
    availableSols,
    coversOneSol,
    coversFiveSols,
    screenLoadWh,
    heaterLoadWh,
    totalEnergyRequiredWh,
    residualEnergyWh,
    averagePowerCeilingW,
    sipmName: `${sipm.vendor} ${sipm.partNumber}`,
    sipmDarkCountHz,
    sipmGainStabilityOk,
    sipmThermalLimitC: sipm.operatingTempC,
  };
}

export function computeLinkBudget(m: MissionInputs): LinkBudgetResult {
  const fsplDb = 32.44 + 20 * Math.log10(m.frequencyMHz) + 20 * Math.log10(m.rangeKm);
  const atmLossDb = m.lossDb;
  const eirpDbm = 10 * Math.log10(m.rfW * 1000) + m.txGain;
  const rxDbm = eirpDbm + m.rxGain - fsplDb - atmLossDb;
  const linkMarginDb = rxDbm - m.receiverDbm;
  const txDcW = m.rfW / m.paEfficiency;
  const txWhPerHour = txDcW * (m.dutySec / m.periodSec);
  // Representative 400 km orbit pass above 15 deg elevation mask (~8.2 min pass)
  const passDurationMin = 6.5 + (m.rangeKm / 400) * 1.7;
  // Adaptive UHF rate (8 kbps base up to 128 kbps when margin > 18 dB)
  const dataRateKbps = linkMarginDb >= 20 ? 128 : linkMarginDb >= 14 ? 64 : linkMarginDb >= 8 ? 32 : linkMarginDb >= 3 ? 8 : 0;
  const dataPerPassMB = (dataRateKbps * 1000 * passDurationMin * 60) / 8 / 1e6;
  const bufferPassesToClear = dataPerPassMB > 0 ? m.bufferMB / dataPerPassMB : Infinity;

  return {
    fsplDb,
    atmLossDb,
    eirpDbm,
    rxDbm,
    linkMarginDb,
    txDcW,
    txWhPerHour,
    passDurationMin,
    dataRateKbps,
    dataPerPassMB,
    bufferPassesToClear,
  };
}

export function runFreyaSimulation(state: FreyaSimulationState): FlightSimulationResult {
  const { configKey, mission: m, flight: o, entryDesign, soil, science } = state;
  const warnings: string[] = [];

  try {
    if (!(m.wetKg > 0 && m.probeKg > 0 && m.count >= 1 && m.count <= 7 && m.count * m.probeKg < m.wetKg)) {
      throw new Error('Probe count × probe mass must be strictly less than vehicle wet mass.');
    }
    if (!(m.orbitKm >= 150 && m.periapsisKm > 0 && m.periapsisKm < m.orbitKm)) {
      throw new Error('Orbit altitude must be >= 150 km and strictly above periapsis.');
    }
    if (!(o.releaseAltM < o.extractionAltM && o.releaseAltM > 0 && o.tpsThicknessM > o.surfaceLayerM + 0.0005)) {
      throw new Error('Release altitude must be below extraction altitude, and TPS thickness > surface layer.');
    }

    const opts: FlightOptions = { ...o, entryCd: o.entryCd || 1.5 };
    const ra = MARS.radius + m.orbitKm * 1000;
    const rp = MARS.radius + m.periapsisKm * 1000;
    const a = (ra + rp) / 2;
    const vc = Math.sqrt(MARS.mu / ra);
    const requiredDv = vc - Math.sqrt(MARS.mu * (2 / ra - 1 / a));
    const dvWithReserveRequired = requiredDv * (1 + opts.propReservePct / 100);

    const rightSizedN2 = computeRightSizedNitrogen(m.wetKg, opts, configKey);
    const gas = gasBudget(m.wetKg, opts, configKey);
    const scadDerived = evaluateScadGeometry(state, gas.effectiveTankLitres);
    const isp = configKey === 'A' ? opts.Aisp : opts.Bisp;
    const burnMass = m.wetKg - gas.sepKg - gas.slewKg;
    const nominalPropKg = rocketPropellant(burnMass, requiredDv, isp);
    const reservePropKg = rocketPropellant(burnMass, dvWithReserveRequired, isp);

    const massBudget = computeCoupledMassBudget({
      configKey,
      mission: m,
      flight: opts,
      scadDerived,
      nominalPropKg,
      rightSizedN2,
    });

    const thrustN = configKey === 'A' ? opts.AthrustN : (nominalPropKg * isp * MARS.gEarth) / opts.BburnSec;
    const burnDuration = configKey === 'A' ? opts.AimpulseNs / opts.AthrustN : opts.BburnSec;

    const burn = integrateBurn({ orbitKm: m.orbitKm, wetKg: burnMass, thrustN, burnSec: burnDuration, isp });
    const coast = coastToInterface(burn.state, burn.periapsisKm);

    const moduleDryKg = configKey === 'A' ? opts.moduleDryA : opts.moduleDryB;
    const carrierDryKg = configKey === 'A' ? opts.carrierDryA : opts.carrierDryB;
    const entryMassKg = burn.state[4] - gas.heatSlewKg - moduleDryKg - Math.max(0, gas.initialKg - gas.totalManeuverKg);

    if (entryMassKg <= carrierDryKg + m.count * m.probeKg) {
      throw new Error('Propulsion + TPS + module dry mass leaves insufficient mass for carrier & probes.');
    }

    const bFuelKg = configKey === 'B' ? burn.propellant / (1 + opts.BoxidizerFuel) : null;
    const bOxidizerKg = configKey === 'B' ? (burn.propellant * opts.BoxidizerFuel) / (1 + opts.BoxidizerFuel) : null;

    const cgStability = computeCgStability(m.diameterM, entryDesign);
    const scienceEval = computeScienceEval(m, science);
    const linkEval = computeLinkBudget(m);

    const terminalFn = (mass: number, diam: number) =>
      Math.sqrt((2 * mass * MARS.surfaceG) / (m.rho * m.cd * ((Math.PI * diam * diam) / 4)));

    const areaM2 = (Math.PI * m.diameterM * m.diameterM) / 4;
    const screening = {
      circularV: vc,
      ballisticCoeff: m.wetKg / (1.5 * areaM2),
      areaM2,
      probeTerminalMps: terminalFn(m.probeKg, m.probeChuteM),
      pcmTerminalMps: terminalFn(m.suspendedKg || m.wetKg, m.pcmChuteM),
      torqueNm: m.jetN * m.leverM,
      alphaRadS2: (m.jetN * m.leverM) / m.inertia,
      slew90Sec: 2 * Math.sqrt(Math.PI / 2 / ((m.jetN * m.leverM) / m.inertia)),
    };

    if (!coast.reached) {
      warnings.push('De-orbit burn does not intersect the 125 km Mars atmospheric entry interface.');
      const arrival = marsArrival(m.orbitKm, 600);
      return {
        valid: true,
        configKey,
        warnings,
        requiredDv,
        deliveredDv: burn.idealDv,
        dvWithReserveRequired,
        dvMarginMps: burn.idealDv - dvWithReserveRequired,
        nominalPropKg,
        reservePropKg,
        propellantUsedKg: burn.propellant,
        bFuelKg,
        bOxidizerKg,
        entryMassKg,
        moduleDryKg,
        carrierDryKg,
        gas,
        scadDerived,
        massBudget,
        arrival,
        burn,
        coast,
        times: {
          approachStart: arrival.approachTime,
          captureTime: arrival.captureTime,
          separationStart: 0,
          separationEnd: gas.clearanceSec,
          alignStart: 600 - gas.slewSec - 5,
          burnStart: 600,
          burnEnd: 600 + burnDuration,
          heatAlignStart: 600 + burnDuration,
          heatAlignEnd: 600 + burnDuration + gas.heatSlewSec,
          moduleDetached: 600 + burnDuration + gas.heatSlewSec + 5,
          entryStart: 600 + burnDuration + 100,
          descentStart: 600 + burnDuration + 300,
          carrierLanding: 600 + burnDuration + 500,
          lastProbeImpact: 600 + burnDuration + 500,
          missionFlightEnd: 600 + burnDuration + 500,
        },
        cgStability,
        penetration: computePenetrationCases(screening.probeTerminalMps, m.probeKg, soil),
        scienceEval,
        linkEval,
        screening,
      };
    }

    const entry = integrateEntry(coast, entryMassKg, m.diameterM, opts);
    const thermalSoak = computeThermalSoak(entry.rows, opts, entryDesign);

    if (!entry.reached) {
      warnings.push('Capsule skips out or fails to descend to the carrier extraction altitude.');
    }

    const descent = integrateLowAltDescent(entry.last, m.count, m.probeKg, m.pcmChuteM, m.probeChuteM, carrierDryKg, m.cd, opts);
    const firstImpact = descent.probes[0]?.rows[descent.probes[0].rows.length - 1];
    const flightSeconds = burnDuration + coast.duration + entry.duration + (firstImpact?.t ?? descent.duration);
    const extraAngle = (firstImpact?.x ?? 0) / MARS.radius;

    const target = searchGroundTarget({
      orbitKm: m.orbitKm,
      coastAngle: entry.last.theta + extraAngle,
      flightSeconds,
      options: opts,
    });

    const leakageKg = gas.initialKg * (1 - Math.exp((-opts.leakPctDay / 100) * (target.best.waitSec / 86400)));
    gas.leakageKg = leakageKg;
    gas.remainingKg = gas.initialKg - gas.totalManeuverKg - leakageKg;
    gas.remainingBar = gas.pressureForMass(Math.max(0, gas.remainingKg));
    gas.reserveKg = gas.remainingKg - gas.minimumKg;

    const burnStart = target.best.waitSec;
    const alignStart = burnStart - gas.slewSec - 5;
    const entryStart = burnStart + burnDuration + coast.duration;
    const descentStart = entryStart + entry.duration;
    const carrierLanding = descentStart + descent.duration;
    const lastProbeImpact = descentStart + Math.max(0, ...descent.probes.map((p) => p.impactT));
    const missionFlightEnd = Math.max(carrierLanding, lastProbeImpact);

    const arrival = marsArrival(m.orbitKm, burnStart);
    const times = {
      approachStart: arrival.approachTime,
      captureTime: arrival.captureTime,
      separationStart: 0,
      separationEnd: gas.clearanceSec,
      alignStart,
      burnStart,
      burnEnd: burnStart + burnDuration,
      heatAlignStart: burnStart + burnDuration,
      heatAlignEnd: burnStart + burnDuration + gas.heatSlewSec,
      moduleDetached: burnStart + burnDuration + gas.heatSlewSec + 5,
      entryStart,
      descentStart,
      carrierLanding,
      lastProbeImpact,
      missionFlightEnd,
    };

    const installedDv =
      configKey === 'A'
        ? burn.idealDv
        : isp * MARS.gEarth * Math.log(burnMass / Math.max(0.1, burnMass - reservePropKg));
    const dvMarginMps = installedDv - dvWithReserveRequired;
    if (dvMarginMps < 0) {
      warnings.push(
        `Installed Δv (${installedDv.toFixed(1)} m/s) is below the ${opts.propReservePct}% planning demand (${dvWithReserveRequired.toFixed(1)} m/s).`
      );
    }
    if (gas.reserveKg < 0) {
      warnings.push('Cold-gas N₂ tank drops below minimum regulated pressure.');
    }
    if (!target.matched) {
      warnings.push(`Target miss (${target.best.missKm.toFixed(1)} km) exceeds ${opts.targetToleranceKm} km tolerance.`);
    }
    if (!cgStability.meets) {
      warnings.push(`CG location (${cgStability.cgD.toFixed(3)}D) violates 3σ static stability envelope (max ${cgStability.maxCgD.toFixed(3)}D).`);
    }
    if (thermalSoak.minRemainingMm < entryDesign.minResidualMm) {
      warnings.push(`Residual TPS thickness (${thermalSoak.minRemainingMm.toFixed(2)} mm) is below ${entryDesign.minResidualMm} mm minimum.`);
    }
    if (thermalSoak.peakBulkC > entryDesign.bulkLimitC) {
      warnings.push(`TPS bondline bulk temp (${thermalSoak.peakBulkC.toFixed(1)} °C) exceeds ${entryDesign.bulkLimitC} °C limit.`);
    }
    if (descent.unreleased > 0) {
      warnings.push(`${descent.unreleased} probe(s) failed to deploy before carrier touchdown.`);
    }

    if (!scadDerived.allPassed) {
      const failedCount = scadDerived.assertions.filter((a) => !a.passed).length;
      warnings.push(`${failedCount} OpenSCAD geometric assertion(s) failed clearance checks.`);
    }
    if (!massBudget.closesWithinTarget) {
      warnings.push(
        `20%-margined mass budget exceeds ${massBudget.targetTotalWetKg.toFixed(1)} kg cap by ${Math.abs(massBudget.unallocatedReserveKg).toFixed(2)} kg.`
      );
    }

    const repImpactSpeed = descent.probes[0]?.impactSpeedMps ?? screening.probeTerminalMps;
    const penetration = computePenetrationCases(repImpactSpeed, m.probeKg, soil);

    return {
      valid: true,
      configKey,
      warnings,
      requiredDv,
      deliveredDv: installedDv,
      dvWithReserveRequired,
      dvMarginMps,
      nominalPropKg,
      reservePropKg,
      propellantUsedKg: burn.propellant,
      bFuelKg,
      bOxidizerKg,
      entryMassKg,
      moduleDryKg,
      carrierDryKg,
      gas,
      scadDerived,
      massBudget,
      arrival,
      burn,
      coast,
      entry,
      descent,
      target,
      times,
      thermalSoak,
      cgStability,
      penetration,
      scienceEval,
      linkEval,
      screening,
    };
  } catch (err) {
    const fallback = marsArrival(400, 600);
    const fallbackGas = gasBudget(Math.max(1, m.wetKg), o, configKey);
    const fallbackScad = evaluateScadGeometry(state, fallbackGas.effectiveTankLitres);
    const fallbackN2 = computeRightSizedNitrogen(Math.max(1, m.wetKg), o, configKey);
    const fallbackMass = computeCoupledMassBudget({
      configKey,
      mission: m,
      flight: o,
      scadDerived: fallbackScad,
      nominalPropKg: 0.7,
      rightSizedN2: fallbackN2,
    });
    return {
      valid: false,
      error: err instanceof Error ? err.message : String(err),
      configKey,
      warnings: [err instanceof Error ? err.message : String(err)],
      requiredDv: 0,
      deliveredDv: 0,
      dvWithReserveRequired: 0,
      dvMarginMps: 0,
      nominalPropKg: 0,
      reservePropKg: 0,
      propellantUsedKg: 0,
      bFuelKg: null,
      bOxidizerKg: null,
      entryMassKg: 0,
      moduleDryKg: 0,
      carrierDryKg: 0,
      gas: fallbackGas,
      scadDerived: fallbackScad,
      massBudget: fallbackMass,
      arrival: fallback,
      burn: { rows: [], duration: 0, thrustN: 0, isp: 0, propellant: 0, idealDv: 0, initialV: 0, finalV: 0, periapsisKm: 0, impulse: 0 },
      coast: { reached: false, rows: [], duration: 0, theta: 0, vr: 0, vt: 0, entryV: 0, flightPathDeg: 0 },
      times: {
        approachStart: 0,
        captureTime: 0,
        separationStart: 0,
        separationEnd: 10,
        alignStart: 10,
        burnStart: 20,
        burnEnd: 30,
        heatAlignStart: 30,
        heatAlignEnd: 40,
        moduleDetached: 45,
        entryStart: 50,
        descentStart: 100,
        carrierLanding: 150,
        lastProbeImpact: 150,
        missionFlightEnd: 150,
      },
      cgStability: computeCgStability(m.diameterM, entryDesign),
      penetration: computePenetrationCases(80, Math.max(0.5, m.probeKg), soil),
      scienceEval: computeScienceEval(m, science),
      linkEval: computeLinkBudget(m),
      screening: {
        circularV: 3360,
        ballisticCoeff: 25,
        areaM2: 0.5,
        probeTerminalMps: 80,
        pcmTerminalMps: 85,
        torqueNm: 0.025,
        alphaRadS2: 0.016,
        slew90Sec: 19.4,
      },
    };
  }
}

export function interpolateRows<T extends { t: number }>(rows: T[], t: number): T | null {
  if (!rows.length) return null;
  if (t <= rows[0].t) return { ...rows[0] };
  if (t >= rows[rows.length - 1].t) return { ...rows[rows.length - 1] };
  let lo = 0;
  let hi = rows.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (rows[mid].t <= t) lo = mid;
    else hi = mid;
  }
  const a = rows[lo];
  const b = rows[hi];
  const f = (t - a.t) / Math.max(1e-9, b.t - a.t);
  const out: Record<string, unknown> = { ...a };
  for (const k of Object.keys(a)) {
    const va = (a as Record<string, unknown>)[k];
    const vb = (b as Record<string, unknown>)[k];
    if (typeof va === 'number' && typeof vb === 'number') {
      out[k] = va + f * (vb - va);
    }
  }
  out.t = t;
  return out as T;
}

export function sampleTimelineFrame(
  sim: FlightSimulationResult,
  state: FreyaSimulationState,
  normTime: number
): TelemetryFrame {
  const u = clamp(normTime, 0, 1);
  const phase = TIMELINE_PHASES.find((p) => u >= p.startNorm && u <= p.endNorm) ?? TIMELINE_PHASES[TIMELINE_PHASES.length - 1];
  const phaseProgress = clamp((u - phase.startNorm) / Math.max(1e-6, phase.endNorm - phase.startNorm), 0, 1);

  const t = sim.times;
  // Map each normalized phase cleanly and monotonically onto real physical mission time
  let physicalTimeSec = 0;
  if (phase.id === 'rideshare') {
    physicalTimeSec = t.separationStart + phaseProgress * Math.max(30, t.separationEnd);
  } else if (phase.id === 'orient') {
    const s = Math.max(t.separationEnd, t.alignStart - 10);
    physicalTimeSec = s + phaseProgress * Math.max(10, t.burnStart - s);
  } else if (phase.id === 'deorbit') {
    physicalTimeSec = t.burnStart + phaseProgress * Math.max(20, t.entryStart - t.burnStart);
  } else if (phase.id === 'entry') {
    physicalTimeSec = t.entryStart + phaseProgress * Math.max(10, t.descentStart - t.entryStart);
  } else if (phase.id === 'extraction') {
    const firstRel = sim.descent?.releases[0]?.t ?? 15;
    physicalTimeSec = t.descentStart + phaseProgress * Math.min(firstRel, 12);
  } else if (phase.id === 'release') {
    const firstRel = sim.descent?.releases[0]?.t ?? 15;
    const lastRel = sim.descent?.releases[sim.descent.releases.length - 1]?.t ?? firstRel + 6;
    const startRel = Math.max(0, firstRel - 0.8);
    const maxDesc = sim.descent?.duration ?? lastRel + state.flight.probeDelaySec + state.flight.inflateSec + 1;
    const endRel = Math.min(
      maxDesc,
      lastRel + state.flight.probeDelaySec + state.flight.inflateSec + 0.8
    );
    physicalTimeSec = t.descentStart + startRel + phaseProgress * Math.max(2, endRel - startRel);
  } else if (phase.id === 'delivery') {
    const firstRel = sim.descent?.releases[0]?.t ?? 15;
    const lastRel = sim.descent?.releases[sim.descent.releases.length - 1]?.t ?? firstRel + 6;
    const maxDesc = sim.descent?.duration ?? lastRel + state.flight.probeDelaySec + state.flight.inflateSec + 1;
    const startRelAfter = Math.min(
      maxDesc,
      lastRel + state.flight.probeDelaySec + state.flight.inflateSec + 0.8
    );
    const startT = t.descentStart + startRelAfter;
    physicalTimeSec = startT + phaseProgress * Math.max(5, t.missionFlightEnd - startT);
  } else if (phase.id === 'science') {
    physicalTimeSec = t.missionFlightEnd + phaseProgress * 600;
  } else {
    physicalTimeSec = t.missionFlightEnd + 600 + phaseProgress * 600;
  }

  let capsuleStatus = 'Parking Orbit';
  if (phase.id === 'rideshare') {
    if (phaseProgress < 0.24) capsuleStatus = 'Mated to Host Stage 2 (Fairing Jettisoned)';
    else if (phaseProgress < 0.34) capsuleStatus = 'PAF Clamp-Band Release';
    else if (phaseProgress < 0.9) capsuleStatus = 'N₂ Cold-Gas Separation from Stage 2';
    else capsuleStatus = 'Clear of Host Stage 2';
  } else if (phase.id === 'orient') {
    capsuleStatus = 'N₂ RCS 90° Retro Attitude Slew';
  }
  let altM: number | null = state.mission.orbitKm * 1000;
  let speedMps: number | null = sim.burn.initialV;
  let mach: number | null = null;
  let loadG: number | null = 0;
  let qPa: number | null = 0;
  let heatFluxWm2: number | null = 0;
  let centerTempC: number | null = state.flight.initialTempK - 273.15;
  let shoulderTempC: number | null = centerTempC;
  let remainingTpsMm: number | null = state.flight.tpsThicknessM * 1000;

  if (physicalTimeSec >= t.burnStart && physicalTimeSec < t.burnEnd && sim.burn.rows.length) {
    const b = interpolateRows(sim.burn.rows, physicalTimeSec - t.burnStart);
    if (b) {
      capsuleStatus = 'Retrograde Burn';
      altM = b.alt;
      speedMps = b.v;
      loadG = sim.burn.thrustN / b.mass / MARS.gEarth;
    }
  } else if (physicalTimeSec >= t.burnEnd && physicalTimeSec < t.entryStart && sim.coast.rows.length) {
    const cRow = interpolateRows(sim.coast.rows, physicalTimeSec - t.burnEnd);
    if (cRow) {
      capsuleStatus = physicalTimeSec >= t.moduleDetached ? 'Coasting (Module Jettisoned)' : 'Coasting (Heat-Shield Slew)';
      altM = cRow.alt;
      speedMps = cRow.v;
    }
  } else if (physicalTimeSec >= t.entryStart && physicalTimeSec < t.descentStart && sim.entry?.rows.length) {
    const eRow = interpolateRows(sim.entry.rows, physicalTimeSec - t.entryStart);
    if (eRow) {
      capsuleStatus = `Atmospheric Entry (${eRow.flowRegime})`;
      altM = eRow.alt;
      speedMps = eRow.airV;
      mach = eRow.mach;
      loadG = eRow.loadG;
      qPa = eRow.dynamicPressure;
      heatFluxWm2 = eRow.qCenter;
      centerTempC = eRow.centerC;
      shoulderTempC = eRow.shoulderC;
      remainingTpsMm = eRow.minRemainingM * 1000;
    }
  } else if (physicalTimeSec >= t.descentStart) {
    if (phase.id === 'extraction') {
      if (phaseProgress < 0.14) {
        capsuleStatus = 'Extraction Gate Armed (Cover Seated)';
      } else if (phaseProgress < 0.34) {
        capsuleStatus = 'Chute Mortar Fired & Top Cover Ejected';
      } else {
        capsuleStatus = 'Carrier Extracted · Aeroshell Discarded';
      }
    } else {
      capsuleStatus = 'Aeroshell Discarded';
    }
    altM = null;
    speedMps = null;
    loadG = null;
    qPa = null;
    heatFluxWm2 = null;
  }

  const dtDescent = physicalTimeSec - t.descentStart;
  let carrierStatus: 'stowed' | 'descending' | 'landed' = 'stowed';
  let carrierAltM = state.flight.extractionAltM;
  let carrierSpeedMps = 0;
  let carrierChuteOpen = 0;

  if (sim.descent && dtDescent >= 0) {
    const lastC = sim.descent.rows[sim.descent.rows.length - 1];
    if (dtDescent >= lastC.t - 1e-4) {
      carrierStatus = 'landed';
      carrierAltM = 0;
      carrierSpeedMps = 0;
      carrierChuteOpen = 1;
    } else {
      const cSample = interpolateRows(sim.descent.rows, dtDescent);
      if (cSample) {
        carrierStatus = 'descending';
        carrierAltM = cSample.alt;
        carrierSpeedMps = cSample.v;
        carrierChuteOpen = cSample.chute;
      }
    }
  }

  const probes = Array.from({ length: state.mission.count }, (_, idx) => {
    const id = idx + 1;
    const track = sim.descent?.probes.find((p) => p.id === id);
    if (!track || dtDescent < track.releaseT) {
      return {
        id,
        status: 'stowed' as const,
        altM: carrierAltM,
        speedMps: carrierSpeedMps,
        xOffsetM: 0,
        chuteOpen: 0,
        dtSinceReleaseSec: 0,
        impactSpeedMps: null,
      };
    }
    const dtSinceReleaseSec = Math.max(0, dtDescent - track.releaseT);
    if (dtDescent >= track.impactT - 1e-4) {
      return {
        id,
        status: 'landed' as const,
        altM: 0,
        speedMps: 0,
        xOffsetM: track.rows[track.rows.length - 1].x,
        chuteOpen: 1,
        dtSinceReleaseSec,
        impactSpeedMps: track.impactSpeedMps,
      };
    }
    const pRow = interpolateRows(track.rows, dtDescent);
    const chuteOpen = dtSinceReleaseSec <= state.flight.probeDelaySec ? 0 : (pRow?.chute ?? 0);
    return {
      id,
      status: 'descending' as const,
      altM: pRow?.alt ?? 0,
      speedMps: pRow?.v ?? 0,
      xOffsetM: pRow?.x ?? 0,
      chuteOpen,
      dtSinceReleaseSec,
      impactSpeedMps: null,
    };
  });

  const jetsActive = {
    separation: phase.id === 'rideshare' && phaseProgress >= 0.32 && phaseProgress <= 0.9,
    retroSlew: physicalTimeSec >= t.alignStart && physicalTimeSec <= t.alignStart + sim.gas.slewSec,
    heatSlew: physicalTimeSec >= t.heatAlignStart && physicalTimeSec <= t.heatAlignEnd,
    decel: physicalTimeSec >= t.burnStart && physicalTimeSec <= t.burnEnd,
  };

  const ramp = (start: number, dur: number) => (dur > 0 ? clamp((physicalTimeSec - start) / dur, 0, 1) : 0);
  const gasConsumedKg =
    sim.gas.sepKg * ramp(0, sim.gas.sepSec) +
    sim.gas.slewKg * ramp(t.alignStart, sim.gas.slewSec) +
    sim.gas.heatSlewKg * ramp(t.heatAlignStart, sim.gas.heatSlewSec);
  const gasRemainingBar = sim.gas.pressureForMass(Math.max(0, sim.gas.initialKg - gasConsumedKg));

  // Cumulative status payload bits (9 bits for Config A, 13 bits for Config B)
  const bitCount = state.mission.count > 3 ? 13 : 9;
  const statusBits = Array(bitCount).fill(0);
  if (u > 0.005) statusBits[0] = 1; // Bit 0: Health check (while mated on Host Stage 2)
  if (phase.id !== 'rideshare' || phaseProgress > 0.55) statusBits[1] = 1; // Bit 1: Host Stage 2 cold-gas separation
  if (u > 0.19) statusBits[2] = 1; // Bit 2: Retro burn attitude established
  if (u > 0.29) statusBits[3] = 1; // Bit 3: Retrograde burn confirmed
  if (u > 0.54) statusBits[4] = 1; // Bit 4: Carrier extracted
  probes.forEach((p, idx) => {
    const bitIdx = idx < 3 ? 5 + idx : 6 + idx;
    if (p.status !== 'stowed' && bitIdx < bitCount) statusBits[bitIdx] = 1;
  });
  if (carrierStatus === 'landed') statusBits[8] = 1; // Bit 8: Carrier on surface

  const telemetryEdac = encodeCumulativeTelemetryEdac(statusBits);

  return {
    normTime: u,
    phase,
    phaseProgress,
    physicalTimeSec,
    capsuleStatus,
    altM,
    speedMps,
    mach,
    loadG,
    qPa,
    heatFluxWm2,
    centerTempC,
    shoulderTempC,
    remainingTpsMm,
    gasRemainingBar,
    gasConsumedKg,
    jetsActive,
    moduleAttached: physicalTimeSec < t.moduleDetached,
    coverEjected: phase.id === 'extraction' ? phaseProgress >= 0.14 : u > 0.62,
    carrierStatus,
    carrierAltM,
    carrierSpeedMps,
    carrierChuteOpen,
    probes,
    statusBits,
    telemetryEdac,
  };
}

/**
 * Computes ITU-T G.704 CRC-4 (polynomial x^4 + x + 1, mask 0x3) over an arbitrary bit array.
 */
function computeCrc4(bits: number[]): number {
  let crc = 0;
  for (const bit of bits) {
    const msb = (crc >> 3) & 1;
    crc = ((crc << 1) & 0xf) | (bit & 1);
    if (msb) crc ^= 0x3;
  }
  for (let i = 0; i < 4; i++) {
    const msb = (crc >> 3) & 1;
    crc = (crc << 1) & 0xf;
    if (msb) crc ^= 0x3;
  }
  return crc & 0xf;
}

/**
 * Encodes the cumulative mission-status word with Extended Hamming SECDED
 * (Single-Error Correction, Double-Error Detection) + 4-bit CRC-4 burst detection.
 * - Config A (9 payload bits): SECDED Hamming(14,9) [P1,P2,P4,P8,P_ov] + CRC-4 = 18-bit frame
 * - Config B (13 payload bits): SECDED Hamming(19,13) [P1,P2,P4,P8,P16,P_ov] + CRC-4 = 23-bit frame
 */
export function encodeCumulativeTelemetryEdac(dataBits: number[]): TelemetryEdacInfo {
  const k = dataBits.length;
  let r = 0;
  while ((1 << r) < k + r + 1) r++;
  const nHamming = k + r;

  // 1-indexed Hamming codeword array (positions 1..nHamming)
  const cw = Array<number>(nHamming + 1).fill(0);
  let dataIdx = 0;
  for (let pos = 1; pos <= nHamming; pos++) {
    if ((pos & (pos - 1)) !== 0) {
      cw[pos] = dataBits[dataIdx++] ? 1 : 0;
    }
  }

  // Compute even Hamming parity bits at powers of 2
  const eccBits: { label: string; value: number; role: 'SEC' | 'DED' }[] = [];
  for (let j = 0; j < r; j++) {
    const pPos = 1 << j;
    let parity = 0;
    for (let pos = 1; pos <= nHamming; pos++) {
      if (pos !== pPos && (pos & pPos) !== 0) parity ^= cw[pos];
    }
    cw[pPos] = parity;
    eccBits.push({ label: `P${pPos}`, value: parity, role: 'SEC' });
  }

  // Overall even parity bit P_ov for Double-Error Detection (SECDED)
  let pAll = 0;
  for (let pos = 1; pos <= nHamming; pos++) pAll ^= cw[pos];
  eccBits.push({ label: 'P_ov', value: pAll, role: 'DED' });

  const secdedCodeword = [...cw.slice(1), pAll];
  const crcVal = computeCrc4(secdedCodeword);
  const crcBits = [3, 2, 1, 0].map((shift) => ({
    label: `C${shift}`,
    value: (crcVal >> shift) & 1,
  }));

  const fullFrameBits = [...secdedCodeword, ...crcBits.map((c) => c.value)];
  let frameInt = 0;
  for (const b of fullFrameBits) frameInt = (frameInt * 2) + (b & 1);
  const hexDigits = Math.ceil(fullFrameBits.length / 4);
  const frameHex = `0x${frameInt.toString(16).toUpperCase().padStart(hexDigits, '0')}`;

  return {
    scheme: `SECDED Hamming(${nHamming + 1},${k}) + CRC-4`,
    dataBits: k,
    eccBits,
    crcBits,
    secdedCodeword,
    fullFrameBits,
    totalFrameBits: fullFrameBits.length,
    crcHex: `0x${crcVal.toString(16).toUpperCase()}`,
    frameHex,
    syndrome: 0,
    overallParityError: false,
    status: 'CLEAN',
  };
}

/**
 * Verifies a received SECDED + CRC-4 cumulative frame (optionally with simulated bit flips)
 * and returns the exact Hamming syndrome, CRC check, and single-bit correction verdict.
 */
export function verifyCumulativeTelemetryEdac(
  edac: TelemetryEdacInfo,
  flippedIndices: number[]
): {
  syndrome: number;
  overallParityError: boolean;
  crcValid: boolean;
  correctedBitPosition: number | null;
  verdict: 'CLEAN' | 'SINGLE-BIT AUTO-CORRECTED' | 'DOUBLE/MULTI-BIT ERROR DETECTED';
} {
  const rx = [...edac.fullFrameBits];
  for (const idx of flippedIndices) {
    if (idx >= 0 && idx < rx.length) rx[idx] ^= 1;
  }
  const nSecded = edac.secdedCodeword.length;
  const nHamming = nSecded - 1;
  const rxSecded = rx.slice(0, nSecded);
  const rxCrcBits = rx.slice(nSecded);
  const rxCrcVal = (rxCrcBits[0] << 3) | (rxCrcBits[1] << 2) | (rxCrcBits[2] << 1) | rxCrcBits[3];

  let syndrome = 0;
  for (let bitPos = 1; bitPos <= nHamming; bitPos++) {
    if (rxSecded[bitPos - 1]) syndrome ^= bitPos;
  }
  let pErr = 0;
  for (const b of rxSecded) pErr ^= b;
  const overallParityError = pErr === 1;

  // Attempt single-bit SECDED correction when overall parity indicates an odd error
  const correctedSecded = [...rxSecded];
  let correctedBitPosition: number | null = null;
  if (overallParityError) {
    if (syndrome > 0 && syndrome <= nHamming) {
      correctedSecded[syndrome - 1] ^= 1;
      correctedBitPosition = syndrome;
    } else if (syndrome === 0) {
      correctedSecded[nSecded - 1] ^= 1;
      correctedBitPosition = nSecded; // overall parity bit itself
    }
  }

  const expectedCrc = computeCrc4(correctedSecded);
  const crcValid = expectedCrc === rxCrcVal;

  if (syndrome === 0 && !overallParityError && crcValid) {
    return { syndrome, overallParityError, crcValid, correctedBitPosition: null, verdict: 'CLEAN' };
  }
  if (overallParityError && correctedBitPosition !== null && crcValid) {
    return {
      syndrome,
      overallParityError,
      crcValid,
      correctedBitPosition,
      verdict: 'SINGLE-BIT AUTO-CORRECTED',
    };
  }
  return {
    syndrome,
    overallParityError,
    crcValid,
    correctedBitPosition: null,
    verdict: 'DOUBLE/MULTI-BIT ERROR DETECTED',
  };
}
