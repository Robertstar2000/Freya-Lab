import test from 'node:test';
import assert from 'node:assert/strict';
import {VIALS,VIAL_COUNT,receivesMarsRegolith} from '../src/physics/masterPressureAssay';
import {DEMO_RELAY_WINDOWS} from '../src/physics/groundSciencePlayback';
import {advanceInteractivePrep,createInteractivePrep,DEMO_PRESSURE_HOURS,describeInteractiveRelay} from '../src/physics/interactivePressureSequence';

const next=(state= createInteractivePrep())=>advanceInteractivePrep(state,225,150,.1);

test('one vial is dosed and checked repeatedly before the carousel indexes',()=>{
 let state=next();
 assert.equal(state.stage,'auger');
 state=next(state); assert.equal(state.stage,'fill');
 state=next(state); assert.deepEqual([state.stage,state.vial,state.loadedMg,state.observedMg],['settle',0,100,null]);
 state=next(state); assert.equal(state.stage,'weigh');
 state=next(state); assert.deepEqual([state.stage,state.vial,state.loadedMg,state.observedMg],['fill',0,100,100]);
 state=next(state); assert.deepEqual([state.stage,state.vial,state.loadedMg],['settle',0,150]);
 state=next(state); assert.equal(state.stage,'weigh');
 state=next(state); assert.deepEqual([state.stage,state.vial,state.addedMassMg[0]],['index',0,150]);
 state=next(state); assert.deepEqual([state.stage,state.vial,state.loadedMg,state.observedMg],['fill',1,0,null]);
});
test('fourteen mass/tare checks precede brushing, sealing, medium release, mixing and pressure',()=>{
 let state=createInteractivePrep(), actions=0;
 while(state.stage!=='brush' && actions++<100) state=next(state);
 assert.equal(state.stage,'brush');
 assert.deepEqual(state.addedMassMg, VIALS.map((_,i)=>receivesMarsRegolith(i)?150:0));
 for(let j=0;j<VIAL_COUNT;j++){assert.equal(state.stage,'brush'); assert.equal(state.vial,j);state=next(state);}
 assert.equal(state.stage,'seal');state=next(state);
 assert.equal(state.stage,'medium');state=next(state);
 for(let j=0;j<VIAL_COUNT;j++){assert.equal(state.stage,'mix'); assert.equal(state.vial,j);state=next(state);}
 assert.equal(state.stage,'pressure');
 assert.equal(next(state),state);
});
test('demo relay sends once when each window opens, never while closed',()=>{
 assert.deepEqual(describeInteractiveRelay(0),{openWindow:-1,sentAtHours:[]});
 for(const [i,[begin,end]] of DEMO_RELAY_WINDOWS.entries()){
  const before=describeInteractiveRelay(begin*DEMO_PRESSURE_HOURS-.001);
  assert.equal(before.openWindow,-1);assert.equal(before.sentAtHours.length,i);
  const opened=describeInteractiveRelay(begin*DEMO_PRESSURE_HOURS);
  assert.equal(opened.openWindow,i);assert.equal(opened.sentAtHours.length,i+1);
  const after=describeInteractiveRelay(end*DEMO_PRESSURE_HOURS);
  assert.equal(after.openWindow,-1);assert.deepEqual(after.sentAtHours,opened.sentAtHours);
 }
});
