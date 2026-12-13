import abstract from '../data/masterAbstract.json';

const card='rounded-xl border border-slate-200 bg-white p-5 sm:p-7';
const link='font-medium text-sky-800 underline underline-offset-2';

export function CurrentPitch(){
 return <article className={card+' space-y-5'}>
   <header><p className="text-xs font-semibold tracking-wide text-sky-800">GOVERNING MISSION · DECEMBER 12 PROBE BASELINE</p>
   <h1 className="mt-1 text-3xl font-bold">FREYA mission pitch</h1>
   <p className="mt-2 max-w-3xl">The 2029 precursor would demonstrate probe delivery and measure shallow regolith reactivity. Five illustrative pairs compare pressure responses to mirror-image compounds. A difference can justify follow-up, but pressure does not identify a gas or prove life.</p></header>
   <div className="grid gap-5 md:grid-cols-2">
    <figure><img src="/assets/current-cad/A/probe.png" alt="Current probe CAD concept with top hat, carbon-composite barrel, centerline auger and 14 wedge vials" className="h-72 w-full rounded border border-slate-200 object-contain"/><figcaption className="mt-2 text-sm text-slate-600">Current probe cutaway · 14-vial precursor concept.</figcaption></figure>
    <figure><img src="/assets/trades/clockwise-wiper/carousel-packaging.png" alt="Fifteen-slot carousel park plan with fourteen vials and one empty lid relief" className="h-72 w-full rounded border border-slate-200 object-contain"/><figcaption className="mt-2 text-sm text-slate-600">Clockwise carousel and integrated wiper parking plan; not qualification evidence.</figcaption></figure>
   </div>
   <nav aria-label="Pitch companion views" className="flex flex-wrap gap-x-5 gap-y-2">
    <a className={link} href="/?view=mission">Mission design and configurations</a><a className={link} href="/?view=mission-sim">Play mission and science</a><a className={link} href="/?view=abstract">Scientific abstract</a><a className={link} href="/?view=requirements">Requirements and evidence</a><a className={link} href="/?view=flight&flight=science-experiment#science-experiment-trade-study">Carousel and seal-cleaning trade study</a>
   </nav>
 </article>;
}

export function CurrentReferences(){
 return <article className={card+' space-y-5'}>
  <header><p className="text-xs font-semibold text-sky-800">FREYA ENGINEERING LAB</p>
   <h1 className="mt-1 text-3xl font-bold">Current design sources and evidence</h1>
   <p className="mt-2 max-w-3xl">The December 10 pitch governs mission allocations. The December 12 engineering baseline governs the 15-slot, 14-vial probe architecture and operating sequence. The models are concept evidence, not proof of flight readiness.</p>
  </header>
  <section className="space-y-2"><h2 className="text-xl font-semibold">Engineering sources</h2><ul className="list-disc space-y-2 pl-5">
   <li><a className={link} href="/?view=pitch">Current mission summary and 14-vial probe cutaways</a></li>
   <li><a className={link} href="/?view=requirements">Current requirements, source trace and open verification gates</a></li>
   <li><a className={link} href="/?view=scad">OpenSCAD geometry and derived drawing files</a></li>
   <li><a className={link} href="/?view=flight&flight=formulas">Model equations and assumptions</a></li>
   <li><a className={link} href="/?view=flight&flight=science-experiment#science-experiment-trade-study">Carousel, wiper and impact trade</a></li>
  </ul></section>
  <section className="space-y-2"><h2 className="text-xl font-semibold">Science evidence</h2>
   <p>These studies frame the pressure assay and its alternative explanations. They do not validate FREYA’s design or the selected Mars environment.</p>
   <ul className="list-disc space-y-2 pl-5">{abstract.references.map(source=><li key={source.url}><a className={link} href={source.url} target="_blank" rel="noopener noreferrer">{source.label}</a></li>)}</ul>
  </section>
 </article>;
}
