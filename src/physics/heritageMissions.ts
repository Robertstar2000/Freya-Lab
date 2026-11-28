import type { SiPmId } from '../types/freya';

export interface HeritageMissionBenchmark {
  id: string;
  name: string;
  year: number;
  agency: string;
  outcome: 'SUCCESS' | 'PARTIAL' | 'UNSUCCESSFUL';
  architectureRelevance: string;
  aeroshellHalfAngleDeg: number;
  diameterM: number;
  entryMassKg: number;
  tpsMaterial: string;
  tpsThicknessMm: number;
  entryVelocityKms: number;
  peakHeatFluxWm2: number;
  peakDecelG: number;
  chuteDiameterM: number;
  chuteDeployMach: number;
  chuteDeployQPa: number;
  relayOrbitKm?: number;
  keyLessonForFreya: string;
  citation: string;
}

export const HERITAGE_MISSIONS: HeritageMissionBenchmark[] = [
  {
    id: 'viking-1',
    name: 'Viking 1 & 2 Lander',
    year: 1976,
    agency: 'NASA',
    outcome: 'SUCCESS',
    architectureRelevance: '70° sphere-cone geometry, SLA-561V ablator, DGB parachute, & labeled-release/GEx biology lesson',
    aeroshellHalfAngleDeg: 70,
    diameterM: 3.5,
    entryMassKg: 992,
    tpsMaterial: 'SLA-561V',
    tpsThicknessMm: 13.7,
    entryVelocityKms: 4.6,
    peakHeatFluxWm2: 260000,
    peakDecelG: 8.4,
    chuteDiameterM: 16.2,
    chuteDeployMach: 1.1,
    chuteDeployQPa: 340,
    keyLessonForFreya:
      'Established the 70° sphere-cone SLA-561V & DGB chute architecture, and proved that reactive soil oxidants (perchlorate/peroxide) create abiotic false positives unless strict killed/matrix controls are used.',
    citation: 'NASA SP-4212 / Viking EDL & Biology Investigation Reports',
  },
  {
    id: 'pathfinder',
    name: 'Mars Pathfinder',
    year: 1997,
    agency: 'NASA JPL',
    outcome: 'SUCCESS',
    architectureRelevance: 'Direct passive blunt-cone SLA-561V entry, radar-triggered staging, & single-string UHF telemetry',
    aeroshellHalfAngleDeg: 70,
    diameterM: 2.65,
    entryMassKg: 585,
    tpsMaterial: 'SLA-561V',
    tpsThicknessMm: 19.0,
    entryVelocityKms: 7.26,
    peakHeatFluxWm2: 1060000,
    peakDecelG: 16.5,
    chuteDiameterM: 12.5,
    chuteDeployMach: 1.57,
    chuteDeployQPa: 585,
    keyLessonForFreya:
      'Direct functional heritage for FREYA passive entry without active RCS during peak heating, SLA-561V ablation margins, and radar/timer-gated parachute extraction.',
    citation: 'NASA NTRS 19980232250 / Braun et al., Mars Pathfinder EDL Reconstruction',
  },
  {
    id: 'mer',
    name: 'MER (Spirit & Opportunity)',
    year: 2004,
    agency: 'NASA JPL',
    outcome: 'SUCCESS',
    architectureRelevance: '70° sphere-cone, SLA-561V, supersonic DGB deployment envelope & Odyssey UHF relay',
    aeroshellHalfAngleDeg: 70,
    diameterM: 2.65,
    entryMassKg: 827,
    tpsMaterial: 'SLA-561V',
    tpsThicknessMm: 19.0,
    entryVelocityKms: 5.5,
    peakHeatFluxWm2: 540000,
    peakDecelG: 11.2,
    chuteDiameterM: 14.0,
    chuteDeployMach: 1.77,
    chuteDeployQPa: 725,
    relayOrbitKm: 400,
    keyLessonForFreya:
      'Demonstrated routine 400 MHz UHF proximity relay to Mars Odyssey at ~400 km circular orbit, establishing FREYA’s reference relay geometry and link margins.',
    citation: 'NASA JPL MER EDL & UHF Proximity Operations (Desai et al., 2006)',
  },
  {
    id: 'phoenix',
    name: 'Phoenix Mars Lander',
    year: 2008,
    agency: 'NASA / Univ. Arizona',
    outcome: 'SUCCESS',
    architectureRelevance: '70° sphere-cone, SLA-561V, & in-situ perchlorate wet-chemistry discovery',
    aeroshellHalfAngleDeg: 70,
    diameterM: 2.65,
    entryMassKg: 572,
    tpsMaterial: 'SLA-561V',
    tpsThicknessMm: 15.2,
    entryVelocityKms: 5.6,
    peakHeatFluxWm2: 470000,
    peakDecelG: 9.2,
    chuteDiameterM: 11.7,
    chuteDeployMach: 1.65,
    chuteDeployQPa: 490,
    relayOrbitKm: 400,
    keyLessonForFreya:
      'Confirmed ~0.4–0.6 wt% perchlorates in Martian regolith, driving Benner’s requirement for acidification carbonate checks and alternate oxidant screening.',
    citation: 'Hecht et al., Science 325 (2009); Desai et al., Phoenix EDL Reconstruction',
  },
  {
    id: 'msl',
    name: 'MSL Curiosity',
    year: 2012,
    agency: 'NASA JPL',
    outcome: 'SUCCESS',
    architectureRelevance: 'Hypersonic CG offset dynamics, Sutton-Graves + Tauber-Sutton aeroheating, & DGB Mach/q envelope',
    aeroshellHalfAngleDeg: 70,
    diameterM: 4.5,
    entryMassKg: 3152,
    tpsMaterial: 'PICA',
    tpsThicknessMm: 31.8,
    entryVelocityKms: 5.85,
    peakHeatFluxWm2: 1960000,
    peakDecelG: 12.5,
    chuteDiameterM: 21.5,
    chuteDeployMach: 2.05,
    chuteDeployQPa: 615,
    relayOrbitKm: 300,
    keyLessonForFreya:
      'Validated Sutton-Graves + CO₂ radiative heating models (West & Brandis) and demonstrated supersonic DGB parachute deployment limits (Mach <= 2.2, q <= 850 Pa).',
    citation: 'Way et al., MSL EDL Reconstruction; West & Brandis, JSR 57(2) 2020',
  },
  {
    id: 'insight',
    name: 'InSight Lander (HP³ Mole)',
    year: 2018,
    agency: 'NASA JPL / DLR',
    outcome: 'PARTIAL',
    architectureRelevance: 'Subsurface regolith cohesion, duricrust resistance, & penetration depth uncertainty',
    aeroshellHalfAngleDeg: 70,
    diameterM: 2.65,
    entryMassKg: 608,
    tpsMaterial: 'SLA-561V',
    tpsThicknessMm: 16.5,
    entryVelocityKms: 5.5,
    peakHeatFluxWm2: 510000,
    peakDecelG: 9.0,
    chuteDiameterM: 11.8,
    chuteDeployMach: 1.69,
    chuteDeployQPa: 520,
    keyLessonForFreya:
      'HP³ mole encountered unexpected cohesive duricrust resistance at shallow depth, proving FREYA must evaluate soft sand, cohesive duricrust, and basaltic rock resistance before claiming sample depth.',
    citation: 'Spohn et al., Space Sci. Rev. (2018) & HP³ Penetration Anomaly Report',
  },
  {
    id: 'ds2',
    name: 'Deep Space 2 (Caution Case)',
    year: 1999,
    agency: 'NASA JPL',
    outcome: 'UNSUCCESSFUL',
    architectureRelevance: 'Miniature Mars micro-penetrator (2.4 kg, 190 m/s design impact) — UNSUCCESSFUL HERITAGE',
    aeroshellHalfAngleDeg: 45,
    diameterM: 0.35,
    entryMassKg: 3.57,
    tpsMaterial: 'SIRCA-SPLIT',
    tpsThicknessMm: 10.0,
    entryVelocityKms: 6.9,
    peakHeatFluxWm2: 1800000,
    peakDecelG: 30000,
    chuteDiameterM: 0,
    chuteDeployMach: 0,
    chuteDeployQPa: 0,
    keyLessonForFreya:
      'CAUTIONARY NON-HERITAGE: Lost without telemetry after entry. Directly drives FREYA’s carrier status beacon, sub-sonic/controlled probe drogue deceleration, retained shroud antenna, and mandatory integrated shock qualification.',
    citation: 'Smrekar et al., JGR 104 (1999); JPL Special Review Board DS2 Failure Report',
  },
];

