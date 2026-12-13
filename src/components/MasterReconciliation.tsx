import React,{useState} from 'react';
import {CURRENT_MISSION_BASELINES,CURRENT_REQUIREMENTS,REQUIREMENT_GROUPS,type RequirementGroup,type RequirementScope} from '../data/governingRequirements';
import {downloadCurrentRequirements} from '../utils/governingRequirementsExport';
import {MASTER_PROBE_VISUAL_MAP} from '../physics/masterProbeGeometry';
import {useFreya} from '../context/FreyaContext';
const CAD_BASE='/assets/current-cad/A/';
const card='bg-white border border-slate-200 rounded-xl p-5';
export function MasterRequirements(){
  const {state}=useFreya();
  const [group,setGroup]=useState<'All subsystems'|RequirementGroup>('All subsystems');
  const [scope,setScope]=useState<'All missions'|RequirementScope>('All missions');
  const visible=CURRENT_REQUIREMENTS.filter(r=>(group==='All subsystems'||r.group===group)&&(scope==='All missions'||r.scope===scope||r.scope==='Both missions'));
  const baseline=CURRENT_MISSION_BASELINES.find(config=>config.config===state.configKey)!;
  const number=(value:number,unit:string)=>`${value} ${unit}`;
  return <div className="space-y-4">
    <header className={card}>
      <div className="text-xs font-bold text-sky-700">GOVERNING MISSION · DECEMBER 12 PROBE BASELINE</div>
      <h1 className="mt-1 text-2xl font-bold">FREYA mission and payload requirements</h1>
      <p className="mt-2 text-slate-700">Current mission allocations and approved probe operations. Design models and concept drawings support review; flight qualification is not established.</p>
      <div className="mt-4 flex flex-wrap gap-2" aria-label="Current requirements downloads">
        {(['pdf','csv','json'] as const).map(format=><button key={format} type="button" onClick={()=>downloadCurrentRequirements(format)}
          className="rounded-md border border-sky-700 px-3 py-1.5 text-sm font-semibold text-sky-800 hover:bg-sky-50">Download {format.toUpperCase()}</button>)}
      </div>
    </header>
    <section className={card+' space-y-3'} aria-label="Current configuration baselines">
      <h2 className="text-lg font-bold">Governing allocations</h2>
      <div className="grid gap-3 md:grid-cols-2">
        {CURRENT_MISSION_BASELINES.map(c=><article key={c.config} className={`rounded-lg border p-3 ${baseline.config===c.config?'border-sky-500 bg-sky-50':'border-slate-200'}`}>
          <h3 className="font-semibold">Config {c.config} · {c.year}</h3>
          <p className="mt-1 text-sm">{c.capsules} {c.capsules===1?'capsule':'capsules'} · Ø{number(c.capsuleDiameterM,'m')} · {number(c.retroBurnAllocationKg,'kg')} per capsule · {c.probesPerCapsule} probes per capsule · Ø{number(c.carrierChuteDiameterM,'m')} carrier chute</p>
          <p className="mt-1 text-sm text-slate-600">{c.probeDesignMassKg===null?'Follow-on payload and probe mass remain open.':'2 kg design target per probe; identical 14-vial layouts. Build-specific mass remains open.'}</p>
        </article>)}
      </div>
      <p className="text-sm text-slate-600"><strong>Active model · Config {baseline.config}:</strong> {state.mission.vehicles} × {state.mission.count} probes; {number(state.mission.wetKg,'kg')} wet mass and Ø{number(state.mission.pcmChuteM,'m')} chute. Scenario inputs do not change requirements.</p>
    </section>
    <section className={card} aria-label="Requirements register">
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="mr-auto"><h2 className="text-lg font-bold">Requirements register</h2>
          <p className="text-sm text-slate-600">{visible.length} of {CURRENT_REQUIREMENTS.length} requirements</p></div>
        <label className="grid gap-1 text-sm font-medium">Subsystem
          <select className="rounded border border-slate-300 bg-white px-2 py-1.5" value={group} onChange={e=>setGroup(e.target.value as typeof group)}>
            {(['All subsystems',...REQUIREMENT_GROUPS] as const).map(g=><option key={g}>{g}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium">Mission
          <select className="rounded border border-slate-300 bg-white px-2 py-1.5" value={scope} onChange={e=>setScope(e.target.value as typeof scope)}>
            {['All missions','2029 precursor','2031 follow-on','Both missions'].map(sc=><option key={sc}>{sc}</option>)}
          </select>
        </label>
      </div>
      <div className="space-y-3">
        {visible.map(r=><article key={r.id} id={'requirement-'+r.id.toLowerCase()} className="scroll-mt-28 rounded-lg border border-slate-200 p-3">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <h3 className="font-mono font-bold text-sky-800">{r.id}</h3><span className="font-medium">{r.group}</span>
            <span className="rounded bg-slate-100 px-2 py-0.5 text-xs">{r.scope}</span>
          </div>
          <p className="my-2 text-sm leading-relaxed">{r.requirement}</p>
          <dl className="grid gap-2 text-sm md:grid-cols-[1fr_1fr_1.2fr]">
            <div><dt className="font-semibold">Authority</dt><dd className="text-slate-600">{r.source}</dd></div>
            <div><dt className="font-semibold">Available evidence</dt><dd className="text-slate-600">{r.evidence}</dd></div>
            <div><dt className="font-semibold text-amber-800">Open verification gate</dt><dd className="text-slate-600">{r.verification}</dd></div>
          </dl>
        </article>)}
      </div>
    </section>
  </div>;
}
export function MasterCad() {
 return <section className={card+' space-y-4'}>
   <p className="text-xs font-bold text-sky-700">DECEMBER 12 BASELINE · SINGLE-RING WEDGE CAROUSEL</p>
   <h2 className="text-2xl font-bold">15-slot probe assembly and drawing cross-check</h2>
   <p>Use the <a href="#live-probe-drawings" className="text-sky-800 underline">live probe drawings</a> for the same concept in CAD and OpenSCAD. The drawings include a labeled full-length section and enlarged close-ups of the lid and drive. In OpenSCAD use “assembled” for the complete outer shell and fixed sleeve, “open_lid” to inspect the pressure-sensor pods, “vial_detail” for an individual vessel and bottom piezo, or “plan” for all 14 wedges.</p>
   <div className="grid gap-4 md:grid-cols-2">
    {[
      ['probe.png','Full cutaway: top hat, sectioned sleeve, carousel and fins'],
      ['probe_mech.png','Housing removed: load bridge, direct-drive rotor and bearing stack'],
      ['probe_plan.svg','Source-derived plan of the 14-station ring'],
    ].map(([src,caption])=><figure className="rounded border border-slate-200 p-2" key={src}><img src={CAD_BASE+src} alt={caption} loading="lazy" className="mx-auto max-h-[33rem] w-full object-contain" /><figcaption className="mt-2 text-sm text-slate-600">{caption}</figcaption></figure>)}
   </div>
   <dl className="grid gap-3 md:grid-cols-2">{MASTER_PROBE_VISUAL_MAP.map(({label,detail})=><div className="rounded border border-slate-200 p-3" key={label}><dt className="font-semibold">{label}</dt><dd className="text-sm">{detail}</dd></div>)}</dl>
   <p className="text-sm text-slate-700">Fourteen independent wedges index clockwise at 24° around the center sleeve, in a ring of 15 slots with one empty home bay. The Ø44 mm rotor sits inside a Ø45 mm bore; double walls leave a 1.00 mm nominal clear gap. The 98 mm cavity provides 4.0 cc working volume plus at least 0.4 cc target headspace. Inspect the mounting sheet for the nose and shoulder fastener bores, direct-drive mini stepper mounts, and the drilled avionics tray. These are concept envelopes, not fabrication or flight verification.</p>
   <div className="flex flex-wrap gap-3"><a href="#probe-drawing-library" className="rounded bg-sky-700 px-4 py-2 text-white">Motion and subcomponent drawings</a><a href="#live-probe-drawings" className="rounded border border-slate-300 px-4 py-2 text-sky-900">Assembly CAD downloads</a></div>
   <p><a href="/?view=flight&flight=science-experiment#science-experiment-trade-study" className="text-sky-800 underline">Read the clockwise carousel, wiper and impact trade</a></p>
 </section>;
}
