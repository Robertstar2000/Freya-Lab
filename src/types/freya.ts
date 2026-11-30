export type ConfigKey = 'A' | 'B';

export type ScienceProtocolId = 'gas-trap' | 'extract' | 'oxidant';

export type SiPmId = 'microfc-60035' | 'microfc-30035' | 'afbr-s4n44' | 'eikonal-sipm01';

export type SoilCaseId = 'sand' | 'soil' | 'sandstone';

export type ProbeKinematicState = 'stowed' | 'anchored' | 'full_depth' | 'transfer' | 'sealed';

export type ScadViewMode =
  | 'section'
  | 'exploded'
  | 'assembled'
  | 'carrier'
  | 'probe'
  | 'reentry_module'
  | 'carrier_release'
  | 'mortar_cutaway'
  | 'probe_mech'
  | 'loc_chip'
  | 'reentry2d';

export type LocViewMode = 'assembled' | 'exploded' | 'base';

export type MissionPhaseId =
  | 'rideshare'
  | 'orient'
  | 'deorbit'
  | 'entry'
  | 'extraction'
  | 'release'
  | 'delivery'
  | 'science'
  | 'return';

export interface ScadGeometryParams {
  // Capsule & Aeroshell (freya-aeroshell.scad / freya-configuration-b.scad)
  forebodyHalfAngleDeg: number; // 70 deg sphere-cone
  aftDiameterRatio: number; // 0.66
  coverHeightMm: number; // 35 mm
  coverWallMm: number; // 8 mm
  backshellSkinMm: number; // 0.7 mm
  carrierRadiusMm: number; // 225 (A) / 206 (B)
  pocketPitchRadiusMm: number; // 139 (A) / 136 (B)
  centerChamberRadiusMm: number; // 62 (A) / 70 (B)
  pocketDiameterMm: number; // 104 mm
  pocketDepthMm: number; // 257 (A) / 304 (B)
  carrierRoofMm: number; // 8 mm
  mortarHeightMm: number; // Integrated-Top Carrier-OD pancake mortar height
  reentryModuleHeightMm: number; // 190 (A) / 245 (B)
  reentryModuleDiameterMm: number; // 360 (A) / 334 (B)
  // Science Probe Rev C (freya-probe.scad)
  probeUpperDiameterMm: number; // 100 mm
  probeLowerDiameterMm: number; // 65 mm
  probeLowerLengthMm: number; // 200 mm
  probeUpperLengthMm: number; // 100 mm
  probeNoseLengthMm: number; // 42 mm
  augerDiameterMm: number; // 10 mm
  augerStrokeMm: number; // 50 mm
  augerLengthMm: number; // 252 mm (clears drogue chute bay when retracted)
  driveHubZMm: number; // 186 mm (full spline engagement at 50 mm stroke)
  driveHubHeightMm: number; // 16 mm
  tubeDiameterMm: number; // 10 mm
  tubeCircleRadiusMm: number; // 24 mm
  tubeBottomMm: number; // 130 mm
  tubeHeightMm: number; // 32 mm
  scraperZMm: number; // 167 mm
  // Lab-on-Chip Optical Cartridge (freya-loc-chip.scad)
  locViewMode?: LocViewMode;
  // Interactive CAD inspection state
  probeKinematicState: ProbeKinematicState;
  carouselIndex: number; // 0..6
  explosionGapMm: number; // 0..220
}

export interface ScadAssertionResult {
  id: string;
  file: 'freya-aeroshell.scad' | 'freya-configuration-b.scad' | 'freya-probe.scad';
  requirementId: string;
  label: string;
  expression: string;
  measuredText: string;
  limitText: string;
  marginMm: number;
  passed: boolean;
}

