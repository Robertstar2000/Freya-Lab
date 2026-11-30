import JSZip from 'jszip';
import type {
  FlightSimulationResult,
  FreyaSimulationState,
  SyncedRequirementResult,
} from '../types/freya';
import { generateLiveScadSource, type ScadExportTarget } from '../physics/scadModel';
import { SPEC_DOCUMENT } from '../physics/requirementsSync';
import { REQUIREMENT_MINI_ABSTRACTS } from '../data/srsMiniAbstracts';
import { buildLiveFormulas, PHYSICAL_CONSTANTS } from '../physics/formulasCatalog';
import { createDefaultLocInputs, evaluateLabOnChip } from '../physics/labOnChipModel';
import {
  buildAllScadPdfBlob,
  buildScadWithVisualsPdfBlob,
  buildSrsToPdfBlob,
  generateMultiPartStl,
  triggerBlobDownload,
  type DownloadHandle,
} from './scadExporters';
import type { BlueprintOverlayFlags } from './scadBlueprintRenderer';
import { HARDWARE_ARTIFACT_IMAGES } from './cotsPwbAssets';

export interface LabZipExportResult extends DownloadHandle {
  fileCount: number;
  scadFileCount: number;
  pdfPagesCad: number;
  pdfPagesSrs: number;
  stlPartCount: number;
}

const DEFAULT_BLUEPRINT_OVERLAYS: BlueprintOverlayFlags = {
  formulas: true,
  comments: true,
  massAndN2: true,
};

export function getScadFilenameForTarget(
  target: ScadExportTarget,
  configKey: 'A' | 'B'
): string {
  const map: Record<ScadExportTarget, string> = {
    capsule: configKey === 'B' ? 'freya-configuration-b.scad' : 'freya-aeroshell.scad',
    probe: 'freya-probe.scad',
    reentry_module: 'freya-reentry-module-detail.scad',
    carrier_release: 'freya-carrier-release-detail.scad',
    mortar_cutaway: 'freya-mortar-cutaway.scad',
    probe_mech: 'freya-probe-mechanisms-detail.scad',
    loc_chip: 'freya-loc-chip.scad',
    reentry2d: 'freya-orbital-reentry-2d.scad',
  };
  return map[target];
}

export const ALL_SCAD_TARGETS: ScadExportTarget[] = [
  'capsule',
  'probe',
  'reentry_module',
  'carrier_release',
  'mortar_cutaway',
  'probe_mech',
  'loc_chip',
  'reentry2d',
];

function buildRequirementsCsv(syncedRequirements: SyncedRequirementResult[]): string {
  const header = [
    'ID',
    'Group',
    'Subsystem',
    'Applies',
    'Live Status',
    'Disposition Markers',
    'Solution Status',
    'Solution / Provisional Statement',
    'Measured Value',
    'Threshold',
    'Verification',
    'Text',
    'Mini-Abstract / Rationale',
  ];
  const rows = syncedRequirements.map((r) =>
    [
      r.req.id,
      r.req.group,
      r.req.subsystem,
      r.req.applies,
      r.liveStatus,
      r.disposition.tags.map((t) => `${t.label}: ${t.detail}`).join(' | '),
      r.disposition.solutionStatus === 'confirmed'
        ? 'SOLUTION'
        : r.disposition.solutionStatus === 'provisional'
          ? 'PROVISIONAL SOLUTION'
          : 'NO CURRENT SOLUTION',
      r.disposition.solutionText ?? '',
      r.liveMeasuredValue ?? '',
      r.liveThresholdValue ?? '',
      r.req.verification,
      r.req.text,
      REQUIREMENT_MINI_ABSTRACTS[r.req.id] ?? '',
    ]
      .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
      .join(',')
  );
  return [header.join(','), ...rows].join('\n');
}

