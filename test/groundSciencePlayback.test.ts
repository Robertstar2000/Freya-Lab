import test from 'node:test';
import assert from 'node:assert/strict';
import {DEMO_RELAY_WINDOWS,demoFillGuard,describeGroundScience,FILL_START,FILL_END,GROUND_SCIENCE_JUMPS,MIX_START,MONITOR_START} from '../src/physics/groundSciencePlayback';
import { SOL_HOURS } from '../src/physics/masterPressureAssay';

test('mission storyboard jumps show each illustrated step',()=>{
 for(const {id,fraction} of GROUND_SCIENCE_JUMPS) assert.equal(describeGroundScience(fraction).cue,id);
 assert.equal(describeGroundScience(0).cue,'lift');
 assert.equal(describeGroundScience(.15).cue,'auger');
 assert.equal(describeGroundScience(.54).cue,'brush');
 assert.equal(describeGroundScience(.63).cue,'close');
});
test('all twelve fill and weigh individually, then mix individually only after closure',()=>{
 for(let vial=0;vial<12;vial++){
   for(const [sub,cue] of [[.25,'fill'],[.84,'weigh']] as const){
     const f=describeGroundScience(FILL_START+(vial+sub)*(FILL_END-FILL_START)/12);
     assert.equal(f.cue,cue);assert.equal(f.vial,vial);
   }
   const f=describeGroundScience(MIX_START+(vial+.5)*(MONITOR_START-MIX_START)/12);
   assert.equal(f.cue,'mix');assert.equal(f.vial,vial);
 }
});
test('pressure continues and one summary is counted per illustrative open relay window',()=>{
 const at=(f:number)=>describeGroundScience(MONITOR_START+f*(1-MONITOR_START));
 assert.equal(at(0).sent,0);
 for(const [idx,[open,close]] of DEMO_RELAY_WINDOWS.entries()){
   assert.equal(at(open-.01).cue,'pressure');
   assert.equal(at(open-.01).sent,idx);
   assert.equal(at((open+close)/2).cue,'relay');
   assert.equal(at((open+close)/2).relayWindow,idx);
   assert.equal(at(close+.01).cue,'pressure');
   assert.equal(at(close+.01).sent,idx+1);
 }
 assert.equal(at(1).elapsedSec,SOL_HOURS*3600);
});

test('example fill guard inhibits dosing at its tared mass threshold and does not overrun it',()=>{
 assert.deepEqual(demoFillGuard(0),{netMassFraction:0,doseInhibited:false});
 assert.equal(demoFillGuard(.77).doseInhibited,false);
 assert.deepEqual(demoFillGuard(.78),{netMassFraction:1,doseInhibited:true});
 assert.deepEqual(demoFillGuard(.99),demoFillGuard(.78));
 assert.equal(describeGroundScience(GROUND_SCIENCE_JUMPS.find(s=>s.id==='weigh')!.fraction).fillGuard?.doseInhibited,true);
});

test('the carousel stays parked until mass cutoff, then moves exactly one station',()=>{
 const at=(i:number,u:number)=>describeGroundScience(FILL_START+(i+u)*(FILL_END-FILL_START)/12);
 for(let i=0;i<11;i++){
   assert.equal(at(i,.25).carouselIndex,i);
   assert.equal(at(i,.84).carouselIndex,i);
   const moving=at(i,.93);
   assert.equal(moving.cue,'index');
   assert.equal(moving.fillGuard?.doseInhibited,true);
   assert.ok(Math.abs(moving.carouselIndex-(i+.5))<1e-9);
   assert.equal(at(i+1,.25).carouselIndex,i+1);
 }
 assert.equal(at(11,.98).cue,'weigh'); // no thirteenth fill position
});