export interface ScadDerivedGeometry {
  diameterMm: number;
  capsuleHeightMm: number;
  radiusMm: number;
  aftRadiusMm: number;
  shoulderZMm: number;
  tpsAxialThicknessMm: number;
  shieldBackZMm: number;
  tpsInnerAtCarrierEdgeZMm: number;
  carrierHeatShieldGapMm: number;
  carrierDepressionDepthMm: number;
  carrierPocketRadiusMm: number;
  deckZMm: number;
  carrierZMm: number;
  carrierHeightMm: number;
  carrierPocketDepthMm: number;
  carrierTopZMm: number;
  availableStackHeightMm: number;
  heightScaleFactor: number;
  coverSeamZMm: number;
  mortarHeightMm: number;
  mortarOuterDiameterMm: number;
  mortarIntegratedTopFlangeMm: number;
  mortarFlangeOuterDiameterMm: number;
  mortarVolumeL: number;
  remLatchCount: number;
  remLatchBoltCircleMm: number;
  forebodyAreaM2: number;
  backshellAreaM2: number;
  clamshellWallMm: number;
  clamshellTabCount: number;
  clamshellSeamScrewsPerSide: number;
  matingRingInnerRadiusMm: number;
  matingRingOuterRadiusMm: number;
  matingRingHeightMm: number;
  matingRingScrewCount: number;
  clamshellSsCbeKg: number;
  matingRingCbeKg: number;
  deckGlueBondCbeKg: number;
  fastenersCbeKg: number;
  carrierFoamVolumeL: number;
  probeTotalLengthMm: number;
  n2TankCount: number;
  n2TankOuterDiameterMm: number;
  n2TankLengthMm: number;
  assertions: ScadAssertionResult[];
  allPassed: boolean;
}

export interface MassAllocationRow {
  id: string;
  name: string;
  category: 'fixed-payload' | 'propulsion' | 'thermal' | 'structure' | 'avionics' | 'reserve';
  cbeKg: number;
  marginPct: number;
  allocatedKg: number;
  targetAllocatedKg: number;
  deltaVsTargetKg: number;
  deltaVsTargetPct: number;
  sharePct: number;
  basisFormula: string;
  requirementId: string;
}

export interface ProbeMassRow {
  id: string;
  name: string;
  cbeKg: number;
  marginPct: number;
  allocatedKg: number;
  targetAllocatedKg: number;
  deltaVsTargetKg: number;
  basisFormula: string;
  requirementId: string;
}

export interface MassBudgetResult {
  configKey: ConfigKey;
  targetTotalWetKg: number;
  targetSubsystemsTotalKg: number;
  targetReserveKg: number;
  targetProbeKg: number;
  probeCount: number;
  totalProbeAllocatedKg: number;
  reallocatedTotalWithMgaKg: number;
  totalSavingsVsTargetKg: number;
  totalSavingsVsTargetPct: number;
  probeSavingsVsTargetKg: number;
  probeSavingsVsTargetPct: number;
  subsystemMarginPct: number;
  sumCbeKg: number;
  sumAllocatedBeforeReserveKg: number;
  unallocatedReserveKg: number;
  closesWithinTarget: boolean;
  n2NeededManeuverKg: number;
  n2UsableWith20PctKg: number;
  n2ResidualHeelKg: number;
  n2TotalRequiredKg: number;
  n2TankRequiredLitres: number;
  n2SavingsVsLegacyPct: number;
  vehicleRows: MassAllocationRow[];
  probeRows: ProbeMassRow[];
  probeSumCbeKg: number;
  probeSumAllocatedKg: number;
  probeReserveKg: number;
}

export interface MissionInputs {
  name: string;
  vehicles: number;
  count: number;
  wetKg: number;
  probeKg: number;
  diameterM: number;
  heightM: number;
  pcmChuteM: number;
  probeChuteM: number;
  orbitKm: number;
  periapsisKm: number;
  marginPct: number;
  rho: number;
  cd: number;
  frequencyMHz: number;
  rangeKm: number;
  rfW: number;
  txGain: number;
  rxGain: number;
  lossDb: number;
  receiverDbm: number;
  dutySec: number;
  periodSec: number;
  paEfficiency: number;
  inertia: number;
  jetN: number;
  leverM: number;
  ispSec: number;
  jetSeconds: number;
  averageW: number;
  energyWh: number;
  operationHours: number;
  bufferMB: number;
  targetRadiusKm: number;
  suspendedKg: number;
}

