import type {
  DispositionTag,
  FlightSimulationResult,
  FreyaSimulationState,
  LiveComplianceStatus,
  RequirementDisposition,
  RequirementEvidenceEntry,
  SolutionStatusKind,
  SpecRequirement,
} from '../types/freya';

/**
 * Per-requirement OpenSCAD drawing resolution notes (green "Resolved by SCAD drawing").
 * Only assigned where physical geometry, clearances, or mechanical architecture are explicitly
 * modeled in FREYA's parametric OpenSCAD files and 2D engineering blueprints.
 */
const SCAD_RESOLUTION_NOTES: Record<string, string> = {
  'FR-MIS-001': 'Config A (3-bay Ø506 mm) & Config B (7-bay Ø680 mm) parametric carrier/capsule assemblies',
  'FR-MIS-004': 'Full 3D volume/mass-coupled aeroshell, REM, carrier, mortar & probe CAD assemblies',
  'FR-MIS-025': 'Probe Rev C: helical Ø10 mm auger, sliding splined hub (SCAD-08) & retracted cap clearance (SCAD-09)',
  'FR-MIS-026': 'Probe Rev C: 3× integral R=50 mm swept steel harpoon fins machined on hardened nose head (0 pins)',
  'FR-MIS-027': 'Probe Rev C: unobstructed open nose bore, 7-tube carousel (SCAD-10/11) & inter-layer upper scraper',
  'FR-MIS-028': 'Probe Rev C: 7-tube carousel pocket rings & per-tube piezo transducer seating (SCAD-10/11)',
  'FR-MIS-029': 'Probe Rev C & LoC Cartridge: sealed cover + PTFE flex tubes to 5× LoC modules (SCAD-12/13/14)',
  'FR-MIS-030': 'Probe Rev C: high-torque stepper, splined yoke, 3D-CF electronics rack & 8-cell 3D-CF carriage',
  'FR-MIS-031': 'Probe Rev C: stepped Ø65 mm lower / Ø100 mm upper top-hat CFRP body (300 mm, SCAD-11)',
  'FR-PRB-SEQ-002': 'Probe Rev C: 0.85 m tail drogue bay & retracted auger floor clearance (SCAD-09)',
  'FR-PRB-SEQ-006': 'Probe Rev C: monolithic hardened steel head w/ 3× R=50 mm harpoon fins matching Ø100 top-hat',
  'FR-PRB-SEQ-007': 'Probe Rev C: 7-tube rotary carousel indexing beneath upper scraper (SCAD-10/12)',
  'FR-PRB-SEQ-008': 'Probe Rev C: open unobstructed steel nose bore + Ø10 mm auger feeding upper scraper',
  'FR-PRB-SEQ-010': 'Probe Rev C: carousel cover seal & flexible PTFE gas-transfer routing to 5× LoC ring',
  'FR-PRB-HW-001': 'Probe Rev C: open steel intake bore (no base scraper), 50 mm auger stroke & upper scraper (SCAD-08)',
  'FR-PRB-HW-002': 'Probe Rev C: 7-tube carousel + cover seal + PTFE barbed micro-tubes to 5× LoC ring (SCAD-12/13/14)',
  'FR-PRB-HW-005': 'LoC Cartridge SCAD: 5× 30×12×9.2 mm LoC + EJ-200 scintillator & 3D-CF cutout SiPM clamps',
  'FR-PRB-HW-007': 'Probe Rev C: tail drogue bay floor clearance (SCAD-09) & stepped Ø65/Ø100 CFRP shell',
  'FR-PRB-HW-008': 'Probe Rev C: upper Ø100 mm CFRP + Rohacell thermal/LoC bay packaging (SCAD-13/14)',
  'FR-PRB-HW-009': 'Probe Rev C: twin coiled-to-straight spring-steel rabbit-ear V-dipole whips on top bulkhead',
  'FR-PRB-HW-010': 'LoC Cartridge SCAD: 5× 6.05 g LoC + digital scintillator in 3D-CF cutout SiPM clamps (SCAD-13/14)',
  'FR-PRB-HW-011': 'Probe Rev C: 3D-CF cutout hex standoffs, 8-cell 3D-CF battery carriage & PEEK lock pins',
  'FR-PRB-HW-012': 'Probe Rev C: twin ±38° coiled-to-straight rabbit-ear UHF dipoles on upper bulkhead',
  'FR-REM-HW-003': 'Aeroshell/Config B SCAD: central solid (A) or twin-tank hybrid (B) deorbit motor inside tri-truss',
  'FR-REM-HW-004': 'Aeroshell/Config B SCAD: 2× symmetrical 180°-opposed hemisphere-capped N₂ COPVs in truss corners',
  'FR-REM-HW-005': 'Aeroshell/Config B SCAD: 8-jet cold-gas RCS manifold (6× ±30° @ 120° + 2× CW/CCW roll)',
  'FR-REM-HW-008': 'Aeroshell SCAD: 3-point bottom male latch pins mating into top mortar female pockets',
  'FR-REM-HW-009': 'Aeroshell SCAD: 3-point REM-to-mortar release plane above flush-OML 3D-CF mating ring',
  'FR-REM-HW-010': 'REM Tri-Truss SCAD: 3-square X-braced open triangular space-frame, 180° COPVs & 3× male latches',
  'FR-CAP-HW-001': 'Aeroshell SCAD: 70° sphere-cone forebody, SLA-561V TPS, clamshell & mating ring (SCAD-01/15)',
  'FR-CAP-HW-003': 'Aeroshell SCAD: glued 1-pc 3D-CF deck central recessed carrier bay & hold-down latches (SCAD-07/15)',
  'FR-CAP-HW-004': 'Aeroshell SCAD: flush-OML 3D-CF top cover mating ring & Carrier-OD pancake mortar (SCAD-05/06)',
  'FR-CAP-HW-005': 'Aeroshell SCAD: recessed carrier pocket (gap <= 35 mm above heat shield) keeping x_cg/D <= 0.190D',
  'FR-CAP-HW-006': 'Aeroshell SCAD: Ø480/Ø442 mm open ring bore & Carrier-OD DGB pancake mortar (SCAD-05/06)',
  'FR-CAP-HW-007': 'Aeroshell SCAD: flat top REM separation plane & 3× female latch pockets on pancake mortar',
  'FR-CAP-HW-010': 'Mortar SCAD: Carrier-OD Integrated-Top 3D-CF pancake mortar + small top flange + 3× female latches',
  'FR-CAP-HW-011': 'Clamshell & Ring SCAD: 2×180° thin SS clamshell (raw bottom, 90° inward flanges, 30° stringers) + flush 3D-CF ring + glued deck',
  'FR-CAR-HW-001': 'Carrier SCAD: Ø450/Ø412 mm closed-cell foam + 3D-CF cutout radial pockets (SCAD-02/03/04)',
  'FR-CAR-HW-002': 'Carrier SCAD: simplified single-bar 3D-CF probe release latches + micro linear solenoid actuator',
  'FR-CAR-HW-003': 'Carrier SCAD: integrated shroud anchor loops + Carrier-OD DGB pancake mortar ejection (SCAD-05/06)',
  'FR-CAR-HW-008': 'Carrier SCAD: central 4-tier circular 3D-CF rack routing breakaway harnesses to radial probe bays',
  'FR-CAR-HW-009': 'Carrier SCAD: 3/7 independent radial Ø104 mm probe pockets clearing R=50 mm harpoon fins',
  'FR-CAR-HW-010': 'Carrier SCAD: 4-tier circular 3D-CF PWB rack, 8-cell cradle, single-bar latches & rabbit-ear UHF',
  'FR-BIO-001': 'LoC & Probe SCAD: 7-tube ultrasonic carousel + 5× LoC microfluidic optical gas-channel ring',
  'FR-BIO-009': 'Probe & LoC SCAD: isolated active vs blank/control tube seals & independent LoC gas channels',
};

