import { jsPDF } from 'jspdf';
import type {
  FlightSimulationResult,
  FreyaSimulationState,
  ScadViewMode,
  SyncedRequirementResult,
} from '../types/freya';
import {
  buildReentryGates,
  computeLiveReentryMetrics,
  computeTotalStackHeightMm,
  renderScadBlueprintToCanvas,
  type BlueprintOverlayFlags,
} from './scadBlueprintRenderer';
import {
  COTS_PWB_CATALOG,
  COTS_PWB_LIST,
  HARDWARE_ARTIFACT_IMAGES,
  ensureCotsImagesLoading,
  getCachedCotsImages,
  getCotsItemsForView,
  type CotsPwbId,
  type HardwareArtifactImage,
} from './cotsPwbAssets';
import { SPEC_DOCUMENT } from '../physics/requirementsSync';
import { createDefaultLocInputs, evaluateLabOnChip, LOC_SPEC } from '../physics/labOnChipModel';

export interface DownloadHandle {
  filename: string;
  url: string;
  sizeBytes: number;
}

export interface PdfExportResult extends DownloadHandle {
  pageCount: number;
}

/**
 * Sanitize Unicode engineering notation into WinAnsi-safe ASCII for jsPDF built-in fonts.
 */
function pdfSafeText(input: string): string {
  return input
    .replace(/Ø/g, 'D')
    .replace(/°/g, ' deg')
    .replace(/×/g, 'x')
    .replace(/₂/g, '2')
    .replace(/₃/g, '3')
    .replace(/₄/g, '4')
    .replace(/₀/g, '0')
    .replace(/₁/g, '1')
    .replace(/¹/g, '1')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/⁴/g, '^4')
    .replace(/⁻/g, '-')
    .replace(/⁺/g, '+')
    .replace(/→/g, '->')
    .replace(/←/g, '<-')
    .replace(/·/g, ' | ')
    .replace(/…/g, '...')
    .replace(/[—–−]/g, '-')
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=')
    .replace(/±/g, '+/-')
    .replace(/Δ/g, 'd')
    .replace(/γ/g, 'gamma')
    .replace(/β/g, 'beta')
    .replace(/ρ/g, 'rho')
    .replace(/σ/g, 'sigma')
    .replace(/ε/g, 'eps')
    .replace(/α/g, 'alpha')
    .replace(/λ/g, 'lam')
    .replace(/[μµ]/g, 'u')
    .replace(/ω/g, 'w')
    .replace(/Σ/g, 'Sum')
    .replace(/√/g, 'sqrt')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/✓/g, 'PASS')
    .replace(/✕/g, 'FAIL')
    .replace(/[^\x20-\x7E]/g, '');
}

/**
 * Reliable browser & sandboxed-iframe Blob download trigger.
 * Keeps the ObjectURL alive so the browser finishes streaming the download
 * AND callers can display a persistent clickable <a download> fallback link.
 */
export function triggerBlobDownload(blob: Blob, filename: string): DownloadHandle {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener noreferrer';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return {
    filename,
    url,
    sizeBytes: blob.size,
  };
}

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
  url?: string;
  sizeBytes?: number;
}

const PDF_SHEETS: { mode: ScadViewMode; code: string; title: string }[] = [
  { mode: 'section', code: 'SHEET 01/11', title: 'Capsule 3-View Section A-A (Tri-Truss REM & Bare-PWB)' },
  { mode: 'exploded', code: 'SHEET 02/11', title: 'Capsule 3-View Exploded Axial Stack & 3D Iso' },
  { mode: 'assembled', code: 'SHEET 03/11', title: 'Capsule 3-View Outer Mold Line (OML) Elevation' },
  { mode: 'carrier', code: 'SHEET 04/11', title: 'Probe Carrier 3-View Plan, Section A-A & 3D Iso' },
  { mode: 'probe', code: 'SHEET 05/11', title: 'Science Probe Rev C Section, Bare-PWB & Kinematics' },
  { mode: 'reentry_module', code: 'SHEET 06/11', title: 'Reentry Module 3-View Tri-Truss Space Frame & 8-Jet RCS' },
  { mode: 'carrier_release', code: 'SHEET 07/11', title: 'Carrier Release 3-View Detail A, Detail B & Plan C-C' },
  { mode: 'mortar_cutaway', code: 'SHEET 08/11', title: 'Parachute Mortar Module Cutaway (DGB Canopy & Coiled Shrouds)' },
  { mode: 'probe_mech', code: 'SHEET 09/11', title: 'Science Probe 3-Panel Integral Mechanisms Detail' },
  { mode: 'loc_chip', code: 'SHEET 10/11', title: 'Lab-on-Chip 30×12 mm Optical Cartridge (Appendix A)' },
  { mode: 'reentry2d', code: 'SHEET 11/11', title: 'Orbital Reentry 2D End-to-End Mission Blueprint' },
];

// ============================================================================
// 1. MULTI-PAGE ENGINEERING PDF GENERATOR (ALL 11 SCAD BLUEPRINTS + TABLES)
// ============================================================================

