import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  createDefaultState,
  runFreyaSimulation,
  sampleTimelineFrame,
  TIMELINE_PHASES,
} from '../physics/flightEngine';
import { evaluateRequirementsSync } from '../physics/requirementsSync';
import { runFullTradeSuite, type RecommendedSolutionBundle } from '../physics/tradeOptimizer';
import type {
  ConfigKey,
  EntryDesignParams,
  FlightOptions,
  FlightSimulationResult,
  FreyaSimulationState,
  MissionInputs,
  MissionPhaseId,
  ScadGeometryParams,
  ScienceInputs,
  SoilParams,
  SyncedRequirementResult,
  TelemetryFrame,
} from '../types/freya';

export type ActiveWorkspaceView = 'mission' | 'pitch' | 'scad' | 'science' | 'flight' | 'requirements';
export type ScienceSubTab = 'animation' | 'assay' | 'loc' | 'hardware';
export type FlightSubTab = 'edl' | 'trades' | 'formulas';

interface FreyaContextValue {
  state: FreyaSimulationState;
  sim: FlightSimulationResult;
  syncedRequirements: SyncedRequirementResult[];
  frame: TelemetryFrame;
  normTime: number;
  setNormTime: (t: number) => void;
  playing: boolean;
  setPlaying: React.Dispatch<React.SetStateAction<boolean>>;
  speed: number;
  setSpeed: (s: number) => void;
  selectedProbeId: number;
  setSelectedProbeId: (id: number) => void;
  activeView: ActiveWorkspaceView;
  setActiveView: (view: ActiveWorkspaceView) => void;
  scienceSubTab: ScienceSubTab;
  setScienceSubTab: (tab: ScienceSubTab) => void;
  flightSubTab: FlightSubTab;
  setFlightSubTab: (tab: FlightSubTab) => void;
  lastOptimalBundle: RecommendedSolutionBundle | null;
  runAllTradeStudies: () => RecommendedSolutionBundle;
  applyRecommendedSolution: () => void;
  switchConfig: (key: ConfigKey) => void;
  resetBaseline: () => void;
  updateMission: (patch: Partial<MissionInputs>) => void;
  updateFlight: (patch: Partial<FlightOptions>) => void;
  updateEntryDesign: (patch: Partial<EntryDesignParams>) => void;
  updateSoil: (patch: Partial<SoilParams>) => void;
  updateScience: (patch: Partial<ScienceInputs>) => void;
  updateScad: (patch: Partial<ScadGeometryParams>) => void;
  applyFullState: (next: FreyaSimulationState) => void;
  jumpToPhase: (phaseId: MissionPhaseId) => void;
}

const FreyaContext = createContext<FreyaContextValue | null>(null);

const BASE_CYCLE_SECONDS = 48; // Smooth 48s full 9-phase mission playback at 1x speed

