import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Eye,
  FileArchive,
  FileCode2,
  FileText,
  Images,
  Layers,
  Loader2,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { useFreya } from '../context/FreyaContext';
import { generateLiveScadSource, type ScadExportTarget } from '../physics/scadModel';
import type { ProbeKinematicState, ScadViewMode } from '../types/freya';
import {
  buildReentryGates,
  computeLiveReentryMetrics,
  renderScadBlueprintToCanvas,
  type BlueprintOverlayFlags,
} from '../utils/scadBlueprintRenderer';
import {
  downloadMultiPartStl,
  downloadSinglePartStl,
  exportAllScadToPdf,
  exportScadWithVisualsToPdf,
  getMultiPartStlSummary,
  triggerBlobDownload,
} from '../utils/scadExporters';
import { exportEntireFreyaLabZip, getScadFilenameForTarget } from '../utils/labZipExporter';
import { getCotsItemsForView, subscribeCotsImages } from '../utils/cotsPwbAssets';

interface LastExportState {
  filename: string;
  url: string;
  sizeBytes: number;
  detail: string;
}

function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

const VIEW_MODES: { id: ScadViewMode; label: string; group: 'assembly' | 'detail' | 'mission' }[] = [
  { id: 'section', label: 'Capsule Section (3-View)', group: 'assembly' },
  { id: 'exploded', label: 'Exploded Stack (3-View)', group: 'assembly' },
  { id: 'assembled', label: 'Outer Envelope (3-View)', group: 'assembly' },
  { id: 'carrier', label: 'Carrier Bay (3-View)', group: 'assembly' },
  { id: 'probe', label: 'Probe Rev C Kinematics', group: 'assembly' },
  { id: 'reentry_module', label: 'Reentry Mod Tri-Truss (3-View)', group: 'detail' },
  { id: 'carrier_release', label: 'Carrier & Release (3-View)', group: 'detail' },
  { id: 'mortar_cutaway', label: 'Mortar Cutaway (Chute & Shrouds)', group: 'detail' },
  { id: 'probe_mech', label: 'Probe Mechanisms Detail', group: 'detail' },
  { id: 'loc_chip', label: 'Lab-on-Chip 30×12 mm', group: 'detail' },
  { id: 'reentry2d', label: 'Orbital Reentry 2D', group: 'mission' },
];

const PROBE_STATES: { id: ProbeKinematicState; label: string; desc: string }[] = [
  { id: 'stowed', label: 'Stowed', desc: 'Monolithic steel penetrating head w/ 3× integral R=50 mm harpoon fins (top-hat radius); open steel intake bore ready for regolith entry' },
  { id: 'anchored', label: 'Embedded (Harpoon)', desc: '3× machined steel harpoon fins (R=50 mm) passively grip duricrust to react auger torque & prevent pullout (zero moving spikes/pins)' },
  { id: 'full_depth', label: 'Full Depth', desc: '10 mm helical auger extended 50 mm through open intake bore collecting dust, sand & microbial material up the flutes (spline 16.0 mm >= 8 mm)' },
  { id: 'transfer', label: 'Transfer', desc: 'Upper scraper blade between 7-tube carousel (z = 162 mm) & sealing cover (z = 172 mm) scrapes lifted soil down into active sample tube; carousel rotates 51.4° to fill next tube' },
  { id: 'sealed', label: 'Sealed', desc: 'Filled tubes rotated under carousel sealing cover; flexible gas-collection tubes feed barbed gas input fittings & microfluidic gas channels on 5× LoC modules' },
];