export async function buildAllScadPdfBlob(
  state: FreyaSimulationState,
  sim: FlightSimulationResult,
  overlays: BlueprintOverlayFlags
): Promise<{ blob: Blob; filename: string; pageCount: number }> {
  // Ensure all latest transparent PNG hardware images are decoded before rendering CAD PDF sheets
  if (Object.keys(getCachedCotsImages()).length < COTS_PWB_LIST.length) {
    await Promise.race([
      ensureCotsImagesLoading(),
      new Promise<void>((resolve) => setTimeout(resolve, 3000)),
    ]);
  }

  const { configKey, scad, mission: m, flight: f, entryDesign: ed } = state;
  const derived = sim.scadDerived;
  const live = computeLiveReentryMetrics(state, sim);
  const stlSummary = getMultiPartStlSummary(state, sim);
  const gates = buildReentryGates(state, sim);
  const passCount = derived.assertions.filter((a) => a.passed).length;
  const totalPages = PDF_SHEETS.length + 2; // Page 1 Cover + 11 Blueprints + Page 13 Formulas

  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageW = 297;
  const pageH = 210;

  // --------------------------------------------------------------------------
  // PAGE 1: COVER SHEET, MASTER DIMENSIONS TABLE & 15-ASSERTION VERIFICATION
  // --------------------------------------------------------------------------
  pdf.setFillColor(8, 16, 28);
  pdf.rect(0, 0, pageW, 24, 'F');
  pdf.setFillColor(234, 88, 12);
  pdf.rect(0, 24, pageW, 1.4, 'F');

  pdf.setTextColor(248, 250, 252);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(13.2);
  pdf.text(
    pdfSafeText(
      `FREYA MARS MISSION - COMPLETE PARAMETRIC CAD BLUEPRINT PACKAGE (CONFIG ${configKey})`
    ),
    8,
    10.5
  );

  pdf.setFont('courier', 'normal');
  pdf.setFontSize(7.6);
  pdf.setTextColor(148, 163, 184);
  pdf.text(
    pdfSafeText(
      `SRS DOC: FREYA-SRS-FDS001-R12  |  WET MASS: ${m.wetKg.toFixed(3)} kg  |  ${m.count}x ${m.probeKg.toFixed(3)} kg PROBES  |  SCAD ASSERTIONS: ${passCount}/${derived.assertions.length} ${derived.allPassed ? 'PASS' : 'CHECK'}`
    ),
    8,
    16.5
  );
  pdf.text(
    pdfSafeText(
      `FULL AXIAL STACK (HEAT SHIELD APEX TO REENTRY BELL EXIT): ${stlSummary.totalStackHeightMm.toFixed(1)} mm  |  200 mm STL KIT SCALE: 1 : ${stlSummary.scaleRatioInv.toFixed(3)} (x${stlSummary.scaleFactor.toFixed(4)})`
    ),
    8,
    21.2
  );

  // Left Column: Master Dimensional Schedule (1:1 mm & 200 mm STL Print Scale)
  const leftX = 8;
  const leftW = 135;
  let y = 29.5;

  pdf.setFillColor(15, 23, 42);
  pdf.rect(leftX, y, leftW, 5.8, 'F');
  pdf.setTextColor(248, 250, 252);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.9);
  pdf.text('MASTER DIMENSIONAL SCHEDULE (1:1 FLIGHT & 200 mm STL SCALE)', leftX + 2.5, y + 4.0);
  y += 5.8;

  const sf = stlSummary.scaleFactor;
  const masterDims: [string, string, string][] = [
    ['Total Axial Stack (Shield Apex -> Bell Exit)', `${stlSummary.totalStackHeightMm.toFixed(1)} mm`, '200.00 mm'],
    ['70 deg Sphere-Cone Capsule Diameter (D)', `${derived.diameterMm.toFixed(1)} mm`, `${(derived.diameterMm * sf).toFixed(2)} mm`],
    ['Capsule Height (H = 0.75 * D)', `${derived.capsuleHeightMm.toFixed(1)} mm`, `${(derived.capsuleHeightMm * sf).toFixed(2)} mm`],
    ['SLA-561V Heat Shield Axial Thickness', `${derived.tpsAxialThicknessMm.toFixed(1)} mm`, `${(derived.tpsAxialThicknessMm * sf).toFixed(2)} mm`],
    ['1-Pc 3D-CF Space-Frame Deck Shelf Z', `z=${derived.deckZMm.toFixed(1)} mm (-${derived.carrierDepressionDepthMm.toFixed(0)} recess)`, `${(derived.deckZMm * sf).toFixed(2)} mm`],
    ['Recessed Carrier Base Z & TPS Gap', `z=${derived.carrierZMm.toFixed(1)} (${derived.carrierHeatShieldGapMm.toFixed(0)}mm<=35)`, `${(derived.carrierZMm * sf).toFixed(2)} mm`],
    ['2x 180 deg SS Clamshell (Raw Bot Edge)', `${derived.clamshellWallMm.toFixed(2)} mm SS (90 deg inw. seam flanges, 12 U-ribs, no bot flange)`, `${(derived.clamshellWallMm * sf).toFixed(2)} mm`],
    ['3D-CF Top Cover Mating Ring (Flush)', `ID D${(derived.matingRingInnerRadiusMm * 2).toFixed(0)} / Flush OD D${(derived.matingRingOuterRadiusMm * 2).toFixed(0)} x ${derived.matingRingHeightMm}mm`, `D${(derived.matingRingOuterRadiusMm * 2 * sf).toFixed(2)} mm`],
    ['Reentry Module Tri-Truss OD x H', `D${scad.reentryModuleDiameterMm.toFixed(0)} x ${scad.reentryModuleHeightMm.toFixed(0)} mm`, `D${(scad.reentryModuleDiameterMm * sf).toFixed(2)} x ${(scad.reentryModuleHeightMm * sf).toFixed(2)}`],
    ['2x Right-Sized N2 COPV Tank (Each)', `D${derived.n2TankOuterDiameterMm.toFixed(1)} x ${derived.n2TankLengthMm.toFixed(1)} mm`, `D${(derived.n2TankOuterDiameterMm * sf).toFixed(2)} x ${(derived.n2TankLengthMm * sf).toFixed(2)}`],
    ['Probe Carrier Outer OD x Pocket Depth', `D${(scad.carrierRadiusMm * 2).toFixed(0)} x ${derived.carrierPocketDepthMm.toFixed(0)} mm`, `D${(scad.carrierRadiusMm * 2 * sf).toFixed(2)} x ${(derived.carrierPocketDepthMm * sf).toFixed(2)}`],
    ['Probe Pocket Pitch OD / Bore OD', `D${(scad.pocketPitchRadiusMm * 2).toFixed(0)} / D${scad.pocketDiameterMm.toFixed(0)} mm`, `D${(scad.pocketPitchRadiusMm * 2 * sf).toFixed(2)} / D${(scad.pocketDiameterMm * sf).toFixed(2)}`],
    ['Integrated-Top Mortar (== Carrier OD)', `D${derived.mortarOuterDiameterMm.toFixed(0)} x ${derived.mortarHeightMm.toFixed(0)} (Flange D${derived.mortarFlangeOuterDiameterMm}, 3x Fem Latch)`, `D${(derived.mortarOuterDiameterMm * sf).toFixed(2)} x ${(derived.mortarHeightMm * sf).toFixed(2)}`],
    ['Central Circular 3D-CF Avionics Bay', `D${(scad.centerChamberRadiusMm * 2).toFixed(0)} mm (4-shelf stack)`, `D${(scad.centerChamberRadiusMm * 2 * sf).toFixed(2)} mm`],
    ['Science Probe Total L (Upper / Lower)', `${derived.probeTotalLengthMm.toFixed(0)} (${scad.probeUpperLengthMm}/${scad.probeLowerLengthMm}) mm`, `${(derived.probeTotalLengthMm * sf).toFixed(2)} mm`],
    ['Probe Stepped Outer OD (Up / Low)', `D${scad.probeUpperDiameterMm.toFixed(0)} / D${scad.probeLowerDiameterMm.toFixed(0)} mm`, `D${(scad.probeUpperDiameterMm * sf).toFixed(2)} / D${(scad.probeLowerDiameterMm * sf).toFixed(2)}`],
    ['Steel Harpoon Head / Tip OD', `${scad.probeNoseLengthMm.toFixed(0)} mm (R50 Fins) / D21.0`, `${(scad.probeNoseLengthMm * sf).toFixed(2)} / D${(21 * sf).toFixed(2)}`],
    ['Shortened Auger L / Stroke / OD', `${scad.augerLengthMm.toFixed(0)}/${scad.augerStrokeMm.toFixed(0)}/D${scad.augerDiameterMm.toFixed(0)} mm`, `${(scad.augerLengthMm * sf).toFixed(2)}/${(scad.augerStrokeMm * sf).toFixed(2)}`],
    ['Spline Hub Z / Drogue Bay Floor Z', `z=${scad.driveHubZMm.toFixed(0)} / z=${(derived.probeTotalLengthMm - 22).toFixed(0)} mm`, `z=${(scad.driveHubZMm * sf).toFixed(2)} / ${(derived.probeTotalLengthMm - 22) * sf < 100 ? ((derived.probeTotalLengthMm - 22) * sf).toFixed(1) : ''}`],
    ['7-Tube Carousel Pitch / Vial OD x H', `D${(scad.tubeCircleRadiusMm * 2).toFixed(0)} / D${scad.tubeDiameterMm.toFixed(0)}x${scad.tubeHeightMm.toFixed(0)} mm`, `D${(scad.tubeCircleRadiusMm * 2 * sf).toFixed(2)} / D${(scad.tubeDiameterMm * sf).toFixed(2)}`],
    ['Sample Scraper Z / Low-CG Ratio', `z=${scad.scraperZMm.toFixed(0)} mm / ${ed.cgD.toFixed(3)}D`, `z=${(scad.scraperZMm * sf).toFixed(2)} mm`],
  ];

  // Table header
  pdf.setFillColor(241, 245, 249);
  pdf.rect(leftX, y, leftW, 4.8, 'F');
  pdf.setTextColor(30, 41, 59);
  pdf.setFont('courier', 'bold');
  pdf.setFontSize(6.5);
  pdf.text('PARAMETER', leftX + 2, y + 3.4);
  pdf.text('1:1 FLIGHT', leftX + 78, y + 3.4);
  pdf.text('200mm STL', leftX + 112, y + 3.4);
  y += 4.8;

  const dimRowH = 5.3;
  masterDims.forEach(([label, fullVal, scaledVal], idx) => {
    if (idx % 2 === 1) {
      pdf.setFillColor(248, 250, 252);
      pdf.rect(leftX, y, leftW, dimRowH, 'F');
    }
    pdf.setDrawColor(226, 232, 240);
    pdf.line(leftX, y + dimRowH, leftX + leftW, y + dimRowH);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.6);
    pdf.setTextColor(30, 41, 59);
    pdf.text(pdfSafeText(label), leftX + 2, y + 3.6);

    pdf.setFont('courier', 'bold');
    pdf.setFontSize(6.3);
    pdf.setTextColor(15, 23, 42);
    pdf.text(pdfSafeText(fullVal), leftX + 78, y + 3.6);

    pdf.setTextColor(194, 65, 12);
    pdf.text(pdfSafeText(scaledVal), leftX + 112, y + 3.6);
    y += dimRowH;
  });

  // Right Column: 15-Assertion OpenSCAD Clearance Table + 13-Page Drawing Index
  const rightX = 148;
  const rightW = pageW - rightX - 8;
  let ry = 29.5;

  pdf.setFillColor(15, 23, 42);
  pdf.rect(rightX, ry, rightW, 5.8, 'F');
  pdf.setTextColor(248, 250, 252);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.9);
  pdf.text(
    `LIVE OPENSCAD GEOMETRIC ASSERTIONS (${derived.assertions.length} HARD CLEARANCE CHECKS)`,
    rightX + 2.5,
    ry + 4.0
  );
  ry += 5.8;

  pdf.setFillColor(241, 245, 249);
  pdf.rect(rightX, ry, rightW, 4.5, 'F');
  pdf.setTextColor(30, 41, 59);
  pdf.setFont('courier', 'bold');
  pdf.setFontSize(6.2);
  pdf.text('ID', rightX + 1.5, ry + 3.2);
  pdf.text('CHECK', rightX + 16, ry + 3.2);
  pdf.text('MEASURED', rightX + 83, ry + 3.2);
  pdf.text('MARGIN', rightX + 112, ry + 3.2);
  pdf.text('STAT', rightX + 129, ry + 3.2);
  ry += 4.5;

  const rowH = derived.assertions.length >= 15 ? 4.35 : 4.8;
  derived.assertions.forEach((a, idx) => {
    if (idx % 2 === 1) {
      pdf.setFillColor(248, 250, 252);
      pdf.rect(rightX, ry, rightW, rowH, 'F');
    }
    pdf.setDrawColor(226, 232, 240);
    pdf.line(rightX, ry + rowH, rightX + rightW, ry + rowH);

    pdf.setFont('courier', 'bold');
    pdf.setFontSize(6.0);
    pdf.setTextColor(15, 23, 42);
    pdf.text(pdfSafeText(a.id), rightX + 1.5, ry + rowH * 0.72);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.0);
    pdf.setTextColor(30, 41, 59);
    const safeLabel = pdfSafeText(a.label);
    const shortLabel = safeLabel.length > 38 ? `${safeLabel.slice(0, 36)}...` : safeLabel;
    pdf.text(shortLabel, rightX + 16, ry + rowH * 0.72);

    pdf.setFont('courier', 'normal');
    pdf.setFontSize(5.8);
    pdf.text(pdfSafeText(a.measuredText).slice(0, 17), rightX + 83, ry + rowH * 0.72);

    const sign = a.marginMm >= 0 ? '+' : '';
    pdf.text(`${sign}${a.marginMm.toFixed(1)}mm`, rightX + 112, ry + rowH * 0.72);

    pdf.setFont('courier', 'bold');
    if (a.passed) pdf.setTextColor(5, 150, 105);
    else pdf.setTextColor(220, 38, 38);
    pdf.text(a.passed ? 'PASS' : 'FAIL', rightX + 129, ry + rowH * 0.72);
    ry += rowH;
  });

  // Drawing Sheet Index on bottom-right of Page 1
  ry += 2.6;
  pdf.setFillColor(15, 23, 42);
  pdf.rect(rightX, ry, rightW, 5.0, 'F');
  pdf.setTextColor(248, 250, 252);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.2);
  pdf.text(`PACKAGE SHEET INDEX (${totalPages} LANDSCAPE A4 PAGES)`, rightX + 2.5, ry + 3.5);
  ry += 5.4;

  const indexLines = [
    `PAGE 01 : Cover, Master Dimensions (1:1 & 200mm STL) & ${derived.assertions.length} SCAD Assertions`,
    ...PDF_SHEETS.map((s, i) => `PAGE ${String(i + 2).padStart(2, '0')} : ${s.code} - ${pdfSafeText(s.title)}`),
    `PAGE ${totalPages} : 8-Gate Orbital Reentry Physics Equations & Live-Substituted Sheet`,
  ];
  pdf.setFont('courier', 'normal');
  pdf.setFontSize(5.9);
  pdf.setTextColor(51, 65, 85);
  indexLines.forEach((line) => {
    pdf.text(pdfSafeText(line), rightX + 2, ry + 2.7);
    ry += 3.55;
  });

  // Footer Summary Banner on Page 1
  pdf.setFillColor(241, 245, 249);
  pdf.setDrawColor(203, 213, 225);
  pdf.rect(8, 178.5, pageW - 16, 23, 'FD');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.5);
  pdf.setTextColor(15, 23, 42);
  pdf.text(
    'SYNCHRONIZED FLIGHT, LOW-CG 1-PIECE 3D-CF SPACE-FRAME DECK & 200 mm STL SUMMARY',
    11,
    183.8
  );
  pdf.setFont('courier', 'normal');
  pdf.setFontSize(6.6);
  pdf.setTextColor(51, 65, 85);
  pdf.text(
    pdfSafeText(
      `ORBIT/ENTRY: ${m.orbitKm} km -> EI 125 km @ ${live.entryV.toFixed(0)} m/s, FPA ${live.fpaDeg.toFixed(2)} deg | Peak q = ${(live.peakQWm2 / 1e4).toFixed(2)} W/cm^2 | Peak Decel = ${live.peakDecelG.toFixed(2)} g0 | Bulk TPS = ${live.bulkTempC.toFixed(1)} C (Rem ${live.remTpsMm.toFixed(1)} mm)`
    ),
    11,
    189.2
  );
  pdf.text(
    pdfSafeText(
      `LOW-CG DECK & N2: 1-Pc 3D-CF Filament Honeycomb Space-Frame Deck seats carrier ${derived.carrierHeatShieldGapMm.toFixed(0)} mm (<=35 mm) above TPS (CG ${ed.cgD.toFixed(3)}D) | N2 = ${live.n2TotalG.toFixed(2)} g (+20% + heel, ${sim.gas.effectiveTankLitres.toFixed(4)} L)`
    ),
    11,
    194.0
  );
  pdf.text(
    pdfSafeText(
      `COMPANION STL KIT: ${stlSummary.partCount} unique watertight parts (1 each of every FREYA component) scaled uniformly by x${stlSummary.scaleFactor.toFixed(5)} so Heat Shield Apex -> Reentry Bell Exit = 200.00 mm.`
    ),
    11,
    198.8
  );

  // --------------------------------------------------------------------------
  // PAGES 2–12: ALL 11 HIGH-RESOLUTION CAD BLUEPRINT SHEETS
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
        pdfSafeText(
          `FREYA-SRS-FDS001-R12  |  CONFIG ${configKey}  |  ${sheet.code}  |  ${sheet.title.toUpperCase()}`
        ),
        7,
        5.5
      );
      pdf.setTextColor(251, 146, 60);
      pdf.text(
        `PAGE ${i + 2} OF ${totalPages}  |  200mm STL SCALE 1:${stlSummary.scaleRatioInv.toFixed(2)}`,
        pageW - 7,
        5.5,
        { align: 'right' }
      );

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
  // PAGE 12: 8-GATE ORBITAL REENTRY ENGINEERING FORMULAS & NOTES SHEET
  // --------------------------------------------------------------------------
  pdf.addPage('a4', 'landscape');
  pdf.setFillColor(8, 16, 28);
  pdf.rect(0, 0, pageW, 18, 'F');
  pdf.setFillColor(234, 88, 12);
  pdf.rect(0, 18, pageW, 1.2, 'F');

  pdf.setTextColor(248, 250, 252);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(12);
  pdf.text(
    `FREYA CONFIG ${configKey} - 8-GATE ORBITAL REENTRY FORMULAS & LIVE SUBSTITUTIONS`,
    8,
    9.5
  );
  pdf.setFont('courier', 'normal');
  pdf.setFontSize(7.5);
  pdf.setTextColor(148, 163, 184);
  pdf.text(
    `SYNCHRONIZED TO RK4 ENTRY, SUTTON-GRAVES + TAUBER-SUTTON TPS SOAK, PONCELET DURICRUST PENETRATION & ELECTRA UHF  |  PAGE ${totalPages} OF ${totalPages}`,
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
    pdf.text(pdfSafeText(`${g.gate} - ${g.title}`), cx + 2.5, cy + 4.8);
    pdf.setFont('courier', 'bold');
    pdf.setFontSize(7.0);
    pdf.setTextColor(194, 65, 12);
    pdf.text(pdfSafeText(g.req), cx + cardW - 2.5, cy + 4.8, { align: 'right' });

    // Formula dark box
    pdf.setFillColor(15, 23, 42);
    pdf.rect(cx + 2.5, cy + 9, cardW - 5, 7.2, 'F');
    pdf.setFont('courier', 'normal');
    pdf.setFontSize(6.9);
    pdf.setTextColor(252, 211, 77);
    pdf.text(pdfSafeText(g.formula), cx + 4, cy + 13.7);

    // Live values box
    pdf.setFillColor(236, 253, 245);
    pdf.setDrawColor(167, 243, 208);
    pdf.rect(cx + 2.5, cy + 17.8, cardW - 5, 7.4, 'FD');
    pdf.setFont('courier', 'bold');
    pdf.setFontSize(6.6);
    pdf.setTextColor(6, 95, 70);
    const liveLines = pdf.splitTextToSize(`LIVE: ${pdfSafeText(g.live)}`, cardW - 8);
    pdf.text(liveLines.slice(0, 2), cx + 4, cy + 21.4);

    // Engineering comment
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.0);
    pdf.setTextColor(51, 65, 85);
    const cLines = pdf.splitTextToSize(pdfSafeText(g.comment), cardW - 5);
    pdf.text(cLines.slice(0, 3), cx + 2.5, cy + 29.4);
  });

  // Footer
  pdf.setFont('courier', 'normal');
  pdf.setFontSize(6.6);
  pdf.setTextColor(100, 116, 139);
  pdf.text(
    pdfSafeText(
      `FREYA MARS MISSION ENGINEERING LAB  |  ALL ${PDF_SHEETS.length} SCAD BLUEPRINTS + MASTER DIMENSIONS + REENTRY FORMULAS  |  EXTRACTION ALT ${(f.extractionAltM / 1000).toFixed(1)} km`
    ),
    8,
    206.5
  );

  const filename = `freya-config-${configKey.toLowerCase()}-all-scad-blueprints.pdf`;
  const blob = pdf.output('blob');
  return {
    blob,
    filename,
    pageCount: totalPages,
  };
}

export async function exportAllScadToPdf(
  state: FreyaSimulationState,
  sim: FlightSimulationResult,
  overlays: BlueprintOverlayFlags
): Promise<PdfExportResult> {
  const { blob, filename, pageCount } = await buildAllScadPdfBlob(state, sim, overlays);
  const handle = triggerBlobDownload(blob, filename);
  return {
    ...handle,
    pageCount,
  };
}

// ============================================================================
// 1A-2. SCAD DRAWINGS + VISUAL SUBASSEMBLY IMAGES PORTFOLIO PDF (A4 LANDSCAPE)
// ============================================================================

