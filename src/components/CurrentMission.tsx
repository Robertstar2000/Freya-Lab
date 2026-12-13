import React from 'react';
import { useFreya } from '../context/FreyaContext';
import { GROUND_SCIENCE_CUES } from '../physics/groundSciencePlayback';
import { TIMELINE_PHASES } from '../physics/flightEngine';
import { ROLL_CASES } from '../physics/attitudeLayout';

const card='rounded-xl border border-slate-200 bg-white p-5';
const link='font-semibold text-sky-800 underline underline-offset-4';
const phases=[
 ['Rideshare and separate','A candidate host delivers FREYA to Mars. The parking-orbit case modeled here starts at 400 km. Cold gas clears the host and telemetry begins.'],
 ['Orient','Use optical references, an IMU and the proposed ML navigation to set the retrograde attitude.'],
 ['Deorbit and jettison','Complete the retrograde burn, orient heat-shield forward and discard the expendable reentry module before atmospheric entry.'],
 ['Passive entry','The ablative forebody, external shape and low center of gravity provide passive entry stability and deceleration in the model.'],
 ['Extract carrier','Eject the cover and use the carrier chute to extract the carrier. Discard the aeroshell and transfer telemetry to the probes.'],
 ['Release probes','Release the probes in sequence and deploy their drogue chutes.'],
 ['Impact and sample','Deliver the probe nose-first with a top hat and harpoon fins. After impact, target regolith from at least 5 cm below the surface. Default sandstone modeling falls short.'],
 ['Run the pressure experiment','Dose and weigh each sample vial before indexing. Brush rims, reseal the 14 preloaded vials, vibration-mix each vial and log pressure and temperature. The medium is sealed and sterilized before flight.'],
 ['Relay results','Transmit buffered pressure summaries through the selected Mars relay when an Earth contact is available. Relay selection is open.'],
] as const;

const config=[
 {id:'A',year:2029,mission:'FREYA science mission',vehicles:1,probes:3,mass:20,diameter:.8,chute:1.5,propulsion:'Solid retro motor',payload:'Three identical 14-vial pressure-assay probes, 2 kg design target each; the revised mass budget is not closed.'},
 {id:'B',year:2031,mission:'Expanded science mission',vehicles:2,probes:7,mass:40,diameter:1.1,chute:2,propulsion:'Hybrid retro engine',payload:'Seven probes per capsule in two payload sets (3 + 4). Experiment assignments and individual probe allocations remain open.'},
] as const;

function RollLayout(){
 return <section className={card+' space-y-3'} aria-label="Ten-thruster control layout">
   <h2 className="text-xl font-bold">Ten-thruster attitude-control layout</h2>
   <p>Four tangential nozzles form two roll stations 180° apart. Each station has two opposite-facing nozzles; each roll command fires one nozzle at each station.</p>
   <div className="grid gap-3 sm:grid-cols-2">
    {ROLL_CASES.map(entry=><figure key={entry.name} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
     <figcaption className="font-semibold">{entry.name} pair</figcaption>
     <svg viewBox="0 0 220 125" className="mx-auto w-full max-w-[260px]" role="img" aria-label={entry.name+" roll pair with opposite thrust at the two stations"}>
      <circle cx="110" cy="62" r="39" fill="#e0edf5" stroke="#406076" strokeWidth="2"/>
      <text x="110" y="66" textAnchor="middle" fill="#213749" fontSize="10">VIEW FROM +Z</text>
      {entry.firings.map(({stationY,thrustX})=>{
       const y=62-39*stationY,end=110+65*thrustX;
       return <g key={stationY}>
        <circle cx="110" cy={y} r="5" fill="#086b71"/>
        <text x="108" y={y+(stationY===1?-9:18)} textAnchor="middle" fontSize="9" fill="#23485c">{stationY===1?'+Y station':'−Y station'}</text>
        <path d={`M110 ${y}H${end}m${-8*thrustX} -5 l${8*thrustX} 5 l${-8*thrustX} 5`} fill="none" stroke="#08757e" strokeWidth="2.5"/>
       </g>;
      })}
     </svg>
    </figure>)}
   </div>
   <p className="text-sm text-slate-700">Arrows show thrust on the vehicle, opposite the exhaust direction. The other six nozzles are assigned to X/Y translation and attitude changes about the other axes. Confirm mounting, plume clearance, plumbing and control authority before flight.</p>
 </section>;
}

