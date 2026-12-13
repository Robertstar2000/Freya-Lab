export const PROBE_CUTAWAY_DIR='/assets/probe-cutaways/';
const f=(n:number)=>`lid-${n}` as const;
export const AUGER_CUTAWAY_FRAMES=['auger-spin-0','auger-spin-1','auger-spin-2','auger-spin-3'] as const;
export const FEED_ROTOR_FRAMES=['feed-rotor-0','feed-rotor-1','feed-rotor-2','feed-rotor-3'] as const;
export const PROBE_CUTAWAY_KEYS=['probe',f(0),f(1),f(2),f(3),f(4),'feed','feed-base',...FEED_ROTOR_FRAMES,'park','piezo','auger-section',...AUGER_CUTAWAY_FRAMES] as const;
export type CutawayKey=typeof PROBE_CUTAWAY_KEYS[number];
export const probeCutawayUrl=(name:CutawayKey|'auger-preview')=>PROBE_CUTAWAY_DIR+name+'.webp';

export function selectProbeCutaway(cue:string,motion=0):CutawayKey {
  const step=(t:number)=>f(Math.round(4*Math.max(0,Math.min(1,t))));
  switch(cue){
    case 'impact': return 'probe';
    case 'lift': return step(motion);
    case 'close': return step(1-motion);
    case 'seal': return 'lid-0';
    case 'index': case 'brush': return 'park';
    case 'weigh': case 'mix': case 'medium': case 'pressure': case 'relay': return 'piezo';
    case 'auger': return 'auger-section';
    case 'fill': case 'settle': return 'feed';
    default: return 'probe';
  }
}

export function probeCutawayStillUrl(cue:string,motion=0){
  return probeCutawayUrl(cue==='auger'?'auger-preview':selectProbeCutaway(cue,motion));
}
type Landmarks=Record<string,readonly [number,number]>;
const images=new Map<CutawayKey,HTMLImageElement>();
let positions:Partial<Record<CutawayKey,Landmarks>>={};
let preload:Promise<boolean>|undefined;
/** No network work during canvas drawing. Preload before the first video capture frame. */
export function preloadProbeCutaways():Promise<boolean>{
  if(typeof Image==='undefined') return Promise.resolve(false);
  return preload??=(async()=>{
    const manifest=fetch(PROBE_CUTAWAY_DIR+'manifest.json?layers=collection-shield').then(r=>r.ok?r.json():null)
      .then(m=>{positions=m?.frames??{};}).catch(()=>{});
    const files=PROBE_CUTAWAY_KEYS.map(name=>new Promise<void>(resolve=>{
      const image=new Image();
      image.onload=()=>{images.set(name,image);resolve();};image.onerror=()=>resolve();
      image.src=probeCutawayUrl(name);
    }));
    await Promise.all([manifest,...files]);
    return images.size===PROBE_CUTAWAY_KEYS.length;
  })();
}
export function getProbeCutaway(name:CutawayKey){
  const image=images.get(name);
  return image?{image, points:positions[name]??{}}:undefined;
}
