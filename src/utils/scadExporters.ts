import type {
  FlightSimulationResult,
  FreyaSimulationState,
  ScadViewMode,
} from '../types/freya';
import {
  buildReentryGates,
  computeLiveReentryMetrics,
  computeTotalStackHeightMm,
  renderScadBlueprintToCanvas,
  type BlueprintOverlayFlags,
} from './scadBlueprintRenderer';
import { ensureCotsImagesLoading } from './cotsPwbAssets';

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface Triangle {
  a: Vec3;
  b: Vec3;
  c: Vec3;
}

interface RZPoint {
  r: number;
  z: number;
}

export interface StlPartSummary {
  index: number;
  solidName: string;
  label: string;
  category: 'Aeroshell' | 'Carrier' | 'Reentry Module' | 'Science Probe';
  quantityInVehicle: number;
  realDimsMm: [number, number, number]; // [X, Y, Z] full-scale 1:1 mm
  scaledDimsMm: [number, number, number]; // [X, Y, Z] 200 mm kit scale mm
  triangleCount?: number;
}

export interface MultiPartStlSummary {
  totalStackHeightMm: number;
  targetStackHeightMm: number;
  scaleFactor: number;
  scaleRatioInv: number;
  partCount: number;
  parts: StlPartSummary[];
}

export interface MultiPartStlResult extends MultiPartStlSummary {
  stlText: string;
  filename: string;
  totalTriangles: number;
  plateFootprintMm: [number, number];
}

const PDF_SHEETS: { mode: ScadViewMode; code: string; title: string }[] = [
  { mode: 'section', code: 'SHEET 01/10', title: 'Capsule 3-View Section A-A (Tri-Truss REM & Bare-PWB)' },
  { mode: 'exploded', code: 'SHEET 02/10', title: 'Capsule 3-View Exploded Axial Stack & 3D Iso' },
  { mode: 'assembled', code: 'SHEET 03/10', title: 'Capsule 3-View Outer Mold Line (OML) Elevation' },
  { mode: 'carrier', code: 'SHEET 04/10', title: 'Probe Carrier 3-View Plan, Section A-A & 3D Iso' },
  { mode: 'probe', code: 'SHEET 05/10', title: 'Science Probe Rev C Section, Bare-PWB & Kinematics' },
  { mode: 'reentry_module', code: 'SHEET 06/10', title: 'Reentry Module 3-View Tri-Truss Space Frame & 8-Jet RCS' },
  { mode: 'carrier_release', code: 'SHEET 07/10', title: 'Carrier Release 3-View Detail A, Detail B & Plan C-C' },
  { mode: 'probe_mech', code: 'SHEET 08/10', title: 'Science Probe 3-Panel Integral Mechanisms Detail' },
  { mode: 'loc_chip', code: 'SHEET 09/10', title: 'Lab-on-Chip 30×12 mm Optical Cartridge (Appendix A)' },
  { mode: 'reentry2d', code: 'SHEET 10/10', title: 'Orbital Reentry 2D End-to-End Mission Blueprint' },
];

// ============================================================================
// 1. MULTI-PAGE ENGINEERING PDF GENERATOR (ALL 10 SCAD BLUEPRINTS + TABLES)
// ============================================================================