async function loadImageForPdf(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function compositeTransparentVisualToJpeg(
  img: HTMLImageElement,
  tileW: number,
  tileH: number
): string | null {
  const canvas = document.createElement('canvas');
  canvas.width = tileW;
  canvas.height = tileH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Radial dark studio backdrop matching the live CAD visual cards
  const grad = ctx.createRadialGradient(
    tileW * 0.5,
    tileH * 0.5,
    tileW * 0.05,
    tileW * 0.5,
    tileH * 0.5,
    Math.max(tileW, tileH) * 0.65
  );
  grad.addColorStop(0, '#1e293b');
  grad.addColorStop(0.62, '#0f172a');
  grad.addColorStop(1, '#090f1d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, tileW, tileH);

  // Subtle corner technical framing ticks
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.lineWidth = 1.5;
  const tick = 10;
  const m = 6;
  ctx.beginPath();
  ctx.moveTo(m, m + tick);
  ctx.lineTo(m, m);
  ctx.lineTo(m + tick, m);
  ctx.moveTo(tileW - m - tick, m);
  ctx.lineTo(tileW - m, m);
  ctx.lineTo(tileW - m, m + tick);
  ctx.moveTo(m, tileH - m - tick);
  ctx.lineTo(m, tileH - m);
  ctx.lineTo(m + tick, tileH - m);
  ctx.moveTo(tileW - m - tick, tileH - m);
  ctx.lineTo(tileW - m, tileH - m);
  ctx.lineTo(tileW - m, tileH - m - tick);
  ctx.stroke();

  // Exact object-contain scaling with subtle drop shadow (zero stretching)
  const padX = tileW * 0.06;
  const padY = tileH * 0.06;
  const maxW = tileW - padX * 2;
  const maxH = tileH - padY * 2;
  const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
  let dw = maxW;
  let dh = dw / aspect;
  if (dh > maxH) {
    dh = maxH;
    dw = dh * aspect;
  }
  const dx = (tileW - dw) / 2;
  const dy = (tileH - dh) / 2;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = Math.round(tileH * 0.05);
  ctx.shadowOffsetY = Math.round(tileH * 0.02);
  ctx.drawImage(img, dx, dy, dw, dh);
  ctx.restore();

  return canvas.toDataURL('image/jpeg', 0.92);
}

function getArtifactSpecsForPlate(item: HardwareArtifactImage): {
  shortTitle: string;
  originPart: string;
  pwbSpec: string;
  mountingSpec: string;
} {
  const catalogEntry = COTS_PWB_CATALOG[item.id as CotsPwbId];
  if (catalogEntry) {
    return {
      shortTitle: catalogEntry.shortTitle,
      originPart: catalogEntry.originPart,
      pwbSpec: catalogEntry.pwbSpec,
      mountingSpec: catalogEntry.mountingSpec,
    };
  }
  return {
    shortTitle: 'Circular 3D-CF Stack (TX, Ctrl, Alt, Batt)',
    originPart: '4 Circular 3D-Printed CF-PEEK Cutout Shelves w/ 4× Stacked Standoff Legs (Fits Carrier Ø124/140 Center Bay)',
    pwbSpec: 'Rectangular bare FR-4 PWBs: Digital Altimeter, Probe Chute Release Controller, 400 MHz UHF TX & Battery+BMS',
    mountingSpec: 'Stacked circular CF-PEEK shelves & vertical standoff legs tie all 4 rectangular boards cleanly inside Carrier cylinder',
  };
}

export async function buildScadWithVisualsPdfBlob(
  state: FreyaSimulationState,
  sim: FlightSimulationResult,
  overlays: BlueprintOverlayFlags
): Promise<{ blob: Blob; filename: string; pageCount: number }> {
  // Ensure all latest transparent PNGs are loaded before rendering blueprints & visual plates
  if (Object.keys(getCachedCotsImages()).length < COTS_PWB_LIST.length) {
    await Promise.race([
      ensureCotsImagesLoading(),
      new Promise<void>((resolve) => setTimeout(resolve, 3500)),
    ]);
  }

  const cachedMap = getCachedCotsImages();
  const urlImageMap = new Map<string, HTMLImageElement>();
  COTS_PWB_LIST.forEach((item) => {
    const el = cachedMap[item.id];
    if (el && el.complete && el.naturalWidth > 0) {
      urlImageMap.set(item.imageUrl, el);
    }
  });
  await Promise.all(
    HARDWARE_ARTIFACT_IMAGES.map(async (item) => {
      if (urlImageMap.has(item.imageUrl)) return;
      const loaded = await loadImageForPdf(item.imageUrl);
      if (loaded && loaded.naturalWidth > 0) {
        urlImageMap.set(item.imageUrl, loaded);
      }
    })
  );

  const { configKey, scad, mission: m, flight: f, entryDesign: ed } = state;
  const derived = sim.scadDerived;
  const live = computeLiveReentryMetrics(state, sim);
  const stlSummary = getMultiPartStlSummary(state, sim);
  const gates = buildReentryGates(state, sim);
  const passCount = derived.assertions.filter((a) => a.passed).length;

  const visualPlatePageCount = Math.ceil(HARDWARE_ARTIFACT_IMAGES.length / 4); // 13 items -> 4 pages
  const totalPages = 1 + PDF_SHEETS.length + visualPlatePageCount + 1; // Cover + 11 Paired Sheets + 4 Visual Plates + Formulas

  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageW = 297;
  const pageH = 210;

  // --------------------------------------------------------------------------
  // PAGE 1: COVER SHEET, MASTER DIMENSIONS & 15-ASSERTION VERIFICATION
  // --------------------------------------------------------------------------
  pdf.setFillColor(8, 16, 28);
  pdf.rect(0, 0, pageW, 24, 'F');
  pdf.setFillColor(16, 185, 129);
  pdf.rect(0, 24, pageW, 1.4, 'F');

  pdf.setTextColor(248, 250, 252);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(13.0);
  pdf.text(
    pdfSafeText(
      `FREYA MARS MISSION - SCAD DRAWINGS & VISUAL SUBASSEMBLY PORTFOLIO (CONFIG ${configKey})`
    ),
    8,
    10.5
  );

  pdf.setFont('courier', 'normal');
  pdf.setFontSize(7.5);
  pdf.setTextColor(148, 163, 184);
  pdf.text(
    pdfSafeText(
      `SRS DOC: FREYA-SRS-FDS001-R12  |  11 SCAD BLUEPRINTS + ${HARDWARE_ARTIFACT_IMAGES.length} TRANSPARENT VISUAL SUBASSEMBLY RENDERS  |  SCAD: ${passCount}/${derived.assertions.length} ${derived.allPassed ? 'PASS' : 'CHECK'}`
    ),
    8,
    16.5
  );
  pdf.text(
    pdfSafeText(
      `WET MASS: ${m.wetKg.toFixed(3)} kg (${m.count}x ${m.probeKg.toFixed(3)} kg PROBES)  |  FULL AXIAL STACK: ${stlSummary.totalStackHeightMm.toFixed(1)} mm  |  200 mm STL SCALE: 1 : ${stlSummary.scaleRatioInv.toFixed(3)}`
    ),
    8,
    21.2
  );

  // Left Column: Master Dimensional Schedule
  const leftX = 8;
  const leftW = 135;
  let y = 29.5;

  pdf.setFillColor(15, 23, 42);
  pdf.rect(leftX, y, leftW, 5.8, 'F');
  pdf.setTextColor(248, 250, 252);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.9);
  pdf.text('MASTER DIMENSIONAL SCHEDULE (1:1 FLIGHT & 200 mm STL SCALE)', leftX + 2.5, y + 4.0);
  y += 5.8;

  const sf = stlSummary.scaleFactor;
  const masterDims: [string, string, string][] = [
    ['Total Axial Stack (Shield Apex -> Bell Exit)', `${stlSummary.totalStackHeightMm.toFixed(1)} mm`, '200.00 mm'],
    ['70 deg Sphere-Cone Capsule Diameter (D)', `${derived.diameterMm.toFixed(1)} mm`, `${(derived.diameterMm * sf).toFixed(2)} mm`],
    ['Capsule Height (H = 0.75 * D)', `${derived.capsuleHeightMm.toFixed(1)} mm`, `${(derived.capsuleHeightMm * sf).toFixed(2)} mm`],
    ['SLA-561V Heat Shield Axial Thickness', `${derived.tpsAxialThicknessMm.toFixed(1)} mm`, `${(derived.tpsAxialThicknessMm * sf).toFixed(2)} mm`],
    ['1-Pc 3D-CF Space-Frame Deck Shelf Z', `z=${derived.deckZMm.toFixed(1)} mm (-${derived.carrierDepressionDepthMm.toFixed(0)} recess)`, `${(derived.deckZMm * sf).toFixed(2)} mm`],
    ['Recessed Carrier Base Z & TPS Gap', `z=${derived.carrierZMm.toFixed(1)} (${derived.carrierHeatShieldGapMm.toFixed(0)}mm<=35)`, `${(derived.carrierZMm * sf).toFixed(2)} mm`],
    ['2x 180 deg SS Clamshell (Raw Bot Edge)', `${derived.clamshellWallMm.toFixed(2)} mm SS (90 deg inw. seam flanges, 12 U-ribs, no bot flange)`, `${(derived.clamshellWallMm * sf).toFixed(2)} mm`],
    ['3D-CF Top Cover Mating Ring (Flush)', `ID D${(derived.matingRingInnerRadiusMm * 2).toFixed(0)} / Flush OD D${(derived.matingRingOuterRadiusMm * 2).toFixed(0)} x ${derived.matingRingHeightMm}mm`, `D${(derived.matingRingOuterRadiusMm * 2 * sf).toFixed(2)} mm`],
    ['Reentry Module Tri-Truss OD x H', `D${scad.reentryModuleDiameterMm.toFixed(0)} x ${scad.reentryModuleHeightMm.toFixed(0)} mm`, `D${(scad.reentryModuleDiameterMm * sf).toFixed(2)} x ${(scad.reentryModuleHeightMm * sf).toFixed(2)}`],
    ['2x Right-Sized N2 COPV Tank (Each)', `D${derived.n2TankOuterDiameterMm.toFixed(1)} x ${derived.n2TankLengthMm.toFixed(1)} mm`, `D${(derived.n2TankOuterDiameterMm * sf).toFixed(2)} x ${(derived.n2TankLengthMm * sf).toFixed(2)}`],
    ['Probe Carrier Outer OD x Pocket Depth', `D${(scad.carrierRadiusMm * 2).toFixed(0)} x ${derived.carrierPocketDepthMm.toFixed(0)} mm`, `D${(scad.carrierRadiusMm * 2 * sf).toFixed(2)} x ${(derived.carrierPocketDepthMm * sf).toFixed(2)}`],
    ['Probe Pocket Pitch OD / Bore OD', `D${(scad.pocketPitchRadiusMm * 2).toFixed(0)} / D${scad.pocketDiameterMm.toFixed(0)} mm`, `D${(scad.pocketPitchRadiusMm * 2 * sf).toFixed(2)} / D${(scad.pocketDiameterMm * sf).toFixed(2)}`],
    ['Integrated-Top Mortar (== Carrier OD)', `D${derived.mortarOuterDiameterMm.toFixed(0)} x ${derived.mortarHeightMm.toFixed(0)} (Flange D${derived.mortarFlangeOuterDiameterMm}, 3x Fem Latch)`, `D${(derived.mortarOuterDiameterMm * sf).toFixed(2)} x ${(derived.mortarHeightMm * sf).toFixed(2)}`],
    ['Central Circular 3D-CF Avionics Bay', `D${(scad.centerChamberRadiusMm * 2).toFixed(0)} mm (4-shelf stack)`, `D${(scad.centerChamberRadiusMm * 2 * sf).toFixed(2)} mm`],
    ['Science Probe Total L (Upper / Lower)', `${derived.probeTotalLengthMm.toFixed(0)} (${scad.probeUpperLengthMm}/${scad.probeLowerLengthMm}) mm`, `${(derived.probeTotalLengthMm * sf).toFixed(2)} mm`],
    ['Probe Stepped Outer OD (Up / Low)', `D${scad.probeUpperDiameterMm.toFixed(0)} / D${scad.probeLowerDiameterMm.toFixed(0)} mm`, `D${(scad.probeUpperDiameterMm * sf).toFixed(2)} / D${(scad.probeLowerDiameterMm * sf).toFixed(2)}`],
    ['Steel Harpoon Head / Tip OD', `${scad.probeNoseLengthMm.toFixed(0)} mm (R50 Fins) / D21.0`, `${(scad.probeNoseLengthMm * sf).toFixed(2)} / D${(21 * sf).toFixed(2)}`],
    ['Shortened Auger L / Stroke / OD', `${scad.augerLengthMm.toFixed(0)}/${scad.augerStrokeMm.toFixed(0)}/D${scad.augerDiameterMm.toFixed(0)} mm`, `${(scad.augerLengthMm * sf).toFixed(2)}/${(scad.augerStrokeMm * sf).toFixed(2)}`],
    ['Spline Hub Z / Drogue Bay Floor Z', `z=${scad.driveHubZMm.toFixed(0)} / z=${(derived.probeTotalLengthMm - 22).toFixed(0)} mm`, `z=${(scad.driveHubZMm * sf).toFixed(2)} / ${((derived.probeTotalLengthMm - 22) * sf).toFixed(1)}`],
    ['7-Tube Carousel Pitch / Vial OD x H', `D${(scad.tubeCircleRadiusMm * 2).toFixed(0)} / D${scad.tubeDiameterMm.toFixed(0)}x${scad.tubeHeightMm.toFixed(0)} mm`, `D${(scad.tubeCircleRadiusMm * 2 * sf).toFixed(2)} / D${(scad.tubeDiameterMm * sf).toFixed(2)}`],
    ['Sample Scraper Z / Low-CG Ratio', `z=${scad.scraperZMm.toFixed(0)} mm / ${ed.cgD.toFixed(3)}D`, `z=${(scad.scraperZMm * sf).toFixed(2)} mm`],
  ];

  pdf.setFillColor(241, 245, 249);
  pdf.rect(leftX, y, leftW, 4.8, 'F');
  pdf.setTextColor(30, 41, 59);
  pdf.setFont('courier', 'bold');
  pdf.setFontSize(6.5);
  pdf.text('PARAMETER', leftX + 2, y + 3.4);
  pdf.text('1:1 FLIGHT', leftX + 78, y + 3.4);
  pdf.text('200mm STL', leftX + 112, y + 3.4);
  y += 4.8;

  const dimRowH = 5.3;
  masterDims.forEach(([label, fullVal, scaledVal], idx) => {
    if (idx % 2 === 1) {
      pdf.setFillColor(248, 250, 252);
      pdf.rect(leftX, y, leftW, dimRowH, 'F');
    }
    pdf.setDrawColor(226, 232, 240);
    pdf.line(leftX, y + dimRowH, leftX + leftW, y + dimRowH);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.6);
    pdf.setTextColor(30, 41, 59);
    pdf.text(pdfSafeText(label), leftX + 2, y + 3.6);
    pdf.setFont('courier', 'bold');
    pdf.setFontSize(6.3);
    pdf.setTextColor(15, 23, 42);
    pdf.text(pdfSafeText(fullVal), leftX + 78, y + 3.6);
    pdf.setTextColor(194, 65, 12);
    pdf.text(pdfSafeText(scaledVal), leftX + 112, y + 3.6);
    y += dimRowH;
  });

  // Right Column: 15 Assertions + Portfolio Index
  const rightX = 148;
  const rightW = pageW - rightX - 8;
  let ry = 29.5;

  pdf.setFillColor(15, 23, 42);
  pdf.rect(rightX, ry, rightW, 5.8, 'F');
  pdf.setTextColor(248, 250, 252);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.9);
  pdf.text(
    `LIVE OPENSCAD GEOMETRIC ASSERTIONS (${derived.assertions.length} HARD CLEARANCE CHECKS)`,
    rightX + 2.5,
    ry + 4.0
  );
  ry += 5.8;

  pdf.setFillColor(241, 245, 249);
  pdf.rect(rightX, ry, rightW, 4.5, 'F');
  pdf.setTextColor(30, 41, 59);
  pdf.setFont('courier', 'bold');
  pdf.setFontSize(6.2);
  pdf.text('ID', rightX + 1.5, ry + 3.2);
  pdf.text('CHECK', rightX + 16, ry + 3.2);
  pdf.text('MEASURED', rightX + 83, ry + 3.2);
  pdf.text('MARGIN', rightX + 112, ry + 3.2);
  pdf.text('STAT', rightX + 129, ry + 3.2);
  ry += 4.5;

  const rowH = derived.assertions.length >= 15 ? 4.35 : 4.8;
  derived.assertions.forEach((a, idx) => {
    if (idx % 2 === 1) {
      pdf.setFillColor(248, 250, 252);
      pdf.rect(rightX, ry, rightW, rowH, 'F');
    }
    pdf.setDrawColor(226, 232, 240);
    pdf.line(rightX, ry + rowH, rightX + rightW, ry + rowH);
    pdf.setFont('courier', 'bold');
    pdf.setFontSize(6.0);
    pdf.setTextColor(15, 23, 42);
    pdf.text(pdfSafeText(a.id), rightX + 1.5, ry + rowH * 0.72);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.0);
    pdf.setTextColor(30, 41, 59);
    const safeLabel = pdfSafeText(a.label);
    pdf.text(safeLabel.length > 38 ? `${safeLabel.slice(0, 36)}...` : safeLabel, rightX + 16, ry + rowH * 0.72);
    pdf.setFont('courier', 'normal');
    pdf.setFontSize(5.8);
    pdf.text(pdfSafeText(a.measuredText).slice(0, 17), rightX + 83, ry + rowH * 0.72);
    const sign = a.marginMm >= 0 ? '+' : '';
    pdf.text(`${sign}${a.marginMm.toFixed(1)}mm`, rightX + 112, ry + rowH * 0.72);
    pdf.setFont('courier', 'bold');
    if (a.passed) pdf.setTextColor(5, 150, 105);
    else pdf.setTextColor(220, 38, 38);
    pdf.text(a.passed ? 'PASS' : 'FAIL', rightX + 129, ry + rowH * 0.72);
    ry += rowH;
  });

  ry += 2.4;
  pdf.setFillColor(15, 23, 42);
  pdf.rect(rightX, ry, rightW, 5.0, 'F');
  pdf.setTextColor(248, 250, 252);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.1);
  pdf.text(`PORTFOLIO SHEET INDEX (${totalPages} LANDSCAPE A4 PAGES)`, rightX + 2.5, ry + 3.5);
  ry += 5.2;

  const visualStartPage = 2 + PDF_SHEETS.length;
  const visualEndPage = visualStartPage + visualPlatePageCount - 1;
  const indexLines = [
    `PAGE 01 : Cover, Master Dimensions (1:1 & 200mm STL) & ${derived.assertions.length} SCAD Assertions`,
    ...PDF_SHEETS.map((s, i) => {
      const subCount = getCotsItemsForView(s.mode, configKey).length;
      const tag = subCount > 0 ? ` [+${subCount} Visuals]` : ' [Clean 2D]';
      return `PAGE ${String(i + 2).padStart(2, '0')} : ${s.code} - ${pdfSafeText(s.title).slice(0, 44)}${tag}`;
    }),
    `PAGES ${visualStartPage}-${visualEndPage} : Large-Format Visual Subassembly Reference Plates (${HARDWARE_ARTIFACT_IMAGES.length} Renders + BOM)`,
    `PAGE ${totalPages} : 8-Gate Orbital Reentry Physics Equations & Live-Substituted Sheet`,
  ];
  pdf.setFont('courier', 'normal');
  pdf.setFontSize(5.75);
  pdf.setTextColor(51, 65, 85);
  indexLines.forEach((line) => {
    pdf.text(pdfSafeText(line), rightX + 2, ry + 2.5);
    ry += 3.5;
  });

  // Footer Summary Banner on Page 1
  pdf.setFillColor(241, 245, 249);
  pdf.setDrawColor(203, 213, 225);
  pdf.rect(8, 178.5, pageW - 16, 23, 'FD');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.5);
  pdf.setTextColor(15, 23, 42);
  pdf.text(
    'SYNCHRONIZED SCAD BLUEPRINTS + TRANSPARENT SUBASSEMBLY VISUALS PORTFOLIO',
    11,
    183.8
  );
  pdf.setFont('courier', 'normal');
  pdf.setFontSize(6.6);
  pdf.setTextColor(51, 65, 85);
  pdf.text(
    pdfSafeText(
      `ORBIT/ENTRY: ${m.orbitKm} km -> EI 125 km @ ${live.entryV.toFixed(0)} m/s, FPA ${live.fpaDeg.toFixed(2)} deg | Peak q = ${(live.peakQWm2 / 1e4).toFixed(2)} W/cm^2 | Peak Decel = ${live.peakDecelG.toFixed(2)} g0 | Bulk TPS = ${live.bulkTempC.toFixed(1)} C`
    ),
    11,
    189.2
  );
  pdf.text(
    pdfSafeText(
      `PAIRED BLUEPRINTS: Sheets 01-10 pair each parametric OpenSCAD drawing directly with its installed hardware subassembly visuals; Sheets ${visualStartPage}-${visualEndPage} present all ${HARDWARE_ARTIFACT_IMAGES.length} transparent renders in large 2x2 plates.`
    ),
    11,
    194.0
  );
  pdf.text(
    pdfSafeText(
      `AUTHORITY STANDARD: Primary OpenSCAD (scadModel.ts) & Secondary FREYA-SRS-FDS001-R12 | 200 mm STL Kit (${stlSummary.partCount} parts, scale x${stlSummary.scaleFactor.toFixed(5)}) | CG ${ed.cgD.toFixed(3)}D.`
    ),
    11,
    198.8
  );

  // Pre-composite thumbnail cache (keyed by imageUrl + size) to keep generation fast
  const thumbCache = new Map<string, string>();
  const getVisualDataUrl = (imageUrl: string, w: number, h: number): string | null => {
    const key = `${imageUrl}|${w}x${h}`;
    if (thumbCache.has(key)) return thumbCache.get(key)!;
    const imgEl = urlImageMap.get(imageUrl);
    if (!imgEl) return null;
    const dataUrl = compositeTransparentVisualToJpeg(imgEl, w, h);
    if (dataUrl) thumbCache.set(key, dataUrl);
    return dataUrl;
  };

  // --------------------------------------------------------------------------
  // PAGES 2–12: ALL 11 SCAD BLUEPRINTS PAIRED WITH VIEW-RELEVANT VISUAL IMAGES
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
      const subItems = getCotsItemsForView(sheet.mode, configKey);
      const hasVisualStrip = subItems.length > 0;

      pdf.addPage('a4', 'landscape');
      pdf.setFillColor(8, 16, 28);
      pdf.rect(0, 0, pageW, pageH, 'F');

      // Top engineering sheet strip
      pdf.setFont('courier', 'bold');
      pdf.setFontSize(7.1);
      pdf.setTextColor(148, 163, 184);
      pdf.text(
        pdfSafeText(
          `FREYA-SRS-FDS001-R12  |  CONFIG ${configKey}  |  ${sheet.code}  |  ${sheet.title.toUpperCase()}`
        ),
        6,
        5.2
      );
      pdf.setTextColor(52, 211, 153);
      pdf.text(
        `PAGE ${i + 2} OF ${totalPages}  |  ${hasVisualStrip ? `SCAD + ${subItems.length} VISUAL SUBASSEMBLIES` : 'CLEAN 2D MISSION BLUEPRINT'}`,
        pageW - 6,
        5.2,
        { align: 'right' }
      );

      // Render high-res SCAD blueprint onto offscreen canvas
      offCtx.setTransform(1, 0, 0, 1, 0, 0);
      renderScadBlueprintToCanvas(offCtx, canvasW, canvasH, sheet.mode, state, sim, overlays);
      const blueprintUrl = offCanvas.toDataURL('image/png');

      if (hasVisualStrip) {
        // Top zone: SCAD engineering drawing (exact 1680:1040 aspect, zero stretching)
        const availW = pageW - 12;
        const availH = 135.5;
        const imgAspect = canvasW / canvasH;
        let drawW = availW;
        let drawH = drawW / imgAspect;
        if (drawH > availH) {
          drawH = availH;
          drawW = drawH * imgAspect;
        }
        const dx = (pageW - drawW) / 2;
        const dy = 7.0 + (availH - drawH) / 2;
        pdf.addImage(blueprintUrl, 'PNG', dx, dy, drawW, drawH, undefined, 'FAST');

        // Divider bar for View-Relevant Visual Subassembly Strip
        const stripTop = 144.2;
        pdf.setFillColor(15, 23, 42);
        pdf.setDrawColor(16, 185, 129);
        pdf.setLineWidth(0.25);
        pdf.line(6, stripTop, pageW - 6, stripTop);

        pdf.setFont('courier', 'bold');
        pdf.setFontSize(6.5);
        pdf.setTextColor(52, 211, 153);
        pdf.text(
          pdfSafeText(
            `VIEW-RELEVANT VISUAL SUBASSEMBLY IMAGES (${subItems.length} ASSEMBLIES INSTALLED IN THIS SCAD VIEW - CONFIG ${configKey})`
          ),
          6,
          stripTop + 3.6
        );
        pdf.setFont('courier', 'normal');
        pdf.setFontSize(6.0);
        pdf.setTextColor(148, 163, 184);
        pdf.text(
          `SCAD-PROPORTIONED TRANSPARENT HARDWARE RENDERS  |  FULL 2x2 PLATES ON PAGES ${visualStartPage}-${visualEndPage}`,
          pageW - 6,
          stripTop + 3.6,
          { align: 'right' }
        );

        // Render up to 4 side-by-side visual subassembly cards
        const cardCount = subItems.length;
        const gap = 3.0;
        const stripW = pageW - 12;
        const cardW = (stripW - gap * (cardCount - 1)) / cardCount;
        const cardY = stripTop + 5.2;
        const cardH = pageH - cardY - 4.0; // ~56.6 mm tall
        const imgBoxH = 34.5;

        subItems.forEach((item, idx) => {
          const cx = 6 + idx * (cardW + gap);

          // Card frame
          pdf.setFillColor(12, 20, 35);
          pdf.setDrawColor(30, 64, 80);
          pdf.setLineWidth(0.28);
          pdf.rect(cx, cardY, cardW, cardH, 'FD');

          // High-DPI composited transparent visual image
          const visualData = getVisualDataUrl(item.imageUrl, 600, 310);
          if (visualData) {
            pdf.addImage(visualData, 'JPEG', cx + 0.8, cardY + 0.8, cardW - 1.6, imgBoxH, undefined, 'FAST');
          }

          // Top-left category tag pill inside image box
          pdf.setFillColor(8, 16, 28);
          pdf.rect(cx + 1.6, cardY + 1.6, 23.5, 3.6, 'F');
          pdf.setFont('courier', 'bold');
          pdf.setFontSize(5.0);
          if (item.category === '3D-CF INTERIOR') pdf.setTextColor(125, 211, 252);
          else if (item.category === 'SEMI-COTS FAB') pdf.setTextColor(253, 186, 116);
          else pdf.setTextColor(110, 231, 183);
          pdf.text(pdfSafeText(item.category), cx + 2.4, cardY + 4.1);

          // Top-right mass badge
          const massLabel = item.massG >= 1000 ? `${(item.massG / 1000).toFixed(2)} kg` : `${item.massG} g`;
          pdf.setFillColor(8, 16, 28);
          pdf.rect(cx + cardW - 16.5, cardY + 1.6, 15.0, 3.6, 'F');
          pdf.setTextColor(250, 204, 21);
          pdf.text(pdfSafeText(massLabel), cx + cardW - 2.3, cardY + 4.1, { align: 'right' });

          // Card text block below image
          const ty = cardY + imgBoxH + 3.4;
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(6.2);
          pdf.setTextColor(241, 245, 249);
          pdf.text(pdfSafeText(item.shortTitle).slice(0, 36), cx + 1.8, ty);

          pdf.setFont('courier', 'normal');
          pdf.setFontSize(5.3);
          pdf.setTextColor(125, 211, 252);
          pdf.text(pdfSafeText(item.dimsMm).slice(0, 38), cx + 1.8, ty + 3.6);

          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(5.2);
          pdf.setTextColor(203, 213, 225);
          const specLines = pdf.splitTextToSize(pdfSafeText(item.pwbSpec), cardW - 3.6);
          pdf.text(specLines.slice(0, 2), cx + 1.8, ty + 7.2);

          pdf.setTextColor(148, 163, 184);
          const mntLines = pdf.splitTextToSize(`Mount: ${pdfSafeText(item.mountingSpec)}`, cardW - 3.6);
          pdf.text(mntLines.slice(0, 1), cx + 1.8, ty + 13.8);
        });
      } else {
        // Full-page clean 2D Orbital Reentry blueprint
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
        pdf.addImage(blueprintUrl, 'PNG', dx, dy, drawW, drawH, undefined, 'FAST');
      }
    }
  }

  // --------------------------------------------------------------------------
  // PAGES 13–16: LARGE-FORMAT VISUAL SUBASSEMBLY REFERENCE PLATES (ALL 13)
  // --------------------------------------------------------------------------
  for (let p = 0; p < visualPlatePageCount; p++) {
    const sliceStart = p * 4;
    const pageItems = HARDWARE_ARTIFACT_IMAGES.slice(sliceStart, sliceStart + 4);
    const currentPageNum = visualStartPage + p;

    pdf.addPage('a4', 'landscape');
    pdf.setFillColor(8, 16, 28);
    pdf.rect(0, 0, pageW, pageH, 'F');

    // Header band
    pdf.setFillColor(12, 22, 38);
    pdf.rect(0, 0, pageW, 17, 'F');
    pdf.setFillColor(16, 185, 129);
    pdf.rect(0, 17, pageW, 1.0, 'F');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(11.0);
    pdf.setTextColor(248, 250, 252);
    pdf.text(
      pdfSafeText(
        `FREYA CONFIG ${configKey} - VISUAL SUBASSEMBLY HARDWARE PLATES (PLATE ${p + 1} OF ${visualPlatePageCount})`
      ),
      7,
      8.5
    );
    pdf.setFont('courier', 'normal');
    pdf.setFontSize(7.0);
    pdf.setTextColor(148, 163, 184);
    pdf.text(
      pdfSafeText(
        `ITEMS ${sliceStart + 1}-${sliceStart + pageItems.length} OF ${HARDWARE_ARTIFACT_IMAGES.length}  |  SCAD-PROPORTIONED TRANSPARENT RGBA PNG HARDWARE ARTIFACTS  |  FREYA-SRS-FDS001-R12`
      ),
      7,
      14.0
    );
    pdf.setTextColor(52, 211, 153);
    pdf.text(`PAGE ${currentPageNum} OF ${totalPages}`, pageW - 7, 14.0, { align: 'right' });

    const gridX = 7;
    const gridY = 21;
    const gapX = 5;
    const gapY = 5;
    const cardW = (pageW - 14 - gapX) / 2; // 139 mm
    const cardH = (pageH - gridY - 6 - gapY) / 2; // 89 mm

    pageItems.forEach((artifact, localIdx) => {
      const globalIdx = sliceStart + localIdx + 1;
      const col = localIdx % 2;
      const row = Math.floor(localIdx / 2);
      const cx = gridX + col * (cardW + gapX);
      const cy = gridY + row * (cardH + gapY);
      const details = getArtifactSpecsForPlate(artifact);

      // Card container
      pdf.setFillColor(15, 23, 42);
      pdf.setDrawColor(51, 65, 85);
      pdf.setLineWidth(0.3);
      pdf.rect(cx, cy, cardW, cardH, 'FD');

      // Card header strip
      pdf.setFillColor(10, 17, 30);
      pdf.rect(cx, cy, cardW, 7.5, 'F');
      pdf.setFont('courier', 'bold');
      pdf.setFontSize(7.1);
      pdf.setTextColor(248, 250, 252);
      pdf.text(
        pdfSafeText(`${String(globalIdx).padStart(2, '0')} | ${details.shortTitle}`),
        cx + 2.5,
        cy + 5.0
      );

      const massStr = artifact.massG >= 1000 ? `${(artifact.massG / 1000).toFixed(2)} kg` : `${artifact.massG} g`;
      pdf.setFontSize(6.6);
      if (artifact.category === '3D-CF INTERIOR') pdf.setTextColor(56, 189, 248);
      else if (artifact.category === 'SEMI-COTS FAB') pdf.setTextColor(251, 146, 60);
      else pdf.setTextColor(52, 211, 153);
      pdf.text(
        pdfSafeText(`${artifact.category}  |  ${massStr} CBE`),
        cx + cardW - 2.5,
        cy + 5.0,
        { align: 'right' }
      );

      // Large crisp visual render
      const imgX = cx + 2;
      const imgY = cy + 8.8;
      const imgW = cardW - 4;
      const imgH = 51.5;
      const visualData = getVisualDataUrl(artifact.imageUrl, 960, 380);
      if (visualData) {
        pdf.addImage(visualData, 'JPEG', imgX, imgY, imgW, imgH, undefined, 'FAST');
      }

      // Technical spec block below image
      const sy = imgY + imgH + 3.6;
      pdf.setFont('courier', 'bold');
      pdf.setFontSize(6.2);
      pdf.setTextColor(125, 211, 252);
      pdf.text(
        pdfSafeText(`SCAD DIMS: ${artifact.dimsMm}   |   ARTIFACT: ${artifact.filename}`),
        cx + 2.5,
        sy
      );

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(6.1);
      pdf.setTextColor(226, 232, 240);
      const originLines = pdf.splitTextToSize(`Fab/Origin: ${pdfSafeText(details.originPart)}`, cardW - 5);
      pdf.text(originLines.slice(0, 2), cx + 2.5, sy + 4.2);

      pdf.setTextColor(167, 243, 208);
      const specLines = pdf.splitTextToSize(`Spec: ${pdfSafeText(details.pwbSpec)}`, cardW - 5);
      pdf.text(specLines.slice(0, 2), cx + 2.5, sy + 11.4);

      pdf.setTextColor(253, 230, 138);
      const mntLines = pdf.splitTextToSize(`Mount: ${pdfSafeText(details.mountingSpec)}`, cardW - 5);
      pdf.text(mntLines.slice(0, 2), cx + 2.5, sy + 18.6);
    });

    // On the last visual plate page (which has item #13 at col=0, row=0), place Master Hardware Synchronization Table in the remaining space!
    if (p === visualPlatePageCount - 1 && pageItems.length === 1) {
      // Top-right card: Active Config Live SCAD & Mass Summary
      const trX = gridX + cardW + gapX;
      const trY = gridY;
      pdf.setFillColor(15, 23, 42);
      pdf.setDrawColor(16, 185, 129);
      pdf.setLineWidth(0.35);
      pdf.rect(trX, trY, cardW, cardH, 'FD');

      pdf.setFillColor(10, 17, 30);
      pdf.rect(trX, trY, cardW, 7.5, 'F');
      pdf.setFont('courier', 'bold');
      pdf.setFontSize(7.1);
      pdf.setTextColor(52, 211, 153);
      pdf.text(`SYNCHRONIZED HARDWARE SUMMARY (CONFIG ${configKey})`, trX + 2.5, trY + 5.0);

      const summaryRows: [string, string][] = [
        ['Primary Geometric Standard', 'OpenSCAD Parametric Model (scadModel.ts)'],
        ['Secondary Requirement Standard', 'FREYA-SRS-FDS001-R12 (Rev 12)'],
        ['Active Capsule OML', `D${derived.diameterMm.toFixed(0)} x ${derived.capsuleHeightMm.toFixed(0)} mm (70 deg sphere-cone)`],
        ['2x 180 deg SS Clamshell', `${derived.clamshellWallMm.toFixed(2)} mm SS (${Math.round(derived.clamshellSsCbeKg * 1000)} g CBE · Raw Bot Edge)`],
        ['3D-CF Top Cover Mating Ring', `ID D${Math.round(derived.matingRingInnerRadiusMm * 2)} / OD D${Math.round(derived.matingRingOuterRadiusMm * 2)} mm (${Math.round(derived.matingRingCbeKg * 1000)} g CBE)`],
        ['Carrier-OD Integrated Mortar', `D${derived.mortarOuterDiameterMm} x ${derived.mortarHeightMm.toFixed(1)} mm (${m.pcmChuteM.toFixed(1)} m DGB Chute)`],
        ['Science Probes Manifest', `${m.count}x probes (${Math.round(sim.massBudget.probeSumCbeKg * 1000)} g CBE / ${Math.round(sim.massBudget.probeSumAllocatedKg * 1000)} g +20% MGA)`],
        ['Total Reallocated Mass (+20%)', `${sim.massBudget.reallocatedTotalWithMgaKg.toFixed(3)} kg vs ${m.wetKg.toFixed(1)} kg Target Cap`],
        ['SCAD Clearances Verified', `${passCount} / ${derived.assertions.length} Assertions ${derived.allPassed ? 'PASS' : 'CHECK'}`],
        ['Visual Artifacts Included', `${HARDWARE_ARTIFACT_IMAGES.length} Transparent RGBA PNG Renders`],
      ];
      let sy = trY + 12.2;
      summaryRows.forEach(([k, v], idx) => {
        if (idx % 2 === 1) {
          pdf.setFillColor(20, 31, 52);
          pdf.rect(trX + 1.5, sy - 3.6, cardW - 3, 6.8, 'F');
        }
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(6.3);
        pdf.setTextColor(148, 163, 184);
        pdf.text(pdfSafeText(k), trX + 3, sy);
        pdf.setFont('courier', 'bold');
        pdf.setFontSize(6.3);
        pdf.setTextColor(241, 245, 249);
        pdf.text(pdfSafeText(v), trX + cardW - 3, sy, { align: 'right' });
        sy += 7.4;
      });

      // Full-width bottom panel: Complete 13-Artifact Index Table (2 columns of 7 + 6)
      const botY = gridY + cardH + gapY;
      const botW = pageW - 14;
      const botH = cardH;
      pdf.setFillColor(15, 23, 42);
      pdf.setDrawColor(51, 65, 85);
      pdf.rect(gridX, botY, botW, botH, 'FD');

      pdf.setFillColor(10, 17, 30);
      pdf.rect(gridX, botY, botW, 7.2, 'F');
      pdf.setFont('courier', 'bold');
      pdf.setFontSize(7.0);
      pdf.setTextColor(250, 204, 21);
      pdf.text('MASTER VISUAL HARDWARE ARTIFACTS SCHEDULE (ALL 13 SYNCHRONIZED SUBASSEMBLIES)', gridX + 2.5, botY + 4.8);

      const halfW = (botW - 8) / 2;
      HARDWARE_ARTIFACT_IMAGES.forEach((art, idx) => {
        const isRight = idx >= 7;
        const rIdx = isRight ? idx - 7 : idx;
        const rx = gridX + 2 + (isRight ? halfW + 4 : 0);
        const ry2 = botY + 11.2 + rIdx * 10.6;

        if (rIdx % 2 === 1) {
          pdf.setFillColor(20, 31, 52);
          pdf.rect(rx, ry2 - 3.5, halfW, 9.4, 'F');
        }
        pdf.setFont('courier', 'bold');
        pdf.setFontSize(6.1);
        pdf.setTextColor(52, 211, 153);
        pdf.text(String(idx + 1).padStart(2, '0'), rx + 1.5, ry2);

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(6.1);
        pdf.setTextColor(241, 245, 249);
        pdf.text(pdfSafeText(getArtifactSpecsForPlate(art).shortTitle).slice(0, 40), rx + 7.5, ry2);

        const mStr = art.massG >= 1000 ? `${(art.massG / 1000).toFixed(2)} kg` : `${art.massG} g`;
        pdf.setFont('courier', 'bold');
        pdf.setFontSize(6.0);
        pdf.setTextColor(250, 204, 21);
        pdf.text(pdfSafeText(mStr), rx + halfW - 1.5, ry2, { align: 'right' });

        pdf.setFont('courier', 'normal');
        pdf.setFontSize(5.4);
        pdf.setTextColor(148, 163, 184);
        pdf.text(pdfSafeText(`${art.dimsMm}  |  ${art.category}  |  ${art.filename}`).slice(0, 74), rx + 7.5, ry2 + 4.0);
      });
    }
  }

  // --------------------------------------------------------------------------
  // FINAL PAGE: 8-GATE ORBITAL REENTRY ENGINEERING FORMULAS & NOTES SHEET
  // --------------------------------------------------------------------------
  pdf.addPage('a4', 'landscape');
  pdf.setFillColor(8, 16, 28);
  pdf.rect(0, 0, pageW, 18, 'F');
  pdf.setFillColor(16, 185, 129);
  pdf.rect(0, 18, pageW, 1.2, 'F');

  pdf.setTextColor(248, 250, 252);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(12);
  pdf.text(
    `FREYA CONFIG ${configKey} - 8-GATE ORBITAL REENTRY FORMULAS & LIVE SUBSTITUTIONS`,
    8,
    9.5
  );
  pdf.setFont('courier', 'normal');
  pdf.setFontSize(7.5);
  pdf.setTextColor(148, 163, 184);
  pdf.text(
    `SYNCHRONIZED TO RK4 ENTRY, SUTTON-GRAVES + TAUBER-SUTTON TPS SOAK, PONCELET DURICRUST PENETRATION & ELECTRA UHF  |  PAGE ${totalPages} OF ${totalPages}`,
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

    pdf.setFillColor(241, 245, 249);
    pdf.rect(cx, cy, cardW, 7, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.0);
    pdf.setTextColor(15, 23, 42);
    pdf.text(pdfSafeText(`${g.gate} - ${g.title}`), cx + 2.5, cy + 4.8);
    pdf.setFont('courier', 'bold');
    pdf.setFontSize(7.0);
    pdf.setTextColor(194, 65, 12);
    pdf.text(pdfSafeText(g.req), cx + cardW - 2.5, cy + 4.8, { align: 'right' });

    pdf.setFillColor(15, 23, 42);
    pdf.rect(cx + 2.5, cy + 9, cardW - 5, 7.2, 'F');
    pdf.setFont('courier', 'normal');
    pdf.setFontSize(6.9);
    pdf.setTextColor(252, 211, 77);
    pdf.text(pdfSafeText(g.formula), cx + 4, cy + 13.7);

    pdf.setFillColor(236, 253, 245);
    pdf.setDrawColor(167, 243, 208);
    pdf.rect(cx + 2.5, cy + 17.8, cardW - 5, 7.4, 'FD');
    pdf.setFont('courier', 'bold');
    pdf.setFontSize(6.6);
    pdf.setTextColor(6, 95, 70);
    const liveLines = pdf.splitTextToSize(`LIVE: ${pdfSafeText(g.live)}`, cardW - 8);
    pdf.text(liveLines.slice(0, 2), cx + 4, cy + 21.4);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.0);
    pdf.setTextColor(51, 65, 85);
    const cLines = pdf.splitTextToSize(pdfSafeText(g.comment), cardW - 5);
    pdf.text(cLines.slice(0, 3), cx + 2.5, cy + 29.4);
  });

  pdf.setFont('courier', 'normal');
  pdf.setFontSize(6.6);
  pdf.setTextColor(100, 116, 139);
  pdf.text(
    pdfSafeText(
      `FREYA MARS MISSION ENGINEERING LAB  |  ALL ${PDF_SHEETS.length} SCAD DRAWINGS + ${HARDWARE_ARTIFACT_IMAGES.length} VISUAL SUBASSEMBLY IMAGES  |  EXTRACTION ALT ${(f.extractionAltM / 1000).toFixed(1)} km`
    ),
    8,
    206.5
  );

  const filename = `freya-config-${configKey.toLowerCase()}-scad-drawings-and-visuals.pdf`;
  const blob = pdf.output('blob');
  return {
    blob,
    filename,
    pageCount: totalPages,
  };
}

