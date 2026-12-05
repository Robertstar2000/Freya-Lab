import React, { useEffect, useMemo, useState } from 'react';

type Category = {
  id: string;
  title: string;
  visualImage: string;
  scadCutaway: string;
  scadExploded: string;
  scadSource: string;
  assemblyDrawing: string;
  componentDrawings: string;
  cotsCategory: string;
};
type Manifest = {
  revision: string;
  title: string;
  basis: string;
  capsule: { diameter_mm: number; height_mm: number };
  rem: { frame_mm: number; installed_inert_engine_mm: number; nominal_axial_clearance_each_end_mm: number; };
  categories: Record<string,Category>;
  cots: {json:string;csv:string};
  componentIndex:string;
  fitReport:string;
  requirements:string;
  tradeStudies:string;
};
type Row = Record<string,unknown>;
type Library = {manifest: Manifest;cots:unknown;components:unknown;};
const BASE=new URL('r08/',document.baseURI);
const DOC_LINK='inline-flex min-h-11 items-center rounded-md border border-sky-200 bg-sky-50 px-4 py-2 font-semibold text-sky-900 underline decoration-sky-400 underline-offset-4 hover:bg-sky-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700';
const H_CARD='rounded-xl border border-slate-200 bg-white p-4 sm:p-6';
const ids:Record<string,string>={master:'Full spacecraft',capsule:'Capsule',deck:'Avionics deck',carrier:'Carrier',probe:'Science probe',closure:'Integrated closure',rem:'Reentry module'};
const asset=(path:string)=>new URL(path,BASE).href;
async function json<T>(path:string,signal:AbortSignal):Promise<T> {
  const result=await fetch(asset(path),{signal});
  if(!result.ok)throw new Error('Missing R08 asset: '+path);
  return result.json();
}
function isRow(x:unknown):x is Row{return !!x&&typeof x==='object'&&!Array.isArray(x);}
function scalar(row:Row,keys:string[]):string{
  for(const k of keys)if(typeof row[k]==='string'&&row[k])return row[k] as string;
  for(const k of keys)if(typeof row[k]==='number')return String(row[k]);
  return '';
}
function pluckRows(raw:unknown,category:string,kind:'cots'|'drawing'):Row[]{
  if(Array.isArray(raw)){
    return raw.filter(isRow).filter(row=>{
      if(category==='master')return true;
      for(const k of ['categories','groups','assemblies','category','assembly','cotsCategory','group','subassemblies']){
        if(row[k]===category||(Array.isArray(row[k])&&(row[k] as unknown[]).includes(category)))return true;
      }
      return false;
    });
  }
  if(!isRow(raw))return [];
  if(kind==='drawing'&&Array.isArray(raw.parts)){
    return raw.parts.filter(isRow).filter(row=>isRow(row.pdf_page_by_book)&&typeof row.pdf_page_by_book[category]==='number');
  }
  if(kind==='drawing'&&isRow(raw.categories)){
    const collection=raw.categories[category];
    if(Array.isArray(collection))return collection.filter(isRow);
    if(isRow(collection))return pluckRows(collection,category,kind);
  }
  if(isRow(raw.categories)&&Array.isArray(raw.categories[category]))return (raw.categories[category] as unknown[]).filter(isRow);
  if(Array.isArray(raw[category]))return (raw[category] as unknown[]).filter(isRow);
  for(const k of ['items','rows','components','catalog','parts','index']){
    if(Array.isArray(raw[k])){
      if(kind==='drawing')return (raw[k] as unknown[]).filter(isRow);
      return pluckRows(raw[k],category,kind);
    }
    if(isRow(raw[k]))return pluckRows(raw[k],category,kind);
  }
  return [];
}
function Stage({step,title,children}:{step:number;title:string;children:React.ReactNode}){
  return <section className={H_CARD} aria-labelledby={'r08-stage-'+step}>
    <h4 id={'r08-stage-'+step} className="mb-3 flex items-center gap-3 text-lg font-bold text-slate-900">
      <span className="grid h-8 w-8 shrink-0 place-content-center rounded-full bg-slate-900 text-sm text-white" aria-hidden="true">{step}</span>{title}
    </h4>{children}</section>;
}
export const R08CadLibrary:React.FC=()=>{
  const [lib,setLib]=useState<Library>();
  const [failure,setFailure]=useState('');
  const [selected,setSelected]=useState(()=>new URLSearchParams(location.search).get('cad')||'master');
  const [filter,setFilter]=useState('');
  useEffect(()=>{
    const request=new AbortController();
    json<Manifest>('lab_manifest.json',request.signal).then(async manifest=>{
      const [cots,components]=await Promise.all([
        json<unknown>(manifest.cots.json,request.signal),
        json<unknown>(manifest.componentIndex,request.signal)
      ]);
      setLib({manifest,cots,components});
    }).catch(error=>{if(!request.signal.aborted)setFailure(error instanceof Error?error.message:'R08 document library could not be loaded.');});
    return()=>request.abort();
  },[]);
  const cat=lib?.manifest.categories[selected]??lib?.manifest.categories.master;
  const cots=useMemo(()=>lib&&cat?pluckRows(lib.cots,cat.cotsCategory,'cots').filter(row=>!['custom','not-applicable'].includes(scalar(row,['numberStatus','status']))):[],[lib,cat]);
  const parts=useMemo(()=>lib&&cat?pluckRows(lib.components,cat.id,'drawing'):[],[lib,cat]);
  const visibleParts=useMemo(()=>parts.filter(row=>JSON.stringify(row).toLowerCase().includes(filter.toLowerCase().trim())),[parts,filter]);
  const select=(id:string)=>{
    setSelected(id);setFilter('');
    const url=new URL(location.href);url.searchParams.set('view','scad');url.searchParams.set('cad',id);
    history.replaceState(history.state,'',url);
  };
  if(!lib||!cat)return <section className={H_CARD} aria-live="polite"><h2 className="text-xl font-bold">Config A R08 CAD and drawings</h2><p className="mt-2">{failure||'Loading the drawing and parts index…'}</p></section>;
  const m=lib.manifest;
  return <section aria-label="R08 CAD library" className="space-y-5 rounded-xl bg-slate-100 p-2 sm:p-4">
    <header className="rounded-xl bg-slate-900 p-5 text-white sm:p-7">
      <p className="text-sm font-bold uppercase tracking-wider text-sky-300">Config A · R08 · Concept engineering</p>
      <h2 className="mt-2 text-3xl font-bold">CAD and component drawings</h2>
      <p className="mt-3 max-w-3xl text-base leading-relaxed text-slate-200">{m.basis}</p>
      <p className="mt-2 text-sm text-slate-300">Capsule Ø{m.capsule.diameter_mm} × {m.capsule.height_mm} mm, excluding REM. Dry REM: {m.rem.frame_mm} mm frame, {m.rem.installed_inert_engine_mm} mm engine envelope, {m.rem.nominal_axial_clearance_each_end_mm} mm nominal axial clearance at each end.</p>
      <div className="mt-4 flex flex-wrap gap-3 text-sm">
        <a className="rounded border border-slate-500 px-3 py-2 text-sky-200 underline focus-visible:outline-2" href={asset(m.requirements)} target="_blank" rel="noopener">R08 requirements PDF</a>
        <a className="rounded border border-slate-500 px-3 py-2 text-sky-200 underline focus-visible:outline-2" href={asset(m.tradeStudies)} target="_blank" rel="noopener">R08 trade studies PDF</a>
        <a className="rounded border border-slate-500 px-3 py-2 text-sky-200 underline focus-visible:outline-2" href={asset(m.fitReport)} download>CAD fit report CSV</a>
      </div>
    </header>
    <nav aria-label="Choose a CAD assembly" className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-7">
      {Object.entries(m.categories).map(([id,k])=><button key={id} type="button" onClick={()=>select(id)} aria-pressed={id===cat.id} aria-controls="r08-detail" className={'min-h-12 rounded-md border px-3 py-2 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 '+(id===cat.id?'border-sky-800 bg-sky-900 text-white':'border-slate-300 bg-white text-slate-900 hover:bg-sky-50')} title={k.title}>{ids[id]||k.title}</button>)}
    </nav>
    <div id="r08-detail" className="space-y-4" aria-labelledby="r08-assembly-title">
      <h3 id="r08-assembly-title" aria-live="polite" className="pt-2 text-2xl font-bold text-slate-900">{cat.title}</h3>
      {([{step:1,title:'Visual image',path:cat.visualImage},{step:2,title:'SCAD cutaway',path:cat.scadCutaway},{step:3,title:'SCAD exploded view',path:cat.scadExploded}]).map(({step,title,path})=>
        <Stage key={step} step={step} title={title}>
          <a href={asset(path)} target="_blank" rel="noopener" aria-label={'Open full-size '+title.toLowerCase()+' of '+cat.title} className="block rounded-lg focus-visible:outline-2 focus-visible:outline-sky-700">
            <img src={asset(path)} alt={cat.title+' — R08 '+title.toLowerCase()} className="aspect-[4/3] w-full rounded-lg border border-slate-200 bg-slate-950 object-contain sm:max-h-[34rem]" loading={step===1?'eager':'lazy'} decoding="async"/>
          </a>
          {step===3&&<p className="mt-3"><a className={DOC_LINK} href={asset(cat.scadSource)} download>OpenSCAD entry point</a> <a className={DOC_LINK} href={asset('geometry/SCAD_R08_with_meshes.zip')} download>Download SCAD + mesh dependencies (ZIP)</a></p>}
        </Stage>)}
      <Stage step={4} title="Detailed engineering assembly drawing">
        <a className={DOC_LINK} href={asset(cat.assemblyDrawing)} target="_blank" rel="noopener">Open assembly drawing (PDF)</a>
      </Stage>
      <Stage step={5} title="Individual component engineering drawings">
        <a className={DOC_LINK} href={asset(cat.componentDrawings)} target="_blank" rel="noopener">Open all component drawings for this assembly (PDF)</a>
        {parts.length>0&&<details className="mt-4">
          <summary className="min-h-11 cursor-pointer rounded-md px-2 py-3 font-semibold underline focus-visible:outline-2 focus-visible:outline-sky-700">Search {parts.length} component records</summary>
          <label className="mt-2 block"><span className="text-sm font-semibold">Part number or name</span><input className="mt-1 block min-h-11 w-full max-w-md rounded border border-slate-400 px-3" value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Search component records" type="search"/></label>
          <ul className="mt-3 divide-y divide-slate-200">{visibleParts.map((record,i)=>{
            const ref=scalar(record,['id','partId','partNumber','symbol','code','key','part','cad_id','occurrence','drawing_number'])||'Component';
            const name=scalar(record,['title','description','name','label','purpose','notes']);
            const linkedPage=isRow(record.pdf_page_by_book)?record.pdf_page_by_book[cat.id]:null;
            const page=typeof linkedPage==='number'?String(linkedPage):scalar(record,['page','pdfPage','pdf_page','sheet','component_page','drawingPage','sourcePage','source_page']);
            const pagePath=page&&/^\d+$/.test(page)?asset(cat.componentDrawings)+'#page='+page:asset(cat.componentDrawings);
            return <li key={ref+i} className="py-2">
              <a className="font-semibold text-sky-800 underline" href={pagePath} target="_blank" rel="noopener">{ref}{name?' · '+name:''}</a>{page&&<span className="ml-2 text-sm text-slate-600">PDF page {page}</span>}
            </li>;
          })}</ul>
          {!visibleParts.length&&<p className="mt-3 text-sm text-slate-600">No matching part number or name.</p>}
        </details>}
      </Stage>
      <Stage step={6} title="Off-the-shelf part numbers and descriptions">
        <p className="mb-4 text-sm leading-relaxed text-slate-700">Supplier references are candidates or identification records as indicated. An unselected item has no approved manufacturer number. This is not a procurement list or a flight qualification.</p>
        {cots.length>0?<div className="grid gap-3 sm:grid-cols-2">
          {cots.map((row,i)=>{
            const part=scalar(row,['manufacturerPartNumber','manufacturer_part_number','manufacturer_pn','partNumber','part_number','mpn','sku','catalog_number','designation']);
            const name=scalar(row,['name','title','item','component','label']);
            const desc=scalar(row,['description','function','notes','purpose','details']);
            const status=scalar(row,['numberStatus','status','selectionStatus','selection_status','verification','evidence_status']);
            const note=scalar(row,['notes','scope']);const ref=scalar(row,['referenceNumber','reference_number','standard']);
            const labels=isRow(lib.cots)&&isRow(lib.cots.statusLabels)?lib.cots.statusLabels:{};
            const statusLabel=typeof labels[status]==='string'?String(labels[status]):status;
            const supplier=scalar(row,['manufacturer','supplier','brand','vendor']);const internal=scalar(row,['internal_id','id','internalPartNumber','internal_part_number','reference_id','source_id']);
            return <article key={(part||name)+i} className="rounded-md border border-slate-200 bg-slate-50 p-4">
              <h5 className="font-bold text-slate-900">{name||desc||internal||'Catalog item'}</h5>
              <p className="mt-1 break-words text-sm font-semibold text-sky-900">{part&&part!=='TBD'?part:'Manufacturer part number not selected'}{supplier?' · '+supplier:''}</p>
              {internal&&<p className="mt-1 text-sm text-slate-600">FREYA reference: {internal}</p>}
              {ref&&<p className="mt-1 text-sm text-slate-600">Catalog or standard reference: {ref}</p>}
              {note&&<p className="mt-2 leading-relaxed text-slate-700">{note}</p>}
              {statusLabel&&<p className="mt-2 text-sm text-slate-600">{statusLabel}</p>}
            </article>;
          })}
        </div>:<p className="text-slate-700">No separately listed commercial item for this assembly. See the component drawings and the complete catalog.</p>}
        <a className={DOC_LINK+' mt-4'} href={asset(m.cots.csv)} download>Download complete COTS register (CSV)</a>
      </Stage>
    </div>
  </section>;
};
