import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  XCircle,
} from 'lucide-react';
import { useFreya } from '../context/FreyaContext';
import { SIPM_CATALOG } from '../physics/heritageMissions';
import {
  ASSAY_SCENARIO_PRESETS,
  ASSAY_WORKFLOW_STAGES,
  createDefaultAssayInputs,
  EXTRACTION_MEDIA,
  runScienceAssaySimulation,
  type AssayScenarioId,
  type AssaySimInputs,
  type ExtractionMediumId,
} from '../physics/scienceAssayEngine';
import type { SiPmId } from '../types/freya';
import { ParamSlider } from './ControlDeck';

type BottomConsoleTab = 'telemetry' | 'formulas' | 'oxidants';

const NITLS_STATEMENTS = [
  {
    code: '(a)',
    title: 'Liquid Water Required',
    plain: 'Life needs some form of liquid water to move nutrients and run chemical reactions, even if Martian microbes survive in cold salty brines below Earth limits.',
  },
  {
    code: '(b)',
    title: 'Hydrophobic Compartments',
    plain: 'Cells keep their insides separate from the environment using oily, water-repelling membranes. That means living organisms must manufacture oil-soluble (toluene-extractable) molecules.',
  },
  {
    code: '(c)',
    title: 'Reduced Nitrogen & Sulfur',
    plain: 'For biochemistry to work, nitrogen and sulfur must be chemically reduced (like amines −NH₂ and thiols −SH), rather than locked in oxidized air gases (N₂, SO₂).',
  },
  {
    code: '(d)',
    title: 'Atmospheric Element Feedstock',
    plain: 'Mars air supplies the four essential building blocks of organic matter right at the surface: CO₂, CO, H₂O vapor, SO₂, and N₂.',
  },
  {
    code: '(e)',
    title: 'Trace Energy Gases Over Sunlight',
    plain: 'Like microbes buried in Antarctic dry soils, subsurface Martian life can live in total darkness by harvesting chemical energy from trace atmospheric CO and H₂.',
  },
];