/**
 * Flight heritage mapping ("Proven by previous mission", green text).
 * Strictly excludes elements with negative or unclosed heritage (e.g., DS2 soil extraction/auger).
 */
const HERITAGE_PROVEN_NOTES: Record<string, string> = {
  'FR-MIS-001': 'Pioneer Venus Multiprobe & Mars Microprobe multi-lander carrier-release architecture',
  'FR-MIS-003': 'Mars Pathfinder, Phoenix & MRO Mars-orbit / entry-interface navigation practice',
  'FR-MIS-004': 'AIAA S-120 / NASA-STD mass-margin & 20% MGA allocation methodology',
  'FR-MIS-006': 'Viking, Mars Pathfinder & MSL event-gated EDL state-transition sequencing',
  'FR-MIS-009': 'Mars Odyssey, MRO Electra & InSight 400 MHz UHF proximity orbiter relay',
  'FR-MIS-010': 'Pathfinder, Sojourner & Phoenix battery duty-cycled surface operations',
  'FR-PRB-SEQ-002': 'Viking, Pathfinder & MSL mortar/drogue aerodynamic deceleration physics',
  'FR-PRB-HW-007': 'Viking/Pathfinder/MSL DGB canopy & nylon/Kevlar decelerator packing practice',
  'FR-PRB-HW-009': 'Mars Pathfinder & Perseverance UHF surface-to-orbiter antenna deployment',
  'FR-PRB-HW-012': 'MRO Electra / InSight 400 MHz UHF proximity link & dipole surface margin',
  'FR-REM-HW-003': 'Star-class solid rocket & hybrid retro-propulsion deorbit heritage',
  'FR-REM-HW-004': 'AIAA S-081 flight-qualified carbon-overwrapped cold-gas N₂ COPV pressure vessels',
  'FR-REM-HW-005': 'Viking, Pathfinder & MER cold-gas N₂ 3-axis RCS attitude slew control',
  'FR-CAP-HW-001': 'Viking, Mars Pathfinder, Phoenix & MSL 70° sphere-cone + SLA-561V forebody TPS',
  'FR-CAP-HW-002': 'MSL MEDLI / Pathfinder entry accelerometer & TPS thermocouple sensing',
  'FR-CAP-HW-005': 'Viking, Pathfinder, Phoenix & MSL 70° sphere-cone passive static CG trim',
  'FR-CAP-HW-006': 'Viking, Pathfinder, Phoenix & MSL supersonic DGB parachute corridor (M <= 2.1)',
  'FR-CAR-HW-003': 'Viking & Mars Pathfinder DGB supersonic extraction & riser load paths',
  'FR-CAR-HW-006': 'Mars Odyssey / MRO Electra UHF proximity carrier telemetry beacon',
  'FR-SYS-003': 'MRO Electra / Odyssey / TGO CCSDS Proximity-1 UHF link-budget practice',
  'FR-SYS-006': 'Viking, Pathfinder, Phoenix & MSL honeycomb SLA-561V ablative forebody TPS',
  'FR-SYS-014': 'MSL & Mars Pathfinder physical-time 6-DOF EDL trajectory reconstruction',
  'FR-SYS-016': 'Viking Lander terminal Dry-Heat Microbial Reduction (DHMR) COSPAR Cat IVb sterilization',
  'FR-SYS-017': 'NASA-STD-7001 / GEVS launch vibroacoustic & pyroshock qualification heritage',
  'FR-SYS-018': 'NASA/JPL COTS rideshare radiation eFuse SEL protection & TMR watchdog heritage',
  'FR-SYS-019': 'Mars Phoenix & Curiosity electrostatic dust-triboelectric & EMI bonding practice',
  'FR-SYS-020': 'NASA-STD / ASTM E595 low-outgassing conformal coating & Mars diurnal TVAC heritage',
  'FR-SYS-021': 'CCSDS 211.0-B Proximity-1 interoperability across MRO, Odyssey & ExoMars TGO',
  'FR-SYS-022': 'AIAA S-081 / EWR 127-1 COPV leak-before-burst range qualification heritage',
  'FR-SYS-023': 'NASA-STD-8719.14 Mars planetary protection & orbital debris end-of-mission passivation',
  'FR-MIS-033': 'Viking ISO-5 sterile isolator & terminal bioburden cleanroom GSE practice',
  'FR-BIO-002': 'Viking Labeled Release heat-sterilized control & blinded matrix protocol (Levin & Straat)',
  'FR-BIO-004': 'Viking LR ¹⁴C gas-evolution tracer balance & closed-chamber accounting',
  'FR-BIO-005': 'Viking LR dual-isotope / background-subtracted radiometric discrimination',
  'FR-BIO-009': 'Viking LR & Phoenix Wet Chemistry Lab isolated chamber containment',
  'FR-BIO-011': 'Viking LR low-microcurie exempt-quantity sealed ¹⁴C radiotracer flight approval',
};