export interface FlightOptions {
  minOrbits: number;
  maxOrbits: number;
  inclinationDeg: number;
  initialLongitudeDeg: number;
  targetLatDeg: number;
  targetLonDeg: number;
  targetToleranceKm: number;
  initialArgumentDeg: number;
  jetN: number;
  jetIsp: number;
  separationJets: number;
  separationDv: number;
  separationClearanceM: number;
  slewDeg: number;
  heatSlewDeg: number;
  inertiaA: number;
  inertiaB: number;
  leverM: number;
  gasMarginPct: number;
  autoSizeNitrogen20Pct: boolean;
  tankLitres: number;
  tankBar: number;
  tankMinBar: number;
  tankKelvin: number;
  leakPctDay: number;
  AthrustN: number;
  AimpulseNs: number;
  Aisp: number;
  BburnSec: number;
  Bisp: number;
  BoxidizerFuel: number;
  propReservePct: number;
  moduleDryA: number;
  moduleDryB: number;
  extractionAltM: number;
  releaseAltM: number;
  releaseCadenceSec: number;
  carrierDryA: number;
  carrierDryB: number;
  probeDelaySec: number;
  inflateSec: number;
  windMps: number;
  rho0: number;
  scaleHeightM: number;
  sampleStep: number;
  entryStep: number;
  entryCd: number;
  tpsDensity: number;
  tpsCp: number;
  tpsK: number;
  tpsThicknessM: number;
  surfaceLayerM: number;
  ablationOnsetK: number;
  ablationHeatJkg: number;
  emissivity: number;
  initialTempK: number;
  noseRadiusM: number;
  shoulderRadiusM: number;
  shoulderFlowFactor: number;
}

export interface EntryDesignParams {
  cgD: number;
  hypersonicNpD: number;
  supersonicNpD: number;
  transonicNpD: number;
  sigmaD: number;
  requiredMarginD: number;
  fluxFactor: number;
  soakSec: number;
  residualFluxKWm2: number;
  minResidualMm: number;
  bulkLimitC: number;
  surfaceLimitC: number;
}

export interface SoilParams {
  probeLengthM: number;
  bodyDiameterM: number;
  obliquityDeg: number;
  sandResistanceMPa: number;
  sandDensityKgm3: number;
  sandDragCoeff: number;
  sandSNumber: number;
  soilResistanceMPa: number;
  soilDensityKgm3: number;
  soilDragCoeff: number;
  soilSNumber: number;
  sandstoneResistanceMPa: number;
  sandstoneDensityKgm3: number;
  sandstoneDragCoeff: number;
  sandstoneSNumber: number;
}

export interface ScienceInputs {
  protocol: ScienceProtocolId;
  sipmId: SiPmId;
  enclosureTempC: number;
  sampleDepthTargetCm: number;
  heaterDutyPct: number;
  solsPlanned: number;
}

export interface FreyaSimulationState {
  configKey: ConfigKey;
  mission: MissionInputs;
  flight: FlightOptions;
  entryDesign: EntryDesignParams;
  soil: SoilParams;
  science: ScienceInputs;
  scad: ScadGeometryParams;
}

export interface BurnRow {
  t: number;
  alt: number;
  v: number;
  theta: number;
  mass: number;
  propellant: number;
}

export interface EntryRow {
  t: number;
  alt: number;
  v: number;
  airV: number;
  vr: number;
  vt: number;
  theta: number;
  rho: number;
  mach: number;
  knudsen: number;
  flowRegime: string;
  qConv: number;
  qRad: number;
  qCenter: number;
  qShoulder: number;
  centerC: number;
  shoulderC: number;
  centerBackC: number;
  shoulderBackC: number;
  centerRecessionM: number;
  shoulderRecessionM: number;
  minRemainingM: number;
  dynamicPressure: number;
  loadG: number;
}