export function CurrentMissionBrief(){
 return <article className="space-y-5">
  <header className={card+' space-y-3'}>
   <p className="text-xs font-bold tracking-wide text-sky-800">GOVERNING MISSION CONCEPT · DECEMBER 10</p>
   <h1 className="text-3xl font-bold">FREYA Mars mission</h1>
   <p className="max-w-3xl text-slate-700">The 2029 mission would demonstrate Mars entry, descent, serial probe delivery and a one-sol regolith-reactivity assay if the delivered probes survive and recover samples. The 2031 mission would use the delivery lessons to compare an expanded experiment set across multiple sites. Planning years are not launch commitments.</p>
   <nav className="flex flex-wrap gap-4" aria-label="Current mission tools"><a className={link} href="/?view=mission-sim">Open Mission Sim</a><a className={link} href="/?view=science">Open probe animation</a><a className={link} href="/?view=flight&flight=trades">Review open trades</a><a className={link} href="/?view=requirements">Governing requirements</a></nav>
  </header>
  <section className="grid gap-4 md:grid-cols-2" aria-label="Governing mission configurations">
   {config.map(p=><div key={p.id} className={card+' space-y-2'}><p className="text-xs font-semibold text-sky-800">CONFIG {p.id} · {p.year}</p><h2 className="text-xl font-bold">{p.mission}</h2>
    <dl className="grid grid-cols-2 gap-2 text-sm"><div><dt className="text-slate-600">Capsules</dt><dd className="font-semibold">{p.vehicles} × Ø{p.diameter.toFixed(1)} m</dd></div><div><dt className="text-slate-600">Mass</dt><dd className="font-semibold">{p.mass} kg per capsule{p.id==='A'?' at retro burn':''}</dd></div><div><dt className="text-slate-600">Probes</dt><dd className="font-semibold">{p.probes} per capsule · {p.vehicles*p.probes} total</dd></div><div><dt className="text-slate-600">Carrier chute</dt><dd className="font-semibold">Ø{p.chute.toFixed(1)} m nominal</dd></div></dl>
    <p>{p.propulsion}. Both configurations require ten cold-gas thrusters for full attitude control. The installed layout, plumbing and control allocation still need verification.</p><p className="text-sm text-slate-700">{p.payload}</p>
   </div>)}
  </section>
  <RollLayout/>
  <section className={card+' space-y-3'}><h2 className="text-xl font-bold">Mission sequence</h2><ol className="grid gap-2 md:grid-cols-3">{TIMELINE_PHASES.map((phase,i)=><li className="rounded border border-slate-200 p-3" key={phase.id}><h3 className="font-semibold">{String(i+1).padStart(2,'0')} · {phases[i][0]}</h3><p className="mt-1 text-sm text-slate-700">{phases[i][1]}</p></li>)}</ol>
   <p className="text-sm text-slate-700">The lab animation shows one representative entry vehicle at a time. In Config B the seven shown probe tracks are for one capsule, not the complete fourteen-probe mission.</p>
  </section>
  <section className={card+' space-y-3'}><h2 className="text-xl font-bold">2029 probe and surface operations</h2>
   <p>The nominal 298 mm probe retains a Ø65 mm lower barrel and Ø100 mm top hat. It carries fourteen wedge vials in fifteen 24° slots. One empty bay provides clearance for the fixed scraper and wiper. Each 98 mm cavity supports a 4.0 cc working charge and at least 0.4 cc target headspace. The demonstration uses five D/L pairs, formate, a null control, an Abiotic comparison and a Procedural blank; these are not validated formulations. The probe uses one groove-stowed piano-wire antenna. Separate carrier-roof breakaway lines extract the antenna and the folded drogue only after the probe drops. Antenna performance and relay are unverified.</p>
   <p>The printed carbon-composite shell and stationary sleeve around the auger form the concept load path; the rotating screw does not carry the primary impact load. The 10,000 g screen does not qualify the hardware. <a className={link} href="/?view=flight&flight=science-experiment#science-experiment-trade-study">Review the clockwise carousel, wiper and impact trade</a> or <a className={link} href="/?view=scad#probe-first-results">open the first-results timeline</a>.</p>
   <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{(Object.entries(GROUND_SCIENCE_CUES)).map(([id,[title,detail]])=><li className="rounded bg-slate-50 p-2 text-sm" key={id}><strong>{title}</strong><p>{detail}</p></li>)}</ol>
   <p className="text-sm text-slate-700">Relay windows in the animations are illustrative, not scheduled contacts. A pressure difference does not identify a gas or establish a biological cause.</p>
  </section>
 </article>;
}

