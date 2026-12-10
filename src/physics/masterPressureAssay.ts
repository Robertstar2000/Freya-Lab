export const VIALS = ['D-glucose','L-glucose','D-ribose','L-ribose','D-glyceraldehyde','L-glyceraldehyde','D-lactate','L-lactate','D-alanine','L-alanine','Formate','Null control'];
export const ASSAY_STEPS = [
 ['Penetrate & acquire','The penetrator has reached the sample depth; begin post-impact operations.'],
 ['Lift top & unseal','Lift the common top to open the twelve individually sealed sterile vials.'],
 ['Raise regolith','The auger runs through the center of the carousel and raises regolith to the top.'],
 ['Slide regolith into one vial','The stationary scraper strips regolith off the auger. It slides straight into the vial parked beneath it.'],
 ['Weigh by resonance','The vial piezo measures the mass shift relative to the preloaded medium. Stop dosing at the calibrated mass limit to keep headspace.'],
 ['Index the next vial','Only then turn the carousel 30 degrees to the next vial beneath the fixed scraper. Repeat fill and resonance for all twelve.'],
 ['Index & brush clean','Rotate all rims past the stationary brush to clean the seals.'],
 ['Close & reseal','Lower the top so each vial seals independently.'],
 ['Sonically mix one vial','After sealing, switch the same piezo to sonic drive and mix the regolith and medium in each vial in turn.'],
 ['Monitor vial pressure','Use separate MEMS sensors to record vial pressure and temperature and buffer the summaries.'],
 ['Relay pressure summary to Earth','Send buffered pressure summaries when an orbiter-to-Earth relay window opens.']
] as const;
export const SONIC_STAGES = ['ready', 'mixed', 'weighed', 'pressure'] as const;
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
 return VIALS.map((_,i)=>i===11 ? 0 : mode==='none' ? 0 : i===10 || mode==='abiotic' ? rate : (i%2===0)===(mode==='D') ? rate : rate*(1-asymmetry));
}