export interface DescentRow {
  t: number;
  x: number;
  alt: number;
  vx: number;
  vy: number;
  v: number;
  verticalSpeed: number;
  mass: number;
  chute: number;
  mach: number;
  dynamicPressure: number;
  canopyDragN: number;
  loadG: number;
}

export interface ProbeDescentResult {
  id: number;
  releaseT: number;
  impactT: number;
  impactSpeedMps: number;
  impactVerticalMps: number;
  impactAngleDeg: number;
  peakCanopyDragN: number;
  openingMach: number;
  openingQPa: number;
  rows: DescentRow[];
}

export interface PenetrationCaseResult {
  id: SoilCaseId;
  label: string;
  resistanceMPa: number;
  densityKgm3: number;
  dragCoeff: number;
  sandiaSNumber: number;
  impactSpeedMps: number;
  normalSpeedMps: number;
  ponceletDepthM: number;
  youngDepthM: number;
  peakDecelG: number;
  stoppingTimeMs: number;
  kineticEnergyJ: number;
  exceedsProbeLength: boolean;
  reachesSampleZone2to5Cm: boolean;
}

export interface TargetCandidate {
  orbit: number;
  orbitsElapsed: number;
  waitSec: number;
  landingLat: number;
  landingLon: number;
  missKm: number;
  burnArgumentDeg: number;
}

export interface GasBudgetResult {
  initialKg: number;
  effectiveTankLitres: number;
  sepKg: number;
  sepSec: number;
  clearanceSec: number;
  sepThrust: number;
  slewKg: number;
  slewSec: number;
  heatSlewKg: number;
  heatSlewSec: number;
  rawManeuverKg: number;
  totalManeuverKg: number;
  minimumKg: number;
  leakageKg: number;
  remainingKg: number;
  remainingBar: number;
  reserveKg: number;
  pressureForMass: (kg: number) => number;
}

export interface ThermalSoakResult {
  thicknessM: number;
  peakSurfaceC: number;
  peakBulkC: number;
  heatLoadCenterMJm2: number;
  heatLoadShoulderMJm2: number;
  centerRecessionMm: number;
  shoulderRecessionMm: number;
  minRemainingMm: number;
  modelLimitReached: boolean;
  trace: { t: number; surfaceC: number; bulkC: number; minRemainingMm: number }[];
}

export interface CgStabilityResult {
  cgD: number;
  cgM: number;
  limitingNeutralD: number;
  maxCgD: number;
  maxCgM: number;
  lowerMarginD: number;
  surplusMarginD: number;
  meets: boolean;
  nominalMarginsD: number[];
}

export interface ScienceEvaluationResult {
  solHours: number;
  availableSols: number;
  coversOneSol: boolean;
  coversFiveSols: boolean;
  screenLoadWh: number;
  heaterLoadWh: number;
  totalEnergyRequiredWh: number;
  residualEnergyWh: number;
  averagePowerCeilingW: number;
  sipmName: string;
  sipmDarkCountHz: number;
  sipmGainStabilityOk: boolean;
  sipmThermalLimitC: [number, number];
}

export interface LinkBudgetResult {
  fsplDb: number;
  atmLossDb: number;
  eirpDbm: number;
  rxDbm: number;
  linkMarginDb: number;
  txDcW: number;
  txWhPerHour: number;
  passDurationMin: number;
  dataRateKbps: number;
  dataPerPassMB: number;
  bufferPassesToClear: number;
}

