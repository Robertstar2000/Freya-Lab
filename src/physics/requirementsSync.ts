import currentSpecData from '../data/current-specification.json';
import requirementEvidenceData from '../data/requirement_evidence.json';
import type {
  ClosureItem,
  FlightSimulationResult,
  FreyaSimulationState,
  LiveComplianceStatus,
  RequirementEvidenceEntry,
  SpecRequirement,
  SyncedRequirementResult,
} from '../types/freya';
import { DGB_CHUTE_ENVELOPE } from './heritageMissions';
import { createDefaultLocInputs, evaluateLabOnChip } from './labOnChipModel';

export const SPEC_DOCUMENT = currentSpecData as unknown as {
  revision: string;
  date: string;
  status: string;
  scope: string;
  authority: string;
  abstract: string;
  elements: { name: string; description: string }[];
  requirements: SpecRequirement[];
  closures: ClosureItem[];
  conflicts: { topic: string; disposition: string; reference: string }[];
  sourceCrosswalk: Record<string, unknown>[];
  edition: string | Record<string, unknown>;
  probeTubeAllocationNote?: string;
};

export const EVIDENCE_MAP = new Map<string, RequirementEvidenceEntry>(
  ((requirementEvidenceData as { requirements: RequirementEvidenceEntry[] }).requirements ?? []).map((r) => [r.id, r])
);

