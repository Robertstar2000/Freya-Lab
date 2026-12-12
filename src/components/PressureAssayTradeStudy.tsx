import React from 'react';

import { PRESSURE_ASSAY_IMPACT, PRESSURE_ASSAY_REFERENCE, PRESSURE_ASSAY_TRADES, SANDSTONE_SENSITIVITY } from '../data/pressureAssayTrades';

const thousands = (n:number) => new Intl.NumberFormat('en-US',{maximumFractionDigits:0}).format(n);
const dataBase='/assets/trades/14-vial/';
const sourceCommit='https://github.com/Robertstar2000/Freya-Lab/blob/513c886f12f8affb8cddf8959153834d02016ae4/src/physics/flightEngine.ts';

export function PressureAssayTradeStudy() {
  const peakRange = SANDSTONE_SENSITIVITY.map(row=>row.peakDecelG);
  const depthRange = SANDSTONE_SENSITIVITY.map(row=>row.ponceletDepthM*1000);
  return <section id="science-experiment-trade-study" className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 scroll-mt-32">
    <p className="text-sm font-semibold text-sky-800">2029 PRECURSOR · DECEMBER 12 PROBE BASELINE</p>
    <h2 className="text-2xl font-bold">14-vial pressure assay and impact-survival trade study</h2>
    <p>Adopt the single-ring wedge carousel as the engineering baseline, not as a flight release. Fourteen 4.0 cc working charges fit on paper with separate pressure sensors and room for the center auger. The unresolved questions are structural shock survival, physical sample access, full mechanism fit, and calibration.</p>
    <figure className="rounded-lg border border-slate-200 p-3">
      <img className="mx-auto w-full max-w-3xl" src={dataBase+'carousel-packaging.png'} alt="Top plan of the 14-vial ring and longitudinal section showing the lower drive, bottom piezos, liftable pressure-sensor lids, and stationary sleeve with a rotating central auger"/>
      <figcaption className="mt-2 text-sm text-slate-600">Nominal plan and section. Sensors, seals and supports are packaging envelopes. For the current model, use the OpenSCAD and CAD downloads.</figcaption>
    </figure>
    <div className="grid gap-3 lg:grid-cols-2">
      {PRESSURE_ASSAY_TRADES.map(({title,selected,trade,verify})=><article key={title} className="space-y-2 rounded border border-slate-200 p-4">
        <h3 className="text-lg font-semibold">{title}</h3>
        <p><strong>Current approach:</strong> {selected}</p>
        <p><strong>Trade:</strong> {trade}</p>
        <p><strong>Verify:</strong> {verify}</p>
      </article>)}
    </div>
    <section className="space-y-2" aria-labelledby="assay-impact-screen">
      <h3 id="assay-impact-screen" className="text-lg font-semibold">Baseline impact cases</h3>
      <p>Reference run: {PRESSURE_ASSAY_REFERENCE.probeKg.toFixed(2)} kg probe, Ø65 mm body, 5° incidence from surface normal, {PRESSURE_ASSAY_REFERENCE.speedMps.toFixed(2)} m/s impact. The lab’s rigid-body Poncelet and empirical Young models produce different nose-depth estimates; neither predicts shock at the sensors.</p>
      <div className="grid gap-2 sm:grid-cols-3">
        {PRESSURE_ASSAY_IMPACT.map(row=><div className="rounded border border-sky-100 bg-sky-50 p-3" key={row.id}>
          <p className="font-semibold">{row.label}</p>
          <p>{thousands(row.peakDecelG)} g modeled peak</p>
          <p className="text-sm">Nose depth: {(row.ponceletDepthM*1000).toFixed(1)} mm Poncelet / {(row.youngDepthM*1000).toFixed(1)} mm Young</p>
        </div>)}
      </div>
      <p>With sandstone resistance varied across 9, 18 and 36 MPa and impact speed across 40, {PRESSURE_ASSAY_REFERENCE.speedMps.toFixed(2)} and 60 m/s, the nine cases span {thousands(Math.min(...peakRange))}–{thousands(Math.max(...peakRange))} g and about {thousands(Math.min(...depthRange))}–{thousands(Math.max(...depthRange))} mm Poncelet depth. These are sensitivity bounds, not environmental bounds. The {thousands(PRESSURE_ASSAY_REFERENCE.axialScreenG)} g engineering screen is not proof of survival.</p>
    </section>
    <nav aria-label="Assay trade links" className="flex flex-wrap gap-x-4 gap-y-2 font-medium text-sky-800 underline">
      <a href={dataBase+'design-and-impact-review.pdf'}>Read the design and impact review (PDF)</a>
      <a href={dataBase+'impact-sensitivity.csv'} download>Download model cases (CSV)</a>
      <a href={sourceCommit}>FREYA model source</a>
      <a href="https://standards.nasa.gov/node/791">NASA shock verification reference</a>
      <a href="/?view=scad#live-probe-drawings">Open the CAD and OpenSCAD downloads</a>
      <a href="/?view=science&science=assay">Open the pressure simulation</a>
      <a href="/?view=science">Open the probe animation</a>
      <a href="/?view=requirements">Open governing requirements</a>
    </nav>
  </section>;
}
