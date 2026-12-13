import { AUGER_LIFT_START, FILL_END, FILL_START, VIAL_FILL_FRACTION } from './groundSciencePlayback';
import { VIAL_COUNT } from './masterPressureAssay';
import { standaloneAssayJump, STANDALONE_RETAINED_FRACTION } from './probeImpactPlayback';

/** The way the old 5% setting was paced, before the selective slow-motion edit. */
export const PROBE_REFERENCE_MS = 160_000;
export const PROBE_NOMINAL_SETTING = 50;
export const PROBE_ANIMATION_SPEEDS = [10, 25, 50, 75, 109] as const;
export type ProbeAnimationSpeed = typeof PROBE_ANIMATION_SPEEDS[number];
export function parseProbeAnimationSpeed(value: string | null): ProbeAnimationSpeed {
  return PROBE_ANIMATION_SPEEDS.find(pct => String(pct) === value) ?? PROBE_NOMINAL_SETTING;
}

const vialPass=(FILL_END-FILL_START)/VIAL_COUNT;
const slowIntervals = [
  [AUGER_LIFT_START,FILL_START],
  ...Array.from({length:VIAL_COUNT},(_,i)=>[
    FILL_START+i*vialPass,FILL_START+(i+VIAL_FILL_FRACTION)*vialPass,
  ]),
].map(([a,b])=>({start:standaloneAssayJump(a),end:standaloneAssayJump(b)}));
const clamp=(u:number)=>Math.max(0,Math.min(1,u));
const timeScale = 1+slowIntervals.reduce((sum,w)=>sum+w.end-w.start,0);

/** Forward mapping: minutes/seconds are stretched only during lift and the fill cue at each slot. */
export function probePlaybackFraction(sourceFraction:number) {
  const source=clamp(sourceFraction);
  if(source===1)return 1;
  return (source+slowIntervals.reduce((sum,w)=>
    sum+Math.max(0,Math.min(w.end,source)-w.start),0))/timeScale;
}

/** Invert the mapping so existing cue boundaries, telemetry, and crossfades remain authoritative. */
export function probeSceneFraction(playbackFraction:number) {
  const wall=clamp(playbackFraction);
  if(wall===1)return 1;
  const scaledWall=wall*timeScale;
  let added=0;
  for(const {start,end} of slowIntervals){
    const enter=start+added, length=end-start;
    if(scaledWall<=enter)break;
    if(scaledWall<enter+2*length)return start+(scaledWall-enter)/2;
    added+=length;
  }
  return clamp(scaledWall-added);
}

export function probeAnimationDurationMs(speedPct:ProbeAnimationSpeed) {
  return PROBE_REFERENCE_MS*STANDALONE_RETAINED_FRACTION*timeScale*PROBE_NOMINAL_SETTING/speedPct;
}

export function shouldAutoplayProbe(query:string) {
  return new URLSearchParams(query).get('play')!=='0';
}

/** Stop on the last frame; never wrap. A deliberate replay resets the playhead. */
export function advanceProbePlayback(progress:number,elapsedMs:number,durationMs:number) {
  const next=clamp(progress+Math.max(0,elapsedMs)/durationMs);
  return {progress:next,finished:next===1};
}