export async function exportAllScadToPdf(
  state: FreyaSimulationState,
  sim: FlightSimulationResult,
  overlays: BlueprintOverlayFlags
): Promise<string> {
  await ensureCotsImagesLoading();
  const { jsPDF } = await import('jspdf');
  const { configKey, scad, mission: m, flight: f, entryDesign: ed } = state;
  const derived = sim.scadDerived;
  const live = computeLiveReentryMetrics(state, sim);
  const stlSummary = getMultiPartStlSummary(state, sim);
  const gates = buildReentryGates(state, sim);
  const passCount = derived.assertions.filter((a) => a.passed).length;

  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageW = 297;
  const pageH = 210;

  // --------------------------------------------------------------------------
  // PAGE 1: COVER SHEET, MASTER DIMENSIONS TABLE & 12-ASSERTION VERIFICATION
  // --------------------------------------------------------------------------
  pdf.setFillColor(8, 16, 28);
  pdf.rect(0, 0, pageW, 24, 'F');
  pdf.setFillColor(234, 88, 12);
  pdf.rect(0, 24, pageW, 1.4, 'F');

  pdf.setTextColor(248, 250, 252);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(13.5);
  pdf.text(
    `FREYA MARS MISSION — COMPLETE PARAMETRIC CAD BLUEPRINT PACKAGE (CONFIG ${configKey})`,
    8,
    10.5
  );

  pdf.setFont('courier', 'normal');
  pdf.setFontSize(7.8);
  pdf.setTextColor(148, 163, 184);
  pdf.text(
    `SRS DOC: FREYA-SRS-FDS001-R10  |  WET MASS: ${m.wetKg.toFixed(3)} kg  |  ${m.count}x ${m.probeKg.toFixed(3)} kg PROBES  |  SCAD ASSERTIONS: ${passCount}/${derived.assertions.length} ${derived.allPassed ? 'PASS' : 'CHECK'}`,
    8,
    16.5
  );
  pdf.text(
    `FULL AXIAL STACK (HEAT SHIELD APEX TO REENTRY BELL EXIT): ${stlSummary.totalStackHeightMm.toFixed(1)} mm  |  200 mm STL KIT SCALE: 1 : ${stlSummary.scaleRatioInv.toFixed(3)} (x${stlSummary.scaleFactor.toFixed(4)})`,
    8,
    21.2
  );

  // Left Column: Master Dimensional Schedule (1:1 mm & 200 mm STL Print Scale)
  const leftX = 8;
  const leftW = 134;
  let y = 31;

  pdf.setFillColor(15, 23, 42);
  pdf.rect(leftX, y, leftW, 6.2, 'F');
  pdf.setTextColor(248, 250, 252);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.2);
  pdf.text('MASTER DIMENSIONAL SCHEDULE (1:1 FULL SCALE & 200 mm STL PRINT SCALE)', leftX + 2.5, y + 4.2);
  y += 6.2;

  const sf = stlSummary.scaleFactor;
  const masterDims: [string, string, string][] = [
    ['Total Axial Stack (Shield Apex -> Bell Exit)', `${stlSummary.totalStackHeightMm.toFixed(1)} mm`, '200.00 mm'],
    ['70° Sphere-Cone Capsule Diameter (D)', `${derived.diameterMm.toFixed(1)} mm`, `${(derived.diameterMm * sf).toFixed(2)} mm`],
    ['Capsule Height (H = 0.75·D)', `${derived.capsuleHeightMm.toFixed(1)} mm`, `${(derived.capsuleHeightMm * sf).toFixed(2)} mm`],
    ['SLA-561V Heat Shield Axial Thickness', `${derived.tpsAxialThicknessMm.toFixed(1)} mm`, `${(derived.tpsAxialThicknessMm * sf).toFixed(2)} mm`],
    ['Heat Shield Shoulder Z / Deck Z', `${derived.shoulderZMm.toFixed(1)} / ${derived.deckZMm.toFixed(1)} mm`, `${(derived.shoulderZMm * sf).toFixed(2)} / ${(derived.deckZMm * sf).toFixed(2)} mm`],
    ['Aft Backshell Diameter / Cover Height', `Ø${(derived.aftRadiusMm * 2).toFixed(1)} × ${scad.coverHeightMm.toFixed(0)} mm`, `Ø${(derived.aftRadiusMm * 2 * sf).toFixed(2)} × ${(scad.coverHeightMm * sf).toFixed(2)} mm`],
    ['CFRP Backshell Skin / Cover Wall', `${scad.backshellSkinMm.toFixed(1)} / ${scad.coverWallMm.toFixed(0)} mm`, `${(scad.backshellSkinMm * sf).toFixed(2)} / ${(scad.coverWallMm * sf).toFixed(2)} mm`],
    ['Reentry Module Skirt Ø × H (+28 mm Bell)', `Ø${scad.reentryModuleDiameterMm.toFixed(0)} × ${scad.reentryModuleHeightMm.toFixed(0)} mm`, `Ø${(scad.reentryModuleDiameterMm * sf).toFixed(2)} × ${(scad.reentryModuleHeightMm * sf).toFixed(2)} mm`],
    ['2× Right-Sized N₂ COPV Tank (Each)', `Ø${derived.n2TankOuterDiameterMm.toFixed(1)} × ${derived.n2TankLengthMm.toFixed(1)} mm`, `Ø${(derived.n2TankOuterDiameterMm * sf).toFixed(2)} × ${(derived.n2TankLengthMm * sf).toFixed(2)} mm`],
    ['Probe Carrier Outer Ø × Pocket Depth', `Ø${(scad.carrierRadiusMm * 2).toFixed(0)} × ${scad.pocketDepthMm.toFixed(0)} mm`, `Ø${(scad.carrierRadiusMm * 2 * sf).toFixed(2)} × ${(scad.pocketDepthMm * sf).toFixed(2)} mm`],
    ['Probe Pocket Pitch Ø / Pocket Bore Ø', `Ø${(scad.pocketPitchRadiusMm * 2).toFixed(0)} / Ø${scad.pocketDiameterMm.toFixed(0)} mm`, `Ø${(scad.pocketPitchRadiusMm * 2 * sf).toFixed(2)} / Ø${(scad.pocketDiameterMm * sf).toFixed(2)} mm`],
    ['Wide Pancake DGB Parachute Mortar', `Ø${derived.mortarOuterDiameterMm.toFixed(0)} × ${derived.mortarHeightMm.toFixed(0)} mm (${derived.mortarVolumeL.toFixed(1)} L)`, `Ø${(derived.mortarOuterDiameterMm * sf).toFixed(2)} × ${(derived.mortarHeightMm * sf).toFixed(2)} mm`],
    ['Central Bare-PWB Avionics Bay Ø', `Ø${(scad.centerChamberRadiusMm * 2).toFixed(0)} mm (freed full H)`, `Ø${(scad.centerChamberRadiusMm * 2 * sf).toFixed(2)} mm`],
    ['Science Probe Total L (Upper / Lower)', `${derived.probeTotalLengthMm.toFixed(0)} mm (${scad.probeUpperLengthMm}/${scad.probeLowerLengthMm})`, `${(derived.probeTotalLengthMm * sf).toFixed(2)} mm`],
    ['Probe Stepped Outer Ø (Upper / Lower)', `Ø${scad.probeUpperDiameterMm.toFixed(0)} / Ø${scad.probeLowerDiameterMm.toFixed(0)} mm`, `Ø${(scad.probeUpperDiameterMm * sf).toFixed(2)} / Ø${(scad.probeLowerDiameterMm * sf).toFixed(2)} mm`],
    ['Ti-6Al-4V Nose Cone Length / Tip Ø', `${scad.probeNoseLengthMm.toFixed(0)} mm / Ø21.0 mm`, `${(scad.probeNoseLengthMm * sf).toFixed(2)} / Ø${(21 * sf).toFixed(2)} mm`],
    ['Shortened Auger Length / Stroke / Ø', `${scad.augerLengthMm.toFixed(0)} / ${scad.augerStrokeMm.toFixed(0)} / Ø${scad.augerDiameterMm.toFixed(0)} mm`, `${(scad.augerLengthMm * sf).toFixed(2)} / ${(scad.augerStrokeMm * sf).toFixed(2)} mm`],
    ['Spline Drive Hub Z / Drogue Bay Floor Z', `z=${scad.driveHubZMm.toFixed(0)} / z=${(derived.probeTotalLengthMm - 22).toFixed(0)} mm`, `z=${(scad.driveHubZMm * sf).toFixed(2)} / z=${((derived.probeTotalLengthMm - 22) * sf).toFixed(2)} mm`],
    ['7-Tube Carousel Pitch Ø / Vial Ø × H', `Ø${(scad.tubeCircleRadiusMm * 2).toFixed(0)} / Ø${scad.tubeDiameterMm.toFixed(0)}×${scad.tubeHeightMm.toFixed(0)} mm`, `Ø${(scad.tubeCircleRadiusMm * 2 * sf).toFixed(2)} / Ø${(scad.tubeDiameterMm * sf).toFixed(2)} mm`],
    ['Sample Scraper Z / Static CG Ratio', `z=${scad.scraperZMm.toFixed(0)} mm / ${ed.cgD.toFixed(3)}D`, `z=${(scad.scraperZMm * sf).toFixed(2)} mm`],
  ];

  // Table header
  pdf.setFillColor(241, 245, 249);
  pdf.rect(leftX, y, leftW, 5.2, 'F');
  pdf.setTextColor(30, 41, 59);
  pdf.setFont('courier', 'bold');
  pdf.setFontSize(6.8);
  pdf.text('PARAMETER', leftX + 2, y + 3.6);
  pdf.text('1:1 FLIGHT', leftX + 86, y + 3.6);
  pdf.text('200mm STL', leftX + 114, y + 3.6);
  y += 5.2;

  masterDims.forEach(([label, fullVal, scaledVal], idx) => {
    if (idx % 2 === 1) {
      pdf.setFillColor(248, 250, 252);
      pdf.rect(leftX, y, leftW, 5.5, 'F');
    }
    pdf.setDrawColor(226, 232, 240);
    pdf.line(leftX, y + 5.5, leftX + leftW, y + 5.5);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.9);
    pdf.setTextColor(30, 41, 59);
    pdf.text(label, leftX + 2, y + 3.8);

    pdf.setFont('courier', 'bold');
    pdf.setFontSize(6.7);
    pdf.setTextColor(15, 23, 42);
    pdf.text(fullVal, leftX + 86, y + 3.8);

    pdf.setTextColor(194, 65, 12);
    pdf.text(scaledVal, leftX + 114, y + 3.8);
    y += 5.5;
  });

  // Right Column: 12-Assertion OpenSCAD Clearance Table + Drawing Index
  const rightX = 148;
  const rightW = pageW - rightX - 8;
  let ry = 31;

  pdf.setFillColor(15, 23, 42);
  pdf.rect(rightX, ry, rightW, 6.2, 'F');
  pdf.setTextColor(248, 250, 252);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.2);
  pdf.text(`LIVE OPENSCAD GEOMETRIC ASSERTIONS (${derived.assertions.length} HARD CLEARANCE CHECKS)`, rightX + 2.5, ry + 4.2);
  ry += 6.2;

  pdf.setFillColor(241, 245, 249);
  pdf.rect(rightX, ry, rightW, 4.8, 'F');
  pdf.setTextColor(30, 41, 59);
  pdf.setFont('courier', 'bold');
  pdf.setFontSize(6.4);
  pdf.text('ID', rightX + 1.5, ry + 3.4);
  pdf.text('CHECK', rightX + 17, ry + 3.4);
  pdf.text('MEASURED', rightX + 84, ry + 3.4);
  pdf.text('MARGIN', rightX + 111, ry + 3.4);
  pdf.text('STAT', rightX + 129, ry + 3.4);
  ry += 4.8;

  const rowH = derived.assertions.length > 12 ? 5.0 : 6.0;
  derived.assertions.forEach((a, idx) => {
    if (idx % 2 === 1) {
      pdf.setFillColor(248, 250, 252);
      pdf.rect(rightX, ry, rightW, rowH, 'F');
    }
    pdf.setDrawColor(226, 232, 240);
    pdf.line(rightX, ry + rowH, rightX + rightW, ry + rowH);

    pdf.setFont('courier', 'bold');
    pdf.setFontSize(6.3);
    pdf.setTextColor(15, 23, 42);
    pdf.text(a.id, rightX + 1.5, ry + rowH * 0.68);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.3);
    pdf.setTextColor(30, 41, 59);
    const shortLabel = a.label.length > 36 ? `${a.label.slice(0, 35)}…` : a.label;
    pdf.text(shortLabel, rightX + 17, ry + rowH * 0.68);

    pdf.setFont('courier', 'normal');
    pdf.setFontSize(6.1);
    pdf.text(a.measuredText.slice(0, 16), rightX + 84, ry + rowH * 0.68);

    const sign = a.marginMm >= 0 ? '+' : '';
    pdf.text(`${sign}${a.marginMm.toFixed(1)}mm`, rightX + 111, ry + rowH * 0.68);

    pdf.setFont('courier', 'bold');
    if (a.passed) pdf.setTextColor(5, 150, 105);
    else pdf.setTextColor(220, 38, 38);
    pdf.text(a.passed ? 'PASS' : 'FAIL', rightX + 129, ry + rowH * 0.68);
    ry += rowH;
  });

  // Drawing Sheet Index on bottom-right of Page 1
  ry += 3.5;
  pdf.setFillColor(15, 23, 42);
  pdf.rect(rightX, ry, rightW, 5.4, 'F');
  pdf.setTextColor(248, 250, 252);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.5);
  pdf.text('PACKAGE SHEET INDEX (12 LANDSCAPE A4 PAGES)', rightX + 2.5, ry + 3.8);
  ry += 5.8;

  const indexLines = [
    `PAGE 01 : Cover Sheet, Master Dimensional Schedule (1:1 & 200mm STL) & ${derived.assertions.length} SCAD Assertions`,
    ...PDF_SHEETS.map((s, i) => `PAGE ${String(i + 2).padStart(2, '0')} : ${s.code} — ${s.title}`),
    'PAGE 12 : 8-Gate Orbital Reentry Physics Equations & Live-Substituted Engineering Sheet',
  ];
  pdf.setFont('courier', 'normal');
  pdf.setFontSize(6.4);
  pdf.setTextColor(51, 65, 85);
  indexLines.forEach((line) => {
    pdf.text(line, rightX + 2, ry + 3.0);
    ry += 4.3;
  });

  // Footer Summary Banner on Page 1
  pdf.setFillColor(241, 245, 249);
  pdf.setDrawColor(203, 213, 225);
  pdf.rect(8, 178, pageW - 16, 23, 'FD');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.6);
  pdf.setTextColor(15, 23, 42);
  pdf.text('SYNCHRONIZED FLIGHT, MASS & 3D-PRINTABLE MULTI-PART STL SUMMARY', 11, 183.5);
  pdf.setFont('courier', 'normal');
  pdf.setFontSize(6.8);
  pdf.setTextColor(51, 65, 85);
  pdf.text(
    `ORBIT/ENTRY: ${m.orbitKm} km -> EI 125 km @ ${live.entryV.toFixed(0)} m/s, FPA ${live.fpaDeg.toFixed(2)} deg | Peak q = ${(live.peakQWm2 / 1e4).toFixed(2)} W/cm^2 | Peak Decel = ${live.peakDecelG.toFixed(2)} g0 | Bulk TPS = ${live.bulkTempC.toFixed(1)} C (Rem ${live.remTpsMm.toFixed(1)} mm)`,
    11,
    189
  );
  pdf.text(
    `PROPULSION & N2: De-orbit dV = ${sim.requiredDv.toFixed(1)} m/s (m_p = ${sim.propellantUsedKg.toFixed(3)} kg) | Right-Sized N2 = ${live.n2TotalG.toFixed(2)} g (+20% MGA + ${live.n2HeelG.toFixed(2)} g heel, ${sim.gas.effectiveTankLitres.toFixed(4)} L) | Miss = ${live.missKm.toFixed(1)} km`,
    11,
    193.8
  );
  pdf.text(
    `COMPANION STL KIT: ${stlSummary.partCount} unique watertight parts (1 each of every FREYA component) scaled uniformly by x${stlSummary.scaleFactor.toFixed(5)} so Heat Shield Apex -> Reentry Bell Exit = 200.00 mm.`,
    11,
    198.6
  );

  // --------------------------------------------------------------------------
  // PAGES 2–10: ALL 9 HIGH-RESOLUTION CAD BLUEPRINT SHEETS
  // --------------------------------------------------------------------------
  const offCanvas = document.createElement('canvas');
  const canvasW = 1680;
  const canvasH = 1040;
  offCanvas.width = canvasW;
  offCanvas.height = canvasH;
  const offCtx = offCanvas.getContext('2d');

  if (offCtx) {
    for (let i = 0; i < PDF_SHEETS.length; i++) {
      const sheet = PDF_SHEETS[i];
      pdf.addPage('a4', 'landscape');

      // Dark blueprint sheet backdrop
      pdf.setFillColor(8, 16, 28);
      pdf.rect(0, 0, pageW, pageH, 'F');

      // Subtle top page strip
      pdf.setFont('courier', 'bold');
      pdf.setFontSize(7.2);
      pdf.setTextColor(148, 163, 184);
      pdf.text(
        `FREYA-SRS-FDS001-R10  ·  CONFIG ${configKey}  ·  ${sheet.code}  ·  ${sheet.title.toUpperCase()}`,
        7,
        5.5
      );
      pdf.setTextColor(251, 146, 60);
      pdf.text(`PAGE ${i + 2} OF 11  |  200mm STL SCALE 1:${stlSummary.scaleRatioInv.toFixed(2)}`, pageW - 7, 5.5, {
        align: 'right',
      });

      // Render high-res blueprint onto offscreen canvas
      offCtx.setTransform(1, 0, 0, 1, 0, 0);
      renderScadBlueprintToCanvas(offCtx, canvasW, canvasH, sheet.mode, state, sim, overlays);
      const dataUrl = offCanvas.toDataURL('image/png');

      // Fit 1680x1040 into (pageW - 10) x (pageH - 12) preserving exact aspect ratio
      const availW = pageW - 10;
      const availH = pageH - 12;
      const imgAspect = canvasW / canvasH;
      let drawW = availW;
      let drawH = drawW / imgAspect;
      if (drawH > availH) {
        drawH = availH;
        drawW = drawH * imgAspect;
      }
      const dx = (pageW - drawW) / 2;
      const dy = 7.5 + (availH - drawH) / 2;
      pdf.addImage(dataUrl, 'PNG', dx, dy, drawW, drawH, undefined, 'FAST');
    }
  }

  // --------------------------------------------------------------------------
  // PAGE 11: 8-GATE ORBITAL REENTRY ENGINEERING FORMULAS & NOTES SHEET
  // --------------------------------------------------------------------------
  pdf.addPage('a4', 'landscape');
  pdf.setFillColor(8, 16, 28);
  pdf.rect(0, 0, pageW, 18, 'F');
  pdf.setFillColor(234, 88, 12);
  pdf.rect(0, 18, pageW, 1.2, 'F');

  pdf.setTextColor(248, 250, 252);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(12);
  pdf.text(`FREYA CONFIG ${configKey} — 8-GATE ORBITAL REENTRY FORMULAS & LIVE SUBSTITUTIONS`, 8, 9.5);
  pdf.setFont('courier', 'normal');
  pdf.setFontSize(7.5);
  pdf.setTextColor(148, 163, 184);
  pdf.text(
    `SYNCHRONIZED TO RK4 ENTRY, SUTTON-GRAVES + TAUBER-SUTTON TPS SOAK, PONCELET DURICRUST PENETRATION & ELECTRA UHF  |  PAGE 11 OF 11`,
    8,
    14.8
  );

  const cardGapX = 6;
  const cardGapY = 5.5;
  const cardW = (pageW - 16 - cardGapX) / 2;
  const cardH = 41;
  const startY = 23.5;

  gates.forEach((g, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const cx = 8 + col * (cardW + cardGapX);
    const cy = startY + row * (cardH + cardGapY);

    pdf.setFillColor(255, 255, 255);
    pdf.setDrawColor(203, 213, 225);
    pdf.rect(cx, cy, cardW, cardH, 'FD');

    // Header band
    pdf.setFillColor(241, 245, 249);
    pdf.rect(cx, cy, cardW, 7, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.0);
    pdf.setTextColor(15, 23, 42);
    pdf.text(`${g.gate} · ${g.title}`, cx + 2.5, cy + 4.8);
    pdf.setFont('courier', 'bold');
    pdf.setFontSize(7.0);
    pdf.setTextColor(194, 65, 12);
    pdf.text(g.req, cx + cardW - 2.5, cy + 4.8, { align: 'right' });

    // Formula dark box
    pdf.setFillColor(15, 23, 42);
    pdf.rect(cx + 2.5, cy + 9, cardW - 5, 7.2, 'F');
    pdf.setFont('courier', 'normal');
    pdf.setFontSize(6.9);
    pdf.setTextColor(252, 211, 77);
    pdf.text(g.formula.replace(/Δ/g, 'd').replace(/√/g, 'sqrt').replace(/ρ/g, 'rho').replace(/γ/g, 'gamma').replace(/σ/g, 'sigma').replace(/ε/g, 'eps').replace(/α/g, 'alpha').replace(/Σ/g, 'Sum').replace(/λ/g, 'lam').replace(/μ/g, 'mu').replace(/₀/g, '0').replace(/₁/g, '1').replace(/²/g, '^2').replace(/³/g, '^3').replace(/⁴/g, '^4').replace(/·/g, '*'), cx + 4, cy + 13.7);

    // Live values box
    pdf.setFillColor(236, 253, 245);
    pdf.setDrawColor(167, 243, 208);
    pdf.rect(cx + 2.5, cy + 17.8, cardW - 5, 7.4, 'FD');
    pdf.setFont('courier', 'bold');
    pdf.setFontSize(6.6);
    pdf.setTextColor(6, 95, 70);
    const liveClean = g.live
      .replace(/Δ/g, 'd')
      .replace(/γ/g, 'FPA')
      .replace(/β/g, 'beta')
      .replace(/×/g, 'x')
      .replace(/°/g, ' deg')
      .replace(/²/g, '^2')
      .replace(/₀/g, '0')
      .replace(/₂/g, '2');
    const liveLines = pdf.splitTextToSize(`LIVE: ${liveClean}`, cardW - 8);
    pdf.text(liveLines.slice(0, 2), cx + 4, cy + 21.4);

    // Engineering comment
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.0);
    pdf.setTextColor(51, 65, 85);
    const commentClean = g.comment.replace(/ω/g, 'w').replace(/Ø/g, 'D').replace(/×/g, 'x').replace(/’/g, "'").replace(/–/g, '-').replace(/°/g, ' deg').replace(/₂/g, '2');
    const cLines = pdf.splitTextToSize(commentClean, cardW - 5);
    pdf.text(cLines.slice(0, 3), cx + 2.5, cy + 29.4);
  });

  // Footer
  pdf.setFont('courier', 'normal');
  pdf.setFontSize(6.6);
  pdf.setTextColor(100, 116, 139);
  pdf.text(
    `FREYA MARS MISSION ENGINEERING LAB  |  ALL 9 SCAD BLUEPRINTS + MASTER DIMENSIONS + REENTRY FORMULAS  |  EXTRACTION ALT ${(f.extractionAltM / 1000).toFixed(1)} km`,
    8,
    206.5
  );

  const filename = `freya-config-${configKey.toLowerCase()}-all-scad-blueprints.pdf`;
  pdf.save(filename);
  return filename;
}

