// Owner-specified nominal axial feed. These are output-shaft turns,
// not motor microsteps, soil depth, or the helix lead of the conveying flights.
export const AUGER_TRAVEL_MM = 40;
export const AUGER_TURNS_PER_MM = 8;
export const AUGER_FEED_MM_PER_REV = 1 / AUGER_TURNS_PER_MM;
export const AUGER_FULL_STROKE_TURNS = AUGER_TRAVEL_MM * AUGER_TURNS_PER_MM;

// The modeled OpenSCAD helix advances in positive azimuth as Z rises.
// At a fixed azimuth its flight rises when the shaft angle decreases (CW from +Z).
export const AUGER_LIFT_TURN_SIGN = -1 as const;
export function augerLiftFrame(turns:number,count=4){
  const frame = AUGER_LIFT_TURN_SIGN * turns * count;
  const wrap=(n:number)=>((n%count)+count)%count;
  const steps = Math.ceil(frame);
  return {current:wrap(steps),next:wrap(steps-1),blend:steps-frame};
}
