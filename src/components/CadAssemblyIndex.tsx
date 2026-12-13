import {useEffect,useState} from 'react';
import {drawingUrl} from '../utils/drawingLinks';

type Config = 'A'|'B';
const configs = ['A','B'] as const;
const root='/assets/current-cad/';
const asm=root+'assembly-drawings/';
const label={A:'2029 precursor · 3 probes',B:'2031 follow-on · 7 probes'} as const;
export const ASSEMBLY_ORDER = [
 ['capsule','Capsule assembly'],
 ['carrier','Carrier assembly'],
 ['mortar','Parachute mortar assembly'],
 ['probe','Probe assembly'],
 ['carousel','Carousel assembly'],
 ['head','Probe head and top-hat assembly'],
 ['reentry-module','Detached reentry module'],
] as const;
type Assembly={id:string;name:string;note:string;source:string;drawing?:string;mesh?:string;preview?:string;fullSource?:string;closedSource?:string;closedMesh?:string;meshNote?:string;unavailable?:string;drawingDetail?:string};
type MissionPart={id:string;title:string;page:number;description:string;source:string;partSource?:string;mesh?:string;drawingPath?:string;drawingDetail?:string};
type MissionCatalog={drawings:MissionPart[];notExported:{id:string;source:string;reason:string}[]};
const cls='inline-flex min-h-10 items-center rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-semibold text-sky-900 hover:border-sky-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700';
function href(base:string,name:string){return new URL(name,'https://example.invalid'+base).pathname}
function files<T>(prefix:string, file:string){
 const controller=new AbortController();
 const promise=Promise.all(configs.map(async c=>{
   const r=await fetch(prefix+c+'/'+file,{signal:controller.signal});
   if(!r.ok)throw new Error('Missing '+c+' release index');
   return [c,await r.json()] as const;
 })).then(p=>Object.fromEntries(p) as Record<Config,T>);
 return {controller,promise};
}
export function CadAssemblyIndex(){
 const [data,setData]=useState<Record<Config,Assembly[]>|null>(null);
 const [err,setErr]=useState(false);
 useEffect(()=>{const r=files<Assembly[]>(asm,'index.json');r.promise.then(setData).catch(()=>{if(!r.controller.signal.aborted)setErr(true);});return ()=>r.controller.abort()},[]);
 return <section id="cad-assemblies" className="scroll-mt-24 space-y-5">
  <header className="rounded-xl border border-sky-200 bg-white p-5">
   <p className="text-xs font-bold tracking-wide text-sky-700">FREYA ENGINEERING LIBRARY</p>
   <h2 className="mt-1 text-2xl font-bold text-slate-950">CAD, assemblies and system drawings</h2>
   <p className="mt-2 max-w-4xl text-slate-700">Start with either configuration below. Each assembly lists its OpenSCAD source, available 3D CAD model, and three-view sheet. Solid lines show visible detail; dashed lines show hidden geometry. These are concept drawings, not fabrication releases.</p>
   <nav aria-label="Drawing library sections" className="mt-4 flex flex-wrap gap-2">
    <a href={drawingUrl(asm+'all-mechanical-drawings.pdf')} className="inline-flex min-h-11 items-center rounded-md bg-sky-800 px-4 py-2 text-sm font-bold text-white hover:bg-sky-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-800">All mechanical drawings</a>
    <a href="#probe-drawing-library" className={cls}>Probe components</a>
    <a href="#capsule-components" className={cls}>Capsule and carrier components</a>
    <a href="#cad-system-diagrams" className={cls}>Electronic and mission diagrams</a>
    <a href="#live-probe-drawings" className={cls}>All CAD releases</a>
    <a href={asm+'download-inventory.json'} className={cls} download>Verified download inventory</a>
   </nav>
  </header>
  {err&&<p role="alert" className="rounded border border-amber-200 bg-amber-50 p-4">The assembly index did not load. <a className="underline" href="#live-probe-drawings">Open the full release list</a>.</p>}
  {!data&&!err&&<p role="status" className="rounded bg-white p-4 text-slate-700">Loading A and B assembly drawings…</p>}
  {data&&<div className="grid items-start gap-4 lg:grid-cols-2">
   {ASSEMBLY_ORDER.map(([id,title])=>{
    const first=data.A.find(a=>a.id===id)??data.B.find(a=>a.id===id);
    return <article key={id} id={'cad-assembly-'+id} className="scroll-mt-24 overflow-hidden rounded-xl border border-slate-200 bg-white">
     <header className="p-4"><h3 className="text-lg font-bold text-slate-950">{title}</h3><p className="mt-1 text-sm text-slate-700">{first?.note}</p></header>
     <div className="grid gap-px bg-slate-200 sm:grid-cols-2">
      {configs.map(c=>{
       const row=data[c].find(a=>a.id===id),base=asm+c+'/';
       if(!row)return <section key={c} className="bg-slate-50 p-3">Configuration {c}: not indexed.</section>;
       const primary=row.drawing?drawingUrl(href(base,row.drawing)):href(base,row.source);
       return <section key={c} className="flex flex-col gap-2 bg-slate-50 p-3" aria-label={title+' Configuration '+c}>
        <div><h4 className="font-semibold text-slate-950">Configuration {c}</h4><p className="text-xs text-slate-600">{label[c]}</p></div>
        {row.preview&&<a href={primary} aria-label={'Open '+title+' three views, Configuration '+c}>
         <img src={href(base,row.preview)} alt={title+' configuration '+c+' front, right and top engineering views'} className="aspect-[1.42] w-full rounded border border-slate-200 bg-white object-contain" loading={id==='capsule'?'eager':'lazy'}/></a>}
        <div className="flex flex-wrap gap-1.5">
         <a className={cls} href={href(base,row.source)} download>OpenSCAD</a>
         {row.fullSource&&<a className={cls} href={href(base,row.fullSource)} download>Full stack SCAD</a>}
         {row.mesh&&<a className={cls} href={href(base,row.mesh)} download>CAD / STL</a>}
         {row.closedSource&&<a className={cls} href={href(base,row.closedSource)} download>Closed assembly SCAD</a>}
         {row.closedSource&&!row.closedMesh&&<span className="self-center text-xs text-amber-900">Closed version: SCAD only</span>}
         {row.closedMesh&&<a className={cls} href={href(base,row.closedMesh)} download>Full probe STL (multipart)</a>}
         {row.drawing&&<a className={cls} href={drawingUrl(href(base,row.drawing))}>2D / 3-view</a>}
         {id==='probe'&&<a className={cls} href={drawingUrl(root+c+'/probe.pdf')}>Annotated sections</a>}
         {id==='carrier'&&<a className={cls} href={'#capsule-components'}>Installed carrier details</a>}
        </div>
        {row.meshNote&&<p className="text-xs text-slate-600">{row.meshNote}</p>}
        {id==='probe'&&row.closedMesh&&<p className="text-xs text-slate-600">The full probe STL preserves the modeled bodies as multipart review geometry, not one printable part.</p>}
        {row.unavailable&&<p className="text-xs text-amber-900">{row.unavailable}</p>}
       </section>;
      })}
     </div>
    </article>;
   })}
  </div>}
  <section id="cad-system-diagrams" className="scroll-mt-24 space-y-3 rounded-xl border border-slate-200 bg-white p-5">
   <h3 className="text-lg font-bold text-slate-950">Electronic block diagrams and mission drawings</h3>
   <p className="text-sm text-slate-700">System handoffs, command and power boundaries, detailed probe wiring, and motion from penetration to the first relay.</p>
   <div className="flex flex-wrap gap-2">
    <a className={cls} href={drawingUrl(asm+'mission-and-electronics.pdf#page=1')}>Mission sequence</a>
    <a className={cls} href={drawingUrl(asm+'mission-and-electronics.pdf#page=2')}>System electronics block diagram</a>
    <a className={cls} href={drawingUrl(root+'probe-drawings/probe-electrical.pdf')}>Probe wiring and power diagrams</a>
    <a className={cls} href={drawingUrl(root+'probe-drawings/probe-kinematics.pdf')}>Probe kinematics</a>
    <a className={cls} href={drawingUrl(root+'probe-drawings/probe-first-results-timeline.pdf')}>First-results timeline</a>
    {configs.map(c=><a className={cls} key={c} href={drawingUrl(root+c+'/reentry2d.svg')}>Config {c} reentry diagram</a>)}
    <a className={cls} href="/?view=mission-sim">Mission simulation</a>
    <a className={cls} href="/?view=science">Probe animation master</a>
   </div>
  </section>
 </section>;
}
export function MissionComponentIndex(){
 const base=root+'mission-drawings/';
 const [data,setData]=useState<Record<Config,MissionCatalog>|null>(null);
 const [query,setQuery]=useState('');
 const [config,setConfig]=useState<Config>('A');
 const [err,setErr]=useState(false);
 useEffect(()=>{const r=files<MissionCatalog>(base,'index.json');r.promise.then(setData).catch(()=>{if(!r.controller.signal.aborted)setErr(true);});return ()=>r.controller.abort()},[]);
 const active=data?.[config], folder=base+config+'/';
 const rows=active?.drawings.filter(row=>[row.title,row.description,row.id].join(' ').toLowerCase().includes(query.trim().toLowerCase()))??[];
 return <section id="capsule-components" className="scroll-mt-24 space-y-4 rounded-xl border border-slate-200 bg-white p-5">
  <header><h3 className="text-xl font-bold text-slate-950">Capsule, carrier, mortar and reentry components</h3><p className="mt-1 text-sm text-slate-700">Find the native model or the individual three-view page for each modeled component or component group.</p></header>
  <div className="flex flex-wrap gap-2">
   {configs.map(c=><a className={cls} key={c} href={drawingUrl(base+c+'/mission-component-views.pdf')}>Config {c} full three-view PDF</a>)}
  </div>
  {err&&<p role="alert">The component list did not load. The configuration PDFs are linked above.</p>}
  {active&&<>
   <div className="flex flex-wrap items-end gap-3">
    <label className="text-sm font-medium">Configuration<select className="ml-2 rounded border border-slate-400 px-3 py-2" value={config} onChange={e=>setConfig(e.target.value as Config)}>{configs.map(c=><option key={c}>{c}</option>)}</select></label>
    <label className="text-sm font-medium">Filter mission components<input type="search" className="ml-2 rounded border border-slate-400 px-3 py-2" placeholder="e.g., heat shield" value={query} onChange={e=>setQuery(e.target.value)}/></label>
   </div>
   <p className="text-sm text-slate-600">{rows.length} matching drawing{rows.length===1?'':'s'} in Configuration {config}.</p>
   <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{rows.map(row=><li className="rounded-lg border border-slate-200 p-3" key={row.id}>
    <p className="font-semibold">{row.title}</p><p className="my-1 text-sm text-slate-600">{row.description}</p>
    <div className="flex flex-wrap gap-1.5">
     <a className={cls} href={href(folder,row.partSource??row.source)} download>{row.partSource?'OpenSCAD':'Assembly SCAD'}</a>
     {row.mesh&&<a className={cls} href={href(folder,row.mesh)} download>CAD / STL</a>}
     <a className={cls} href={drawingUrl(href(folder,row.drawingPath??'mission-component-views.pdf')+'#page='+row.page)}>2D / 3-view</a>
    </div>
    {row.drawingDetail==='profile-only'&&<p className="mt-1 text-xs text-amber-900">Native profile only; no verified detail mesh.</p>}
   </li>)}</ul>
   {!!active.notExported.length&&<details className="rounded border border-amber-200 bg-amber-50 p-3"><summary className="font-semibold">Source-only items ({active.notExported.length})</summary><ul className="mt-2 space-y-1">{active.notExported.map(r=><li key={r.id}><a className="underline" href={root+config+'/'+r.source}>{r.id.replaceAll('-',' ')}</a> · {r.reason}</li>)}</ul></details>}
  </>}
 </section>;
}
