import React, {useEffect,useState} from 'react';
import { Box, Download, FileCode2, FileText, Images } from 'lucide-react';
import {useFreya} from '../context/FreyaContext';
import {drawingUrl} from '../utils/drawingLinks';

interface CadRecord {
 id:string;title:string;source:string;sourceSha256:string;
 mesh?:string;meshSha256?:string;pdf?:string;pdfSha256?:string;preview?:string;
 vector?:string;vectorSha256?:string;triangles?:number;boundsMm?:number[];
 closedEdgeTopology?:boolean;unavailable?:string;
}
interface CadManifest {
 engine:string;baseline:string;
 configurations:Record<'A'|'B',CadRecord[]>;
 designNotes:{title:string;reason:string}[];
}
const base='/assets/current-cad/';
const style='inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-3 py-2 font-semibold text-sky-900 hover:border-sky-500';
const extIcon=(kind:'source'|'drawing'|'mesh'|'vector')=>{
 if(kind==='source') return <FileCode2 size={16} aria-hidden="true"/>;
 if(kind==='mesh') return <Box size={16} aria-hidden="true"/>;
 if(kind==='vector') return <Images size={16} aria-hidden="true"/>;
 return <FileText size={16} aria-hidden="true"/>;
};
export function ScadGeometrySection(){
 const {state}=useFreya();
 const config=state.configKey;
 const [manifest,setManifest]=useState<CadManifest|null>(null);
 const [error,setError]=useState(false);
 const [active,setActive]=useState('probe');
 useEffect(()=>{
   const abort=new AbortController();
   fetch(base+'manifest.json',{signal:abort.signal})
    .then(response=>{if(!response.ok)throw new Error('CAD index unavailable');return response.json();})
    .then(setManifest)
    .catch(()=>{if(!abort.signal.aborted)setError(true);});
   return ()=>abort.abort();
 },[]);
 const entries=manifest?.configurations[config]??[];
 const item=entries.find(x=>x.id===active)??entries[0];
 const prefix=base+config+'/';
 const link=(kind:'source'|'drawing'|'mesh'|'vector',name:string,label:string)=><a key={kind} className={style} href={kind==='drawing'||kind==='vector'?drawingUrl(prefix+name):prefix+name} download={kind==='source'||kind==='mesh'?true:undefined} aria-label={`${kind==='drawing'||kind==='vector'?'Open':'Download'} ${item.title}: ${label}`}>{extIcon(kind)}{label}</a>;
 return <section id="live-probe-drawings" className="space-y-4 scroll-mt-28 rounded-xl border border-slate-200 bg-white p-5">
  <header>
   <p className="text-xs font-bold tracking-wide text-sky-800">SOURCE-MATCHED CAD · CONFIG {config}</p>
   <h2 className="mt-1 text-xl font-bold text-slate-950">OpenSCAD, 2D drawings and STL</h2>
   <p className="mt-2 max-w-4xl text-slate-700">The probe exports show the current 15-slot carousel with 14 wedge vials and one empty home relief, its individual bottom piezos and liftable MEMS lids, and the stationary sleeve around the centerline auger, and the separately exported upper battery bay and cradle. Each available STL is compiled directly from the accompanying OpenSCAD source, and its sheet shows projections of that exact mesh. The probe drawing PDFs include a full annotated section, consistent-scale orthographic views and close-ups of the lift, integrated scraper/wiper, sensor pods and direct drives, and a fastener/motor/avionics mounting schedule. Simulator sliders do not alter the release downloads.</p>
  </header>
  {error && <p role="alert" className="rounded border border-amber-200 bg-amber-50 p-3 text-amber-900">The CAD index did not load. Refresh to retry.</p>}
  {!manifest&&!error&&<p role="status" className="text-sm text-slate-600">Loading the baseline CAD index…</p>}
  {item&&<div className="space-y-4">
   <div className="flex flex-wrap gap-2" aria-label="Current CAD models">
    {entries.map(x=><button key={x.id} type="button" onClick={()=>setActive(x.id)} aria-pressed={x.id===item.id}
     className={`rounded border px-3 py-2 text-sm font-semibold ${x.id===item.id?'border-sky-700 bg-sky-800 text-white':'border-slate-200 bg-slate-50 text-slate-800 hover:border-sky-500'}`}>{x.title}</button>)}
   </div>
   <article className="grid gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 lg:grid-cols-[1fr_1.15fr]">
    <div className="space-y-3"><h3 className="text-lg font-bold text-slate-950">{item.title}</h3>
     {item.mesh&&<p className="text-sm text-slate-700">Native 1:1 model in millimeters. {item.boundsMm?.map(d=>d.toFixed(2)).join(' × ')} mm in X, Y and Z; {item.triangles?.toLocaleString()} triangles. {item.closedEdgeTopology?'Every mesh edge is incident to two triangles.':'The source mesh has edges that need inspection; no printability claim is made.'}</p>}
     {item.vector&&<p className="text-sm text-slate-700">This is a two-dimensional view emitted directly by OpenSCAD. It has no 3D solid and therefore no STL.</p>}
     {item.unavailable&&<p className="rounded border border-amber-200 bg-amber-50 p-2 text-sm text-amber-950">Source only. No matching 2D or STL output is offered until this model completes verified geometry export. {item.unavailable}</p>}
     <div className="flex flex-wrap gap-2 text-sm">
      {link('source', item.source,'OpenSCAD source')}
      {item.pdf&&link('drawing',item.pdf,item.id==='probe'||item.id==='probe_mech'?'Annotated drawing set (PDF)':'2D views (PDF)')}
      {item.mesh&&link('mesh',item.mesh,'Matching STL')}
      {item.vector&&link('vector',item.vector,'Native 2D SVG')}
     </div>
     <details className="text-sm text-slate-700"><summary className="cursor-pointer font-semibold">Source and export fingerprints</summary>
      <dl className="mt-2 space-y-2">
       <div><dt>SCAD SHA-256</dt><dd className="break-all font-mono text-xs">{item.sourceSha256}</dd></div>
       {item.meshSha256&&<div><dt>STL SHA-256</dt><dd className="break-all font-mono text-xs">{item.meshSha256}</dd></div>}
       {item.pdfSha256&&<div><dt>PDF SHA-256</dt><dd className="break-all font-mono text-xs">{item.pdfSha256}</dd></div>}
       {item.vectorSha256&&<div><dt>SVG SHA-256</dt><dd className="break-all font-mono text-xs">{item.vectorSha256}</dd></div>}
      </dl>
     </details>
    </div>
    {(item.preview||item.vector)&&<figure className="overflow-hidden rounded border border-slate-200 bg-white"><img src={prefix+(item.preview??item.vector)} alt={`${item.preview?'Mesh-derived isometric view':'Native OpenSCAD drawing'} of ${item.title}`} className={`w-full object-contain ${item.id==='probe'||item.id==='probe_mech'?'max-h-[38rem]':'max-h-80'}`}/><figcaption className="px-3 pb-2 text-xs text-slate-600">{item.preview?'Visible surfaces of the same STL, with no independent redraw.':'Direct OpenSCAD vector output.'}</figcaption></figure>}
   </article>
  </div>}
  {manifest&&<div className="space-y-3">
   <p className="text-sm text-slate-700"><strong>Export engine:</strong> {manifest.engine}. Orthographic views show visible surfaces at a common scale. Occluded features remain in the SCAD/STL and can be inspected in OpenSCAD. These are concept files, not fabrication or flight releases.</p>
   <a href={base+'manifest.json'} download className={style+' text-sm'}><Download size={16} aria-hidden="true"/>Download CAD export manifest</a>
   {manifest.designNotes.map(row=><p className="rounded border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950" key={row.title}><strong>{row.title}.</strong> {row.reason}</p>)}
  </div>}
 </section>;
}
