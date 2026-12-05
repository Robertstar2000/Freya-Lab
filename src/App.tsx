import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, FileArchive, Loader2, X } from 'lucide-react';
import {
  FreyaProvider,
  useFreya,
  type ActiveWorkspaceView,
  type FlightSubTab,
  type ScienceSubTab,
} from './context/FreyaContext';
import { MissionOverviewView } from './components/MissionOverviewView';
import { ScadGeometrySection } from './components/ScadGeometrySection';
import { R08CadLibrary } from './components/R08CadLibrary';
import { FlightEdlSection } from './components/FlightEdlSection';
import { ProbeScienceSection } from './components/ProbeScienceSection';
import { ScienceAssaySimulation } from './components/ScienceAssaySimulation';
import { LabOnChipSection } from './components/LabOnChipSection';
import { ProbeSequenceAnimation } from './components/ProbeSequenceAnimation';
import { InertProbeWalkthrough } from './components/InertProbeWalkthrough';
import { FormulasReferenceSection } from './components/FormulasReferenceSection';
import { TradeStudiesSection } from './components/TradeStudiesSection';
import { RequirementsSpecView } from './components/RequirementsSpecView';
import { FreyaPitchView } from './components/FreyaPitchView';
import { exportEntireFreyaLabZip } from './utils/labZipExporter';

const NAV_ITEMS: { id: ActiveWorkspaceView; label: string }[] = [
  { id: 'mission', label: 'Mission' },
  { id: 'pitch', label: 'Freya Pitch' },
  { id: 'scad', label: 'CAD & SCAD' },
  { id: 'science', label: 'Science Sim' },
  { id: 'flight', label: 'Flight & Trades' },
  { id: 'requirements', label: 'Requirements Spec' },
];

const SCIENCE_SUBTABS: { id: ScienceSubTab; label: string }[] = [
  { id: 'animation', label: 'Probe Ops Animation' },
  { id: 'assay', label: 'Option A Soil Assay Sim' },
  { id: 'loc', label: 'Lab-on-Chip Subsystem' },
  { id: 'hardware', label: 'Penetration & Probe Hardware' },
];

const FLIGHT_SUBTABS: { id: FlightSubTab; label: string }[] = [
  { id: 'edl', label: 'Flight & EDL' },
  { id: 'trades', label: 'Trades & Mass' },
  { id: 'formulas', label: 'Formulas & Constants' },
];

