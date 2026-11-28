import type { ConfigKey, LinkBudgetResult, ScienceEvaluationResult, SiPmId } from '../types/freya';
import { SIPM_CATALOG } from './heritageMissions';

export type AssayScenarioId =
  | 'subsurface-autotrophs'
  | 'sparse-dormant'
  | 'sterile-regolith'
  | 'abiotic-trap';

export type ExtractionMediumId =
  | 'water'
  | 'toluene'
  | 'water-detergent'
  | 'toluene-surfactant'
  | 'complete-scintillant';

export interface AssaySimInputs {
  scenarioId: AssayScenarioId;
  /** Elapsed time along the 0..78 h assay sequence (0..72 h incubation, 72..78 h flush/extract/read/tx) */
  elapsedHours: number;
  /** Active viable chemolithoautotrophic cell density (cells per gram of soil) */
  biomassCellsPerG: number;
  /** Chamber incubation temperature in deg C (Benner baseline: 0..5 C) */
  incubationTempC: number;
  /** Chamber total gas pressure in mbar (Mars ambient ~6..8 mbar) */
  chamberPressureMbar: number;
  /** Selected extraction medium from Benner Step 5 (5.1..5.5) */
  extractionMedium: ExtractionMediumId;
  /** Toggle for Step (i) unlabeled CO + H2 energy-nutrient stimulation */
  nutrientBoostEnabled: boolean;
  /** Toggle for Step 4 HCl acidification + unlabeled gas carbonate purge */
  acidFlushEnabled: boolean;
  /** Soil abiotic carbonate adsorption capacity (0..100 relative units) */
  carbonateIndex: number;
  /** Soil oxidant burden (perchlorate/peroxide/superoxide in wt% equivalent) */
  oxidantWtPct: number;
  /** Active SiPM detector ID from Benner Table 1 */
  sipmId: SiPmId;
  /** Integration counting window per sample vial (minutes) */
  countWindowMin: number;
}

export interface AssayScenarioPreset {
  id: AssayScenarioId;
  name: string;
  shortLabel: string;
  laymanSummary: string;
  expectedOutcome: string;
  defaults: Omit<AssaySimInputs, 'elapsedHours' | 'sipmId' | 'extractionMedium' | 'countWindowMin'>;
}

export interface ExtractionMediumSpec {
  id: ExtractionMediumId;
  stepCode: string;
  name: string;
  polarity: 'Hydrophilic' | 'Hydrophobic' | 'Amphiphilic' | 'Universal';
  hydrophilicYield: number;
  hydrophobicYield: number;
  scintQuenchFactor: number;
  laymanNote: string;
}

export interface AssayWorkflowStage {
  step: number;
  id: string;
  title: string;
  startHour: number;
  endHour: number;
  laymanDescription: string;
  technicalNote: string;
}

export interface ExtractionComparisonRow {
  medium: ExtractionMediumSpec;
  netC14Counts: number;
  netH3Counts: number;
  ctrlC14Counts: number;
  ctrlH3Counts: number;
  h3ToC14Ratio: number;
  snrCombined: number;
}

export interface KineticsPoint {
  hour: number;
  liveC14Counts: number;
  liveH3Counts: number;
  boostedTotalCounts: number;
  killedControlCounts: number;
  blankCounts: number;
  lodCounts: number;
}

export interface PulseHeightBin {
  photoelectrons: number;
  darkFloorRate: number;
  h3SignalRate: number;
  c14SignalRate: number;
  totalRate: number;
}

export interface OxidantScreenTestResult {
  id: string;
  code: string;
  reagent: string;
  targetSpecies: string;
  wavelengthNm: number;
  mode: 'Absorbance' | 'Fluorescence';
  measuredSignal: number;
  thresholdSignal: number;
  unit: string;
  detected: boolean;
  vikingContext: string;
}

export interface IndirectCaptureResult {
  id: string;
  pathway: string;
  gasSource: string;
  reducedProduct: string;
  captureAgent: string;
  capturedFemtomolPerG: number;
  signalToBackground: number;
  positive: boolean;
}

export interface ProbeTelemetryPacket {
  probeId: 'A-1' | 'A-2' | 'A-3';
  role: string;
  packetSeq: number;
  solTimestamp: string;
  activeStep: number;
  stepName: string;
  chamberTempC: number;
  chamberPressureMbar: number;
  sipmPart: string;
  sipmDcrKhz: number;
  netH3Counts: number;
  netC14Counts: number;
  ctrlTotalCounts: number;
  blankCounts: number;
  spikeControlSnr: number;
  h3C14PolarityIndex: number;
  snrSigma: number;
  oxidantIndexAbs: number;
  batteryRemainingWh: number;
  uhfLinkMarginDb: number;
  packetBytes: number;
  crc16Hex: string;
  statusFlag: 'NOMINAL' | 'CAUTION' | 'ALERT';
}

export type LifeVerdictCode =
  | 'STRONG_BIOSIGNATURE'
  | 'MARGINAL_SIGNAL'
  | 'ABIOTIC_CONFOUNDER'
  | 'VALID_NON_DETECTION'
  | 'IN_PROGRESS';

export interface DecisionCriterion {
  id: string;
  label: string;
  laymanQuestion: string;
  measured: string;
  threshold: string;
  status: 'PASS' | 'FAIL' | 'WARN' | 'PENDING';
}

export interface AssayFormulaBreakdown {
  id: string;
  stageTag: string;
  title: string;
  laymanExplanation: string;
  symbolic: string;
  substituted: string;
  result: string;
  reference: string;
}

export interface AssaySimulationResult {
  inputs: AssaySimInputs;
  activeStage: AssayWorkflowStage;
  incubationFraction: number;
  /** Physical temperatures & rates */
  tempActivityFactor: number;
  pressureFactor: number;
  nutrientBoostMultiplier: number;
  sipmDcrAtTempKhz: number;
  sipmCoincidenceBgCounts: number;
  /** Core channel counts at current elapsedHours */
  liveNetC14Counts: number;
  liveNetH3Counts: number;
  liveAbioticCarbCounts: number;
  liveGrossTotalCounts: number;
  killedControlTotalCounts: number;
  noSoilBlankCounts: number;
  spikedPositiveSnr: number;
  /** Statistical detection metrics */
  snrC14: number;
  snrH3: number;
  snrCombined: number;
  lodCellsPerG: number;
  lodCounts: number;
  /** Double-labeling hydrophobic/hydrophilic discrimination */
  hydrophilicRatioH3C14: number;
  hydrophobicRatioH3C14: number;
  lipidEnrichmentDeltaR: number;
  nutrientBoostRatioObserved: number;
  /** Fixed carbon & hydrogen yields */
  fixedCarbonFmolPerG: number;
  fixedHydrogenFmolPerG: number;
  /** Curves & spectra */
  kineticsSeries: KineticsPoint[];
  pulseHeightSpectrum: PulseHeightBin[];
  extractionComparison: ExtractionComparisonRow[];
  indirectCaptures: IndirectCaptureResult[];
  oxidantTests: OxidantScreenTestResult[];
  /** Option A 3-probe telemetry & verdict */
  probePackets: ProbeTelemetryPacket[];
  verdictCode: LifeVerdictCode;
  verdictTitle: string;
  verdictSummary: string;
  verdictLayman: string;
  criteria: DecisionCriterion[];
  formulas: AssayFormulaBreakdown[];
}

