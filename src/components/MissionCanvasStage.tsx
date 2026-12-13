import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, SkipBack, SkipForward, ShieldCheck, Video, X } from 'lucide-react';
import { useFreya } from '../context/FreyaContext';
import { describeGroundScience, groundScienceCaption, GROUND_SCIENCE_CUES, GROUND_SCIENCE_JUMPS } from '../physics/groundSciencePlayback';
import {preloadProbeCutaways} from '../utils/probeCutawayAssets';
import { drawGroundScienceScene } from '../utils/groundScienceScene';
import { drawPenetrationPanel, drawProbeExterior } from '../utils/probePenetrationScene';
import { MISSION_VIDEO_FPS, MISSION_VIDEO_FRAME_COUNT, missionVideoProgress, isPostPenetrationPhase, missionPhasePlaybackRate } from '../physics/missionPlayback';
import { sampleTimelineFrame, TIMELINE_PHASES, verifyCumulativeTelemetryEdac } from '../physics/flightEngine';
import { PowerPointVideoRecorder, triggerVideoDownload } from '../utils/simulationVideoExporter';

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

export const MissionCanvasStage: React.FC = () => {
  const {
    state,
    sim,
    frame,
    normTime,
    setNormTime,
    playing,
    setPlaying,
    speed,
    setSpeed,
    selectedProbeId,
    setSelectedProbeId,
    jumpToPhase,
  } = useFreya();

  const deliveryClock = useMemo(() => {
    const deliveryPhase = TIMELINE_PHASES.find(phase => phase.id === 'delivery')!;
    const start = sampleTimelineFrame(sim, state, deliveryPhase.startNorm).physicalTimeSec;
    return { start, duration: Math.max(5, sim.times.missionFlightEnd - start) };
  }, [sim, state]);

  const groundFrame = frame.phase.id === 'science' ? describeGroundScience(frame.phaseProgress) : null;
  const groundCue = groundFrame?.cue ?? null;
  const groundCaption = groundFrame ? groundScienceCaption(groundFrame) : null;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pulseRef = useRef<number>(0);
  const [cutawaysReady,setCutawaysReady]=useState(false);
  useEffect(()=>{let active=true;void preloadProbeCutaways().then(()=>{if(active)setCutawaysReady(true);});return()=>{active=false;};},[]);
  const [edacTestMode, setEdacTestMode] = useState<'clean' | '1bit' | '2bit'>('clean');

  // PowerPoint-compatible HD video export state
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportError, setExportError] = useState<string | null>(null);
  const [finishedVideo, setFinishedVideo] = useState<{url:string; filename:string}|null>(null);
  useEffect(()=>()=>{if(finishedVideo)URL.revokeObjectURL(finishedVideo.url);},[finishedVideo]);
  const frameRenderedResolverRef = useRef<(() => void) | null>(null);
  const recorderRef = useRef<PowerPointVideoRecorder | null>(null);
  const captureAbortRef = useRef(false);
  const latestHeaderRef = useRef({ title: '', meta: '' });
  latestHeaderRef.current = {
    title: `FREYA Mars Mission Simulation · ${frame.phase.title}`,
    meta: `T+${frame.physicalTimeSec.toFixed(1)} s · ${frame.capsuleStatus} · Config ${state.configKey}`,
  };

  useEffect(() => {
    return () => {
      captureAbortRef.current = true;
      recorderRef.current?.abort();
    };
  }, []);

  const edacCheck = useMemo(() => {
    const flips = edacTestMode === '1bit' ? [4] : edacTestMode === '2bit' ? [2, 6] : [];
    return verifyCumulativeTelemetryEdac(frame.telemetryEdac, flips);
  }, [frame.telemetryEdac, edacTestMode]);

  // Draw crisp 60fps canvas frame whenever frame, sim, state, or selectedProbeId updates
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = 960;
    const height = 520;
    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    pulseRef.current = (pulseRef.current + 0.08) % (Math.PI * 2);
    const pulse = pulseRef.current;

    // Background deep space obsidian
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, '#050911');
    bgGrad.addColorStop(1, '#0b1424');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Deterministic starfield
    for (let i = 0; i < 64; i++) {
      const sx = (i * 193 + 37) % width;
      const sy = (i * 89 + 19) % (height - 100);
      const r = i % 5 === 0 ? 1.5 : 0.9;
      ctx.fillStyle = i % 7 === 0 ? 'rgba(186, 230, 253, 0.7)' : 'rgba(203, 213, 225, 0.45)';
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    const phaseId = frame.phase.id;
    const p = frame.phaseProgress;
    if (!sim.valid || (!sim.coast.reached && frame.phase.index >= 3)) {
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 23px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Mission trajectory unavailable', width / 2, height / 2 - 17);
      ctx.font = '15px sans-serif';
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText('Review the physics advisories and adjust the mission parameters.', width / 2, height / 2 + 16);
      ctx.restore();
      frameRenderedResolverRef.current?.();
      return;
    }

    // Helper: draw 70-deg sphere cone aeroshell + optional reentry module
    const drawCapsule = (
      x: number,
      y: number,
      scale: number,
      rotRad: number,
      opts: {
        withModule: boolean;
        coverPresent: boolean;
        heatIntensity: number;
        retroFlame: boolean;
        jets: { sep: boolean; cw: boolean; ccw: boolean };
      }
    ) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rotRad);
      ctx.scale(scale, scale);

      // Aerothermal plasma bow shock (heat shield faces +Y in local space; apex at y = +60)
      if (opts.heatIntensity > 0.02) {
        const hi = Math.min(1, opts.heatIntensity);
        const grad = ctx.createRadialGradient(0, 62, 10, 0, 62, 138);
        grad.addColorStop(0, `rgba(255, 248, 200, ${0.85 * hi})`);
        grad.addColorStop(0.35, `rgba(251, 146, 60, ${0.72 * hi})`);
        grad.addColorStop(0.7, `rgba(220, 38, 38, ${0.32 * hi})`);
        grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(0, 66, 120, 52, 0, 0, Math.PI * 2);
        ctx.fill();

        // Trailing plasma wake streaks
        ctx.strokeStyle = `rgba(253, 186, 116, ${0.4 * hi})`;
        ctx.lineWidth = 2;
        for (const ox of [-78, -50, 50, 78]) {
          ctx.beginPath();
          ctx.moveTo(ox, 38);
          ctx.lineTo(ox * 1.18, -110 - 40 * hi * (0.85 + 0.15 * Math.sin(pulse * 2 + ox)));
          ctx.stroke();
        }
      }

      // =========================================================================
      // EXACT 800 mm DIAMETER x 600 mm HEIGHT (H/D = 0.75) AT 1 px = 5 mm:
      //   Diameter D = 160 px (x: -80..+80)
      //   Total Height H = 120 px (y: -60 top cover .. +60 nose apex)
      //   - 70° sphere-cone forebody heat shield: shoulder y = +31 -> apex y = +60 (29 px = 145 mm)
      //   - Backshell frustum: shoulder (±80, +31) -> cover seam (±53, -53) (84 px = 420 mm)
      //   - Top cover cap: seam (±53, -53) -> top (±51, -60) (7 px = 35 mm)
      // =========================================================================

      // Backshell frustum (420 mm = 84 px tall, tapering 800 mm -> 528 mm aft diameter)
      const shellGrad = ctx.createLinearGradient(-80, 0, 80, 0);
      shellGrad.addColorStop(0, '#475569');
      shellGrad.addColorStop(0.45, '#e2e8f0');
      shellGrad.addColorStop(1, '#64748b');
      ctx.fillStyle = shellGrad;
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-80, 31);
      ctx.lineTo(-53, -53);
      ctx.lineTo(53, -53);
      ctx.lineTo(80, 31);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Top cover (35 mm = 7 px tall from cover seam y = -53 to capsule top y = -60)
      if (opts.coverPresent) {
        const covGrad = ctx.createLinearGradient(-53, -56, 53, -56);
        covGrad.addColorStop(0, '#64748b');
        covGrad.addColorStop(0.45, '#f1f5f9');
        covGrad.addColorStop(1, '#94a3b8');
        ctx.fillStyle = covGrad;
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-53, -53);
        ctx.lineTo(-51, -60);
        ctx.lineTo(51, -60);
        ctx.lineTo(53, -53);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Top cover separation seam highlight
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-53, -53);
        ctx.lineTo(53, -53);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.ellipse(0, -53, 53, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#64748b';
        ctx.stroke();
      }

      // 70-degree sphere-cone forebody SLA-561V heat shield (shoulder y = +31, nose apex y = +60)
      const shieldGrad = ctx.createLinearGradient(0, 31, 0, 60);
      shieldGrad.addColorStop(0, opts.heatIntensity > 0.25 ? '#f97316' : '#a16207');
      shieldGrad.addColorStop(1, opts.heatIntensity > 0.25 ? '#9a3412' : '#713f12');
      ctx.fillStyle = shieldGrad;
      ctx.beginPath();
      ctx.moveTo(-80, 31);
      ctx.lineTo(-14, 55);
      ctx.quadraticCurveTo(0, 65, 14, 55); // midpoint at (55 + 130 + 55)/4 = 60.0 px exact
      ctx.lineTo(80, 31);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Internal 3D-Printed CF-PEEK Avionics Deck = Heat-Shield Structural Support Frame directly backing TPS (zero metal)
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-74, 29);
      ctx.lineTo(74, 29);
      ctx.stroke();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 0.9;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(-72, 29);
      ctx.lineTo(72, 29);
      ctx.stroke();
      ctx.setLineDash([]);

      // Detachable Reentry Module mounted atop Integrated-Top Pancake Mortar (y = -60): 3× Male Release Latches -> 3× Female Mortar Fittings
      if (opts.withModule) {
        // 3× Male Release Mechanisms on bottom of REM engaging 3× Female Latch Fittings on top of Integrated-Top Pancake Mortar
        for (const lx of [-28, 0, 28]) {
          ctx.fillStyle = '#eab308';
          ctx.fillRect(lx - 4, -64, 8, 5);
          ctx.fillStyle = '#0f172a';
          ctx.strokeStyle = '#fb923c';
          ctx.lineWidth = 0.8;
          ctx.fillRect(lx - 4.5, -60, 9, 3.5);
          ctx.strokeRect(lx - 4.5, -60, 9, 3.5);
        }

        // Internal Central De-Orbit Motor Casing (visible through open space frame)
        ctx.fillStyle = 'rgba(220, 38, 38, 0.72)';
        ctx.strokeStyle = '#fca5a5';
        ctx.lineWidth = 1;
        ctx.fillRect(-8, -102, 16, 36);
        ctx.strokeRect(-8, -102, 16, 36);

        // Internal Dual N2 COPV Bottles visible in left & right space-frame bays
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 0.9;
        for (const sx of [-20, 20]) {
          ctx.beginPath();
          ctx.roundRect(sx - 4.5, -95, 9, 24, 4.5);
          ctx.fill();
          ctx.stroke();
        }
        if (state.configKey === 'B') {
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(-6, -79, 12, 10);
        }

        // 3 Square Space-Frame Truss Bays (Left, Center, Right) with X-bracing diagonals
        const bayW = 22;
        const bayH = 38;
        const topY = -102;
        const leftX0 = -33;
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.6;
        for (let b = 0; b < 3; b++) {
          const bx = leftX0 + b * bayW;
          ctx.strokeRect(bx, topY, bayW, bayH);
          ctx.strokeStyle = 'rgba(203, 213, 225, 0.78)';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(bx, topY);
          ctx.lineTo(bx + bayW, topY + bayH);
          ctx.moveTo(bx + bayW, topY);
          ctx.lineTo(bx, topY + bayH);
          ctx.stroke();
          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = 1.6;
        }
        // Truss corner gusset nodes
        ctx.fillStyle = '#f8fafc';
        for (let b = 0; b <= 3; b++) {
          const nx = leftX0 + b * bayW;
          ctx.beginPath();
          ctx.arc(nx, topY, 2, 0, Math.PI * 2);
          ctx.arc(nx, topY + bayH, 2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Side projection shows the firing groups; the installed concept calls for ten RCS thrusters.
        for (const side of [-1, 1]) {
          const rx = side * 33;
          ctx.fillStyle = '#38bdf8'; // +30 deg UP
          ctx.beginPath();
          ctx.moveTo(rx, -86);
          ctx.lineTo(rx + side * 7, -92);
          ctx.lineTo(rx + side * 7, -85);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#f59e0b'; // -30 deg DN
          ctx.beginPath();
          ctx.moveTo(rx, -80);
          ctx.lineTo(rx + side * 7, -81);
          ctx.lineTo(rx + side * 7, -74);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = '#10b981'; // CW/CCW roll jet node
        ctx.fillRect(-3.5, -85.5, 7, 5);
        // A side view does not resolve both mirrored tangential roll stations. The plan is shown in Mission.

        // Bell Nozzle pointing -Y (for retro burn when oriented retro-forward)
        ctx.fillStyle = '#94a3b8';
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-7, -102);
        ctx.lineTo(-13, -118);
        ctx.lineTo(13, -118);
        ctx.lineTo(7, -102);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        if (opts.retroFlame) {
          const shimmer = Math.sin(pulse * 6);
          const fLen = 155 + 26 * shimmer;
          const fLenMid = fLen * 0.72;
          const fLenCore = fLen * 0.44;
          const nozY = -118;

          ctx.save();
          // 1. Ambient radiant glow illuminating the nozzle exit and space frame
          const bloom = ctx.createRadialGradient(0, nozY - 9, 6, 0, nozY - 13, 92);
          bloom.addColorStop(0, 'rgba(254, 240, 138, 0.62)');
          bloom.addColorStop(0.4, 'rgba(249, 115, 22, 0.34)');
          bloom.addColorStop(0.78, 'rgba(220, 38, 38, 0.12)');
          bloom.addColorStop(1, 'rgba(220, 38, 38, 0)');
          ctx.fillStyle = bloom;
          ctx.beginPath();
          ctx.arc(0, nozY - 13, 92, 0, Math.PI * 2);
          ctx.fill();

          // 2. Wide vacuum-expanded outer exhaust fan
          const outerGrad = ctx.createLinearGradient(0, nozY, 0, nozY - fLen);
          outerGrad.addColorStop(0, 'rgba(254, 240, 138, 0.96)');
          outerGrad.addColorStop(0.28, 'rgba(251, 146, 60, 0.85)');
          outerGrad.addColorStop(0.62, 'rgba(234, 88, 12, 0.52)');
          outerGrad.addColorStop(0.86, 'rgba(220, 38, 38, 0.22)');
          outerGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
          ctx.fillStyle = outerGrad;
          ctx.beginPath();
          ctx.moveTo(-13, nozY);
          ctx.bezierCurveTo(-36, nozY - fLen * 0.32, -46, nozY - fLen * 0.78, 0, nozY - fLen);
          ctx.bezierCurveTo(46, nozY - fLen * 0.78, 36, nozY - fLen * 0.32, 13, nozY);
          ctx.closePath();
          ctx.fill();

          // 3. Mid bright gold-orange thrust cone
          const midGrad = ctx.createLinearGradient(0, nozY, 0, nozY - fLenMid);
          midGrad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
          midGrad.addColorStop(0.32, 'rgba(254, 240, 138, 0.95)');
          midGrad.addColorStop(0.72, 'rgba(249, 115, 22, 0.75)');
          midGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
          ctx.fillStyle = midGrad;
          ctx.beginPath();
          ctx.moveTo(-11, nozY);
          ctx.bezierCurveTo(-24, nozY - fLenMid * 0.4, -18, nozY - fLenMid * 0.85, 0, nozY - fLenMid);
          ctx.bezierCurveTo(18, nozY - fLenMid * 0.85, 24, nozY - fLenMid * 0.4, 11, nozY);
          ctx.closePath();
          ctx.fill();

          // 4. White-hot inner core spike
          const coreGrad = ctx.createLinearGradient(0, nozY, 0, nozY - fLenCore);
          coreGrad.addColorStop(0, '#ffffff');
          coreGrad.addColorStop(0.55, 'rgba(254, 249, 195, 0.95)');
          coreGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
          ctx.fillStyle = coreGrad;
          ctx.beginPath();
          ctx.moveTo(-7.5, nozY);
          ctx.quadraticCurveTo(0, nozY - fLenCore * 1.15, 7.5, nozY);
          ctx.closePath();
          ctx.fill();

          // 5. Pulsing supersonic Mach shock diamonds down centerline
          for (let d = 0; d < 3; d++) {
            const dy = nozY - 19 - d * 24 - ((pulse * 12) % 10);
            const rxD = 7.5 - d * 1.6;
            const ryD = 10.5 - d * 2.1;
            const alpha = 0.82 - d * 0.22;
            ctx.fillStyle = `rgba(255, 253, 232, ${alpha})`;
            ctx.beginPath();
            ctx.moveTo(0, dy - ryD);
            ctx.lineTo(rxD, dy);
            ctx.lineTo(0, dy + ryD);
            ctx.lineTo(-rxD, dy);
            ctx.closePath();
            ctx.fill();
          }

          // 6. Luminous nozzle-throat exit lip
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.ellipse(0, nozY, 11.5, 3.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Cold-gas N2 plumes from ±30° canted corner jets (pronounced vacuum supersonic cones)
        const drawPlume = (
          px: number,
          py: number,
          dx: number,
          dy: number,
          rgb = '56, 189, 248',
          lenScale = 1
        ) => {
          const angle = Math.atan2(dy, dx);
          const len = (66 + 15 * Math.sin(pulse * 7 + px * 0.1)) * lenScale;
          const midLen = len * 0.78;
          const coreLen = len * 0.48;

          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(angle);

          // 1. Soft radial throat halo
          const haloGrad = ctx.createRadialGradient(4, 0, 1, 6, 0, 22 * lenScale);
          haloGrad.addColorStop(0, `rgba(255, 255, 255, 0.85)`);
          haloGrad.addColorStop(0.35, `rgba(${rgb}, 0.55)`);
          haloGrad.addColorStop(1, `rgba(${rgb}, 0)`);
          ctx.fillStyle = haloGrad;
          ctx.beginPath();
          ctx.arc(6, 0, 22 * lenScale, 0, Math.PI * 2);
          ctx.fill();

          // 2. Wide outer vacuum expansion mist fan
          const outerGrad = ctx.createLinearGradient(0, 0, len, 0);
          outerGrad.addColorStop(0, `rgba(${rgb}, 0.82)`);
          outerGrad.addColorStop(0.45, `rgba(${rgb}, 0.42)`);
          outerGrad.addColorStop(1, `rgba(${rgb}, 0)`);
          ctx.fillStyle = outerGrad;
          ctx.beginPath();
          ctx.moveTo(0, -2.5);
          ctx.quadraticCurveTo(len * 0.55, -15 * lenScale, len, -21 * lenScale);
          ctx.lineTo(len, 21 * lenScale);
          ctx.quadraticCurveTo(len * 0.55, 15 * lenScale, 0, 2.5);
          ctx.closePath();
          ctx.fill();

          // 3. Crisp supersonic mid expansion cone
          const midGrad = ctx.createLinearGradient(0, 0, midLen, 0);
          midGrad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
          midGrad.addColorStop(0.3, `rgba(${rgb}, 0.95)`);
          midGrad.addColorStop(0.75, `rgba(${rgb}, 0.55)`);
          midGrad.addColorStop(1, `rgba(${rgb}, 0)`);
          ctx.fillStyle = midGrad;
          ctx.beginPath();
          ctx.moveTo(0, -2);
          ctx.lineTo(midLen, -10.5 * lenScale);
          ctx.lineTo(midLen, 10.5 * lenScale);
          ctx.lineTo(0, 2);
          ctx.closePath();
          ctx.fill();

          // 4. Dense white-icy core spike
          const coreGrad = ctx.createLinearGradient(0, 0, coreLen, 0);
          coreGrad.addColorStop(0, '#ffffff');
          coreGrad.addColorStop(0.6, 'rgba(224, 242, 254, 0.9)');
          coreGrad.addColorStop(1, 'rgba(224, 242, 254, 0)');
          ctx.fillStyle = coreGrad;
          ctx.beginPath();
          ctx.moveTo(0, -1.6);
          ctx.lineTo(coreLen, -4 * lenScale);
          ctx.lineTo(coreLen, 4 * lenScale);
          ctx.lineTo(0, 1.6);
          ctx.closePath();
          ctx.fill();

          // 5. Animated supersonic exhaust shock rings travelling outward
          for (let r = 0; r < 2; r++) {
            const frac = ((pulse * 0.45 + r * 0.5) % 1);
            const rxPos = 8 + frac * (len * 0.72);
            const rRad = 3 + frac * 11 * lenScale;
            ctx.strokeStyle = `rgba(224, 242, 254, ${(1 - frac) * 0.65})`;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(rxPos, 0, rRad, -0.55, 0.55);
            ctx.stroke();
          }

          // 6. Bright nozzle mouth spark
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(1, 0, 3.2, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();
        };
        if (opts.jets.sep) {
          // 3× +30° UP separation jets (2 side corners + central 3rd triangle vertex)
          drawPlume(-39, -88, -0.87, -0.5, '56, 189, 248', 1.05);
          drawPlume(39, -88, 0.87, -0.5, '56, 189, 248', 1.05);
          drawPlume(0, -93, 0, -1, '125, 211, 252', 0.82);
        }
        if (opts.jets.cw) {
          drawPlume(39, -88, 0.87, -0.5, '56, 189, 248', 1.05);
          drawPlume(-39, -78, -0.87, 0.5, '251, 191, 36', 1.05);
        }
        if (opts.jets.ccw) {
          drawPlume(-39, -88, -0.87, -0.5, '56, 189, 248', 1.05);
          drawPlume(39, -78, 0.87, 0.5, '251, 191, 36', 1.05);
        }
      }

      ctx.restore();
    };

    // Helper: draw DGB Parachute Canopy (skirt centered at (x, y), shroud lines converge to (x, y + shroudLenPx))
    const drawCanopy = (
      x: number,
      y: number,
      r: number,
      open: number,
      color = '#e2e8f0',
      shroudLenPx = r * 1.25
    ) => {
      if (open <= 0.02) return;
      ctx.save();
      ctx.translate(x, y);
      const w = r * open;
      const h = r * 0.65 * open;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.78)';
      ctx.lineWidth = r > 60 ? 1.4 : 1.1;
      for (const frac of [-0.9, -0.45, 0, 0.45, 0.9]) {
        ctx.beginPath();
        ctx.moveTo(0, shroudLenPx);
        ctx.lineTo(w * frac, 0);
        ctx.stroke();
      }
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-w, 0);
      ctx.quadraticCurveTo(0, -h * 1.6, w, 0);
      ctx.quadraticCurveTo(0, h * 0.25, -w, 0);
      ctx.fill();
      // Disk-Gap-Band accent stripe
      ctx.strokeStyle = '#ea580c';
      ctx.lineWidth = r > 60 ? 3.5 : 2.2;
      ctx.beginPath();
      ctx.moveTo(-w * 0.78, -h * 0.35);
      ctx.quadraticCurveTo(0, -h * 1.05, w * 0.78, -h * 0.35);
      ctx.stroke();
      ctx.restore();
    };

    // =========================================================================
    // PHASE 01-03: ORBITAL RIDESHARE, ORIENTATION & RETROGRADE DEORBIT
    // =========================================================================
    if (phaseId === 'rideshare' || phaseId === 'orient' || phaseId === 'deorbit') {
      // Mars globe on bottom-left
      const marsX = 240;
      const marsY = 580;
      const marsR = 360;

      // Atmosphere halo
      const halo = ctx.createRadialGradient(marsX, marsY, marsR * 0.96, marsX, marsY, marsR + 38);
      halo.addColorStop(0, 'rgba(251, 146, 60, 0.32)');
      halo.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(marsX, marsY, marsR + 38, 0, Math.PI * 2);
      ctx.fill();

      // Mars surface
      const mGrad = ctx.createRadialGradient(marsX - 80, marsY - 120, 40, marsX, marsY, marsR);
      mGrad.addColorStop(0, '#d97742');
      mGrad.addColorStop(0.65, '#9a4424');
      mGrad.addColorStop(1, '#451a0e');
      ctx.fillStyle = mGrad;
      ctx.beginPath();
      ctx.arc(marsX, marsY, marsR, 0, Math.PI * 2);
      ctx.fill();

      // Circular orbit arc + de-orbit ellipse
      const orbitR = marsR + 95;
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.38)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(marsX, marsY, orbitR, -Math.PI * 0.75, Math.PI * 0.05);
      ctx.stroke();

      // Entry interface arc (125 km)
      const eiR = marsR + 32;
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
      ctx.beginPath();
      ctx.arc(marsX, marsY, eiR, -Math.PI * 0.55, Math.PI * 0.05);
      ctx.stroke();
      ctx.setLineDash([]);

      // Exact circular parking orbit & C1-continuous de-orbit transfer geometry
      const orbitPt = (theta: number) => ({
        x: marsX + orbitR * Math.cos(theta),
        y: marsY + orbitR * Math.sin(theta),
        velAngle: theta + Math.PI / 2, // forward clockwise orbital velocity tangent angle
      });

      const thetaBurnStart = -1.06; // (~ -60.7 deg) where Phase 02 finishes & Phase 03 retro burn begins
      const burnStartPt = orbitPt(thetaBurnStart);
      const tP0 = { x: burnStartPt.x, y: burnStartPt.y };
      // Control point along exact orbital tangent at thetaBurnStart for C1 continuity
      const tP1 = {
        x: tP0.x + 135 * Math.cos(burnStartPt.velAngle),
        y: tP0.y + 135 * Math.sin(burnStartPt.velAngle),
      };
      // Endpoint directly on 125 km Entry Interface arc (eiR = marsR + 32)
      const thetaEi = -0.35;
      const tP2 = {
        x: marsX + eiR * Math.cos(thetaEi),
        y: marsY + eiR * Math.sin(thetaEi),
      };

      const transferPt = (u: number) => {
        const a = 1 - u;
        const x = a * a * tP0.x + 2 * a * u * tP1.x + u * u * tP2.x;
        const y = a * a * tP0.y + 2 * a * u * tP1.y + u * u * tP2.y;
        const dx = 2 * a * (tP1.x - tP0.x) + 2 * u * (tP2.x - tP1.x);
        const dy = 2 * a * (tP1.y - tP0.y) + 2 * u * (tP2.y - tP1.y);
        return { x, y, velAngle: Math.atan2(dy, dx) };
      };

      // Transfer trajectory curve (tangent-continuous from circular orbit to 125 km EI)
      ctx.strokeStyle = phaseId === 'deorbit' ? '#fbbf24' : 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tP0.x, tP0.y);
      ctx.quadraticCurveTo(tP1.x, tP1.y, tP2.x, tP2.y);
      ctx.stroke();

      // Helper: draw Host Launch Vehicle Stage 2 (outer payload fairing already jettisoned)
      const drawHostSecondStage = (
        sx: number,
        sy: number,
        scale: number,
        rotRad: number,
        clampOpen: number,
        alpha = 1
      ) => {
        ctx.save();
        ctx.globalAlpha = clamp(alpha, 0, 1);
        ctx.translate(sx, sy);
        ctx.rotate(rotRad);
        ctx.scale(scale, scale);

        // 1. Aft vacuum bell nozzle (extending left, -X)
        const nozGrad = ctx.createLinearGradient(-152, -26, -152, 26);
        nozGrad.addColorStop(0, '#1e293b');
        nozGrad.addColorStop(0.35, '#475569');
        nozGrad.addColorStop(0.65, '#334155');
        nozGrad.addColorStop(1, '#0f172a');
        ctx.fillStyle = nozGrad;
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-102, -10);
        ctx.quadraticCurveTo(-124, -18, -148, -26);
        ctx.lineTo(-148, 26);
        ctx.quadraticCurveTo(-124, 18, -102, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Radiative cooling bands on Aeon Vac bell
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = 1;
        for (const bx of [-114, -126, -138]) {
          const halfH = 11 + ((-102 - bx) / 46) * 14;
          ctx.beginPath();
          ctx.moveTo(bx, -halfH);
          ctx.lineTo(bx, halfH);
          ctx.stroke();
        }

        // Aft thrust structure & gimbal struts
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 1.2;
        ctx.fillRect(-102, -18, 12, 36);
        ctx.strokeRect(-102, -18, 12, 36);
        ctx.strokeStyle = '#94a3b8';
        ctx.beginPath();
        ctx.moveTo(-90, -24);
        ctx.lineTo(-102, -12);
        ctx.moveTo(-90, 24);
        ctx.lineTo(-102, 12);
        ctx.stroke();

        // 2. Main 3D-Printed Metallic Alloy Cryogenic Methalox Tank Body (LOX + CH4)
        const tankGrad = ctx.createLinearGradient(0, -31, 0, 31);
        tankGrad.addColorStop(0, '#334155');
        tankGrad.addColorStop(0.24, '#94a3b8');
        tankGrad.addColorStop(0.45, '#e2e8f0');
        tankGrad.addColorStop(0.72, '#64748b');
        tankGrad.addColorStop(1, '#1e293b');
        ctx.fillStyle = tankGrad;
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(-90, -30, 134, 60, 4);
        ctx.fill();
        ctx.stroke();

        // Subtle circumferential 3D-printed additive-layer ring ribs
        ctx.strokeStyle = 'rgba(30, 41, 59, 0.32)';
        ctx.lineWidth = 0.9;
        for (let rx = -76; rx <= 32; rx += 18) {
          ctx.beginPath();
          ctx.moveTo(rx, -29);
          ctx.lineTo(rx, 29);
          ctx.stroke();
        }

        // Common bulkhead seam & dark graphite branding band
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-26, -30, 14, 60);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.78)';
        ctx.fillRect(-26, -30, 2.5, 60);

        // Dorsal avionics/propellant raceway tunnel
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-88, -32, 130, 4.5);

        // Stencil markings on Stage 2 tank
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 9.5px "IBM Plex Mono", monospace';
        ctx.fillText('HOST STAGE 2', -82, 3);
        ctx.fillStyle = '#334155';
        ctx.font = '8px "IBM Plex Mono", monospace';
        ctx.fillText('LOX / CH₄', -6, 4);

        // 3. Exposed Forward Bulkhead Dome & Fairing-Separation Collar (NO OUTER FAIRING)
        ctx.fillStyle = '#475569';
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(44, -29);
        ctx.quadraticCurveTo(58, -26, 58, 0);
        ctx.quadraticCurveTo(58, 26, 44, 29);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Exposed fairing separation flange ring + open jettisoned-fairing latch lugs
        ctx.fillStyle = '#334155';
        ctx.fillRect(42, -32, 5, 64);
        ctx.fillStyle = '#f59e0b';
        for (const ly of [-33, -18, 18, 30]) {
          ctx.fillRect(45, ly, 4, 3);
        }

        // 4. Open Exposed Conical Payload Adapter Fitting (PAF) supporting FREYA directly in vacuum
        const pafGrad = ctx.createLinearGradient(56, -24, 56, 24);
        pafGrad.addColorStop(0, '#1e293b');
        pafGrad.addColorStop(0.5, '#64748b');
        pafGrad.addColorStop(1, '#0f172a');
        ctx.fillStyle = pafGrad;
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(54, -25);
        ctx.lineTo(84, -19);
        ctx.lineTo(84, 19);
        ctx.lineTo(54, 25);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Structural PAF rib gussets
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(55, -12);
        ctx.lineTo(83, -9);
        ctx.moveTo(55, 12);
        ctx.lineTo(83, 9);
        ctx.stroke();

        // 5. Motorized Clamp-Band Separation Ring at PAF forward face (x = 84..88)
        const clampOffset = clampOpen * 7;
        ctx.fillStyle = clampOpen > 0.05 ? '#fbbf24' : '#eab308';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1;
        // Upper clamp half
        ctx.fillRect(83, -21 - clampOffset, 5, 19);
        ctx.strokeRect(83, -21 - clampOffset, 5, 19);
        // Lower clamp half
        ctx.fillRect(83, 2 + clampOffset, 5, 19);
        ctx.strokeRect(83, 2 + clampOffset, 5, 19);

        // Brief mechanical release flash as clamp-band opens
        if (clampOpen > 0.05 && clampOpen < 0.92) {
          const sparkA = Math.sin(clampOpen * Math.PI);
          ctx.fillStyle = `rgba(254, 240, 138, ${0.75 * sparkA})`;
          ctx.beginPath();
          ctx.arc(86, -21 - clampOffset, 4.5, 0, Math.PI * 2);
          ctx.arc(86, 21 + clampOffset, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Crisp callout labels on Host Second Stage
        if (alpha > 0.55) {
          ctx.fillStyle = '#94a3b8';
          ctx.font = '9.5px "IBM Plex Mono", monospace';
          ctx.fillText('VACUUM ENGINE', -154, 42);
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '600 10px "IBM Plex Mono", monospace';
          ctx.fillText('HOST SECOND STAGE', -86, -40);
          ctx.fillStyle = '#fbbf24';
          ctx.font = '9px "IBM Plex Mono", monospace';
          ctx.fillText('FAIRING JETTISONED (NO OUTER SHROUD)', -86, 44);
          ctx.fillStyle = '#7dd3fc';
          ctx.fillText('EXPOSED PAF', 48, -32);
        }

        ctx.restore();
      };

      // Spacecraft position and orientation (center axis collinear with orbital / transfer trajectory)
      let capX = burnStartPt.x;
      let capY = burnStartPt.y;
      let capRot = 0; // local +Y is heat shield; -Y is reentry module nozzle
      let withModule = true;
      let retroFlame = false;
      let showAxisGuide = false;
      let axisVelAngle = 0;
      const jets = { sep: false, cw: false, ccw: false };

      let thrusterCallout: { text: string; color: string } | null = null;
      const thetaSepEnd = -1.16; // Where Phase 01 finishes and Phase 02 begins right on circular orbit

      if (phaseId === 'rideshare') {
        const stageScale = 0.86;
        const capScale = 0.68;
        // Exact flush mating offset from stage origin to FREYA center along orbital tangent:
        // PAF face at x=+86*stageScale + REM aft truss at local y=-102*capScale
        const matedOffset = 86 * stageScale + 102 * capScale;
        const matedArcTheta = matedOffset / orbitR;

        const thetaCapMated = -1.33;
        let thetaCap = thetaCapMated;
        let thetaStage = thetaCapMated - matedArcTheta;
        let clampOpen = 0;
        let sepPx = 0;
        let sepMeters = 0;

        if (p < 0.24) {
          // Mated directly to Host Second Stage on the circular parking orbit
          clampOpen = 0;
          sepPx = 0;
          thrusterCallout = {
            text: '● MATED TO HOST SECOND STAGE · OUTER FAIRING ALREADY JETTISONED',
            color: '#e2e8f0',
          };
        } else if (p < 0.34) {
          // Motorized PAF clamp-band unlatch
          clampOpen = clamp((p - 0.24) / 0.10, 0, 1);
          sepPx = clampOpen * 5;
          sepMeters = clampOpen * 0.2;
          thetaCap = thetaCapMated + sepPx / orbitR;
          thrusterCallout = {
            text: '● PAF CLAMP-BAND UNLATCHED · ARMING N₂ COLD-GAS SEPARATION JETS',
            color: '#fbbf24',
          };
        } else if (p < 0.90) {
          // Cold-gas N2 jets firing and smoothly translating FREYA forward along the orbital path
          clampOpen = 1;
          const jetT = clamp((p - 0.34) / 0.56, 0, 1);
          const accelFrac = 0.65 * jetT * jetT + 0.35 * jetT;
          thetaCap = thetaCapMated + 5 / orbitR + accelFrac * (thetaSepEnd - 0.02 - (thetaCapMated + 5 / orbitR));
          thetaStage = thetaCapMated - matedArcTheta - accelFrac * 0.15;
          sepPx = (thetaCap - thetaStage - matedArcTheta) * orbitR;
          sepMeters = accelFrac * state.flight.separationClearanceM;
          jets.sep = true;
          thrusterCallout = {
            text: `● N₂ COLD JETS FIRING: SEPARATING FROM SECOND STAGE (${sepMeters.toFixed(1)} / ${state.flight.separationClearanceM} m)`,
            color: '#38bdf8',
          };
        } else {
          // Safe clearance achieved on parking orbit; cold jets off, ready for retro attitude slew
          clampOpen = 1;
          const coastT = clamp((p - 0.90) / 0.10, 0, 1);
          thetaCap = thetaSepEnd - 0.02 + coastT * 0.02;
          thetaStage = thetaCapMated - matedArcTheta - 0.15 - coastT * 0.06;
          sepPx = (thetaCap - thetaStage - matedArcTheta) * orbitR;
          sepMeters = state.flight.separationClearanceM + coastT * 2.5;
          thrusterCallout = {
            text: `● CLEAR OF HOST SECOND STAGE (${sepMeters.toFixed(1)} m) · READY FOR RETRO ORIENTATION`,
            color: '#34d399',
          };
        }

        const stPos = orbitPt(thetaStage);
        if (sepPx <= 5) {
          // Physically locked flush to the PAF along the stage tangent
          const cosR = Math.cos(stPos.velAngle);
          const sinR = Math.sin(stPos.velAngle);
          capX = stPos.x + (matedOffset + sepPx) * cosR;
          capY = stPos.y + (matedOffset + sepPx) * sinR;
          capRot = stPos.velAngle - Math.PI / 2;
        } else {
          const capPos = orbitPt(thetaCap);
          capX = capPos.x;
          capY = capPos.y;
          // Heat shield (+Y) aligned forward along orbital tangent; REM + jets face back toward host stage
          capRot = capPos.velAngle - Math.PI / 2;
        }

        // Draw Host Second Stage tangent to the circular parking orbit (no outer fairing)
        drawHostSecondStage(stPos.x, stPos.y, stageScale, stPos.velAngle, clampOpen, 1);

        // Live separation distance indicator between PAF ring and FREYA REM aft interface
        if (sepPx > 8) {
          const pafX = stPos.x + 86 * stageScale * Math.cos(stPos.velAngle);
          const pafY = stPos.y + 86 * stageScale * Math.sin(stPos.velAngle);
          const remAftX = capX - 102 * capScale * Math.cos(capRot + Math.PI / 2);
          const remAftY = capY - 102 * capScale * Math.sin(capRot + Math.PI / 2);
          ctx.save();
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
          ctx.lineWidth = 1.2;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(pafX, pafY + 34);
          ctx.lineTo(remAftX, remAftY + 34);
          ctx.stroke();
          ctx.setLineDash([]);
          const midX = (pafX + remAftX) / 2;
          const midY = (pafY + remAftY) / 2 + 49;
          ctx.fillStyle = '#7dd3fc';
          ctx.font = '600 10px "IBM Plex Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`SEP ${sepMeters.toFixed(1)} m`, midX, midY);
          ctx.restore();
        }
      } else if (phaseId === 'orient') {
        // Distant receding Host Second Stage fading smoothly off the left along the orbit
        if (p < 0.65) {
          const fade = 1 - p / 0.65;
          const recTheta = -1.85 - p * 0.25;
          const recPos = orbitPt(recTheta);
          drawHostSecondStage(recPos.x, recPos.y, 0.82, recPos.velAngle, 1, fade * 0.82);
        }
        // FREYA rides directly along the circular parking orbit from thetaSepEnd to thetaBurnStart
        const theta = thetaSepEnd + p * (thetaBurnStart - thetaSepEnd);
        const pos = orbitPt(theta);
        capX = pos.x;
        capY = pos.y;
        axisVelAngle = pos.velAngle;

        // Smooth cold-gas RCS slew from heat-shield-forward (velAngle - PI/2) to exact
        // retrograde alignment (velAngle + PI/2): center axis ON orbital path, engine pointed AGAINST forward velocity!
        const rawSlew = clamp(p / 0.85, 0, 1);
        const slew = rawSlew * rawSlew * (3 - 2 * rawSlew); // smoothstep settle onto orbital tangent
        capRot = (pos.velAngle - Math.PI / 2) + slew * Math.PI;
        jets.cw = rawSlew > 0.02 && rawSlew < 0.96;
        showAxisGuide = rawSlew >= 0.78;

        if (jets.cw) {
          thrusterCallout = {
            text: '● N₂ COLD-GAS RCS: SLEWING ENGINE AGAINST FORWARD ORBITAL TRAJECTORY',
            color: '#38bdf8',
          };
        } else if (rawSlew >= 0.96) {
          thrusterCallout = {
            text: '● CENTER AXIS ALIGNED WITH ORBITAL PATH · RETRO ENGINE LOCKED AGAINST VELOCITY',
            color: '#34d399',
          };
        }
      } else {
        // Deorbit: 0..0.48 retro burn along transfer ellipse; 0.48..0.78 180-deg heat-shield slew; 0.78..1.0 REM jettison
        if (p < 0.48) {
          const bp = p / 0.48;
          const pos = transferPt(bp * 0.38);
          capX = pos.x;
          capY = pos.y;
          // Engine nozzle (-Y) points straight along +velAngle (exhaust forward, thrust retrograde)
          capRot = pos.velAngle + Math.PI / 2;
          axisVelAngle = pos.velAngle;
          showAxisGuide = true;
          retroFlame = true;
          thrusterCallout = { text: '● MAIN RETRO ENGINE: FULL THRUST BURN ALONG ORBITAL TANGENT', color: '#fb923c' };
        } else if (p < 0.78) {
          const sp = (p - 0.48) / 0.3;
          const pos = transferPt(0.38 + sp * 0.34);
          capX = pos.x;
          capY = pos.y;
          const slew = sp * sp * (3 - 2 * sp);
          // Slew 180 deg so heat shield (+Y) faces directly into entry velocity (+velAngle)
          capRot = (pos.velAngle + Math.PI / 2) - slew * Math.PI;
          jets.ccw = sp > 0.02 && sp < 0.96;
          thrusterCallout = { text: '● N₂ COLD-GAS RCS: 180° HEAT-SHIELD ENTRY SLEW', color: '#fbbf24' };
        } else {
          const jp = (p - 0.78) / 0.22;
          const pos = transferPt(0.72 + jp * 0.28);
          capX = pos.x;
          capY = pos.y;
          // Heat shield (+Y) locked directly along entry trajectory tangent
          capRot = pos.velAngle - Math.PI / 2;
          withModule = false;
          // Draw jettisoned 3-square space-frame reentry module drifting aft along trajectory
          const driftAngle = pos.velAngle + Math.PI;
          ctx.save();
          ctx.translate(
            capX + Math.cos(driftAngle) * (62 + jp * 64),
            capY + Math.sin(driftAngle) * (62 + jp * 64)
          );
          ctx.rotate(capRot - jp * 0.85);
          // Internal motor & COPVs
          ctx.fillStyle = 'rgba(220, 38, 38, 0.65)';
          ctx.fillRect(-5, -14, 10, 26);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(-15, -10, 5, 18);
          ctx.fillRect(10, -10, 5, 18);
          // 3 Square Space-Frame Truss Bays
          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = 1.3;
          for (let b = 0; b < 3; b++) {
            const bx = -19.5 + b * 13;
            ctx.strokeRect(bx, -14, 13, 28);
            ctx.beginPath();
            ctx.moveTo(bx, -14);
            ctx.lineTo(bx + 13, 14);
            ctx.moveTo(bx + 13, -14);
            ctx.lineTo(bx, 14);
            ctx.stroke();
          }
          ctx.fillStyle = '#eab308';
          ctx.fillRect(-20, 14, 40, 3);
          ctx.fillStyle = '#f8fafc';
          ctx.font = '10px "IBM Plex Mono", monospace';
          ctx.fillText('REM TRI-TRUSS JETTISON', -56, -22);
          ctx.restore();
        }
      }

      // Subtle center-axis / orbital-tangent alignment reticle when locked for retrograde burn
      if (showAxisGuide) {
        const axCos = Math.cos(axisVelAngle);
        const axSin = Math.sin(axisVelAngle);
        ctx.save();
        ctx.strokeStyle = retroFlame ? 'rgba(251, 146, 60, 0.55)' : 'rgba(52, 211, 153, 0.65)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(capX - axCos * 78, capY - axSin * 78);
        ctx.lineTo(capX + axCos * 128, capY + axSin * 128);
        ctx.stroke();
        ctx.setLineDash([]);
        // Forward orbital velocity arrow head
        const tipX = capX + axCos * 132;
        const tipY = capY + axSin * 132;
        ctx.fillStyle = retroFlame ? '#fb923c' : '#34d399';
        ctx.beginPath();
        ctx.moveTo(tipX, tipY);
        ctx.lineTo(tipX - axCos * 9 + axSin * 4.5, tipY - axSin * 9 - axCos * 4.5);
        ctx.lineTo(tipX - axCos * 9 - axSin * 4.5, tipY - axSin * 9 + axCos * 4.5);
        ctx.closePath();
        ctx.fill();
        ctx.font = '600 9.5px "IBM Plex Mono", monospace';
        ctx.fillText('V_ORB', tipX + 6, tipY + 3);
        ctx.restore();
      }

      drawCapsule(capX, capY, 0.68, capRot, {
        withModule,
        coverPresent: true,
        heatIntensity: 0,
        retroFlame,
        jets,
      });

      // Labels
      ctx.fillStyle = '#94a3b8';
      ctx.font = '12px "IBM Plex Mono", monospace';
      ctx.fillText(`ORBIT: ${state.mission.orbitKm} km → PERIAPSIS: ${sim.burn.periapsisKm.toFixed(1)} km`, 24, 34);
      ctx.fillText(`Δv DELIVERED: ${sim.deliveredDv.toFixed(1)} m/s (DEMAND: ${sim.dvWithReserveRequired.toFixed(1)} m/s)`, 24, 54);
      if (thrusterCallout) {
        ctx.fillStyle = thrusterCallout.color;
        ctx.font = 'bold 12px "IBM Plex Mono", monospace';
        ctx.fillText(thrusterCallout.text, 24, 76);
      }
      ctx.fillStyle = '#94a3b8';
      ctx.font = '12px "IBM Plex Mono", monospace';
      ctx.fillText('125 km ENTRY INTERFACE', tP2.x + 14, tP2.y + 6);
    }

    // =========================================================================
    // PHASE 04: PASSIVE HYPERSONIC ENTRY & ABLATIVE HEATING
    // =========================================================================
    else if (phaseId === 'entry') {
      // Mars atmospheric curvature & stratified glow
      const atmGrad = ctx.createLinearGradient(0, 120, 0, height);
      atmGrad.addColorStop(0, 'rgba(15, 23, 42, 0)');
      atmGrad.addColorStop(0.55, 'rgba(194, 65, 12, 0.16)');
      atmGrad.addColorStop(0.88, 'rgba(154, 52, 18, 0.55)');
      atmGrad.addColorStop(1, '#451a0e');
      ctx.fillStyle = atmGrad;
      ctx.fillRect(0, 0, width, height);

      // Curved Martian limb at bottom-right
      ctx.fillStyle = '#7c2d12';
      ctx.beginPath();
      ctx.moveTo(0, 480);
      ctx.quadraticCurveTo(480, 415, width, 495);
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();

      // Continuous quadratic path M(130, 85) Q(580, 110) (720, 415)
      ctx.setLineDash([5, 6]);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(130, 85);
      ctx.quadraticCurveTo(580, 110, 720, 415);
      ctx.stroke();
      ctx.setLineDash([]);

      // Position & tangent angle along quadratic curve
      const u = p;
      const a = 1 - u;
      const cx = a * a * 130 + 2 * a * u * 580 + u * u * 720;
      const cy = a * a * 85 + 2 * a * u * 110 + u * u * 415;
      const dx = 2 * a * (580 - 130) + 2 * u * (720 - 580);
      const dy = 2 * a * (110 - 85) + 2 * u * (415 - 110);
      // Local +Y is heat shield; we want +Y aligned along (dx, dy), so angle = atan2(dy, dx) - PI/2
      const tangentAngle = Math.atan2(dy, dx) - Math.PI / 2;

      const peakQ = Math.max(1e4, sim.entry?.peakQTotal ?? 1e6);
      const heatIntensity = clamp((frame.heatFluxWm2 ?? 0) / peakQ, 0, 1);

      drawCapsule(cx, cy, 0.82, tangentAngle, {
        withModule: false,
        coverPresent: true,
        heatIntensity,
        retroFlame: false,
        jets: { sep: false, cw: false, ccw: false },
      });

      // Aerothermal overlay telemetry bar
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(24, 24, 340, 112, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#38bdf8';
      ctx.font = '600 11px "IBM Plex Mono", monospace';
      ctx.fillText('PASSIVE 70° SPHERE-CONE AEROTHERMAL', 38, 46);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '12px "IBM Plex Mono", monospace';
      ctx.fillText(`ALT: ${((frame.altM ?? 0) / 1000).toFixed(2)} km   MACH: ${(frame.mach ?? 0).toFixed(1)}`, 38, 68);
      ctx.fillText(`LOAD: ${(frame.loadG ?? 0).toFixed(2)} g₀   q: ${((frame.qPa ?? 0) / 1000).toFixed(2)} kPa`, 38, 88);
      ctx.fillStyle = heatIntensity > 0.5 ? '#fb923c' : '#cbd5e1';
      ctx.fillText(
        `STAG TEMP: ${(frame.centerTempC ?? 0).toFixed(0)} °C   TPS LEFT: ${(frame.remainingTpsMm ?? 0).toFixed(1)} mm`,
        38,
        108
      );
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(`FLOW: ${frame.capsuleStatus.replace('Atmospheric Entry (', '').replace(')', '')}`, 38, 126);
    }

    // =========================================================================
    // PHASE 05-06: EXTRACTION & SEQUENTIAL PROBE RELEASE
    // =========================================================================
    else if (phaseId === 'extraction' || phaseId === 'release') {
      // Stratified dust sky + Mars regolith horizon
      const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
      skyGrad.addColorStop(0, '#1e1b2e');
      skyGrad.addColorStop(0.7, '#7c3a25');
      skyGrad.addColorStop(1, '#9a4e32');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);

      // Ground strip
      ctx.fillStyle = '#5c2c1b';
      ctx.fillRect(0, 445, width, 75);
      ctx.strokeStyle = '#c27049';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 445);
      ctx.lineTo(width, 445);
      ctx.stroke();

      // True physical dimensions for unified scale across capsule, carrier, main chute, probes & drogues
      const capsuleDiamM = state.mission.diameterM; // 0.80 m (A) / 1.20 m (B)
      const carrierDiamM = (state.scad.carrierRadiusMm * 2) / 1000; // ~0.45 m (A) / 0.412 m (B)
      const carrierHeightM = sim.scadDerived.carrierHeightMm / 1000;
      const mortarHeightM = sim.scadDerived.mortarHeightMm / 1000;
      const mortarFlangeDiamM = sim.scadDerived.mortarFlangeOuterDiameterMm / 1000;
      const mainChuteDiamM = state.mission.pcmChuteM; // ~1.80-2.00 m (A) / 2.80 m (B)
      const probeLenM = (state.scad.probeLowerLengthMm + state.scad.probeUpperLengthMm) / 1000; // 0.30 m
      const probeChuteDiamM = state.mission.probeChuteM; // 0.85 m

      // Keep full canopy + shrouds + carrier inside 520px viewport while preserving exact physical ratios
      const pxPerM = clamp(185 / Math.max(1.5, mainChuteDiamM), 64, 108);
      const capsuleScale = (capsuleDiamM * pxPerM) / 160;
      const carrierW = carrierDiamM * pxPerM;
      const carrierH = carrierHeightM * pxPerM;
      const mortarW = carrierW;
      const mortarH = mortarHeightM * pxPerM;
      const mortarFlangeW = mortarFlangeDiamM * pxPerM;
      const mainCanopyR = (mainChuteDiamM * pxPerM) / 2;
      const mainShroudLen = mainCanopyR * 1.25;
      const probeLenPx = Math.max(18, probeLenM * pxPerM);
      const probeDrogueR = (probeChuteDiamM * pxPerM) / 2;
      const probeDrogueShroudLen = probeDrogueR * 1.2;

      const maxAlt = state.flight.extractionAltM || 13500;
      const altFrac = clamp(frame.carrierAltM / maxAlt, 0, 1);
      // Carrier sits around y = 210..248 so the huge ~200cm canopy fits cleanly overhead AND probes drop clear below
      const carrierY = clamp(210 + (1 - altFrac) * 44, 206, 260);
      const carrierX = 460 + state.flight.windMps * 0.4;
      const carrierTopY = carrierY - carrierH / 2;
      const carrierBottomY = carrierY + carrierH / 2;
      const mortarTopY = carrierTopY - mortarH;

      const MORTAR_FIRE_P = 0.14;
      const isPreMortar = phaseId === 'extraction' && p < MORTAR_FIRE_P;
      let extractionBanner: { text: string; color: string } | null = null;

      if (isPreMortar) {
        // Top cover remains firmly seated until exact instant chute mortar fires (p = 0.14)
        drawCapsule(carrierX, carrierY, capsuleScale, 0, {
          withModule: false,
          coverPresent: true,
          heatIntensity: 0,
          retroFlame: false,
          jets: { sep: false, cw: false, ccw: false },
        });
        extractionBanner = {
          text: '● EXTRACTION GATE ARMED — TOP COVER SEATED · CHUTE MORTAR READY',
          color: '#fbbf24',
        };
      } else {
        const fireT = phaseId === 'extraction' ? clamp((p - MORTAR_FIRE_P) / 0.18, 0, 1) : 1;
        const sep = phaseId === 'extraction' ? clamp((p - 0.20) / 0.68, 0, 1) : 1;
        const chuteOpen =
          phaseId === 'extraction'
            ? Math.max(frame.carrierChuteOpen, clamp((p - MORTAR_FIRE_P) / 0.28, 0, 1))
            : frame.carrierChuteOpen;

        if (phaseId === 'extraction') {
          // Falling aeroshell below (true-to-scale with capsuleScale; starts centered around carrier at p = 0.14 and drops away)
          ctx.save();
          ctx.translate(carrierX - sep * 52, carrierY + sep * 175);
          ctx.rotate(sep * 0.35);
          ctx.scale(capsuleScale, capsuleScale);
          // Open backshell frustum (local shoulder ±80, +31 to cover seam ±53, -53)
          ctx.fillStyle = '#64748b';
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 1.6 / capsuleScale;
          ctx.beginPath();
          ctx.moveTo(-80, 31);
          ctx.lineTo(-53, -53);
          ctx.lineTo(53, -53);
          ctx.lineTo(80, 31);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // 70-degree forebody heat shield
          ctx.fillStyle = '#92400e';
          ctx.strokeStyle = '#d97706';
          ctx.beginPath();
          ctx.moveTo(-80, 31);
          ctx.lineTo(-14, 55);
          ctx.quadraticCurveTo(0, 65, 14, 55);
          ctx.lineTo(80, 31);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Open top cavity rim (3D-CF mating ring)
          ctx.fillStyle = '#0f172a';
          ctx.strokeStyle = '#64748b';
          ctx.beginPath();
          ctx.ellipse(0, -53, 53, 8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Exposed dark 3D-CF isogrid avionics & heat-shield support deck backing TPS inside discarded aeroshell
          ctx.fillStyle = '#0f172a';
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1.3 / capsuleScale;
          ctx.beginPath();
          ctx.ellipse(0, 26, 68, 9, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          if (sep > 0.25) {
            ctx.fillStyle = '#cbd5e1';
            ctx.font = '11px "IBM Plex Mono", monospace';
            ctx.fillText(
              `AEROSHELL (Ø${(capsuleDiamM * 100).toFixed(0)} cm) + 3D-CF DECK`,
              carrierX - sep * 52 - 96,
              carrierY + sep * 175 + 68 * capsuleScale + 14
            );
          }

          // Simultaneous pyrotechnic/gas chute mortar fire flash & gas plume right at top cover seam
          const seamY = carrierY - 53 * capsuleScale;
          if (p >= MORTAR_FIRE_P && p <= 0.32) {
            const burstT = clamp((p - MORTAR_FIRE_P) / 0.18, 0, 1);
            const burstAlpha = Math.sin(burstT * Math.PI);
            ctx.save();
            const bloom = ctx.createRadialGradient(carrierX, seamY, 4, carrierX, seamY - 12, 42 + burstT * 38);
            bloom.addColorStop(0, `rgba(255, 251, 235, ${0.95 * burstAlpha})`);
            bloom.addColorStop(0.32, `rgba(251, 191, 36, ${0.82 * burstAlpha})`);
            bloom.addColorStop(0.68, `rgba(249, 115, 22, ${0.42 * burstAlpha})`);
            bloom.addColorStop(1, 'rgba(249, 115, 22, 0)');
            ctx.fillStyle = bloom;
            ctx.beginPath();
            ctx.arc(carrierX, seamY - 10, 42 + burstT * 38, 0, Math.PI * 2);
            ctx.fill();

            // Expanding mortar gas jets pushing canopy & top cover simultaneously upward
            ctx.strokeStyle = `rgba(254, 240, 138, ${0.85 * burstAlpha})`;
            ctx.lineWidth = 2.2;
            for (const ang of [-1.85, -1.57, -1.25, -0.95]) {
              const r0 = 6;
              const r1 = 22 + burstT * 42;
              ctx.beginPath();
              ctx.moveTo(carrierX + Math.cos(ang) * r0, seamY + Math.sin(ang) * r0);
              ctx.lineTo(carrierX + Math.cos(ang) * r1, seamY + Math.sin(ang) * r1);
              ctx.stroke();
            }
            ctx.restore();
          }

          // Top cover ejecting SIMULTANEOUSLY with mortar fire from capsule top seam
          ctx.save();
          const coverX = carrierX + fireT * 78 + sep * 95;
          const coverY = seamY - fireT * 52 - sep * 42;
          ctx.translate(coverX, coverY);
          ctx.rotate(-(fireT * 0.45 + sep * 0.65));
          ctx.scale(capsuleScale, capsuleScale);
          ctx.fillStyle = '#cbd5e1';
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 1.4 / capsuleScale;
          ctx.beginPath();
          ctx.moveTo(-53, 3.5);
          ctx.lineTo(-51, -3.5);
          ctx.lineTo(51, -3.5);
          ctx.lineTo(53, 3.5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          if (fireT > 0.25) {
            ctx.fillStyle = '#fde68a';
            ctx.font = '600 9.5px "IBM Plex Mono", monospace';
            ctx.fillText('TOP COVER EJECTING', coverX - 38, coverY - 14);
          }

          extractionBanner =
            p < 0.34
              ? {
                  text: '● SIMULTANEOUS CHUTE MORTAR FIRE & TOP COVER EJECTION · DGB CANOPY DEPLOYING',
                  color: '#fb923c',
                }
              : {
                  text: '● DGB CHUTE INFLATED · CARRIER + MORTAR EXTRACTED · AEROSHELL FALLING AWAY',
                  color: '#34d399',
                };
        }

        // True-Scale Carrier DGB Parachute (swivel anchors right at mortar top flange)
        const lineDeploy =
          phaseId === 'extraction' ? clamp((p - MORTAR_FIRE_P) / 0.14, 0.2, 1) : 1;
        const activeShroudLen = mainShroudLen * lineDeploy;
        const swivelY = mortarTopY - 2.5;
        const canopyY = swivelY - activeShroudLen;
        drawCanopy(carrierX, canopyY, mainCanopyR, chuteOpen, '#f1f5f9', activeShroudLen);

        // Carrier Body + Carrier-OD Integrated-Top Pancake Mortar at exact true physical scale
        ctx.save();
        ctx.translate(carrierX, carrierY);

        // Mortar barrel & integrated seating flange
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.roundRect(-mortarW / 2, -carrierH / 2 - mortarH, mortarW, mortarH + 1, 2);
        ctx.fill();
        ctx.stroke();

        // Top-side seating flange interfacing with 3D-CF Mating Ring
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.0;
        ctx.fillRect(-mortarFlangeW / 2, -carrierH / 2 - mortarH - 1.5, mortarFlangeW, 3);
        ctx.strokeRect(-mortarFlangeW / 2, -carrierH / 2 - mortarH - 1.5, mortarFlangeW, 3);

        // 3× Female REM Latch Fittings on top of mortar lid
        for (const lx of [-mortarW * 0.34, 0, mortarW * 0.34]) {
          ctx.fillStyle = '#0f172a';
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 0.9;
          ctx.fillRect(lx - 2.5, -carrierH / 2 - mortarH - 4.5, 5, 3);
          ctx.strokeRect(lx - 2.5, -carrierH / 2 - mortarH - 4.5, 5, 3);
        }

        // Main Probe Carrier cylinder
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(-carrierW / 2, -carrierH / 2, carrierW, carrierH, 4);
        ctx.fill();
        ctx.stroke();

        // Draw probe bays inside carrier (proportional bay pitch)
        const count = state.mission.count;
        const bayW = Math.max(3.2, Math.min(7, (carrierW * 0.72) / Math.max(2, count * 1.15)));
        const bayH = Math.max(12, carrierH * 0.68);
        const bayLocalX = (idx: number) =>
          count <= 1 ? 0 : -carrierW * 0.32 + (idx * carrierW * 0.64) / (count - 1);

        for (let i = 0; i < count; i++) {
          const bx = bayLocalX(i);
          const pr = frame.probes[i];
          if (!pr || pr.status === 'stowed') {
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(bx - bayW / 2, -bayH / 2 + 2, bayW, bayH);
          } else {
            ctx.strokeStyle = '#475569';
            ctx.lineWidth = 0.9;
            ctx.strokeRect(bx - bayW / 2, -bayH / 2 + 2, bayW, bayH);
          }
        }
        ctx.restore();

        // Draw released probes in Phase 06+:
        // Probes drop ONE AT A TIME in series straight out of their carrier bays,
        // accelerate nose-down into clear sky BELOW the carrier, and ONLY THEN deploy their drogue chutes!
        const delaySec = Math.max(0.4, state.flight.probeDelaySec);
        const inflateSec = Math.max(0.5, state.flight.inflateSec);
        const smooth = (u: number) => u * u * (3 - 2 * u);
        const clearDropPx = Math.max(60, probeLenPx * 0.55 + probeDrogueR * 1.05 + 14);
        const spreadStep = count <= 3 ? 118 : Math.min(92, 620 / Math.max(1, count - 1));

        frame.probes.forEach((pr, idx) => {
          if (pr.status === 'stowed') return;
          const dtRel = pr.dtSinceReleaseSec ?? 0;
          const bxLocal = bayLocalX(idx);
          const bayWorldX = carrierX + bxLocal;
          const targetSpreadX = (idx - (count - 1) / 2) * spreadStep + clamp(pr.xOffsetM * 0.15, -50, 50);

          // Stay vertically aligned under carrier bay during freefall drop; fan laterally after drogue deploys below carrier
          const lateralBlend = smooth(clamp((dtRel - delaySec * 0.85) / inflateSec, 0, 1));
          const px = bayWorldX + (targetSpreadX - bxLocal) * lateralBlend;

          let py: number;
          if (pr.status === 'landed') {
            py = 445;
          } else if (dtRel <= delaySec) {
            const dropFrac = clamp(dtRel / delaySec, 0, 1);
            const dropOffset = probeLenPx * 0.4 + Math.pow(dropFrac, 1.35) * (clearDropPx - probeLenPx * 0.4);
            py = carrierBottomY + dropOffset;
          } else {
            const altDropPx = Math.max(0, (frame.carrierAltM - pr.altM) * 0.18);
            const timeDropPx = (dtRel - delaySec) * 8.5;
            py = clamp(
              carrierBottomY + clearDropPx + Math.max(altDropPx, timeDropPx),
              carrierBottomY + clearDropPx,
              432
            );
          }

          // The two lines are visual cues within the existing clearance/inflation animation.
          // Breakaway timing and wire stiffness are not propagated as flight physics.
          const probeTopY = py - probeLenPx / 2;
          const pullCue = smooth(clamp((dtRel - delaySec) / Math.max(.15, inflateSec * .28), 0, 1));
          const antennaRootX = px - probeLenPx * .115;
          const liftPx = probeLenPx * .36 * pullCue;
          const antennaTipX = antennaRootX + probeLenPx * .20 * (1 - pullCue);
          if (dtRel >= delaySec && pr.status !== 'landed' && pr.chuteOpen < .24) {
            ctx.save();
            ctx.setLineDash([3, 3]);
            for (const [dx, tx, ty, shade] of [
              [-2.3, antennaTipX, probeTopY - liftPx, '#efb879'],
              [ 2.3, px + 2.5, probeTopY - probeDrogueShroudLen * clamp(pr.chuteOpen * 1.4, .14, .44), '#8ddcd7'],
            ] as const) {
              ctx.strokeStyle = shade;
              ctx.lineWidth = .9;
              ctx.beginPath();
              ctx.moveTo(bayWorldX + dx, carrierY - carrierH * .40);
              ctx.lineTo(tx, ty);
              ctx.stroke();
            }
            ctx.restore();
          }
          if (pullCue > 0 && pr.status !== 'landed') {
            ctx.save();
            ctx.strokeStyle = '#d9e5ea';
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.moveTo(antennaRootX, probeTopY);
            ctx.lineTo(antennaTipX, probeTopY - liftPx);
            ctx.stroke();
            ctx.restore();
          }
          if (pr.chuteOpen > 0.02) {
            // Drogue canopy deploys ONLY AFTER probe has dropped clear below carrier
            const lineStretch = clamp(pr.chuteOpen * 1.4, 0.42, 1);
            const activeDrogueShroud = probeDrogueShroudLen * lineStretch;
            const probeTopY = py - probeLenPx * 0.5;
            drawCanopy(
              px,
              probeTopY - activeDrogueShroud,
              probeDrogueR,
              pr.chuteOpen,
              '#bae6fd',
              activeDrogueShroud
            );
          }

          const dimensionsMm = state.scad.probeLowerLengthMm + state.scad.probeUpperLengthMm;
          drawProbeExterior(ctx, state.scad, {
            centerX: px, tipY: py + probeLenPx / 2, scale: probeLenPx / dimensionsMm,
            selected: pr.id === selectedProbeId,
          });
          ctx.save();
          ctx.fillStyle = pr.chuteOpen <= 0.02 ? '#fde68a' : '#f8fafc';
          ctx.font = '600 10.5px "IBM Plex Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`P${pr.id}`, px, py + probeLenPx / 2 + 12);
          ctx.restore();
        });

        if (phaseId === 'release') {
          const freefalling = frame.probes.filter((pr) => pr.status === 'descending' && pr.chuteOpen <= 0.02);
          const deployed = frame.probes.filter((pr) => pr.status !== 'stowed' && pr.chuteOpen > 0.02);
          const releasedCount = frame.probes.filter((pr) => pr.status !== 'stowed').length;
          if (freefalling.length > 0) {
            const activeFree = freefalling[freefalling.length - 1];
            extractionBanner = {
              text: `● SERIAL DROP ${releasedCount}/${count}: P${activeFree.id} DROPPING BELOW CARRIER (DROGUE HOLDS UNTIL CLEAR)`,
              color: '#fbbf24',
            };
          } else if (releasedCount === 0) {
            extractionBanner = {
              text: `● RELEASE GATE (${(state.flight.releaseAltM / 1000).toFixed(1)} km) · PREPARING SERIAL PROBE RELEASE (${state.flight.releaseCadenceSec} s CADENCE)`,
              color: '#38bdf8',
            };
          } else if (deployed.length < count) {
            extractionBanner = {
              text: `● SERIAL DROP ${deployed.length}/${count} DROGUE OPEN BELOW CARRIER · NEXT BAY ARMED`,
              color: '#38bdf8',
            };
          } else {
            extractionBanner = {
              text: `● ALL ${count}/${count} PROBES DROPPED IN SERIES · DROGUES DEPLOYED BELOW CARRIER`,
              color: '#34d399',
            };
          }
        }
      }

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '12px "IBM Plex Mono", monospace';
      ctx.fillText(`CARRIER ALT: ${(frame.carrierAltM / 1000).toFixed(2)} km  |  V: ${frame.carrierSpeedMps.toFixed(1)} m/s`, 24, 34);
      ctx.fillText(
        `EXTRACTION MACH: ${(sim.entry?.extractionMach ?? 0).toFixed(2)}  |  q: ${(sim.entry?.extractionQPa ?? 0).toFixed(0)} Pa`,
        24,
        54
      );
      ctx.fillStyle = '#38bdf8';
      ctx.font = '10.5px "IBM Plex Mono", monospace';
      ctx.fillText(
        `SCALE: CAPSULE Ø${(capsuleDiamM * 100).toFixed(0)} cm · CARRIER Ø${(carrierDiamM * 100).toFixed(0)} cm · MAIN CHUTE Ø${(mainChuteDiamM * 100).toFixed(0)} cm · PROBE DROGUE Ø${(probeChuteDiamM * 100).toFixed(0)} cm`,
        24,
        72
      );
      if (extractionBanner) {
        ctx.fillStyle = extractionBanner.color;
        ctx.font = 'bold 11px "IBM Plex Mono", monospace';
        ctx.fillText(extractionBanner.text, 24, 92);
      }
    }

    // =========================================================================
    // PHASE 07: TERMINAL IMPACT & SUBSURFACE PENETRATION CUTAWAY
    // =========================================================================
    else if (phaseId === 'delivery') {
      // Split stage: Left = Descent Field, Right = High-Detail Subsurface Penetration Cutaway
      const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
      skyGrad.addColorStop(0, '#1e1b2e');
      skyGrad.addColorStop(0.65, '#8c442c');
      skyGrad.addColorStop(1, '#5c2c1b');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, 520, height);

      // Left surface
      ctx.fillStyle = '#4a2114';
      ctx.fillRect(0, 415, 520, 105);
      ctx.strokeStyle = '#d97742';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 415);
      ctx.lineTo(520, 415);
      ctx.stroke();

      // Preserve the physical touchdown gate. Before contact only the descent
      // illustration moves; the adjacent soil section never shows a buried probe.
      const count = state.mission.count;
      const surfaceY = 415;
      const p7Scale = 52;
      const probeScale = p7Scale / 1000;
      const probeLenPx = (state.scad.probeLowerLengthMm + state.scad.probeUpperLengthMm) * probeScale;
      const p7DrogueR = (state.mission.probeChuteM * p7Scale) / 2;
      const p7DrogueShroud = p7DrogueR * 1.2;
      const duricrust = sim.penetration[1];
      const modeledNoseDepthMm = duricrust.ponceletDepthM * 1000;
      // Expand the modeled millisecond event to a short presentation transition.
      // Compare only with actual touchdown telemetry; the simulated clock is unchanged.
      const seatFraction = (pr: (typeof frame.probes)[number]) => {
        if (pr.status !== 'landed') return 0;
        const track = sim.descent?.probes.find(candidate => candidate.id === pr.id);
        if (!track) return 1;
        const contact = sim.times.descentStart + track.impactT;
        const impactAt = clamp((contact - deliveryClock.start) / deliveryClock.duration, 0, 1);
        const visualSpan = Math.min(.15, (1 - impactAt) * .72);
        if (visualSpan <= 1e-6) return 1;
        const progress = clamp((frame.physicalTimeSec - contact) / (deliveryClock.duration * visualSpan), 0, 1);
        return 1 - (1 - progress) ** 2;
      };
      frame.probes.forEach((pr, idx) => {
        if (pr.status === 'stowed') return;
        const px = 70 + (idx * 380) / Math.max(1, count - 1);
        const onSurface = pr.status === 'landed';
        const seated = seatFraction(pr);
        const tipY = onSurface ? surfaceY + modeledNoseDepthMm * seated * probeScale
          : clamp(surfaceY - (pr.altM / Math.max(1, state.flight.releaseAltM)) * 310, 75, surfaceY);
        const topY = tipY - probeLenPx;
        if (!onSurface) {
          drawCanopy(px, topY - p7DrogueShroud, p7DrogueR, pr.chuteOpen, '#bae6fd', p7DrogueShroud);
        }
        drawProbeExterior(ctx, state.scad, {
          centerX: px, tipY, scale: probeScale, selected: pr.id === selectedProbeId,
        });
        if (seated >= 1) {
          const antennaTopY = Math.min(surfaceY - 18, topY - 23);
          const antennaX = px - probeLenPx * .115;
          ctx.strokeStyle = '#c084fc';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(antennaX, topY);
          ctx.lineTo(antennaX, antennaTopY);
          ctx.stroke();
          const rWave = 8 + ((pulse * 6 + idx) % 16);
          ctx.strokeStyle = `rgba(56, 189, 248, ${1 - rWave / 24})`;
          ctx.beginPath();
          ctx.arc(antennaX, antennaTopY, rWave, Math.PI * 1.15, Math.PI * 1.85);
          ctx.stroke();
        }
        ctx.fillStyle = '#f8fafc';
        ctx.font = '11px "IBM Plex Mono", monospace';
        ctx.fillText(`P${pr.id}`, px - 7, onSurface ? surfaceY + 32 : tipY + 15);
      });

      const selProbe = frame.probes.find(pr => pr.id === selectedProbeId) ?? frame.probes[0];
      const onSurface = selProbe?.status === 'landed';
      const fraction = selProbe ? seatFraction(selProbe) : 0;
      const settled = fraction >= 1;
      const depthMm = onSurface ? modeledNoseDepthMm * fraction
        : -34 * clamp((selProbe?.altM ?? 1.5) / 1.5, 0, 1);
      drawPenetrationPanel(ctx, state.scad, {
        x: 520, y: 0, width: 440, height,
        depthMm, maxDepthMm: Math.max(250, modeledNoseDepthMm + 80),
        probeId: selProbe?.id ?? selectedProbeId, settled,
        detailLine: settled
          ? `Shock ${duricrust.peakDecelG.toFixed(0)} g · stop ${duricrust.stoppingTimeMs.toFixed(2)} ms · Young ${(duricrust.youngDepthM * 100).toFixed(1)} cm`
          : onSurface ? 'Illustrative slow motion · not physical duration'
            : `Awaiting touchdown · predicted shock ${duricrust.peakDecelG.toFixed(0)} g`,
      });
      if (settled && p >= .8) {
        ctx.fillStyle = '#102a37';
        ctx.beginPath(); ctx.roundRect(27, 315, 427, 57, 8); ctx.fill();
        ctx.fillStyle = '#8de6f3'; ctx.textAlign = 'left';
        ctx.font = '700 15px system-ui, sans-serif'; ctx.fillText('PENETRATION COMPLETE', 43, 337);
        ctx.fillStyle = '#e4f3fa'; ctx.font = '14px system-ui, sans-serif';
        ctx.fillText('Next: probe science begins automatically.', 43, 358);
      }
    }

    // =========================================================================
    // PHASE 08: FOURTEEN-STATION ASSAY & MEMS PRESSURE READOUT
    // =========================================================================
    else if (phaseId === 'science') {
      drawGroundScienceScene(ctx, p, selectedProbeId);
      if (p < .028) {
        ctx.fillStyle = '#0c2634';
        ctx.fillRect(29, 479, 906, 28);
        ctx.textAlign = 'left'; ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillStyle = '#83ebde';
        ctx.fillText('PROBE SEATED  →  SCIENCE ANIMATION STARTED', 42, 498);
      }
    }

    // =========================================================================
    // PHASE 09: UHF PROXIMITY RELAY & EARTH DSN RETURN
    // =========================================================================
    else {
      // Mars surface bottom-left, Orbiter center, Earth top-right
      const marsGrad = ctx.createRadialGradient(170, 460, 30, 170, 460, 210);
      marsGrad.addColorStop(0, '#c25e34');
      marsGrad.addColorStop(1, '#451a0e');
      ctx.fillStyle = marsGrad;
      ctx.beginPath();
      ctx.arc(170, 460, 210, 0, Math.PI * 2);
      ctx.fill();

      // Surface probes + carrier on Mars limb
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(145, 250, 22, 18);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(156, 250);
      ctx.lineTo(156, 226);
      ctx.stroke();

      // Relay Orbiter
      const orbX = 435 + Math.sin(p * Math.PI) * 28;
      const orbY = 175 - Math.cos(p * Math.PI) * 14;
      ctx.save();
      ctx.translate(orbX, orbY);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-16, -14, 32, 28);
      ctx.fillStyle = '#1d4ed8';
      ctx.strokeStyle = '#60a5fa';
      ctx.fillRect(-74, -10, 54, 20);
      ctx.strokeRect(-74, -10, 54, 20);
      ctx.fillRect(20, -10, 54, 20);
      ctx.strokeRect(20, -10, 54, 20);
      ctx.restore();

      // Animated UHF Wavefronts (Surface -> Orbiter)
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 8]);
      ctx.lineDashOffset = -pulse * 40;
      ctx.beginPath();
      ctx.moveTo(160, 228);
      ctx.quadraticCurveTo(280, 175, orbX - 18, orbY + 8);
      ctx.stroke();

      // Earth & X/Ka DSN Return Link
      const earthGrad = ctx.createRadialGradient(780, 125, 10, 780, 125, 58);
      earthGrad.addColorStop(0, '#38bdf8');
      earthGrad.addColorStop(0.65, '#1d4ed8');
      earthGrad.addColorStop(1, '#0f172a');
      ctx.fillStyle = earthGrad;
      ctx.beginPath();
      ctx.arc(780, 125, 58, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#34d399';
      ctx.beginPath();
      ctx.moveTo(orbX + 18, orbY - 6);
      ctx.quadraticCurveTo(600, 110, 720, 125);
      ctx.stroke();
      ctx.setLineDash([]);

      // Link summary overlay
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = '#334155';
      ctx.beginPath();
      ctx.roundRect(450, 315, 480, 170, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#38bdf8';
      ctx.font = '600 12px "IBM Plex Mono", monospace';
      ctx.fillText(`UHF PROXIMITY LINK (${state.mission.frequencyMHz} MHz · ${state.mission.rangeKm} km)`, 470, 344);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '12px "IBM Plex Mono", monospace';
      ctx.fillText(`EIRP: ${sim.linkEval.eirpDbm.toFixed(1)} dBm   FSPL: ${sim.linkEval.fsplDb.toFixed(1)} dB`, 470, 372);
      ctx.fillText(`RX LEVEL: ${sim.linkEval.rxDbm.toFixed(1)} dBm   MARGIN: +${sim.linkEval.linkMarginDb.toFixed(1)} dB`, 470, 396);
      ctx.fillText(`PASS CAPACITY: ${sim.linkEval.dataPerPassMB.toFixed(1)} MB / pass @ ${sim.linkEval.dataRateKbps} kbps`, 470, 420);
      ctx.fillText(`BUFFER CLEARANCE: ${state.mission.bufferMB} MB → ${sim.linkEval.bufferPassesToClear.toFixed(1)} passes`, 470, 444);
      ctx.fillStyle = '#a5b4fc';
      ctx.fillText(
        `EDAC FRAME: ${frame.telemetryEdac.totalFrameBits}b (${frame.telemetryEdac.scheme}) · ${frame.telemetryEdac.frameHex}`,
        470,
        468
      );
    }

    ctx.restore();

    if (frameRenderedResolverRef.current) {
      const resolve = frameRenderedResolverRef.current;
      frameRenderedResolverRef.current = null;
      resolve();
    }
  }, [frame, sim, state, selectedProbeId, deliveryClock, cutawaysReady]);

  const handleCancelExport = () => {
    captureAbortRef.current = true;
    recorderRef.current?.abort();
  };

  const handleDownloadVideo = async () => {
    if (isExporting || !canvasRef.current) return;
    const prevPlaying = playing;
    const prevNormTime = normTime;
    const totalFrames = MISSION_VIDEO_FRAME_COUNT;

    captureAbortRef.current = false;
    setExportError(null);
    setFinishedVideo(null);
    setIsExporting(true);
    setExportProgress(0);
    setPlaying(false);

    const recorder = new PowerPointVideoRecorder(1280, 720, MISSION_VIDEO_FPS, {requireMp4:true});
    recorderRef.current = recorder;

    try {
      if(!await preloadProbeCutaways()) throw new Error('Some probe cutaways did not load. Refresh the Lab before exporting the combined video.');
      if(captureAbortRef.current) return;
      await recorder.init();
      let currentT = prevNormTime;

      for (let i = 0; i < totalFrames; i++) {
        if (captureAbortRef.current) break;
        const targetT = missionVideoProgress(i);

        if (Math.abs(targetT - currentT) < 1e-6) {
          await new Promise<void>((r) => requestAnimationFrame(() => r()));
        } else {
          await new Promise<void>((resolve) => {
            let done = false;
            const finish = () => {
              if (done) return;
              done = true;
              window.clearTimeout(timeoutId);
              frameRenderedResolverRef.current = null;
              resolve();
            };
            const timeoutId=window.setTimeout(finish, 180);
            frameRenderedResolverRef.current = finish;
            setNormTime(targetT);
          });
          currentT = targetT;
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
        const filename=`freya-mission-and-science-config-${state.configKey}.${result.extension}`;
        // Keep a user-clickable copy available when the browser blocks a delayed automatic download.
        setFinishedVideo({filename,url:URL.createObjectURL(result.blob)});
        triggerVideoDownload(result.blob, filename);
      }
    } catch (err) {
      if (!captureAbortRef.current) {
        setExportError(err instanceof Error ? err.message : 'Video export failed');
      }
    } finally {
      recorderRef.current = null;
      setNormTime(prevNormTime);
      setPlaying(prevPlaying);
      setIsExporting(false);
      setExportProgress(0);
    }
  };

  const currentPhaseIdx = frame.phase.index;

  return (
    <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2">
        <div><h2 className="text-sm font-semibold text-slate-900">Mission + science animation</h2>
         <p className="text-xs text-slate-600">Flight → penetration → science → Earth relay. One continuous playback.</p></div>
        <button type="button" disabled={isExporting} onClick={()=>{setNormTime(0);setPlaying(true);}}
          className="rounded border border-sky-700 px-3 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-50 disabled:opacity-50">Play mission + science from start</button>
      </div>
      {/* Phase timeline stepper ribbon */}
      <div className="flex items-center overflow-x-auto border-b border-slate-200 bg-slate-50 px-3 py-2 gap-1">
        {TIMELINE_PHASES.map((ph) => {
          const active = ph.id === frame.phase.id;
          return (
            <button
              key={ph.id}
              type="button"
              disabled={isExporting}
              onClick={() => jumpToPhase(ph.id)}
              className={`px-2.5 py-1.5 text-xs font-mono whitespace-nowrap shrink-0 rounded transition-colors ${
                active
                  ? 'bg-sky-600 text-white font-semibold'
                  : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
              }`}
            >
              {ph.shortTitle}
            </button>
          );
        })}
      </div>

      {/* High-DPI 60fps Canvas Viewport */}
      <div className="relative bg-slate-950">
        <canvas
          ref={canvasRef}
          className="w-full h-auto block aspect-[960/520]"
          aria-label={groundCaption ? `FREYA science illustration: ${groundCaption[0]}` : "FREYA Mars mission continuous 9-phase physics simulation canvas"}
        />

        {/* Compact top-right live telemetry badge inside viewport */}
        {!groundCue && <div className={`absolute top-3 ${frame.phase.id==='delivery'?'left-3':'right-3'} bg-slate-950/85 border border-slate-700/80 rounded px-3 py-2 text-xs font-mono text-slate-200 tabular-nums pointer-events-none hidden sm:block`}>
          <div className="text-sky-400 font-semibold">{frame.phase.title}</div>
          <div className="mt-1 text-slate-300">
            T+{frame.physicalTimeSec.toFixed(1)} s · {frame.capsuleStatus}
          </div>
          <div className="mt-0.5 text-slate-400">
            N₂ Tank: {frame.gasRemainingBar.toFixed(1)} bar · Config {state.configKey}
          </div>
        </div>}
      </div>
      {groundCue && <section aria-label="Science illustration steps" className="border-t border-slate-700 bg-slate-950 p-4 text-slate-200">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h3 className="font-semibold">Science from the ground</h3>
          <span className="sr-only" role="status">Science animation follows penetration automatically.</span>
          <span className="text-sm text-slate-400">Select any step to pause and inspect its illustration.</span>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {GROUND_SCIENCE_JUMPS.map(({id, fraction},i)=><button key={id} type="button"
            disabled={isExporting} aria-pressed={id===groundCue}
            className={`rounded border px-2.5 py-1.5 text-xs ${id===groundCue?'border-teal-400 bg-teal-950 text-teal-200':'border-slate-700 text-slate-200 hover:border-sky-500'}`}
            onClick={() => {
              const { startNorm,endNorm }=frame.phase;
              setPlaying(false);setNormTime(startNorm + fraction*(endNorm-startNorm));
            }}>
            {i+1}. {GROUND_SCIENCE_CUES[id][0]}
          </button>)}
        </div>
        <p className="mt-2 text-sm text-slate-300">{groundCaption?.[1]}</p>
      </section>}

      {/* Playback controls & continuous scrubber */}
      <div className="p-4 border-t border-slate-200 bg-white space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isExporting} onClick={() => setPlaying((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-sky-600 text-white rounded hover:bg-sky-700 transition-colors whitespace-nowrap shrink-0"
            >
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {playing ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              onClick={() => {
                const prev = TIMELINE_PHASES[Math.max(0, currentPhaseIdx - 1)];
                jumpToPhase(prev.id);
              }}
              className="p-1.5 text-slate-600 hover:text-slate-900 border border-slate-200 rounded hover:bg-slate-50"
              disabled={isExporting} aria-label="Previous phase"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                const next = TIMELINE_PHASES[Math.min(TIMELINE_PHASES.length - 1, currentPhaseIdx + 1)];
                jumpToPhase(next.id);
              }}
              className="p-1.5 text-slate-600 hover:text-slate-900 border border-slate-200 rounded hover:bg-slate-50"
              disabled={isExporting} aria-label="Next phase"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setNormTime(0)}
              className="p-1.5 text-slate-600 hover:text-slate-900 border border-slate-200 rounded hover:bg-slate-50"
              disabled={isExporting} aria-label="Restart timeline"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <div className="flex items-center gap-1 ml-2 bg-slate-100 p-0.5 rounded">
              {[0.5, 1, 2, 4].map((sp) => (
                <button
                  key={sp}
                  type="button"
                  disabled={isExporting} onClick={() => setSpeed(sp)}
                  className={`px-2 py-1 text-xs font-mono rounded transition-colors ${
                    speed === sp ? 'bg-white text-slate-900 shadow-sm font-semibold' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {sp}×
                </button>
              ))}
            </div>
            <span className="ml-2 text-xs text-slate-600" aria-label="Current phase playback speed">
              Phase speed: {missionPhasePlaybackRate(frame.phase.id, speed)}×
              {isPostPenetrationPhase(frame.phase.id) ? ' (20% of previous pace)' : ''}
            </span>
          </div>

          {/* Probe Focus Selector + PowerPoint Video Export */}
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-slate-500 font-medium">Focus Probe:</span>
              <div className="flex items-center gap-1">
                {Array.from({ length: state.mission.count }, (_, idx) => idx + 1).map((id) => (
                  <button
                    key={id}
                    type="button"
                    disabled={isExporting}
                    onClick={() => setSelectedProbeId(id)}
                    className={`px-2 py-1 font-mono rounded border text-xs transition-colors disabled:opacity-50 ${
                      selectedProbeId === id
                        ? 'bg-sky-50 border-sky-500 text-sky-800 font-semibold'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    P{id}
                  </button>
                ))}
              </div>
            </div>

            {isExporting ? (
              <div className="inline-flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono font-medium bg-indigo-50 border border-indigo-300 text-indigo-800 rounded whitespace-nowrap tabular-nums">
                  <Video className="w-3.5 h-3.5 animate-pulse text-indigo-600" />
                  Recording {exportProgress}%…
                </span>
                <button
                  type="button"
                  onClick={handleCancelExport}
                  className="p-1.5 text-slate-600 hover:text-rose-700 border border-slate-200 rounded hover:bg-rose-50"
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                title="Download one PowerPoint-compatible MP4: flight, penetration, science and Earth relay"
              >
                <Video className="w-3.5 h-3.5 text-sky-400" />
                Download mission + science (MP4)
              </button>
            )}
          </div>
        </div>
        {finishedVideo && <div className="rounded border border-emerald-200 bg-emerald-50 p-2 text-xs text-emerald-950" role="status">
          Combined video ready. <a href={finishedVideo.url} download={finishedVideo.filename}
            className="font-semibold underline">Save the finished mission + science MP4</a>
        </div>}
        {exportError && (
          <div className="text-xs font-mono text-rose-700 bg-rose-50 border border-rose-200 rounded px-3 py-1.5">
            Video export error: {exportError}
          </div>
        )}

        {/* Continuous timeline slider */}
        <div className="flex items-center gap-3">
          <span className="text-xs font-mono text-slate-500 tabular-nums w-16">
            {(normTime * 100).toFixed(1)}%
          </span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.001}
            value={normTime}
            onChange={(e) => setNormTime(parseFloat(e.target.value))}
            className="freya-slider flex-1"
            disabled={isExporting} aria-label="Continuous mission timeline scrubber"
          />
          <span className="text-xs font-mono text-slate-700 tabular-nums w-24 text-right">
            T+{frame.physicalTimeSec.toFixed(0)} s
          </span>
        </div>

        {/* Phase explanation */}
        <div className="flex flex-wrap items-baseline justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
          <p className="text-slate-700 leading-relaxed max-w-3xl">{frame.phase.summary}</p>
        </div>

        {/* Cumulative Telemetry Status Word + SECDED Hamming & CRC-4 Error Detection/Correction Bits */}
        <div className="pt-2 border-t border-slate-100 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-700">
              Cumulative Telemetry Status Word ({frame.statusBits.length}-bit Payload +{' '}
              {frame.telemetryEdac.eccBits.length + frame.telemetryEdac.crcBits.length}-bit EDAC ={' '}
              <strong>{frame.telemetryEdac.totalFrameBits}-bit Frame</strong> · Config {state.configKey})
            </span>
            <span className="text-xs font-mono text-slate-600 tabular-nums">
              {frame.statusBits.filter(Boolean).length}/{frame.statusBits.length} latched · Frame{' '}
              <strong className="text-slate-900">{frame.telemetryEdac.frameHex}</strong>
            </span>
          </div>

          {/* Payload Milestone Bits */}
          <div className="grid grid-cols-5 sm:grid-cols-9 lg:grid-cols-13 gap-1">
            {Array.from({ length: 13 }, (_, bit) => {
              const na = bit >= frame.statusBits.length;
              const set = !na && frame.statusBits[bit] === 1;
              const labels = [
                'B0 Health',
                'B1 Sep',
                'B2 Att',
                'B3 Burn',
                'B4 Ext',
                'B5 P1',
                'B6 P2',
                'B7 P3',
                'B8 Surf',
                'B9 P4',
                'B10 P5',
                'B11 P6',
                'B12 P7',
              ];
              return (
                <div
                  key={bit}
                  className={`px-1.5 py-1 rounded border text-[11px] font-mono tabular-nums text-center truncate ${
                    na
                      ? 'bg-slate-50 border-slate-200 text-slate-400'
                      : set
                        ? 'bg-emerald-50 border-emerald-400 text-emerald-800 font-semibold'
                        : 'bg-slate-50 border-slate-200 text-slate-500'
                  }`}
                  title={labels[bit]}
                >
                  {labels[bit]} {na ? 'N/A' : set ? '1' : '0'}
                </div>
              );
            })}
          </div>

          {/* Error Detection & Correction (EDAC) Bits Strip */}
          <div className="bg-slate-50 border border-slate-200 rounded-md p-2.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 font-semibold text-indigo-800">
                  <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                  EDAC: {frame.telemetryEdac.scheme}
                </span>
                <span className="text-slate-400">·</span>
                <span className="text-slate-600">1-Bit Auto-Correct (SEC) · 2-Bit Detect (DED) · 4-Bit CRC Burst</span>
              </div>

              {/* Interactive Bit-Flip EDAC Verification Toggle */}
              <div className="flex items-center gap-1">
                {(['clean', '1bit', '2bit'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setEdacTestMode(mode)}
                    className={`px-2 py-0.5 rounded text-[10px] font-mono border transition-colors cursor-pointer ${
                      edacTestMode === mode
                        ? mode === 'clean'
                          ? 'bg-emerald-600 border-emerald-700 text-white font-semibold'
                          : mode === '1bit'
                            ? 'bg-indigo-600 border-indigo-700 text-white font-semibold'
                            : 'bg-rose-600 border-rose-700 text-white font-semibold'
                        : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {mode === 'clean' ? 'Nominal Link' : mode === '1bit' ? 'Inject 1-Bit Flip' : 'Inject 2-Bit Flip'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 font-mono tabular-nums">
              {frame.telemetryEdac.eccBits.map((eb) => (
                <div
                  key={eb.label}
                  className={`px-2 py-1 rounded border text-[11px] font-semibold ${
                    eb.role === 'DED'
                      ? 'bg-violet-50 border-violet-300 text-violet-900'
                      : 'bg-indigo-50 border-indigo-300 text-indigo-900'
                  }`}
                  title={
                    eb.role === 'DED'
                      ? 'Overall even parity bit (enables Double-Error Detection in SECDED)'
                      : `Extended Hamming parity bit ${eb.label} (Single-Error Correction)`
                  }
                >
                  {eb.label} {eb.value}
                </div>
              ))}
              <span className="text-slate-300 px-0.5">|</span>
              {frame.telemetryEdac.crcBits.map((cb) => (
                <div
                  key={cb.label}
                  className="px-2 py-1 rounded border bg-amber-50 border-amber-300 text-amber-900 text-[11px] font-semibold"
                  title={`ITU-T G.704 CRC-4 (x⁴ + x + 1) check bit ${cb.label}`}
                >
                  {cb.label} {cb.value}
                </div>
              ))}
              <div className="ml-auto flex flex-wrap items-center gap-2 text-[11px]">
                <span className="text-slate-600">
                  CRC-4: <strong className="text-amber-800">{frame.telemetryEdac.crcHex}</strong>
                </span>
                <span className="text-slate-400">·</span>
                <span className="text-slate-600">
                  Syndrome: <strong>0x{edacCheck.syndrome.toString(16).toUpperCase()}</strong>
                </span>
                <span
                  className={`px-2 py-0.5 rounded font-semibold ${
                    edacCheck.verdict === 'CLEAN'
                      ? 'bg-emerald-100 text-emerald-800'
                      : edacCheck.verdict === 'SINGLE-BIT AUTO-CORRECTED'
                        ? 'bg-indigo-100 text-indigo-800'
                        : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {edacCheck.verdict === 'CLEAN'
                    ? '✓ FRAME VALID'
                    : edacCheck.verdict === 'SINGLE-BIT AUTO-CORRECTED'
                      ? `✓ BIT #${edacCheck.correctedBitPosition} AUTO-CORRECTED`
                      : '✕ 2-BIT ERROR DETECTED (RE-TX)'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
