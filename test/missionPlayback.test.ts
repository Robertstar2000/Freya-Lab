import test from 'node:test';
import assert from 'node:assert/strict';
import {TIMELINE_PHASES} from '../src/physics/flightEngine';
import { LIVE_MISSION_PLAYBACK, VIDEO_MISSION_PLAYBACK, LIVE_MISSION_BASE_SECONDS,
  VIDEO_MISSION_BASE_SECONDS, SCIENCE_CHAPTER_BASE_SECONDS, initialMissionProgress, isPostPenetrationPhase, missionPhasePlaybackRate
} from '../src/physics/missionPlayback';
const science=TIMELINE_PHASES.find(p=>p.id==='science')!;
const {startNorm:a,endNorm:b}=science;
const near=(actual:number,expected:number)=>assert.ok(Math.abs(actual-expected)<1e-9,`${actual} ≈ ${expected}`);

test('at 1× science now takes 80 seconds, five times the previous 16 seconds',()=>{
  for(const rate of [.5,1,2,4]){
    near(missionPhasePlaybackRate('science',rate),rate*.1);
    near(missionPhasePlaybackRate('return',rate),rate*.2);
    for(const p of TIMELINE_PHASES.filter(phase=>!isPostPenetrationPhase(phase.id))) near(missionPhasePlaybackRate(p.id,rate),rate);
  }
  near(SCIENCE_CHAPTER_BASE_SECONDS,8);
  near(LIVE_MISSION_PLAYBACK.scienceSeconds,80);
  near(VIDEO_MISSION_PLAYBACK.scienceSeconds,80);
  near(LIVE_MISSION_PLAYBACK.advance(.2,.48),.21);
  near(LIVE_MISSION_PLAYBACK.advance(a,40),(a+b)/2);
  near(LIVE_MISSION_PLAYBACK.advance((b+1)/2,2.4),(b+1)/2+.01);
});

test('live frame steps cross both post-penetration boundaries and wrap without losing time',()=>{
  const live=LIVE_MISSION_PLAYBACK;
  const normal=LIVE_MISSION_BASE_SECONDS;
  const scienceFractionPerSecond=(b-a)/80;
  near(live.advance(a-.001,normal*.001+.2),a+.2*scienceFractionPerSecond);
  near(live.advance(b-.001,.001/scienceFractionPerSecond+normal*.005),b+.001);
  near(live.advance(1-.001,normal*.006),.001);
  near(live.advance(a,0),a);
});

test('MP4 holds every through-impact phase at its prior runtime',()=>{
  const video=VIDEO_MISSION_PLAYBACK;
  near(video.totalSeconds,a*VIDEO_MISSION_BASE_SECONDS+80+(1-b)*VIDEO_MISSION_BASE_SECONDS*5);
  near(video.playbackPosition(b)-video.playbackPosition(a),80);
  near(video.playbackPosition(1)-video.playbackPosition(b),(1-b)*VIDEO_MISSION_BASE_SECONDS*5);
  for(const p of TIMELINE_PHASES.filter(phase=>!isPostPenetrationPhase(phase.id))){
    near(video.playbackPosition(p.endNorm)-video.playbackPosition(p.startNorm),(p.endNorm-p.startNorm)*VIDEO_MISSION_BASE_SECONDS);
  }
  for (const t of [0,.14,a,(a+b)/2,b,.975,1]) near(video.timelinePosition(video.playbackPosition(t)),t);
  near(video.atVideoFraction(0),0);
  near(video.atVideoFraction(1),1);
  near(video.atVideoFraction(video.playbackPosition(a)/video.totalSeconds),a);
  near(video.atVideoFraction(video.playbackPosition(b)/video.totalSeconds),b);
});

test('post-penetration link opens at the first science frame; normal Mission Sim opens unchanged',()=>{
  near(initialMissionProgress('?view=mission-sim&phase=science'),a);
  near(initialMissionProgress('?view=mission-sim&phase=impact'),TIMELINE_PHASES.find(p=>p.id==='delivery')!.startNorm);
  near(initialMissionProgress('?view=mission-sim'),.02);
  near(initialMissionProgress('?view=science&phase=science'),.02);
});

test('standalone animation defaults to a true 5 percent and preserves the other choices',async()=>{
 const {parseProbeAnimationSpeed,probeAnimationDurationMs}=await import('../src/physics/missionPlayback');
 assert.equal(probeAnimationDurationMs(parseProbeAnimationSpeed('20')),40000);
 assert.equal(probeAnimationDurationMs(parseProbeAnimationSpeed('5')),160000);
 assert.equal(probeAnimationDurationMs(parseProbeAnimationSpeed('50')),16000);
 assert.equal(probeAnimationDurationMs(parseProbeAnimationSpeed(null)),160000);
 assert.equal(probeAnimationDurationMs(parseProbeAnimationSpeed('100')),8000);
 assert.equal(parseProbeAnimationSpeed('0'),5);
});

test('one MP4 frame plan traverses flight, impact, every science step, then relay in order',async()=>{
 const {MISSION_VIDEO_FRAME_COUNT,missionVideoProgress}=await import('../src/physics/missionPlayback');
 const {describeGroundScience,GROUND_SCIENCE_JUMPS}=await import('../src/physics/groundSciencePlayback');
 let last=0;
 const ids=new Set<string>(), cues=new Set<string>();
 for(let i=0;i<MISSION_VIDEO_FRAME_COUNT;i++){
   const t=missionVideoProgress(i);
   assert.ok(t>=last);
   last=t;
   const phase=TIMELINE_PHASES.find(p=>t>=p.startNorm&&t<p.endNorm)??TIMELINE_PHASES.at(-1)!;
   ids.add(phase.id);
   if(phase.id==='science')cues.add(describeGroundScience((t-a)/(b-a)).cue);
 }
 assert.equal(missionVideoProgress(0),0);
 assert.equal(last,1);
 assert.deepEqual([...ids],TIMELINE_PHASES.map(p=>p.id));
 assert.deepEqual([...cues].sort(),GROUND_SCIENCE_JUMPS.map(p=>p.id).sort());
});