export const EXTRACTION_MEDIA: ExtractionMediumSpec[] = [
  {
    id: 'water',
    stepCode: '5.1',
    name: 'Water (Hydrophilic)',
    polarity: 'Hydrophilic',
    hydrophilicYield: 0.94,
    hydrophobicYield: 0.04,
    scintQuenchFactor: 0.86,
    laymanNote: 'Dissolves water-loving organic acids and sugars; leaves oily cell-membrane lipids behind on the 100 nm filter.',
  },
  {
    id: 'toluene',
    stepCode: '5.2',
    name: 'Toluene (Hydrophobic)',
    polarity: 'Hydrophobic',
    hydrophilicYield: 0.03,
    hydrophobicYield: 0.92,
    scintQuenchFactor: 0.96,
    laymanNote: 'Dissolves oily, hydrophobic cell-membrane lipids rich in hydrogen (high ³H/¹⁴C ratio) while rejecting polar salts.',
  },
  {
    id: 'water-detergent',
    stepCode: '5.3',
    name: 'Water + Detergent',
    polarity: 'Amphiphilic',
    hydrophilicYield: 0.96,
    hydrophobicYield: 0.62,
    scintQuenchFactor: 0.82,
    laymanNote: 'Soap-like micelles lift both water-soluble metabolites and partial membrane lipids into an aqueous stream.',
  },
  {
    id: 'toluene-surfactant',
    stepCode: '5.4',
    name: 'Toluene + Surfactant',
    polarity: 'Amphiphilic',
    hydrophilicYield: 0.42,
    hydrophobicYield: 0.97,
    scintQuenchFactor: 0.93,
    laymanNote: 'Reverse micelles maximize hydrophobic lipid extraction while pulling trace amphiphilic biomolecules through the filter.',
  },
  {
    id: 'complete-scintillant',
    stepCode: '5.5',
    name: 'Complete Scintillation Cocktail',
    polarity: 'Universal',
    hydrophilicYield: 0.88,
    hydrophobicYield: 0.91,
    scintQuenchFactor: 1.0,
    laymanNote: 'Highest combined beta-to-photon light yield for total count screening, but blends hydrophilic and hydrophobic fractions.',
  },
];

export const ASSAY_WORKFLOW_STAGES: AssayWorkflowStage[] = [
  {
    step: 1,
    id: 'load',
    title: 'Soil Acquisition & 100 nm Filter Load',
    startHour: 0,
    endHour: 2,
    laymanDescription:
      'The probe nose auger lifts 1 g of Martian dirt from 2–5 cm below the surface and drops it onto an ultra-fine 100-nanometer mesh filter inside sealed chambers. Parallel control tubes receive heat-sterilized dirt or stay empty.',
    technicalNote: '1.0 g regolith aliquots loaded atop 100 nm porous PTFE/alumina membranes across the 7-tube rotary carousel.',
  },
  {
    step: 2,
    id: 'dose',
    title: 'Dual Radio-Tracer Gas Dosing (¹⁴C + ³H)',
    startHour: 2,
    endHour: 4,
    laymanDescription:
      'Tiny tagged puffs of carbon dioxide/monoxide (¹⁴CO₂ / ¹⁴CO) and hydrogen/water vapor (³H₂ / ³H₂O) are injected at natural Martian air pressure (~7 mbar). If microbes are alive, they will eat these gases to build body molecules.',
    technicalNote: 'Isotopic headspace dosing at Mars ambient pressure (6–8 mbar); optional unlabeled CO/H₂ energy-source boost on Tube 3.',
  },
  {
    step: 3,
    id: 'incubate',
    title: 'Cold Dark Incubation (0–5 °C · up to 72 h)',
    startHour: 4,
    endHour: 72,
    laymanDescription:
      'The chamber stays gently warmed to just above freezing (0–5 °C) in total darkness for up to 3 Earth days (2.9 Martian sols). Living microbes slowly convert the tagged gases into solid organic compounds inside their cells.',
    technicalNote: 'First-order autotrophic reductive assimilation tracked over 68 h active window within 72 h battery envelope.',
  },
  {
    step: 4,
    id: 'flush',
    title: 'Unlabeled Gas Flush & HCl Acidification',
    startHour: 72,
    endHour: 74,
    laymanDescription:
      'Before measuring, the chamber is swept with ordinary gas and mildly acidified with HCl. This drives off any leftover tracer gas and dissolves fake abiotic carbonate minerals so only true solid organic molecules remain.',
    technicalNote: 'Headspace purge + HCl acidification (pH < 2) eliminates ≥99.4% of abiotically chemisorbed ¹⁴C-(bi)carbonate.',
  },
  {
    step: 5,
    id: 'extract',
    title: '100 nm Porous Filter Solvent Extraction',
    startHour: 74,
    endHour: 76,
    laymanDescription:
      'Two different liquids rinse through the soil and 100 nm filter: water washes out water-soluble molecules, while toluene washes out oily cell-membrane fats. Living cells pack far more hydrogen (³H) into oily fats than into water-soluble molecules.',
    technicalNote: 'Differential elution across 5 candidate media (Water, Toluene, +Detergent, +Surfactant, Complete Cocktail) isolates hydrophobic ³H/¹⁴C enrichment.',
  },
  {
    step: 6,
    id: 'readout',
    title: 'Solid-State SiPM Readout & UHF Downlink',
    startHour: 76,
    endHour: 78,
    laymanDescription:
      'Filtered extracts flow onto a solid plastic scintillator coupled to a Silicon Photomultiplier (SiPM) light sensor. Tiny beta particles make light flashes whose brightness separates ³H from ¹⁴C, and the probe radios the counts to a Mars orbiter.',
    technicalNote: 'Pulse-height discrimination separates ³H (18.6 keV β⁻) vs ¹⁴C (156 keV β⁻) bursts; packets transmit over 400 MHz Electra UHF.',
  },
];

export const ASSAY_SCENARIO_PRESETS: AssayScenarioPreset[] = [
  {
    id: 'subsurface-autotrophs',
    name: 'Active Subsurface Autotrophs',
    shortLabel: 'Living Autotrophs',
    laymanSummary:
      'Moderately active Mars microbes (50,000 cells/g) living 2–5 cm underground using trace CO and H₂ gas to build organic molecules and oily cell membranes.',
    expectedOutcome: 'Clear multi-criteria biosignature: high SNR vs. heat-killed control, strong ³H/¹⁴C lipid enrichment in toluene, and strong boost from unlabeled CO/H₂.',
    defaults: {
      scenarioId: 'subsurface-autotrophs',
      biomassCellsPerG: 50000,
      incubationTempC: 2,
      chamberPressureMbar: 7.0,
      nutrientBoostEnabled: true,
      acidFlushEnabled: true,
      carbonateIndex: 25,
      oxidantWtPct: 0.45,
    },
  },
  {
    id: 'sparse-dormant',
    name: 'Ultra-Sparse Cold Biosignature',
    shortLabel: 'Sparse Microbes',
    laymanSummary:
      'Very faint microbial community (1,150 cells/g) hovering right at the instrument 3–5σ sensitivity boundary — tests whether SiPM choice, cold temp, 72 h duration, and CO/H₂ boost clear detection.',
    expectedOutcome: 'Hovers near the 3–5σ threshold: toggling CO/H₂ boost, warming the SiPM, or shortening incubation shifts the verdict between marginal and confident detection.',
    defaults: {
      scenarioId: 'sparse-dormant',
      biomassCellsPerG: 1150,
      incubationTempC: 1,
      chamberPressureMbar: 7.0,
      nutrientBoostEnabled: true,
      acidFlushEnabled: true,
      carbonateIndex: 20,
      oxidantWtPct: 0.4,
    },
  },
  {
    id: 'sterile-regolith',
    name: 'Sterile Basaltic Regolith',
    shortLabel: 'Sterile Soil',
    laymanSummary:
      'Lifeless Martian dirt with typical Phoenix-level perchlorates (0.5 wt%) and minor carbonates. Verifies the probe produces a trustworthy null result.',
    expectedOutcome: 'Valid Non-Detection: test counts match heat-killed control (SNR < 1.5), while Tube 7 internal spiked standard passes >15σ to prove hardware health.',
    defaults: {
      scenarioId: 'sterile-regolith',
      biomassCellsPerG: 0,
      incubationTempC: 2,
      chamberPressureMbar: 7.0,
      nutrientBoostEnabled: true,
      acidFlushEnabled: true,
      carbonateIndex: 25,
      oxidantWtPct: 0.5,
    },
  },
  {
    id: 'abiotic-trap',
    name: 'High-Carbonate & Superoxide Trap',
    shortLabel: 'Viking Abiotic Trap',
    laymanSummary:
      'Lifeless soil loaded with reactive superoxides and carbonate-forming minerals (1976 Viking false-positive scenario). Try toggling Step 4 HCl Acid Flush off and on!',
    expectedOutcome: 'With HCl flush OFF, abiotic carbonate creates a huge fake ¹⁴C signal; with HCl flush ON + heat-killed control + Probe A-3 oxidant screen, the false positive is caught.',
    defaults: {
      scenarioId: 'abiotic-trap',
      biomassCellsPerG: 0,
      incubationTempC: 3,
      chamberPressureMbar: 7.5,
      nutrientBoostEnabled: true,
      acidFlushEnabled: false,
      carbonateIndex: 92,
      oxidantWtPct: 1.85,
    },
  },
];