// ============================================================================
// 2. WATERTIGHT 3D MESH PRIMITIVES FOR MULTI-PART ASCII .STL GENERATION
// ============================================================================

function pushTri(tris: Triangle[], a: Vec3, b: Vec3, c: Vec3) {
  const ux = b.x - a.x;
  const uy = b.y - a.y;
  const uz = b.z - a.z;
  const vx = c.x - a.x;
  const vy = c.y - a.y;
  const vz = c.z - a.z;
  const nx = uy * vz - uz * vy;
  const ny = uz * vx - ux * vz;
  const nz = ux * vy - uy * vx;
  const area2 = Math.hypot(nx, ny, nz);
  if (!Number.isFinite(area2) || area2 < 1e-10) return;
  tris.push({ a, b, c });
}

/**
 * Revolves a closed 2D polygon in the (r, z) half-plane (r >= 0) around the Z axis.
 * Polygon MUST be wound counter-clockwise in (r, z) so T_theta x T_profile points outward.
 */
function addRevolvedSolid(
  tris: Triangle[],
  profile: RZPoint[],
  segs: number,
  cx = 0,
  cy = 0,
  cz = 0
) {
  const n = profile.length;
  if (n < 3) return;
  const dTheta = (Math.PI * 2) / segs;

  const pt = (p: RZPoint, angle: number): Vec3 => ({
    x: cx + p.r * Math.cos(angle),
    y: cy + p.r * Math.sin(angle),
    z: cz + p.z,
  });

  for (let s = 0; s < segs; s++) {
    const a0 = s * dTheta;
    const a1 = ((s + 1) % segs) * dTheta;
    for (let i = 0; i < n; i++) {
      const p0 = profile[i];
      const p1 = profile[(i + 1) % n];
      const r0Zero = p0.r <= 1e-6;
      const r1Zero = p1.r <= 1e-6;
      if (r0Zero && r1Zero) continue;

      const v00 = pt(p0, a0);
      const v01 = pt(p0, a1);
      const v10 = pt(p1, a0);
      const v11 = pt(p1, a1);

      if (r0Zero) {
        // Bottom/apex pinch at p0
        pushTri(tris, v00, v11, v10);
      } else if (r1Zero) {
        // Top/apex pinch at p1
        pushTri(tris, v00, v01, v11);
      } else {
        pushTri(tris, v00, v01, v11);
        pushTri(tris, v00, v11, v10);
      }
    }
  }
}