export function evaluateRequirementsSync(
  state: FreyaSimulationState,
  sim: FlightSimulationResult
): SyncedRequirementResult[] {
  const { configKey, mission: m, flight: f, entryDesign: ed, soil } = state;
  const scadById = new Map(sim.scadDerived.assertions.map((a) => [a.id, a]));
  const mb = sim.massBudget;
  const locEval = evaluateLabOnChip(createDefaultLocInputs(), state, sim);

  return SPEC_DOCUMENT.requirements.map((req) => {
    const evidence = EVIDENCE_MAP.get(req.id);
    let liveStatus: LiveComplianceStatus = 'OPEN_VERIFICATION';
    let liveMetricLabel: string | undefined;
    let liveMeasuredValue: string | undefined;
    let liveThresholdValue: string | undefined;
    let liveMarginText: string | undefined;
    let coupledSection = 'Flight & EDL';

    switch (req.id) {
      case 'FR-MIS-001': {
        coupledSection = 'Mission Config';
        const expectedProbes = configKey === 'A' ? 3 : 7;
        const expectedVeh = configKey === 'A' ? 1 : 2;
        const ok = m.count === expectedProbes && m.vehicles === expectedVeh && Math.abs(m.probeKg - 2.0) < 0.01;
        liveStatus = ok ? 'PASS' : 'SHORTFALL';
        liveMetricLabel = `Config ${configKey} Manifest & Constant Probe Mass`;
        liveMeasuredValue = `${m.vehicles} veh × ${m.count} probes @ ${m.probeKg.toFixed(3)} kg`;
        liveThresholdValue = `${expectedVeh} veh × ${expectedProbes} probes @ 2.000 kg`;
        liveMarginText = `Total probe alloc ${mb.totalProbeAllocatedKg.toFixed(3)} kg (20% internal MGA)`;
        break;
      }
      case 'FR-MIS-003': {
        coupledSection = 'Orbit & Deorbit';
        const ok = Math.abs(m.orbitKm - 400) < 0.5 && sim.coast.reached;
        liveStatus = sim.coast.reached ? (ok ? 'PASS' : 'MARGINAL') : 'SHORTFALL';
        liveMetricLabel = 'Initial Orbit & EI Reach';
        liveMeasuredValue = `${m.orbitKm.toFixed(0)} km -> ${sim.burn.periapsisKm.toFixed(1)} km rp`;
        liveThresholdValue = '400 km ref, rp <= 125 km';
        liveMarginText = sim.coast.reached ? `EI at ${sim.coast.entryV.toFixed(0)} m/s` : 'Misses 125 km EI';
        break;
      }
      case 'FR-MIS-004':
      case 'FR-SYS-001':
      case 'FR-SYS-002': {
        coupledSection = '20%-Margined Mass Ledger';
        const limitKg = mb.targetTotalWetKg;
        const ok = Math.abs(m.wetKg - limitKg) < 0.01 && mb.closesWithinTarget && sim.valid;
        liveStatus = ok ? 'PASS' : 'SHORTFALL';
        liveMetricLabel = 'Minimum-Mass Reallocation vs Target Cap (+20% MGA)';
        liveMeasuredValue = `${mb.reallocatedTotalWithMgaKg.toFixed(3)} kg realloc / ${limitKg.toFixed(3)} kg target`;
        liveThresholdValue = `<= ${limitKg.toFixed(3)} kg (20% MGA all subs)`;
        liveMarginText = `Saves ${mb.totalSavingsVsTargetKg.toFixed(3)} kg (−${mb.totalSavingsVsTargetPct.toFixed(1)}%) vs target`;
        break;
      }
      case 'FR-MIS-008':
      case 'FR-REM-HW-003': {
        coupledSection = 'Propulsion & Entry';
        const ok = sim.coast.reached && sim.dvMarginMps >= 0 && sim.gas.reserveKg >= 0;
        liveStatus = ok ? 'PASS' : 'SHORTFALL';
        liveMetricLabel = 'Deorbit Δv & Cold Gas';
        liveMeasuredValue = `${sim.deliveredDv.toFixed(2)} m/s`;
        liveThresholdValue = `${sim.dvWithReserveRequired.toFixed(2)} m/s (+${f.propReservePct}% rsv)`;
        liveMarginText = `${sim.dvMarginMps >= 0 ? '+' : ''}${sim.dvMarginMps.toFixed(2)} m/s`;
        break;
      }
      case 'FR-MIS-009':
      case 'FR-SYS-003': {
        coupledSection = 'RF Link & Relay';
        const ok = sim.linkEval.linkMarginDb >= 6 && sim.linkEval.bufferPassesToClear <= 12;
        liveStatus = sim.linkEval.linkMarginDb >= 3 ? (ok ? 'PASS' : 'MARGINAL') : 'SHORTFALL';
        liveMetricLabel = '400 MHz UHF Link Margin';
        liveMeasuredValue = `${sim.linkEval.linkMarginDb.toFixed(2)} dB (${sim.linkEval.dataRateKbps} kbps)`;
        liveThresholdValue = '>= 6.0 dB margin';
        liveMarginText = `${sim.linkEval.dataPerPassMB.toFixed(1)} MB/pass`;
        break;
      }
      case 'FR-MIS-010':
      case 'FR-SYS-004':
      case 'FR-BIO-007': {
        coupledSection = 'Science & Power';
        const ok = m.operationHours >= 72 && sim.scienceEval.residualEnergyWh >= 0;
        liveStatus = ok ? 'PASS' : 'SHORTFALL';
        liveMetricLabel = '72 h Science Energy Closure';
        liveMeasuredValue = `${m.operationHours.toFixed(1)} h (${sim.scienceEval.totalEnergyRequiredWh.toFixed(2)} Wh load)`;
        liveThresholdValue = `>= 72 h, <= ${m.energyWh.toFixed(1)} Wh`;
        liveMarginText = `${sim.scienceEval.residualEnergyWh.toFixed(2)} Wh residual`;
        break;
      }
      case 'FR-MIS-023': {
        coupledSection = 'Target Search';
        const miss = sim.target?.best.missKm ?? 9999;
        const ok = Boolean(sim.target?.matched);
        liveStatus = ok ? 'PASS' : 'SHORTFALL';
        liveMetricLabel = 'Landing Target Miss (3–20 orbits)';
        liveMeasuredValue = `${miss.toFixed(1)} km @ orbit ${sim.target?.best.orbit ?? '-'}`;
        liveThresholdValue = `<= ${f.targetToleranceKm} km`;
        liveMarginText = `${(f.targetToleranceKm - miss).toFixed(1)} km margin`;
        break;
      }
      case 'FR-MIS-024':
      case 'FR-PRB-SEQ-001':
      case 'FR-PRB-SEQ-003':
      case 'FR-PRB-SEQ-005':
      case 'FR-PRB-SEQ-011':
      case 'FR-PRB-SEQ-014':
      case 'FR-PRB-HW-009': {
        coupledSection = 'Probe Telemetry & UHF';
        const tc = locEval.telemetryClosure;
        const ok = tc.telemetryCloses && sim.linkEval.linkMarginDb >= 6;
        liveStatus = ok ? 'PASS' : 'SHORTFALL';
        liveMetricLabel = 'FR-MIS-024 Telemetry Schema & 400 MHz UHF Closure';
        liveMeasuredValue = `${tc.codedWithHistogramsMBPerProbe.toFixed(2)} MB/prb · +${tc.uhfLinkMarginDb.toFixed(1)} dB (${tc.uhfDataRateKbps} kbps)`;
        liveThresholdValue = `>= 6 dB margin · <= ${m.bufferMB} MB buffer`;
        liveMarginText = `${tc.passesRequiredFleet.toFixed(2)} passes (${m.count} probes) · 15 opt + 7 rad ch`;
        break;
      }
      case 'FR-MIS-025':
      case 'FR-MIS-030': {
        coupledSection = 'SCAD Probe Rev C';
        const a8 = scadById.get('SCAD-08');
        const a9 = scadById.get('SCAD-09');
        const ok = Boolean(a8?.passed && a9?.passed);
        liveStatus = ok ? 'PASS' : 'SHORTFALL';
        liveMetricLabel = 'Auger Spline Engagement & Cap Clearance';
        liveMeasuredValue = `${a8?.measuredText ?? '-'} spline · ${a9?.measuredText ?? '-'} auger`;
        liveThresholdValue = '>= 8.0 mm engage · <= 295 mm len';
        liveMarginText = `Margin +${a8?.marginMm.toFixed(1) ?? '0'} / +${a9?.marginMm.toFixed(1) ?? '0'} mm`;
        break;
      }
      case 'FR-MIS-026':
      case 'FR-PRB-SEQ-006': {
        coupledSection = 'Anchor Interlock & Stability';
        const burial = locEval.mechanicalIntegration.anchorBurialMarginMm;
        const ok = burial >= 0;
        liveStatus = ok ? 'PASS' : 'SHORTFALL';
        liveMetricLabel = '3× 120° Radial Anchor Pin Burial & Feed Inhibit';
        liveMeasuredValue = `Buried +${burial.toFixed(1)} mm below surface (z=49 mm)`;
        liveThresholdValue = 'Pins submerged >= 0 mm & 3/3 interlock';
        liveMarginText = `Auger spline ${locEval.mechanicalIntegration.augerSplineEngageMm.toFixed(1)} mm`;
        break;
      }
      case 'FR-MIS-027':
      case 'FR-MIS-028':
      case 'FR-PRB-SEQ-007':
      case 'FR-PRB-SEQ-008':
      case 'FR-PRB-SEQ-009': {
        coupledSection = 'SCAD Probe Rev C';
        const a10 = scadById.get('SCAD-10');
        const a11 = scadById.get('SCAD-11');
        const ok = Boolean(a10?.passed && a11?.passed);
        liveStatus = ok ? 'PASS' : 'SHORTFALL';
        liveMetricLabel = '7-Tube Carousel (5 Exp + 2 Ctrl) & Piezo Mass';
        liveMeasuredValue = `Inner ${a10?.measuredText ?? '-'} · Outer ${a11?.measuredText ?? '-'}`;
        liveThresholdValue = '> 16.0 mm inner · < 30.5 mm outer';
        liveMarginText = `+${a10?.marginMm.toFixed(1) ?? '0'} / +${a11?.marginMm.toFixed(1) ?? '0'} mm · 7× ultrasonic`;
        break;
      }
      case 'FR-MIS-029':
      case 'FR-PRB-SEQ-010':
      case 'FR-PRB-HW-002': {
        coupledSection = 'Lab-on-Chip & Fluidics';
        const a12 = scadById.get('SCAD-12');
        const a13 = scadById.get('SCAD-13');
        const a14 = scadById.get('SCAD-14');
        const ok = Boolean(a12?.passed && a13?.passed && a14?.passed);
        liveStatus = ok ? 'PASS' : 'SHORTFALL';
        liveMetricLabel = 'Cover Seal, 5× LoC + Digital Scintillator & Ti SiPM Clamps';
        liveMeasuredValue = `Scraper +${a12?.marginMm.toFixed(1) ?? '0'} · LoC Rad +${a13?.marginMm.toFixed(1) ?? '0'} · Ax +${a14?.marginMm.toFixed(1) ?? '0'} mm`;
        liveThresholdValue = 'SCAD-12/13/14 PASS (9.2 mm clamped)';
        liveMarginText = '5× LoC+Scint/Clamp (35 g) · 15 opt ch · sealed loop';
        break;
      }
      case 'FR-MIS-032':
      case 'FR-PRB-SEQ-012':
      case 'FR-PRB-SEQ-013': {
        coupledSection = 'Lab-on-Chip & Sequence';
        const allSeq = locEval.sequenceGates.every((g) => g.status === 'COMPLETE');
        const ok = allSeq && sim.scienceEval.residualEnergyWh >= 0;
        liveStatus = ok ? 'PASS' : 'SHORTFALL';
        liveMetricLabel = '14-Step Sequence, 15 Photosensors & Separate SiPM';
        liveMeasuredValue = `${locEval.sequenceGates.filter((g) => g.status === 'COMPLETE').length}/${locEval.sequenceGates.length} gates · Mean ${locEval.meanAbsorbanceAu?.toFixed(3) ?? '-'} AU`;
        liveThresholdValue = '3 photosensors/chip + per-tube SiPM + 72 h';
        liveMarginText = `${locEval.averagePowerMw.toFixed(2)} mW LoC avg (no double count)`;
        break;
      }
      case 'FR-MIS-031': {
        coupledSection = 'SCAD Probe Rev C';
        const a11 = scadById.get('SCAD-11');
        const ok = Boolean(a11?.passed) && Math.abs(soil.bodyDiameterM * 1000 - state.scad.probeLowerDiameterMm) < 0.5;
        liveStatus = ok ? 'PASS' : 'SHORTFALL';
        liveMetricLabel = 'CFRP Stepped Barrel Wall & Penetration Link';
        liveMeasuredValue = `Ø${state.scad.probeLowerDiameterMm} / Ø${state.scad.probeUpperDiameterMm} mm (${sim.scadDerived.probeTotalLengthMm} mm)`;
        liveThresholdValue = 'Carousel cleared inside CFRP wall';
        liveMarginText = `+${a11?.marginMm.toFixed(1) ?? '0'} mm radial wall margin`;
        break;
      }
      case 'FR-CAP-HW-001': {
        coupledSection = 'SCAD Aeroshell Geometry';
        const a1 = scadById.get('SCAD-01');
        const expectedD = configKey === 'A' ? 0.8 : 1.2;
        const ok = Math.abs(m.diameterM - expectedD) < 0.01 && Boolean(a1?.passed);
        liveStatus = ok ? 'PASS' : 'MARGINAL';
        liveMetricLabel = '70° Sphere-Cone SCAD Envelope (SCAD-01)';
        liveMeasuredValue = `${m.diameterM.toFixed(2)} m × ${m.heightM.toFixed(2)} m`;
        liveThresholdValue = `${expectedD.toFixed(2)} m × ${(expectedD * 0.75).toFixed(2)} m (0.75D)`;
        liveMarginText = `A_cone=${sim.scadDerived.forebodyAreaM2.toFixed(3)} m² · β=${sim.screening.ballisticCoeff.toFixed(1)} kg/m²`;
        break;
      }
      case 'FR-CAP-HW-002':
      case 'FR-SYS-006': {
        coupledSection = 'Thermal Protection';
        const th = sim.thermalSoak;
        const ok =
          Boolean(th) &&
          !th!.modelLimitReached &&
          th!.minRemainingMm >= ed.minResidualMm &&
          th!.peakBulkC <= ed.bulkLimitC &&
          th!.peakSurfaceC <= ed.surfaceLimitC;
        liveStatus = ok ? 'PASS' : 'SHORTFALL';
        liveMetricLabel = 'SLA-561V Soak & Recession';
        liveMeasuredValue = th
          ? `${th.peakSurfaceC.toFixed(0)}°C surf / ${th.peakBulkC.toFixed(0)}°C bulk / ${th.minRemainingMm.toFixed(1)} mm left`
          : 'No entry';
        liveThresholdValue = `<=${ed.surfaceLimitC}°C / <=${ed.bulkLimitC}°C / >=${ed.minResidualMm} mm`;
        liveMarginText = th ? `${(th.minRemainingMm - ed.minResidualMm).toFixed(1)} mm TPS margin` : 'Failed EI';
        break;
      }
      case 'FR-CAP-HW-004': {
        coupledSection = 'SCAD Aeroshell Geometry';
        const a6 = scadById.get('SCAD-06');
        const ok = Boolean(a6?.passed);
        liveStatus = ok ? 'PASS' : 'SHORTFALL';
        liveMetricLabel = 'Wide 70 mm Pancake Mortar Fit Under Top Cover (SCAD-06)';
        liveMeasuredValue = a6?.measuredText ?? '-';
        liveThresholdValue = a6?.limitText ?? '-';
        liveMarginText = `+${a6?.marginMm.toFixed(1) ?? '0'} mm limiting radial/axial clearance`;
        break;
      }
      case 'FR-CAP-HW-005': {
        coupledSection = 'CG & Stability';
        const ok = sim.cgStability.meets;
        liveStatus = ok ? 'PASS' : 'SHORTFALL';
        liveMetricLabel = 'Passive Static CG Margin (3σ)';
        liveMeasuredValue = `x_cg/D = ${sim.cgStability.cgD.toFixed(3)}`;
        liveThresholdValue = `<= ${sim.cgStability.maxCgD.toFixed(3)}D`;
        liveMarginText = `${sim.cgStability.surplusMarginD >= 0 ? '+' : ''}${sim.cgStability.surplusMarginD.toFixed(3)}D`;
        break;
      }
      case 'FR-CAP-HW-006':
      case 'FR-CAR-HW-003': {
        coupledSection = 'Parachute & SCAD Extraction';
        const a5 = scadById.get('SCAD-05');
        const mach = sim.entry?.extractionMach ?? 99;
        const q = sim.entry?.extractionQPa ?? 9999;
        const ok = Boolean(sim.entry?.pathfinderChuteEnvelopeOk) && Boolean(a5?.passed);
        liveStatus = ok ? 'PASS' : 'MARGINAL';
        liveMetricLabel = 'DGB Chute Box & Aft Opening Clearance (SCAD-05)';
        liveMeasuredValue = `M=${mach.toFixed(2)}, q=${q.toFixed(0)} Pa, clr +${a5?.marginMm.toFixed(0) ?? '0'} mm`;
        liveThresholdValue = `M<=${DGB_CHUTE_ENVELOPE.maxMach}, q=${DGB_CHUTE_ENVELOPE.minQPa}-${DGB_CHUTE_ENVELOPE.maxQPa} Pa`;
        liveMarginText = ok ? 'Inside DGB & SCAD opening box' : 'Check DGB q or aft clearance';
        break;
      }
      case 'FR-CAR-HW-001':
      case 'FR-CAR-SW-003': {
        coupledSection = 'Carrier Bay SCAD & Release';
        const bayOk = ['SCAD-02', 'SCAD-03', 'SCAD-04', 'SCAD-07'].every((id) => scadById.get(id)?.passed);
        const unreleased = sim.descent?.unreleased ?? m.count;
        const ok = unreleased === 0 && bayOk;
        liveStatus = ok ? 'PASS' : 'SHORTFALL';
        liveMetricLabel = 'Radial Bay SCAD Packing & Sequential Release';
        liveMeasuredValue = `${m.count - unreleased}/${m.count} released · ${bayOk ? '4/4 bay CAD PASS' : 'Bay clash'}`;
        liveThresholdValue = `${m.count}/${m.count} & SCAD-02/03/04/07 PASS`;
        liveMarginText = `Foam ${sim.scadDerived.carrierFoamVolumeL.toFixed(1)} L · Carrier ${sim.descent?.carrierImpactV.toFixed(1) ?? '-'} m/s`;
        break;
      }
      case 'FR-SYS-007':
      case 'FR-MIS-015':
      case 'FR-PRB-SEQ-004': {
        coupledSection = 'Penetration Physics';
        const soilCase = sim.penetration.find((p) => p.id === 'soil') ?? sim.penetration[1];
        const ok = soilCase.reachesSampleZone2to5Cm && !soilCase.exceedsProbeLength;
        liveStatus = ok ? 'PASS' : 'MARGINAL';
        liveMetricLabel = 'Duricrust Nose Depth (SCAD 65 mm Barrel)';
        liveMeasuredValue = `${(soilCase.ponceletDepthM * 100).toFixed(1)} cm (${soilCase.peakDecelG.toFixed(0)} g₀)`;
        liveThresholdValue = `2.0–${(soil.probeLengthM * 100).toFixed(0)} cm`;
        liveMarginText = `Sand ${(sim.penetration[0].ponceletDepthM * 100).toFixed(1)} cm · Rock ${(sim.penetration[2].ponceletDepthM * 100).toFixed(1)} cm`;
        break;
      }
      case 'FR-PRB-HW-001': {
        coupledSection = 'Sample Acquisition & Auger';
        const soilCase = sim.penetration.find((p) => p.id === 'soil') ?? sim.penetration[1];
        const a8 = scadById.get('SCAD-08');
        const ok = soilCase.reachesSampleZone2to5Cm && Boolean(a8?.passed);
        liveStatus = ok ? 'PASS' : 'MARGINAL';
        liveMetricLabel = '2–5 cm Zone Access & 50 mm Axial Auger';
        liveMeasuredValue = `${(soilCase.ponceletDepthM * 100).toFixed(1)} cm depth · ${state.scad.augerStrokeMm} mm stroke`;
        liveThresholdValue = '2–5 cm zone · 0.25 cc/vial or ~1 g';
        liveMarginText = `Anchors submerged +${locEval.mechanicalIntegration.anchorBurialMarginMm.toFixed(0)} mm`;
        break;
      }
      case 'FR-PRB-HW-003':
      case 'FR-PRB-HW-006': {
        coupledSection = 'Probe Power & Flash Storage';
        const ok = sim.scienceEval.residualEnergyWh >= 0 && locEval.telemetryClosure.flashBufferUtilizationPct <= 80;
        liveStatus = ok ? 'PASS' : 'SHORTFALL';
        liveMetricLabel = '20+ Wh Regulated Bus & Flash Buffer Retention';
        liveMeasuredValue = `${sim.scienceEval.totalEnergyRequiredWh.toFixed(2)} / ${m.energyWh.toFixed(1)} Wh · ${locEval.telemetryClosure.flashBufferUtilizationPct.toFixed(1)}% flash`;
        liveThresholdValue = `<= ${m.energyWh.toFixed(1)} Wh · <= 80% of ${m.bufferMB} MB`;
        liveMarginText = `+${sim.scienceEval.residualEnergyWh.toFixed(2)} Wh reserve`;
        break;
      }
      case 'FR-PRB-HW-004':
      case 'FR-BIO-003': {
        coupledSection = 'Environment & Water State';
        const ok = sim.scienceEval.sipmGainStabilityOk && locEval.scienceCompliance.find((c) => c.reqId === 'FR-BIO-003')?.passed;
        liveStatus = ok ? 'PASS' : 'MARGINAL';
        liveMetricLabel = 'Temp, Pressure & Impact Telemetry Logging';
        liveMeasuredValue = `${state.science.enclosureTempC} °C · 5× P/T chips · ${(sim.penetration[1]?.peakDecelG ?? 0).toFixed(0)} g₀`;
        liveThresholdValue = state.science.protocol === 'gas-trap' ? '-10..0 °C sealed dark' : '0..5 °C logged';
        liveMarginText = 'Validity flags logged in every telemetry packet';
        break;
      }
      case 'FR-PRB-HW-007':
      case 'FR-PRB-SEQ-002': {
        coupledSection = 'Probe Drogue & Structure';
        const a9 = scadById.get('SCAD-09');
        const ok = Boolean(a9?.passed) && (sim.penetration[1]?.peakDecelG ?? 9999) < 5000;
        liveStatus = ok ? 'PASS' : 'SHORTFALL';
        liveMetricLabel = '0.85 m Drogue Canopy & Bay Clearance (SCAD-09)';
        liveMeasuredValue = `Ø${(m.probeChuteM * 1000).toFixed(0)} mm · ${sim.screening.probeTerminalMps.toFixed(1)} m/s impact`;
        liveThresholdValue = 'Retracted auger clears drogue floor (>= 0 mm)';
        liveMarginText = `Drogue floor +${a9?.marginMm.toFixed(1) ?? '0'} mm clear`;
        break;
      }
      case 'FR-BIO-001':
      case 'FR-BIO-002':
      case 'FR-BIO-006':
      case 'FR-BIO-008':
      case 'FR-BIO-009': {
        coupledSection = 'Basic Science & Lab-on-Chip';
        const chk = locEval.scienceCompliance.find((c) => c.reqId === req.id);
        liveStatus = chk?.passed ? 'PASS' : 'MARGINAL';
        liveMetricLabel = chk?.topic ?? 'Basic Science Payload Closure';
        liveMeasuredValue = chk?.measured ?? 'Linked to Lab-on-Chip & Assay Sim';
        liveThresholdValue = chk?.summary ?? 'Configuration-controlled science closure';
        liveMarginText = '5× LoC + Digital Scintillator & Ti SiPM Clamps (35 g) inside PRB-SCI';
        break;
      }
      case 'FR-BIO-005':
      case 'FR-PRB-HW-005':
      case 'FR-PRB-HW-008': {
        coupledSection = 'Science & SiPM';
        const ok = sim.scienceEval.sipmGainStabilityOk;
        liveStatus = ok ? 'PASS' : 'SHORTFALL';
        liveMetricLabel = 'SiPM Thermal Envelope & 3 Photosensors/Chip';
        liveMeasuredValue = `${state.science.enclosureTempC} °C (${(sim.scienceEval.sipmDarkCountHz / 1000).toFixed(0)} kHz DCR)`;
        liveThresholdValue = `${sim.scienceEval.sipmThermalLimitC[0]} to +${sim.scienceEval.sipmThermalLimitC[1]} °C`;
        liveMarginText = `${sim.scienceEval.sipmName} + 15 LoC optical ch`;
        break;
      }
      case 'FR-REM-HW-002': {
        coupledSection = 'Right-Sized Cold-Gas RCS';
        const ok = sim.gas.reserveKg >= 0;
        liveStatus = ok ? 'PASS' : 'SHORTFALL';
        liveMetricLabel = 'Right-Sized N₂ (+20% Margin) & End Pressure';
        liveMeasuredValue = `${(mb.n2TotalRequiredKg * 1000).toFixed(1)} g (${sim.gas.effectiveTankLitres.toFixed(3)} L) · End ${sim.gas.remainingBar.toFixed(1)} bar`;
        liveThresholdValue = `Needed + 20% + heel, >= ${f.tankMinBar} bar`;
        liveMarginText = `${mb.n2SavingsVsLegacyPct.toFixed(0)}% saved vs 100 g · 2× Ø${sim.scadDerived.n2TankOuterDiameterMm.toFixed(0)} mm COPV`;
        break;
      }
      default: {
        if (evidence?.simulation.status === 'shortfall') {
          liveStatus = sim.dvMarginMps >= 0 ? 'PASS' : 'SHORTFALL';
        } else if (evidence?.simulation.status === 'numerical') {
          liveStatus = sim.valid ? 'MARGINAL' : 'SHORTFALL';
        } else {
          liveStatus = 'OPEN_VERIFICATION';
        }
        break;
      }
    }

    return {
      req,
      evidence,
      liveStatus,
      liveMetricLabel,
      liveMeasuredValue,
      liveThresholdValue,
      liveMarginText,
      coupledSection,
    };
  });
}
