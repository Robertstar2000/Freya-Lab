import React, {useRef} from 'react';

const chapters = [
  {at: 0, title: 'Overview', note: 'Watch five reactors receive soil one at a time, then follow the paired liquid connections through the selected circuit.'},
  {at: 5, title: 'Auger and fill', note: 'Both docks stay retracted. The auger lifts soil to the chute while the rotor is stopped. Each reactor starts at 25% prefill and reaches 65% total before the rotor indexes. At that level, the remaining 35% headspace is Mars atmosphere. T6 and T7 stay sealed.'},
  {at: 8.6, title: 'Mix and estimate mass', note: 'The wall-mounted transducer on the selected reactor pulses to mix. After settling, it reads the resonance response. Mass is inferred from calibration, not measured directly by the probe animation.'},
  {at: 38, title: 'Lock and dock', note: 'The rotor returns to its keyed position and locks before the top and bottom plates seat. The flexible lines do not wind around the rotor.'},
  {at: 45, title: 'Hold', note: 'The simulated hold can run up to 72 hours. Reaching the time alone never opens the electric valve.'},
  {at: 51, title: 'Filtered transfer', note: 'After a valid command and both seal confirmations, clean liquid enters the top. Filtered liquid leaves the bottom pickup, climbs to the lab-on-chip and remains contained.'},
  {at: 60, title: 'Isolate', note: 'The valve closes when transfer ends or an interlock is lost. The rotor cannot move while the docks are mated.'},
];

export function InertProbeWalkthrough(){
  const video = useRef<HTMLVideoElement>(null);
  const go = (at: number)=>{
    const v=video.current;if(!v)return;
    v.currentTime=at;void v.play().catch(()=>{});
  };
  return <section aria-labelledby="r10-guided-title" id="r10-walkthrough" className="rounded-xl border border-slate-300 bg-white p-4 sm:p-6">
    <p className="text-xs font-bold uppercase tracking-wider text-sky-700">Config A · R10 · 65 seconds</p>
    <h2 id="r10-guided-title" className="mt-1 text-2xl font-bold text-slate-900">Watch the auger fill and transfer sequence</h2>
    <p className="my-3 text-slate-700">Watch the auger lift soil and fill five numbered reactors from 25% to 65%, one at a time. At 65% fill, the remaining 35% headspace is Mars atmosphere. Each reactor has a transducer: see it pulse to mix, then read resonance to estimate mass. The animation then follows the paired docks and filtered transfer. This is a simplified concept walkthrough. The separate R08 interactive simulator remains a historical reference. Time is compressed and the video has on-screen captions.</p>
    <video ref={video} aria-label="FREYA R10 guided probe sequence animation" className="block w-full rounded-lg bg-slate-950" width="1280" height="720" controls playsInline preload="metadata" poster="./r08/r10-media/FREYA_R10_Fitted_Labels_Poster.jpg">
      <source src="./r08/r10-media/FREYA_R10_Fitted_Labels.mp4" type="video/mp4" />
      <a href="./r08/r10-media/FREYA_R10_Fitted_Labels.mp4">Download the MP4 walkthrough</a>
    </video>
    <nav className="mt-4 flex flex-wrap gap-2" aria-label="Animation chapters">
      {chapters.map(x=><button type="button" className="min-h-11 rounded-md border border-sky-300 bg-sky-50 px-3 font-semibold text-sky-950 focus-visible:outline-2 focus-visible:outline-offset-2" key={x.at} onClick={()=>go(x.at)}>{x.title}</button>)}
    </nav>
    <nav className="mt-3 flex flex-wrap gap-2" aria-label="Jump to a reactor fill">
      {[1, 2, 3, 4, 5].map((n)=><button type="button" className="min-h-11 rounded-md border border-amber-300 bg-amber-50 px-3 font-semibold text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2" key={n} onClick={()=>go(5+(n-1)*6.6)}>Reactor {n}</button>)}
    </nav>
    <details className="mt-3 text-sm text-slate-700"><summary className="min-h-11 cursor-pointer py-3 font-semibold">Read the animation transcript</summary>
      <ol className="list-decimal space-y-2 pl-6">{chapters.map(x=><li key={x.at}><strong>{x.title}: </strong>{x.note}</li>)}</ol>
    </details>
  </section>;
}