function addCylinder(
  tris: Triangle[],
  radius: number,
  z0: number,
  z1: number,
  segs: number,
  cx = 0,
  cy = 0
) {
  const profile: RZPoint[] = [
    { r: 0, z: z0 },
    { r: radius, z: z0 },
    { r: radius, z: z1 },
    { r: 0, z: z1 },
  ];
  addRevolvedSolid(tris, profile, segs, cx, cy, 0);
}

function addBox(
  tris: Triangle[],
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number
) {
  const v000 = { x: x0, y: y0, z: z0 };
  const v100 = { x: x1, y: y0, z: z0 };
  const v110 = { x: x1, y: y1, z: z0 };
  const v010 = { x: x0, y: y1, z: z0 };
  const v001 = { x: x0, y: y0, z: z1 };
  const v101 = { x: x1, y: y0, z: z1 };
  const v111 = { x: x1, y: y1, z: z1 };
  const v011 = { x: x0, y: y1, z: z1 };

  // Bottom (-Z)
  pushTri(tris, v000, v010, v110);
  pushTri(tris, v000, v110, v100);
  // Top (+Z)
  pushTri(tris, v001, v101, v111);
  pushTri(tris, v001, v111, v011);
  // Front (-Y)
  pushTri(tris, v000, v100, v101);
  pushTri(tris, v000, v101, v001);
  // Back (+Y)
  pushTri(tris, v010, v011, v111);
  pushTri(tris, v010, v111, v110);
  // Left (-X)
  pushTri(tris, v000, v001, v011);
  pushTri(tris, v000, v011, v010);
  // Right (+X)
  pushTri(tris, v100, v110, v111);
  pushTri(tris, v100, v111, v101);
}

function computeBounds(tris: Triangle[]) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const t of tris) {
    for (const v of [t.a, t.b, t.c]) {
      if (v.x < minX) minX = v.x;
      if (v.x > maxX) maxX = v.x;
      if (v.y < minY) minY = v.y;
      if (v.y > maxY) maxY = v.y;
      if (v.z < minZ) minZ = v.z;
      if (v.z > maxZ) maxZ = v.z;
    }
  }
  return {
    minX,
    maxX,
    minY,
    maxY,
    minZ,
    maxZ,
    sizeX: maxX - minX,
    sizeY: maxY - minY,
    sizeZ: maxZ - minZ,
  };
}

