import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createDefaultScad, generateLiveScadSource} from '../src/physics/scadModel';
import {createDefaultState,runFreyaSimulation} from '../src/physics/flightEngine';
import {getMasterProbeGeometry, masterProbeScad, MASTER_PROBE_VISUAL_MAP} from '../src/physics/masterProbeGeometry';
import {VIALS} from '../src/physics/masterPressureAssay';

test('Dec 10 drawing geometry matches twelve indexed R06 vial positions',()=>{
 const g=getMasterProbeGeometry(createDefaultScad('A'));
 assert.equal(g.length,298);assert.equal(g.count,12);assert.equal(g.pitchDeg,30);
 assert.equal(g.pitchRadius*2,45.8);assert.equal(g.vialID,9.5);assert.equal(g.vialOD,10.8);assert.equal(g.vialDepth,60.5);
 assert.equal(g.capacityCc.toFixed(3),'4.288');assert.equal(g.adjacentGap.toFixed(3),'1.054');
 assert.equal(g.vialCenters.length,12);assert.deepEqual(g.vialCenters.map(x=>x.label),VIALS);
 assert.equal(getMasterProbeGeometry({...createDefaultScad('A'),carouselIndex:11}).vialCenters[11].y,0);
 assert.equal(MASTER_PROBE_VISUAL_MAP.length,7);
});
test('static and state-driven OpenSCAD downloads emit the same current probe model',()=>{
 const state=createDefaultState('A'); const sim=runFreyaSimulation(state);
 const source=generateLiveScadSource(state,sim.scadDerived,'probe',sim);
 assert.equal(sim.scadDerived.assertions.find(a=>a.id==='SCAD-07')?.measuredText,'300.0 mm');
 assert.equal(fs.readFileSync('public/assets/master-pitch/freya-master-probe-concept.scad','utf-8'),masterProbeScad(createDefaultScad('A')));
 for(const s of [source, generateLiveScadSource(state,sim.scadDerived,'probe_mech',sim)]){
   assert.match(s,/vial_count=12/);
   assert.match(s,/stations\(index_position\)/);
   assert.match(s,/sonic_disc/);
   assert.match(s,/lifted_seal/);
   assert.doesNotMatch(s,/7.tube|loc_assay_ring|flexible gas/i);
 }
});

test('probe includes modeled service details and the active CAD exports omit the legacy cartridge',()=>{
 const source=masterProbeScad(createDefaultScad('A'));
 for(const m of ['shell_half','screw_head','ring_gear','drive_and_bearings','sample_tools','cable_run','avionics_and_chute']) {
   assert.ok(source.includes('module '+m+'('),m);
 }
 assert.match(source,/projection\(cut=true\)/);
 assert.match(source,/ring_gear\(76\)/);
 assert.match(source,/i=\[0:6\],j=\[0:1\]/);
 for(const path of ['src/components/ScadGeometrySection.tsx']){
   assert.doesNotMatch(fs.readFileSync(path,'utf-8'),/'loc_chip'|freya-loc-chip\.scad/);
 }
});