function buildReadmeText(
  state: FreyaSimulationState,
  sim: FlightSimulationResult,
  syncedRequirements: SyncedRequirementResult[],
  cadPageCount: number,
  cadVisualPageCount: number,
  srsPageCount: number,
  stlFilename: string,
  stlPartCount: number
): string {
  const { configKey, mission: m } = state;
  const d = sim.scadDerived;
  const passCount = syncedRequirements.filter((r) => r.liveStatus === 'PASS').length;
  const scadPass = d.assertions.filter((a) => a.passed).length;
  const isoTimestamp = new Date().toISOString();

  return [
    '================================================================================',
    `FREYA MARS MISSION ENGINEERING LAB & REQUIREMENTS SPECIFICATION ARCHIVE`,
    `Active Configuration : Config ${configKey} — ${m.name}`,
    `SRS Document         : FREYA-SRS-FDS001-R12 (${SPEC_DOCUMENT.revision})`,
    `Generated UTC        : ${isoTimestamp}`,
    '================================================================================',
    '',
    'PROVISIONAL NOTICE:',
    'All design elements and requirements are provisional and subject to changes',
    'and refinement. They are currently provided as an illustration of concepts.',
    '',
    'KEY SNAPSHOT METRICS:',
    `- Wet Mass            : ${m.wetKg.toFixed(3)} kg (${m.count}x ${m.probeKg.toFixed(3)} kg Science Probes)`,
    `- Capsule Geometry    : Ø${d.diameterMm.toFixed(0)} x ${d.capsuleHeightMm.toFixed(0)} mm (70 deg sphere-cone)`,
    `- Aeroshell           : 2x 180 deg ${d.clamshellWallMm.toFixed(2)} mm SS Clamshell (raw bottom edge, 90 deg inward mating flanges, 12 vert. U-stringers, 12+12 inward tabs)`,
    `- Top Mating Ring     : 3D-CF Flush-OML Ring (ID Ø${Math.round(d.matingRingInnerRadiusMm * 2)} / OD Ø${Math.round(d.matingRingOuterRadiusMm * 2)} mm)`,
    `- Integrated Mortar   : Carrier-OD Ø${d.mortarOuterDiameterMm.toFixed(0)} x ${d.mortarHeightMm.toFixed(0)} mm | Top Flange Ø${d.mortarFlangeOuterDiameterMm.toFixed(0)} mm | 3x Female REM Latches | ${m.pcmChuteM.toFixed(1)} m DGB Chute`,
    `- Low-CG Carrier Seat : ${d.carrierHeatShieldGapMm.toFixed(1)} mm to heat shield (<= 35 mm requirement)`,
    `- Live Requirements   : ${passCount} / ${syncedRequirements.length} PASS`,
    `- SCAD Assertions     : ${scadPass} / ${d.assertions.length} PASS`,
    '',
    'ARCHIVE CONTENTS:',
    '1. requirements/',
    `   - freya-config-${configKey.toLowerCase()}-srs-rev12.pdf (${srsPageCount}-page full synchronized SRS PDF incl. Section 7 Science Report)`,
    `   - FREYA-SRS-Config-${configKey}-Compliance.csv (${syncedRequirements.length} requirements register)`,
    `   - FREYA-SRS-Config-${configKey}-Specification.json (structured spec, Science Experiment Report, live compliance & constants)`,
    '   - FREYA-Science-Experiment-Requirements-Report.md (unified Benner outline + Lab-on-Chip allocation report)',
    '',
    '2. cad/',
    `   - freya-config-${configKey.toLowerCase()}-all-scad-blueprints.pdf (${cadPageCount}-page landscape CAD blueprint package incl. Mortar Cutaway)`,
    `   - freya-config-${configKey.toLowerCase()}-scad-drawings-and-visuals.pdf (${cadVisualPageCount}-page SCAD drawings paired w/ visual subassembly images & 13 large hardware plates)`,
    `   - scad/ (${ALL_SCAD_TARGETS.length} raw parametric OpenSCAD .scad source files, ready for OpenSCAD 2021.01+)`,
    ...ALL_SCAD_TARGETS.map((t) => `       * ${getScadFilenameForTarget(t, configKey)}`),
    `   - stl/${stlFilename} (${stlPartCount}-part uniform 200 mm scale 3D-printable kit)`,
    `   - stl/stl-parts-manifest.json (1:1 flight dimensions & 200 mm scaled dimensions)`,
    '',
    '3. simulation/',
    `   - FREYA-Lab-State-and-Telemetry-Config-${configKey}.json (live lab state, mass budget,`,
    '     orbit/entry/TPS/penetration/UHF/science/LoC telemetry & evaluated formulas)',
    '',
    '4. artifacts/images/',
    `   - ${HARDWARE_ARTIFACT_IMAGES.length} latest FREYA hardware & subassembly renders (transparent-background RGBA PNGs)`,
    ...HARDWARE_ARTIFACT_IMAGES.map((img) => `       * ${img.filename}`),
    '   - images-manifest.json (hardware artifact metadata, dimensions & masses)',
    '',
  ].join('\n');
}

