import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createDefaultState, runFreyaSimulation } from '../src/physics/flightEngine';
import { getMasterProbeGeometry } from '../src/physics/masterProbeGeometry';
import { VIALS, VIAL_COUNT, VIAL_STEP_DEG, VIAL_WORKING_CC, TARGET_HEADSPACE_CC, VIAL_WALL_GAP_MM } from '../src/physics/masterPressureAssay';

test('active A and B CAD, science channels, and impact assumptions share the 14-vial baseline', () => {
  assert.equal(VIAL_COUNT, 14);
  assert.equal(new Set(VIALS).size, VIAL_COUNT);
  for (const config of ['A', 'B'] as const) {
    const state = createDefaultState(config);
    const g = getMasterProbeGeometry(state.scad);
    assert.equal(g.count, VIAL_COUNT);
    assert.equal(g.slotCount,15);
    assert.equal(g.pitchDeg, VIAL_STEP_DEG);
    assert.equal(g.adjacentGap, VIAL_WALL_GAP_MM);
    assert.equal(g.allocationCc, VIAL_WORKING_CC);
    assert.equal(g.headspaceCc, TARGET_HEADSPACE_CC);
    assert.ok(g.capacityCc > VIAL_WORKING_CC + TARGET_HEADSPACE_CC);
    assert.equal(g.shellWall, 10);
    assert.equal(g.lowerOD - 2*g.shellWall - g.rotorOD, 1);
    assert.deepEqual(g.vialCenters.map(x => x.label), [...VIALS]);
    const probeSource = readFileSync(new URL(`../public/assets/current-cad/${config}/probe.scad`, import.meta.url), 'utf8');
    assert.match(probeSource, /\bvial_count\s*=\s*14\s*;/);
    assert.match(probeSource, /\bvial_depth\s*=\s*98\s*;/);
    const sim = runFreyaSimulation(state);
    assert.ok(sim.valid, sim.error);
    assert.ok(sim.penetration[2].peakDecelG > 3500 && sim.penetration[2].peakDecelG < 3650);
    assert.ok(sim.penetration[2].ponceletDepthM < .05);
  }
});
