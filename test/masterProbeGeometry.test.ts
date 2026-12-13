import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createDefaultScad, generateLiveScadSource} from '../src/physics/scadModel';
import {createDefaultState,runFreyaSimulation} from '../src/physics/flightEngine';
import {getMasterProbeGeometry, masterProbeScad, MASTER_PROBE_VISUAL_MAP} from '../src/physics/masterProbeGeometry';
import {VIALS} from '../src/physics/masterPressureAssay';

test('December 12 design matches fourteen indexed wedge vials',()=>{
 const g=getMasterProbeGeometry(createDefaultScad('A'));
 assert.equal(g.length,298);assert.equal(g.count,14);assert.equal(g.pitchDeg,360/15);
 assert.equal(g.rotorOD,44);assert.equal(g.rotorBore,20);assert.equal(g.shellWall,10);assert.equal(g.vialDepth,98);
 assert.equal(g.driveBottom,68);assert.equal(g.driveTop,90);assert.equal(g.vialTop,202);
 assert.equal(g.vialWall,0.4);assert.equal(g.sleeveOD,18);assert.equal(g.sleeveID,12);
 assert.equal(g.capacityCc.toFixed(3),'4.559');assert.equal(g.adjacentGap,1);
 assert.ok(g.capacityCc-g.allocationCc>=g.headspaceCc);
 assert.equal(g.vialCenters.length,14);assert.deepEqual(g.vialCenters.map(x=>x.label),VIALS);
 assert.ok(Math.abs(getMasterProbeGeometry({...createDefaultScad('A'),carouselIndex:13}).vialCenters[13].y-16*Math.sin(5*Math.PI/180))<1e-12);
 assert.equal(MASTER_PROBE_VISUAL_MAP.length,8);
 assert.equal(g.crownRecessDepthMm,17);assert.equal(g.crownBayDiameterMm,88);
 assert.equal(g.scraperSlopeDeg,45);assert.equal((g.scraperOutletMm-g.scraperInletMm).toFixed(1),'14.3');
});
test('static and state-driven OpenSCAD downloads emit the same current probe model',()=>{
 const state=createDefaultState('A'); const sim=runFreyaSimulation(state);
 const source=generateLiveScadSource(state,sim.scadDerived,'probe',sim);
 assert.equal(sim.scadDerived.assertions.find(a=>a.id==='SCAD-07')?.measuredText,'300.0 mm');
 assert.equal(fs.readFileSync('public/assets/master-pitch/freya-master-probe-concept.scad','utf-8'),masterProbeScad(createDefaultScad('A')));
 for(const s of [source, generateLiveScadSource(state,sim.scadDerived,'probe_mech',sim)]){
   assert.match(s,/vial_count=14/);
   assert.match(s,/occupied_stations\(index_position,rotor_offset\)/);
   assert.match(s,/bottom_piezo/);
   assert.match(s,/lifted_seal/);
   assert.match(s,/wedge\(vial_ri\+vial_wall,vial_ro-vial_wall,air_gap\/2\+vial_wall\)/);
   assert.match(s,/air_gap=1/);
   assert.doesNotMatch(s,/7.tube|loc_assay_ring|flexible gas/i);
 }
});

test('probe includes modeled service details and the active CAD exports omit the legacy cartridge',()=>{
 const source=masterProbeScad(createDefaultScad('A'));
 for(const m of ['shell_half','screw_head','axial_bores','auger_motor_mount','mini_stepper','drive_and_bearings','load_sleeve','upper_load_bridge','lid_pod','scraper_erm','sample_tools','cable_run','avionics_and_chute']) {
   assert.ok(source.includes('module '+m+'('),m);
 }
 for(const view of ['open_lid','vial_detail','assembled','crown','crown_empty','breakaway']) assert.match(source,new RegExp('view=="'+view+'"'));
 assert.match(source,/projection\(cut=true\)/);
 assert.match(source,/module piano_wire_coil/);
 assert.match(source,/module carrier_breakaway/);
 assert.doesNotMatch(source,/module wire_reel/);
 assert.doesNotMatch(source,/module ring_gear|pinion/);
 assert.match(source,/axial_bores\(4,27\.5,3\.2/);
 assert.match(source,/axial_bores\(4,11\.75,2\.2/);
 assert.match(source,/for\(s=\[-1,1\], zz=\[3,26\]\)/);
 assert.match(source,/i=\[0:6\],j=\[0:1\]/);
 for(const path of ['src/components/ScadGeometrySection.tsx']){
   assert.doesNotMatch(fs.readFileSync(path,'utf-8'),/'loc_chip'|freya-loc-chip\.scad/);
 }
});