export interface PenetratorAnalog {
  id: string;
  name: string;
  massKg: number;
  impactMps: number;
  depthRangeM: [number, number];
  decelG: number | null;
  status: string;
  citation: string;
}

export const PENETRATOR_ANALOGS: PenetratorAnalog[] = [
  {
    id: 'impress',
    name: 'IMPRESS Concept (Spacek et al., 2026)',
    massKg: 1.0,
    impactMps: 115,
    depthRangeM: [0.2, 1.0],
    decelG: 5200,
    status: 'Planned drop-test target; not flight-qualified',
    citation: 'Astrobiology 26(9), 688–699 (2026)',
  },
  {
    id: 'metnet',
    name: 'MetNet Mars Precursor',
    massKg: 24.0,
    impactMps: 60,
    depthRangeM: [0.54, 0.54],
    decelG: null,
    status: 'Built & ground-tested; parachute + inflatable braking',
    citation: 'Harri et al., Geosci. Instrum. Method. Data Syst. 6 (2017)',
  },
  {
    id: 'lunar-a',
    name: 'JAXA LUNAR-A Penetrator',
    massKg: 13.0,
    impactMps: 300,
    depthRangeM: [1.0, 2.0],
    decelG: 8000,
    status: 'High-g avionics ground-qualified; mission cancelled',
    citation: 'Shiraishi et al., Adv. Space Res. 42 (2008)',
  },
  {
    id: 'moonlite',
    name: 'UK MoonLITE Trials',
    massKg: 13.0,
    impactMps: 300,
    depthRangeM: [2.0, 5.0],
    decelG: 10000,
    status: 'Full-scale Earth impact trials reported',
    citation: 'Smith et al., Planet. Space Sci. 56 (2008)',
  },
  {
    id: 'ds2',
    name: 'Deep Space 2 (Failed 1999)',
    massKg: 2.4,
    impactMps: 190,
    depthRangeM: [0.6, 0.6],
    decelG: 30000,
    status: 'Unsuccessful Mars mission; no recovered impact telemetry',
    citation: 'Smrekar et al., Planet. Space Sci. 48 (2000)',
  },
];

