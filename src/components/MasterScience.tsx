import { PROBE_ANIMATION_SPEEDS, parseProbeAnimationSpeed, probeAnimationDurationMs, probePlaybackFraction, probeSceneFraction, advanceProbePlayback, shouldAutoplayProbe } from '../physics/probePresentationTiming';
import { advanceInteractivePrep, createInteractivePrep, DEMO_PRESSURE_HOURS, describeInteractiveRelay } from '../physics/interactivePressureSequence';
import React,{useEffect,useRef,useState} from 'react';
import {VIALS,VIAL_COUNT,VIAL_STEP_DEG,VIAL_WORKING_CC,VIAL_WALL_GAP_MM,TARGET_HEADSPACE_CC,receivesMarsRegolith,pressurePa,illustrativeRates,illustrativeResonance} from '../physics/masterPressureAssay';
import {describeGroundScience,groundScienceCaption,GROUND_SCIENCE_CUES,GROUND_SCIENCE_JUMPS} from '../physics/groundSciencePlayback';
import {preloadProbeCutaways, probeCutawayStillUrl} from '../utils/probeCutawayAssets';
import {drawGroundScienceScene, overlayProbeFrame} from '../utils/groundScienceScene';
import {drawStandaloneProbeImpact} from '../utils/probePenetrationScene';
import {STANDALONE_IMPACT_END,standaloneImpactFrame,standaloneAssayProgress,standaloneAssayJump} from '../physics/probeImpactPlayback';
import {useFreya} from '../context/FreyaContext';

