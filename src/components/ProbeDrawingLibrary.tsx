import { useEffect, useState } from 'react';
import { FileText, Images } from 'lucide-react';

const base = '/assets/current-cad/probe-drawings/';
const style = 'inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-sky-900 hover:border-sky-500';
const assetHref = (name: string) => base + name.split('/').map(encodeURIComponent).join('/');

interface DrawingRow {
  id: string;
  title: string;
  page: number;
  description?: string;
  svg?: string;
}

interface DrawingIndex {
  sourceSha256: string;
  pdf: string;
  drawings: DrawingRow[];
}

export function ProbeDrawingLibrary() {
  const [index, setIndex] = useState<DrawingIndex | null>(null);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState('');
  useEffect(() => {
    const abort = new AbortController();
    fetch(base + 'subassemblies.json', {signal: abort.signal})
      .then(res => {
        if (!res.ok) throw new Error('Drawing index unavailable');
        return res.json();
      }).then((data: DrawingIndex) => {
        if (!data.pdf || !Array.isArray(data.drawings)) throw new Error('Drawing index invalid');
        setIndex(data);
      })
      .catch(() => { if (!abort.signal.aborted) setError(true); });
    return () => abort.abort();
  }, []);

  const needle = query.trim().toLowerCase();
  const rows = index?.drawings.filter(row => [row.title, row.description ?? '', row.id].some(t => t.toLowerCase().includes(needle))) ?? [];
  return <section id="probe-drawing-library" className="scroll-mt-28 space-y-4 rounded-xl border border-slate-200 bg-white p-5" aria-labelledby="probe-drawing-library-title">
    <header>
      <p className="text-xs font-bold tracking-wide text-sky-800">FREYA MECHANICAL REVIEW</p>
      <h2 className="mt-1 text-xl font-bold text-slate-950" id="probe-drawing-library-title">Probe kinematics and subcomponent drawings</h2>
      <p className="mt-2 max-w-4xl text-slate-700">The kinematic drawing shows what moves and what stays fixed. The front, right-side and top views isolate the hardware actually modeled in the common 15-slot, 14-vial OpenSCAD concept. Identical pieces share a drawing.</p>
    </header>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <article className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
        <h3 className="font-bold text-slate-950">Probe kinematic drawing</h3>
        <p className="text-sm text-slate-700">Follow the auger’s 40 mm descent and 24° clockwise index on sheet 1. Sheet 2 shows how the auger rotor sits inside the sloped shield and feeds the 45° scraper chute, underside vibrator, single-vial filling, motor-off settling before weighing, the fixed trailing wiper, and slot-00 closure.</p>
        <div className="flex flex-wrap gap-2">
          <a className={style} href={base + 'probe-kinematics.pdf#page=1'} target="_blank" rel="noreferrer"><FileText size={16} aria-hidden="true"/>Open motion drawing (PDF)</a>
          <a className={style} href={base + 'probe-kinematics.pdf#page=2'} target="_blank" rel="noreferrer"><FileText size={16} aria-hidden="true"/>Open scraper, fill, wipe and seal (PDF)</a>
        </div>
      </article>
      <article className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4" id="probe-first-results">
        <h3 className="font-bold text-slate-950">First-results timeline</h3>
        <p className="text-sm text-slate-700">Follow impact, sampling, the pressure baseline, buffering and first transmission. The clock is a Lab example, not a flight schedule.</p>
        <div className="flex flex-wrap gap-2">
          <a className={style} href={base + 'probe-first-results-timeline.pdf'} target="_blank" rel="noreferrer"><FileText size={16} aria-hidden="true"/>Open timeline (PDF)</a>
          <a className={style} href={base + 'probe-first-results-timeline-preview.png'} target="_blank" rel="noreferrer"><Images size={16} aria-hidden="true"/>Preview timeline</a>
        </div>
      </article>
      <article className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4" id="probe-electrical">
        <h3 className="font-bold text-slate-950">Probe wiring and power</h3>
        <p className="text-sm text-slate-700">See the two 14-channel harnesses, scraper and auger motors, flight computer, controller board, radio, and managed battery or supercapacitor power.</p>
        <div className="flex flex-wrap gap-2">
          <a className={style} href={base + 'probe-electrical.pdf'} target="_blank" rel="noreferrer"><FileText size={16} aria-hidden="true"/>Open wiring drawings (PDF)</a>
          <a className={style} href={base + 'probe-electrical-preview.png'} target="_blank" rel="noreferrer"><Images size={16} aria-hidden="true"/>Preview wiring diagram</a>
        </div>
      </article>
      <article className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
        <h3 className="font-bold text-slate-950">Three-view drawing set</h3>
        <p className="text-sm text-slate-700">{index ? `${index.drawings.length} individual sheets with a shared orientation convention.` : 'Individual sheets with a shared orientation convention.'} Use the list below to go straight to a component.</p>
        <a className={style} href={assetHref(index?.pdf ?? 'probe-three-view-sheets.pdf')} target="_blank" rel="noreferrer"><FileText size={16} aria-hidden="true"/>Open full drawing set (PDF)</a>
      </article>
    </div>
    <article id="animation-master-integration" className="scroll-mt-28 rounded-lg border border-sky-200 bg-sky-50 p-4">
      <h3 className="font-bold text-slate-950">Animation master and integrated prints</h3>
      <p className="my-2 text-sm text-slate-700">The corrected preloaded-vial animation controls arrangement and motions. The print models add drilled shell mounts and wiring grooves, a one-piece carousel carrier, a fixed scraper with an integral motor saddle, and the lid motor mount underneath the crown. Motors, seals, fasteners and wiring are not print solids.</p>
      <div className="flex flex-wrap gap-2">
        <a className={style} href="/?view=science">Play master animation</a>
        <a className={style} href={base + 'probe-integrated-mounts.pdf'} target="_blank" rel="noreferrer">Mounting and wiring schedule (PDF)</a>
        <a className={style} href={base + 'animation-master-trade.md'} download>Read scene crosswalk and COTS trade</a>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {[
          ['carousel_frame','Carousel frame','carousel-print'],
          ['scraper_print','Fixed scraper','scraper-print'],
          ['crown_print','Top-hat crown','crown-tray'],
        ].map(([file,label,sheet])=><span key={file} className="flex flex-wrap items-center gap-2 rounded border bg-white p-2 text-sm">
          <strong>{label}</strong>
          <a className="underline" href={'/assets/current-cad/A/'+file+'.scad'} download>SCAD</a>
          <a className="underline" href={'/assets/current-cad/A/'+file+'.stl'} download>STL</a>
          <a className="underline" href={base+'three-view-'+sheet+'.svg'} target="_blank" rel="noreferrer">Three views</a>
        </span>)}
      </div>
    </article>
    <article id="probe-battery-packaging" className="scroll-mt-28 rounded-lg border border-slate-200 bg-slate-50 p-4">
      <h3 className="font-bold text-slate-950">Per-probe battery packaging</h3>
      <p className="my-2 text-sm text-slate-700">Two transverse primary-cell envelopes and a cradle sit inside the 60 × 57 × 33 mm planning box below the crown. Computer, controller, and radio mounts are shown separately. The cassette is a mechanical concept, not a selected battery pack.</p>
      <div className="flex flex-wrap gap-2">
        <a className={style} href={base + 'probe-battery-fit.pdf'} target="_blank" rel="noreferrer"><FileText size={16} aria-hidden="true"/>Open installation drawing</a>
        <a className={style} href="/assets/current-cad/A/probe_battery.stl" download><Images size={16} aria-hidden="true"/>Download cassette STL</a>
        <a className={style} href="/assets/current-cad/A/probe_battery_cradle.stl" download><Images size={16} aria-hidden="true"/>Download cradle STL</a>
        <a className={style} href="/assets/current-cad/A/probe_power.stl" download><Images size={16} aria-hidden="true"/>Download battery and boards STL</a>
      </div>
    </article>
    <article id="probe-shoulder-reinforcement" className="scroll-mt-28 rounded-lg border border-slate-200 bg-slate-50 p-4">
      <h3 className="font-bold text-slate-950">Integral top-hat reinforcement</h3>
      <p className="my-2 text-sm text-slate-700">Each clamshell half includes six curved triangular gussets. Each rib has a blended lower toe and broad upper foot. The twelve webs are spaced 30° apart, clocked 15° off the service split. The full-ring section is for inspection only; there is no separate gusset part.</p>
      <div className="flex flex-wrap gap-2">
        <a className={style} href={base + 'probe-shoulder-reinforcement.pdf'} target="_blank" rel="noreferrer"><FileText size={16} aria-hidden="true"/>Open shoulder section and rib detail</a>
        <a className={style} href="/assets/current-cad/A/probe_shell_a.stl" download><Images size={16} aria-hidden="true"/>Clamshell half A STL</a>
        <a className={style} href="/assets/current-cad/A/probe_shell_b.stl" download><Images size={16} aria-hidden="true"/>Clamshell half B STL</a>
      </div>
    </article>
    <article id="top-hat-stowage" className="scroll-mt-28 rounded-lg border border-slate-200 bg-slate-50 p-4">
      <h3 className="font-bold text-slate-950">Recessed top-hat stowage</h3>
      <p className="my-2 text-sm text-slate-700">The Ø88 × 17 mm recess stows the folded parachute and shrouds inside a perimeter groove for one piano-wire antenna. Separate breakaway lines anchored inside the carrier top pull out the antenna and the parachute after the probe drops. Packed fit, payout and snag-free deployment are not yet verified.</p>
      <div className="flex flex-wrap gap-2">
        <a className={style} href={base + 'probe-top-hat-stowage.pdf'} target="_blank" rel="noreferrer"><FileText size={16} aria-hidden="true"/>Open labeled stowage plan</a>
        <a className={style} href={base + 'probe-top-hat-stowage.pdf#page=2'} target="_blank" rel="noreferrer"><FileText size={16} aria-hidden="true"/>Open breakaway sequence drawing</a>
        <a className={style} href={base + 'probe-three-view-sheets.pdf#page=41'} target="_blank" rel="noreferrer"><FileText size={16} aria-hidden="true"/>Open recessed tray drawing</a>
        <a className={style} href={base + 'probe-three-view-sheets.pdf#page=44'} target="_blank" rel="noreferrer"><FileText size={16} aria-hidden="true"/>Open stowed assembly views</a>
        <a className={style} href={base + 'feature-disposition.md'} download><FileText size={16} aria-hidden="true"/>Download feature disposition</a>
      </div>
    </article>
    <article id="mission-component-views" className="scroll-mt-28 rounded-lg border border-slate-200 bg-slate-50 p-4">
      <h3 className="font-bold text-slate-950">Capsule, carrier, and mortar component views</h3>
      <p className="my-2 text-sm text-slate-700">Native front, right, and top projections of selected components for each configuration. Grouped envelopes are not a complete fabricated-parts register or full assembly STL release. For the detached reentry module, the existing ten-nozzle detail remains the verified CAD export.</p>
      <div className="flex flex-wrap gap-2">
        {['A','B'].map(config => <a key={config} className={style} href={`/assets/current-cad/mission-drawings/${config}/mission-component-views.pdf`} target="_blank" rel="noreferrer"><FileText size={16} aria-hidden="true"/>Configuration {config} views</a>)}
      </div>
    </article>
    <figure id="scraper-collection-shield" className="scroll-mt-28 overflow-hidden rounded-lg border border-slate-200 bg-white">
      <a href="/assets/probe-cutaways/feed.webp" target="_blank" rel="noreferrer">
        <img src="/assets/probe-cutaways/feed.webp" loading="lazy" width={1104} height={718} className="mx-auto max-h-[32rem] w-full object-contain" alt="Close-up of the auger rotor seated in the sloped collection shield, the 45-degree feed chute, and one open receiving vial."/>
      </a>
      <figcaption className="border-t border-slate-200 px-3 py-2 text-sm text-slate-600">The auger turns through the stationary shield. Grains shed above the inlet and are guided down the 45° chute. <a className="font-semibold underline" href={base + 'three-view-scraper-rotor.svg'} target="_blank" rel="noreferrer">Auger, scraper and vial three-view drawing</a> · <a className="font-semibold underline" href={base + 'three-view-scraper-shield.svg'} target="_blank" rel="noreferrer">Shield detail</a></figcaption>
    </figure>
    <figure className="overflow-hidden rounded-lg border border-slate-200 bg-white" aria-label="Scraper, fill, wipe and seal motion detail">
      <a href={base + 'probe-kinematics.pdf#page=2'} target="_blank" rel="noreferrer" aria-label="Open full-size scrape, fill, wipe and seal drawing">
        <img src={base + 'probe-handling-motions.png'} loading="lazy" width={1737} height={1228} className="mx-auto max-h-[36rem] w-full object-contain" alt="Four close-ups show the rotating auger shedding grains into a sloped collection shield with a fixed scraper and eccentric-weight motor, one parked vial being filled and weighed after settling, the ring turning under the fixed wiper, and the guided lid lowering individual seals."/>
      </a>
      <figcaption className="border-t border-slate-200 px-3 py-2 text-sm text-slate-600">Sheet 2 · Keep the cover open: pulse during each fill, stop and settle, weigh, then index. After the final check, make a final clockwise wipe with the motor off, park slot 00, and close all 14 vials together.</figcaption>
    </figure>
    <figure className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <a href={base + 'probe-kinematics.pdf'} target="_blank" rel="noreferrer" aria-label="Open full-size probe kinematic drawing">
        <img src={base + 'probe-kinematics.png'} loading="lazy" width={1737} height={1228} className="mx-auto max-h-[36rem] w-full object-contain" alt="Three probe states: stowed at the head datum, auger advanced 40 mm with lid raised, and lid closing after carousel indexing; top view shows 14 numbered stations."/>
      </a>
      <figcaption className="border-t border-slate-200 px-3 py-2 text-sm text-slate-600">Motion preview. Open the PDF to read dimensions and verification notes at full size.</figcaption>
    </figure>
    <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950"><strong>Concept review, not fabrication drawings.</strong> The integrated tool clears the parked lid relief in nominal geometry. This does not verify cold fit, wipe cleanliness, seal compression or independent protection of no-regolith controls. Unselected hardware is shown only as a packaging envelope.</p>
    {!index && !error && <p role="status" className="text-sm text-slate-600">Loading the component index…</p>}
    {error && <p role="alert" className="text-sm text-amber-900">The component index did not load. You can still open the full PDF above.</p>}
    {index && <details className="rounded-lg border border-slate-200 p-3" open>
      <summary className="cursor-pointer font-semibold text-slate-950">Find an individual drawing</summary>
      <label className="mt-3 block text-sm font-medium text-slate-700">Filter by component
        <input className="mt-1 block w-full max-w-sm rounded border border-slate-300 px-3 py-2" type="search" placeholder="e.g., auger, chute, vial" value={query} onChange={e=>setQuery(e.target.value)}/>
      </label>
      {rows.length === 0 ? <p className="mt-3 text-sm text-slate-600" role="status">No components match that search.</p> :
      <ul className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3" aria-label="Individual probe drawings">
        {rows.map(row => <li className="rounded border border-slate-200 p-3" key={row.id}>
          <p className="text-sm font-semibold text-slate-950">{row.title}</p>
          {row.description && <p className="mt-1 text-sm text-slate-600">{row.description}</p>}
          <div className="mt-2 flex flex-wrap gap-3 text-sm font-medium text-sky-800 underline">
            <a href={`${assetHref(index.pdf)}#page=${row.page}`} target="_blank" rel="noreferrer" aria-label={`Open ${row.title} in PDF on page ${row.page}`}>PDF p. {row.page}</a>
            {row.svg && <a className="inline-flex items-center gap-1" href={assetHref(row.svg)} download aria-label={`Download SVG for ${row.title}`}><Images size={14} aria-hidden="true"/>SVG</a>}
          </div>
        </li>)}
      </ul>}
      <p className="mt-3 break-all text-xs font-mono text-slate-500">Probe OpenSCAD SHA-256: {index.sourceSha256}</p>
    </details>}
  </section>;
}
