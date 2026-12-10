import abstract from '../data/masterAbstract.json';

const card='rounded-xl border border-slate-200 bg-white p-5 sm:p-7';
const link='font-medium text-sky-800 underline underline-offset-2';

export function CurrentPitch(){
 return <article className={card+' space-y-5'}>
   <header><p className="text-xs font-semibold tracking-wide text-sky-800">GOVERNING DESIGN · DECEMBER 10, 2026</p>
   <h1 className="mt-1 text-3xl font-bold">FREYA mission pitch</h1>
   <p className="mt-2 max-w-3xl">The 2029 precursor asks whether shallow Martian regolith produces reproducible differences in gas release between matched mirror-image compounds. A pressure difference is a reason to investigate, not proof of life.</p></header>
   <div className="grid gap-5 md:grid-cols-2">
    <figure><img src="/assets/master-pitch/probe-cutaway.jpg" alt="Current longitudinal probe concept: top hat, narrow barrel, twelve-vial carousel and centerline auger" className="h-72 w-full rounded border border-slate-200 object-contain"/><figcaption className="mt-2 text-sm text-slate-600">Slide 8 · Twelve-vial precursor probe concept.</figcaption></figure>
    <figure><img src="/assets/master-pitch/probe-appendix-cutaway.jpg" alt="Annotated appendix cutaway identifying the probe’s avionics, chute, carousel drive and penetration head" className="h-72 w-full rounded border border-slate-200 object-contain"/><figcaption className="mt-2 text-sm text-slate-600">Slide 12 · Annotated mechanical layout; not qualification evidence.</figcaption></figure>
   </div>
   <nav aria-label="Pitch companion views" className="flex flex-wrap gap-x-5 gap-y-2">
    <a className={link} href="/?view=mission">Mission design and configurations</a><a className={link} href="/?view=mission-sim">Play mission and science</a><a className={link} href="/?view=abstract">Scientific abstract</a><a className={link} href="/?view=requirements">Requirements and evidence</a>
   </nav>
 </article>;
}

export function CurrentReferences(){
 return <article className={card+' space-y-5'}>
  <header><p className="text-xs font-semibold text-sky-800">FREYA ENGINEERING LAB</p>
   <h1 className="mt-1 text-3xl font-bold">Current design sources and evidence</h1>
   <p className="mt-2 max-w-3xl">The December 10 mission pitch sets the baseline. Later approved operations specify resonance during fill and piezoelectric mixing after resealing. The engineering models are concept evidence, not proof of flight readiness.</p>
  </header>
  <section className="space-y-2"><h2 className="text-xl font-semibold">Engineering sources</h2><ul className="list-disc space-y-2 pl-5">
   <li><a className={link} href="/?view=pitch">December 10 mission pitch and probe cutaways</a></li>
   <li><a className={link} href="/?view=requirements">Current requirements, source trace and open verification gates</a></li>
   <li><a className={link} href="/?view=scad">OpenSCAD geometry and derived drawing files</a></li>
   <li><a className={link} href="/?view=flight&flight=formulas">Model equations and assumptions</a></li>
  </ul></section>
  <section className="space-y-2"><h2 className="text-xl font-semibold">Science evidence</h2>
   <p>These studies frame the pressure assay and its alternative explanations. They do not validate FREYA’s design or the selected Mars environment.</p>
   <ul className="list-disc space-y-2 pl-5">{abstract.references.map(source=><li key={source.url}><a className={link} href={source.url} target="_blank" rel="noopener noreferrer">{source.label}</a></li>)}</ul>
  </section>
 </article>;
}
