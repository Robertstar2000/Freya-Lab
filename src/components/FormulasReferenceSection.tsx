import React, { useMemo, useState } from 'react';
import { BookOpen, Database, ExternalLink, Sigma } from 'lucide-react';
import { useFreya } from '../context/FreyaContext';
import { buildLiveFormulas, PHYSICAL_CONSTANTS, type LiveFormulaCard } from '../physics/formulasCatalog';
import simulationSources from '../data/simulation_sources.json';

const DISCIPLINES: ('All' | LiveFormulaCard['discipline'])[] = [
  'All',
  'Orbital & Propulsion',
  'Aerothermal & TPS',
  'SCAD & Mass Budget',
  'Penetration & Science',
  'RF Link',
];

export const FormulasReferenceSection: React.FC = () => {
  const { state, sim } = useFreya();
  const [discipline, setDiscipline] = useState<'All' | LiveFormulaCard['discipline']>('All');

  const formulas = useMemo(() => buildLiveFormulas(state, sim).filter(formula => !['EQ-05B','EQ-12'].includes(formula.id)), [state, sim]);
  const allSources = useMemo(() => {
    const base = Array.isArray(simulationSources)
      ? (simulationSources as [string, string, string][])
      : (Object.values(simulationSources as Record<string, string[]>) as [string, string, string][]);
    return base.filter(row=>!/(isotope|scintillator|spectroscop|microfluid|SiPM|chip|72.hour)/i.test(row.join(' ')));
  }, []);
  const filteredConstants =
    discipline === 'All' ? PHYSICAL_CONSTANTS : PHYSICAL_CONSTANTS.filter((c) => c.discipline === discipline);
  const filteredFormulas =
    discipline === 'All' ? formulas : formulas.filter((f) => f.discipline === discipline);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-slate-500">
            Engineering model · Live equations and constants
          </div>
          <h2 className="mt-1 text-xl font-semibold text-slate-900">
            Physical Constants, Governing Calculations &amp; Data Sources (Config {state.configKey})
          </h2>
        </div>
        <div className="flex flex-wrap gap-1">
          {DISCIPLINES.map((d) => (
            <button
              key={d}
              onClick={() => setDiscipline(d)}
              className={`px-2.5 py-1 text-xs font-medium ${
                discipline === d
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {d}
            </button>
          ))}
        </div>
      </div>

      {/* Live Governing Equations Grid */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Sigma className="h-4 w-4 text-orange-600" />
          <span>Model Equations &amp; Live Numerical Evaluation ({filteredFormulas.length})</span>
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filteredFormulas.map((eq) => (
            <div key={eq.id} className="border border-slate-200 bg-white p-4 space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-orange-700">{eq.id}</span>
                  <h3 className="text-sm font-semibold text-slate-900">{eq.title}</h3>
                </div>
                <span className="font-mono text-[11px] text-slate-500">{eq.discipline}</span>
              </div>

              <div className="border border-slate-200 bg-slate-950 px-3 py-2 font-mono text-xs text-amber-300 overflow-x-auto">
                {eq.symbolic}
              </div>

              <div className="text-[11px] font-mono text-slate-500">{eq.variables}</div>

              <div className="border-t border-slate-100 pt-2 space-y-1 font-mono text-xs">
                <div className="text-slate-600">
                  <span className="text-slate-400">Inputs: </span>
                  {eq.substituted}
                </div>
                <div className="font-semibold text-slate-900 tabular-nums">
                  <span className="text-emerald-700">Live Output: </span>
                  {eq.liveResult}
                </div>
              </div>

              <p className="text-xs leading-relaxed text-slate-600">{eq.explanation}</p>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] font-mono text-slate-500">
                <span>Engineering model · not a requirement disposition</span>
                <span>Ref: {eq.heritageRef}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Physical Constants Registry */}
      <div className="border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <BookOpen className="h-4 w-4 text-orange-600" />
            <span>Authoritative Physical Constants ({filteredConstants.length})</span>
          </div>
          <span className="font-mono text-[11px] text-slate-500">SI Units · JPL / NIST / NASA Heritage</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50/60 font-mono text-[11px] uppercase text-slate-500">
              <tr>
                <th className="px-3 py-2">Symbol</th>
                <th className="px-3 py-2">Constant</th>
                <th className="px-3 py-2">Value</th>
                <th className="px-3 py-2">Units</th>
                <th className="px-3 py-2">Authoritative Source</th>
                <th className="px-3 py-2">Simulation Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredConstants.map((c) => (
                <tr key={c.symbol} className="hover:bg-slate-50/70">
                  <td className="px-3 py-2 font-mono font-semibold text-orange-700 whitespace-nowrap">{c.symbol}</td>
                  <td className="px-3 py-2 font-medium text-slate-900">{c.name}</td>
                  <td className="px-3 py-2 font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">{c.value}</td>
                  <td className="px-3 py-2 font-mono text-slate-600 whitespace-nowrap">{c.units}</td>
                  <td className="px-3 py-2 text-slate-600">{c.source}</td>
                  <td className="px-3 py-2 text-slate-600">{c.explanation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Authoritative Data Sources & Technical Citations Registry */}
      <div className="border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Database className="h-4 w-4 text-amber-700" />
            <span>Authoritative Data Sources &amp; Technical Citations ({allSources.length})</span>
          </div>
          <span className="font-mono text-[11px] text-slate-500">NASA NTRS · JPL · COSPAR · CCSDS · AIAA</span>
        </div>
        <div className="divide-y divide-slate-100">
          {allSources.map(([id, citation, url]) => (
            <div key={id} className="px-4 py-2.5 flex items-start justify-between gap-4 text-xs hover:bg-slate-50/70">
              <div>
                <span className="font-mono font-semibold text-slate-900 mr-2">[{id}]</span>
                <span className="text-slate-700 leading-relaxed">{citation}</span>
              </div>
              {url && (
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[11px] text-sky-700 hover:underline whitespace-nowrap shrink-0 mt-0.5"
                >
                  Reference <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