const panel='bg-white border border-slate-200 rounded-xl p-5';
const colors=['#0ea5e9','#f97316','#0ea5e9','#f97316','#0ea5e9','#f97316','#0ea5e9','#f97316','#0ea5e9','#f97316','#a855f7','#64748b','#0f766e','#94a3b8'];
const PROBE_ANIMATION_CHAPTERS=[
 {id:'impact',title:'Probe penetration',fraction:STANDALONE_IMPACT_END*.48},
 ...GROUND_SCIENCE_JUMPS.map(({id,fraction})=>({id,title:GROUND_SCIENCE_CUES[id][0],fraction:standaloneAssayJump(fraction)})),
];
export function MasterProbeAnimation(){
 const {state,sim}=useFreya();
 const impactDepthMm=(sim.penetration[1]?.ponceletDepthM??0)*1000;
 const [progress,setProgress]=useState(0);
 const [speed,setSpeed]=useState(()=>parseProbeAnimationSpeed(new URLSearchParams(window.location.search).get('speed')));
 const [playing,setPlaying]=useState(()=>shouldAutoplayProbe(window.location.search));
 const durationMs=probeAnimationDurationMs(speed);
 const canvasRef=useRef<HTMLCanvasElement|null>(null);
 const [cutawaysReady,setCutawaysReady]=useState(false);
 useEffect(()=>{let active=true;void preloadProbeCutaways().then(()=>{if(active)setCutawaysReady(true);});return()=>{active=false;};},[]);
 const clock=useRef(0);
 const sceneProgress=probeSceneFraction(progress);
 const showingImpact=sceneProgress<STANDALONE_IMPACT_END;
 const assayProgress=standaloneAssayProgress(sceneProgress);
 const assayFrame=describeGroundScience(assayProgress), {cue}=assayFrame;
 const chapter=showingImpact?'impact':cue;
 const [title,detail]=showingImpact
  ? ['Probe penetration','The tapered nose and three fixed harpoon fins enter first. The wider top hat steps down to the narrower barrel.']
  : groundScienceCaption(assayFrame);
 const stepIndex=PROBE_ANIMATION_CHAPTERS.findIndex(step=>step.id===chapter);
 const jump=(fraction:number)=>{setPlaying(false);clock.current=fraction;setProgress(fraction)};
 const jumpChapter=(sourceFraction:number)=>jump(probePlaybackFraction(sourceFraction));
 const togglePlayback=()=>{
   if(playing){setPlaying(false);return;}
   if(clock.current>=1){clock.current=0;setProgress(0);}
   setPlaying(true);
 };
 const runSeconds=Math.round(durationMs/1000);
 const runtime=`${Math.floor(runSeconds/60)}:${String(runSeconds%60).padStart(2,'0')}`;
 useEffect(()=>{
   if(!playing||!cutawaysReady)return;
   let handle=0,prev:number|undefined;
   const tick=(now:number)=>{
     const next=advanceProbePlayback(clock.current,prev===undefined?0:Math.min(100,now-prev),durationMs);
     clock.current=next.progress;prev=now;setProgress(next.progress);
     if(next.finished)setPlaying(false);else handle=requestAnimationFrame(tick);
   };
   handle=requestAnimationFrame(tick);
   return()=>cancelAnimationFrame(handle);
 },[playing,durationMs,cutawaysReady]);
 useEffect(()=>{
   const canvas=canvasRef.current;const context=canvas?.getContext('2d');
   if(canvas&&context){
     context.setTransform(canvas.width/960,0,0,canvas.height/520,0,0);
     if(showingImpact){
       const impact=standaloneImpactFrame(sceneProgress,impactDepthMm);
       drawStandaloneProbeImpact(context,state.scad,impact.depthMm,impactDepthMm,impact.settled);
     }else {
       drawGroundScienceScene(context,assayProgress,1);
       // Dissolve from the final seated impact frame without retiming the assay.
       const u=Math.min(1,assayProgress/.018);
       if(u<1)overlayProbeFrame(context,1-u*u*(3-2*u),out=>
          drawStandaloneProbeImpact(out,state.scad,impactDepthMm,impactDepthMm,true));
     }
   }
 },[sceneProgress,showingImpact,assayProgress,impactDepthMm,state.scad,cutawaysReady]);
 return <div className="space-y-4">
  <header className={panel}><div className="text-xs font-bold text-sky-700">PENETRATION & GROUND OPERATIONS · {VIAL_COUNT}-VIAL BASELINE</div>
   <h2 className="text-2xl font-bold">FREYA probe operations animation</h2>
   <p>See the probe enter the regolith, then watch the auger descend and lift grains inside the fixed tube, shown in cutaway, to the scraper inlet. Watch them fall onto the sloped collection shield and shake down the 45° chute into one vial. The live carousel map tracks which vial is at the fixed scraper.</p>
  </header>
  <div className="overflow-hidden rounded-xl bg-slate-950"><canvas className="block h-auto w-full aspect-[960/520]" ref={canvasRef} width={1920} height={1040}
      role="img" aria-label={`Probe operations: ${title}`} /></div>
  <section className={panel} aria-label="Probe animation controls">
   <div className="mb-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
    <p className="text-sm"><strong>{title}:</strong> {detail}</p>
    <a className="text-sm font-medium text-sky-800 underline" href={probeCutawayStillUrl(chapter,assayFrame.motion)}
      target="_blank" rel="noreferrer">Open cutaway full size</a>
   </div>
   <div className="flex flex-wrap items-center gap-2">
    <button className="rounded bg-sky-700 px-4 py-2 text-white" onClick={togglePlayback}>{playing?'Pause animation':progress>=1?'Replay animation':'Play animation'}</button>
    <button className="rounded border px-4 py-2" onClick={()=>jump(0)}>Reset animation</button>
    <label className="flex items-center gap-2 text-sm">Playback speed
     <select className="rounded border border-slate-400 bg-white px-3 py-2" value={speed} onChange={event=>setSpeed(parseProbeAnimationSpeed(event.target.value))}>
      {PROBE_ANIMATION_SPEEDS.map(rate=><option key={rate} value={rate}>{rate}%</option>)}
     </select>
    </label>
    <span className="text-sm text-slate-600">{runtime} at {speed}%</span>
    <button className="rounded border px-4 py-2 disabled:opacity-50" disabled={stepIndex===PROBE_ANIMATION_CHAPTERS.length-1} onClick={()=>jumpChapter(PROBE_ANIMATION_CHAPTERS[stepIndex+1].fraction)}>Next chapter</button>
   </div>
   <p className="mt-2 text-sm text-slate-600" role="status">{progress>=1?'Playback complete. Select Replay animation to watch it again.':'Plays once. Only the auger lift and vial filling run at half pace.'}</p>
   <input aria-label="Probe animation timeline" type="range" min="0" max="1" step=".001" value={progress} onChange={e=>jump(+e.target.value)} className="my-3 w-full"/>
   <div className="flex flex-wrap gap-2">{PROBE_ANIMATION_CHAPTERS.map(({id,title:stepTitle,fraction},i)=><button type="button" key={id} aria-pressed={id===chapter}
      onClick={()=>jumpChapter(fraction)} className={`rounded px-2.5 py-1.5 text-sm ${id===chapter?'bg-sky-700 text-white':'bg-slate-100 text-slate-900'}`}>{i+1}. {stepTitle}</button>)}</div>
  </section>
 </div>;
}
export function MasterPressureSimulation(){
 const [mode,setMode]=useState<'none'|'abiotic'|'D'|'L'>('D'),[rate,setRate]=useState(2),[temp,setTemp]=useState(273),[volume,setVolume]=useState(TARGET_HEADSPACE_CC),[asym,setAsym]=useState(65),[hours,setHours]=useState(0),[leak,setLeak]=useState(0),[playing,setPlaying]=useState(false),[probe,setProbe]=useState(1);
 const [prep,setPrep]=useState(createInteractivePrep),[autoPrep,setAutoPrep]=useState(false);
 const [sampleMass,setSampleMass]=useState(200),[cutoff,setCutoff]=useState(200),[massSensitivity,setMassSensitivity]=useState(.1),[frequencyNoise,setFrequencyNoise]=useState(.25);
 const pressureEnabled=prep.stage==='pressure';
 const isFilling=['fill','settle','weigh','index'].includes(prep.stage), stepVial=VIALS[prep.vial];
 const acceptsMarsSample=receivesMarsRegolith(prep.vial);
 const hasDose=acceptsMarsSample&&prep.loadedMg<Math.min(sampleMass,cutoff);
 const resonance=prep.observedMg===null?null:illustrativeResonance('weighed',prep.observedMg,massSensitivity);
 const advance=()=>setPrep(s=>advanceInteractivePrep(s,sampleMass,cutoff,massSensitivity));
 useEffect(()=>{
  if(!autoPrep||pressureEnabled) return;
  const timer=window.setInterval(()=>setPrep(s=>advanceInteractivePrep(s,sampleMass,cutoff,massSensitivity)),230);
  return ()=>window.clearInterval(timer);
 },[autoPrep,pressureEnabled,sampleMass,cutoff,massSensitivity]);
 useEffect(()=>{
  if(!playing||!pressureEnabled)return;
  const timer=window.setInterval(()=>setHours(h=>Math.min(DEMO_PRESSURE_HOURS,h+.25)),120);
  return ()=>window.clearInterval(timer);
 },[playing,pressureEnabled]);
 useEffect(()=>{if(hours>=DEMO_PRESSURE_HOURS)setPlaying(false)},[hours]);
 const resetSequence=()=>{setPlaying(false);setAutoPrep(false);setHours(0);setPrep(createInteractivePrep())};
 const statusText:Record<typeof prep.stage,[string,string,string]>={
  lift:['Lift the top and unseal','The common top lifts off the individual sterile vial rims.','Lift top and unseal'],
  auger:['Raise regolith through the center','The center auger rotates inside a fixed load-bearing sleeve and raises regolith to the fixed scraper at the top. The stationary collection shield catches the loosened grains and guides them down the 45° chute into the vial.','Deliver regolith to scraper'],
  fill:['Position one vial under the fixed scraper',!acceptsMarsSample?'This provisional control receives no Mars regolith. Check its precharged or blank state against its own tare.':hasDose?'Pulse the scraper motor to assist a demonstration dose into the parked vial. Flow achieved in hardware is not assumed.':'No additional dose is allowed at the demo target or mass cutoff. A resonance readout is still needed. ',hasDose?'Pulse motor and dose vial':'Proceed to resonance check'],
  settle:['Stop motor and settle','The scraper motor is off. Hold the rotor still and let residual vibration settle before reading resonance. The demo wait is not a flight timing requirement.','Confirm settled'],
  weigh:['Check mass by resonance','Read the bottom piezo against the dry tare. For a dosed vial, repeat below the demonstration setpoint and stop before indexing; for an undosed control, check its own tare.','Measure mass by resonance'],
  index:['Index to the next vial',`The completed vial stays on the carousel. Rotate ${VIAL_STEP_DEG.toFixed(0)}° clockwise to align the next vial beneath the fixed scraper.`,'Index carousel'],
  brush:['Wipe all sealing rims',`Keep the cover raised and motor off. After all ${VIAL_COUNT} mass or tare checks, complete the final clockwise pass under the fixed wiper. No-regolith controls need separate protection.`,'Wipe current rim'],
  seal:['Close and reseal',`With the final pass complete and empty slot 00 parked, lower the cover once. All ${VIAL_COUNT} vials close together with independent seals and lid pressure sensors.`,'Close and seal vials'],
  medium:['Release isolated medium','Meter the assigned medium after resealing. Fluid routing and delivered volume are conceptual.','Release medium'],
  mix:['Sonically mix each sealed vial','Drive the same piezo used for the mass check to mix regolith with the sample medium. Mix one vial at a time.','Mix current vial'],
  pressure:['Monitor pressure and queue summaries','Separate MEMS pressure sensors supply the time series. The demo sends a representative summary only at the opening of a scheduled window.','Preparation complete'],
 };
 const [stageTitle,stageDetail,buttonText]=statusText[prep.stage];
 const rates=illustrativeRates(mode,rate,asym/100), at=(h:number)=>rates.map(r=>pressurePa(h,r,temp,volume,leak));
 const values=at(hours), max=Math.max(1,...at(DEMO_PRESSURE_HOURS));
 const relay=describeInteractiveRelay(hours);
 const slider=(label:string,value:number,min:number,max:number,step:number,set:(x:number)=>void,unit:string)=><label className="block text-sm my-3">{label}: <b>{value} {unit}</b><input className="block w-full" type="range" min={min} max={max} step={step} value={value} onChange={e=>set(+e.target.value)}/></label>;
 const action='bg-sky-700 text-white px-3 py-2 rounded disabled:opacity-50';
 return <div className="space-y-4">
  <section className={panel}>
   <div className="text-xs font-bold text-sky-700">FREYA LAB • UPDATED SCIENCE WORKFLOW</div>
   <h2 className="text-2xl font-bold">{VIAL_COUNT}-vial MEMS pressure simulation</h2>
   <p>Five D/L compound pairs, formate, a null control, and two provisional stations: abiotic comparison and procedural blank. The one-ring geometry has {VIAL_WORKING_CC.toFixed(1)} cc working volume per vial, a {VIAL_WALL_GAP_MM} mm gap, and a {TARGET_HEADSPACE_CC.toFixed(1)} cc target headspace. Demo treatments, pressure response, and calibration are illustrative, not Mars data.</p>
   <label className="block text-sm mt-3">Probe <select className="border rounded p-2 ml-2" value={probe} onChange={e=>{setProbe(+e.target.value);resetSequence()}}>{[1,2,3].map(n=><option key={n}>{n}</option>)}</select></label>
  </section>
  <section className={panel} aria-label="Sample preparation and measurement sequence">
   <h3 className="text-lg font-bold">Sample preparation and measurement</h3>
   <ol className="my-2 flex flex-wrap gap-2 text-xs" aria-label="Preparation steps">{Object.entries(statusText).map(([id,[label]])=><li key={id} aria-current={prep.stage===id?'step':undefined} className={'rounded px-2 py-1 '+(prep.stage===id?'bg-sky-800 text-white':'bg-slate-100 text-slate-700')}>{label}</li>)}</ol>
   <div className="grid gap-4 lg:grid-cols-2">
    <div className="rounded-lg border border-slate-200 p-3">
     <h4 className="font-semibold">{stageTitle}</h4><p className="my-2 text-sm">{stageDetail}</p>
     {(isFilling||prep.stage==='brush'||prep.stage==='mix')&&<p className="text-sm font-medium">Vial {prep.vial+1} of {VIALS.length}: {stepVial}</p>}
     <div className="my-3 flex flex-wrap gap-2">
      <button type="button" className={action} disabled={pressureEnabled||autoPrep} onClick={advance}>{buttonText}</button>
      <button type="button" className="border rounded px-3 py-2 disabled:opacity-50" disabled={pressureEnabled} aria-pressed={autoPrep&&!pressureEnabled} onClick={()=>setAutoPrep(a=>!a)}>{autoPrep&&!pressureEnabled?'Pause auto preparation':'Auto-run preparation'}</button>
      <button type="button" className="border rounded px-3 py-2" onClick={resetSequence}>Reset sequence</button>
     </div>
     <p className="text-sm" aria-live="polite">{prep.addedMassMg.filter(m=>m!==null).length} / {VIALS.length} mass checks complete. {prep.stage==='index'?'Dosing inhibited; ready to index.':pressureEnabled?'MEMS pressure baseline enabled.':''}</p>
     {prep.stage==='weigh'&&<p className="mt-2 text-sm text-sky-900">A new resonance reading is pending.</p>}{isFilling&&resonance&&<p className="text-sm text-sky-900 mt-2">Last measured: {resonance.shiftHz.toFixed(1)} Hz · {resonance.estimatedMassMg.toFixed(0)} ± {(frequencyNoise/massSensitivity).toFixed(1)} mg. {!acceptsMarsSample?'Undosed control tare.':resonance.estimatedMassMg+1e-9<Math.min(sampleMass,cutoff)?'Below demo setpoint.':'At demo setpoint or cutoff.'}</p>}
    </div>
    <div className="text-slate-700">{slider('Requested demo sample mass',sampleMass,0,500,25,v=>{setSampleMass(v);resetSequence()},'mg')}{slider('Demo mass cutoff',cutoff,25,500,25,v=>{setCutoff(v);resetSequence()},'mg')}{slider('Assumed resonance sensitivity',massSensitivity,.01,.5,.01,v=>{setMassSensitivity(v);resetSequence()},'Hz/mg')}{slider('Frequency uncertainty',frequencyNoise,.05,2,.05,setFrequencyNoise,'Hz')}<p className="text-xs">The illustrative cutoff stops dosing; it does not validate headspace or replace a measured vial tare and a flight calibration. Sample mass does not tune the independent gas-production scenario.</p></div>
   </div>
   <figure className="mx-auto mt-4 max-w-3xl">
    <img className="w-full rounded-lg bg-slate-950" width="1104" height="718" src={probeCutawayStillUrl(prep.stage)}
      alt={`CAD cutaway for ${stageTitle.toLowerCase()}`} />
    <figcaption className="mt-1 text-center text-xs text-slate-600">Current probe geometry; materials and operating effects are illustrative.</figcaption>
   </figure>
   <div aria-label="Vial mass checks" className="my-3 grid grid-cols-2 gap-1 text-xs sm:grid-cols-3 lg:grid-cols-7">{VIALS.map((v,i)=><div key={v} className={'rounded border px-2 py-1 '+(prep.vial===i&&isFilling?'border-sky-600 bg-sky-50':'border-slate-200')}><span className="font-medium">{i+1} · {v}</span><br/>{prep.addedMassMg[i]===null?'Not checked':prep.addedMassMg[i]?.toFixed(0)+' mg Mars regolith checked'}</div>)}</div>
  </section>
  <div className="grid lg:grid-cols-3 gap-4">
   <section className={panel}>
    <label className="block text-sm">Synthetic scenario<select className="block w-full border rounded p-2" value={mode} onChange={e=>setMode(e.target.value as typeof mode)}><option value="none">No net gas</option><option value="abiotic">Equal response</option><option value="D">D-preferred</option><option value="L">L-preferred</option></select></label>
    {slider('Net gas evolution',rate,0,10,.1,setRate,'nmol/h')}{slider('Temperature',temp,240,310,1,setTemp,'K')}{slider('Demo gas headspace',volume,TARGET_HEADSPACE_CC,3.5,.1,setVolume,'cc')}{slider('D/L asymmetry',asym,0,100,1,setAsym,'%')}{slider('Leak coefficient',leak,0,.2,.005,setLeak,'/h')}
    <p className="text-xs text-slate-500">ΔP = nRT/V; constant volume and temperature; slider values above the target are sensitivity cases, not simultaneous with a full 4.0 cc charge. Null and procedural blank are flat examples; the abiotic comparison has its own non-chiral synthetic background.</p>
   </section>
   <section className={panel+' lg:col-span-2'}>
    <div className="flex flex-wrap items-center gap-2"><h3 className="font-bold text-lg mr-auto">Probe {probe} · pressure monitoring</h3>
     <button type="button" className={action} disabled={!pressureEnabled} onClick={()=>{if(hours>=DEMO_PRESSURE_HOURS)setHours(0);setPlaying(!playing)}}>{playing?'Pause pressure monitoring':'Run pressure monitoring'}</button>
     <button type="button" className="border rounded px-3 py-2" onClick={()=>{setPlaying(false);setHours(0)}}>Reset pressure clock</button>
    </div>
    <p className="text-sm mt-2">{pressureEnabled?hours.toFixed(2)+' h since pressure baseline':`Locked until all ${VIAL_COUNT} sealed vials finish mixing.`}</p>
    <input aria-label="Experiment hours" disabled={!pressureEnabled} className="w-full my-3" type="range" min="0" max={DEMO_PRESSURE_HOURS} step=".01" value={hours} onChange={e=>{setPlaying(false);setHours(+e.target.value)}}/>
    <div className="space-y-2">{VIALS.map((v,i)=><div key={v} className="grid grid-cols-[130px_1fr_75px] items-center gap-2 text-sm"><span>{v}</span><div className="h-5 bg-slate-100 rounded overflow-hidden"><div className="h-full rounded transition-all" style={{width:100*values[i]/max+'%',background:colors[i]}}/></div><span className="text-right font-mono">{pressureEnabled?values[i].toFixed(2)+' Pa':'—'}</span></div>)}</div>
    <div className="mt-5 border-t pt-3"><h4 className="font-semibold">Local paired pressure differences (D − L)</h4><div className="grid sm:grid-cols-5 gap-2 mt-2">{VIALS.filter((_,i)=>i<10&&i%2===0).map((v,j)=><div key={v} className="bg-slate-50 p-2 rounded text-sm">{v.slice(2)}<br/><b>{pressureEnabled?(values[j*2]-values[j*2+1]).toFixed(2)+' Pa':'—'}</b></div>)}</div></div>
   </section>
  </div>
  <section className={panel} aria-label="Earth relay demonstration">
   <h3 className="text-lg font-bold">Earth relay demonstration</h3>
   <p className="text-sm">These contact windows are synthetic, not Mars orbiter or DSN availability. Each window logs one representative summary at opening; while closed, observations remain buffered. The scrubber replays the same simulated schedule.</p>
   <p className="mt-3 font-medium">{!pressureEnabled?'Pending pressure monitoring':relay.openWindow>=0?'Demo relay window '+(relay.openWindow+1)+' open':'Relay closed · observations buffered'}</p>
   {pressureEnabled&&relay.sentAtHours.length>0?<ol className="mt-2 space-y-2">{relay.sentAtHours.map((h,i)=>{
    const sample=at(h);return <li key={i} className="rounded border border-slate-200 p-2 text-sm"><strong>Summary {i+1} · demo relay opening at {h.toFixed(2)} h</strong><p>D−L pairs (Pa): {[0,2,4,6,8].map(j=>(sample[j]-sample[j+1]).toFixed(2)).join(' / ')} · formate {sample[10].toFixed(2)} Pa · null {sample[11].toFixed(2)} Pa · abiotic comparison {sample[12].toFixed(2)} Pa · procedural blank {sample[13].toFixed(2)} Pa.</p></li>;
   })}</ol>:<p className="text-sm mt-2">No relay summaries sent yet.</p>}
  </section>
 </div>
}
