import { computePenetrationCases, createDefaultState } from '../physics/flightEngine';

export const PRESSURE_ASSAY_REFERENCE = {
  speedMps: 48.86270906,
  probeKg: 2,
  axialScreenG: 10_000,
  axialScreenForceKn: 196,
  sensitivityScreenG: 15_000,
} as const;

// Reproduce the pinned baseline DES entry and soil inputs; the report and CSV retain the full calculation.
const baselineSoil = createDefaultState('A').soil;
export const PRESSURE_ASSAY_IMPACT = computePenetrationCases(PRESSURE_ASSAY_REFERENCE.speedMps, PRESSURE_ASSAY_REFERENCE.probeKg, baselineSoil);
export const SANDSTONE_SENSITIVITY = [40, PRESSURE_ASSAY_REFERENCE.speedMps, 60].flatMap(speed =>
  [9, 18, 36].map(sandstoneResistanceMPa => computePenetrationCases(speed, PRESSURE_ASSAY_REFERENCE.probeKg, {...baselineSoil,sandstoneResistanceMPa}).find(row=>row.id==='sandstone')!),
);

export const PRESSURE_ASSAY_TRADES = [
  {
    title: 'Vibration-assisted transfer at the fixed scraper',
    selected: 'Add an enclosed eccentric rotating mass (ERM) motor to the underside of a raised tab on the fixed scraper, above the lid path. The 6 × 2.5 mm motor envelope is a packaging candidate, not a selected flight part. Pulse only with a sample vial parked; switch off and wait for the vibration to settle before checking the dose with the bottom piezo.',
    trade: 'Vibration can assist flow without lifting the scraper or steepening the entire chute. Fines may still bridge or cling, and a motor can couple into the vial, seals and sensitive resonance measurement. It adds mass, power and a post-impact retention requirement.',
    verify: 'Check swept clearance with the closed and lifted lids; test flow, carryover, cold starting, post-impact retention, and settling time with coarse and fines-rich Mars simulants at Mars gravity. Do not index an unconfirmed sample dose.',
  },{
    title: 'Single-ring wedge carousel',
    selected: '14 independently sealed annular wedges on one circumference. A Ø44 mm rotor fits a Ø45 mm nominal bore inside the Ø65 mm body and 10 mm radial shell, leaving 0.50 mm nominal radial sweep clearance.',
    trade: 'Round vials cannot pack the specified count in this envelope. Keep the center open for the auger and use the available depth instead of widening the probe. Two nominal 0.40 mm walls leave a 1.00 mm clear inter-vial gap; the gap is not a sealed air jacket or a guaranteed thermal break.',
    verify: 'Check the full rotational envelope cold and dry, including seals, mounting pads, wiring, roundness, positional tolerances and post-impact deformation.',
  },
  {
    title: 'Working volume and index geometry',
    selected: 'Index by 25.714° per station. Clear cavity depth is 90 mm; the ideal 51.0947 mm² cross-section yields 4.599 mL gross. Allocate 4.00 mL working volume, at least 0.40 mL target gas headspace, and at most 0.199 mL for features and fill variability.',
    trade: 'Keeping the fill rim at z=202 mm preserves the fixed scraper and cleaning station but moves the 1.6 mm vial floor down to z=110.4 mm. Place the direct annular mini stepper below the rotor (concept envelope z=76–98 mm). Use one coaxial mini stepper for auger rotation and axial feed: 8 turns/mm and 40 mm below the head (320 turns at nominal lead). A third mini stepper drives the guided lid lead screw. No reduction gearing is modeled; auger coupling travel and transfer to the fixed scraper remain open.',
    verify: 'Measure finished volumes and headspace, check temperature and filling tolerance, and verify the drive, lid lift and scraper clearances throughout travel.',
  },
  {
    title: 'Dual-mode piezo and pressure sensing',
    selected: 'Give each vial its own dry-side bottom piezo and lid-mounted MEMS pressure sensor. While filling, use the piezoelectric transducer to estimate added mass by resonance against a dry tare. Weigh before indexing, brush the rims, close the independent seal pods and release stored medium; then drive each piezo in turn to mix. After sealing and mixing, establish the pressure baseline and log temperature.',
    trade: 'Retain 14 clean gas paths and avoid carrying a full liquid column in the vials during impact. A splash barrier, seal compliance and shared electrical interface reduce exposure to loose media but add dead volume, lag and mechanical complexity.',
    verify: 'Verify the isolation and delivery of stored medium, calibration, temperature drift, cross-talk, dead volume, seal leakage, debris tolerance, shock retention and one-sol energy margin.',
  },
  {
    title: 'Nose-to-head impact load path',
    selected: 'Route landing load from steel nose collar to metal top-hat bulkhead through the printed carbon-composite outer wall and a stationary Ø18/12 mm structural sleeve. The Ø10 mm auger rotates inside the sleeve; the screw, drive and sensors receive no credit as primary struts.',
    trade: 'At the preliminary 10,000 g axial screen a 2 kg probe sees about 196 kN. Ideal stress if the gross shell takes all of it is about 114 MPa; an offset can add bending. The 15,000 g case is a separate sensitivity check. Neither proves print strength or joint survival. A separate internal metal frame is the fallback if composite coupons or joints miss their target.',
    verify: 'Measure actual shell layup and coupon compression, cold bearing and joint strength, contact eccentricity, off-axis loads and local shock response spectra. Instrument the nose, rotor and lid and run the full assay sequence before and after representative impact.',
  },
  {
    title: 'Controls and interpretation',
    selected: 'Use five illustrative D/L pairs, formate and a null control. The proposed Abiotic comparison and Procedural blank occupy channels 13 and 14. Control composition, routing and pass criteria remain open.',
    trade: 'Separate pressure histories support reproducibility checks but neither identify gas nor demonstrate a biological origin. The procedural blank omits Mars material; the abiotic comparison uses a characterized analog in the demonstration, not a validated flight control.',
    verify: 'Predeclare acceptable pressure drift, leakage, mass mismatch, cross-talk and control recovery. Distinguish missing records from sensitivity-bounded non-detections.',
  },
  {
    title: 'Sample access, mass and mission closure',
    selected: 'Retain the Ø100 mm top hat and nominal 298 mm overall length; screen at the existing 2 kg impact allocation. Sample access is a separate gate from survival.',
    trade: 'The default sandstone model only puts the nose about 37 mm into the ground (Poncelet). That misses even the 50 mm sample-depth target, and modeled nose depth is not recovered sample depth. The gross shell and sleeve estimates are approximately 0.44 kg and 0.11 kg before end fittings; this is not a closed probe mass budget.',
    verify: 'Validate recovered sample depth in representative soil, including hard layers and off-axis contact; verify post-shock actuation and measured mass, center of gravity, fit and relay closure.',
  },
];