/**
 * Packages the entire live FREYA Engineering Lab (all 8 raw .scad files, 17-part .stl kit,
 * 13-page CAD Blueprints PDF, full live simulation telemetry JSON) AND the complete synchronized
 * Requirements Specification (SRS PDF, Compliance CSV, structured SRS JSON) into a single .zip archive.
 */
export async function exportEntireFreyaLabZip(
  state: FreyaSimulationState,
  sim: FlightSimulationResult,
  syncedRequirements: SyncedRequirementResult[],
  overlays: BlueprintOverlayFlags = DEFAULT_BLUEPRINT_OVERLAYS
): Promise<LabZipExportResult> {
  const zip = new JSZip();
  const cfgLower = state.configKey.toLowerCase();

  // 1. Requirements Specification folder (PDF + CSV + full structured JSON)
  const reqFolder = zip.folder('requirements')!;
  const srsPdf = buildSrsToPdfBlob(state, sim, syncedRequirements);
  reqFolder.file(srsPdf.filename, srsPdf.blob);

  const csvText = buildRequirementsCsv(syncedRequirements);
  reqFolder.file(`FREYA-SRS-Config-${state.configKey}-Compliance.csv`, csvText);

  const liveFormulas = buildLiveFormulas(state, sim);
  const srsJsonPayload = {
    document: SPEC_DOCUMENT,
    exportedAtUtc: new Date().toISOString(),
    configKey: state.configKey,
    missionName: state.mission.name,
    summaryCounts: {
      total: syncedRequirements.length,
      pass: syncedRequirements.filter((r) => r.liveStatus === 'PASS').length,
      shortfall: syncedRequirements.filter((r) => r.liveStatus === 'SHORTFALL').length,
      marginal: syncedRequirements.filter((r) => r.liveStatus === 'MARGINAL').length,
      openVerification: syncedRequirements.filter((r) => r.liveStatus === 'OPEN_VERIFICATION').length,
      solutionConfirmed: syncedRequirements.filter((r) => r.disposition.solutionStatus === 'confirmed').length,
      solutionProvisional: syncedRequirements.filter((r) => r.disposition.solutionStatus === 'provisional').length,
      solutionNone: syncedRequirements.filter((r) => r.disposition.solutionStatus === 'none').length,
    },
    physicalConstants: PHYSICAL_CONSTANTS,
    liveFormulas,
    requirements: syncedRequirements.map((item) => ({
      ...item.req,
      liveStatus: item.liveStatus,
      liveMeasuredValue: item.liveMeasuredValue ?? null,
      liveThresholdValue: item.liveThresholdValue ?? null,
      disposition: item.disposition,
      rationale: REQUIREMENT_MINI_ABSTRACTS[item.req.id] ?? '',
    })),
  };
  reqFolder.file(
    `FREYA-SRS-Config-${state.configKey}-Specification.json`,
    JSON.stringify(srsJsonPayload, null, 2)
  );

  const sciReport = SPEC_DOCUMENT.scienceExperimentReport;
  const locEvalSnapshot = evaluateLabOnChip(createDefaultLocInputs(), state, sim);
  const sciReportMd = [
    `# ${sciReport.title}`,
    `**Document ID:** ${sciReport.revision} · **Config:** ${state.configKey} (${state.mission.name})`,
    `**Authority:** ${sciReport.authority}`,
    '',
    '## 1. Executive Summary',
    sciReport.executiveSummary,
    '',
    '## 2. Lab-on-Chip Allocation Boundary',
    sciReport.locBoundarySummary,
    '',
    `- **Active LoC Array:** 5 chips x 3 optical cells = 15 channels (${locEvalSnapshot.nominalCellVolumeUl.toFixed(2)} uL/cell), ${locEvalSnapshot.totalChipMassG.toFixed(2)} g total (${locEvalSnapshot.probeMassPct.toFixed(2)}% of ${state.mission.probeKg.toFixed(2)} kg probe)`,
    `- **LoC Power Draw:** ${locEvalSnapshot.activePowerMw} mW active / ${locEvalSnapshot.averagePowerMw.toFixed(2)} mW average at 1% duty cycle (${locEvalSnapshot.energyOverMissionWh.toFixed(3)} Wh over ${state.mission.operationHours} h)`,
    '',
    '## 3. Protocol Trade Comparison (Slide 3 Wet Extraction vs. Slide 4 Dry Gas-Trap)',
    '| Parameter | Slide 3 (Wet Extraction / Benner) | Slide 4 (Sealed Dry Gas-Trap) | Governing SRS Disposition |',
    '| --- | --- | --- | --- |',
    ...sciReport.protocolEnvelopeComparison.map(
      (r) => `| ${r.parameter} | ${r.slide3WetExtraction} | ${r.slide4DryGasTrap} | ${r.governingDisposition} |`
    ),
    '',
    '## 4. End-to-End Experimental Sequence (Steps 1–9)',
    ...sciReport.experimentalSteps.flatMap((st) => [
      `### Step ${st.stepNumber}: ${st.phaseName} (${st.timeWindow})`,
      `- **Operational Action:** ${st.operationalAction}`,
      `- **Hardware & Chemistry Requirements:** ${st.hardwareAndChemistryRequirements}`,
      `- **Control & Safety Gate:** ${st.controlAndSafetyGate}`,
      `- **SRS Trace:** ${st.srsIds.join(', ')}`,
      '',
    ]),
    '## 5. Subsystem Hardware Allocation (Lab-on-Chip vs. External Probe)',
    '| Experiment Function | Host Subsystem | LoC Coverage | Allocated Hardware & Rationale |',
    '| --- | --- | --- | --- |',
    ...sciReport.subsystemAllocation.map(
      (al) => `| ${al.functionArea} | ${al.hostSubsystem} | ${al.locShare} | ${al.allocatedHardware} — ${al.rationaleAndInterface} |`
    ),
    '',
    '## 6. Mandatory Scientific Controls & Closure Gates',
    ...sciReport.mandatoryControlsAndGates.map(
      (ctl) =>
        `- **${ctl.id} (${ctl.title}) [${ctl.srsIds.join(', ')}]:** ${ctl.requirement} *Confounder prevented:* ${ctl.confounderPrevented}`
    ),
    '',
  ].join('\n');
  reqFolder.file('FREYA-Science-Experiment-Requirements-Report.md', sciReportMd);

  // 2. CAD Blueprints PDF + SCAD & Visual Subassemblies PDF + All 8 Raw OpenSCAD (.scad) Files + 17-Part 200mm STL Kit
  const cadFolder = zip.folder('cad')!;
  const cadPdf = await buildAllScadPdfBlob(state, sim, overlays);
  cadFolder.file(cadPdf.filename, cadPdf.blob);
  const cadVisualPdf = await buildScadWithVisualsPdfBlob(state, sim, overlays);
  cadFolder.file(cadVisualPdf.filename, cadVisualPdf.blob);

  const scadFolder = cadFolder.folder('scad')!;
  for (const target of ALL_SCAD_TARGETS) {
    const scadSource = generateLiveScadSource(state, sim.scadDerived, target, sim);
    scadFolder.file(getScadFilenameForTarget(target, state.configKey), scadSource);
  }

  const stlFolder = cadFolder.folder('stl')!;
  const stlResult = generateMultiPartStl(state, sim);
  stlFolder.file(stlResult.filename, stlResult.stlText);
  stlFolder.file(
    'stl-parts-manifest.json',
    JSON.stringify(
      {
        filename: stlResult.filename,
        totalStackHeightMm: stlResult.totalStackHeightMm,
        targetStackHeightMm: stlResult.targetStackHeightMm,
        scaleFactor: stlResult.scaleFactor,
        scaleRatioInv: stlResult.scaleRatioInv,
        partCount: stlResult.partCount,
        totalTriangles: stlResult.totalTriangles,
        plateFootprintMm: stlResult.plateFootprintMm,
        parts: stlResult.parts,
      },
      null,
      2
    )
  );

  // 3. Full Live Simulation Lab State & Telemetry Snapshot JSON
  const simFolder = zip.folder('simulation')!;
  const labSnapshot = {
    exportedAtUtc: new Date().toISOString(),
    configKey: state.configKey,
    inputs: state,
    derivedGeometry: sim.scadDerived,
    massBudget: sim.massBudget,
    orbitAndScreening: {
      screening: sim.screening,
      coast: sim.coast,
      requiredDvMps: sim.requiredDv,
      deliveredDvMps: sim.deliveredDv,
      propellantUsedKg: sim.propellantUsedKg,
      targetBest: sim.target?.best ?? null,
    },
    coldGasRcs: sim.gas,
    entryAndThermal: {
      entrySummary: sim.entry
        ? {
            peakDecelG: sim.entry.peakDecelG,
            peakQTotalWm2: sim.entry.peakQTotal,
            peakQConvWm2: sim.entry.peakQConv,
            peakQRadWm2: sim.entry.peakQRad,
            extractionMach: sim.entry.extractionMach,
            extractionQPa: sim.entry.extractionQPa,
            extractionAltM: state.flight.extractionAltM,
          }
        : null,
      thermalSoak: sim.thermalSoak ?? null,
      cgStability: sim.cgStability,
    },
    penetration: sim.penetration,
    commsLink: sim.linkEval,
    scienceAndLoc: {
      scienceEval: sim.scienceEval,
      labOnChip: evaluateLabOnChip(createDefaultLocInputs(), state, sim),
    },
  };
  simFolder.file(
    `FREYA-Lab-State-and-Telemetry-Config-${state.configKey}.json`,
    JSON.stringify(labSnapshot, null, 2)
  );

  // 4. Transparent-background hardware image artifacts (PNGs + manifest)
  const imgFolder = zip.folder('artifacts')!.folder('images')!;
  let packagedImageCount = 0;
  await Promise.all(
    HARDWARE_ARTIFACT_IMAGES.map(async (item) => {
      try {
        const res = await fetch(item.imageUrl);
        if (!res.ok) return;
        const buf = await res.arrayBuffer();
        imgFolder.file(item.filename, buf);
        packagedImageCount += 1;
      } catch {
        // skip unreachable image asset
      }
    })
  );
  imgFolder.file(
    'images-manifest.json',
    JSON.stringify(
      {
        exportedAtUtc: new Date().toISOString(),
        configKey: state.configKey,
        missionName: state.mission.name,
        authorityStandard: 'Primary: OpenSCAD parametric geometry (scadModel.ts); Secondary: FREYA-SRS-FDS001-R12',
        format: 'RGBA PNG (transparent background)',
        count: packagedImageCount,
        activeScadSummary: {
          capsuleOdMm: sim.scadDerived.diameterMm,
          capsuleHeightMm: sim.scadDerived.capsuleHeightMm,
          clamshellWallMm: sim.scadDerived.clamshellWallMm,
          clamshellSsCbeG: Math.round(sim.scadDerived.clamshellSsCbeKg * 1000),
          matingRingIdMm: Math.round(sim.scadDerived.matingRingInnerRadiusMm * 2),
          matingRingOdMm: Math.round(sim.scadDerived.matingRingOuterRadiusMm * 2),
          matingRingCbeG: Math.round(sim.scadDerived.matingRingCbeKg * 1000),
          mortarOdMm: sim.scadDerived.mortarOuterDiameterMm,
          mortarHeightMm: Number(sim.scadDerived.mortarHeightMm.toFixed(1)),
          mortarFlangeOdMm: sim.scadDerived.mortarFlangeOuterDiameterMm,
          carrierChuteM: state.mission.pcmChuteM,
          probeChuteM: state.mission.probeChuteM,
          probeCount: state.mission.count,
          probeCbeG: Math.round(sim.massBudget.probeSumCbeKg * 1000),
          probeAllocMgaG: Math.round(sim.massBudget.probeSumAllocatedKg * 1000),
        },
        images: HARDWARE_ARTIFACT_IMAGES.map(({ id, filename, title, category, dimsMm, massG }) => ({
          id,
          filename,
          title,
          category,
          dimsMm,
          massG,
        })),
      },
      null,
      2
    )
  );

  // 5. Root README manifest
  zip.file(
    'README.txt',
    buildReadmeText(
      state,
      sim,
      syncedRequirements,
      cadPdf.pageCount,
      cadVisualPdf.pageCount,
      srsPdf.pageCount,
      stlResult.filename,
      stlResult.partCount
    )
  );

  const zipBlob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  const filename = `FREYA-Mission-Lab-and-SRS-Config-${cfgLower.toUpperCase()}.zip`;
  const handle = triggerBlobDownload(zipBlob, filename);

  // Count total files packaged in the archive (4 req + 2 cadPdf + 8 scad + 2 stl + 1 sim + N pngs + 1 imgManifest + 1 README)
  const fileCount = 4 + 2 + ALL_SCAD_TARGETS.length + 2 + 1 + packagedImageCount + 1 + 1;

  return {
    ...handle,
    fileCount,
    scadFileCount: ALL_SCAD_TARGETS.length,
    pdfPagesCad: cadPdf.pageCount,
    pdfPagesSrs: srsPdf.pageCount,
    stlPartCount: stlResult.partCount,
  };
}
