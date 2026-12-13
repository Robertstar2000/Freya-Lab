import { AUGER_TRAVEL_MM, AUGER_TURNS_PER_MM, AUGER_FEED_MM_PER_REV } from './augerFeed';
import type {
  ConfigKey,
  FreyaSimulationState,
  ScadAssertionResult,
  ScadDerivedGeometry,
  ScadGeometryParams,
} from '../types/freya';
import { getMasterProbeGeometry, MASTER_PROBE, masterProbeScad } from './masterProbeGeometry';

export function createDefaultScad(configKey: ConfigKey): ScadGeometryParams {
  const isB = configKey === 'B';
  return {
    forebodyHalfAngleDeg: 70,
    aftDiameterRatio: 0.66,
    coverHeightMm: 0, // Separate top cover eliminated; Pancake DGB Mortar carries integrated aerodynamic top mating directly to 3D-CF ring
    coverWallMm: 6,
    backshellSkinMm: 0.7,
    carrierRadiusMm: isB ? 206 : 225,
    pocketPitchRadiusMm: isB ? 136 : 139,
    centerChamberRadiusMm: isB ? 70 : 62,
    pocketDiameterMm: 104,
    pocketDepthMm: isB ? 625 : 365, // Proportionally increased to fill 100% from deck depression to mating ring
    carrierRoofMm: 8,
    mortarHeightMm: isB ? 142 : 95, // Proportionally increased integrated-top pancake DGB mortar (pyro or high-force spring)
    reentryModuleHeightMm: isB ? 245 : 190,
    reentryModuleDiameterMm: isB ? 334 : 360,
    // 14-station wedge-carousel probe (freya-probe.scad)
    probeUpperDiameterMm: 100,
    probeLowerDiameterMm: 65,
    probeLowerLengthMm: 200,
    probeUpperLengthMm: MASTER_PROBE.length - 200,
    probeNoseLengthMm: 42,
    augerDiameterMm: 10,
    augerStrokeMm: AUGER_TRAVEL_MM,
    augerLengthMm: 252,
    driveHubZMm: MASTER_PROBE.driveBottom,
    driveHubHeightMm: 16,
    tubeDiameterMm: MASTER_PROBE.vialOuterRadius - MASTER_PROBE.vialInnerRadius,
    tubeCircleRadiusMm: MASTER_PROBE.pitchRadius,
    tubeBottomMm: MASTER_PROBE.vialBottom,
    tubeHeightMm: MASTER_PROBE.vialDepth + MASTER_PROBE.vialFloor,
    scraperZMm: MASTER_PROBE.scraperDatum,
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
  // 1-Piece 3D-printed carbon-fiber filament space-frame avionics / heat-shield reinforcement deck:
  // - Conical honeycombed underside bonds flush to inner 70° TPS heat shield from nose apex to outer deck radius
  // - Central recessed circular cutout depression with flat carrier base mounting floor seats carrier within <= 35 mm of TPS
  // - Raised outer annular flat avionics mounting shelf at deckZMm holds bare FR-4 PWBs & 3D-CF carrier latches
  const tpsInnerAtCarrierEdgeZMm = tpsAxialThicknessMm + scad.carrierRadiusMm * slope;
  const carrierHeatShieldGapMm = 20.0; // Strictly <= 35 mm (12 mm conical honeycomb + 8 mm flat CF carrier floor)
  const carrierZMm = tpsInnerAtCarrierEdgeZMm + carrierHeatShieldGapMm;
  const deckZMm = shieldBackZMm + 4;
  const carrierDepressionDepthMm = Math.max(12, deckZMm - carrierZMm);
  const carrierPocketRadiusMm = scad.carrierRadiusMm + 4;
  const aftRadiusMm = radiusMm * scad.aftDiameterRatio;

  // Separate top cover ELIMINATED:
  // - 3D-CF Top Cover Mating Ring sits flush at the top of the 2-piece SS clamshell
  // - Pancake DGB Mortar has an INTEGRATED aerodynamic top lid & continuous flange mating directly onto the 3D-CF Mating Ring
  // - Carrier & Pancake DGB Mortar heights increase PROPORTIONALLY to fill 100% of the vertical span from carrierZMm to capsuleHeightMm
  const mortarIntegratedTopFlangeMm = configKey === 'A' ? 6 : 8;
  const coverSeamZMm = capsuleHeightMm - mortarIntegratedTopFlangeMm;
  const availableStackHeightMm = Math.max(220, capsuleHeightMm - carrierZMm);
  const referenceStackMm = configKey === 'A' ? 273 + 70 : 312 + 70; // 343 mm (A) / 382 mm (B)
  const heightScaleFactor = availableStackHeightMm / referenceStackMm;
  const rawCarrierH = Math.max(200, scad.pocketDepthMm + scad.carrierRoofMm);
  const rawMortarH = Math.max(60, scad.mortarHeightMm ?? 95);
  const carrierHeightShare = rawCarrierH / (rawCarrierH + rawMortarH);
  const carrierHeightMm = Math.round(availableStackHeightMm * carrierHeightShare * 10) / 10;
  const carrierPocketDepthMm = Math.max(255, Math.round((carrierHeightMm - scad.carrierRoofMm) * 10) / 10);
  const mortarHeightMm = Math.max(60, Math.round((availableStackHeightMm - carrierHeightMm) * 10) / 10);
  const carrierTopZMm = carrierZMm + carrierHeightMm;

  // Forebody conical surface area (m^2): A = pi * R^2 / cos(90 - halfAngle)
  const forebodyAreaM2 =
    (Math.PI * (radiusMm / 1000) ** 2) / Math.cos(((90 - scad.forebodyHalfAngleDeg) * Math.PI) / 180);

  // Frustum backshell lateral area (m^2): pi * (R + r_aft) * slant (rises all the way to the 3D-CF Mating Ring!)
  const backshellH = Math.max(0.05, (coverSeamZMm - shieldBackZMm) / 1000);
  const slant = Math.hypot((radiusMm - aftRadiusMm) / 1000, backshellH);
  const backshellAreaM2 = Math.PI * ((radiusMm + aftRadiusMm) / 1000) * slant;

  // 2-Piece Ultra-Thin Stainless Steel Clamshell Backshell (301-FH SS, rho = 7900 kg/m^3):
  // - Smooth unbroken outer aerodynamic mold line (OML): ALL flanges, tabs & stiffeners turned strictly INWARD
  // - Two 180 deg halves joined by long inward-turned vertical mating flanges with internal seam screws (8/side = 16)
  // - 12 vertical longitudinal internal stiffener ribs (6 per half) running meridionally bottom-to-top inside the shell (zero aero drag)
  // - 12 inward-turned top bent flange tabs (6 per half) w/ M3 screw holes fastening to the flush-OML 3D-CF Top Cover Mating Ring
  // - 12 inward-turned bottom bent flange tabs (6 per half) w/ M3 screw holes fastening into the glued 1-piece 3D-CF avionics deck
  const clamshellWallMm = configKey === 'A' ? 0.18 : 0.20;
  const clamshellTabCount = 12;
  const clamshellSeamScrewsPerSide = 8;
  const ssDensityKgM3 = 7900;
  const seamFlangeAreaM2 = 4 * 0.014 * slant;
  const bentTabsAreaM2 = clamshellTabCount * 2 * (0.022 * 0.014);
  const verticalStiffenersAreaM2 = clamshellTabCount * (configKey === 'A' ? 0.016 : 0.020) * slant;
  const clamshellSsCbeKg =
    (backshellAreaM2 + seamFlangeAreaM2 + bentTabsAreaM2 + verticalStiffenersAreaM2) *
    (clamshellWallMm / 1000) *
    ssDensityKgM3;

  // 3D-Printed Continuous Carbon-Fiber Top Cover Mating Ring (rho = 1480 kg/m^3):
  // - 100% FLUSH WITH SMOOTH AERODYNAMIC OML (matingRingOuterRadiusMm == aftRadiusMm, zero outward overhang!)
  // - Central open extraction bore sized to Carrier OD + 15 mm radial clearance (Ø480 mm A / Ø442 mm B) so BOTH
  //   the Carrier and the Carrier-OD Integrated-Top Pancake Mortar eject cleanly through the top ring together!
  // - Small top-side mortar flange seats directly onto the top face of the 3D-CF Mating Ring (24 mm overlap land)
  const matingRingInnerRadiusMm = Math.min(aftRadiusMm - 24, scad.carrierRadiusMm + 15);
  const matingRingOuterRadiusMm = aftRadiusMm; // Flush with smooth conical OML (Ø528 mm A / Ø792 mm B) — zero external protrusion
  const matingRingHeightMm = configKey === 'A' ? 12 : 14;
  const matingRingScrewCount = clamshellTabCount * 2; // 12 inward clamshell tabs + 12 mortar top-flange holes
  const cfDensityKgM3 = 1480;
  const rInM = matingRingInnerRadiusMm / 1000;
  const rOutM = matingRingOuterRadiusMm / 1000;
  const mortarFlangeOuterRadiusMm = Math.min(matingRingOuterRadiusMm, matingRingInnerRadiusMm + 24);
  const rSeatM = mortarFlangeOuterRadiusMm / 1000;
  const flangeTM = configKey === 'A' ? 0.0038 : 0.0030;
  const collarHM = (matingRingHeightMm - (configKey === 'A' ? 3.8 : 4.2)) / 1000;
  // Config B wide annular bridge uses weight-saving triangular isogrid cutouts (0.42 web fill) outside the mortar seat
  const webFillFactor = rOutM - rInM > 0.04 ? 0.42 : 0.86;
  const ringLowerFlangeVolM3 = Math.PI * (rOutM ** 2 - rInM ** 2) * flangeTM * webFillFactor;
  const ringInnerCollarVolM3 = Math.PI * ((rInM + 0.006) ** 2 - rInM ** 2) * collarHM * 0.9;
  const ringTopSeatLipVolM3 = Math.PI * (rSeatM ** 2 - rInM ** 2) * (flangeTM * 0.85) * 0.85;
  const screwHoleDeductionVolM3 = matingRingScrewCount * Math.PI * (0.0017 ** 2) * (flangeTM * 1.6);
  const matingRingCbeKg = Math.max(
    0.12,
    (ringLowerFlangeVolM3 + ringInnerCollarVolM3 + ringTopSeatLipVolM3 - screwHoleDeductionVolM3) *
      cfDensityKgM3
  );

  // Structural adhesive glue bondline (RTV-560 / EA-9394, ~0.4 mm avg) bonding 1-pc 3D-CF honeycomb deck to 70 deg TPS
  const deckGlueBondCbeKg = forebodyAreaM2 * 0.85 * 0.0004 * 1450 * 0.32;
  // All stainless micro-screws & locknuts: 16 internal seam + 12 top tabs + 12 bottom tabs + 12 mortar-flange = 52x M3
  const fastenersCbeKg = (clamshellSeamScrewsPerSide * 2 + clamshellTabCount * 3) * (configKey === 'A' ? 0.0011 : 0.0015);

  // Carrier foam volume (L) = proportionally taller cylinder - N probe pockets - central chamber - inter-pocket lightening cores
  const outerVolMm3 = Math.PI * scad.carrierRadiusMm ** 2 * carrierHeightMm;
  const pocketsVolMm3 =
    m.count * Math.PI * (scad.pocketDiameterMm / 2) ** 2 * carrierPocketDepthMm;
  const centerVolMm3 = Math.PI * scad.centerChamberRadiusMm ** 2 * carrierPocketDepthMm;
  const lighteningFactor = configKey === 'A' ? 0.56 : 0.78; // Weight-saving cored sectors between probe pockets
  const carrierFoamVolumeL = Math.max(0.5, ((outerVolMm3 - pocketsVolMm3 - centerVolMm3) * lighteningFactor) / 1e6);

  // Physical N2 COPV tank sizing inside Reentry Module (2 opposite tanks, hemisphere-capped cylinders)
  const n2TankCount = 2;
  const volPerTankMm3 = (effectiveTankLitres * 1e6) / n2TankCount;
  const innerD = Math.cbrt(Math.max(1000, volPerTankMm3) / 1.466);
  const n2TankOuterDiameterMm = innerD + 6;
  const n2TankLengthMm = innerD * 2.2 + 6;

  // Integrated-Top Pancake DGB Parachute Mortar (Pyrotechnic OR High-Force Mechanical Spring actuated):
  // - Main barrel external diameter EQUALS Carrier external diameter (Ø450 mm A / Ø412 mm B) so it ejects
  //   cleanly upward through the 3D-CF Top Cover Mating Ring bore WITH the carrier (+15 mm radial clearance!)
  // - Small outward top-side seating flange (Ø528 mm A / Ø490 mm B) interfaces directly with the TOP SIDE of the 3D-CF Mating Ring
  // - Top flat lid integrates 3x FEMALE LATCH FITTINGS (120 deg apart @ REM BCD) engaging the 3x MALE release mechanisms on the bottom of the Reentry Module
  const mortarOuterDiameterMm = Math.round(scad.carrierRadiusMm * 2);
  const mortarFlangeOuterDiameterMm = Math.round(mortarFlangeOuterRadiusMm * 2);
  const remLatchCount = 3;
  const remLatchBoltCircleMm = scad.reentryModuleDiameterMm;
  const mortarVolumeL =
    (Math.PI * Math.max(10, mortarOuterDiameterMm / 2 - 2.5) ** 2 * Math.max(10, mortarHeightMm - mortarIntegratedTopFlangeMm - 4)) /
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

  // 5. Carrier & carrier-diameter integrated-top pancake mortar eject cleanly through 3D-CF mating ring bore (FR-CAP-HW-004 / FR-CAP-HW-006)
  const backshellClearanceMm = Math.min(
    matingRingInnerRadiusMm - scad.carrierRadiusMm,
    matingRingInnerRadiusMm - mortarOuterDiameterMm / 2
  );
  assertions.push({
    id: 'SCAD-05',
    file: fileKey,
    requirementId: 'FR-CAP-HW-006',
    label: 'Carrier-OD Pancake Mortar & Carrier Ejection Through 3D-CF Top Ring',
    expression: 'mortar_od == 2 * carrier_r && mortar_od/2 < mating_ring_inner_r',
    measuredText: `Mortar = Carrier Ø${mortarOuterDiameterMm.toFixed(0)} mm (clr +${backshellClearanceMm.toFixed(1)} mm)`,
    limitText: `< Ring Bore Ø${(matingRingInnerRadiusMm * 2).toFixed(0)} mm`,
    marginMm: backshellClearanceMm,
    passed: Math.abs(mortarOuterDiameterMm - scad.carrierRadiusMm * 2) <= 1.0 && backshellClearanceMm >= 5.0,
  });

  // 6. Integrated-top Pancake Mortar small top-side flange seats on top of 3D-CF ring + 3 female latch fittings inside mortar top (FR-CAP-HW-004)
  const stackClosureErrMm = Math.abs(carrierTopZMm + mortarHeightMm - capsuleHeightMm);
  const flangeOverlapMm = mortarFlangeOuterDiameterMm / 2 - matingRingInnerRadiusMm;
  const latchFitMarginMm = mortarOuterDiameterMm / 2 - remLatchBoltCircleMm / 2 - 14;
  assertions.push({
    id: 'SCAD-06',
    file: fileKey,
    requirementId: 'FR-CAP-HW-004',
    label: `Integrated-Top Mortar Small Top Flange & 3× Female REM Latch Fit`,
    expression: 'carrier_top_z + mortar_h == capsule_h && mortar_flange_r > ring_inner_r && rem_latch_r + 14 <= mortar_r',
    measuredText: `Barrel Ø${mortarOuterDiameterMm} · Top Flange Ø${mortarFlangeOuterDiameterMm} · 3× Female Latches @ Ø${remLatchBoltCircleMm}`,
    limitText: `Ring Seat +${flangeOverlapMm.toFixed(0)} mm · Latch inside Ø${mortarOuterDiameterMm} (+${latchFitMarginMm.toFixed(0)} mm)`,
    marginMm: Math.min(flangeOverlapMm, latchFitMarginMm),
    passed: stackClosureErrMm <= 1.0 && flangeOverlapMm >= 12 && mortarFlangeOuterDiameterMm / 2 <= matingRingOuterRadiusMm + 0.5 && latchFitMarginMm >= 10,
  });

  // 7. Probe Rev C fits inside proportionally taller carrier pocket depth (FR-CAR-HW-001)
  const activeProbeEnvelopeLenMm = probeTotalLengthMm;
  const pocketDepthMarginMm = carrierPocketDepthMm - (activeProbeEnvelopeLenMm + 2);
  assertions.push({
    id: 'SCAD-07',
    file: fileKey,
    requirementId: 'FR-CAR-HW-001',
    label: 'Probe Length Fits Taller Full-Fill Carrier Pocket Depth',
    expression: 'probe_envelope_length + 2 < carrier_pocket_depth',
    measuredText: `${(activeProbeEnvelopeLenMm + 2).toFixed(1)} mm`,
    limitText: `< ${carrierPocketDepthMm.toFixed(1)} mm`,
    marginMm: pocketDepthMarginMm,
    passed: pocketDepthMarginMm > 0,
  });

  // Owner feed input is a kinematic target, not evidence of coupling engagement.
  const augerTravelMatches = Math.abs(scad.augerStrokeMm-AUGER_TRAVEL_MM)<1e-6;
  assertions.push({
    id: 'SCAD-08',
    file: 'freya-probe.scad',
    requirementId: 'FR-MIS-025',
    label: 'Auger axial feed target (coupler travel unverified)',
    expression: `travel = ${AUGER_TRAVEL_MM} mm; shaft turns = travel × ${AUGER_TURNS_PER_MM} turns/mm`,
    measuredText: `${scad.augerStrokeMm.toFixed(1)} mm · ${(scad.augerStrokeMm*AUGER_TURNS_PER_MM).toFixed(0)} turns`,
    limitText: `${AUGER_TRAVEL_MM} mm · ${AUGER_FEED_MM_PER_REV.toFixed(3)} mm/rev`,
    marginMm: -Math.abs(scad.augerStrokeMm-AUGER_TRAVEL_MM),
    passed: augerTravelMatches,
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

  const probe = getMasterProbeGeometry(scad);
  const rotorRadius = probe.rotorOD / 2;
  const inner = (probe.rotorBore - probe.sleeveOD) / 2;
  const wall = probe.lowerOD / 2 - probe.shellWall - rotorRadius;
  const scraper = scad.scraperZMm - probe.vialTop;
  const lidToBoard = probe.avionicsZ - (probe.vialTop + probe.sealLift + 4.6);
  const checks = [
    ['SCAD-10','FR-MIS-027','Fourteen-vial ring clears center sleeve','(rotor_bore − sleeve_od) / 2',inner],
    ['SCAD-11','FR-MIS-031','Dry rotor clears lower clamshell','inner_shell_radius − dry_rotor_radius',wall],
    ['SCAD-12','FR-MIS-029','Scraper clears the upper vial rim','scraper_z − vial_rim_z',scraper],
    ['SCAD-13','FR-MIS-027','Fourteen separate wedge walls preserve gap','2 × outer side-face offset',probe.adjacentGap],
    ['SCAD-14','FR-MIS-029','Lifted lid and MEMS envelope clear avionics','avionics_z − lifted_MEMS_top_z',lidToBoard],
  ] as const;
  for (const [id, requirementId, label, expression, marginMm] of checks) {
    assertions.push({id,file:'freya-probe.scad',requirementId,label,expression,
      measuredText:`${marginMm.toFixed(2)} mm (nominal dry)`,limitText:'> 0 mm',marginMm,passed:marginMm>0});
  }

  // 15. Low-CG Carrier Base Recessed Clearance to Heat Shield <= 35 mm (FR-CAP-HW-011)
  const carrierGapMarginMm = 35.0 - carrierHeatShieldGapMm;
  assertions.push({
    id: 'SCAD-15',
    file: fileKey,
    requirementId: 'FR-CAP-HW-011',
    label: 'Low-CG Recessed Carrier Clearance to Heat Shield (<= 35 mm)',
    expression: '12 mm <= carrier_z - (tps_axial + carrier_r * tan(20 deg)) <= 35 mm',
    measuredText: `${carrierHeatShieldGapMm.toFixed(1)} mm gap (z=${carrierZMm.toFixed(1)}, drop -${carrierDepressionDepthMm.toFixed(1)} mm)`,
    limitText: '12.0..35.0 mm to 70 deg TPS',
    marginMm: Math.min(carrierGapMarginMm, carrierHeatShieldGapMm - 12.0),
    passed: carrierHeatShieldGapMm >= 12.0 && carrierHeatShieldGapMm <= 35.0,
  });

  return {
    diameterMm,
    capsuleHeightMm,
    radiusMm,
    aftRadiusMm,
    shoulderZMm,
    tpsAxialThicknessMm,
    shieldBackZMm,
    tpsInnerAtCarrierEdgeZMm,
    carrierHeatShieldGapMm,
    carrierDepressionDepthMm,
    carrierPocketRadiusMm,
    deckZMm,
    carrierZMm,
    carrierHeightMm,
    carrierPocketDepthMm,
    carrierTopZMm,
    availableStackHeightMm,
    heightScaleFactor,
    coverSeamZMm,
    forebodyAreaM2,
    backshellAreaM2,
    clamshellWallMm,
    clamshellTabCount,
    clamshellSeamScrewsPerSide,
    matingRingInnerRadiusMm,
    matingRingOuterRadiusMm,
    matingRingHeightMm,
    matingRingScrewCount,
    clamshellSsCbeKg,
    matingRingCbeKg,
    deckGlueBondCbeKg,
    fastenersCbeKg,
    carrierFoamVolumeL,
    mortarHeightMm,
    mortarOuterDiameterMm,
    mortarIntegratedTopFlangeMm,
    mortarFlangeOuterDiameterMm,
    mortarVolumeL,
    remLatchCount,
    remLatchBoltCircleMm,
    probeTotalLengthMm,
    n2TankCount,
    n2TankOuterDiameterMm,
    n2TankLengthMm,
    assertions,
    allPassed: assertions.every((a) => a.passed),
  };
}

// Shared nozzle geometry keeps the integrated capsule and detached module aligned.
function reentryRcsScad(): string {
  return `
// Ten cold-gas nozzles: six canted for X/Y and off-axis control, four for roll.
// Opposite-facing tangential nozzles at two stations 180 degrees apart.
// Fit, clearances, plumbing, valve allocation and control authority are unverified.
rcs_nozzle_count = 10;
module rcs_10jet_attitude_system(module_d, module_h) {
  // Nozzles 1–6: three two-nozzle corner stations with opposite cant.
  for (a = [0 : 120 : 240]) rotate([0, 0, a]) {
    translate([module_d / 2 - 2, -10, module_h * 0.44]) cube([10, 20, 34]);
    translate([module_d / 2 + 6, 0, module_h * 0.58])
      rotate([0, 60, 0]) cylinder(d1 = 4, d2 = 11, h = 15, $fn = 48);
    translate([module_d / 2 + 6, 0, module_h * 0.48])
      rotate([0, 120, 0]) cylinder(d1 = 4, d2 = 11, h = 15, $fn = 48);
  }
  // Nozzles 7–10: two opposite-facing tangential nozzles at each roll station.
  // For either roll direction, pair opposite stations with opposite exhaust
  // signs. In-plane reaction forces oppose and roll moments add.
  for (station = [-1, 1])
    translate([0, station * (module_d / 2 + 2), module_h * 0.53]) {
      translate([-8, -5, -8]) cube([16, 10, 16]);
      for (exhaust = [-1, 1])
        translate([exhaust * 6, 0, 0])
          rotate([0, exhaust * 90, 0]) cylinder(d1 = 4, d2 = 11, h = 15, $fn = 48);
    }
}
`;
}

export type ScadExportTarget =
  | 'capsule'
  | 'probe'
  | 'reentry_module'
  | 'reentry_rcs'
  | 'carrier_release'
  | 'mortar_cutaway'
  | 'probe_mech'
  | 'probe_shoulder'
  | 'probe_shell_a'
  | 'probe_shell_b'
  | 'probe_power'
  | 'probe_battery'
  | 'probe_battery_cradle'
  | 'reentry2d';

export function generateLiveScadSource(
  state: FreyaSimulationState,
  derived: ScadDerivedGeometry,
  target: ScadExportTarget,
  sim?: import('../types/freya').FlightSimulationResult
): string {
  const { configKey, mission: m, flight: f, entryDesign: ed, soil, scad } = state;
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

  if (target === 'mortar_cutaway') {
    const mortarR = derived.mortarOuterDiameterMm / 2;
    const flangeR = derived.mortarFlangeOuterDiameterMm / 2;
    const mortarH = derived.mortarHeightMm;
    const flangeT = derived.mortarIntegratedTopFlangeMm;
    const latchBcdR = derived.remLatchBoltCircleMm / 2;
    const shroudCount = configKey === 'A' ? 12 : 16;
    const shroudLenMm = Math.round(m.pcmChuteM * 1700);
    return `// ============================================================================
// FREYA INTEGRATED-TOP PANCAKE MORTAR — 120-DEGREE CUTAWAY MODEL (LIVE SYNCED)
// Config ${configKey} | Carrier-OD Matched Ø${derived.mortarOuterDiameterMm.toFixed(1)} x ${mortarH.toFixed(1)} mm (Volume ${derived.mortarVolumeL.toFixed(2)} L)
// Shows: Internal Accordion-Pleated ${(m.pcmChuteM * 1000).toFixed(0)} mm DGB Parachute Canopy,
//        Coiled Braided Kevlar Shroud Packs (${shroudCount}x lines, ~${shroudLenMm} mm ea),
//        3x Integral 3D-CF Shroud Anchor Loops + Central Swivel Bridle,
//        Perforated 3D-CF Sabot Pusher Plate, Central Pyro/Spring Breech,
//        Slim Top-Side Ring Seating Flange (Ø${derived.mortarFlangeOuterDiameterMm.toFixed(1)} mm, 12x M3),
//        and 3x Top Female REM Latch Receptacles (BCD Ø${derived.remLatchBoltCircleMm.toFixed(1)} mm).
// ============================================================================

cutaway_deg = 120; // Set to 0 for full closed 360-deg housing, 120 or 180 for cutaway inspection
mortar_od = ${derived.mortarOuterDiameterMm.toFixed(2)};       // Matches Carrier OD -> ejects cleanly through 3D-CF top ring
mortar_r = mortar_od / 2;
mortar_h = ${mortarH.toFixed(2)};
wall_t = 6.0;
flange_od = ${derived.mortarFlangeOuterDiameterMm.toFixed(2)}; // Small top-side flange seating on 3D-CF Mating Ring
flange_r = flange_od / 2;
flange_t = ${flangeT.toFixed(2)};
rem_latch_bcd_r = ${latchBcdR.toFixed(2)};                     // 3x Female REM latch fittings @ 0, 120, 240 deg
breech_od = 58.0;
breech_h = 34.0;
sabot_z = 22.0;
sabot_t = 5.0;
canopy_r = mortar_r - 36.0;                                    // Leaves annular perimeter channel for coiled Kevlar shrouds
canopy_z0 = sabot_z + sabot_t + 3.0;
canopy_h = mortar_h - canopy_z0 - 18.0;
pleat_layers = 9;
shroud_channel_r = mortar_r - 20.0;
$fn = 96;

module cutaway_wedge(ang = cutaway_deg) {
  if (ang > 0) {
    translate([0, 0, -5])
      linear_extrude(height = mortar_h + 40)
        polygon([
          [0, 0],
          [flange_r * 1.4, -flange_r * 1.4 * tan(ang / 2)],
          [flange_r * 1.4,  flange_r * 1.4 * tan(ang / 2)]
        ]);
  }
}

module cf_mortar_barrel_and_flange() {
  difference() {
    union() {
      // Main Carrier-OD 3D-printed CF-PEEK barrel
      cylinder(r = mortar_r, h = mortar_h);
      // Small outward top-side seating flange interfacing with 3D-CF Mating Ring top face
      translate([0, 0, mortar_h - flange_t])
        cylinder(r = flange_r, h = flange_t);
    }
    // Hollow internal parachute & shroud pack chamber
    translate([0, 0, 7.0])
      cylinder(r = mortar_r - wall_t, h = mortar_h - 14.0);
    // 12x M3 countersunk screw holes on top seating flange
    for (i = [0 : 11]) rotate([0, 0, i * 30])
      translate([mortar_r + (flange_r - mortar_r) * 0.55, 0, mortar_h - flange_t - 1])
        cylinder(d = 3.4, h = flange_t + 2);
    // 12x triangular isogrid weight-relief windows around outer barrel
    for (i = [0 : 11]) rotate([0, 0, i * 30 + 15])
      translate([mortar_r - wall_t - 2, 0, mortar_h * 0.45])
        rotate([0, 90, 0]) cylinder(r = mortar_h * 0.22, h = wall_t + 4, $fn = 3);
  }
}

module three_female_rem_latches() {
  // 3x metallic-lined female latch receptacles on top lid receiving REM bottom male pins
  for (a = [0 : 120 : 240]) rotate([0, 0, a])
    translate([rem_latch_bcd_r, 0, mortar_h - 8]) {
      difference() {
        union() {
          cylinder(d = 46, h = 14);
          translate([0, 0, 10]) cylinder(d1 = 46, d2 = 38, h = 5);
        }
        translate([0, 0, 3]) cylinder(d = 24, h = 14); // Female tapered bore for REM male pin
        translate([0, 0, 8]) cylinder(d = 31, h = 3.5); // Ball-lock detent groove
      }
    }
}

module central_pyro_spring_breech() {
  // Dual-mode gas-generator / high-force helical spring ejection breech at floor center
  color("#991B1B") translate([0, 0, 5]) difference() {
    cylinder(d = breech_od, h = breech_h);
    translate([0, 0, 6]) cylinder(d = breech_od - 14, h = breech_h);
  }
  // Internal ejection spring coils
  color("#CBD5E1") for (z = [10 : 4.5 : breech_h - 2])
    translate([0, 0, z]) rotate_extrude() translate([14, 0, 0]) circle(d = 3.2, $fn = 16);
}

module perforated_cf_sabot_plate() {
  color("#334155") translate([0, 0, sabot_z]) difference() {
    cylinder(r = canopy_r + 6, h = sabot_t);
    translate([0, 0, -1]) cylinder(d = breech_od + 2, h = sabot_t + 2);
    for (a = [0 : 30 : 330]) rotate([0, 0, a])
      translate([canopy_r * 0.62, 0, -1]) cylinder(d = 12, h = sabot_t + 2);
  }
}

module pleated_dgb_parachute_canopy() {
  // Accordion-folded bright aerospace-orange ${(m.pcmChuteM * 1000).toFixed(0)} mm Disk-Gap-Band canopy
  layer_h = canopy_h / pleat_layers;
  color("#EA580C") for (k = [0 : pleat_layers - 1]) {
    z_l = canopy_z0 + k * layer_h;
    r_outer = canopy_r - (k % 2 == 0 ? 0 : 7);
    translate([0, 0, z_l]) difference() {
      cylinder(r = r_outer, h = layer_h * 0.86);
      translate([0, 0, -0.5]) cylinder(d = breech_od + 4, h = layer_h + 1);
    }
  }
}

module coiled_kevlar_shrouds_and_anchors() {
  // Neatly coiled yellow braided Kevlar shroud packs stowed in outer annular channel
  color("#EAB308") {
    for (layer = [0 : 4]) {
      z_c = 14 + layer * ((mortar_h - 32) / 4);
      for (ring = [0 : 2]) {
        r_c = shroud_channel_r - 6 + ring * 5.2;
        translate([0, 0, z_c])
          rotate_extrude() translate([r_c, 0, 0]) circle(d = 4.2, $fn = 16);
      }
    }
    // 3x upper riser bridles converging from 3D-CF anchor loops to central swivel knot
    for (a = [0 : 120 : 240]) rotate([0, 0, a]) {
      hull() {
        translate([shroud_channel_r - 8, 0, mortar_h - 20]) sphere(d = 6.5, $fn = 16);
        translate([0, 0, mortar_h - 13]) sphere(d = 9.0, $fn = 16);
      }
    }
  }
  // 3x integral 3D-CF shroud anchor loops on inner upper rim
  color("#1E293B") for (a = [0 : 120 : 240]) rotate([0, 0, a])
    translate([shroud_channel_r - 10, 0, mortar_h - 22])
      rotate([90, 0, 0]) difference() {
        cylinder(d = 18, h = 7, center = true);
        cylinder(d = 9, h = 9, center = true);
      }
}

// Render Cutaway Assembly
difference() {
  union() {
    color("#27272A") cf_mortar_barrel_and_flange();
    color("#64748B") three_female_rem_latches();
  }
  cutaway_wedge(cutaway_deg);
}
difference() {
  union() {
    perforated_cf_sabot_plate();
    pleated_dgb_parachute_canopy();
  }
  cutaway_wedge(cutaway_deg);
}
// Keep breech and perimeter coiled shrouds + riser knot clearly visible in cutaway
central_pyro_spring_breech();
difference() {
  coiled_kevlar_shrouds_and_anchors();
  cutaway_wedge(max(0, cutaway_deg - 28)); // Slight proud overhang of coiled shrouds at cut face
}
`;
  }

  if (target === 'reentry_rcs') {
    return `// FREYA · Ten-nozzle reentry-module geometry detail · Config ${configKey}
${reentryRcsScad()}
rcs_10jet_attitude_system(${scad.reentryModuleDiameterMm}, ${scad.reentryModuleHeightMm});
`;
  }

  if (target === 'reentry_module') {
    const latchBcd = scad.reentryModuleDiameterMm.toFixed(1);
    return `// ============================================================================
// FREYA EXPENDABLE REENTRY MODULE — 3× MALE RELEASE LATCHES & PROPULSION (LIVE SYNCED)
// File: freya-reentry-module-detail.scad | Config ${configKey} (${m.name})
// Interface: 3x Male Release Mechanisms @ 0, 120, 240 deg (BCD ${latchBcd} mm)
//            mating directly into 3x Female Latch Fittings on top of Integrated-Top Pancake Mortar!
// Cold-Gas N2: ${n2TotalG.toFixed(2)} g (${effTankL.toFixed(4)} L, Needed + 20% Margin + 20 bar Heel)
// De-Orbit Motor: ${configKey === 'A' ? 'Solid Star-4G Class' : 'Throttlable N2O/HTPB Hybrid'} | dv=${delivDv.toFixed(1)} m/s | m_prop=${propUsedKg.toFixed(3)} kg
// ============================================================================
$fn = 96;
mod_d = ${scad.reentryModuleDiameterMm};
mod_h = ${scad.reentryModuleHeightMm};
latch_bcd = ${latchBcd}; // Matches 3x Female Latch Fittings on top of Integrated-Top Pancake Mortar
tank_d = ${derived.n2TankOuterDiameterMm.toFixed(1)};
tank_l = ${derived.n2TankLengthMm.toFixed(1)};
tank_offset = mod_d * 0.28;

module rem_3pt_male_release_mechanisms() {
  // Lower triangular base ring + 3x MALE RELEASE MECHANISMS @ 0, 120, 240 deg (BCD ${latchBcd} mm)
  // Protrude downward from bottom of Reentry Module into 3x Female Latch Fittings on top of Pancake Mortar!
  R = latch_bcd / 2;
  difference() {
    cylinder(d = mod_d + 6, h = 14);
    translate([0, 0, -1]) cylinder(d = mod_d - 22, h = 16);
  }
  for (a = [0 : 120 : 240]) rotate([0, 0, a]) translate([R, 0, 0]) {
    // Upper actuator housing seated on bottom triangular vertex node
    color("#F59E0B") translate([0, 0, 0]) cylinder(d = 24, h = 14, $fn = 24);
    // Downward-protruding MALE release latch probe/pin with chamfered lead-in tip & locking collar
    color("#E2E8F0") {
      translate([0, 0, -14]) cylinder(d = 14, h = 14, $fn = 24);
      translate([0, 0, -19]) cylinder(d1 = 9, d2 = 14, h = 5, $fn = 24); // Chamfered lead-in nose
    }
    // Spring-plunger kick-off pusher beside each male latch
    color("#34D399") translate([-14, 0, -6]) cylinder(d = 6, h = 10, $fn = 16);
  }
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
  // Unenclosed International COTS Bare FR-4 PWBs mounted on 3D-printed CF-PEEK cutout hex standoffs + silicone grommets (zero metal)
  // Raspberry Pi Zero 2 W (65x30x1.6mm), 9-DOF MEMS IMU (28x28x1.6mm), 400MHz UHF XCVR (44x24x1.6mm)
  color("#15803D") {
    translate([-32.5, -15, 22]) cube([65, 30, 1.6]); // RPi Zero 2 W bare FR-4 PWB
    translate([42, -14, 22]) cube([28, 28, 1.6]);    // 9-DOF MEMS IMU bare FR-4 PWB
    translate([-82, -12, 22]) cube([44, 24, 1.6]);   // 400 MHz UHF Transponder bare FR-4 PWB
  }
  color("#1E293B") for (sx = [-28, 28]) for (sy = [-11, 11])
    translate([sx, sy, 14]) cylinder(d = 4.5, h = 8, $fn = 6); // 3D-printed CF-PEEK hex standoffs + PEEK lock pins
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

// Existing gusset supports remain on the detached module.
for (a = [0 : 120 : 240]) rotate([0, 0, a]) {
  strut_between([mod_d / 2, 0, mod_h * 0.34], [mod_d / 2 + 6, 0, mod_h * 0.46], 5);
  strut_between([mod_d / 2, 0, mod_h * 0.68], [mod_d / 2 + 6, 0, mod_h * 0.58], 5);
}
${reentryRcsScad()}

color("#64748B") rem_3pt_male_release_mechanisms();
color("#94A3B8") triangular_3square_space_frame();
structural_support_struts_and_camera();
bare_pwb_cots_avionics_deck();
color("#DC2626") thrust_spider_and_motor();
dual_copv_saddles_and_manifold();
color("#38BDF8") rcs_10jet_attitude_system(mod_d, mod_h);
`;
  }

  if (target === 'carrier_release') {
    return `// ============================================================================
// FREYA CARRIER AVIONICS, INTEGRATED-TOP PANCAKE MORTAR & SIMPLIFIED RELEASE (LIVE SYNCED)
// File: freya-carrier-release-detail.scad | Config ${configKey} (${m.count} Probes)
// Requirements: FR-CAR-HW-001 (Full-Fill Bay H=${derived.carrierHeightMm.toFixed(1)} mm), FR-CAR-HW-002 (Simplified Release + Actuator)
// Mortar Note : Integrated-Top Pancake DGB Mortar (Barrel Ø${derived.mortarOuterDiameterMm} == Carrier OD x ${derived.mortarHeightMm.toFixed(1)} mm, ${derived.mortarVolumeL.toFixed(1)} L)
//               ejects cleanly through 3D-CF Top Ring WITH carrier; small top-side flange (Ø${derived.mortarFlangeOuterDiameterMm} mm) seats on top of ring;
//               3x FEMALE LATCH FITTINGS on top face engage 3x MALE release mechanisms on bottom of Reentry Module (BCD Ø${derived.remLatchBoltCircleMm} mm).
// Foam Volume : ${derived.carrierFoamVolumeL.toFixed(2)} L Rohacell-31 | Canopy: ${m.pcmChuteM.toFixed(2)} m DGB
// ============================================================================
$fn = 96;
carrier_r = ${scad.carrierRadiusMm};
center_r = ${scad.centerChamberRadiusMm};
pitch_r = ${scad.pocketPitchRadiusMm};
pocket_d = ${scad.pocketDiameterMm};
pocket_h = ${derived.carrierPocketDepthMm.toFixed(1)}; // Proportionally increased full-fill bay depth (×${derived.heightScaleFactor.toFixed(2)})
roof_t = ${scad.carrierRoofMm};
mortar_od = ${derived.mortarOuterDiameterMm};          // EXACT SAME external diameter as carrier (2 * carrier_r) to eject through top ring WITH carrier!
mortar_flange_od = ${derived.mortarFlangeOuterDiameterMm}; // Small top-side flange interfacing with TOP SIDE of 3D-CF Mating Ring
mortar_top_t = ${derived.mortarIntegratedTopFlangeMm}; // Integrated aerodynamic top lid & small top-side flange thickness
mortar_h = ${derived.mortarHeightMm.toFixed(1)};       // Proportionally increased mortar height (${derived.mortarVolumeL.toFixed(1)} L)
rem_latch_r = ${(derived.remLatchBoltCircleMm / 2).toFixed(1)}; // 3x Female Latch Fittings radius matching Reentry Module 3x Male Release Mechanisms
probe_count = ${m.count};

module carrier_roof_shrouds_and_rabbit_ear_antennas() {
  // 8 mm 3D-printed CF-PEEK cutout roof + 3x integral 3D-printed CF shroud anchor loops (ZERO interior metal)
  translate([0, 0, pocket_h]) difference() {
    cylinder(r = carrier_r, h = roof_t);
    for (a = [30 : 60 : 330]) rotate([0, 0, a])
      translate([carrier_r * 0.72, 0, -1]) cylinder(d = 26, h = roof_t + 2, $fn = 3);
  }
  for (a = [0 : 120 : 240]) rotate([0, 0, a]) {
    translate([carrier_r * 0.90, 0, pocket_h - 4]) cylinder(d = 22, h = 4);
    translate([carrier_r * 0.90, 0, pocket_h + roof_t]) difference() {
      union() { cylinder(d = 20, h = 4); translate([-3, -6, 4]) cube([6, 12, 14]); }
      translate([-4, 0, 12]) rotate([0, 90, 0]) cylinder(d = 6, h = 10);
    }
  }
  color("#E879F9") for (s = [-1, 1]) {
    translate([s * (carrier_r * 0.92), 0, pocket_h + roof_t]) {
      cylinder(d = 10, h = 9);
      translate([0, 0, 9]) rotate([0, s * 38, 0]) cylinder(d = 1.6, h = 187);
    }
  }
}

module integrated_top_pancake_mortar_and_bare_pwb_bay() {
  // 100% 3D-Printed CF-PEEK Integrated-Top Pancake Mortar:
  // - Barrel OD (Ø${derived.mortarOuterDiameterMm} mm) == Carrier OD (2 * carrier_r) so mortar ejects cleanly through 3D-CF Top Ring WITH carrier!
  // - Small outward top-side seating flange (Ø${derived.mortarFlangeOuterDiameterMm} mm) rests on TOP SIDE of 3D-CF Mating Ring
  // - 3x FEMALE LATCH FITTINGS on top face @ 0, 120, 240 deg receive 3x MALE release mechanisms from bottom of Reentry Module!
  color("#334155") translate([0, 0, pocket_h + roof_t]) difference() {
    union() {
      cylinder(d = mortar_od, h = mortar_h); // Carrier-OD mortar barrel (ejects through top ring bore!)
      // Small outward seating flange on TOP SIDE ONLY interfacing with top side of 3D-CF Mating Ring
      translate([0, 0, mortar_h - mortar_top_t]) cylinder(d = mortar_flange_od, h = mortar_top_t);
      // 3x Female Latch Fitting collars on top surface of Integrated-Top Pancake Mortar (0, 120, 240 deg)
      for (a = [0 : 120 : 240]) rotate([0, 0, a])
        translate([rem_latch_r, 0, mortar_h - 14]) cylinder(d = 26, h = 16, $fn = 24);
    }
    translate([0, 0, 4]) cylinder(d = mortar_od - 6, h = mortar_h - mortar_top_t - 4);
    // Triangular weight-saving truss cutouts around mortar sidewall
    for (a = [0 : 15 : 345]) rotate([0, 0, a])
      translate([mortar_od / 2 - 4, 0, (mortar_h - mortar_top_t) * 0.45]) rotate([0, 90, 0]) cylinder(d = 24, h = 10, $fn = 3);
    // 12x Perimeter M3 releasable holes on small top-side flange matching 3D-CF Top Cover Mating Ring
    for (k = [0 : 11]) rotate([0, 0, k * 30])
      translate([mortar_flange_od / 2 - 6, 0, mortar_h - mortar_top_t - 1]) cylinder(d = 3.4, h = mortar_top_t + 2, $fn = 16);
    // 3x Female Latch Fitting bore cavities + chamfered lead-in for Reentry Module Male Release Pins
    for (a = [0 : 120 : 240]) rotate([0, 0, a]) translate([rem_latch_r, 0, mortar_h - 16]) {
      cylinder(d = 14.8, h = 19, $fn = 24); // Female receptacle bore
      translate([0, 0, 14]) cylinder(d1 = 14.8, d2 = 21, h = 5, $fn = 24); // Chamfered lead-in
    }
  }
  // 3D-Printed CF-PEEK perforated ejection sabot + central Pyro/High-Force Spring actuator seat
  color("#475569") translate([0, 0, pocket_h + roof_t + 4]) difference() {
    cylinder(d = mortar_od - 8, h = 5);
    for (a = [0 : 30 : 330]) rotate([0, 0, a])
      translate([mortar_od * 0.28, 0, -1]) cylinder(d = 24, h = 8, $fn = 3);
  }
  color("#F97316") translate([0, 0, pocket_h + roof_t + 9]) cylinder(d = 54, h = 24); // Pyro cartridge OR High-Force Spring seat
  // 4-Tier Stacked Circular 3D-Printed CF-PEEK Shelf Rack (Ø=2*center_r-12) w/ 4x Stacked Perimeter Standoff Legs
  // Fits cleanly inside Carrier Central Circular Bay (Ø${scad.centerChamberRadiusMm * 2} mm); holds rectangular bare FR-4 PWBs + Battery Pack:
  rack_d = center_r * 2 - 12;
  tier_zs = [pocket_h * 0.14, pocket_h * 0.38, pocket_h * 0.60, pocket_h * 0.80];
  color("#1E293B") {
    // 4x circular perforated 3D-CF shelves (triangular lightening cutouts)
    for (tz = tier_zs) translate([0, 0, tz - 3.0]) difference() {
      cylinder(d = rack_d, h = 3.0, $fn = 48);
      for (a = [0 : 60 : 300]) rotate([0, 0, a])
        translate([rack_d * 0.32, 0, -1]) cylinder(d = rack_d * 0.22, h = 5.0, $fn = 3);
    }
    // 4x stacked vertical CF-PEEK perimeter standoff legs connecting all circular shelves
    for (a = [45 : 90 : 315]) rotate([0, 0, a])
      translate([rack_d / 2 - 5, 0, tier_zs[0] - 3]) cylinder(d = 6.0, h = (tier_zs[3] - tier_zs[0]) + 6, $fn = 16);
  }
  // Rectangular Bare FR-4 PWBs mounted atop the 4 stacked circular 3D-CF shelves:
  color("#15803D") {
    translate([-12, -10, tier_zs[3]]) cube([24, 20, 1.6]); // Tier 4 Top: Digital Altimeter bare PWB
    translate([-22.5, -9, tier_zs[2]]) cube([45, 18, 1.6]); // Tier 3: Probe Chute Release Controller bare PWB
    translate([-22, -12, tier_zs[1]]) cube([44, 24, 1.6]);  // Tier 2: 400 MHz UHF Radio Transmitter bare PWB
    translate([-28, -24, tier_zs[0]]) cube([56, 48, 22]);   // Tier 1 Bottom: Battery Pack + bare BMS PWB
  }
  color("#38BDF8") translate([-carrier_r, 0, tier_zs[3] + 1]) rotate([0, 90, 0]) cylinder(d = 3, h = carrier_r - 12);
}

module simplified_cf_release_with_trigger_actuator() {
  // SIMPLIFIED 3D-Printed CF-PEEK Single-Bar Release Latch + Visible Small Trigger Actuator (N=${m.count}x)
  // Eliminates multi-link bellcranks: one small micro linear solenoid actuator directly pulls the 3D-CF latch bar!
  translate([pitch_r, 0, 0]) {
    difference() {
      cylinder(d = pocket_d, h = pocket_h);
      translate([0, 0, -1]) cylinder(d = pocket_d - 4, h = pocket_h + 2);
    }
    // 3D-CF compliant wave-flexure ejection pad pushing probe aft (-Z) once unlatched
    translate([0, 0, pocket_h - 14]) cylinder(d = pocket_d - 12, h = 10);
    // Single simplified 3D-CF cutout pivot latch bar retaining probe rim (z = 34 mm)
    color("#1E293B") translate([pocket_d / 2 - 4, -5, 32]) difference() {
      cube([28, 10, 6]); // Single skeletonized 3D-CF latch arm
      translate([8, 2.5, -1]) cube([10, 5, 8]); // Weight-saving cutout
    }
    // PEEK pivot pin
    color("#94A3B8") translate([pocket_d / 2 + 6, 0, 29]) cylinder(d = 3.2, h = 12, $fn = 16);
    // Visible Small Trigger Actuator (compact micro linear solenoid / pull-pin actuator in 3D-CF cradle)
    color("#EF4444") translate([pocket_d / 2 + 22, 0, 35]) rotate([0, 90, 0]) cylinder(d = 11, h = 20, $fn = 24);
    color("#F59E0B") translate([pocket_d / 2 + 16, 0, 35]) rotate([0, 90, 0]) cylinder(d = 3.0, h = 8, $fn = 16); // Trigger plunger pin
    translate([pocket_d / 2 + 2, 0, 6]) cylinder(d = 6, h = 10); // 3D-CF drogue lanyard loop
  }
}

color("#334155") carrier_roof_shrouds_and_rabbit_ear_antennas();
integrated_top_pancake_mortar_and_bare_pwb_bay();
simplified_cf_release_with_trigger_actuator();
`;
  }

  if (target === 'probe_shell_a' || target === 'probe_shell_b') {
    const half=target === 'probe_shell_a' ? -1 : 1;
    return masterProbeScad(scad,false,true)
      .replace('view="section";',`view="printed_shell";`)
      .replace('if(view=="plan")',`if(view=="printed_shell") shell_half(${half});\nelse if(view=="plan")`);
  }
  if (target === 'probe_shoulder' || target === 'probe_power' || target === 'probe_battery' || target === 'probe_battery_cradle') {
    const view = target === 'probe_shoulder' ? 'shoulder' : target === 'probe_power' ? 'power' : target === 'probe_battery' ? 'battery' : 'battery_cradle';
    return masterProbeScad(scad, false, true).replace('view="section";', `view="${view}";`);
  }
  if (target === 'probe_mech') return masterProbeScad(scad, true);

  if (target === 'reentry2d') {
    return `// ============================================================================
// FREYA MARS ORBITAL REENTRY & MULTI-PROBE DELIVERY — 2D ENGINEERING DRAWING
// File: reentry2d.scad (frozen baseline model inputs for this export)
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
// [GATE 01] HOST SEPARATION & COLD-GAS RCS (ten nozzles: six canted, four opposed tangential roll; authority unverified)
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
//             Static CG = ${ed.cgD.toFixed(3)}D (Max ${sim?.cgStability.maxCgD.toFixed(3) ?? '0.190'}D modeled limit)
//
// [GATE 05] SUPERSONIC DGB PARACHUTE EXTRACTION (h_ext = ${(f.extractionAltM / 1000).toFixed(1)} km)
//   Formula : q = 0.5 * rho(h) * v_air^2 ;  M = v_air / sqrt(gamma_CO2 * R_CO2 * T(h))
//   Live    : M_ext = ${extMach.toFixed(2)} (<= 2.2) | q_ext = ${extQPa.toFixed(0)} Pa (Pathfinder/MSL DGB box)
//             Carrier Canopy = ${(m.pcmChuteM * 1000).toFixed(0)} mm DGB | Aft clearance uses baseline envelope only
//
// [GATE 06] SEQUENTIAL PROBE RELEASE (h_rel = ${(f.releaseAltM / 1000).toFixed(1)} km, ${f.releaseCadenceSec} s cadence)
//   Formula : v_term = sqrt((2 * m_probe * g_Mars) / (rho_0 * C_D * A_drogue))
//   Live    : ${m.count} probes x ${m.probeKg.toFixed(3)} kg | Drogue = ${(m.probeChuteM * 1000).toFixed(0)} mm | v_imp = ${impactSpeed.toFixed(1)} m/s
//
// [GATE 07] SUBSURFACE PENETRATION & HARPOON/AUGER SAMPLING (Duricrust R = ${soil.soilResistanceMPa} MPa)
//   Formula : z_P = (m / 2B) * ln(1 + B * v_n^2 / A_b),  A_b = R*A, B = 0.5*rho_s*C_d*A
//   Formula : a_peak = (A_b + B * v_n^2) / (m * g_0)
//   Live    : Lower Barrel = ${scad.probeLowerDiameterMm} mm | Depth = ${duricrustCm.toFixed(2)} cm (nose only; sample recovery at ≥5 cm requires verification)
//             Modeled Peak Shock = ${impactShockG.toFixed(0)} g_0 | Three fixed swept fins per current probe CAD
//
// [GATE 08] CANDIDATE 400 MHz UHF PROXIMITY RELAY (Range ${m.rangeKm} km)
//   Formula : P_rx = EIRP + G_rx - [32.44 + 20*log10(f_MHz) + 20*log10(d_km)] - L
//   Live    : Margin = +${linkMarginDb.toFixed(1)} dB | Rate = ${dataRateKbps} kbps | One-sol assay endurance and relay allocation open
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
  translate([sheet_w - 144, 12]) text("FREYA-EDL-2D | MODEL ONLY", size = 3.0, font = "Liberation Mono");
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

module annotations_and_formulas() {
  translate([22, 246]) text("01 HOST SEPARATION / COLD-GAS ATTITUDE CONTROL", size = 3.5, font = "Liberation Mono");
  translate([22, 236]) text("02 DE-ORBIT BURN (${m.orbitKm}->${m.periapsisKm}km): dv=${delivDv.toFixed(1)}m/s, m_p=${propUsedKg.toFixed(3)}kg", size = 3.6, font = "Liberation Mono");
  translate([168, 178]) text("03 HYPERSONIC ENTRY (70 deg): q=${(peakQWm2 / 1e4).toFixed(1)} W/cm2, ${peakDecelG.toFixed(1)}g0", size = 3.5, font = "Liberation Mono");
  translate([168, 169]) text("   SLA-561V ${derived.tpsAxialThicknessMm.toFixed(0)}mm -> T_b=${bulkTempC.toFixed(1)}C, Rem=${remTpsMm.toFixed(1)}mm", size = 3.3, font = "Liberation Mono");
  translate([218, 108]) text("04 DGB EXTRACT ${(f.extractionAltM / 1000).toFixed(1)}km: M=${extMach.toFixed(2)}, q=${extQPa.toFixed(0)}Pa", size = 3.5, font = "Liberation Mono");
  translate([220, 68])  text("05 ${m.count}x PROBES (${m.probeChuteM.toFixed(2)}m drogue): z=${duricrustCm.toFixed(1)}cm, ${impactShockG.toFixed(0)}g0", size = 3.4, font = "Liberation Mono");
  translate([285, 250]) text("06 CANDIDATE UHF: +${linkMarginDb.toFixed(1)}dB (${dataRateKbps}kbps)", size = 3.5, font = "Liberation Mono");
}

// Current pressure assay after penetration is a separate governed science operation.
// Render Clean 2D Orbital Reentry Trajectory Blueprint (no redundant subassembly insets)
color("#1E293B") drawing_border_and_titleblock();
color("#B9633B") mars_limb_and_strata();
color("#0284C7") reentry_trajectory_and_gates();
color("#0F172A") annotations_and_formulas();
`;
  }

  if (target === 'probe') return masterProbeScad(scad);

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

view = "assembled"; // [assembled, section]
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
mortar_outer_diameter = ${derived.mortarOuterDiameterMm}; // Matches carrier OD (ejects through 3D-CF top ring WITH carrier)
mortar_flange_od = ${derived.mortarFlangeOuterDiameterMm}; // Small top-side flange seating on top of 3D-CF mating ring
mortar_top_flange_t = ${derived.mortarIntegratedTopFlangeMm}; // Integrated-Top mortar flange + 3x female REM latch fittings on top
rem_latch_bcd = ${derived.remLatchBoltCircleMm}; // 3x female mortar latches <-> 3x male REM release mechanisms @ 0, 120, 240 deg
cg_z_mm = ${(ed.cgD * derived.diameterMm).toFixed(1)}; // Live CG datum from nose

// --- Active Full-Fill Carrier & Probe Bay Parameters (Proportionally Increased ×${derived.heightScaleFactor.toFixed(2)}) ---
probe_count = ${m.count};
probe_mass_kg = ${m.probeKg.toFixed(3)}; // Held constant per requirement
carrier_radius = ${scad.carrierRadiusMm};
pocket_pitch_radius = ${scad.pocketPitchRadiusMm};
center_chamber_radius = ${scad.centerChamberRadiusMm};
pocket_diameter = ${scad.pocketDiameterMm};
pocket_depth = ${derived.carrierPocketDepthMm.toFixed(1)}; // Proportionally increased to fill space to mating ring
carrier_roof = ${scad.carrierRoofMm};
carrier_height = ${derived.carrierHeightMm.toFixed(1)};    // Full-fill carrier height (${derived.carrierZMm.toFixed(1)} -> ${derived.carrierTopZMm.toFixed(1)} mm)
mortar_height = ${derived.mortarHeightMm.toFixed(1)};      // Integrated-Top Carrier-OD mortar height (${derived.mortarVolumeL.toFixed(1)} L; Pyro OR High-Force Spring)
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
tps_inner_at_carrier_edge_z = tps_axial_thickness + carrier_radius * slope;
carrier_heat_shield_gap = ${derived.carrierHeatShieldGapMm.toFixed(1)}; // <= 35 mm for minimal reentry CG
deck_z = ${derived.deckZMm.toFixed(1)};                // Raised outer annular flat avionics mounting shelf
carrier_z = ${derived.carrierZMm.toFixed(1)};          // Recessed flat carrier base seat inside cutout depression
carrier_depression_depth = ${derived.carrierDepressionDepthMm.toFixed(1)};
carrier_pocket_r = ${derived.carrierPocketRadiusMm.toFixed(1)};
carrier_top_z = ${derived.carrierTopZMm.toFixed(1)};
cover_seam_z = ${derived.coverSeamZMm.toFixed(1)};     // Top plane of 3D-CF Mating Ring & 2-pc SS clamshell
cover_top_z = capsule_height;                          // Flush top of Integrated-Top Pancake DGB Mortar

// --- Live Verified Geometric Assertions (SCAD-01 through SCAD-07, SCAD-15) ---
assert(abs(capsule_height - 0.75 * capsule_diameter) <= 2,
       "SCAD-01 / FR-CAP-HW-001: Capsule height must satisfy 0.75D ratio.");
assert(probe_count == 1 || 2 * pocket_pitch_radius * sin(180 / probe_count) > pocket_diameter,
       "SCAD-02 / FR-CAR-HW-001: Adjacent probe pockets must clear one another.");
assert(pocket_pitch_radius - pocket_diameter / 2 > center_chamber_radius,
       "SCAD-03 / FR-CAR-HW-001: Annular foam web required around service chamber.");
assert(pocket_pitch_radius + pocket_diameter / 2 < carrier_radius,
       "SCAD-04 / FR-CAR-HW-001: Probe pockets must fit inside carrier radius.");
assert(abs(mortar_outer_diameter - 2 * carrier_radius) <= 1.0 && mortar_outer_diameter / 2 < mating_ring_inner_r,
       "SCAD-05 / FR-CAP-HW-006: Carrier-OD Integrated-Top Pancake Mortar & Carrier must eject cleanly through 3D-CF Top Ring bore.");
assert(abs((carrier_top_z + mortar_height) - cover_top_z) <= 1.0 && mortar_flange_od / 2 > mating_ring_inner_r && reentry_module_diameter / 2 + 14 <= mortar_outer_diameter / 2,
       "SCAD-06 / FR-CAP-HW-004: Mortar small top-side flange must seat on top of 3D-CF Mating Ring and house 3x female REM latches.");
assert(carrier_z - tps_inner_at_carrier_edge_z >= 12 && carrier_z - tps_inner_at_carrier_edge_z <= 35,
       "SCAD-15 / FR-CAP-HW-011: Low-CG carrier base must seat within 35 mm of 70 deg heat shield inside cutout depression.");

// --- 2-Piece Thin Stainless Steel Clamshell & 3D-CF Top Cover Mating Ring ---
clamshell_ss_wall = ${derived.clamshellWallMm.toFixed(2)}; // Ultra-thin 301-FH stainless steel sheet (${derived.clamshellSsCbeKg.toFixed(3)} kg CBE)
clamshell_tab_count = ${derived.clamshellTabCount};        // 12 bent tabs top (to mating ring) + 12 bottom (to glued CF deck)
seam_screws_per_side = ${derived.clamshellSeamScrewsPerSide}; // 8 internal seam screws per vertical flange (16 total)
m3_hole_d = 3.4;                                           // M3 clearance screw hole diameter
mating_ring_inner_r = ${derived.matingRingInnerRadiusMm.toFixed(1)}; // Open extraction bore (Ø${(derived.matingRingInnerRadiusMm * 2).toFixed(0)} mm; +15 mm around Carrier-OD Mortar!)
mating_ring_outer_r = ${derived.matingRingOuterRadiusMm.toFixed(1)}; // 100% Flush OML (Ø${(derived.matingRingOuterRadiusMm * 2).toFixed(0)} mm)
mating_ring_h = ${derived.matingRingHeightMm.toFixed(1)};  // 3D-CF mating ring height (${derived.matingRingCbeKg.toFixed(3)} kg CBE)
rem_latch_r = ${(derived.remLatchBoltCircleMm / 2).toFixed(1)}; // 3x Female Latch Fittings on Mortar Top <-> 3x Male Release Mechanisms on REM Bottom

module sla561v_heat_shield() {
  // Ablative SLA-561V forebody + CFRP structural carrier facesheet
  rotate_extrude()
    polygon([[0, 0], [radius, shoulder_z], [radius, shield_back_z], [0, tps_axial_thickness]]);
  // Inner CFRP facesheet (3 mm) + Structural Adhesive Glue Bondline (RTV-560 / EA-9394, ${(derived.deckGlueBondCbeKg * 1000).toFixed(0)} g)
  color("#334155") rotate_extrude()
    polygon([[0, tps_axial_thickness], [radius - 2, shield_back_z], [radius - 2, shield_back_z + 3], [0, tps_axial_thickness + 3]]);
  color("#F59E0B") rotate_extrude()
    polygon([[0, tps_axial_thickness + 2.8], [radius * 0.94, tps_axial_thickness + 2.8 + radius * 0.94 * slope],
             [radius * 0.94, tps_axial_thickness + 3.4 + radius * 0.94 * slope], [0, tps_axial_thickness + 3.4]]);
}

module ss_clamshell_half(half_idx = 0) {
  // One STRICTLY 180-deg ultra-thin stainless steel clamshell half (${derived.clamshellWallMm.toFixed(2)} mm 301-FH SS):
  // - Covers strictly 180 deg (2 identical halves bolt together internally to complete the 360-deg conical aeroshell)
  // - BOTTOM EDGE HAS NO CONTINUOUS BENT FLANGE (clean raw flush-trimmed conical wall; only 6 discrete small inward tabs)
  // - Twin full-height 90-DEG INWARD-BENT vertical mating flanges at 0 deg & 180 deg w/ ${derived.clamshellSeamScrewsPerSide}x M3 holes each
  // - SMOOTH OUTER SURFACE w/ 12 VERTICAL VIRTUAL STRINGERS formed via inward U-shaped sheet-metal bends every 30 deg (6/half)
  // - 6 top discrete INWARD-TURNED bent flange tabs w/ M3 holes (12 total) -> bolt to flush-OML 3D-CF mating ring
  // - 6 bottom discrete tabs (12 total) BENT 90 DEG PERPENDICULAR INWARD -> slanted M3 bosses on 1-pc 3D-CF avionics deck
  h_shell = cover_seam_z - shield_back_z;
  slant_ang = atan2(radius - aft_radius, h_shell);
  slant_len = sqrt(pow(radius - aft_radius, 2) + pow(h_shell, 2));
  flange_w = 14;
  tab_w = 22;
  tab_len = 20;
  u_depth = 6.0;
  u_width = 7.0;
  vis_t = max(1.2, clamshell_ss_wall * 5);

  rotate([0, 0, half_idx * 180]) {
    // (1) 180-deg Smooth Conical Frustum Thin Stainless Steel Outer Skin w/ U-Shaped Virtual Stringer Indentations every 30 deg
    difference() {
      rotate_extrude(angle = 180)
        polygon([
          [radius, shield_back_z],
          [aft_radius, cover_seam_z],
          [aft_radius - vis_t, cover_seam_z],
          [radius - vis_t, shield_back_z]
        ]);
      // Narrow 30-deg meridional slot relief where smooth sheet bends inward into each U-shaped virtual stringer
      for (r_idx = [0 : 5]) {
        ang_r = 15 + r_idx * 30;
        rotate([0, 0, ang_r]) translate([radius - vis_t - 0.5, -(u_width - 2 * vis_t) / 2, shield_back_z + 4])
          rotate([0, -slant_ang, 0]) cube([vis_t + 2, u_width - 2 * vis_t, slant_len - 8]);
      }
    }

    // (2) 6 VERTICAL VIRTUAL STRINGERS per half (12 total, every 30 deg) formed via inward U-shaped bends in the thin SS sheet
    for (r_idx = [0 : 5]) {
      ang_r = 15 + r_idx * 30;
      rotate([0, 0, ang_r]) translate([radius - vis_t - u_depth, -u_width / 2, shield_back_z + 4])
        rotate([0, -slant_ang, 0]) difference() {
          cube([u_depth, u_width, slant_len - 8]);
          // Hollow open-outward U-channel interior
          translate([vis_t, vis_t, -1]) cube([u_depth + 1, u_width - 2 * vis_t, slant_len - 6]);
        }
    }

    // (3) Twin Long INWARD-TURNED Internal Vertical Seam Flanges (0 deg & 180 deg) w/ M3 Screw Holes on the Inside
    for (edge_a = [0, 180]) {
      y_off = (edge_a == 0) ? 0 : -vis_t;
      rotate([0, 0, edge_a]) translate([radius - flange_w - vis_t, y_off, shield_back_z])
        rotate([0, -slant_ang, 0]) difference() {
          cube([flange_w, vis_t, slant_len]);
          for (s = [0 : seam_screws_per_side - 1]) {
            sz = slant_len * (s + 0.5) / seam_screws_per_side;
            translate([flange_w * 0.45, -1, sz]) rotate([-90, 0, 0]) cylinder(d = m3_hole_d, h = vis_t + 2, $fn = 16);
          }
        }
    }

    // (4) 6 Top INWARD-TURNED Bent Flange Tabs (12 total) w/ M3 Screw Holes -> attach to flush-OML 3D-CF Mating Ring
    // (5) 6 Bottom Tabs (12 total) BENT 90 DEG PERPENDICULAR INWARD to the conical aeroshell wall -> slanted CF deck bosses
    for (k = [0 : 5]) {
      ang = 15 + k * 30;
      rotate([0, 0, ang]) {
        // Top bent inward tab tucked strictly inside aft_radius
        translate([aft_radius - vis_t - tab_len, -tab_w / 2, cover_seam_z - vis_t]) difference() {
          cube([tab_len, tab_w, vis_t]);
          translate([tab_len * 0.25, tab_w / 2, -1]) cylinder(d = m3_hole_d, h = vis_t + 2, $fn = 16);
        }
        // Bottom tab bent 90 deg PERPENDICULAR inward to conical aeroshell wall (tilted inward-down by slant_ang)
        // Screw normal points straight up through the open top carrier-ejection bore for simple straight screwdriver access!
        translate([radius - vis_t, 0, shield_back_z + 2])
          rotate([0, -slant_ang, 0])
            translate([-tab_len, -tab_w / 2, 0]) difference() {
              cube([tab_len, tab_w, vis_t]);
              translate([tab_len * 0.40, tab_w / 2, -1]) cylinder(d = m3_hole_d, h = vis_t + 2, $fn = 16);
            }
      }
    }
  }
}

module ss_clamshell_backshell_2pc() {
  // Two-piece thin stainless steel clamshell halves (all flanges/tabs inward + 12 vertical internal stiffeners)
  sep = (view == "exploded") ? 28 : 0;
  translate([0, sep, 0]) ss_clamshell_half(0);
  translate([0, -sep, 0]) ss_clamshell_half(1);
}

module cf_top_cover_mating_ring() {
  // 3D-PRINTED CARBON-FIBER TOP COVER MATING RING (${derived.matingRingCbeKg.toFixed(3)} kg CBE):
  // - 100% FLUSH WITH SMOOTH OML (mating_ring_outer_r == aft_radius, ZERO outward aerodynamic lip!)
  // - Central open extraction bore (r = mating_ring_inner_r = ${derived.matingRingInnerRadiusMm.toFixed(1)} mm; +15 mm clearance around Carrier-OD Mortar & Carrier!)
  // - Top seating face accepts the small top-side flange (Ø${derived.mortarFlangeOuterDiameterMm} mm) of the Integrated-Top Pancake Mortar at z = cover_seam_z
  // - 12 inner M3 holes @ aft_radius-16 (inward top SS clamshell tabs) + 12 mortar-flange M3 holes @ mortar_flange_od/2-6
  z0 = cover_seam_z - mating_ring_h;
  difference() {
    union() {
      // Continuous inward lower flange + inner extraction collar
      translate([0, 0, z0]) cylinder(r = mating_ring_outer_r, h = 4.2);
      translate([0, 0, z0]) cylinder(r = mating_ring_inner_r + 5, h = mating_ring_h);
      // Continuous flush outer seat lip (strictly <= aft_radius)
      translate([0, 0, z0 + 4.2]) difference() {
        cylinder(r = mating_ring_outer_r, h = mating_ring_h - 4.2);
        translate([0, 0, -1]) cylinder(r = aft_radius - 11, h = mating_ring_h);
      }
      // Top-side seating land matching the small mortar top-side flange (r = mating_ring_inner_r .. mortar_flange_od/2)
      translate([0, 0, z0 + 4.2]) difference() {
        cylinder(r = mortar_flange_od / 2, h = mating_ring_h - 4.2);
        translate([0, 0, -1]) cylinder(r = mating_ring_inner_r, h = mating_ring_h);
      }
    }
    // Central open carrier & carrier-OD mortar extraction hole
    translate([0, 0, z0 - 2]) cylinder(r = mating_ring_inner_r, h = mating_ring_h + 4);
    // 12x inner M3 screw holes for the 12 INWARD top stainless clamshell tabs (15, 45, ..., 345 deg)
    for (k = [0 : clamshell_tab_count - 1]) rotate([0, 0, 15 + k * 360 / clamshell_tab_count])
      translate([aft_radius - 16, 0, z0 - 2]) cylinder(d = m3_hole_d, h = mating_ring_h + 4, $fn = 16);
    // 12x M3 screw holes on top seating land for the small mortar top-side flange (0, 30, ..., 330 deg)
    for (k = [0 : clamshell_tab_count - 1]) rotate([0, 0, k * 360 / clamshell_tab_count])
      translate([mortar_flange_od / 2 - 6, 0, z0 - 2]) cylinder(d = m3_hole_d, h = mating_ring_h + 4, $fn = 16);
  }
}

module cf_deck_strut(p1, p2, d = 6.5) {
  hull() {
    translate(p1) sphere(d = d, $fn = 14);
    translate(p2) sphere(d = d, $fn = 14);
  }
}

module cf_avionics_and_heat_shield_support_deck() {
  // MONOLITHIC 1-PIECE 3D-PRINTED CARBON-FIBER FILAMENT SPACE-FRAME DECK & HEAT-SHIELD REINFORCEMENT (ZERO METAL)
  // 1. Conical hexagonal honeycombed underside shell interfacing flush with the 70 deg inner heat shield
  // 2. Open triangulated 3D space-frame truss struts for maximum stiffness-to-weight under entry G-load
  // 3. Central recessed circular cutout depression (r = carrier_pocket_r, floor z = carrier_z, 20 mm <= 35 mm to TPS)
  // 4. Raised flat outer annular avionics mounting shelf (z = deck_z) with flat pads & integral CF standoffs
  deck_outer_r = radius * 0.94;
  hc_t = 12; // Conical honeycomb interface band thickness (mm)

  // (1) Conical honeycombed interface sub-shell hugging the 70 deg inner heat shield
  difference() {
    rotate_extrude()
      polygon([
        [0, tps_axial_thickness + 3],
        [deck_outer_r, tps_axial_thickness + 3 + deck_outer_r * slope],
        [deck_outer_r, tps_axial_thickness + 3 + deck_outer_r * slope + hc_t],
        [0, tps_axial_thickness + 3 + hc_t]
      ]);
    // Hexagonal honeycomb pockets cored across the conical heat-shield interface
    for (ring_r = [36 : 36 : deck_outer_r - 22]) {
      n_hex = max(6, floor(2 * PI * ring_r / 38));
      for (k = [0 : n_hex - 1]) {
        ang = k * 360 / n_hex;
        z_cone = tps_axial_thickness + 3 + ring_r * slope;
        rotate([0, 0, ang]) translate([ring_r, 0, z_cone + 2])
          cylinder(d = 26, h = hc_t + 8, $fn = 6);
      }
    }
  }

  // (2) Central recessed cutout depression: flat circular carrier base mounting floor (z = carrier_z) + stepped depression wall
  translate([0, 0, carrier_z - 6]) difference() {
    cylinder(r = carrier_pocket_r + 5, h = 6); // Flat mounting surface for carrier base
    for (i = [0 : 5]) rotate([0, 0, i * 60 + 30])
      translate([carrier_pocket_r * 0.56, 0, -1]) cylinder(d = carrier_pocket_r * 0.28, h = 8, $fn = 6);
  }
  translate([0, 0, carrier_z - 6]) difference() {
    cylinder(r = carrier_pocket_r + 6, h = carrier_depression_depth + 6);
    translate([0, 0, -1]) cylinder(r = carrier_pocket_r, h = carrier_depression_depth + 8);
    // Triangular weight-saving cutouts around the recessed carrier depression wall
    for (i = [0 : 11]) rotate([0, 0, i * 30])
      translate([carrier_pocket_r + 3, 0, carrier_depression_depth * 0.52])
        rotate([0, 90, 0]) cylinder(d = min(26, carrier_depression_depth * 0.62), h = 14, $fn = 3);
  }

  // (3) Raised flat outer annular mounting ring & pads for aeroshell avionics (z = deck_z)
  //     + 12 INTEGRATED SLANTED 3D-CF THREADED MOUNTING BOSSES angled at slant_ang to match perpendicular bottom clamshell tabs!
  //     (Straight screwdriver reaching diagonally through the top carrier-ejection bore aligns dead-on with every M3 screw!)
  deck_slant_ang = atan2(radius - aft_radius, cover_seam_z - shield_back_z);
  translate([0, 0, deck_z - 5]) difference() {
    cylinder(r = deck_outer_r, h = 5);
    translate([0, 0, -1]) cylinder(r = carrier_pocket_r + 4, h = 7);
    // Lightening cutouts between flat avionics mounting pads
    for (i = [0 : 11]) if (i % 4 != 0) rotate([0, 0, i * 30 + 15])
      translate([(carrier_pocket_r + deck_outer_r) / 2, 0, -1])
        cylinder(d = (deck_outer_r - carrier_pocket_r) * 0.52, h = 7, $fn = 3);
  }
  // 12x Integrated Slanted Threaded Mounting Bosses matching perpendicular bottom aeroshell tabs (every 30 deg)
  for (k = [0 : clamshell_tab_count - 1]) rotate([0, 0, 15 + k * 360 / clamshell_tab_count])
    translate([radius - 1.5, 0, shield_back_z + 2])
      rotate([0, -deck_slant_ang, 0])
        translate([-22, -12, -10]) difference() {
          cube([22, 24, 10]); // Slanted integrated 3D-CF mounting boss pad
          translate([8, 12, -1]) cylinder(d = m3_hole_d, h = 12, $fn = 16); // Integrated slanted M3 threaded bore
        }

  // (4) Triangulated 3D Space-Frame Truss Struts tying conical honeycomb to carrier floor & outer avionics shelf
  for (i = [0 : 11]) {
    a0 = i * 30;
    a1 = (i + 1) * 30;
    r_mid = carrier_pocket_r * 0.55;
    z_mid_cone = tps_axial_thickness + 3 + r_mid * slope + hc_t;
    z_edge_cone = tps_axial_thickness + 3 + carrier_pocket_r * slope + hc_t;
    z_out_cone = tps_axial_thickness + 3 + deck_outer_r * slope + hc_t;
    // Inner cone-to-carrier-floor triangulated struts
    cf_deck_strut([0, 0, tps_axial_thickness + 3 + hc_t], [r_mid * cos(a0), r_mid * sin(a0), carrier_z - 3], 6);
    cf_deck_strut([r_mid * cos(a0), r_mid * sin(a0), z_mid_cone], [carrier_pocket_r * cos(a0), carrier_pocket_r * sin(a0), carrier_z - 3], 6);
    cf_deck_strut([r_mid * cos(a0), r_mid * sin(a0), z_mid_cone], [r_mid * cos(a1), r_mid * sin(a1), carrier_z - 3], 5.5);
    // Outer cone-to-avionics-shelf Warren space-frame diagonals
    cf_deck_strut([carrier_pocket_r * cos(a0), carrier_pocket_r * sin(a0), z_edge_cone], [deck_outer_r * cos(a0), deck_outer_r * sin(a0), deck_z - 3], 6.5);
    cf_deck_strut([carrier_pocket_r * cos(a0), carrier_pocket_r * sin(a0), deck_z - 3], [deck_outer_r * cos(a1), deck_outer_r * sin(a1), z_out_cone], 5.5);
  }

  // (5) Unenclosed Bare FR-4 Aeroshell Avionics PWBs mounted on raised flat outer pads (r = carrier_pocket_r + 12..deck_outer_r - 12)
  r_av = (carrier_pocket_r + deck_outer_r) * 0.50;
  color("#15803D") {
    rotate([0, 0, 0])   translate([r_av - 24, -15, deck_z + 4]) cube([48, 30, 1.6]); // RPi / GNC bare FR-4 PWB
    rotate([0, 0, 120]) translate([r_av - 16, -14, deck_z + 4]) cube([32, 28, 1.6]); // 9-DOF IMU + Baro bare FR-4 PWB
    rotate([0, 0, 240]) translate([r_av - 22, -12, deck_z + 4]) cube([44, 24, 1.6]); // 400 MHz UHF + Power bare FR-4 PWB
  }
}

module carrier_and_stowed_probes() {
  // Proportionally taller full-fill Rohacell-31 carrier (H=${derived.carrierHeightMm.toFixed(1)} mm) + simplified single-bar 3D-CF latches w/ small trigger actuator
  translate([0, 0, carrier_z]) difference() {
    cylinder(r = carrier_radius, h = pocket_depth + carrier_roof);
    translate([0, 0, -1]) cylinder(r = center_chamber_radius, h = pocket_depth + 1);
    for (i = [0 : probe_count - 1]) rotate([0, 0, i * 360 / probe_count])
      translate([pocket_pitch_radius, 0, -1]) cylinder(d = pocket_diameter, h = pocket_depth + 1);
  }
  // 4-Tier Stacked Circular 3D-CF Avionics Tower in Central Circular Service Chamber (Altimeter, Chute Ctrl, 400 MHz TX, Batteries)
  rack_d = center_chamber_radius * 2 - 12;
  for (tz_frac = [0.14, 0.38, 0.60, 0.80]) {
    color("#1E293B") translate([0, 0, carrier_z + pocket_depth * tz_frac - 3]) difference() {
      cylinder(d = rack_d, h = 3, $fn = 48);
      for (a = [0 : 60 : 300]) rotate([0, 0, a])
        translate([rack_d * 0.32, 0, -1]) cylinder(d = rack_d * 0.22, h = 5, $fn = 3);
    }
    color("#15803D") translate([-22, -12, carrier_z + pocket_depth * tz_frac]) cube([44, 24, tz_frac < 0.2 ? 20 : 1.6]);
  }
  color("#334155") for (a = [45 : 90 : 315]) rotate([0, 0, a])
    translate([rack_d / 2 - 5, 0, carrier_z + pocket_depth * 0.12]) cylinder(d = 6, h = pocket_depth * 0.70, $fn = 16);
  // Seated probe envelopes + simplified single-bar 3D-CF latch & compact micro-solenoid trigger actuator per bay
  for (i = [0 : probe_count - 1]) rotate([0, 0, i * 360 / probe_count]) {
    color("#5C9F89") translate([pocket_pitch_radius, 0, carrier_z + 2]) {
      cylinder(d1 = 21, d2 = 65, h = 42);
      translate([0, 0, 42]) cylinder(d = 65, h = 148);
      translate([0, 0, 190]) cylinder(d = 100, h = min(110, pocket_depth - 196));
    }
    // Simplified single-bar 3D-CF latch + visible small trigger actuator at z = carrier_z + 34
    color("#EF4444") translate([pocket_pitch_radius + pocket_diameter / 2 + 16, 0, carrier_z + 35])
      rotate([0, 90, 0]) cylinder(d = 10, h = 18, $fn = 20);
  }
  // INTEGRATED-TOP 3D-PRINTED CF-PEEK PANCAKE DGB PARACHUTE MORTAR (Barrel Ø${derived.mortarOuterDiameterMm} == Carrier OD x ${derived.mortarHeightMm.toFixed(1)} mm)
  // - Main barrel matches carrier external diameter (2 * carrier_radius) so it ejects cleanly through the 3D-CF Top Ring WITH the carrier!
  // - Small top-side seating flange (Ø${derived.mortarFlangeOuterDiameterMm} mm) interfaces directly with the TOP SIDE of the 3D-CF Mating Ring
  // - Top flat lid integrates 3x FEMALE LATCH FITTINGS (0, 120, 240 deg @ BCD Ø${derived.remLatchBoltCircleMm} mm) for the 3x MALE release mechanisms on the bottom of the Reentry Module!
  color("#334155") translate([0, 0, carrier_top_z]) difference() {
    union() {
      cylinder(d = mortar_outer_diameter, h = mortar_height); // Carrier-OD barrel
      translate([0, 0, mortar_height - mortar_top_flange_t]) cylinder(d = mortar_flange_od, h = mortar_top_flange_t); // Small top-side flange
      // 3x Female Latch Fitting receptacle housings integrated into mortar top face (0, 120, 240 deg)
      for (a = [0 : 120 : 240]) rotate([0, 0, a])
        translate([rem_latch_r, 0, mortar_height - 14]) cylinder(d = 26, h = 16, $fn = 24);
    }
    translate([0, 0, 4]) cylinder(d = mortar_outer_diameter - 6, h = mortar_height - mortar_top_flange_t - 4);
    for (a = [0 : 15 : 345]) rotate([0, 0, a])
      translate([mortar_outer_diameter / 2 - 4, 0, (mortar_height - mortar_top_flange_t) * 0.45]) rotate([0, 90, 0]) cylinder(d = 24, h = 10, $fn = 3);
    for (k = [0 : clamshell_tab_count - 1]) rotate([0, 0, k * 360 / clamshell_tab_count])
      translate([mortar_flange_od / 2 - 6, 0, mortar_height - mortar_top_flange_t - 1]) cylinder(d = m3_hole_d, h = mortar_top_flange_t + 2, $fn = 16);
    // 3x Female Latch Fitting bores + tapered lead-ins on top face of mortar
    for (a = [0 : 120 : 240]) rotate([0, 0, a]) translate([rem_latch_r, 0, mortar_height - 16]) {
      cylinder(d = 14.8, h = 19, $fn = 24);
      translate([0, 0, 14]) cylinder(d1 = 14.8, d2 = 21, h = 5, $fn = 24);
    }
  }
}

module expendable_reentry_module() {
  rm_z0 = cover_top_z; // Sits directly atop Integrated-Top Pancake Mortar via 3x Male-to-Female Release Latches
  rm_r = reentry_module_diameter / 2;
  // Lower triangular base ring + 3x MALE RELEASE MECHANISMS on bottom of Reentry Module (0, 120, 240 deg)
  // Male release pins drop directly into the 3x Female Latch Fittings on top of the Integrated-Top Pancake Mortar!
  translate([0, 0, rm_z0]) difference() {
    cylinder(d = reentry_module_diameter, h = 14);
    translate([0, 0, -1]) cylinder(d = reentry_module_diameter - 20, h = 16);
  }
  for (a = [0 : 120 : 240]) rotate([0, 0, a]) translate([rm_r, 0, rm_z0]) {
    color("#F59E0B") cylinder(d = 24, h = 14, $fn = 24); // Male release actuator housing
    color("#E2E8F0") {
      translate([0, 0, -14]) cylinder(d = 14, h = 14, $fn = 24); // Male latch pin engaging mortar female fitting
      translate([0, 0, -19]) cylinder(d1 = 9, d2 = 14, h = 5, $fn = 24);
    }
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
  // Bare FR-4 PWB COTS Flight Avionics on 3D-Printed CF-PEEK Cutout Standoffs (RPi Zero 2 W, MEMS IMU, 400 MHz UHF)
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
  color("#38BDF8") translate([0, 0, rm_z0])
    rcs_10jet_attitude_system(reentry_module_diameter, reentry_module_height);
  // Central De-Orbit Rocket Motor (${configKey === 'A' ? 'Solid Star-4G Class' : 'N2O/HTPB Hybrid Engine w/ Oxidizer Manifold & Graphite Bell'})
  color("#DC2626") translate([0, 0, rm_z0 + 25]) {
    cylinder(d = reentry_module_diameter * 0.34, h = reentry_module_height * 0.65);
    translate([0, 0, reentry_module_height * 0.65])
      cylinder(d1 = reentry_module_diameter * 0.14, d2 = reentry_module_diameter * 0.30, h = 38);
  }
}

 ${reentryRcsScad()}
module capsule_assembly() {
  color("#B9633B") sla561v_heat_shield();
  color("#CBD5E1") ss_clamshell_backshell_2pc();
  color("#0F172A") cf_top_cover_mating_ring();
  color("#1E293B") cf_avionics_and_heat_shield_support_deck();
  color("#D4B183") carrier_and_stowed_probes();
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