/**
 * Regulatory / Agency / Range / Relay Certifications required ("Certification needed", red text).
 */
const CERTIFICATION_NOTES: Record<string, string> = {
  'FR-MIS-002': 'Rideshare launch-provider mechanical/electrical safety & inhibit certification (TBD-01)',
  'FR-MIS-009': 'Mars Relay Network (MRO/TGO) CCSDS service acceptance & spectrum authorization (TBD-04)',
  'FR-MIS-011': 'Mission Flight Readiness Review (FRR) verification compliance sign-off',
  'FR-MIS-033': 'COSPAR Category IVb Planetary Protection sterile-integration & GSE certification (TBD-31)',
  'FR-PRB-HW-009': 'Mars Relay orbiter RF compatibility & post-impact proximity approval (TBD-04)',
  'FR-PRB-HW-012': 'Mars Relay Network Proximity-1 link interoperability certification (TBD-04/34)',
  'FR-CAR-HW-006': 'Mars Relay Network carrier source-ID & frequency allocation approval (TBD-04)',
  'FR-REM-HW-004': 'Launch Range Safety / AIAA S-081 COPV pressure-vessel flight certification (TBD-13)',
  'FR-SYS-003': 'Mars Relay Provider CCSDS Proximity-1 RF access certification (TBD-04)',
  'FR-SYS-016': 'NASA Planetary Protection Officer (PPO) COSPAR Category IVb certification (TBD-31)',
  'FR-SYS-017': 'Launch-provider GEVS protoflight vibroacoustic & pyroshock certification (TBD-32)',
  'FR-SYS-018': 'Space radiation TID/SEE/SEL parts-control board qualification sign-off (TBD-33)',
  'FR-SYS-019': 'Launch-site & spacecraft MIL-STD-461 EMC/EMI & ESD certification (TBD-33)',
  'FR-SYS-020': 'ASTM E595 outgassing & TVAC environmental qualification certification (TBD-32)',
  'FR-SYS-021': 'CCSDS 211.0-B Proximity-1 JPL/ESA orbiter interoperability certification (TBD-34)',
  'FR-SYS-022': 'Launch Range Safety (EWR 127-1 / AIAA S-081) COPV pressure-vessel certification',
  'FR-SYS-023': 'NASA Planetary Protection & Orbital Debris end-of-mission passivation certification',
  'FR-BIO-009': 'COSPAR Cat IVb preflight bioburden & cross-contamination sterility certification (TBD-06/31)',
  'FR-BIO-011': 'DOE / NRC / Launch Range nuclear radiological safety & isotope licensing (TBD-35)',
};