export function CurrentMissionTrades(){
 const {state,sim}=useFreya();
 const {mission:m,flight:f}=state;
 const extract=sim.entry;
 const depths=sim.penetration.map(p=>p.ponceletDepthM*100);
 const impact=sim.descent?.probes.map(p=>p.impactSpeedMps);
 const range=impact?.length?`${Math.min(...impact).toFixed(1)}–${Math.max(...impact).toFixed(1)} m/s`:'Not produced';
 const rows=[
  ['Arrival and entry targeting',`Case assumes ${m.orbitKm.toFixed(0)} km parking orbit; modeled burn delivers ${sim.deliveredDv.toFixed(1)} m/s. ${sim.coast.reached?'Modeled entry interface reached.':'Modeled entry interface not reached.'}`,'Compare parking-orbit vs direct arrival only once the host injection state exists. Confirm trajectory dispersion, attitude knowledge, ignition and jettison windows.'],
  ['Propulsion and attitude',`Config ${state.configKey} models a ${state.configKey==='A'?'solid':'hybrid'} retro burn and ${(sim.gas.initialKg*1000).toFixed(1)} g stored N₂ at ${f.tankBar.toFixed(0)} bar.`,'The required arrangement is four tangential roll nozzles at two opposed stations plus six X/Y and off-axis nozzles. Verify placement and control authority. Confirm finite-burn performance, valve routing, tanks and fault cases. Model allocation is not an as-built mass or motor selection.'],
  ['Thermal protection and stability',sim.thermalSoak?`Model predicts ${sim.thermalSoak.minRemainingMm.toFixed(1)} mm residual TPS and ${sim.thermalSoak.peakBulkC.toFixed(0)} °C maximum bulk temperature.`:'No thermal-soak result for this trajectory.','Compare material and thickness against heating, mass distribution, uncertainty and bondline limits. Select and qualify the thermal stack with tests.'],
  ['Carrier extraction and descent',extract?.reached?`At the model gate: Mach ${extract.extractionMach.toFixed(2)} and ${extract.extractionQPa.toFixed(0)} Pa. Model carrier chute Ø${m.pcmChuteM.toFixed(1)} m; probe drogue Ø${m.probeChuteM.toFixed(2)} m.`:'No completed model extraction point in this trajectory.','Compare deployment load, inflation and clearance for each configuration. Neither an envelope check nor the animation qualifies the actual chute.'],
  ['Impact and sample access',`Tracked impact speed ${range}. Model nose depths: sand ${depths[0]?.toFixed(1)??'—'}, duricrust ${depths[1]?.toFixed(1)??'—'}, sandstone ${depths[2]?.toFixed(1)??'—'} cm.`,'Compare chute size, soil resistance and impact shock against survival and actual sample recovery. Predicted nose depth is not a measurement of the depth from which the auger collected sample.'],
  ['Assay readout and endurance','2029: 14 vials, per-vial resonance cutoff before indexing, then seal and vibration-mix the preloaded contents. Log lid-mounted MEMS pressure and sample temperature. Model mass and relay windows are synthetic.','Confirm tare and headspace cutoff, pressure sensitivity, temperature, leakage, contamination controls and one-sol battery/thermal margins. The 2031 payload assignments are not frozen.'],
  ['Communications and data return',`Modeled UHF link margin ${sim.linkEval.linkMarginDb.toFixed(1)} dB at ${m.rangeKm.toFixed(0)} km using inherited demo link inputs, not a qualified antenna result.`,'Select relay service; verify interfaces, contact geometry, link uncertainty and complete data return. A positive model budget is not a service commitment.'],
  ['Mass, packaging and test','2029: 20 kg at retro burn including expendable module, capsule and three probes; 2031: 40 kg per capsule. The 14-vial hardware mass is not closed; assay masses remain carried planning allowances.','Close the build-specific mass and center-of-gravity ledger, event-specific jettisoned mass, independent seals and post-impact operation. Do not attribute mass savings or flight closure to modeled parts.'],
 ] as const;
 return <article className="space-y-5">
  <header className={card+' space-y-3'}><p className="text-xs font-bold tracking-wide text-sky-800">CURRENT DECISIONS · DECEMBER 12 PROBE BASELINE</p><h1 className="text-3xl font-bold">FREYA trade studies</h1><p className="max-w-3xl text-slate-700">The decision register identifies what to compare and what would close each trade. Blue-column figures come from the selected lab case and change with model inputs. No trade is presented as hardware qualification.</p>
   <nav className="flex flex-wrap gap-4" aria-label="Trade study links"><a className={link} href="/?view=flight">Flight &amp; EDL screens</a><a className={link} href="/?view=flight&flight=science-experiment#science-experiment-trade-study">Pressure assay trade</a><a className={link} href="/?view=scad">Probe CAD</a><a className={link} href="/?view=requirements">Governing requirements</a></nav>
  </header>
  <section className={card+' space-y-3'}><h2 className="text-xl font-bold">Modeled inputs and open decisions · Config {state.configKey}</h2>
   <div className="space-y-3">{rows.map(([name,estimate,open],i)=><section className="rounded border border-slate-200 md:grid md:grid-cols-[.7fr_1.2fr_1.2fr]" key={name}><h3 className="p-3 font-semibold">{String(i+1).padStart(2,'0')} · {name}</h3><p className="bg-sky-50 p-3 text-sm text-slate-800"><strong>Modeled or governing input:</strong> {estimate}</p><p className="p-3 text-sm text-slate-800"><strong>Open trade and evidence:</strong> {open}</p></section>)}</div>
  </section>
 </article>;
}