export const ScadGeometrySection: React.FC = () => {
  const { state, sim, syncedRequirements, updateScad, updateMission, updateFlight, resetBaseline } = useFreya();
  const [viewMode, setViewMode] = useState<ScadViewMode>('section');
  const [codeTarget, setCodeTarget] = useState<ScadExportTarget>('capsule');
  const [copied, setCopied] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportingVisualPdf, setExportingVisualPdf] = useState(false);
  const [exportingStl, setExportingStl] = useState(false);
  const [exportingZip, setExportingZip] = useState(false);
  const [lastExport, setLastExport] = useState<LastExportState | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [showStlManifest, setShowStlManifest] = useState(false);
  const [canvasTick, setCanvasTick] = useState(0);
  const [overlays, setOverlays] = useState<BlueprintOverlayFlags>({
    formulas: true,
    comments: true,
    massAndN2: true,
  });
  const lastExportUrlRef = useRef<string | null>(null);

  const registerExport = (next: LastExportState) => {
    if (lastExportUrlRef.current && lastExportUrlRef.current !== next.url) {
      URL.revokeObjectURL(lastExportUrlRef.current);
    }
    lastExportUrlRef.current = next.url;
    setExportError(null);
    setLastExport(next);
  };

  useEffect(() => {
    return () => {
      if (lastExportUrlRef.current) {
        URL.revokeObjectURL(lastExportUrlRef.current);
        lastExportUrlRef.current = null;
      }
    };
  }, []);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const derived = sim.scadDerived;
  const { scad, configKey, mission: m, flight: f } = state;
  const passCount = derived.assertions.filter((a) => a.passed).length;
  const isReentry2d = viewMode === 'reentry2d';
  const isTallSheet = viewMode !== 'probe';

  const handleSelectView = (nextView: ScadViewMode) => {
    setViewMode(nextView);
    if (nextView === 'reentry2d') setCodeTarget('reentry2d');
    else if (nextView === 'reentry_module') setCodeTarget('reentry_module');
    else if (nextView === 'carrier_release') setCodeTarget('carrier_release');
    else if (nextView === 'mortar_cutaway') setCodeTarget('mortar_cutaway');
    else if (nextView === 'probe_mech') setCodeTarget('probe_mech');
    else if (nextView === 'loc_chip') setCodeTarget('loc_chip');
    else if (nextView === 'probe') setCodeTarget('probe');
    else setCodeTarget('capsule');
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      setCanvasTick((t) => t + 1);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    return subscribeCotsImages(() => {
      setCanvasTick((t) => t + 1);
    });
  }, []);

  const activeCotsItems = useMemo(
    () => getCotsItemsForView(viewMode, configKey),
    [viewMode, configKey]
  );

  const liveSource = useMemo(
    () => generateLiveScadSource(state, derived, codeTarget, sim),
    [state, derived, codeTarget, sim]
  );

  const liveMetrics = useMemo(() => computeLiveReentryMetrics(state, sim), [state, sim]);
  const reentryGates = useMemo(() => buildReentryGates(state, sim), [state, sim]);
  const stlSummary = useMemo(() => getMultiPartStlSummary(state, sim), [state, sim]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(liveSource);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadScad = () => {
    const filename = getScadFilenameForTarget(codeTarget, configKey);
    const blob = new Blob([liveSource], { type: 'text/plain;charset=utf-8' });
    const handle = triggerBlobDownload(blob, filename);
    registerExport({
      ...handle,
      detail: 'Raw Parametric OpenSCAD (.scad) source',
    });
  };

  const handleDownloadLabZip = async () => {
    if (exportingZip) return;
    setExportingZip(true);
    setExportError(null);
    try {
      const res = await exportEntireFreyaLabZip(state, sim, syncedRequirements, overlays);
      registerExport({
        filename: res.filename,
        url: res.url,
        sizeBytes: res.sizeBytes,
        detail: `${res.fileCount} files (SRS ${res.pdfPagesSrs}p PDF + CSV/JSON, ${res.scadFileCount} raw .scad, ${res.stlPartCount}-part .stl, ${res.pdfPagesCad}p CAD PDF & Lab Telemetry)`,
      });
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'ZIP bundle generation failed.');
    } finally {
      setExportingZip(false);
    }
  };

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const handle = triggerBlobDownload(
        blob,
        `freya-config-${configKey.toLowerCase()}-${viewMode}-blueprint.png`
      );
      registerExport({
        ...handle,
        detail: 'High-resolution PNG blueprint sheet',
      });
    }, 'image/png');
  };

  const handleDownloadAllPdf = async () => {
    if (exportingPdf) return;
    setExportingPdf(true);
    setExportError(null);
    try {
      const res = await exportAllScadToPdf(state, sim, overlays);
      registerExport({
        filename: res.filename,
        url: res.url,
        sizeBytes: res.sizeBytes,
        detail: `${res.pageCount}-page A4 Landscape CAD Package (Cover + 11 Blueprints + Formulas)`,
      });
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'PDF generation failed.');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleDownloadScadWithVisualsPdf = async () => {
    if (exportingVisualPdf) return;
    setExportingVisualPdf(true);
    setExportError(null);
    try {
      const res = await exportScadWithVisualsToPdf(state, sim, overlays);
      registerExport({
        filename: res.filename,
        url: res.url,
        sizeBytes: res.sizeBytes,
        detail: `${res.pageCount}-page A4 Landscape Portfolio (Cover + 11 SCAD Drawings Paired w/ Visual Subassemblies + 13 Large Hardware Plates + Formulas)`,
      });
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'SCAD + Visuals PDF generation failed.');
    } finally {
      setExportingVisualPdf(false);
    }
  };

  const handleDownloadMultiPartStl = () => {
    if (exportingStl) return;
    setExportingStl(true);
    setExportError(null);
    try {
      const res = downloadMultiPartStl(state, sim);
      if (res.url && res.sizeBytes !== undefined) {
        registerExport({
          filename: res.filename,
          url: res.url,
          sizeBytes: res.sizeBytes,
          detail: `${res.partCount} watertight parts · ${res.totalTriangles.toLocaleString()} triangles · 200.0 mm uniform stack scale`,
        });
      }
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'STL mesh generation failed.');
    } finally {
      setExportingStl(false);
    }
  };

  const handleDownloadSinglePartStl = (partIndex: number, fullScale = false) => {
    try {
      const res = downloadSinglePartStl(state, sim, partIndex, fullScale);
      registerExport({
        filename: res.filename,
        url: res.url,
        sizeBytes: res.sizeBytes,
        detail: `${res.label} (${fullScale ? '1:1 Flight Scale' : '200 mm Kit Scale'} · ${res.triangleCount.toLocaleString()} tris)`,
      });
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Part STL generation failed.');
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    // Strict 1:1 CSS-pixel-to-backing-pixel aspect ratio (ZERO horizontal or vertical stretching!)
    const w = rect.width;
    const h = rect.height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    renderScadBlueprintToCanvas(ctx, w, h, viewMode, state, sim, overlays);
  }, [viewMode, state, sim, overlays, isTallSheet, canvasTick]);

  const scadTabs: { id: ScadExportTarget; label: string }[] = [
    { id: 'capsule', label: configKey === 'A' ? 'freya-aeroshell.scad' : 'freya-configuration-b.scad' },
    { id: 'probe', label: 'freya-probe.scad' },
    { id: 'reentry_module', label: 'freya-reentry-module-detail.scad' },
    { id: 'carrier_release', label: 'freya-carrier-release-detail.scad' },
    { id: 'mortar_cutaway', label: 'freya-mortar-cutaway.scad' },
    { id: 'probe_mech', label: 'freya-probe-mechanisms-detail.scad' },
    { id: 'loc_chip', label: 'freya-loc-chip.scad' },
    { id: 'reentry2d', label: 'freya-orbital-reentry-2d.scad' },
  ];

  const activeScadFilename = getScadFilenameForTarget(codeTarget, configKey);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-slate-500">
            Parametric OpenSCAD Geometry, Raw .scad Source, Multi-Page PDF, 200 mm STL Kit &amp; Full Lab ZIP
          </div>
          <h2 className="mt-1 text-xl font-semibold text-slate-900">
            FREYA Config {configKey} Full-Width Engineering Drawings, Sub-Assembly Details &amp; Reentry 2D
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <span className={derived.allPassed ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-semibold'}>
            {derived.allPassed ? '✓' : '✕'} {passCount}/{derived.assertions.length} SCAD
          </span>
          <span className="text-slate-300">|</span>
          <span className="text-slate-700">
            Stack {stlSummary.totalStackHeightMm.toFixed(0)} mm → 200 mm (1:{stlSummary.scaleRatioInv.toFixed(2)})
          </span>
          <button
            onClick={handleDownloadScad}
            className="inline-flex items-center gap-1.5 bg-sky-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-sky-800"
            title={`Download raw parametric OpenSCAD source (${activeScadFilename})`}
          >
            <FileCode2 className="h-3.5 w-3.5" />
            Download Raw .scad
          </button>
          <button
            onClick={handleDownloadAllPdf}
            disabled={exportingPdf}
            className="inline-flex items-center gap-1.5 bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            title={`Download all 11 CAD blueprints (incl. Parachute Mortar Cutaway) + Master Dimensions + ${derived.assertions.length} Assertions + 8-Gate Reentry Formulas as a Landscape A4 PDF`}
          >
            {exportingPdf ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5" />}
            {exportingPdf ? 'Building PDF…' : 'Download All SCAD (.pdf)'}
          </button>
          <button
            onClick={handleDownloadScadWithVisualsPdf}
            disabled={exportingVisualPdf}
            className="inline-flex items-center gap-1.5 bg-indigo-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-800 disabled:opacity-60"
            title="Download complete Landscape A4 PDF combining all 11 SCAD drawings paired with their view-relevant visual subassembly images plus large-format 2×2 reference plates for all 13 hardware artifacts"
          >
            {exportingVisualPdf ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Images className="h-3.5 w-3.5" />}
            {exportingVisualPdf ? 'Building Visual PDF…' : 'SCAD + Visuals (.pdf)'}
          </button>
          <button
            onClick={handleDownloadMultiPartStl}
            disabled={exportingStl}
            className="inline-flex items-center gap-1.5 bg-orange-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-orange-700 disabled:opacity-60"
            title={`Download 1 each of all ${stlSummary.partCount} unique FREYA parts (incl. 2-pc thin SS clamshell half & 3D-CF top cover mating ring) scaled uniformly so Heat Shield Apex to Reentry Bell Exit = 200.0 mm`}
          >
            {exportingStl ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Box className="h-3.5 w-3.5" />}
            {exportingStl ? 'Meshing STL…' : `Download ${stlSummary.partCount}-Part Kit (.stl · 200mm)`}
          </button>
          <button
            onClick={handleDownloadLabZip}
            disabled={exportingZip}
            className="inline-flex items-center gap-1.5 bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
            title="Download entire FREYA Engineering Lab (all 8 raw .scad files, 17-part .stl kit, 13-page CAD PDF, 13 transparent hardware PNG artifacts, live simulation telemetry) + complete Requirements Spec (SRS PDF, CSV, JSON) as one .zip archive"
          >
            {exportingZip ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileArchive className="h-3.5 w-3.5" />}
            {exportingZip ? 'Zipping Lab…' : 'Full Lab + SRS (.zip)'}
          </button>
          <button
            onClick={resetBaseline}
            className="inline-flex items-center gap-1.5 border border-slate-300 bg-white px-2.5 py-1.5 text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Persistent Download Confirmation & Direct Fallback Link Bar */}
      {lastExport && (
        <div className="flex flex-wrap items-center justify-between gap-3 border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-emerald-950">
            <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
            <span className="font-semibold">File ready:</span>
            <span className="font-mono font-semibold">{lastExport.filename}</span>
            <span className="font-mono text-emerald-800">({formatFileSize(lastExport.sizeBytes)})</span>
            <span className="text-emerald-800">— {lastExport.detail}</span>
          </div>
          <a
            href={lastExport.url}
            download={lastExport.filename}
            className="inline-flex items-center gap-1.5 bg-emerald-700 px-3 py-1 font-mono text-[11px] font-semibold text-white hover:bg-emerald-800"
          >
            <Download className="h-3.5 w-3.5" />
            Save File Directly
          </a>
        </div>
      )}
      {exportError && (
        <div className="flex items-center gap-2 border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs text-rose-800">
          <XCircle className="h-4 w-4 shrink-0" />
          <span>Export error: {exportError}</span>
        </div>
      )}

      {/* Enlarged Full-Width CAD Viewport (All 10 Blueprint Sheets) */}
      <div className="flex flex-col border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2">
          <div className="flex flex-wrap items-center gap-1">
            {VIEW_MODES.map((vm) => (
              <button
                key={vm.id}
                onClick={() => handleSelectView(vm.id)}
                className={`px-2.5 py-1 text-xs font-medium transition-colors ${
                  viewMode === vm.id
                    ? vm.group === 'mission'
                      ? 'bg-orange-600 text-white'
                      : vm.group === 'detail'
                        ? 'bg-sky-700 text-white'
                        : 'bg-slate-900 text-white'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                {vm.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {viewMode === 'exploded' && (
              <label className="flex items-center gap-2 text-[11px] font-mono text-slate-600">
                Gap {scad.explosionGapMm} mm
                <input
                  type="range"
                  min={0}
                  max={220}
                  step={10}
                  value={scad.explosionGapMm}
                  onChange={(e) => updateScad({ explosionGapMm: Number(e.target.value) })}
                  className="w-24 accent-orange-600"
                />
              </label>
            )}

            {isReentry2d && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
                <span className="inline-flex items-center gap-1 text-slate-500 mr-1">
                  <Eye className="h-3.5 w-3.5" /> Layers:
                </span>
                {(
                  [
                    ['formulas', 'Formulas'],
                    ['comments', 'Comments'],
                    ['massAndN2', 'Mass & N₂'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => setOverlays((prev) => ({ ...prev, [key]: !prev[key] }))}
                    className={`px-2 py-0.5 border text-[11px] transition-colors ${
                      overlays[key]
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {overlays[key] ? '✓ ' : ''}
                    {label}
                  </button>
                ))}
              </div>
            )}

            <button
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-1.5 border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-mono text-slate-700 hover:bg-slate-100"
            >
              <Camera className="h-3.5 w-3.5" />
              PNG Sheet
            </button>
          </div>
        </div>

        <div className="w-full overflow-x-auto bg-[#08101c]">
          <div
            ref={containerRef}
            className={`relative min-w-[980px] w-full bg-[#08101c] ${isTallSheet ? 'h-[690px]' : 'h-[640px]'}`}
          >
            <canvas ref={canvasRef} className="h-full w-full block" />
          </div>
        </div>

        {/* View-Relevant COTS Bare-PWB Electronics & Semi-COTS Fabricated Hardware Strip (omitted on clean 2D Orbital Reentry sheet) */}
        {activeCotsItems.length > 0 && (
          <div className="border-t border-slate-200 bg-slate-950 px-3 py-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] font-mono font-semibold uppercase tracking-[0.12em] text-emerald-400">
                View-Relevant Hardware ({VIEW_MODES.find((v) => v.id === viewMode)?.label} · Config {configKey}) — 3D-Printed CF-PEEK Cutout Interior (Zero Metal) &amp; Bare FR-4 PWBs
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-400">
                <span>
                  Showing only the {activeCotsItems.length} assemblies installed in this drawing · Included in SCAD + Visuals PDF
                </span>
                <button
                  type="button"
                  onClick={handleDownloadScadWithVisualsPdf}
                  disabled={exportingVisualPdf}
                  className="inline-flex items-center gap-1 border border-indigo-400/60 bg-indigo-950/80 px-2 py-0.5 text-[10px] font-semibold text-indigo-200 hover:bg-indigo-900 disabled:opacity-60"
                >
                  {exportingVisualPdf ? <Loader2 className="h-3 w-3 animate-spin" /> : <Images className="h-3 w-3" />}
                  {exportingVisualPdf ? 'Building…' : 'Download SCAD + Visuals .PDF'}
                </button>
              </div>
            </div>
            <div
              className={`grid grid-cols-1 gap-2.5 sm:grid-cols-2 ${
                activeCotsItems.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4'
              }`}
            >
              {activeCotsItems.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col border border-emerald-500/45 bg-slate-900/95"
                >
                  <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-slate-800 bg-[radial-gradient(circle_at_center,_#1e293b_0%,_#090f1d_82%)] p-1.5">
                    <img
                      src={item.imageUrl}
                      alt={item.fullTitle}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)]"
                    />
                    <span
                      className={`absolute left-1.5 top-1.5 px-1.5 py-0.5 font-mono text-[9.5px] font-bold tracking-wider ${
                        item.category === '3D-CF INTERIOR'
                          ? 'bg-sky-950/90 text-sky-300 border border-sky-500/40'
                          : item.category === 'SEMI-COTS FAB'
                          ? 'bg-orange-950/90 text-orange-300 border border-orange-500/40'
                          : 'bg-emerald-950/90 text-emerald-300 border border-emerald-500/40'
                      }`}
                    >
                      {item.category}
                    </span>
                    <span
                      className="absolute right-1.5 top-1.5 bg-slate-950/90 px-1.5 py-0.5 font-mono text-[10px] font-semibold"
                      style={{ color: item.accent }}
                    >
                      {item.massG >= 1000 ? `${(item.massG / 1000).toFixed(2)} kg` : `${item.massG} g`} · {item.dimsMm}
                    </span>
                    <a
                      href={item.imageUrl}
                      download={`freya-${item.id}-transparent.png`}
                      title="Download transparent-background PNG"
                      className="absolute bottom-1.5 right-1.5 inline-flex items-center gap-1 border border-slate-700/80 bg-slate-950/85 px-1.5 py-0.5 font-mono text-[9px] text-slate-300 hover:border-emerald-400/70 hover:text-emerald-300"
                    >
                      <Download className="h-2.5 w-2.5" />
                      PNG
                    </a>
                  </div>
                  <div className="p-2 space-y-1">
                    <div className="font-mono text-[11px] font-bold text-slate-100 leading-tight">
                      {item.shortTitle}
                    </div>
                    <div className="font-mono text-[10px] text-sky-300 leading-snug">
                      {item.originPart}
                    </div>
                    <div className="text-[10px] text-slate-300 leading-snug">
                      <span className="font-mono text-emerald-400">
                        {item.category === '3D-CF INTERIOR' ? '3D-CF:' : item.category === 'SEMI-COTS FAB' ? 'Spec:' : 'PWB:'}
                      </span>{' '}
                      {item.pwbSpec}
                    </div>
                    <div className="text-[10px] text-slate-400 leading-snug">
                      <span className="font-mono text-amber-300">Mount:</span> {item.mountingSpec}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {(viewMode === 'probe' || viewMode === 'probe_mech') && (
          <div className="border-t border-slate-200 bg-slate-50 p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1">
                {PROBE_STATES.map((ps) => (
                  <button
                    key={ps.id}
                    onClick={() => updateScad({ probeKinematicState: ps.id })}
                    className={`px-2.5 py-1 text-xs font-mono ${
                      scad.probeKinematicState === ps.id
                        ? 'bg-orange-600 text-white'
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {ps.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 text-xs font-mono text-slate-700">
                <span>Carousel Vial:</span>
                {[0, 1, 2, 3, 4, 5, 6].map((idx) => (
                  <button
                    key={idx}
                    onClick={() => updateScad({ carouselIndex: idx })}
                    className={`h-6 w-6 text-[11px] border ${
                      scad.carouselIndex === idx
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    {idx + 1}
                  </button>
                ))}
              </div>
            </div>
            <p className="text-xs text-slate-600">
              {PROBE_STATES.find((p) => p.id === scad.probeKinematicState)?.desc}
            </p>
          </div>
        )}

        {viewMode === 'loc_chip' && (
          <div className="border-t border-slate-200 bg-slate-50 p-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-mono text-slate-600 mr-1">Appendix A view_mode:</span>
              {(['assembled', 'exploded', 'base'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => updateScad({ locViewMode: mode })}
                  className={`px-2.5 py-1 text-xs font-mono ${
                    (scad.locViewMode ?? 'exploded') === mode
                      ? 'bg-sky-700 text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
            <p className="text-xs text-slate-600 font-mono">
              5 modules/probe (30.25 g = 1.51%) · 30×12×9.2 mm clamped · 5× Digital Scintillator + 3D-CF Cutout SiPM Clamps (zero metal) · 15 opt ch · 355 mW active
            </p>
          </div>
        )}

        {isReentry2d && (
          <div className="border-t border-slate-200 bg-slate-50 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">
                Orbital Reentry 2D Drawing — Gate-by-Gate Engineering Comments & Live Formulas (Config {configKey})
              </h3>
              <span className="text-[11px] font-mono text-slate-600">
                All values live-computed from RK4 orbit/entry, Sutton-Graves + Tauber-Sutton soak, Poncelet soil & Electra UHF
              </span>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {reentryGates.map((g) => (
                <div key={g.gate} className="border border-slate-200 bg-white p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-bold text-slate-900">
                      {g.gate} · {g.title}
                    </span>
                    <span className="font-mono text-[11px] text-orange-700">{g.req}</span>
                  </div>
                  <div className="bg-slate-950 px-2.5 py-1.5 font-mono text-[11px] text-amber-300 overflow-x-auto">
                    {g.formula}
                  </div>
                  <div className="font-mono text-[11px] text-emerald-800 bg-emerald-50/70 border border-emerald-200/70 px-2.5 py-1 tabular-nums">
                    Live: {g.live}
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{g.comment}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 3D Print Scale & Multi-Part STL Kit Strip */}
      <div className="border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 px-4 py-3 border-b border-slate-200">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
              <Box className="h-4 w-4 text-orange-600" />
              200 mm Uniform-Scale Multi-Part STL Kit ({stlSummary.partCount} Unique Parts)
            </span>
            <span className="font-mono text-slate-600 tabular-nums">
              Heat Shield Apex → Reentry Bell Exit: <strong>{stlSummary.totalStackHeightMm.toFixed(1)} mm</strong> →{' '}
              <strong className="text-orange-700">200.00 mm</strong> (Scale <strong>1 : {stlSummary.scaleRatioInv.toFixed(3)}</strong> · ×{stlSummary.scaleFactor.toFixed(4)})
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowStlManifest((v) => !v)}
              className="inline-flex items-center gap-1 border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-mono text-slate-700 hover:bg-slate-100"
            >
              {showStlManifest ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              {showStlManifest ? `Hide ${stlSummary.partCount}-Part Dimensions` : `Inspect ${stlSummary.partCount}-Part Dimensions`}
            </button>
            <button
              onClick={handleDownloadMultiPartStl}
              disabled={exportingStl}
              className="inline-flex items-center gap-1.5 bg-orange-600 px-2.5 py-1 text-[11px] font-mono font-medium text-white hover:bg-orange-700 disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5" />
              .stl Kit (200mm)
            </button>
          </div>
        </div>

        {showStlManifest && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50/70 font-mono text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">#</th>
                  <th className="px-3 py-2">STL Solid Name</th>
                  <th className="px-3 py-2">Component</th>
                  <th className="px-3 py-2">Sub-Assembly</th>
                  <th className="px-3 py-2 text-center">In Vehicle</th>
                  <th className="px-3 py-2 text-right">1:1 Flight (X × Y × Z mm)</th>
                  <th className="px-3 py-2 text-right">200 mm STL Print (X × Y × Z mm)</th>
                  <th className="px-3 py-2 text-right">Download .stl</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stlSummary.parts.map((p) => (
                  <tr key={p.solidName} className="hover:bg-slate-50/70">
                    <td className="px-3 py-1.5 font-mono text-slate-500">{String(p.index).padStart(2, '0')}</td>
                    <td className="px-3 py-1.5 font-mono text-[11px] text-slate-800">{p.solidName}</td>
                    <td className="px-3 py-1.5 font-medium text-slate-900">{p.label}</td>
                    <td className="px-3 py-1.5 font-mono text-[11px] text-slate-600">{p.category}</td>
                    <td className="px-3 py-1.5 text-center font-mono text-slate-700">{p.quantityInVehicle}× (1× in kit)</td>
                    <td className="px-3 py-1.5 text-right font-mono tabular-nums text-slate-700">
                      {p.realDimsMm[0].toFixed(1)} × {p.realDimsMm[1].toFixed(1)} × {p.realDimsMm[2].toFixed(1)}
                    </td>
                    <td className="px-3 py-1.5 text-right font-mono font-semibold tabular-nums text-orange-700">
                      {p.scaledDimsMm[0].toFixed(2)} × {p.scaledDimsMm[1].toFixed(2)} × {p.scaledDimsMm[2].toFixed(2)}
                    </td>
                    <td className="px-3 py-1.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDownloadSinglePartStl(p.index, false)}
                          className="border border-slate-300 bg-white px-2 py-0.5 font-mono text-[10px] text-slate-700 hover:bg-slate-100"
                          title={`Download ${p.label} at 200 mm kit scale`}
                        >
                          200mm
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadSinglePartStl(p.index, true)}
                          className="border border-orange-300 bg-orange-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-orange-800 hover:bg-orange-100"
                          title={`Download ${p.label} at 1:1 full flight scale`}
                        >
                          1:1
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Horizontal 4-Column Coupled CAD Dimensions Strip */}
      <div className="border border-slate-200 bg-white p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-orange-600" />
            <h3 className="text-sm font-semibold text-slate-900">Active Coupled CAD Dimensions</h3>
          </div>
          <span className="text-[11px] font-mono text-slate-500">
            Every slider updates all {VIEW_MODES.length} CAD drawings, {VIEW_MODES.length + 2}-page PDF package, {stlSummary.partCount}-part 200 mm STL kit, {derived.assertions.length} assertions & OpenSCAD exports live
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex justify-between font-mono text-slate-700">
              <span>Capsule Diameter (0.75D H)</span>
              <span className="font-semibold tabular-nums">{(m.diameterM * 1000).toFixed(0)} mm</span>
            </div>
            <input
              type="range"
              min={0.65}
              max={1.4}
              step={0.05}
              value={m.diameterM}
              onChange={(e) => updateMission({ diameterM: Number(e.target.value) })}
              className="w-full accent-orange-600"
            />
          </div>

          <div>
            <div className="flex justify-between font-mono text-slate-700">
              <span>SLA-561V TPS Axial Thickness</span>
              <span className="font-semibold tabular-nums">{(f.tpsThicknessM * 1000).toFixed(0)} mm</span>
            </div>
            <input
              type="range"
              min={15}
              max={60}
              step={1}
              value={Math.round(f.tpsThicknessM * 1000)}
              onChange={(e) => updateFlight({ tpsThicknessM: Number(e.target.value) / 1000 })}
              className="w-full accent-orange-600"
            />
          </div>

          <div>
            <div className="flex justify-between font-mono text-slate-700">
              <span>Carrier Outer Radius</span>
              <span className="font-semibold tabular-nums">{scad.carrierRadiusMm} mm</span>
            </div>
            <input
              type="range"
              min={170}
              max={320}
              step={2}
              value={scad.carrierRadiusMm}
              onChange={(e) => updateScad({ carrierRadiusMm: Number(e.target.value) })}
              className="w-full accent-orange-600"
            />
          </div>

          <div>
            <div className="flex justify-between font-mono text-slate-700">
              <span>Probe Pocket Pitch Radius</span>
              <span className="font-semibold tabular-nums">{scad.pocketPitchRadiusMm} mm</span>
            </div>
            <input
              type="range"
              min={110}
              max={210}
              step={1}
              value={scad.pocketPitchRadiusMm}
              onChange={(e) => updateScad({ pocketPitchRadiusMm: Number(e.target.value) })}
              className="w-full accent-orange-600"
            />
          </div>

          <div>
            <div className="flex justify-between font-mono text-slate-700">
              <span>Carrier Pocket Depth</span>
              <span className="font-semibold tabular-nums">{scad.pocketDepthMm} mm</span>
            </div>
            <input
              type="range"
              min={230}
              max={340}
              step={2}
              value={scad.pocketDepthMm}
              onChange={(e) => updateScad({ pocketDepthMm: Number(e.target.value) })}
              className="w-full accent-orange-600"
            />
          </div>

          <div>
            <div className="flex justify-between font-mono text-slate-700">
              <span>Probe Lower CFRP Diameter</span>
              <span className="font-semibold tabular-nums">{scad.probeLowerDiameterMm} mm</span>
            </div>
            <input
              type="range"
              min={56}
              max={80}
              step={1}
              value={scad.probeLowerDiameterMm}
              onChange={(e) => updateScad({ probeLowerDiameterMm: Number(e.target.value) })}
              className="w-full accent-orange-600"
            />
          </div>

          <div>
            <div className="flex justify-between font-mono text-slate-700">
              <span>Probe Lower Barrel Length</span>
              <span className="font-semibold tabular-nums">{scad.probeLowerLengthMm} mm</span>
            </div>
            <input
              type="range"
              min={180}
              max={230}
              step={5}
              value={scad.probeLowerLengthMm}
              onChange={(e) => updateScad({ probeLowerLengthMm: Number(e.target.value) })}
              className="w-full accent-orange-600"
            />
          </div>

          <div>
            <div className="flex justify-between font-mono text-slate-700">
              <span>Auger Axial Stroke</span>
              <span className="font-semibold tabular-nums">{scad.augerStrokeMm} mm</span>
            </div>
            <input
              type="range"
              min={30}
              max={58}
              step={2}
              value={scad.augerStrokeMm}
              onChange={(e) => updateScad({ augerStrokeMm: Number(e.target.value) })}
              className="w-full accent-orange-600"
            />
          </div>
        </div>

        <div className="border border-slate-200 bg-slate-50 p-3 text-xs font-mono grid grid-cols-1 sm:grid-cols-4 gap-2">
          <div className="flex justify-between sm:flex-col text-slate-800">
            <span className="text-[10px] uppercase tracking-wider text-slate-500">Low-CG Carrier Seat / TPS Gap</span>
            <span className="font-semibold tabular-nums text-emerald-700">
              z={derived.carrierZMm.toFixed(1)} mm ({derived.carrierHeatShieldGapMm.toFixed(0)} mm ≤ 35 mm · -{derived.carrierDepressionDepthMm.toFixed(0)} mm recess)
            </span>
          </div>
          <div className="flex justify-between sm:flex-col text-slate-800">
            <span className="text-[10px] uppercase tracking-wider text-slate-500">Full Axial Stack (Shield → Bell)</span>
            <span className="font-semibold tabular-nums">
              {stlSummary.totalStackHeightMm.toFixed(1)} mm (200mm @ 1:{stlSummary.scaleRatioInv.toFixed(2)})
            </span>
          </div>
          <div className="flex justify-between sm:flex-col text-slate-800">
            <span className="text-[10px] uppercase tracking-wider text-slate-500">N₂ COPV (Needed + 20% + Heel)</span>
            <span className="font-semibold tabular-nums">
              {liveMetrics.n2TotalG.toFixed(2)} g · {sim.gas.effectiveTankLitres.toFixed(4)} L
            </span>
          </div>
          <div className="flex justify-between sm:flex-col text-slate-800">
            <span className="text-[10px] uppercase tracking-wider text-slate-500">Integrated-Top Mortar (== Carrier OD)</span>
            <span className="font-semibold tabular-nums">
              Ø{derived.mortarOuterDiameterMm} × {derived.mortarHeightMm} mm (Flange Ø{derived.mortarFlangeOuterDiameterMm} · {derived.remLatchCount}× Latches)
            </span>
          </div>
        </div>
      </div>

      {/* OpenSCAD Assertions Verification Table */}
      <div className="border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
          <h3 className="text-sm font-semibold text-slate-900">
            Live OpenSCAD Geometric Assertions ({derived.assertions.length} Hard Clearances Tied to SRS)
          </h3>
          <span className="text-xs font-mono text-slate-600">
            Evaluated live against {configKey === 'A' ? 'freya-aeroshell.scad' : 'freya-configuration-b.scad'} & freya-probe.scad
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50/70 font-mono text-[11px] uppercase text-slate-500">
              <tr>
                <th className="px-3 py-2">ID</th>
                <th className="px-3 py-2">SRS Req</th>
                <th className="px-3 py-2">Geometric Check & OpenSCAD Expression</th>
                <th className="px-3 py-2">Measured</th>
                <th className="px-3 py-2">Limit</th>
                <th className="px-3 py-2 text-right">Margin</th>
                <th className="px-3 py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {derived.assertions.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50/70">
                  <td className="px-3 py-2 font-mono font-semibold text-slate-800">{a.id}</td>
                  <td className="px-3 py-2 font-mono text-orange-700">{a.requirementId}</td>
                  <td className="px-3 py-2">
                    <div className="font-medium text-slate-900">{a.label}</div>
                    <div className="font-mono text-[11px] text-slate-500">{a.expression}</div>
                  </td>
                  <td className="px-3 py-2 font-mono tabular-nums text-slate-800">{a.measuredText}</td>
                  <td className="px-3 py-2 font-mono tabular-nums text-slate-600">{a.limitText}</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-800">
                    {a.marginMm >= 0 ? '+' : ''}
                    {a.marginMm.toFixed(1)} mm
                  </td>
                  <td className="px-3 py-2 font-mono font-semibold">
                    {a.passed ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" /> PASS
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-rose-700">
                        <XCircle className="h-3.5 w-3.5" /> FAIL
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Parameterized .scad Code Export (6 Synchronized Files) */}
      <div className="border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {scadTabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setCodeTarget(tab.id)}
                className={`px-2.5 py-1 text-[11px] font-mono ${
                  codeTarget === tab.id
                    ? tab.id === 'reentry2d'
                      ? 'bg-orange-600 text-white'
                      : 'bg-slate-900 text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-100"
            >
              <Copy className="h-3.5 w-3.5" />
              {copied ? 'Copied' : 'Copy SCAD'}
            </button>
            <button
              onClick={handleDownloadScad}
              className="inline-flex items-center gap-1.5 bg-slate-900 px-2.5 py-1 text-xs text-white hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              Download .scad
            </button>
          </div>
        </div>
        <pre className="max-h-80 overflow-auto bg-[#0b1220] p-4 font-mono text-[11px] leading-relaxed text-slate-200">
          {liveSource}
        </pre>
      </div>
    </div>
  );
};
