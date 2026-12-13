import test from 'node:test';
import assert from 'node:assert/strict';
import {VIALS,CAROUSEL_SLOT_COUNT,VIAL_STEP_DEG,receivesMarsRegolith,ASSAY_STEPS,pressurePa,illustrativeRates,SOL_HOURS,advanceSonicStage,illustrativeResonance} from '../src/physics/masterPressureAssay';
test('current baseline has fourteen unique vials and five D/L pairs',()=>{
 assert.equal(new Set(VIALS).size,14); assert.equal(VIALS[10],'Formate');assert.equal(VIALS[11],'Null control');
 for(let i=0;i<10;i+=2)assert.equal(VIALS[i].slice(2),VIALS[i+1].slice(2));
 assert.deepEqual(VIALS.slice(-2),['Abiotic comparison','Procedural blank']);
 assert.deepEqual(VIALS.map((_,i)=>receivesMarsRegolith(i)),[...Array(12).fill(true),false,false]);
 assert.ok(Math.abs(VIAL_STEP_DEG*CAROUSEL_SLOT_COUNT-360)<1e-9);
 assert.equal(ASSAY_STEPS.length,13);
});
test('pressure model checks zero, scaling, leak and chirality',()=>{
 assert.equal(pressurePa(0,5,273,2),0);
 assert.equal(pressurePa(3,2,273,2),2*pressurePa(3,1,273,2));
 assert.ok(pressurePa(SOL_HOURS,2,273,2,.1)<pressurePa(SOL_HOURS,2,273,2));
 assert.equal(illustrativeRates('abiotic',2,.6)[0],illustrativeRates('abiotic',2,.6)[1]);
 assert.ok(illustrativeRates('D',2,.6)[0]>illustrativeRates('D',2,.6)[1]);
 assert.ok(illustrativeRates('L',2,.6)[0]<illustrativeRates('L',2,.6)[1]);
 assert.deepEqual(illustrativeRates('D',2,.6).slice(-4),[2,0,.7,0]);
 assert.deepEqual(illustrativeRates('L',2,.1).slice(-4),[2,0,.7,0]);
 assert.ok(illustrativeRates('none',2,.6).every(rate=>rate===0));
});

test('current operations weigh during fill and mix only after resealing',()=>{
 const names=ASSAY_STEPS.map(([name])=>name);
 assert.deepEqual(names.slice(3,12),['Vibrate the scraper during dosing','Stop motor and settle','Weigh by resonance','Index the next vial','Wipe the seal rims','Close & reseal','Release isolated medium','Sonically mix one vial','Monitor vial pressure']);
});

test('illustrative resonance conversion checks calibration and reports tared mass',()=>{
 assert.equal(illustrativeResonance('ready',50),null);
 const weighed=advanceSonicStage('ready');
 assert.equal(weighed,'weighed');
 assert.deepEqual(illustrativeResonance(weighed,50),{shiftHz:-25,estimatedMassMg:50});
 assert.deepEqual(illustrativeResonance(weighed,200,.1),{shiftHz:-20,estimatedMassMg:200});
 assert.equal(illustrativeResonance(weighed,200,0),null);
 const mixed=advanceSonicStage(weighed);
 assert.equal(mixed,'mixed');
 assert.equal(illustrativeResonance(mixed,50),null);
 const pressure=advanceSonicStage(mixed);
 assert.equal(pressure,'pressure');
 assert.equal(advanceSonicStage(pressure),'pressure');
});
