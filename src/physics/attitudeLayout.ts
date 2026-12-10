// Roll stations viewed along +Z, with +X right and +Y up. Direction is thrust
// on the spacecraft, opposite exhaust direction. This specifies pair topology,
// not dimensions, valve timing, plume clearance or demonstrated control authority.
export const ATTITUDE_NOZZLE_COUNT = 10;
export const OFF_AXIS_NOZZLE_COUNT = 6;
export const ROLL_CASES = [
  {name:'Clockwise', momentSign:-1, firings:[{stationY:1, thrustX:1},{stationY:-1, thrustX:-1}]},
  {name:'Counterclockwise', momentSign:1, firings:[{stationY:1, thrustX:-1},{stationY:-1, thrustX:1}]},
] as const;
