// Owner-specified nominal axial feed. These are output-shaft turns,
// not motor microsteps, soil depth, or the helix lead of the conveying flights.
export const AUGER_TRAVEL_MM = 40;
export const AUGER_TURNS_PER_MM = 8;
export const AUGER_FEED_MM_PER_REV = 1 / AUGER_TURNS_PER_MM;
export const AUGER_FULL_STROKE_TURNS = AUGER_TRAVEL_MM * AUGER_TURNS_PER_MM;
