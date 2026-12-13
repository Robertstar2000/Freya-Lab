import { useFreya } from '../context/FreyaContext';
import { getMasterProbeGeometry } from '../physics/masterProbeGeometry';
import { ParamSlider } from './ControlDeck';

export function ProbeScienceSection(){
 const {state,sim,updateSoil}=useFreya();
 const g=getMasterProbeGeometry(state.scad);
 return <div className="space-y-5">
  <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
   <p className="text-xs font-semibold text-sky-800">PROBE DESIGN · CONFIG {state.configKey}</p>
   <h1 className="text-2xl font-bold">Penetration & probe hardware</h1>
   <div className="grid items-start gap-4 md:grid-cols-2">
    <img className="mx-auto max-h-72 rounded" src="/assets/current-cad/A/probe.png" alt="FREYA probe CAD cutaway with the top hat, narrow barrel, central auger and 15-slot carousel with 14 vials and one empty bay"/>
    <ul className="list-disc space-y-2 pl-5 text-sm">
     <li>{g.length} mm model length, Ø{g.upperOD} mm top hat, Ø{g.lowerOD} mm barrel. The tapered nose and three fixed fins enter the ground first.</li>
     <li>The same stepper rotates and advances the auger inside its fixed structural sleeve: 8 turns/mm and 40 mm maximum descent below the head. Transfer to the fixed scraper across that travel still needs verification. An eccentric-weight motor pulses under the fixed scraper to assist transfer into the parked vial. The motor switches off and the scraper settles before the bottom piezo checks the dose and permits indexing.</li>
     <li>Fourteen wedge vials, each with 4.0 cc working capacity and a 1 mm clear gap to adjacent vials. Load the assigned contents, seal and sterilize before flight. After dosing and weighing, wipe the rims, reseal and vibration-mix one vial at a time with its bottom piezo.</li>
     <li>One MEMS pressure sensor per lid tracks pressure; record temperature alongside it. Summary packets queue for available relay windows.</li>
    </ul>
   </div>
   <nav className="flex flex-wrap gap-4 font-medium text-sky-800 underline" aria-label="Probe engineering links"><a href="/?view=scad">Open source-derived CAD and drawings</a><a href="/?view=flight&flight=science-experiment#science-experiment-trade-study">Carousel and seal-cleaning trade plus impact limits</a></nav>
  </section>
  <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
   <h2 className="text-xl font-semibold">Modeled impact in three materials</h2>
   <p className="max-w-3xl text-sm text-slate-700">Poncelet and Young are separate estimates of nose depth. The 5 cm sample target is not a pass based on nose depth alone; recovery must be verified at the auger intake. None of these outputs proves survivability or retention.</p>
   <div className="grid gap-3 md:grid-cols-3">
    {sim.penetration.map(c=>{
     const key=c.id==='sand'?'sandResistanceMPa':c.id==='soil'?'soilResistanceMPa':'sandstoneResistanceMPa';
     return <article key={c.id} className="rounded border border-slate-200 bg-slate-50 p-3">
      <h3 className="font-semibold">{c.label}</h3>
      <dl className="my-3 grid grid-cols-2 gap-2 text-sm">
       <div><dt className="text-slate-600">Poncelet</dt><dd>{(c.ponceletDepthM*100).toFixed(2)} cm</dd></div>
       <div><dt className="text-slate-600">Young</dt><dd>{(c.youngDepthM*100).toFixed(2)} cm</dd></div>
       <div><dt className="text-slate-600">Peak load</dt><dd>{c.peakDecelG.toFixed(0)} g</dd></div>
       <div><dt className="text-slate-600">Stop duration</dt><dd>{c.stoppingTimeMs.toFixed(2)} ms</dd></div>
      </dl>
      <ParamSlider label="Bearing resistance" unit="MPa" value={c.resistanceMPa} min={c.id==='sand'?.1:c.id==='soil'?.5:5} max={c.id==='sand'?2:c.id==='soil'?10:40} step={c.id==='sand'?.05:c.id==='soil'?.25:1} onChange={value=>updateSoil({[key]:value})}/>
      {c.exceedsProbeLength&&<p className="mt-2 text-xs text-amber-800">Modeled nose depth exceeds modeled probe length; check the soil and retention assumptions.</p>}
     </article>
    })}
   </div>
  </section>
 </div>;
}
