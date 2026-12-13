export const VIALS = ['D-glucose','L-glucose','D-ribose','L-ribose','D-glyceraldehyde','L-glyceraldehyde','D-lactate','L-lactate','D-alanine','L-alanine','Formate','Null control','Abiotic comparison','Procedural blank'] as const;
export const VIAL_COUNT = VIALS.length;
export const CAROUSEL_SLOT_COUNT = 15;
export const VIAL_STEP_DEG = 360 / CAROUSEL_SLOT_COUNT;
export const DOSE_UPSTREAM_DEG = 5;
export const WIPER_TRAIL_DEG = 7;
export const VIAL_WORKING_CC = 4.0;
export const TARGET_HEADSPACE_CC = 0.4;
export const VIAL_WALL_GAP_MM = 1;
// Both proposed controls traverse the handling sequence without receiving Mars regolith.
export const receivesMarsRegolith = (vial: number) => VIALS[vial] !== undefined
  && VIALS[vial] !== 'Abiotic comparison' && VIALS[vial] !== 'Procedural blank';
export const ASSAY_STEPS = [
 ['Penetrate & acquire','Begin the illustrated post-impact sequence only if the probe survives and can access suitable regolith.'],
 ['Lift top & unseal','Lift the common top to open the fourteen individually sealed sterile vials.'],
 ['Raise regolith','The auger runs through the center of the carousel and raises regolith to the top.'],
 ['Vibrate the scraper during dosing','Above the inlet, the auger sheds grains onto the fixed collection shield. The underside eccentric-weight motor pulses to help guide them down the 45° chute into one parked vial. The two added controls bypass Mars regolith dosing.'],
 ['Stop motor and settle','Switch the scraper motor off and hold the carousel still before reading the piezo.'],
 ['Weigh by resonance','The bottom piezo measures dry regolith against the locked dry tare. Stop dosing at the calibrated mass limit; check the two undosed controls against their own tared state.'],
 ['Index the next vial',`Only then turn the carousel ${VIAL_STEP_DEG.toFixed(0)}° clockwise to the next vial beneath the fixed scraper. Check all fourteen stations.`],
 ['Wipe the seal rims','The fixed blade follows the scraper during clockwise indexing. After the last dose or tare check, with the lid up and vibrator off, make a final clockwise wiping pass. Protect the two no-regolith controls; protection hardware is not yet validated.'],
 ['Close & reseal','Park empty slot 00 in the lid relief and lower the common cover once, closing all 14 vials together with independent seals and pressure sensors.'],
 ['Release isolated medium','Meter the assigned medium into sealed vials after impact. The fluid routing and volume control are not yet validated.'],
 ['Sonically mix one vial','After sealing, switch the same piezo to sonic drive and mix the regolith and medium in each vial in turn.'],
 ['Monitor vial pressure','Use separate MEMS sensors to record vial pressure and temperature and buffer the summaries.'],
 ['Relay pressure summary to Earth','Send buffered pressure summaries when an orbiter-to-Earth relay window opens.']
] as const;
export const SONIC_STAGES = ['ready', 'weighed', 'mixed', 'pressure'] as const;
export type SonicStage = typeof SONIC_STAGES[number];
export function advanceSonicStage(stage: SonicStage): SonicStage {
 const next = Math.min(SONIC_STAGES.indexOf(stage) + 1, SONIC_STAGES.length - 1);
 return SONIC_STAGES[next];
}
// A synthetic linear teaching example only. Actual sensitivity and baseline must
// be calibrated for the same vial, fill medium, mounting and temperature.
export const DEMO_RESONANCE_SENSITIVITY_HZ_PER_MG = 0.5;
export function illustrativeResonance(stage: SonicStage, addedMassMg: number, sensitivityHzPerMg = DEMO_RESONANCE_SENSITIVITY_HZ_PER_MG) {
 if ((stage !== 'weighed' && stage !== 'pressure') || !Number.isFinite(addedMassMg) || !Number.isFinite(sensitivityHzPerMg) || sensitivityHzPerMg <= 0) return null;
 const shiftHz = -Math.max(0, addedMassMg) * sensitivityHzPerMg;
 return {shiftHz, estimatedMassMg: -shiftHz / sensitivityHzPerMg};
}
export const SOL_HOURS = 24.6597;
// Illustrative net gas production model, not flight data or a validated biological signature.
export function pressurePa(hours:number, rateNmolPerHour:number, temperatureK:number, headspaceCc:number, leakPerHour=0) {
 const t=Math.max(0,hours);
 const n=rateNmolPerHour*1e-9*(leakPerHour>0 ? -Math.expm1(-leakPerHour*t)/leakPerHour : t);
 return n*8.314462618*temperatureK/(Math.max(.01,headspaceCc)*1e-6);
}
export function illustrativeRates(mode:'none'|'abiotic'|'D'|'L', rate:number, asymmetry:number) {
 // Illustration only: null and procedural blank are flat; the abiotic comparison
 // gets a non-chiral background response independent of the synthetic D/L preference.
 return VIALS.map((name,i)=>mode==='none' || name==='Null control' || name==='Procedural blank' ? 0
  : name==='Abiotic comparison' ? .35*rate
  : name==='Formate' || mode==='abiotic' ? rate
  : (i%2===0)===(mode==='D') ? rate : rate*(1-asymmetry));
}
