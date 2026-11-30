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
  /** Sample soil aliquot mass per tube (g) — spans Benner Slide 4 (0.25 cm3 ~0.4 g) to Slide 3 (1.0 g) */
  soilMassG: number;
  /** Total dual-label radiotracer dose per active tube (uCi: 1/3 14C + 2/3 3H, Benner microcurie envelope) */
  tracerDoseMicroCi: number;
  /** Periodic science & environmental data collection interval during incubation (minutes, FR-MIS-024) */
  samplingIntervalMin: number;
  /** SiPM Pulse-Height Spectrum histogram bin count per tube */
  phsBins: 32 | 64 | 128;
  /** LoC Optical Photodiode ADC bit depth (16-bit baseline vs 24-bit high-dynamic-range) */
  adcBitDepth: 16 | 24;
}

export interface AssayScenarioPreset {
  id: AssayScenarioId;
  name: string;
  shortLabel: string;
  laymanSummary: string;
  expectedOutcome: string;
  defaults: Omit<
    AssaySimInputs,
    | 'elapsedHours'
    | 'sipmId'
    | 'extractionMedium'
    | 'countWindowMin'
    | 'soilMassG'
    | 'tracerDoseMicroCi'
    | 'samplingIntervalMin'
    | 'phsBins'
    | 'adcBitDepth'
  >;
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
  /** Optical LoC cell Beer-Lambert & ADC sensitivity telemetry */
  molarAbsorptivityM1Cm1: number;
  adcRawCounts: number;
  adcRefI0: number;
  adcDarkId: number;
  opticalLodSignal: number;
  linearMaxSignal: number;
  concEstimateLabel: string;
  concLodLabel: string;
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

export type SensorCategory = 'Radiation (SiPM)' | 'Optical (LoC)' | 'Chemical Trap' | 'Environmental';

export type SensorRangeStatus = 'IN_RANGE' | 'NEAR_LOD' | 'BELOW_LOD' | 'CAUTION_LIMIT' | 'SATURATED';

export interface SensorRangeSpec {
  id: string;
  code: string;
  name: string;
  category: SensorCategory;
  bennerRef: string;
  hardware: string;
  rangeMin: number;
  rangeMax: number;
  unit: string;
  scaleType: 'log' | 'linear';
  resolutionText: string;
  lod3Sigma: number;
  loq10Sigma: number;
  dynamicRangeDb: number;
  sensitivityNote: string;
  currentValue: number;
  currentValueText: string;
  lodPositionPct: number;
  rangePositionPct: number;
  rawDigitizedWord: string;
  status: SensorRangeStatus;
}

export interface IsotopeDeconvolutionResult {
  /** Forward 2x2 energy-window spillover matrix: [lowWin, highWin] = M * [trueH3, trueC14] */
  mHH: number;
  mHC: number;
  mCH: number;
  mCC: number;
  matrixDeterminant: number;
  rawLowWinCounts: number;
  rawHighWinCounts: number;
  deconvH3Counts: number;
  deconvC14Counts: number;
  sigmaH3Counts: number;
  sigmaC14Counts: number;
  deconvH3Bq: number;
  deconvC14Bq: number;
  deadTimeNs: number;
  totalRateCps: number;
  deadTimeLossPct: number;
  maxLinearRateCps: number;
  crosstalkNoiseInflation: number;
}

export interface RadiotracerBalanceRow {
  id: string;
  compartment: string;
  bennerStep: string;
  disposition: 'Purged' | 'Measured' | 'Retained' | 'Audit';
  c14Bq: number;
  h3Bq: number;
  totalBq: number;
  totalNanoCi: number;
  pctOfDose: number;
  note: string;
}

export interface DataCollectionPhaseRow {
  step: number;
  phaseName: string;
  windowLabel: string;
  durationHours: number;
  activeSensors: string;
  cadenceLabel: string;
  samplesPerTube: number;
  tubesSampled: number;
  bytesPerSample: number;
  rawKB: number;
  codedKB: number;
  energyMWh: number;
}

export interface DecodedPacketField {
  offset: string;
  field: string;
  rawHex: string;
  engineeringValue: string;
}

export interface TelemetryApidStream {
  apidHex: string;
  name: string;
  srsRef: string;
  sourceSensors: string;
  payloadBytes: number;
  headerAndCrcBytes: number;
  frameBytes: number;
  cadenceLabel: string;
  packetsTotal78h: number;
  packetsEmittedToNow: number;
  rawKB78h: number;
  codedKB78h: number;
  shareOfBandwidthPct: number;
  crc32Hex: string;
  hexHeader: string;
  hexPayloadPreview: string;
  decodedFields: DecodedPacketField[];
}

export interface TelemetryLiveFrameEvent {
  seq: number;
  elapsedHours: number;
  solTimestamp: string;
  probeId: 'A-1' | 'A-2' | 'A-3';
  apidHex: string;
  apidName: string;
  stageStep: number;
  frameBytes: number;
  crc32Hex: string;
  summary: string;
  flag: 'NOMINAL' | 'CAUTION' | 'ALERT';
}

export interface OrbiterPassAllocation {
  passIndex: number;
  solWindow: string;
  orbiterRelay: string;
  passCapacityMB: number;
  queuedMB: number;
  downlinkedMB: number;
  remainingQueueMB: number;
  utilizationPct: number;
  contentSummary: string;
}

export interface TelemetryStreamModel {
  probeCount: number;
  flashBufferMB: number;
  fecOverheadFactor: number;
  totalRawKBPerProbe: number;
  totalCodedMBPerProbe: number;
  fleetTotalCodedMB: number;
  emittedCodedKBToNow: number;
  flashUtilizationPct: number;
  avgStreamBps: number;
  peakStreamBps: number;
  uhfDataRateKbps: number;
  uhfPassDurationMin: number;
  uhfDataPerPassMB: number;
  uhfLinkMarginDb: number;
  passesForOneProbe: number;
  passesForFullFleet: number;
  downlinkTxSecPerProbe: number;
  downlinkEnergyWhPerProbe: number;
  streamHealth: 'NOMINAL' | 'MARGIN_TIGHT' | 'BUFFER_RISK';
  apidStreams: TelemetryApidStream[];
  passSchedule: OrbiterPassAllocation[];
  liveFeedFrames: TelemetryLiveFrameEvent[];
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
  /** Comprehensive Benner sensor sensitivity, mass balance, data collection & CCSDS stream */
  sensorChannels: SensorRangeSpec[];
  isotopeDeconvolution: IsotopeDeconvolutionResult;
  radiotracerMassBalance: RadiotracerBalanceRow[];
  dataCollectionSchedule: DataCollectionPhaseRow[];
  telemetryStream: TelemetryStreamModel;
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
    soilMassG: 1.0,
    tracerDoseMicroCi: 1.5,
    samplingIntervalMin: 15,
    phsBins: 64,
    adcBitDepth: 16,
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

/** Deterministic CRC-32/ISO-HDLC checksum for CCSDS Proximity-1 / FR-MIS-024 frames */
function computeCrc32Hex(payload: string): string {
  let crc = 0xffffffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i);
    for (let b = 0; b < 8; b++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return ((crc ^ 0xffffffff) >>> 0).toString(16).toUpperCase().padStart(8, '0');
}

function toHexU16(v: number): string {
  return clamp(Math.round(v), 0, 0xffff).toString(16).toUpperCase().padStart(4, '0');
}

function toHexU24(v: number): string {
  return clamp(Math.round(v), 0, 0xffffff).toString(16).toUpperCase().padStart(6, '0');
}

function toHexI16(v: number): string {
  const clamped = clamp(Math.round(v), -32768, 32767);
  return (clamped < 0 ? 0x10000 + clamped : clamped).toString(16).toUpperCase().padStart(4, '0');
}

function calcRangePct(val: number, min: number, max: number, scale: 'log' | 'linear'): number {
  if (scale === 'log') {
    const safeMin = Math.max(1e-6, min);
    const safeMax = Math.max(safeMin * 10, max);
    const safeVal = clamp(val, safeMin, safeMax);
    return clamp(((Math.log10(safeVal) - Math.log10(safeMin)) / (Math.log10(safeMax) - Math.log10(safeMin))) * 100, 0, 100);
  }
  return clamp(((val - min) / Math.max(1e-9, max - min)) * 100, 0, 100);
}

export function runScienceAssaySimulation(
  inputs: AssaySimInputs,
  missionContext: {
    configKey: ConfigKey;
    energyWh: number;
    probeCount?: number;
    bufferMB?: number;
    operationHours?: number;
    burialDepthCm?: number;
    impactPeakG?: number;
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
  const soilMassG = clamp(inputs.soilMassG ?? 1.0, 0.25, 2.0);
  const tracerDoseMicroCi = clamp(inputs.tracerDoseMicroCi ?? 1.5, 0.25, 5.0);
  const samplingIntervalMin = clamp(inputs.samplingIntervalMin ?? 15, 5, 60);
  const phsBins: 32 | 64 | 128 = inputs.phsBins ?? 64;
  const adcBitDepth: 16 | 24 = inputs.adcBitDepth ?? 16;

  // Per-gram biological carbon fixation (intrinsic soil property) and sample-mass-scaled total fixed C/H
  const fixedCarbonFmolPerG =
    inputs.biomassCellsPerG *
    kCellCarbonFmolPerH *
    tempActivityFactor *
    pressureFactor *
    nutrientBoostMultiplier *
    kineticIntegral;
  const fixedCarbonSampleFmol = soilMassG * fixedCarbonFmolPerG;

  // Partition fixed organic carbon into Hydrophilic (polar metabolites ~58%) vs Hydrophobic (lipids/membranes ~42%)
  // Per Benner NITLS (b) & Section (j): hydrophobic lipids are far more reduced (higher H/C stoichiometry ~2.04 vs ~1.08)
  const fHydrophilicC = 0.58;
  const fHydrophobicC = 0.42;
  const stoichHC_Hydrophilic = 1.08;
  const stoichHC_Hydrophobic = 2.04;

  const c14PhilFmol = fixedCarbonSampleFmol * fHydrophilicC;
  const c14PhobFmol = fixedCarbonSampleFmol * fHydrophobicC;
  const h3PhilFmol = c14PhilFmol * stoichHC_Hydrophilic;
  const h3PhobFmol = c14PhobFmol * stoichHC_Hydrophobic;
  const fixedHydrogenFmolPerG = (h3PhilFmol + h3PhobFmol) / Math.max(0.01, soilMassG);

  // Specific activity & SiPM solid-state scintillation detection efficiency
  // Benner microcurie launch-safety envelope: default 1.5 uCi per tube (0.5 uCi 14C + 1.0 uCi 3H)
  const tracerScale = tracerDoseMicroCi / 1.5;
  const bqPerFmolC14 = 0.0085 * tracerScale;
  const bqPerFmolH3 = 0.0155 * tracerScale;
  const scintEscC14 = 0.62;
  const scintEscH3 = 0.24;
  const pdeFraction = sipm.pdePeakPct / 100;
  const areaCoupling = clamp(Math.sqrt(sipm.activeAreaMm2 / 16.0), 0.72, 1.18);
  const countSec = inputs.countWindowMin * 60;

  // Temperature-dependent SiPM Dark Count Rate: halves every ~8 C below 21 C
  const sipmDcrAtTempKhz = sipm.darkCount21CKhz * Math.pow(2, (inputs.incubationTempC - 21) / 8);

  // Coincidence / pulse-height gated background counts in counting window
  // 2-SiPM or pulse-height threshold (>3 pe) rejects >99.998% of single-pe dark pulses;
  // residual dark coincidence scales with (DCR^2 * tau_coinc) + cosmic ray floor (~0.042 cps on Mars surface)
  const dcrHz = sipmDcrAtTempKhz * 1000;
  const tauCoincSec = 3.5e-9;
  const darkFalseRateCps = dcrHz * dcrHz * tauCoincSec * (1 + sipm.crosstalkPct / 100) * 0.0018;
  const cosmicBgCps = 0.042;
  const blankRateCps = cosmicBgCps + darkFalseRateCps;
  const sipmCoincidenceBgCounts = blankRateCps * countSec;

  // Step 4 HCl Acidification & Unlabeled Gas Flush:
  // Abiotic carbonate chemisorption traps 14CO2 in regolith proportional to carbonateIndex, soil mass & tracer dose
  const rawAbioticCarbBq =
    (inputs.carbonateIndex / 100) * 1.45 * soilMassG * tracerScale * (0.25 + 0.75 * incubationFraction) * pressureFactor;
  const residualCarbFraction = inputs.acidFlushEnabled ? 0.006 : 0.85;
  const effectiveCarbFraction = h >= 72 ? residualCarbFraction : residualCarbFraction;
  const abioticCarbBq = rawAbioticCarbBq * effectiveCarbFraction;

  // Abiotic wall/mineral sorption of 3H2O (minor, slightly higher in aqueous extract, identical in killed control)
  const abioticH3SorptionBq =
    (0.012 + (inputs.carbonateIndex / 100) * 0.018) * soilMassG * tracerScale * (0.3 + 0.7 * incubationFraction);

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

  // Benner Section (m): 5 Colorimetric / Fluorometric Oxidant Screening Assays (Probe A-3 / 15-cell LoC Optical Array)
  // Beer-Lambert A = -log10[(I - Id) / (I0 - Id)] over 1.0 mm LoC optical path length (12.57 uL cell)
  const ox = inputs.oxidantWtPct;
  const adcFullScale = adcBitDepth === 24 ? 16777215 : 65535;
  const adcRefI0 = Math.round(adcFullScale * 0.82);
  const adcDarkId = Math.round(adcFullScale * 0.0045);
  const opticalNoiseCounts = adcBitDepth === 24 ? 18 : 2.8;
  // 3-sigma photometric absorbance LOD: ΔA_min ≈ 3 * σ_I / (ln(10) * (I0 - Id))
  const opticalLodAu = Number(
    ((3 * opticalNoiseCounts) / (Math.LN10 * Math.max(1, adcRefI0 - adcDarkId))).toFixed(5)
  );
  const auToAdc = (au: number) =>
    Math.round(clamp(adcDarkId + (adcRefI0 - adcDarkId) * Math.pow(10, -au), adcDarkId, adcFullScale - 1));

  const ox1Au = Number((0.02 + ox * 0.24).toFixed(3));
  const ox2Au = Number((0.03 + ox * 0.36).toFixed(3));
  const ox3Au = Number((0.015 + Math.pow(ox, 1.15) * 0.31).toFixed(3));
  const ox4Rfu = Number((12 + Math.pow(ox, 1.2) * 145).toFixed(1));
  const ox5Au = Number((0.04 + ox * 0.14).toFixed(3));

  const oxidantTests: OxidantScreenTestResult[] = [
    {
      id: 'tiso4',
      code: 'OX-1',
      reagent: 'Titanium Sulfate (TiSO₄)',
      targetSpecies: 'Hydrogen Peroxide (H₂O₂)',
      wavelengthNm: 410,
      mode: 'Absorbance',
      measuredSignal: ox1Au,
      thresholdSignal: 0.18,
      unit: 'AU @ 410 nm',
      detected: ox1Au >= 0.18,
      vikingContext: 'Tests whether hydrated regolith releases peroxide directly via pertitanic acid yellow complex.',
      molarAbsorptivityM1Cm1: 740,
      adcRawCounts: auToAdc(ox1Au),
      adcRefI0,
      adcDarkId,
      opticalLodSignal: Math.max(0.002, opticalLodAu * 15),
      linearMaxSignal: 2.2,
      concEstimateLabel: `${((ox1Au / (740 * 0.1)) * 1000).toFixed(2)} mM H₂O₂`,
      concLodLabel: `${((Math.max(0.002, opticalLodAu * 15) / (740 * 0.1)) * 1000).toFixed(3)} mM`,
    },
    {
      id: 'fox-xylenol',
      code: 'OX-2',
      reagent: 'Fe²⁺ + Xylenol Orange (FOX)',
      targetSpecies: 'Total Peroxides & Hydroperoxides',
      wavelengthNm: 560,
      mode: 'Absorbance',
      measuredSignal: ox2Au,
      thresholdSignal: 0.25,
      unit: 'AU @ 560 nm',
      detected: ox2Au >= 0.25,
      vikingContext: 'Fe²⁺ oxidizes to Fe³⁺ and complexes xylenol orange; high sensitivity to trace soil peroxides.',
      molarAbsorptivityM1Cm1: 45000,
      adcRawCounts: auToAdc(ox2Au),
      adcRefI0,
      adcDarkId,
      opticalLodSignal: Math.max(0.002, opticalLodAu * 15),
      linearMaxSignal: 2.2,
      concEstimateLabel: `${((ox2Au / (45000 * 0.1)) * 1e6).toFixed(1)} µM ROOH`,
      concLodLabel: `${((Math.max(0.002, opticalLodAu * 15) / (45000 * 0.1)) * 1e6).toFixed(2)} µM`,
    },
    {
      id: 'nbt-formazan',
      code: 'OX-3',
      reagent: 'Nitroblue Tetrazolium (NBT)',
      targetSpecies: 'Superoxide Radical (O₂⁻)',
      wavelengthNm: 560,
      mode: 'Absorbance',
      measuredSignal: ox3Au,
      thresholdSignal: 0.22,
      unit: 'AU @ 560 nm',
      detected: ox3Au >= 0.22,
      vikingContext: 'Superoxide reduces yellow NBT into deep blue/purple formazan dye.',
      molarAbsorptivityM1Cm1: 15000,
      adcRawCounts: auToAdc(ox3Au),
      adcRefI0,
      adcDarkId,
      opticalLodSignal: Math.max(0.002, opticalLodAu * 15),
      linearMaxSignal: 2.2,
      concEstimateLabel: `${((ox3Au / (15000 * 0.1)) * 1e6).toFixed(1)} µM O₂⁻`,
      concLodLabel: `${((Math.max(0.002, opticalLodAu * 15) / (15000 * 0.1)) * 1e6).toFixed(2)} µM`,
    },
    {
      id: 'hydroethidine',
      code: 'OX-4',
      reagent: 'Hydroethidine (HE)',
      targetSpecies: 'Superoxide (O₂⁻) Fluorometric',
      wavelengthNm: 580,
      mode: 'Fluorescence',
      measuredSignal: ox4Rfu,
      thresholdSignal: 95,
      unit: 'RFU @ 580 nm',
      detected: ox4Rfu >= 95,
      vikingContext: 'Georgiou et al. (2008) high-specificity fluorescent 2-hydroxyethidium verification for Martian O₂⁻.',
      molarAbsorptivityM1Cm1: 9800,
      adcRawCounts: Math.round(clamp(adcDarkId + (ox4Rfu / 4000) * (adcFullScale * 0.85), adcDarkId, adcFullScale - 1)),
      adcRefI0,
      adcDarkId,
      opticalLodSignal: adcBitDepth === 24 ? 3.2 : 6.5,
      linearMaxSignal: 4000,
      concEstimateLabel: `${(ox4Rfu * 0.42).toFixed(1)} nM 2-OH-E⁺`,
      concLodLabel: `${((adcBitDepth === 24 ? 3.2 : 6.5) * 0.42).toFixed(2)} nM`,
    },
    {
      id: 'rhodazine-o2',
      code: 'OX-5',
      reagent: 'Rhodazine D / Indigo Carmine',
      targetSpecies: 'Dissolved Molecular O₂ Control',
      wavelengthNm: 555,
      mode: 'Absorbance',
      measuredSignal: ox5Au,
      thresholdSignal: 0.2,
      unit: 'AU @ 555 nm',
      detected: ox5Au >= 0.2,
      vikingContext: 'Distinguishes physical trapped O₂ desorption (Viking GEx baseline) from reactive ROS chemistry.',
      molarAbsorptivityM1Cm1: 11200,
      adcRawCounts: auToAdc(ox5Au),
      adcRefI0,
      adcDarkId,
      opticalLodSignal: Math.max(0.002, opticalLodAu * 15),
      linearMaxSignal: 2.2,
      concEstimateLabel: `${(ox5Au * 18.5).toFixed(2)} ppm O₂`,
      concLodLabel: `${(Math.max(0.002, opticalLodAu * 15) * 18.5).toFixed(3)} ppm`,
    },
  ];

  // =========================================================================
  // 2-CHANNEL BETA SPILLOVER DECONVOLUTION & DEAD-TIME MODEL (Benner Step 6)
  // =========================================================================
  // Solid plastic scintillator + SiPM pulse-height windows:
  // Low ROI (3-18 pe): 86% of 3H (18.6 keV) + 14.5% of 14C low-energy tail
  // High ROI (22-75 pe): 3.2% of 3H (scales slightly with SiPM crosstalk) + 82% of 14C (156 keV)
  const mHH = 0.86;
  const mHC = 0.145;
  const mCH = Number((0.024 + (sipm.crosstalkPct / 100) * 0.08).toFixed(4));
  const mCC = 0.82;
  const matrixDeterminant = mHH * mCC - mHC * mCH;

  const deadTimeNs = 180; // SiPM microcell recovery + shaper dead time
  const maxLinearRateCps = Math.round(0.05 / (deadTimeNs * 1e-9)); // 5% pile-up ceiling (~277 kcps)
  const totalRateCps = (activeEval.testTotal + activeEval.ctrlTotal * 0.0) / Math.max(1, countSec);
  const deadTimeLossPct = (1 - 1 / (1 + totalRateCps * deadTimeNs * 1e-9)) * 100;

  const rawLowWinCounts = mHH * activeEval.liveH3AboveBlank + mHC * activeEval.liveC14AboveBlank + bgH3;
  const rawHighWinCounts = mCH * activeEval.liveH3AboveBlank + mCC * activeEval.liveC14AboveBlank + bgC14;

  // Invert M on background-subtracted windows to recover deconvolved 3H & 14C counts
  const netLow = Math.max(0, rawLowWinCounts - bgH3);
  const netHigh = Math.max(0, rawHighWinCounts - bgC14);
  const deconvH3Counts = Math.max(0, (mCC * netLow - mHC * netHigh) / matrixDeterminant);
  const deconvC14Counts = Math.max(0, (-mCH * netLow + mHH * netHigh) / matrixDeterminant);

  // Propagated 1-sigma uncertainty through M^-1 (shows crosstalk noise penalty)
  const varLow = Math.max(1, rawLowWinCounts + bgH3);
  const varHigh = Math.max(1, rawHighWinCounts + bgC14);
  const sigmaH3Counts = Math.sqrt(Math.pow(mCC / matrixDeterminant, 2) * varLow + Math.pow(mHC / matrixDeterminant, 2) * varHigh);
  const sigmaC14Counts = Math.sqrt(Math.pow(mCH / matrixDeterminant, 2) * varLow + Math.pow(mHH / matrixDeterminant, 2) * varHigh);
  const effH3Total = Math.max(0.01, scintEscH3 * pdeFraction * areaCoupling * medium.scintQuenchFactor);
  const effC14Total = Math.max(0.01, scintEscC14 * pdeFraction * areaCoupling * medium.scintQuenchFactor);
  const deconvH3Bq = deconvH3Counts / (effH3Total * countSec);
  const deconvC14Bq = deconvC14Counts / (effC14Total * countSec);
  const crosstalkNoiseInflation = Number((Math.hypot(mCC, mHC) / matrixDeterminant).toFixed(3));

  const isotopeDeconvolution: IsotopeDeconvolutionResult = {
    mHH,
    mHC,
    mCH,
    mCC,
    matrixDeterminant: Number(matrixDeterminant.toFixed(4)),
    rawLowWinCounts: Number(rawLowWinCounts.toFixed(1)),
    rawHighWinCounts: Number(rawHighWinCounts.toFixed(1)),
    deconvH3Counts: Number(deconvH3Counts.toFixed(1)),
    deconvC14Counts: Number(deconvC14Counts.toFixed(1)),
    sigmaH3Counts: Number(sigmaH3Counts.toFixed(1)),
    sigmaC14Counts: Number(sigmaC14Counts.toFixed(1)),
    deconvH3Bq: Number(deconvH3Bq.toFixed(4)),
    deconvC14Bq: Number(deconvC14Bq.toFixed(4)),
    deadTimeNs,
    totalRateCps: Number(totalRateCps.toFixed(3)),
    deadTimeLossPct: Number(deadTimeLossPct.toFixed(5)),
    maxLinearRateCps,
    crosstalkNoiseInflation,
  };

  // =========================================================================
  // CLOSED RADIOTRACER MASS BALANCE LEDGER (FR-BIO-004 / Benner Steps 2-6)
  // =========================================================================
  // 1 uCi = 37,000 Bq. Split 1/3 14C (CO2/CO) and 2/3 3H (H2/H2O)
  const doseC14Bq = (tracerDoseMicroCi / 3) * 37000;
  const doseH3Bq = ((2 * tracerDoseMicroCi) / 3) * 37000;
  const doseTotalBq = doseC14Bq + doseH3Bq;

  const fixedC14PhilBq = c14PhilFmol * bqPerFmolC14;
  const fixedC14PhobBq = c14PhobFmol * bqPerFmolC14;
  const fixedH3PhilBq = h3PhilFmol * bqPerFmolH3;
  const fixedH3PhobBq = h3PhobFmol * bqPerFmolH3;

  // Extracted vs 100 nm filter-retained solid organics (insoluble cell walls + mineral-bound residues)
  const extPhilC14Bq = fixedC14PhilBq * waterSpec.hydrophilicYield + (inputs.acidFlushEnabled ? 0 : abioticCarbBq * 0.72);
  const extPhilH3Bq = fixedH3PhilBq * waterSpec.hydrophilicYield + abioticH3SorptionBq * 0.65;

  const extPhobC14Bq = fixedC14PhobBq * tolueneSpec.hydrophobicYield + (inputs.acidFlushEnabled ? 0 : abioticCarbBq * 0.06);
  const extPhobH3Bq = fixedH3PhobBq * tolueneSpec.hydrophobicYield + abioticH3SorptionBq * 0.12;

  const solidRetainedC14Bq =
    fixedC14PhilBq * (1 - waterSpec.hydrophilicYield) +
    fixedC14PhobBq * (1 - tolueneSpec.hydrophobicYield) +
    (inputs.acidFlushEnabled ? abioticCarbBq : abioticCarbBq * 0.22);
  const solidRetainedH3Bq =
    fixedH3PhilBq * (1 - waterSpec.hydrophilicYield) +
    fixedH3PhobBq * (1 - tolueneSpec.hydrophobicYield) +
    abioticH3SorptionBq * 0.23;

  const acidPurgedCarbC14Bq = inputs.acidFlushEnabled ? Math.max(0, rawAbioticCarbBq - abioticCarbBq) : 0;
  const closureResidualC14Bq = doseC14Bq * 0.0008; // 0.08% sealing/adsorption wall uncertainty
  const closureResidualH3Bq = doseH3Bq * 0.0011;

  const headspacePurgedC14Bq = Math.max(
    0,
    doseC14Bq - extPhilC14Bq - extPhobC14Bq - solidRetainedC14Bq - acidPurgedCarbC14Bq - closureResidualC14Bq
  );
  const headspacePurgedH3Bq = Math.max(
    0,
    doseH3Bq - extPhilH3Bq - extPhobH3Bq - solidRetainedH3Bq - closureResidualH3Bq
  );

  const mkBalanceRow = (
    id: string,
    compartment: string,
    bennerStep: string,
    disposition: RadiotracerBalanceRow['disposition'],
    c14Bq: number,
    h3Bq: number,
    note: string
  ): RadiotracerBalanceRow => {
    const totalBq = c14Bq + h3Bq;
    return {
      id,
      compartment,
      bennerStep,
      disposition,
      c14Bq: Number(c14Bq.toFixed(3)),
      h3Bq: Number(h3Bq.toFixed(3)),
      totalBq: Number(totalBq.toFixed(3)),
      totalNanoCi: Number((totalBq / 37).toFixed(3)),
      pctOfDose: Number(((totalBq / Math.max(1, doseTotalBq)) * 100).toFixed(4)),
      note,
    };
  };

  const radiotracerMassBalance: RadiotracerBalanceRow[] = [
    mkBalanceRow(
      'mb-headspace',
      'Unreacted Headspace Gas (¹⁴CO₂/CO + ³H₂/H₂O)',
      'Step 4 Flush',
      'Purged',
      headspacePurgedC14Bq,
      headspacePurgedH3Bq,
      'Swept into sealed getter/exhaust trap with unlabeled Mars gas prior to extraction.'
    ),
    mkBalanceRow(
      'mb-carbonate',
      'Acid-Evolved Abiotic ¹⁴C-Carbonate (HCl pH < 2)',
      'Step 4 Acidify',
      'Purged',
      acidPurgedCarbC14Bq,
      0,
      inputs.acidFlushEnabled
        ? '99.4% of mineral-bound ¹⁴CO₃²⁻ converted to CO₂ and purged out of soil bed.'
        : 'HCl purge DISABLED — carbonate stays in soil & contaminates hydrophilic extract.'
    ),
    mkBalanceRow(
      'mb-hydrophilic',
      'Hydrophilic Filtrate (Water / Step 5.1)',
      'Step 5.1 → 6',
      'Measured',
      extPhilC14Bq,
      extPhilH3Bq,
      'Polar organic acids, sugars, amino intermediates passing 100 nm filter to SiPM.'
    ),
    mkBalanceRow(
      'mb-hydrophobic',
      'Hydrophobic Lipid Filtrate (Toluene / Step 5.2)',
      'Step 5.2 → 6',
      'Measured',
      extPhobC14Bq,
      extPhobH3Bq,
      'Reduced membrane lipids (high ³H/¹⁴C) eluted through 100 nm filter to SiPM.'
    ),
    mkBalanceRow(
      'mb-solid',
      '100 nm Filter Cake & Insoluble Cell/Mineral Residue',
      'Step 5 Retained',
      'Retained',
      solidRetainedC14Bq,
      solidRetainedH3Bq,
      'Cross-linked biopolymers, cell wall fragments, and trace sorbed ³H₂O held on filter.'
    ),
    mkBalanceRow(
      'mb-residual',
      'Wall Sorption / Manifold Closure Residual',
      'FR-BIO-004 Audit',
      'Audit',
      closureResidualC14Bq,
      closureResidualH3Bq,
      'Closed inventory discrepancy <0.15% (satisfies FR-BIO-004 tracer mass-balance audit).'
    ),
  ];

  // =========================================================================
  // 12-CHANNEL COMPREHENSIVE SENSOR RANGE & SENSITIVITY MATRIX (Benner + LoC)
  // =========================================================================
  const h3LodCps = (3 * Math.sqrt(Math.max(1, 2 * bgH3))) / countSec;
  const h3LoqCps = (10 * Math.sqrt(Math.max(1, 2 * bgH3))) / countSec;
  const c14LodCps = (3 * Math.sqrt(Math.max(1, 2 * bgC14))) / countSec;
  const c14LoqCps = (10 * Math.sqrt(Math.max(1, 2 * bgC14))) / countSec;
  const liveH3Cps = activeEval.liveH3AboveBlank / countSec;
  const liveC14Cps = activeEval.liveC14AboveBlank / countSec;
  const burialDepthCm = missionContext.burialDepthCm ?? 16.0;
  const totalNsCapturedFmol = indirectCaptures[0].capturedFemtomolPerG + indirectCaptures[1].capturedFemtomolPerG;

  const evalStatus = (
    val: number,
    lod: number,
    loq: number,
    max: number,
    cautionHi?: number,
    cautionLo?: number
  ): SensorRangeStatus => {
    if (val >= max * 0.96) return 'SATURATED';
    if (cautionHi !== undefined && val > cautionHi) return 'CAUTION_LIMIT';
    if (cautionLo !== undefined && val < cautionLo) return 'CAUTION_LIMIT';
    if (val < lod) return 'BELOW_LOD';
    if (val < loq) return 'NEAR_LOD';
    return 'IN_RANGE';
  };

  const sensorChannels: SensorRangeSpec[] = [
    {
      id: 'rad-h3',
      code: 'RAD-H3',
      name: '³H Beta Spectroscopy (18.6 keV β⁻)',
      category: 'Radiation (SiPM)',
      bennerRef: 'Benner §(g),(j), Step 6',
      hardware: `EJ-200 + ${sipm.partNumber} + 24-bit SPI`,
      rangeMin: 0.005,
      rangeMax: maxLinearRateCps,
      unit: 'cps',
      scaleType: 'log',
      resolutionText: '1 ct (24-bit · 16.7M max)',
      lod3Sigma: Number(h3LodCps.toFixed(4)),
      loq10Sigma: Number(h3LoqCps.toFixed(4)),
      dynamicRangeDb: Number((20 * Math.log10(maxLinearRateCps / Math.max(0.001, h3LodCps))).toFixed(1)),
      sensitivityNote: `PDE ${sipm.pdePeakPct}% · ε_esc 24% · DCR ${sipmDcrAtTempKhz.toFixed(0)} kHz @ ${inputs.incubationTempC}°C`,
      currentValue: Number(liveH3Cps.toFixed(4)),
      currentValueText: `${liveH3Cps.toFixed(3)} cps (${activeEval.liveH3AboveBlank.toFixed(0)} cts)`,
      lodPositionPct: Number(calcRangePct(h3LodCps, 0.005, maxLinearRateCps, 'log').toFixed(1)),
      rangePositionPct: Number(calcRangePct(Math.max(0.005, liveH3Cps), 0.005, maxLinearRateCps, 'log').toFixed(1)),
      rawDigitizedWord: `0x${toHexU24(rawLowWinCounts)}`,
      status: evalStatus(liveH3Cps, h3LodCps, h3LoqCps, maxLinearRateCps),
    },
    {
      id: 'rad-c14',
      code: 'RAD-C14',
      name: '¹⁴C Beta Spectroscopy (156 keV β⁻)',
      category: 'Radiation (SiPM)',
      bennerRef: 'Benner §(g),(j), Step 6',
      hardware: `EJ-200 + ${sipm.partNumber} + 24-bit SPI`,
      rangeMin: 0.005,
      rangeMax: maxLinearRateCps,
      unit: 'cps',
      scaleType: 'log',
      resolutionText: '1 ct (24-bit · 16.7M max)',
      lod3Sigma: Number(c14LodCps.toFixed(4)),
      loq10Sigma: Number(c14LoqCps.toFixed(4)),
      dynamicRangeDb: Number((20 * Math.log10(maxLinearRateCps / Math.max(0.001, c14LodCps))).toFixed(1)),
      sensitivityNote: `PDE ${sipm.pdePeakPct}% · ε_esc 62% · pile-up ceiling ${(maxLinearRateCps / 1000).toFixed(0)} kcps`,
      currentValue: Number(liveC14Cps.toFixed(4)),
      currentValueText: `${liveC14Cps.toFixed(3)} cps (${activeEval.liveC14AboveBlank.toFixed(0)} cts)`,
      lodPositionPct: Number(calcRangePct(c14LodCps, 0.005, maxLinearRateCps, 'log').toFixed(1)),
      rangePositionPct: Number(calcRangePct(Math.max(0.005, liveC14Cps), 0.005, maxLinearRateCps, 'log').toFixed(1)),
      rawDigitizedWord: `0x${toHexU24(rawHighWinCounts)}`,
      status: evalStatus(liveC14Cps, c14LodCps, c14LoqCps, maxLinearRateCps),
    },
    {
      id: 'opt-ox1',
      code: 'OPT-OX1',
      name: 'TiSO₄ H₂O₂ Photometer (410 nm)',
      category: 'Optical (LoC)',
      bennerRef: 'Benner §(m) · LoC 0x10',
      hardware: `410 nm LED + PD + ${adcBitDepth}-bit ADC (1 mm)`,
      rangeMin: 0.002,
      rangeMax: 2.2,
      unit: 'AU',
      scaleType: 'linear',
      resolutionText: `${adcBitDepth}-bit (ΔA ≈ ${opticalLodAu.toFixed(5)} AU)`,
      lod3Sigma: oxidantTests[0].opticalLodSignal,
      loq10Sigma: Number((oxidantTests[0].opticalLodSignal * 3.3).toFixed(4)),
      dynamicRangeDb: Number((20 * Math.log10(2.2 / oxidantTests[0].opticalLodSignal)).toFixed(1)),
      sensitivityNote: `ε = 740 M⁻¹cm⁻¹ · 12.57 µL cell · ${oxidantTests[0].concEstimateLabel}`,
      currentValue: oxidantTests[0].measuredSignal,
      currentValueText: `${oxidantTests[0].measuredSignal.toFixed(3)} AU`,
      lodPositionPct: Number(calcRangePct(oxidantTests[0].opticalLodSignal, 0.002, 2.2, 'linear').toFixed(1)),
      rangePositionPct: Number(calcRangePct(oxidantTests[0].measuredSignal, 0.002, 2.2, 'linear').toFixed(1)),
      rawDigitizedWord: adcBitDepth === 24 ? `0x${toHexU24(oxidantTests[0].adcRawCounts)}` : `0x${toHexU16(oxidantTests[0].adcRawCounts)}`,
      status: evalStatus(oxidantTests[0].measuredSignal, oxidantTests[0].opticalLodSignal, oxidantTests[0].opticalLodSignal * 3.3, 2.2),
    },
    {
      id: 'opt-ox2',
      code: 'OPT-OX2',
      name: 'FOX Peroxide Photometer (560 nm)',
      category: 'Optical (LoC)',
      bennerRef: 'Benner §(m) · LoC 0x11',
      hardware: `560 nm LED + PD + ${adcBitDepth}-bit ADC (1 mm)`,
      rangeMin: 0.002,
      rangeMax: 2.2,
      unit: 'AU',
      scaleType: 'linear',
      resolutionText: `${adcBitDepth}-bit (ΔA ≈ ${opticalLodAu.toFixed(5)} AU)`,
      lod3Sigma: oxidantTests[1].opticalLodSignal,
      loq10Sigma: Number((oxidantTests[1].opticalLodSignal * 3.3).toFixed(4)),
      dynamicRangeDb: Number((20 * Math.log10(2.2 / oxidantTests[1].opticalLodSignal)).toFixed(1)),
      sensitivityNote: `ε = 45,000 M⁻¹cm⁻¹ · ${oxidantTests[1].concEstimateLabel} (LOD ${oxidantTests[1].concLodLabel})`,
      currentValue: oxidantTests[1].measuredSignal,
      currentValueText: `${oxidantTests[1].measuredSignal.toFixed(3)} AU`,
      lodPositionPct: Number(calcRangePct(oxidantTests[1].opticalLodSignal, 0.002, 2.2, 'linear').toFixed(1)),
      rangePositionPct: Number(calcRangePct(oxidantTests[1].measuredSignal, 0.002, 2.2, 'linear').toFixed(1)),
      rawDigitizedWord: adcBitDepth === 24 ? `0x${toHexU24(oxidantTests[1].adcRawCounts)}` : `0x${toHexU16(oxidantTests[1].adcRawCounts)}`,
      status: evalStatus(oxidantTests[1].measuredSignal, oxidantTests[1].opticalLodSignal, oxidantTests[1].opticalLodSignal * 3.3, 2.2),
    },
    {
      id: 'opt-ox3',
      code: 'OPT-OX3',
      name: 'NBT Superoxide O₂⁻ Photometer (560 nm)',
      category: 'Optical (LoC)',
      bennerRef: 'Benner §(m) · LoC 0x12',
      hardware: `560 nm LED + PD + ${adcBitDepth}-bit ADC (1 mm)`,
      rangeMin: 0.002,
      rangeMax: 2.2,
      unit: 'AU',
      scaleType: 'linear',
      resolutionText: `${adcBitDepth}-bit (ΔA ≈ ${opticalLodAu.toFixed(5)} AU)`,
      lod3Sigma: oxidantTests[2].opticalLodSignal,
      loq10Sigma: Number((oxidantTests[2].opticalLodSignal * 3.3).toFixed(4)),
      dynamicRangeDb: Number((20 * Math.log10(2.2 / oxidantTests[2].opticalLodSignal)).toFixed(1)),
      sensitivityNote: `ε = 15,000 M⁻¹cm⁻¹ · ${oxidantTests[2].concEstimateLabel} (Viking ROS test)`,
      currentValue: oxidantTests[2].measuredSignal,
      currentValueText: `${oxidantTests[2].measuredSignal.toFixed(3)} AU`,
      lodPositionPct: Number(calcRangePct(oxidantTests[2].opticalLodSignal, 0.002, 2.2, 'linear').toFixed(1)),
      rangePositionPct: Number(calcRangePct(oxidantTests[2].measuredSignal, 0.002, 2.2, 'linear').toFixed(1)),
      rawDigitizedWord: adcBitDepth === 24 ? `0x${toHexU24(oxidantTests[2].adcRawCounts)}` : `0x${toHexU16(oxidantTests[2].adcRawCounts)}`,
      status: evalStatus(oxidantTests[2].measuredSignal, oxidantTests[2].opticalLodSignal, oxidantTests[2].opticalLodSignal * 3.3, 2.2),
    },
    {
      id: 'opt-ox4',
      code: 'OPT-OX4',
      name: 'Hydroethidine O₂⁻ Fluorometer (580 nm)',
      category: 'Optical (LoC)',
      bennerRef: 'Benner §(m) · LoC 0x13',
      hardware: `490/580 nm Filter PD + ${adcBitDepth}-bit ADC`,
      rangeMin: 1.0,
      rangeMax: 4000,
      unit: 'RFU',
      scaleType: 'log',
      resolutionText: `${adcBitDepth}-bit (${(4000 / adcFullScale).toExponential(1)} RFU/LSB)`,
      lod3Sigma: oxidantTests[3].opticalLodSignal,
      loq10Sigma: Number((oxidantTests[3].opticalLodSignal * 3.3).toFixed(1)),
      dynamicRangeDb: Number((20 * Math.log10(4000 / oxidantTests[3].opticalLodSignal)).toFixed(1)),
      sensitivityNote: `Georgiou O₂⁻ confirmation · ${oxidantTests[3].concEstimateLabel}`,
      currentValue: oxidantTests[3].measuredSignal,
      currentValueText: `${oxidantTests[3].measuredSignal.toFixed(1)} RFU`,
      lodPositionPct: Number(calcRangePct(oxidantTests[3].opticalLodSignal, 1.0, 4000, 'log').toFixed(1)),
      rangePositionPct: Number(calcRangePct(oxidantTests[3].measuredSignal, 1.0, 4000, 'log').toFixed(1)),
      rawDigitizedWord: adcBitDepth === 24 ? `0x${toHexU24(oxidantTests[3].adcRawCounts)}` : `0x${toHexU16(oxidantTests[3].adcRawCounts)}`,
      status: evalStatus(oxidantTests[3].measuredSignal, oxidantTests[3].opticalLodSignal, oxidantTests[3].opticalLodSignal * 3.3, 4000),
    },
    {
      id: 'opt-ox5',
      code: 'OPT-OX5',
      name: 'Rhodazine D Dissolved O₂ Control (555 nm)',
      category: 'Optical (LoC)',
      bennerRef: 'Benner §(m) · LoC 0x14',
      hardware: `555 nm LED + PD + ${adcBitDepth}-bit ADC (1 mm)`,
      rangeMin: 0.002,
      rangeMax: 2.2,
      unit: 'AU',
      scaleType: 'linear',
      resolutionText: `${adcBitDepth}-bit (ΔA ≈ ${opticalLodAu.toFixed(5)} AU)`,
      lod3Sigma: oxidantTests[4].opticalLodSignal,
      loq10Sigma: Number((oxidantTests[4].opticalLodSignal * 3.3).toFixed(4)),
      dynamicRangeDb: Number((20 * Math.log10(2.2 / oxidantTests[4].opticalLodSignal)).toFixed(1)),
      sensitivityNote: `Separates adsorbed O₂ vs ROS · ${oxidantTests[4].concEstimateLabel}`,
      currentValue: oxidantTests[4].measuredSignal,
      currentValueText: `${oxidantTests[4].measuredSignal.toFixed(3)} AU`,
      lodPositionPct: Number(calcRangePct(oxidantTests[4].opticalLodSignal, 0.002, 2.2, 'linear').toFixed(1)),
      rangePositionPct: Number(calcRangePct(oxidantTests[4].measuredSignal, 0.002, 2.2, 'linear').toFixed(1)),
      rawDigitizedWord: adcBitDepth === 24 ? `0x${toHexU24(oxidantTests[4].adcRawCounts)}` : `0x${toHexU16(oxidantTests[4].adcRawCounts)}`,
      status: evalStatus(oxidantTests[4].measuredSignal, oxidantTests[4].opticalLodSignal, oxidantTests[4].opticalLodSignal * 3.3, 2.2),
    },
    {
      id: 'cap-ns',
      code: 'CAP-NS',
      name: 'Indirect N/S Reduction Capture Traps',
      category: 'Chemical Trap',
      bennerRef: 'Benner §(h) · Probe A-2',
      hardware: 'Phenylcyanate (-NH₂) + Phenylmercury (-SH)',
      rangeMin: 1.0,
      rangeMax: 50000,
      unit: 'fmol/g',
      scaleType: 'log',
      resolutionText: '0.25 fmol/g (SiPM coupled)',
      lod3Sigma: 3.8,
      loq10Sigma: 12.5,
      dynamicRangeDb: Number((20 * Math.log10(50000 / 3.8)).toFixed(1)),
      sensitivityNote: `Amine ${indirectCaptures[0].capturedFemtomolPerG} + Thiol ${indirectCaptures[1].capturedFemtomolPerG} fmol/g`,
      currentValue: Number(totalNsCapturedFmol.toFixed(2)),
      currentValueText: `${totalNsCapturedFmol.toFixed(1)} fmol/g`,
      lodPositionPct: Number(calcRangePct(3.8, 1.0, 50000, 'log').toFixed(1)),
      rangePositionPct: Number(calcRangePct(Math.max(1.0, totalNsCapturedFmol), 1.0, 50000, 'log').toFixed(1)),
      rawDigitizedWord: `0x${toHexU16(totalNsCapturedFmol * 4)}`,
      status: evalStatus(totalNsCapturedFmol, 3.8, 12.5, 50000),
    },
    {
      id: 'mass-us',
      code: 'MASS-US',
      name: 'Per-Tube Ultrasonic Mass Transducer',
      category: 'Environmental',
      bennerRef: 'FR-MIS-028 · 7-Tube Carousel',
      hardware: 'Piezo Resonance Bridge (40 kHz · 7×)',
      rangeMin: 0.0,
      rangeMax: 2.0,
      unit: 'g',
      scaleType: 'linear',
      resolutionText: '16-bit (±0.005 g / ±5 mg)',
      lod3Sigma: 0.015,
      loq10Sigma: 0.05,
      dynamicRangeDb: 42.5,
      sensitivityNote: 'Distinguishes 0.25 cm³ (~0.4 g) vs 1.0 g fill; T6/T7 blank = 0.000 g',
      currentValue: soilMassG,
      currentValueText: `${soilMassG.toFixed(2)} g/tube`,
      lodPositionPct: Number(calcRangePct(0.015, 0, 2.0, 'linear').toFixed(1)),
      rangePositionPct: Number(calcRangePct(soilMassG, 0, 2.0, 'linear').toFixed(1)),
      rawDigitizedWord: `0x${toHexU16(soilMassG * 1000)}`,
      status: evalStatus(soilMassG, 0.015, 0.05, 2.0, 1.85, 0.2),
    },
    {
      id: 'env-temp',
      code: 'ENV-TEMP',
      name: 'Assay Chamber & SiPM RTD Thermistor',
      category: 'Environmental',
      bennerRef: 'Benner Step 3 (0–5 °C) · FR-BIO-003',
      hardware: 'Pt1000 RTD + 16-bit Sigma-Delta ADC',
      rangeMin: -110,
      rangeMax: 85,
      unit: '°C',
      scaleType: 'linear',
      resolutionText: '0.01 °C (acc ±0.05 °C)',
      lod3Sigma: -105,
      loq10Sigma: -100,
      dynamicRangeDb: 75.8,
      sensitivityNote: 'Target 0–5 °C liquid brine & cryo-SiPM band (dDCR/dT = 2×/8 °C)',
      currentValue: inputs.incubationTempC,
      currentValueText: `${inputs.incubationTempC.toFixed(1)} °C`,
      lodPositionPct: 2.5,
      rangePositionPct: Number(calcRangePct(inputs.incubationTempC, -110, 85, 'linear').toFixed(1)),
      rawDigitizedWord: `0x${toHexI16(inputs.incubationTempC * 100)}`,
      status: inputs.incubationTempC >= 0 && inputs.incubationTempC <= 5 ? 'IN_RANGE' : 'CAUTION_LIMIT',
    },
    {
      id: 'env-pres',
      code: 'ENV-PRES',
      name: 'Headspace MEMS Barometric & Leak Sensor',
      category: 'Environmental',
      bennerRef: 'Benner Step 2 (~7 mbar) · FR-BIO-009',
      hardware: 'Low-P Piezoresistive MEMS + 16-bit ADC',
      rangeMin: 0.1,
      rangeMax: 25.0,
      unit: 'mbar',
      scaleType: 'linear',
      resolutionText: '0.002 mbar (acc ±0.02 mbar)',
      lod3Sigma: 0.15,
      loq10Sigma: 0.5,
      dynamicRangeDb: 62.0,
      sensitivityNote: 'Verifies Mars ambient 6–8 mbar dosing & seal leak ≤ 0.50 mbar/h',
      currentValue: inputs.chamberPressureMbar,
      currentValueText: `${inputs.chamberPressureMbar.toFixed(2)} mbar`,
      lodPositionPct: Number(calcRangePct(0.15, 0.1, 25.0, 'linear').toFixed(1)),
      rangePositionPct: Number(calcRangePct(inputs.chamberPressureMbar, 0.1, 25.0, 'linear').toFixed(1)),
      rawDigitizedWord: `0x${toHexU16(inputs.chamberPressureMbar * 100)}`,
      status: inputs.chamberPressureMbar >= 5.5 && inputs.chamberPressureMbar <= 9.5 ? 'IN_RANGE' : 'CAUTION_LIMIT',
    },
    {
      id: 'mech-imu',
      code: 'MECH-IMU',
      name: 'Post-Impact IMU & Burial Depth Sensor',
      category: 'Environmental',
      bennerRef: 'FR-MIS-026 · Harpoon R50 Gate',
      hardware: '3-Axis ±500 g₀ MEMS IMU + Penetration Calc',
      rangeMin: 0,
      rangeMax: 25,
      unit: 'cm',
      scaleType: 'linear',
      resolutionText: '0.1 cm depth · 0.05° tilt',
      lod3Sigma: 2.0,
      loq10Sigma: 4.8,
      dynamicRangeDb: 48.0,
      sensitivityNote: 'Confirms 2–5 cm auger target zone & R=50 mm steel harpoon burial (≥4.8 cm)',
      currentValue: Number(burialDepthCm.toFixed(1)),
      currentValueText: `${burialDepthCm.toFixed(1)} cm`,
      lodPositionPct: Number(calcRangePct(4.8, 0, 25, 'linear').toFixed(1)),
      rangePositionPct: Number(calcRangePct(burialDepthCm, 0, 25, 'linear').toFixed(1)),
      rawDigitizedWord: `0x${toHexU16(burialDepthCm * 100)}`,
      status: burialDepthCm >= 4.8 && burialDepthCm <= 24 ? 'IN_RANGE' : 'CAUTION_LIMIT',
    },
  ];

  // =========================================================================
  // 6-STAGE DATA COLLECTION SCHEDULE & BYTE/ENERGY BUDGET (Benner 0..78 h)
  // =========================================================================
  const fecOverheadFactor = 1.28; // CCSDS Reed-Solomon (255,223) + SECDED + sync framing
  const optWordBytes = adcBitDepth === 24 ? 3 : 2;
  const optFramePayloadBytes = 15 * optWordBytes * 2 + 12; // 15 ch (I + ref/dark delta) + status/P/T
  const phsBytesPerTube = phsBins * 2; // 16-bit bin counts per energy channel

  const mkPhase = (
    step: number,
    phaseName: string,
    windowLabel: string,
    durationHours: number,
    activeSensors: string,
    cadenceLabel: string,
    samplesPerTube: number,
    tubesSampled: number,
    bytesPerSample: number,
    activePowerW: number,
    dutyFrac: number
  ): DataCollectionPhaseRow => {
    const rawKB = (samplesPerTube * tubesSampled * bytesPerSample) / 1024;
    const codedKB = rawKB * fecOverheadFactor;
    const energyMWh = activePowerW * durationHours * dutyFrac * 1000;
    return {
      step,
      phaseName,
      windowLabel,
      durationHours,
      activeSensors,
      cadenceLabel,
      samplesPerTube,
      tubesSampled,
      bytesPerSample,
      rawKB: Number(rawKB.toFixed(2)),
      codedKB: Number(codedKB.toFixed(2)),
      energyMWh: Number(energyMWh.toFixed(1)),
    };
  };

  const incubationSamples = Math.max(4, Math.ceil((68 * 60) / samplingIntervalMin));
  const dataCollectionSchedule: DataCollectionPhaseRow[] = [
    mkPhase(
      1,
      'Soil Acquisition & 100 nm Filter Load',
      '0–2 h',
      2,
      'IMU Burial + 7× Ultrasonic Mass + Auger Motor I + T/P',
      '1 / 2 min + 10 Hz shock burst',
      60,
      7,
      64,
      1.85,
      0.18
    ),
    mkPhase(
      2,
      'Dual Radio-Tracer Dosing (¹⁴C + ³H)',
      '2–4 h',
      2,
      'MEMS Barometer + Leak Rate + Valve Hall + T + Initial Blank SiPM',
      '1 / 1 min',
      120,
      7,
      72,
      0.95,
      0.15
    ),
    mkPhase(
      3,
      'Cold Dark Incubation (0–5 °C · 68 h)',
      '4–72 h',
      68,
      '7× SiPM Scalers + 15-Ch LoC Optical + T/P + 4× Interim PHS Snapshots',
      `1 / ${samplingIntervalMin} min (+ PHS q17h)`,
      incubationSamples,
      7,
      96 + Math.round((4 * phsBytesPerTube) / Math.max(1, incubationSamples)),
      0.42,
      0.08
    ),
    mkPhase(
      4,
      'Unlabeled Gas Flush & HCl Acidification',
      '72–74 h',
      2,
      'Headspace P/T + Carbonate Purge Monitor + SiPM Headspace Decay',
      '1 / 1 min',
      120,
      7,
      80,
      1.15,
      0.22
    ),
    mkPhase(
      5,
      '100 nm Porous Filter Solvent Extraction',
      '74–76 h',
      2,
      '5-Media Microfluidic Valve State + 15-Ch LoC Absorbance + N/S Traps',
      '1 / 2 min',
      60,
      7,
      optFramePayloadBytes + 44,
      1.25,
      0.25
    ),
    mkPhase(
      6,
      'SiPM Beta Spectroscopy & UHF Downlink',
      '76–78 h',
      2,
      `7× ${phsBins}-bin PHS Spectra + 24-bit Scalers + T6/T7 Controls + 400 MHz UHF`,
      `${inputs.countWindowMin} min integration × 7 tubes`,
      6,
      7,
      phsBytesPerTube + 128,
      2.6,
      0.45
    ),
  ];

  // =========================================================================
  // LIVE CCSDS PROXIMITY-1 / FR-MIS-024 TELEMETRY DATA STREAM FEED
  // =========================================================================
  const probeCount = missionContext.probeCount ?? (missionContext.configKey === 'B' ? 7 : 3);
  const flashBufferMB = missionContext.bufferMB ?? (missionContext.configKey === 'B' ? 256 : 64);
  const progressFrac = clamp(h / 78, 0, 1);

  const mkApid = (
    apidHex: string,
    name: string,
    srsRef: string,
    sourceSensors: string,
    payloadBytes: number,
    cadenceLabel: string,
    packetsTotal78h: number,
    packetsEmittedToNow: number,
    decodedFields: DecodedPacketField[]
  ): TelemetryApidStream => {
    const headerAndCrcBytes = 16; // 6B CCSDS Primary + 6B MET Secondary + 4B CRC-32
    const frameBytes = payloadBytes + headerAndCrcBytes;
    const rawKB78h = (packetsTotal78h * payloadBytes) / 1024;
    const codedKB78h = ((packetsTotal78h * frameBytes) / 1024) * fecOverheadFactor;
    const seqNow = Math.max(0, packetsEmittedToNow);
    const apidNum = parseInt(apidHex, 16) & 0x07ff;
    // CCSDS Primary Header (6 bytes): Ver(3b)=0 | Type=0 | SecHdr=1 | APID(11b) | SeqFlags=3 | SeqCnt(14b) | Len-1(16b)
    const w0 = 0x0800 | apidNum;
    const w1 = 0xc000 | (seqNow & 0x3fff);
    const w2 = (payloadBytes + 6 - 1) & 0xffff;
    const hexHeader = `${toHexU16(w0)} ${toHexU16(w1)} ${toHexU16(w2)} ${toHexU24(Math.round(h * 3600))}`;
    const hexPayloadPreview = decodedFields.map((f) => f.rawHex).join(' ');
    const crc32Hex = computeCrc32Hex(`${hexHeader}|${hexPayloadPreview}|${apidHex}`);
    return {
      apidHex,
      name,
      srsRef,
      sourceSensors,
      payloadBytes,
      headerAndCrcBytes,
      frameBytes,
      cadenceLabel,
      packetsTotal78h,
      packetsEmittedToNow: seqNow,
      rawKB78h: Number(rawKB78h.toFixed(2)),
      codedKB78h: Number(codedKB78h.toFixed(2)),
      shareOfBandwidthPct: 0, // backfilled after total sum
      crc32Hex,
      hexHeader,
      hexPayloadPreview,
      decodedFields,
    };
  };

  const solIndex = Math.floor(h / 24.66);
  const hourInSol = h - solIndex * 24.66;
  const solTimestamp = `SOL ${String(solIndex).padStart(2, '0')} · ${String(Math.floor(hourInSol)).padStart(2, '0')}:${String(Math.floor((hourInSol % 1) * 60)).padStart(2, '0')} LMST`;

  const burnFrac = clamp(h / 78, 0, 1);
  const usedWh = missionContext.scienceEval.totalEnergyRequiredWh * burnFrac;
  const remWhBase = Math.max(0.4, missionContext.energyWh - usedWh);
  const linkBase = missionContext.linkEval.linkMarginDb;

  const highOxidantDetected = oxidantTests.filter((t) => t.detected).length >= 3;
  const unpurgedCarbAlert = !inputs.acidFlushEnabled && inputs.carbonateIndex >= 50;

  const validityMask =
    (inputs.acidFlushEnabled ? 0x01 : 0x00) |
    (inputs.nutrientBoostEnabled ? 0x02 : 0x00) |
    (burialDepthCm >= 4.8 ? 0x04 : 0x00) |
    (spikedPositiveSnr >= 10 ? 0x08 : 0x00) |
    (highOxidantDetected ? 0x10 : 0x00) |
    (unpurgedCarbAlert ? 0x80 : 0x00);

  const hkTotalPkts = Math.ceil((78 * 60) / samplingIntervalMin) + 24;
  const radScalerTotalPkts = Math.ceil((74 * 60) / samplingIntervalMin) + 35;
  const phsTotalPkts = 7 * 12; // 7 tubes × (baseline + 4 interim + 5 media + 2 final replicate spectra)
  const optTotalPkts = Math.ceil((74 * 60) / samplingIntervalMin) + 40;
  const ctrlTotalPkts = 48;
  const nsBalanceTotalPkts = 24;

  const apidStreamsRaw: TelemetryApidStream[] = [
    mkApid(
      '0x101',
      'Housekeeping, Thermal, Pressure & Ultrasonic Mass',
      'FR-MIS-024 / FR-BIO-003 / FR-MIS-028',
      'Pt1000 RTD, MEMS Barometer, 7× Ultrasonic Mass, IMU Burial, V_bat',
      64,
      `Every ${samplingIntervalMin} min (+ events)`,
      hkTotalPkts,
      Math.max(1, Math.round(hkTotalPkts * progressFrac)),
      [
        { offset: '+00', field: 'Chamber Temp (×100 °C)', rawHex: toHexI16(inputs.incubationTempC * 100), engineeringValue: `${inputs.incubationTempC.toFixed(2)} °C` },
        { offset: '+02', field: 'Headspace Pressure (×100 mb)', rawHex: toHexU16(inputs.chamberPressureMbar * 100), engineeringValue: `${inputs.chamberPressureMbar.toFixed(2)} mbar` },
        { offset: '+04', field: 'Tube 1 Ultrasonic Mass (mg)', rawHex: toHexU16(soilMassG * 1000), engineeringValue: `${(soilMassG * 1000).toFixed(0)} mg` },
        { offset: '+06', field: 'Harpoon Burial Depth (×100 cm)', rawHex: toHexU16(burialDepthCm * 100), engineeringValue: `${burialDepthCm.toFixed(1)} cm` },
        { offset: '+08', field: 'Battery Remaining (×100 Wh)', rawHex: toHexU16(remWhBase * 100), engineeringValue: `${remWhBase.toFixed(2)} Wh` },
        { offset: '+0A', field: 'Interlock & Validity Bitmask', rawHex: toHexU16(validityMask), engineeringValue: `0b${validityMask.toString(2).padStart(8, '0')}` },
      ]
    ),
    mkApid(
      '0x102',
      '7-Tube Dual-Window SiPM Beta Scalers (³H & ¹⁴C)',
      'FR-BIO-001 / FR-BIO-006 / Benner Step 6',
      `7× 24-bit SPI Counters (${sipm.partNumber} Low/High ROIs + Dead-Time)`,
      96,
      `Every ${samplingIntervalMin} min + ${inputs.countWindowMin}m readout`,
      radScalerTotalPkts,
      Math.max(1, Math.round(radScalerTotalPkts * progressFrac)),
      [
        { offset: '+00', field: 'T1 Raw ³H ROI (24-bit SPI)', rawHex: toHexU24(rawLowWinCounts), engineeringValue: `${rawLowWinCounts.toFixed(0)} cts` },
        { offset: '+03', field: 'T1 Raw ¹⁴C ROI (24-bit SPI)', rawHex: toHexU24(rawHighWinCounts), engineeringValue: `${rawHighWinCounts.toFixed(0)} cts` },
        { offset: '+06', field: 'T5 Sterile Ctrl Total (24-bit)', rawHex: toHexU24(activeEval.ctrlTotal), engineeringValue: `${activeEval.ctrlTotal.toFixed(0)} cts` },
        { offset: '+09', field: 'SiPM DCR @ Temp (×10 kHz)', rawHex: toHexU16(sipmDcrAtTempKhz * 10), engineeringValue: `${sipmDcrAtTempKhz.toFixed(1)} kHz` },
        { offset: '+0B', field: 'Dead-Time Loss (×1000 %)', rawHex: toHexU16(deadTimeLossPct * 1000), engineeringValue: `${deadTimeLossPct.toFixed(4)} %` },
      ]
    ),
    mkApid(
      '0x103',
      `SiPM ${phsBins}-Bin Pulse-Height Spectroscopy Histograms`,
      'FR-BIO-006 / FR-BIO-008',
      `7 Tubes × ${phsBins} Energy Bins (1–92 pe, 16-bit/bin) for Earth Deconvolution`,
      phsBytesPerTube + 16,
      '12 Full-Carousel Sweeps / 78 h',
      phsTotalPkts,
      Math.max(1, Math.round(phsTotalPkts * clamp((h - 2) / 76, 0, 1))),
      [
        { offset: '+00', field: 'Histogram Bin Count / Tube ID', rawHex: `${toHexU16((phsBins << 4) | 1)}`, engineeringValue: `${phsBins} bins · Tube 1` },
        { offset: '+02', field: '³H Peak Bin (8.5 pe, cpm×10)', rawHex: toHexU16((pulseHeightSpectrum[4]?.h3SignalRate ?? 0) * 10), engineeringValue: `${(pulseHeightSpectrum[4]?.h3SignalRate ?? 0).toFixed(1)} cpm` },
        { offset: '+04', field: '¹⁴C Peak Bin (44 pe, cpm×10)', rawHex: toHexU16((pulseHeightSpectrum[21]?.c14SignalRate ?? 0) * 10), engineeringValue: `${(pulseHeightSpectrum[21]?.c14SignalRate ?? 0).toFixed(1)} cpm` },
        { offset: '+06', field: 'Deconv ³H / ¹⁴C Ratio (×100)', rawHex: toHexU16(hydrophobicRatioH3C14 * 100), engineeringValue: `${hydrophobicRatioH3C14.toFixed(2)}` },
        { offset: '+08', field: 'Spillover det(M) (×10000)', rawHex: toHexU16(matrixDeterminant * 10000), engineeringValue: `${matrixDeterminant.toFixed(4)}` },
      ]
    ),
    mkApid(
      '0x104',
      `15-Channel LoC Optical Oxidant Array (${adcBitDepth}-bit)`,
      'Benner §(m) / LOC-V3 / FR-BIO-006',
      '5× LoC Chips (0x10..0x14) × 3 Cells · OX-1..OX-5 (410–580 nm)',
      optFramePayloadBytes,
      `Every ${samplingIntervalMin} min + Step 5 sweep`,
      optTotalPkts,
      Math.max(1, Math.round(optTotalPkts * progressFrac)),
      [
        { offset: '+00', field: 'OX-1 TiSO₄ 410nm ADC (I)', rawHex: adcBitDepth === 24 ? toHexU24(oxidantTests[0].adcRawCounts) : toHexU16(oxidantTests[0].adcRawCounts), engineeringValue: `${oxidantTests[0].measuredSignal} AU` },
        { offset: '+03', field: 'OX-2 FOX 560nm ADC (I)', rawHex: adcBitDepth === 24 ? toHexU24(oxidantTests[1].adcRawCounts) : toHexU16(oxidantTests[1].adcRawCounts), engineeringValue: `${oxidantTests[1].measuredSignal} AU` },
        { offset: '+06', field: 'OX-3 NBT 560nm ADC (I)', rawHex: adcBitDepth === 24 ? toHexU24(oxidantTests[2].adcRawCounts) : toHexU16(oxidantTests[2].adcRawCounts), engineeringValue: `${oxidantTests[2].measuredSignal} AU` },
        { offset: '+09', field: 'OX-4 HE 580nm Fluor (RFU)', rawHex: toHexU16(oxidantTests[3].measuredSignal * 10), engineeringValue: `${oxidantTests[3].measuredSignal} RFU` },
        { offset: '+0B', field: 'OX-5 O₂ Ctrl 555nm ADC', rawHex: adcBitDepth === 24 ? toHexU24(oxidantTests[4].adcRawCounts) : toHexU16(oxidantTests[4].adcRawCounts), engineeringValue: `${oxidantTests[4].measuredSignal} AU` },
      ]
    ),
    mkApid(
      '0x105',
      'Mandatory Controls, T6 Blank, T7 Spike & HCl Purge Audit',
      'FR-BIO-002 / FR-MIS-029',
      'T5 Heat-Killed, T6 No-Soil Blank, T7 4.5 Bq Spike, HCl Valve',
      56,
      'Every 90 min + Step 4/6 Gates',
      ctrlTotalPkts,
      Math.max(1, Math.round(ctrlTotalPkts * progressFrac)),
      [
        { offset: '+00', field: 'T6 No-Soil Blank (×10 cts)', rawHex: toHexU16(sipmCoincidenceBgCounts * 10), engineeringValue: `${sipmCoincidenceBgCounts.toFixed(1)} cts` },
        { offset: '+02', field: 'T7 4.5 Bq Spike SNR (×10 σ)', rawHex: toHexU16(spikedPositiveSnr * 10), engineeringValue: `${spikedPositiveSnr.toFixed(1)} σ` },
        { offset: '+04', field: 'HCl Purge Residual (×1000 %)', rawHex: toHexU16(residualCarbFraction * 100000), engineeringValue: `${(residualCarbFraction * 100).toFixed(2)} %` },
        { offset: '+06', field: 'Lipid ΔR_lipid (×100)', rawHex: toHexU16(lipidEnrichmentDeltaR * 100), engineeringValue: `${lipidEnrichmentDeltaR.toFixed(2)}×` },
        { offset: '+08', field: 'CO+H₂ Fuel Boost (×100)', rawHex: toHexU16(nutrientBoostRatioObserved * 100), engineeringValue: `${nutrientBoostRatioObserved.toFixed(2)}×` },
      ]
    ),
    mkApid(
      '0x106',
      'Indirect N/S Capture Traps & Radiotracer Mass Balance',
      'Benner §(h) / FR-BIO-004',
      'Phenylcyanate (-NH₂), Phenylmercury (-SH), 6-Compartment Isotope Audit',
      72,
      'Every 3 h + Post-Extraction Audit',
      nsBalanceTotalPkts,
      Math.max(1, Math.round(nsBalanceTotalPkts * progressFrac)),
      [
        { offset: '+00', field: 'Amine -NH₂ Trap (×10 fmol/g)', rawHex: toHexU16(indirectCaptures[0].capturedFemtomolPerG * 10), engineeringValue: `${indirectCaptures[0].capturedFemtomolPerG} fmol/g` },
        { offset: '+02', field: 'Thiol -SH Trap (×10 fmol/g)', rawHex: toHexU16(indirectCaptures[1].capturedFemtomolPerG * 10), engineeringValue: `${indirectCaptures[1].capturedFemtomolPerG} fmol/g` },
        { offset: '+04', field: 'Input Dose (×100 µCi)', rawHex: toHexU16(tracerDoseMicroCi * 100), engineeringValue: `${tracerDoseMicroCi.toFixed(2)} µCi` },
        { offset: '+06', field: 'Purged Fraction (×100 %)', rawHex: toHexU16((radiotracerMassBalance[0].pctOfDose + radiotracerMassBalance[1].pctOfDose) * 100), engineeringValue: `${(radiotracerMassBalance[0].pctOfDose + radiotracerMassBalance[1].pctOfDose).toFixed(2)} %` },
        { offset: '+08', field: 'Closure Residual (×1000 %)', rawHex: toHexU16(radiotracerMassBalance[5].pctOfDose * 1000), engineeringValue: `${radiotracerMassBalance[5].pctOfDose.toFixed(3)} %` },
      ]
    ),
  ];

  const totalRawKBPerProbe = apidStreamsRaw.reduce((s, a) => s + a.rawKB78h, 0);
  const totalCodedKBPerProbe = apidStreamsRaw.reduce((s, a) => s + a.codedKB78h, 0);
  const apidStreams: TelemetryApidStream[] = apidStreamsRaw.map((a) => ({
    ...a,
    shareOfBandwidthPct: Number(((a.codedKB78h / Math.max(0.01, totalCodedKBPerProbe)) * 100).toFixed(1)),
  }));

  const totalCodedMBPerProbe = Number((totalCodedKBPerProbe / 1024).toFixed(3));
  const fleetTotalCodedMB = Number((totalCodedMBPerProbe * probeCount).toFixed(3));
  const emittedCodedKBToNow = Number(
    apidStreams
      .reduce((s, a) => s + ((a.packetsEmittedToNow * a.frameBytes) / 1024) * fecOverheadFactor, 0)
      .toFixed(1)
  );
  const flashUtilizationPct = Number(((totalCodedMBPerProbe / Math.max(1, flashBufferMB)) * 100).toFixed(2));
  const avgStreamBps = Number(((totalCodedKBPerProbe * 1024 * 8) / (78 * 3600)).toFixed(1));
  const peakStreamBps = Number(
    (
      ((apidStreams[2].frameBytes * 7 + apidStreams[1].frameBytes + apidStreams[3].frameBytes) *
        fecOverheadFactor *
        8) /
      60
    ).toFixed(1)
  );

  const uhfDataRateKbps = missionContext.linkEval.dataRateKbps;
  const uhfPassDurationMin = missionContext.linkEval.passDurationMin;
  const uhfDataPerPassMB = missionContext.linkEval.dataPerPassMB;
  const passesForOneProbe = uhfDataPerPassMB > 0 ? totalCodedMBPerProbe / uhfDataPerPassMB : 99;
  const passesForFullFleet = uhfDataPerPassMB > 0 ? fleetTotalCodedMB / uhfDataPerPassMB : 99;
  const downlinkTxSecPerProbe =
    uhfDataRateKbps > 0 ? (totalCodedMBPerProbe * 8 * 1024) / uhfDataRateKbps : 0;
  const downlinkEnergyWhPerProbe = Number(
    ((missionContext.linkEval.txDcW * (downlinkTxSecPerProbe + Math.max(1, Math.ceil(passesForOneProbe)) * 25)) / 3600).toFixed(4)
  );

  // Build 4-Pass Mars Orbiter Relay Downlink Schedule (MRO / Odyssey / ExoMars TGO)
  const relayNames = ['MRO Electra UHF (Pass 1)', 'Mars Odyssey UHF (Pass 2)', 'ExoMars TGO Electra (Pass 3)', 'MRO Electra UHF (Pass 4)'];
  const passWindows = ['Sol 0 · T+04 h (Impact + Dose)', 'Sol 1 · T+30 h (Mid-Incubation)', 'Sol 2 · T+56 h (Late Incubation)', 'Sol 3 · T+78 h (Final Assay + PHS)'];
  const passContents = [
    'Impact IMU, 7× Ultrasonic Mass, Seal Interlock (0x101/0x105)',
    'Incubation Kinetics Scalers, LoC Baseline, Interim PHS (0x102/0x103/0x104)',
    'Extended Kinetics, Thermal/Pressure Drift, N/S Traps (0x101/0x102/0x106)',
    'Step 4 HCl Purge, 5-Media Extracts, Full 7-Tube PHS & Mass Balance (All APIDs)',
  ];
  const passArrivalFracs = [0.16, 0.28, 0.28, 0.28];
  let carryQueueMB = 0;
  const passSchedule: OrbiterPassAllocation[] = [0, 1, 2, 3].map((idx) => {
    const newDataMB = fleetTotalCodedMB * passArrivalFracs[idx];
    const queuedMB = carryQueueMB + newDataMB;
    const downlinkedMB = Math.min(queuedMB, uhfDataPerPassMB);
    carryQueueMB = Math.max(0, queuedMB - downlinkedMB);
    return {
      passIndex: idx + 1,
      solWindow: passWindows[idx],
      orbiterRelay: relayNames[idx],
      passCapacityMB: Number(uhfDataPerPassMB.toFixed(3)),
      queuedMB: Number(queuedMB.toFixed(3)),
      downlinkedMB: Number(downlinkedMB.toFixed(3)),
      remainingQueueMB: Number(carryQueueMB.toFixed(3)),
      utilizationPct: Number(clamp((downlinkedMB / Math.max(0.001, uhfDataPerPassMB)) * 100, 0, 100).toFixed(1)),
      contentSummary: passContents[idx],
    };
  });

  // Live chronological packet stream log synced to elapsedHours (last 10 frames)
  const liveFeedFrames: TelemetryLiveFrameEvent[] = [];
  const totalSlots = Math.max(1, Math.min(10, Math.floor(h / 2) + 1));
  for (let i = 0; i < totalSlots; i++) {
    const frac = totalSlots === 1 ? 1 : i / (totalSlots - 1);
    const tEv = Number((Math.max(0, h - (totalSlots - 1 - i) * Math.max(0.5, samplingIntervalMin / 60))).toFixed(2));
    const stEv =
      ASSAY_WORKFLOW_STAGES.find((st) => tEv >= st.startHour && tEv < st.endHour) ??
      ASSAY_WORKFLOW_STAGES[ASSAY_WORKFLOW_STAGES.length - 1];
    const apid = apidStreams[(i + stEv.step) % apidStreams.length];
    const pId: 'A-1' | 'A-2' | 'A-3' =
      apid.apidHex === '0x104' ? 'A-3' : apid.apidHex === '0x106' ? 'A-2' : 'A-1';
    const sIdx = Math.floor(tEv / 24.66);
    const hInS = tEv - sIdx * 24.66;
    const tsStr = `SOL ${String(sIdx).padStart(2, '0')} ${String(Math.floor(hInS)).padStart(2, '0')}:${String(Math.floor((hInS % 1) * 60)).padStart(2, '0')}`;
    const seq = 1000 + Math.floor(tEv * 4) + i;
    const summaryByApid: Record<string, string> = {
      '0x101': `T=${inputs.incubationTempC.toFixed(1)}°C P=${inputs.chamberPressureMbar.toFixed(1)}mb m=${soilMassG.toFixed(2)}g z=${burialDepthCm.toFixed(1)}cm V_rem=${remWhBase.toFixed(1)}Wh`,
      '0x102': `3H_ROI=${(rawLowWinCounts * (0.4 + 0.6 * frac)).toFixed(0)} 14C_ROI=${(rawHighWinCounts * (0.4 + 0.6 * frac)).toFixed(0)} DCR=${sipmDcrAtTempKhz.toFixed(0)}kHz`,
      '0x103': `${phsBins}-bin PHS sweep · ΔR_lipid=${lipidEnrichmentDeltaR.toFixed(2)}× · det(M)=${matrixDeterminant.toFixed(3)}`,
      '0x104': `15-ch LoC (${adcBitDepth}b) · OX-1=${oxidantTests[0].measuredSignal}AU OX-3=${oxidantTests[2].measuredSignal}AU OX-4=${oxidantTests[3].measuredSignal}RFU`,
      '0x105': `T6_blank=${sipmCoincidenceBgCounts.toFixed(1)} T7_spike=${spikedPositiveSnr.toFixed(1)}σ HCl=${inputs.acidFlushEnabled ? 'PURGED' : 'OFF'}`,
      '0x106': `NH2=${indirectCaptures[0].capturedFemtomolPerG} SH=${indirectCaptures[1].capturedFemtomolPerG} fmol/g · Balance=${(100 - radiotracerMassBalance[5].pctOfDose).toFixed(2)}%`,
    };
    liveFeedFrames.push({
      seq,
      elapsedHours: tEv,
      solTimestamp: tsStr,
      probeId: pId,
      apidHex: apid.apidHex,
      apidName: apid.name,
      stageStep: stEv.step,
      frameBytes: apid.frameBytes,
      crc32Hex: computeCrc32Hex(`${seq}|${apid.apidHex}|${tEv}|${summaryByApid[apid.apidHex]}`),
      summary: summaryByApid[apid.apidHex] ?? apid.sourceSensors,
      flag:
        apid.apidHex === '0x105' && unpurgedCarbAlert
          ? 'ALERT'
          : apid.apidHex === '0x104' && highOxidantDetected
            ? 'CAUTION'
            : 'NOMINAL',
    });
  }
  liveFeedFrames.reverse(); // Newest packet on top

  const streamHealth: TelemetryStreamModel['streamHealth'] =
    flashUtilizationPct > 85 || passesForFullFleet > 8 || linkBase < 3
      ? 'BUFFER_RISK'
      : flashUtilizationPct > 50 || passesForFullFleet > 4 || linkBase < 6
        ? 'MARGIN_TIGHT'
        : 'NOMINAL';

  const telemetryStream: TelemetryStreamModel = {
    probeCount,
    flashBufferMB,
    fecOverheadFactor,
    totalRawKBPerProbe: Number(totalRawKBPerProbe.toFixed(1)),
    totalCodedMBPerProbe,
    fleetTotalCodedMB,
    emittedCodedKBToNow,
    flashUtilizationPct,
    avgStreamBps,
    peakStreamBps,
    uhfDataRateKbps,
    uhfPassDurationMin,
    uhfDataPerPassMB,
    uhfLinkMarginDb: linkBase,
    passesForOneProbe: Number(passesForOneProbe.toFixed(3)),
    passesForFullFleet: Number(passesForFullFleet.toFixed(3)),
    downlinkTxSecPerProbe: Number(downlinkTxSecPerProbe.toFixed(1)),
    downlinkEnergyWhPerProbe,
    streamHealth,
    apidStreams,
    passSchedule,
    liveFeedFrames,
  };

  // Option A 3-Probe Surface Telemetry Packet Generator (Coupled to Mission Energy & 400 MHz Electra UHF Link)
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
      substituted: `${soilMassG.toFixed(2)} g · ${inputs.biomassCellsPerG.toLocaleString()} cells/g · 4.6×10⁻⁴ · ${tempActivityFactor.toFixed(2)} · ${pressureFactor.toFixed(2)} · ${nutrientBoostMultiplier.toFixed(2)} · ${kineticIntegral.toFixed(1)} h`,
      result: `${fixedCarbonSampleFmol.toFixed(1)} fmol C (${fixedCarbonFmolPerG.toFixed(1)} fmol C/g · ${fixedHydrogenFmolPerG.toFixed(1)} fmol H/g)`,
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
      symbolic: 'A(λ) = ε(λ) · l · c_oxidant = −log₁₀((I − I_d) / (I₀ − I_d))',
      substituted: `TiSO₄(410 nm) = ${oxidantTests[0].measuredSignal} AU (ADC ${oxidantTests[0].adcRawCounts}) · NBT(560 nm) = ${oxidantTests[2].measuredSignal} AU · ${adcBitDepth}-bit`,
      result: `${oxidantTests.filter((t) => t.detected).length}/5 oxidant channels > threshold · ΔA_LOD = ${oxidantTests[0].opticalLodSignal.toFixed(4)} AU`,
      reference: 'Benner Outline §(m), Georgiou et al. (2008) & LoC 1.0 mm Cell',
    },
    {
      id: 'f-spillover',
      stageTag: 'Step 6 · Spectral Deconvolution',
      title: '2-Channel ³H / ¹⁴C Beta Spillover Matrix Inversion',
      laymanExplanation:
        'Because ¹⁴C beta particles emit a broad spectrum of energies, ~14.5% of them fall into the lower-energy ³H window. Inverting the 2×2 detector response matrix on Earth cleanly separates true ³H and ¹⁴C activities and tracks dead-time loss.',
      symbolic: '[N_³H, N_¹⁴C]ᵀ = M⁻¹ · ([N_low, N_high]ᵀ − [B_low, B_high]ᵀ)  |  f_dead = 1 − (1 + R·τ_d)⁻¹',
      substituted: `det(M) = (${mHH}·${mCC} − ${mHC}·${mCH}) = ${matrixDeterminant.toFixed(4)} · Low=${rawLowWinCounts.toFixed(0)} · High=${rawHighWinCounts.toFixed(0)} cts`,
      result: `³H = ${deconvH3Counts.toFixed(1)} ± ${sigmaH3Counts.toFixed(1)} cts (${deconvH3Bq.toFixed(3)} Bq) · ¹⁴C = ${deconvC14Counts.toFixed(1)} ± ${sigmaC14Counts.toFixed(1)} cts (${deconvC14Bq.toFixed(3)} Bq)`,
      reference: 'Benner Double-Labeling §(j) & SiPM Pulse-Height Discriminator',
    },
    {
      id: 'f-mass-balance',
      stageTag: 'FR-BIO-004 · Radiotracer Audit',
      title: 'Closed Microcurie Radiotracer Mass Balance',
      laymanExplanation:
        'Every microcurie of ¹⁴C and ³H injected at Step 2 is accounted for across purged headspace, acid-evolved carbonate, water and toluene extracts, and 100 nm filter solids—preventing hidden adsorption losses from biasing the life verdict.',
      symbolic: 'A_dose = A_headspace + A_carb,HCl + A_H2O + A_toluene + A_solid + ε_closure',
      substituted: `${tracerDoseMicroCi.toFixed(2)} µCi (${doseTotalBq.toFixed(0)} Bq) = ${radiotracerMassBalance[0].totalBq.toFixed(0)} + ${radiotracerMassBalance[1].totalBq.toFixed(2)} + ${radiotracerMassBalance[2].totalBq.toFixed(2)} + ${radiotracerMassBalance[3].totalBq.toFixed(2)} + ${radiotracerMassBalance[4].totalBq.toFixed(2)} Bq`,
      result: `Closure ${(100 - radiotracerMassBalance[5].pctOfDose).toFixed(2)}% (residual ${radiotracerMassBalance[5].pctOfDose.toFixed(3)}% < 1% limit)`,
      reference: 'FR-BIO-004 Radiotracer Inventory & Benner Steps 2–5',
    },
    {
      id: 'f-telemetry-closure',
      stageTag: 'FR-MIS-024 · CCSDS UHF Stream',
      title: 'CCSDS Packet Generation Rate & Orbiter UHF Pass Closure',
      laymanExplanation:
        'Raw sensor readings from all 7 carousel tubes and 15 LoC optical cells are packaged into 6 CCSDS APID streams with CRC-32 and Reed-Solomon FEC, buffered in probe flash, and relayed during Mars orbiter 400 MHz UHF overflights.',
      symbolic: 'V_fleet = N_probes · ρ_FEC · Σ(N_pkt,i · L_frame,i)  |  N_passes = V_fleet / V_pass,UHF',
      substituted: `${probeCount} probes · ${fecOverheadFactor}× FEC · ${totalRawKBPerProbe.toFixed(1)} kB raw/probe ÷ ${uhfDataPerPassMB.toFixed(2)} MB/pass (@ ${uhfDataRateKbps.toFixed(1)} kbps)`,
      result: `${totalCodedMBPerProbe.toFixed(3)} MB/probe (${fleetTotalCodedMB.toFixed(2)} MB fleet) · ${passesForFullFleet.toFixed(2)} UHF passes · Flash ${flashUtilizationPct.toFixed(2)}%`,
      reference: 'FR-MIS-009, FR-MIS-024 & CCSDS Proximity-1 (400 MHz Electra)',
    },
  ];

  return {
    inputs: {
      ...inputs,
      soilMassG,
      tracerDoseMicroCi,
      samplingIntervalMin,
      phsBins,
      adcBitDepth,
    },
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
    sensorChannels,
    isotopeDeconvolution,
    radiotracerMassBalance,
    dataCollectionSchedule,
    telemetryStream,
    probePackets,
    verdictCode,
    verdictTitle,
    verdictSummary,
    verdictLayman,
    criteria,
    formulas,
  };
}
