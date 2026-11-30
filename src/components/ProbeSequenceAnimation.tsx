import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  SkipBack,
  SkipForward,
  Eye,
  EyeOff,
  Radio,
  Video,
  X,
} from 'lucide-react';
import { useFreya } from '../context/FreyaContext';
import { createDefaultLocInputs, evaluateLabOnChip } from '../physics/labOnChipModel';
import { PowerPointVideoRecorder, triggerVideoDownload } from '../utils/simulationVideoExporter';

interface AnimationStage {
  index: number;
  id: string;
  shortLabel: string;
  title: string;
  srsRef: string;
  start: number;
  end: number;
  summary: string;
}

const STAGES: AnimationStage[] = [
  {
    index: 0,
    id: 'penetrate',
    shortLabel: '01. Penetrate',
    title: '01. Subsurface Ground Penetration',
    srsRef: 'FR-PRB-SEQ-004/005',
    start: 0.0,
    end: 0.11,
    summary: 'Drogue-stabilized probe penetrates Martian duricrust to reach the 2–5 cm sample horizon and sheds its drogue.',
  },
  {
    index: 1,
    id: 'harpoon',
    shortLabel: '02. Harpoon Lock',
    title: '02. Steel Harpoon Fins Embed & IMU Stability Gate',
    srsRef: 'FR-MIS-026 · SEQ-06',
    start: 0.11,
    end: 0.21,
    summary: 'Integral machined steel harpoon fins (extending radially to R = 50 mm top-hat radius) passively grip surrounding duricrust; IMU tilt and burial gate clear auger feed.',
  },
  {
    index: 2,
    id: 'unseal',
    shortLabel: '03. Top Unseals',
    title: '03. Sampling Manifold Top Unseals Vials',
    srsRef: 'FR-PRB-SEQ-007',
    start: 0.21,
    end: 0.30,
    summary: 'Motorized axial sealing plate lifts +10 mm off the 5 experiment tubes while abiotic control (T6) and calibration (T7) stay sealed.',
  },
  {
    index: 3,
    id: 'auger_fill',
    shortLabel: '04. Auger & Fill',
    title: '04. Auger Lifts Regolith, Carousel Rotates & Scraper Fills Vials',
    srsRef: 'FR-MIS-027 · SEQ-08',
    start: 0.30,
    end: 0.50,
    summary: 'Central helical auger extends 50 mm and lifts subsurface regolith while the 7-tube carousel indexes T1–T5 under the rotary scraper.',
  },
  {
    index: 4,
    id: 'ultrasound',
    shortLabel: '05. Ultrasound Mass',
    title: '05. Ultrasonic Transducer Measures Sample Mass',
    srsRef: 'FR-MIS-028 · SEQ-09',
    start: 0.50,
    end: 0.60,
    summary: '40 kHz ultrasonic acoustic transducer sweeps each filled vial (T1–T5) to verify ~0.40 g (0.25 cc) regolith mass and logs validity flags.',
  },
  {
    index: 5,
    id: 'reseal_tubes',
    shortLabel: '06. Reseal & Tubes',
    title: '06. Top Reseals Vials & Flexible Tubes Feed Lab-on-Chip',
    srsRef: 'FR-MIS-029 · SEQ-10/11',
    start: 0.60,
    end: 0.70,
    summary: 'Axial cover clamps shut compressing PTFE O-rings; pressurized headspace gas routes via 5 dedicated flexible capillaries into each Lab-on-Chip.',
  },
  {
    index: 6,
    id: 'isotope_gas',
    shortLabel: '07. Isotope Gas',
    title: '07. Headspace Gas Analyzed for Isotope Uptake',
    srsRef: 'FR-BIO-001/002 · SEQ-12',
    start: 0.70,
    end: 0.80,
    summary: 'Circulated headspace gas passes across the fixed SiPM radiation detector, tracking labeled isotope uptake against isolated abiotic control T6.',
  },
  {
    index: 7,
    id: 'photosensors',
    shortLabel: '08. Photo-Sensors',
    title: '08. Optical Photo-Sensors & Isotope Results Packetized',
    srsRef: 'FR-BIO-008 · FR-MIS-024',
    start: 0.80,
    end: 0.89,
    summary: '15 LED–photodiode stations (3 per chip) record Beer-Lambert absorbance and package raw calibrated optical + isotope telemetry into flash.',
  },
  {
    index: 8,
    id: 'relay_earth',
    shortLabel: '09. Relay to Earth',
    title: '09. Orbiter Pass Window Opens — UHF Relay to Earth DSN',
    srsRef: 'FR-MIS-009 · SEQ-14',
    start: 0.89,
    end: 1.0,
    summary: 'When the 400 km Mars relay orbiter rises above the 15° elevation mask, the probe transmits buffered packets via 400 MHz UHF for X-band relay to Earth.',
  },
];