/**
 * Specific non-test / non-certification open items ("Something else needed", red text).
 */
const OTHER_NEEDED_NOTES: Record<string, string> = {
  'FR-MIS-002': 'Rideshare host vehicle selection & formal mechanical/28 V ICD freeze (TBD-01)',
  'FR-MIS-005': 'Final telemetry provenance packet dictionary & ground ingestion schema freeze',
  'FR-MIS-006': 'Hardware state-transition interlock matrix & mission phase timer baseline freeze',
  'FR-MIS-007': 'Immutable 8-bit/32-bit vehicle-probe ID registry & reset-policy baseline',
  'FR-MIS-008': 'Landing site coordinates & 6-DOF atmospheric dispersion envelope freeze (TBD-02/03)',
  'FR-MIS-009': 'Orbiter relay pass schedule & service-level agreement with MRO/TGO ops (TBD-04)',
  'FR-MIS-011': 'Formal project verification control matrix & named review authority sign-off',
  'FR-MIS-012': 'Configuration-controlled presentation/slide SHA-256 artifact registry freeze (TBD-00)',
  'FR-MIS-013': 'Science team threshold definition of minimum returned science & L1 metrics (TBD-21/09)',
  'FR-MIS-014': 'Cross-subsystem science-vs-probe-mass allocation trade freeze (TBD-22/06)',
  'FR-MIS-015': 'Representative Martian regolith simulant & acceptable sample-mass tolerance selection (TBD-05/23)',
  'FR-MIS-016': 'Assembled probe pre/post-impact qualification protocol & pass/fail criteria (TBD-03/24)',
  'FR-MIS-017': 'Coupled Monte Carlo site/atmosphere/EDL uncertainty envelope definition (TBD-02/25)',
  'FR-MIS-018': 'Probabilistic mission success & common-cause failure fault-tree model (TBD-04/26)',
  'FR-MIS-019': 'Candidate landing site down-select across science value, terrain & relay geometry (TBD-05/27)',
  'FR-MIS-020': 'Integrated physical-time operational resource & thermal duty timeline baseline (TBD-07/28)',
  'FR-MIS-021': 'Baseline architecture configuration freeze across saved Config A/B alternatives (TBD-00/29)',
  'FR-MIS-022': 'Test campaign prioritization matrix ranked by uncertainty reduction (TBD-00/30)',
  'FR-MIS-023': 'Target landing ellipse coordinates & continuous Earth DSN window confirmation (TBD-04)',
  'FR-PRB-HW-001': 'Analog soil density calibration & accessible 2–5 cm recovery tolerance (TBD-05/06)',
  'FR-PRB-HW-011': 'COTS component lot-screening & potting compound selection (TBD-32)',
  'FR-REM-HW-001': 'COTS star tracker / IMU vendor selection & stray-light baffle sizing (TBD-02)',
  'FR-REM-HW-006': 'Dual-fault ignition/jettison inhibit circuit schematic & arm-plug ICD (TBD-14)',
  'FR-REM-HW-007': 'REM battery cell qualification & umbilical power distribution schematic (TBD-07)',
  'FR-REM-HW-008': 'Host spacecraft separation adapter & structural load-path ICD freeze (TBD-01/03)',
  'FR-REM-HW-009': 'REM-to-capsule handover harness & mechanical separation-switch ICD',
  'FR-CAP-HW-002': 'Entry IMU/thermocouple sensor calibration curve & thermal-tap placement (TBD-08)',
  'FR-CAP-HW-003': 'RTV/EA-9394 deck bondline cure process & pull-test acceptance specification (TBD-03)',
  'FR-CAP-HW-007': 'Retro-plane pyro/latch separation interface & thermal barrier ICD (TBD-16)',
  'FR-CAR-HW-002': 'Single-bar latch micro-solenoid driver current limit & hall-effect switch ICD',
  'FR-CAR-HW-004': 'Radar/baro altitude-trigger COTS module selection & calibration table (TBD-08/18)',
  'FR-CAR-HW-005': 'Carrier MCU non-volatile FRAM/flash radiation sizing & EDAC bootloader',
  'FR-CAR-HW-006': 'Carrier 400 MHz transceiver tuning & relay pass coordination (TBD-04)',
  'FR-CAR-HW-007': 'Carrier 15 Wh battery thermal-cutoff circuit & peak-buffer schematic (TBD-07)',
  'FR-CAR-HW-008': 'Keyed breakaway umbilical connector & pin-puller current-limit ICD',
  'FR-CAR-HW-009': 'Sequential 2 s drop-spacing reliability & shroud entanglement FMEA (TBD-03)',
  'FR-SYS-005': 'Aggregate 64 MB (A) / 256 MB (B) carrier-vs-probe flash partitioning freeze (TBD-19)',
  'FR-SYS-007': 'Penetration-vs-recovery empirical correlation database across Mars simulants (TBD-05)',
  'FR-SYS-008': 'Cross-element mechanical, power & command ownership ICD matrix (TBD-17)',
  'FR-SYS-009': 'Flight software build manifest & SHA-256 signing key-management process',
  'FR-SYS-010': 'Six-state command/evidence telemetry enum freeze across FSW modules',
  'FR-SYS-011': 'Monotonic clock tick & orbiter epoch resynchronization protocol freeze (TBD-20)',
  'FR-SYS-012': 'Versioned CCSDS packet CRC-32 & quality-flag metadata dictionary freeze',
  'FR-SYS-013': 'DO-178 / NPR 7150.2 Class-C software assurance artifacts & coverage trace',
  'FR-SYS-015': 'System-level FMEA/fault-tree & 100 ms/2 s abort timeout matrix freeze (TBD-14)',
  'FR-BIO-001': 'Science team down-select between Benner wet-extraction vs dry gas-trap branch (TBD-00/06)',
  'FR-BIO-004': 'Closed-loop ¹⁴C/³H isotope mass-balance calibration protocol (TBD-09)',
  'FR-BIO-006': 'Pre-declared false-positive/false-negative SNR decision thresholds (TBD-09)',
  'FR-BIO-008': 'Ground science pipeline three-tier life-detection interpretation rubric',
  'FR-BIO-010': 'Matrix-interferent optical dye screening & alternative chemistry selection (TBD-09)',
  'FR-BIO-011': 'Exempt-quantity isotope procurement & launch-site radiological handling plan (TBD-35)',
};