export const FreyaProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<FreyaSimulationState>(() => createDefaultState('A'));
  const [normTime, setNormTimeState] = useState<number>(0.02);
  const [playing, setPlaying] = useState<boolean>(true);
  const [speed, setSpeed] = useState<number>(1);
  const [selectedProbeId, setSelectedProbeId] = useState<number>(1);
  const [activeView, setActiveView] = useState<ActiveWorkspaceView>(() => {
    const view=new URLSearchParams(location.search).get('view');
    return (['mission','pitch','scad','science','flight','requirements'] as ActiveWorkspaceView[]).includes(view as ActiveWorkspaceView) ? view as ActiveWorkspaceView : 'mission';
  });
  const [scienceSubTab, setScienceSubTab] = useState<ScienceSubTab>('animation');
  const [flightSubTab, setFlightSubTab] = useState<FlightSubTab>('edl');
  const [lastOptimalBundle, setLastOptimalBundle] = useState<RecommendedSolutionBundle | null>(null);

  const sim = useMemo(() => runFreyaSimulation(state), [state]);
  const syncedRequirements = useMemo(() => evaluateRequirementsSync(state, sim), [state, sim]);
  const frame = useMemo(() => sampleTimelineFrame(sim, state, normTime), [sim, state, normTime]);

  const setNormTime = useCallback((t: number) => {
    setNormTimeState(Math.max(0, Math.min(1, t)));
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setPlaying(false);
    }
  }, []);

  const lastTsRef = useRef<number | null>(null);
  useEffect(() => {
    if (!playing) {
      lastTsRef.current = null;
      return;
    }
    let rafId = 0;
    const tick = (now: number) => {
      if (lastTsRef.current !== null) {
        const dtSec = Math.min(0.1, (now - lastTsRef.current) / 1000);
        setNormTimeState((prev) => {
          const next = prev + (dtSec * speed) / BASE_CYCLE_SECONDS;
          return next >= 1 ? 0 : next;
        });
      }
      lastTsRef.current = now;
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      lastTsRef.current = null;
    };
  }, [playing, speed]);

  const switchConfig = useCallback((key: ConfigKey) => {
    setState((prev) => {
      const fresh = createDefaultState(key);
      return {
        ...fresh,
        science: { ...fresh.science, protocol: prev.science.protocol, sipmId: prev.science.sipmId },
      };
    });
    setLastOptimalBundle(null);
    setSelectedProbeId(1);
  }, []);

  const resetBaseline = useCallback(() => {
    setState((prev) => createDefaultState(prev.configKey));
    setLastOptimalBundle(null);
    setSelectedProbeId(1);
  }, []);

  const updateMission = useCallback((patch: Partial<MissionInputs>) => {
    setState((prev) => {
      const nextMission = { ...prev.mission, ...patch };
      if (patch.diameterM !== undefined && patch.heightM === undefined) {
        nextMission.heightM = Number((patch.diameterM * 0.75).toFixed(3));
      }
      if (patch.wetKg !== undefined && patch.suspendedKg === undefined) {
        nextMission.suspendedKg = patch.wetKg;
      }
      if (patch.count !== undefined) {
        setSelectedProbeId((cur) => Math.min(cur, Math.max(1, patch.count!)));
      }
      return { ...prev, mission: nextMission };
    });
  }, []);

  const updateFlight = useCallback((patch: Partial<FlightOptions>) => {
    setState((prev) => ({ ...prev, flight: { ...prev.flight, ...patch } }));
  }, []);

  const updateEntryDesign = useCallback((patch: Partial<EntryDesignParams>) => {
    setState((prev) => ({ ...prev, entryDesign: { ...prev.entryDesign, ...patch } }));
  }, []);

  const updateSoil = useCallback((patch: Partial<SoilParams>) => {
    setState((prev) => {
      const nextSoil = { ...prev.soil, ...patch };
      const nextScad = { ...prev.scad };
      if (patch.bodyDiameterM !== undefined) {
        nextScad.probeLowerDiameterMm = Math.round(patch.bodyDiameterM * 1000);
      }
      if (patch.probeLengthM !== undefined) {
        nextScad.probeLowerLengthMm = Math.round(patch.probeLengthM * 1000);
      }
      return { ...prev, soil: nextSoil, scad: nextScad };
    });
  }, []);

  const updateScience = useCallback((patch: Partial<ScienceInputs>) => {
    setState((prev) => ({ ...prev, science: { ...prev.science, ...patch } }));
  }, []);

  const updateScad = useCallback((patch: Partial<ScadGeometryParams>) => {
    setState((prev) => {
      const nextScad = { ...prev.scad, ...patch };
      const nextSoil = { ...prev.soil };
      if (patch.probeLowerDiameterMm !== undefined) {
        nextSoil.bodyDiameterM = Number((patch.probeLowerDiameterMm / 1000).toFixed(4));
      }
      if (patch.probeLowerLengthMm !== undefined) {
        nextSoil.probeLengthM = Number((patch.probeLowerLengthMm / 1000).toFixed(4));
      }
      return { ...prev, scad: nextScad, soil: nextSoil };
    });
  }, []);

  const applyFullState = useCallback((next: FreyaSimulationState) => {
    setState(next);
    setSelectedProbeId((cur) => Math.min(cur, Math.max(1, next.mission.count)));
  }, []);

  const runAllTradeStudies = useCallback(() => {
    const bundle = runFullTradeSuite(state.configKey, state);
    setLastOptimalBundle(bundle);
    return bundle;
  }, [state]);

  const applyRecommendedSolution = useCallback(() => {
    const bundle = lastOptimalBundle && lastOptimalBundle.configKey === state.configKey
      ? lastOptimalBundle
      : runFullTradeSuite(state.configKey, state);
    setLastOptimalBundle(bundle);
    setState(bundle.recommendedState);
  }, [lastOptimalBundle, state]);

  const jumpToPhase = useCallback((phaseId: MissionPhaseId) => {
    const p = TIMELINE_PHASES.find((item) => item.id === phaseId);
    if (p) {
      setNormTimeState(p.startNorm + (p.endNorm - p.startNorm) * 0.15);
    }
  }, []);

  return (
    <FreyaContext.Provider
      value={{
        state,
        sim,
        syncedRequirements,
        frame,
        normTime,
        setNormTime,
        playing,
        setPlaying,
        speed,
        setSpeed,
        selectedProbeId,
        setSelectedProbeId,
        activeView,
        setActiveView,
        scienceSubTab,
        setScienceSubTab,
        flightSubTab,
        setFlightSubTab,
        lastOptimalBundle,
        runAllTradeStudies,
        applyRecommendedSolution,
        switchConfig,
        resetBaseline,
        updateMission,
        updateFlight,
        updateEntryDesign,
        updateSoil,
        updateScience,
        updateScad,
        applyFullState,
        jumpToPhase,
      }}
    >
      {children}
    </FreyaContext.Provider>
  );
};

export function useFreya(): FreyaContextValue {
  const ctx = useContext(FreyaContext);
  if (!ctx) throw new Error('useFreya must be used inside FreyaProvider');
  return ctx;
}
