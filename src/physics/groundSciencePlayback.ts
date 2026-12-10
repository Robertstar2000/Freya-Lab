import { SOL_HOURS, VIALS } from './masterPressureAssay';

export const GROUND_SCIENCE_CUES = {
  lift: ['Lift top & unseal', 'Raise the common top to open the independently sealed sterile vials.'],
  auger: ['Raise regolith', 'The centerline auger carries subsurface regolith up to the scraper.'],
  fill: ['Slide regolith into one vial', 'The fixed scraper at the top strips regolith from the centerline auger. It slides straight into the one open vial parked beneath the scraper.'],
  weigh: ['Weigh by resonance', 'Read the vial’s piezoelectric resonance. Inhibit further dosing at the calibrated mass limit; preserve headspace.'],
  index: ['Index the next vial', 'With dosing stopped, the carousel alone turns 30° to position the next open vial under the fixed scraper. The auger stays on the centerline.'],
  brush: ['Index & brush clean', 'Rotate the carousel beneath the stationary brush to clean the sealing rims.'],
  close: ['Close & reseal', 'Lower the top. Each vial seals independently with its own pressure sensor.'],
  mix: ['Sonically mix one vial', 'Switch the same piezoelectric transducer to sonic drive. Mix regolith and medium one vial at a time.'],
  pressure: ['Monitor vial pressure', 'The separate MEMS sensors track pressure and temperature. Queue summaries while the Earth relay is closed.'],
  relay: ['Relay pressure summary to Earth', 'Send the latest buffered pressure summaries when a Mars orbiter-to-Earth relay window opens. Continue monitoring.'],
} as const;
export type GroundScienceCue = keyof typeof GROUND_SCIENCE_CUES;
export const FILL_START = .18, FILL_END = .51, MIX_START = .67, MONITOR_START = .82;
export const GROUND_SCIENCE_JUMPS: ReadonlyArray<{id: GroundScienceCue; fraction: number}> = [
  { id:'lift', fraction:.04 }, {id:'auger',fraction:.133},
  {id:'fill',fraction:FILL_START+.32*(FILL_END-FILL_START)/VIALS.length},
  {id:'weigh',fraction:FILL_START+.83*(FILL_END-FILL_START)/VIALS.length},
  {id:'index',fraction:FILL_START+.93*(FILL_END-FILL_START)/VIALS.length},
  {id:'brush',fraction:.553}, {id:'close',fraction:.629}, {id:'mix',fraction:.697},
  {id:'pressure',fraction:.831}, {id:'relay',fraction:.864},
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
  const monitor=clamp((p-MONITOR_START)/(1-MONITOR_START));
  const elapsedSec=p<MONITOR_START ? DEMO_HANDLING_SEC*p/MONITOR_START :
    DEMO_HANDLING_SEC+monitor*(SOL_HOURS*3600-DEMO_HANDLING_SEC);
  const relayWindow=DEMO_RELAY_WINDOWS.findIndex(([a,b])=>monitor>=a&&monitor<b);
  const sent=DEMO_RELAY_WINDOWS.filter(([a])=>monitor>=a).length;
  if (p<.09) {cue='lift'; motion=p/.09;}
  else if (p<FILL_START) {cue='auger'; motion=(p-.09)/(FILL_START-.09);}
  else if (p<FILL_END) {
    const dose=(p-FILL_START)/(FILL_END-FILL_START)*VIALS.length;
    vial=Math.min(VIALS.length-1,Math.floor(dose));const pass=dose-vial;
    fillGuard=demoFillGuard(pass);
    const canIndex=vial<VIALS.length-1;
    const indexStart=.86;
    carouselIndex=vial;
    if (pass<.58) {cue='fill'; motion=pass/.58;}
    else if (pass<indexStart||!canIndex) {cue='weigh'; motion=(pass-.58)/((canIndex?indexStart:1)-.58);}
    else {cue='index'; motion=(pass-indexStart)/(1-indexStart);carouselIndex+=motion;}
  } else if (p<.60) {cue='brush'; motion=(p-FILL_END)/(.60-FILL_END);carouselIndex=11+12*motion;vial=((Math.floor(carouselIndex)%12)+12)%12;}
  else if (p<MIX_START) {cue='close'; motion=(p-.60)/(MIX_START-.60);carouselIndex=11;}
  else if (p<MONITOR_START) {
    cue='mix';const index=(p-MIX_START)/(MONITOR_START-MIX_START)*VIALS.length;
    vial=Math.min(VIALS.length-1,Math.floor(index));motion=index-vial;carouselIndex=11;
  } else if (relayWindow>=0) {
    cue='relay';const [a,b]=DEMO_RELAY_WINDOWS[relayWindow];motion=(monitor-a)/(b-a);
  } else {cue='pressure'; motion=monitor;}
  return {cue,motion:clamp(motion),vial,monitor,elapsedSec,relayWindow,sent,fillGuard,carouselIndex};
}
