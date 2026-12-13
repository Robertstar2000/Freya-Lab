import test from 'node:test';
import assert from 'node:assert/strict';
import {PROBE_REFERENCE_MS, PROBE_ANIMATION_SPEEDS, parseProbeAnimationSpeed, probeAnimationDurationMs,
  probePlaybackFraction, probeSceneFraction, advanceProbePlayback, shouldAutoplayProbe} from '../src/physics/probePresentationTiming';
import {AUGER_LIFT_START,FILL_START,FILL_END,VIAL_FILL_FRACTION,GROUND_SCIENCE_JUMPS,describeGroundScience} from '../src/physics/groundSciencePlayback';
import {STANDALONE_IMPACT_END,STANDALONE_RETAINED_FRACTION,standaloneAssayJump,standaloneAssayProgress} from '../src/physics/probeImpactPlayback';
import {VIAL_COUNT,receivesMarsRegolith} from '../src/physics/masterPressureAssay';

const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<.00001,`${a} != ${b}`);
const viewMs=(scene:number)=>probePlaybackFraction(scene)*probeAnimationDurationMs(50);
const span=(start:number,end:number,stretch=1)=>near(viewMs(end)-viewMs(start),PROBE_REFERENCE_MS*STANDALONE_RETAINED_FRACTION*(end-start)*stretch);

test('displayed nominal 50% inherits the former 5% pace outside the selective slowdown',()=>{
  assert.deepEqual(PROBE_ANIMATION_SPEEDS,[10,25,50,75,109]);
  for(const rate of PROBE_ANIMATION_SPEEDS) {
    assert.equal(parseProbeAnimationSpeed(String(rate)),rate);
    near(probeAnimationDurationMs(rate)/probeAnimationDurationMs(50),50/rate);
  }
  assert.equal(parseProbeAnimationSpeed(null),50);
  assert.equal(parseProbeAnimationSpeed('5'),50);
  near(probeAnimationDurationMs(50),191840.64);
  span(0,STANDALONE_IMPACT_END);
  near(viewMs(STANDALONE_IMPACT_END),22400);
  span(STANDALONE_IMPACT_END,standaloneAssayJump(AUGER_LIFT_START));
  span(standaloneAssayJump(AUGER_LIFT_START),standaloneAssayJump(FILL_START),2);
  span(standaloneAssayJump(FILL_END),1);
});

test('all fourteen fill cues run at half pace without retiming settle/weigh/index or dosing the controls',()=>{
  const step=(FILL_END-FILL_START)/VIAL_COUNT;
  for(let i=0;i<VIAL_COUNT;i++){
    const start=FILL_START+i*step, stop=start+step;
    const done=start+step*VIAL_FILL_FRACTION;
    span(standaloneAssayJump(start),standaloneAssayJump(done),2);
    span(standaloneAssayJump(done),standaloneAssayJump(stop));
    const mid=standaloneAssayJump((start+done)/2);
    const scene=describeGroundScience(standaloneAssayProgress(probeSceneFraction(probePlaybackFraction(mid))));
    assert.equal(scene.cue,'fill');
    assert.equal(scene.vial,i);
    assert.equal(scene.scraperVibrating,receivesMarsRegolith(i));
  }
});

test('retimed chapter jumps remain exact and the playhead stops rather than wrapping',()=>{
  for(let i=0;i<=200;i++)near(probeSceneFraction(probePlaybackFraction(i/200)),i/200);
  for(const jump of GROUND_SCIENCE_JUMPS) {
    const wall=probePlaybackFraction(standaloneAssayJump(jump.fraction));
    assert.equal(describeGroundScience(standaloneAssayProgress(probeSceneFraction(wall))).cue,jump.id);
  }
  const duration=probeAnimationDurationMs(50);
  assert.equal(shouldAutoplayProbe('?view=science'),true);
  assert.equal(shouldAutoplayProbe('?view=science&play=0'),false);
  assert.deepEqual(advanceProbePlayback(.99,duration*.025,duration),{progress:1,finished:true});
  assert.deepEqual(advanceProbePlayback(1,duration,duration),{progress:1,finished:true});
  assert.deepEqual(advanceProbePlayback(0,duration*.25,duration),{progress:.25,finished:false});
});
