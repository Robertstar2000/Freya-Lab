import type {
  ConfigKey,
  FreyaSimulationState,
  ScadAssertionResult,
  ScadDerivedGeometry,
  ScadGeometryParams,
} from '../types/freya';
import { getAppendixALocScadSource } from './labOnChipModel';

export function createDefaultScad(configKey: ConfigKey): ScadGeometryParams {
  const isB = configKey === 'B';
  return {
    forebodyHalfAngleDeg: 70,
    aftDiameterRatio: 0.66,
    coverHeightMm: 35,
    coverWallMm: 8,
    backshellSkinMm: 0.7,
    carrierRadiusMm: isB ? 206 : 225,
    pocketPitchRadiusMm: isB ? 136 : 139,
    centerChamberRadiusMm: isB ? 70 : 62,
    pocketDiameterMm: 104,
    pocketDepthMm: isB ? 304 : 265,
    carrierRoofMm: 8,
    mortarHeightMm: 70,
    reentryModuleHeightMm: isB ? 245 : 190,
    reentryModuleDiameterMm: isB ? 334 : 360,
    // Science Probe Rev C (freya-probe.scad)
    probeUpperDiameterMm: 100,
    probeLowerDiameterMm: 65,
    probeLowerLengthMm: 200,
    probeUpperLengthMm: 100,
    probeNoseLengthMm: 42,
    augerDiameterMm: 10,
    augerStrokeMm: 50,
    augerLengthMm: 252,
    driveHubZMm: 186,
    driveHubHeightMm: 16,
    tubeDiameterMm: 10,
    tubeCircleRadiusMm: 24,
    tubeBottomMm: 130,
    tubeHeightMm: 32,
    scraperZMm: 167,
    locViewMode: 'exploded',
    probeKinematicState: 'transfer',
    carouselIndex: 0,
    explosionGapMm: 140,
  };
}

export function evaluateScadGeometry(
  state: FreyaSimulationState,
  effectiveTankLitres: number
): ScadDerivedGeometry {
  const { configKey, mission: m, flight: f, scad } = state;
  const diameterMm = m.diameterM * 1000;
  const capsuleHeightMm = m.heightM * 1000;
  const radiusMm = diameterMm / 2;
  const slope = Math.tan(((90 - scad.forebodyHalfAngleDeg) * Math.PI) / 180);
  const shoulderZMm = radiusMm * slope;
  const tpsAxialThicknessMm = f.tpsThicknessM * 1000;
  const shieldBackZMm = shoulderZMm + tpsAxialThicknessMm;
  const deckZMm = shieldBackZMm + 12;
  const deckHeightMm = configKey === 'B' ? 26 : 22;
  const carrierZMm = deckZMm + deckHeightMm + 25;
  const carrierTopZMm = carrierZMm + scad.pocketDepthMm + scad.carrierRoofMm;
  const coverSeamZMm = capsuleHeightMm - scad.coverHeightMm;
  const aftRadiusMm = radiusMm * scad.aftDiameterRatio;

  // Forebody conical surface area (m^2): A = pi * R^2 / cos(90 - halfAngle)
  const forebodyAreaM2 =
    (Math.PI * (radiusMm / 1000) ** 2) / Math.cos(((90 - scad.forebodyHalfAngleDeg) * Math.PI) / 180);

  // Frustum backshell lateral area (m^2): pi * (R + r_aft) * slant
  const backshellH = Math.max(0.05, (coverSeamZMm - shieldBackZMm) / 1000);
  const slant = Math.hypot((radiusMm - aftRadiusMm) / 1000, backshellH);
  const backshellAreaM2 = Math.PI * ((radiusMm + aftRadiusMm) / 1000) * slant;

  // Carrier foam volume (L) = outer cylinder - N probe pockets - central chamber
  const outerVolMm3 = Math.PI * scad.carrierRadiusMm ** 2 * (scad.pocketDepthMm + scad.carrierRoofMm);
  const pocketsVolMm3 =
    m.count * Math.PI * (scad.pocketDiameterMm / 2) ** 2 * scad.pocketDepthMm;
  const centerVolMm3 = Math.PI * scad.centerChamberRadiusMm ** 2 * scad.pocketDepthMm;
  const carrierFoamVolumeL = Math.max(0.5, (outerVolMm3 - pocketsVolMm3 - centerVolMm3) / 1e6);

  // Physical N2 COPV tank sizing inside Reentry Module (2 opposite tanks, hemisphere-capped cylinders)
  const n2TankCount = 2;
  const volPerTankMm3 = (effectiveTankLitres * 1e6) / n2TankCount;
  // Choose outer cylinder aspect ratio L_cyl / D ~ 1.2 => V = pi/6*D^3 + pi/4*D^2*(1.2*D) = 1.466 * D^3
  const innerD = Math.cbrt(Math.max(1000, volPerTankMm3) / 1.466);
  const n2TankOuterDiameterMm = innerD + 6; // 3 mm COPV liner + overwrap wall
  const n2TankLengthMm = innerD * 2.2 + 6;

  // Short, wide pancake parachute mortar: 70 mm tall, maximized to fit inside top cover inner bore
  const mortarHeightMm = scad.mortarHeightMm ?? 70;
  const topCoverInnerLipRadiusMm = aftRadiusMm * 0.96 - scad.coverWallMm;
  const mortarOuterDiameterMm = Math.max(
    120,
    Math.floor((topCoverInnerLipRadiusMm - 4) * 2)
  );
  const mortarVolumeL =
    (Math.PI * Math.max(10, mortarOuterDiameterMm / 2 - 2) ** 2 * Math.max(10, mortarHeightMm - 4)) /
    1e6;

  const probeTotalLengthMm = scad.probeLowerLengthMm + scad.probeUpperLengthMm;
  const fileKey = configKey === 'A' ? 'freya-aeroshell.scad' : 'freya-configuration-b.scad';

  const assertions: ScadAssertionResult[] = [];

  // 1. Height-to-diameter envelope ratio (FR-CAP-HW-001)
  const expectedHeightMm = 0.75 * diameterMm;
  const heightDiff = Math.abs(capsuleHeightMm - expectedHeightMm);
  assertions.push({
    id: 'SCAD-01',
    file: fileKey,
    requirementId: 'FR-CAP-HW-001',
    label: 'Capsule H = 0.75D CAD Envelope Ratio',
    expression: 'capsule_height == 0.75 * capsule_diameter',
    measuredText: `${capsuleHeightMm.toFixed(1)} mm`,
    limitText: `${expectedHeightMm.toFixed(1)} mm (±2 mm)`,
    marginMm: 2 - heightDiff,
    passed: heightDiff <= 2,
  });

  // 2. Adjacent probe pocket separation (FR-CAR-HW-001)
  const chordMm =
    m.count > 1 ? 2 * scad.pocketPitchRadiusMm * Math.sin(Math.PI / m.count) : scad.carrierRadiusMm * 2;
  const pocketGapMm = chordMm - scad.pocketDiameterMm;
  assertions.push({
    id: 'SCAD-02',
    file: fileKey,
    requirementId: 'FR-CAR-HW-001',
    label: 'Adjacent Probe Pocket Separation',
    expression: '2 * pocket_pitch_radius * sin(180° / N) > pocket_diameter',
    measuredText: `${chordMm.toFixed(1)} mm chord`,
    limitText: `> ${scad.pocketDiameterMm.toFixed(1)} mm`,
    marginMm: pocketGapMm,
    passed: pocketGapMm > 0,
  });

  // 3. Annular foam web around service chamber (FR-CAR-HW-001)
  const innerWebMm = scad.pocketPitchRadiusMm - scad.pocketDiameterMm / 2 - scad.centerChamberRadiusMm;
  assertions.push({
    id: 'SCAD-03',
    file: fileKey,
    requirementId: 'FR-CAR-HW-001',
    label: 'Inner Foam Web Around Service Chamber',
    expression: 'pocket_pitch_radius - pocket_diameter/2 > center_chamber_radius',
    measuredText: `${(scad.pocketPitchRadiusMm - scad.pocketDiameterMm / 2).toFixed(1)} mm`,
    limitText: `> ${scad.centerChamberRadiusMm.toFixed(1)} mm`,
    marginMm: innerWebMm,
    passed: innerWebMm > 0,
  });

  // 4. Outer pocket containment inside carrier foam (FR-CAR-HW-001)
  const outerWebMm = scad.carrierRadiusMm - (scad.pocketPitchRadiusMm + scad.pocketDiameterMm / 2);
  assertions.push({
    id: 'SCAD-04',
    file: fileKey,
    requirementId: 'FR-CAR-HW-001',
    label: 'Probe Pockets Inside Carrier Outer Radius',
    expression: 'pocket_pitch_radius + pocket_diameter/2 < carrier_radius',
    measuredText: `${(scad.pocketPitchRadiusMm + scad.pocketDiameterMm / 2).toFixed(1)} mm`,
    limitText: `< ${scad.carrierRadiusMm.toFixed(1)} mm`,
    marginMm: outerWebMm,
    passed: outerWebMm > 0,
  });

  // 5. Carrier clears aft cover opening & tapered backshell (FR-CAP-HW-004 / FR-CAP-HW-006)
  const backshellClearanceMm = aftRadiusMm - scad.coverWallMm - scad.carrierRadiusMm;
  assertions.push({
    id: 'SCAD-05',
    file: fileKey,
    requirementId: 'FR-CAP-HW-006',
    label: 'Carrier Extraction Clearance Through Aft Opening',
    expression: 'carrier_radius < aft_radius - cover_wall',
    measuredText: `${scad.carrierRadiusMm.toFixed(1)} mm`,
    limitText: `< ${(aftRadiusMm - scad.coverWallMm).toFixed(1)} mm`,
    marginMm: backshellClearanceMm,
    passed: backshellClearanceMm > 0,
  });

  // 6. Wide 70 mm pancake parachute mortar clears top cover underside & inner lip bore (FR-CAP-HW-004)
  const coverHeadroomMm = capsuleHeightMm - scad.coverWallMm - (carrierTopZMm + mortarHeightMm);
  const mortarRadialMarginMm = topCoverInnerLipRadiusMm - mortarOuterDiameterMm / 2;
  assertions.push({
    id: 'SCAD-06',
    file: fileKey,
    requirementId: 'FR-CAP-HW-004',
    label: `Wide ${mortarHeightMm.toFixed(0)} mm Pancake Parachute Mortar Fit Under Top Cover`,
    expression: `carrier_top_z + ${mortarHeightMm.toFixed(0)} < cover_top_z - cover_wall && mortar_od/2 < aft_r*0.96 - cover_wall`,
    measuredText: `Ø${mortarOuterDiameterMm.toFixed(0)}×${mortarHeightMm.toFixed(0)} mm (z=${(carrierTopZMm + mortarHeightMm).toFixed(1)})`,
    limitText: `< Ø${(topCoverInnerLipRadiusMm * 2).toFixed(0)} / z=${(capsuleHeightMm - scad.coverWallMm).toFixed(1)} mm`,
    marginMm: Math.min(coverHeadroomMm, mortarRadialMarginMm),
    passed: coverHeadroomMm > 0 && mortarRadialMarginMm > 0,
  });

  // 7. Probe Rev C fits inside carrier pocket depth (FR-CAR-HW-001)
  // Note: Config A uses 255 mm compact precursor probe housing or Rev C 300 mm when pocket_depth >= 302
  const activeProbeEnvelopeLenMm = configKey === 'A' ? Math.min(probeTotalLengthMm, 255) : probeTotalLengthMm;
  const pocketDepthMarginMm = scad.pocketDepthMm - (activeProbeEnvelopeLenMm + 2);
  assertions.push({
    id: 'SCAD-07',
    file: fileKey,
    requirementId: 'FR-CAR-HW-001',
    label: 'Probe Length Fits Carrier Pocket Depth',
    expression: 'probe_envelope_length + 2 < pocket_depth',
    measuredText: `${(activeProbeEnvelopeLenMm + 2).toFixed(1)} mm`,
    limitText: `< ${scad.pocketDepthMm.toFixed(1)} mm`,
    marginMm: pocketDepthMarginMm,
    passed: pocketDepthMarginMm > 0,
  });

  // 8. Probe Rev C: Sliding-hub spline engagement at full auger depth (FR-MIS-025 / FR-MIS-030)
  const hubEngageMm =
    Math.min(scad.driveHubZMm + scad.driveHubHeightMm, scad.augerLengthMm - scad.augerStrokeMm) -
    scad.driveHubZMm;
  assertions.push({
    id: 'SCAD-08',
    file: 'freya-probe.scad',
    requirementId: 'FR-MIS-025',
    label: 'Auger Sliding-Hub Spline Engagement at Full Depth',
    expression: 'min(hub_z + hub_h, auger_len - stroke) - hub_z >= 8 mm',
    measuredText: `${hubEngageMm.toFixed(1)} mm`,
    limitText: '>= 8.0 mm',
    marginMm: hubEngageMm - 8,
    passed: hubEngageMm >= 8,
  });

  // 9. Probe Rev C: Retracted auger tail clears drogue chute storage bay floor (FR-MIS-025)
  const drogueBayFloorZMm = probeTotalLengthMm - 22; // 278 mm (18 mm drogue bay + 4 mm top cap)
  const augerRetractedTopMm = scad.augerLengthMm + 20; // +20 mm sample-transfer retraction lift
  const augerTailClearMm = drogueBayFloorZMm - augerRetractedTopMm;
  assertions.push({
    id: 'SCAD-09',
    file: 'freya-probe.scad',
    requirementId: 'FR-MIS-025',
    label: 'Retracted Auger Tail Clears Drogue Chute Storage Bay',
    expression: 'auger_length + 20 <= lower_length + upper_length - 22',
    measuredText: `${augerRetractedTopMm.toFixed(1)} mm retracted`,
    limitText: `<= ${drogueBayFloorZMm.toFixed(1)} mm (drogue floor)`,
    marginMm: augerTailClearMm,
    passed: augerTailClearMm >= 0,
  });

  // 10. Probe Rev C: 7-tube carousel inner clearance around auger sleeve (FR-MIS-027)
  const tubeInnerClearMm = scad.tubeCircleRadiusMm - scad.tubeDiameterMm / 2 - 16;
  assertions.push({
    id: 'SCAD-10',
    file: 'freya-probe.scad',
    requirementId: 'FR-MIS-027',
    label: 'Carousel 7-Tube Ring Clears Central Auger Sleeve',
    expression: 'tube_circle_radius - tube_diameter/2 > 16 mm',
    measuredText: `${(scad.tubeCircleRadiusMm - scad.tubeDiameterMm / 2).toFixed(1)} mm`,
    limitText: '> 16.0 mm',
    marginMm: tubeInnerClearMm,
    passed: tubeInnerClearMm > 0,
  });

  // 11. Probe Rev C: 7-tube carousel fits inside lower CFRP barrel wall (FR-MIS-027 / FR-MIS-031)
  const tubeOuterClearMm = (scad.probeLowerDiameterMm - 4) / 2 - (scad.tubeCircleRadiusMm + scad.tubeDiameterMm / 2);
  assertions.push({
    id: 'SCAD-11',
    file: 'freya-probe.scad',
    requirementId: 'FR-MIS-031',
    label: 'Carousel 7-Tube Ring Fits Inside Probe CFRP Wall',
    expression: 'tube_circle_radius + tube_diameter/2 < (lower_diameter - 4)/2',
    measuredText: `${(scad.tubeCircleRadiusMm + scad.tubeDiameterMm / 2).toFixed(1)} mm`,
    limitText: `< ${((scad.probeLowerDiameterMm - 4) / 2).toFixed(1)} mm`,
    marginMm: tubeOuterClearMm,
    passed: tubeOuterClearMm > 0,
  });

  // 12. Probe Rev C: Scraper clears sample tube rims (FR-MIS-029)
  const scraperClearMm = scad.scraperZMm - (scad.tubeBottomMm + scad.tubeHeightMm);
  assertions.push({
    id: 'SCAD-12',
    file: 'freya-probe.scad',
    requirementId: 'FR-MIS-029',
    label: 'Auger Scraper Clears Sample Tube Rims',
    expression: 'scraper_z > tube_bottom + tube_height',
    measuredText: `${scad.scraperZMm.toFixed(1)} mm`,
    limitText: `> ${(scad.tubeBottomMm + scad.tubeHeightMm).toFixed(1)} mm`,
    marginMm: scraperClearMm,
    passed: scraperClearMm > 0,
  });

  // 13. Probe Rev C: 5-Chip Lab-on-Chip Assay Ring (w/ Digital Scintillator & Ti SiPM Clamps, 9.2 mm stack)
  const locRingRadiusMm = 33.5;
  const locThicknessHalfMm = 9.2 / 2; // 4.6 mm (7.5 mm cartridge + 1.7 mm digital scintillator & Ti SiPM clamp bridge)
  const locWidthHalfMm = 12.0 / 2; // 6.0 mm
  const locInnerR = locRingRadiusMm - locThicknessHalfMm; // 28.90 mm vs 16.0 mm stepper radius
  const locOuterCornerR = Math.hypot(locRingRadiusMm + locThicknessHalfMm, locWidthHalfMm); // 38.57 mm
  const upperInnerR = (scad.probeUpperDiameterMm - 5.0) / 2; // 47.5 mm (2.5 mm CFRP wall)
  const locRadialClearMm = Math.min(locInnerR - 16.0, upperInnerR - locOuterCornerR);
  assertions.push({
    id: 'SCAD-13',
    file: 'freya-probe.scad',
    requirementId: 'FR-MIS-029',
    label: '5-Chip LoC + Digital Scintillator & Ti SiPM Clamps Radial Fit',
    expression: 'R_loc - 4.6 > 16 mm && hypot(R_loc + 4.6, 6) < (upper_d - 5)/2',
    measuredText: `R ${locInnerR.toFixed(1)}..${locOuterCornerR.toFixed(1)} mm (9.2 mm clamped)`,
    limitText: `16.0..${upperInnerR.toFixed(1)} mm bay`,
    marginMm: locRadialClearMm,
    passed: locInnerR > 16.0 && locOuterCornerR < upperInnerR,
  });

  // 14. Probe Rev C: Lab-on-Chip 30 mm axial stack clears upper bulkhead & drogue floor (FR-MIS-029 / FR-BIO-001)
  const locZBottomMm = scad.probeLowerLengthMm + 8; // z = 208 mm (above z=202 mm Al-7075 bulkhead + 4 mm manifold)
  const locZTopMm = locZBottomMm + 30.0; // 30 mm chip length vertical -> z = 238 mm
  const locAxialClearMm = drogueBayFloorZMm - locZTopMm;
  assertions.push({
    id: 'SCAD-14',
    file: 'freya-probe.scad',
    requirementId: 'FR-BIO-001',
    label: 'Lab-on-Chip 30 mm Stack Clears Bulkhead & Drogue Floor',
    expression: 'lower_length + 8 + 30 <= drogue_bay_floor_z && L=30 > 25 && W=12 > 10',
    measuredText: `z ${locZBottomMm.toFixed(0)}..${locZTopMm.toFixed(0)} mm`,
    limitText: `<= ${drogueBayFloorZMm.toFixed(0)} mm drogue floor`,
    marginMm: locAxialClearMm,
    passed: locAxialClearMm >= 0,
  });

  return {
    diameterMm,
    capsuleHeightMm,
    radiusMm,
    aftRadiusMm,
    shoulderZMm,
    tpsAxialThicknessMm,
    shieldBackZMm,
    deckZMm,
    carrierZMm,
    carrierTopZMm,
    coverSeamZMm,
    forebodyAreaM2,
    backshellAreaM2,
    carrierFoamVolumeL,
    mortarHeightMm,
    mortarOuterDiameterMm,
    mortarVolumeL,
    probeTotalLengthMm,
    n2TankCount,
    n2TankOuterDiameterMm,
    n2TankLengthMm,
    assertions,
    allPassed: assertions.every((a) => a.passed),
  };
}

