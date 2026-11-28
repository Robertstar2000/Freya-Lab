import React from 'react';
import {
  FreyaProvider,
  useFreya,
  type ActiveWorkspaceView,
  type FlightSubTab,
  type ScienceSubTab,
} from './context/FreyaContext';
import { MissionOverviewView } from './components/MissionOverviewView';
import { ScadGeometrySection } from './components/ScadGeometrySection';
import { FlightEdlSection } from './components/FlightEdlSection';
import { ProbeScienceSection } from './components/ProbeScienceSection';
import { ScienceAssaySimulation } from './components/ScienceAssaySimulation';
import { LabOnChipSection } from './components/LabOnChipSection';
import { ProbeSequenceAnimation } from './components/ProbeSequenceAnimation';
import { FormulasReferenceSection } from './components/FormulasReferenceSection';
import { TradeStudiesSection } from './components/TradeStudiesSection';
import { RequirementsSpecView } from './components/RequirementsSpecView';

const NAV_ITEMS: { id: ActiveWorkspaceView; label: string }[] = [
  { id: 'mission', label: 'Mission' },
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
    activeView,
    setActiveView,
    scienceSubTab,
    setScienceSubTab,
    flightSubTab,
    setFlightSubTab,
    switchConfig,
    resetBaseline,
  } = useFreya();

  const scadPass = sim.scadDerived.assertions.filter((a) => a.passed).length;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-6 py-3.5 flex items-center justify-between gap-8">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setActiveView('mission');
          }}
          className="text-lg font-display font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          FREYA Mission Lab
        </a>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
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
            Reset Baseline
          </button>
        </div>
      </header>

      {/* Mobile navigation fallback */}
      <div className="md:hidden flex items-center gap-2 overflow-x-auto px-4 py-2 bg-white border-b border-slate-200 no-print">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveView(item.id)}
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

          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 font-mono tabular-nums">
            <span>Wet {state.mission.wetKg.toFixed(1)} kg</span>
            <span aria-hidden="true">·</span>
            <span>N₂ {(sim.massBudget.n2TotalRequiredKg * 1000).toFixed(1)} g (+20%)</span>
            <span aria-hidden="true">·</span>
            <span>SCAD {scadPass}/{sim.scadDerived.assertions.length}</span>
            <span aria-hidden="true">·</span>
            <span>Reserve {sim.massBudget.unallocatedReserveKg >= 0 ? '+' : ''}{sim.massBudget.unallocatedReserveKg.toFixed(2)} kg</span>
          </div>
        </div>
      </div>

      {/* Main Content Stage */}
      <main className="flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-6 py-6">
        {activeView === 'mission' && <MissionOverviewView />}
        {activeView === 'scad' && <ScadGeometrySection />}
        {activeView === 'science' && (
          <div className="space-y-5">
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
            {scienceSubTab === 'animation' && <ProbeSequenceAnimation />}
            {scienceSubTab === 'assay' && <ScienceAssaySimulation />}
            {scienceSubTab === 'loc' && <LabOnChipSection />}
            {scienceSubTab === 'hardware' && <ProbeScienceSection />}
          </div>
        )}
        {activeView === 'flight' && (
          <div className="space-y-5">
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
            {flightSubTab === 'trades' && <TradeStudiesSection />}
            {flightSubTab === 'formulas' && <FormulasReferenceSection />}
          </div>
        )}
        {activeView === 'requirements' && <RequirementsSpecView />}
      </main>

      <footer className="border-t border-slate-200 bg-white px-6 py-4 text-xs text-slate-500 no-print">
        <div className="max-w-[1400px] mx-auto flex flex-wrap items-center justify-between gap-2">
          <span>FREYA Mars Mission Engineering Lab · Governing Source FDS-001 Rev 0.9 / SRS Rev 10 · Parametric OpenSCAD Coupled</span>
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
