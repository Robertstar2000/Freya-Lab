// Process synthetic status only. This does not set physical test limits.
export const cases={
 normal:{name:'All synthetic bookkeeping checks available'},
 sterile:{name:'Independent sterile control unavailable',missing:'sterile'},
 blank:{name:'Native blank unavailable',missing:'blank'},
 identity:{name:'Cell/sample identity unavailable',missing:'identity'},
 sensor:{name:'One channel has invalid instrument status',missing:'sensor'},
 dropout:{name:'Probe record unavailable',missing:'probe'}
};
export function assessPair(pair,key='normal',elapsed=100){
 const {missing}=cases[key]??cases.normal;
 if (elapsed<=0) return {usable:false,reason:'Monitoring window absent'};
 if (missing==='sterile') return {usable:false,reason:'Independent sterile control unavailable'};
 if (missing==='blank') return {usable:false,reason:'Native blank unavailable'};
 if (missing==='identity') return {usable:false,reason:'Traceable cell/sample identity unavailable'};
 if (missing==='probe') return {usable:false,reason:'Selected probe record unavailable'};
 if (missing==='sensor' && pair===1) return {usable:false,reason:'Required channel status invalid'};
 return {usable:true,reason:'Synthetic bookkeeping available; no physical verdict'};
}
