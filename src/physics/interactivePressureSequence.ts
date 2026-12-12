import { DEMO_HANDLING_SEC, DEMO_RELAY_WINDOWS } from './groundSciencePlayback';
import { illustrativeResonance, receivesMarsRegolith, SOL_HOURS, VIALS } from './masterPressureAssay';

export const DEMO_PRESSURE_HOURS = SOL_HOURS - DEMO_HANDLING_SEC / 3600;
export const DEMO_DOSE_INCREMENT_MG = 100;
export type PrepStage = 'lift' | 'auger' | 'fill' | 'settle' | 'weigh' | 'index' | 'brush' | 'seal' | 'medium' | 'mix' | 'pressure';
export interface InteractivePrepState {
  stage: PrepStage;
  vial: number;
  loadedMg: number;
  observedMg: number | null;
  addedMassMg: Array<number | null>;
}
export const createInteractivePrep = (): InteractivePrepState =>
  ({stage:'lift',vial:0,loadedMg:0,observedMg:null,addedMassMg:VIALS.map(()=>null)});

export function advanceInteractivePrep(state: InteractivePrepState, targetMg: number, cutoffMg: number, sensitivity: number): InteractivePrepState {
  const safeTarget=receivesMarsRegolith(state.vial)?Math.max(0,Math.min(targetMg,cutoffMg)):0;
  switch(state.stage) {
    case 'lift': return {...state,stage:'auger'};
    case 'auger': return {...state,stage:'fill'};
    case 'fill': {
      const loadedMg=Math.min(state.loadedMg+DEMO_DOSE_INCREMENT_MG,safeTarget);
      return {...state,stage:loadedMg>state.loadedMg?'settle':'weigh',loadedMg};
    }
    case 'settle': return {...state,stage:'weigh'};
    case 'weigh': {
      const estimate=illustrativeResonance('weighed',state.loadedMg,sensitivity);
      if(!estimate) return state;
      // Floating precision must not stall at an exactly reached demo setpoint.
      if(estimate.estimatedMassMg+1e-9<safeTarget) return {...state,stage:'fill',observedMg:estimate.estimatedMassMg};
      const addedMassMg=state.addedMassMg.map((mass,i)=>i===state.vial ? estimate.estimatedMassMg : mass);
      return {...state,stage:state.vial===VIALS.length-1?'brush':'index',observedMg:estimate.estimatedMassMg,addedMassMg,vial:state.vial===VIALS.length-1?0:state.vial};
    }
    case 'index': return {...state,stage:'fill',vial:state.vial+1,loadedMg:0,observedMg:null};
    case 'brush': return state.vial===VIALS.length-1?{...state,stage:'seal',vial:0}:{...state,vial:state.vial+1};
    case 'seal': return {...state,stage:'medium',vial:0};
    case 'medium': return {...state,stage:'mix',vial:0};
    case 'mix': return state.vial===VIALS.length-1?{...state,stage:'pressure'}:{...state,vial:state.vial+1};
    case 'pressure': return state;
  }
}

export function describeInteractiveRelay(hours: number) {
  const h=Math.max(0,Math.min(DEMO_PRESSURE_HOURS,hours));
  const openWindow=DEMO_RELAY_WINDOWS.findIndex(([begin,end])=>h>=begin*DEMO_PRESSURE_HOURS&&h<end*DEMO_PRESSURE_HOURS);
  // Emit one representative summary when a simulated contact starts.
  const sentAtHours=DEMO_RELAY_WINDOWS.map(([begin])=>begin*DEMO_PRESSURE_HOURS).filter(start=>h>=start);
  return {openWindow,sentAtHours};
}
