import React, { useEffect } from 'react';
import {
  FreyaProvider,
  useFreya,
  type ActiveWorkspaceView,
  type FlightSubTab,
  type ScienceSubTab,
} from './context/FreyaContext';
import { MissionOverviewView } from './components/MissionOverviewView';
import { ScadGeometrySection } from './components/ScadGeometrySection';
import { ProbeDrawingLibrary } from './components/ProbeDrawingLibrary';
import {CadAssemblyIndex,MissionComponentIndex} from './components/CadAssemblyIndex';
import { FlightEdlSection } from './components/FlightEdlSection';
import { ProbeScienceSection } from './components/ProbeScienceSection';
import { MasterProbeAnimation, MasterPressureSimulation } from './components/MasterScience';
import { MasterCad, MasterRequirements } from './components/MasterReconciliation';
import { FormulasReferenceSection } from './components/FormulasReferenceSection';
import { PressureAssayTradeStudy } from './components/PressureAssayTradeStudy';

import { WORKSPACE_NAV, STUDY_HASH, readWorkspaceLocation, workspaceHref } from './utils/workspaceNavigation';
import { MasterAbstract } from './components/MasterAbstract';
import { CurrentPitch, CurrentReferences } from './components/CurrentMaterials';
import { CurrentMissionBrief, CurrentMissionTrades } from './components/CurrentMission';

const NAV_ITEMS = WORKSPACE_NAV.map(([id, label]) => ({id, label}));

const SCIENCE_SUBTABS: { id: ScienceSubTab; label: string }[] = [
  { id: 'animation', label: 'Probe Ops Animation' },
  { id: 'assay', label: '14-Vial Pressure Sim' },
  { id: 'hardware', label: 'Penetration & Probe Hardware' },
];