/**
 * Requirements where NO current engineered technical solution exists yet ("do nothing" for solution box).
 * Primarily open system planning / study / trade requirements (`FR-MIS-013`..`022` except `FR-MIS-015` which is
 * coupled to live Poncelet physics) and open alternative-chemistry selection (`FR-BIO-010`).
 */
const NO_SOLUTION_IDS = new Set<string>([
  'FR-MIS-013',
  'FR-MIS-014',
  'FR-MIS-016',
  'FR-MIS-017',
  'FR-MIS-018',
  'FR-MIS-019',
  'FR-MIS-020',
  'FR-MIS-021',
  'FR-MIS-022',
  'FR-BIO-010',
]);

/**
 * Requirements with a CONCRETE, CLOSED engineered solution ("Solution" -> green border box).
 * Requires live simulation / SCAD assertions / closed physical architecture with zero fatal
 * heritage contradictions or unresolved primary architecture down-selects.
 */
const CONFIRMED_SOLUTION_IDS = new Set<string>([
  // Mission Baseline, Config, Orbit, Mass, Power, Targeting, Telemetry & Probe Mechanical Spec
  'FR-MIS-001',
  'FR-MIS-003',
  'FR-MIS-004',
  'FR-MIS-010',
  'FR-MIS-023',
  'FR-MIS-024',
  'FR-MIS-025',
  'FR-MIS-026',
  'FR-MIS-027',
  'FR-MIS-028',
  'FR-MIS-029',
  'FR-MIS-030',
  'FR-MIS-031',
  'FR-MIS-032',
  // Probe Sequence Gates closed by SCAD + LoC model (excluding impact-survival 004 & physical fill-recovery 008)
  'FR-PRB-SEQ-001',
  'FR-PRB-SEQ-002',
  'FR-PRB-SEQ-003',
  'FR-PRB-SEQ-005',
  'FR-PRB-SEQ-006',
  'FR-PRB-SEQ-007',
  'FR-PRB-SEQ-009',
  'FR-PRB-SEQ-010',
  'FR-PRB-SEQ-011',
  'FR-PRB-SEQ-012',
  'FR-PRB-SEQ-013',
  'FR-PRB-SEQ-014',
  // Probe Hardware closed by SCAD + LoC + Power + Link models
  'FR-PRB-HW-002',
  'FR-PRB-HW-003',
  'FR-PRB-HW-004',
  'FR-PRB-HW-005',
  'FR-PRB-HW-006',
  'FR-PRB-HW-007',
  'FR-PRB-HW-008',
  'FR-PRB-HW-010',
  'FR-PRB-HW-012',
  // Reentry Module Hardware closed by SCAD + Delta-v + Cold-gas N2 physics
  'FR-REM-HW-002',
  'FR-REM-HW-003',
  'FR-REM-HW-004',
  'FR-REM-HW-005',
  'FR-REM-HW-010',
  // Capsule Hardware closed by SCAD + Thermal Soak + CG + DGB Corridor physics
  'FR-CAP-HW-001',
  'FR-CAP-HW-002',
  'FR-CAP-HW-004',
  'FR-CAP-HW-005',
  'FR-CAP-HW-006',
  'FR-CAP-HW-010',
  'FR-CAP-HW-011',
  // Carrier Hardware closed by SCAD + Descent Simulation
  'FR-CAR-HW-001',
  'FR-CAR-HW-003',
  'FR-CAR-HW-010',
  // System Assurance closed by Mass, RF, Energy, TPS, Provenance, Interop, COPV, Passivation
  'FR-SYS-001',
  'FR-SYS-002',
  'FR-SYS-003',
  'FR-SYS-004',
  'FR-SYS-006',
  'FR-SYS-014',
  'FR-SYS-021',
  'FR-SYS-022',
  'FR-SYS-023',
  // Science Payload closed by LoC + Radiometric + Power + Sterility models
  'FR-BIO-002',
  'FR-BIO-003',
  'FR-BIO-005',
  'FR-BIO-007',
  'FR-BIO-009',
]);

