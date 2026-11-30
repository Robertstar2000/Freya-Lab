import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Gauge,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useFreya } from '../context/FreyaContext';
import {
  LOC_SPEC,
  createDefaultLocInputs,
  evaluateLabOnChip,
  getAppendixALocScadSource,
  type LocOpticalInputs,
} from '../physics/labOnChipModel';
import type { LocViewMode } from '../types/freya';
import { renderScadBlueprintToCanvas } from '../utils/scadBlueprintRenderer';

export const LabOnChipSection: React.FC = () => {
  const { state, sim, updateScad, setActiveView } = useFreya();
  const [inputs, setInputs] = useState<LocOpticalInputs>(() => createDefaultLocInputs());
  const [copiedScad, setCopiedScad] = useState(false);
  const [canvasTick, setCanvasTick] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const activeLocViewMode: LocViewMode = state.scad.locViewMode ?? inputs.viewMode;

  const evalResult = useMemo(
    () => evaluateLabOnChip({ ...inputs, viewMode: activeLocViewMode }, state, sim),
    [inputs, activeLocViewMode, state, sim]
  );

  const scadSource = useMemo(
    () => getAppendixALocScadSource(activeLocViewMode),
    [activeLocViewMode]
  );

  const passCount = evalResult.verificationChecklist.filter((item) => item.passed).length;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setCanvasTick((t) => t + 1));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = rect.width;
    const h = rect.height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    renderScadBlueprintToCanvas(ctx, w, h, 'loc_chip', state, sim, {
      formulas: true,
      comments: true,
      massAndN2: true,
    });
  }, [state, sim, canvasTick, activeLocViewMode]);

  const handleModeChange = (mode: LocViewMode) => {
    updateScad({ locViewMode: mode });
    setInputs((prev) => ({ ...prev, viewMode: mode }));
  };

  const handleCopyScad = async () => {
    try {
      await navigator.clipboard.writeText(scadSource);
      setCopiedScad(true);
      setTimeout(() => setCopiedScad(false), 1800);
    } catch {
      setCopiedScad(false);
    }
  };

  const handleDownloadScad = () => {
    const blob = new Blob([scadSource], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'freya-loc-chip.scad';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `freya-loc-chip-${activeLocViewMode}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleExportTelemetryJson = () => {
    const payload = {
      documentRef: 'FREYA Lab-on-Chip Engineering Package (27 Nov 2026)',
      configKey: state.configKey,
      elapsedMissionHours: state.mission.operationHours,
      batteryVoltageV: 14.8,
      spec: LOC_SPEC,
      inputs: { ...inputs, viewMode: activeLocViewMode },
      evaluation: evalResult,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `freya-loc-telemetry-config-${state.configKey.toLowerCase()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const applyCalibrationPreset = () => {
    setInputs((prev) => ({
      ...prev,
      referenceI0: 1000,
      darkId: 20,
      saturationCeiling: 4000,
      stationIntensities: [921.6, 657.0, 392.4],
    }));
  };

  const injectNonpositiveFault = () => {
    setInputs((prev) => ({
      ...prev,
      referenceI0: 1000,
      darkId: 20,
      saturationCeiling: 4000,
      stationIntensities: [921.6, 18.0, 392.4],
    }));
  };

  const injectSaturatedFault = () => {
    setInputs((prev) => ({
      ...prev,
      referenceI0: 1000,
      darkId: 20,
      saturationCeiling: 4000,
      stationIntensities: [921.6, 4095, 392.4],
    }));
  };

  const injectInvalidReferenceFault = () => {
    setInputs((prev) => ({
      ...prev,
      referenceI0: 20,
      darkId: 25,
      saturationCeiling: 4000,
      stationIntensities: [921.6, 657.0, 392.4],
    }));
  };

  const pressureNominal =
    inputs.manifoldPressureMbar >= 100 &&
    inputs.manifoldPressureMbar < inputs.overpressureLimitMbar &&
    inputs.leakRateMbarPerHr <= 0.5;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-slate-500">
            Safe Inert-Media Bench Demonstrator · Coupled to FREYA Config {state.configKey}
          </div>
          <h2 className="mt-1 text-xl font-semibold text-slate-900">
            FREYA Lab-on-Chip Optical Cartridge, Digital Scintillator &amp; 3D-CF Cutout SiPM Clamps
          </h2>
          <p className="mt-1 text-xs text-slate-600 max-w-3xl">
            Five isolated 30 × 12 × 9.2 mm (clamped) Lab-on-Chip modules per probe—each integrating a 4.5 mm digital scintillator radiation counter, 3×3 mm SiPM die, 24-bit SPI counter ASIC, and 3D-printed CF-PEEK cutout SiPM clamp bridge with PEEK lock pins (30.25 g total, zero interior metal, inside{' '}
            <span className="font-mono text-slate-800">PRB-SCI</span>, replacing the bulky 95 g standalone SiPM block).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <a
            href={LOC_SPEC.githubProvenance.pdfPath}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
          >
            <FileText className="h-3.5 w-3.5" />
            Engineering Package (.pdf)
          </a>
          <button
            type="button"
            onClick={handleExportTelemetryJson}
            className="inline-flex items-center gap-1.5 border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export Telemetry JSON
          </button>
          <button
            type="button"
            onClick={() => {
              setInputs(createDefaultLocInputs());
              updateScad({ locViewMode: 'exploded' });
            }}
            className="inline-flex items-center gap-1.5 border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* 6-KPI Telemetry Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="border border-slate-200 bg-white p-3">
          <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500">Cartridge Array</div>
          <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-900">
            {LOC_SPEC.chipCount} chips · {evalResult.totalChipMassG.toFixed(0)} g
          </div>
          <div className="text-[11px] font-mono text-slate-600 tabular-nums">
            {evalResult.probeMassPct.toFixed(2)}% of {state.mission.probeKg.toFixed(1)} kg probe
          </div>
        </div>

        <div className="border border-slate-200 bg-white p-3">
          <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500">Optical Cells</div>
          <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-900">
            {evalResult.nominalCellVolumeUl.toFixed(2)} µL/cell
          </div>
          <div className="text-[11px] font-mono text-slate-600 tabular-nums">
            3/chip · {LOC_SPEC.totalChannels} channels total
          </div>
        </div>

        <div className="border border-slate-200 bg-white p-3">
          <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500">Mean Absorbance</div>
          <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-sky-700">
            {evalResult.meanAbsorbanceAu !== null ? `${evalResult.meanAbsorbanceAu.toFixed(3)} AU` : 'FAULT'}
          </div>
          <div className="text-[11px] font-mono text-slate-600 tabular-nums">
            {evalResult.validStationCount}/3 optical stations valid
          </div>
        </div>

        <div className="border border-slate-200 bg-white p-3">
          <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500">Power (No Double Count)</div>
          <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-900">
            {evalResult.activePowerMw} mW / {evalResult.averagePowerMw.toFixed(2)} mW
          </div>
          <div className="text-[11px] font-mono text-slate-600 tabular-nums">
            @{inputs.dutyCyclePct.toFixed(1)}% duty ({evalResult.energyOverMissionWh.toFixed(2)} Wh)
          </div>
        </div>

        <div className="border border-slate-200 bg-white p-3">
          <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500">Inert Manifold</div>
          <div
            className={`mt-1 text-lg font-semibold font-mono tabular-nums ${
              pressureNominal ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {inputs.manifoldPressureMbar} mbar
          </div>
          <div className="text-[11px] font-mono text-slate-600 tabular-nums">
            Leak {inputs.leakRateMbarPerHr.toFixed(2)} mbar/h (lim {inputs.overpressureLimitMbar})
          </div>
        </div>

        <div className="border border-slate-200 bg-white p-3">
          <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500">Section 6 Checks</div>
          <div
            className={`mt-1 text-lg font-semibold font-mono tabular-nums ${
              passCount === evalResult.verificationChecklist.length ? 'text-emerald-700' : 'text-amber-700'
            }`}
          >
            {passCount}/{evalResult.verificationChecklist.length} PASS
          </div>
          <div className="text-[11px] font-mono text-slate-600">Synced w/ CAD &amp; SRS</div>
        </div>
      </div>

      {/* Appendix A CAD Blueprint Canvas + Interactive View Switcher */}
      <div className="border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-900">
              Appendix A OpenSCAD Blueprint (30 × 12 × 9.2 mm w/ Digital Scintillator &amp; 3D-CF Cutout SiPM Clamps)
            </span>
            <span className="text-slate-300">|</span>
            <div className="flex items-center gap-1">
              {(['assembled', 'exploded', 'base'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => handleModeChange(mode)}
                  className={`px-2.5 py-1 text-xs font-mono transition-colors ${
                    activeLocViewMode === mode
                      ? 'bg-sky-700 text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  view_mode=&quot;{mode}&quot;
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveView('scad')}
              className="border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-mono text-slate-700 hover:bg-slate-100"
            >
              Open in Master CAD Suite
            </button>
            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-1.5 border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-mono text-slate-700 hover:bg-slate-100"
            >
              <Camera className="h-3.5 w-3.5" />
              PNG Sheet
            </button>
            <button
              type="button"
              onClick={handleDownloadScad}
              className="inline-flex items-center gap-1.5 bg-slate-900 px-2.5 py-1 text-[11px] font-mono text-white hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              freya-loc-chip.scad
            </button>
          </div>
        </div>

        <div className="w-full overflow-x-auto bg-[#08101c]">
          <div ref={containerRef} className="relative min-w-[920px] w-full h-[560px] bg-[#08101c]">
            <canvas ref={canvasRef} className="h-full w-full block" />
          </div>
        </div>
      </div>

      {/* Split Workspace: Optical Readout Bench (Left) & Inert Pressure Control Architecture (Right) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Optical Readout Equation & Calibration/Fault Bench */}
        <div className="border border-slate-200 bg-white p-4 space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Optical Absorbance Readout &amp; Fault Guard Verification
              </h3>
              <p className="text-xs font-mono text-slate-500">
                A = −log₁₀[(I − I_d) / (I₀ − I_d)] · Rejects I ≤ I_d, I₀ ≤ I_d, and saturated ADC values
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5 text-[11px] font-mono">
              <button
                type="button"
                onClick={applyCalibrationPreset}
                className="border border-sky-300 bg-sky-50 px-2 py-1 text-sky-800 hover:bg-sky-100"
              >
                PDF 92/65/38% Cal
              </button>
              <button
                type="button"
                onClick={injectNonpositiveFault}
                className="border border-rose-200 bg-rose-50 px-2 py-1 text-rose-800 hover:bg-rose-100"
              >
                Inject I ≤ I_d
              </button>
              <button
                type="button"
                onClick={injectSaturatedFault}
                className="border border-amber-300 bg-amber-50 px-2 py-1 text-amber-800 hover:bg-amber-100"
              >
                Inject Saturated
              </button>
              <button
                type="button"
                onClick={injectInvalidReferenceFault}
                className="border border-slate-300 bg-slate-50 px-2 py-1 text-slate-700 hover:bg-slate-100"
              >
                Inject Bad I₀
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs font-mono">
            <label className="block border border-slate-200 bg-slate-50 p-2.5">
              <div className="flex justify-between text-slate-600">
                <span>Reference I₀ (counts)</span>
                <span className="font-semibold text-slate-900 tabular-nums">{inputs.referenceI0}</span>
              </div>
              <input
                type="range"
                min={0}
                max={4095}
                step={5}
                value={inputs.referenceI0}
                onChange={(e) => setInputs((p) => ({ ...p, referenceI0: Number(e.target.value) }))}
                className="mt-1.5 w-full accent-sky-700"
              />
            </label>

            <label className="block border border-slate-200 bg-slate-50 p-2.5">
              <div className="flex justify-between text-slate-600">
                <span>Dark Reading I_d (counts)</span>
                <span className="font-semibold text-slate-900 tabular-nums">{inputs.darkId}</span>
              </div>
              <input
                type="range"
                min={0}
                max={250}
                step={1}
                value={inputs.darkId}
                onChange={(e) => setInputs((p) => ({ ...p, darkId: Number(e.target.value) }))}
                className="mt-1.5 w-full accent-sky-700"
              />
            </label>

            <label className="block border border-slate-200 bg-slate-50 p-2.5">
              <div className="flex justify-between text-slate-600">
                <span>ADC Saturation Ceiling</span>
                <span className="font-semibold text-slate-900 tabular-nums">{inputs.saturationCeiling}</span>
              </div>
              <input
                type="range"
                min={1200}
                max={4095}
                step={50}
                value={inputs.saturationCeiling}
                onChange={(e) => setInputs((p) => ({ ...p, saturationCeiling: Number(e.target.value) }))}
                className="mt-1.5 w-full accent-sky-700"
              />
            </label>
          </div>

          <div className="overflow-x-auto border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 font-mono text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Cell</th>
                  <th className="px-3 py-2">Pos (x)</th>
                  <th className="px-3 py-2">Raw I Slider</th>
                  <th className="px-3 py-2 text-right">Transmission</th>
                  <th className="px-3 py-2 text-right">Absorbance</th>
                  <th className="px-3 py-2">Guard Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {evalResult.stations.map((st, idx) => (
                  <tr key={st.stationIndex} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2 font-mono font-semibold text-slate-900">
                      Station {st.stationIndex}
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-600 tabular-nums">
                      x = {st.centerXMm} mm
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2 font-mono tabular-nums">
                        <input
                          type="range"
                          min={0}
                          max={4095}
                          step={0.5}
                          value={inputs.stationIntensities[idx]}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setInputs((prev) => {
                              const next: [number, number, number] = [...prev.stationIntensities] as [
                                number,
                                number,
                                number,
                              ];
                              next[idx] = val;
                              return { ...prev, stationIntensities: next };
                            });
                          }}
                          className="w-24 accent-sky-700"
                        />
                        <span className="w-12 text-right text-slate-800">{st.rawI.toFixed(1)}</span>
                      </div>
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700">
                      {st.transmissionPct !== null ? `${st.transmissionPct.toFixed(1)}%` : '—'}
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums text-slate-900">
                      {st.absorbanceAu !== null ? `${st.absorbanceAu.toFixed(3)} AU` : 'REJECTED'}
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px]">
                      {st.valid ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" /> VALID
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-700" title={st.statusNote}>
                          <XCircle className="h-3.5 w-3.5" /> {st.status}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-slate-200 bg-slate-50 font-mono text-xs">
                <tr>
                  <td colSpan={4} className="px-3 py-2 text-right font-semibold text-slate-700">
                    Mean Valid Absorbance across 3 Stations:
                  </td>
                  <td className="px-3 py-2 text-right font-bold tabular-nums text-sky-700">
                    {evalResult.meanAbsorbanceAu !== null ? `${evalResult.meanAbsorbanceAu.toFixed(3)} AU` : 'N/A'}
                  </td>
                  <td className="px-3 py-2 text-[11px] text-slate-500">
                    Ref PDF Table: 0.036 / 0.187 / 0.420 (Mean 0.214)
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* Right: Inert Gas Containment Loop + Coupled Budgets */}
        <div className="space-y-5 lg:col-span-5">
          <div className="border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center gap-2">
                <Gauge className="h-4 w-4 text-sky-700" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Sealed Inert Pressure Control Loop
                </h3>
              </div>
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-mono font-semibold ${
                  pressureNominal ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {pressureNominal ? <ShieldCheck className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
                {pressureNominal ? 'SEALED & ISOLATED' : 'INTERLOCK ALERT'}
              </span>
            </div>

            {/* Clean SVG Schematic of the 4-block inert pressure architecture */}
            <svg viewBox="0 0 460 128" className="w-full border border-slate-200 bg-slate-50">
              <defs>
                <marker id="locArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#0369a1" />
                </marker>
              </defs>
              {/* Block 1: Inert Supply */}
              <rect x="10" y="28" width="90" height="54" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.2" />
              <text x="55" y="49" textAnchor="middle" className="fill-slate-900 font-mono text-[9.5px] font-semibold">
                Inert Gas
              </text>
              <text x="55" y="63" textAnchor="middle" className="fill-slate-600 font-mono text-[8.5px]">
                Supply (Sealed)
              </text>

              <line x1="100" y1="55" x2="122" y2="55" stroke="#0369a1" strokeWidth="1.6" markerEnd="url(#locArrow)" />

              {/* Block 2: Pressure Controller */}
              <rect x="124" y="28" width="96" height="54" fill="#ffffff" stroke="#0284c7" strokeWidth="1.4" />
              <text x="172" y="48" textAnchor="middle" className="fill-slate-900 font-mono text-[9.5px] font-semibold">
                Controller
              </text>
              <text x="172" y="62" textAnchor="middle" className="fill-sky-700 font-mono text-[9px] font-semibold">
                {inputs.manifoldPressureMbar} mbar
              </text>

              <line x1="220" y1="55" x2="242" y2="55" stroke="#0369a1" strokeWidth="1.6" markerEnd="url(#locArrow)" />

              {/* Block 3: Isolation Manifold */}
              <rect x="244" y="22" width="92" height="66" fill="#f0f9ff" stroke="#0369a1" strokeWidth="1.4" />
              <text x="290" y="44" textAnchor="middle" className="fill-slate-900 font-mono text-[9.5px] font-semibold">
                Isolation
              </text>
              <text x="290" y="57" textAnchor="middle" className="fill-slate-900 font-mono text-[9.5px] font-semibold">
                Manifold
              </text>
              <text x="290" y="72" textAnchor="middle" className="fill-slate-600 font-mono text-[8px]">
                No Mars Venting
              </text>

              {/* 5 circuit stubs */}
              {[18, 36, 55, 74, 92].map((cy, idx) => (
                <g key={idx}>
                  <line x1="336" y1={Math.min(82, Math.max(28, cy))} x2="358" y2={cy} stroke="#0369a1" strokeWidth="1.2" />
                  <rect x="360" y={cy - 7} width="90" height="14" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1" />
                  <text x="405" y={cy + 3} textAnchor="middle" className="fill-slate-800 font-mono text-[8px]">
                    Circuit {idx + 1} (3 ch)
                  </text>
                </g>
              ))}

              <text x="10" y="114" className="fill-slate-600 font-mono text-[8.5px]">
                Contained closed-loop testbed · Inter-chip cross-talk blocked · Overpressure guard @ {inputs.overpressureLimitMbar} mbar
              </text>
            </svg>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 text-xs font-mono">
              <label className="block">
                <div className="flex justify-between text-slate-600">
                  <span>Setpoint</span>
                  <span className="font-semibold text-slate-900 tabular-nums">{inputs.manifoldPressureMbar} mbar</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={1050}
                  step={10}
                  value={inputs.manifoldPressureMbar}
                  onChange={(e) => setInputs((p) => ({ ...p, manifoldPressureMbar: Number(e.target.value) }))}
                  className="w-full accent-sky-700"
                />
              </label>

              <label className="block">
                <div className="flex justify-between text-slate-600">
                  <span>Leak Check</span>
                  <span className="font-semibold text-slate-900 tabular-nums">{inputs.leakRateMbarPerHr.toFixed(2)} mbar/h</span>
                </div>
                <input
                  type="range"
                  min={0.01}
                  max={0.8}
                  step={0.01}
                  value={inputs.leakRateMbarPerHr}
                  onChange={(e) => setInputs((p) => ({ ...p, leakRateMbarPerHr: Number(e.target.value) }))}
                  className="w-full accent-sky-700"
                />
              </label>

              <label className="block">
                <div className="flex justify-between text-slate-600">
                  <span>Duty Cycle</span>
                  <span className="font-semibold text-slate-900 tabular-nums">{inputs.dutyCyclePct.toFixed(1)}%</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={10}
                  step={0.5}
                  value={inputs.dutyCyclePct}
                  onChange={(e) => setInputs((p) => ({ ...p, dutyCyclePct: Number(e.target.value) }))}
                  className="w-full accent-sky-700"
                />
              </label>
            </div>
          </div>

          {/* Coupled Mass & Power Card (Explicit Zero Double Counting) */}
          <div className="border border-slate-200 bg-white p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-sm font-semibold text-slate-900">
                Mission Budget Coupling (Zero Double Counting)
              </h3>
              <span className="font-mono text-[11px] text-emerald-700 font-semibold">
                {evalResult.powerWithinExistingBudget ? 'LINKED & CLOSED' : 'EXCEEDS SCREEN BUDGET'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 font-mono">
              <div className="bg-slate-50 border border-slate-200 p-2.5">
                <div className="text-[10px] uppercase text-slate-500">PRB-SCI Mass Allocation</div>
                <div className="mt-1 font-semibold text-slate-900 tabular-nums">
                  {evalResult.totalChipMassG.toFixed(1)} g LoC+Scint + {evalResult.prbSciRemainingManifoldG.toFixed(1)} g manifold
                </div>
                <div className="text-[11px] text-slate-600 tabular-nums">
                  = 115.0 g CBE inside reallocated PRB-SCI
                </div>
              </div>
              <div className="bg-slate-50 border border-slate-200 p-2.5">
                <div className="text-[10px] uppercase text-slate-500">Science Screen Load Link</div>
                <div className="mt-1 font-semibold text-slate-900 tabular-nums">
                  {evalResult.energyOverMissionWh.toFixed(3)} Wh / {evalResult.missionScreenBudgetWh.toFixed(1)} Wh
                </div>
                <div className="text-[11px] text-slate-600 tabular-nums">
                  150+75+50+50+30 mW = {evalResult.activePowerMw} mW active
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Shared Digital Telemetry Bus (5 Chips, 15 Channels) */}
      <div className="border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
          <h3 className="text-sm font-semibold text-slate-900">
            Shared Digital Telemetry Bus (5 Addresses 0x10–0x14 · 15 Optical Ch · 5× Digital Scintillator Counters &amp; 3D-CF Cutout SiPM Clamps)
          </h3>
          <span className="text-xs font-mono text-slate-600 tabular-nums">
            Bus Supply: 14.8 V / 30 V SiPM Bias · Window: {state.mission.operationHours} h
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50/70 font-mono text-[11px] uppercase text-slate-500">
              <tr>
                <th className="px-3 py-2">Addr</th>
                <th className="px-3 py-2">Isolated Circuit</th>
                <th className="px-3 py-2 text-right">P / T</th>
                <th className="px-3 py-2">3× Absorbances (AU)</th>
                <th className="px-3 py-2 text-right">Digital Scint (cps)</th>
                <th className="px-3 py-2">3D-CF SiPM Clamp</th>
                <th className="px-3 py-2">Health</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {evalResult.chipBus.map((row) => (
                <tr key={row.busAddressHex} className="hover:bg-slate-50/70">
                  <td className="px-3 py-2 font-mono font-semibold text-sky-700">{row.busAddressHex}</td>
                  <td className="px-3 py-2 font-medium text-slate-900">{row.circuitName}</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700">
                    {row.pressureMbar.toFixed(0)} mbar · {row.tempC.toFixed(1)}°C
                  </td>
                  <td className="px-3 py-2 font-mono font-semibold tabular-nums text-slate-900">
                    {row.absorbances.map((a) => (a !== null ? a.toFixed(3) : 'ERR')).join(' / ')}
                  </td>
                  <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums text-purple-700">
                    {row.digitalScintCps.toFixed(1)} cps
                  </td>
                  <td className="px-3 py-2 font-mono text-[11px] text-slate-700">
                    <span className="text-emerald-700 font-semibold">{row.sipmClampLocked ? 'LOCKED' : 'OPEN'}</span> · {row.sipmBiasV.toFixed(1)}V
                  </td>
                  <td className="px-3 py-2 font-mono text-[11px] font-semibold">
                    {row.health === 'NOMINAL' ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" /> NOMINAL
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-rose-700">
                        <AlertTriangle className="h-3.5 w-3.5" /> {row.health}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mechanical Integration inside Science Probe & 7-Tube <-> 5-Chip Architecture */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="border border-slate-200 bg-white p-4 space-y-3 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Probe Mechanical Integration (SCAD-08..14)
              </h3>
              <p className="text-xs font-mono text-slate-500">
                5 chips mounted radially @ R={evalResult.mechanicalIntegration.locRingRadiusMm} mm, z=
                {evalResult.mechanicalIntegration.locZBottomMm}..{evalResult.mechanicalIntegration.locZTopMm} mm
              </p>
            </div>
            <span
              className={`font-mono text-[11px] font-semibold inline-flex items-center gap-1 ${
                evalResult.mechanicalIntegration.allClearancesPass ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {evalResult.mechanicalIntegration.allClearancesPass ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <XCircle className="h-3.5 w-3.5" />
              )}
              {evalResult.mechanicalIntegration.allClearancesPass ? 'ALL CLEAR' : 'CLASH'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs font-mono tabular-nums">
            <div className="border border-slate-200 bg-slate-50 p-2.5">
              <div className="text-[10px] uppercase text-slate-500">Clearance to Stepper</div>
              <div className="mt-0.5 font-semibold text-slate-900">
                +{evalResult.mechanicalIntegration.stepperRadialClearanceMm.toFixed(2)} mm
              </div>
              <div className="text-[11px] text-slate-500">Inner R 28.90 &gt; 16.0 mm (9.2 mm clamped)</div>
            </div>
            <div className="border border-slate-200 bg-slate-50 p-2.5">
              <div className="text-[10px] uppercase text-slate-500">Clearance to CFRP Wall</div>
              <div className="mt-0.5 font-semibold text-slate-900">
                +{evalResult.mechanicalIntegration.wallRadialClearanceMm.toFixed(2)} mm
              </div>
              <div className="text-[11px] text-slate-500">
                Corner 38.57 &lt; {evalResult.mechanicalIntegration.upperInnerRadiusMm.toFixed(1)} mm
              </div>
            </div>
            <div className="border border-slate-200 bg-slate-50 p-2.5">
              <div className="text-[10px] uppercase text-slate-500">Adjacent Chip Gap</div>
              <div className="mt-0.5 font-semibold text-slate-900">
                +{evalResult.mechanicalIntegration.adjacentChipChordGapMm.toFixed(1)} mm
              </div>
              <div className="text-[11px] text-slate-500">Leaves sector for HV-Bias PWB &amp; cell</div>
            </div>
            <div className="border border-slate-200 bg-slate-50 p-2.5">
              <div className="text-[10px] uppercase text-slate-500">Drogue Floor Headroom</div>
              <div className="mt-0.5 font-semibold text-slate-900">
                +{evalResult.mechanicalIntegration.drogueAxialClearanceMm.toFixed(1)} mm
              </div>
              <div className="text-[11px] text-slate-500">z_top 238 &lt;= 278 mm</div>
            </div>
            <div className="border border-slate-200 bg-slate-50 p-2.5">
              <div className="text-[10px] uppercase text-slate-500">R50 Harpoon Burial</div>
              <div className="mt-0.5 font-semibold text-slate-900">
                {evalResult.mechanicalIntegration.harpoonBurialMarginMm >= 0 ? '+' : ''}
                {evalResult.mechanicalIntegration.harpoonBurialMarginMm.toFixed(1)} mm
              </div>
              <div className="text-[11px] text-slate-500">z=48 mm below duricrust</div>
            </div>
            <div className="border border-slate-200 bg-slate-50 p-2.5">
              <div className="text-[10px] uppercase text-slate-500">Auger Spline / Scraper</div>
              <div className="mt-0.5 font-semibold text-slate-900">
                {evalResult.mechanicalIntegration.augerSplineEngageMm.toFixed(1)} / +
                {evalResult.mechanicalIntegration.scraperClearanceMm.toFixed(1)} mm
              </div>
              <div className="text-[11px] text-slate-500">SCAD-08 &amp; SCAD-12 PASS</div>
            </div>
          </div>
        </div>

        <div className="border border-slate-200 bg-white lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
            <h3 className="text-sm font-semibold text-slate-900">
              7-Tube Carousel (FR-MIS-027/029) ↔ 5-Chip Optical Ring + Fixed SiPM Mapping
            </h3>
            <span className="text-[11px] font-mono text-slate-600">
              5 Experiment + 2 Isolated Control/Cal (FR-BIO-002)
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50/70 font-mono text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Tube</th>
                  <th className="px-3 py-2">Role</th>
                  <th className="px-3 py-2">Fill &amp; Ultrasonic Mass</th>
                  <th className="px-3 py-2">Assigned LoC Channel</th>
                  <th className="px-3 py-2">SiPM Gas Stream</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {evalResult.tubeChannelMap.map((row) => (
                  <tr key={row.tubeIndex} className={row.role !== 'Experiment' ? 'bg-amber-50/40' : ''}>
                    <td className="px-3 py-1.5 font-mono font-semibold text-slate-900">T{row.tubeIndex}</td>
                    <td className="px-3 py-1.5 font-medium text-slate-900">{row.role}</td>
                    <td className="px-3 py-1.5 text-[11px] text-slate-600">
                      <span className="font-mono text-slate-800">{row.fillSequence}</span> · {row.ultrasonicMassStatus}
                    </td>
                    <td className="px-3 py-1.5 font-mono text-[11px] text-sky-800">
                      {row.assignedLocBus} ({row.opticalChannels})
                    </td>
                    <td className="px-3 py-1.5 font-mono text-[11px] text-slate-700">{row.radiationDetectorPath}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* End-to-End Telemetry Closure (FR-MIS-024 / FR-PRB-SEQ-001..014) & Basic Science Compliance */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="border border-slate-200 bg-white p-4 space-y-3 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Probe Sequence Interlocks &amp; UHF Telemetry Closure (FR-MIS-024 / FR-PRB-SEQ-001..014)
              </h3>
              <p className="text-xs font-mono text-slate-500">
                Live fault-inhibit verification &amp; 400 MHz Electra proximity downlink sizing
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
              <button
                type="button"
                onClick={() => setInputs((p) => ({ ...p, injectHarpoonStabilityFault: !p.injectHarpoonStabilityFault }))}
                className={`px-2 py-1 border ${
                  inputs.injectHarpoonStabilityFault
                    ? 'bg-rose-700 text-white border-rose-700'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {inputs.injectHarpoonStabilityFault ? 'Clear Burial Fault' : 'Test Burial/Tilt Inhibit'}
              </button>
              <button
                type="button"
                onClick={() => setInputs((p) => ({ ...p, injectSealOrGasFault: !p.injectSealOrGasFault }))}
                className={`px-2 py-1 border ${
                  inputs.injectSealOrGasFault
                    ? 'bg-rose-700 text-white border-rose-700'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {inputs.injectSealOrGasFault ? 'Clear Seal Fault' : 'Test Seal/Gas Inhibit'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 text-xs font-mono tabular-nums">
            <div className="border border-slate-200 bg-slate-50 p-2.5">
              <div className="text-[10px] uppercase text-slate-500">72h Data / Probe</div>
              <div className="mt-0.5 font-semibold text-slate-900">
                {evalResult.telemetryClosure.codedWithHistogramsMBPerProbe.toFixed(2)} MB
              </div>
              <div className="text-[11px] text-slate-500">
                {evalResult.telemetryClosure.periodicFramesOverMission} frames ({evalResult.telemetryClosure.periodicFrameBytes} B)
              </div>
            </div>
            <div className="border border-slate-200 bg-slate-50 p-2.5">
              <div className="text-[10px] uppercase text-slate-500">UHF Link &amp; Rate</div>
              <div className="mt-0.5 font-semibold text-emerald-700">
                +{evalResult.telemetryClosure.uhfLinkMarginDb.toFixed(1)} dB
              </div>
              <div className="text-[11px] text-slate-500">
                {evalResult.telemetryClosure.uhfDataRateKbps} kbps ({evalResult.telemetryClosure.dataPerPassMB.toFixed(1)} MB/pass)
              </div>
            </div>
            <div className="border border-slate-200 bg-slate-50 p-2.5">
              <div className="text-[10px] uppercase text-slate-500">Fleet Passes ({state.mission.count}×)</div>
              <div className="mt-0.5 font-semibold text-slate-900">
                {evalResult.telemetryClosure.passesRequiredFleet.toFixed(2)} passes
              </div>
              <div className="text-[11px] text-slate-500">
                {evalResult.telemetryClosure.fleetTotalMB.toFixed(2)} MB total
              </div>
            </div>
            <div className="border border-slate-200 bg-slate-50 p-2.5">
              <div className="text-[10px] uppercase text-slate-500">Flash Utilization</div>
              <div className="mt-0.5 font-semibold text-slate-900">
                {evalResult.telemetryClosure.flashBufferUtilizationPct.toFixed(1)}%
              </div>
              <div className="text-[11px] text-slate-500">of {state.mission.bufferMB} MB buffer</div>
            </div>
          </div>

          <label className="flex items-center justify-between gap-4 border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono">
            <span className="text-slate-600">
              Periodic Telemetry Cadence (15 opt + 7 rad + P/T + V_bat):{' '}
              <strong className="text-slate-900">every {inputs.telemetryCadenceMin} min</strong>
            </span>
            <input
              type="range"
              min={1}
              max={30}
              step={1}
              value={inputs.telemetryCadenceMin}
              onChange={(e) => setInputs((p) => ({ ...p, telemetryCadenceMin: Number(e.target.value) }))}
              className="w-36 accent-sky-700"
            />
          </label>

          <div className="divide-y divide-slate-100 border border-slate-200">
            {evalResult.sequenceGates.map((gate) => (
              <div key={gate.seqId} className="px-3 py-2 flex items-start justify-between gap-3 text-xs">
                <div>
                  <div className="font-semibold text-slate-900">
                    <span className="font-mono text-sky-700 mr-2">{gate.seqId}</span>
                    {gate.stepName}{' '}
                    <span className="font-mono text-[11px] font-normal text-slate-500">({gate.reqId})</span>
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-slate-800">{gate.telemetryReport}</div>
                  <div className="text-[11px] text-slate-500">{gate.detail}</div>
                </div>
                <span
                  className={`font-mono text-[11px] font-semibold shrink-0 ${
                    gate.status === 'COMPLETE'
                      ? 'text-emerald-700'
                      : gate.status === 'INHIBITED'
                        ? 'text-amber-700'
                        : 'text-rose-700'
                  }`}
                >
                  {gate.status}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="border border-slate-200 bg-white lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5">
            <h3 className="text-sm font-semibold text-slate-900">
              Basic Science Requirements Matrix (FR-BIO-001..009)
            </h3>
            <span className="font-mono text-xs text-emerald-700 font-semibold tabular-nums">
              {evalResult.scienceCompliance.filter((c) => c.passed).length}/{evalResult.scienceCompliance.length} PASS
            </span>
          </div>
          <div className="divide-y divide-slate-100">
            {evalResult.scienceCompliance.map((req) => (
              <div key={req.reqId} className="px-4 py-2.5 flex items-start justify-between gap-3 text-xs">
                <div>
                  <div className="font-semibold text-slate-900">
                    <span className="font-mono text-orange-700 mr-2">{req.reqId}</span>
                    {req.topic}
                  </div>
                  <div className="text-[11px] text-slate-600 mt-0.5">{req.summary}</div>
                  <div className="font-mono text-[11px] text-slate-800 mt-0.5">{req.measured}</div>
                </div>
                <span
                  className={`inline-flex items-center gap-1 font-mono text-[11px] font-semibold shrink-0 ${
                    req.passed ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {req.passed ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
                  {req.passed ? 'PASS' : 'CHECK'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Section 6 Verification Checklist & Appendix A Source + Provenance */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="border border-slate-200 bg-white lg:col-span-7">
          <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Section 6 Engineering Verification Checklist
            </h3>
            <span className="font-mono text-xs text-slate-600 tabular-nums">
              {passCount}/{evalResult.verificationChecklist.length} Verified
            </span>
          </div>
          <div className="divide-y divide-slate-100">
            {evalResult.verificationChecklist.map((chk) => (
              <div key={chk.id} className="px-4 py-2.5 flex items-start justify-between gap-4 text-xs">
                <div>
                  <div className="font-semibold text-slate-900">
                    <span className="font-mono text-sky-700 mr-2">{chk.id}</span>
                    {chk.title}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                    Target: {chk.target} · Live: <span className="text-slate-800">{chk.measured}</span>
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1 font-mono text-[11px] font-semibold shrink-0 ${
                    chk.passed ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {chk.passed ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                  {chk.passed ? 'PASS' : 'CHECK'}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="border border-slate-200 bg-white flex flex-col lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2">
            <span className="text-xs font-mono font-semibold text-slate-900">
              Appendix A · freya-loc-chip.scad
            </span>
            <button
              type="button"
              onClick={handleCopyScad}
              className="inline-flex items-center gap-1 border border-slate-300 bg-white px-2 py-1 text-[11px] font-mono text-slate-700 hover:bg-slate-100"
            >
              <Copy className="h-3 w-3" />
              {copiedScad ? 'Copied' : 'Copy SCAD'}
            </button>
          </div>
          <pre className="flex-1 max-h-64 overflow-auto bg-[#0b1220] p-3 font-mono text-[11px] leading-relaxed text-slate-200">
            {scadSource}
          </pre>
          <div className="border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-[11px] text-slate-600 space-y-1">
            <div>
              <strong className="text-slate-800">Provenance &amp; Handoff:</strong> Linked to{' '}
              <span className="font-mono text-slate-800">{LOC_SPEC.githubProvenance.repo}</span> (
              <span className="font-mono">{LOC_SPEC.githubProvenance.docPath}</span>, commit{' '}
              <span className="font-mono">{LOC_SPEC.githubProvenance.commit.slice(0, 10)}</span>) &amp; Benner 12 Nov
              2026 review boundary (safe inert bench demonstrator).
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
