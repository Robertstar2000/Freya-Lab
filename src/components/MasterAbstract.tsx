import React from 'react';
import abstract from '../data/masterAbstract.json';
export function MasterAbstract() {
  return <article className="rounded-xl border border-slate-200 bg-white p-5 sm:p-9">
    <p className="text-sm font-semibold text-sky-800">{abstract.subtitle}</p>
    <h1 className="mt-2 max-w-4xl text-3xl font-bold tracking-tight sm:text-4xl">{abstract.title}</h1>
    <p className="mt-5 max-w-4xl text-lg leading-relaxed text-slate-800">{abstract.lead}</p>
    <nav className="my-5 flex flex-wrap gap-x-5 gap-y-2 text-sky-800" aria-label="Abstract sections">
      {abstract.sections.map(({id,title})=><a className="underline" key={id} href={'#'+id}>{title}</a>)}
      <a className="rounded bg-sky-800 px-3 py-1 text-white" href="/assets/master-pitch/FREYA_Extended_Scientific_Abstract.pdf" download>Download expanded abstract (PDF)</a>
    </nav>
    {abstract.sections.map(({id,title,paragraphs})=><section className="mt-7 max-w-4xl scroll-mt-32 border-t border-slate-200 pt-4" key={id} id={id}>
      <h2 className="text-2xl font-semibold">{title}</h2>{paragraphs.map(p=><p className="mt-3 leading-relaxed text-slate-800" key={p}>{p}</p>)}
    </section>)}
    <section className="mt-7 max-w-4xl border-t border-slate-200 pt-4"><h2 className="text-xl font-semibold">Sources</h2><ul className="mt-2 list-disc space-y-1 pl-5">{abstract.references.map(({label,url})=><li key={url}><a className="text-sky-800 underline" href={url} target="_blank" rel="noopener noreferrer">{label}</a></li>)}</ul></section>
    <p className="mt-5 text-sm"><a className="mr-5 text-sky-800 underline" href="/?view=mission-sim">Mission Sim</a><a className="text-sky-800 underline" href="/?view=science">Probe animation and assay</a></p>
  </article>;
}