export interface SiPmSpec {
  id: SiPmId;
  vendor: string;
  partNumber: string;
  activeAreaMm2: number;
  cellPitchUm: number;
  pdePeakPct: number;
  peakWavelengthNm: number;
  darkCount21CKhz: number;
  operatingTempC: [number, number];
  breakdownV: number;
  crosstalkPct: number;
  notes: string;
}

export const SIPM_CATALOG: SiPmSpec[] = [
  {
    id: 'microfc-60035',
    vendor: 'onsemi',
    partNumber: 'MICROFC-60035-SMT',
    activeAreaMm2: 36.0,
    cellPitchUm: 35,
    pdePeakPct: 41,
    peakWavelengthNm: 420,
    darkCount21CKhz: 1200,
    operatingTempC: [-40, 85],
    breakdownV: 24.7,
    crosstalkPct: 7,
    notes: 'High active area for liquid/plastic scintillator coupling; requires active temp bias tracking (-40 to +85 °C datasheet rating).',
  },
  {
    id: 'microfc-30035',
    vendor: 'onsemi',
    partNumber: 'MICROFC-30035-SMT',
    activeAreaMm2: 9.0,
    cellPitchUm: 35,
    pdePeakPct: 41,
    peakWavelengthNm: 420,
    darkCount21CKhz: 300,
    operatingTempC: [-40, 85],
    breakdownV: 24.7,
    crosstalkPct: 7,
    notes: '4× lower dark count than 60035 with identical PDE; suited to compact low-power capillary/bead cells.',
  },
  {
    id: 'afbr-s4n44',
    vendor: 'Broadcom',
    partNumber: 'AFBR-S4N44C013',
    activeAreaMm2: 16.0,
    cellPitchUm: 40,
    pdePeakPct: 55,
    peakWavelengthNm: 420,
    darkCount21CKhz: 640,
    operatingTempC: [-40, 85],
    breakdownV: 32.5,
    crosstalkPct: 12,
    notes: 'NUV-HD silicon with higher PDE (55% @ 420 nm) for low-energy ³H (18.6 keV β⁻) & ¹⁴C (156 keV β⁻) discrimination.',
  },
  {
    id: 'eikonal-sipm01',
    vendor: 'Eikonal Optics',
    partNumber: 'SIPM-01 Module',
    activeAreaMm2: 36.0,
    cellPitchUm: 35,
    pdePeakPct: 40,
    peakWavelengthNm: 420,
    darkCount21CKhz: 950,
    operatingTempC: [-30, 70],
    breakdownV: 25.0,
    crosstalkPct: 8,
    notes: 'Integrated bias + preamp module; reduces harness complexity inside 50 mm probe envelope; narrower cold rating (-30 °C).',
  },
];

// Path-matched DGB qualification box (Viking/Pathfinder/MER/Phoenix/MSL)
export const DGB_CHUTE_ENVELOPE = {
  minMach: 1.1,
  maxMach: 2.2,
  minQPa: 250,
  maxQPa: 850,
};
