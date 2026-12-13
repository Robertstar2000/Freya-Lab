import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {CurrentMissionBrief,CurrentMissionTrades} from '../src/components/CurrentMission';
import {FreyaProvider} from '../src/context/FreyaContext';
import {createDefaultState,runFreyaSimulation} from '../src/physics/flightEngine';

test('mission page shows the governing A/B manifests and motion/readout sequence, not archive links',()=>{
 const s=renderToStaticMarkup(React.createElement(CurrentMissionBrief));
 for(const expected of ['CONFIG A · 2029','CONFIG B · 2031','1 × Ø0.8 m','2 × Ø1.1 m','3 per capsule · 3 total','7 per capsule · 14 total','ten cold-gas thrusters','fourteen wedge vials in fifteen 24° slots']) assert.ok(s.includes(expected),expected);
 assert.ok(s.indexOf('Weigh by resonance')<s.indexOf('Index the next vial'));
 assert.ok(s.indexOf('Close &amp; reseal')<s.indexOf('Vibration-mix each sealed vial'));
 assert.doesNotMatch(s,/archive|historical|case studies|lab.on.chip|pathfinder/i);
});

test('trade page uses live model outputs as screening, not hardware or requirements closure',()=>{
 const s=renderToStaticMarkup(React.createElement(FreyaProvider,{children:React.createElement(CurrentMissionTrades)}));
 const model=runFreyaSimulation(createDefaultState('A'));
 assert.match(s,/Config A/);
 assert.ok(s.includes(model.deliveredDv.toFixed(1)+' m/s'));
 assert.ok(s.includes(model.entry!.extractionQPa.toFixed(0)+' Pa'));
 assert.ok(s.includes(model.linkEval.linkMarginDb.toFixed(1)+' dB'));
 assert.match(s,/Open trade and evidence/);
 assert.match(s,/positive model budget is not a service commitment/);
 assert.doesNotMatch(s,/archive|historical|lab.on.chip|pathfinder|scintillator/i);
});

test('each owner-specified roll command is an opposing thrust couple',async()=>{
 const {ATTITUDE_NOZZLE_COUNT, OFF_AXIS_NOZZLE_COUNT,ROLL_CASES}=await import('../src/physics/attitudeLayout');
 assert.equal(ATTITUDE_NOZZLE_COUNT,OFF_AXIS_NOZZLE_COUNT+4);
 for(const c of ROLL_CASES){
  assert.equal(c.firings.reduce((f,n)=>f+n.thrustX,0),0);
  assert.equal(Math.sign(c.firings.reduce((m,n)=>m-n.stationY*n.thrustX,0)),c.momentSign);
 }
});