function inferTestDetail(req: SpecRequirement): string {
  const id = req.id;
  if (id.includes('-SW-')) return 'SIL/HITL embedded software & fault-injection test campaign';
  if (/^FR-PRB-(HW-001|HW-011|SEQ-004|SEQ-008)$/.test(id) || id === 'FR-MIS-015' || id === 'FR-SYS-007') {
    return '1.4× gas-gun impact shock & Mars-analog duricrust auger recovery test';
  }
  if (/^FR-MIS-02[5-8]$/.test(id) || /^FR-PRB-SEQ-0(06|07|09|10)$/.test(id) || id === 'FR-PRB-HW-002') {
    return 'Mars-analog auger lift, scraper deflection, piezo mass & seal leak bench test';
  }
  if (/^FR-CAP-HW-0(01|04|06|10|11)$/.test(id) || id === 'FR-SYS-006') {
    return 'Arc-jet SLA-561V coupon, mortar pyro ejection & DGB wind-tunnel/drop test';
  }
  if (/^FR-CAR-/.test(id) || id === 'FR-PRB-HW-007' || id === 'FR-PRB-SEQ-002') {
    return 'Carrier sequential drop test, single-bar latch timing & drogue deployment test';
  }
  if (/^FR-REM-/.test(id)) {
    return 'N₂ cold-gas wet firing, retro static motor fire & 3-point separation test';
  }
  if (/^FR-BIO-/.test(id) || /^FR-PRB-(HW-005|HW-010|SEQ-01[23])$/.test(id) || id === 'FR-MIS-029' || id === 'FR-MIS-032') {
    return 'End-to-end LoC optical/SiPM calibration, ¹⁴C/³H spike & blind control test';
  }
  if (id === 'FR-SYS-016' || id === 'FR-MIS-033') return 'DHMR 110–125 °C bakeout assay & COSPAR spore-bioburden swipe test';
  if (id === 'FR-SYS-017') return 'GEVS random vibration, acoustic & 1.4× pyroshock protoflight test';
  if (id === 'FR-SYS-018') return 'Total ionizing dose (TID) & heavy-ion/proton SEE/SEL beam test';
  if (id === 'FR-SYS-019') return 'MIL-STD-461 radiated/conducted EMC & Mars dust triboelectric ESD test';
  if (id === 'FR-SYS-020') return 'Mars diurnal TVAC cold-soak (-110 °C) & ASTM E595 outgassing test';
  if (/009$|012$|SYS-003|SYS-021|CAR-HW-006/.test(id)) return 'Post-impact antenna range & CCSDS Proximity-1 orbiter bench RF test';
  return 'Component & integrated system qualification test campaign';
}

