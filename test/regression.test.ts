import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultState, runFreyaSimulation, sampleTimelineFrame, TIMELINE_PHASES, encodeCumulativeTelemetryEdac, verifyCumulativeTelemetryEdac } from '../src/physics/flightEngine';
import { generateLiveScadSource, type ScadExportTarget } from '../src/physics/scadModel';
import type { ConfigKey } from '../src/types/freya';

test('phase windows are contiguous and have unique IDs', () => {
  assert.equal(TIMELINE_PHASES[0].startNorm, 0);
  assert.equal(TIMELINE_PHASES.at(-1)!.endNorm, 1);
  assert.equal(new Set(TIMELINE_PHASES.map(p => p.id)).size, TIMELINE_PHASES.length);
  TIMELINE_PHASES.forEach((p, i) => {
    assert.ok(p.endNorm > p.startNorm);
    if (i) assert.equal(p.startNorm, TIMELINE_PHASES[i - 1].endNorm);
  });
});
for (const config of ['A', 'B'] as ConfigKey[]) {
  const state = createDefaultState(config);
  const sim = runFreyaSimulation(state);
  const expected = config === 'A' ? 3 : 7;
  test(`Config ${config}: baseline flight, descent, mass and CAD`, () => {
    assert.equal(state.mission.orbitKm, 400);
    assert.equal(state.mission.count, expected);
    assert.equal(state.mission.probeKg, 2);
    assert.equal(sim.valid, true, sim.error);
    assert.equal(sim.coast.reached, true);
    assert.equal(sim.entry?.reached, true);
    assert.equal(sim.descent?.probes.length, expected);
    assert.equal(sim.descent?.unreleased, 0);
    assert.ok(sim.dvMarginMps >= 0);
    assert.equal(sim.massBudget.targetTotalWetKg,config === 'A' ? 20 : 40);
    assert.equal(sim.massBudget.closesWithinTarget,
      sim.massBudget.unallocatedReserveKg >= -1e-4 && sim.massBudget.probeReserveKg >= -1e-4);
    assert.equal(sim.scadDerived.assertions.length, 15);
    assert.ok(sim.scadDerived.allPassed);
    for (const p of sim.descent!.probes) {
      assert.equal(p.rows.at(-1)!.alt, 0);
      assert.ok(p.impactSpeedMps > 0 && Number.isFinite(p.impactSpeedMps));
    }
  });
  test(`Config ${config}: timeline and cumulative telemetry`, () => {
    let time = -Infinity;
    for (let i = 0; i <= 1000; i++) {
      const frame = sampleTimelineFrame(sim, state, i / 1000);
      assert.ok(Number.isFinite(frame.physicalTimeSec));
      assert.ok(frame.physicalTimeSec >= time - 1e-8);
      time = frame.physicalTimeSec;
      assert.equal(frame.probes.length, expected);
      assert.equal(frame.telemetryEdac.dataBits, expected > 3 ? 13 : 9);
      assert.equal(verifyCumulativeTelemetryEdac(frame.telemetryEdac, []).verdict, 'CLEAN');
    }
    TIMELINE_PHASES.forEach(p => {
      const frame = sampleTimelineFrame(sim, state, p.startNorm);
      assert.equal(frame.phase.id, p.id);
    });
    const end = sampleTimelineFrame(sim, state, 1);
    assert.ok(end.coverEjected);
    assert.ok(end.probes.every(p => p.status === 'landed'));
  });
  test(`Config ${config}: SCAD source generator emits valid model source`, () => {
    const targets: ScadExportTarget[] = ['capsule','probe','reentry_module','carrier_release','mortar_cutaway','probe_mech','reentry2d'];
    for (const target of targets) {
      const source = generateLiveScadSource(state, sim.scadDerived, target, sim);
      assert.ok(source.length > 500, target);
      assert.ok(!/\b(?:NaN|Infinity)\b/.test(source), target);
      assert.match(source, /module\s+\w+\s*\(/, target);
    }
  });
}
for (const count of [9, 13]) {
  test(`SECDED ${count} bits: all protected single and double bit errors`, () => {
    const encoded = encodeCumulativeTelemetryEdac(Array.from({length: count}, (_, i) => i % 2));
    assert.equal(verifyCumulativeTelemetryEdac(encoded, []).verdict, 'CLEAN');
    for (let i = 0; i < encoded.secdedCodeword.length; i++) {
      assert.equal(verifyCumulativeTelemetryEdac(encoded, [i]).verdict, 'SINGLE-BIT AUTO-CORRECTED');
      for (let j = i+1; j < encoded.secdedCodeword.length; j++) {
        assert.equal(verifyCumulativeTelemetryEdac(encoded, [i,j]).verdict, 'DOUBLE/MULTI-BIT ERROR DETECTED');
      }
    }
  });
}

test('an insufficient retro burn cannot falsely confirm carrier or probe deployment', () => {
  const state = createDefaultState('A');
  state.flight.AimpulseNs = 1000;
  const sim = runFreyaSimulation(state);
  assert.equal(sim.coast.reached, false);
  assert.ok(sim.warnings.length);
  for (const t of [0.5, 0.7, 0.9, 1]) {
    const frame = sampleTimelineFrame(sim, state, t);
    assert.match(frame.capsuleStatus, /Entry interface not reached/);
    assert.equal(frame.statusBits[4], 0);
    assert.equal(frame.coverEjected, false);
    assert.equal(frame.carrierStatus, 'stowed');
    assert.ok(frame.probes.every(p => p.status === 'stowed'));
  }
});
