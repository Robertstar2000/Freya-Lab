export const STANDALONE_IMPACT_END = 0.14;

/** The standalone animation includes an impact illustration before its existing assay sequence. */
export function standaloneImpactFrame(progress:number,maxDepthMm:number) {
  const u=Math.min(1,Math.max(0,progress/STANDALONE_IMPACT_END));
  if(u<0.28) return {depthMm:-34*(1-u/.28),settled:false};
  const phase=Math.min(1,(u-.28)/.46);
  return {depthMm:maxDepthMm*(1-(1-phase)**2),settled:u>=.74};
}
export const standaloneAssayProgress=(progress:number)=>
  Math.min(1,Math.max(0,(progress-STANDALONE_IMPACT_END)/(1-STANDALONE_IMPACT_END)));
export const standaloneAssayJump=(fraction:number)=>STANDALONE_IMPACT_END+(1-STANDALONE_IMPACT_END)*fraction;