export async function exportScadWithVisualsToPdf(
  state: FreyaSimulationState,
  sim: FlightSimulationResult,
  overlays: BlueprintOverlayFlags
): Promise<PdfExportResult> {
  const { blob, filename, pageCount } = await buildScadWithVisualsPdfBlob(state, sim, overlays);
  const handle = triggerBlobDownload(blob, filename);
  return {
    ...handle,
    pageCount,
  };
}

// ============================================================================
// 1B. SYNCHRONIZED SRS REQUIREMENTS SPECIFICATION PDF EXPORTER (A4 PORTRAIT)
// ============================================================================

export function buildSrsToPdfBlob(
  state: FreyaSimulationState,
  sim: FlightSimulationResult,
  syncedRequirements: SyncedRequirementResult[]
): { blob: Blob; filename: string; pageCount: number } {
  const { configKey, mission: m, entryDesign: ed } = state;
  const derived = sim.scadDerived;
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageW = 210;
  const pageH = 297;
  const margin = 10;
  const contentW = pageW - margin * 2;
  let y = 10;

  // Provisional yellow-bordered black caution banner at very top of Page 1
  pdf.setFillColor(0, 0, 0);
  pdf.setDrawColor(250, 204, 21);
  pdf.setLineWidth(0.9);
  pdf.rect(margin, y, contentW, 13, 'FD');
  pdf.setTextColor(250, 204, 21);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.8);
  const cautionLines = pdf.splitTextToSize(
    'PROVISIONAL NOTICE: All design elements and requirements are provisional and subject to changes and refinement. They are currently provided as an illustration of concepts.',
    contentW - 6
  );
  pdf.text(cautionLines, pageW / 2, y + 5.2, { align: 'center' });
  y += 16.5;

  // Header band
  pdf.setFillColor(15, 23, 42);
  pdf.rect(margin, y, contentW, 18, 'F');
  pdf.setTextColor(248, 250, 252);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(12);
  pdf.text(
    pdfSafeText(`FREYA MARS MISSION — SYSTEM REQUIREMENTS SPECIFICATION (CONFIG ${configKey})`),
    margin + 3,
    y + 7.2
  );
  pdf.setFont('courier', 'normal');
  pdf.setFontSize(7.4);
  pdf.setTextColor(148, 163, 184);
  const passCount = syncedRequirements.filter((r) => r.liveStatus === 'PASS').length;
  const scadPass = derived.assertions.filter((a) => a.passed).length;
  pdf.text(
    pdfSafeText(
      `DOC: FREYA-SRS-FDS001-R12 | WET: ${m.wetKg.toFixed(1)} kg | ${m.count}x ${m.probeKg.toFixed(1)} kg PROBES | LIVE REQS: ${passCount}/${syncedRequirements.length} PASS | SCAD: ${scadPass}/${derived.assertions.length}`
    ),
    margin + 3,
    y + 13.5
  );
  y += 22;

  // Executive Architecture Summary Box
  pdf.setFillColor(248, 250, 252);
  pdf.setDrawColor(203, 213, 225);
  pdf.setLineWidth(0.3);
  pdf.rect(margin, y, contentW, 31, 'FD');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.2);
  pdf.setTextColor(15, 23, 42);
  pdf.text('KEY ARCHITECTURE (2x 180 DEG SS CLAMSHELL, 3D-CF RING, CARRIER-OD MORTAR & GLUED DECK)', margin + 3, y + 5.0);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(6.9);
  pdf.setTextColor(51, 65, 85);
  const archLines = pdf.splitTextToSize(
    pdfSafeText(
      `2x strictly 180 deg ultra-thin ${derived.clamshellWallMm.toFixed(2)} mm 301-FH SS clamshell halves (${derived.clamshellSsCbeKg.toFixed(3)} kg CBE) with smooth outer OML, raw unbent bottom edge (NO continuous bottom flange), twin 90 deg inward-bent vertical mating flanges (16x internal M3), 12 vertical inward U-shaped virtual stringers every 30 deg, 12 inward top tabs to the flush-OML 3D-CF Top Cover Mating Ring (Bore D${Math.round(derived.matingRingInnerRadiusMm * 2)} / Flush OD D${Math.round(derived.matingRingOuterRadiusMm * 2)} mm, ${derived.matingRingCbeKg.toFixed(3)} kg CBE), and 12 discrete 90 deg-perpendicular inward bottom tabs screwing into 12 matching slanted M3 bosses on the glued 1-pc 3D-CF deck (straight screwdriver reach via top hole; carrier gap ${derived.carrierHeatShieldGapMm.toFixed(0)} mm <= 35 mm; CG ${ed.cgD.toFixed(3)}D). Carrier-OD Integrated-Top Pancake Mortar (D${derived.mortarOuterDiameterMm} x ${derived.mortarHeightMm} mm, top flange D${derived.mortarFlangeOuterDiameterMm} mm, 3x female REM latches) ejects simultaneously with the top lid/carrier. Simplified single-bar 3D-CF carrier latches + micro actuator; probe features 8-cell 3D-CF battery carriage, open nose bore (no base scraper), upper inter-layer scraper above 7-tube carousel, and flex-tube LoC gas channels.`
    ),
    contentW - 6
  );
  pdf.text(archLines, margin + 3, y + 9.4);
  y += 35;

  // Requirements Table Header helper
  const drawReqTableHeader = () => {
    pdf.setFillColor(15, 23, 42);
    pdf.rect(margin, y, contentW, 6.2, 'F');
    pdf.setFont('courier', 'bold');
    pdf.setFontSize(6.8);
    pdf.setTextColor(248, 250, 252);
    pdf.text('REQ ID', margin + 2, y + 4.2);
    pdf.text('SUBSYSTEM', margin + 27, y + 4.2);
    pdf.text('REQUIREMENT SUMMARY & LIVE METRIC', margin + 52, y + 4.2);
    pdf.text('STATUS', margin + contentW - 17, y + 4.2);
    y += 6.2;
  };

  drawReqTableHeader();

  syncedRequirements.forEach((item, idx) => {
    const reqText = pdfSafeText(item.req.text);
    const liveLine = item.liveMeasuredValue
      ? pdfSafeText(`Live: ${item.liveMeasuredValue} (Limit: ${item.liveThresholdValue ?? 'N/A'})`)
      : '';
    const wrappedReq = pdf.splitTextToSize(reqText, 118).slice(0, 3);
    const wrappedLive = liveLine ? pdf.splitTextToSize(liveLine, 118).slice(0, 1) : [];

    const tagLines: { color: 'green' | 'blue' | 'red'; lines: string[] }[] = item.disposition.tags.map((tag) => ({
      color: tag.color,
      lines: pdf.splitTextToSize(pdfSafeText(`${tag.label}: ${tag.detail}`), 118).slice(0, 2),
    }));
    const tagLineCount = tagLines.reduce((acc, t) => acc + t.lines.length, 0);

    const hasBox = item.disposition.solutionStatus !== 'none' && Boolean(item.disposition.solutionText);
    const boxTitle =
      item.disposition.solutionStatus === 'confirmed'
        ? 'SOLUTION'
        : 'PROVISIONAL SOLUTION (POTENTIAL - DECLARED PROVISIONAL)';
    const wrappedSol = hasBox
      ? pdf.splitTextToSize(pdfSafeText(item.disposition.solutionText ?? ''), 114).slice(0, 3)
      : [];
    const boxH = hasBox ? wrappedSol.length * 3.0 + 4.8 : 0;

    const textH = wrappedReq.length * 3.2 + wrappedLive.length * 3.0 + tagLineCount * 2.9;
    const rowHeight = Math.max(9.5, textH + (hasBox ? boxH + 1.5 : 0) + 4.0);

    if (y + rowHeight > pageH - 14) {
      pdf.addPage('a4', 'portrait');
      y = 12;
      drawReqTableHeader();
    }

    if (idx % 2 === 1) {
      pdf.setFillColor(248, 250, 252);
      pdf.rect(margin, y, contentW, rowHeight, 'F');
    }
    pdf.setDrawColor(226, 232, 240);
    pdf.setLineWidth(0.25);
    pdf.line(margin, y + rowHeight, margin + contentW, y + rowHeight);

    pdf.setFont('courier', 'bold');
    pdf.setFontSize(6.6);
    pdf.setTextColor(15, 23, 42);
    pdf.text(pdfSafeText(item.req.id), margin + 2, y + 4.1);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.4);
    pdf.setTextColor(71, 85, 105);
    pdf.text(pdfSafeText(item.req.subsystem).slice(0, 18), margin + 27, y + 4.1);

    let cy = y + 4.0;
    pdf.setTextColor(30, 41, 59);
    pdf.setFontSize(6.4);
    pdf.text(wrappedReq, margin + 52, cy);
    cy += wrappedReq.length * 3.2;

    if (wrappedLive.length > 0) {
      pdf.setFont('courier', 'bold');
      pdf.setFontSize(5.9);
      pdf.setTextColor(6, 95, 70);
      pdf.text(wrappedLive[0], margin + 52, cy);
      cy += 3.0;
    }

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(5.8);
    for (const tl of tagLines) {
      if (tl.color === 'green') pdf.setTextColor(4, 120, 87);
      else if (tl.color === 'blue') pdf.setTextColor(29, 78, 216);
      else pdf.setTextColor(185, 28, 28);
      pdf.text(tl.lines, margin + 52, cy);
      cy += tl.lines.length * 2.9;
    }

    if (hasBox) {
      const isGreen = item.disposition.solutionStatus === 'confirmed';
      if (isGreen) {
        pdf.setFillColor(236, 253, 245);
        pdf.setDrawColor(5, 150, 105);
      } else {
        pdf.setFillColor(239, 246, 255);
        pdf.setDrawColor(37, 99, 235);
      }
      pdf.setLineWidth(0.5);
      pdf.rect(margin + 52, cy - 1.5, 118, boxH, 'FD');
      pdf.setFont('courier', 'bold');
      pdf.setFontSize(5.6);
      pdf.setTextColor(isGreen ? 6 : 30, isGreen ? 95 : 64, isGreen ? 70 : 175);
      pdf.text(boxTitle, margin + 54, cy + 1.8);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(5.8);
      pdf.setTextColor(30, 41, 59);
      pdf.text(wrappedSol, margin + 54, cy + 4.8);
    }

    pdf.setFont('courier', 'bold');
    pdf.setFontSize(6.5);
    if (item.liveStatus === 'PASS') pdf.setTextColor(5, 150, 105);
    else if (item.liveStatus === 'SHORTFALL') pdf.setTextColor(220, 38, 38);
    else if (item.liveStatus === 'MARGINAL') pdf.setTextColor(180, 83, 9);
    else pdf.setTextColor(100, 116, 139);
    pdf.text(
      item.liveStatus === 'OPEN_VERIFICATION' ? 'OPEN' : item.liveStatus,
      margin + contentW - 17,
      y + 4.1
    );

    y += rowHeight;
  });

  // Section 7.0: Science Experiment Operational & Lab-on-Chip Allocation Report
  const sciReport = SPEC_DOCUMENT.scienceExperimentReport;
  const locEval = evaluateLabOnChip(createDefaultLocInputs(), state, sim);

  const ensureReportSpace = (neededMm: number) => {
    if (y + neededMm > pageH - 14) {
      pdf.addPage('a4', 'portrait');
      y = 12;
    }
  };

  pdf.addPage('a4', 'portrait');
  y = 12;

  pdf.setFillColor(15, 23, 42);
  pdf.rect(margin, y, contentW, 13, 'F');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10.2);
  pdf.setTextColor(248, 250, 252);
  pdf.text(pdfSafeText(`7.0 ${sciReport.title.toUpperCase()}`), margin + 3, y + 5.8);
  pdf.setFont('courier', 'normal');
  pdf.setFontSize(6.8);
  pdf.setTextColor(148, 163, 184);
  pdf.text(
    pdfSafeText(
      `${sciReport.revision} | LoC: ${LOC_SPEC.chipCount} chips (${LOC_SPEC.totalChannels} cells, ${locEval.totalChipMassG.toFixed(2)} g, ${locEval.averagePowerMw.toFixed(2)} mW avg @ 1%)`
    ),
    margin + 3,
    y + 10.6
  );
  y += 16;

  // 7.1 Executive Summary & LoC Boundary
  const drawParagraphBlock = (heading: string, body: string) => {
    const lines = pdf.splitTextToSize(pdfSafeText(body), contentW - 6);
    const boxH = Math.max(12, lines.length * 3.4 + 8.5);
    ensureReportSpace(boxH + 3);
    pdf.setFillColor(248, 250, 252);
    pdf.setDrawColor(203, 213, 225);
    pdf.rect(margin, y, contentW, boxH, 'FD');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.6);
    pdf.setTextColor(15, 23, 42);
    pdf.text(pdfSafeText(heading), margin + 3, y + 4.8);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.8);
    pdf.setTextColor(51, 65, 85);
    pdf.text(lines, margin + 3, y + 9.0);
    y += boxH + 3;
  };

  drawParagraphBlock('7.1A WHAT THE EXPERIMENT REQUIRES (BENNER NITLS 2-PAGE OUTLINE)', sciReport.executiveSummary);
  drawParagraphBlock('7.1B LAB-ON-CHIP VS. EXTERNAL PROBE BOUNDARY', sciReport.locBoundarySummary);

  // Protocol Trade Table
  ensureReportSpace(14);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.0);
  pdf.setTextColor(15, 23, 42);
  pdf.text('7.1C PROTOCOL ENVELOPE COMPARISON (SLIDE 3 WET EXTRACTION VS. SLIDE 4 DRY GAS-TRAP)', margin, y + 4);
  y += 6;

  sciReport.protocolEnvelopeComparison.forEach((row, idx) => {
    const lineText = pdfSafeText(
      `Slide 3: ${row.slide3WetExtraction} | Slide 4: ${row.slide4DryGasTrap} | Disposition: ${row.governingDisposition}`
    );
    const wrapped = pdf.splitTextToSize(lineText, contentW - 44);
    const rowH = Math.max(8, wrapped.length * 3.3 + 3.2);
    ensureReportSpace(rowH);
    if (idx % 2 === 1) {
      pdf.setFillColor(248, 250, 252);
      pdf.rect(margin, y, contentW, rowH, 'F');
    }
    pdf.setDrawColor(226, 232, 240);
    pdf.line(margin, y + rowH, margin + contentW, y + rowH);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(6.6);
    pdf.setTextColor(15, 23, 42);
    pdf.text(pdf.splitTextToSize(pdfSafeText(row.parameter), 38), margin + 2, y + 3.8);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.4);
    pdf.setTextColor(51, 65, 85);
    pdf.text(wrapped, margin + 42, y + 3.8);
    y += rowH;
  });
  y += 5;

  // 7.2 Experimental Steps (1-9)
  ensureReportSpace(14);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.2);
  pdf.setTextColor(15, 23, 42);
  pdf.text('7.2 END-TO-END EXPERIMENTAL STEPS & REQUIREMENTS (STEPS 1-9)', margin, y + 4);
  y += 6.5;

  sciReport.experimentalSteps.forEach((st, idx) => {
    const bodyText = pdfSafeText(
      `Action: ${st.operationalAction} Requirements: ${st.hardwareAndChemistryRequirements} Gate: ${st.controlAndSafetyGate} [${st.srsIds.join(', ')}]`
    );
    const wrapped = pdf.splitTextToSize(bodyText, contentW - 42);
    const rowH = Math.max(10, wrapped.length * 3.3 + 3.5);
    ensureReportSpace(rowH);
    if (idx % 2 === 1) {
      pdf.setFillColor(248, 250, 252);
      pdf.rect(margin, y, contentW, rowH, 'F');
    }
    pdf.setDrawColor(226, 232, 240);
    pdf.line(margin, y + rowH, margin + contentW, y + rowH);
    pdf.setFont('courier', 'bold');
    pdf.setFontSize(6.6);
    pdf.setTextColor(15, 23, 42);
    pdf.text(`STEP 0${st.stepNumber}`, margin + 2, y + 3.8);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(6.3);
    pdf.text(pdf.splitTextToSize(pdfSafeText(`${st.phaseName} (${st.timeWindow})`), 36), margin + 2, y + 7.2);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.4);
    pdf.setTextColor(51, 65, 85);
    pdf.text(wrapped, margin + 40, y + 3.8);
    y += rowH;
  });
  y += 5;

  // 7.3 Subsystem Allocation (LoC vs External)
  ensureReportSpace(14);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.2);
  pdf.setTextColor(15, 23, 42);
  pdf.text('7.3 HARDWARE PARTITION: LAB-ON-CHIP VS. EXTERNAL PROBE SUBSYSTEMS', margin, y + 4);
  y += 6.5;

  sciReport.subsystemAllocation.forEach((al, idx) => {
    const detail = pdfSafeText(
      `Host: ${al.hostSubsystem} (${al.locShare}) | Hardware: ${al.allocatedHardware} | Rationale: ${al.rationaleAndInterface}`
    );
    const wrapped = pdf.splitTextToSize(detail, contentW - 44);
    const rowH = Math.max(9, wrapped.length * 3.3 + 3.5);
    ensureReportSpace(rowH);
    if (idx % 2 === 1) {
      pdf.setFillColor(248, 250, 252);
      pdf.rect(margin, y, contentW, rowH, 'F');
    }
    pdf.setDrawColor(226, 232, 240);
    pdf.line(margin, y + rowH, margin + contentW, y + rowH);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(6.5);
    pdf.setTextColor(15, 23, 42);
    pdf.text(pdf.splitTextToSize(pdfSafeText(al.functionArea), 38), margin + 2, y + 3.8);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.4);
    pdf.setTextColor(51, 65, 85);
    pdf.text(wrapped, margin + 42, y + 3.8);
    y += rowH;
  });
  y += 5;

  // 7.4 Mandatory Controls
  ensureReportSpace(14);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.2);
  pdf.setTextColor(15, 23, 42);
  pdf.text('7.4 MANDATORY CONTROLS & VERIFICATION GATES', margin, y + 4);
  y += 6.5;

  sciReport.mandatoryControlsAndGates.forEach((ctl, idx) => {
    const titleLines = pdf.splitTextToSize(pdfSafeText(`${ctl.id} · ${ctl.title}`), 38);
    const detail = pdfSafeText(
      `${ctl.requirement} Confounder prevented: ${ctl.confounderPrevented} [${ctl.srsIds.join(', ')}]`
    );
    const wrapped = pdf.splitTextToSize(detail, contentW - 44);
    const rowH = Math.max(9, Math.max(titleLines.length, wrapped.length) * 3.4 + 3.5);
    ensureReportSpace(rowH);
    if (idx % 2 === 1) {
      pdf.setFillColor(248, 250, 252);
      pdf.rect(margin, y, contentW, rowH, 'F');
    }
    pdf.setDrawColor(226, 232, 240);
    pdf.line(margin, y + rowH, margin + contentW, y + rowH);
    pdf.setFont('courier', 'bold');
    pdf.setFontSize(6.3);
    pdf.setTextColor(15, 23, 42);
    pdf.text(titleLines, margin + 2, y + 3.8);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.4);
    pdf.setTextColor(51, 65, 85);
    pdf.text(wrapped, margin + 42, y + 3.8);
    y += rowH;
  });

  // Page numbers across all pages
  const pageCount = pdf.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    pdf.setPage(p);
    pdf.setFont('courier', 'normal');
    pdf.setFontSize(6.5);
    pdf.setTextColor(100, 116, 139);
    pdf.text(
      `FREYA-SRS-FDS001-R12 | CONFIG ${configKey} | PROVISIONAL ENGINEERING SPECIFICATION`,
      margin,
      pageH - 6
    );
    pdf.text(`PAGE ${p} OF ${pageCount}`, pageW - margin, pageH - 6, { align: 'right' });
  }

  const filename = `freya-config-${configKey.toLowerCase()}-srs-rev12.pdf`;
  const blob = pdf.output('blob');
  return {
    blob,
    filename,
    pageCount,
  };
}

