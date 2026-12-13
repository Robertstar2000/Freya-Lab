import test from 'node:test';
import assert from 'node:assert/strict';
import {DEMO_RELAY_WINDOWS,demoFillGuard,describeGroundScience,groundScienceCaption,AUGER_LIFT_START,CLOSE_START,FILL_START,FILL_END,GROUND_SCIENCE_RETAINED_FRACTION,GROUND_SCIENCE_JUMPS,MIX_START,MONITOR_START} from '../src/physics/groundSciencePlayback';
import { SOL_HOURS, VIAL_COUNT, receivesMarsRegolith } from '../src/physics/masterPressureAssay';

test('mission storyboard jumps show each illustrated step',()=>{
 for(const {id,fraction} of GROUND_SCIENCE_JUMPS) assert.equal(describeGroundScience(fraction).cue,id);
 assert.equal(describeGroundScience(0).cue,'lift');
 assert.equal(describeGroundScience(AUGER_LIFT_START).cue,'auger');
 assert.equal(describeGroundScience(FILL_END).cue,'brush');
 assert.equal(describeGroundScience(CLOSE_START).cue,'close');
 assert.equal(describeGroundScience(MIX_START-1e-6).cue,'close');
 assert.equal(describeGroundScience(MIX_START).cue,'mix');
 assert.ok(!GROUND_SCIENCE_JUMPS.some(step=>/release.*medium/i.test(step.id)));

});
test('all fourteen visit each handling stage and two controls bypass Mars dosing',()=>{
 for(let vial=0;vial<VIAL_COUNT;vial++){
   for(const [sub,cue] of [[.25,'fill'],[.84,'weigh']] as const){
     const f=describeGroundScience(FILL_START+(vial+sub)*(FILL_END-FILL_START)/VIAL_COUNT);
     assert.equal(f.cue,cue);assert.equal(f.vial,vial);
     assert.equal(f.fillGuard!==null,receivesMarsRegolith(vial));
     if(!receivesMarsRegolith(vial)) assert.match(groundScienceCaption(f)[0],/bypass|tare/i);
   }
   const f=describeGroundScience(MIX_START+(vial+.5)*(MONITOR_START-MIX_START)/VIAL_COUNT);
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
 const at=(i:number,u:number)=>describeGroundScience(FILL_START+(i+u)*(FILL_END-FILL_START)/VIAL_COUNT);
 for(let i=0;i<VIAL_COUNT-1;i++){
   assert.equal(at(i,.25).carouselIndex,i);
   assert.equal(at(i,.84).carouselIndex,i);
   const moving=at(i,.93);
   assert.equal(moving.cue,'index');
   if(receivesMarsRegolith(i)) assert.equal(moving.fillGuard?.doseInhibited,true);
   else assert.equal(moving.fillGuard,null);
   assert.ok(Math.abs(moving.carouselIndex-(i+.5))<1e-9);
   assert.equal(at(i+1,.25).carouselIndex,i+1);
 }
 assert.equal(at(VIAL_COUNT-1,.98).cue,'weigh'); // no fifteenth fill position
});

test('the scraper vibrator runs only at a parked sample station and stops before resonance',()=>{
 const at=(i:number,u:number)=>describeGroundScience(FILL_START+(i+u)*(FILL_END-FILL_START)/VIAL_COUNT);
 for(let i=0;i<VIAL_COUNT;i++){
   assert.equal(at(i,.25).scraperVibrating,receivesMarsRegolith(i));
   assert.equal(at(i,.64).scraperVibrating,false);
   assert.equal(at(i,.84).scraperVibrating,false);
   if(receivesMarsRegolith(i)) { assert.equal(at(i,.64).cue,'settle');assert.equal(at(i,.64).carouselIndex,i); }
 }
});

test('carousel only advances clockwise and aligns empty slot at common closure',()=>{
 let prev=0;
 for(let i=0;i<=10000;i++){
  const d=describeGroundScience(i/10000);
  assert.ok(d.carouselRotationDeg+1e-8>=prev);
  if(d.cue==='close'||d.cue==='mix')assert.equal(d.carouselRotationDeg%360,0);
  prev=d.carouselRotationDeg;
 }
 assert.equal(describeGroundScience(FILL_START).carouselRotationDeg,19);
});

test('the displayed auger advances down while the sign of the grain path is upward', async ()=>{
 const {augerCutawayMotion}=await import('../src/physics/groundSciencePlayback');
 assert.equal(augerCutawayMotion(0).depthMm,0);
 assert.equal(augerCutawayMotion(.72).depthMm,40);
 assert.equal(augerCutawayMotion(1).depthMm,40);
 for(let i=1;i<=100;i++){
  const before=augerCutawayMotion((i-1)/100),after=augerCutawayMotion(i/100);
  assert.ok(after.depthMm>=before.depthMm&&after.grainTravel>=before.grainTravel);
 }
});

test('dissolves are deterministic and do not change the assay cue or clock', async ()=>{
 const {groundScienceDissolve}=await import('../src/physics/groundSciencePlayback');
 const edge=FILL_START, atEdge=groundScienceDissolve(edge)!;
 assert.equal(atEdge.outgoing,1);
 assert.equal(describeGroundScience(atEdge.previous).cue,'auger');
 assert.equal(describeGroundScience(edge).cue,'fill');
 assert.ok(Math.abs(groundScienceDissolve(edge+.0025/GROUND_SCIENCE_RETAINED_FRACTION)!.outgoing-.5)<1e-7);
 assert.equal(groundScienceDissolve(edge+.006/GROUND_SCIENCE_RETAINED_FRACTION),null);
});