function transformTriangles(
  tris: Triangle[],
  scale: number,
  dx: number,
  dy: number,
  dz: number
): Triangle[] {
  const xform = (v: Vec3): Vec3 => ({
    x: v.x * scale + dx,
    y: v.y * scale + dy,
    z: v.z * scale + dz,
  });
  return tris.map((t) => ({
    a: xform(t.a),
    b: xform(t.b),
    c: xform(t.c),
  }));
}

function formatSolidAscii(name: string, tris: Triangle[]): string {
  const lines: string[] = [`solid ${name}`];
  const f = (n: number) => (Math.abs(n) < 1e-7 ? '0.000000' : n.toFixed(6));

  for (const t of tris) {
    const ux = t.b.x - t.a.x;
    const uy = t.b.y - t.a.y;
    const uz = t.b.z - t.a.z;
    const vx = t.c.x - t.a.x;
    const vy = t.c.y - t.a.y;
    const vz = t.c.z - t.a.z;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;

    lines.push(`  facet normal ${f(nx)} ${f(ny)} ${f(nz)}`);
    lines.push('    outer loop');
    lines.push(`      vertex ${f(t.a.x)} ${f(t.a.y)} ${f(t.a.z)}`);
    lines.push(`      vertex ${f(t.b.x)} ${f(t.b.y)} ${f(t.b.z)}`);
    lines.push(`      vertex ${f(t.c.x)} ${f(t.c.y)} ${f(t.c.z)}`);
    lines.push('    endloop');
    lines.push('  endfacet');
  }
  lines.push(`endsolid ${name}`);
  return lines.join('\n');
}

// ============================================================================
// 3. FREYA 17-PART UNIQUE KIT BUILDER (UNIFORMLY SCALED TO 200 mm FULL STACK)
// ============================================================================

interface RawPartBuild {
  solidName: string;
  label: string;
  category: StlPartSummary['category'];
  quantityInVehicle: number;
  triangles: Triangle[];
}