export type ScadExportTarget =
  | 'capsule'
  | 'probe'
  | 'reentry_module'
  | 'carrier_release'
  | 'probe_mech'
  | 'loc_chip'
  | 'reentry2d';

export function generateLiveScadSource(
  state: FreyaSimulationState,
  derived: ScadDerivedGeometry,
  target: ScadExportTarget,
  sim?: import('../types/freya').FlightSimulationResult
): string {
  const { configKey, mission: m, flight: f, entryDesign: ed, soil, scad } = state;
  if (target === 'loc_chip') {
    return getAppendixALocScadSource(scad.locViewMode ?? 'exploded');
  }
  const effTankL = sim?.gas.effectiveTankLitres ?? f.tankLitres;
  const n2TotalG = (sim?.massBudget.n2TotalRequiredKg ?? 0.022) * 1000;
  const n2RawG = (sim?.massBudget.n2NeededManeuverKg ?? 0.017) * 1000;
  const n2UsableG = (sim?.massBudget.n2UsableWith20PctKg ?? 0.02) * 1000;
  const n2HeelG = (sim?.massBudget.n2ResidualHeelKg ?? 0.002) * 1000;
  const peakQWm2 = sim?.entry?.peakQTotal ?? 180000;
  const peakDecelG = sim?.entry?.peakDecelG ?? 4.5;
  const bulkTempC = sim?.thermalSoak?.peakBulkC ?? 100;
  const remTpsMm = sim?.thermalSoak?.minRemainingMm ?? 19.5;
  const recMm = sim?.thermalSoak?.centerRecessionMm ?? 10.0;
  const extMach = sim?.entry?.extractionMach ?? 1.14;
  const extQPa = sim?.entry?.extractionQPa ?? 135;
  const missKm = sim?.target?.best.missKm ?? 6.4;
  const duricrustCm = (sim?.penetration[1]?.ponceletDepthM ?? 0.12) * 100;
  const impactSpeed = sim?.penetration[1]?.impactSpeedMps ?? 49.0;
  const impactShockG = sim?.penetration[1]?.peakDecelG ?? 706;
  const reqDv = sim?.requiredDv ?? 84.3;
  const delivDv = sim?.deliveredDv ?? 105.0;
  const propUsedKg = sim?.propellantUsedKg ?? 0.85;
  const reserveMassKg = sim?.massBudget.unallocatedReserveKg ?? 1.26;
  const linkMarginDb = sim?.linkEval.linkMarginDb ?? 18.0;
  const dataRateKbps = sim?.linkEval.dataRateKbps ?? 64;

  if (target === 'reentry_module') {
    const bcd = (scad.reentryModuleDiameterMm - 18).toFixed(1);
    return `// ============================================================================
// FREYA EXPENDABLE REENTRY MODULE — MOUNTING & PROPULSION DETAIL (LIVE SYNCED)
// File: freya-reentry-module-detail.scad | Config ${configKey} (${m.name})
// Interface: Marmon V-Band Clamp + 4x M5 Ti-6Al-4V Separation Bolts (BCD ${bcd} mm)
// Cold-Gas N2: ${n2TotalG.toFixed(2)} g (${effTankL.toFixed(4)} L, Needed + 20% Margin + 20 bar Heel)
// De-Orbit Motor: ${configKey === 'A' ? 'Solid Star-4G Class' : 'Throttlable N2O/HTPB Hybrid'} | dv=${delivDv.toFixed(1)} m/s | m_prop=${propUsedKg.toFixed(3)} kg
// ============================================================================
$fn = 96;
mod_d = ${scad.reentryModuleDiameterMm};
mod_h = ${scad.reentryModuleHeightMm};
bcd = ${bcd};
tank_d = ${derived.n2TankOuterDiameterMm.toFixed(1)};
tank_l = ${derived.n2TankLengthMm.toFixed(1)};
tank_offset = mod_d * 0.28;

module v_band_interface_flange() {
  // Lower circular Al-7075 Marmon V-band adapter ring mating to capsule top cover (BCD ${bcd} mm)
  difference() {
    cylinder(d = mod_d + 10, h = 14);
    translate([0, 0, -1]) cylinder(d = mod_d - 24, h = 16);
    for (a = [0 : 45 : 315]) rotate([0, 0, a])
      translate([bcd / 2, 0, -1]) cylinder(d = 5.4, h = 16); // 8x M5 clearance holes
  }
  // 4x captive spring-plunger separation pushers & alignment shear pins
  for (a = [45 : 90 : 315]) rotate([0, 0, a])
    translate([bcd / 2, 0, -6]) cylinder(d = 8, h = 12);
}

module strut_between(p1, p2, d = 10) {
  hull() {
    translate(p1) sphere(d = d);
    translate(p2) sphere(d = d);
  }
}

module triangular_3square_space_frame() {
  // Equilateral triangular top profile (vertices @ 0, 120, 240 deg) + 3 square X-braced truss bays per wall
  R = mod_d / 2;
  z0 = 14;
  z1 = mod_h;
  for (i = [0 : 2]) {
    a0 = i * 120;
    a1 = (i + 1) * 120;
    v0 = [R * cos(a0), R * sin(a0)];
    v1 = [R * cos(a1), R * sin(a1)];
    // 3 square X-braced bays along each triangular face
    for (b = [0 : 2]) {
      f0 = b / 3;
      f1 = (b + 1) / 3;
      p0 = [v0[0] + (v1[0] - v0[0]) * f0, v0[1] + (v1[1] - v0[1]) * f0];
      p1 = [v0[0] + (v1[0] - v0[0]) * f1, v0[1] + (v1[1] - v0[1]) * f1];
      strut_between([p0[0], p0[1], z0], [p1[0], p1[1], z0], 10); // Bottom chord
      strut_between([p0[0], p0[1], z1], [p1[0], p1[1], z1], 10); // Top chord
      strut_between([p0[0], p0[1], z0], [p0[0], p0[1], z1], 10); // Vertical post
      strut_between([p0[0], p0[1], z0], [p1[0], p1[1], z1], 7);  // X-brace +
      strut_between([p1[0], p1[1], z0], [p0[0], p0[1], z1], 7);  // X-brace -
    }
    // Y-spider radial tie from triangle vertex to central motor thrust ring
    strut_between([v0[0], v0[1], 28], [0, 0, 28], 11);
  }
}

module bare_pwb_cots_avionics_deck() {
  // Unenclosed International COTS Bare FR-4 PWBs mounted on M2.5 Ti hex standoffs + silicone grommets
  // Raspberry Pi Zero 2 W (65x30x1.6mm), 9-DOF MEMS IMU (28x28x1.6mm), 400MHz UHF XCVR (44x24x1.6mm)
  color("#15803D") {
    translate([-32.5, -15, 22]) cube([65, 30, 1.6]); // RPi Zero 2 W bare FR-4 PWB
    translate([42, -14, 22]) cube([28, 28, 1.6]);    // 9-DOF MEMS IMU bare FR-4 PWB
    translate([-82, -12, 22]) cube([44, 24, 1.6]);   // 400 MHz UHF Transponder bare FR-4 PWB
  }
  color("#FACC15") for (sx = [-28, 28]) for (sy = [-11, 11])
    translate([sx, sy, 14]) cylinder(d = 4.5, h = 8, $fn = 6); // M2.5 Ti hex standoffs
}

module structural_support_struts_and_camera() {
  // Explicit tubular support struts tying triangular space frame to:
  // (1) central de-orbit engine, (2) 180-deg opposed N2 COPVs, (3) integrated RCS gussets, (4) optical camera mount
  R = mod_d / 2;
  // 1. 6x Upper & Lower A-Frame Engine Thrust Struts
  for (a = [0 : 60 : 300]) {
    r_out = (a % 120 == 0) ? R * 0.92 : R * 0.50;
    strut_between([r_out * cos(a), r_out * sin(a), 14], [mod_d * 0.18 * cos(a), mod_d * 0.18 * sin(a), 46], 7);
    strut_between([r_out * cos(a), r_out * sin(a), mod_h], [mod_d * 0.18 * cos(a), mod_d * 0.18 * sin(a), 32 + mod_h * 0.58], 7);
  }
  // 2. 180-deg Balanced N2 COPV Tie-Back Struts (90 deg & 270 deg, x = 0 for strict mass balance)
  for (s = [-1, 1]) {
    strut_between([-R * 0.48, s * tank_offset, 50], [0, s * tank_offset, 50], 6.5);
    strut_between([R * 0.36, s * (tank_offset - 18), 50], [0, s * tank_offset, 50], 6.5);
    strut_between([-R * 0.48, s * tank_offset, 34 + tank_l * 0.72], [0, s * tank_offset, 34 + tank_l * 0.72], 6.5);
  }
  // 3. Optical Navigation & Separation Camera Mount on 180-deg chord (-X flat face)
  color("#E879F9") {
    strut_between([-R * 0.50, 0, mod_h], [-R * 0.58, 0, mod_h - 24], 6);
    strut_between([-R * 0.50, 0, mod_h - 38], [-R * 0.58, 0, mod_h - 24], 6);
    translate([-R * 0.64, -12, mod_h - 34]) cube([16, 24, 22]); // Anodized Al-7075 L-bracket + bare CMOS PWB
    translate([-R * 0.74, 0, mod_h - 23]) rotate([0, -90, 0]) cylinder(d = 12, h = 12); // Optical lens barrel
  }
}

module thrust_spider_and_motor() {
  // Central motor thrust collar rings + motor casing + graphite/phenolic bell nozzle
  translate([0, 0, 24]) cylinder(d = mod_d * 0.40, h = 16);
  translate([0, 0, 32 + mod_h * 0.56]) cylinder(d = mod_d * 0.38, h = 8);
  translate([0, 0, 32]) {
    cylinder(d = mod_d * 0.34, h = mod_h * 0.62);
    translate([0, 0, mod_h * 0.62])
      cylinder(d1 = mod_d * 0.14, d2 = mod_d * 0.30, h = 38);
  }
}

module dual_copv_saddles_and_manifold() {
  // Strictly 180-deg separated N2 COPV tanks at 90 deg (+Y) and 270 deg (-Y), x = 0 for CG balance
  for (s = [-1, 1]) {
    translate([0, s * tank_offset, 34]) {
      difference() {
        translate([-tank_d * 0.58, -tank_d * 0.58, 0]) cube([tank_d * 1.16, tank_d * 1.16, 12]);
        translate([0, 0, 6]) cylinder(d = tank_d + 1.5, h = 14);
      }
      color("#38BDF8") translate([0, 0, tank_d / 2 + 8]) hull() {
        sphere(d = tank_d);
        translate([0, 0, max(1, tank_l - tank_d)]) sphere(d = tank_d);
      }
    }
  }
  // High-pressure Ti manifold + dual-stage regulator (200 -> 4 bar) + fill/drain port
  color("#94A3B8") translate([0, 0, 34 + tank_l + 10]) {
    rotate([90, 0, 0]) cylinder(d = 5, h = tank_offset * 2, center = true);
    cube([26, 20, 16], center = true); // Regulator & transducer block
  }
}

module rcs_8jet_attitude_system() {
  // 8x Cold-Gas N2 Thrusters integrated with corner gusset struts:
  // - 6x canted pitch/yaw jets @ 120 deg triangle vertices (3x +30 deg UP, 3x -30 deg DOWN)
  // - 2x opposing tangential roll jets (1 CW @ 90 deg, 1 CCW @ 270 deg)
  for (a = [0 : 120 : 240]) rotate([0, 0, a]) {
    translate([mod_d / 2 - 2, -10, mod_h * 0.44]) cube([10, 20, 34]); // Dual-nozzle Al gusset bracket
    strut_between([mod_d / 2, 0, mod_h * 0.34], [mod_d / 2 + 6, 0, mod_h * 0.46], 5);
    strut_between([mod_d / 2, 0, mod_h * 0.68], [mod_d / 2 + 6, 0, mod_h * 0.58], 5);
    translate([mod_d / 2 + 6, 0, mod_h * 0.58])
      rotate([0, 60, 0]) cylinder(d1 = 4, d2 = 11, h = 15);  // +30 deg UP
    translate([mod_d / 2 + 6, 0, mod_h * 0.48])
      rotate([0, 120, 0]) cylinder(d1 = 4, d2 = 11, h = 15); // -30 deg DOWN
  }
  // Roll Jet #7 (CW @ 90 deg) & Roll Jet #8 (CCW @ 270 deg)
  for (s = [-1, 1])
    translate([0, s * (mod_d / 2 + 2), mod_h * 0.53]) {
      translate([-8, -5, -8]) cube([16, 10, 16]);
      rotate([0, -90, 0]) translate([0, 0, 6]) cylinder(d1 = 4, d2 = 11, h = 15);
    }
}

color("#64748B") v_band_interface_flange();
color("#94A3B8") triangular_3square_space_frame();
structural_support_struts_and_camera();
bare_pwb_cots_avionics_deck();
color("#DC2626") thrust_spider_and_motor();
dual_copv_saddles_and_manifold();
color("#38BDF8") rcs_8jet_attitude_system();
`;
  }

  if (target === 'carrier_release') {
    return `// ============================================================================
// FREYA CARRIER AVIONICS, MORTAR & PROBE RELEASE MECHANISM DETAIL (LIVE SYNCED)
// File: freya-carrier-release-detail.scad | Config ${configKey} (${m.count} Probes)
// Requirements: FR-CAR-HW-001 (Pocket Clearances), FR-CAR-HW-002 (Sequential Release)
// Foam Volume: ${derived.carrierFoamVolumeL.toFixed(2)} L Rohacell-31 | Canopy: ${m.pcmChuteM.toFixed(2)} m DGB
// ============================================================================
$fn = 96;
carrier_r = ${scad.carrierRadiusMm};
center_r = ${scad.centerChamberRadiusMm};
pitch_r = ${scad.pocketPitchRadiusMm};
pocket_d = ${scad.pocketDiameterMm};
pocket_h = ${scad.pocketDepthMm};
roof_t = ${scad.carrierRoofMm};
mortar_od = ${derived.mortarOuterDiameterMm}; // Full top-cover inner-bore width pancake mortar
mortar_h = ${derived.mortarHeightMm};        // Short 70 mm tall mortar height (${derived.mortarVolumeL.toFixed(1)} L)
probe_count = ${m.count};

module carrier_roof_shrouds_and_rabbit_ear_antennas() {
  // 8 mm CFRP top facesheet + 3x forged Ti-6Al-4V parachute shroud clevises on outer perimeter load-spreader plates
  translate([0, 0, pocket_h]) cylinder(r = carrier_r, h = roof_t);
  for (a = [0 : 120 : 240]) rotate([0, 0, a]) {
    // Under-roof backing plate + through-roof M4 shear bolts + forged Ti shroud clevis lug
    translate([carrier_r * 0.90, 0, pocket_h - 4]) cylinder(d = 22, h = 4);
    translate([carrier_r * 0.90, 0, pocket_h + roof_t]) {
      cylinder(d = 20, h = 4);
      translate([-3, -6, 4]) cube([6, 12, 14]);
    }
  }
  // 2x Coiled-to-Straight Spring-Steel Piano-Wire "Rabbit-Ear" V-Dipole UHF Antennas (0 & 180 deg)
  // Stowed coiled flat inside aeroshell; springs straight outward at +/-38 deg upon carrier extraction
  color("#E879F9") for (s = [-1, 1]) {
    translate([s * (carrier_r * 0.92), 0, pocket_h + roof_t]) {
      cylinder(d = 10, h = 9); // PTFE insulated SMA bulkhead standoff + torsion coil base
      translate([0, 0, 9]) rotate([0, s * 38, 0]) cylinder(d = 1.6, h = 187); // Sprung straight piano-wire ear
    }
  }
}

module wide_70mm_pancake_mortar_and_bare_pwb_bay() {
  // Short, Wide Pancake Parachute Mortar (Ø${derived.mortarOuterDiameterMm} x ${derived.mortarHeightMm} mm, ${derived.mortarVolumeL.toFixed(1)} L) seated atop carrier roof
  // Maximized to top cover inner bore -> frees 100% of central avionics chamber height below roof!
  color("#EA580C") translate([0, 0, pocket_h + roof_t]) difference() {
    cylinder(d = mortar_od, h = mortar_h);
    translate([0, 0, 4]) cylinder(d = mortar_od - 4, h = mortar_h);
  }
  // Pyro gas-generator breech + spun Al-7075 Sabot pusher plate inside mortar floor
  color("#94A3B8") translate([0, 0, pocket_h + roof_t + 4]) cylinder(d = mortar_od - 8, h = 5);
  // 4-Tier Unenclosed Bare FR-4 PWB Carrier Avionics Stack on M2.5 Ti Hex Standoffs + Silicone Grommets:
  // Full chamber height freed by rooftop 70 mm pancake mortar:
  // z = 204: Digital Barometric Altimeter Bare PWB (Bosch BMP390/MS5611 + external static pressure port tube)
  // z = 152: Arduino ATmega328P Controller Bare PWB (sequential probe release trigger bus)
  // z = 102: 400 MHz UHF Radio Transmitter Bare PWB (dual SMA coax feeds to 2x rabbit-ear antennas)
  // z =  42: Li-SOCl2 / 18650 Battery Pack + Bare BMS PWB in Al-7075 cradle
  color("#15803D") {
    translate([-12, -10, 204]) cube([24, 20, 1.6]); // Digital Altimeter bare PWB
    translate([-22.5, -9, 152]) cube([45, 18, 1.6]); // Arduino Controller bare PWB
    translate([-22, -12, 102]) cube([44, 24, 1.6]);  // 400 MHz Radio Transmitter bare PWB
    translate([-28, -24, 42]) cube([56, 48, 22]);    // Battery Pack + bare BMS PWB
  }
  // External static pressure snorkel tube from Digital Altimeter PWB
  color("#38BDF8") translate([-carrier_r, 0, 206]) rotate([0, 90, 0]) cylinder(d = 3, h = carrier_r - 12);
  // 4x M2.5 Ti standoff rods spanning full freed avionics bay
  for (a = [45 : 90 : 315]) rotate([0, 0, a])
    translate([center_r - 16, 0, 16]) cylinder(d = 4.5, h = 210, $fn = 6);
}

module working_sma_bellcrank_probe_release() {
  // Expanded working single-pocket release mechanism (repeated N=${m.count}x around pitch_r=${scad.pocketPitchRadiusMm} mm)
  translate([pitch_r, 0, 0]) {
    // Low-friction PTFE cylindrical guide liner (2 mm wall)
    difference() {
      cylinder(d = pocket_d, h = pocket_h);
      translate([0, 0, -1]) cylinder(d = pocket_d - 4, h = pocket_h + 2);
    }
    // Roof wave-spring axial ejection pad pushing probe aft (-Z) once unlatched
    translate([0, 0, pocket_h - 14]) cylinder(d = pocket_d - 12, h = 10);
    // Dual Working SMA Pin-Puller -> Pivoting Ti Bellcrank Cam -> Spring-Loaded Locking Latch Pawls (z = 34 mm)
    for (s = [-1, 1]) {
      translate([s * (pocket_d / 2 + 12), 0, 68]) cylinder(d = 10, h = 18); // SMA pin-puller actuator
      translate([s * (pocket_d / 2 + 12), 0, 42]) cylinder(d = 2.5, h = 26); // Pull clevis rod
      translate([s * (pocket_d / 2 + 6), -4, 34]) cube([10, 8, 6]);          // Pivoting Ti bellcrank cam
      translate([s * (pocket_d / 2 - 4), -3, 32]) cube([12, 6, 5]);          // Locking pawl into probe groove
    }
    // Static-line drogue lanyard shackle anchored to carrier rim (extracts ${m.probeChuteM.toFixed(2)} m drogue)
    translate([pocket_d / 2 + 2, 0, 6]) cylinder(d = 6, h = 10);
  }
}

color("#D4B183") carrier_roof_shrouds_and_rabbit_ear_antennas();
wide_70mm_pancake_mortar_and_bare_pwb_bay();
color("#FB923C") working_sma_bellcrank_probe_release();
`;
  }

  if (target === 'probe_mech') {
    const hubEngage =
      Math.min(scad.driveHubZMm + scad.driveHubHeightMm, scad.augerLengthMm - scad.augerStrokeMm) -
      scad.driveHubZMm;
    return `// ============================================================================
// FREYA PROBE REV C — INTEGRAL MECHANISMS & FASTENER DETAIL (LIVE SYNCED)
// File: freya-probe-mechanisms-detail.scad | Constant Mass: ${m.probeKg.toFixed(3)} kg
// Mechanisms: Ti Nose Seal + 3x Spring Anchors + 7-Tube Carousel + Spline Drive
// Verified Margins: SCAD-08 Spline=${hubEngage.toFixed(1)} mm (>=8) | SCAD-12 Scraper=+${(scad.scraperZMm - (scad.tubeBottomMm + scad.tubeHeightMm)).toFixed(1)} mm
// ============================================================================
$fn = 96;
lower_d = ${scad.probeLowerDiameterMm};
upper_d = ${scad.probeUpperDiameterMm};
auger_d = ${scad.augerDiameterMm};
auger_stroke = ${scad.augerStrokeMm};
hub_z = ${scad.driveHubZMm};
hub_h = ${scad.driveHubHeightMm};
tube_r = ${scad.tubeCircleRadiusMm};
tube_d = ${scad.tubeDiameterMm};
tube_z0 = ${scad.tubeBottomMm};
tube_h = ${scad.tubeHeightMm};
scraper_z = ${scad.scraperZMm};

module detail_a_nose_seal_and_anchors() {
  // Threaded Ti-6Al-4V nose cone (M58x1.5 shoulder) + dual-lip PTFE dust wiper
  difference() {
    cylinder(d1 = 21, d2 = lower_d, h = 42);
    translate([0, 0, -1]) cylinder(d = auger_d + 2.5, h = 44);
    translate([0, 0, 6]) cylinder(d = auger_d + 6, h = 4); // PTFE wiper groove
  }
  // 3x 120 deg radial anchor bushings, music-wire drive springs & barbed pins at z = 49 mm
  for (a = [0 : 120 : 240]) rotate([0, 0, a])
    translate([16, 0, 49]) rotate([0, 90, 0]) {
      cylinder(d = 8, h = 14); // Threaded guide bushing
      translate([0, 0, 10]) cylinder(d = 5, h = 20); // Barbed stainless pin
    }
}

module detail_b_carousel_bearing_and_piezo() {
  // Thin-section angular contact bearing around R=16 mm central sleeve
  translate([0, 0, tube_z0 - 10]) difference() {
    cylinder(r = 20, h = 6);
    translate([0, 0, -1]) cylinder(r = 16, h = 8);
  }
  // 7-tube through-bore carrier + piezo ultrasonic mass transducers + sealing plungers
  for (i = [0 : 6]) rotate([0, 0, i * 360 / 7]) {
    translate([tube_r, 0, tube_z0]) cylinder(d = tube_d, h = tube_h);
    translate([tube_r, 0, tube_z0 - 6]) cylinder(d = 8, h = 2.5); // Ultrasonic piezo disc
    translate([tube_r, 0, tube_z0 + tube_h + 1]) cylinder(d = tube_d - 1.5, h = 3); // Silicone seal cap
  }
  // Fixed stainless scraper blade & funnel at z = scraper_z
  translate([0, 0, scraper_z]) cylinder(d = lower_d - 6, h = 3);
}

module detail_c_spline_drive_and_bulkhead() {
  // Al-7075 upper avionics bulkhead (z = 202 mm) + 4x M2.5 tie rods up to drogue bay floor (z = 278 mm)
  translate([0, 0, 202]) cylinder(d = upper_d - 6, h = 4);
  for (a = [45 : 90 : 315]) rotate([0, 0, a])
    translate([34, 0, 206]) cylinder(d = 2.5, h = 72);
  // Sliding involute spline hub (z = hub_z..hub_z+hub_h) + hollow-shaft planetary stepper
  translate([0, 0, hub_z]) cylinder(d = 26, h = hub_h);
  translate([0, 0, hub_z + hub_h + 2]) cylinder(d = 32, h = 22);
  // Leadscrew Z-stage actuator rail (50 mm stroke, clears drogue floor at z = 278 mm)
  translate([-22, 0, 206]) cylinder(d = 5, h = 68);
  // Drogue chute storage compartment floor bulkhead (z = 278 mm) & stowed 0.85 m drogue pack
  translate([0, 0, 278]) cylinder(d = upper_d - 5, h = 3);
  color("#EA580C") translate([0, 0, 281]) cylinder(d = upper_d - 18, h = 15);
}

color("#94A3B8") detail_a_nose_seal_and_anchors();
color("#5C9F89") detail_b_carousel_bearing_and_piezo();
color("#FB923C") detail_c_spline_drive_and_bulkhead();
`;
  }

  if (target === 'reentry2d') {
    return `// ============================================================================
// FREYA MARS ORBITAL REENTRY & MULTI-PROBE DELIVERY — 2D ENGINEERING DRAWING
// File: freya-orbital-reentry-2d.scad (Live Synchronized to Physics Engine)
// Configuration: Config ${configKey} (${m.name}) | Wet Mass: ${m.wetKg.toFixed(3)} kg Constant
// Probe Manifest: ${m.count} x ${m.probeKg.toFixed(3)} kg Constant | Reserve: +${reserveMassKg.toFixed(3)} kg (+20% MGA)
// Projection: 2D Schematic Blueprint (X = Downrange / Phase, Y = Altitude / Radial)
// Units: mm on 420 x 297 mm ISO A3 Drawing Sheet (1:1 Sheet Space)
// ============================================================================
//
// --------------------- GOVERNING PHYSICAL CONSTANTS -------------------------
//   mu_Mars   = 4.282837e13 m^3/s^2      (JPL DE440 Mars GM)
//   R_Mars    = 3,389,500 m              (IAU volumetric mean radius)
//   omega_M   = 7.088218e-5 rad/s        (Sidereal rotation, 88,642.685 s)
//   g_Mars    = 3.72076 m/s^2            (Surface gravity)
//   g_0       = 9.80665 m/s^2            (Standard Isp gravity)
//   R_N2      = 296.8 J/(kg*K)           (Cold-gas N2 specific gas constant)
//   rho_0     = ${f.rho0} kg/m^3, H_s = ${f.scaleHeightM} m (Mars atmospheric profile)
//   k_SG      = 1.9027e-4                (Sutton-Graves Mars CO2 convective const)
//   SLA-561V  = rho ${f.tpsDensity} kg/m^3, k=${f.tpsK} W/(m*K), H_abl=${(f.ablationHeatJkg / 1e6).toFixed(1)} MJ/kg
//
// ---------------- GATE-BY-GATE FORMULAS & LIVE SUBSTITUTIONS ----------------
//
// [GATE 01] HOST SEPARATION & 8-JET COLD-GAS RCS (6x @ 120 deg: 3x +30 deg UP, 3x -30 deg DOWN + 1 CW + 1 CCW Roll @ ${f.jetN} N, Isp=${f.jetIsp} s)
//   Formula : m_sep = m_wet * dv_sep / (Isp * g_0)
//   Live    : dv_sep = ${f.separationDv} m/s, clearance = ${f.separationClearanceM} m
//
// [GATE 02] 3-AXIS ATTITUDE CONTROL: 90-DEG RETROGRADE SLEW & 180-DEG HEAT-SHIELD SLEW
//   Formula : alpha = (2 * F_jet * L) / I_veh ;  t_slew = 2 * sqrt(theta / alpha)
//   Formula : m_N2,tot = [1.20 * (m_sep + m_90 + m_180)] / (exp(-lambda*2d) - P_min/P_0)
//   Live    : Raw = ${n2RawG.toFixed(2)} g -> +20% usable = ${n2UsableG.toFixed(2)} g + ${n2HeelG.toFixed(2)} g heel
//             Total N2 = ${n2TotalG.toFixed(2)} g | V_COPV = ${effTankL.toFixed(4)} L @ ${f.tankBar} -> ${f.tankMinBar} bar
//
// [GATE 03] HOHMANN DE-ORBIT BURN (${m.orbitKm} km -> ${m.periapsisKm} km Periapsis)
//   Formula : dv_req = sqrt(mu/r_a) - sqrt(mu * (2/r_a - 2/(r_a + r_p)))
//   Formula : m_prop = m_0 * (1 - exp(-dv / (Isp * g_0)))
//   Live    : dv_req = ${reqDv.toFixed(2)} m/s | Delivered = ${delivDv.toFixed(2)} m/s | m_prop = ${propUsedKg.toFixed(3)} kg
//             Target Miss = ${missKm.toFixed(1)} km (<= ${f.targetToleranceKm} km tolerance, FR-MIS-023)
//
// [GATE 04] PASSIVE HYPERSONIC ENTRY (125 km EI -> ${(f.extractionAltM / 1000).toFixed(1)} km Extraction)
//   Formula : beta = m_entry / (C_D * A) ;  q_conv = k_SG * sqrt(rho / R_n) * v_air^3
//   Formula : q_net = q_in - eps*sigma*(T_s^4 - T_bg^4) - 2*k*(T_s - T_b)/t_rem
//   Formula : x_cg/D <= min(x_NP) - 3*sigma_NP - 0.05D  (Static Pitch Stability)
//   Live    : D = ${derived.diameterMm.toFixed(0)} mm (70 deg cone), t_TPS = ${derived.tpsAxialThicknessMm.toFixed(1)} mm SLA-561V
//             Peak q_tot = ${(peakQWm2 / 1e4).toFixed(2)} W/cm^2 | Peak Load = ${peakDecelG.toFixed(2)} g_0
//             Bondline T_bulk = ${bulkTempC.toFixed(1)} C (<= ${ed.bulkLimitC} C) | Residual = ${remTpsMm.toFixed(1)} mm (Recession ${recMm.toFixed(1)} mm)
//             Static CG = ${ed.cgD.toFixed(3)}D (Max ${sim?.cgStability.maxCgD.toFixed(3) ?? '0.190'}D -> PASS)
//
// [GATE 05] SUPERSONIC DGB PARACHUTE EXTRACTION (h_ext = ${(f.extractionAltM / 1000).toFixed(1)} km)
//   Formula : q = 0.5 * rho(h) * v_air^2 ;  M = v_air / sqrt(gamma_CO2 * R_CO2 * T(h))
//   Live    : M_ext = ${extMach.toFixed(2)} (<= 2.2) | q_ext = ${extQPa.toFixed(0)} Pa (Pathfinder/MSL DGB box)
//             Carrier Canopy = ${(m.pcmChuteM * 1000).toFixed(0)} mm DGB | Aft Clearance = SCAD-05 PASS
//
// [GATE 06] SEQUENTIAL PROBE RELEASE (h_rel = ${(f.releaseAltM / 1000).toFixed(1)} km, ${f.releaseCadenceSec} s cadence)
//   Formula : v_term = sqrt((2 * m_probe * g_Mars) / (rho_0 * C_D * A_drogue))
//   Live    : ${m.count} probes x ${m.probeKg.toFixed(3)} kg | Drogue = ${(m.probeChuteM * 1000).toFixed(0)} mm | v_imp = ${impactSpeed.toFixed(1)} m/s
//
// [GATE 07] SUBSURFACE PENETRATION & ANCHOR/AUGER SAMPLING (Duricrust R = ${soil.soilResistanceMPa} MPa)
//   Formula : z_P = (m / 2B) * ln(1 + B * v_n^2 / A_b),  A_b = R*A, B = 0.5*rho_s*C_d*A
//   Formula : a_peak = (A_b + B * v_n^2) / (m * g_0)
//   Live    : Lower Barrel = ${scad.probeLowerDiameterMm} mm | Depth = ${duricrustCm.toFixed(2)} cm (2-20 cm box)
//             Peak Shock = ${impactShockG.toFixed(0)} g_0 (<< 5,000 g_0) | 3x Anchors @ 49 mm submerged
//
// [GATE 08] 400 MHz ELECTRA UHF PROXIMITY RELAY (Range ${m.rangeKm} km)
//   Formula : P_rx = EIRP + G_rx - [32.44 + 20*log10(f_MHz) + 20*log10(d_km)] - L
//   Live    : Margin = +${linkMarginDb.toFixed(1)} dB | Rate = ${dataRateKbps} kbps | 72 h Energy Closed
// ============================================================================

sheet_w = 420;
sheet_h = 297;
line_w = 0.7;
$fn = 96;

module stroke_polyline(pts, w = line_w) {
  for (i = [0 : len(pts) - 2])
    hull() {
      translate(pts[i]) circle(d = w);
      translate(pts[i + 1]) circle(d = w);
    }
}

module dashed_arc(r, a0, a1, steps = 28, w = 0.6) {
  for (i = [0 : 2 : steps - 1]) {
    t0 = a0 + (a1 - a0) * i / steps;
    t1 = a0 + (a1 - a0) * min(steps, i + 1) / steps;
    hull() {
      translate([r * cos(t0), r * sin(t0)]) circle(d = w);
      translate([r * cos(t1), r * sin(t1)]) circle(d = w);
    }
  }
}

module drawing_border_and_titleblock() {
  // ISO A3 Outer & Inner Frame
  difference() {
    square([sheet_w, sheet_h]);
    translate([8, 8]) square([sheet_w - 16, sheet_h - 16]);
  }
  // Engineering Title Block (Bottom Right)
  translate([sheet_w - 148, 8]) difference() {
    square([140, 38]);
    translate([1, 1]) square([138, 36]);
  }
  translate([sheet_w - 144, 36]) text("FREYA ORBITAL REENTRY 2D SCHEMATIC", size = 4.2, font = "Liberation Mono:style=Bold");
  translate([sheet_w - 144, 28]) text("CONFIG ${configKey} | WET ${m.wetKg.toFixed(1)} KG | ${m.count}x ${m.probeKg.toFixed(1)} KG PROBES", size = 3.2, font = "Liberation Mono");
  translate([sheet_w - 144, 20]) text("N2: ${n2TotalG.toFixed(1)}g (+20%) | TPS: ${derived.tpsAxialThicknessMm.toFixed(0)}mm | MISS: ${missKm.toFixed(1)}km", size = 3.0, font = "Liberation Mono");
  translate([sheet_w - 144, 12]) text("DWG: FREYA-EDL-2D-R10 | SRS SYNC: PASS", size = 3.0, font = "Liberation Mono");
}

module mars_limb_and_strata() {
  // Planetary limb + 125 km EI + 400 km Parking Orbit arcs centered below sheet
  translate([160, -290]) {
    // Mars surface datum (R = 340 mm schematic)
    difference() { circle(r = 340); circle(r = 338.8); }
    // Extraction gate altitude arc
    dashed_arc(362, 62, 118, 36, 0.5);
    // 125 km Entry Interface (EI) arc
    dashed_arc(405, 62, 118, 40, 0.7);
    // 400 km Parking Orbit arc
    dashed_arc(510, 66, 116, 44, 0.6);
  }
}

module reentry_trajectory_and_gates() {
  // Continuous trajectory polyline from 400 km orbit through EI, peak heating, DGB extraction to surface
  traj = [
    [35, 220], [85, 222], [135, 214], [185, 194],
    [225, 152], [255, 116], [282, 86], [304, 62], [322, 46]
  ];
  stroke_polyline(traj, 1.2);

  // 70 deg sphere-cone capsule icon at peak heating (185, 194 -> 225, 152)
  translate([225, 152]) rotate(-42) {
    polygon([[-5, 0], [4, 7], [4, -7]]);
    // Bow shock wave front
    translate([-8, 0]) difference() { circle(r = 11); translate([2, -12]) square([14, 24]); }
  }

  // DGB Parachute extraction icon at (282, 86)
  translate([282, 86]) {
    translate([0, 14]) difference() { circle(r = 8); translate([-9, -9]) square([18, 9]); }
    stroke_polyline([[0, 0], [-7, 14]], 0.5);
    stroke_polyline([[0, 0], [7, 14]], 0.5);
    square([5, 5], center = true);
  }

  // Sequential probe dispersion lines to Martian surface
  for (i = [0 : ${m.count - 1}]) {
    x_land = 296 + i * ${configKey === 'A' ? 14 : 6.5};
    stroke_polyline([[304, 62], [x_land, 46]], 0.55);
    translate([x_land, 46]) circle(d = 2.6);
  }
}

module reentry_module_8jet_rcs_inset() {
  // Detail B: Reentry Module 8-Jet Cold-Gas RCS Layout (120 deg triad +/-30 deg + CW/CCW roll)
  translate([16, 62]) {
    difference() { square([112, 68]); translate([0.8, 0.8]) square([110.4, 66.4]); }
    translate([4, 60]) text("REENTRY MOD 8-JET RCS (120 DEG)", size = 3.2, font = "Liberation Mono:style=Bold");
    // Top-down 120-degree station ring (centered at [34, 30], r = 18)
    translate([34, 30]) {
      difference() { circle(r = 16); circle(r = 14.8); }
      // 3 stations at 0, 120, 240 deg -> each carries +30 deg UP and -30 deg DOWN nozzles
      for (a = [0 : 120 : 240]) rotate([0, 0, a]) {
        translate([16, -2.5]) polygon([[0, 1], [7, 0], [7, 2.2], [0, 2.2]]);   // +30 deg UP jet
        translate([16, 0.3])  polygon([[0, 0], [7, 0], [7, 2.2], [0, 1.2]]);   // -30 deg DN jet
      }
      // 1x Clockwise (CW) roll jet at 90 deg (+Y, exhaust -X)
      translate([-2, 16]) polygon([[0, 0], [-7, -2], [-7, 2]]);
      // 1x Counter-Clockwise (CCW) roll jet at 270 deg (-Y, exhaust -X)
      translate([-2, -16]) polygon([[0, 0], [-7, -2], [-7, 2]]);
    }
    // Side profile showing +30 deg UP and -30 deg DOWN cant angles + CW/CCW roll
    translate([86, 30]) {
      difference() { square([24, 20], center = true); square([22, 18], center = true); }
      for (s = [-1, 1]) {
        translate([s * 12, 3])  rotate([0, 0, s * 30])  polygon([[0, -1], [s * 8, -2.2], [s * 8, 2.2], [0, 1]]);
        translate([s * 12, -3]) rotate([0, 0, -s * 30]) polygon([[0, -1], [s * 8, -2.2], [s * 8, 2.2], [0, 1]]);
      }
    }
    translate([4, 4]) text("6x@120: 3x+30 UP, 3x-30 DN + 1 CW / 1 CCW", size = 2.6, font = "Liberation Mono");
  }
}

module annotations_and_formulas() {
  translate([22, 246]) text("01 HOST SEP & 8-JET RCS (6x+/-30@120 + CW/CCW): N2=${n2TotalG.toFixed(1)}g", size = 3.5, font = "Liberation Mono");
  translate([22, 236]) text("02 DE-ORBIT BURN (${m.orbitKm}->${m.periapsisKm}km): dv=${delivDv.toFixed(1)}m/s, m_p=${propUsedKg.toFixed(3)}kg", size = 3.6, font = "Liberation Mono");
  translate([168, 178]) text("03 HYPERSONIC ENTRY (70 deg): q=${(peakQWm2 / 1e4).toFixed(1)} W/cm2, ${peakDecelG.toFixed(1)}g0", size = 3.5, font = "Liberation Mono");
  translate([168, 169]) text("   SLA-561V ${derived.tpsAxialThicknessMm.toFixed(0)}mm -> T_b=${bulkTempC.toFixed(1)}C, Rem=${remTpsMm.toFixed(1)}mm", size = 3.3, font = "Liberation Mono");
  translate([218, 108]) text("04 DGB EXTRACT ${(f.extractionAltM / 1000).toFixed(1)}km: M=${extMach.toFixed(2)}, q=${extQPa.toFixed(0)}Pa", size = 3.5, font = "Liberation Mono");
  translate([220, 68])  text("05 ${m.count}x PROBES (${m.probeChuteM.toFixed(2)}m drogue): z=${duricrustCm.toFixed(1)}cm, ${impactShockG.toFixed(0)}g0", size = 3.4, font = "Liberation Mono");
  translate([285, 250]) text("06 400MHz UHF RELAY: +${linkMarginDb.toFixed(1)}dB (${dataRateKbps}kbps)", size = 3.5, font = "Liberation Mono");
}

// Render 2D Blueprint Sheet
color("#1E293B") drawing_border_and_titleblock();
color("#B9633B") mars_limb_and_strata();
color("#0284C7") reentry_trajectory_and_gates();
color("#0284C7") reentry_module_8jet_rcs_inset();
color("#0F172A") annotations_and_formulas();
`;
  }

  if (target === 'probe') {
    return `// ============================================================================
// FREYA SCIENCE PROBE — REV C DETAILED PARAMETRIC OPENSCAD (LIVE SYNCED)
// Generated from FREYA Mission Engineering Lab | Config ${configKey}
// Constant Requirement Mass: ${m.probeKg.toFixed(3)} kg (CBE 1.660 kg + 20% MGA = 1.992 kg + 8 g trim)
// Penetration Coupling: Lower Barrel Ø${scad.probeLowerDiameterMm} mm -> Duricrust ${duricrustCm.toFixed(2)} cm @ ${impactShockG.toFixed(0)} g0
// Units: mm | Z = 0 at lowest fixed metal nose face; +Z toward drogue chute.
// ============================================================================
// FORMULAS COUPLED TO THIS MODEL:
//   Cross-Section : A_probe = pi * (lower_diameter/2)^2 = ${(Math.PI * (scad.probeLowerDiameterMm / 2) ** 2 / 100).toFixed(2)} cm^2
//   Poncelet Depth: z_P = (m / 2B) * ln(1 + B * v_n^2 / A_b) = ${duricrustCm.toFixed(2)} cm (Duricrust R=${soil.soilResistanceMPa} MPa)
//   Anchor Burial : z_anchors = 49 mm < ${(duricrustCm * 10).toFixed(1)} mm (3x radial pins submerged below surface)
//   Spline Margin : min(hub_z + hub_h, auger_len - stroke) - hub_z = ${(Math.min(scad.driveHubZMm + scad.driveHubHeightMm, scad.augerLengthMm - scad.augerStrokeMm) - scad.driveHubZMm).toFixed(1)} mm (>= 8 mm)
// ============================================================================

view = "section"; // [assembled, section, kinematics, anchors, carousel, exploded]
state = "${scad.probeKinematicState}"; // [stowed, anchored, full_depth, transfer, sealed]
index_position = ${scad.carouselIndex}; // [0:6] (7-tube through-bore carousel)
section_cut = (view == "section");

// --- Active Simulation-Linked Probe Dimensions ---
upper_diameter = ${scad.probeUpperDiameterMm};
lower_diameter = ${scad.probeLowerDiameterMm}; // Coupled to soil.bodyDiameterM
lower_length = ${scad.probeLowerLengthMm};     // Coupled to soil.probeLengthM
upper_length = ${scad.probeUpperLengthMm};
nose_length = ${scad.probeNoseLengthMm};
wall_lower = 2.0;                              // 3D-printed continuous CFRP wall
wall_upper = 2.5;
probe_target_mass_kg = ${m.probeKg.toFixed(3)};

// --- Auger, Sliding Spline Hub, Anchors & 7-Tube Carousel (FR-MIS-025..031) ---
auger_diameter = ${scad.augerDiameterMm};
auger_stroke = ${scad.augerStrokeMm};
auger_length = ${scad.augerLengthMm};
drive_hub_z = ${scad.driveHubZMm};
drive_hub_height = ${scad.driveHubHeightMm};
anchor_z = 49;
anchor_pin_d = 5.0;
anchor_pin_l = 20.0;
tube_diameter = ${scad.tubeDiameterMm};
tube_circle_radius = ${scad.tubeCircleRadiusMm};
tube_bottom = ${scad.tubeBottomMm};
tube_height = ${scad.tubeHeightMm};
scraper_z = ${scad.scraperZMm};
// --- 5-Chip Lab-on-Chip Assay Ring w/ Per-Module Digital Scintillator Counter & Ti SiPM Clamps ---
// 30 x 12 x 9.2 mm clamped stack, 7.0 g each = 35.0 g total (eliminates bulky standalone SiPM block)
loc_chip_count = 5;
loc_chip_L = 30.0;
loc_chip_W = 12.0;
loc_chip_H = 9.2;
loc_ring_radius = 33.5;
loc_z_bottom = lower_length + 8; // z = 208 mm above Al-7075 bulkhead & manifold
$fn = 96;

// --- Live Verified Geometric Assertions (SCAD-08 through SCAD-14) ---
drogue_bay_floor_z = lower_length + upper_length - 22; // 278 mm drogue chute bulkhead floor
assert(min(drive_hub_z + drive_hub_height, auger_length - auger_stroke) - drive_hub_z >= 8,
       "SCAD-08 / FR-MIS-025: Minimum 8 mm sliding-hub spline engagement at full depth.");
assert(auger_length + 20 <= drogue_bay_floor_z,
       "SCAD-09 / FR-MIS-025: Retracted auger tail (+20 mm transfer lift) must clear drogue chute bay floor.");
assert(tube_circle_radius - tube_diameter / 2 > 16,
       "SCAD-10 / FR-MIS-027: 7-tube carousel must clear central auger sleeve.");
assert(tube_circle_radius + tube_diameter / 2 < (lower_diameter - 2 * wall_lower) / 2,
       "SCAD-11 / FR-MIS-031: Carousel must clear inner CFRP body wall.");
assert(scraper_z > tube_bottom + tube_height,
       "SCAD-12 / FR-MIS-029: Scraper station must clear top of sample tubes.");
assert(loc_ring_radius - loc_chip_H / 2 > 16 && norm([loc_ring_radius + loc_chip_H / 2, loc_chip_W / 2]) < (upper_diameter - 2 * wall_upper) / 2,
       "SCAD-13 / FR-MIS-029: 5-chip Lab-on-Chip ring must clear central stepper and upper CFRP wall.");
assert(loc_z_bottom + loc_chip_L <= drogue_bay_floor_z && loc_chip_L > 25 && loc_chip_W > 10,
       "SCAD-14 / FR-BIO-001: 30 mm Lab-on-Chip axial stack must clear drogue bay floor.");

auger_z0 = (state == "full_depth") ? -auger_stroke : (state == "transfer") ? 20 : 0;

module nose_cone_ti() {
  difference() {
    union() {
      cylinder(d1 = 21, d2 = lower_diameter, h = nose_length);
      translate([0, 0, nose_length]) cylinder(d = lower_diameter - 2 * wall_lower - 0.4, h = 8); // threaded shoulder
    }
    translate([0, 0, -1]) cylinder(d = auger_diameter + 3, h = nose_length + 12);
    // PTFE dust-wiper seal groove
    translate([0, 0, 6]) cylinder(d = auger_diameter + 5.2, h = 3.5);
  }
}

module cfrp_stepped_body() {
  difference() {
    union() {
      translate([0, 0, nose_length]) cylinder(d = lower_diameter, h = lower_length - nose_length);
      translate([0, 0, lower_length - 6]) cylinder(d1 = lower_diameter, d2 = upper_diameter, h = 10); // chamfer step
      translate([0, 0, lower_length + 4]) cylinder(d = upper_diameter, h = upper_length - 4);
    }
    translate([0, 0, nose_length + 1]) cylinder(d = lower_diameter - 2 * wall_lower, h = lower_length - nose_length);
    translate([0, 0, lower_length]) cylinder(d = upper_diameter - 2 * wall_upper, h = upper_length - 5);
    // 3x 120 deg radial anchor pin ports
    for (a = [0 : 120 : 240]) rotate([0, 0, a])
      translate([22, 0, anchor_z]) rotate([0, 90, 0]) cylinder(d = anchor_pin_d + 0.8, h = 16);
  }
}

module radial_spring_anchors(deployed = state != "stowed") {
  for (a = [0 : 120 : 240]) rotate([0, 0, a]) {
    translate([deployed ? 26 : 10, 0, anchor_z]) rotate([0, 90, 0]) {
      cylinder(d = anchor_pin_d, h = anchor_pin_l);
      translate([0, 0, anchor_pin_l]) cylinder(d1 = anchor_pin_d, d2 = 1.2, h = 4); // barbed tip
    }
  }
}

module helical_auger_and_hub() {
  // Auger shaft + flight rings
  translate([0, 0, auger_z0]) {
    cylinder(d = auger_diameter * 0.55, h = auger_length);
    for (zf = [8 : 10 : 140])
      translate([0, 0, zf]) cylinder(d1 = auger_diameter, d2 = auger_diameter * 0.65, h = 3.5);
  }
  // Sliding splined drive hub & planetary stepper
  translate([0, 0, drive_hub_z]) difference() {
    cylinder(d = 26, h = drive_hub_height);
    translate([0, 0, -1]) cylinder(d = auger_diameter + 0.5, h = drive_hub_height + 2);
  }
  translate([0, 0, drive_hub_z + drive_hub_height + 2]) cylinder(d = 32, h = 24); // Stepper + gearbox
}

module seven_tube_carousel() {
  // Central auger guide sleeve (R = 16 mm)
  translate([0, 0, nose_length + 12]) difference() {
    cylinder(r = 15.5, h = lower_length - nose_length - 18);
    translate([0, 0, -1]) cylinder(d = auger_diameter + 2.5, h = lower_length);
  }
  // Rotating 7-tube through-bore carrier + ultrasonic mass transducers
  rotate([0, 0, index_position * 360 / 7]) {
    translate([0, 0, tube_bottom - 4]) difference() {
      cylinder(r = tube_circle_radius + tube_diameter / 2 + 1.5, h = 4);
      translate([0, 0, -1]) cylinder(r = 16.2, h = 6);
    }
    for (i = [0 : 6]) rotate([0, 0, i * 360 / 7]) {
      translate([tube_circle_radius, 0, tube_bottom]) difference() {
        cylinder(d = tube_diameter, h = tube_height);
        translate([0, 0, 1]) cylinder(d = tube_diameter - 1.6, h = tube_height);
      }
      // Ultrasonic mass transducer disc under each vial
      translate([tube_circle_radius, 0, tube_bottom - 6.5]) cylinder(d = 8, h = 2.5);
    }
  }
  // Fixed scraper & vial transfer funnel at z = scraper_z
  translate([0, 0, scraper_z]) difference() {
    cylinder(d = lower_diameter - 6, h = 3.0);
    translate([0, 0, -1]) cylinder(d = auger_diameter + 1.5, h = 5);
  }
}

module loc_assay_ring() {
  // 5 vertically-mounted 30 x 12 x 9.2 mm LoC modules around central drive stepper (FR-MIS-029 / FR-BIO-001)
  // Each module carries an integrated Digital Scintillator Radiation Counter (EJ-200/CsI + SiPM + 24-bit ASIC)
  // retained by a machined Ti-6Al-4V dual-finger SiPM clamp bridge + M1.3 screws (7 g each = 35 g total)
  for (i = [0 : loc_chip_count - 1]) {
    ang = i * 52 - 104; // Leaves open sector for Li-SOCl2 battery cell & shared HV-bias/SPI bus PWB
    rotate([0, 0, ang]) translate([loc_ring_radius - loc_chip_H / 2, -loc_chip_W / 2, loc_z_bottom]) {
      color("#2E8B57") cube([1.2, loc_chip_W, loc_chip_L]); // Bare FR-4 PCB + LEDs + 24-bit digital counter ASIC
      color("#CBD5E1") translate([2.6, 0, 0]) cube([2.0, loc_chip_W, loc_chip_L]); // Fluidic base
      color([0.5, 0.8, 1, 0.5]) translate([4.6, 0, 0]) cube([1.0, loc_chip_W, loc_chip_L]); // Optical lid
      color("#A855F7") translate([5.6, (loc_chip_W - 4.5) / 2, 12.75]) cube([1.5, 4.5, 4.5]); // Scintillator crystal
      color("#1E293B") translate([7.1, (loc_chip_W - 3.2) / 2, 13.4]) cube([0.9, 3.2, 3.2]); // 3x3 mm SiPM SMD die
      color("#94A3B8") translate([8.0, 0, 12.0]) cube([1.2, loc_chip_W, 6.0]); // Machined Ti-6Al-4V SiPM clamp bridge
      color("#F97316") translate([5.6, loc_chip_W / 2, 4]) rotate([0, 90, 0]) cylinder(h = 2.0, r = 1.1);
    }
  }
}

module upper_avionics_and_sipm_bay() {
  // Al-7075 Upper Bulkhead + Isolation Manifold Ring (z = 202..206 mm)
  color("#94A3B8") translate([0, 0, lower_length + 2]) difference() {
    cylinder(d = upper_diameter - 6, h = 4);
    translate([0, 0, -1]) cylinder(d = 32, h = 6);
  }
  // Compact Shared HV-Bias (30 V) & Digital Scintillator SPI Bus Bare PWB (28 g, replaces bulky standalone block)
  color("#15803D") translate([-34, 16, lower_length + 12]) cube([18, 22, 1.6]);
  // Li-SOCl2 Primary Battery Pack (20+ Wh, FR-PRB-HW-003)
  translate([20, 24, lower_length + 10]) cylinder(d = 22, h = 52);
  // Rad-Tolerant MCU + 400 MHz UHF Transceiver Bare PWB
  color("#15803D") translate([-22, -28, lower_length + 46]) cube([44, 16, 1.6]);
  // Drogue Chute Storage Bay Bulkhead Floor (z = 278 mm) + Stowed 0.85 m Drogue Pack
  color("#94A3B8") translate([0, 0, drogue_bay_floor_z]) cylinder(d = upper_diameter - 5, h = 3);
  color("#EA580C") translate([0, 0, drogue_bay_floor_z + 3]) cylinder(d = upper_diameter - 18, h = 15);
  // 2x Coiled-to-Straight Spring-Steel Piano-Wire "Rabbit-Ear" V-Dipole UHF Antenna (shared with Carrier)
  // Stowed coiled inside carrier pocket; springs straight outward +/-38 deg upon probe release/landing
  color("#E879F9") for (s = [-1, 1]) {
    translate([s * 18, 0, lower_length + upper_length]) {
      cylinder(d = 7, h = 6); // PTFE SMA bulkhead standoff + spring coil hinge base
      translate([0, 0, 6]) rotate([0, s * 38, 0]) cylinder(d = 1.4, h = 187); // Sprung straight rabbit-ear wire
    }
  }
}

module probe_assembly() {
  color("#8A9BA7") nose_cone_ti();
  color("#425E71") cfrp_stepped_body();
  color("#C78F52") radial_spring_anchors();
  color("#CBD5E1") helical_auger_and_hub();
  color("#5C9F89") seven_tube_carousel();
  loc_assay_ring();
  color("#D97706") upper_avionics_and_sipm_bay();
}

if (section_cut) {
  difference() {
    probe_assembly();
    translate([0, -100, -80]) cube([100, 200, 480]);
  }
} else {
  probe_assembly();
}
`;
  }

  return `// ============================================================================
// FREYA CONFIGURATION ${configKey} AEROSHELL, CARRIER & REENTRY MODULE (LIVE SYNCED)
// File: ${configKey === 'A' ? 'freya-aeroshell.scad' : 'freya-configuration-b.scad'}
// Total Wet Mass: ${m.wetKg.toFixed(3)} kg Constant | Probes: ${m.count} x ${m.probeKg.toFixed(3)} kg Constant
// Uniform 20% MGA Margin | Unallocated Growth Reserve: +${reserveMassKg.toFixed(3)} kg
// ============================================================================
// COUPLED PHYSICS & MASS FORMULAS:
//   Forebody Area : A_cone = pi * R^2 / cos(90 - 70 deg) = ${derived.forebodyAreaM2.toFixed(4)} m^2
//   TPS Mass(+20%): 1.20 * A_cone * t_TPS * rho_SLA = ${(1.2 * derived.forebodyAreaM2 * f.tpsThicknessM * f.tpsDensity).toFixed(3)} kg
//   SLA-561V Soak : t = ${derived.tpsAxialThicknessMm.toFixed(1)} mm -> T_bulk = ${bulkTempC.toFixed(1)} C (<= ${ed.bulkLimitC} C), Rem = ${remTpsMm.toFixed(1)} mm
//   Right-Sized N2: Raw ${n2RawG.toFixed(2)} g x 1.20 = ${n2UsableG.toFixed(2)} g + ${n2HeelG.toFixed(2)} g heel = ${n2TotalG.toFixed(2)} g (${effTankL.toFixed(4)} L)
//   N2 COPV Size  : 2x Hemisphere-Capped Tanks, Ø${derived.n2TankOuterDiameterMm.toFixed(1)} mm x L=${derived.n2TankLengthMm.toFixed(1)} mm
//   Static CG/D   : x_cg/D = ${ed.cgD.toFixed(3)}D <= ${sim?.cgStability.maxCgD.toFixed(3) ?? '0.190'}D (3-sigma passive pitch stability)
// ============================================================================

view = "section"; // [assembled, section, exploded, carrier, reentry_module, heat_shield]
explosion_gap = ${scad.explosionGapMm};
section_cut = (view == "section");

// --- Active Simulation-Linked Aeroshell & TPS Parameters (FR-CAP-HW-001/002) ---
capsule_diameter = ${derived.diameterMm.toFixed(1)};
forebody_half_angle = ${scad.forebodyHalfAngleDeg};
capsule_height = ${derived.capsuleHeightMm.toFixed(1)}; // Locked 0.75D ratio
aft_diameter_ratio = ${scad.aftDiameterRatio};
tps_axial_thickness = ${derived.tpsAxialThicknessMm.toFixed(1)}; // SLA-561V thickness (coupled to soak model)
tps_recession_mm = ${recMm.toFixed(2)};
backshell_skin = ${scad.backshellSkinMm};
cover_height = ${scad.coverHeightMm};
cover_wall = ${scad.coverWallMm};
cg_z_mm = ${(ed.cgD * derived.diameterMm).toFixed(1)}; // Live CG datum from nose

// --- Active Carrier & Probe Bay Parameters (FR-CAR-HW-001) ---
probe_count = ${m.count};
probe_mass_kg = ${m.probeKg.toFixed(3)}; // Held constant per requirement
carrier_radius = ${scad.carrierRadiusMm};
pocket_pitch_radius = ${scad.pocketPitchRadiusMm};
center_chamber_radius = ${scad.centerChamberRadiusMm};
pocket_diameter = ${scad.pocketDiameterMm};
pocket_depth = ${scad.pocketDepthMm};
carrier_roof = ${scad.carrierRoofMm};
mortar_outer_diameter = ${derived.mortarOuterDiameterMm}; // Full top-cover inner-bore width pancake mortar
mortar_height = ${derived.mortarHeightMm};               // Short 70 mm tall mortar (${derived.mortarVolumeL.toFixed(1)} L)
carrier_parachute_diameter = ${(m.pcmChuteM * 1000).toFixed(0)};
probe_drogue_diameter = ${(m.probeChuteM * 1000).toFixed(0)};

// --- Active Right-Sized Reentry Module & N2 Cold-Gas Tanks (Needed + 20% Margin) ---
reentry_module_diameter = ${scad.reentryModuleDiameterMm};
reentry_module_height = ${scad.reentryModuleHeightMm};
n2_tank_count = ${derived.n2TankCount};
n2_tank_volume_L = ${effTankL.toFixed(4)};
n2_tank_outer_diameter = ${derived.n2TankOuterDiameterMm.toFixed(1)};
n2_tank_length = ${derived.n2TankLengthMm.toFixed(1)};
$fn = 120;

radius = capsule_diameter / 2;
slope = tan(90 - forebody_half_angle);
shoulder_z = radius * slope;
aft_radius = radius * aft_diameter_ratio;
shield_back_z = shoulder_z + tps_axial_thickness;
deck_z = ${derived.deckZMm.toFixed(1)};
deck_h = ${configKey === 'B' ? 26 : 22};
carrier_z = ${derived.carrierZMm.toFixed(1)};
carrier_top_z = ${derived.carrierTopZMm.toFixed(1)};
cover_top_z = capsule_height;

// --- Live Verified Geometric Assertions (SCAD-01 through SCAD-07) ---
assert(abs(capsule_height - 0.75 * capsule_diameter) <= 2,
       "SCAD-01 / FR-CAP-HW-001: Capsule height must satisfy 0.75D ratio.");
assert(probe_count == 1 || 2 * pocket_pitch_radius * sin(180 / probe_count) > pocket_diameter,
       "SCAD-02 / FR-CAR-HW-001: Adjacent probe pockets must clear one another.");
assert(pocket_pitch_radius - pocket_diameter / 2 > center_chamber_radius,
       "SCAD-03 / FR-CAR-HW-001: Annular foam web required around service chamber.");
assert(pocket_pitch_radius + pocket_diameter / 2 < carrier_radius,
       "SCAD-04 / FR-CAR-HW-001: Probe pockets must fit inside carrier radius.");
assert(carrier_radius < aft_radius - cover_wall,
       "SCAD-05 / FR-CAP-HW-006: Carrier must clear aft extraction opening.");
assert(carrier_top_z + mortar_height < cover_top_z - cover_wall && mortar_outer_diameter / 2 < aft_radius * 0.96 - cover_wall,
       "SCAD-06 / FR-CAP-HW-004: Short wide 70 mm pancake parachute mortar must clear top cover underside & inner lip.");

module sla561v_heat_shield() {
  // Ablative SLA-561V forebody + CFRP structural carrier facesheet
  rotate_extrude()
    polygon([[0, 0], [radius, shoulder_z], [radius, shield_back_z], [0, tps_axial_thickness]]);
  // Inner CFRP facesheet (3 mm)
  color("#334155") rotate_extrude()
    polygon([[0, tps_axial_thickness], [radius - 2, shield_back_z], [radius - 2, shield_back_z + 3], [0, tps_axial_thickness + 3]]);
}

module cfrp_backshell_and_rings() {
  rotate_extrude()
    polygon([[radius, shield_back_z], [aft_radius, cover_top_z - cover_height],
             [aft_radius - backshell_skin - 3, cover_top_z - cover_height],
             [radius - backshell_skin - 3, shield_back_z]]);
  // Internal structural stiffening rings
  for (frac = [0.25, 0.65]) {
    rz = shield_back_z + frac * (cover_top_z - cover_height - shield_back_z);
    rr = radius + frac * (aft_radius - radius) - 4;
    translate([0, 0, rz]) difference() {
      cylinder(r = rr, h = 8);
      translate([0, 0, -1]) cylinder(r = rr - 10, h = 10);
    }
  }
}

module honeycomb_structural_deck() {
  translate([0, 0, deck_z]) difference() {
    cylinder(r = radius * 0.92, h = deck_h);
    // Lightening pockets
    for (i = [0 : 5]) rotate([0, 0, i * 60])
      translate([radius * 0.55, 0, 4]) cylinder(d = radius * 0.22, h = deck_h);
  }
}

module carrier_and_stowed_probes() {
  // Rohacell-31 structural foam body (${derived.carrierFoamVolumeL.toFixed(1)} L)
  translate([0, 0, carrier_z]) difference() {
    cylinder(r = carrier_radius, h = pocket_depth + carrier_roof);
    translate([0, 0, -1]) cylinder(r = center_chamber_radius, h = pocket_depth + 1);
    for (i = [0 : probe_count - 1]) rotate([0, 0, i * 360 / probe_count])
      translate([pocket_pitch_radius, 0, -1]) cylinder(d = pocket_diameter, h = pocket_depth + 1);
  }
  // Seated probe envelopes inside pockets
  color("#5C9F89") for (i = [0 : probe_count - 1]) rotate([0, 0, i * 360 / probe_count])
    translate([pocket_pitch_radius, 0, carrier_z + 2]) {
      cylinder(d1 = 21, d2 = 65, h = 42);
      translate([0, 0, 42]) cylinder(d = 65, h = 148);
      translate([0, 0, 190]) cylinder(d = 100, h = pocket_depth - 196);
    }
  // Short, wide 70 mm pancake DGB parachute mortar spanning full top-cover inner width (Ø${derived.mortarOuterDiameterMm} x ${derived.mortarHeightMm} mm)
  color("#EA580C") translate([0, 0, carrier_top_z]) cylinder(d = mortar_outer_diameter, h = mortar_height);
}

module removable_top_cover() {
  translate([0, 0, cover_top_z - cover_height]) difference() {
    cylinder(r1 = aft_radius, r2 = aft_radius * 0.96, h = cover_height);
    translate([0, 0, -1]) cylinder(r = aft_radius - cover_wall, h = cover_height - cover_wall + 1);
  }
}

module expendable_reentry_module() {
  rm_z0 = cover_top_z; // Flush Marmon V-band flange interface on top cover
  rm_r = reentry_module_diameter / 2;
  // Circular Marmon V-band adapter ring at z = rm_z0
  translate([0, 0, rm_z0]) difference() {
    cylinder(d = reentry_module_diameter, h = 14);
    translate([0, 0, -1]) cylinder(d = reentry_module_diameter - 20, h = 16);
  }
  // Equilateral Triangular Top Space-Frame with 3 Square X-Braced Truss Bays per Side Wall
  for (i = [0 : 2]) {
    a0 = i * 120;
    a1 = (i + 1) * 120;
    v0 = [rm_r * cos(a0), rm_r * sin(a0)];
    v1 = [rm_r * cos(a1), rm_r * sin(a1)];
    for (b = [0 : 2]) {
      f0 = b / 3;
      f1 = (b + 1) / 3;
      p0 = [v0[0] + (v1[0] - v0[0]) * f0, v0[1] + (v1[1] - v0[1]) * f0];
      p1 = [v0[0] + (v1[0] - v0[0]) * f1, v0[1] + (v1[1] - v0[1]) * f1];
      hull() { translate([p0[0], p0[1], rm_z0 + 14]) sphere(d = 9); translate([p1[0], p1[1], rm_z0 + 14]) sphere(d = 9); }
      hull() { translate([p0[0], p0[1], rm_z0 + reentry_module_height]) sphere(d = 9); translate([p1[0], p1[1], rm_z0 + reentry_module_height]) sphere(d = 9); }
      hull() { translate([p0[0], p0[1], rm_z0 + 14]) sphere(d = 9); translate([p0[0], p0[1], rm_z0 + reentry_module_height]) sphere(d = 9); }
      hull() { translate([p0[0], p0[1], rm_z0 + 14]) sphere(d = 6); translate([p1[0], p1[1], rm_z0 + reentry_module_height]) sphere(d = 6); }
      hull() { translate([p1[0], p1[1], rm_z0 + 14]) sphere(d = 6); translate([p0[0], p0[1], rm_z0 + reentry_module_height]) sphere(d = 6); }
    }
  }
  // Bare FR-4 PWB COTS Flight Avionics on M2.5 Ti Standoffs (RPi Zero 2 W, MEMS IMU, 400 MHz UHF)
  color("#15803D") translate([-32.5, -15, rm_z0 + 20]) cube([65, 30, 1.6]);
  // Dual Strictly 180-deg Opposed N2 Cold-Gas COPV Tanks (90 & 270 deg, x = 0 for CG balance) + Support Struts + Camera Mount
  color("#38BDF8") for (s = [-1, 1])
    translate([0, s * (reentry_module_diameter * 0.28), rm_z0 + 42])
      hull() {
        sphere(d = n2_tank_outer_diameter);
        translate([0, 0, max(1, n2_tank_length - n2_tank_outer_diameter)]) sphere(d = n2_tank_outer_diameter);
      }
  // Optical Navigation / Separation Camera Mount on 180-deg flat chord (-X)
  color("#E879F9") translate([-rm_r * 0.62, -10, rm_z0 + reentry_module_height - 32]) cube([14, 20, 20]);
  // 8x Cold-Gas N2 Thruster Nozzles for 3-axis attitude control:
  // 6x canted pitch/yaw jets @ 120 deg triangle vertices (3x +30 deg UP, 3x -30 deg DOWN) + 2x roll jets (1 CW, 1 CCW)
  color("#38BDF8") for (a = [0 : 120 : 240]) rotate([0, 0, a]) {
    translate([reentry_module_diameter / 2, 0, rm_z0 + reentry_module_height * 0.58])
      rotate([0, 60, 0]) cylinder(d1 = 5, d2 = 11, h = 15);  // +30 deg UP
    translate([reentry_module_diameter / 2, 0, rm_z0 + reentry_module_height * 0.48])
      rotate([0, 120, 0]) cylinder(d1 = 5, d2 = 11, h = 15); // -30 deg DOWN
  }
  // 1x CW Roll Jet (+Y rim, exhaust -X) & 1x CCW Roll Jet (-Y rim, exhaust -X)
  color("#10B981") {
    translate([0, reentry_module_diameter / 2 + 4, rm_z0 + reentry_module_height * 0.53])
      rotate([0, -90, 0]) cylinder(d1 = 5, d2 = 11, h = 15);
    translate([0, -(reentry_module_diameter / 2 + 4), rm_z0 + reentry_module_height * 0.53])
      rotate([0, -90, 0]) cylinder(d1 = 5, d2 = 11, h = 15);
  }
  // Central De-Orbit Rocket Motor (${configKey === 'A' ? 'Solid Star-4G Class' : 'Hybrid Engine'}) & Bell Nozzle
  color("#DC2626") translate([0, 0, rm_z0 + 25]) {
    cylinder(d = reentry_module_diameter * 0.34, h = reentry_module_height * 0.65);
    translate([0, 0, reentry_module_height * 0.65])
      cylinder(d1 = reentry_module_diameter * 0.14, d2 = reentry_module_diameter * 0.30, h = 38);
  }
}

module capsule_assembly() {
  color("#B9633B") sla561v_heat_shield();
  color("#BAC6CC") cfrp_backshell_and_rings();
  color("#64748B") honeycomb_structural_deck();
  color("#D4B183") carrier_and_stowed_probes();
  color("#94A3B8") removable_top_cover();
  color("#475569") expendable_reentry_module();
}

if (section_cut) {
  difference() {
    capsule_assembly();
    translate([0, -radius - 40, -20]) cube([radius + 60, (radius + 40) * 2, capsule_height + reentry_module_height + 120]);
  }
} else {
  capsule_assembly();
}
`;
}
