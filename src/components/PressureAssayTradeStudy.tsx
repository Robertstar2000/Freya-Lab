import React from 'react';

import { PRESSURE_ASSAY_TRADES } from '../data/pressureAssayTrades';

export function PressureAssayTradeStudy() {
  return <section id="science-experiment-trade-study" className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 scroll-mt-32">
    <p className="text-xs font-semibold text-sky-800">2029 PRECURSOR · DECEMBER 10 BASELINE</p>
    <h2 className="text-2xl font-bold">Twelve-vial pressure assay trade study</h2>
    <p>Current design rationale and open verification work. No hardware qualification or validated detection limit is claimed.</p>
    <div className="grid gap-3 lg:grid-cols-3">
      {PRESSURE_ASSAY_TRADES.map(({title,selected,trade,verify})=><article key={title} className="space-y-2 rounded border border-slate-200 p-4">
        <h3 className="font-semibold">{title}</h3>
        <p><strong>Current approach:</strong> {selected}</p>
        <p><strong>Trade:</strong> {trade}</p>
        <p><strong>Verify:</strong> {verify}</p>
      </article>)}
    </div>
    <nav aria-label="Assay trade links" className="flex flex-wrap gap-4 text-sm font-medium text-sky-800 underline">
      <a href="/?view=science&science=assay">Open the pressure simulation</a>
      <a href="/?view=science">Open the probe animation</a>
      <a href="/?view=requirements">Open governing requirements</a>
    </nav>
  </section>;
}