function buildAllUniqueFreyaParts(
  state: FreyaSimulationState,
  sim: FlightSimulationResult
): RawPartBuild[] {
  const { scad, mission: m } = state;
  const d = sim.scadDerived;

  const parts: RawPartBuild[] = [];

  // --- PART 01: 70° Sphere-Cone SLA-561V Heat Shield (z = 0 .. shieldBackZMm) ---
  {
    const tris: Triangle[] = [];
    const rOuter = d.radiusMm;
    const shZ = d.shoulderZMm;
    const tps = d.tpsAxialThicknessMm;
    const backZ = d.shieldBackZMm; // shoulderZMm + tpsAxialThicknessMm (exact mate to backshell)
    const wallT = Math.max(12, tps * 0.55);
    const rInner = Math.max(20, rOuter - wallT);
    const noseR = rOuter * 0.22;
    const noseZ = shZ * 0.14;
    // Closed CCW (r, z) shell profile
    const profile: RZPoint[] = [
      { r: 0, z: 0 },
      { r: noseR, z: noseZ },
      { r: rOuter, z: shZ },
      { r: rOuter, z: backZ },
      { r: rInner, z: backZ },
      { r: rInner, z: shZ + 4 },
      { r: noseR * 0.85, z: noseZ + tps },
      { r: 0, z: tps },
    ];
    addRevolvedSolid(tris, profile, 48);
    parts.push({
      solidName: 'freya_01_heat_shield_sla561v',
      label: '70° SLA-561V Heat Shield',
      category: 'Aeroshell',
      quantityInVehicle: 1,
      triangles: tris,
    });
  }

  // --- PART 02: Tapered CFRP Backshell Frustum + Dual Stiffening Rings (shieldBackZMm .. coverSeamZMm) ---
  {
    const tris: Triangle[] = [];
    const rBot = d.radiusMm;
    const rTop = d.aftRadiusMm;
    const hFrustum = Math.max(60, d.coverSeamZMm - d.shieldBackZMm);
    const wall = Math.max(6, scad.backshellSkinMm * 8); // Structural shell + stiffener thickness
    const ringZ1 = hFrustum * 0.35;
    const ringZ2 = hFrustum * 0.72;
    const rAt = (z: number) => rBot + ((rTop - rBot) * z) / hFrustum;

    const profile: RZPoint[] = [
      { r: rBot - wall, z: 0 },
      { r: rBot, z: 0 },
      { r: rAt(ringZ1 - 6), z: ringZ1 - 6 },
      { r: rAt(ringZ1 - 6) + 5, z: ringZ1 - 6 },
      { r: rAt(ringZ1 + 6) + 5, z: ringZ1 + 6 },
      { r: rAt(ringZ1 + 6), z: ringZ1 + 6 },
      { r: rAt(ringZ2 - 6), z: ringZ2 - 6 },
      { r: rAt(ringZ2 - 6) + 5, z: ringZ2 - 6 },
      { r: rAt(ringZ2 + 6) + 5, z: ringZ2 + 6 },
      { r: rAt(ringZ2 + 6), z: ringZ2 + 6 },
      { r: rTop, z: hFrustum },
      { r: rTop - wall, z: hFrustum },
    ];
    addRevolvedSolid(tris, profile, 48);
    parts.push({
      solidName: 'freya_02_cfrp_backshell_frustum',
      label: 'CFRP Backshell Frustum + Rings',
      category: 'Aeroshell',
      quantityInVehicle: 1,
      triangles: tris,
    });
  }

  // --- PART 03: Honeycomb Structural Deck ---
  {
    const tris: Triangle[] = [];
    const deckR = d.radiusMm * 0.94;
    const deckH = 18;
    const boreR = 32;
    const profile: RZPoint[] = [
      { r: boreR, z: 0 },
      { r: deckR, z: 0 },
      { r: deckR, z: deckH },
      { r: boreR, z: deckH },
    ];
    addRevolvedSolid(tris, profile, 48);
    parts.push({
      solidName: 'freya_03_honeycomb_structural_deck',
      label: 'Honeycomb Structural Deck',
      category: 'Aeroshell',
      quantityInVehicle: 1,
      triangles: tris,
    });
  }

  // --- PART 04: Rohacell-31 Probe Carrier Body & CFRP Roof ---
  {
    const tris: Triangle[] = [];
    const rOut = scad.carrierRadiusMm;
    const rIn = scad.centerChamberRadiusMm;
    const hBody = scad.pocketDepthMm;
    const hRoof = scad.carrierRoofMm;
    // Main annular carrier body with roof flange lip
    const profile: RZPoint[] = [
      { r: rIn, z: 0 },
      { r: rOut, z: 0 },
      { r: rOut, z: hBody },
      { r: rOut + 6, z: hBody },
      { r: rOut + 6, z: hBody + hRoof },
      { r: rIn, z: hBody + hRoof },
    ];
    addRevolvedSolid(tris, profile, 48);
    // Add 3 forged bridle clevis bosses on the roof (120 deg apart)
    for (let k = 0; k < 3; k++) {
      const ang = (k * Math.PI * 2) / 3;
      const bx = (rIn + 14) * Math.cos(ang);
      const by = (rIn + 14) * Math.sin(ang);
      addCylinder(tris, 9, hBody + hRoof, hBody + hRoof + 16, 16, bx, by);
    }
    parts.push({
      solidName: 'freya_04_probe_carrier_body',
      label: `Probe Carrier Body (${m.count}-Pocket Ring)`,
      category: 'Carrier',
      quantityInVehicle: 1,
      triangles: tris,
    });
  }

  // --- PART 05: Short Wide 70 mm Pancake DGB Parachute Mortar (Full Top-Cover Width) ---
  {
    const tris: Triangle[] = [];
    const rMortar = d.mortarOuterDiameterMm / 2;
    const hMortar = d.mortarHeightMm;
    const wall = 3;
    const profile: RZPoint[] = [
      { r: 0, z: 0 },
      { r: rMortar, z: 0 },
      { r: rMortar, z: hMortar },
      { r: rMortar - wall, z: hMortar },
      { r: rMortar - wall, z: 6 },
      { r: 0, z: 6 },
    ];
    addRevolvedSolid(tris, profile, 48);
    parts.push({
      solidName: 'freya_05_dgb_chute_pack_mortar',
      label: `Wide ${hMortar} mm Pancake DGB Mortar (Ø${d.mortarOuterDiameterMm} mm · ${m.pcmChuteM.toFixed(1)} m Pack)`,
      category: 'Carrier',
      quantityInVehicle: 1,
      triangles: tris,
    });
  }

  // --- PART 06: Removable Aft Top Cover ---
  {
    const tris: Triangle[] = [];
    const rBot = d.aftRadiusMm;
    const rTop = d.aftRadiusMm * 0.84;
    const hCov = scad.coverHeightMm;
    const wall = Math.max(8, scad.coverWallMm);
    const profile: RZPoint[] = [
      { r: rBot - wall, z: 0 },
      { r: rBot, z: 0 },
      { r: rTop, z: hCov },
      { r: 0, z: hCov },
      { r: 0, z: hCov - wall },
      { r: rTop - wall, z: hCov - wall },
    ];
    addRevolvedSolid(tris, profile, 48);
    parts.push({
      solidName: 'freya_06_removable_top_cover',
      label: 'Removable Aft Top Cover',
      category: 'Aeroshell',
      quantityInVehicle: 1,
      triangles: tris,
    });
  }

  // --- PART 07: Expendable Reentry Module Skirt & V-Band Flange ---
  {
    const tris: Triangle[] = [];
    const rMod = scad.reentryModuleDiameterMm / 2;
    const hMod = scad.reentryModuleHeightMm;
    const wall = 10;
    const flangeR = rMod + 14;
    const profile: RZPoint[] = [
      { r: rMod - wall, z: 0 },
      { r: flangeR, z: 0 },
      { r: flangeR, z: 14 },
      { r: rMod, z: 14 },
      { r: rMod, z: hMod },
      { r: rMod - wall, z: hMod },
      { r: rMod - wall, z: hMod - 14 },
      { r: rMod * 0.55, z: hMod - 14 },
      { r: rMod * 0.55, z: hMod - 24 },
      { r: rMod - wall, z: hMod - 24 },
    ];
    addRevolvedSolid(tris, profile, 48);
    parts.push({
      solidName: 'freya_07_reentry_module_tri_truss_flange',
      label: 'Reentry Module Tri-Truss Space Frame & V-Band Flange',
      category: 'Reentry Module',
      quantityInVehicle: 1,
      triangles: tris,
    });
  }

  // --- PART 08: Single Right-Sized N2 COPV Tank (Hemisphere-Capped Bottle) ---
  {
    const tris: Triangle[] = [];
    const rTank = Math.max(12, d.n2TankOuterDiameterMm / 2);
    const lTank = Math.max(rTank * 2.2, d.n2TankLengthMm);
    const cylLen = Math.max(8, lTank - 2 * rTank);
    const domeSteps = 8;
    const profile: RZPoint[] = [];

    // Bottom hemisphere: z from 0 to rTank
    for (let i = 0; i <= domeSteps; i++) {
      const phi = -Math.PI / 2 + (i * Math.PI) / (2 * domeSteps);
      profile.push({
        r: Math.max(0, rTank * Math.cos(phi)),
        z: rTank + rTank * Math.sin(phi),
      });
    }
    // Top hemisphere: z from rTank + cylLen to lTank
    for (let i = 0; i <= domeSteps; i++) {
      const phi = (i * Math.PI) / (2 * domeSteps);
      profile.push({
        r: Math.max(0, rTank * Math.cos(phi)),
        z: rTank + cylLen + rTank * Math.sin(phi),
      });
    }
    // Boss valve neck at top
    profile.pop(); // replace top pole with valve boss
    const bossR = Math.max(5, rTank * 0.28);
    profile.push({ r: bossR, z: lTank - 1 });
    profile.push({ r: bossR, z: lTank + 14 });
    profile.push({ r: 0, z: lTank + 14 });

    addRevolvedSolid(tris, profile, 32);
    parts.push({
      solidName: 'freya_08_n2_copv_tank_single',
      label: 'Right-Sized N₂ COPV Tank (1×)',
      category: 'Reentry Module',
      quantityInVehicle: d.n2TankCount,
      triangles: tris,
    });
  }

  // --- PART 09: De-Orbit Motor Casing & Convergent-Divergent Bell Nozzle ---
  {
    const tris: Triangle[] = [];
    const rCase = Math.max(36, scad.reentryModuleDiameterMm * 0.24);
    const hCase = Math.max(70, scad.reentryModuleHeightMm * 0.52);
    const rThroat = rCase * 0.26;
    const rExit = rCase * 0.62;
    const hNozzle = 56;
    const profile: RZPoint[] = [
      { r: 0, z: 0 },
      { r: rCase * 0.72, z: 0 },
      { r: rCase, z: 14 },
      { r: rCase, z: hCase },
      { r: rCase * 0.85, z: hCase + 12 },
      { r: rThroat, z: hCase + 24 },
      { r: rExit, z: hCase + hNozzle },
      { r: rExit - 5, z: hCase + hNozzle },
      { r: rThroat - 3, z: hCase + 24 },
      { r: 0, z: hCase + 20 },
    ];
    addRevolvedSolid(tris, profile, 40);
    parts.push({
      solidName: 'freya_09_deorbit_motor_and_nozzle',
      label: state.configKey === 'A' ? 'Solid De-Orbit Motor & Bell' : 'Hybrid De-Orbit Engine & Bell',
      category: 'Reentry Module',
      quantityInVehicle: 1,
      triangles: tris,
    });
  }

  // --- PART 10: Single Cold-Gas RCS Thruster Pod & Gusset Bracket ---
  {
    const tris: Triangle[] = [];
    // Mounting gusset block resting at z = 0
    addBox(tris, -16, 16, -14, 14, 0, 22);
    // Solenoid valve cylinder + conical expansion nozzle rising along +Z
    const profile: RZPoint[] = [
      { r: 0, z: 22 },
      { r: 10, z: 22 },
      { r: 10, z: 38 },
      { r: 4.5, z: 43 },
      { r: 12, z: 62 },
      { r: 9.5, z: 62 },
      { r: 3, z: 44 },
      { r: 0, z: 42 },
    ];
    addRevolvedSolid(tris, profile, 28);
    parts.push({
      solidName: 'freya_10_rcs_thruster_pod_single',
      label: 'N₂ Cold-Gas RCS Nozzle (6× ±30°@120° + 2× CW/CCW)',
      category: 'Reentry Module',
      quantityInVehicle: 8,
      triangles: tris,
    });
  }

  // --- PART 11: Science Probe Ti-6Al-4V Conical Nose Cone ---
  {
    const tris: Triangle[] = [];
    const rTip = 10.5;
    const rBase = scad.probeLowerDiameterMm / 2;
    const hNose = scad.probeNoseLengthMm;
    const rBore = scad.augerDiameterMm / 2 + 1.2;
    const profile: RZPoint[] = [
      { r: rBore, z: 0 },
      { r: rTip, z: 0 },
      { r: rBase, z: hNose },
      { r: rBase - 4.5, z: hNose },
      { r: rBase - 4.5, z: hNose + 8 }, // M58x1.5 threaded shoulder
      { r: rBase - 8, z: hNose + 8 },
      { r: rBore, z: 12 },
    ];
    addRevolvedSolid(tris, profile, 36);
    parts.push({
      solidName: 'freya_11_probe_nose_cone_ti',
      label: 'Probe Ti-6Al-4V Nose Cone (1×)',
      category: 'Science Probe',
      quantityInVehicle: m.count,
      triangles: tris,
    });
  }

  // --- PART 12: Science Probe Hollow Stepped CFRP Body (Ø65 -> Ø100 mm) ---
  {
    const tris: Triangle[] = [];
    const rLow = scad.probeLowerDiameterMm / 2;
    const rUp = scad.probeUpperDiameterMm / 2;
    const hLow = scad.probeLowerLengthMm - scad.probeNoseLengthMm;
    const hUp = scad.probeUpperLengthMm;
    const wall = 4.0;
    const profile: RZPoint[] = [
      { r: rLow - wall, z: 0 },
      { r: rLow, z: 0 },
      { r: rLow, z: hLow },
      { r: rUp, z: hLow + 14 },
      { r: rUp, z: hLow + hUp },
      { r: rUp - wall, z: hLow + hUp },
      { r: rUp - wall, z: hLow + 16 },
      { r: rLow - wall, z: hLow + 2 },
    ];
    addRevolvedSolid(tris, profile, 40);
    parts.push({
      solidName: 'freya_12_probe_stepped_body_cfrp',
      label: 'Probe Stepped CFRP Body (1×)',
      category: 'Science Probe',
      quantityInVehicle: m.count,
      triangles: tris,
    });
  }

  // --- PART 13: Shortened Helical Sampling Auger (252 mm, clears drogue bay) ---
  {
    const tris: Triangle[] = [];
    const rShaft = Math.max(3, scad.augerDiameterMm * 0.34);
    const rFlight = scad.augerDiameterMm / 2;
    const len = scad.augerLengthMm;
    // Conical tip + shaft + stepped flight rings along lower 175 mm + splined upper shaft
    const profile: RZPoint[] = [
      { r: 0, z: 0 },
      { r: rFlight, z: 8 },
    ];
    const flightEndZ = Math.min(len - 52, 175);
    for (let z = 12; z < flightEndZ; z += 14) {
      profile.push({ r: rShaft, z: z });
      profile.push({ r: rFlight, z: z + 2.5 });
      profile.push({ r: rFlight, z: z + 5.5 });
      profile.push({ r: rShaft, z: z + 8 });
    }
    profile.push({ r: rShaft + 1.2, z: flightEndZ + 4 });
    profile.push({ r: rShaft + 1.2, z: len });
    profile.push({ r: 0, z: len });

    addRevolvedSolid(tris, profile, 24);
    parts.push({
      solidName: 'freya_13_probe_helical_auger',
      label: `Probe Shortened Auger (${scad.augerLengthMm} mm, 1×)`,
      category: 'Science Probe',
      quantityInVehicle: m.count,
      triangles: tris,
    });
  }

  // --- PART 14: Sliding Spline Hub & Planetary Stepper Gearbox ---
  {
    const tris: Triangle[] = [];
    const hubR = 13;
    const hubH = scad.driveHubHeightMm;
    const boreR = scad.augerDiameterMm / 2 + 0.6;
    // Spline hub collar
    const hubProfile: RZPoint[] = [
      { r: boreR, z: 0 },
      { r: hubR, z: 0 },
      { r: hubR, z: hubH },
      { r: hubR + 7, z: hubH },
      { r: hubR + 7, z: hubH + 10 },
      { r: boreR, z: hubH + 10 },
    ];
    addRevolvedSolid(tris, hubProfile, 32);
    // Offset NEMA-14 planetary stepper motor housing + drive gear
    addCylinder(tris, 14, 0, 34, 24, 26, 0);
    addBox(tris, 8, 26, -7, 7, hubH, hubH + 8); // bridge plate
    parts.push({
      solidName: 'freya_14_probe_sliding_spline_hub',
      label: 'Probe Spline Hub & Stepper (1×)',
      category: 'Science Probe',
      quantityInVehicle: m.count,
      triangles: tris,
    });
  }

  // --- PART 15: 7-Tube Sample Carousel Ring & Guide Sleeve ---
  {
    const tris: Triangle[] = [];
    const ringR = scad.tubeCircleRadiusMm;
    const vialR = scad.tubeDiameterMm / 2;
    const vialH = scad.tubeHeightMm;
    const discR = ringR + vialR + 3;
    const sleeveR = 14;
    // Base carrier disc with central sleeve bore
    const discProfile: RZPoint[] = [
      { r: 8, z: 0 },
      { r: discR, z: 0 },
      { r: discR, z: 5 },
      { r: sleeveR, z: 5 },
      { r: sleeveR, z: vialH + 6 },
      { r: 8, z: vialH + 6 },
    ];
    addRevolvedSolid(tris, discProfile, 36);
    // 7 cylindrical assay vials distributed on ringR
    for (let k = 0; k < 7; k++) {
      const ang = (k * Math.PI * 2) / 7;
      const vx = ringR * Math.cos(ang);
      const vy = ringR * Math.sin(ang);
      addCylinder(tris, vialR, 5, 5 + vialH, 16, vx, vy);
    }
    parts.push({
      solidName: 'freya_15_probe_7tube_carousel_ring',
      label: 'Probe 7-Tube Carousel Ring (1×)',
      category: 'Science Probe',
      quantityInVehicle: m.count,
      triangles: tris,
    });
  }

  // --- PART 16: Single Radial Barbed Anchor Pin & Guide Bushing ---
  {
    const tris: Triangle[] = [];
    const profile: RZPoint[] = [
      { r: 0, z: 0 },
      { r: 5.5, z: 0 },
      { r: 5.5, z: 6 },
      { r: 2.5, z: 6 },
      { r: 2.5, z: 17 },
      { r: 4.5, z: 17 },
      { r: 0, z: 25 },
    ];
    addRevolvedSolid(tris, profile, 20);
    parts.push({
      solidName: 'freya_16_probe_radial_anchor_pin_single',
      label: 'Probe Radial Anchor Pin (1×)',
      category: 'Science Probe',
      quantityInVehicle: m.count * 3,
      triangles: tris,
    });
  }

  // --- PART 17: Probe Aft Cap, Stowed Drogue Chute Pack & UHF SMA Boss ---
  {
    const tris: Triangle[] = [];
    const capR = scad.probeUpperDiameterMm / 2;
    const packR = capR * 0.62;
    const profile: RZPoint[] = [
      { r: 0, z: 0 },
      { r: capR, z: 0 },
      { r: capR, z: 5 },
      { r: packR, z: 5 },
      { r: packR, z: 22 },
      { r: 6, z: 22 },
      { r: 6, z: 32 }, // SMA UHF feedthrough boss
      { r: 0, z: 32 },
    ];
    addRevolvedSolid(tris, profile, 36);
    parts.push({
      solidName: 'freya_17_probe_drogue_pack_and_cap',
      label: `Probe Aft Cap & ${m.probeChuteM.toFixed(2)} m Drogue Pack (1×)`,
      category: 'Science Probe',
      quantityInVehicle: m.count,
      triangles: tris,
    });
  }

  return parts;
}

