import { receivesMarsRegolith, SOL_HOURS, VIALS, VIAL_STEP_DEG, DOSE_UPSTREAM_DEG } from './masterPressureAssay';

export const GROUND_SCIENCE_CUES = {
  lift: ['Lift top & unseal', 'Lift the common lid to open the sterile vials for filling. Each vial already holds its assigned preflight medium or control charge.'],
  auger: ['Lower the auger and lift regolith', 'The cutaway shows the flights carrying grains up the fixed tube to the scraper. The auger advances up to 40 mm below the nose.'],
  fill: ['Vibrate the scraper during dosing', 'Grains rise past the inlet, shake loose onto the shield, and slide down the 45° chute into one parked vial.'],
  settle: ['Stop motor and settle', 'Switch off the scraper vibrator and hold the rotor still. Wait for vibration to settle before using the bottom piezo.'],
  weigh: ['Weigh by resonance', 'Read the bottom piezo against the preloaded-vial tare. Stop dosing at the calibrated mass limit; preserve headspace.'],
  index: ['Index the next vial', `With dosing stopped, the carousel alone turns ${VIAL_STEP_DEG.toFixed(0)}° clockwise to position the next open vial under the fixed scraper.`],
  brush: ['Wipe the seal rims', 'Keep the lid up and motor off. Make a final clockwise pass past the fixed wiper; the two no-regolith controls need independent protection.'],
  close: ['Close & reseal', 'Park empty slot 00 in the lid relief and lower the common cover once. All 14 vials close together on independent seals.'],
  mix: ['Vibration-mix each sealed vial', 'Vibrate one sealed vial at a time with its bottom piezo to mix the regolith with the medium already inside.'],
  pressure: ['Log pressure and temperature', 'Record each vial’s pressure and temperature with timestamps. Store the data while the relay is closed.'],
  relay: ['Relay results toward Earth', 'Upload buffered readings when a probe-to-orbiter link is available. The orbiter forwards to Earth when it can.'],
} as const;
export type GroundScienceCue = keyof typeof GROUND_SCIENCE_CUES;
// Excise the former .65–.70 release clip without changing the duration of
// any remaining cue. Convert the earlier storyboard fractions at this boundary.
export const GROUND_SCIENCE_RETAINED_FRACTION = .95;
const edit = (prior:number) => (prior >= .70 ? prior-.05 : prior)/GROUND_SCIENCE_RETAINED_FRACTION;
export const AUGER_LIFT_START = edit(.09), CLOSE_START = edit(.60);
export const VIAL_FILL_FRACTION = .58;
export const FILL_START = edit(.18), FILL_END = edit(.51), MIX_START = edit(.70), MONITOR_START = edit(.82);
export const GROUND_SCIENCE_JUMPS: ReadonlyArray<{id: GroundScienceCue; fraction: number}> = [
  {id:'lift',fraction:edit(.04)}, {id:'auger',fraction:edit(.133)},
  {id:'fill',fraction:FILL_START+.32*(FILL_END-FILL_START)/VIALS.length},
  {id:'settle',fraction:FILL_START+.64*(FILL_END-FILL_START)/VIALS.length},
  {id:'weigh',fraction:FILL_START+.83*(FILL_END-FILL_START)/VIALS.length},
  {id:'index',fraction:FILL_START+.93*(FILL_END-FILL_START)/VIALS.length},
  {id:'brush',fraction:edit(.553)}, {id:'close',fraction:edit(.629)}, {id:'mix',fraction:edit(.727)},
  {id:'pressure',fraction:edit(.831)}, {id:'relay',fraction:edit(.864)},
];

// A demonstration of the relay rule, not a Mars orbiter or DSN prediction.
export const DEMO_RELAY_WINDOWS = [[.21,.31],[.49,.59],[.76,.86]] as const;
export const DEMO_HANDLING_SEC = 600;
const clamp = (p:number) => Math.min(1,Math.max(0,p));

/** Normalized mass limit demonstration. A real cutoff needs vial tare and a calibrated
 * mass-to-headspace margin for the regolith and medium; do not infer a flight dose. */
export function demoFillGuard(pass: number) {
  const u=clamp(pass);
  const netMassFraction=clamp(u/.78);
  return {netMassFraction,doseInhibited:netMassFraction>=1};
}