const FLIGHT_SUBTABS: { id: FlightSubTab; label: string }[] = [
  { id: 'edl', label: 'Flight & EDL' },
  { id: 'trades', label: 'Mission Trades' },
  { id: 'science-experiment', label: '14-Vial Probe Trade Study' },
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

  const navigate = (href: string) => {
    if (href !== window.location.pathname + window.location.search + window.location.hash) {
      window.history.pushState(null, '', href);
      window.dispatchEvent(new PopStateEvent('popstate'));
      if (!window.location.hash) window.scrollTo({top: 0, behavior: 'instant'});
      else window.requestAnimationFrame(() => {
        const target = document.getElementById(window.location.hash.slice(1));
        if (target instanceof HTMLDetailsElement) target.open = true;
        target?.scrollIntoView({block: 'start'});
      });
    }
  };
  const selectWorkspaceView = (view: ActiveWorkspaceView) => navigate(workspaceHref(view));
  const selectFlightTab = (tab: FlightSubTab) => navigate(workspaceHref('flight', {
    flight: tab, hash: tab === 'science-experiment' ? STUDY_HASH : '',
  }));
  const openScienceStudy = () => selectFlightTab('science-experiment');
  useEffect(() => {
    const syncRoute = () => {
      const current = readWorkspaceLocation(new URL(window.location.href));
      setActiveView(current.view);
      setScienceSubTab(current.science);
      setFlightSubTab(current.flight);
    };
    syncRoute();
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, [setActiveView, setScienceSubTab, setFlightSubTab]);
  useEffect(() => {
    const anchor = window.location.hash.slice(1);
    if (!anchor || !/^[a-z0-9_-]+$/i.test(anchor)) return;
    const id = window.requestAnimationFrame(() => {
      const element = document.getElementById(anchor);
      if (element instanceof HTMLDetailsElement) element.open = true;
      element?.scrollIntoView({block: 'start'});
    });
    return () => window.cancelAnimationFrame(id);
  }, [activeView, flightSubTab, scienceSubTab]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-3 sm:px-6 py-3.5 flex items-center justify-between gap-2 sm:gap-8">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            selectWorkspaceView('mission');
          }}
          className="text-base sm:text-lg font-display font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          FREYA Mission Lab
        </a>

        <nav aria-label="Mission Lab navigation" className="hidden xl:flex items-center gap-3 2xl:gap-5 text-sm font-medium text-slate-600">
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectWorkspaceView(item.id)}
                aria-current={activeView === item.id ? 'page' : undefined}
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
      <nav aria-label="Mission Lab navigation" className="xl:hidden flex items-center gap-2 overflow-x-auto px-4 py-2 bg-white border-b border-slate-200 no-print">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => selectWorkspaceView(item.id)}
                aria-current={activeView === item.id ? 'page' : undefined}
            className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap shrink-0 ${
              activeView === item.id ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {/* Workspace Configuration & Context Bar (outside header) */}
      <div className="bg-white border-b border-slate-200 px-6 py-3 no-print">
        <div className="max-w-[1400px] mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg min-w-0">
            <button
              type="button"
              onClick={() => switchConfig('A')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-normal text-left ${
                state.configKey === 'A'
                  ? 'bg-white text-slate-900 shadow-sm font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Config A · 2029 FREYA Science Mission (3 × 2.0 kg)
            </button>
            <button
              type="button"
              onClick={() => switchConfig('B')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-normal text-left ${
                state.configKey === 'B'
                  ? 'bg-white text-slate-900 shadow-sm font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Config B · 2031 Expanded Science (2 × 7 probes)
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 font-mono tabular-nums">
              <span>Wet {state.mission.wetKg.toFixed(1)} kg</span>
              <span aria-hidden="true">·</span>
              <span>N₂ {(sim.massBudget.n2TotalRequiredKg * 1000).toFixed(1)} g (+20%)</span>
              <span aria-hidden="true">·</span>
              <span>Planning reserve {sim.massBudget.unallocatedReserveKg >= 0 ? '+' : ''}{sim.massBudget.unallocatedReserveKg.toFixed(2)} kg</span>
            </div>
            <button type="button" onClick={()=>selectWorkspaceView('scad')} className="rounded-md bg-sky-700 px-3 py-1.5 text-xs font-semibold text-white">CAD downloads</button>
          </div>
        </div>
      </div>

      {/* Main Content Stage */}
      <main onClick={(event) => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const anchor = (event.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="/?view="]');
        if (anchor && !anchor.target && !anchor.hasAttribute('download')) {
          event.preventDefault();
          navigate(anchor.pathname + anchor.search + anchor.hash);
        }
      }} className="flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-6 py-6">
        <div className="mb-5 bg-sky-50 border border-sky-200 rounded-lg px-4 py-3 text-sm text-sky-950"><b>Lab baseline: December 10 mission architecture and December 12 clockwise carousel with a fixed wiper.</b> 2029: one 0.8 m, 20 kg capsule / 3 identical 2 kg probes. 2031: two 1.1 m, 40 kg capsules / 7 probes each. Probe: 14 isolated 4 cc working-volume vials, bottom piezo and lid MEMS pressure. Concept only; shock survival, sample access and flight mass are not verified.</div>
        {activeView === 'abstract' && <MasterAbstract />}
        {activeView === 'mission' && <CurrentMissionBrief />}
        {activeView === 'pitch' && <CurrentPitch />}
        {activeView === 'scad' && <div className="space-y-4"><CadAssemblyIndex/><ProbeDrawingLibrary/><MissionComponentIndex/><ScadGeometrySection/><MasterCad/></div>}
        {activeView === 'mission-sim' && <MissionOverviewView />}
        {activeView === 'reference' && <CurrentReferences />}
        {activeView === 'science' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 pb-3">
              {SCIENCE_SUBTABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => navigate(workspaceHref('science', {science: tab.id}))}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    scienceSubTab === tab.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
              <button type="button" onClick={openScienceStudy} className="px-3.5 py-1.5 text-xs font-semibold rounded bg-sky-50 border border-sky-200 text-sky-800 hover:bg-sky-100">
                14-Vial Probe Trade Study
              </button>
            </div>
            {scienceSubTab === 'animation' && <MasterProbeAnimation />}
            {(scienceSubTab === 'assay' || scienceSubTab === 'loc') && <MasterPressureSimulation />}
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
                  onClick={() => selectFlightTab(tab.id)}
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
            {(flightSubTab === 'trades' || flightSubTab === 'compatibility') && <CurrentMissionTrades />}
            {flightSubTab === 'formulas' && <FormulasReferenceSection />}
            {flightSubTab === 'science-experiment' && <PressureAssayTradeStudy/>}
          </div>
        )}
        {activeView === 'requirements' && <MasterRequirements />}
      </main>

      <footer className="border-t border-slate-200 bg-white px-6 py-4 text-xs text-slate-500 no-print">
        <div className="max-w-[1400px] mx-auto flex flex-wrap items-center justify-between gap-2">
          <span>FREYA Mars Mission Engineering Lab · December 10 mission architecture · December 12 15-slot probe baseline</span>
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