export interface FlightSimulationResult {
  valid: boolean;
  error?: string;
  configKey: ConfigKey;
  warnings: string[];
  requiredDv: number;
  deliveredDv: number;
  dvWithReserveRequired: number;
  dvMarginMps: number;
  nominalPropKg: number;
  reservePropKg: number;
  propellantUsedKg: number;
  bFuelKg: number | null;
  bOxidizerKg: number | null;
  entryMassKg: number;
  moduleDryKg: number;
  carrierDryKg: number;
  gas: GasBudgetResult;
  scadDerived: ScadDerivedGeometry;
  massBudget: MassBudgetResult;
  arrival: {
    approach: { t: number; alt: number; v: number; theta: number }[];
    approachTime: number;
    captureTime: number;
    angularRate: number;
    period: number;
    excessSpeed: number;
    captureSpeed: number;
    circularSpeed: number;
    captureDeltaV: number;
    alt: number;
  };
  burn: {
    rows: BurnRow[];
    duration: number;
    thrustN: number;
    isp: number;
    propellant: number;
    idealDv: number;
    initialV: number;
    finalV: number;
    periapsisKm: number;
    impulse: number;
  };
  coast: {
    reached: boolean;
    rows: { t: number; alt: number; v: number; theta: number }[];
    duration: number;
    theta: number;
    vr: number;
    vt: number;
    entryV: number;
    flightPathDeg: number;
  };
  entry?: {
    rows: EntryRow[];
    duration: number;
    reached: boolean;
    last: EntryRow;
    peakCenterC: number;
    peakShoulderC: number;
    peakQConv: number;
    peakQRad: number;
    peakQTotal: number;
    peakDecelG: number;
    extractionMach: number;
    extractionQPa: number;
    pathfinderChuteEnvelopeOk: boolean;
  };
  descent?: {
    duration: number;
    unreleased: number;
    rows: DescentRow[];
    releases: { id: number; t: number; alt: number; vx: number; vy: number }[];
    probes: ProbeDescentResult[];
    carrierImpactV: number;
  };
  target?: {
    period: number;
    candidates: TargetCandidate[];
    best: TargetCandidate;
    matched: boolean;
    latitudeReachable: boolean;
  };
  times: {
    approachStart: number;
    captureTime: number;
    separationStart: number;
    separationEnd: number;
    alignStart: number;
    burnStart: number;
    burnEnd: number;
    heatAlignStart: number;
    heatAlignEnd: number;
    moduleDetached: number;
    entryStart: number;
    descentStart: number;
    carrierLanding: number;
    lastProbeImpact: number;
    missionFlightEnd: number;
  };
  thermalSoak?: ThermalSoakResult;
  cgStability: CgStabilityResult;
  penetration: PenetrationCaseResult[];
  scienceEval: ScienceEvaluationResult;
  linkEval: LinkBudgetResult;
  screening: {
    circularV: number;
    ballisticCoeff: number;
    areaM2: number;
    probeTerminalMps: number;
    pcmTerminalMps: number;
    torqueNm: number;
    alphaRadS2: number;
    slew90Sec: number;
  };
}

export interface TimelinePhaseWindow {
  id: MissionPhaseId;
  index: number;
  title: string;
  shortTitle: string;
  heritageRef: string;
  summary: string;
  startNorm: number;
  endNorm: number;
}

export interface TelemetryEdacInfo {
  scheme: string;
  dataBits: number;
  eccBits: { label: string; value: number; role: 'SEC' | 'DED' }[];
  crcBits: { label: string; value: number }[];
  secdedCodeword: number[];
  fullFrameBits: number[];
  totalFrameBits: number;
  crcHex: string;
  frameHex: string;
  syndrome: number;
  overallParityError: boolean;
  status: 'CLEAN' | 'CORRECTED' | 'DETECTED_UNCORRECTABLE';
}

