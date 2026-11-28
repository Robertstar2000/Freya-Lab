import React, { useEffect, useRef } from 'react';
import { Play, Pause, RotateCcw, SkipBack, SkipForward } from 'lucide-react';
import { useFreya } from '../context/FreyaContext';
import { TIMELINE_PHASES } from '../physics/flightEngine';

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

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pulseRef = useRef<number>(0);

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

      // Aerothermal plasma bow shock (heat shield faces +Y in local space)
      if (opts.heatIntensity > 0.02) {
        const hi = Math.min(1, opts.heatIntensity);
        const grad = ctx.createRadialGradient(0, 62, 10, 0, 62, 145);
        grad.addColorStop(0, `rgba(255, 248, 200, ${0.85 * hi})`);
        grad.addColorStop(0.35, `rgba(251, 146, 60, ${0.72 * hi})`);
        grad.addColorStop(0.7, `rgba(220, 38, 38, ${0.32 * hi})`);
        grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(0, 68, 130, 56, 0, 0, Math.PI * 2);
        ctx.fill();

        // Trailing plasma wake streaks
        ctx.strokeStyle = `rgba(253, 186, 116, ${0.4 * hi})`;
        ctx.lineWidth = 2;
        for (const ox of [-88, -55, 55, 88]) {
          ctx.beginPath();
          ctx.moveTo(ox, 45);
          ctx.lineTo(ox * 1.18, -95 - 40 * hi * (0.85 + 0.15 * Math.sin(pulse * 2 + ox)));
          ctx.stroke();
        }
      }

      // Backshell frustum
      const shellGrad = ctx.createLinearGradient(-90, 0, 90, 0);
      shellGrad.addColorStop(0, '#475569');
      shellGrad.addColorStop(0.45, '#e2e8f0');
      shellGrad.addColorStop(1, '#64748b');
      ctx.fillStyle = shellGrad;
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-90, 34);
      ctx.lineTo(-56, -34);
      ctx.lineTo(56, -34);
      ctx.lineTo(90, 34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Top cover
      ctx.fillStyle = opts.coverPresent ? '#cbd5e1' : '#0f172a';
      ctx.beginPath();
      ctx.ellipse(0, -34, 56, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#64748b';
      ctx.stroke();

      // 70-degree forebody SLA-561V heat shield (faces +Y)
      const shieldGrad = ctx.createLinearGradient(0, 34, 0, 66);
      shieldGrad.addColorStop(0, opts.heatIntensity > 0.25 ? '#f97316' : '#a16207');
      shieldGrad.addColorStop(1, opts.heatIntensity > 0.25 ? '#9a3412' : '#713f12');
      ctx.fillStyle = shieldGrad;
      ctx.beginPath();
      ctx.moveTo(-90, 34);
      ctx.quadraticCurveTo(0, 74, 90, 34);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Detachable Reentry Module mounted on top (-Y): 3 Square Space-Frame Truss Bays (Triangular Top Plan)
      if (opts.withModule) {
        // V-Band mating flange ring at capsule top cover seam
        ctx.fillStyle = '#eab308';
        ctx.fillRect(-28, -41, 56, 4);

        // Internal Central De-Orbit Motor Casing + Bell Nozzle (visible through open space frame)
        ctx.fillStyle = 'rgba(220, 38, 38, 0.72)';
        ctx.strokeStyle = '#fca5a5';
        ctx.lineWidth = 1;
        ctx.fillRect(-8, -79, 16, 36);
        ctx.strokeRect(-8, -79, 16, 36);

        // Internal Dual N2 COPV Bottles visible in left & right space-frame bays
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 0.9;
        for (const sx of [-17, 17]) {
          ctx.beginPath();
          ctx.roundRect(sx - 4.5, -72, 9, 24, 4.5);
          ctx.fill();
          ctx.stroke();
        }
        if (state.configKey === 'B') {
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(-6, -56, 12, 10);
        }

        // 3 Square Space-Frame Truss Bays (Left, Center, Right) with X-bracing diagonals for max strength & min mass
        const bayW = 18;
        const bayH = 38;
        const topY = -79;
        const leftX0 = -27;
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.6;
        for (let b = 0; b < 3; b++) {
          const bx = leftX0 + b * bayW;
          // Square outer frame of bay
          ctx.strokeRect(bx, topY, bayW, bayH);
          // Internal X-bracing diagonal struts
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

        // Canted ±30° RCS nozzles on outer truss corners + CW/CCW roll pod at center
        for (const side of [-1, 1]) {
          const rx = side * 27;
          ctx.fillStyle = '#38bdf8'; // +30 deg UP
          ctx.beginPath();
          ctx.moveTo(rx, -63);
          ctx.lineTo(rx + side * 7, -69);
          ctx.lineTo(rx + side * 7, -62);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#f59e0b'; // -30 deg DN
          ctx.beginPath();
          ctx.moveTo(rx, -57);
          ctx.lineTo(rx + side * 7, -58);
          ctx.lineTo(rx + side * 7, -51);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = '#10b981'; // CW/CCW roll jet node
        ctx.fillRect(-3.5, -62.5, 7, 5);

        // Bell Nozzle pointing -Y (for retro burn when oriented retro-forward)
        ctx.fillStyle = '#94a3b8';
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-7, -79);
        ctx.lineTo(-13, -95);
        ctx.lineTo(13, -95);
        ctx.lineTo(7, -79);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        if (opts.retroFlame) {
          const fLen = 70 + 18 * Math.sin(pulse * 4);
          const fGrad = ctx.createLinearGradient(0, -95, 0, -95 - fLen);
          fGrad.addColorStop(0, '#fef08a');
          fGrad.addColorStop(0.5, '#f97316');
          fGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
          ctx.fillStyle = fGrad;
          ctx.beginPath();
          ctx.moveTo(-12, -95);
          ctx.quadraticCurveTo(0, -95 - fLen, 12, -95);
          ctx.closePath();
          ctx.fill();
        }

        // Cold-gas N2 plumes from ±30° canted corner jets
        const drawPlume = (px: number, py: number, dx: number, dy: number, col = 'rgba(56, 189, 248, 0.9)') => {
          ctx.strokeStyle = col;
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px + dx * (18 + 6 * Math.sin(pulse * 5)), py + dy * (18 + 6 * Math.sin(pulse * 5)));
          ctx.stroke();
        };
        if (opts.jets.sep) {
          drawPlume(-33, -65, -0.87, -0.5);
          drawPlume(33, -65, 0.87, -0.5);
        }
        if (opts.jets.cw) {
          drawPlume(33, -65, 0.87, -0.5, 'rgba(56, 189, 248, 0.92)');
          drawPlume(-33, -55, -0.87, 0.5, 'rgba(245, 158, 11, 0.92)');
        }
        if (opts.jets.ccw) {
          drawPlume(-33, -65, -0.87, -0.5, 'rgba(56, 189, 248, 0.92)');
          drawPlume(33, -55, 0.87, 0.5, 'rgba(245, 158, 11, 0.92)');
        }
      }

      ctx.restore();
    };

    // Helper: draw DGB Parachute Canopy
    const drawCanopy = (x: number, y: number, r: number, open: number, color = '#e2e8f0') => {
      if (open <= 0.02) return;
      ctx.save();
      ctx.translate(x, y);
      const w = r * open;
      const h = r * 0.65 * open;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.75)';
      ctx.lineWidth = 1.2;
      for (const frac of [-0.9, -0.45, 0, 0.45, 0.9]) {
        ctx.beginPath();
        ctx.moveTo(0, r * 1.25);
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
      ctx.lineWidth = 3;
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

      // Transfer trajectory curve
      ctx.strokeStyle = phaseId === 'deorbit' ? '#fbbf24' : 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(430, 155);
      ctx.quadraticCurveTo(640, 210, 745, 425);
      ctx.stroke();

      // Spacecraft position and orientation
      let capX = 360;
      let capY = 175;
      let capRot = 0; // local +Y is heat shield; -Y is reentry module nozzle
      let withModule = true;
      let retroFlame = false;
      const jets = { sep: false, cw: false, ccw: false };

      if (phaseId === 'rideshare') {
        const sepT = Math.max(0, (p - 0.35) / 0.65);
        // Host upper stage
        const hostX = 240 - sepT * 65;
        const hostY = 185 + sepT * 18;
        ctx.save();
        ctx.translate(hostX, hostY);
        ctx.rotate(-0.18);
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 2;
        ctx.fillRect(-52, -24, 104, 48);
        ctx.strokeRect(-52, -24, 104, 48);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '11px "IBM Plex Mono", monospace';
        ctx.fillText('HOST STAGE', -36, 4);
        ctx.restore();

        capX = 305 + sepT * 115;
        capY = 178 - sepT * 12;
        capRot = -Math.PI / 2; // shield facing forward (+X) initially
        jets.sep = sepT > 0.05 && sepT < 0.7;
      } else if (phaseId === 'orient') {
        capX = 420 + p * 35;
        capY = 166 - p * 8;
        // Slew 90 deg so nozzle faces velocity (+X) for retrograde burn
        const slew = Math.min(1, p / 0.75);
        capRot = -Math.PI / 2 - slew * (Math.PI / 2); // ends at -PI (nozzle +X? wait: local -Y rotated -PI/2 is +X)
        // Wait: in Canvas, rotate(theta) maps local (0, -1) -> (sin(theta), -cos(theta)).
        // For nozzle (0,-1) to point +X (prograde, firing against velocity), sin(theta)=1 => theta = +PI/2!
        capRot = -Math.PI / 2 + slew * Math.PI;
        jets.cw = slew > 0.05 && slew < 0.95;
      } else {
        // Deorbit: 0..0.45 burn; 0.45..0.72 180-deg heat-shield slew; 0.72..1.0 module jettison + coast
        if (p < 0.45) {
          const bp = p / 0.45;
          capX = 455 + bp * 95;
          capY = 158 + bp * 26;
          capRot = Math.PI / 2; // nozzle pointing +X (retrograde thrust)
          retroFlame = true;
        } else if (p < 0.75) {
          const sp = (p - 0.45) / 0.3;
          capX = 550 + sp * 75;
          capY = 184 + sp * 48;
          capRot = Math.PI / 2 - sp * Math.PI; // slew 180 deg so heat shield (+Y) faces velocity (+X/+Y)
          jets.ccw = true;
        } else {
          const jp = (p - 0.75) / 0.25;
          capX = 625 + jp * 95;
          capY = 232 + jp * 115;
          capRot = -Math.PI / 4; // heat shield facing descent tangent
          withModule = false;
          // Draw jettisoned 3-square space-frame reentry module drifting behind
          ctx.save();
          ctx.translate(capX - 55 - jp * 50, capY - 45 - jp * 25);
          ctx.rotate(-0.4 - jp * 0.9);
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

      drawCapsule(capX, capY, 0.72, capRot, {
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
      ctx.fillText('125 km ENTRY INTERFACE', 620, 446);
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

      const maxAlt = state.flight.extractionAltM || 10000;
      const carrierY = clamp(445 - (frame.carrierAltM / maxAlt) * 300, 95, 435);
      const carrierX = 460 + (state.flight.windMps * 0.4);

      if (phaseId === 'extraction') {
        // Cover ejecting upward + aeroshell falling below
        const sep = Math.min(1, p / 0.65);
        // Falling aeroshell below
        ctx.save();
        ctx.translate(carrierX - sep * 45, carrierY + 65 + sep * 180);
        ctx.rotate(sep * 0.35);
        ctx.fillStyle = '#64748b';
        ctx.beginPath();
        ctx.moveTo(-64, 15);
        ctx.lineTo(-40, -25);
        ctx.lineTo(40, -25);
        ctx.lineTo(64, 15);
        ctx.quadraticCurveTo(0, 42, -64, 15);
        ctx.fill();
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '10px "IBM Plex Mono", monospace';
        ctx.fillText('AEROSHELL DISCARD', -52, 48);
        ctx.restore();

        // Top cover spinning away
        ctx.save();
        ctx.translate(carrierX + 55 + sep * 110, carrierY - 60 - sep * 45);
        ctx.rotate(-sep * 0.8);
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.ellipse(0, 0, 36, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Carrier DGB Parachute + Carrier Body
      drawCanopy(carrierX, carrierY - 82, 54, frame.carrierChuteOpen, '#f1f5f9');
      ctx.save();
      ctx.translate(carrierX, carrierY);
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-48, -20, 96, 42, 6);
      ctx.fill();
      ctx.stroke();

      // Draw probe bays inside carrier
      const count = state.mission.count;
      for (let i = 0; i < count; i++) {
        const bx = -34 + (i * 68) / Math.max(1, count - 1);
        const pr = frame.probes[i];
        if (!pr || pr.status === 'stowed') {
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(bx - 4, -12, 8, 28);
        } else {
          ctx.strokeStyle = '#475569';
          ctx.strokeRect(bx - 4, -12, 8, 28);
        }
      }
      ctx.restore();

      // Draw released probes
      frame.probes.forEach((pr, idx) => {
        if (pr.status === 'stowed') return;
        const spreadX = (idx - (count - 1) / 2) * 82 + clamp(pr.xOffsetM * 0.2, -120, 120);
        const px = carrierX + spreadX;
        const py = pr.status === 'landed' ? 445 : clamp(445 - (pr.altM / maxAlt) * 300, 100, 440);
        drawCanopy(px, py - 44, 24, pr.chuteOpen, '#bae6fd');
        ctx.save();
        ctx.translate(px, py);
        ctx.fillStyle = pr.id === selectedProbeId ? '#38bdf8' : '#e2e8f0';
        ctx.beginPath();
        ctx.roundRect(-5, -14, 10, 24, 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-5, 10);
        ctx.lineTo(0, 20);
        ctx.lineTo(5, 10);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.font = '11px "IBM Plex Mono", monospace';
        ctx.fillText(`P${pr.id}`, -7, 34);
        ctx.restore();
      });

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '12px "IBM Plex Mono", monospace';
      ctx.fillText(`CARRIER ALT: ${(frame.carrierAltM / 1000).toFixed(2)} km  |  V: ${frame.carrierSpeedMps.toFixed(1)} m/s`, 24, 34);
      ctx.fillText(
        `EXTRACTION MACH: ${(sim.entry?.extractionMach ?? 0).toFixed(2)}  |  q: ${(sim.entry?.extractionQPa ?? 0).toFixed(0)} Pa`,
        24,
        54
      );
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

      // Probes landing across left field
      const count = state.mission.count;
      frame.probes.forEach((pr, idx) => {
        const px = 70 + (idx * 380) / Math.max(1, count - 1);
        const py = pr.status === 'landed' ? 415 : clamp(415 - (pr.altM / state.flight.releaseAltM) * 310, 75, 415);
        if (pr.status !== 'landed') {
          drawCanopy(px, py - 42, 22, pr.chuteOpen, '#bae6fd');
        } else {
          // 2× Coiled-to-Straight Rabbit-Ear Piano-Wire V-Dipole UHF Antenna standing on surface
          ctx.strokeStyle = '#c084fc';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(px - 2, 404);
          ctx.lineTo(px - 15, 381);
          ctx.moveTo(px + 2, 404);
          ctx.lineTo(px + 15, 381);
          ctx.stroke();
          // RF ripple
          const rWave = 8 + ((pulse * 6 + idx) % 16);
          ctx.strokeStyle = `rgba(56, 189, 248, ${1 - rWave / 24})`;
          ctx.beginPath();
          ctx.arc(px, 382, rWave, Math.PI * 1.15, Math.PI * 1.85);
          ctx.stroke();
        }
        ctx.fillStyle = pr.id === selectedProbeId ? '#38bdf8' : '#e2e8f0';
        ctx.beginPath();
        ctx.roundRect(px - 5, py - 14, 10, 22, 2);
        ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.font = '11px "IBM Plex Mono", monospace';
        ctx.fillText(`P${pr.id}`, px - 7, py + 24);
      });

      // Right Panel: Subsurface Penetration Cutaway (Duricrust / Hard Soil baseline)
      ctx.fillStyle = '#09111f';
      ctx.fillRect(520, 0, 440, height);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(520, 0);
      ctx.lineTo(520, height);
      ctx.stroke();

      const duricrust = sim.penetration[1];
      const maxScaleCm = Math.max(25, Math.ceil(duricrust.ponceletDepthM * 100 + 8));
      const surfY = 175;
      const cmToPx = 280 / maxScaleCm;

      // Sky above cutaway
      ctx.fillStyle = '#3d1f18';
      ctx.fillRect(520, 52, 440, surfY - 52);

      // Soil strata
      ctx.fillStyle = '#7c3f26';
      ctx.fillRect(520, surfY, 440, height - surfY);
      // 2 - 5 cm Benner sample zone highlight
      ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
      ctx.fillRect(520, surfY + 2 * cmToPx, 440, 3 * cmToPx);
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.7)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(520, surfY + 2 * cmToPx);
      ctx.lineTo(960, surfY + 2 * cmToPx);
      ctx.moveTo(520, surfY + 5 * cmToPx);
      ctx.lineTo(960, surfY + 5 * cmToPx);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#6ee7b7';
      ctx.font = '10px "IBM Plex Mono", monospace';
      ctx.fillText('BENNER 2–5 cm TARGET ZONE', 536, surfY + 3.8 * cmToPx);

      // Probe penetration progress
      const selProbe = frame.probes.find((x) => x.id === selectedProbeId) ?? frame.probes[0];
      const penFrac = selProbe?.status === 'landed' ? 1 : clamp((p - 0.35) / 0.5, 0, 1);
      const depthCm = duricrust.ponceletDepthM * 100 * penFrac;
      const probeLenPx = state.soil.probeLengthM * 100 * cmToPx;
      const tipY = surfY + depthCm * cmToPx;
      const centerX = 740;

      // Surface 2× Coiled-to-Straight Rabbit-Ear Piano-Wire V-Dipole Antenna (±38°)
      const antTopY = Math.min(surfY, tipY - probeLenPx);
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(centerX - 7, antTopY);
      ctx.lineTo(centerX - 38, antTopY - 48);
      ctx.moveTo(centerX + 7, antTopY);
      ctx.lineTo(centerX + 38, antTopY - 48);
      ctx.stroke();
      ctx.fillStyle = '#e879f9';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(centerX + s * 38, antTopY - 48, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // 200mm x 50mm Probe body + conical metal nose + axial auger + 3 spring anchor pins
      ctx.save();
      ctx.translate(centerX, tipY);
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 1.4;
      // Body cylinder
      ctx.fillRect(-16, -probeLenPx, 32, probeLenPx - 20);
      ctx.strokeRect(-16, -probeLenPx, 32, probeLenPx - 20);
      // Metal nose cone
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.moveTo(-16, -20);
      ctx.lineTo(0, 0);
      ctx.lineTo(16, -20);
      ctx.closePath();
      ctx.fill();
      // Axial auger (FR-MIS-025)
      if (penFrac > 0.9) {
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, 22);
        ctx.stroke();
        // Spring anchor interlock pins (FR-MIS-026)
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-16, -34);
        ctx.lineTo(-32, -40);
        ctx.moveTo(16, -34);
        ctx.lineTo(32, -40);
        ctx.stroke();
      }
      ctx.restore();

      // Cutaway header & depth readout
      ctx.fillStyle = '#38bdf8';
      ctx.font = '600 12px "IBM Plex Mono", monospace';
      ctx.fillText(`P${selectedProbeId} SUBSURFACE CUTAWAY (DURICRUST)`, 536, 30);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '12px "IBM Plex Mono", monospace';
      ctx.fillText(`NOSE DEPTH: ${depthCm.toFixed(1)} cm  (YOUNG: ${(duricrust.youngDepthM * 100).toFixed(1)} cm)`, 536, 482);
      ctx.fillText(`PEAK SHOCK: ${duricrust.peakDecelG.toFixed(0)} g₀  |  STOP: ${duricrust.stoppingTimeMs.toFixed(2)} ms`, 536, 502);
    }

    // =========================================================================
    // PHASE 08: SUBSURFACE ASSAY & SiPM PULSE READOUT
    // =========================================================================
    else if (phaseId === 'science') {
      ctx.fillStyle = '#07101c';
      ctx.fillRect(0, 0, width, height);

      const protoLabel =
        state.science.protocol === 'gas-trap'
          ? 'SLIDE 4 · SEALED GAS & TRAP ASSAY (³H₂ / ¹⁴CO, 0.25 cm³, -10..0 °C)'
          : state.science.protocol === 'extract'
            ? 'SLIDE 3 · INCUBATION & EXTRACTION (¹⁴CO₂ / ³H₂O, ~1 g, 0..5 °C)'
            : '2028 ALTERNATE OXIDANT SCREEN (PEROXIDE / SUPEROXIDE / O₂)';

      ctx.fillStyle = '#38bdf8';
      ctx.font = '600 12px "IBM Plex Mono", monospace';
      ctx.fillText(protoLabel, 28, 34);

      // 4 sequential assay stations
      const stages = [
        { name: '01 · AUGER & CAROUSEL', sub: '7-tube ring + ultrasonic mass' },
        { name: '02 · CONTROLS & BLANKS', sub: 'Test vs Heat-Killed vs No-Soil' },
        { name: '03 · DOSE & INCUBATION', sub: `${state.science.enclosureTempC} °C thermal chamber` },
        { name: '04 · SiPM & GAS READOUT', sub: sim.scienceEval.sipmName },
      ];
      const activeIdx = Math.min(3, Math.floor(p * 4));

      stages.forEach((st, i) => {
        const bx = 28 + i * 230;
        const by = 64;
        const active = i === activeIdx;
        ctx.fillStyle = active ? 'rgba(14, 165, 233, 0.16)' : '#0f172a';
        ctx.strokeStyle = active ? '#38bdf8' : '#334155';
        ctx.lineWidth = active ? 2 : 1;
        ctx.beginPath();
        ctx.roundRect(bx, by, 212, 130, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = active ? '#7dd3fc' : '#cbd5e1';
        ctx.font = '600 11px "IBM Plex Mono", monospace';
        ctx.fillText(st.name, bx + 14, by + 26);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '11px "IBM Plex Sans", sans-serif';
        ctx.fillText(st.sub, bx + 14, by + 48);

        // Microfluidic flow particles
        if (i <= activeIdx) {
          for (let k = 0; k < 5; k++) {
            const q = ((p * 4 + k * 0.2) % 1);
            ctx.fillStyle = i === 1 ? '#fbbf24' : '#38bdf8';
            ctx.beginPath();
            ctx.arc(bx + 26 + q * 160, by + 95 + Math.sin(q * Math.PI * 2 + k) * 8, 3.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      });

      // SiPM Scintillation Pulse-Height & Dark-Noise Spectrum Box
      ctx.fillStyle = '#0c1626';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(28, 224, 904, 240, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 12px "IBM Plex Mono", monospace';
      ctx.fillText(
        `ILLUSTRATIVE SiPM PULSE SPECTRUM · ${sim.scienceEval.sipmName.toUpperCase()} @ ${state.science.enclosureTempC} °C (DARK NOISE: ${(sim.scienceEval.sipmDarkCountHz / 1000).toFixed(0)} kHz)`,
        46,
        252
      );

      // Draw animated pulse spectrum bars (Dark pedestal + 3H 18.6 keV peak + 14C 156 keV shoulder)
      const bars = 48;
      const darkScale = clamp(sim.scienceEval.sipmDarkCountHz / 1.5e6, 0.1, 1.4);
      for (let i = 0; i < bars; i++) {
        const bx = 46 + i * 18;
        const normX = i / bars;
        const darkFloor = Math.exp(-normX * 11) * 95 * darkScale;
        const h3Peak = Math.exp(-((normX - 0.28) ** 2) / 0.008) * 65 * (0.6 + 0.4 * Math.sin(pulse + i * 0.2));
        const c14Peak = Math.exp(-((normX - 0.64) ** 2) / 0.025) * 48 * (0.7 + 0.3 * Math.cos(pulse + i * 0.1));
        const bh = clamp(darkFloor + h3Peak + c14Peak, 4, 155);
        ctx.fillStyle = normX < 0.16 ? '#f59e0b' : '#38bdf8';
        ctx.fillRect(bx, 430 - bh, 12, bh);
      }

      ctx.fillStyle = '#fbbf24';
      ctx.font = '11px "IBM Plex Mono", monospace';
      ctx.fillText('NOTE: Illustrative detector response & thermal dark-count scaling; no flight biological detection claimed.', 46, 454);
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
    }

    ctx.restore();
  }, [frame, sim, state, selectedProbeId]);

  const currentPhaseIdx = frame.phase.index;

  return (
    <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
      {/* Phase timeline stepper ribbon */}
      <div className="flex items-center overflow-x-auto border-b border-slate-200 bg-slate-50 px-3 py-2 gap-1">
        {TIMELINE_PHASES.map((ph) => {
          const active = ph.id === frame.phase.id;
          return (
            <button
              key={ph.id}
              type="button"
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
          aria-label="FREYA Mars mission continuous 9-phase physics simulation canvas"
        />

        {/* Compact top-right live telemetry badge inside viewport */}
        <div className="absolute top-3 right-3 bg-slate-950/85 border border-slate-700/80 rounded px-3 py-2 text-xs font-mono text-slate-200 tabular-nums pointer-events-none hidden sm:block">
          <div className="text-sky-400 font-semibold">{frame.phase.title}</div>
          <div className="mt-1 text-slate-300">
            T+{frame.physicalTimeSec.toFixed(1)} s · {frame.capsuleStatus}
          </div>
          <div className="mt-0.5 text-slate-400">
            N₂ Tank: {frame.gasRemainingBar.toFixed(1)} bar · Config {state.configKey}
          </div>
        </div>
      </div>

      {/* Playback controls & continuous scrubber */}
      <div className="p-4 border-t border-slate-200 bg-white space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPlaying((v) => !v)}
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
              aria-label="Previous phase"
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
              aria-label="Next phase"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setNormTime(0)}
              className="p-1.5 text-slate-600 hover:text-slate-900 border border-slate-200 rounded hover:bg-slate-50"
              aria-label="Restart timeline"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <div className="flex items-center gap-1 ml-2 bg-slate-100 p-0.5 rounded">
              {[0.5, 1, 2, 4].map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => setSpeed(sp)}
                  className={`px-2 py-1 text-xs font-mono rounded transition-colors ${
                    speed === sp ? 'bg-white text-slate-900 shadow-sm font-semibold' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {sp}×
                </button>
              ))}
            </div>
          </div>

          {/* Probe Focus Selector */}
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500 font-medium">Focus Probe:</span>
            <div className="flex items-center gap-1">
              {Array.from({ length: state.mission.count }, (_, idx) => idx + 1).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSelectedProbeId(id)}
                  className={`px-2 py-1 font-mono rounded border text-xs transition-colors ${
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
        </div>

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
            aria-label="Continuous mission timeline scrubber"
          />
          <span className="text-xs font-mono text-slate-700 tabular-nums w-24 text-right">
            T+{frame.physicalTimeSec.toFixed(0)} s
          </span>
        </div>

        {/* Phase explanation & heritage reference */}
        <div className="flex flex-wrap items-baseline justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
          <p className="text-slate-700 leading-relaxed max-w-3xl">{frame.phase.summary}</p>
          <span className="text-slate-500 font-mono">Heritage: {frame.phase.heritageRef}</span>
        </div>

        {/* 13-bit Cumulative Status Word */}
        <div className="pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-medium text-slate-600">
              Cumulative Telemetry Status Word ({frame.statusBits.length}-bit Frame · Config {state.configKey})
            </span>
            <span className="text-xs font-mono text-slate-500">
              {frame.statusBits.filter(Boolean).length}/{frame.statusBits.length} bits latched
            </span>
          </div>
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
        </div>
      </div>
    </div>
  );
};