export const ScienceAssaySimulation: React.FC = () => {
  const { state, sim, updateScience } = useFreya();

  const [assay, setAssay] = useState<AssaySimInputs>(() =>
    createDefaultAssayInputs(state.science.sipmId)
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [bottomTab, setBottomTab] = useState<BottomConsoleTab>('telemetry');
  const [showRawFrames, setShowRawFrames] = useState<boolean>(false);
  const [kineticsHoverHour, setKineticsHoverHour] = useState<number | null>(null);
  const [spectrumHoverPe, setSpectrumHoverPe] = useState<number | null>(null);

  // Keep local assay SiPM synced when changed from ProbeScienceSection
  useEffect(() => {
    setAssay((prev) => (prev.sipmId === state.science.sipmId ? prev : { ...prev, sipmId: state.science.sipmId }));
  }, [state.science.sipmId]);

  // Smooth playback loop across 0..78 h assay sequence (~16 s full cycle)
  const lastFrameRef = useRef<number | null>(null);
  useEffect(() => {
    if (!isPlaying) {
      lastFrameRef.current = null;
      return;
    }
    let rafId = 0;
    const step = (ts: number) => {
      if (lastFrameRef.current !== null) {
        const dt = Math.min(0.1, (ts - lastFrameRef.current) / 1000);
        setAssay((prev) => {
          const nextHour = prev.elapsedHours + dt * 5.5;
          if (nextHour >= 78) {
            setIsPlaying(false);
            return { ...prev, elapsedHours: 78 };
          }
          return { ...prev, elapsedHours: Number(nextHour.toFixed(2)) };
        });
      }
      lastFrameRef.current = ts;
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      lastFrameRef.current = null;
    };
  }, [isPlaying]);

  const result = useMemo(
    () =>
      runScienceAssaySimulation(assay, {
        configKey: state.configKey,
        energyWh: state.mission.energyWh,
        scienceEval: sim.scienceEval,
        linkEval: sim.linkEval,
      }),
    [assay, state.configKey, state.mission.energyWh, sim.scienceEval, sim.linkEval]
  );

  const activePreset =
    ASSAY_SCENARIO_PRESETS.find((p) => p.id === assay.scenarioId) ?? ASSAY_SCENARIO_PRESETS[0];

  const applyPreset = (id: AssayScenarioId) => {
    const preset = ASSAY_SCENARIO_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    setIsPlaying(false);
    setAssay((prev) => ({
      ...prev,
      ...preset.defaults,
      elapsedHours: 78,
    }));
  };

  const handleStepForward = () => {
    setIsPlaying(false);
    const idx = ASSAY_WORKFLOW_STAGES.findIndex((s) => s.step === result.activeStage.step);
    const nextStage = ASSAY_WORKFLOW_STAGES[(idx + 1) % ASSAY_WORKFLOW_STAGES.length];
    setAssay((prev) => ({
      ...prev,
      elapsedHours: nextStage.step === 6 ? 78 : nextStage.startHour + (nextStage.endHour - nextStage.startHour) * 0.5,
    }));
  };

  const handleResetRun = () => {
    setIsPlaying(false);
    setAssay((prev) => ({ ...prev, elapsedHours: 0 }));
  };

  const handleExportTelemetry = () => {
    const payload = {
      mission: 'FREYA Option A Mars Soil Life-Detection Assay',
      configKey: state.configKey,
      exportedAtIso: new Date().toISOString(),
      scenario: activePreset.name,
      inputs: assay,
      verdict: {
        code: result.verdictCode,
        title: result.verdictTitle,
        summary: result.verdictSummary,
        layman: result.verdictLayman,
      },
      criteria: result.criteria,
      probeTelemetryPackets: result.probePackets,
      extractionComparison: result.extractionComparison,
      oxidantScreening: result.oxidantTests,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `freya-option-a-science-telemetry-${assay.scenarioId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Verdict styling (explicit text + icon + semantic tone, never color-only)
  const verdictTone =
    result.verdictCode === 'STRONG_BIOSIGNATURE'
      ? {
          wrap: 'bg-emerald-50/70 border-emerald-300',
          title: 'text-emerald-950',
          label: 'text-emerald-800',
          tag: 'BIOSIGNATURE DETECTED',
        }
      : result.verdictCode === 'ABIOTIC_CONFOUNDER'
        ? {
            wrap: 'bg-rose-50/75 border-rose-300',
            title: 'text-rose-950',
            label: 'text-rose-800',
            tag: 'ABIOTIC FALSE-POSITIVE ALERT',
          }
        : result.verdictCode === 'MARGINAL_SIGNAL'
          ? {
              wrap: 'bg-amber-50/80 border-amber-300',
              title: 'text-amber-950',
              label: 'text-amber-800',
              tag: 'MARGINAL / AMBIGUOUS',
            }
          : result.verdictCode === 'VALID_NON_DETECTION'
            ? {
                wrap: 'bg-slate-100/80 border-slate-300',
                title: 'text-slate-900',
                label: 'text-slate-700',
                tag: 'VALID NON-DETECTION',
              }
            : {
                wrap: 'bg-sky-50/70 border-sky-300',
                title: 'text-sky-950',
                label: 'text-sky-800',
                tag: 'ASSAY IN PROGRESS',
              };

  // Kinetics SVG scales
  const maxKineticsY = Math.max(
    120,
    ...result.kineticsSeries.map((pt) =>
      Math.max(pt.liveC14Counts + pt.liveH3Counts, pt.boostedTotalCounts, pt.killedControlCounts, pt.lodCounts)
    )
  );
  const hoveredKinetics =
    kineticsHoverHour !== null
      ? result.kineticsSeries.reduce((best, cur) =>
          Math.abs(cur.hour - kineticsHoverHour) < Math.abs(best.hour - kineticsHoverHour) ? cur : best
        )
      : null;

  // Pulse-height spectrum SVG scales
  const maxSpecRate = Math.max(
    12,
    ...result.pulseHeightSpectrum.map((b) => Math.max(b.totalRate, b.h3SignalRate, b.c14SignalRate))
  );
  const hoveredSpec =
    spectrumHoverPe !== null
      ? result.pulseHeightSpectrum.reduce((best, cur) =>
          Math.abs(cur.photoelectrons - spectrumHoverPe) < Math.abs(best.photoelectrons - spectrumHoverPe)
            ? cur
            : best
        )
      : null;

  const activeStep = result.activeStage.step;
  const maxExtractTotal = Math.max(
    50,
    ...result.extractionComparison.map((r) => r.netC14Counts + r.netH3Counts)
  );

  return (
    <div className="space-y-6">
      {/* Top Instrument Telemetry Ribbon */}
      <div className="bg-white border border-slate-200 rounded-lg px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono">
            <span>Option A Surface Science</span>
            <span aria-hidden="true">·</span>
            <span>3 Probes × 7-Tube Carousel</span>
            <span aria-hidden="true">·</span>
            <span>Benner Reductive Anabolism Protocol (Nov 2026)</span>
          </div>
          <h2 className="text-lg font-display font-semibold text-slate-900">
            Mars Soil Microbial Life-Detection Simulation &amp; UHF Telemetry
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="text-right font-mono tabular-nums text-xs">
            <div className="text-slate-900 font-semibold">
              T+{assay.elapsedHours.toFixed(1)} h · Step {activeStep}/6
            </div>
            <div className="text-slate-500">
              {result.probePackets[0].solTimestamp} · {result.probePackets[0].sipmPart}
            </div>
          </div>
          <button
            type="button"
            onClick={handleExportTelemetry}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export Telemetry JSON
          </button>
        </div>
      </div>

      {/* Primary KPI Strip (Live Simulation Telemetry Outputs) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500">Paired SNR</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-mono font-semibold tabular-nums text-slate-900">
              {result.snrCombined.toFixed(2)}
            </span>
            <span className="text-xs font-mono text-slate-500">σ</span>
          </div>
          <div className={`mt-0.5 text-[11px] font-mono ${result.snrCombined >= 5 ? 'text-emerald-700' : result.snrCombined >= 3 ? 'text-amber-700' : 'text-slate-600'}`}>
            {result.snrCombined >= 5 ? '● >5σ Discovery' : result.snrCombined >= 3 ? '▲ 3–5σ Marginal' : '○ <3σ Noise'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500">Lipid ³H/¹⁴C ΔR</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-mono font-semibold tabular-nums text-slate-900">
              {result.lipidEnrichmentDeltaR.toFixed(2)}
            </span>
            <span className="text-xs font-mono text-slate-500">×</span>
          </div>
          <div className={`mt-0.5 text-[11px] font-mono ${result.lipidEnrichmentDeltaR >= 1.35 && result.snrCombined >= 3 ? 'text-emerald-700' : 'text-slate-600'}`}>
            Tol {result.hydrophobicRatioH3C14.toFixed(2)} / H₂O {result.hydrophilicRatioH3C14.toFixed(2)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500">3σ Biomass LOD</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-mono font-semibold tabular-nums text-slate-900">
              {result.lodCellsPerG >= 10000
                ? `${(result.lodCellsPerG / 1000).toFixed(1)}k`
                : result.lodCellsPerG.toLocaleString()}
            </span>
            <span className="text-xs font-mono text-slate-500">cells/g</span>
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-slate-600 tabular-nums">
            Floor {result.lodCounts.toFixed(0)} cts
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500">SiPM Dark Rate</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-mono font-semibold tabular-nums text-slate-900">
              {result.sipmDcrAtTempKhz.toFixed(0)}
            </span>
            <span className="text-xs font-mono text-slate-500">kHz</span>
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-slate-600 tabular-nums">
            @ {assay.incubationTempC}°C · bg {result.noSoilBlankCounts.toFixed(1)} cts
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500">CO/H₂ Boost</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-mono font-semibold tabular-nums text-slate-900">
              {result.nutrientBoostRatioObserved.toFixed(2)}
            </span>
            <span className="text-xs font-mono text-slate-500">×</span>
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-slate-600">
            {assay.nutrientBoostEnabled ? 'Tube 3 Fuel Active' : 'Boost Disabled'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500">Spike Calib Ctrl</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-mono font-semibold tabular-nums text-slate-900">
              {result.spikedPositiveSnr.toFixed(1)}
            </span>
            <span className="text-xs font-mono text-slate-500">σ</span>
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-emerald-700">
            ● Tube 7 SiPM OK
          </div>
        </div>
      </div>

      {/* Main Asymmetric Split Console */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Parameter & Experiment Control Column */}
        <div className="xl:col-span-4 bg-white border border-slate-200 rounded-lg p-5 space-y-5">
          {/* Scenario Presets */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Mars Regolith Test Scenarios</h3>
              <span className="text-[11px] font-mono text-slate-500">4 Presets</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {ASSAY_SCENARIO_PRESETS.map((preset) => {
                const active = assay.scenarioId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset.id)}
                    className={`px-2.5 py-2 text-left text-xs font-medium rounded-md border transition-colors ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {preset.shortLabel}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 border border-slate-200 rounded p-2.5">
              {activePreset.laymanSummary}
            </p>
          </div>

          {/* 6-Step Sequence Playback Controls */}
          <div className="space-y-2.5 pt-3 border-t border-slate-200">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Assay Sequence Timeline</h3>
              <span className="text-xs font-mono tabular-nums text-sky-700 font-semibold">
                {assay.elapsedHours.toFixed(1)} / 78.0 h
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (assay.elapsedHours >= 78) {
                    setAssay((prev) => ({ ...prev, elapsedHours: 0 }));
                    setIsPlaying(true);
                  } else {
                    setIsPlaying((p) => !p);
                  }
                }}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-md transition-colors whitespace-nowrap"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {isPlaying ? 'Pause' : assay.elapsedHours >= 78 ? 'Replay 78h Run' : 'Play Sequence'}
              </button>
              <button
                type="button"
                onClick={handleStepForward}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-md transition-colors whitespace-nowrap"
                title="Advance to next assay step"
              >
                <SkipForward className="w-3.5 h-3.5" />
                Step
              </button>
              <button
                type="button"
                onClick={handleResetRun}
                className="inline-flex items-center justify-center p-2 text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-md transition-colors"
                title="Reset to T+0 h"
                aria-label="Reset timeline"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            <input
              type="range"
              min={0}
              max={78}
              step={0.5}
              value={assay.elapsedHours}
              onChange={(e) => {
                setIsPlaying(false);
                setAssay((prev) => ({ ...prev, elapsedHours: parseFloat(e.target.value) }));
              }}
              className="w-full freya-slider"
              aria-label="Assay elapsed hours"
            />
          </div>

          {/* Physical Soil & Chamber Parameters */}
          <div className="space-y-3 pt-3 border-t border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900">Chamber &amp; Soil Parameters</h3>

            <ParamSlider
              label="Microbial Biomass"
              value={assay.biomassCellsPerG}
              min={0}
              max={150000}
              step={500}
              unit="cells/g"
              onChange={(v) => setAssay((prev) => ({ ...prev, biomassCellsPerG: v }))}
            />
            <ParamSlider
              label="Incubation Temp (Target 0–5 °C)"
              value={assay.incubationTempC}
              min={-10}
              max={15}
              step={0.5}
              unit="°C"
              onChange={(v) => setAssay((prev) => ({ ...prev, incubationTempC: v }))}
            />
            <ParamSlider
              label="Chamber Pressure (Mars ~7 mbar)"
              value={assay.chamberPressureMbar}
              min={4}
              max={12}
              step={0.5}
              unit="mbar"
              onChange={(v) => setAssay((prev) => ({ ...prev, chamberPressureMbar: v }))}
            />
            <ParamSlider
              label="Soil Abiotic Carbonate Index"
              value={assay.carbonateIndex}
              min={0}
              max={100}
              step={5}
              unit="%"
              onChange={(v) => setAssay((prev) => ({ ...prev, carbonateIndex: v }))}
            />
            <ParamSlider
              label="Soil Oxidant Burden (Perchlorate/ROS)"
              value={assay.oxidantWtPct}
              min={0}
              max={2.5}
              step={0.05}
              unit="wt%"
              onChange={(v) => setAssay((prev) => ({ ...prev, oxidantWtPct: v }))}
            />
            <ParamSlider
              label="SiPM Count Integration Window"
              value={assay.countWindowMin}
              min={5}
              max={60}
              step={5}
              unit="min"
              onChange={(v) => setAssay((prev) => ({ ...prev, countWindowMin: v }))}
            />
          </div>

          {/* Diagnostic Controls (Acid Flush & Nutrient Boost) */}
          <div className="space-y-2.5 pt-3 border-t border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900">Diagnostic Verification Controls</h3>

            <label className="flex items-start gap-2.5 p-2.5 rounded border border-slate-200 bg-slate-50/70 cursor-pointer hover:bg-slate-100/70 transition-colors">
              <input
                type="checkbox"
                checked={assay.acidFlushEnabled}
                onChange={(e) => setAssay((prev) => ({ ...prev, acidFlushEnabled: e.target.checked }))}
                className="mt-0.5 accent-sky-600"
              />
              <div className="text-xs">
                <div className="font-semibold text-slate-900">Step 4 · HCl Acidification &amp; Gas Purge</div>
                <div className="text-slate-600">
                  Purges 99.4% of abiotic ¹⁴CO₂ carbonates. Toggle OFF to see false-positive geology interference.
                </div>
              </div>
            </label>

            <label className="flex items-start gap-2.5 p-2.5 rounded border border-slate-200 bg-slate-50/70 cursor-pointer hover:bg-slate-100/70 transition-colors">
              <input
                type="checkbox"
                checked={assay.nutrientBoostEnabled}
                onChange={(e) => setAssay((prev) => ({ ...prev, nutrientBoostEnabled: e.target.checked }))}
                className="mt-0.5 accent-sky-600"
              />
              <div className="text-xs">
                <div className="font-semibold text-slate-900">Section (i) · Unlabeled CO + H₂ Fuel Boost</div>
                <div className="text-slate-600">
                  Adds unlabeled energy gas on Tube 3 to test whether active autotrophs accelerate fixation.
                </div>
              </div>
            </label>
          </div>

          {/* Step 5 Extraction Solvent Selector */}
          <div className="space-y-2 pt-3 border-t border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900">Step 5 · Extraction Medium (100 nm Filter)</h3>
            <div className="grid grid-cols-1 gap-1.5">
              {EXTRACTION_MEDIA.map((m) => {
                const active = assay.extractionMedium === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setAssay((prev) => ({ ...prev, extractionMedium: m.id as ExtractionMediumId }))}
                    className={`px-3 py-1.5 text-left text-xs rounded border flex items-center justify-between transition-colors ${
                      active
                        ? 'bg-sky-50 border-sky-500 text-sky-950 font-semibold'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span>
                      <span className="font-mono text-slate-500 mr-1.5">{m.stepCode}</span>
                      {m.name}
                    </span>
                    <span className="text-[11px] font-mono text-slate-500">{m.polarity}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* SiPM Hardware Selector (Coupled to FREYA State) */}
          <div className="space-y-2 pt-3 border-t border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900">Step 6 · Solid-State SiPM Detector (Table 1)</h3>
            <select
              value={assay.sipmId}
              onChange={(e) => {
                const nextId = e.target.value as SiPmId;
                setAssay((prev) => ({ ...prev, sipmId: nextId }));
                updateScience({ sipmId: nextId });
              }}
              className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              {SIPM_CATALOG.map((sp) => (
                <option key={sp.id} value={sp.id}>
                  {sp.vendor} {sp.partNumber} ({sp.pdePeakPct}% PDE · {sp.darkCount21CKhz} kHz @ 21°C)
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Right Main Viewport Stage */}
        <div className="xl:col-span-8 space-y-6">
          {/* Telemetry-Derived Life-Detection Verdict Panel */}
          <div className={`border rounded-lg p-5 space-y-4 ${verdictTone.wrap}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className={`text-xs font-mono font-semibold tracking-wider uppercase ${verdictTone.label}`}>
                  Telemetry-Derived Science Verdict · {verdictTone.tag}
                </div>
                <h3 className={`text-base font-display font-semibold ${verdictTone.title}`}>
                  {result.verdictTitle}
                </h3>
              </div>
              <div className="text-xs font-mono tabular-nums text-slate-700 text-right">
                <div>Downlink: 400 MHz Electra UHF (+{sim.linkEval.linkMarginDb.toFixed(1)} dB)</div>
                <div>Probes Reporting: A-1, A-2, A-3</div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="bg-white/85 border border-slate-200/80 rounded p-3 space-y-1">
                <div className="font-mono text-[11px] uppercase text-slate-500 font-semibold">
                  In Plain English
                </div>
                <p className="text-slate-800 leading-relaxed">{result.verdictLayman}</p>
              </div>
              <div className="bg-white/85 border border-slate-200/80 rounded p-3 space-y-1">
                <div className="font-mono text-[11px] uppercase text-slate-500 font-semibold">
                  Quantitative Telemetry Basis (FR-BIO-002)
                </div>
                <p className="text-slate-800 leading-relaxed">{result.verdictSummary}</p>
              </div>
            </div>

            {/* 4-Criteria Biosignature Decision Matrix */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {result.criteria.map((cr) => (
                <div
                  key={cr.id}
                  className="bg-white/90 border border-slate-200 rounded px-3 py-2.5 flex items-start justify-between gap-2"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="text-xs font-semibold text-slate-900">{cr.label}</div>
                    <div className="text-[11px] font-mono tabular-nums text-slate-700">
                      {cr.measured} <span className="text-slate-400">/ {cr.threshold}</span>
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-mono font-semibold inline-flex items-center gap-1 shrink-0 ${
                      cr.status === 'PASS'
                        ? 'text-emerald-700'
                        : cr.status === 'WARN'
                          ? 'text-amber-700'
                          : cr.status === 'FAIL'
                            ? 'text-rose-700'
                            : 'text-slate-500'
                    }`}
                  >
                    {cr.status === 'PASS' && <CheckCircle2 className="w-3.5 h-3.5" />}
                    {cr.status === 'WARN' && <AlertTriangle className="w-3.5 h-3.5" />}
                    {cr.status === 'FAIL' && <XCircle className="w-3.5 h-3.5" />}
                    {cr.status}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive 6-Step Probe Assay Chamber & 100 nm Filter Schematic */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Option A Probe Assay Chamber Schematic (Live Soil vs. Heat-Sterilized Control)
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Step {result.activeStage.step} of 6: {result.activeStage.title}
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-600">
                {assay.incubationTempC.toFixed(1)} °C · {assay.chamberPressureMbar.toFixed(1)} mbar · 100 nm Filter
              </span>
            </div>

            <div className="overflow-x-auto">
              <svg
                viewBox="0 0 820 278"
                className="w-full min-w-[660px] h-auto bg-slate-50 border border-slate-200 rounded"
                role="img"
                aria-label="Option A Mars soil assay 6-step chamber schematic"
              >
                {/* Header labels */}
                <text x={205} y={20} textAnchor="middle" fontSize={11.5} fontWeight={700} fill="#0f172a" fontFamily="Plus Jakarta Sans, sans-serif">
                  Tube 1/2 · Live Martian Soil (1.0 g)
                </text>
                <text x={505} y={20} textAnchor="middle" fontSize={11.5} fontWeight={700} fill="#334155" fontFamily="Plus Jakarta Sans, sans-serif">
                  Tube 5 · Heat-Sterilized Control (180 °C)
                </text>
                <text x={720} y={20} textAnchor="middle" fontSize={11.5} fontWeight={700} fill="#0369a1" fontFamily="Plus Jakarta Sans, sans-serif">
                  Step 6 · SiPM &amp; UHF
                </text>

                {/* Gas Dosing Manifold Bar (Step 2) */}
                <line x1={60} y1={42} x2={565} y2={42} stroke={activeStep >= 2 ? '#0284c7' : '#94a3b8'} strokeWidth={2.5} />
                <line x1={205} y1={42} x2={205} y2={62} stroke={activeStep >= 2 ? '#0284c7' : '#94a3b8'} strokeWidth={2} />
                <line x1={505} y1={42} x2={505} y2={62} stroke={activeStep >= 2 ? '#0284c7' : '#94a3b8'} strokeWidth={2} />
                <rect x={14} y={31} width={118} height={22} rx={3} fill={activeStep === 2 ? '#0284c7' : '#e2e8f0'} />
                <text x={73} y={45} textAnchor="middle" fontSize={9.5} fontWeight={600} fill={activeStep === 2 ? '#ffffff' : '#334155'} fontFamily="IBM Plex Mono, monospace">
                  ¹⁴CO₂/CO + ³H₂/H₂O
                </text>

                {/* Optional Nutrient Boost Valve */}
                <rect x={288} y={31} width={132} height={22} rx={3} fill={assay.nutrientBoostEnabled ? '#0f766e' : '#e2e8f0'} />
                <text x={354} y={45} textAnchor="middle" fontSize={9} fontWeight={600} fill={assay.nutrientBoostEnabled ? '#ffffff' : '#64748b'} fontFamily="IBM Plex Mono, monospace">
                  {assay.nutrientBoostEnabled ? 'CO+H₂ Boost: ON' : 'CO+H₂ Boost: OFF'}
                </text>

                {/* LIVE SOIL CHAMBER */}
                <rect x={115} y={62} width={180} height={152} rx={6} fill="#ffffff" stroke="#334155" strokeWidth={1.6} />
                {/* Headspace Gas Molecules */}
                {activeStep >= 2 && activeStep <= 4 && (
                  <g>
                    {[
                      [138, 82, '#0284c7'],
                      [172, 92, '#d97706'],
                      [210, 78, '#0284c7'],
                      [246, 90, '#d97706'],
                      [272, 80, '#0284c7'],
                      [155, 108, '#0284c7'],
                      [230, 106, '#d97706'],
                    ].map(([cx, cy, col], i) => (
                      <circle
                        key={`g-live-${i}`}
                        cx={Number(cx)}
                        cy={Number(cy)}
                        r={3.5}
                        fill={String(col)}
                        opacity={activeStep === 4 && assay.acidFlushEnabled ? 0.35 : 0.9}
                      />
                    ))}
                  </g>
                )}

                {/* HCl Acid Flush Indicator (Step 4) */}
                {activeStep >= 4 && (
                  <g>
                    <rect
                      x={124}
                      y={68}
                      width={162}
                      height={18}
                      rx={3}
                      fill={assay.acidFlushEnabled ? '#dcfce7' : '#fee2e2'}
                      stroke={assay.acidFlushEnabled ? '#16a34a' : '#dc2626'}
                      strokeWidth={0.9}
                    />
                    <text
                      x={205}
                      y={80}
                      textAnchor="middle"
                      fontSize={9}
                      fontWeight={600}
                      fill={assay.acidFlushEnabled ? '#166534' : '#991b1b'}
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {assay.acidFlushEnabled ? 'HCl Purge: 99.4% CO₃²⁻ Cleared' : 'NO HCl Purge: Carbonate Trap!'}
                    </text>
                  </g>
                )}

                {/* Soil bed inside Live chamber */}
                <rect x={121} y={118} width={168} height={36} rx={3} fill="#b45309" opacity={0.28} stroke="#92400e" strokeWidth={1} />
                <text x={205} y={134} textAnchor="middle" fontSize={9.5} fontWeight={600} fill="#78350f" fontFamily="IBM Plex Mono, monospace">
                  1.0 g Mars Regolith
                </text>
                <text x={205} y={147} textAnchor="middle" fontSize={8.5} fill="#78350f" fontFamily="IBM Plex Mono, monospace">
                  {assay.biomassCellsPerG > 0
                    ? `${assay.biomassCellsPerG.toLocaleString()} cells/g`
                    : '0 viable cells/g'}
                </text>

                {/* Active fixed organic molecules glow dots when living */}
                {assay.biomassCellsPerG > 0 && activeStep >= 3 && (
                  <g>
                    {[135, 160, 185, 225, 250, 274].map((xPos, i) => (
                      <circle
                        key={`org-${i}`}
                        cx={xPos}
                        cy={124 + (i % 2) * 18}
                        r={2.8}
                        fill={i % 2 === 0 ? '#059669' : '#d97706'}
                      />
                    ))}
                  </g>
                )}

                {/* 100 nm Porous Filter */}
                <line x1={121} y1={159} x2={289} y2={159} stroke="#0f172a" strokeWidth={3} strokeDasharray="4 2" />
                <text x={205} y={172} textAnchor="middle" fontSize={8.5} fontWeight={600} fill="#334155" fontFamily="IBM Plex Mono, monospace">
                  100 nm Porous Membrane Filter
                </text>

                {/* Solvent Filtrate Pool (Step 5-6) */}
                <rect
                  x={121}
                  y={178}
                  width={168}
                  height={30}
                  rx={3}
                  fill={activeStep >= 5 ? (assay.extractionMedium.includes('toluene') ? '#fef3c7' : '#e0f2fe') : '#f1f5f9'}
                  stroke={activeStep >= 5 ? '#0284c7' : '#cbd5e1'}
                  strokeWidth={1}
                />
                <text x={205} y={196} textAnchor="middle" fontSize={9} fontWeight={600} fill="#0f172a" fontFamily="IBM Plex Mono, monospace">
                  {activeStep >= 5
                    ? `Extract: ${result.liveNetH3Counts.toFixed(0)} ³H · ${result.liveNetC14Counts.toFixed(0)} ¹⁴C cts`
                    : 'Filtrate Collector (Awaiting Step 5)'}
                </text>

                {/* HEAT-STERILIZED CONTROL CHAMBER */}
                <rect x={415} y={62} width={180} height={152} rx={6} fill="#ffffff" stroke="#64748b" strokeWidth={1.6} strokeDasharray="5 2" />
                <rect x={424} y={68} width={162} height={18} rx={3} fill="#f1f5f9" stroke="#94a3b8" strokeWidth={0.9} />
                <text x={505} y={80} textAnchor="middle" fontSize={9} fontWeight={600} fill="#475569" fontFamily="IBM Plex Mono, monospace">
                  Pre-Heated 180 °C (Abiotic Baseline)
                </text>

                <rect x={421} y={118} width={168} height={36} rx={3} fill="#94a3b8" opacity={0.22} stroke="#64748b" strokeWidth={1} />
                <text x={505} y={134} textAnchor="middle" fontSize={9.5} fontWeight={600} fill="#334155" fontFamily="IBM Plex Mono, monospace">
                  1.0 g Sterile Soil
                </text>
                <text x={505} y={147} textAnchor="middle" fontSize={8.5} fill="#475569" fontFamily="IBM Plex Mono, monospace">
                  Carb Index {assay.carbonateIndex}% · 0 bio
                </text>

                <line x1={421} y1={159} x2={589} y2={159} stroke="#475569" strokeWidth={3} strokeDasharray="4 2" />
                <text x={505} y={172} textAnchor="middle" fontSize={8.5} fontWeight={600} fill="#475569" fontFamily="IBM Plex Mono, monospace">
                  100 nm Porous Membrane Filter
                </text>

                <rect x={421} y={178} width={168} height={30} rx={3} fill="#f1f5f9" stroke="#cbd5e1" strokeWidth={1} />
                <text x={505} y={196} textAnchor="middle" fontSize={9} fontWeight={600} fill="#334155" fontFamily="IBM Plex Mono, monospace">
                  {activeStep >= 5
                    ? `Ctrl Total: ${result.killedControlTotalCounts.toFixed(0)} cts`
                    : 'Control Filtrate Collector'}
                </text>

                {/* Routing Arrow to Solid-State SiPM & UHF Telemetry */}
                <path d="M 295 193 L 348 193 L 348 232 L 642 232 L 642 152 L 656 152" fill="none" stroke={activeStep >= 6 ? '#0284c7' : '#94a3b8'} strokeWidth={2} />
                <path d="M 595 193 L 642 193" fill="none" stroke={activeStep >= 6 ? '#64748b' : '#cbd5e1'} strokeWidth={1.6} strokeDasharray="3 2" />
                <polygon points="656,148 665,152 656,156" fill={activeStep >= 6 ? '#0284c7' : '#94a3b8'} />

                {/* Solid-State Scintillator + SiPM Detector Block */}
                <rect x={666} y={62} width={136} height={152} rx={6} fill="#0f172a" stroke="#334155" strokeWidth={1.5} />
                <rect x={676} y={74} width={116} height={36} rx={3} fill={activeStep >= 6 ? '#0ea5e9' : '#1e293b'} opacity={activeStep >= 6 ? 0.28 : 0.7} stroke="#38bdf8" strokeWidth={1} />
                <text x={734} y={89} textAnchor="middle" fontSize={9} fontWeight={600} fill="#e0f2fe" fontFamily="IBM Plex Mono, monospace">
                  Plastic Scintillator
                </text>
                <text x={734} y={102} textAnchor="middle" fontSize={8.5} fill="#bae6fd" fontFamily="IBM Plex Mono, monospace">
                  β⁻ → 420 nm Photons
                </text>

                {/* SiPM Microcell Array */}
                <rect x={676} y={120} width={116} height={42} rx={3} fill="#1e293b" stroke="#94a3b8" strokeWidth={1} />
                <text x={734} y={136} textAnchor="middle" fontSize={9} fontWeight={700} fill="#ffffff" fontFamily="IBM Plex Mono, monospace">
                  SiPM Pulse Discrim.
                </text>
                <text x={734} y={151} textAnchor="middle" fontSize={8.5} fill="#38bdf8" fontFamily="IBM Plex Mono, monospace">
                  ³H 18.6k | ¹⁴C 156k eV
                </text>

                {/* UHF Telemetry Output */}
                <rect x={676} y={172} width={116} height={32} rx={3} fill={activeStep >= 6 ? '#065f46' : '#1e293b'} stroke={activeStep >= 6 ? '#34d399' : '#475569'} strokeWidth={1} />
                <text x={734} y={186} textAnchor="middle" fontSize={8.5} fontWeight={700} fill="#ecfdf5" fontFamily="IBM Plex Mono, monospace">
                  400 MHz Electra UHF
                </text>
                <text x={734} y={198} textAnchor="middle" fontSize={8.5} fill="#a7f3d0" fontFamily="IBM Plex Mono, monospace">
                  SNR {result.snrCombined.toFixed(1)}σ · ΔR {result.lipidEnrichmentDeltaR.toFixed(2)}×
                </text>

                {/* Bottom Legend Bar */}
                <text x={18} y={262} fontSize={9.5} fill="#475569" fontFamily="IBM Plex Mono, monospace">
                  Legend: Cyan = ¹⁴C Carbon Tracer · Amber = ³H Hydrogen Tracer · Green = Fixed Cellular Organics · Dashed = Control Channel
                </text>
              </svg>
            </div>

            {/* Interactive 6-Step Strip + Plain-English Explanation */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5">
              {ASSAY_WORKFLOW_STAGES.map((st) => {
                const isCurrent = st.step === activeStep;
                const isDone = assay.elapsedHours >= st.endHour;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      setAssay((prev) => ({
                        ...prev,
                        elapsedHours: st.step === 6 ? 78 : st.startHour + (st.endHour - st.startHour) * 0.65,
                      }));
                    }}
                    className={`px-2.5 py-2 rounded text-left border transition-colors ${
                      isCurrent
                        ? 'bg-slate-900 text-white border-slate-900'
                        : isDone
                          ? 'bg-emerald-50/70 text-emerald-950 border-emerald-200 hover:bg-emerald-100/70'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <div className="text-[10px] font-mono opacity-80">
                      Step {st.step} · {st.startHour}–{st.endHour}h
                    </div>
                    <div className="text-[11px] font-semibold truncate mt-0.5">{st.title.split('(')[0].trim()}</div>
                  </button>
                );
              })}
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded p-3.5 text-xs space-y-1.5">
              <div className="font-semibold text-slate-900">
                What is happening right now (Step {result.activeStage.step} — In Plain English):
              </div>
              <p className="text-slate-700 leading-relaxed">{result.activeStage.laymanDescription}</p>
              <div className="text-[11px] font-mono text-slate-500 pt-1 border-t border-slate-200/80">
                Engineering Spec: {result.activeStage.technicalNote}
              </div>
            </div>
          </div>

          {/* Charts Row: 72h Incubation Kinetics + SiPM Pulse-Height Spectrum */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Chart 1: 72-Hour Fixation Kinetics */}
            <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">72-Hour Incubation Fixation Kinetics</h3>
                  <p className="text-[11px] text-slate-500">
                    Cumulative SiPM counts above blank · Live vs. Heat-Sterilized Control vs. 3σ LOD
                  </p>
                </div>
                {hoveredKinetics && (
                  <span className="text-[11px] font-mono tabular-nums text-slate-800 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                    {hoveredKinetics.hour}h · Live {(hoveredKinetics.liveC14Counts + hoveredKinetics.liveH3Counts).toFixed(0)} · Ctrl {hoveredKinetics.killedControlCounts.toFixed(0)}
                  </span>
                )}
              </div>

              <svg
                viewBox="0 0 460 220"
                className="w-full h-auto bg-slate-50 border border-slate-200 rounded cursor-crosshair"
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const x = ((e.clientX - rect.left) / rect.width) * 460;
                  const hr = Math.round(((x - 46) / 394) * 72);
                  setKineticsHoverHour(Math.max(0, Math.min(72, hr)));
                }}
                onMouseLeave={() => setKineticsHoverHour(null)}
              >
                {/* Gridlines */}
                {[0.25, 0.5, 0.75, 1].map((f) => {
                  const y = 182 - f * 152;
                  return (
                    <g key={f}>
                      <line x1={46} y1={y} x2={440} y2={y} stroke="#e2e8f0" strokeWidth={1} />
                      <text x={41} y={y + 3} textAnchor="end" fontSize={8.5} fill="#64748b" fontFamily="IBM Plex Mono">
                        {Math.round(maxKineticsY * f)}
                      </text>
                    </g>
                  );
                })}
                <line x1={46} y1={24} x2={46} y2={182} stroke="#94a3b8" strokeWidth={1.2} />
                <line x1={46} y1={182} x2={440} y2={182} stroke="#94a3b8" strokeWidth={1.2} />

                {/* 3-sigma LOD line */}
                <path
                  fill="none"
                  stroke="#dc2626"
                  strokeDasharray="4 3"
                  strokeWidth={1.4}
                  d={result.kineticsSeries
                    .map((pt, i) => {
                      const x = 46 + (pt.hour / 72) * 394;
                      const y = 182 - (Math.min(maxKineticsY, pt.lodCounts) / maxKineticsY) * 152;
                      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                />

                {/* Heat-Sterilized Control */}
                <path
                  fill="none"
                  stroke="#64748b"
                  strokeDasharray="3 2"
                  strokeWidth={1.8}
                  d={result.kineticsSeries
                    .map((pt, i) => {
                      const x = 46 + (pt.hour / 72) * 394;
                      const y = 182 - (Math.min(maxKineticsY, pt.killedControlCounts) / maxKineticsY) * 152;
                      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                />

                {/* Live 14C */}
                <path
                  fill="none"
                  stroke="#0284c7"
                  strokeWidth={2}
                  d={result.kineticsSeries
                    .map((pt, i) => {
                      const x = 46 + (pt.hour / 72) * 394;
                      const y = 182 - (Math.min(maxKineticsY, pt.liveC14Counts) / maxKineticsY) * 152;
                      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                />

                {/* Live Total (14C + 3H) */}
                <path
                  fill="none"
                  stroke="#059669"
                  strokeWidth={2.4}
                  d={result.kineticsSeries
                    .map((pt, i) => {
                      const x = 46 + (pt.hour / 72) * 394;
                      const tot = pt.liveC14Counts + pt.liveH3Counts;
                      const y = 182 - (Math.min(maxKineticsY, tot) / maxKineticsY) * 152;
                      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                />

                {/* Current elapsed time cursor */}
                {(() => {
                  const clampedHr = Math.min(72, assay.elapsedHours);
                  const cx = 46 + (clampedHr / 72) * 394;
                  return (
                    <line x1={cx} y1={24} x2={cx} y2={182} stroke="#0f172a" strokeDasharray="2 2" strokeWidth={1.2} />
                  );
                })()}

                {/* X-axis ticks */}
                {[0, 24, 48, 72].map((hr) => {
                  const x = 46 + (hr / 72) * 394;
                  return (
                    <text key={hr} x={x} y={196} textAnchor="middle" fontSize={8.5} fill="#475569" fontFamily="IBM Plex Mono">
                      {hr}h
                    </text>
                  );
                })}
                <text x={243} y={212} textAnchor="middle" fontSize={8.5} fill="#475569" fontFamily="IBM Plex Mono">
                  Green: Live Total (³H+¹⁴C) · Blue: Live ¹⁴C · Slate: Killed Ctrl · Red: 3σ LOD
                </text>
              </svg>
            </div>

            {/* Chart 2: SiPM Photon-Burst Pulse-Height Spectrum */}
            <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">SiPM Photon-Burst Pulse-Height Spectrum</h3>
                  <p className="text-[11px] text-slate-500">
                    Separates ³H (18.6 keV β⁻) &amp; ¹⁴C (156 keV β⁻) light bursts above dark noise
                  </p>
                </div>
                {hoveredSpec && (
                  <span className="text-[11px] font-mono tabular-nums text-slate-800 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                    {hoveredSpec.photoelectrons} pe · {hoveredSpec.totalRate.toFixed(1)} cpm
                  </span>
                )}
              </div>

              <svg
                viewBox="0 0 460 220"
                className="w-full h-auto bg-slate-50 border border-slate-200 rounded cursor-crosshair"
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const x = ((e.clientX - rect.left) / rect.width) * 460;
                  const pe = Math.round(1 + ((x - 46) / 394) * 91);
                  setSpectrumHoverPe(Math.max(1, Math.min(92, pe)));
                }}
                onMouseLeave={() => setSpectrumHoverPe(null)}
              >
                {/* Discriminator Gate Windows */}
                <rect x={46 + (3 / 92) * 394} y={24} width={(13 / 92) * 394} height={158} fill="rgba(217, 119, 6, 0.09)" />
                <text x={46 + (9.5 / 92) * 394} y={36} textAnchor="middle" fontSize={8.5} fontWeight={600} fill="#b45309" fontFamily="IBM Plex Mono">
                  ³H Window
                </text>

                <rect x={46 + (22 / 92) * 394} y={24} width={(50 / 92) * 394} height={158} fill="rgba(2, 132, 199, 0.08)" />
                <text x={46 + (47 / 92) * 394} y={36} textAnchor="middle" fontSize={8.5} fontWeight={600} fill="#0369a1" fontFamily="IBM Plex Mono">
                  ¹⁴C Energy Window
                </text>

                <line x1={46} y1={24} x2={46} y2={182} stroke="#94a3b8" strokeWidth={1.2} />
                <line x1={46} y1={182} x2={440} y2={182} stroke="#94a3b8" strokeWidth={1.2} />

                {/* Dark Floor Curve */}
                <path
                  fill="none"
                  stroke="#94a3b8"
                  strokeDasharray="3 2"
                  strokeWidth={1.5}
                  d={result.pulseHeightSpectrum
                    .map((b, i) => {
                      const x = 46 + (b.photoelectrons / 92) * 394;
                      const y = 182 - (Math.min(maxSpecRate, b.darkFloorRate) / maxSpecRate) * 145;
                      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                />

                {/* 3H Signal */}
                <path
                  fill="none"
                  stroke="#d97706"
                  strokeWidth={2}
                  d={result.pulseHeightSpectrum
                    .map((b, i) => {
                      const x = 46 + (b.photoelectrons / 92) * 394;
                      const y = 182 - (Math.min(maxSpecRate, b.h3SignalRate) / maxSpecRate) * 145;
                      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                />

                {/* 14C Signal */}
                <path
                  fill="none"
                  stroke="#0284c7"
                  strokeWidth={2}
                  d={result.pulseHeightSpectrum
                    .map((b, i) => {
                      const x = 46 + (b.photoelectrons / 92) * 394;
                      const y = 182 - (Math.min(maxSpecRate, b.c14SignalRate) / maxSpecRate) * 145;
                      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                />

                {/* Total Detected Spectrum */}
                <path
                  fill="none"
                  stroke="#0f172a"
                  strokeWidth={1.6}
                  d={result.pulseHeightSpectrum
                    .map((b, i) => {
                      const x = 46 + (b.photoelectrons / 92) * 394;
                      const y = 182 - (Math.min(maxSpecRate, b.totalRate) / maxSpecRate) * 145;
                      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                />

                {[10, 30, 50, 70, 90].map((pe) => {
                  const x = 46 + (pe / 92) * 394;
                  return (
                    <text key={pe} x={x} y={196} textAnchor="middle" fontSize={8.5} fill="#475569" fontFamily="IBM Plex Mono">
                      {pe} pe
                    </text>
                  );
                })}
                <text x={243} y={212} textAnchor="middle" fontSize={8.5} fill="#475569" fontFamily="IBM Plex Mono">
                  Photoelectrons / Burst · Amber: ³H · Blue: ¹⁴C · Dashed: SiPM Dark Floor
                </text>
              </svg>
            </div>
          </div>

          {/* 5-Solvent Double-Labeling Extraction Comparison */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Benner Step 5 · Five-Solvent Double-Labeling Extraction Trade (³H vs. ¹⁴C)
                </h3>
                <p className="text-xs text-slate-600">
                  Hydrophobic solvents (Toluene 5.2 / 5.4) selectively extract hydrogen-rich lipids, lifting the ³H/¹⁴C ratio above Water (5.1) when cellular life is present.
                </p>
              </div>
              <span className="text-xs font-mono font-semibold text-sky-800 tabular-nums">
                ΔR_lipid = {result.lipidEnrichmentDeltaR.toFixed(2)}× (Tol ÷ H₂O)
              </span>
            </div>

            <div className="space-y-2.5">
              {result.extractionComparison.map((row) => {
                const isSelected = row.medium.id === assay.extractionMedium;
                const c14Pct = Math.min(100, (row.netC14Counts / maxExtractTotal) * 100);
                const h3Pct = Math.min(100 - c14Pct, (row.netH3Counts / maxExtractTotal) * 100);
                return (
                  <button
                    key={row.medium.id}
                    type="button"
                    onClick={() => setAssay((prev) => ({ ...prev, extractionMedium: row.medium.id }))}
                    className={`w-full text-left p-2.5 rounded border transition-colors ${
                      isSelected ? 'bg-sky-50/70 border-sky-400' : 'bg-slate-50/50 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-1.5">
                      <span className="font-medium text-slate-900">
                        <span className="font-mono text-slate-500 mr-1.5">{row.medium.stepCode}</span>
                        {row.medium.name}
                      </span>
                      <span className="font-mono tabular-nums text-[11px] text-slate-700">
                        ¹⁴C {row.netC14Counts.toFixed(0)} · ³H {row.netH3Counts.toFixed(0)} ·{' '}
                        <strong className="text-slate-900">³H/¹⁴C = {row.h3ToC14Ratio.toFixed(2)}</strong> · SNR {row.snrCombined.toFixed(1)}σ
                      </span>
                    </div>
                    <div className="h-2.5 w-full bg-slate-200/80 rounded overflow-hidden flex">
                      <div style={{ width: `${c14Pct}%` }} className="bg-sky-600 h-full" />
                      <div style={{ width: `${h3Pct}%` }} className="bg-amber-500 h-full" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Tabbed Science Console: UHF Telemetry Table | Layman Guide & Formulas | Oxidant Screening */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['telemetry', 'Option A 3-Probe UHF Telemetry Results'],
                ['formulas', 'Plain-Language Guide & Live Formulas (Benner Process)'],
                ['oxidants', 'Probe A-3 · 5-Test Colorimetric Oxidant Screening'],
              ] as [BottomConsoleTab, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setBottomTab(id)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  bottomTab === id
                    ? 'bg-slate-900 text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {bottomTab === 'telemetry' && (
            <button
              type="button"
              onClick={() => setShowRawFrames((v) => !v)}
              className="text-xs font-mono text-sky-700 hover:underline"
            >
              {showRawFrames ? 'Hide Raw UHF Packets' : 'Inspect Raw 400 MHz UHF Frames'}
            </button>
          )}
        </div>

        <div className="p-5">
          {/* TAB 1: OPTION A 3-PROBE UHF TELEMETRY */}
          {bottomTab === 'telemetry' && (
            <div className="space-y-5">
              <div className="overflow-x-auto border border-slate-200 rounded">
                <table className="w-full text-xs text-left font-mono tabular-nums">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Probe</th>
                      <th className="px-3 py-2">Assigned Option A Science Role</th>
                      <th className="px-3 py-2 text-right">Temp / P</th>
                      <th className="px-3 py-2 text-right">Net ³H / ¹⁴C</th>
                      <th className="px-3 py-2 text-right">Ctrl Cts</th>
                      <th className="px-3 py-2 text-right">ΔR_lipid</th>
                      <th className="px-3 py-2 text-right">SNR</th>
                      <th className="px-3 py-2 text-right">Batt / UHF</th>
                      <th className="px-3 py-2 text-right">CRC-16</th>
                      <th className="px-3 py-2">State</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {result.probePackets.map((pkt) => (
                      <tr key={pkt.probeId} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-semibold text-slate-900">Probe {pkt.probeId}</td>
                        <td className="px-3 py-2 font-sans text-slate-700">{pkt.role}</td>
                        <td className="px-3 py-2 text-right">
                          {pkt.chamberTempC}°C / {pkt.chamberPressureMbar} mb
                        </td>
                        <td className="px-3 py-2 text-right">
                          {pkt.probeId === 'A-3'
                            ? `OX ${pkt.oxidantIndexAbs.toFixed(3)} AU`
                            : `${pkt.netH3Counts.toFixed(0)} / ${pkt.netC14Counts.toFixed(0)}`}
                        </td>
                        <td className="px-3 py-2 text-right">{pkt.ctrlTotalCounts.toFixed(0)}</td>
                        <td className="px-3 py-2 text-right">
                          {pkt.probeId === 'A-3' ? '—' : `${pkt.h3C14PolarityIndex.toFixed(2)}×`}
                        </td>
                        <td className="px-3 py-2 text-right font-semibold text-slate-900">
                          {pkt.snrSigma.toFixed(2)}σ
                        </td>
                        <td className="px-3 py-2 text-right">
                          {pkt.batteryRemainingWh.toFixed(1)} Wh · +{pkt.uhfLinkMarginDb.toFixed(1)} dB
                        </td>
                        <td className="px-3 py-2 text-right text-slate-500">0x{pkt.crc16Hex}</td>
                        <td className="px-3 py-2 font-semibold">
                          <span
                            className={
                              pkt.statusFlag === 'ALERT'
                                ? 'text-rose-700'
                                : pkt.statusFlag === 'CAUTION'
                                  ? 'text-amber-700'
                                  : 'text-emerald-700'
                            }
                          >
                            {pkt.statusFlag === 'ALERT'
                              ? '✖ ALERT'
                              : pkt.statusFlag === 'CAUTION'
                                ? '▲ CAUTION'
                                : '● NOMINAL'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Indirect N & S Capture Channels (Benner Section h on Probe A-2) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {result.indirectCaptures.map((ic) => (
                  <div key={ic.id} className="border border-slate-200 rounded p-3.5 bg-slate-50/50 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-900">Probe A-2 · {ic.pathway}</span>
                      <span className={`font-mono font-semibold ${ic.positive ? 'text-emerald-700' : 'text-slate-500'}`}>
                        {ic.positive ? '● CAPTURED' : '○ BASELINE'}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-600 tabular-nums">
                      Feed: {ic.gasSource} → {ic.reducedProduct} · Trap: {ic.captureAgent}
                    </div>
                    <div className="text-xs font-mono text-slate-800 tabular-nums">
                      Yield: <strong>{ic.capturedFemtomolPerG.toFixed(2)} fmol/g</strong> · Signal/Bg:{' '}
                      <strong>{ic.signalToBackground.toFixed(2)}×</strong>
                    </div>
                  </div>
                ))}
              </div>

              {showRawFrames && (
                <pre className="bg-slate-950 text-slate-200 rounded p-4 text-[11px] font-mono overflow-x-auto leading-relaxed">
                  {result.probePackets
                    .map(
                      (p) =>
                        `[FREYA-UHF-400MHz] PKT#${p.packetSeq} PROBE=${p.probeId} ${p.solTimestamp} STEP=${p.activeStep} ` +
                        `T=${p.chamberTempC}C P=${p.chamberPressureMbar}mb H3=${p.netH3Counts} C14=${p.netC14Counts} ` +
                        `CTRL=${p.ctrlTotalCounts} dR=${p.h3C14PolarityIndex} SNR=${p.snrSigma}s BATT=${p.batteryRemainingWh}Wh ` +
                        `LINK=+${p.uhfLinkMarginDb}dB LEN=${p.packetBytes}B CRC16=0x${p.crc16Hex}`
                    )
                    .join('\n')}
                </pre>
              )}
            </div>
          )}

          {/* TAB 2: PLAIN-LANGUAGE GUIDE & LIVE FORMULAS */}
          {bottomTab === 'formulas' && (
            <div className="space-y-6">
              {/* NITLS Foundations */}
              <div className="space-y-2.5">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900">
                    Why This Experiment Works — Five Core Astrobiology Principles (Benner NITLS §a–e)
                  </h4>
                  <p className="text-xs text-slate-600">
                    Instead of assuming Martian microbes eat Earth sugar (like 1976 Viking), FREYA tests whether Martian soil converts Mars’s own atmospheric gases into solid organic matter and oily membranes.
                  </p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                  {NITLS_STATEMENTS.map((n) => (
                    <div key={n.code} className="border border-slate-200 rounded p-3 bg-slate-50/60 space-y-1">
                      <div className="text-xs font-semibold text-slate-900">
                        <span className="font-mono text-sky-700 mr-1">{n.code}</span>
                        {n.title}
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed">{n.plain}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* 6 Live-Substituted Equations */}
              <div className="space-y-3">
                <h4 className="text-sm font-semibold text-slate-900">
                  Live Governing Equations &amp; Plain-Language Breakdown
                </h4>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {result.formulas.map((f) => (
                    <div key={f.id} className="border border-slate-200 rounded-lg p-4 space-y-2.5 bg-white">
                      <div className="flex items-baseline justify-between gap-2">
                        <h5 className="text-sm font-semibold text-slate-900">{f.title}</h5>
                        <span className="text-[11px] font-mono text-slate-500 shrink-0">{f.stageTag}</span>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">
                        <strong className="text-slate-900">In Plain English:</strong> {f.laymanExplanation}
                      </p>
                      <div className="bg-slate-50 border border-slate-200 rounded p-2.5 space-y-1 font-mono text-[11px] tabular-nums">
                        <div className="text-slate-900 font-semibold">{f.symbolic}</div>
                        <div className="text-slate-600 break-words">= {f.substituted}</div>
                        <div className="text-sky-800 font-semibold pt-0.5">→ {f.result}</div>
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">Source: {f.reference}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: PROBE A-3 COLORIMETRIC OXIDANT SCREENING */}
          {bottomTab === 'oxidants' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900">
                    Probe A-3 · Five-Channel Colorimetric &amp; Fluorometric Oxidant Screen (Benner §m)
                  </h4>
                  <p className="text-xs text-slate-600">
                    Resolves the 1976 Viking Gas Exchange O₂ mystery by independently measuring H₂O₂, peroxides, superoxide (O₂⁻), and trapped O₂ across 410–580 nm LED photometry.
                  </p>
                </div>
                <span className="text-xs font-mono text-slate-700 tabular-nums">
                  Simulated Soil Oxidants: {assay.oxidantWtPct.toFixed(2)} wt% · Triggered:{' '}
                  {result.oxidantTests.filter((t) => t.detected).length}/5
                </span>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 font-mono text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Code</th>
                      <th className="px-3 py-2">Reagent &amp; Optical Channel</th>
                      <th className="px-3 py-2">Target Species</th>
                      <th className="px-3 py-2 text-right">Measured</th>
                      <th className="px-3 py-2 text-right">Threshold</th>
                      <th className="px-3 py-2">Detection</th>
                      <th className="px-3 py-2">Viking Resolution Context</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {result.oxidantTests.map((t) => (
                      <tr key={t.id} className={t.detected ? 'bg-amber-50/50' : ''}>
                        <td className="px-3 py-2 font-mono font-semibold text-slate-900">{t.code}</td>
                        <td className="px-3 py-2 font-medium text-slate-900">
                          {t.reagent} <span className="font-mono text-slate-500">({t.wavelengthNm} nm {t.mode})</span>
                        </td>
                        <td className="px-3 py-2 text-slate-700">{t.targetSpecies}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold text-slate-900">
                          {t.measuredSignal} <span className="text-slate-500 font-normal">{t.unit.split(' ')[0]}</span>
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-600">
                          {t.thresholdSignal}
                        </td>
                        <td className="px-3 py-2 font-mono font-semibold">
                          <span className={t.detected ? 'text-amber-700' : 'text-emerald-700'}>
                            {t.detected ? '▲ ELEVATED' : '● LOW'}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-slate-600 max-w-xs">{t.vikingContext}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