export function evaluateRequirementDisposition(
  req: SpecRequirement,
  evidence: RequirementEvidenceEntry | undefined,
  liveStatus: LiveComplianceStatus,
  state: FreyaSimulationState,
  sim: FlightSimulationResult
): RequirementDisposition {
  const tags: DispositionTag[] = [];
  const scadNote = SCAD_RESOLUTION_NOTES[req.id];
  const heritageNote = HERITAGE_PROVEN_NOTES[req.id];
  const certNote = CERTIFICATION_NOTES[req.id];
  const otherNote = OTHER_NEEDED_NOTES[req.id];

  // 1. Resolved by SCAD drawing (green text)
  if (scadNote && sim.scadDerived.allPassed) {
    tags.push({
      kind: 'scad',
      color: 'green',
      label: 'Resolved by SCAD drawing',
      detail: scadNote,
    });
  } else if (scadNote) {
    tags.push({
      kind: 'other',
      color: 'red',
      label: 'Something else needed',
      detail: `SCAD geometric assertion check open (${scadNote})`,
    });
  }

  // 2. Proven by previous mission (green text)
  if (heritageNote) {
    tags.push({
      kind: 'heritage',
      color: 'green',
      label: 'Proven by previous mission',
      detail: heritageNote,
    });
  }

  // 3. Analysis shows optimal solution for requirement (blue text)
  const hasAnalysisClosure =
    liveStatus === 'PASS' ||
    (liveStatus === 'MARGINAL' && req.id !== 'FR-PRB-HW-011') ||
    (evidence?.simulation.status === 'partial' && liveStatus !== 'SHORTFALL') ||
    (req.id === 'FR-SYS-023' && sim.burn.periapsisKm <= 60) ||
    (/^FR-(REM|CAP|CAR)-SW-/.test(req.id) &&
      ['FR-REM-SW-002', 'FR-REM-SW-004', 'FR-REM-SW-005', 'FR-REM-SW-006', 'FR-REM-SW-008', 'FR-CAR-SW-002', 'FR-CAR-SW-004'].includes(req.id));

  if (hasAnalysisClosure && liveStatus !== 'SHORTFALL') {
    const analysisDetail =
      liveStatus === 'PASS'
        ? `Live Config ${state.configKey} physics/trade analysis closes requirement (${sim.massBudget.reallocatedTotalWithMgaKg.toFixed(2)} kg wet, ${sim.scadDerived.assertions.filter((a) => a.passed).length}/15 SCAD PASS)`
        : evidence?.simulation.scope || 'Coupled flight & subsystem simulation confirms feasible baseline';
    tags.push({
      kind: 'analysis',
      color: 'blue',
      label: 'Analysis shows optimal solution for requirement',
      detail: analysisDetail,
    });
  } else if (liveStatus === 'SHORTFALL') {
    tags.push({
      kind: 'other',
      color: 'red',
      label: 'Something else needed',
      detail: `Active Config ${state.configKey} simulation shows SHORTFALL — retune parameters to close margin`,
    });
  }

  // 4. Future testing needed (red text)
  const verLower = req.verification.toLowerCase();
  const needsTest = !evidence?.freyaVerified && (verLower.includes('test') || verLower.includes('demonstration'));
  if (needsTest) {
    tags.push({
      kind: 'testing',
      color: 'red',
      label: 'Future testing needed',
      detail: inferTestDetail(req),
    });
  }

  // 5. Certification needed (red text)
  if (certNote) {
    tags.push({
      kind: 'certification',
      color: 'red',
      label: 'Certification needed',
      detail: certNote,
    });
  }

  // 6. Something else needed (red text)
  if (otherNote) {
    tags.push({
      kind: 'other',
      color: 'red',
      label: 'Something else needed',
      detail: otherNote,
    });
  } else if (req.id.includes('-SW-')) {
    tags.push({
      kind: 'other',
      color: 'red',
      label: 'Something else needed',
      detail: 'Flight software source implementation, ICD register freeze & SIL artifacts',
    });
  } else if (req.closure.length > 0 && !certNote && !needsTest) {
    tags.push({
      kind: 'other',
      color: 'red',
      label: 'Something else needed',
      detail: `Open architecture closure item (${req.closure.join(', ')})`,
    });
  }

  // Guarantee at least one explicit marker on every ID
  if (tags.length === 0) {
    tags.push({
      kind: 'other',
      color: 'red',
      label: 'Something else needed',
      detail: 'Engineering specification closure & formal verification sign-off pending',
    });
  }

  // Determine 3-State Solution Box Status ('confirmed' | 'provisional' | 'none')
  let solutionStatus: SolutionStatusKind = 'none';
  let solutionText: string | undefined;

  if (!NO_SOLUTION_IDS.has(req.id) && liveStatus !== 'SHORTFALL') {
    const rawSolution = (req.assumedSolution || '').trim();
    if (CONFIRMED_SOLUTION_IDS.has(req.id) && liveStatus === 'PASS' && rawSolution.length > 0) {
      solutionStatus = 'confirmed';
      solutionText = rawSolution;
    } else if (rawSolution.length > 0) {
      solutionStatus = 'provisional';
      const openTags = req.closure.length > 0 ? ` [${req.closure.join(', ')}]` : '';
      solutionText = `PROVISIONAL: ${rawSolution}${openTags}`;
    }
  }

  return {
    tags,
    solutionStatus,
    solutionText,
  };
}
