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
    title: 'Animation master and minimum-part probe packaging',
    selected: 'The corrected preloaded-vial animation controls the probe layout and motions. Integrate the dry board pilots, carousel mounting ledges and wiring grooves in the split body, join the rotor hoops as one printed cage, print the fixed chute and motor saddle together, and carry the offset lid motor on the printed crown. Retain separate pressure vessels, wet seals, a replaceable wiper, COTS motors and fasteners where feasible.',
    trade: 'One printed part can replace several brackets, but do not combine wet and dry pressure boundaries or replace the fixed metal sleeve with a printed auger. A printed conduit is not an electrical rotary interface. Screen a standard rotary interface with rotor-side selection electronics before accepting a custom transmission or connector.',
    verify: 'Compare the linked scene trace and handedness against the assembled prototype; measure wire fit and access, full stroke, isolated print mass, post-impact tolerances, drive torque and all-channel noise. The CAD is a packaging concept, not a parts release.',
  },
  {
    title: 'Vibration-assisted transfer at the fixed scraper',
    selected: 'Use a fixed 45° downward chute from the center auger to the vial opening. Mount the enclosed eccentric rotating mass (ERM) motor beneath its raised tab, above the lid path. The 6 × 2.5 mm motor envelope is a packaging candidate, not a selected flight part. Pulse only with a sample vial parked; switch off and wait for the vibration to settle before checking the dose with the bottom piezo.',
    trade: 'The 45° slope lets gravity assist transfer. Vibration remains available during dosing; neither guarantees flow at Mars gravity. Fines may still bridge or cling, and a motor can couple into the vial, seals and sensitive resonance measurement. It adds mass, power and a post-impact retention requirement.',
    verify: 'Check swept clearance with the closed and lifted lids; test flow, carryover, cold starting, post-impact retention, and settling time with coarse and fines-rich Mars simulants at Mars gravity. Do not index an unconfirmed sample dose.',
  },{
    title: 'Single-ring wedge carousel',
    selected: 'Fourteen independently sealed annular wedges in fifteen 24° stations. Empty station 00 provides one parking bay for the integrated tool. A Ø44 mm rotor fits a Ø45 mm nominal bore inside the Ø65 mm body and 10 mm radial shell, leaving 0.50 mm nominal radial sweep clearance.',
    trade: 'Round vials cannot pack the specified count in this envelope. Keep the center open for the auger and use the available depth instead of widening the probe. Two nominal 0.40 mm walls leave a 1.00 mm clear inter-vial gap; the gap is not a sealed air jacket or a guaranteed thermal break.',
    verify: 'Check the full rotational envelope cold and dry, including seals, mounting pads, wiring, roundness, positional tolerances and post-impact deformation.',
  },
  {
    title: 'Working volume and index geometry',
    selected: 'Index only clockwise. Use a 98 mm clear cavity; the native wedge is about 4.547 mL gross. Reserve 4.00 mL for working fill and at least 0.40 mL for gas headspace. The nominal excess beyond those allocations is approximately 0.147 mL before tolerances.',
    trade: 'The old 90 mm cavity would leave only about 0.176 mL headspace. Keep the rim at z=202 mm; lower the bottom to z=102.4 mm and the gearless drive stack by 8 mm to z=68–90. The 40 mm, 320-turn auger and the single common lift are unchanged.',
    verify: 'Verify real volume, sensor intrusion, cold fit, drive coupling and post-impact operation.',
  },
  {
    title: 'Fixed wiper versus brush',
    selected: 'Prototype a thin, compliant, replaceable blade 7° clockwise downstream of the scraper. Keep a brush insert as comparator; no retracting actuator. At the +5° upstream fill/weigh stop, the blade sits between vials. The 2.50 mm terminal outlet feeds the parked vial.',
    trade: 'The fixed blade may remove grit without shedding bristles but can push dust ahead, redeposit it, abrade the rim or raise indexing torque. A compliant edge, restrained preload and debris capture should be tested; do not specify a flight material yet. NASA Glenn’s lunar seal study isolated a useful notched PTFE-blade precedent, not proof on Mars or on these small rims.',
    verify: 'Test the same hardware against coarse and fine Mars simulant: residual grit, pressure leakage, index torque, rotor clearance while weighing, wear and debris disposition. Test equal loads, repeated passes, dry/cold conditions and post-impact hardware.',
  },
  {
    title: 'Seal integrity outranks incidental dry carryover',
    selected: 'For sampled vials sharing dry regolith, small carryover of regolith is secondary to protecting seal lands only within the dose tolerance. Preloaded medium is already present; prevent splashes and reagent carryover. Complete a final clockwise pass, align blank slot 00 with the lid relief, then seal all 14 positions together.',
    trade: 'A leaking lid compromises pressure measurements. Grains in either no-regolith control or any transfer of exposed reagents still matter. Skipping the sample dispenser does not protect those controls from a shared wiping tool.',
    verify: 'Set a leakage-induced drift budget below the smallest reportable pressure signal over the observation interval, then test complete sealed vials. Separately challenge control protection and reagent isolation. No flight numerical acceptance value or control guard is selected.',

  },
  {
    title: 'Dual-mode piezo and pressure sensing',
    selected: 'Give each vial its own dry-side bottom piezo and lid-mounted MEMS pressure sensor. While filling, use the piezoelectric transducer to estimate added mass by resonance against each preloaded vial’s tare. Weigh before indexing, wipe the rims and close the independent seal pods; then vibrate each vial in turn with its bottom piezo to mix its preloaded charge. After sealing and mixing, establish the pressure baseline and log temperature.',
    trade: 'Retain 14 clean gas paths and avoid carrying a full liquid column in the vials during impact. A splash barrier, seal compliance and shared electrical interface reduce exposure to loose media but add dead volume, lag and mechanical complexity.',
    verify: 'Verify preload retention, splash and reagent carryover, calibration with the medium present, temperature drift, cross-talk, seal leakage, debris tolerance, shock retention and one-sol energy margin.',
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