export function exportSrsToPdf(
  state: FreyaSimulationState,
  sim: FlightSimulationResult,
  syncedRequirements: SyncedRequirementResult[]
): PdfExportResult {
  const { blob, filename, pageCount } = buildSrsToPdfBlob(state, sim, syncedRequirements);
  const handle = triggerBlobDownload(blob, filename);
  return {
    ...handle,
    pageCount,
  };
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

/**
 * Watertight 6-sided space-frame truss strut connecting arbitrary 3D points p1 -> p2.
 */
function addBeam(tris: Triangle[], p1: Vec3, p2: Vec3, radius: number, sides = 6) {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const dz = p2.z - p1.z;
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-4) return;
  const ax = dx / len;
  const ay = dy / len;
  const az = dz / len;
  // Choose orthogonal basis (u, v) perpendicular to axis a
  const ref = Math.abs(az) < 0.9 ? { x: 0, y: 0, z: 1 } : { x: 1, y: 0, z: 0 };
  let ux = ay * ref.z - az * ref.y;
  let uy = az * ref.x - ax * ref.z;
  let uz = ax * ref.y - ay * ref.x;
  const uLen = Math.hypot(ux, uy, uz) || 1;
  ux /= uLen;
  uy /= uLen;
  uz /= uLen;
  const vx = ay * uz - az * uy;
  const vy = az * ux - ax * uz;
  const vz = ax * uy - ay * ux;

  const ring1: Vec3[] = [];
  const ring2: Vec3[] = [];
  for (let i = 0; i < sides; i++) {
    const a = (i * Math.PI * 2) / sides;
    const ca = Math.cos(a) * radius;
    const sa = Math.sin(a) * radius;
    const ox = ux * ca + vx * sa;
    const oy = uy * ca + vy * sa;
    const oz = uz * ca + vz * sa;
    ring1.push({ x: p1.x + ox, y: p1.y + oy, z: p1.z + oz });
    ring2.push({ x: p2.x + ox, y: p2.y + oy, z: p2.z + oz });
  }
  for (let i = 0; i < sides; i++) {
    const n = (i + 1) % sides;
    pushTri(tris, ring1[i], ring1[n], ring2[n]);
    pushTri(tris, ring1[i], ring2[n], ring2[i]);
    pushTri(tris, p1, ring1[n], ring1[i]);
    pushTri(tris, p2, ring2[i], ring2[n]);
  }
}