const TUBE_TARGET_MASSES_G = [0.39, 0.41, 0.38, 0.42, 0.40];
const CYCLE_DURATION_SEC = 36;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(x: number): number {
  const t = clamp01(x);
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutCubic(x: number): number {
  const t = clamp01(x);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function stageProgress(p: number, stage: AnimationStage): number {
  return clamp01((p - stage.start) / (stage.end - stage.start));
}

function getActiveStage(p: number): AnimationStage {
  for (let i = STAGES.length - 1; i >= 0; i--) {
    if (p >= STAGES[i].start) return STAGES[i];
  }
  return STAGES[0];
}

export const ProbeSequenceAnimation: React.FC = () => {
  const { state, sim } = useFreya();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [progress, setProgress] = useState<number>(0.0);
  const [playing, setPlaying] = useState<boolean>(true);
  const [speed, setSpeed] = useState<number>(1);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [pauseAtStageEnd, setPauseAtStageEnd] = useState<boolean>(false);

  // PowerPoint-compatible HD video export state
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportError, setExportError] = useState<string | null>(null);
  const frameRenderedResolverRef = useRef<(() => void) | null>(null);
  const recorderRef = useRef<PowerPointVideoRecorder | null>(null);
  const captureAbortRef = useRef(false);
  const latestHeaderRef = useRef({ title: '', meta: '' });

  useEffect(() => {
    return () => {
      captureAbortRef.current = true;
      recorderRef.current?.abort();
    };
  }, []);

  const locEval = useMemo(
    () => evaluateLabOnChip(createDefaultLocInputs(), state, sim),
    [state, sim]
  );

  const duricrust = sim.penetration[1];
  const burialCm = Math.max(6, Math.min(19.5, (duricrust?.ponceletDepthM ?? 0.165) * 100));
  const peakDecelG = duricrust?.peakDecelG ?? 1120;
  const impactSpeedMps = duricrust?.impactSpeedMps ?? 34.5;

  // Respect prefers-reduced-motion on initial mount
  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setPlaying(false);
      setProgress(0.42);
    }
  }, []);

  // 60 fps requestAnimationFrame playback loop
  const lastTsRef = useRef<number | null>(null);
  const prevStageIdxRef = useRef<number>(0);

  useEffect(() => {
    if (!playing) {
      lastTsRef.current = null;
      return;
    }
    let rafId = 0;
    const tick = (now: number) => {
      if (lastTsRef.current !== null) {
        const dt = Math.min(0.08, (now - lastTsRef.current) / 1000);
        setProgress((prev) => {
          const nextRaw = prev + (dt * speed) / CYCLE_DURATION_SEC;
          if (pauseAtStageEnd) {
            const curStage = getActiveStage(prev);
            if (nextRaw >= curStage.end && prev < curStage.end) {
              setPlaying(false);
              return Math.min(0.999, curStage.end - 0.0005);
            }
          }
          return nextRaw >= 1 ? 0 : nextRaw;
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
  }, [playing, speed, pauseAtStageEnd]);

  const activeStage = getActiveStage(progress);
  prevStageIdxRef.current = activeStage.index;
  latestHeaderRef.current = {
    title: `FREYA Probe Simulation · ${activeStage.title}`,
    meta: `${activeStage.srsRef} · Cycle ${(progress * 100).toFixed(0)}% · Config ${state.configKey}`,
  };

  // Derived live stage metrics for both canvas and readout cards
  const metrics = useMemo(() => {
    const pPen = stageProgress(progress, STAGES[0]);
    const pHarpoon = stageProgress(progress, STAGES[1]);
    const pUnseal = stageProgress(progress, STAGES[2]);
    const pFill = stageProgress(progress, STAGES[3]);
    const pUltra = stageProgress(progress, STAGES[4]);
    const pReseal = stageProgress(progress, STAGES[5]);
    const pIso = stageProgress(progress, STAGES[6]);
    const pOpt = stageProgress(progress, STAGES[7]);
    const pRelay = stageProgress(progress, STAGES[8]);

    // Tube fill levels [T1..T5]
    const tubeFills = [0, 1, 2, 3, 4].map((i) => {
      if (progress < STAGES[3].start) return 0;
      if (progress >= STAGES[3].end) return 1;
      const segStart = i / 5;
      const segEnd = (i + 1) / 5;
      const local = clamp01((pFill - segStart) / (segEnd - segStart));
      // First 28% rotates carousel to tube i, remaining 72% fills vial
      return clamp01((local - 0.25) / 0.72);
    });

    // Active tube being filled or weighed
    const fillingTubeIdx =
      progress >= STAGES[3].start && progress < STAGES[3].end
        ? Math.min(4, Math.floor(pFill * 5))
        : -1;
    const weighingTubeIdx =
      progress >= STAGES[4].start && progress < STAGES[4].end
        ? Math.min(4, Math.floor(pUltra * 5))
        : -1;

    const weighedCount =
      progress < STAGES[4].start
        ? 0
        : progress >= STAGES[4].end
          ? 5
          : Math.min(5, Math.floor(pUltra * 5 + 0.35));

    const filledCount = tubeFills.filter((f) => f > 0.85).length;

    const coverLiftFrac =
      progress < STAGES[2].start
        ? 0
        : progress < STAGES[2].end
          ? easeInOutCubic(pUnseal)
          : progress < STAGES[5].start
            ? 1
            : progress < STAGES[5].end
              ? 1 - easeInOutCubic(pReseal * 1.4)
              : 0;

    const sealed = progress < STAGES[2].start || progress >= STAGES[5].start + (STAGES[5].end - STAGES[5].start) * 0.65;
    const gasFlowFrac =
      progress < STAGES[5].start + (STAGES[5].end - STAGES[5].start) * 0.45
        ? 0
        : progress < STAGES[6].start
          ? clamp01((pReseal - 0.45) / 0.55)
          : 1;

    const isotopeProgress = progress < STAGES[6].start ? 0 : progress < STAGES[6].end ? pIso : 1;
    const opticalProgress = progress < STAGES[7].start ? 0 : progress < STAGES[7].end ? pOpt : 1;

    // Orbiter pass angle & relay window timing
    // Orbiter sweeps continuously across the sky; enters 15° elevation relay cone at Stage 9!
    const relayWindowOpen = progress >= STAGES[8].start + 0.015;
    const uhfTxFrac = clamp01((pRelay - 0.08) / 0.52);
    const earthRelayFrac = clamp01((pRelay - 0.52) / 0.45);

    // Flash buffer MB stored vs remaining after UHF offload
    const totalArchiveMB = locEval.telemetryClosure.codedWithHistogramsMBPerProbe;
    const bufferedMB =
      progress < STAGES[6].start
        ? totalArchiveMB * 0.14 * clamp01(progress / STAGES[6].start)
        : progress < STAGES[8].start
          ? totalArchiveMB * (0.14 + 0.86 * clamp01((progress - STAGES[6].start) / (STAGES[8].start - STAGES[6].start)))
          : totalArchiveMB * (1 - uhfTxFrac);

    const earthReceivedMB = totalArchiveMB * earthRelayFrac;

    return {
      pPen,
      pHarpoon,
      pUnseal,
      pFill,
      pUltra,
      pReseal,
      pIso,
      pOpt,
      pRelay,
      tubeFills,
      fillingTubeIdx,
      weighingTubeIdx,
      weighedCount,
      filledCount,
      coverLiftFrac,
      sealed,
      gasFlowFrac,
      isotopeProgress,
      opticalProgress,
      relayWindowOpen,
      uhfTxFrac,
      earthRelayFrac,
      totalArchiveMB,
      bufferedMB,
      earthReceivedMB,
    };
  }, [progress, locEval.telemetryClosure.codedWithHistogramsMBPerProbe]);

  // Draw the high-DPI 3-panel synchronized engineering cutaway canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = 1280;
    const H = 680;
    if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
      canvas.width = W * dpr;
      canvas.height = H * dpr;
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    // Base obsidian laboratory canvas
    ctx.fillStyle = '#070C14';
    ctx.fillRect(0, 0, W, H);

    // Subtle engineering coordinate grid across entire canvas
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.05)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y <= H; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Panel layout geometry
    const leftW = 668;
    const rightX = 678;
    const rightW = W - rightX - 10;
    const topRightH = 354;
    const botRightY = topRightH + 18;
    const botRightH = H - botRightY - 10;

    // Helper: crisp technical label with leader line
    const drawCallout = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      text: string,
      color = '#CBD5E1',
      align: 'left' | 'right' = 'left'
    ) => {
      if (!showLabels) return;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(align === 'left' ? x2 + 12 : x2 - 12, y2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x1, y1, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '600 10.5px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
      ctx.fillText(text, align === 'left' ? x2 + 16 : x2 - 16, y2);
      ctx.restore();
    };

    // =========================================================================
    // PANEL 1 (LEFT): SUBSURFACE PROBE CUTAWAY — PENETRATION, HARPOON FINS, AUGER,
    //                 CAROUSEL, SCRAPER, ULTRASOUND & FLEXIBLE CAPILLARIES
    // =========================================================================
    ctx.save();
    ctx.beginPath();
    ctx.rect(10, 10, leftW - 10, H - 20);
    ctx.clip();

    const pLeftX = 10;
    const pLeftW = leftW - 10;
    const groundY = 304;

    // Martian sky gradient
    const skyGrad = ctx.createLinearGradient(0, 10, 0, groundY);
    skyGrad.addColorStop(0, '#09111E');
    skyGrad.addColorStop(0.55, '#191927');
    skyGrad.addColorStop(0.88, '#412521');
    skyGrad.addColorStop(1, '#6C3728');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(pLeftX, 10, pLeftW, groundY - 10);

    // Distant Mars ridge silhouette
    ctx.fillStyle = '#381F1B';
    ctx.beginPath();
    ctx.moveTo(pLeftX, groundY);
    ctx.lineTo(80, groundY - 18);
    ctx.lineTo(165, groundY - 9);
    ctx.lineTo(240, groundY - 24);
    ctx.lineTo(445, groundY - 12);
    ctx.lineTo(540, groundY - 26);
    ctx.lineTo(leftW, groundY - 14);
    ctx.lineTo(leftW, groundY);
    ctx.closePath();
    ctx.fill();

    // Subsurface Martian regolith stratigraphy
    const soilGrad = ctx.createLinearGradient(0, groundY, 0, H - 10);
    soilGrad.addColorStop(0, '#8E4A33');
    soilGrad.addColorStop(0.08, '#773A27');
    soilGrad.addColorStop(0.28, '#5C2B1E');
    soilGrad.addColorStop(0.65, '#3E1D15');
    soilGrad.addColorStop(1, '#26110D');
    ctx.fillStyle = soilGrad;
    ctx.fillRect(pLeftX, groundY, pLeftW, H - 10 - groundY);

    // 2–5 cm Benner target horizon band (scale: 12.5 px per cm)
    const pxPerCm = 12.5;
    const sampleTopY = groundY + 2 * pxPerCm;
    const sampleBotY = groundY + 5 * pxPerCm;
    ctx.fillStyle = 'rgba(245, 158, 11, 0.13)';
    ctx.fillRect(pLeftX, sampleTopY, pLeftW, sampleBotY - sampleTopY);
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(pLeftX, sampleTopY);
    ctx.lineTo(leftW, sampleTopY);
    ctx.moveTo(pLeftX, sampleBotY);
    ctx.lineTo(leftW, sampleBotY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Deterministic subsurface gravel/pebble texture
    ctx.fillStyle = 'rgba(255, 210, 180, 0.08)';
    for (let i = 0; i < 65; i++) {
      const gx = pLeftX + ((i * 97 + 31) % (pLeftW - 20)) + 10;
      const gy = groundY + 14 + ((i * 53 + 17) % (H - groundY - 34));
      const gr = 1.5 + (i % 4) * 0.9;
      ctx.beginPath();
      ctx.ellipse(gx, gy, gr * 1.4, gr * 0.85, (i % 5) * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Left depth ruler (0 cm to 25 cm)
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(34, groundY);
    ctx.lineTo(34, groundY + 25 * pxPerCm);
    ctx.stroke();
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (let cm = 0; cm <= 25; cm += 5) {
      const ry = groundY + cm * pxPerCm;
      ctx.beginPath();
      ctx.moveTo(28, ry);
      ctx.lineTo(38, ry);
      ctx.stroke();
      ctx.fillText(`${cm} cm`, 42, ry);
    }
    ctx.fillStyle = '#F59E0B';
    ctx.fillText('2–5 cm Sample Zone', 42, (sampleTopY + sampleBotY) / 2);

    // Surface ground line highlight
    ctx.strokeStyle = '#C97253';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pLeftX, groundY);
    ctx.lineTo(leftW, groundY);
    ctx.stroke();

    // Probe geometry positioning:
    // Probe total length = 300 mm -> 30 cm -> 375 px at 12.5 px/cm (1.25 px per mm)
    const pxPerMm = 1.25;
    const probeX = 305;
    const finalBurialPx = burialCm * pxPerCm;
    const descentFrac = easeOutCubic(metrics.pPen);
    // Start 190 px above ground, plunge smoothly into duricrust with damped impact settle
    const noseTargetY = groundY + finalBurialPx;
    const noseStartY = groundY - 145;
    const impactBounce =
      metrics.pPen > 0.72 && metrics.pPen < 0.96
        ? Math.sin(((metrics.pPen - 0.72) / 0.24) * Math.PI * 2) * 3.5 * (1 - (metrics.pPen - 0.72) / 0.24)
        : 0;
    const probeNoseY =
      progress < STAGES[0].end
        ? noseStartY + (noseTargetY - noseStartY) * descentFrac + impactBounce
        : noseTargetY;

    // Helper: convert probe axial z (mm from nose tip) to canvas Y (z increases upward)
    const zToY = (zMm: number) => probeNoseY - zMm * pxPerMm;

    // Impact dust ejecta plume when probe penetrates ground
    if (probeNoseY > groundY && metrics.pPen < 0.98 && progress < STAGES[1].start + 0.04) {
      const plumeAlpha = clamp01(1 - Math.max(0, (progress - 0.08) / 0.07));
      const plumeSpread = 22 + clamp01((probeNoseY - groundY) / finalBurialPx) * 68;
      for (const dir of [-1, 1]) {
        const pg = ctx.createRadialGradient(
          probeX + dir * (38 + plumeSpread * 0.4),
          groundY - 16,
          4,
          probeX + dir * (38 + plumeSpread * 0.55),
          groundY - 22,
          plumeSpread
        );
        pg.addColorStop(0, `rgba(217, 119, 87, ${0.52 * plumeAlpha})`);
        pg.addColorStop(1, 'rgba(217, 119, 87, 0)');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(probeX + dir * (38 + plumeSpread * 0.45), groundY - 14, plumeSpread, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subsurface shock rings around nose
      if (metrics.pPen > 0.45 && metrics.pPen < 0.95) {
        const sr = ((metrics.pPen - 0.45) / 0.5) * 95;
        ctx.strokeStyle = `rgba(251, 146, 60, ${(1 - sr / 95) * 0.7})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(probeX, probeNoseY - 12, sr, 0, Math.PI);
        ctx.stroke();
      }
    }

    // Excavated cavity shadow behind probe inside soil
    if (probeNoseY > groundY) {
      ctx.fillStyle = 'rgba(15, 7, 5, 0.72)';
      const cavTop = groundY;
      const cavH = Math.max(0, probeNoseY - groundY);
      ctx.fillRect(probeX - 44, cavTop, 88, Math.max(0, cavH - 42 * pxPerMm));
      ctx.beginPath();
      ctx.moveTo(probeX - 44, probeNoseY - 42 * pxPerMm);
      ctx.lineTo(probeX, probeNoseY + 2);
      ctx.lineTo(probeX + 44, probeNoseY - 42 * pxPerMm);
      ctx.closePath();
      ctx.fill();
    }

    // Drogue parachute during Stage 1 descent (collapses & sheds after impact)
    const probeTopY = zToY(300);
    if (progress < STAGES[0].end + 0.04) {
      const chuteAlpha = progress < STAGES[0].end ? 1 : clamp01(1 - (progress - STAGES[0].end) / 0.04);
      const chuteScale = progress < STAGES[0].end ? 1 : 0.6;
      const canopyY = probeTopY - 72 * chuteScale;
      ctx.save();
      ctx.globalAlpha = chuteAlpha;
      // Suspension lines
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1;
      for (const ox of [-48, -24, 0, 24, 48]) {
        ctx.beginPath();
        ctx.moveTo(probeX, probeTopY);
        ctx.lineTo(probeX + ox * chuteScale, canopyY + 12);
        ctx.stroke();
      }
      // Orange-white disk-gap-band drogue canopy
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.arc(probeX, canopyY + 14, 52 * chuteScale, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.arc(probeX, canopyY + 14, 24 * chuteScale, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // ---- AUGER BIT EXTENDING BELOW NOSE (Stage 4 active) ----
    const augerStrokeMm =
      progress < STAGES[3].start
        ? 0
        : progress < STAGES[3].end
          ? (metrics.pFill < 0.1
              ? easeOutCubic(metrics.pFill / 0.1) * 50
              : metrics.pFill > 0.92
                ? (1 - easeInOutCubic((metrics.pFill - 0.92) / 0.08)) * 50
                : 50)
          : 0;
    const augerSpinPhase = progress >= STAGES[3].start && progress < STAGES[3].end ? metrics.pFill * 34 : 0;

    // Draw extended lower auger borehole + spinning flutes in soil
    if (augerStrokeMm > 0.5) {
      const augerBottomY = probeNoseY + augerStrokeMm * pxPerMm;
      const augerTopY = zToY(188);
      // Borehole dark shaft below nose
      ctx.fillStyle = '#180B08';
      ctx.fillRect(probeX - 13, probeNoseY - 4, 26, augerStrokeMm * pxPerMm + 10);

      // Auger steel core shaft
      ctx.fillStyle = '#64748B';
      ctx.fillRect(probeX - 5, augerTopY, 10, augerBottomY - augerTopY);

      // Animated helical flutes carrying Martian soil upward
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 2.4;
      const fluteStep = 11;
      const scrollOffset = (augerSpinPhase * fluteStep) % fluteStep;
      for (let fy = augerBottomY - scrollOffset; fy > augerTopY + 8; fy -= fluteStep) {
        ctx.beginPath();
        ctx.moveTo(probeX - 10, fy + 4);
        ctx.lineTo(probeX + 10, fy - 4);
        ctx.stroke();

        // Lifted dark-orange regolith particles riding up the auger flights
        ctx.fillStyle = '#D97706';
        ctx.beginPath();
        ctx.arc(probeX - 6 + ((fy * 3) % 12), fy - 1, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      // Carbide cutting tip
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.moveTo(probeX - 10, augerBottomY - 4);
      ctx.lineTo(probeX, augerBottomY + 8);
      ctx.lineTo(probeX + 10, augerBottomY - 4);
      ctx.closePath();
      ctx.fill();
    }

    // ---- PROBE OUTER CFRP SHELL & MONOLITHIC STEEL HARPOON HEAD (Lower Ø65 mm barrel + Upper Ø100 mm top hat) ----
    const lowerHalfW = (65 / 2) * pxPerMm; // 40.625 px
    const upperHalfW = (100 / 2) * pxPerMm; // 62.5 px (50 mm radius from centerline)
    const zNoseTop = zToY(42);
    const zShoulder = zToY(200);
    const zUpperTop = zToY(300);

    // Passive post-penetration harpoon soil-grip highlight during Stage 02+
    const harpoonLockFrac =
      progress < STAGES[1].start ? 0 : progress < STAGES[1].end ? easeOutCubic(metrics.pHarpoon) : 1;
    const harpoonTipY = zToY(48);
    if (harpoonLockFrac > 0.05) {
      for (const dir of [-1, 1]) {
        ctx.fillStyle = `rgba(16, 185, 129, ${0.18 * harpoonLockFrac})`;
        ctx.beginPath();
        ctx.ellipse(probeX + dir * upperHalfW * 0.9, harpoonTipY + 4, 18, 12, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Outer hull silhouette fill (cutaway interior backdrop)
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.moveTo(probeX, probeNoseY);
    ctx.lineTo(probeX - lowerHalfW, zNoseTop);
    ctx.lineTo(probeX - lowerHalfW, zShoulder);
    ctx.lineTo(probeX - upperHalfW, zShoulder - 6);
    ctx.lineTo(probeX - upperHalfW, zUpperTop);
    ctx.lineTo(probeX + upperHalfW, zUpperTop);
    ctx.lineTo(probeX + upperHalfW, zShoulder - 6);
    ctx.lineTo(probeX + lowerHalfW, zShoulder);
    ctx.lineTo(probeX + lowerHalfW, zNoseTop);
    ctx.closePath();
    ctx.fill();

    // Monolithic Hardened Steel Penetrating Head w/ integral machined harpoon fins extending to R = 50 mm (top-hat radius)
    ctx.fillStyle = '#64748B';
    ctx.strokeStyle = harpoonLockFrac > 0.5 ? '#10B981' : '#CBD5E1';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(probeX - 10.5 * pxPerMm, probeNoseY);
    ctx.lineTo(probeX - 13.5 * pxPerMm, zToY(10));
    ctx.lineTo(probeX - upperHalfW, zToY(48)); // Left harpoon barb tip @ R=50 mm
    ctx.lineTo(probeX - 41.5 * pxPerMm, zNoseTop);
    ctx.lineTo(probeX - lowerHalfW, zNoseTop);
    ctx.lineTo(probeX + lowerHalfW, zNoseTop);
    ctx.lineTo(probeX + 41.5 * pxPerMm, zNoseTop);
    ctx.lineTo(probeX + upperHalfW, zToY(48)); // Right harpoon barb tip @ R=50 mm
    ctx.lineTo(probeX + 13.5 * pxPerMm, zToY(10));
    ctx.lineTo(probeX + 10.5 * pxPerMm, probeNoseY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Nose central auger bore channel
    ctx.fillStyle = '#0B1120';
    ctx.fillRect(probeX - 9, zNoseTop, 18, probeNoseY - zNoseTop - 4);

    // CFRP structural walls (crisp cross-section hatch)
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(probeX, probeNoseY);
    ctx.lineTo(probeX - lowerHalfW, zNoseTop);
    ctx.lineTo(probeX - lowerHalfW, zShoulder);
    ctx.lineTo(probeX - upperHalfW, zShoulder - 6);
    ctx.lineTo(probeX - upperHalfW, zUpperTop);
    ctx.lineTo(probeX + upperHalfW, zUpperTop);
    ctx.lineTo(probeX + upperHalfW, zShoulder - 6);
    ctx.lineTo(probeX + lowerHalfW, zShoulder);
    ctx.lineTo(probeX + lowerHalfW, zNoseTop);
    ctx.closePath();
    ctx.stroke();

    // 3D-Printed CF-PEEK cutout bulkhead separating Lower Barrel & Upper Bay (z = 202..206 mm, zero metal)
    const bulkheadY = zToY(205);
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 0.8;
    ctx.fillRect(probeX - upperHalfW + 3, bulkheadY, (upperHalfW - 3) * 2, 5);
    ctx.strokeRect(probeX - upperHalfW + 3, bulkheadY, (upperHalfW - 3) * 2, 5);
    ctx.fillStyle = '#0B1324';
    for (const bx of [-28, -14, 14, 28]) {
      ctx.fillRect(probeX + bx - 3, bulkheadY + 1, 6, 3);
    }

    // ---- INTERNAL AUGER COLUMN (z = 42..198 mm) ----
    const augerShaftTop = zToY(198);
    ctx.fillStyle = '#334155';
    ctx.fillRect(probeX - 8, augerShaftTop, 16, zNoseTop - augerShaftTop);
    // Internal auger flights inside barrel
    ctx.strokeStyle = augerStrokeMm > 0 ? '#38BDF8' : '#64748B';
    ctx.lineWidth = 1.6;
    const innerStep = 10;
    const innerScroll = (augerSpinPhase * innerStep) % innerStep;
    for (let fy = zNoseTop - 4 - innerScroll; fy > augerShaftTop + 6; fy -= innerStep) {
      ctx.beginPath();
      ctx.moveTo(probeX - 7, fy + 3);
      ctx.lineTo(probeX + 7, fy - 3);
      ctx.stroke();
    }

    // ---- 7-TUBE CAROUSEL IN CROSS-SECTION (z = 126..162 mm) ----
    const tubeBotY = zToY(126);
    const tubeTopY = zToY(162);
    const tubeH = tubeBotY - tubeTopY; // 45 px
    const leftTubeX = probeX - 28;
    const rightTubeX = probeX + 16;
    const tubeW = 12;

    // Carousel rotation jitter/visual step during Stage 4
    const carouselAngleRad =
      progress < STAGES[3].start
        ? 0
        : progress < STAGES[3].end
          ? metrics.pFill * 5 * ((2 * Math.PI) / 7)
          : 5 * ((2 * Math.PI) / 7);

    // Left cutaway vial = active Experiment Tube; Right cutaway vial = adjacent Experiment/Control Tube
    const leftFill = metrics.fillingTubeIdx >= 0 ? metrics.tubeFills[metrics.fillingTubeIdx] : metrics.tubeFills[0];
    const rightFill = metrics.tubeFills[4];

    // Draw Left & Right cutaway vials
    [
      { x: leftTubeX, fill: leftFill, label: metrics.fillingTubeIdx >= 0 ? `T${metrics.fillingTubeIdx + 1}` : 'T1', isCtrl: false },
      { x: rightTubeX, fill: rightFill, label: 'T5', isCtrl: false },
    ].forEach((vial) => {
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.2;
      ctx.fillRect(vial.x, tubeTopY, tubeW, tubeH);
      ctx.strokeRect(vial.x, tubeTopY, tubeW, tubeH);
      // Regolith fill inside vial
      if (vial.fill > 0.01) {
        const fh = (tubeH - 4) * vial.fill;
        ctx.fillStyle = '#B45309';
        ctx.fillRect(vial.x + 1.5, tubeBotY - 2 - fh, tubeW - 3, fh);
        // Granular speckle top
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(vial.x + 1.5, tubeBotY - 2 - fh, tubeW - 3, 2);
      }
    });

    // Rotary scraper arm at z = 167 mm sweeping regolith from auger into left active vial!
    const scraperY = zToY(167);
    const scraperActive = progress >= STAGES[3].start && progress < STAGES[3].end;
    ctx.strokeStyle = scraperActive ? '#F59E0B' : '#94A3B8';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(probeX - 8, scraperY);
    ctx.lineTo(leftTubeX + tubeW / 2, scraperY);
    ctx.stroke();

    // Falling soil grains from scraper into active vial during fill
    if (scraperActive && metrics.fillingTubeIdx >= 0 && metrics.tubeFills[metrics.fillingTubeIdx] > 0 && metrics.tubeFills[metrics.fillingTubeIdx] < 0.98) {
      ctx.fillStyle = '#F59E0B';
      for (let g = 0; g < 6; g++) {
        const fallT = ((metrics.pFill * 25 + g * 0.19) % 1);
        const gx = leftTubeX + 3 + (g % 3) * 3;
        const gy = scraperY + 2 + fallT * (tubeBotY - scraperY - 8);
        ctx.beginPath();
        ctx.arc(gx, gy, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // ---- MOTORIZED AXIAL TOP SEALING COVER (lifts in Stage 3, reseals in Stage 6) ----
    const coverLiftPx = metrics.coverLiftFrac * 18;
    const coverY = tubeTopY - 7 - coverLiftPx;
    ctx.fillStyle = metrics.sealed ? '#10B981' : '#F59E0B';
    ctx.fillRect(probeX - lowerHalfW + 5, coverY, (lowerHalfW - 5) * 2, 6);
    // PTFE O-ring seals underneath cover over left & right tubes
    ctx.fillStyle = metrics.sealed ? '#34D399' : '#FBBF24';
    ctx.fillRect(leftTubeX + 1, coverY + 6, tubeW - 2, 2.5);
    ctx.fillRect(rightTubeX + 1, coverY + 6, tubeW - 2, 2.5);

    // ---- ULTRASONIC MASS TRANSDUCER (Stage 5 acoustic wavefronts) ----
    const ultraX = probeX - lowerHalfW + 3;
    const ultraY = (tubeTopY + tubeBotY) / 2;
    const ultraActive = progress >= STAGES[4].start && progress < STAGES[4].end;
    ctx.fillStyle = ultraActive ? '#22D3EE' : '#475569';
    ctx.fillRect(ultraX, ultraY - 9, 6, 18);
    if (ultraActive) {
      for (let w = 0; w < 3; w++) {
        const wt = ((metrics.pUltra * 14 + w * 0.33) % 1);
        const r = 6 + wt * 36;
        ctx.strokeStyle = `rgba(34, 211, 238, ${(1 - wt) * 0.9})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(ultraX + 6, ultraY, r, -0.55, 0.55);
        ctx.stroke();
      }
    }

    // ---- UPPER BAY: 5-CHIP LAB-ON-CHIP RING + FLEXIBLE CAPILLARY TUBES + SiPM + UHF ----
    const locBotY = zToY(208);
    const locTopY = zToY(238); // 30 mm tall chips -> 37.5 px
    const chipXs = [probeX - 48, probeX - 27, probeX - 6, probeX + 15, probeX + 36];

    // 5 Flexible gas-transfer capillary tubes connecting resealed vials -> Lab-on-Chip inlets!
    chipXs.forEach((cx, idx) => {
      const startX = idx < 3 ? leftTubeX + 3 + idx * 3 : rightTubeX + 2 + (idx - 3) * 6;
      const startY = coverY;
      const endX = cx + 6;
      const endY = locBotY;
      const midY = (startY + endY) / 2;

      ctx.strokeStyle = metrics.gasFlowFrac > 0 ? '#38BDF8' : 'rgba(148, 163, 184, 0.55)';
      ctx.lineWidth = metrics.gasFlowFrac > 0 ? 2 : 1.3;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.bezierCurveTo(startX, midY + 8, endX, midY - 6, endX, endY);
      ctx.stroke();

      // Animated pressurized headspace gas pulses flowing up each flexible tube!
      if (metrics.gasFlowFrac > 0) {
        const pulseT = ((progress * 18 + idx * 0.21) % 1) * metrics.gasFlowFrac;
        const t = pulseT;
        const inv = 1 - t;
        const bx =
          inv * inv * inv * startX +
          3 * inv * inv * t * startX +
          3 * inv * t * t * endX +
          t * t * t * endX;
        const by =
          inv * inv * inv * startY +
          3 * inv * inv * t * (midY + 8) +
          3 * inv * t * t * (midY - 6) +
          t * t * t * endY;
        ctx.fillStyle = '#7DD3FC';
        ctx.beginPath();
        ctx.arc(bx, by, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // Draw the 5 Lab-on-Chip Cartridges in Upper Bay
    chipXs.forEach((cx, idx) => {
      const activeGlow = metrics.opticalProgress > 0 || metrics.isotopeProgress > 0;
      ctx.fillStyle = activeGlow ? '#0E293B' : '#1E293B';
      ctx.strokeStyle = activeGlow ? '#22D3EE' : '#64748B';
      ctx.lineWidth = 1.2;
      ctx.fillRect(cx, locTopY, 12, locBotY - locTopY);
      ctx.strokeRect(cx, locTopY, 12, locBotY - locTopY);
      // 3 optical LED-photodiode dots inside each chip
      for (let cell = 0; cell < 3; cell++) {
        const cy = locTopY + 7 + cell * 11;
        const lit = metrics.opticalProgress > cell * 0.25;
        ctx.fillStyle = lit ? '#34D399' : metrics.gasFlowFrac > 0.5 ? '#38BDF8' : '#475569';
        ctx.beginPath();
        ctx.arc(cx + 6, cy, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
      void idx;
    });

    // SiPM Radiation Detector + MCU/UHF Electronics stack above chips (z = 244..276 mm)
    const elecBotY = zToY(244);
    const elecTopY = zToY(274);
    ctx.fillStyle = metrics.isotopeProgress > 0 ? '#1E1B4B' : '#1E293B';
    ctx.strokeStyle = metrics.isotopeProgress > 0 ? '#A78BFA' : '#64748B';
    ctx.lineWidth = 1.2;
    ctx.fillRect(probeX - 46, elecTopY, 42, elecBotY - elecTopY);
    ctx.strokeRect(probeX - 46, elecTopY, 42, elecBotY - elecTopY);
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '600 8.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SiPM', probeX - 25, (elecTopY + elecBotY) / 2);

    ctx.fillStyle = metrics.relayWindowOpen ? '#064E3B' : '#1E293B';
    ctx.strokeStyle = metrics.relayWindowOpen ? '#10B981' : '#64748B';
    ctx.fillRect(probeX + 4, elecTopY, 44, elecBotY - elecTopY);
    ctx.strokeRect(probeX + 4, elecTopY, 44, elecBotY - elecTopY);
    ctx.fillStyle = '#E2E8F0';
    ctx.fillText('MCU/UHF', probeX + 26, (elecTopY + elecBotY) / 2);

    // Top 2× Coiled-to-Straight Piano-Wire "Rabbit-Ear" V-Dipole UHF Antenna & RF pulses during Stage 9
    const antBaseY = zUpperTop;
    const antTipY = zUpperTop - 32;
    const earColor = metrics.relayWindowOpen ? '#10B981' : '#C084FC';
    for (const s of [-1, 1]) {
      const bx = probeX + s * 14;
      const tx = bx + s * 24;
      // PTFE SMA standoff + coiled torsion spring base
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(bx - 3, antBaseY - 5, 6, 5);
      // Sprung straight spring-steel piano wire forming Rabbit-Ear V-Dipole
      ctx.strokeStyle = earColor;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(bx, antBaseY - 5);
      ctx.lineTo(tx, antTipY);
      ctx.stroke();
      ctx.fillStyle = metrics.relayWindowOpen ? '#34D399' : '#E879F9';
      ctx.beginPath();
      ctx.arc(tx, antTipY, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    if (metrics.relayWindowOpen && metrics.uhfTxFrac < 0.98) {
      for (let w = 0; w < 4; w++) {
        const wt = ((progress * 26 + w * 0.25) % 1);
        ctx.strokeStyle = `rgba(16, 185, 129, ${(1 - wt) * 0.85})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(probeX, antTipY, 12 + wt * 68, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
    }

    // ---- TOP-DOWN 7-TUBE CAROUSEL INDEXING INSET (bottom-left corner of Panel 1) ----
    const insX = 112;
    const insY = 584;
    const insR = 68;
    ctx.fillStyle = 'rgba(11, 18, 32, 0.92)';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.fillRect(22, 496, 182, 166);
    ctx.strokeRect(22, 496, 182, 166);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 9.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('7-TUBE CAROUSEL (TOP VIEW)', 30, 511);

    // Carousel outer rotor ring
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(insX, insY, insR - 14, 0, Math.PI * 2);
    ctx.stroke();

    // Central auger hub
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(insX, insY, 13, 0, Math.PI * 2);
    ctx.fill();

    // Fixed scraper indicator at top (-PI/2)
    ctx.strokeStyle = scraperActive ? '#F59E0B' : '#64748B';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(insX, insY - 12);
    ctx.lineTo(insX, insY - 34);
    ctx.stroke();

    // Fixed ultrasound probe indicator at left (PI)
    ctx.fillStyle = ultraActive ? '#22D3EE' : '#475569';
    ctx.fillRect(insX - 56, insY - 5, 7, 10);

    // Draw all 7 tubes rotating with carouselAngleRad
    for (let i = 0; i < 7; i++) {
      const baseAngle = -Math.PI / 2 - i * ((2 * Math.PI) / 7);
      const ang = baseAngle + carouselAngleRad;
      const tx = insX + Math.cos(ang) * 35;
      const ty = insY + Math.sin(ang) * 35;
      const isControl = i >= 5;
      const fill = isControl ? 0 : metrics.tubeFills[i];
      const isActiveFill = i === metrics.fillingTubeIdx;
      const isWeighed = !isControl && i < metrics.weighedCount;

      ctx.fillStyle = isControl ? '#1E293B' : fill > 0.1 ? '#B45309' : '#0F172A';
      ctx.strokeStyle = isActiveFill
        ? '#F59E0B'
        : isWeighed
          ? '#22D3EE'
          : isControl
            ? '#A78BFA'
            : '#64748B';
      ctx.lineWidth = isActiveFill || isWeighed ? 2 : 1.2;
      ctx.beginPath();
      ctx.arc(tx, ty, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#F8FAFC';
      ctx.font = '700 8.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(i === 5 ? 'C' : i === 6 ? 'K' : `${i + 1}`, tx, ty);
    }

    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 8.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('1–5: Exp · C: Abiotic · K: Cal', 30, 653);

    // Callout annotations on Probe Cutaway
    drawCallout(probeX + 48, (locTopY + locBotY) / 2, 430, locTopY + 12, '5× LAB-ON-CHIP RING', '#22D3EE', 'left');
    drawCallout(probeX + 26, (coverY + locBotY) / 2, 430, (coverY + locBotY) / 2, '5× FLEXIBLE GAS TUBES', '#38BDF8', 'left');
    drawCallout(probeX + lowerHalfW - 4, coverY + 3, 430, coverY + 4, metrics.sealed ? 'TOP SEAL LOCKED' : 'TOP UNSEALED (+10mm)', metrics.sealed ? '#10B981' : '#F59E0B', 'left');
    drawCallout(probeX + lowerHalfW - 8, (tubeTopY + tubeBotY) / 2, 430, (tubeTopY + tubeBotY) / 2 + 12, '7-TUBE CAROUSEL + SCRAPER', '#F59E0B', 'left');
    drawCallout(ultraX + 3, ultraY, 185, ultraY - 6, '40 kHz ULTRASOUND MASS', '#22D3EE', 'right');
    drawCallout(probeX + upperHalfW, harpoonTipY, 430, harpoonTipY, `STEEL HARPOON FINS R=50mm (${harpoonLockFrac > 0.9 ? 'LOCKED' : 'EMBEDDING'})`, '#10B981', 'left');
    drawCallout(probeX + 8, probeNoseY + augerStrokeMm * pxPerMm * 0.5, 430, probeNoseY + 18, `HELICAL AUGER (${augerStrokeMm.toFixed(0)} mm)`, '#E2E8F0', 'left');

    // Panel 1 Header Ribbon
    ctx.fillStyle = 'rgba(7, 12, 20, 0.84)';
    ctx.fillRect(pLeftX, 10, pLeftW, 34);
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '600 12px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('1. Subsurface Probe Mechanics & Sampling Cutaway', pLeftX + 14, 27);
    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 10.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`Depth ${burialCm.toFixed(1)} cm · Shock ${peakDecelG.toFixed(0)} g₀`, leftW - 12, 27);

    ctx.restore();
    // Panel 1 outer border
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 1;
    ctx.strokeRect(10, 10, leftW - 10, H - 20);

    // =========================================================================
    // PANEL 2 (TOP-RIGHT): ZOOMED LAB-ON-CHIP GAS ISOTOPE UPTAKE & PHOTO-SENSORS
    // =========================================================================
    ctx.save();
    ctx.fillStyle = '#0B1220';
    ctx.fillRect(rightX, 10, rightW, topRightH);
    ctx.strokeStyle = '#1E293B';
    ctx.strokeRect(rightX, 10, rightW, topRightH);

    // Panel 2 header
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(rightX, 10, rightW, 34);
    ctx.strokeStyle = '#1E293B';
    ctx.beginPath();
    ctx.moveTo(rightX, 44);
    ctx.lineTo(rightX + rightW, 44);
    ctx.stroke();

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '600 12px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('2. Flexible Tube → Lab-on-Chip Photo-Sensors & Gas Isotope Uptake', rightX + 14, 27);
    ctx.fillStyle = metrics.gasFlowFrac > 0 ? '#22D3EE' : '#64748B';
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(
      metrics.gasFlowFrac > 0 ? '250 mbar SEALED LOOP ACTIVE' : 'WAITING FOR VIAL RESEAL',
      rightX + rightW - 12,
      27
    );

    // Zoomed Resealed Vial -> Flexible Tube -> 30×12 mm Lab-on-Chip Cartridge -> SiPM
    const vialBoxX = rightX + 22;
    const vialBoxY = 104;
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = metrics.sealed ? '#10B981' : '#64748B';
    ctx.lineWidth = 1.5;
    ctx.fillRect(vialBoxX, vialBoxY, 44, 72);
    ctx.strokeRect(vialBoxX, vialBoxY, 44, 72);
    // Regolith fill inside zoomed vial
    const zoomedFill = Math.max(metrics.tubeFills[0], metrics.filledCount > 0 ? 1 : 0);
    if (zoomedFill > 0.05) {
      ctx.fillStyle = '#B45309';
      ctx.fillRect(vialBoxX + 3, vialBoxY + 70 - 38 * zoomedFill, 38, 38 * zoomedFill);
    }
    // Top cap
    ctx.fillStyle = metrics.sealed ? '#10B981' : '#F59E0B';
    ctx.fillRect(vialBoxX - 3, vialBoxY - 8 - metrics.coverLiftFrac * 10, 50, 8);
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '600 9.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('Vial T1–T5', vialBoxX + 22, vialBoxY + 86);
    ctx.fillStyle = '#94A3B8';
    ctx.fillText(metrics.weighedCount > 0 ? '~0.40 g OK' : 'Unweighed', vialBoxX + 22, vialBoxY + 99);

    // Curved Flexible Capillary Tube connecting Vial Cap -> Lab-on-Chip Inlet
    const chipX = rightX + 132;
    const chipY = 82;
    const chipW = 248;
    const chipH = 98;
    const tubeStartX = vialBoxX + 22;
    const tubeStartY = vialBoxY - 8 - metrics.coverLiftFrac * 10;
    const tubeEndX = chipX;
    const tubeEndY = chipY + chipH / 2;

    ctx.strokeStyle = metrics.gasFlowFrac > 0 ? '#38BDF8' : '#475569';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(tubeStartX, tubeStartY);
    ctx.bezierCurveTo(tubeStartX, chipY - 12, chipX - 32, tubeEndY, tubeEndX, tubeEndY);
    ctx.stroke();
    ctx.strokeStyle = '#0B1220';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Animated gas bubbles travelling through the flexible capillary into the chip
    if (metrics.gasFlowFrac > 0) {
      for (let b = 0; b < 5; b++) {
        const bt = ((progress * 14 + b * 0.2) % 1) * metrics.gasFlowFrac;
        const inv = 1 - bt;
        const bx =
          inv * inv * inv * tubeStartX +
          3 * inv * inv * bt * tubeStartX +
          3 * inv * bt * bt * (chipX - 32) +
          bt * bt * bt * tubeEndX;
        const by =
          inv * inv * inv * tubeStartY +
          3 * inv * inv * bt * (chipY - 12) +
          3 * inv * bt * bt * tubeEndY +
          bt * bt * bt * tubeEndY;
        ctx.fillStyle = '#7DD3FC';
        ctx.beginPath();
        ctx.arc(bx, by, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = '#7DD3FC';
    ctx.font = '500 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('Flexible Tube', rightX + 86, chipY + 14);

    // Zoomed Lab-on-Chip Body (30 × 12 mm microfluidic cartridge)
    ctx.fillStyle = '#111C2E';
    ctx.strokeStyle = metrics.opticalProgress > 0 ? '#22D3EE' : '#475569';
    ctx.lineWidth = 1.6;
    ctx.fillRect(chipX, chipY, chipW, chipH);
    ctx.strokeRect(chipX, chipY, chipW, chipH);

    // Internal microfluidic channel
    ctx.fillStyle = metrics.gasFlowFrac > 0 ? 'rgba(56, 189, 248, 0.22)' : 'rgba(71, 85, 105, 0.25)';
    ctx.fillRect(chipX + 2, chipY + chipH / 2 - 7, chipW - 4, 14);

    // 3 Optical Cells + LED Emitters (top) + Photo-Sensors (bottom)
    const stationOffsets = [54, 124, 194];
    const stationAbs = [0.036, 0.187, 0.420];
    stationOffsets.forEach((ox, idx) => {
      const sx = chipX + ox;
      const cellY = chipY + chipH / 2;
      const ledY = chipY + 11;
      const pdY = chipY + chipH - 11;
      const activeScan = metrics.opticalProgress > idx * 0.28;

      // Optical cell well
      ctx.fillStyle = metrics.gasFlowFrac > 0 ? '#0C4A6E' : '#1E293B';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(sx, cellY, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // LED light emitter on top lid
      ctx.fillStyle = activeScan ? '#FDE047' : '#64748B';
      ctx.fillRect(sx - 7, ledY - 4, 14, 8);

      // Photodiode photo-sensor on bottom substrate
      ctx.fillStyle = activeScan ? '#10B981' : '#475569';
      ctx.fillRect(sx - 8, pdY - 4, 16, 8);

      // Calibrated optical light beam through cell
      if (activeScan) {
        const beamGrad = ctx.createLinearGradient(sx, ledY + 4, sx, pdY - 4);
        beamGrad.addColorStop(0, 'rgba(253, 224, 71, 0.85)');
        beamGrad.addColorStop(0.5, 'rgba(52, 211, 153, 0.55)');
        beamGrad.addColorStop(1, 'rgba(16, 185, 129, 0.9)');
        ctx.fillStyle = beamGrad;
        ctx.fillRect(sx - 3, ledY + 4, 6, pdY - ledY - 8);
      }

      ctx.fillStyle = '#CBD5E1';
      ctx.font = '600 8.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`Ch${idx + 1}`, sx, cellY + 1);
    });

    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('LEDs (525 nm) ↑ · 30×12 mm Lab-on-Chip · Photo-Sensors ↓', chipX + chipW / 2, chipY + chipH + 14);

    // Fixed SiPM Isotope Gas Analyzer on Right of Chip
    const sipmX = chipX + chipW + 28;
    const sipmY = chipY + 8;
    const sipmW = rightW - (sipmX - rightX) - 18;
    const sipmH = 82;

    // Outlet gas line from Chip -> SiPM Gas Cell
    ctx.strokeStyle = metrics.isotopeProgress > 0 ? '#A78BFA' : '#475569';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(chipX + chipW, chipY + chipH / 2);
    ctx.lineTo(sipmX, chipY + chipH / 2);
    ctx.stroke();

    ctx.fillStyle = metrics.isotopeProgress > 0 ? '#1E1B4B' : '#111C2E';
    ctx.strokeStyle = metrics.isotopeProgress > 0 ? '#A78BFA' : '#475569';
    ctx.lineWidth = 1.6;
    ctx.fillRect(sipmX, sipmY, sipmW, sipmH);
    ctx.strokeRect(sipmX, sipmY, sipmW, sipmH);

    ctx.fillStyle = '#E2E8F0';
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SiPM ISOTOPE', sipmX + sipmW / 2, sipmY + 18);
    ctx.fillText('GAS DETECTOR', sipmX + sipmW / 2, sipmY + 31);

    // Animated scintillation bursts inside SiPM during Stage 7-8
    if (metrics.isotopeProgress > 0) {
      for (let s = 0; s < 7; s++) {
        const st = ((progress * 20 + s * 0.17) % 1);
        const sx = sipmX + 18 + ((s * 29) % Math.max(20, sipmW - 36));
        const sy = sipmY + 46 + ((s * 17) % 24);
        ctx.fillStyle = `rgba(192, 132, 252, ${(1 - st) * 0.95})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 2 + st * 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#C4B5FD';
      ctx.font = '600 9px "JetBrains Mono", monospace';
      ctx.fillText(
        `¹⁴C/³H ${(metrics.isotopeProgress * 148).toFixed(0)} cps`,
        sipmX + sipmW / 2,
        sipmY + sipmH + 14
      );
    } else {
      ctx.fillStyle = '#64748B';
      ctx.font = '500 9px "JetBrains Mono", monospace';
      ctx.fillText('Standby', sipmX + sipmW / 2, sipmY + sipmH + 14);
    }

    // ---- LIVE DUAL READOUT PLOTS (Bottom half of Panel 2) ----
    const plotY = 216;
    const plotH = 132;
    const leftPlotX = rightX + 18;
    const leftPlotW = (rightW - 48) / 2;
    const rightPlotX = leftPlotX + leftPlotW + 16;

    // Left Plot: Isotope Uptake Curve (Live Sample vs Abiotic Control T6)
    ctx.fillStyle = '#070C14';
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 1;
    ctx.fillRect(leftPlotX, plotY, leftPlotW, plotH);
    ctx.strokeRect(leftPlotX, plotY, leftPlotW, plotH);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '600 9.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('ISOTOPE GAS UPTAKE (Exp vs Ctrl T6)', leftPlotX + 10, plotY + 15);

    const gx0 = leftPlotX + 28;
    const gy0 = plotY + plotH - 22;
    const gw = leftPlotW - 40;
    const gh = plotH - 48;
    ctx.strokeStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(gx0, plotY + 28);
    ctx.lineTo(gx0, gy0);
    ctx.lineTo(gx0 + gw, gy0);
    ctx.stroke();

    // Control T6 baseline (flat dashed)
    const drawSteps = Math.max(2, Math.floor(metrics.isotopeProgress * 32));
    if (metrics.isotopeProgress > 0.02) {
      ctx.strokeStyle = '#94A3B8';
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i <= drawSteps; i++) {
        const u = i / 32;
        const px = gx0 + u * gw;
        const py = gy0 - (0.14 + Math.sin(u * 9) * 0.015) * gh;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Experiment T1–T5 isotope uptake rise curve
      ctx.strokeStyle = '#A78BFA';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 0; i <= drawSteps; i++) {
        const u = i / 32;
        const uptake = 0.14 + 0.72 * (1 - Math.exp(-3.1 * u));
        const px = gx0 + u * gw;
        const py = gy0 - uptake * gh;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.fillStyle = '#A78BFA';
    ctx.font = '500 8.5px "JetBrains Mono", monospace';
    ctx.fillText('— Exp T1–T5', gx0 + 6, plotY + 36);
    ctx.fillStyle = '#94A3B8';
    ctx.fillText('-- Ctrl T6 (Abiotic)', gx0 + 82, plotY + 36);

    // Right Plot: Optical Photo-Sensor Absorbance Bars (3 Stations + Blank)
    ctx.fillStyle = '#070C14';
    ctx.strokeStyle = '#1E293B';
    ctx.fillRect(rightPlotX, plotY, leftPlotW, plotH);
    ctx.strokeRect(rightPlotX, plotY, leftPlotW, plotH);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '600 9.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('PHOTO-SENSOR ABSORBANCE (AU)', rightPlotX + 10, plotY + 15);

    const bars = [
      { label: 'St 1', val: stationAbs[0], color: '#38BDF8' },
      { label: 'St 2', val: stationAbs[1], color: '#22D3EE' },
      { label: 'St 3', val: stationAbs[2], color: '#10B981' },
      { label: 'Blank', val: 0.008, color: '#64748B' },
    ];
    const barGap = (leftPlotW - 36) / bars.length;
    bars.forEach((b, idx) => {
      const bx = rightPlotX + 20 + idx * barGap;
      const bw = Math.min(34, barGap - 14);
      const maxBarH = plotH - 54;
      const h = (b.val / 0.5) * maxBarH * easeOutCubic(metrics.opticalProgress);
      ctx.fillStyle = b.color;
      ctx.fillRect(bx, gy0 - h, bw, h);
      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 8.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(b.label, bx + bw / 2, gy0 + 12);
      if (metrics.opticalProgress > 0.1) {
        ctx.fillStyle = '#E2E8F0';
        ctx.fillText((b.val * metrics.opticalProgress).toFixed(3), bx + bw / 2, gy0 - h - 6);
      }
    });

    ctx.restore();

    // =========================================================================
    // PANEL 3 (BOTTOM-RIGHT): TIMED ORBITER RELAY PASS → EARTH DSN DOWNLINK
    // =========================================================================
    ctx.save();
    ctx.beginPath();
    ctx.rect(rightX, botRightY, rightW, botRightH);
    ctx.clip();

    // Deep space background
    ctx.fillStyle = '#060A12';
    ctx.fillRect(rightX, botRightY, rightW, botRightH);

    // Subtle stars
    ctx.fillStyle = 'rgba(226, 232, 240, 0.35)';
    for (let s = 0; s < 34; s++) {
      const sx = rightX + 18 + ((s * 79) % (rightW - 36));
      const sy = botRightY + 42 + ((s * 43) % (botRightH - 60));
      ctx.fillRect(sx, sy, 1.4, 1.4);
    }

    // Panel 3 Header
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(rightX, botRightY, rightW, 34);
    ctx.strokeStyle = '#1E293B';
    ctx.beginPath();
    ctx.moveTo(rightX, botRightY + 34);
    ctx.lineTo(rightX + rightW, botRightY + 34);
    ctx.stroke();

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '600 12px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('3. Pass-Timed UHF Telemetry → Mars Relay Orbiter → Earth DSN', rightX + 14, botRightY + 17);
    ctx.fillStyle = metrics.relayWindowOpen ? '#10B981' : '#F59E0B';
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(
      metrics.earthRelayFrac > 0.85
        ? 'EARTH DSN RECEIVED'
        : metrics.relayWindowOpen
          ? 'PASS WINDOW OPEN · 128 kbps'
          : 'WAIT FOR ORBITER PASS · BUFFERING',
      rightX + rightW - 12,
      botRightY + 17
    );

    // Mars Curved Limb (Bottom-Left of Panel 3)
    const marsCx = rightX + 125;
    const marsCy = botRightY + botRightH + 178;
    const marsR = 232;
    const marsGrad = ctx.createRadialGradient(marsCx, marsCy - marsR, 12, marsCx, marsCy, marsR);
    marsGrad.addColorStop(0, '#B45339');
    marsGrad.addColorStop(0.45, '#7C2D12');
    marsGrad.addColorStop(1, '#3B150B');
    ctx.fillStyle = marsGrad;
    ctx.beginPath();
    ctx.arc(marsCx, marsCy, marsR, Math.PI * 1.1, Math.PI * 1.9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Surface Probe Beacon on Mars Limb
    const surfProbeX = marsCx - 8;
    const surfProbeY = marsCy - marsR + 2;
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(surfProbeX - 4, surfProbeY - 12, 8, 12);
    ctx.fillStyle = metrics.relayWindowOpen ? '#10B981' : '#F59E0B';
    ctx.beginPath();
    ctx.arc(surfProbeX, surfProbeY - 14, 3, 0, Math.PI * 2);
    ctx.fill();

    // 15° Elevation Visibility Cone above Probe
    const coneLen = 148;
    ctx.fillStyle = metrics.relayWindowOpen ? 'rgba(16, 185, 129, 0.11)' : 'rgba(148, 163, 184, 0.05)';
    ctx.beginPath();
    ctx.moveTo(surfProbeX, surfProbeY - 12);
    ctx.lineTo(surfProbeX - 105, surfProbeY - 12 - coneLen * 0.72);
    ctx.lineTo(surfProbeX + 105, surfProbeY - 12 - coneLen * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = metrics.relayWindowOpen ? 'rgba(16, 185, 129, 0.42)' : 'rgba(148, 163, 184, 0.22)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(surfProbeX, surfProbeY - 12);
    ctx.lineTo(surfProbeX - 105, surfProbeY - 12 - coneLen * 0.72);
    ctx.moveTo(surfProbeX, surfProbeY - 12);
    ctx.lineTo(surfProbeX + 105, surfProbeY - 12 - coneLen * 0.72);
    ctx.stroke();
    ctx.setLineDash([]);

    // 400 km Relay Orbit Track Arc
    const orbitR = marsR + 108;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(marsCx, marsCy, orbitR, Math.PI * 1.18, Math.PI * 1.82);
    ctx.stroke();
    ctx.setLineDash([]);

    // Orbiter angular position: approaches from left horizon during Stages 1–8,
    // sweeps squarely through the 15° visibility cone during Stage 9!
    const orbAngle =
      progress < STAGES[8].start
        ? Math.PI * (1.20 + (progress / STAGES[8].start) * 0.21)
        : Math.PI * (1.41 + metrics.pRelay * 0.19);
    const orbX = marsCx + Math.cos(orbAngle) * orbitR;
    const orbY = marsCy + Math.sin(orbAngle) * orbitR;

    // Draw Mars Relay Orbiter spacecraft
    ctx.save();
    ctx.translate(orbX, orbY);
    // Solar arrays
    ctx.fillStyle = '#1D4ED8';
    ctx.strokeStyle = '#60A5FA';
    ctx.lineWidth = 1;
    ctx.fillRect(-26, -4, 18, 8);
    ctx.strokeRect(-26, -4, 18, 8);
    ctx.fillRect(8, -4, 18, 8);
    ctx.strokeRect(8, -4, 18, 8);
    // Bus body
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(-7, -7, 14, 14);
    // High-gain X-band dish pointing right toward Earth
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(10, 0, 6, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#7DD3FC';
    ctx.font = '600 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('MARS RELAY ORBITER (400 km)', orbX, orbY - 16);

    // Earth & DSN Station on Far Right
    const earthX = rightX + rightW - 74;
    const earthY = botRightY + 136;
    const earthR = 34;
    const earthGrad = ctx.createRadialGradient(earthX - 10, earthY - 10, 6, earthX, earthY, earthR);
    earthGrad.addColorStop(0, '#38BDF8');
    earthGrad.addColorStop(0.55, '#1D4ED8');
    earthGrad.addColorStop(1, '#0F172A');
    ctx.fillStyle = earthGrad;
    ctx.beginPath();
    ctx.arc(earthX, earthY, earthR, 0, Math.PI * 2);
    ctx.fill();
    // Continents hint
    ctx.fillStyle = 'rgba(52, 211, 153, 0.55)';
    ctx.beginPath();
    ctx.ellipse(earthX - 8, earthY - 6, 12, 7, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(earthX + 10, earthY + 9, 9, 12, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.6)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(earthX, earthY, earthR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#E2E8F0';
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('EARTH · DSN', earthX, earthY + earthR + 15);
    ctx.fillStyle = metrics.earthRelayFrac > 0.1 ? '#34D399' : '#64748B';
    ctx.font = '500 9px "JetBrains Mono", monospace';
    ctx.fillText(
      metrics.earthRelayFrac > 0.1
        ? `RX ${metrics.earthReceivedMB.toFixed(2)} / ${metrics.totalArchiveMB.toFixed(2)} MB`
        : 'Awaiting Relay',
      earthX,
      earthY + earthR + 28
    );

    // 400 MHz UHF Uplink Beam (Probe -> Orbiter during Stage 9)
    if (metrics.relayWindowOpen) {
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.75)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(surfProbeX, surfProbeY - 14);
      ctx.lineTo(orbX, orbY + 7);
      ctx.stroke();
      ctx.setLineDash([]);

      // Moving UHF data packets from probe up to orbiter
      for (let pk = 0; pk < 4; pk++) {
        const pt = ((progress * 28 + pk * 0.25) % 1);
        const px = surfProbeX + (orbX - surfProbeX) * pt;
        const py = surfProbeY - 14 + (orbY + 7 - (surfProbeY - 14)) * pt;
        ctx.fillStyle = '#34D399';
        ctx.beginPath();
        ctx.arc(px, py, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // X-Band Interplanetary Relay Beam (Orbiter -> Earth DSN)
    if (metrics.earthRelayFrac > 0.02) {
      const beamEndX = orbX + 14 + (earthX - earthR - (orbX + 14)) * Math.min(1, metrics.earthRelayFrac * 2.2);
      const beamEndY = orbY + (earthY - orbY) * Math.min(1, metrics.earthRelayFrac * 2.2);

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(orbX + 14, orbY);
      ctx.lineTo(beamEndX, beamEndY);
      ctx.stroke();

      for (let pk = 0; pk < 5; pk++) {
        const pt = ((progress * 24 + pk * 0.2) % 1);
        const px = orbX + 14 + (beamEndX - (orbX + 14)) * pt;
        const py = orbY + (beamEndY - orbY) * pt;
        ctx.fillStyle = '#7DD3FC';
        ctx.beginPath();
        ctx.arc(px, py, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = '#38BDF8';
      ctx.font = '600 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('X-BAND DEEP SPACE RELAY', (orbX + earthX) / 2, (orbY + earthY) / 2 - 12);
    }

    // Onboard Probe Flash Buffer Bar (bottom-left of Panel 3)
    const bufX = rightX + 16;
    const bufY = botRightY + botRightH - 40;
    const bufW = 215;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = '#334155';
    ctx.fillRect(bufX, bufY, bufW, 28);
    ctx.strokeRect(bufX, bufY, bufW, 28);
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '500 8.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(
      `FLASH BUFFER: ${metrics.bufferedMB.toFixed(2)} MB / ${state.mission.bufferMB} MB`,
      bufX + 8,
      bufY + 10
    );
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(bufX + 8, bufY + 17, bufW - 16, 6);
    ctx.fillStyle = metrics.relayWindowOpen ? '#10B981' : '#F59E0B';
    ctx.fillRect(
      bufX + 8,
      bufY + 17,
      (bufW - 16) * clamp01(metrics.bufferedMB / Math.max(0.1, metrics.totalArchiveMB)),
      6
    );

    ctx.restore();
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 1;
    ctx.strokeRect(rightX, botRightY, rightW, botRightH);

    ctx.restore();

    if (frameRenderedResolverRef.current) {
      const resolve = frameRenderedResolverRef.current;
      frameRenderedResolverRef.current = null;
      resolve();
    }
  }, [progress, metrics, burialCm, peakDecelG, showLabels, state.mission.bufferMB]);

  const handleCancelExport = () => {
    captureAbortRef.current = true;
    recorderRef.current?.abort();
  };

  const handleDownloadVideo = async () => {
    if (isExporting || !canvasRef.current) return;
    const prevPlaying = playing;
    const prevProgress = progress;
    const prevPauseAtStageEnd = pauseAtStageEnd;
    const totalFrames = 480; // 16 s @ 30 fps (16:9 1280x720 PowerPoint-ready HD)

    captureAbortRef.current = false;
    setExportError(null);
    setIsExporting(true);
    setExportProgress(0);
    setPlaying(false);
    setPauseAtStageEnd(false);

    const recorder = new PowerPointVideoRecorder(1280, 720, 30);
    recorderRef.current = recorder;

    try {
      await recorder.init();
      let currentP = prevProgress;

      for (let i = 0; i < totalFrames; i++) {
        if (captureAbortRef.current) break;
        const targetP = i / (totalFrames - 1);

        if (Math.abs(targetP - currentP) < 1e-6) {
          await new Promise<void>((r) => requestAnimationFrame(() => r()));
        } else {
          await new Promise<void>((resolve) => {
            let done = false;
            const finish = () => {
              if (done) return;
              done = true;
              frameRenderedResolverRef.current = null;
              resolve();
            };
            frameRenderedResolverRef.current = finish;
            setProgress(targetP);
            window.setTimeout(finish, 180);
          });
          currentP = targetP;
        }

        if (captureAbortRef.current) break;
        const canvas = canvasRef.current;
        if (canvas) {
          await recorder.addFrame(
            canvas,
            latestHeaderRef.current.title,
            latestHeaderRef.current.meta
          );
        }
        setExportProgress(Math.round(((i + 1) / totalFrames) * 100));
      }

      if (!captureAbortRef.current) {
        const result = await recorder.finish();
        triggerVideoDownload(
          result.blob,
          `freya-probe-sim-config-${state.configKey}.${result.extension}`
        );
      }
    } catch (err) {
      if (!captureAbortRef.current) {
        setExportError(err instanceof Error ? err.message : 'Video export failed');
      }
    } finally {
      recorderRef.current = null;
      setProgress(prevProgress);
      setPauseAtStageEnd(prevPauseAtStageEnd);
      setPlaying(prevPlaying);
      setIsExporting(false);
      setExportProgress(0);
    }
  };

  const jumpToStage = (idx: number) => {
    const safeIdx = Math.max(0, Math.min(STAGES.length - 1, idx));
    setProgress(STAGES[safeIdx].start + 0.005);
  };

  return (
    <section className="space-y-4">
      {/* Top Instrument Ribbon */}
      <div className="bg-white border border-slate-200 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            {activeStage.title}
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">{activeStage.summary}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-slate-600">
          <span>Config {state.configKey}</span>
          <span aria-hidden="true">·</span>
          <span>{activeStage.srsRef}</span>
          <span aria-hidden="true">·</span>
          <span>Cycle {(progress * 100).toFixed(0)}%</span>
        </div>
      </div>

      {/* Main High-DPI 16:9 Engineering Cutaway Canvas */}
      <div className="bg-slate-950 border border-slate-800 rounded-lg overflow-hidden">
        <canvas
          ref={canvasRef}
          className="w-full h-auto block aspect-[1280/680]"
          aria-label="FREYA probe ground penetration, sampling, ultrasound mass measurement, flexible capillary transfer to lab on chip, gas isotope uptake, photo-sensor readout, and timed Mars orbiter relay to Earth animation"
        />

        {/* Playback Controls & Scrubber Bar */}
        <div className="bg-slate-900 border-t border-slate-800 px-4 py-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md bg-sky-600 text-white hover:bg-sky-500 transition-colors whitespace-nowrap"
              >
                {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {playing ? 'Pause' : 'Play'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setProgress(0);
                  setPlaying(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-slate-800 text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restart
              </button>
              <button
                type="button"
                onClick={() => jumpToStage(activeStage.index - 1)}
                disabled={activeStage.index === 0}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md bg-slate-800 text-slate-200 hover:bg-slate-700 disabled:opacity-40 transition-colors whitespace-nowrap"
                title="Previous stage"
              >
                <SkipBack className="w-3.5 h-3.5" />
                Prev
              </button>
              <button
                type="button"
                onClick={() => jumpToStage(activeStage.index + 1)}
                disabled={activeStage.index === STAGES.length - 1}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md bg-slate-800 text-slate-200 hover:bg-slate-700 disabled:opacity-40 transition-colors whitespace-nowrap"
                title="Next stage"
              >
                Next
                <SkipForward className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-0.5 bg-slate-800 rounded-md">
                {[0.5, 1, 2].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSpeed(s)}
                    className={`px-2.5 py-1 text-xs font-mono rounded transition-colors whitespace-nowrap ${
                      speed === s
                        ? 'bg-slate-100 text-slate-900 font-semibold'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {s}×
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setPauseAtStageEnd((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                  pauseAtStageEnd
                    ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                    : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
                }`}
              >
                Step Pause: {pauseAtStageEnd ? 'On' : 'Off'}
              </button>

              <button
                type="button"
                onClick={() => setShowLabels((v) => !v)}
                disabled={isExporting}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-slate-800 border border-slate-700 text-slate-200 hover:bg-slate-700 disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                {showLabels ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                Callouts
              </button>

              {isExporting ? (
                <div className="inline-flex items-center gap-1.5">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono font-medium rounded-md bg-indigo-500/20 border border-indigo-400/60 text-indigo-200 whitespace-nowrap tabular-nums">
                    <Video className="w-3.5 h-3.5 animate-pulse text-indigo-300" />
                    Recording {exportProgress}%…
                  </span>
                  <button
                    type="button"
                    onClick={handleCancelExport}
                    className="p-1.5 rounded-md bg-slate-800 border border-slate-700 text-slate-300 hover:text-rose-300 hover:border-rose-500/50 transition-colors"
                    title="Cancel video capture"
                    aria-label="Cancel video capture"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleDownloadVideo}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-emerald-600 text-white hover:bg-emerald-500 transition-colors whitespace-nowrap"
                  title="Record full probe simulation as a 16:9 HD PowerPoint-compatible MP4 video"
                >
                  <Video className="w-3.5 h-3.5" />
                  Download Video (MP4)
                </button>
              )}
            </div>
          </div>
          {exportError && (
            <div className="text-xs font-mono text-rose-200 bg-rose-950/70 border border-rose-700/70 rounded px-3 py-1.5">
              Video export error: {exportError}
            </div>
          )}

          {/* Continuous Scrubber */}
          <div className="space-y-1.5">
            <input
              type="range"
              min={0}
              max={1000}
              value={Math.round(progress * 1000)}
              onChange={(e) => setProgress(Number(e.target.value) / 1000)}
              aria-label="Sequence timeline position"
              className="w-full accent-sky-500 cursor-pointer"
            />
            <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-1">
              {STAGES.map((st) => {
                const isActive = st.index === activeStage.index;
                const isDone = progress >= st.end;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => jumpToStage(st.index)}
                    className={`px-2 py-1.5 text-[11px] font-mono text-left rounded transition-colors truncate ${
                      isActive
                        ? 'bg-sky-600 text-white font-semibold'
                        : isDone
                          ? 'bg-slate-800 text-emerald-300 hover:bg-slate-700'
                          : 'bg-slate-800/60 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                    }`}
                    title={st.title}
                  >
                    {st.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Live Synchronized Subsystem State Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="text-[11px] font-mono text-slate-500">Emplacement &amp; Harpoon</div>
          <div className="mt-1 text-lg font-mono font-semibold tabular-nums text-slate-900">
            {burialCm.toFixed(1)} <span className="text-xs font-normal text-slate-500">cm</span>
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-slate-600">
            {impactSpeedMps.toFixed(1)} m/s · {progress >= STAGES[1].end ? 'R50 fins verified' : progress >= STAGES[1].start ? 'Verifying burial' : 'Descending'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="text-[11px] font-mono text-slate-500">Carousel & Ultrasound Mass</div>
          <div className="mt-1 text-lg font-mono font-semibold tabular-nums text-slate-900">
            {metrics.filledCount}/5 <span className="text-xs font-normal text-slate-500">exp vials</span>
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-slate-600 tabular-nums">
            {metrics.weighedCount > 0
              ? `Mass ${TUBE_TARGET_MASSES_G.slice(0, metrics.weighedCount).map((m) => m.toFixed(2)).join(', ')} g`
              : 'T6 abiotic & T7 cal sealed'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="text-[11px] font-mono text-slate-500">Flexible Tubes & Sealing</div>
          <div className="mt-1 text-lg font-mono font-semibold tabular-nums text-slate-900">
            {metrics.sealed ? 'Sealed' : 'Open'}{' '}
            <span className="text-xs font-normal text-slate-500">
              {metrics.gasFlowFrac > 0 ? '250 mbar' : 'ambient'}
            </span>
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-slate-600">
            {metrics.gasFlowFrac > 0 ? '5× capillaries feeding chips 0x10–0x14' : 'Manifold awaiting reseal'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="text-[11px] font-mono text-slate-500">Isotope & Photo-Sensors</div>
          <div className="mt-1 text-lg font-mono font-semibold tabular-nums text-slate-900">
            {metrics.opticalProgress > 0.1
              ? (0.215 * metrics.opticalProgress).toFixed(3)
              : '0.000'}{' '}
            <span className="text-xs font-normal text-slate-500">AU mean</span>
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-slate-600 tabular-nums">
            SiPM {(metrics.isotopeProgress * 148).toFixed(0)} cps · raw + validity flags
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono text-slate-500">UHF Relay to Earth</span>
            <Radio className={`w-3.5 h-3.5 ${metrics.relayWindowOpen ? 'text-emerald-600' : 'text-slate-400'}`} />
          </div>
          <div className="mt-1 text-lg font-mono font-semibold tabular-nums text-slate-900">
            {metrics.earthReceivedMB.toFixed(2)}{' '}
            <span className="text-xs font-normal text-slate-500">/ {metrics.totalArchiveMB.toFixed(2)} MB</span>
          </div>
          <div className={`mt-0.5 text-[11px] font-mono ${metrics.relayWindowOpen ? 'text-emerald-700' : 'text-amber-700'}`}>
            {metrics.earthRelayFrac > 0.85
              ? '● Relayed to Earth DSN'
              : metrics.relayWindowOpen
                ? `● Pass open (+${locEval.telemetryClosure.uhfLinkMarginDb.toFixed(1)} dB)`
                : '▲ Buffered — awaiting pass'}
          </div>
        </div>
      </div>
    </section>
  );
};
