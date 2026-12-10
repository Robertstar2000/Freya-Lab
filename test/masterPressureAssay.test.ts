import test from 'node:test';
import assert from 'node:assert/strict';
import {VIALS,ASSAY_STEPS,pressurePa,illustrativeRates,SOL_HOURS,advanceSonicStage,illustrativeResonance} from '../src/physics/masterPressureAssay';
test('master pitch has twelve unique vials and five D/L pairs',()=>{
 assert.equal(new Set(VIALS).size,12); assert.equal(VIALS[10],'Formate');assert.equal(VIALS[11],'Null control');
 for(let i=0;i<10;i+=2)assert.equal(VIALS[i].slice(2),VIALS[i+1].slice(2));
 assert.equal(ASSAY_STEPS.length,11);
});
test('pressure model checks zero, scaling, leak and chirality',()=>{
 assert.equal(pressurePa(0,5,273,2),0);
 assert.equal(pressurePa(3,2,273,2),2*pressurePa(3,1,273,2));
 assert.ok(pressurePa(SOL_HOURS,2,273,2,.1)<pressurePa(SOL_HOURS,2,273,2));
 assert.equal(illustrativeRates('abiotic',2,.6)[0],illustrativeRates('abiotic',2,.6)[1]);
 assert.ok(illustrativeRates('D',2,.6)[0]>illustrativeRates('D',2,.6)[1]);
 assert.ok(illustrativeRates('L',2,.6)[0]<illustrativeRates('L',2,.6)[1]);
});

test('current operations weigh during fill and mix only after resealing',()=>{
 const names=ASSAY_STEPS.map(([name])=>name);
 assert.deepEqual(names.slice(3,10),['Slide regolith into one vial','Weigh by resonance','Index the next vial','Index & brush clean','Close & reseal','Sonically mix one vial','Monitor vial pressure']);
});

test('illustrative resonance conversion checks calibration and reports tared mass',()=>{
 assert.equal(illustrativeResonance('ready',50),null);
 const mixed=advanceSonicStage('ready');
 assert.equal(mixed,'mixed');
 assert.equal(illustrativeResonance(mixed,50),null);
 const weighed=advanceSonicStage(mixed);
 assert.equal(weighed,'weighed');
 assert.deepEqual(illustrativeResonance(weighed,50),{shiftHz:-25,estimatedMassMg:50});
 assert.deepEqual(illustrativeResonance(weighed,200,.1),{shiftHz:-20,estimatedMassMg:200});
 assert.equal(illustrativeResonance(weighed,200,0),null);
 const pressure=advanceSonicStage(weighed);
 assert.equal(pressure,'pressure');
 assert.equal(advanceSonicStage(pressure),'pressure');
});