const FreyaWorkspaceShell: React.FC = () => {
  const {
    state,
    sim,
    syncedRequirements,
    activeView,
    setActiveView,
    scienceSubTab,
    setScienceSubTab,
    flightSubTab,
    setFlightSubTab,
    switchConfig,
    resetBaseline,
  } = useFreya();

  const [exportingLabZip, setExportingLabZip] = useState(false);
  const [labZipExport, setLabZipExport] = useState<{
    filename: string;
    url: string;
    detail: string;
  } | null>(null);
  const [labZipError, setLabZipError] = useState<string | null>(null);
  const labZipUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (labZipUrlRef.current) {
        URL.revokeObjectURL(labZipUrlRef.current);
        labZipUrlRef.current = null;
      }
    };
  }, []);

  const handleDownloadFullLabZip = async () => {
    if (exportingLabZip) return;
    setExportingLabZip(true);
    setLabZipError(null);
    try {
      const res = await exportEntireFreyaLabZip(state, sim, syncedRequirements);
      if (labZipUrlRef.current && labZipUrlRef.current !== res.url) {
        URL.revokeObjectURL(labZipUrlRef.current);
      }
      labZipUrlRef.current = res.url;
      const sizeLabel =
        res.sizeBytes >= 1024 * 1024
          ? `${(res.sizeBytes / (1024 * 1024)).toFixed(2)} MB`
          : `${Math.max(1, Math.round(res.sizeBytes / 1024))} KB`;
      setLabZipExport({
        filename: res.filename,
        url: res.url,
        detail: `${res.fileCount} files · ${sizeLabel} (SRS PDF/CSV/JSON, ${res.scadFileCount} raw .scad, ${res.stlPartCount}-part .stl, ${res.pdfPagesCad}p CAD PDF & Lab Telemetry)`,
      });
    } catch (err) {
      setLabZipError(err instanceof Error ? err.message : 'Failed to build Lab + SRS .zip archive.');
    } finally {
      setExportingLabZip(false);
    }
  };

  const [openHistoricalCad,setOpenHistoricalCad]=useState(false);
  const openView=(next:ActiveWorkspaceView)=>{
    setActiveView(next);
    const url=new URL(location.href);url.searchParams.set('view',next);
    history.replaceState(history.state,'',url);
  };
  const r08Document=(name:string)=>new URL('r08/reference/'+name,document.baseURI).href;
  const scadPass = sim.scadDerived.assertions.filter((a) => a.passed).length;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-6 py-3.5 flex items-center justify-between gap-8">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            openView('mission');
          }}
          className="text-lg font-display font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          FREYA Mission Lab
        </a>

        <nav className="hidden md:flex items-center gap-4 lg:gap-6 text-sm font-medium text-slate-600">
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => openView(item.id)}
                className={`whitespace-nowrap shrink-0 pb-0.5 border-b-2 transition-colors ${
                  active
                    ? 'text-sky-700 border-sky-600 font-semibold'
                    : 'border-transparent hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={resetBaseline}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            Reset simulation
          </button>
        </div>
      </header>

      {/* Mobile navigation fallback */}
      <div className="md:hidden flex items-center gap-2 overflow-x-auto px-4 py-2 bg-white border-b border-slate-200 no-print">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => openView(item.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap shrink-0 ${
              activeView === item.id ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Workspace Configuration & Context Bar (outside header) */}
      <div className="bg-white border-b border-slate-200 px-6 py-3 no-print">
        <div className="max-w-[1400px] mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => switchConfig('A')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                state.configKey === 'A'
                  ? 'bg-white text-slate-900 shadow-sm font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Config A · 2028 Precursor (3 × 2.0 kg)
            </button>
            <button
              type="button"
              onClick={() => switchConfig('B')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                state.configKey === 'B'
                  ? 'bg-white text-slate-900 shadow-sm font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Config B · 2031 Science Vehicle (7 × 2.0 kg)
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 font-mono tabular-nums">
              <span className="font-semibold text-slate-900">Simulation estimates</span><span aria-hidden="true">·</span><span>Wet {state.mission.wetKg.toFixed(1)} kg</span>
              <span aria-hidden="true">·</span>
              <span>N₂ {(sim.massBudget.n2TotalRequiredKg * 1000).toFixed(1)} g (+20%)</span>
              <span aria-hidden="true">·</span>
              <span>SCAD {scadPass}/{sim.scadDerived.assertions.length}</span>
              <span aria-hidden="true">·</span>
              <span>Reserve {sim.massBudget.unallocatedReserveKg >= 0 ? '+' : ''}{sim.massBudget.unallocatedReserveKg.toFixed(2)} kg</span>
            </div>
            <button
              type="button"
              onClick={handleDownloadFullLabZip}
              disabled={exportingLabZip}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-emerald-700 hover:bg-emerald-800 text-white rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
              title="Export the live historical simulation and parametric SCAD snapshot. The controlled R08 drawing set is accessed from CAD & SCAD."
            >
              {exportingLabZip ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileArchive className="w-3.5 h-3.5" />
              )}
              {exportingLabZip ? 'Packaging .zip…' : 'Export simulation snapshot (.zip)'}
            </button>
          </div>
        </div>
      </div>

      {/* Global Lab + SRS ZIP Download Confirmation Bar */}
      {labZipExport && (
        <div className="bg-emerald-50 border-b border-emerald-200 px-6 py-2 no-print">
          <div className="max-w-[1400px] mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-emerald-950">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span className="font-mono font-semibold">{labZipExport.filename}</span>
              <span className="text-emerald-800">({labZipExport.detail})</span>
            </div>
            <div className="flex items-center gap-2">
              <a
                href={labZipExport.url}
                download={labZipExport.filename}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-mono text-[11px] font-semibold"
              >
                <Download className="w-3.5 h-3.5" />
                Save Archive Directly
              </a>
              <button
                type="button"
                onClick={() => setLabZipExport(null)}
                aria-label="Dismiss export notice"
                className="p-1 text-emerald-700 hover:text-emerald-950"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
      {labZipError && (
        <div className="bg-rose-50 border-b border-rose-200 px-6 py-2 no-print text-xs font-mono text-rose-800">
          <div className="max-w-[1400px] mx-auto">Export error: {labZipError}</div>
        </div>
      )}

      {/* Main Content Stage */}
      <main className="flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-6 py-6">
        {activeView === 'mission' && <>
          <section className="mb-6 rounded-xl border border-sky-200 bg-sky-50 p-5">
            <p className="text-sm font-semibold uppercase tracking-wide text-sky-900">Current mechanical baseline · Config A R08</p>
            <h2 className="mt-1 text-2xl font-bold">FREYA engineering review</h2>
            <p className="mt-2 text-slate-700">Use the R08 CAD library for controlled geometry, individual component sheets and off-the-shelf references. The adjustable simulation beneath is a historical analysis tool, not a replacement for the R08 documents.</p>
            <button type="button" className="mt-3 min-h-11 rounded-md bg-sky-900 px-4 py-2 font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-900" onClick={()=>openView('scad')}>Open the CAD library</button>
          </section><MissionOverviewView />
        </>}
        {activeView === 'pitch' && <FreyaPitchView />}
        {activeView === 'scad' && <div className="space-y-6">
          {state.configKey === 'A' ? <R08CadLibrary /> : <section className="rounded-xl border border-slate-300 bg-white p-5"><h2 className="text-xl font-bold">Config B was not revised by R08</h2><p className="mt-2 text-slate-700">The Config A drawings and checks do not carry over to B. The prior parametric model remains available below as a study reference.</p></section>}
          <details className="rounded-xl border border-slate-300 bg-white p-4" onToggle={e=>setOpenHistoricalCad(e.currentTarget.open)}>
            <summary className="min-h-11 cursor-pointer py-2 font-semibold text-slate-900">Historical live SCAD and simulation controls</summary>
            {openHistoricalCad&&<><p className="mb-4 mt-2 rounded-md bg-amber-50 p-3 text-sm text-amber-950">This adjustable historical model does not generate the R08 releases. Its exports intentionally retain the prior study geometry.</p><ScadGeometrySection /></>}
          </details>
        </div>}
        {activeView === 'science' && (
          <div className="space-y-5">
            <aside className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">Historical science and probe-operation models. Hardware pictures, trajectories, and working assumptions here are illustrative, not the current R08 CAD. <button type="button" className="font-semibold underline" onClick={()=>openView('scad')}>Open the R08 engineering geometry</button>.</aside>
            <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 pb-3">
              {SCIENCE_SUBTABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setScienceSubTab(tab.id)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    scienceSubTab === tab.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            {scienceSubTab === 'animation' && <>
              <InertProbeWalkthrough />
              <details className="rounded-xl border border-slate-200 bg-white p-4">
                <summary className="cursor-pointer font-semibold text-slate-800">Historical R08 probe simulation</summary>
                <p className="my-3 text-sm text-slate-700">The R08 interactive sequence predates the walkthrough above.</p>
                <ProbeSequenceAnimation />
              </details>
            </>}
            {scienceSubTab === 'assay' && <ScienceAssaySimulation />}
            {scienceSubTab === 'loc' && <LabOnChipSection />}
            {scienceSubTab === 'hardware' && <ProbeScienceSection />}
          </div>
        )}
        {activeView === 'flight' && (
          <div className="space-y-5">
            <aside className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">Historical adjustable flight and trade models. These numerical outputs have not been recomputed or qualified for the R08 hardware. <a className="font-semibold underline" href={r08Document('FREYA_R08_Trade_Study_Update.pdf')} target="_blank" rel="noopener">Read the R08 trade report (PDF)</a>.</aside>
            <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 pb-3">
              {FLIGHT_SUBTABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFlightSubTab(tab.id)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    flightSubTab === tab.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            {flightSubTab === 'edl' && <FlightEdlSection />}
            {flightSubTab === 'trades' && <>
              <section className="rounded-xl border border-sky-200 bg-sky-50 p-5">
                <h2 className="text-xl font-bold">R08 controlled trade report</h2>
                <p className="my-2 text-slate-700">The report distinguishes static R08 fit, trade outcomes, and archived scenarios. The live optimizer below remains a study tool.</p>
                <a className="font-semibold text-sky-900 underline" href={r08Document('FREYA_R08_Trade_Study_Update.pdf')} target="_blank" rel="noopener">Open R08 trade studies (PDF)</a>
              </section>
              <TradeStudiesSection />
            </>}
            {flightSubTab === 'formulas' && <FormulasReferenceSection />}
          </div>
        )}
        {activeView === 'requirements' && <>
          <section className="mb-6 rounded-xl border border-sky-200 bg-sky-50 p-5">
            <h2 className="text-xl font-bold">R08 controlled requirements</h2>
            <p className="my-2 text-slate-700">Use the R08 PDF for the current Config A mechanical decisions. The original synchronized requirements explorer below retains its historical simulation basis.</p>
            <a className="font-semibold text-sky-900 underline" href={r08Document('FREYA-SRS-Config-A-R08-Requirements.pdf')} target="_blank" rel="noopener">Open R08 requirements (PDF)</a>
          </section><RequirementsSpecView />
        </>}
      </main>

      <footer className="border-t border-slate-200 bg-white px-6 py-4 text-xs text-slate-500 no-print">
        <div className="max-w-[1400px] mx-auto flex flex-wrap items-center justify-between gap-2">
          <span>FREYA Mars Mission Engineering Lab · Config A R08 CAD library plus historical simulation</span>
          <span>All modeled assumptions require engineering change control and environmental qualification.</span>
        </div>
      </footer>
    </div>
  );
};

export default function App() {
  return (
    <FreyaProvider>
      <FreyaWorkspaceShell />
    </FreyaProvider>
  );
}