export function describeGroundScience(progress: number) {
  const p=clamp(progress);
  let cue: GroundScienceCue, motion=0, vial: number|null=null;
  let fillGuard: ReturnType<typeof demoFillGuard>|null=null;
  let carouselIndex = 0;
  const firstStop=VIAL_STEP_DEG-DOSE_UPSTREAM_DEG;
  const lastStop=firstStop+(VIALS.length-1)*VIAL_STEP_DEG;
  let carouselRotationDeg=720;
  let scraperVibrating=false;
  const monitor=clamp((p-MONITOR_START)/(1-MONITOR_START));
  const elapsedSec=p<MONITOR_START ? DEMO_HANDLING_SEC*p/MONITOR_START :
    DEMO_HANDLING_SEC+monitor*(SOL_HOURS*3600-DEMO_HANDLING_SEC);
  const relayWindow=DEMO_RELAY_WINDOWS.findIndex(([a,b])=>monitor>=a&&monitor<b);
  const sent=DEMO_RELAY_WINDOWS.filter(([a])=>monitor>=a).length;
  if (p<AUGER_LIFT_START) {cue='lift'; motion=p/AUGER_LIFT_START;carouselRotationDeg=0;}
  else if (p<FILL_START) {cue='auger'; motion=(p-AUGER_LIFT_START)/(FILL_START-AUGER_LIFT_START);carouselRotationDeg=firstStop*motion;}
  else if (p<FILL_END) {
    const dose=(p-FILL_START)/(FILL_END-FILL_START)*VIALS.length;
    vial=Math.min(VIALS.length-1,Math.floor(dose));const pass=dose-vial;
    const receivesSample=receivesMarsRegolith(vial);
    fillGuard=receivesSample?demoFillGuard(pass*.78/VIAL_FILL_FRACTION):null;
    const canIndex=vial<VIALS.length-1;
    const indexStart=.86;
    carouselIndex=vial;carouselRotationDeg=firstStop+VIAL_STEP_DEG*vial;
    if (pass<VIAL_FILL_FRACTION) {cue='fill'; motion=pass/VIAL_FILL_FRACTION; scraperVibrating=receivesSample;}
    else if (receivesSample && pass<.70) {cue='settle';motion=(pass-VIAL_FILL_FRACTION)/(.70-VIAL_FILL_FRACTION);}
    else if (pass<indexStart||!canIndex) {cue='weigh'; const start=receivesSample ? .70 : VIAL_FILL_FRACTION;motion=(pass-start)/((canIndex?indexStart:1)-start);}
    else {cue='index'; motion=(pass-indexStart)/(1-indexStart);carouselIndex+=motion;carouselRotationDeg+=VIAL_STEP_DEG*motion;}
  } else if (p<CLOSE_START) {cue='brush'; motion=(p-FILL_END)/(CLOSE_START-FILL_END);carouselIndex=VIALS.length-1+VIALS.length*motion;vial=Math.floor(carouselIndex)%VIALS.length;carouselRotationDeg=motion<.12 ? lastStop+(360-lastStop)*motion/.12 : 360+360*(motion-.12)/.88;}
  else if (p<MIX_START) {cue='close'; motion=(p-CLOSE_START)/(MIX_START-CLOSE_START);carouselIndex=VIALS.length-1;}
  else if (p<MONITOR_START) {
    cue='mix';const index=(p-MIX_START)/(MONITOR_START-MIX_START)*VIALS.length;
    vial=Math.min(VIALS.length-1,Math.floor(index));motion=index-vial;carouselIndex=VIALS.length-1;
  } else if (relayWindow>=0) {
    cue='relay';const [a,b]=DEMO_RELAY_WINDOWS[relayWindow];motion=(monitor-a)/(b-a);
  } else {cue='pressure'; motion=monitor;}
  return {cue,motion:clamp(motion),vial,monitor,elapsedSec,relayWindow,sent,fillGuard,carouselIndex,carouselRotationDeg,scraperVibrating};
}

/** Context-sensitive labels ensure a control is never animated as taking a Mars dose. */
export function groundScienceCaption({cue,vial}: ReturnType<typeof describeGroundScience>): readonly [string,string] {
  if (vial!==null && !receivesMarsRegolith(vial)) {
    if (cue==='fill') return ['Bypass Mars regolith dose', `The ${VIALS[vial].toLowerCase()} follows a no-dose and tare sequence; physical exclusion of stray grains remains a separate requirement.`];
    if (cue==='weigh') return ['Check the control tare', 'Read the bottom piezo against the precharged or blank reference before advancing. No Mars regolith is added.'];
  }
  return GROUND_SCIENCE_CUES[cue];
}

/** Presentation kinematics only: the rotating auger translates down, not the probe sleeve. */
export function augerCutawayMotion(motion:number, strokeMm=40) {
  const u=clamp(motion);
  const feed=clamp(u/.72);
  const travel=feed*feed*(3-2*feed);
  return {depthMm:strokeMm*travel, depthFraction:travel,
    visibleTurn:(u*4.5)%1, grainTravel:clamp((u-.10)/.88)};
}

const vialPass=(FILL_END-FILL_START)/VIALS.length;
const stageDissolves:Array<{at:number;length:number}>=[
  {at:AUGER_LIFT_START,length:edit(.012)},{at:FILL_START,length:edit(.005)},{at:FILL_END,length:edit(.012)},
  {at:CLOSE_START,length:edit(.012)},{at:MIX_START,length:edit(.010)},{at:MONITOR_START,length:edit(.010)}
];
VIALS.forEach((_,i)=>{
  const start=FILL_START+i*vialPass, sample=receivesMarsRegolith(i);
  if(i>0) stageDissolves.push({at:start,length:vialPass*.13});
  stageDissolves.push({at:start+vialPass*(sample ? .70 : VIAL_FILL_FRACTION),length:vialPass*.08});
  if(i+1<VIALS.length) stageDissolves.push({at:start+vialPass*.86,length:vialPass*.06});
});
for(const [a,b] of DEMO_RELAY_WINDOWS) for(const u of [a,b])
  stageDissolves.push({at:MONITOR_START+(1-MONITOR_START)*u,length:edit(.005)});
stageDissolves.sort((a,b)=>b.at-a.at);
export function groundScienceDissolve(progress:number) {
  for(const {at,length} of stageDissolves) {
    if(progress>=at&&progress<at+length){
      const u=(progress-at)/length;
      return {previous:at-1e-6,outgoing:1-u*u*(3-2*u)};
    }
  }
  return null;
}