export function getMultiPartStlSummary(
  state: FreyaSimulationState,
  sim: FlightSimulationResult
): MultiPartStlSummary {
  const { scad, mission: m } = state;
  const d = sim.scadDerived;
  const totalStackHeightMm = computeTotalStackHeightMm(state, sim);
  const targetStackHeightMm = 200.0;
  const scaleFactor = targetStackHeightMm / totalStackHeightMm;
  const scaleRatioInv = totalStackHeightMm / targetStackHeightMm;

  const mk = (
    index: number,
    solidName: string,
    label: string,
    category: StlPartSummary['category'],
    quantityInVehicle: number,
    rx: number,
    ry: number,
    rz: number
  ): StlPartSummary => ({
    index,
    solidName,
    label,
    category,
    quantityInVehicle,
    realDimsMm: [rx, ry, rz],
    scaledDimsMm: [rx * scaleFactor, ry * scaleFactor, rz * scaleFactor],
  });

  const rCase = Math.max(36, scad.reentryModuleDiameterMm * 0.24);
  const hCase = Math.max(70, scad.reentryModuleHeightMm * 0.52);
  const hFrustum = Math.max(60, d.coverSeamZMm - d.shieldBackZMm);

  const parts: StlPartSummary[] = [
    mk(1, 'freya_01_heat_shield_sla561v', '70° SLA-561V Heat Shield', 'Aeroshell', 1, d.diameterMm, d.diameterMm, d.shieldBackZMm),
    mk(2, 'freya_02_cfrp_backshell_frustum', 'CFRP Backshell Frustum + Rings', 'Aeroshell', 1, d.diameterMm, d.diameterMm, hFrustum),
    mk(3, 'freya_03_honeycomb_structural_deck', 'Honeycomb Structural Deck', 'Aeroshell', 1, d.diameterMm * 0.94, d.diameterMm * 0.94, 18),
    mk(4, 'freya_04_probe_carrier_body', `Probe Carrier Body (${m.count}-Pocket Ring)`, 'Carrier', 1, (scad.carrierRadiusMm + 6) * 2, (scad.carrierRadiusMm + 6) * 2, scad.pocketDepthMm + scad.carrierRoofMm + 16),
    mk(5, 'freya_05_dgb_chute_pack_mortar', `Wide ${d.mortarHeightMm} mm Pancake DGB Mortar (${m.pcmChuteM.toFixed(1)} m Pack)`, 'Carrier', 1, d.mortarOuterDiameterMm, d.mortarOuterDiameterMm, d.mortarHeightMm),
    mk(6, 'freya_06_removable_top_cover', 'Removable Aft Top Cover', 'Aeroshell', 1, d.aftRadiusMm * 2, d.aftRadiusMm * 2, scad.coverHeightMm),
    mk(7, 'freya_07_reentry_module_tri_truss_flange', 'Reentry Module Tri-Truss Space Frame & V-Band Flange', 'Reentry Module', 1, scad.reentryModuleDiameterMm + 28, scad.reentryModuleDiameterMm + 28, scad.reentryModuleHeightMm),
    mk(8, 'freya_08_n2_copv_tank_single', 'Right-Sized N₂ COPV Tank (1×)', 'Reentry Module', d.n2TankCount, d.n2TankOuterDiameterMm, d.n2TankOuterDiameterMm, d.n2TankLengthMm + 14),
    mk(9, 'freya_09_deorbit_motor_and_nozzle', state.configKey === 'A' ? 'Solid De-Orbit Motor & Bell' : 'Hybrid De-Orbit Engine & Bell', 'Reentry Module', 1, rCase * 2, rCase * 2, hCase + 56),
    mk(10, 'freya_10_rcs_thruster_pod_single', 'N₂ Cold-Gas RCS Nozzle (6× ±30°@120° + 2× CW/CCW)', 'Reentry Module', 8, 32, 28, 62),
    mk(11, 'freya_11_probe_nose_cone_ti', 'Probe Ti-6Al-4V Nose Cone (1×)', 'Science Probe', m.count, scad.probeLowerDiameterMm, scad.probeLowerDiameterMm, scad.probeNoseLengthMm + 8),
    mk(12, 'freya_12_probe_stepped_body_cfrp', 'Probe Stepped CFRP Body (1×)', 'Science Probe', m.count, scad.probeUpperDiameterMm, scad.probeUpperDiameterMm, d.probeTotalLengthMm - scad.probeNoseLengthMm),
    mk(13, 'freya_13_probe_helical_auger', `Probe Shortened Auger (${scad.augerLengthMm} mm, 1×)`, 'Science Probe', m.count, scad.augerDiameterMm, scad.augerDiameterMm, scad.augerLengthMm),
    mk(14, 'freya_14_probe_sliding_spline_hub', 'Probe Spline Hub & Stepper (1×)', 'Science Probe', m.count, 53, 28, 34),
    mk(15, 'freya_15_probe_7tube_carousel_ring', 'Probe 7-Tube Carousel Ring (1×)', 'Science Probe', m.count, (scad.tubeCircleRadiusMm + scad.tubeDiameterMm / 2 + 3) * 2, (scad.tubeCircleRadiusMm + scad.tubeDiameterMm / 2 + 3) * 2, scad.tubeHeightMm + 6),
    mk(16, 'freya_16_probe_radial_anchor_pin_single', 'Probe Radial Anchor Pin (1×)', 'Science Probe', m.count * 3, 11, 11, 25),
    mk(17, 'freya_17_probe_drogue_pack_and_cap', `Probe Aft Cap & ${m.probeChuteM.toFixed(2)} m Drogue Pack (1×)`, 'Science Probe', m.count, scad.probeUpperDiameterMm, scad.probeUpperDiameterMm, 32),
  ];

  return {
    totalStackHeightMm,
    targetStackHeightMm,
    scaleFactor,
    scaleRatioInv,
    partCount: parts.length,
    parts,
  };
}