function addQuad(tris: Triangle[], a: Vec3, b: Vec3, c: Vec3, d: Vec3) {
  pushTri(tris, a, b, c);
  pushTri(tris, a, c, d);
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

  // --- PART 02: 2-Piece Thin Stainless Steel Clamshell Half-Shell (1 of 2; 180 deg, internal seam flanges + 6 top & 6 bottom bent tabs) ---
  {
    const tris: Triangle[] = [];
    const rBot = d.radiusMm;
    const rTop = d.aftRadiusMm;
    const hFrustum = Math.max(60, d.coverSeamZMm - d.shieldBackZMm);
    const wall = Math.max(3.5, d.clamshellWallMm * 18); // Printable scaled preview wall (flight = 0.18/0.20 mm thin SS)
    const segs = 24;

    // 180-deg half frustum skin (theta = 0..pi)
    const pt = (r: number, z: number, th: number): Vec3 => ({ x: r * Math.cos(th), y: r * Math.sin(th), z });
    for (let i = 0; i < segs; i++) {
      const a0 = (i * Math.PI) / segs;
      const a1 = ((i + 1) * Math.PI) / segs;
      const bOut0 = pt(rBot, 0, a0);
      const bOut1 = pt(rBot, 0, a1);
      const tOut0 = pt(rTop, hFrustum, a0);
      const tOut1 = pt(rTop, hFrustum, a1);
      const bIn0 = pt(rBot - wall, 0, a0);
      const bIn1 = pt(rBot - wall, 0, a1);
      const tIn0 = pt(rTop - wall, hFrustum, a0);
      const tIn1 = pt(rTop - wall, hFrustum, a1);
      // Outer skin
      addQuad(tris, bOut0, bOut1, tOut1, tOut0);
      // Inner skin
      addQuad(tris, bIn1, bIn0, tIn0, tIn1);
      // Bottom rim cap
      addQuad(tris, bIn0, bIn1, bOut1, bOut0);
      // Top rim cap
      addQuad(tris, tOut0, tOut1, tIn1, tIn0);
    }
    // Close end walls at theta = 0 and theta = pi
    addQuad(tris, pt(rBot - wall, 0, 0), pt(rBot, 0, 0), pt(rTop, hFrustum, 0), pt(rTop - wall, hFrustum, 0));
    addQuad(tris, pt(rBot, 0, Math.PI), pt(rBot - wall, 0, Math.PI), pt(rTop - wall, hFrustum, Math.PI), pt(rTop, hFrustum, Math.PI));

    // Twin solid 90-deg INWARD-BENT vertical mating flanges at 0 deg (+X) and 180 deg (-X) along y = 0..wall
    // (mates flush face-to-face with the opposing 180-deg half at y = 0; bottom edge has NO continuous bent flange)
    const flangeW = 16;
    const flangeT = wall;
    const addTaperedFlange = (
      xBot0: number,
      xBot1: number,
      xTop0: number,
      xTop1: number,
      y0: number,
      y1: number,
      z0: number,
      z1: number
    ) => {
      const p000: Vec3 = { x: xBot0, y: y0, z: z0 };
      const p100: Vec3 = { x: xBot1, y: y0, z: z0 };
      const p110: Vec3 = { x: xBot1, y: y1, z: z0 };
      const p010: Vec3 = { x: xBot0, y: y1, z: z0 };
      const p001: Vec3 = { x: xTop0, y: y0, z: z1 };
      const p101: Vec3 = { x: xTop1, y: y0, z: z1 };
      const p111: Vec3 = { x: xTop1, y: y1, z: z1 };
      const p011: Vec3 = { x: xTop0, y: y1, z: z1 };
      addQuad(tris, p000, p100, p101, p001); // y = y0 mating face (-Y)
      addQuad(tris, p110, p010, p011, p111); // y = y1 inner face (+Y)
      addQuad(tris, p010, p000, p001, p011); // x0 side (-X)
      addQuad(tris, p100, p110, p111, p101); // x1 side (+X)
      addQuad(tris, p010, p110, p100, p000); // bottom edge (-Z, flush with raw unbent bottom rim)
      addQuad(tris, p001, p101, p111, p011); // top edge (+Z)
    };
    // +X (0 deg) inward 90-deg mating flange
    addTaperedFlange(rBot - wall - flangeW, rBot - wall + 0.4, rTop - wall - flangeW, rTop - wall + 0.4, 0, flangeT, 0, hFrustum);
    // -X (180 deg) inward 90-deg mating flange
    addTaperedFlange(-(rBot - wall + 0.4), -(rBot - wall - flangeW), -(rTop - wall + 0.4), -(rTop - wall - flangeW), 0, flangeT, 0, hFrustum);
    // 8x internal M3 seam screw boss pads along the inner face (+Y) of each 90-deg inward vertical mating flange
    for (const s of [-1, 1]) {
      for (let k = 0; k < d.clamshellSeamScrewsPerSide; k++) {
        const frac = (k + 0.5) / d.clamshellSeamScrewsPerSide;
        const rx = s * (rBot + (rTop - rBot) * frac - wall - flangeW * 0.52);
        const rz = hFrustum * frac;
        addBox(tris, rx - 3.5, rx + 3.5, flangeT - 0.3, flangeT + 1.8, rz - 3.5, rz + 3.5);
      }
    }

    // 6 VERTICAL LONGITUDINAL INTERNAL STIFFENER RIBS (12 total across 2 halves) running meridionally inside smooth OML
    for (let k = 0; k < 6; k++) {
      const a = ((15 + k * 30) * Math.PI) / 180;
      const c = Math.cos(a);
      const s = Math.sin(a);
      // Internal vertical longitudinal stiffener rib running cleanly from bottom rim to top rim inside skin
      addBeam(
        tris,
        { x: (rBot - wall - 4) * c, y: (rBot - wall - 4) * s, z: 3 },
        { x: (rTop - wall - 4) * c, y: (rTop - wall - 4) * s, z: hFrustum - 3 },
        3.2
      );
      // 6 discrete Top INWARD-TURNED bent tabs (strictly inside rTop - wall)
      addCylinder(tris, 8, hFrustum - 4, hFrustum, 12, (rTop - wall - 11) * c, (rTop - wall - 11) * s);
      // 6 discrete Bottom INWARD-TURNED mounting tabs (no continuous bottom flange; clean flush bottom edge)
      addCylinder(tris, 8, 1, 5, 12, (rBot - wall - 11) * c, (rBot - wall - 11) * s);
    }

    parts.push({
      solidName: 'freya_02_ss_clamshell_half_shell',
      label: `Thin SS 180° Clamshell Half-Shell (${d.clamshellWallMm.toFixed(2)} mm · Raw Bottom Edge · 90° Inward Mating Flanges)`,
      category: 'Aeroshell',
      quantityInVehicle: 2,
      triangles: tris,
    });
  }

  // --- PART 03: 3D-Printed Carbon-Fiber Top Cover Mating Ring (100% Flush OML, Carrier-OD Bore & Top-Side Mortar Flange Seat) ---
  {
    const tris: Triangle[] = [];
    const rIn = d.matingRingInnerRadiusMm;
    const rOut = d.matingRingOuterRadiusMm; // Flush with smooth aft OML (aftRadiusMm)
    const rSeat = Math.min(rOut, d.mortarFlangeOuterDiameterMm / 2);
    const hRing = d.matingRingHeightMm;
    const flangeT = 4.5;

    const ringProfile: RZPoint[] = [
      { r: rIn, z: 0 },
      { r: rOut, z: 0 },
      { r: rOut, z: hRing },
      { r: rOut - 10, z: hRing },
      { r: rOut - 10, z: flangeT },
      { r: rSeat, z: flangeT },
      { r: rSeat, z: hRing },
      { r: rIn, z: hRing },
    ];
    addRevolvedSolid(tris, ringProfile, 48);

    // 12x inward clamshell-tab bosses (rOut - 16) + 12x mortar small top-flange seat bosses (rSeat - 6)
    for (let k = 0; k < d.clamshellTabCount; k++) {
      const aTab = ((15 + k * 30) * Math.PI) / 180;
      const aCov = ((k * 30) * Math.PI) / 180;
      addCylinder(tris, 4.2, 0, flangeT + 2.5, 10, (rOut - 16) * Math.cos(aTab), (rOut - 16) * Math.sin(aTab));
      addCylinder(tris, 4.2, hRing, hRing + 2.0, 10, (rSeat - 6) * Math.cos(aCov), (rSeat - 6) * Math.sin(aCov));
    }

    parts.push({
      solidName: 'freya_03_cf_top_cover_mating_ring',
      label: `3D-CF Top Cover Mating Ring (Flush OML Ø${(rOut * 2).toFixed(0)} · Bore Ø${(rIn * 2).toFixed(0)} · Top Seat)`,
      category: 'Aeroshell',
      quantityInVehicle: 1,
      triangles: tris,
    });
  }

  // --- PART 03: Monolithic 1-Piece 3D-Printed CF Filament Space-Frame Avionics & Heat-Shield Deck ---
  // Features: conical honeycombed 70 deg heat-shield interface, triangulated space-frame struts,
  // central recessed circular cutout depression with flat carrier base floor (20 mm <= 35 mm to TPS),
  // and raised flat outer annular avionics mounting shelf with integral mounting pads.
  {
    const tris: Triangle[] = [];
    const slope = Math.tan(((90 - scad.forebodyHalfAngleDeg) * Math.PI) / 180);
    const deckR = d.radiusMm * 0.94;
    const pocketR = d.carrierPocketRadiusMm;
    const zBase = d.tpsAxialThicknessMm + 3; // Local z = 0 sits at heat-shield nose inner face
    const zConeAt = (r: number) => r * slope;
    const hcT = 12; // Conical honeycomb band thickness
    const zFloorTop = Math.max(hcT + 8, d.carrierZMm - zBase);
    const zFloorBot = zFloorTop - 6;
    const zShelfTop = Math.max(zFloorTop + 14, d.deckZMm - zBase);
    const zShelfBot = zShelfTop - 5;

    // 1. Conical heat-shield interface shell (matches inner 70 deg cone)
    const coneProfile: RZPoint[] = [
      { r: 0, z: 0 },
      { r: deckR, z: zConeAt(deckR) },
      { r: deckR, z: zConeAt(deckR) + hcT },
      { r: 0, z: hcT },
    ];
    addRevolvedSolid(tris, coneProfile, 48);

    // 2. Central recessed circular cutout depression: flat carrier mounting floor + stepped depression collar
    const depressionProfile: RZPoint[] = [
      { r: 0, z: zFloorBot },
      { r: pocketR + 6, z: zFloorBot },
      { r: pocketR + 6, z: zShelfTop },
      { r: pocketR, z: zShelfTop },
      { r: pocketR, z: zFloorTop },
      { r: 0, z: zFloorTop },
    ];
    addRevolvedSolid(tris, depressionProfile, 48);

    // 3. Raised flat outer annular mounting ring for aeroshell avionics PWBs
    const shelfProfile: RZPoint[] = [
      { r: pocketR + 4, z: zShelfBot },
      { r: deckR, z: zShelfBot },
      { r: deckR, z: zShelfTop },
      { r: pocketR + 4, z: zShelfTop },
    ];
    addRevolvedSolid(tris, shelfProfile, 48);

    // 4. Triangulated 3D space-frame truss struts tying conical honeycomb underside to carrier floor & outer avionics shelf
    const rMidIn = pocketR * 0.56;
    const rMidOut = (pocketR + deckR) * 0.5;
    for (let k = 0; k < 12; k++) {
      const a0 = (k * Math.PI * 2) / 12;
      const a1 = ((k + 1) * Math.PI * 2) / 12;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      // Inner Warren struts under flat carrier floor
      addBeam(
        tris,
        { x: 0, y: 0, z: hcT },
        { x: rMidIn * c0, y: rMidIn * s0, z: zFloorBot + 2 },
        4.2
      );
      addBeam(
        tris,
        { x: rMidIn * c0, y: rMidIn * s0, z: zConeAt(rMidIn) + hcT },
        { x: pocketR * c0, y: pocketR * s0, z: zFloorBot + 2 },
        4.2
      );
      addBeam(
        tris,
        { x: rMidIn * c0, y: rMidIn * s0, z: zConeAt(rMidIn) + hcT },
        { x: rMidIn * c1, y: rMidIn * s1, z: zFloorBot + 2 },
        3.6
      );
      // Outer space-frame diagonals under raised flat avionics shelf
      addBeam(
        tris,
        { x: pocketR * c0, y: pocketR * s0, z: zConeAt(pocketR) + hcT },
        { x: rMidOut * c0, y: rMidOut * s0, z: zShelfBot + 2 },
        4.5
      );
      addBeam(
        tris,
        { x: rMidOut * c0, y: rMidOut * s0, z: zShelfBot + 2 },
        { x: (deckR - 6) * c0, y: (deckR - 6) * s0, z: zConeAt(deckR - 6) + hcT },
        4.5
      );
      addBeam(
        tris,
        { x: pocketR * c0, y: pocketR * s0, z: zShelfBot + 2 },
        { x: (deckR - 6) * c1, y: (deckR - 6) * s1, z: zConeAt(deckR - 6) + hcT },
        3.8
      );
    }

    // 5. Three raised flat avionics mounting pads + 12 perimeter M3 screw bosses for bottom stainless clamshell tabs
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI * 2) / 3 + Math.PI / 6;
      const px = rMidOut * Math.cos(a);
      const py = rMidOut * Math.sin(a);
      addCylinder(tris, Math.min(26, (deckR - pocketR) * 0.34), zShelfTop, zShelfTop + 4, 16, px, py);
    }
    for (let k = 0; k < d.clamshellTabCount; k++) {
      const a = ((15 + k * 30) * Math.PI) / 180;
      addCylinder(tris, 5.5, zShelfBot, zShelfTop + 1.5, 10, (deckR - 7) * Math.cos(a), (deckR - 7) * Math.sin(a));
    }

    parts.push({
      solidName: 'freya_04_cf_spaceframe_honeycomb_deck',
      label: '1-Pc 3D-CF Space-Frame Honeycomb Deck (Glued to TPS · 12 Tab Holes)',
      category: 'Aeroshell',
      quantityInVehicle: 1,
      triangles: tris,
    });
  }

  // --- PART 04: Rohacell-31 Probe Carrier Body & 3D-CF Cutout Roof ---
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
    // Add 3 integral 3D-printed CF-PEEK parachute shroud anchor loops on the roof (120 deg apart, zero metal)
    for (let k = 0; k < 3; k++) {
      const ang = (k * Math.PI * 2) / 3;
      const bx = (rIn + 14) * Math.cos(ang);
      const by = (rIn + 14) * Math.sin(ang);
      addCylinder(tris, 9, hBody + hRoof, hBody + hRoof + 16, 16, bx, by);
    }
    parts.push({
      solidName: 'freya_05_probe_carrier_body',
      label: `Probe Carrier Body (${m.count}-Pocket 3D-CF Interior)`,
      category: 'Carrier',
      quantityInVehicle: 1,
      triangles: tris,
    });
  }

  // --- PART 06: Carrier-OD Integrated-Top Pancake DGB Mortar w/ Small Top-Side Flange & 3× Female REM Latch Fittings ---
  {
    const tris: Triangle[] = [];
    const rMortar = d.mortarOuterDiameterMm / 2; // == scad.carrierRadiusMm (ejects through top ring WITH carrier!)
    const rFlange = d.mortarFlangeOuterDiameterMm / 2; // Small outward top-side flange seating on TOP SIDE of 3D-CF Mating Ring
    const hMortar = d.mortarHeightMm;
    const tFlange = d.mortarIntegratedTopFlangeMm;
    const wall = 3.5;
    // Closed CCW profile: carrier-OD barrel + small top-side outward flange + integrated flat top lid
    const profile: RZPoint[] = [
      { r: 0, z: 0 },
      { r: rMortar, z: 0 },
      { r: rMortar, z: hMortar - tFlange },
      { r: rFlange, z: hMortar - tFlange },
      { r: rFlange, z: hMortar },
      { r: 0, z: hMortar },
      { r: 0, z: hMortar - tFlange },
      { r: rMortar - wall, z: hMortar - tFlange },
      { r: rMortar - wall, z: 5 },
      { r: 0, z: 5 },
    ];
    addRevolvedSolid(tris, profile, 48);
    // 3x Female Latch Fitting collars on TOP surface (0, 120, 240 deg @ REM BCD) receiving 3x Male REM Release Mechanisms
    const rLatch = d.remLatchBoltCircleMm / 2;
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI * 2) / 3;
      const lx = rLatch * Math.cos(a);
      const ly = rLatch * Math.sin(a);
      const femaleProfile: RZPoint[] = [
        { r: 7.4, z: hMortar - 6 },
        { r: 13.5, z: hMortar - 6 },
        { r: 13.5, z: hMortar + 3.5 },
        { r: 10.5, z: hMortar + 5.0 },
        { r: 7.4, z: hMortar + 5.0 },
      ];
      addRevolvedSolid(tris, femaleProfile, 20, lx, ly, 0);
    }
    parts.push({
      solidName: 'freya_06_dgb_chute_pack_mortar',
      label: `Integrated-Top Mortar (Ø${d.mortarOuterDiameterMm} == Carrier OD · Top Flange Ø${d.mortarFlangeOuterDiameterMm} · 3× Female Latches)`,
      category: 'Carrier',
      quantityInVehicle: 1,
      triangles: tris,
    });
  }

  // --- PART 07: Reentry Module Male Release Mechanism Assembly (1×; Qty 3 on REM bottom mating mortar 3× female latches) ---
  {
    const tris: Triangle[] = [];
    const maleProfile: RZPoint[] = [
      { r: 0, z: 0 },
      { r: 4.5, z: 0 },
      { r: 7.0, z: 5 },
      { r: 7.0, z: 19 },
      { r: 12.0, z: 19 },
      { r: 12.0, z: 33 },
      { r: 0, z: 33 },
    ];
    addRevolvedSolid(tris, maleProfile, 24);
    // Side kick-off spring plunger barrel
    addCylinder(tris, 3.2, 13, 30, 12, 15, 0);
    parts.push({
      solidName: 'freya_07_rem_male_release_latch_single',
      label: 'REM Male Release Mechanism Latch (1×; Qty 3 Mating Mortar Top)',
      category: 'Reentry Module',
      quantityInVehicle: 3,
      triangles: tris,
    });
  }

  // --- PART 08: Expendable Reentry Module Tri-Truss Base & 3× Bottom Male Release Housings ---
  {
    const tris: Triangle[] = [];
    const rMod = scad.reentryModuleDiameterMm / 2;
    const hMod = scad.reentryModuleHeightMm;
    const wall = 10;
    const profile: RZPoint[] = [
      { r: rMod - wall, z: 14 },
      { r: rMod + 4, z: 14 },
      { r: rMod + 4, z: 28 },
      { r: rMod, z: 28 },
      { r: rMod, z: hMod + 14 },
      { r: rMod - wall, z: hMod + 14 },
      { r: rMod - wall, z: hMod },
      { r: rMod * 0.55, z: hMod },
      { r: rMod * 0.55, z: hMod - 10 },
      { r: rMod - wall, z: hMod - 10 },
    ];
    addRevolvedSolid(tris, profile, 48);
    // 3x downward-protruding male release latch pins on bottom of Reentry Module @ 0, 120, 240 deg
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI * 2) / 3;
      addCylinder(tris, 7.0, 0, 16, 16, rMod * Math.cos(a), rMod * Math.sin(a));
    }
    parts.push({
      solidName: 'freya_08_reentry_module_tri_truss_flange',
      label: 'Reentry Module Tri-Truss Frame w/ 3× Bottom Male Release Pins',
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
      solidName: 'freya_09_n2_copv_tank_single',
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
      solidName: 'freya_10_deorbit_motor_and_nozzle',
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
      solidName: 'freya_11_rcs_thruster_pod_single',
      label: 'N₂ Cold-Gas RCS Nozzle (6× ±30°@120° + 2× CW/CCW)',
      category: 'Reentry Module',
      quantityInVehicle: 8,
      triangles: tris,
    });
  }

  // --- PART 11: Science Probe Monolithic Steel Harpoon Penetrating Head (w/ 3x R=50 mm Fins) ---
  {
    const tris: Triangle[] = [];
    const rTip = 10.5;
    const rBase = scad.probeLowerDiameterMm / 2;
    const rFinMax = scad.probeUpperDiameterMm / 2; // 50.0 mm radius matching upper top hat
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
    // Add 3x 120-deg integral machined harpoon-like stabilizing fins extending radially to R = 50 mm
    const halfT = 1.4;
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI * 2) / 3;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const nx = -sa;
      const ny = ca;
      const pt = (r: number, yOff: number, z: number): Vec3 => ({
        x: r * ca + yOff * nx,
        y: r * sa + yOff * ny,
        z,
      });
      // Swept harpoon quad core (cone root -> barb tip -> undercut rear -> cone base)
      const p0L = pt(13.5, -halfT, 10);
      const p1L = pt(rFinMax, -halfT, hNose + 6);
      const p2L = pt(41.5, -halfT, hNose);
      const p3L = pt(rBase - 1, -halfT, hNose - 5);
      const p0R = pt(13.5, halfT, 10);
      const p1R = pt(rFinMax, halfT, hNose + 6);
      const p2R = pt(41.5, halfT, hNose);
      const p3R = pt(rBase - 1, halfT, hNose - 5);
      // Left & Right side faces
      tris.push(
        { a: p0L, b: p1L, c: p2L },
        { a: p0L, b: p2L, c: p3L },
        { a: p0R, b: p2R, c: p1R },
        { a: p0R, b: p3R, c: p2R }
      );
      // Edge bevel walls
      const edgeQuads: [Vec3, Vec3, Vec3, Vec3][] = [
        [p0L, p0R, p1R, p1L],
        [p1L, p1R, p2R, p2L],
        [p2L, p2R, p3R, p3L],
        [p3L, p3R, p0R, p0L],
      ];
      for (const [q0, q1, q2, q3] of edgeQuads) {
        tris.push({ a: q0, b: q1, c: q2 }, { a: q0, b: q2, c: q3 });
      }
    }
    parts.push({
      solidName: 'freya_12_probe_steel_harpoon_head',
      label: 'Probe Steel Harpoon Head (R50 Fins, 1×)',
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
      solidName: 'freya_13_probe_stepped_body_cfrp',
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
      solidName: 'freya_14_probe_helical_auger',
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
      solidName: 'freya_15_probe_sliding_spline_hub',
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
      solidName: 'freya_16_probe_7tube_carousel_ring',
      label: 'Probe 7-Tube Carousel Ring (1×)',
      category: 'Science Probe',
      quantityInVehicle: m.count,
      triangles: tris,
    });
  }

  // --- PART 16: Probe Aft Cap, Stowed Drogue Chute Pack & UHF SMA Boss ---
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

  const deckFullZ = Math.max(24, d.deckZMm - (d.tpsAxialThicknessMm + 3) + 4);

  const parts: StlPartSummary[] = [
    mk(1, 'freya_01_heat_shield_sla561v', '70° SLA-561V Heat Shield (Glue-Bond Interface)', 'Aeroshell', 1, d.diameterMm, d.diameterMm, d.shieldBackZMm),
    mk(2, 'freya_02_ss_clamshell_half_shell', `Thin SS 180° Clamshell Half-Shell (${d.clamshellWallMm.toFixed(2)} mm · Raw Bottom Edge · 90° Inward Mating Flanges)`, 'Aeroshell', 2, d.diameterMm, d.radiusMm, hFrustum),
    mk(3, 'freya_03_cf_top_cover_mating_ring', `3D-CF Top Cover Mating Ring (Flush OML Ø${(d.matingRingOuterRadiusMm * 2).toFixed(0)} · Bore Ø${(d.matingRingInnerRadiusMm * 2).toFixed(0)} · Top Seat)`, 'Aeroshell', 1, d.matingRingOuterRadiusMm * 2, d.matingRingOuterRadiusMm * 2, d.matingRingHeightMm),
    mk(4, 'freya_04_cf_spaceframe_honeycomb_deck', '1-Pc 3D-CF Space-Frame Honeycomb Deck (Glued to TPS · 12 Tab Holes)', 'Aeroshell', 1, d.diameterMm * 0.94, d.diameterMm * 0.94, deckFullZ),
    mk(5, 'freya_05_probe_carrier_body', `Probe Carrier Body (${m.count}-Pocket 3D-CF Interior)`, 'Carrier', 1, (scad.carrierRadiusMm + 6) * 2, (scad.carrierRadiusMm + 6) * 2, d.carrierPocketDepthMm + scad.carrierRoofMm + 16),
    mk(6, 'freya_06_dgb_chute_pack_mortar', `Integrated-Top Mortar (Ø${d.mortarOuterDiameterMm} == Carrier OD · Top Flange Ø${d.mortarFlangeOuterDiameterMm} · 3× Female Latches)`, 'Carrier', 1, d.mortarFlangeOuterDiameterMm, d.mortarFlangeOuterDiameterMm, d.mortarHeightMm + 5),
    mk(7, 'freya_07_rem_male_release_latch_single', 'REM Male Release Mechanism Latch (1×; Qty 3 Mating Mortar Top)', 'Reentry Module', 3, 30, 24, 33),
    mk(8, 'freya_08_reentry_module_tri_truss_flange', 'Reentry Module Tri-Truss Frame w/ 3× Bottom Male Release Pins', 'Reentry Module', 1, scad.reentryModuleDiameterMm + 8, scad.reentryModuleDiameterMm + 8, scad.reentryModuleHeightMm + 14),
    mk(9, 'freya_09_n2_copv_tank_single', 'Right-Sized N₂ COPV Tank (1×)', 'Reentry Module', d.n2TankCount, d.n2TankOuterDiameterMm, d.n2TankOuterDiameterMm, d.n2TankLengthMm + 14),
    mk(10, 'freya_10_deorbit_motor_and_nozzle', state.configKey === 'A' ? 'Solid De-Orbit Motor & Bell' : 'Hybrid De-Orbit Engine & Bell', 'Reentry Module', 1, rCase * 2, rCase * 2, hCase + 56),
    mk(11, 'freya_11_rcs_thruster_pod_single', 'N₂ Cold-Gas RCS Nozzle (6× ±30°@120° + 2× CW/CCW)', 'Reentry Module', 8, 32, 28, 62),
    mk(12, 'freya_12_probe_steel_harpoon_head', 'Probe Steel Harpoon Head (R50 Fins, 1×)', 'Science Probe', m.count, scad.probeUpperDiameterMm, scad.probeUpperDiameterMm, scad.probeNoseLengthMm + 8),
    mk(13, 'freya_13_probe_stepped_body_cfrp', 'Probe Stepped CFRP Body (1×)', 'Science Probe', m.count, scad.probeUpperDiameterMm, scad.probeUpperDiameterMm, d.probeTotalLengthMm - scad.probeNoseLengthMm),
    mk(14, 'freya_14_probe_helical_auger', `Probe Shortened Auger (${scad.augerLengthMm} mm, 1×)`, 'Science Probe', m.count, scad.augerDiameterMm, scad.augerDiameterMm, scad.augerLengthMm),
    mk(15, 'freya_15_probe_sliding_spline_hub', 'Probe Spline Hub & Stepper (1×)', 'Science Probe', m.count, 53, 28, 34),
    mk(16, 'freya_16_probe_7tube_carousel_ring', 'Probe 7-Tube Carousel Ring (1×)', 'Science Probe', m.count, (scad.tubeCircleRadiusMm + scad.tubeDiameterMm / 2 + 3) * 2, (scad.tubeCircleRadiusMm + scad.tubeDiameterMm / 2 + 3) * 2, scad.tubeHeightMm + 6),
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
  const blob = new Blob([result.stlText], { type: 'application/octet-stream' });
  const handle = triggerBlobDownload(blob, result.filename);
  return {
    ...result,
    url: handle.url,
    sizeBytes: handle.sizeBytes,
  };
}

