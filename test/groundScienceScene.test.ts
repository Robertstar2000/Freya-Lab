import test from 'node:test';
import assert from 'node:assert/strict';
import { drawGroundScienceScene } from '../src/utils/groundScienceScene';
import { FILL_END, FILL_START, GROUND_SCIENCE_JUMPS } from '../src/physics/groundSciencePlayback';
import { VIAL_COUNT } from '../src/physics/masterPressureAssay';

function paint(progress: number) {
  const labels:string[]=[];
  const arcs:number[][]=[];
  const calls={
    fillText(text:string){labels.push(text);},
    arc(...points:number[]){arcs.push(points);},
    createLinearGradient(){return {addColorStop(){}}},
    measureText(s:string){return {width:s.length*8}},
  };
  const context=new Proxy(calls,{get:(target,key)=>target[key as keyof typeof calls]??(()=>{})}) as unknown as CanvasRenderingContext2D;
  drawGroundScienceScene(context,progress,1);
  return {labels,arcs};
}

test('shared mission/standalone canvas depicts fourteen double-wall wedge cells and the fixed center',()=>{
  const {labels,arcs}=paint(GROUND_SCIENCE_JUMPS.find(c=>c.id==='index')!.fraction);
  assert.deepEqual(labels.filter(l=>/^\d\d$/.test(l)),[...Array.from({length:VIAL_COUNT},(_,i)=>String(i+1).padStart(2,'0')),'00']);
  assert.equal(arcs.length,VIAL_COUNT*4+2);  // vessel and cavity each have inner and outer arcs
  assert.ok(labels.some(l=>l==='24° CW STEP · DOSING OFF'));
  assert.ok(labels.includes('AUGER'));
});

test('canvas and delivered film use a no-dose caption for either proposed control and go directly from seal to mixing with the preload',()=>{
  for(const station of [VIAL_COUNT-2,VIAL_COUNT-1]){
    const fill=paint(FILL_START+(station+.25)*(FILL_END-FILL_START)/VIAL_COUNT);
    assert.ok(fill.labels.includes('Bypass Mars regolith dose'));
    assert.ok(fill.labels.some(label=>label.startsWith(`VIAL ${station+1} OF ${VIAL_COUNT}`)));
  }
  const postSeal=paint(GROUND_SCIENCE_JUMPS.find(c=>c.id==='mix')!.fraction);
  assert.ok(postSeal.labels.includes('Vibration-mix each sealed vial'));
  assert.ok(postSeal.labels.includes('PREFLIGHT MEDIUM IN VIAL'));
  const logging=paint(GROUND_SCIENCE_JUMPS.find(c=>c.id==='pressure')!.fraction);
  assert.ok(logging.labels.includes('Log pressure and temperature'));
  assert.ok(logging.labels.some(t=>t.startsWith('Demo logged temperature:')));

});

test('canvas shows scraper vibration during the dose and motor-off settling before weighing',()=>{
 const at=(i:number,u:number)=>paint(FILL_START+(i+u)*(FILL_END-FILL_START)/VIAL_COUNT).labels;
 assert.ok(at(0,.25).includes('VIBRATOR PULSING'));
 assert.ok(at(0,.64).includes('VIBRATOR OFF · SETTLING'));
 assert.ok(!at(0,.84).includes('VIBRATOR PULSING'));
 assert.ok(!at(VIAL_COUNT-1,.25).includes('VIBRATOR PULSING'));
});