export function generateMultiPartStl(
  state: FreyaSimulationState,
  sim: FlightSimulationResult
): MultiPartStlResult {
  const totalStackHeightMm = computeTotalStackHeightMm(state, sim);
  const targetStackHeightMm = 200.0;
  const scaleFactor = targetStackHeightMm / totalStackHeightMm;
  const scaleRatioInv = totalStackHeightMm / targetStackHeightMm;

  const rawParts = buildAllUniqueFreyaParts(state, sim);

  // Arrange all 17 scaled solids neatly on the Z = 0 build plate in clean shelf rows
  // with 6 mm clearance between bounding boxes (largest aeroshell parts first).
  const gapMm = 6.0;
  const maxRowWidthMm = 460.0;
  let cursorX = 0;
  let cursorY = 0;
  let rowDepthY = 0;
  let maxPlateX = 0;
  let totalTriangles = 0;

  const solidBlocks: string[] = [];
  const partSummaries: StlPartSummary[] = [];

  rawParts.forEach((part, idx) => {
    const rawBounds = computeBounds(part.triangles);
    const scaledX = rawBounds.sizeX * scaleFactor;
    const scaledY = rawBounds.sizeY * scaleFactor;
    const scaledZ = rawBounds.sizeZ * scaleFactor;

    if (cursorX > 0 && cursorX + scaledX > maxRowWidthMm) {
      cursorX = 0;
      cursorY += rowDepthY + gapMm;
      rowDepthY = 0;
    }

    // Translate so minX -> cursorX, minY -> cursorY, minZ -> 0.0 (flat on Z = 0 build plate)
    const dx = cursorX - rawBounds.minX * scaleFactor;
    const dy = cursorY - rawBounds.minY * scaleFactor;
    const dz = -rawBounds.minZ * scaleFactor;

    const placedTris = transformTriangles(part.triangles, scaleFactor, dx, dy, dz);
    solidBlocks.push(formatSolidAscii(part.solidName, placedTris));

    totalTriangles += placedTris.length;
    partSummaries.push({
      index: idx + 1,
      solidName: part.solidName,
      label: part.label,
      category: part.category,
      quantityInVehicle: part.quantityInVehicle,
      realDimsMm: [rawBounds.sizeX, rawBounds.sizeY, rawBounds.sizeZ],
      scaledDimsMm: [scaledX, scaledY, scaledZ],
      triangleCount: placedTris.length,
    });

    cursorX += scaledX + gapMm;
    if (cursorX - gapMm > maxPlateX) maxPlateX = cursorX - gapMm;
    if (scaledY > rowDepthY) rowDepthY = scaledY;
  });

  const maxPlateY = cursorY + rowDepthY;
  const stlText = solidBlocks.join('\n') + '\n';
  const filename = `freya-config-${state.configKey.toLowerCase()}-multipart-kit-200mm-scale.stl`;

  return {
    totalStackHeightMm,
    targetStackHeightMm,
    scaleFactor,
    scaleRatioInv,
    partCount: partSummaries.length,
    parts: partSummaries,
    stlText,
    filename,
    totalTriangles,
    plateFootprintMm: [maxPlateX, maxPlateY],
  };
}

export function downloadMultiPartStl(
  state: FreyaSimulationState,
  sim: FlightSimulationResult
): MultiPartStlResult {
  const result = generateMultiPartStl(state, sim);
  const blob = new Blob([result.stlText], { type: 'model/stl' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = result.filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return result;
}