/**
 * Export & download a single watertight .stl part (either 200 mm kit scale or 1:1 full flight scale).
 */
export function downloadSinglePartStl(
  state: FreyaSimulationState,
  sim: FlightSimulationResult,
  partIndex1Based: number,
  fullScale = false
): DownloadHandle & { triangleCount: number; solidName: string; label: string } {
  const rawParts = buildAllUniqueFreyaParts(state, sim);
  const part = rawParts[Math.max(0, Math.min(rawParts.length - 1, partIndex1Based - 1))];
  const totalStackHeightMm = computeTotalStackHeightMm(state, sim);
  const scale = fullScale ? 1.0 : 200.0 / totalStackHeightMm;
  const bounds = computeBounds(part.triangles);
  const dx = -bounds.minX * scale;
  const dy = -bounds.minY * scale;
  const dz = -bounds.minZ * scale;
  const placedTris = transformTriangles(part.triangles, scale, dx, dy, dz);
  const stlText = `${formatSolidAscii(part.solidName, placedTris)}\n`;
  const scaleTag = fullScale ? '1to1-flight' : '200mm-scale';
  const filename = `${part.solidName}-config-${state.configKey.toLowerCase()}-${scaleTag}.stl`;
  const blob = new Blob([stlText], { type: 'application/octet-stream' });
  const handle = triggerBlobDownload(blob, filename);
  return {
    ...handle,
    triangleCount: placedTris.length,
    solidName: part.solidName,
    label: part.label,
  };
}