export interface TelemetryFrame {
  normTime: number;
  phase: TimelinePhaseWindow;
  phaseProgress: number;
  physicalTimeSec: number;
  capsuleStatus: string;
  altM: number | null;
  speedMps: number | null;
  mach: number | null;
  loadG: number | null;
  qPa: number | null;
  heatFluxWm2: number | null;
  centerTempC: number | null;
  shoulderTempC: number | null;
  remainingTpsMm: number | null;
  gasRemainingBar: number;
  gasConsumedKg: number;
  jetsActive: {
    separation: boolean;
    retroSlew: boolean;
    heatSlew: boolean;
    decel: boolean;
  };
  moduleAttached: boolean;
  coverEjected: boolean;
  carrierStatus: 'stowed' | 'descending' | 'landed';
  carrierAltM: number;
  carrierSpeedMps: number;
  carrierChuteOpen: number;
  probes: {
    id: number;
    status: 'stowed' | 'descending' | 'landed';
    altM: number;
    speedMps: number;
    xOffsetM: number;
    chuteOpen: number;
    dtSinceReleaseSec?: number;
    impactSpeedMps: number | null;
  }[];
  statusBits: number[];
  telemetryEdac: TelemetryEdacInfo;
}

export interface SpecRequirement {
  id: string;
  group: string;
  subsystem: string;
  applies: string;
  text: string;
  acceptance: string;
  verification: string;
  source: string;
  parentIds: string[];
  architectureBlock: string | null;
  status: string;
  closure: string[];
  assumedSolution?: string;
}

export interface RequirementEvidenceEntry {
  id: string;
  applies: string;
  text: string;
  verification: string;
  closure: string[];
  simulation: {
    checks: string[];
    scope: string;
    status: 'numerical' | 'partial' | 'shortfall' | 'none';
  };
  heritage: {
    sources: string[];
    status: string;
  };
  remaining: string;
  freyaVerified: boolean;
}

export interface ClosureItem {
  id: string;
  title: string;
  affectedRequirements?: string[];
  requirementIds?: string[];
  decision?: string;
  proposedOwner?: string;
  closureEvidence?: string;
  status?: string;
}

export type LiveComplianceStatus = 'PASS' | 'SHORTFALL' | 'MARGINAL' | 'OPEN_VERIFICATION';

export type DispositionTagKind =
  | 'scad'
  | 'heritage'
  | 'analysis'
  | 'testing'
  | 'certification'
  | 'other';

export interface DispositionTag {
  kind: DispositionTagKind;
  color: 'green' | 'blue' | 'red';
  label: string;
  detail: string;
}

export type SolutionStatusKind = 'confirmed' | 'provisional' | 'none';

export interface RequirementDisposition {
  tags: DispositionTag[];
  solutionStatus: SolutionStatusKind;
  solutionText?: string;
}

export interface SyncedRequirementResult {
  req: SpecRequirement;
  evidence?: RequirementEvidenceEntry;
  liveStatus: LiveComplianceStatus;
  liveMetricLabel?: string;
  liveMeasuredValue?: string;
  liveThresholdValue?: string;
  liveMarginText?: string;
  coupledSection?: string;
  disposition: RequirementDisposition;
}

export interface ScienceReportProtocolRow {
  parameter: string;
  slide3WetExtraction: string;
  slide4DryGasTrap: string;
  governingDisposition: string;
}

export interface ScienceReportStep {
  stepNumber: number;
  phaseName: string;
  timeWindow: string;
  operationalAction: string;
  hardwareAndChemistryRequirements: string;
  controlAndSafetyGate: string;
  srsIds: string[];
}

export interface ScienceReportAllocationRow {
  functionArea: string;
  hostSubsystem: 'Lab-on-Chip (5-Module Array)' | 'External Probe Mechanics & Carousel' | 'External Fluidics, Power & Avionics';
  locShare: string;
  allocatedHardware: string;
  rationaleAndInterface: string;
}

export interface ScienceReportControlRule {
  id: string;
  title: string;
  requirement: string;
  confounderPrevented: string;
  srsIds: string[];
}

export interface ScienceExperimentReport {
  id: string;
  title: string;
  subtitle: string;
  revision: string;
  authority: string;
  executiveSummary: string;
  locBoundarySummary: string;
  protocolEnvelopeComparison: ScienceReportProtocolRow[];
  experimentalSteps: ScienceReportStep[];
  subsystemAllocation: ScienceReportAllocationRow[];
  mandatoryControlsAndGates: ScienceReportControlRule[];
}