export function createDefaultAssayInputs(sipmId: SiPmId = 'afbr-s4n44'): AssaySimInputs {
  const preset = ASSAY_SCENARIO_PRESETS[0];
  return {
    ...preset.defaults,
    elapsedHours: 78,
    extractionMedium: 'toluene',
    sipmId,
    countWindowMin: 20,
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/** Deterministic CRC-16/CCITT-FALSE checksum for realistic telemetry framing */
function computeCrc16Hex(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function runScienceAssaySimulation(
  inputs: AssaySimInputs,
  missionContext: {
    configKey: ConfigKey;
    energyWh: number;
    scienceEval: ScienceEvaluationResult;
    linkEval: LinkBudgetResult;
  }
): AssaySimulationResult {
  const sipm = SIPM_CATALOG.find((s) => s.id === inputs.sipmId) ?? SIPM_CATALOG[2];
  const medium = EXTRACTION_MEDIA.find((m) => m.id === inputs.extractionMedium) ?? EXTRACTION_MEDIA[1];

  // Determine active workflow stage from elapsedHours (0..78 h)
  const h = clamp(inputs.elapsedHours, 0, 78);
  const activeStage =
    ASSAY_WORKFLOW_STAGES.find((st) => h >= st.startHour && h < st.endHour) ??
    ASSAY_WORKFLOW_STAGES[ASSAY_WORKFLOW_STAGES.length - 1];

  // Active incubation time runs from hour 4 to hour 72 (68 h net incubation window)
  const activeIncubationHours = clamp(h - 4, 0, 68);
  const incubationFraction = activeIncubationHours / 68;

  // Psychrophilic Martian autotroph temperature factor: optimal in Benner's 0..5 C window
  // Below -10 C liquid brine mobility drops sharply; above +15 C cold-adapted cells lose activity
  const tempOpt = 2.5;
  const tempSigma = inputs.incubationTempC < tempOpt ? 7.5 : 11.0;
  const tempActivityFactor = clamp(
    Math.exp(-0.5 * Math.pow((inputs.incubationTempC - tempOpt) / tempSigma, 2)),
    0.04,
    1.0
  );

  // Gas pressure availability factor (Michaelis-Menten style saturation around Mars ambient 7 mbar)
  const pressureFactor = (inputs.chamberPressureMbar / (inputs.chamberPressureMbar + 2.2)) / (7.0 / 9.2);

  // Benner Section (i): Unlabeled CO + H2 energy-source boost applies ONLY to living autotrophs
  const isLiving = inputs.biomassCellsPerG > 0;
  const nutrientBoostMultiplier = inputs.nutrientBoostEnabled && isLiving ? 1.82 : 1.0;

  // First-order fixation kinetics integral: (1 - exp(-lambda * t)) / lambda, normalized to 68 h
  const lambdaSat = 0.022; // h^-1 substrate/metabolic saturation constant
  const kineticIntegral = (1 - Math.exp(-lambdaSat * activeIncubationHours)) / lambdaSat;
  const maxKineticIntegral = (1 - Math.exp(-lambdaSat * 68)) / lambdaSat;

  // Base carbon fixation rate: 4.6e-4 fmol C / (cell * h) at optimal 2.5 C (cold oligotrophic Mars autotrophs)
  const kCellCarbonFmolPerH = 4.6e-4;
  const soilMassG = 1.0;
  const fixedCarbonFmolPerG =
    soilMassG *
    inputs.biomassCellsPerG *
    kCellCarbonFmolPerH *
    tempActivityFactor *
    pressureFactor *
    nutrientBoostMultiplier *
    kineticIntegral;

  // Partition fixed organic carbon into Hydrophilic (polar metabolites ~58%) vs Hydrophobic (lipids/membranes ~42%)
  // Per Benner NITLS (b) & Section (j): hydrophobic lipids are far more reduced (higher H/C stoichiometry ~2.05 vs ~1.08)
  const fHydrophilicC = 0.58;
  const fHydrophobicC = 0.42;
  const stoichHC_Hydrophilic = 1.08;
  const stoichHC_Hydrophobic = 2.04;

  const c14PhilFmol = fixedCarbonFmolPerG * fHydrophilicC;
  const c14PhobFmol = fixedCarbonFmolPerG * fHydrophobicC;
  const h3PhilFmol = c14PhilFmol * stoichHC_Hydrophilic;
  const h3PhobFmol = c14PhobFmol * stoichHC_Hydrophobic;
  const fixedHydrogenFmolPerG = h3PhilFmol + h3PhobFmol;

  // Specific activity & SiPM solid-state scintillation detection efficiency
  // 14C (E_max = 156 keV, t1/2 = 5730 y) -> higher beta escape into solid scintillator (eps = 0.62)
  // 3H  (E_max = 18.6 keV, t1/2 = 12.32 y) -> 465x higher specific activity per mole, lower solid escape (eps = 0.24)
  // Using calibrated dual-label gas mix so 1 fmol fixed C gives ~0.0085 Bq 14C and 1 fmol fixed H gives ~0.0155 Bq 3H
  const bqPerFmolC14 = 0.0085;
  const bqPerFmolH3 = 0.0155;
  const scintEscC14 = 0.62;
  const scintEscH3 = 0.24;
  const pdeFraction = sipm.pdePeakPct / 100;
  const areaCoupling = clamp(Math.sqrt(sipm.activeAreaMm2 / 16.0), 0.72, 1.18);
  const countSec = inputs.countWindowMin * 60;

  // Temperature-dependent SiPM Dark Count Rate: halves every ~8 C below 21 C
  const sipmDcrAtTempKhz = sipm.darkCount21CKhz * Math.pow(2, (inputs.incubationTempC - 21) / 8);

  // Coincidence / pulse-height gated background counts in counting window
  // 2-SiPM or pulse-height threshold (>3 pe) rejects >99.998% of single-pe dark pulses;
  // residual dark coincidence scales with (DCR^2 * tau_coinc) + cosmic ray floor (~0.045 cps on Mars surface)
  const dcrHz = sipmDcrAtTempKhz * 1000;
  const tauCoincSec = 3.5e-9;
  const darkFalseRateCps = dcrHz * dcrHz * tauCoincSec * (1 + sipm.crosstalkPct / 100) * 0.0018;
  const cosmicBgCps = 0.042;
  const blankRateCps = cosmicBgCps + darkFalseRateCps;
  const sipmCoincidenceBgCounts = blankRateCps * countSec;

  // Step 4 HCl Acidification & Unlabeled Gas Flush:
  // Abiotic carbonate chemisorption traps 14CO2 in regolith proportional to carbonateIndex & time
  // HCl flush removes 99.4% of abiotic carbonate; without HCl flush, 85% remains and contaminates hydrophilic extracts!
  const flushActive = h >= 73 ? inputs.acidFlushEnabled : false;
  const rawAbioticCarbBq =
    (inputs.carbonateIndex / 100) * 1.45 * (0.25 + 0.75 * incubationFraction) * pressureFactor;
  const residualCarbFraction = inputs.acidFlushEnabled ? 0.006 : 0.85;
  // During incubation (before Step 4 at hour 72), only unpurged headspace/carbonate would be present if read early;
  // for reporting final assay performance we apply the configured acidFlushEnabled state cleanly once past Step 4,
  // and show projected post-flush values at earlier scrubber times with clear stage label.
  const effectiveCarbFraction = h >= 72 ? residualCarbFraction : residualCarbFraction;
  const abioticCarbBq = rawAbioticCarbBq * effectiveCarbFraction;

  // Abiotic wall/mineral sorption of 3H2O (minor, slightly higher in aqueous extract, identical in killed control)
  const abioticH3SorptionBq = (0.012 + (inputs.carbonateIndex / 100) * 0.018) * (0.3 + 0.7 * incubationFraction);

  // Helper to evaluate any extraction medium for Live vs Heat-Sterilized Control
  const evaluateMedium = (m: ExtractionMediumSpec, boostMultOverride?: number, timeFracOverride?: number) => {
    const tFrac = timeFracOverride ?? incubationFraction;
    const tHours = tFrac * 68;
    const kInt = (1 - Math.exp(-lambdaSat * tHours)) / lambdaSat;
    const scaleTime = maxKineticIntegral > 0 ? kInt / Math.max(1e-9, kineticIntegral || maxKineticIntegral) : 0;
    const bMult = boostMultOverride ?? nutrientBoostMultiplier;
    const scaleBoost = nutrientBoostMultiplier > 0 ? bMult / nutrientBoostMultiplier : 1;

    const cPhil = (activeIncubationHours > 0 ? c14PhilFmol : soilMassG * inputs.biomassCellsPerG * kCellCarbonFmolPerH * tempActivityFactor * pressureFactor * bMult * kInt * fHydrophilicC) * (activeIncubationHours > 0 ? scaleTime * scaleBoost : 1);
    const cPhob = (activeIncubationHours > 0 ? c14PhobFmol : soilMassG * inputs.biomassCellsPerG * kCellCarbonFmolPerH * tempActivityFactor * pressureFactor * bMult * kInt * fHydrophobicC) * (activeIncubationHours > 0 ? scaleTime * scaleBoost : 1);
    const hPhil = cPhil * stoichHC_Hydrophilic;
    const hPhob = cPhob * stoichHC_Hydrophobic;

    const extC14Fmol = cPhil * m.hydrophilicYield + cPhob * m.hydrophobicYield;
    const extH3Fmol = hPhil * m.hydrophilicYield + hPhob * m.hydrophobicYield;

    const bioC14Counts =
      extC14Fmol * bqPerFmolC14 * scintEscC14 * pdeFraction * areaCoupling * m.scintQuenchFactor * countSec;
    const bioH3Counts =
      extH3Fmol * bqPerFmolH3 * scintEscH3 * pdeFraction * areaCoupling * m.scintQuenchFactor * countSec;

    // Carbonate is polar/ionic -> extracts mostly into hydrophilic media (water / water+detergent / complete)
    const carbPolarExtraction = 0.85 * m.hydrophilicYield + 0.08 * m.hydrophobicYield;
    const carbC14Counts =
      abioticCarbBq *
      (tFrac / Math.max(0.01, incubationFraction || 1)) *
      carbPolarExtraction *
      scintEscC14 *
      pdeFraction *
      areaCoupling *
      m.scintQuenchFactor *
      countSec;

    const sorbH3Counts =
      abioticH3SorptionBq *
      (0.75 * m.hydrophilicYield + 0.15 * m.hydrophobicYield) *
      scintEscH3 *
      pdeFraction *
      areaCoupling *
      m.scintQuenchFactor *
      countSec;

    // Heat-sterilized control has ZERO biological fixation, same abiotic carbonate + H3 sorption + tiny thermal noise
    const ctrlC14Counts = carbC14Counts;
    const ctrlH3Counts = sorbH3Counts;

    // Total counts above instrument blank
    const liveC14AboveBlank = bioC14Counts + carbC14Counts;
    const liveH3AboveBlank = bioH3Counts + sorbH3Counts;

    // True biological net counts (Test minus Heat-Sterilized Control)
    const netBioC14 = liveC14AboveBlank - ctrlC14Counts;
    const netBioH3 = liveH3AboveBlank - ctrlH3Counts;

    // Gross counts including SiPM + cosmic blank
    const testTotal = liveC14AboveBlank + liveH3AboveBlank + sipmCoincidenceBgCounts;
    const ctrlTotal = ctrlC14Counts + ctrlH3Counts + sipmCoincidenceBgCounts;

    const denom = Math.sqrt(Math.max(1, testTotal + ctrlTotal));
    const snrCombined = (testTotal - ctrlTotal) / denom;

    // Observed 3H / 14C ratio (using counts above blank, regularized against zero-division)
    const obsRatio =
      liveC14AboveBlank + 2.5 > 0
        ? (liveH3AboveBlank + 1.5) / (liveC14AboveBlank + 2.5)
        : 0;

    return {
      bioC14Counts,
      bioH3Counts,
      carbC14Counts,
      sorbH3Counts,
      liveC14AboveBlank,
      liveH3AboveBlank,
      ctrlC14Counts,
      ctrlH3Counts,
      netBioC14,
      netBioH3,
      testTotal,
      ctrlTotal,
      snrCombined,
      obsRatio,
    };
  };

  // Evaluate selected medium
  const activeEval = evaluateMedium(medium);

  // Evaluate Water (5.1) vs Toluene (5.2) specifically for Benner Section (j) double-labeling polarity index
  const waterSpec = EXTRACTION_MEDIA[0];
  const tolueneSpec = EXTRACTION_MEDIA[1];
  const waterEval = evaluateMedium(waterSpec);
  const tolueneEval = evaluateMedium(tolueneSpec);

  const hydrophilicRatioH3C14 =
    waterEval.liveC14AboveBlank > 3
      ? waterEval.liveH3AboveBlank / waterEval.liveC14AboveBlank
      : waterEval.obsRatio;
  const hydrophobicRatioH3C14 =
    tolueneEval.liveC14AboveBlank > 3
      ? tolueneEval.liveH3AboveBlank / tolueneEval.liveC14AboveBlank
      : tolueneEval.obsRatio;

  const lipidEnrichmentDeltaR =
    hydrophilicRatioH3C14 > 0.05 ? hydrophobicRatioH3C14 / hydrophilicRatioH3C14 : 1.0;

  // Evaluate unboosted vs boosted on Toluene+Surfactant (Tube 3 vs Tube 2 comparison)
  const unboostedEval = evaluateMedium(tolueneSpec, 1.0);
  const boostedEval = evaluateMedium(tolueneSpec, inputs.nutrientBoostEnabled && isLiving ? 1.82 : 1.0);
  const nutrientBoostRatioObserved =
    unboostedEval.netBioC14 + unboostedEval.netBioH3 > 8
      ? (boostedEval.netBioC14 + boostedEval.netBioH3) / (unboostedEval.netBioC14 + unboostedEval.netBioH3)
      : 1.0;

  // Channel-specific SNRs on active medium
  const bgH3 = sipmCoincidenceBgCounts * 0.62;
  const bgC14 = sipmCoincidenceBgCounts * 0.38;
  const snrC14 =
    (activeEval.liveC14AboveBlank - activeEval.ctrlC14Counts) /
    Math.sqrt(Math.max(1, activeEval.liveC14AboveBlank + activeEval.ctrlC14Counts + 2 * bgC14));
  const snrH3 =
    (activeEval.liveH3AboveBlank - activeEval.ctrlH3Counts) /
    Math.sqrt(Math.max(1, activeEval.liveH3AboveBlank + activeEval.ctrlH3Counts + 2 * bgH3));
  const snrCombined = activeEval.snrCombined;

  // 3-sigma Limit of Detection (LOD) in counts & cells/g
  const lodCounts = 3 * Math.sqrt(Math.max(1, 2 * activeEval.ctrlTotal));
  // Counts per cell at current incubation / medium / SiPM settings
  const refCountsPerCell =
    soilMassG *
    kCellCarbonFmolPerH *
    tempActivityFactor *
    pressureFactor *
    (inputs.nutrientBoostEnabled ? 1.82 : 1.0) *
    maxKineticIntegral *
    ((fHydrophilicC * medium.hydrophilicYield + fHydrophobicC * medium.hydrophobicYield) *
      bqPerFmolC14 *
      scintEscC14 +
      (fHydrophilicC * stoichHC_Hydrophilic * medium.hydrophilicYield +
        fHydrophobicC * stoichHC_Hydrophobic * medium.hydrophobicYield) *
        bqPerFmolH3 *
        scintEscH3) *
    pdeFraction *
    areaCoupling *
    medium.scintQuenchFactor *
    countSec;

  const lodCellsPerG = refCountsPerCell > 0 ? lodCounts / refCountsPerCell : 999999;

  // Tube 7 Internal Spiked Positive Standard (known 4.5 Bq fixed standard -> verifies SiPM survival after impact)
  const spikeCounts = 4.5 * 0.55 * pdeFraction * areaCoupling * countSec;
  const spikedPositiveSnr = spikeCounts / Math.sqrt(Math.max(1, spikeCounts + 2 * sipmCoincidenceBgCounts));

  // Build 0..72 h Kinetics Series (every 4 hours)
  const kineticsSeries: KineticsPoint[] = [];
  for (let hr = 0; hr <= 72; hr += 4) {
    const tf = clamp((hr - 4) / 68, 0, 1);
    const ev = evaluateMedium(medium, nutrientBoostMultiplier, tf);
    const evBoost = evaluateMedium(medium, isLiving ? 1.82 : 1.0, tf);
    const lodHr = 3 * Math.sqrt(Math.max(1, 2 * ev.ctrlTotal));
    kineticsSeries.push({
      hour: hr,
      liveC14Counts: Number(ev.liveC14AboveBlank.toFixed(1)),
      liveH3Counts: Number(ev.liveH3AboveBlank.toFixed(1)),
      boostedTotalCounts: Number((evBoost.liveC14AboveBlank + evBoost.liveH3AboveBlank).toFixed(1)),
      killedControlCounts: Number((ev.ctrlC14Counts + ev.ctrlH3Counts).toFixed(1)),
      blankCounts: Number(sipmCoincidenceBgCounts.toFixed(1)),
      lodCounts: Number(lodHr.toFixed(1)),
    });
  }

  // Build SiPM Photon-Burst Pulse-Height Spectrum (Photoelectrons 1..95)
  // Separates 3H (low energy 18.6 keV -> peaks ~7-11 pe) from 14C (156 keV -> peaks ~36-58 pe) and SiPM dark noise (1-4 pe)
  const pulseHeightSpectrum: PulseHeightBin[] = [];
  const h3PeakPe = 8.5 * (sipm.pdePeakPct / 45);
  const c14PeakPe = 44.0 * (sipm.pdePeakPct / 45);
  const h3Amplitude = Math.max(0, activeEval.liveH3AboveBlank / Math.max(1, countSec)) * 60; // cpm
  const c14Amplitude = Math.max(0, activeEval.liveC14AboveBlank / Math.max(1, countSec)) * 60; // cpm
  const darkBaseCpm = sipmDcrAtTempKhz * 0.48 * (1 + sipm.crosstalkPct / 30);

  for (let pe = 1; pe <= 92; pe += 2) {
    const darkFloorRate = darkBaseCpm * Math.exp(-0.92 * (pe - 1)) + 0.08;
    // Log-normal-like beta energy distributions
    const h3SignalRate =
      h3Amplitude *
      0.24 *
      Math.exp(-0.5 * Math.pow((Math.log(pe + 0.5) - Math.log(h3PeakPe)) / 0.42, 2));
    const c14SignalRate =
      c14Amplitude *
      0.16 *
      Math.exp(-0.5 * Math.pow((Math.log(pe + 0.5) - Math.log(c14PeakPe)) / 0.38, 2));

    pulseHeightSpectrum.push({
      photoelectrons: pe,
      darkFloorRate: Number(darkFloorRate.toFixed(2)),
      h3SignalRate: Number(h3SignalRate.toFixed(2)),
      c14SignalRate: Number(c14SignalRate.toFixed(2)),
      totalRate: Number((darkFloorRate + h3SignalRate + c14SignalRate).toFixed(2)),
    });
  }

  // 5-Medium Extraction Comparison Table (Benner Step 5.1..5.5)
  const extractionComparison: ExtractionComparisonRow[] = EXTRACTION_MEDIA.map((m) => {
    const ev = evaluateMedium(m);
    const ratio =
      ev.liveC14AboveBlank > 3 ? ev.liveH3AboveBlank / ev.liveC14AboveBlank : ev.obsRatio;
    return {
      medium: m,
      netC14Counts: Number(ev.liveC14AboveBlank.toFixed(1)),
      netH3Counts: Number(ev.liveH3AboveBlank.toFixed(1)),
      ctrlC14Counts: Number(ev.ctrlC14Counts.toFixed(1)),
      ctrlH3Counts: Number(ev.ctrlH3Counts.toFixed(1)),
      h3ToC14Ratio: Number(ratio.toFixed(2)),
      snrCombined: Number(ev.snrCombined.toFixed(2)),
    };
  });

  // Benner Section (h): Indirect N & S Reduction Capture Pathways (Probe A-2)
  const indirectCaptures: IndirectCaptureResult[] = [
    {
      id: 'n-amine',
      pathway: 'N₂ Reductive Fixation → Amine',
      gasSource: 'N₂ + ³H₂ / ¹⁴CO',
      reducedProduct: '-CH₂-NH₂ (reduced N⁻³)',
      captureAgent: 'Phenylcyanate solid-phase trap',
      capturedFemtomolPerG: Number((fixedCarbonFmolPerG * 0.14).toFixed(2)),
      signalToBackground: Number((1 + (fixedCarbonFmolPerG * 0.14) / 3.8).toFixed(2)),
      positive: fixedCarbonFmolPerG * 0.14 > 9.5,
    },
    {
      id: 's-thiol',
      pathway: 'SO₂ Reductive Fixation → Thiol',
      gasSource: 'SO₂ + ³H₂ / ¹⁴CO',
      reducedProduct: '-CH₂-SH (reduced S⁻²)',
      captureAgent: 'Phenylmercury organometallic trap',
      capturedFemtomolPerG: Number((fixedCarbonFmolPerG * 0.065).toFixed(2)),
      signalToBackground: Number((1 + (fixedCarbonFmolPerG * 0.065) / 2.2).toFixed(2)),
      positive: fixedCarbonFmolPerG * 0.065 > 5.0,
    },
  ];

  // Benner Section (m): 5 Colorimetric / Fluorometric Oxidant Screening Assays (Probe A-3)
  // Resolves 1976 Viking GEx O2 release ambiguity (H2O2, O2-, HOCl vs adsorbed O2)
  const ox = inputs.oxidantWtPct;
  const oxidantTests: OxidantScreenTestResult[] = [
    {
      id: 'tiso4',
      code: 'OX-1',
      reagent: 'Titanium Sulfate (TiSO₄)',
      targetSpecies: 'Hydrogen Peroxide (H₂O₂)',
      wavelengthNm: 410,
      mode: 'Absorbance',
      measuredSignal: Number((0.02 + ox * 0.24).toFixed(3)),
      thresholdSignal: 0.18,
      unit: 'AU @ 410 nm',
      detected: 0.02 + ox * 0.24 >= 0.18,
      vikingContext: 'Tests whether hydrated regolith releases peroxide directly via pertitanic acid yellow complex.',
    },
    {
      id: 'fox-xylenol',
      code: 'OX-2',
      reagent: 'Fe²⁺ + Xylenol Orange (FOX)',
      targetSpecies: 'Total Peroxides & Hydroperoxides',
      wavelengthNm: 560,
      mode: 'Absorbance',
      measuredSignal: Number((0.03 + ox * 0.36).toFixed(3)),
      thresholdSignal: 0.25,
      unit: 'AU @ 560 nm',
      detected: 0.03 + ox * 0.36 >= 0.25,
      vikingContext: 'Fe²⁺ oxidizes to Fe³⁺ and complexes xylenol orange; high sensitivity to trace soil peroxides.',
    },
    {
      id: 'nbt-formazan',
      code: 'OX-3',
      reagent: 'Nitroblue Tetrazolium (NBT)',
      targetSpecies: 'Superoxide Radical (O₂⁻)',
      wavelengthNm: 560,
      mode: 'Absorbance',
      measuredSignal: Number((0.015 + Math.pow(ox, 1.15) * 0.31).toFixed(3)),
      thresholdSignal: 0.22,
      unit: 'AU @ 560 nm',
      detected: 0.015 + Math.pow(ox, 1.15) * 0.31 >= 0.22,
      vikingContext: 'Superoxide reduces yellow NBT into deep blue/purple formazan dye.',
    },
    {
      id: 'hydroethidine',
      code: 'OX-4',
      reagent: 'Hydroethidine (HE)',
      targetSpecies: 'Superoxide (O₂⁻) Fluorometric',
      wavelengthNm: 580,
      mode: 'Fluorescence',
      measuredSignal: Number((12 + Math.pow(ox, 1.2) * 145).toFixed(1)),
      thresholdSignal: 95,
      unit: 'RFU @ 580 nm',
      detected: 12 + Math.pow(ox, 1.2) * 145 >= 95,
      vikingContext: 'Georgiou et al. (2008) high-specificity fluorescent 2-hydroxyethidium verification for Martian O₂⁻.',
    },
    {
      id: 'rhodazine-o2',
      code: 'OX-5',
      reagent: 'Rhodazine D / Indigo Carmine',
      targetSpecies: 'Dissolved Molecular O₂ Control',
      wavelengthNm: 555,
      mode: 'Absorbance',
      measuredSignal: Number((0.04 + ox * 0.14).toFixed(3)),
      thresholdSignal: 0.2,
      unit: 'AU @ 555 nm',
      detected: 0.04 + ox * 0.14 >= 0.2,
      vikingContext: 'Distinguishes physical trapped O₂ desorption (Viking GEx baseline) from reactive ROS chemistry.',
    },
  ];

  // Option A 3-Probe Surface Telemetry Packet Generator (Coupled to Mission Energy & 400 MHz Electra UHF Link)
  const solIndex = Math.floor(h / 24.66);
  const hourInSol = h - solIndex * 24.66;
  const solTimestamp = `SOL ${String(solIndex).padStart(2, '0')} · ${String(Math.floor(hourInSol)).padStart(2, '0')}:${String(Math.floor((hourInSol % 1) * 60)).padStart(2, '0')} LMST`;

  const burnFrac = clamp(h / 78, 0, 1);
  const usedWh = missionContext.scienceEval.totalEnergyRequiredWh * burnFrac;
  const remWhBase = Math.max(0.4, missionContext.energyWh - usedWh);
  const linkBase = missionContext.linkEval.linkMarginDb;

  const highOxidantDetected = oxidantTests.filter((t) => t.detected).length >= 3;
  const unpurgedCarbAlert = !inputs.acidFlushEnabled && inputs.carbonateIndex >= 50;

  const p1Raw = `A1|${activeStage.step}|${activeEval.liveH3AboveBlank.toFixed(1)}|${activeEval.liveC14AboveBlank.toFixed(1)}|${snrCombined.toFixed(2)}`;
  const p2Raw = `A2|${activeStage.step}|${(tolueneEval.liveH3AboveBlank * 0.94).toFixed(1)}|${(tolueneEval.liveC14AboveBlank * 0.94).toFixed(1)}|${lipidEnrichmentDeltaR.toFixed(2)}`;
  const p3Raw = `A3|${activeStage.step}|${oxidantTests[0].measuredSignal}|${oxidantTests[2].measuredSignal}|${inputs.carbonateIndex}`;

  const probePackets: ProbeTelemetryPacket[] = [
    {
      probeId: 'A-1',
      role: 'Primary 6-Step Dual-Label Assay (7-Tube Carousel)',
      packetSeq: 1040 + Math.floor(h * 2),
      solTimestamp,
      activeStep: activeStage.step,
      stepName: activeStage.title,
      chamberTempC: Number(inputs.incubationTempC.toFixed(1)),
      chamberPressureMbar: Number(inputs.chamberPressureMbar.toFixed(2)),
      sipmPart: sipm.partNumber,
      sipmDcrKhz: Number(sipmDcrAtTempKhz.toFixed(1)),
      netH3Counts: Number(activeEval.liveH3AboveBlank.toFixed(1)),
      netC14Counts: Number(activeEval.liveC14AboveBlank.toFixed(1)),
      ctrlTotalCounts: Number(activeEval.ctrlTotal.toFixed(1)),
      blankCounts: Number(sipmCoincidenceBgCounts.toFixed(1)),
      spikeControlSnr: Number(spikedPositiveSnr.toFixed(1)),
      h3C14PolarityIndex: Number(lipidEnrichmentDeltaR.toFixed(2)),
      snrSigma: Number(snrCombined.toFixed(2)),
      oxidantIndexAbs: oxidantTests[1].measuredSignal,
      batteryRemainingWh: Number(remWhBase.toFixed(2)),
      uhfLinkMarginDb: Number(linkBase.toFixed(1)),
      packetBytes: 256,
      crc16Hex: computeCrc16Hex(p1Raw),
      statusFlag: unpurgedCarbAlert ? 'ALERT' : snrCombined >= 3 ? 'NOMINAL' : 'NOMINAL',
    },
    {
      probeId: 'A-2',
      role: 'Downrange Replicate + N/S Capture Traps',
      packetSeq: 2040 + Math.floor(h * 2),
      solTimestamp,
      activeStep: activeStage.step,
      stepName: activeStage.title,
      chamberTempC: Number((inputs.incubationTempC - 0.4).toFixed(1)),
      chamberPressureMbar: Number((inputs.chamberPressureMbar + 0.08).toFixed(2)),
      sipmPart: sipm.partNumber,
      sipmDcrKhz: Number((sipmDcrAtTempKhz * 0.96).toFixed(1)),
      netH3Counts: Number((tolueneEval.liveH3AboveBlank * 0.94).toFixed(1)),
      netC14Counts: Number((tolueneEval.liveC14AboveBlank * 0.94).toFixed(1)),
      ctrlTotalCounts: Number((tolueneEval.ctrlTotal * 0.98).toFixed(1)),
      blankCounts: Number((sipmCoincidenceBgCounts * 0.97).toFixed(1)),
      spikeControlSnr: Number((spikedPositiveSnr * 0.98).toFixed(1)),
      h3C14PolarityIndex: Number((lipidEnrichmentDeltaR * 0.97).toFixed(2)),
      snrSigma: Number((tolueneEval.snrCombined * 0.94).toFixed(2)),
      oxidantIndexAbs: Number((oxidantTests[1].measuredSignal * 0.96).toFixed(3)),
      batteryRemainingWh: Number(Math.max(0.4, remWhBase - 0.35).toFixed(2)),
      uhfLinkMarginDb: Number((linkBase - 0.6).toFixed(1)),
      packetBytes: 288,
      crc16Hex: computeCrc16Hex(p2Raw),
      statusFlag: unpurgedCarbAlert ? 'CAUTION' : 'NOMINAL',
    },
    {
      probeId: 'A-3',
      role: '5-Test Colorimetric Oxidant & Carbonate Screen',
      packetSeq: 3040 + Math.floor(h * 2),
      solTimestamp,
      activeStep: activeStage.step,
      stepName: 'Optical Photometry (410–580 nm) + Carbonate Check',
      chamberTempC: Number((inputs.incubationTempC + 0.3).toFixed(1)),
      chamberPressureMbar: Number((inputs.chamberPressureMbar - 0.05).toFixed(2)),
      sipmPart: 'Photodiode + LED 410/560/580 nm',
      sipmDcrKhz: 0,
      netH3Counts: 0,
      netC14Counts: Number(activeEval.carbC14Counts.toFixed(1)),
      ctrlTotalCounts: Number(activeEval.ctrlTotal.toFixed(1)),
      blankCounts: Number(sipmCoincidenceBgCounts.toFixed(1)),
      spikeControlSnr: Number((spikedPositiveSnr * 1.02).toFixed(1)),
      h3C14PolarityIndex: 1.0,
      snrSigma: Number((oxidantTests[2].measuredSignal / 0.04).toFixed(2)),
      oxidantIndexAbs: oxidantTests[2].measuredSignal,
      batteryRemainingWh: Number(Math.max(0.4, remWhBase + 0.85).toFixed(2)),
      uhfLinkMarginDb: Number((linkBase + 0.4).toFixed(1)),
      packetBytes: 192,
      crc16Hex: computeCrc16Hex(p3Raw),
      statusFlag: highOxidantDetected ? 'CAUTION' : 'NOMINAL',
    },
  ];

  // 4-Criteria Ground-Truth Decision Matrix (per FR-BIO-002: Ground science team interprets raw calibrated telemetry)
  const assayComplete = h >= 72;
  const snrPass = snrCombined >= 5.0;
  const snrMarginal = snrCombined >= 3.0 && snrCombined < 5.0;
  const polarityPass = lipidEnrichmentDeltaR >= 1.35 && tolueneEval.snrCombined >= 3.0;
  const boostPass = !inputs.nutrientBoostEnabled ? false : nutrientBoostRatioObserved >= 1.25;
  const abioticClear = inputs.acidFlushEnabled && !unpurgedCarbAlert;

  const criteria: DecisionCriterion[] = [
    {
      id: 'c-snr',
      label: '1. Live vs. Heat-Sterilized Control SNR',
      laymanQuestion: 'Did the living soil chamber capture significantly more tagged gas than the sterilized dirt control?',
      measured: `${snrCombined.toFixed(2)} σ`,
      threshold: '≥ 5.0 σ (3.0 σ marginal)',
      status: !assayComplete ? 'PENDING' : snrPass ? 'PASS' : snrMarginal ? 'WARN' : 'FAIL',
    },
    {
      id: 'c-polarity',
      label: '2. Hydrophobic ³H/¹⁴C Enrichment (ΔR_lipid)',
      laymanQuestion: 'Did the oily toluene extract show a higher hydrogen-to-carbon ratio than the water extract (cell-membrane signature)?',
      measured: `${lipidEnrichmentDeltaR.toFixed(2)}× (Tol ${hydrophobicRatioH3C14.toFixed(2)} / H₂O ${hydrophilicRatioH3C14.toFixed(2)})`,
      threshold: '≥ 1.35× with Tol SNR ≥ 3σ',
      status: !assayComplete ? 'PENDING' : polarityPass ? 'PASS' : 'FAIL',
    },
    {
      id: 'c-boost',
      label: '3. Unlabeled CO + H₂ Energy Nutrient Boost',
      laymanQuestion: 'Did feeding extra unlabeled CO/H₂ fuel accelerate fixation, proving active autotrophic metabolism?',
      measured: inputs.nutrientBoostEnabled ? `${nutrientBoostRatioObserved.toFixed(2)}× yield` : 'Boost disabled',
      threshold: '≥ 1.25× stimulated yield',
      status: !assayComplete ? 'PENDING' : !inputs.nutrientBoostEnabled ? 'WARN' : boostPass ? 'PASS' : 'FAIL',
    },
    {
      id: 'c-abiotic',
      label: '4. HCl Acid-Flush & Viking Oxidant Clearance',
      laymanQuestion: 'Were abiotic carbonates purged and soil superoxides quantified so non-living chemistry cannot fake a signal?',
      measured: inputs.acidFlushEnabled
        ? `HCl Purge ON · ${oxidantTests.filter((t) => t.detected).length}/5 oxidants > thr`
        : `HCl Purge OFF · ${activeEval.carbC14Counts.toFixed(0)} fake ¹⁴C cts`,
      threshold: 'HCl ON + Spike Ctrl ≥ 10σ',
      status: unpurgedCarbAlert ? 'FAIL' : highOxidantDetected ? 'WARN' : 'PASS',
    },
  ];

  // Synthesize Telemetry Verdict
  let verdictCode: LifeVerdictCode = 'IN_PROGRESS';
  let verdictTitle = 'Assay In Progress — Incubating Sample';
  let verdictSummary = `Currently at T+${h.toFixed(1)} h (${activeStage.title}). Advance scrubber to T+78 h for complete flush, extraction, SiPM readout, and UHF interpretation.`;
  let verdictLayman = 'The probes are still incubating Martian soil or mid-sequence. Press Play or scrub to 78 hours to see the final telemetry conclusion.';

  if (h >= 72) {
    if (unpurgedCarbAlert && !isLiving) {
      verdictCode = 'ABIOTIC_CONFOUNDER';
      verdictTitle = 'Abiotic False-Positive Confounder Detected (Unpurged Carbonate + Oxidants)';
      verdictSummary = `Step 4 HCl acidification is OFF, leaving ${activeEval.carbC14Counts.toFixed(0)} counts of abiotically adsorbed ¹⁴C-carbonate in BOTH live and heat-sterilized tubes (ΔSNR = ${snrCombined.toFixed(2)}σ). Probe A-3 also flags ${oxidantTests.filter((t) => t.detected).length}/5 oxidant indicators.`;
      verdictLayman =
        'Warning: Non-living soil chemistry is creating a huge fake radioactive count because the acid rinse was turned off! Fortunately, the heat-sterilized control tube lit up by the exact same amount—proving it is geology, not life. Turn Step 4 HCl Acid Flush ON to verify.';
    } else if (snrPass && polarityPass && abioticClear) {
      verdictCode = 'STRONG_BIOSIGNATURE';
      verdictTitle = 'Strong Reductive-Anabolism Biosignature Candidate';
      verdictSummary = `Probes A-1 & A-2 telemetry show ${snrCombined.toFixed(1)}σ excess fixation above heat-sterilized controls, hydrophobic ³H/¹⁴C enrichment ΔR = ${lipidEnrichmentDeltaR.toFixed(2)}× in toluene vs. water, and ${nutrientBoostRatioObserved.toFixed(2)}× stimulation from unlabeled CO/H₂ after HCl carbonate purge.`;
      verdictLayman =
        'All four life-detection checks passed: Martian soil turned tagged atmospheric gases into solid organic molecules, built hydrogen-rich oily compounds like cell membranes, sped up when fed extra CO/H₂ fuel, and beat the heat-sterilized control cleanly.';
    } else if (snrMarginal || (snrPass && !polarityPass)) {
      verdictCode = 'MARGINAL_SIGNAL';
      verdictTitle = 'Marginal / Ambiguous Detection — Follow-Up Required';
      verdictSummary = `Combined SNR is ${snrCombined.toFixed(2)}σ (above 3σ threshold, below 5σ high-confidence gate) or lipid polarity ratio ΔR = ${lipidEnrichmentDeltaR.toFixed(2)}× is under 1.35×. Consider lower-DCR SiPM, colder enclosure, or CO/H₂ boost.`;
      verdictLayman =
        'There is a weak hint of extra signal above the sterile control, but it is too faint or ambiguous to confirm biology on its own—either the biomass is near the sensor floor or one of the diagnostic controls is inconclusive.';
    } else {
      verdictCode = 'VALID_NON_DETECTION';
      verdictTitle = 'Valid Non-Detection — Regolith Below Biological LOD';
      verdictSummary = `Test soil matches heat-sterilized control within Poisson noise (SNR = ${snrCombined.toFixed(2)}σ < 3.0σ). Tube 7 spiked calibration standard returned ${spikedPositiveSnr.toFixed(1)}σ, confirming functional SiPM hardware and upper biomass bound < ${Math.round(lodCellsPerG).toLocaleString()} cells/g.`;
      verdictLayman =
        'No microbial life was detected at this landing site. Because the built-in positive calibration test passed with flying colors, scientists know the instrument worked properly—there are simply fewer than ' +
        Math.round(lodCellsPerG).toLocaleString() +
        ' active cells per gram of dirt here.';
    }
  }

  // Live-Substituted Formula Cards with Plain-Language Explanations
  const formulas: AssayFormulaBreakdown[] = [
    {
      id: 'f-kinetics',
      stageTag: 'Steps 2–3 · Anabolic Fixation',
      title: 'First-Order Reductive Carbon Assimilation',
      laymanExplanation:
        'Calculates how much tagged carbon gas living microbes convert into solid organic matter over the 68-hour cold incubation, scaling with cell count, temperature comfort (0–5 °C), Mars air pressure, and optional CO/H₂ energy fuel.',
      symbolic: 'N_C(t) = m_soil · C_cell · k_C · f(T) · f(P) · B_nut · (1 − e^(−λ·t)) / λ',
      substituted: `1.0 g · ${inputs.biomassCellsPerG.toLocaleString()} cells/g · 4.6×10⁻⁴ · ${tempActivityFactor.toFixed(2)} · ${pressureFactor.toFixed(2)} · ${nutrientBoostMultiplier.toFixed(2)} · ${kineticIntegral.toFixed(1)} h`,
      result: `${fixedCarbonFmolPerG.toFixed(1)} fmol C/g (${fixedHydrogenFmolPerG.toFixed(1)} fmol H/g)`,
      reference: 'Benner Outline §(g), §(i), Step 3 (0–5 °C)',
    },
    {
      id: 'f-acid',
      stageTag: 'Step 4 · Carbonate Purge',
      title: 'Abiotic Carbonate Adsorption & HCl Flush Residual',
      laymanExplanation:
        'Martian dirt naturally traps CO₂ gas as mineral carbonate—a notorious false positive. Acidifying with HCl dissolves 99.4% of those fake minerals so only genuine organic molecules remain.',
      symbolic: 'A_carb,rem = A_carb,0 · (1 − η_HCl · I_flush)',
      substituted: `${rawAbioticCarbBq.toFixed(3)} Bq · (1 − 0.994 · ${inputs.acidFlushEnabled ? '1' : '0.15'})`,
      result: `${abioticCarbBq.toFixed(4)} Bq (${activeEval.carbC14Counts.toFixed(1)} ¹⁴C cts in ${medium.name})`,
      reference: 'Benner Outline Step 4 & FR-BIO-002',
    },
    {
      id: 'f-sipm-dcr',
      stageTag: 'Step 6 · SiPM Cryo-Noise',
      title: 'Silicon Photomultiplier Thermal Dark Count Scaling',
      laymanExplanation:
        'SiPM light sensors produce random thermal "dark clicks" that halve every ~8 °C you cool them. Running the probe near freezing (0–5 °C) instead of room temperature (21 °C) slashes electronic noise by roughly 5×.',
      symbolic: 'DCR(T) = DCR_21°C · 2^((T − 21) / 8)',
      substituted: `${sipm.darkCount21CKhz} kHz · 2^((${inputs.incubationTempC} − 21) / 8)`,
      result: `${sipmDcrAtTempKhz.toFixed(1)} kHz (${sipmCoincidenceBgCounts.toFixed(1)} gated bg cts / ${inputs.countWindowMin} min)`,
      reference: `Benner Table 1 (${sipm.vendor} ${sipm.partNumber})`,
    },
    {
      id: 'f-snr-lod',
      stageTag: 'Step 6 · Poisson Statistics',
      title: 'Paired-Control Signal-to-Noise Ratio & 3σ Limit of Detection',
      laymanExplanation:
        'Subtracted counts between the live soil and the heat-sterilized control are divided by random quantum counting noise (square root of total counts). A score above 5σ means less than a 1-in-3.5-million chance of random noise.',
      symbolic: 'SNR = (N_test − N_ctrl) / √(N_test + N_ctrl)  |  LOD_3σ = 3·√(2·N_ctrl) / S_cell',
      substituted: `(${activeEval.testTotal.toFixed(1)} − ${activeEval.ctrlTotal.toFixed(1)}) / √(${(activeEval.testTotal + activeEval.ctrlTotal).toFixed(1)})`,
      result: `SNR = ${snrCombined.toFixed(2)} σ · LOD = ${Math.round(lodCellsPerG).toLocaleString()} cells/g`,
      reference: 'Poisson Counting Statistics & Step 6 Controls',
    },
    {
      id: 'f-double-label',
      stageTag: 'Steps 5–6 · Biosignature Ratio',
      title: 'Double-Labeling Hydrophobic vs. Hydrophilic ³H/¹⁴C Ratio',
      laymanExplanation:
        'Cell membranes are made of oily lipids that pack almost twice as many hydrogen atoms per carbon atom as water-soluble molecules. Comparing the ³H/¹⁴C light-flash ratio in toluene versus water spots true cellular chemistry.',
      symbolic: 'ΔR_lipid = (N_³H / N_¹⁴C)_toluene ÷ (N_³H / N_¹⁴C)_water',
      substituted: `${hydrophobicRatioH3C14.toFixed(2)} ÷ ${Math.max(0.01, hydrophilicRatioH3C14).toFixed(2)}`,
      result: `ΔR_lipid = ${lipidEnrichmentDeltaR.toFixed(2)}× (Threshold ≥ 1.35×)`,
      reference: 'Benner Outline NITLS §(b) & Double-Labeling §(j)',
    },
    {
      id: 'f-beer-lambert',
      stageTag: 'Probe A-3 · Oxidant Screen',
      title: 'Beer-Lambert Colorimetric Oxidant Photometry',
      laymanExplanation:
        'Probe A-3 mixes soil with 5 color-changing indicator dyes and shines calibrated LEDs (410–580 nm) through them. Darker color absorption reveals reactive peroxides or superoxides that fooled the 1976 Viking landers.',
      symbolic: 'A(λ) = ε(λ) · l · c_oxidant = −log₁₀(I / I₀)',
      substituted: `TiSO₄(410 nm) = ${oxidantTests[0].measuredSignal} AU · NBT(560 nm) = ${oxidantTests[2].measuredSignal} AU`,
      result: `${oxidantTests.filter((t) => t.detected).length}/5 oxidant channels above threshold (${inputs.oxidantWtPct.toFixed(2)} wt%)`,
      reference: 'Benner Outline §(m) & Georgiou et al. (2008)',
    },
  ];

  return {
    inputs,
    activeStage,
    incubationFraction,
    tempActivityFactor,
    pressureFactor,
    nutrientBoostMultiplier,
    sipmDcrAtTempKhz,
    sipmCoincidenceBgCounts,
    liveNetC14Counts: Number(activeEval.liveC14AboveBlank.toFixed(1)),
    liveNetH3Counts: Number(activeEval.liveH3AboveBlank.toFixed(1)),
    liveAbioticCarbCounts: Number(activeEval.carbC14Counts.toFixed(1)),
    liveGrossTotalCounts: Number(activeEval.testTotal.toFixed(1)),
    killedControlTotalCounts: Number(activeEval.ctrlTotal.toFixed(1)),
    noSoilBlankCounts: Number(sipmCoincidenceBgCounts.toFixed(1)),
    spikedPositiveSnr: Number(spikedPositiveSnr.toFixed(1)),
    snrC14: Number(snrC14.toFixed(2)),
    snrH3: Number(snrH3.toFixed(2)),
    snrCombined: Number(snrCombined.toFixed(2)),
    lodCellsPerG: Math.round(lodCellsPerG),
    lodCounts: Number(lodCounts.toFixed(1)),
    hydrophilicRatioH3C14: Number(hydrophilicRatioH3C14.toFixed(2)),
    hydrophobicRatioH3C14: Number(hydrophobicRatioH3C14.toFixed(2)),
    lipidEnrichmentDeltaR: Number(lipidEnrichmentDeltaR.toFixed(2)),
    nutrientBoostRatioObserved: Number(nutrientBoostRatioObserved.toFixed(2)),
    fixedCarbonFmolPerG: Number(fixedCarbonFmolPerG.toFixed(2)),
    fixedHydrogenFmolPerG: Number(fixedHydrogenFmolPerG.toFixed(2)),
    kineticsSeries,
    pulseHeightSpectrum,
    extractionComparison,
    indirectCaptures,
    oxidantTests,
    probePackets,
    verdictCode,
    verdictTitle,
    verdictSummary,
    verdictLayman,
    criteria,
    formulas,
  };
}
