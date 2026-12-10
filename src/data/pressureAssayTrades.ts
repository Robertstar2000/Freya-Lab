export const PRESSURE_ASSAY_TRADES = [
  {
    title: 'Sampling and mixing',
    selected: 'Use five matched D/L pairs, formate and a null control in twelve separate 4 cc vial allocations. After individually weighing and sealing the vials, use the sonic transducer to mix each sample with its medium.',
    trade: 'More mixing may improve consistency, but costs energy and can change sample temperature. Compare results with independent, inert controls.',
    verify: 'Check fill identity, uniformity, cross-talk, temperature and usable energy under representative conditions.',
  },
  {
    title: 'Resonance and mass inference',
    selected: 'While filling, use the piezoelectric transducer to estimate added mass by resonance against a medium-only baseline. Stop dosing at the calibrated mass limit before indexing the carousel.',
    trade: 'An integrated transducer avoids a separate mass instrument, but couples mixing and measurement. Vial, medium, mounting and temperature can shift resonance independently of added mass.',
    verify: 'Calibrate against known loads and characterize drift, repeatability and uncertainty. The lab simulation uses synthetic values, not flight calibration.',
  },
  {
    title: 'Pressure, controls and interpretation',
    selected: 'After sealing and mixing, establish the pressure baseline and monitor each individually sealed vial with its separate MEMS pressure sensor.',
    trade: 'Compare paired gas-release responses within the one-sol observation window. Pressure is not chemical identification, and a pressure difference alone does not establish a biological cause.',
    verify: 'Measure leakage, drift, temperature, control validity and recovery after impact. Carry instrument limits and missing records through interpretation.',
  },
];
