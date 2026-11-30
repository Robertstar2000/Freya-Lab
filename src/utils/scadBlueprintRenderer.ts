import type {
  FlightSimulationResult,
  FreyaSimulationState,
  ScadViewMode,
} from '../types/freya';
import { getCotsImage, getCotsItemsForView } from './cotsPwbAssets';

export interface BlueprintOverlayFlags {
  formulas: boolean;
  comments: boolean;
  massAndN2: boolean;
}

interface LeaderItem {
  tx: number;
  ty: number;
  lines: string[];
  accent: string;
}

export function computeTotalStackHeightMm(
  state: FreyaSimulationState,
  sim: FlightSimulationResult
): number {
  // Exact axial span from bottom apex of 70° heat shield (z = 0)
  // through 3× male-to-female REM latch interface at z = capsuleHeightMm to top exit plane of de-orbit bell nozzle (+28 mm above skirt)
  return sim.scadDerived.capsuleHeightMm + state.scad.reentryModuleHeightMm + 28;
}

export function computeLiveReentryMetrics(
  state: FreyaSimulationState,
  sim: FlightSimulationResult
) {
  const { scad } = state;
  const duricrust = sim.penetration[1] ?? sim.penetration[0];
  const peakQWm2 = sim.entry?.peakQTotal ?? 180000;
  const peakDecelG = sim.entry?.peakDecelG ?? 4.5;
  const extMach = sim.entry?.extractionMach ?? 1.14;
  const extQPa = sim.entry?.extractionQPa ?? 135;
  const bulkTempC = sim.thermalSoak?.peakBulkC ?? 100;
  const remTpsMm = sim.thermalSoak?.minRemainingMm ?? 19.5;
  const recMm = sim.thermalSoak?.centerRecessionMm ?? 10.0;
  const heatLoadMJm2 = sim.thermalSoak?.heatLoadCenterMJm2 ?? 9.5;
  const missKm = sim.target?.best.missKm ?? 6.2;
  const waitOrbits = sim.target?.best.orbitsElapsed ?? 14;
  const duricrustCm = (duricrust?.ponceletDepthM ?? 0.12) * 100;
  const youngCm = (duricrust?.youngDepthM ?? 0.14) * 100;
  const impactSpeed = duricrust?.impactSpeedMps ?? 49.0;
  const impactShockG = duricrust?.peakDecelG ?? 706;
  const stopMs = duricrust?.stoppingTimeMs ?? 5.1;
  const n2RawG = sim.massBudget.n2NeededManeuverKg * 1000;
  const n2UsableG = sim.massBudget.n2UsableWith20PctKg * 1000;
  const n2HeelG = sim.massBudget.n2ResidualHeelKg * 1000;
  const n2TotalG = sim.massBudget.n2TotalRequiredKg * 1000;
  const entryV = sim.coast.entryV;
  const fpaDeg = sim.coast.flightPathDeg;
  const beta = sim.screening.ballisticCoeff;
  const circV = sim.screening.circularV;
  const hubEngageMm =
    Math.min(scad.driveHubZMm + scad.driveHubHeightMm, scad.augerLengthMm - scad.augerStrokeMm) -
    scad.driveHubZMm;
  const totalStackHeightMm = computeTotalStackHeightMm(state, sim);

  return {
    peakQWm2,
    peakDecelG,
    extMach,
    extQPa,
    bulkTempC,
    remTpsMm,
    recMm,
    heatLoadMJm2,
    missKm,
    waitOrbits,
    duricrustCm,
    youngCm,
    impactSpeed,
    impactShockG,
    stopMs,
    n2RawG,
    n2UsableG,
    n2HeelG,
    n2TotalG,
    entryV,
    fpaDeg,
    beta,
    circV,
    hubEngageMm,
    totalStackHeightMm,
  };
}

export function buildReentryGates(
  state: FreyaSimulationState,
  sim: FlightSimulationResult
) {
  const { configKey, mission: m, flight: f, entryDesign: ed } = state;
  const derived = sim.scadDerived;
  const liveMetrics = computeLiveReentryMetrics(state, sim);

  return [
    {
      gate: 'GATE 01',
      title: 'Host Orbiter Separation',
      req: 'FR-MIS-017',
      formula: 'm_sep = m_wet · Δv_sep / (I_sp · g₀)',
      live: `m_wet=${m.wetKg.toFixed(1)} kg, Δv=${f.separationDv} m/s, 4×${f.jetN} N N₂ -> ${(sim.gas.sepKg * 1000).toFixed(2)} g in ${sim.gas.sepSec.toFixed(1)} s (${f.separationClearanceM} m clear)`,
      comment:
        'Four axial cold-gas N₂ thrusters back FREYA clear of the rideshare host without plume contamination or pyro shock.',
    },
    {
      gate: 'GATE 02',
      title: '90° Retro Slew, 180° Heat-Shield Slew & Right-Sized N₂',
      req: 'FR-MIS-018/019',
      formula: 'α = 2·F_jet·L / I_veh ;  m_N2,tot = 1.20·Σm_man / (e^(-λ·2d) - P_min/P₀)',
      live: `Raw ${liveMetrics.n2RawG.toFixed(2)} g -> +20% usable ${liveMetrics.n2UsableG.toFixed(2)} g + ${liveMetrics.n2HeelG.toFixed(2)} g heel = ${liveMetrics.n2TotalG.toFixed(2)} g (${sim.gas.effectiveTankLitres.toFixed(4)} L)`,
      comment:
        'Bang-bang thruster couples slew 90° for retrograde alignment and 180° after burn; dual COPVs are sized directly to needed + 20% margin + 20 bar regulator heel.',
    },
    {
      gate: 'GATE 03',
      title: 'Hohmann De-Orbit Burn & Orbital Phasing',
      req: 'FR-MIS-022/023',
      formula: 'Δv = √(μ/r_a) - √(μ(2/r_a - 2/(r_a+r_p))) ;  m_p = m₀(1 - e^(-Δv/(I_sp·g₀)))',
      live: `Δv_req=${sim.requiredDv.toFixed(2)} m/s, Δv_deliv=${sim.deliveredDv.toFixed(2)} m/s, m_prop=${sim.propellantUsedKg.toFixed(3)} kg | Orbit ${liveMetrics.waitOrbits} -> Miss ${liveMetrics.missKm.toFixed(1)} km`,
      comment:
        `Wait-orbit phasing matches Mars sidereal rotation (ω_M = 7.088e-5 rad/s) to hit the target site within the ${f.targetToleranceKm} km corridor using a ${configKey === 'A' ? 'solid motor' : 'throttlable hybrid engine'}.`,
    },
    {
      gate: 'GATE 04',
      title: 'Passive 70° Sphere-Cone Hypersonic Entry & Static Stability',
      req: 'FR-CAP-HW-001',
      formula: 'β = m_entry / (C_D · A) ;  x_cg/D <= min(x_NP) - 3σ_NP - 0.05D',
      live: `EI 125 km @ ${liveMetrics.entryV.toFixed(0)} m/s, γ=${liveMetrics.fpaDeg.toFixed(2)}° | β=${liveMetrics.beta.toFixed(1)} kg/m² | CG ${ed.cgD.toFixed(3)}D <= ${sim.cgStability.maxCgD.toFixed(3)}D`,
      comment:
        'Viking/Pathfinder/MSL heritage 70° sphere-cone maintains passive aerodynamic pitch stability through hypersonic, supersonic, and transonic regimes with zero active RCS after module jettison.',
    },
    {
      gate: 'GATE 05',
      title: 'Sutton-Graves Convective + Tauber-Sutton Radiative TPS Soak',
      req: 'FR-CAP-HW-002',
      formula: 'q_conv = 1.9027e-4·√(ρ/R_n)·v³ ;  q_net = q_in - εσ(T_s⁴-T_bg⁴) - 2k(T_s-T_b)/t_rem',
      live: `q_pk=${(liveMetrics.peakQWm2 / 1e4).toFixed(2)} W/cm² (${liveMetrics.peakDecelG.toFixed(2)} g₀) | ${derived.tpsAxialThicknessMm.toFixed(0)} mm SLA-561V -> T_b=${liveMetrics.bulkTempC.toFixed(1)} °C, Rem=${liveMetrics.remTpsMm.toFixed(1)} mm`,
      comment:
        `SLA-561V ablator absorbs ${liveMetrics.heatLoadMJm2.toFixed(2)} MJ/m² integrated heat load with ${liveMetrics.recMm.toFixed(1)} mm char recession while keeping inner CFRP bondline below ${ed.bulkLimitC} °C.`,
    },
    {
      gate: 'GATE 06',
      title: 'Supersonic DGB Parachute Extraction & Aeroshell Separation',
      req: 'FR-CAP-HW-006',
      formula: 'q = ½·ρ(h)·v_air² ;  M = v_air / √(γ_CO2 · R_CO2 · T(h))',
      live: `h_ext=${(f.extractionAltM / 1000).toFixed(1)} km: M=${liveMetrics.extMach.toFixed(2)} (<=2.2), q=${liveMetrics.extQPa.toFixed(0)} Pa | ${m.pcmChuteM.toFixed(1)} m DGB canopy`,
      comment:
        'Mortar deploys the Disk-Gap-Band canopy inside the Mars Pathfinder / MSL qualification envelope, extracting the Rohacell-31 carrier cleanly through the aft bore (SCAD-05).',
    },
    {
      gate: 'GATE 07',
      title: 'Sequential Probe Release, Poncelet Penetration & Auger Sampling',
      req: 'FR-MIS-025..031',
      formula: 'z_P = (m / 2B)·ln(1 + B·v_n² / A_b) ;  a_peak = (A_b + B·v_n²) / (m·g₀)',
      live: `${m.count}× ${m.probeKg.toFixed(1)} kg (${m.probeChuteM.toFixed(2)} m drogue) @ ${liveMetrics.impactSpeed.toFixed(1)} m/s -> z_P=${liveMetrics.duricrustCm.toFixed(2)} cm, ${liveMetrics.impactShockG.toFixed(0)} g₀`,
      comment:
        'Stepped Ø65/Ø100 mm CFRP probes embed in Martian duricrust (2–20 cm window), seating 3× integral R=50 mm steel harpoon fins below the surface for passive torque/pullout stability while the 10 mm auger samples Benner’s 2–5 cm zone.',
    },
    {
      gate: 'GATE 08',
      title: '400 MHz Electra UHF Proximity Relay & 72 h Surface Power',
      req: 'FR-PRB-HW-003/007',
      formula: 'P_rx = EIRP + G_rx - [32.44 + 20·log₁₀(f_MHz) + 20·log₁₀(d_km)] - L_atm',
      live: `Range ${m.rangeKm} km -> Margin +${sim.linkEval.linkMarginDb.toFixed(1)} dB @ ${sim.linkEval.dataRateKbps} kbps | ${sim.scienceEval.totalEnergyRequiredWh.toFixed(1)} / ${m.energyWh} Wh used`,
      comment:
        'Shroud-integrated piano-wire UHF antenna relays compressed SiPM scintillation counts and ultrasonic mass assays to overhead Mars orbiters (MRO/TGO) across 1–5 sols.',
    },
  ];
}

export function renderScadBlueprintToCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  viewMode: ScadViewMode,
  state: FreyaSimulationState,
  sim: FlightSimulationResult,
  overlays: BlueprintOverlayFlags
): void {
  const derived = sim.scadDerived;
  const { scad, configKey, mission: m, flight: f, entryDesign: ed } = state;
  const passCount = derived.assertions.filter((a) => a.passed).length;
  const liveMetrics = computeLiveReentryMetrics(state, sim);
  const printScaleFactor = 200 / liveMetrics.totalStackHeightMm;

  // =========================================================================
  // SHARED ENGINEERING BLUEPRINT ENGINE (Collision-Free Layout + Crisp Fonts)
  // =========================================================================
  ctx.fillStyle = '#08101c';
  ctx.fillRect(0, 0, w, h);

  // Subtle schematic background grid (replaced by calibrated mm grid on orthographic CAD views)
  if (viewMode === 'reentry2d') {
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.04)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx < w; gx += 18) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }
    for (let gy = 0; gy < h; gy += 18) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
    for (let gx = 0; gx < w; gx += 72) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }
    for (let gy = 0; gy < h; gy += 72) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }
  }

  const pad = 10;
  const headerH = 22;
  const contentTop = pad + headerH + 8;
  const titleBlockW = Math.min(254, w * 0.25);
  const titleBlockH = 72;

  // Sheet outer & inner border
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
  ctx.lineWidth = 1.1;
  ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 0.7;
  ctx.strokeRect(pad + 3, pad + 3, w - (pad + 3) * 2, h - (pad + 3) * 2);

  const fillHatch = (
    pathFn: () => void,
    angleDeg: number,
    spacing: number,
    color: string,
    cross = false
  ) => {
    ctx.save();
    ctx.beginPath();
    pathFn();
    ctx.clip();
    ctx.strokeStyle = color;
    ctx.lineWidth = 0.8;
    const diag = Math.hypot(w, h);
    const drawAngle = (deg: number) => {
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate((deg * Math.PI) / 180);
      for (let x = -diag; x <= diag; x += spacing) {
        ctx.beginPath();
        ctx.moveTo(x, -diag);
        ctx.lineTo(x, diag);
        ctx.stroke();
      }
      ctx.restore();
    };
    drawAngle(angleDeg);
    if (cross) drawAngle(angleDeg + 90);
    ctx.restore();
  };

  const drawCapsulePath = (x: number, y: number, rw: number, rh: number) => {
    const r = Math.max(1, Math.min(rw, rh) / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + rw - r, y);
    ctx.arcTo(x + rw, y, x + rw, y + r, r);
    ctx.lineTo(x + rw, y + rh - r);
    ctx.arcTo(x + rw, y + rh, x + rw - r, y + rh, r);
    ctx.lineTo(x + r, y + rh);
    ctx.arcTo(x, y + rh, x, y + rh - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  };

  const drawHeaderBar = (leftTitle: string, rightSub: string) => {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fillRect(pad + 4, pad + 4, w - (pad + 4) * 2, headerH);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(pad + 4, pad + 4 + headerH);
    ctx.lineTo(w - pad - 4, pad + 4 + headerH);
    ctx.stroke();
    ctx.fillStyle = '#f1f5f9';
    ctx.font = '600 9.5px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(leftTitle, pad + 12, pad + 4 + headerH / 2);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '8.5px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(rightSub, w - pad - 12, pad + 4 + headerH / 2);
    ctx.restore();
  };

  // Reusable Bare FR-4 PWB cross-section renderer (no enclosure, visible SMD ICs, gold ENIG pads & 3D-printed CF-PEEK standoffs)
  const drawBarePwbEdge = (
    x: number,
    y: number,
    pw: number,
    ph: number,
    label: string,
    accent = '#34d399',
    showStandoffs = true
  ) => {
    ctx.save();
    // 3D-printed CF-PEEK hex standoffs & orange silicone shock-isolation grommets (ZERO interior metal)
    if (showStandoffs) {
      const sOff = Math.min(6, pw * 0.14);
      for (const sx of [x + sOff, x + pw - sOff]) {
        ctx.fillStyle = '#1e293b'; // 3D-printed CF-PEEK hex standoff
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 0.6;
        ctx.fillRect(sx - 2.0, y + ph, 4.0, 5.5);
        ctx.strokeRect(sx - 2.0, y + ph, 4.0, 5.5);
        ctx.fillStyle = '#f97316'; // silicone vibration damper grommet
        ctx.fillRect(sx - 3.2, y + ph - 0.5, 6.4, 2.2);
        ctx.fillStyle = '#334155'; // Black PEEK snap-lock pin head (no metal bolt)
        ctx.fillRect(sx - 2.2, y - 2.2, 4.4, 2.2);
      }
    }
    // Bare green FR-4 substrate (no housing/enclosure)
    const pcbH = Math.max(3.5, Math.min(5.5, ph * 0.42));
    const pcbY = y + ph - pcbH;
    ctx.fillStyle = '#15803d';
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 0.85;
    ctx.fillRect(x, pcbY, pw, pcbH);
    ctx.strokeRect(x, pcbY, pw, pcbH);
    // Gold ENIG pads along top copper layer
    ctx.fillStyle = '#facc15';
    const padStep = Math.max(5, pw / 9);
    for (let px = x + 3; px < x + pw - 3; px += padStep) {
      ctx.fillRect(px, pcbY - 0.7, 2.2, 1.2);
    }
    // Bare SMD QFN ICs & passives on top of PWB
    const icH = Math.max(2.6, ph - pcbH);
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.6;
    ctx.fillRect(x + pw * 0.22, pcbY - icH, pw * 0.24, icH);
    ctx.strokeRect(x + pw * 0.22, pcbY - icH, pw * 0.24, icH);
    ctx.fillStyle = '#334155';
    ctx.fillRect(x + pw * 0.56, pcbY - icH * 0.78, pw * 0.18, icH * 0.78);
    // Label above/on PWB
    if (label && pw > 30) {
      ctx.fillStyle = accent;
      ctx.font = '700 6.2px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(label, x + pw / 2, y - 2.6, pw + 16);
    }
    ctx.restore();
  };

  const drawTitleBlock = (title: string, dwgNo: string, line1: string, line2: string) => {
    const bw = titleBlockW;
    const bh = titleBlockH;
    const bx = w - pad - 4 - bw;
    const by = h - pad - 4 - bh;
    ctx.save();

    // 1. Bottom-Left Photorealistic International COTS Bare-PWB & Mounting Hardware Strip (ALL SCAD DRAWINGS)
    const stripX = pad + 4;
    const stripW = bx - stripX - 6;
    const items = getCotsItemsForView(viewMode, configKey);
    if (stripW > 260 && items.length > 0) {
      ctx.fillStyle = 'rgba(8, 16, 28, 0.96)';
      ctx.fillRect(stripX, by, stripW, bh);
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
      ctx.lineWidth = 0.95;
      ctx.strokeRect(stripX, by, stripW, bh);

      // Header bar for COTS Bare-PWB Strip
      ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
      ctx.fillRect(stripX, by, stripW, 13);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.beginPath();
      ctx.moveTo(stripX, by + 13);
      ctx.lineTo(stripX + stripW, by + 13);
      ctx.stroke();
      ctx.fillStyle = '#34d399';
      ctx.font = '700 7px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        `VIEW-RELEVANT COTS BARE-PWB & SEMI-COTS HARDWARE — CONFIG ${configKey} (UNENCLOSED PWBs + STRUCTURAL MOUNTS)`,
        stripX + 6,
        by + 6.8,
        stripW - 12
      );

      const cellW = stripW / items.length;
      const thumbH = bh - 18;
      const thumbW = Math.round(thumbH * 1.62);
      items.forEach((item, idx) => {
        const cx0 = stripX + idx * cellW;
        if (idx > 0) {
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
          ctx.beginPath();
          ctx.moveTo(cx0, by + 13);
          ctx.lineTo(cx0, by + bh);
          ctx.stroke();
        }
        const ix = cx0 + 4;
        const iy = by + 15.5;
        const img = getCotsImage(item.id);
        if (img) {
          ctx.save();
          const thumbGrad = ctx.createRadialGradient(
            ix + thumbW / 2,
            iy + thumbH / 2,
            thumbH * 0.1,
            ix + thumbW / 2,
            iy + thumbH / 2,
            thumbW * 0.65
          );
          thumbGrad.addColorStop(0, '#1e293b');
          thumbGrad.addColorStop(1, '#09111f');
          ctx.fillStyle = thumbGrad;
          ctx.fillRect(ix, iy, thumbW, thumbH);
          ctx.beginPath();
          ctx.rect(ix, iy, thumbW, thumbH);
          ctx.clip();
          const imgAspect = (img.naturalWidth || 16) / (img.naturalHeight || 9);
          const boxAspect = thumbW / thumbH;
          let dw = thumbW;
          let dh = thumbH;
          if (imgAspect > boxAspect) {
            dh = thumbW / imgAspect;
          } else {
            dw = thumbH * imgAspect;
          }
          const dx = ix + (thumbW - dw) / 2;
          const dy = iy + (thumbH - dh) / 2;
          ctx.drawImage(img, dx, dy, dw, dh);
          ctx.restore();
          ctx.strokeStyle = item.accent;
          ctx.lineWidth = 0.8;
          ctx.strokeRect(ix, iy, thumbW, thumbH);
        } else {
          // Instant crisp bare-PWB procedural fallback while photo loads
          ctx.fillStyle = '#0c1624';
          ctx.fillRect(ix, iy, thumbW, thumbH);
          drawBarePwbEdge(ix + 6, iy + thumbH * 0.42, thumbW - 12, thumbH * 0.36, '', item.accent, true);
          ctx.strokeStyle = item.accent;
          ctx.lineWidth = 0.8;
          ctx.strokeRect(ix, iy, thumbW, thumbH);
        }

        const tx = ix + thumbW + 5;
        const tMaxW = Math.max(40, cellW - thumbW - 12);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = item.accent;
        ctx.font = '700 7.2px "IBM Plex Mono", monospace';
        ctx.fillText(item.shortTitle, tx, iy + 1, tMaxW);

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '6.4px "IBM Plex Mono", monospace';
        ctx.fillText(item.originPart, tx, iy + 12, tMaxW);

        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(item.pwbSpec, tx, iy + 23, tMaxW);

        ctx.fillStyle = '#94a3b8';
        ctx.fillText(`MTG: ${item.mountingSpec}`, tx, iy + 34, tMaxW);

        ctx.fillStyle = '#7dd3fc';
        const massTxt = item.massG >= 1000 ? `${(item.massG / 1000).toFixed(2)} kg` : `${item.massG} g`;
        ctx.fillText(`[${item.category}] ${item.dimsMm} · ${massTxt}`, tx, iy + 45, tMaxW);
      });
    }

    // 2. Bottom-Right ASME Engineering Title Block
    ctx.fillStyle = 'rgba(8, 16, 28, 0.96)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.52)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.beginPath();
    ctx.moveTo(bx, by + 17);
    ctx.lineTo(bx + bw, by + 17);
    ctx.moveTo(bx, by + 35);
    ctx.lineTo(bx + bw, by + 35);
    ctx.moveTo(bx, by + 53);
    ctx.lineTo(bx + bw, by + 53);
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 8.2px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, bx + 6, by + 9, bw - 82);
    ctx.fillStyle = '#fb923c';
    ctx.textAlign = 'right';
    ctx.fillText(dwgNo, bx + bw - 6, by + 9);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '7.6px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(line1, bx + 6, by + 26.5, bw - 12);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(line2, bx + 6, by + 44.5, bw - 12);
    ctx.fillStyle = '#34d399';
    ctx.font = '700 6.8px "IBM Plex Mono", monospace';
    ctx.fillText("ALL ELECTRONICS: BARE FR-4 PWB + M2.5/M3 STANDOFFS", bx + 6, by + 62.5, bw - 12);
    ctx.restore();
  };

  const drawDimArrow = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    text: string,
    color = '#94a3b8',
    extLen = 0,
    labelOffsetPx = 0
  ) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 0.85;
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const nx = -Math.sin(ang);
    const ny = Math.cos(ang);
    if (extLen !== 0) {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
      ctx.beginPath();
      ctx.moveTo(x1 - nx * extLen, y1 - ny * extLen);
      ctx.lineTo(x1 + nx * (extLen > 0 ? 3.5 : -3.5), y1 + ny * (extLen > 0 ? 3.5 : -3.5));
      ctx.moveTo(x2 - nx * extLen, y2 - ny * extLen);
      ctx.lineTo(x2 + nx * (extLen > 0 ? 3.5 : -3.5), y2 + ny * (extLen > 0 ? 3.5 : -3.5));
      ctx.stroke();
      ctx.strokeStyle = color;
    }
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    const head = 4.2;
    for (const [px, py, a] of [
      [x1, y1, ang],
      [x2, y2, ang + Math.PI],
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.cos(a + 0.38) * head, py + Math.sin(a + 0.38) * head);
      ctx.lineTo(px + Math.cos(a - 0.38) * head, py + Math.sin(a - 0.38) * head);
      ctx.closePath();
      ctx.fill();
    }
    ctx.font = '8px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const mx = (x1 + x2) / 2 + nx * labelOffsetPx;
    const my = (y1 + y2) / 2 + ny * labelOffsetPx;
    const metrics = ctx.measureText(text);
    ctx.fillStyle = 'rgba(8, 16, 28, 0.94)';
    ctx.fillRect(mx - metrics.width / 2 - 2.5, my - 5, metrics.width + 5, 10);
    ctx.fillStyle = color;
    ctx.fillText(text, mx, my);
    ctx.restore();
  };

  // Compact dimension summary box (strictly in empty left corner where specified)
  const drawDimSummaryBox = (x: number, y: number, bw: number, title: string, rows: [string, string][]) => {
    const rowH = 10.5;
    const bh = 18 + rows.length * rowH + 4;
    ctx.save();
    ctx.fillStyle = 'rgba(8, 16, 28, 0.92)';
    ctx.fillRect(x, y, bw, bh);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.36)';
    ctx.lineWidth = 0.85;
    ctx.strokeRect(x, y, bw, bh);
    ctx.fillStyle = '#fb923c';
    ctx.font = '700 8px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(title, x + 6, y + 4, bw - 12);
    rows.forEach(([k, v], i) => {
      const ry = y + 16 + i * rowH;
      ctx.font = '7.8px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#94a3b8';
      ctx.textAlign = 'left';
      ctx.fillText(k, x + 6, ry, bw * 0.56);
      ctx.fillStyle = '#f1f5f9';
      ctx.textAlign = 'right';
      ctx.fillText(v, x + bw - 6, ry, bw * 0.44);
    });
    ctx.restore();
    return bh;
  };

  // Automated collision-free callout column solver
  const drawLeaderColumn = (
    items: LeaderItem[],
    colX: number,
    align: 'left' | 'right',
    minY: number,
    maxY: number,
    maxTextW: number
  ) => {
    if (items.length === 0) return;
    const lineH = 10.2;
    const gapY = 7;
    const sorted = [...items].sort((a, b) => a.ty - b.ty);
    const heights = sorted.map((it) => it.lines.length * lineH + gapY);
    const ys = sorted.map((it, idx) => it.ty - (it.lines.length * lineH) / 2 + idx * 0.01);

    for (let i = 0; i < sorted.length; i++) {
      const floor = i === 0 ? minY : ys[i - 1] + heights[i - 1];
      if (ys[i] < floor) ys[i] = floor;
    }
    const last = sorted.length - 1;
    if (ys[last] + heights[last] > maxY) {
      ys[last] = maxY - heights[last];
      for (let i = last - 1; i >= 0; i--) {
        const ceil = ys[i + 1] - heights[i];
        if (ys[i] > ceil) ys[i] = ceil;
      }
    }

    const shelf = align === 'left' ? 11 : -11;
    const elbowOffset = align === 'left' ? -9 : 9;

    sorted.forEach((it, idx) => {
      const anchorY = ys[idx] + 4.5;
      ctx.save();
      ctx.strokeStyle = it.accent;
      ctx.fillStyle = it.accent;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.arc(it.tx, it.ty, 2, 0, Math.PI * 2);
      ctx.fill();

      const kneeX = colX + elbowOffset;
      ctx.beginPath();
      ctx.moveTo(it.tx, it.ty);
      ctx.lineTo(kneeX, anchorY);
      ctx.lineTo(colX + shelf, anchorY);
      ctx.stroke();

      const textX = colX + shelf + (align === 'left' ? 4 : -4);
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
      it.lines.forEach((line, lIdx) => {
        ctx.fillStyle = lIdx === 0 ? it.accent : '#94a3b8';
        ctx.font =
          lIdx === 0
            ? '600 8.3px "IBM Plex Mono", monospace'
            : '7.8px "IBM Plex Mono", monospace';
        ctx.fillText(line, textX, anchorY + lIdx * lineH, maxTextW);
      });
      ctx.restore();
    });
  };

  const drawCgSymbol = (x: number, y: number, r: number, label: string, align: 'left' | 'right' = 'left') => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = '#08101c';
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, r, 0, Math.PI / 2);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, r, Math.PI, (3 * Math.PI) / 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = '600 8px "IBM Plex Mono", monospace';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(label, align === 'left' ? x + r + 4 : x - r - 4, y);
    ctx.restore();
  };

  const drawNpSymbol = (x: number, y: number, r: number, label: string, align: 'left' | 'right' = 'left') => {
    ctx.save();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r, y);
    ctx.lineTo(x, y + r);
    ctx.lineTo(x - r, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.font = '600 8px "IBM Plex Mono", monospace';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(label, align === 'left' ? x + r + 4 : x - r - 4, y);
    ctx.restore();
  };

  const drawSubPanelFrame = (x: number, y: number, pw: number, ph: number, title: string, accent = '#94a3b8') => {
    ctx.save();
    ctx.fillStyle = 'rgba(11, 19, 34, 0.55)';
    ctx.fillRect(x, y, pw, ph);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, pw, ph);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fillRect(x, y, pw, 18);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.beginPath();
    ctx.moveTo(x, y + 18);
    ctx.lineTo(x + pw, y + 18);
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.font = '700 8.3px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, x + 7, y + 9.5, pw - 14);
    ctx.restore();
  };

  // Calibrated true-to-scale millimeter grid (anchored at exact physical datum originX, originY)
  const drawCalibratedMmGrid = (
    originX: number,
    originY: number,
    pxPerMm: number,
    minorMm: number,
    majorMm: number,
    clipX = pad + 4,
    clipY = pad + headerH + 4,
    clipW = w - (pad + 4) * 2,
    clipH = h - pad - headerH - 8
  ) => {
    if (!Number.isFinite(pxPerMm) || pxPerMm <= 0) return;
    const minorStep = minorMm * pxPerMm;
    const majorStep = majorMm * pxPerMm;
    ctx.save();
    ctx.beginPath();
    ctx.rect(clipX, clipY, clipW, clipH);
    ctx.clip();

    if (minorStep >= 8) {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.05)';
      ctx.lineWidth = 0.75;
      const startX = originX - Math.ceil((originX - clipX) / minorStep) * minorStep;
      for (let x = startX; x <= clipX + clipW; x += minorStep) {
        ctx.beginPath();
        ctx.moveTo(x, clipY);
        ctx.lineTo(x, clipY + clipH);
        ctx.stroke();
      }
      const startY = originY - Math.ceil((originY - clipY) / minorStep) * minorStep;
      for (let y = startY; y <= clipY + clipH; y += minorStep) {
        ctx.beginPath();
        ctx.moveTo(clipX, y);
        ctx.lineTo(clipX + clipW, y);
        ctx.stroke();
      }
    }

    if (majorStep >= 14) {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
      ctx.lineWidth = 0.85;
      const startX = originX - Math.ceil((originX - clipX) / majorStep) * majorStep;
      for (let x = startX; x <= clipX + clipW; x += majorStep) {
        ctx.beginPath();
        ctx.moveTo(x, clipY);
        ctx.lineTo(x, clipY + clipH);
        ctx.stroke();
      }
      const startY = originY - Math.ceil((originY - clipY) / majorStep) * majorStep;
      for (let y = startY; y <= clipY + clipH; y += majorStep) {
        ctx.beginPath();
        ctx.moveTo(clipX, y);
        ctx.lineTo(clipX + clipW, y);
        ctx.stroke();
      }
    }
    ctx.restore();
  };

  // True-scale graphic bar (1:1 isotropic X = Y scale verification)
  const drawGraphicScaleBar = (x: number, y: number, pxPerMm: number, totalMm: number, gridMajorMm: number) => {
    const barW = totalMm * pxPerMm;
    const halfW = barW / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(8, 16, 28, 0.92)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.36)';
    ctx.lineWidth = 0.85;
    const boxW = Math.max(barW + 24, 152);
    ctx.fillRect(x, y, boxW, 30);
    ctx.strokeRect(x, y, boxW, 30);

    const bx = x + 10;
    const by = y + 12;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(bx, by, halfW, 4);
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(bx + halfW, by, halfW, 4);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(bx, by, barW, 4);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '7px "IBM Plex Mono", monospace';
    ctx.textBaseline = 'bottom';
    ctx.textAlign = 'left';
    ctx.fillText('0', bx, by - 1.5);
    ctx.textAlign = 'center';
    ctx.fillText(`${totalMm / 2}`, bx + halfW, by - 1.5);
    ctx.textAlign = 'right';
    ctx.fillText(`${totalMm} mm`, bx + barW, by - 1.5);

    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`TRUE 1:1 (X=Y) · GRID ${gridMajorMm} mm`, bx, by + 6.5, boxW - 16);
    ctx.restore();
  };

  // Shared Reentry Module Structural Helpers:
  // Top View: Equilateral Triangular Space Frame (vertices at 0°, 120°, 240°)
  // Side / Front Elevation: 3 Square X-Braced Space-Frame Truss Bays (max stiffness, minimum mass)
  const drawRemSideSpaceFrames = (
    cxFrame: number,
    topY: number,
    totalW: number,
    totalH: number,
    tubeW = 3.2
  ) => {
    const bayW = totalW / 3;
    const x0 = cxFrame - totalW / 2;
    ctx.save();
    // Subtle open truss interior tint
    ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
    ctx.fillRect(x0, topY, totalW, totalH);
    // 3 Square Space-Frame Bays with X-bracing diagonal struts
    for (let b = 0; b < 3; b++) {
      const bx = x0 + b * bayW;
      // Diagonal X-bracing tubes
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.72)';
      ctx.lineWidth = Math.max(1.1, tubeW * 0.55);
      ctx.beginPath();
      ctx.moveTo(bx + 1, topY + 1);
      ctx.lineTo(bx + bayW - 1, topY + totalH - 1);
      ctx.moveTo(bx + bayW - 1, topY + 1);
      ctx.lineTo(bx + 1, topY + totalH - 1);
      ctx.stroke();
      // Square outer tubular bay perimeter
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = Math.max(1.6, tubeW);
      ctx.strokeRect(bx, topY, bayW, totalH);
    }
    // Corner gusset node pins (top & bottom chords)
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 0.7;
    for (let b = 0; b <= 3; b++) {
      const nx = x0 + b * bayW;
      for (const ny of [topY, topY + totalH]) {
        ctx.beginPath();
        ctx.arc(nx, ny, Math.max(2.1, tubeW * 0.72), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  };

  const drawRemTopTriangleFrame = (
    cxTri: number,
    cyTri: number,
    circumR: number,
    chordW = 3.6
  ) => {
    // 3 vertices at 0°, 120°, 240° (matching the 120° cold-gas RCS triad)
    const verts = [0, 120, 240].map((deg) => {
      const a = -(deg * Math.PI) / 180;
      return { x: cxTri + Math.cos(a) * circumR, y: cyTri + Math.sin(a) * circumR, a };
    });
    const innerR = circumR * 0.86;
    const innerVerts = [0, 120, 240].map((deg) => {
      const a = -(deg * Math.PI) / 180;
      return { x: cxTri + Math.cos(a) * innerR, y: cyTri + Math.sin(a) * innerR };
    });
    ctx.save();
    // Subtle translucent triangular truss deck
    ctx.fillStyle = 'rgba(100, 116, 139, 0.16)';
    ctx.beginPath();
    ctx.moveTo(verts[0].x, verts[0].y);
    ctx.lineTo(verts[1].x, verts[1].y);
    ctx.lineTo(verts[2].x, verts[2].y);
    ctx.closePath();
    ctx.fill();
    // 3-arm Y-spider structural struts from center to triangle vertices
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = Math.max(2.0, chordW * 0.85);
    for (const v of verts) {
      ctx.beginPath();
      ctx.moveTo(cxTri, cyTri);
      ctx.lineTo(v.x, v.y);
      ctx.stroke();
    }
    // Outer & inner triangular truss chord rails (showing hollow tubular truss thickness)
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = Math.max(1.8, chordW);
    ctx.beginPath();
    ctx.moveTo(verts[0].x, verts[0].y);
    ctx.lineTo(verts[1].x, verts[1].y);
    ctx.lineTo(verts[2].x, verts[2].y);
    ctx.closePath();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.6)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(innerVerts[0].x, innerVerts[0].y);
    ctx.lineTo(innerVerts[1].x, innerVerts[1].y);
    ctx.lineTo(innerVerts[2].x, innerVerts[2].y);
    ctx.closePath();
    ctx.stroke();

    // 3 Vertex Gusset Nodes
    for (const v of verts) {
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.arc(v.x, v.y, Math.max(3.0, chordW * 0.95), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
    return verts;
  };

  // =========================================================================
  // VIEW 7: EXPANDED REENTRY MODULE & MOUNTING DETAIL (reentry_module)
  // =========================================================================
  if (viewMode === 'reentry_module') {
    const latchBcdMm = derived.remLatchBoltCircleMm;
    const copvSpanMm = scad.reentryModuleDiameterMm * 0.56;
    drawHeaderBar(
      `FREYA CONFIG ${configKey} — TRIANGULAR SPACE-FRAME REENTRY MODULE (3-VIEW DETAIL)`,
      `TRI-TRUSS + 3× SQUARE BAYS · 3× MALE RELEASE LATCHES (BCD Ø${latchBcdMm.toFixed(0)} mm) · 8× RCS (6×±30° + CW/CCW)`
    );

    const pTop = contentTop + 4;
    const pBot = h - pad - titleBlockH - 14;
    const pH = pBot - pTop;
    const leftW = w * 0.40;
    const midW = w * 0.34;
    const leftX = pad + 10;
    const midX = leftX + leftW + 8;
    const rightColX = midX + midW + 14;
    const rightMaxW = w - pad - 14 - rightColX - 10;
    const topH = Math.floor(pH * 0.50) - 4;
    const botY = pTop + topH + 8;
    const botH = pBot - botY;

    drawSubPanelFrame(leftX, pTop, leftW, pH, 'VIEW 1 · ELEVATION A-A: 3× SQUARE BAYS + 3× MALE RELEASE LATCHES', '#38bdf8');
    drawSubPanelFrame(midX, pTop, midW, topH, 'VIEW 2 · PLAN B-B: TRI-FRAME + 3× MALE LATCHES (0°/120°/240°)', '#fb923c');
    drawSubPanelFrame(midX, botY, midW, botH, 'VIEW 3 · SIDE C-C: 3× SQUARE BAYS + 3× MALE RELEASE PINS', '#34d399');

    const scx = leftX + leftW * 0.52;
    const scaleA = Math.min(
      (leftW - 115) / (scad.reentryModuleDiameterMm + 75),
      (pH - 122) / (scad.reentryModuleHeightMm + 95)
    );
    const scale = scaleA;
    const baseY = pTop + pH - 58;
    const zY = (z: number) => baseY - z * scale;
    const modR = (scad.reentryModuleDiameterMm / 2) * scale;

    drawCalibratedMmGrid(scx, baseY, scale, 25, 50, leftX + 1, pTop + 19, leftW - 2, pH - 20);

    // Panel 1: Front Elevation A-A (3 Square X-Braced Space-Frame Bays)
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.setLineDash([8, 4, 2, 4]);
    ctx.beginPath();
    ctx.moveTo(scx, pTop + 24);
    ctx.lineTo(scx, baseY + 24);
    ctx.stroke();
    ctx.setLineDash([]);

    // Ghost Integrated-Top Pancake Mortar lid + 3× Female Latch Receptacles underneath REM
    const ghostMortarR = Math.min(leftW * 0.46, (derived.mortarOuterDiameterMm / 2) * scale);
    ctx.fillStyle = 'rgba(251, 146, 60, 0.10)';
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.55)';
    ctx.setLineDash([4, 3]);
    ctx.fillRect(scx - ghostMortarR, zY(0), ghostMortarR * 2, 18 * scale);
    ctx.strokeRect(scx - ghostMortarR, zY(0), ghostMortarR * 2, 18 * scale);
    ctx.setLineDash([]);

    // 3× Male Release Mechanisms on bottom of REM (at 0°, 120°, 240° projected -> +R, -0.5R) engaging Mortar 3× Female Latch Fittings
    const latchXProj = [modR, -modR * 0.5];
    for (const lxOff of latchXProj) {
      const bx = scx + lxOff;
      // Ghost female latch receptacle collar on top of Integrated-Top Pancake Mortar
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 1.0;
      ctx.fillRect(bx - 6.5, zY(2), 13, 14 * scale);
      ctx.strokeRect(bx - 6.5, zY(2), 13, 14 * scale);
      // Male release mechanism housing under REM base corner (z = 0..16)
      ctx.fillStyle = 'rgba(250, 204, 21, 0.32)';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.2;
      ctx.fillRect(bx - 6, zY(16), 12, 16 * scale);
      ctx.strokeRect(bx - 6, zY(16), 12, 16 * scale);
      // Downward-protruding male latch pin & chamfered lead-in tip engaged in female receptacle
      ctx.fillStyle = '#fde047';
      ctx.fillRect(bx - 2.6, zY(0), 5.2, 11 * scale);
      // Spring kick-off pusher beside each male latch
      const px = bx + (lxOff > 0 ? -9 : 9);
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let k = 0; k <= 5; k++) ctx.lineTo(px + (k % 2 === 0 ? -2.0 : 2.0), zY(10 - k * 2.4));
      ctx.stroke();
    }
    ctx.fillStyle = '#fde047';
    ctx.font = '700 6.2px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`3× MALE RELEASE LATCHES (BCD Ø${latchBcdMm}) -> MORTAR 3× FEMALE FITTINGS`, scx, zY(-22));
    // Breakaway data/power umbilical connector
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(scx - modR * 0.16, zY(16), 7 * scale, 16 * scale);

    // Internal Y-spider base beam (z = 26..40)
    const spiderPath = () => ctx.rect(scx - modR + 3, zY(40), (modR - 3) * 2, 14 * scale);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.beginPath();
    spiderPath();
    ctx.fill();
    fillHatch(spiderPath, -45, 6, 'rgba(226, 232, 240, 0.26)');
    ctx.strokeStyle = '#cbd5e1';
    ctx.strokeRect(scx - modR + 3, zY(40), (modR - 3) * 2, 14 * scale);

    // Central De-orbit Motor + Bell Nozzle + Machined Thrust Collar & Diagonal Engine Support Struts
    const motorR = modR * 0.27;
    const motorH = scad.reentryModuleHeightMm * 0.62;
    const motorMidZ = 42 + motorH * 0.55;
    const motorTopZ = 42 + motorH;

    // Upper & Lower A-Frame / Diagonal Tubular Support Struts tying Space Frame to Central Engine Collar
    ctx.save();
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 2.0;
    for (const s of [-1, 1]) {
      // Lower diagonal engine thrust struts (from outer bay nodes to lower motor collar)
      ctx.beginPath();
      ctx.moveTo(scx + s * modR * 0.34, zY(14));
      ctx.lineTo(scx + s * (motorR + 3), zY(46));
      // Upper diagonal engine stabilizer struts (from upper bay chord to upper motor collar)
      ctx.moveTo(scx + s * modR * 0.36, zY(scad.reentryModuleHeightMm));
      ctx.lineTo(scx + s * (motorR + 3), zY(motorTopZ - 6));
      // Horizontal thrust collar tie-bars into bay-1/bay-3 verticals
      ctx.moveTo(scx + s * (motorR + 3), zY(motorMidZ));
      ctx.lineTo(scx + s * modR * 0.34, zY(motorMidZ));
      ctx.stroke();
    }
    ctx.restore();

    // Machined Al-7075 Upper & Lower Engine Thrust Collar Rings
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(scx - motorR - 5, zY(48), (motorR + 5) * 2, 6 * scale);
    ctx.fillRect(scx - motorR - 5, zY(motorTopZ - 2), (motorR + 5) * 2, 5 * scale);

    ctx.fillStyle = 'rgba(220, 38, 38, 0.28)';
    ctx.strokeStyle = '#f87171';
    ctx.fillRect(scx - motorR, zY(motorTopZ), motorR * 2, motorH * scale);
    ctx.strokeRect(scx - motorR, zY(motorTopZ), motorR * 2, motorH * scale);
    if (configKey === 'B') {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.strokeStyle = '#38bdf8';
      ctx.fillRect(scx - motorR + 4, zY(42 + motorH * 0.46), motorR * 2 - 8, motorH * 0.4 * scale);
      ctx.strokeRect(scx - motorR + 4, zY(42 + motorH * 0.46), motorR * 2 - 8, motorH * 0.4 * scale);
      ctx.fillStyle = '#93c5fd';
      ctx.font = '7.2px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('N₂O OX', scx, zY(42 + motorH * 0.25));
    }
    ctx.fillStyle = '#fca5a5';
    ctx.font = '7.2px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(configKey === 'A' ? 'SOLID GRAIN' : 'HTPB GRAIN', scx, zY(42 + motorH * 0.72));

    const nozzleTopZ = scad.reentryModuleHeightMm + 28;
    ctx.fillStyle = 'rgba(248, 113, 113, 0.36)';
    ctx.strokeStyle = '#f87171';
    ctx.beginPath();
    ctx.moveTo(scx - motorR * 0.52, zY(motorTopZ));
    ctx.lineTo(scx - motorR * 0.34, zY(motorTopZ + 10));
    ctx.lineTo(scx - motorR * 0.85, zY(nozzleTopZ));
    ctx.lineTo(scx + motorR * 0.85, zY(nozzleTopZ));
    ctx.lineTo(scx + motorR * 0.34, zY(motorTopZ + 10));
    ctx.lineTo(scx + motorR * 0.52, zY(motorTopZ));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Dual 180°-Opposed N₂ COPV Tanks (90° & 270°, projected symmetrically) + Tank Support Struts & Cradles
    const tankD = derived.n2TankOuterDiameterMm * scale;
    const tankL = derived.n2TankLengthMm * scale;
    const tankOffX = modR * 0.52;
    const tankBotZ = 52;
    const tankTopY = zY(tankBotZ) - tankL;
    for (const s of [-1, 1]) {
      const tx = scx + s * tankOffX;
      // Lower Al-7075 Tank Saddle Cradle + Diagonal Struts to Space-Frame Verticals
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(scx + s * modR, zY(40));
      ctx.lineTo(tx, zY(tankBotZ));
      ctx.moveTo(scx + s * modR, tankTopY + tankL * 0.28);
      ctx.lineTo(tx + s * (tankD / 2 + 2), tankTopY + tankL * 0.28);
      ctx.moveTo(scx + s * modR, tankTopY + tankL * 0.68);
      ctx.lineTo(tx + s * (tankD / 2 + 2), tankTopY + tankL * 0.68);
      ctx.moveTo(scx + s * modR * 0.34, tankTopY + tankL * 0.28);
      ctx.lineTo(tx - s * (tankD / 2 + 2), tankTopY + tankL * 0.28);
      ctx.stroke();

      ctx.fillStyle = '#64748b';
      ctx.fillRect(tx - tankD * 0.58, zY(tankBotZ), tankD * 1.16, 12 * scale);
      drawCapsulePath(tx - tankD / 2, tankTopY, tankD, tankL);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.36)';
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(tx - tankD / 2 - 2, tankTopY + tankL * 0.28, tankD + 4, 3);
      ctx.fillRect(tx - tankD / 2 - 2, tankTopY + tankL * 0.68, tankD + 4, 3);
    }
    const manY = tankTopY - 12;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(scx - tankOffX, tankTopY);
    ctx.lineTo(scx - tankOffX, manY);
    ctx.lineTo(scx + tankOffX, manY);
    ctx.lineTo(scx + tankOffX, tankTopY);
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#38bdf8';
    ctx.fillRect(scx - 16, manY - 6.5, 32, 13);
    ctx.strokeRect(scx - 16, manY - 6.5, 32, 13);
    ctx.fillStyle = '#7dd3fc';
    ctx.font = '7px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('REG 4b', scx, manY);

    // 3 Square X-Braced Space-Frame Truss Bays spanning z = 14 .. reentryModuleHeightMm
    drawRemSideSpaceFrames(scx, zY(scad.reentryModuleHeightMm), modR * 2, (scad.reentryModuleHeightMm - 14) * scale, 3.0);

    // Optical Navigation / Separation Camera Mount on Left Upper Space-Frame Node (L-truss + Bare Camera PWB + Lens)
    const camX = scx - modR - 14;
    const camY = zY(scad.reentryModuleHeightMm - 26);
    ctx.save();
    // Diagonal camera support strut from upper & mid truss nodes
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(scx - modR, zY(scad.reentryModuleHeightMm));
    ctx.lineTo(camX + 4, camY);
    ctx.lineTo(scx - modR, camY + 12);
    ctx.stroke();
    // Anodized Al-7075 L-bracket + bare PWB + lens barrel
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 1.0;
    ctx.fillRect(camX - 5, camY - 6, 11, 13);
    ctx.strokeRect(camX - 5, camY - 6, 11, 13);
    ctx.fillStyle = '#15803d'; // bare FR-4 camera sensor PWB
    ctx.fillRect(camX - 3, camY - 4, 4, 9);
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#e879f9';
    ctx.fillRect(camX - 11, camY - 3, 6, 6);
    ctx.strokeRect(camX - 11, camY - 3, 6, 6);
    ctx.fillStyle = '#e879f9';
    ctx.font = '700 6.5px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText('CAM MNT', camX - 13, camY + 1);
    ctx.restore();

    // Bay index tags
    ctx.save();
    ctx.font = '700 6.5px "IBM Plex Mono", monospace';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
    ctx.textAlign = 'center';
    const baySpanPx = (modR * 2) / 3;
    ['BAY 1', 'BAY 2', 'BAY 3'].forEach((lbl, idx) => {
      ctx.fillText(lbl, scx - modR + baySpanPx * (idx + 0.5), zY(scad.reentryModuleHeightMm) - 6);
    });
    ctx.restore();

    // 8× Cold-Gas RCS Nozzles on Elevation A-A with Integrated Diagonal Gusset Struts
    const drawCantedNozzle = (ox: number, oy: number, side: number, elevDeg: number, color: string, len = 14) => {
      const rad = (elevDeg * Math.PI) / 180;
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(side === 1 ? -rad : rad);
      ctx.fillStyle = color;
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(0, -2.3);
      ctx.lineTo(side * len, -4.8);
      ctx.lineTo(side * len, 4.8);
      ctx.lineTo(0, 2.3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };
    const rcsMidY = zY(scad.reentryModuleHeightMm * 0.53);
    for (const s of [-1, 1]) {
      const gx = scx + s * modR;
      // Integrated triangular gusset load struts tying RCS manifold pod to space-frame chords
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(gx, rcsMidY - 22);
      ctx.lineTo(gx + s * 7, rcsMidY - 12);
      ctx.moveTo(gx, rcsMidY + 22);
      ctx.lineTo(gx + s * 7, rcsMidY + 12);
      ctx.stroke();

      ctx.fillStyle = '#475569';
      ctx.strokeStyle = '#94a3b8';
      ctx.fillRect(s === 1 ? gx : gx - 7, rcsMidY - 13, 7, 26);
      ctx.strokeRect(s === 1 ? gx : gx - 7, rcsMidY - 13, 7, 26);
      drawCantedNozzle(gx + s * 7, rcsMidY - 5.5, s, 30, '#38bdf8');
      drawCantedNozzle(gx + s * 7, rcsMidY + 5.5, s, -30, '#f59e0b');
    }
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.setLineDash([2, 2]);
    ctx.beginPath();
    ctx.moveTo(scx + modR + 7, rcsMidY - 5.5);
    ctx.lineTo(scx + modR + 28, rcsMidY - 5.5);
    ctx.moveTo(scx + modR + 7, rcsMidY + 5.5);
    ctx.lineTo(scx + modR + 28, rcsMidY + 5.5);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = '700 6.8px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('+30° UP', scx + modR + 22, rcsMidY - 15);
    ctx.fillStyle = '#f59e0b';
    ctx.fillText('-30° DN', scx + modR + 22, rcsMidY + 18);
    ctx.fillStyle = '#10b981';
    ctx.strokeStyle = '#a7f3d0';
    ctx.lineWidth = 0.8;
    ctx.fillRect(scx - 5.5, rcsMidY - 3.5, 11, 7);
    ctx.strokeRect(scx - 5.5, rcsMidY - 3.5, 11, 7);
    ctx.beginPath();
    ctx.moveTo(scx - 5.5, rcsMidY - 2.2);
    ctx.lineTo(scx - 15, rcsMidY - 4.4);
    ctx.lineTo(scx - 15, rcsMidY + 4.4);
    ctx.lineTo(scx - 5.5, rcsMidY + 2.2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#6ee7b7';
    ctx.textAlign = 'center';
    ctx.fillText('CW/CCW ROLL', scx - 4, rcsMidY + 12);
    ctx.restore();

    drawDimArrow(scx - modR, baseY + 22, scx + modR, baseY + 22, `3× Square Truss Span ${scad.reentryModuleDiameterMm} mm`, '#cbd5e1', 10);
    drawDimArrow(scx - modR, baseY + 38, scx + modR, baseY + 38, `3× Male Release Latches BCD Ø${latchBcdMm.toFixed(0)} mm (120°)`, '#facc15', 10);
    drawDimArrow(scx - modR - 24, zY(0), scx - modR - 24, zY(scad.reentryModuleHeightMm), `Truss ${scad.reentryModuleHeightMm}`, '#94a3b8', 8);
    drawDimArrow(scx - modR - 52, zY(0), scx - modR - 52, zY(nozzleTopZ), `Tot ${(scad.reentryModuleHeightMm + 28).toFixed(0)}`, '#f87171', 8);
    drawDimArrow(scx - tankOffX, zY(nozzleTopZ) - 14, scx + tankOffX, zY(nozzleTopZ) - 14, `180° Balanced COPV Span ${copvSpanMm.toFixed(0)} mm`, '#38bdf8', 6);

    // Panel 2 (Center-Top): View B-B Top-Down EQUILATERAL TRIANGULAR SPACE-FRAME + 180° OPPOSED COPVs + STRUTS + CAM MOUNT
    const pcx = midX + midW * 0.50;
    const pcy = pTop + 18 + (topH - 18) * 0.50;
    const pScale = Math.min((midW - 96) / (scad.reentryModuleDiameterMm + 76), (topH - 72) / (scad.reentryModuleDiameterMm + 76));
    const prOuter = (scad.reentryModuleDiameterMm / 2) * pScale;

    drawCalibratedMmGrid(pcx, pcy, pScale, 25, 50, midX + 1, pTop + 19, midW - 2, topH - 20);
    ctx.save();
    ctx.beginPath();
    ctx.rect(midX + 1, pTop + 19, midW - 2, topH - 20);
    ctx.clip();

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(pcx - prOuter - 16, pcy);
    ctx.lineTo(pcx + prOuter + 16, pcy);
    ctx.moveTo(pcx, pcy - prOuter - 16);
    ctx.lineTo(pcx, pcy + prOuter + 16);
    ctx.stroke();
    ctx.setLineDash([]);

    // 3× Male Release Mechanism Latches at 0°, 120°, 240° (directly beneath triangle vertices, engaging Mortar 3× Female Fittings)
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
    ctx.lineWidth = 1.0;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(pcx, pcy, prOuter, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    for (let i = 0; i < 3; i++) {
      const a = (i * 2 * Math.PI) / 3;
      const lx = pcx + Math.cos(a) * prOuter;
      const ly = pcy + Math.sin(a) * prOuter;
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(lx, ly, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Equilateral Triangle-Shaped Space Frame (3 corners at 0°, 120°, 240°)
    const triVerts = drawRemTopTriangleFrame(pcx, pcy, prOuter, 3.6);

    // Explicit Structural Support Struts in Plan B-B:
    // 1. 6× Radial Engine Mount Struts from central thrust ring to triangular frame chords & vertices
    const pMotorR = prOuter * 0.28;
    const pTankOffY = prOuter * 0.52;
    const pTankR = Math.max(6, (derived.n2TankOuterDiameterMm / 2) * pScale);
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 1.6;
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      const rEnd = k % 2 === 0 ? prOuter * 0.92 : prOuter * 0.50;
      ctx.beginPath();
      ctx.moveTo(pcx + Math.cos(a) * pMotorR, pcy + Math.sin(a) * pMotorR);
      ctx.lineTo(pcx + Math.cos(a) * rEnd, pcy + Math.sin(a) * rEnd);
      ctx.stroke();
    }

    // 2. Twin N₂ COPV Support Strut Cradles tying BOTH strictly 180°-opposed tanks (90° & 270°, x=0) to the triangular frame
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 1.5;
    // 180° center balance axis line between COPV A (90°) and COPV B (270°)
    ctx.setLineDash([3, 2]);
    ctx.beginPath();
    ctx.moveTo(pcx, pcy - pTankOffY);
    ctx.lineTo(pcx, pcy + pTankOffY);
    ctx.stroke();
    ctx.setLineDash([]);

    for (const s of [-1, 1]) {
      const ty = pcy + s * pTankOffY;
      // Twin diagonal tie-back struts from each COPV saddle to the adjacent triangle side chords
      ctx.beginPath();
      ctx.moveTo(pcx, ty);
      ctx.lineTo(pcx + prOuter * 0.36, ty - s * prOuter * 0.14);
      ctx.moveTo(pcx, ty);
      ctx.lineTo(pcx - prOuter * 0.44, ty);
      ctx.stroke();

      // Al-7075 Saddle Clamp Ring around each COPV
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(pcx, ty, pTankR + 2.2, 0, Math.PI * 2);
      ctx.stroke();

      // Strictly 180°-separated N₂ COPV cylinder (x = pcx, y = pcy ± pTankOffY -> exact 90° and 270° CG balance)
      ctx.fillStyle = 'rgba(56, 189, 248, 0.42)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(pcx, ty, pTankR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#7dd3fc';
    }
    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 6.4px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('N₂ 90°', pcx, pcy - pTankOffY - pTankR - 5);
    ctx.fillText('N₂ 270° (180° BAL)', pcx, pcy + pTankOffY + pTankR + 9);

    // Central De-Orbit Motor Exit Bell + Al-7075 Thrust Collar
    ctx.fillStyle = 'rgba(248, 113, 113, 0.35)';
    ctx.strokeStyle = '#f87171';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(pcx, pcy, pMotorR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(pcx, pcy, pMotorR + 3, 0, Math.PI * 2);
    ctx.stroke();

    // Camera Mount Bracket on 180° Left Flat Chord of Triangle Space Frame (opposite 0° vertex)
    const pCamX = pcx - prOuter * 0.50;
    const pCamY = pcy;
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(pcx - pMotorR - 3, pcy);
    ctx.lineTo(pCamX - 10, pCamY);
    ctx.stroke();
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 1.0;
    ctx.fillRect(pCamX - 14, pCamY - 5, 9, 10);
    ctx.strokeRect(pCamX - 14, pCamY - 5, 9, 10);
    ctx.fillStyle = '#e879f9';
    ctx.font = '700 6.4px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText('CAM (180°)', pCamX - 16, pCamY + 2);

    // 6× Canted Pitch/Yaw Cold-Gas Jets mounted directly at the 3 Triangle Vertices (0°, 120°, 240°) with Gusset Struts
    for (let i = 0; i < 3; i++) {
      const v = triVerts[i];
      ctx.save();
      ctx.translate(v.x, v.y);
      ctx.rotate(v.a);
      // Integrated corner gusset bracket
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 0.8;
      ctx.fillRect(-3.5, -5.5, 7, 11);
      ctx.strokeRect(-3.5, -5.5, 7, 11);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(3.5, -4.2);
      ctx.lineTo(12, -6.4);
      ctx.lineTo(12, -1.2);
      ctx.lineTo(3.5, -1.6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(3.5, 1.6);
      ctx.lineTo(12, 1.2);
      ctx.lineTo(12, 6.4);
      ctx.lineTo(3.5, 4.2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(pcx, pcy, prOuter + 10, -(120 * Math.PI) / 180, 0);
    ctx.stroke();
    ctx.fillStyle = '#7dd3fc';
    ctx.font = '700 7px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('120°', pcx + Math.cos(-Math.PI / 3) * (prOuter + 14), pcy + Math.sin(-Math.PI / 3) * (prOuter + 14));

    // 2× Opposing Tangential Roll Jets on top (90°) and bottom (270°) triangle edges with Roll-Pod Strut Brackets
    const edgeMidY = prOuter * 0.62;
    const cwY = pcy - edgeMidY;
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.moveTo(pcx - 1.5, cwY - 2);
    ctx.lineTo(pcx - 12, cwY - 4.2);
    ctx.lineTo(pcx - 12, cwY + 4.2);
    ctx.lineTo(pcx - 1.5, cwY + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#34d399';
    ctx.font = '700 7px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('CW ↻', pcx + 12, cwY - 3);

    const ccwY = pcy + edgeMidY;
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.moveTo(pcx - 1.5, ccwY - 2);
    ctx.lineTo(pcx - 12, ccwY - 4.2);
    ctx.lineTo(pcx - 12, ccwY + 4.2);
    ctx.lineTo(pcx - 1.5, ccwY + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#34d399';
    ctx.fillText('CCW ↺', pcx + 12, ccwY + 6);

    drawDimArrow(pcx - prOuter * 0.5, pcy + prOuter * 0.96, pcx + prOuter, pcy + prOuter * 0.96, `Tri-Frame Circum Ø${scad.reentryModuleDiameterMm}`, '#facc15', 7);
    ctx.restore();

    // Panel 3 (Center-Bottom): View C-C 90°–270° Right-Side Elevation (3 Square Space Frames + 180° COPVs + Support Struts + Cam)
    const ccx = midX + midW * 0.50;
    const cScale = Math.min(
      (midW - 110) / (scad.reentryModuleDiameterMm + 60),
      (botH - 68) / (scad.reentryModuleHeightMm + 52)
    );
    const cBaseY = botY + botH - 30;
    const czY = (z: number) => cBaseY - z * cScale;
    const cModR = (scad.reentryModuleDiameterMm / 2) * cScale;

    drawCalibratedMmGrid(ccx, cBaseY, cScale, 25, 50, midX + 1, botY + 19, midW - 2, botH - 20);
    ctx.save();
    ctx.beginPath();
    ctx.rect(midX + 1, botY + 19, midW - 2, botH - 20);
    ctx.clip();

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(ccx, botY + 22);
    ctx.lineTo(ccx, cBaseY + 12);
    ctx.stroke();
    ctx.setLineDash([]);

    // 3× Male Release Mechanisms on bottom of REM (projected at 0° center & ±0.866R for 120°/240°)
    for (const s of [-0.866, 0, 0.866]) {
      const lx = ccx + s * cModR;
      ctx.fillStyle = 'rgba(250, 204, 21, 0.34)';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.0;
      ctx.fillRect(lx - 4.5, czY(14), 9, 14 * cScale);
      ctx.strokeRect(lx - 4.5, czY(14), 9, 14 * cScale);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(lx - 2, czY(0), 4, 8 * cScale);
    }

    // Central Motor + Bell Nozzle + Diagonal Engine Support Struts
    const cMotR = cModR * 0.27;
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 1.5;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(ccx + s * cModR * 0.34, czY(14));
      ctx.lineTo(ccx + s * (cMotR + 2), czY(48));
      ctx.moveTo(ccx + s * cModR * 0.34, czY(scad.reentryModuleHeightMm));
      ctx.lineTo(ccx + s * (cMotR + 2), czY(motorTopZ - 4));
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(220, 38, 38, 0.22)';
    ctx.strokeStyle = '#f87171';
    ctx.fillRect(ccx - cMotR, czY(motorTopZ), cMotR * 2, motorH * cScale);
    ctx.strokeRect(ccx - cMotR, czY(motorTopZ), cMotR * 2, motorH * cScale);
    ctx.fillStyle = 'rgba(248, 113, 113, 0.36)';
    ctx.beginPath();
    ctx.moveTo(ccx - cMotR * 0.52, czY(motorTopZ));
    ctx.lineTo(ccx - cMotR * 0.34, czY(motorTopZ + 10));
    ctx.lineTo(ccx - cMotR * 0.85, czY(nozzleTopZ));
    ctx.lineTo(ccx + cMotR * 0.85, czY(nozzleTopZ));
    ctx.lineTo(ccx + cMotR * 0.34, czY(motorTopZ + 10));
    ctx.lineTo(ccx + cMotR * 0.52, czY(motorTopZ));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Side-by-side 180°-Opposed Twin N₂ COPVs (90° left, 270° right) + Tubular Saddle Struts
    const cTankD = derived.n2TankOuterDiameterMm * cScale;
    const cTankL = derived.n2TankLengthMm * cScale;
    const cTankOff = cModR * 0.52;
    const cTankTopY = czY(52) - cTankL;
    for (const s of [-1, 1]) {
      const tx = ccx + s * cTankOff;
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(ccx + s * cModR, czY(36));
      ctx.lineTo(tx, czY(52));
      ctx.moveTo(ccx + s * cModR, cTankTopY + cTankL * 0.35);
      ctx.lineTo(tx + s * (cTankD / 2), cTankTopY + cTankL * 0.35);
      ctx.stroke();

      drawCapsulePath(tx - cTankD / 2, cTankTopY, cTankD, cTankL);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.40)';
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.stroke();
    }

    // 3 Square X-Braced Space-Frame Bays in 90°–270° Side Elevation
    drawRemSideSpaceFrames(ccx, czY(scad.reentryModuleHeightMm), cModR * 2, (scad.reentryModuleHeightMm - 14) * cScale, 2.2);

    // Front-projected Camera Mount on Center Upper Chord (180° face)
    const cCamY = czY(scad.reentryModuleHeightMm - 24);
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 0.9;
    ctx.fillRect(ccx - 6, cCamY - 5, 12, 10);
    ctx.strokeRect(ccx - 6, cCamY - 5, 12, 10);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(ccx, cCamY, 3.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#7dd3fc';
    ctx.font = '6.5px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('COPV A (90°)', ccx - cTankOff, czY(scad.reentryModuleHeightMm) - 5);
    ctx.fillText('COPV B (270°)', ccx + cTankOff, czY(scad.reentryModuleHeightMm) - 5);

    // Opposing CW (90° left flank) and CCW (270° right flank) Roll Thruster Pods
    const cRcsY = czY(scad.reentryModuleHeightMm * 0.53);
    for (const s of [-1, 1]) {
      const rx = ccx + s * cModR;
      ctx.fillStyle = '#065f46';
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 1;
      ctx.fillRect(s === -1 ? rx - 9 : rx, cRcsY - 6, 9, 12);
      ctx.strokeRect(s === -1 ? rx - 9 : rx, cRcsY - 6, 9, 12);
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.arc(rx + s * 4.5, cRcsY, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#a7f3d0';
      ctx.stroke();
    }
    ctx.font = '700 6.8px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#34d399';
    ctx.textAlign = 'right';
    ctx.fillText('CW ↻ (90°)', ccx - cModR - 12, cRcsY + 2);
    ctx.textAlign = 'left';
    ctx.fillText('CCW ↺ (270°)', ccx + cModR + 12, cRcsY + 2);

    // Projected 120°/240° ±30° nozzles visible at ±0.866 R
    for (const s of [-1, 1]) {
      const px = ccx + s * cModR * 0.866;
      drawCantedNozzle(px, cRcsY - 4, s, 30, 'rgba(56, 189, 248, 0.82)', 9);
      drawCantedNozzle(px, cRcsY + 4, s, -30, 'rgba(245, 158, 11, 0.82)', 9);
    }

    drawDimArrow(ccx - cModR, cBaseY + 14, ccx + cModR, cBaseY + 14, `180° Balanced COPVs + 3× Square Space Frames`, '#34d399', 6);
    ctx.restore();

    const rmLeaders: LeaderItem[] = [
      {
        tx: triVerts[0].x,
        ty: triVerts[0].y,
        lines: [
          '1. TRIANGULAR SPACE FRAME & 3× LATCHES',
          'Equilateral 120° plan + 3× square bays',
          `3× Male Release Pins -> Mortar 3× Female`,
        ],
        accent: '#facc15',
      },
      {
        tx: pcx,
        ty: pcy - pTankOffY,
        lines: [
          '2. 180°-OPPOSED N₂ COPVs (BALANCED)',
          `90° & 270° · 2× Ø${derived.n2TankOuterDiameterMm.toFixed(1)}×${derived.n2TankLengthMm.toFixed(1)} mm`,
          `Al-7075 saddles + tie-back struts (${liveMetrics.n2TotalG.toFixed(1)} g)`,
        ],
        accent: '#38bdf8',
      },
      {
        tx: triVerts[0].x + 12,
        ty: triVerts[0].y,
        lines: [
          '3. INTEGRATED 8× COLD-GAS RCS',
          `6× @ 120° gussets (3×+30° UP / 3×-30° DN)`,
          `2× Roll (1 CW @ 90° + 1 CCW @ 270°) · ${f.jetN}N`,
        ],
        accent: '#7dd3fc',
      },
      {
        tx: pCamX - 10,
        ty: pCamY,
        lines: [
          '4. OPTICAL NAV / SEP CAMERA MOUNT',
          'Al-7075 L-truss @ 180° chord + damper',
          'Bare-PWB CMOS sensor + horizon/nadir lens',
        ],
        accent: '#e879f9',
      },
      {
        tx: ccx + cMotR,
        ty: czY(42 + motorH * 0.6),
        lines: [
          `5. RETRO ENGINE (${configKey === 'A' ? 'SOLID A' : 'HYBRID B'})`,
          `Δv=${sim.deliveredDv.toFixed(1)} m/s · m_p=${sim.propellantUsedKg.toFixed(3)} kg`,
          '6× A-frame thrust struts + Al thrust collar',
        ],
        accent: '#f87171',
      },
    ];
    drawLeaderColumn(rmLeaders, rightColX, 'left', pTop + 22, pBot - 6, rightMaxW);

    drawGraphicScaleBar(leftX + 8, pTop + 24, scale, 100, 50);
    drawTitleBlock(
      'REENTRY MODULE 3-VIEW (TRI-TRUSS)',
      `FREYA-RM-${configKey}-R10`,
      `180° BALANCED COPVs + ENGINE/TANK/RCS/CAM STRUTS`,
      `3-VIEW (A-A + B-B TRI-PLAN + C-C SIDE) | DIMS MM`
    );
    return;
  }

  // =========================================================================
  // VIEW 8: CARRIER AVIONICS, MORTAR & PROBE RELEASE DETAIL (carrier_release)
  // =========================================================================
  if (viewMode === 'carrier_release') {
    drawHeaderBar(
      `FREYA CONFIG ${configKey} — CARRIER BARE-PWB AVIONICS, MORTAR & RELEASE 3-VIEW DETAIL`,
      `N = ${m.count} POCKETS (Ø${scad.pocketDiameterMm}×${scad.pocketDepthMm} mm) · ROOF ${scad.carrierRoofMm} mm · DGB ${m.pcmChuteM.toFixed(1)} m`
    );

    const pTop = contentTop + 4;
    const pBot = h - pad - titleBlockH - 14;
    const pH = pBot - pTop;
    const leftW = w * 0.32;
    const midW = w * 0.32;
    const leftX = pad + 10;
    const midX = leftX + leftW + 8;
    const rightX = midX + midW + 8;
    const rightW = w - pad - 10 - rightX;
    const topH = Math.floor(pH * 0.56) - 4;
    const botY = pTop + topH + 8;
    const botH = pBot - botY;

    drawSubPanelFrame(leftX, pTop, leftW, pH, 'VIEW 1 · DETAIL A: SHROUDS, ANTENNAS & BARE-PWB STACK', '#38bdf8');
    drawSubPanelFrame(midX, pTop, midW, pH, 'VIEW 2 · DETAIL B: WORKING SMA BELLCRANK RELEASE', '#fb923c');
    drawSubPanelFrame(rightX, pTop, rightW, topH, 'VIEW 3 · PLAN C-C: SHROUD MOUNTS, 2× ANTENNAS & LATCHES', '#34d399');
    drawSubPanelFrame(rightX, botY, rightW, botH, 'CARRIER AVIONICS & RELEASE HARDWARE SCHEDULE', '#94a3b8');

    const acx = leftX + leftW * 0.52;
    const bcx = midX + midW * 0.52;
    const totalAHeightMm = scad.pocketDepthMm + scad.carrierRoofMm + derived.mortarHeightMm;
    const aScale = Math.min(
      (leftW - 86) / (Math.max(scad.carrierRadiusMm * 2, derived.mortarFlangeOuterDiameterMm) + 34),
      (pH - 134) / (totalAHeightMm + 48)
    );
    const bScale = Math.min(
      (midW - 108) / (scad.pocketDiameterMm + 64),
      (pH - 122) / (scad.pocketDepthMm + scad.carrierRoofMm + 52)
    );
    const aBaseY = pTop + pH - 54;
    const azY = (z: number) => aBaseY - z * aScale;
    const ctrR = scad.centerChamberRadiusMm * aScale;
    const foamW = scad.carrierRadiusMm * aScale;

    drawCalibratedMmGrid(acx, aBaseY, aScale, 25, 50, leftX + 1, pTop + 19, leftW - 2, pH - 20);
    drawCalibratedMmGrid(bcx, aBaseY, bScale, 25, 50, midX + 1, pTop + 19, midW - 2, pH - 20);

    // VIEW 1 · DETAIL A: Structural Parachute Shroud Mounts, 2× Coiled Piano-Wire Antennas, Mortar & 4-Tier Bare-PWB Stack
    for (const s of [-1, 1]) {
      const fx = s === -1 ? acx - foamW : acx + ctrR;
      const fw = foamW - ctrR;
      const fPath = () => ctx.rect(fx, azY(scad.pocketDepthMm), fw, scad.pocketDepthMm * aScale);
      ctx.fillStyle = 'rgba(212, 177, 131, 0.22)';
      ctx.beginPath();
      fPath();
      ctx.fill();
      fillHatch(fPath, 45, 7, 'rgba(212, 177, 131, 0.22)', true);
      ctx.strokeStyle = '#d4b183';
      ctx.strokeRect(fx, azY(scad.pocketDepthMm), fw, scad.pocketDepthMm * aScale);
    }

    const roofTopY = azY(scad.pocketDepthMm + scad.carrierRoofMm);
    const roofH = Math.max(4, scad.carrierRoofMm * aScale);
    ctx.fillStyle = 'rgba(96, 165, 250, 0.35)';
    ctx.strokeStyle = '#60a5fa';
    ctx.fillRect(acx - foamW, roofTopY, foamW * 2, roofH);
    ctx.strokeRect(acx - foamW, roofTopY, foamW * 2, roofH);

    // CARRIER-OD INTEGRATED-TOP 3D-CF PANCAKE MORTAR (== Carrier OD so it ejects through 3D-CF top ring WITH carrier)
    // + Small outward top-side seating flange interfacing with top of 3D-CF ring + 3× Female REM Latch Fittings on top!
    const mWVisual = foamW;
    const mFlangeVisual = (derived.mortarFlangeOuterDiameterMm / 2) * aScale;
    const mHpx = derived.mortarHeightMm * aScale;
    const mortarTopY = roofTopY - mHpx;
    ctx.fillStyle = 'rgba(30, 41, 59, 0.88)';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.4;
    ctx.fillRect(acx - mWVisual, mortarTopY, mWVisual * 2, mHpx);
    ctx.strokeRect(acx - mWVisual, mortarTopY, mWVisual * 2, mHpx);
    // Small top-side seating flange interfacing with the top face of the 3D-CF Mating Ring
    const mFlangeHpx = Math.max(3.5, derived.mortarIntegratedTopFlangeMm * aScale);
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.1;
    ctx.fillRect(acx - mFlangeVisual, mortarTopY, mFlangeVisual * 2, mFlangeHpx);
    ctx.strokeRect(acx - mFlangeVisual, mortarTopY, mFlangeVisual * 2, mFlangeHpx);
    // 3× Female Latch Fittings on top of Integrated-Top Pancake Mortar (mating to 3× Male REM release pins)
    const femLatchOff = mWVisual * (derived.remLatchBoltCircleMm / derived.mortarOuterDiameterMm);
    for (const s of [-1, 0, 1]) {
      const fx = acx + s * femLatchOff;
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.1;
      ctx.fillRect(fx - 4.5, mortarTopY - 5.5, 9, 5.5);
      ctx.strokeRect(fx - 4.5, mortarTopY - 5.5, 9, 5.5);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(fx - 1.5, mortarTopY - 4.5, 3, 3.5);
    }
    // Triangular weight-saving truss cutouts along 3D-printed CF-PEEK mortar sidewall
    ctx.fillStyle = '#08101c';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 0.7;
    const mCutCount = 10;
    for (let k = 0; k < mCutCount; k++) {
      const cxT = acx - mWVisual + 6 + ((mWVisual * 2 - 12) * (k + 0.5)) / mCutCount;
      const triW = Math.max(4, ((mWVisual * 2 - 12) / mCutCount) * 0.42);
      ctx.beginPath();
      if (k % 2 === 0) {
        ctx.moveTo(cxT - triW, roofTopY - 6);
        ctx.lineTo(cxT + triW, roofTopY - 6);
        ctx.lineTo(cxT, mortarTopY + 6);
      } else {
        ctx.moveTo(cxT - triW, mortarTopY + 6);
        ctx.lineTo(cxT + triW, mortarTopY + 6);
        ctx.lineTo(cxT, roofTopY - 6);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // 3D-Printed CF-PEEK perforated Sabot pusher plate + central pyro breech at mortar floor (zero metal)
    ctx.fillStyle = '#334155';
    ctx.fillRect(acx - mWVisual + 3, roofTopY - 5, mWVisual * 2 - 6, 4);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(acx - 16, roofTopY - 8, 32, 6);
    // Low-profile packed bright orange DGB canopy pleats inside Carrier-OD CF pancake mortar
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.72)';
    ctx.lineWidth = 1.0;
    for (let k = -3; k <= 3; k++) {
      const px = acx + k * (mWVisual * 0.24);
      ctx.beginPath();
      ctx.moveTo(px, mortarTopY + 5);
      ctx.lineTo(px, roofTopY - 7);
      ctx.stroke();
    }
    ctx.fillStyle = '#fed7aa';
    ctx.font = '700 6.1px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`CARRIER-OD MORTAR Ø${derived.mortarOuterDiameterMm}×${derived.mortarHeightMm} + TOP FLANGE Ø${derived.mortarFlangeOuterDiameterMm}`, acx, mortarTopY + mHpx * 0.48);
    ctx.fillStyle = '#fde047';
    ctx.font = '700 5.6px "IBM Plex Mono", monospace';
    ctx.fillText(`3× FEMALE REM LATCH FITTINGS (Ø${derived.remLatchBoltCircleMm})`, acx, mortarTopY - 8);

    // 3× Integral 3D-Printed CF-PEEK Parachute Shroud Anchor Loops (Zero Ti/Metal Clevises) + Kevlar Risers
    for (const s of [-1, 1]) {
      const lx = acx + s * (mWVisual - 6);
      // Integral 3D-printed CF-PEEK under-roof load-spreader boss + PEEK shear pins
      ctx.fillStyle = '#334155';
      ctx.fillRect(lx - 9, roofTopY + roofH, 18, 3.2);
      ctx.fillStyle = '#475569';
      ctx.fillRect(lx - 5, roofTopY - 2, 1.8, roofH + 6);
      ctx.fillRect(lx + 3.2, roofTopY - 2, 1.8, roofH + 6);
      // Integral 3D-printed CF-PEEK shroud anchor loop with lightening eye
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 0.95;
      ctx.fillRect(lx - 3.8, mortarTopY - 9, 7.6, 9);
      ctx.strokeRect(lx - 3.8, mortarTopY - 9, 7.6, 9);
      ctx.fillStyle = '#08101c';
      ctx.beginPath();
      ctx.arc(lx, mortarTopY - 5, 2.2, 0, Math.PI * 2);
      ctx.fill();
      // Braided Kevlar parachute shroud riser line to central swivel
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(lx, mortarTopY - 5);
      ctx.lineTo(acx, mortarTopY - 22);
      ctx.stroke();
    }
    // Central Dyneema/CF Shroud Swivel Ring at Apex
    ctx.strokeStyle = '#facc15';
    ctx.fillStyle = '#0f172a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(acx, mortarTopY - 24, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.font = '700 6.0px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('3D-CF SHROUD LOOPS -> SWIVEL', acx, mortarTopY - 30);

    // 2× Coiled-to-Straight Spring-Steel Piano-Wire "Rabbit-Ear" V-Dipole UHF Antennas on Outer Roof Rim Brackets
    for (const s of [-1, 1]) {
      const antX = acx + s * (foamW + 2);
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 0.8;
      ctx.fillRect(antX - 3, roofTopY - 7, 6, 7);
      ctx.strokeRect(antX - 3, roofTopY - 7, 6, 7);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(antX - 4, roofTopY - 2.5, 8, 2.5);
      // Sprung straight piano-wire whip angled outward ±38° forming Rabbit-Ear V-Dipole
      const tipX = antX + s * 22;
      const tipY = mortarTopY - 22;
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(antX, roofTopY - 7);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
      ctx.fillStyle = '#e879f9';
      ctx.beginPath();
      ctx.arc(tipX, tipY, 1.9, 0, Math.PI * 2);
      ctx.fill();
      // Coax feedline routed down from antenna standoff into 400 MHz Radio TX PWB
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.82)';
      ctx.lineWidth = 1.0;
      ctx.setLineDash([3, 2]);
      ctx.beginPath();
      ctx.moveTo(antX - s * 2, roofTopY + roofH);
      ctx.lineTo(antX - s * 2, azY(102));
      ctx.lineTo(acx + s * (ctrR * 0.78), azY(102));
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle = '#e879f9';
    ctx.font = '700 5.9px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('2× RABBIT-EAR', acx + foamW - 8, mortarTopY - 29);

    // 4-Tier Circular 3D-Printed CF-PEEK Shelf Rack w/ Stacked Legs & Rectangular Bare PWBs inside Freed Central Bay
    const shelfW = ctrR * 1.80;
    const pcbW = ctrR * 1.44;
    const pcbSpecs = [
      { z: 204, label: 'DIGITAL ALTIMETER PWB', color: '#38bdf8' },
      { z: 152, label: 'CHUTE RELEASE CTRL PWB', color: '#22d3ee' },
      { z: 102, label: '400 MHz UHF TX PWB', color: '#fb923c' },
      { z: 42, label: 'BATTERY + BMS PWB', color: '#facc15' },
    ];
    for (const s of [-1, 1]) {
      const legX = acx + s * (shelfW * 0.43);
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.0;
      ctx.fillRect(legX - 2.0, azY(210), 4.0, azY(34) - azY(210));
      ctx.strokeRect(legX - 2.0, azY(210), 4.0, azY(34) - azY(210));
    }
    pcbSpecs.forEach((p) => {
      // Circular 3D-printed CF-PEEK shelf plate under each rectangular bare PWB
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 0.9;
      ctx.fillRect(acx - shelfW / 2, azY(p.z - 2), shelfW, 4.2);
      ctx.strokeRect(acx - shelfW / 2, azY(p.z - 2), shelfW, 4.2);
      drawBarePwbEdge(acx - pcbW / 2, azY(p.z + 9), pcbW, Math.max(8, 10.5 * aScale), p.label, p.color, true);
    });

    // External static pressure port tube from Digital Altimeter PWB to carrier outer wall
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(acx - pcbW / 2, azY(208));
    ctx.lineTo(acx - foamW, azY(208));
    ctx.stroke();
    ctx.fillStyle = '#7dd3fc';
    ctx.font = '6px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText('STATIC PORT', acx - foamW - 2, azY(208) + 2);

    // Release bus harness from Arduino Controller PWB to probe pockets
    ctx.strokeStyle = '#a855f7';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 2]);
    ctx.beginPath();
    ctx.moveTo(acx + pcbW / 2, azY(156));
    ctx.lineTo(acx + foamW, azY(156));
    ctx.stroke();
    ctx.setLineDash([]);

    drawDimArrow(acx - ctrR, aBaseY + 18, acx + ctrR, aBaseY + 18, `Freed Bay Ø${scad.centerChamberRadiusMm * 2} mm`, '#38bdf8', 7);
    drawDimArrow(acx - mWVisual, aBaseY + 34, acx + mWVisual, aBaseY + 34, `Carrier-OD Mortar Ø${derived.mortarOuterDiameterMm}×${derived.mortarHeightMm} mm`, '#fb923c', 6);
    drawDimArrow(acx - foamW - 20, mortarTopY, acx - foamW - 20, roofTopY, `H=${derived.mortarHeightMm}`, '#fb923c', 6);
    drawDimArrow(acx - foamW - 20, azY(0), acx - foamW - 20, azY(scad.pocketDepthMm), `Bay ${scad.pocketDepthMm}`, '#d4b183', 6);

    // VIEW 2 · DETAIL B: Working SMA Pin-Puller + Pivoting Bellcrank + Latch Pawl Release Mechanism
    const bBaseY = aBaseY;
    const bzY = (z: number) => bBaseY - z * bScale;
    const pockR = (scad.pocketDiameterMm / 2) * bScale;
    const foamEdge = pockR + 28 * bScale;
    const linerW = Math.max(2, 2.0 * bScale);

    for (const s of [-1, 1]) {
      const fx = s === -1 ? bcx - foamEdge : bcx + pockR;
      const fPath = () => ctx.rect(fx, bzY(scad.pocketDepthMm), foamEdge - pockR, scad.pocketDepthMm * bScale);
      ctx.fillStyle = 'rgba(212, 177, 131, 0.22)';
      ctx.beginPath();
      fPath();
      ctx.fill();
      fillHatch(fPath, 45, 7, 'rgba(212, 177, 131, 0.22)', true);
      ctx.strokeStyle = '#d4b183';
      ctx.strokeRect(fx, bzY(scad.pocketDepthMm), foamEdge - pockR, scad.pocketDepthMm * bScale);
      const lx = s === -1 ? bcx - pockR : bcx + pockR - linerW;
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(lx, bzY(scad.pocketDepthMm), linerW, scad.pocketDepthMm * bScale);
    }

    ctx.fillStyle = 'rgba(96, 165, 250, 0.35)';
    ctx.strokeStyle = '#60a5fa';
    ctx.fillRect(bcx - foamEdge, bzY(scad.pocketDepthMm + scad.carrierRoofMm), foamEdge * 2, Math.max(6, scad.carrierRoofMm * bScale));
    ctx.strokeRect(bcx - foamEdge, bzY(scad.pocketDepthMm + scad.carrierRoofMm), foamEdge * 2, Math.max(6, scad.carrierRoofMm * bScale));

    // Wave-spring axial ejector pad under CFRP roof
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) {
      const sx = bcx - pockR * 0.72 + (pockR * 1.44 * i) / 8;
      const sy = bzY(scad.pocketDepthMm - 6) + (i % 2 === 0 ? -3.5 : 3.5);
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    const prbUpR = (scad.probeUpperDiameterMm / 2) * bScale;
    const prbLowR = (scad.probeLowerDiameterMm / 2) * bScale;
    const pUpH = scad.probeUpperLengthMm;
    const pLowH = scad.probeLowerLengthMm - scad.probeNoseLengthMm;
    const pNoseH = scad.probeNoseLengthMm;
    const pNoseZ = Math.max(6, scad.pocketDepthMm - derived.probeTotalLengthMm - 14);
    const pRoofZ = pNoseZ + pNoseH + pLowH + pUpH;

    ctx.fillStyle = 'rgba(92, 159, 137, 0.34)';
    ctx.strokeStyle = '#5c9f89';
    ctx.fillRect(bcx - prbUpR, bzY(pRoofZ), prbUpR * 2, pUpH * bScale);
    ctx.strokeRect(bcx - prbUpR, bzY(pRoofZ), prbUpR * 2, pUpH * bScale);
    ctx.fillStyle = 'rgba(251, 146, 60, 0.45)';
    ctx.strokeStyle = '#fb923c';
    ctx.fillRect(bcx - prbUpR * 0.55, bzY(pRoofZ - 2), prbUpR * 1.1, 18 * bScale);
    ctx.strokeRect(bcx - prbUpR * 0.55, bzY(pRoofZ - 2), prbUpR * 1.1, 18 * bScale);
    // Stowed coiled rabbit-ear piano-wire antennas tucked flush on probe crown (spring straight at release)
    for (const s of [-1, 1]) {
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(bcx + s * prbUpR * 0.72, bzY(pRoofZ + 1.5), 3.6, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawBarePwbEdge(bcx - prbUpR * 0.78, bzY(pRoofZ - 32), prbUpR * 1.56, 8, '', '#34d399', true);
    drawBarePwbEdge(bcx - prbUpR * 0.78, bzY(pRoofZ - 54), prbUpR * 1.56, 8, '', '#38bdf8', true);

    // Lower Probe Barrel with Machined Retention Detent Grooves (where latch pawls lock cleanly above nose cone)
    const latchZ = pNoseZ + pNoseH + 18;
    const latchY = bzY(latchZ);
    ctx.fillStyle = 'rgba(92, 159, 137, 0.28)';
    ctx.strokeStyle = '#5c9f89';
    ctx.fillRect(bcx - prbLowR, bzY(pRoofZ - pUpH), prbLowR * 2, pLowH * bScale);
    ctx.strokeRect(bcx - prbLowR, bzY(pRoofZ - pUpH), prbLowR * 2, pLowH * bScale);
    // Retention detent notches on probe barrel flanks
    ctx.fillStyle = '#08101c';
    for (const s of [-1, 1]) {
      ctx.fillRect(bcx + s * prbLowR - (s === 1 ? 3.5 : 0), latchY - 4.5, 3.5, 9);
    }

    ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.strokeStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.moveTo(bcx - prbLowR, bzY(pRoofZ - pUpH - pLowH));
    ctx.lineTo(bcx - 10 * bScale, bzY(pNoseZ));
    ctx.lineTo(bcx + 10 * bScale, bzY(pNoseZ));
    ctx.lineTo(bcx + prbLowR, bzY(pRoofZ - pUpH - pLowH));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // WORKING 100% 3D-PRINTED CF-PEEK CUTOUT RELEASE MECHANISM ON BOTH FLANKS (ZERO METAL):
    for (const s of [-1, 1]) {
      const wallX = bcx + s * pockR;
      const actX = bcx + s * (pockR + 15 * bScale);
      const actY = bzY(latchZ + 38);
      const pivX = bcx + s * (pockR + 7 * bScale);
      const pivY = latchY - 7;

      // 3D-Printed CF-PEEK recessed skeletonized latch housing pocket inside foam wall (zero Al-7075)
      ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 0.85;
      ctx.fillRect(s === 1 ? wallX : wallX - 24 * bScale, actY - 9, 24 * bScale, (latchY - actY) + 22);
      ctx.strokeRect(s === 1 ? wallX : wallX - 24 * bScale, actY - 9, 24 * bScale, (latchY - actY) + 22);

      // 1. Thermal/SMA Non-Metallic Release Actuator (energized by Arduino PWB)
      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = '#fca5a5';
      ctx.fillRect(actX - 4.5, actY - 7, 9, 14);
      ctx.strokeRect(actX - 4.5, actY - 7, 9, 14);

      // 2. Dyneema/CF vertical pull link from actuator down to upper CF bellcrank arm
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(actX, actY + 7);
      ctx.lineTo(actX, pivY - 5);
      ctx.stroke();

      // 3. 3D-Printed CF-PEEK Skeletonized Truss Bellcrank Lever (dark CF with cutouts, NO Ti/metal)
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(actX, pivY - 5);
      ctx.lineTo(pivX, pivY);
      ctx.lineTo(wallX - s * 2, latchY);
      ctx.stroke();

      // PEEK Pivot Pin
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(pivX, pivY, 2.4, 0, Math.PI * 2);
      ctx.fill();

      // 4. 3D-Printed CF-PEEK Compliant Locking Latch Pawl engaged into probe retention groove
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(wallX, latchY - 3.5);
      ctx.lineTo(bcx + s * (prbLowR - 2.5), latchY - 1.5);
      ctx.lineTo(bcx + s * (prbLowR - 2.5), latchY + 3.0);
      ctx.lineTo(wallX, latchY + 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 5. Integral 3D-Printed CF-PEEK Compliant Return Flexure beneath bellcrank
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      for (let k = 0; k <= 4; k++) {
        ctx.lineTo(pivX + s * (k * 2.2), latchY + 7 + (k % 2 === 0 ? -2.2 : 2.2));
      }
      ctx.stroke();
    }

    // Kinematic step annotations on Detail B
    ctx.fillStyle = '#fca5a5';
    ctx.font = '700 6.2px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('1. SMA PULL ↑', bcx + pockR + 2, bzY(latchZ + 52));
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('2. CAM PIVOT', bcx + pockR + 2, latchY - 14);
    ctx.fillStyle = '#facc15';
    ctx.fillText('3. PAWL UNLOCK', bcx + pockR + 2, latchY + 18);

    // Static-line drogue pull lanyard
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 2]);
    ctx.beginPath();
    ctx.moveTo(bcx + pockR - 2, bzY(6));
    ctx.lineTo(bcx + prbUpR - 4, bzY(pRoofZ - 12));
    ctx.stroke();
    ctx.setLineDash([]);

    // Step 4: Axial Ejection Vector
    ctx.strokeStyle = '#fb923c';
    ctx.fillStyle = '#fb923c';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(bcx, bzY(pNoseZ - 6));
    ctx.lineTo(bcx, bzY(pNoseZ - 24));
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bcx, bzY(pNoseZ - 27));
    ctx.lineTo(bcx - 3.5, bzY(pNoseZ - 20));
    ctx.lineTo(bcx + 3.5, bzY(pNoseZ - 20));
    ctx.closePath();
    ctx.fill();
    ctx.font = '700 6.3px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('4. WAVE-SPRING EJECT ↓', bcx, bzY(pNoseZ - 35));

    drawDimArrow(bcx - pockR, bBaseY + 18, bcx + pockR, bBaseY + 18, `Bore Ø${scad.pocketDiameterMm} (PTFE Ø${scad.pocketDiameterMm - 4})`, '#fb923c', 7);
    drawDimArrow(bcx - prbUpR, bBaseY + 34, bcx + prbUpR, bBaseY + 34, `Probe Ø${scad.probeUpperDiameterMm}`, '#5c9f89', 6);
    drawDimArrow(bcx - foamEdge - 20, bzY(0), bcx - foamEdge - 20, bzY(scad.pocketDepthMm), `Depth ${scad.pocketDepthMm}`, '#d4b183', 6);

    // VIEW 3 (Right-Top): PLAN C-C Top-Down CFRP Roof, 3× Forged Ti Shroud Mounts, 2× Coiled Antennas & Dual SMA Latches
    const rcx = rightX + rightW * 0.50;
    const rcy = pTop + 18 + (topH - 18) * 0.50;
    const rScale = Math.min((rightW - 56) / (scad.carrierRadiusMm * 2.2), (topH - 54) / (scad.carrierRadiusMm * 2.2));
    const rCar = scad.carrierRadiusMm * rScale;
    const rCtr = scad.centerChamberRadiusMm * rScale;
    const rPitch = scad.pocketPitchRadiusMm * rScale;
    const rPock = (scad.pocketDiameterMm / 2) * rScale;

    drawCalibratedMmGrid(rcx, rcy, rScale, 50, 100, rightX + 1, pTop + 19, rightW - 2, topH - 20);
    ctx.save();
    ctx.beginPath();
    ctx.rect(rightX + 1, pTop + 19, rightW - 2, topH - 20);
    ctx.clip();

    // CFRP roof outer disc
    ctx.fillStyle = 'rgba(96, 165, 250, 0.16)';
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(rcx, rcy, rCar, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Carrier-OD Integrated-Top Pancake Mortar (== Carrier OD) + Small Top-Side Flange + 3× Female REM Latch Fittings @ 120°
    const rMortarPlan = rCar;
    const rMortarFlangePlan = Math.min(rCar * 1.14, (derived.mortarFlangeOuterDiameterMm / 2) * rScale);
    const rFemLatchPlan = (derived.remLatchBoltCircleMm / 2) * rScale;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.70)';
    ctx.lineWidth = 1.0;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.arc(rcx, rcy, rMortarFlangePlan, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(251, 146, 60, 0.10)';
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([5, 3]);
    ctx.beginPath();
    ctx.arc(rcx, rcy, rMortarPlan, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    // Central Circular 3D-CF Avionics Tower Shelf (4× standoff bosses + rectangular PWB) inside freed bay
    ctx.fillStyle = '#08101c';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.arc(rcx, rcy, rCtr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(30, 41, 59, 0.85)';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(rcx, rcy, rCtr * 0.86, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    for (let l = 0; l < 4; l++) {
      const la = (l * Math.PI) / 2 + Math.PI / 4;
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.arc(rcx + Math.cos(la) * rCtr * 0.72, rcy + Math.sin(la) * rCtr * 0.72, 2.0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(34, 197, 94, 0.35)';
    ctx.strokeStyle = '#4ade80';
    ctx.fillRect(rcx - rCtr * 0.42, rcy - rCtr * 0.30, rCtr * 0.84, rCtr * 0.60);
    ctx.strokeRect(rcx - rCtr * 0.42, rcy - rCtr * 0.30, rCtr * 0.84, rCtr * 0.60);
    for (let k = 0; k < 3; k++) {
      const a = (k * 2 * Math.PI) / 3 - Math.PI / 2;
      const lx = rcx + Math.cos(a) * rCar * 0.90;
      const ly = rcy + Math.sin(a) * rCar * 0.90;
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(rcx, rcy);
      ctx.lineTo(lx, ly);
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.arc(lx, ly, 4.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // 3× Female REM Latch Fittings on top of mortar lid @ 0°, 120°, 240°
      const fa = (k * 2 * Math.PI) / 3;
      const flx = rcx + Math.cos(fa) * rFemLatchPlan;
      const fly = rcy + Math.sin(fa) * rFemLatchPlan;
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(flx, fly, 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(flx, fly, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2× Coiled-to-Straight Rabbit-Ear Piano-Wire UHF Antenna Standoffs (0° & 180°) springing outward + coax feeds
    for (const s of [-1, 1]) {
      const ax = rcx + s * rCar * 0.84;
      const ay = rcy;
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.75)';
      ctx.lineWidth = 1.0;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.moveTo(rcx + s * rCtr * 0.65, rcy);
      ctx.lineTo(ax, ay);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(ax, ay, 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Sprung straight rabbit-ear wire extending outward from coiled standoff
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax + s * 16, ay - 9);
      ctx.stroke();
    }
    ctx.fillStyle = '#e879f9';
    ctx.font = '700 6.2px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('EAR 1', rcx - rCar * 0.84, rcy - 11);
    ctx.fillText('EAR 2', rcx + rCar * 0.84, rcy - 11);

    // N pockets + PTFE liners + dual red SMA bellcrank release latches + Arduino harness bus ring
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.55)';
    ctx.setLineDash([3, 2]);
    ctx.beginPath();
    ctx.arc(rcx, rcy, rPitch, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    for (let i = 0; i < m.count; i++) {
      const a = (i * 2 * Math.PI) / m.count - Math.PI / 2;
      const px = rcx + Math.cos(a) * rPitch;
      const py = rcy + Math.sin(a) * rPitch;
      ctx.fillStyle = '#08101c';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(px, py, rPock, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (const s of [-1, 1]) {
        const ba = a + s * 0.35;
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(px + Math.cos(ba) * rPock - 2.2, py + Math.sin(ba) * rPock - 2.2, 4.4, 4.4);
      }
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 7px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`P${i + 1}`, px, py);
    }
    drawDimArrow(rcx - rCar, rcy + rCar + 14, rcx + rCar, rcy + rCar + 14, `Roof Ø${scad.carrierRadiusMm * 2} · 3× Shrouds · 2× Rabbit-Ear Ant`, '#34d399', 6);
    ctx.restore();

    // Right-Bottom Framed Schedule Notes (zero overlap!)
    const crNotes: [string, string, string][] = [
      ['1. 3D-CF SINGLE-BAR RELEASE LATCHES', `Simplified CF-PEEK pivot bar + micro linear solenoid actuator (zero metal)`, '#f87171'],
      ['2. CARRIER-OD INTEGRATED-TOP MORTAR', `Ø${derived.mortarOuterDiameterMm}×${derived.mortarHeightMm}mm + Top Flange Ø${derived.mortarFlangeOuterDiameterMm} + 3× Female REM Latches`, '#facc15'],
      ['3. 2× RABBIT-EAR ANTENNAS (CF BOSS)', 'Coiled stowed -> spring straight (±38° V-dipole; probes match)', '#e879f9'],
      ['4. BARE PWBs ON 3D-CF CUTOUT RAILS', 'Arduino + BMP390 + 400 MHz TX on CF hex standoffs (no metal)', '#22d3ee'],
      ['5. 3D-CF CUTOUT BATTERY CRADLE + BMS', 'Open-truss CF-PEEK cradle w/ triangular cutouts & CF straps', '#fb923c'],
    ];
    const rowStep = (botH - 26) / crNotes.length;
    ctx.save();
    crNotes.forEach(([head, sub, col], idx) => {
      const ny = botY + 24 + idx * rowStep;
      ctx.fillStyle = col;
      ctx.font = '700 7.1px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(head, rightX + 8, ny, rightW - 16);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '6.6px "IBM Plex Mono", monospace';
      ctx.fillText(sub, rightX + 12, ny + 10, rightW - 20);
    });
    ctx.restore();

    drawGraphicScaleBar(leftX + 8, pTop + 24, aScale, 100, 50);
    drawTitleBlock(
      'CARRIER AVIONICS & RELEASE 3-VIEW',
      `FREYA-REL-${configKey}-R12`,
      `SINGLE-BAR 3D-CF LATCH + MICRO ACTUATOR | 3× SHROUDS | 2× RABBIT-EAR`,
      `ARDUINO + ALTIMETER + 400MHz TX + BATT BARE PWBs`
    );
    return;
  }

  // =========================================================================
  // VIEW 9: PROBE INTEGRAL MECHANISMS 3-PANEL DETAIL (probe_mech)
  // =========================================================================
  if (viewMode === 'probe_mech') {
    const drogueFloorZ = derived.probeTotalLengthMm - 22;
    const drogueClearMm = drogueFloorZ - (scad.augerLengthMm + 20);
    drawHeaderBar(
      `FREYA SCIENCE PROBE REV C — 3-PANEL INTEGRAL MECHANISMS & FASTENER DETAIL (${scad.probeKinematicState.toUpperCase()})`,
      `MASS ${m.probeKg.toFixed(3)} kg CONST · AUGER ${scad.augerLengthMm} mm · SPLINE ${liveMetrics.hubEngageMm.toFixed(1)} mm · DROGUE CLEAR +${drogueClearMm.toFixed(0)} mm`
    );

    const pTop = contentTop + 4;
    const pBot = h - pad - titleBlockH - 12;
    const pH = pBot - pTop;
    const gapP = 10;
    const panelW = (w - pad * 2 - 20 - gapP * 2) / 3;
    const xA = pad + 10;
    const xB = xA + panelW + gapP;
    const xC = xB + panelW + gapP;

    drawSubPanelFrame(xA, pTop, panelW, pH, 'DETAIL A: STEEL HARPOON HEAD (R=50mm) & OPEN INTAKE', '#fbbf24');
    drawSubPanelFrame(xB, pTop, panelW, pH, 'DETAIL B: UPPER SCRAPER (CAROUSEL<->COVER) & ROTATING FILL', '#34d399');
    drawSubPanelFrame(xC, pTop, panelW, pH, 'DETAIL C: SPLINE HUB, 8-CELL BATT & DROGUE BAY', '#38bdf8');

    // Unified true 1:1 isotropic scale across all 3 probe mechanism detail panels (matching Capsule Section & Probe Rev C)
    const drawColW = panelW - 118;
    const sharedProbeMechSc = Math.min(
      (drawColW - 46) / (scad.probeUpperDiameterMm + 30),
      (pH - 108) / 146
    );
    const wallLowPx = 2.0 * sharedProbeMechSc;
    const wallUpPx = 2.5 * sharedProbeMechSc;

    // PANEL A: OPEN REGOLITH INTAKE (NO BASE SCRAPER/WIPER!) + MONOLITHIC STEEL HARPOON HEAD (R = 50 mm fins)
    {
      ctx.save();
      ctx.beginPath();
      ctx.rect(xA + 1, pTop + 19, panelW - 2, pH - 20);
      ctx.clip();

      const sc = sharedProbeMechSc;
      const acx = xA + 36 + (drawColW - 22) * 0.48;
      const z0Y = pTop + pH - 52 - scad.augerStrokeMm * sc;
      const zy = (z: number) => z0Y - z * sc;
      const rL = (scad.probeLowerDiameterMm / 2) * sc;
      const rUp = (scad.probeUpperDiameterMm / 2) * sc; // 50 mm top-hat radius
      const augR = (scad.augerDiameterMm / 2) * sc;
      drawCalibratedMmGrid(acx, z0Y, sc, 10, 20, xA + 1, pTop + 19, panelW - 2, pH - 20);

      // Subsurface regolith dust/sand/microbial zone below nose tip
      ctx.fillStyle = 'rgba(185, 99, 59, 0.22)';
      ctx.fillRect(acx - rUp - 6, zy(4), (rUp + 6) * 2, (scad.augerStrokeMm + 8) * sc);

      // Dashed R=50 mm top-hat alignment guides
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.lineWidth = 0.9;
      ctx.setLineDash([3, 3]);
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(acx + s * rUp, zy(84));
        ctx.lineTo(acx + s * rUp, zy(42));
        ctx.stroke();
      }
      ctx.setLineDash([]);

      for (const s of [-1, 1]) {
        const nPath = () => {
          ctx.moveTo(acx + s * 10.5 * sc, zy(0));
          // Monolithic swept-back harpoon fin extending radially to R = 50 mm (= upper top-hat radius)
          ctx.lineTo(acx + s * 13.5 * sc, zy(10));
          ctx.lineTo(acx + s * rUp, zy(48));
          ctx.lineTo(acx + s * 41.5 * sc, zy(scad.probeNoseLengthMm));
          ctx.lineTo(acx + s * rL, zy(scad.probeNoseLengthMm));
          ctx.lineTo(acx + s * (rL - wallLowPx * 1.8), zy(scad.probeNoseLengthMm));
          ctx.lineTo(acx + s * (rL - wallLowPx * 1.8), zy(scad.probeNoseLengthMm + 7));
          ctx.lineTo(acx + s * (rL - wallLowPx * 3.0), zy(scad.probeNoseLengthMm + 7));
          ctx.lineTo(acx + s * (augR + 2.0 * sc), zy(0));
          ctx.closePath();
        };
        ctx.fillStyle = 'rgba(148, 163, 184, 0.42)';
        ctx.beginPath();
        nPath();
        ctx.fill();
        fillHatch(nPath, s * 45, 5, 'rgba(226, 232, 240, 0.36)');
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        nPath();
        ctx.stroke();

        // Exact 2.0 mm CFRP lower barrel wall above hardened steel head
        ctx.fillStyle = 'rgba(59, 130, 246, 0.32)';
        ctx.strokeStyle = '#60a5fa';
        ctx.fillRect(s === -1 ? acx - rL : acx + rL - wallLowPx, zy(84), wallLowPx, (84 - scad.probeNoseLengthMm) * sc);
        ctx.strokeRect(s === -1 ? acx - rL : acx + rL - wallLowPx, zy(84), wallLowPx, (84 - scad.probeNoseLengthMm) * sc);
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(acx + s * (rL - wallLowPx * 1.6), zy(44.5), 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Helical auger collecting dust, sand & microbial material UP through unobstructed open bore (true stroke)
      const augBot =
        scad.probeKinematicState === 'full_depth'
          ? -scad.augerStrokeMm
          : scad.probeKinematicState === 'transfer'
            ? 20
            : 0;
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#0f172a';
      ctx.fillRect(acx - augR, zy(84), augR * 2, (84 - augBot) * sc);
      ctx.strokeRect(acx - augR, zy(84), augR * 2, (84 - augBot) * sc);
      for (let zf = augBot + 4; zf < 80; zf += 8) {
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(acx - augR - 1, zy(zf));
        ctx.lineTo(acx + augR + 1, zy(zf + 4.5));
        ctx.stroke();
        // Orange-brown regolith/sand/microbe grains riding UP the auger flutes
        ctx.fillStyle = '#d97706';
        ctx.beginPath();
        ctx.arc(acx - augR * 0.45, zy(zf + 3.2), 1.7, 0, Math.PI * 2);
        ctx.arc(acx + augR * 0.42, zy(zf + 5.2), 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
      // Upward soil-lift arrows in open bore
      ctx.strokeStyle = '#fbbf24';
      ctx.fillStyle = '#fbbf24';
      ctx.lineWidth = 1.2;
      for (const s of [-1, 1]) {
        const ax = acx + s * (augR + 1.4 * sc);
        ctx.beginPath();
        ctx.moveTo(ax, zy(4));
        ctx.lineTo(ax, zy(24));
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(ax, zy(26));
        ctx.lineTo(ax - 2.3, zy(20));
        ctx.lineTo(ax + 2.3, zy(20));
        ctx.closePath();
        ctx.fill();
      }

      // Panel A detailed dimensions
      const dimBotY = pTop + pH - 32;
      drawDimArrow(acx - rUp, dimBotY - 12, acx + rUp, dimBotY - 12, `Harpoon Fins Ø${scad.probeUpperDiameterMm} (R50)`, '#fbbf24', 7);
      drawDimArrow(acx - rL, dimBotY + 3, acx + rL, dimBotY + 3, `Lower Ø${scad.probeLowerDiameterMm} mm`, '#60a5fa', 7);
      drawDimArrow(acx - 10.5 * sc, dimBotY + 17, acx + 10.5 * sc, dimBotY + 17, `Tip Ø21`, '#cbd5e1', 5);
      drawDimArrow(acx - rUp - 10, zy(0), acx - rUp - 10, zy(48), `z=48`, '#fbbf24', 5);
      if (scad.probeKinematicState === 'full_depth') {
        drawDimArrow(acx - rL - 18, zy(-scad.augerStrokeMm), acx - rL - 18, zy(0), `-${scad.augerStrokeMm}`, '#fbbf24', 5);
      }

      const colAX = xA + drawColW + 6;
      drawLeaderColumn(
        [
          { tx: acx + rL, ty: zy(72), lines: ['CFRP BARREL', 'Ø65 · Wall 2.0mm'], accent: '#60a5fa' },
          { tx: acx + rUp, ty: zy(47), lines: ['3× STEEL HARPOON FINS', 'Machined w/ head · R=50mm', 'Matches top-hat radius!'], accent: '#fbbf24' },
          { tx: acx + rL - wallLowPx * 1.5, ty: zy(44), lines: ['HARDENED STEEL HEAD', 'M58×1.5 + Viton O-ring'], accent: '#f97316' },
          { tx: acx + augR + 1.5 * sc, ty: zy(16), lines: ['OPEN INTAKE BORE', 'NO base scraper!', 'Dust/sand/microbes'], accent: '#34d399' },
          { tx: acx + augR, ty: zy(Math.min(-6, augBot + 14)), lines: ['AUGER LIFTS SOIL', `Ø${scad.augerDiameterMm} · -${scad.augerStrokeMm}mm strk`], accent: '#fbbf24' },
        ],
        colAX,
        'left',
        pTop + 26,
        pBot - 30,
        panelW - drawColW - 14
      );
      ctx.restore();
    }

    // PANEL B: UPPER INTER-LAYER SCRAPER (STRICTLY BETWEEN CAROUSEL & SEALING COVER) + ROTATING 7-TUBE FILL (z = 108..202 mm)
    {
      ctx.save();
      ctx.beginPath();
      ctx.rect(xB + 1, pTop + 19, panelW - 2, pH - 20);
      ctx.clip();

      const sc = sharedProbeMechSc;
      const bcx = xB + 36 + (drawColW - 22) * 0.48;
      const zBase = 108;
      const yBot = pTop + pH - 54;
      const zy = (z: number) => yBot - (z - zBase) * sc;
      const rL = (scad.probeLowerDiameterMm / 2) * sc;
      const slR = 16 * sc;
      const tR = scad.tubeCircleRadiusMm * sc;
      const tW = scad.tubeDiameterMm * sc;
      const tubeTopZ = scad.tubeBottomMm + scad.tubeHeightMm;
      const coverZ = scad.scraperZMm + 5; // Carousel sealing cover sits strictly ABOVE scraper blade
      drawCalibratedMmGrid(bcx, zy(0), sc, 10, 20, xB + 1, pTop + 19, panelW - 2, pH - 20);

      // Exact 2.0 mm Ø65 mm lower barrel wall up to z = 200 mm
      for (const s of [-1, 1]) {
        ctx.fillStyle = 'rgba(59, 130, 246, 0.30)';
        ctx.strokeStyle = '#60a5fa';
        ctx.fillRect(s === -1 ? bcx - rL : bcx + rL - wallLowPx, zy(scad.probeLowerLengthMm), wallLowPx, (scad.probeLowerLengthMm - 110) * sc);
        ctx.strokeRect(s === -1 ? bcx - rL : bcx + rL - wallLowPx, zy(scad.probeLowerLengthMm), wallLowPx, (scad.probeLowerLengthMm - 110) * sc);
      }
      // Central auger guide sleeve up to carousel top (open window at scraper station!)
      ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.strokeStyle = '#94a3b8';
      ctx.fillRect(bcx - slR, zy(tubeTopZ), slR * 2, (tubeTopZ - 112) * sc);
      ctx.strokeRect(bcx - slR, zy(tubeTopZ), slR * 2, (tubeTopZ - 112) * sc);

      // Central helical auger lifting regolith/sand/microbes up to scraper blade
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#0f172a';
      ctx.fillRect(bcx - 5 * sc, zy(196), 10 * sc, 84 * sc);
      ctx.strokeRect(bcx - 5 * sc, zy(196), 10 * sc, 84 * sc);
      for (let zf = 114; zf <= scad.scraperZMm + 2; zf += 8) {
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(bcx - 5 * sc - 1, zy(zf));
        ctx.lineTo(bcx + 5 * sc + 1, zy(zf + 4));
        ctx.stroke();
        // Lifted soil particles on flights
        ctx.fillStyle = '#d97706';
        ctx.beginPath();
        ctx.arc(bcx + 2.5 * sc, zy(zf + 2.5), 1.6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Thin-section carousel bearing on central sleeve
      for (const s of [-1, 1]) {
        const bx = s === -1 ? bcx - slR - 6 * sc : bcx + slR;
        ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
        ctx.strokeStyle = '#facc15';
        ctx.fillRect(bx, zy(scad.tubeBottomMm - 4), 6 * sc, 8 * sc);
        ctx.strokeRect(bx, zy(scad.tubeBottomMm - 4), 6 * sc, 8 * sc);
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(bx + 3 * sc, zy(scad.tubeBottomMm - 8), 2.3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rotating 7-tube carousel plate & vials
      ctx.fillStyle = 'rgba(92, 159, 137, 0.30)';
      ctx.strokeStyle = '#5c9f89';
      ctx.fillRect(bcx - tR - tW * 0.65, zy(scad.tubeBottomMm), (tR + tW * 0.65) * 2, 4.5 * sc);

      for (const s of [-1, 1]) {
        const vx = bcx + s * tR;
        ctx.fillStyle = s === 1 ? 'rgba(16, 185, 129, 0.42)' : 'rgba(92, 159, 137, 0.34)';
        ctx.strokeStyle = s === 1 ? '#a7f3d0' : '#5c9f89';
        ctx.fillRect(vx - tW / 2, zy(tubeTopZ), tW, scad.tubeHeightMm * sc);
        ctx.strokeRect(vx - tW / 2, zy(tubeTopZ), tW, scad.tubeHeightMm * sc);
        // Ultrasonic piezo mass transducer under each tube
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(vx - tW * 0.42, zy(scad.tubeBottomMm - 4.5), tW * 0.84, 3.5 * sc);

        // Regolith/sand/microbe fill inside sample tubes
        const fillH = (s === -1 ? 0.68 : 0.48) * scad.tubeHeightMm * sc;
        ctx.fillStyle = 'rgba(217, 119, 6, 0.72)';
        ctx.fillRect(vx - tW / 2 + 1.2, zy(scad.tubeBottomMm) - fillH, tW - 2.4, fillH);
        ctx.fillStyle = '#fde68a';
        for (let g = 0; g < 5; g++) {
          ctx.beginPath();
          ctx.arc(vx - tW * 0.25 + (g % 3) * tW * 0.24, zy(scad.tubeBottomMm) - fillH * (0.25 + g * 0.14), 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // CAROUSEL SEALING COVER sitting strictly ABOVE the scraper (z = coverZ..coverZ+4)
      ctx.fillStyle = 'rgba(249, 115, 22, 0.32)';
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 1.4;
      ctx.fillRect(bcx - rL + wallLowPx, zy(coverZ + 4), (rL - wallLowPx) * 2, 4 * sc);
      ctx.strokeRect(bcx - rL + wallLowPx, zy(coverZ + 4), (rL - wallLowPx) * 2, 4 * sc);
      // Left tube (already filled & rotated): sealed under cover w/ silicone gasket & flexible gas tube -> Lab-on-Chip!
      ctx.fillStyle = '#f97316';
      ctx.fillRect(bcx - tR - tW * 0.48, zy(coverZ), tW * 0.96, 3.5 * sc);
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(bcx - tR, zy(coverZ + 4));
      ctx.bezierCurveTo(bcx - tR, zy(coverZ + 12), bcx - tR - 6 * sc, zy(coverZ + 16), bcx - tR - 5 * sc, zy(198));
      ctx.stroke();

      // UPPER SCRAPER BLADE strictly BETWEEN top of 7-tube carousel (tubeTopZ) & Carousel Sealing Cover (coverZ)!
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(bcx + 5.2 * sc, zy(scad.scraperZMm + 2.2));
      ctx.lineTo(bcx + tR - tW * 0.25, zy(scad.scraperZMm - 1.0));
      ctx.lineTo(bcx + tR - tW * 0.25, zy(scad.scraperZMm - 3.2));
      ctx.lineTo(bcx + 5.2 * sc, zy(scad.scraperZMm));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Scraped sand/dirt/microbes cascading off scraper blade directly down into open active right tube!
      ctx.fillStyle = '#f59e0b';
      for (const [dx, dz] of [
        [7.5, scad.scraperZMm + 0.5],
        [11.5, scad.scraperZMm - 1.2],
        [15.5, scad.scraperZMm - 3.0],
        [scad.tubeCircleRadiusMm - 1.5, tubeTopZ + 1.0],
        [scad.tubeCircleRadiusMm + 1.0, tubeTopZ - 3.5],
        [scad.tubeCircleRadiusMm - 0.5, tubeTopZ - 9.0],
      ]) {
        ctx.beginPath();
        ctx.arc(bcx + dx * sc, zy(dz), 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Carousel rotation arrow (51.4° step to fill next tube)
      const rotY = zy(scad.tubeBottomMm - 14);
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(bcx + tR * 0.75, rotY);
      ctx.quadraticCurveTo(bcx, rotY + 9, bcx - tR * 0.75, rotY);
      ctx.stroke();
      ctx.fillStyle = '#34d399';
      ctx.beginPath();
      ctx.moveTo(bcx - tR * 0.75 - 4, rotY - 1);
      ctx.lineTo(bcx - tR * 0.75 + 2, rotY - 3.5);
      ctx.lineTo(bcx - tR * 0.75 + 1.5, rotY + 3);
      ctx.closePath();
      ctx.fill();
      ctx.font = '700 6.8px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('↻ ROTATE 51.4° TO FILL NEXT TUBE', bcx, rotY + 14);

      // Panel B detailed dimensions
      drawDimArrow(bcx - tR, yBot + 16, bcx + tR, yBot + 16, `Ring Ø${scad.tubeCircleRadiusMm * 2} mm`, '#34d399', 6);
      drawDimArrow(bcx - slR, yBot + 32, bcx + slR, yBot + 32, `Sleeve Ø32`, '#94a3b8', 6);
      drawDimArrow(bcx - rL - 18, zy(scad.tubeBottomMm), bcx - rL - 18, zy(tubeTopZ), `H=${scad.tubeHeightMm}`, '#34d399', 5);
      drawDimArrow(bcx - rL - 18, zy(tubeTopZ), bcx - rL - 18, zy(coverZ), `Gap`, '#38bdf8', 4);

      const colBX = xB + drawColW + 6;
      drawLeaderColumn(
        [
          { tx: bcx + rL - wallLowPx, ty: zy(coverZ + 2), lines: [`SEALING COVER z=${coverZ}`, 'Seals filled tubes', 'Flex gas tube -> LoC'], accent: '#fb923c' },
          { tx: bcx + tR - tW * 0.25, ty: zy(scad.scraperZMm), lines: [`UPPER SCRAPER z=${scad.scraperZMm}`, 'Between carousel & cover', 'Scrapes dirt into tube'], accent: '#38bdf8' },
          { tx: bcx + tR + tW / 2, ty: zy(scad.tubeBottomMm + 22), lines: ['ACTIVE SAMPLE TUBE', `Ø${scad.tubeDiameterMm}×${scad.tubeHeightMm} · fills then`, 'rotates 51.4° under cover'], accent: '#34d399' },
          { tx: bcx + tR + tW * 0.4, ty: zy(scad.tubeBottomMm - 6), lines: ['PIEZO MASS', 'Ultrasonic fill check'], accent: '#7dd3fc' },
          { tx: bcx + slR + 5 * sc, ty: zy(scad.tubeBottomMm - 8), lines: ['CAROUSEL BEARING', 'Indexes 7-tube ring'], accent: '#facc15' },
        ],
        colBX,
        'left',
        pTop + 26,
        pBot - 30,
        panelW - drawColW - 14
      );
      ctx.restore();
    }

    // PANEL C: STEPPED Ø65->Ø100 HOUSING, SPLINE HUB, STEPPER, 5× LoC RING, 8-CELL BATT & DROGUE BAY (z = 178..318 mm)
    {
      ctx.save();
      ctx.beginPath();
      ctx.rect(xC + 1, pTop + 19, panelW - 2, pH - 20);
      ctx.clip();

      const sc = sharedProbeMechSc;
      const ccx = xC + 36 + (drawColW - 22) * 0.48;
      const zBase = 178;
      const yBot = pTop + pH - 52;
      const zy = (z: number) => yBot - (z - zBase) * sc;
      const rL = (scad.probeLowerDiameterMm / 2) * sc;
      const rU = (scad.probeUpperDiameterMm / 2) * sc;
      const stepZ = scad.probeLowerLengthMm; // 200 mm exact transition from Ø65 -> Ø100
      drawCalibratedMmGrid(ccx, zy(0), sc, 10, 20, xC + 1, pTop + 19, panelW - 2, pH - 20);

      // True stepped Ø65 mm lower barrel (z=178..200) -> 45° shoulder -> Ø100 mm upper housing (z=200..300)
      for (const s of [-1, 1]) {
        // Lower Ø65 barrel wall (2.0 mm)
        ctx.fillStyle = 'rgba(59, 130, 246, 0.30)';
        ctx.strokeStyle = '#60a5fa';
        ctx.fillRect(s === -1 ? ccx - rL : ccx + rL - wallLowPx, zy(stepZ), wallLowPx, (stepZ - zBase) * sc);
        ctx.strokeRect(s === -1 ? ccx - rL : ccx + rL - wallLowPx, zy(stepZ), wallLowPx, (stepZ - zBase) * sc);

        // Upper Ø100 housing wall (2.5 mm)
        ctx.fillRect(s === -1 ? ccx - rU : ccx + rU - wallUpPx, zy(derived.probeTotalLengthMm), wallUpPx, scad.probeUpperLengthMm * sc);
        ctx.strokeRect(s === -1 ? ccx - rU : ccx + rU - wallUpPx, zy(derived.probeTotalLengthMm), wallUpPx, scad.probeUpperLengthMm * sc);

        // Annular stepped shoulder deck (z=200..204 mm) from Ø32 center bore out to Ø100 wall (leaves central spline bore clear!)
        const shX0 = s === -1 ? ccx - rU + wallUpPx : ccx + 16 * sc;
        const shW = rU - wallUpPx - 16 * sc;
        ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
        ctx.strokeStyle = '#cbd5e1';
        ctx.fillRect(shX0, zy(stepZ + 4), shW, 4 * sc);
        ctx.strokeRect(shX0, zy(stepZ + 4), shW, 4 * sc);
      }
      // Top cap (z = 297..300 mm)
      ctx.fillStyle = 'rgba(96, 165, 250, 0.35)';
      ctx.strokeStyle = '#60a5fa';
      ctx.fillRect(ccx - rU, zy(derived.probeTotalLengthMm), rU * 2, 3.0 * sc);
      ctx.strokeRect(ccx - rU, zy(derived.probeTotalLengthMm), rU * 2, 3.0 * sc);

      // 2× Coiled-to-Straight Spring-Steel Piano-Wire "Rabbit-Ear" V-Dipole UHF Antenna
      const isProbeStowedC = scad.probeKinematicState === 'stowed';
      for (const s of [-1, 1]) {
        const ax = ccx + s * 10 * sc;
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(ax - 2.5, zy(304), 5, 4 * sc);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(ax - 3, zy(301), 6, 2);
        if (isProbeStowedC) {
          ctx.strokeStyle = '#c084fc';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(ax, zy(306), 4.2, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.strokeStyle = '#c084fc';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(ax, zy(304));
          ctx.lineTo(ax + s * 16, zy(316));
          ctx.stroke();
          ctx.fillStyle = '#e879f9';
          ctx.beginPath();
          ctx.arc(ax + s * 16, zy(316), 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Drogue Bay Floor (z=278 mm) + Stowed 0.85 m Drogue Pack
      ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
      ctx.strokeStyle = '#e2e8f0';
      ctx.fillRect(ccx - rU + wallUpPx, zy(drogueFloorZ + 3), (rU - wallUpPx) * 2, 3 * sc);
      ctx.strokeRect(ccx - rU + wallUpPx, zy(drogueFloorZ + 3), (rU - wallUpPx) * 2, 3 * sc);
      ctx.fillStyle = 'rgba(251, 146, 60, 0.38)';
      ctx.strokeStyle = '#fb923c';
      ctx.fillRect(ccx - rU + 8 * sc, zy(295), (rU - 8 * sc) * 2, (295 - (drogueFloorZ + 3)) * sc);
      ctx.strokeRect(ccx - rU + 8 * sc, zy(295), (rU - 8 * sc) * 2, (295 - (drogueFloorZ + 3)) * sc);

      // 3D-CF vertical avionics standoff rails (z = 204 .. drogueFloorZ)
      for (const s of [-1, 1]) {
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(ccx + s * 42 * sc, zy(drogueFloorZ));
        ctx.lineTo(ccx + s * 42 * sc, zy(stepZ + 4));
        ctx.stroke();
      }

      // Auger shaft + Spline Hub (z=186..202 mm, Ø26 mm) + Hollow-Bore NEMA-8 Stepper (z=204..226 mm, Ø30 mm)
      const augerZ0 =
        scad.probeKinematicState === 'full_depth'
          ? -scad.augerStrokeMm
          : scad.probeKinematicState === 'transfer'
            ? 20
            : 0;
      const augTop = augerZ0 + scad.augerLengthMm;
      if (augTop > zBase) {
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(ccx - 5 * sc, zy(augTop), 10 * sc, (augTop - zBase) * sc);
      }
      ctx.fillStyle = 'rgba(249, 115, 22, 0.55)';
      ctx.strokeStyle = '#fb923c';
      ctx.fillRect(ccx - 13 * sc, zy(scad.driveHubZMm + scad.driveHubHeightMm), 26 * sc, scad.driveHubHeightMm * sc);
      ctx.strokeRect(ccx - 13 * sc, zy(scad.driveHubZMm + scad.driveHubHeightMm), 26 * sc, scad.driveHubHeightMm * sc);
      ctx.fillStyle = 'rgba(100, 116, 139, 0.52)';
      ctx.strokeStyle = '#cbd5e1';
      ctx.fillRect(ccx - 15 * sc, zy(226), 30 * sc, 22 * sc);
      ctx.strokeRect(ccx - 15 * sc, zy(226), 30 * sc, 22 * sc);

      // 5-Chip Lab-on-Chip Assay Ring (true 9.2 × 30 mm @ R = 33.5 mm, z = 208..238 mm) + barbed gas inlets & flex tubes
      for (const s of [-1, 1]) {
        const chipW = 9.2 * sc;
        const chipX = s === -1 ? ccx - 33.5 * sc - chipW / 2 : ccx + 33.5 * sc - chipW / 2;
        ctx.fillStyle = 'rgba(46, 139, 87, 0.52)';
        ctx.strokeStyle = '#6ee7b7';
        ctx.fillRect(chipX, zy(238), chipW, 30 * sc);
        ctx.strokeRect(chipX, zy(238), chipW, 30 * sc);
        // Barbed gas input fitting + small flexible gas tube coming from carousel sealing cover
        ctx.fillStyle = '#fb923c';
        ctx.fillRect(chipX + chipW * 0.32, zy(208), chipW * 0.36, 3.2 * sc);
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(chipX + chipW * 0.5, zy(204.8));
        ctx.quadraticCurveTo(chipX + chipW * 0.5, zy(196), ccx + s * 24 * sc, zy(182));
        ctx.stroke();
      }

      // Upper Electronics & Power Bay (z = 242..276 mm): Non-overlapping Left Bare PWBs + Right 8-Cell (2×4) 3D-CF Battery Carriage
      // Left: 3 stacked bare FR-4 PWBs (RPi0 MCU, 400 MHz UHF, HV/SPI)
      const pwbX = ccx - rU + 6 * sc;
      const pwbW = rU - 11 * sc;
      drawBarePwbEdge(pwbX, zy(273), pwbW, Math.max(5.5, 5.5 * sc), '', '#38bdf8', true);
      drawBarePwbEdge(pwbX, zy(262), pwbW, Math.max(5.5, 5.5 * sc), '', '#34d399', true);
      drawBarePwbEdge(pwbX, zy(251), pwbW, Math.max(5.5, 5.5 * sc), '', '#a855f7', true);

      // Right: 8-Cell (2×4) 3D-CF Battery Carriage (exact 8 amber cells, clean clearance from PWBs)
      const battX = ccx + 6 * sc;
      const battW = rU - 12 * sc;
      const battH = 30 * sc;
      ctx.fillStyle = 'rgba(30, 41, 59, 0.85)';
      ctx.strokeStyle = '#94a3b8';
      ctx.fillRect(battX, zy(274), battW, battH);
      ctx.strokeRect(battX, zy(274), battW, battH);
      ctx.fillStyle = '#f59e0b';
      const cellPadX = 2.2 * sc;
      const cellPadY = 2.0 * sc;
      const cellW = (battW - cellPadX * 3) / 2;
      const cellH = (battH - cellPadY * 5) / 4;
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 2; c++) {
          ctx.fillRect(
            battX + cellPadX + c * (cellW + cellPadX),
            zy(274) + cellPadY + r * (cellH + cellPadY),
            cellW,
            cellH
          );
        }
      }

      // Panel C detailed dimensions
      drawDimArrow(ccx - rU, yBot + 16, ccx + rU, yBot + 16, `Upper Ø${scad.probeUpperDiameterMm} mm`, '#60a5fa', 6);
      drawDimArrow(ccx - rL, yBot + 32, ccx + rL, yBot + 32, `Lower Ø${scad.probeLowerDiameterMm}`, '#94a3b8', 5);
      drawDimArrow(ccx - rU - 18, zy(drogueFloorZ), ccx - rU - 18, zy(derived.probeTotalLengthMm), `22`, '#fb923c', 5);
      drawDimArrow(ccx - rU - 18, zy(stepZ), ccx - rU - 18, zy(drogueFloorZ), `78`, '#94a3b8', 5);
      drawDimArrow(ccx - rL - 18, zy(scad.driveHubZMm), ccx - rL - 18, zy(scad.driveHubZMm + scad.driveHubHeightMm), `${scad.driveHubHeightMm}`, '#facc15', 4);

      const colCX = xC + drawColW + 6;
      drawLeaderColumn(
        [
          { tx: ccx + 16, ty: zy(314), lines: ['2× RABBIT-EAR ANT', 'Coiled->straight ±38°'], accent: '#e879f9' },
          {
            tx: ccx + rU - 8 * sc,
            ty: zy(drogueFloorZ + 9),
            lines: ['DROGUE CHUTE BAY', `Floor z=${drogueFloorZ} mm`, `Clears +${drogueClearMm.toFixed(0)}mm`],
            accent: '#fb923c',
          },
          { tx: battX + battW, ty: zy(259), lines: ['8-CELL 3D-CF BATT', '2×4 pack + bare PWBs', '20+ Wh · 72h close'], accent: '#f59e0b' },
          { tx: ccx + 38 * sc, ty: zy(223), lines: ['5× LAB-ON-CHIP RING', '9.2×30mm · flex gas', 'SCAD-13/14 PASS'], accent: '#6ee7b7' },
          { tx: ccx + 15 * sc, ty: zy(215), lines: ['NEMA-8 STEPPER', 'Hollow-bore gear'], accent: '#cbd5e1' },
          { tx: ccx + 13 * sc, ty: zy(scad.driveHubZMm + 8), lines: ['SPLINE HUB', `SCAD-08 ${liveMetrics.hubEngageMm.toFixed(1)}mm`], accent: '#facc15' },
        ],
        colCX,
        'left',
        pTop + 26,
        pBot - 28,
        panelW - drawColW - 14
      );
      ctx.restore();
    }

    drawGraphicScaleBar(xA + 8, pTop + 24, sharedProbeMechSc, 50, 20);
    drawTitleBlock(
      'PROBE INTEGRAL MECHANISMS',
      'FREYA-PRB-MECH-R12',
      `OPEN INTAKE -> UPPER SCRAPER (CAROUSEL<->COVER) -> ROTATING 7-TUBE FILL`,
      `STATE: ${scad.probeKinematicState.toUpperCase()} | 8-CELL BATT | ALL DIMS IN MM`
    );
    return;
  }

  // =========================================================================
  // VIEW 8B: PARACHUTE MORTAR MODULE CUTAWAY (mortar_cutaway)
  // Shows internal pleated DGB canopy, coiled Kevlar shrouds, sabot & breech
  // =========================================================================
  if (viewMode === 'mortar_cutaway') {
    const mortarOd = derived.mortarOuterDiameterMm;
    const mortarR = mortarOd / 2;
    const flangeOd = derived.mortarFlangeOuterDiameterMm;
    const flangeR = flangeOd / 2;
    const mortarH = derived.mortarHeightMm;
    const flangeT = derived.mortarIntegratedTopFlangeMm;
    const ringId = derived.matingRingInnerRadiusMm * 2;
    const ringOd = derived.matingRingOuterRadiusMm * 2;
    const latchBcd = derived.remLatchBoltCircleMm;
    const latchR = latchBcd / 2;
    const shroudCount = configKey === 'A' ? 12 : 16;
    const shroudLenM = (m.pcmChuteM * 1.7).toFixed(2);
    const radialClearMm = (ringId - mortarOd) / 2;

    drawHeaderBar(
      `INTEGRATED-TOP PANCAKE MORTAR — 120° CUTAWAY (INTERNAL ${(m.pcmChuteM * 1000).toFixed(0)} mm DGB CHUTE & COILED KEVLAR SHROUDS)`,
      `CARRIER-OD Ø${mortarOd.toFixed(0)}×${mortarH.toFixed(0)} mm (${derived.mortarVolumeL.toFixed(2)} L) · TOP FLANGE Ø${flangeOd.toFixed(0)} mm · 3× FEMALE REM LATCHES @ BCD Ø${latchBcd.toFixed(0)} mm · RING CLEAR +${radialClearMm.toFixed(1)} mm`
    );

    const pTop = contentTop + 4;
    const pBot = h - pad - 10;
    const pH = pBot - pTop;
    const totalW = w - (pad + 10) * 2;
    const leftW = Math.round(totalW * 0.44);
    const rightW = Math.round(totalW * 0.24);
    const midW = totalW - leftW - rightW - 20;
    const leftX = pad + 10;
    const midX = leftX + leftW + 10;
    const rightX = midX + midW + 10;

    const midTopH = Math.round((pH - 10) * 0.52);
    const midBotY = pTop + midTopH + 10;
    const midBotH = pBot - midBotY - titleBlockH - 6;

    drawSubPanelFrame(
      leftX,
      pTop,
      leftW,
      pH,
      'SECTION A-A: MORTAR CUTAWAY ELEVATION (PLEATED DGB CANOPY + COILED SHROUDS + BREECH)',
      '#f97316'
    );
    drawSubPanelFrame(
      midX,
      pTop,
      midW,
      midTopH,
      'VIEW B-B: SPLIT PLAN (LEFT: 3× FEMALE LATCH LID · RIGHT: CUTAWAY CANOPY & SHROUD COILS)',
      '#38bdf8'
    );
    drawSubPanelFrame(
      midX,
      midBotY,
      midW,
      Math.max(135, midBotH),
      'VIEW C-C: 120° CUTAWAY HARDWARE PHOTOGRAPH (INTERNAL DGB CHUTE & COILED SHROUDS)',
      '#facc15'
    );

    // -----------------------------------------------------------------------
    // PANEL 1 (LEFT): Full Cutaway Cross-Section Elevation
    // -----------------------------------------------------------------------
    {
      ctx.save();
      ctx.beginPath();
      ctx.rect(leftX + 1, pTop + 19, leftW - 2, pH - 20);
      ctx.clip();

      const elevSc = Math.min((leftW - 125) / (Math.max(flangeOd, ringOd) + 30), (pH - 175) / (mortarH + 62));
      const ecx = leftX + leftW * 0.44;
      const eBotY = pTop + pH * 0.72;
      const ez = (zMm: number) => eBotY - zMm * elevSc;

      drawCalibratedMmGrid(ecx, eBotY, elevSc, 25, 50, leftX + 1, pTop + 19, leftW - 2, pH - 20);

      const mRpx = mortarR * elevSc;
      const fRpx = flangeR * elevSc;
      const ringInPx = (ringId / 2) * elevSc;
      const ringOutPx = (ringOd / 2) * elevSc;
      const wallPx = Math.max(5, 7 * elevSc);
      const flangeTpx = Math.max(5, flangeT * elevSc);

      // Ghost 3D-CF Top Cover Mating Ring (shows mortar barrel ejecting cleanly through bore)
      for (const s of [-1, 1]) {
        const rx0 = s === -1 ? ecx - ringOutPx : ecx + ringInPx;
        const rw = Math.max(8, ringOutPx - ringInPx);
        ctx.fillStyle = 'rgba(52, 211, 153, 0.16)';
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.65)';
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 1.1;
        ctx.fillRect(rx0, ez(mortarH - flangeT), rw, 16 * elevSc);
        ctx.strokeRect(rx0, ez(mortarH - flangeT), rw, 16 * elevSc);
        ctx.setLineDash([]);
      }

      // Ghost Carrier Top Deck directly beneath mortar (same OD as mortar barrel!)
      ctx.fillStyle = 'rgba(148, 163, 184, 0.12)';
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.48)';
      ctx.setLineDash([5, 3]);
      ctx.fillRect(ecx - mRpx, ez(0), mRpx * 2, 26 * elevSc);
      ctx.strokeRect(ecx - mRpx, ez(0), mRpx * 2, 26 * elevSc);
      ctx.setLineDash([]);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 7.5px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`CARRIER TOP (MATCHED OD Ø${mortarOd.toFixed(0)} mm — EJECTS WITH MORTAR)`, ecx, ez(-15));

      // Ghost REM Bottom Male Release Pins above 3× female latches
      for (const s of [-1, 1]) {
        const lx = ecx + s * latchR * elevSc;
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
        ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.rect(lx - 9 * elevSc, ez(mortarH + 34), 18 * elevSc, 22 * elevSc);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        // Downward alignment arrow
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(lx, ez(mortarH + 12));
        ctx.lineTo(lx, ez(mortarH + 3));
        ctx.stroke();
      }

      // 3D-CF Mortar Housing Cross-Section (bottom floor, outer walls, top lid & small top flange)
      const shellPath = () => {
        ctx.moveTo(ecx - fRpx, ez(mortarH));
        ctx.lineTo(ecx + fRpx, ez(mortarH));
        ctx.lineTo(ecx + fRpx, ez(mortarH - flangeT));
        ctx.lineTo(ecx + mRpx, ez(mortarH - flangeT));
        ctx.lineTo(ecx + mRpx, ez(0));
        ctx.lineTo(ecx - mRpx, ez(0));
        ctx.lineTo(ecx - mRpx, ez(mortarH - flangeT));
        ctx.lineTo(ecx - fRpx, ez(mortarH - flangeT));
        ctx.closePath();
      };
      ctx.fillStyle = 'rgba(51, 65, 85, 0.75)';
      ctx.beginPath();
      shellPath();
      ctx.fill();
      fillHatch(shellPath, 45, 7, 'rgba(148, 163, 184, 0.25)');
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      shellPath();
      ctx.stroke();

      // Carve dark internal parachute & shroud chamber
      const cavLeft = ecx - mRpx + wallPx;
      const cavRight = ecx + mRpx - wallPx;
      const cavTop = ez(mortarH - flangeT - 3);
      const cavBot = ez(7);
      ctx.fillStyle = '#070f1d';
      ctx.fillRect(cavLeft, cavTop, cavRight - cavLeft, cavBot - cavTop);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1;
      ctx.strokeRect(cavLeft, cavTop, cavRight - cavLeft, cavBot - cavTop);

      // 3× Top Female REM Latch Receptacles (cutaway pockets on left/right + center rear boss)
      for (const s of [-1, 1]) {
        const lx = ecx + s * latchR * elevSc;
        ctx.fillStyle = '#475569';
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.2;
        ctx.fillRect(lx - 18 * elevSc, ez(mortarH + 6), 36 * elevSc, 14 * elevSc);
        ctx.strokeRect(lx - 18 * elevSc, ez(mortarH + 6), 36 * elevSc, 14 * elevSc);
        // Inner recessed female locking pocket
        ctx.fillStyle = '#0b1526';
        ctx.fillRect(lx - 10 * elevSc, ez(mortarH + 6), 20 * elevSc, 10 * elevSc);
        ctx.strokeStyle = '#38bdf8';
        ctx.strokeRect(lx - 10 * elevSc, ez(mortarH + 6), 20 * elevSc, 10 * elevSc);
      }

      // Central Pyro / High-Force Helical Spring Ejection Breech (Red-Anodized Cylinder)
      const breechW = 54 * elevSc;
      const breechH = 32 * elevSc;
      ctx.fillStyle = 'rgba(185, 28, 28, 0.78)';
      ctx.strokeStyle = '#fca5a5';
      ctx.lineWidth = 1.2;
      ctx.fillRect(ecx - breechW / 2, cavBot - breechH, breechW, breechH);
      ctx.strokeRect(ecx - breechW / 2, cavBot - breechH, breechW, breechH);
      // Helical spring coils inside breech
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const spTop = cavBot - breechH + 6;
      const spBot = cavBot - 4;
      for (let k = 0; k <= 8; k++) {
        const sy = spBot - ((spBot - spTop) * k) / 8;
        const sx = ecx + (k % 2 === 0 ? -breechW * 0.25 : breechW * 0.25);
        if (k === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();

      // Perforated 3D-CF Sabot Pusher Disc directly above breech
      const canopyRpx = (mortarR - 38) * elevSc;
      const sabotY = ez(24);
      const sabotH = Math.max(4, 5 * elevSc);
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.1;
      ctx.fillRect(ecx - canopyRpx - 6 * elevSc, sabotY, (canopyRpx + 6 * elevSc) * 2, sabotH);
      ctx.strokeRect(ecx - canopyRpx - 6 * elevSc, sabotY, (canopyRpx + 6 * elevSc) * 2, sabotH);
      // Sabot gas-vent perforations
      ctx.fillStyle = '#070f1d';
      for (const px of [-0.72, -0.46, 0.46, 0.72]) {
        ctx.fillRect(ecx + px * canopyRpx - 2.5, sabotY + 1, 5, sabotH - 2);
      }

      // Accordion-Pleated Bright Aerospace-Orange DGB Parachute Canopy
      const pleatCount = 9;
      const canopyBotY = sabotY - 2;
      const canopyTopY = cavTop + 16 * elevSc;
      const pleatH = (canopyBotY - canopyTopY) / pleatCount;
      for (let k = 0; k < pleatCount; k++) {
        const py0 = canopyBotY - (k + 1) * pleatH;
        const inset = k % 2 === 0 ? 0 : 7 * elevSc;
        const wHalf = canopyRpx - inset;
        const grad = ctx.createLinearGradient(ecx - wHalf, py0, ecx + wHalf, py0);
        grad.addColorStop(0, '#c2410c');
        grad.addColorStop(0.5, '#fb923c');
        grad.addColorStop(1, '#c2410c');
        ctx.fillStyle = grad;
        ctx.strokeStyle = '#fed7aa';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.roundRect(ecx - wHalf, py0 + 0.8, wHalf * 2, Math.max(2, pleatH - 1.6), 3);
        ctx.fill();
        ctx.stroke();
      }

      // Neatly Coiled Golden-Yellow Braided Kevlar Shroud Bundles (Annular Perimeter Channel + Riser Swivel)
      for (const s of [-1, 1]) {
        const chCenter = ecx + s * (canopyRpx + (mRpx - wallPx - canopyRpx) * 0.54);
        const chW = Math.max(10, (mRpx - wallPx - canopyRpx) * 0.78);
        // 5 vertical loops of braided Kevlar shroud coils
        for (let r = 0; r < 5; r++) {
          const rx = chCenter + (r - 2) * (chW / 5.4);
          ctx.strokeStyle = r % 2 === 0 ? '#facc15' : '#eab308';
          ctx.lineWidth = 2.1;
          ctx.beginPath();
          ctx.moveTo(rx, cavTop + 12 * elevSc);
          ctx.lineTo(rx, cavBot - 10 * elevSc);
          ctx.quadraticCurveTo(rx, cavBot - 3 * elevSc, rx - s * 4, cavBot - 5 * elevSc);
          ctx.stroke();
        }
        // Bottom serpentine fold loops under sabot perimeter
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(chCenter - s * 8 * elevSc, cavBot - 8 * elevSc, 7 * elevSc, 0, Math.PI, false);
        ctx.stroke();

        // Integral 3D-CF Anchor Loop & Upper Bridle to Central Swivel Knot
        const ancX = ecx + s * (canopyRpx + 2 * elevSc);
        const ancY = cavTop + 11 * elevSc;
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(ancX, ancY, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Yellow braided riser bridle converging to central swivel knot
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(ancX, ancY);
        ctx.lineTo(ecx, cavTop + 5 * elevSc);
        ctx.stroke();
      }
      // Central braided Kevlar swivel knot
      ctx.fillStyle = '#eab308';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(ecx, cavTop + 5 * elevSc, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // ASME Dimensions on Cutaway Elevation
      drawDimArrow(ecx - fRpx, ez(mortarH) - 24, ecx + fRpx, ez(mortarH) - 24, `Top Flange Ø${flangeOd.toFixed(0)}`, '#34d399', 6);
      drawDimArrow(ecx - mRpx, ez(-36), ecx + mRpx, ez(-36), `Mortar Barrel == Carrier OD Ø${mortarOd.toFixed(0)}`, '#f97316', 6);
      drawDimArrow(ecx - fRpx - 22, ez(0), ecx - fRpx - 22, ez(mortarH), `H ${mortarH.toFixed(0)}`, '#cbd5e1', 6);
      drawDimArrow(ecx - latchR * elevSc, ez(mortarH + 40), ecx + latchR * elevSc, ez(mortarH + 40), `3× Female Latch BCD Ø${latchBcd.toFixed(0)}`, '#38bdf8', 6);

      // Clean Leader Callouts on Right Side of Elevation
      const leaderX = leftX + leftW - 14;
      drawLeaderColumn(
        [
          {
            tx: ecx + latchR * elevSc + 10 * elevSc,
            ty: ez(mortarH + 2),
            lines: ['3× FEMALE REM LATCHES', 'Mates to REM male pins'],
            accent: '#38bdf8',
          },
          {
            tx: ecx + fRpx - 4,
            ty: ez(mortarH - flangeT / 2),
            lines: ['SMALL TOP RING FLANGE', `Ø${flangeOd.toFixed(0)} · 12× M3`],
            accent: '#34d399',
          },
          {
            tx: ecx + 6,
            ty: cavTop + 5 * elevSc,
            lines: ['CENTRAL RISER SWIVEL', '3× 3D-CF anchor loops'],
            accent: '#facc15',
          },
          {
            tx: ecx + canopyRpx * 0.5,
            ty: (canopyTopY + canopyBotY) / 2,
            lines: [`${(m.pcmChuteM * 1000).toFixed(0)} mm DGB CANOPY`, 'Accordion-pleated orange'],
            accent: '#fb923c',
          },
          {
            tx: ecx + mRpx - wallPx - 8 * elevSc,
            ty: (cavTop + cavBot) * 0.62,
            lines: ['COILED KEVLAR SHROUDS', `${shroudCount}× lines (~${shroudLenM} m)`],
            accent: '#facc15',
          },
          {
            tx: ecx + breechW * 0.45,
            ty: cavBot - breechH * 0.5,
            lines: ['PYRO / SPRING BREECH', '+ Perforated CF sabot'],
            accent: '#f87171',
          },
        ],
        leaderX,
        'right',
        pTop + 26,
        pBot - 18,
        Math.max(105, leftW * 0.28)
      );

      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // PANEL 2 (CENTER-TOP): Split Plan View (Left = Lid, Right = Cutaway)
    // -----------------------------------------------------------------------
    {
      ctx.save();
      ctx.beginPath();
      ctx.rect(midX + 1, pTop + 19, midW - 2, midTopH - 20);
      ctx.clip();

      const pCx = midX + midW * 0.5;
      const pCy = pTop + 22 + (midTopH - 34) * 0.5;
      const planSc = Math.min((midW - 44) / (flangeOd + 24), (midTopH - 52) / (flangeOd + 24));
      const fR = flangeR * planSc;
      const mR = mortarR * planSc;
      const cR = (mortarR - 36) * planSc;
      const lR = latchR * planSc;

      // Outer Flange Ring
      ctx.fillStyle = 'rgba(51, 65, 85, 0.68)';
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(pCx, pCy, fR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 12× M3 Top Flange Holes
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI * 2) / 12;
        const hr = (mortarR + (flangeR - mortarR) * 0.56) * planSc;
        ctx.fillStyle = '#08101c';
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(pCx + Math.cos(a) * hr, pCy + Math.sin(a) * hr, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Right Half (Cutaway Open Interior): Coiled Kevlar Shroud Annular Channel + Pleated Orange Canopy
      ctx.save();
      ctx.beginPath();
      ctx.arc(pCx, pCy, mR - 3, -Math.PI / 2, Math.PI / 2);
      ctx.closePath();
      ctx.clip();

      ctx.fillStyle = '#070f1d';
      ctx.fillRect(pCx, pCy - mR, mR, mR * 2);

      // Coiled Kevlar Shroud Rings in Outer Channel
      for (let ring = 0; ring < 3; ring++) {
        const rr = cR + 4 + ring * ((mR - cR - 9) / 2.5);
        ctx.strokeStyle = ring % 2 === 0 ? '#facc15' : '#eab308';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(pCx, pCy, rr, -Math.PI / 2, Math.PI / 2);
        ctx.stroke();
      }

      // Radially Pleated Orange DGB Canopy Gores
      ctx.fillStyle = 'rgba(234, 88, 12, 0.82)';
      ctx.strokeStyle = '#fed7aa';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(pCx, pCy, cR, -Math.PI / 2, Math.PI / 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      for (let g = -5; g <= 5; g++) {
        const ga = (g * Math.PI) / 12;
        ctx.strokeStyle = 'rgba(124, 45, 18, 0.75)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pCx, pCy);
        ctx.lineTo(pCx + Math.cos(ga) * cR, pCy + Math.sin(ga) * cR);
        ctx.stroke();
      }

      // Central Pyro Breech + Riser Swivel Hub
      ctx.fillStyle = '#991b1b';
      ctx.strokeStyle = '#fca5a5';
      ctx.beginPath();
      ctx.arc(pCx, pCy, 26 * planSc, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(pCx, pCy, 9 * planSc, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Left Half (Closed CF Top Lid)
      ctx.save();
      ctx.beginPath();
      ctx.arc(pCx, pCy, mR, Math.PI / 2, (Math.PI * 3) / 2);
      ctx.closePath();
      ctx.fillStyle = 'rgba(30, 41, 59, 0.92)';
      ctx.fill();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();

      // 3× Female REM Latch Receptacles (0°, 120°, 240° rotated so 2 appear on left lid + 1 cutaway)
      for (const deg of [120, 240, 0]) {
        const rad = (deg * Math.PI) / 180;
        const lx = pCx + Math.cos(rad) * lR;
        const ly = pCy + Math.sin(rad) * lR;
        ctx.fillStyle = deg === 0 ? 'rgba(71, 85, 105, 0.45)' : '#475569';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(lx, ly, 16 * planSc, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#08101c';
        ctx.beginPath();
        ctx.arc(lx, ly, 8 * planSc, 0, Math.PI * 2);
        ctx.fill();
      }

      // Split section center line
      ctx.strokeStyle = '#facc15';
      ctx.setLineDash([5, 3]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(pCx, pCy - fR - 8);
      ctx.lineTo(pCx, pCy + fR + 8);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '700 7.2px "IBM Plex Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText('CLOSED TOP LID', pCx - 8, pCy - fR - 2);
      ctx.fillStyle = '#fb923c';
      ctx.textAlign = 'left';
      ctx.fillText('CUTAWAY INTERIOR', pCx + 8, pCy - fR - 2);

      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // PANEL 3 (CENTER-BOTTOM): Embedded Photorealistic 120° Cutaway Hardware View
    // -----------------------------------------------------------------------
    {
      const img = getCotsImage('dgb_parachute_cutaway');
      const boxX = midX + 6;
      const boxY = midBotY + 22;
      const boxW = midW - 12;
      const boxH = Math.max(105, midBotH - 28);
      ctx.save();
      const boxGrad = ctx.createRadialGradient(
        boxX + boxW / 2,
        boxY + boxH / 2,
        boxH * 0.12,
        boxX + boxW / 2,
        boxY + boxH / 2,
        boxW * 0.62
      );
      boxGrad.addColorStop(0, '#1e293b');
      boxGrad.addColorStop(1, '#09111f');
      ctx.fillStyle = boxGrad;
      ctx.fillRect(boxX, boxY, boxW, boxH);
      if (img) {
        const imgAspect = img.naturalWidth / img.naturalHeight;
        const boxAspect = boxW / boxH;
        let dw = boxW;
        let dh = boxH;
        if (imgAspect > boxAspect) {
          dh = boxW / imgAspect;
        } else {
          dw = boxH * imgAspect;
        }
        const dx = boxX + (boxW - dw) / 2;
        const dy = boxY + (boxH - dh) / 2;
        ctx.drawImage(img, dx, dy, dw, dh);
      } else {
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 9px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('Loading Cutaway Mortar Hardware View…', boxX + boxW / 2, boxY + boxH / 2);
      }
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
      ctx.lineWidth = 1;
      ctx.strokeRect(boxX, boxY, boxW, boxH);
      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // PANEL 4 (RIGHT COLUMN): Mortar & DGB Parachute Specs + Extraction Sequence
    // -----------------------------------------------------------------------
    const dimH = drawDimSummaryBox(rightX, pTop, rightW, 'MORTAR & DGB PARACHUTE SPECS', [
      ['Mortar OD (==Car)', `Ø${mortarOd.toFixed(1)} mm`],
      ['Mortar Height', `${mortarH.toFixed(1)} mm (${derived.mortarVolumeL.toFixed(2)} L)`],
      ['Top Ring Flange', `Ø${flangeOd.toFixed(1)} × ${flangeT.toFixed(1)} mm (12× M3)`],
      ['Mating Ring Bore', `Ø${ringId.toFixed(1)} (+${radialClearMm.toFixed(1)} mm/side)`],
      ['REM Latch Array', `3× Female @ BCD Ø${latchBcd.toFixed(0)} mm`],
      ['DGB Canopy OD', `${(m.pcmChuteM * 1000).toFixed(0)} mm (Disk-Gap-Band)`],
      ['Kevlar Shrouds', `${shroudCount}× coiled · ~${shroudLenM} m ea`],
      ['Riser Anchors', `3× integral 3D-CF + swivel`],
      ['Ejection Breech', `Central pyro / spring + sabot`],
      ['Extract Gate', `M=${liveMetrics.extMach.toFixed(2)} · q=${liveMetrics.extQPa.toFixed(0)} Pa`],
    ]);

    const seqY = pTop + dimH + 10;
    const seqH = Math.max(92, pBot - seqY - titleBlockH - 6);
    ctx.save();
    ctx.fillStyle = 'rgba(8, 16, 28, 0.90)';
    ctx.fillRect(rightX, seqY, rightW, seqH);
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.48)';
    ctx.strokeRect(rightX, seqY, rightW, seqH);
    ctx.fillStyle = '#fb923c';
    ctx.font = '700 8px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('CHUTE EXTRACTION SEQUENCE', rightX + 8, seqY + 7);

    const steps: [string, string][] = [
      ['1. REM JETTISON', '3× male pins release from top female latches'],
      ['2. MORTAR FIRE', 'Pyro/spring breech drives perforated CF sabot'],
      ['3. CANOPY DEPLOY', 'Pleated DGB canopy exits aft into supersonic wake'],
      ['4. SHROUD PAYOUT', 'Perimeter coiled Kevlar lines pay out tangle-free'],
      ['5. RING EJECTION', `Mortar & Carrier (Ø${mortarOd.toFixed(0)}) clear Ø${ringId.toFixed(0)} ring`],
    ];
    let sy = seqY + 23;
    for (const [k, v] of steps) {
      if (sy + 14 > seqY + seqH - 4) break;
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 7.2px "IBM Plex Mono", monospace';
      ctx.fillText(k, rightX + 8, sy, rightW - 16);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '7.0px "IBM Plex Mono", monospace';
      ctx.fillText(v, rightX + 8, sy + 9.5, rightW - 16);
      sy += 22;
    }
    ctx.restore();

    drawTitleBlock(
      'PARACHUTE MORTAR MODULE CUTAWAY',
      `FREYA-MRT-CUT-${configKey}-R12`,
      `CARRIER-OD Ø${mortarOd.toFixed(0)}×${mortarH.toFixed(0)} | ${(m.pcmChuteM * 1000).toFixed(0)}mm DGB + ${shroudCount}× COILED SHROUDS`,
      `3× FEMALE REM LATCHES | FLANGE Ø${flangeOd.toFixed(0)} | ALL DIMS IN MM`
    );
    return;
  }

  // =========================================================================
  // VIEW 9: LAB-ON-CHIP 30×12 mm OPTICAL CARTRIDGE (loc_chip, Appendix A)
  // =========================================================================
  if (viewMode === 'loc_chip') {
    const locMode = scad.locViewMode ?? 'exploded';
    const eGap = locMode === 'exploded' ? 5 : 0;
    const L = 30;
    const W = 12;
    const baseH = 2;
    const lidH = 1;
    const pcbH = 1;
    const xs = [9, 15, 21];
    const cellVolUl = Math.PI * 2 * 2 * 1;

    drawHeaderBar(
      `FREYA LAB-ON-CHIP + DIGITAL SCINTILLATOR & 3D-CF CUTOUT SiPM CLAMPS (30×12×9.2 mm CLAMPED)`,
      `MODE: ${locMode.toUpperCase()} · 5 MODULES/PROBE (30.25 g = 1.51%) · 3 CELLS (${cellVolUl.toFixed(2)} µL) · 3D-CF CUTOUTS (ZERO METAL) · 355 mW`
    );

    const pTop = contentTop + 4;
    const pBot = h - pad - 10;
    const pH = pBot - pTop;
    const leftW = w * 0.44;
    const rightW = w - (pad + 10) * 2 - leftW - 10;
    const leftX = pad + 10;
    const rightX = leftX + leftW + 10;
    const topRightH = Math.round((pH - 8) * 0.50);
    const botRightY = pTop + topRightH + 8;
    const botRightH = pBot - botRightY - titleBlockH - 6;

    drawSubPanelFrame(
      leftX,
      pTop,
      leftW,
      pH,
      `VIEW A-A: 3D ISO — GAS CHANNELS, BARBED INLET & SiPM CLAMP (${locMode.toUpperCase()})`,
      '#38bdf8'
    );
    drawSubPanelFrame(
      rightX,
      pTop,
      rightW,
      topRightH,
      'VIEW B-B: TOP PLAN — MICROFLUIDIC GAS CHANNELS + FLEX TUBE FROM SAMPLE TUBE SEAL',
      '#22c55e'
    );
    drawSubPanelFrame(
      rightX,
      botRightY,
      rightW,
      Math.max(150, botRightH),
      'SECTION C-C: BARBED GAS INPUT FITTING -> HEADSPACE GAS CHANNEL -> 3 OPTICAL CELLS',
      '#fb923c'
    );

    // -----------------------------------------------------------------------
    // PANEL 1 (LEFT): True Isometric Projection matching Appendix A SCAD
    // -----------------------------------------------------------------------
    ctx.save();
    ctx.beginPath();
    ctx.rect(leftX + 1, pTop + 19, leftW - 2, pH - 20);
    ctx.clip();

    const isoSc = Math.min(leftW / 44, (pH - 95) / (locMode === 'exploded' ? 32 : 20));
    const maxZ = locMode === 'base' ? baseH : locMode === 'exploded' ? 23.2 : 9.2;
    const isoOx = leftX + leftW * 0.46;
    const isoOy = pTop + pH * 0.57 + (maxZ * isoSc * 0.32);

    const projectIso = (xMm: number, yMm: number, zMm: number): [number, number] => {
      const cx = xMm - L / 2;
      const cy = yMm - W / 2;
      const cz = zMm;
      const sx = isoOx + (cx - cy) * isoSc * 0.866;
      const sy = isoOy + (cx + cy) * isoSc * 0.5 - cz * isoSc;
      return [sx, sy];
    };

    const drawIsoBox = (
      x0: number,
      y0: number,
      z0: number,
      dx: number,
      dy: number,
      dz: number,
      topFill: string,
      frontFill: string,
      sideFill: string,
      stroke = 'rgba(241,245,249,0.55)'
    ) => {
      const p001 = projectIso(x0, y0, z0 + dz);
      const p101 = projectIso(x0 + dx, y0, z0 + dz);
      const p111 = projectIso(x0 + dx, y0 + dy, z0 + dz);
      const p011 = projectIso(x0, y0 + dy, z0 + dz);
      const p000 = projectIso(x0, y0, z0);
      const p100 = projectIso(x0 + dx, y0, z0);
      const p110 = projectIso(x0 + dx, y0 + dy, z0);

      ctx.fillStyle = frontFill;
      ctx.beginPath();
      ctx.moveTo(p000[0], p000[1]);
      ctx.lineTo(p100[0], p100[1]);
      ctx.lineTo(p101[0], p101[1]);
      ctx.lineTo(p001[0], p001[1]);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 0.85;
      ctx.stroke();

      ctx.fillStyle = sideFill;
      ctx.beginPath();
      ctx.moveTo(p100[0], p100[1]);
      ctx.lineTo(p110[0], p110[1]);
      ctx.lineTo(p111[0], p111[1]);
      ctx.lineTo(p101[0], p101[1]);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = topFill;
      ctx.beginPath();
      ctx.moveTo(p001[0], p001[1]);
      ctx.lineTo(p101[0], p101[1]);
      ctx.lineTo(p111[0], p111[1]);
      ctx.lineTo(p011[0], p011[1]);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };

    const drawIsoCircle = (cxMm: number, cyMm: number, zMm: number, rMm: number, fill: string, stroke: string) => {
      ctx.beginPath();
      const steps = 28;
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const [px, py] = projectIso(cxMm + Math.cos(a) * rMm, cyMm + Math.sin(a) * rMm, zMm);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 0.8;
      ctx.stroke();
    };

    if (locMode !== 'base') {
      drawIsoBox(0, 0, 0, L, W, pcbH, '#2e8b57', '#236b43', '#1c5636', '#6ee7b7');
      for (const hx of [2, L - 2]) {
        for (const hy of [2, W - 2]) {
          drawIsoCircle(hx, hy, pcbH, 0.65, '#08101c', '#6ee7b7');
        }
      }
      for (const cx of xs) {
        drawIsoBox(cx - 1.5, 4.5, 1, 3, 3, 0.8, '#facc15', '#ca8a04', '#a16207', '#fef08a');
        drawIsoBox(cx - 1, 5, 2, 2, 2, 0.5, '#3b82f6', '#1d4ed8', '#1e40af', '#93c5fd');
      }
      drawIsoBox(23.2, 4.25, 1.0, 3.5, 3.5, 0.8, '#0f172a', '#1e293b', '#020617', '#2dd4bf');
    }

    // 3. Fluidic Base + Internal Microfluidic GAS CHANNELS (Main + 2× Bypass + P/T Sensor Tap)
    const baseZ = locMode === 'base' ? 0 : 2.5 + eGap;
    drawIsoBox(0, 0, baseZ, L, W, baseH, '#cbd5e1', '#94a3b8', '#64748b', '#e2e8f0');
    // Main headspace gas manifold channel x=4..26, y=5.6..6.4
    drawIsoBox(4, 5.6, baseZ + baseH - 0.15, 22, 0.8, 0.15, '#22d3ee', '#0ea5e9', '#0284c7', '#67e8f9');
    // Upper & lower bypass gas equalization channels + vertical splitters
    drawIsoBox(6, 2.5, baseZ + baseH - 0.12, 18, 0.45, 0.12, '#38bdf8', '#0284c7', '#0369a1', '#7dd3fc');
    drawIsoBox(6, 9.05, baseZ + baseH - 0.12, 18, 0.45, 0.12, '#38bdf8', '#0284c7', '#0369a1', '#7dd3fc');
    drawIsoBox(5.8, 2.5, baseZ + baseH - 0.12, 0.45, 7.0, 0.12, '#38bdf8', '#0284c7', '#0369a1', '#7dd3fc');
    drawIsoBox(23.75, 2.5, baseZ + baseH - 0.12, 0.45, 7.0, 0.12, '#38bdf8', '#0284c7', '#0369a1', '#7dd3fc');
    // Three 4 mm gas/assay optical chambers at xs = [9, 15, 21]
    for (const cx of xs) {
      drawIsoCircle(cx, W / 2, baseZ + baseH, 2.0, 'rgba(34, 211, 238, 0.45)', '#0284c7');
    }
    for (const hx of [2, L - 2]) {
      for (const hy of [2, W - 2]) {
        drawIsoCircle(hx, hy, baseZ + baseH, 0.65, '#08101c', '#94a3b8');
      }
    }

    if (locMode !== 'base') {
      const lidZ = 4.5 + 2 * eGap;
      drawIsoBox(
        0,
        0,
        lidZ,
        L,
        W,
        lidH,
        'rgba(125, 211, 252, 0.36)',
        'rgba(56, 189, 248, 0.24)',
        'rgba(14, 165, 233, 0.22)',
        'rgba(186, 230, 253, 0.78)'
      );
      for (const hx of [2, L - 2]) {
        for (const hy of [2, W - 2]) {
          drawIsoCircle(hx, hy, lidZ + lidH, 0.65, '#08101c', '#bae6fd');
        }
      }

      // 5. BARBED GAS INPUT FITTING at x=4 (connects via small flexible tube to Sample Tube Top Seal) + Exhaust Vent at x=26
      const portZ = 5.5 + 2 * eGap;
      // Stepped Barbed Gas Input Fitting (x=4)
      drawIsoCircle(4, 6, portZ, 1.35, '#ea580c', '#fed7aa');
      drawIsoCircle(4, 6, portZ + 0.8, 1.35, '#f97316', '#fed7aa');
      drawIsoCircle(4, 6, portZ + 1.8, 1.2, '#fb923c', '#ffedd5');
      drawIsoCircle(4, 6, portZ + 3.0, 1.1, '#fb923c', '#ffedd5');
      drawIsoCircle(4, 6, portZ + 3.8, 0.9, '#fdba74', '#fff7ed');
      drawIsoCircle(4, 6, portZ + 3.8, 0.55, '#08101c', '#fed7aa');
      // Small flexible silicone/PTFE gas-collection tube arching from Barbed Inlet up to Sample Tube Top Seal!
      const [bTopX, bTopY] = projectIso(4, 6, portZ + 3.8);
      const [sealX, sealY] = projectIso(-4.5, 1.5, portZ + 6.5);
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.88)';
      ctx.lineWidth = Math.max(3.2, isoSc * 0.45);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bTopX, bTopY);
      ctx.bezierCurveTo(bTopX - 6, bTopY - 24, sealX + 16, sealY - 22, sealX, sealY);
      ctx.stroke();
      ctx.strokeStyle = '#08101c';
      ctx.lineWidth = Math.max(1.1, isoSc * 0.14);
      ctx.stroke();
      // Compact Sample Tube Top Seal Cap badge on the flexible tube end
      ctx.fillStyle = 'rgba(249, 115, 22, 0.85)';
      ctx.strokeStyle = '#fed7aa';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.arc(sealX, sealY, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#67e8f9';
      ctx.font = '700 7px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('FLEX TUBE FROM', sealX - 18, sealY - 20);
      ctx.fillText('SAMPLE TUBE SEAL', sealX - 18, sealY - 11);

      // Exhaust / Return Vent Port at x=26
      drawIsoCircle(26, 6, portZ, 1.1, '#ea580c', '#fed7aa');
      drawIsoCircle(26, 6, portZ + 2, 1.1, '#fb923c', '#ffedd5');
      drawIsoCircle(26, 6, portZ + 2, 0.55, '#08101c', '#fed7aa');

      // 6. Per-Module Digital Scintillator + 3D-Printed CF-PEEK Cutout SiPM Clamp Bridge
      const scintZ = portZ + (locMode === 'exploded' ? eGap * 0.65 : 0.1);
      drawIsoBox(12.75, 3.75, scintZ, 4.5, 4.5, 1.5, '#c084fc', '#9333ea', '#7e22ce', '#f3e8ff');
      drawIsoBox(13.4, 4.4, scintZ + 1.5, 3.2, 3.2, 0.9, '#1e293b', '#0f172a', '#020617', '#38bdf8');
      const clampZ = scintZ + 2.4 + (locMode === 'exploded' ? eGap * 0.45 : 0);
      drawIsoBox(12.0, 0.0, clampZ, 6.0, 12.0, 1.2, '#334155', '#1e293b', '#0f172a', '#94a3b8');
      drawIsoBox(12.2, 0.0, clampZ - 2.4, 5.6, 1.8, 2.4, '#1e293b', '#0f172a', '#020617', '#64748b');
      drawIsoBox(12.2, 10.2, clampZ - 2.4, 5.6, 1.8, 2.4, '#1e293b', '#0f172a', '#020617', '#64748b');
      drawIsoCircle(15.0, 1.1, clampZ + 1.2, 0.75, '#475569', '#cbd5e1');
      drawIsoCircle(15.0, 10.9, clampZ + 1.2, 0.75, '#475569', '#cbd5e1');
    }

    drawDimSummaryBox(leftX + 10, pBot - 118, Math.min(272, leftW - 20), 'LOC GAS CHANNELS & BARBED INLET', [
      ['Clamped Env.', '30.0 × 12.0 × 9.2 mm'],
      ['Gas Input Barb', 'Dual-barb Ø2.5 OD / Ø1.1 bore'],
      ['Sample Tube Line', 'Flex PTFE tube <- top gas seal'],
      ['Gas Channels', '0.8mm main + 2× 0.45mm bypass'],
      ['Digital Scint.', '4.5mm EJ-200 + 3mm SiPM + 24b'],
      ['Modules / Probe', '5× 6.05 g = 30.25 g (355 mW)'],
    ]);
    ctx.restore();

    // -----------------------------------------------------------------------
    // PANEL 2 (TOP-RIGHT): True 1:1 Top Plan View showing Gas Channels & Flex Tube
    // -----------------------------------------------------------------------
    const scTop = Math.min((rightW - 165) / L, (topRightH - 76) / W);
    const topX0 = rightX + 108 + (rightW - 150 - L * scTop) / 2;
    const topY0 = pTop + 26 + (topRightH - 46 - W * scTop) / 2;

    drawCalibratedMmGrid(topX0, topY0, scTop, 1, 5, rightX + 1, pTop + 19, rightW - 2, topRightH - 20);

    ctx.save();
    // Schematic Sample Tube Top Seal -> Flexible Gas Transfer Tube -> Barbed Gas Input Fitting (x=4)
    const sealCapX = rightX + 34;
    const sealCapY = topY0 + 6 * scTop;
    const inletPx = topX0 + 4 * scTop;
    const inletPy = topY0 + 6 * scTop;
    ctx.fillStyle = 'rgba(249, 115, 22, 0.35)';
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(sealCapX, sealCapY, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(16, 185, 129, 0.45)';
    ctx.beginPath();
    ctx.arc(sealCapX, sealCapY, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fed7aa';
    ctx.font = '700 6.8px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText('SAMPLE TUBE', sealCapX, sealCapY - 24);
    ctx.fillText('TOP SEAL', sealCapX, sealCapY - 16);
    // Curved small flexible gas tube connecting sample tube top seal into barbed input fitting
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(sealCapX + 14, sealCapY);
    ctx.bezierCurveTo(sealCapX + 34, sealCapY - 12, inletPx - 28, inletPy + 12, inletPx - 1.1 * scTop, inletPy);
    ctx.stroke();
    ctx.fillStyle = '#67e8f9';
    ctx.font = '700 6.6px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('FLEX GAS TUBE', (sealCapX + inletPx) * 0.5 - 4, sealCapY + 11);

    // Chip outline
    ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.4;
    ctx.fillRect(topX0, topY0, L * scTop, W * scTop);
    ctx.strokeRect(topX0, topY0, L * scTop, W * scTop);

    // Internal Microfluidic GAS CHANNEL NETWORK (Main + 2× Bypass + P/T Sensor Tap)
    ctx.fillStyle = 'rgba(34, 211, 238, 0.42)';
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 0.9;
    // Main headspace gas channel x=4..26, y=5.6..6.4
    ctx.fillRect(topX0 + 4 * scTop, topY0 + 5.6 * scTop, 22 * scTop, 0.8 * scTop);
    ctx.strokeRect(topX0 + 4 * scTop, topY0 + 5.6 * scTop, 22 * scTop, 0.8 * scTop);
    // Upper & lower bypass gas channels y=2.55, y=9.05, x=6..24 + vertical splitters
    ctx.fillStyle = 'rgba(56, 189, 248, 0.30)';
    ctx.strokeStyle = '#38bdf8';
    ctx.fillRect(topX0 + 6 * scTop, topY0 + 2.55 * scTop, 18 * scTop, 0.45 * scTop);
    ctx.strokeRect(topX0 + 6 * scTop, topY0 + 2.55 * scTop, 18 * scTop, 0.45 * scTop);
    ctx.fillRect(topX0 + 6 * scTop, topY0 + 9.0 * scTop, 18 * scTop, 0.45 * scTop);
    ctx.strokeRect(topX0 + 6 * scTop, topY0 + 9.0 * scTop, 18 * scTop, 0.45 * scTop);
    ctx.fillRect(topX0 + 5.8 * scTop, topY0 + 2.55 * scTop, 0.45 * scTop, 6.9 * scTop);
    ctx.fillRect(topX0 + 23.75 * scTop, topY0 + 2.55 * scTop, 0.45 * scTop, 6.9 * scTop);
    // Pressure/Temp sensor gas tap at x=18, y=6..10.2
    ctx.fillRect(topX0 + 17.8 * scTop, topY0 + 6.4 * scTop, 0.45 * scTop, 3.6 * scTop);
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#38bdf8';
    ctx.fillRect(topX0 + 17.0 * scTop, topY0 + 9.8 * scTop, 2.0 * scTop, 1.4 * scTop);
    ctx.strokeRect(topX0 + 17.0 * scTop, topY0 + 9.8 * scTop, 2.0 * scTop, 1.4 * scTop);

    // Directional Gas Flow Arrows (→) across main & bypass gas channels
    ctx.fillStyle = '#67e8f9';
    for (const [axMm, ayMm] of [
      [6.5, 6.0],
      [12.0, 6.0],
      [18.0, 6.0],
      [23.5, 6.0],
      [11.5, 2.78],
      [19.5, 2.78],
      [11.5, 9.22],
    ]) {
      const ax = topX0 + axMm * scTop;
      const ay = topY0 + ayMm * scTop;
      ctx.beginPath();
      ctx.moveTo(ax + 3.2, ay);
      ctx.lineTo(ax - 2.0, ay - 2.3);
      ctx.lineTo(ax - 2.0, ay + 2.3);
      ctx.closePath();
      ctx.fill();
    }

    // 3× Optical Gas-Assay Chambers at x=[9,15,21]
    xs.forEach((cx, idx) => {
      const px = topX0 + cx * scTop;
      const py = topY0 + 6 * scTop;
      ctx.fillStyle = 'rgba(250, 204, 21, 0.18)';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 0.8;
      ctx.fillRect(px - 1.5 * scTop, py - 1.5 * scTop, 3 * scTop, 3 * scTop);
      ctx.strokeRect(px - 1.5 * scTop, py - 1.5 * scTop, 3 * scTop, 3 * scTop);

      ctx.beginPath();
      ctx.arc(px, py, 2 * scTop, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(34, 211, 238, 0.28)';
      ctx.fill();
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = '#3b82f6';
      ctx.fillRect(px - 1 * scTop, py - 1 * scTop, 2 * scTop, 2 * scTop);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 7.6px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`CELL ${idx + 1}`, px, topY0 - 4);
    });

    // Barbed Gas Input Fitting (x=4) & Exhaust Vent Port (x=26)
    [4, 26].forEach((pxMm, pIdx) => {
      const px = topX0 + pxMm * scTop;
      const py = topY0 + 6 * scTop;
      ctx.beginPath();
      ctx.arc(px, py, (pIdx === 0 ? 1.35 : 1.1) * scTop, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(249, 115, 22, 0.55)';
      ctx.fill();
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(px, py, 0.55 * scTop, 0, Math.PI * 2);
      ctx.fillStyle = '#08101c';
      ctx.fill();

      ctx.fillStyle = '#fb923c';
      ctx.font = '700 7.2px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(pIdx === 0 ? 'GAS BARB x=4' : 'VENT x=26', px, py + 1.8 * scTop + 3);
    });

    // 4× Mounting holes
    for (const hx of [2, 28]) {
      for (const hy of [2, 10]) {
        const px = topX0 + hx * scTop;
        const py = topY0 + hy * scTop;
        ctx.beginPath();
        ctx.arc(px, py, 0.65 * scTop, 0, Math.PI * 2);
        ctx.fillStyle = '#08101c';
        ctx.fill();
        ctx.strokeStyle = '#22c55e';
        ctx.lineWidth = 1.0;
        ctx.stroke();
      }
    }

    // Per-module Digital Scintillator + 3D-CF SiPM Clamp Bridge (translucent so gas channel remains visible)
    ctx.fillStyle = 'rgba(168, 85, 247, 0.24)';
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 1.0;
    ctx.fillRect(topX0 + 12.75 * scTop, topY0 + 3.75 * scTop, 4.5 * scTop, 4.5 * scTop);
    ctx.strokeRect(topX0 + 12.75 * scTop, topY0 + 3.75 * scTop, 4.5 * scTop, 4.5 * scTop);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.72)';
    ctx.setLineDash([3, 2]);
    ctx.strokeRect(topX0 + 12.0 * scTop, topY0, 6.0 * scTop, W * scTop);
    ctx.setLineDash([]);

    ctx.fillStyle = '#67e8f9';
    ctx.font = '700 7.2px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('GAS FLOW: SAMPLE TUBE SEAL -> FLEX TUBE -> BARB -> CHANNELS -> VENT', topX0 + 15.0 * scTop, topY0 + W * scTop + 3);

    drawDimArrow(topX0, topY0 + W * scTop + 20, topX0 + L * scTop, topY0 + W * scTop + 20, 'L = 30.0 mm', '#f8fafc', 10);
    drawDimArrow(topX0 + L * scTop + 18, topY0, topX0 + L * scTop + 18, topY0 + W * scTop, 'W = 12.0 mm', '#f8fafc', 10);
    drawGraphicScaleBar(rightX + 10, pTop + 23, scTop, 10, 5);
    ctx.restore();

    // -----------------------------------------------------------------------
    // PANEL 3 (BOTTOM-RIGHT): Section C-C Barbed Gas Input Fitting + Headspace Gas Channel
    // -----------------------------------------------------------------------
    const secHReal = locMode === 'exploded' ? 24.5 : 11.5;
    const scSec = Math.min((rightW - 235) / L, (Math.max(150, botRightH) - 62) / secHReal);
    const secX0 = rightX + 64;
    const secY0 = botRightY + Math.max(150, botRightH) - 24;

    drawCalibratedMmGrid(secX0, secY0, scSec, 1, 5, rightX + 1, botRightY + 19, rightW - 2, Math.max(150, botRightH) - 20);

    const zToY = (zMm: number) => secY0 - zMm * scSec;

    ctx.save();
    if (locMode !== 'base') {
      ctx.fillStyle = 'rgba(46, 139, 87, 0.55)';
      ctx.strokeStyle = '#6ee7b7';
      ctx.lineWidth = 1.1;
      ctx.fillRect(secX0, zToY(1), L * scSec, 1 * scSec);
      ctx.strokeRect(secX0, zToY(1), L * scSec, 1 * scSec);
      xs.forEach((cx) => {
        ctx.fillStyle = '#facc15';
        ctx.fillRect(secX0 + (cx - 1.5) * scSec, zToY(1.8), 3 * scSec, 0.8 * scSec);
        ctx.fillStyle = '#3b82f6';
        ctx.fillRect(secX0 + (cx - 1) * scSec, zToY(2.5), 2 * scSec, 0.5 * scSec);
      });
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#2dd4bf';
      ctx.fillRect(secX0 + 23.2 * scSec, zToY(1.8), 3.5 * scSec, 0.8 * scSec);
      ctx.strokeRect(secX0 + 23.2 * scSec, zToY(1.8), 3.5 * scSec, 0.8 * scSec);
    }

    // Fluidic base
    const sBaseZ = locMode === 'base' ? 0 : 2.5 + eGap;
    ctx.fillStyle = 'rgba(203, 213, 225, 0.35)';
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.1;
    ctx.fillRect(secX0, zToY(sBaseZ + baseH), L * scSec, baseH * scSec);
    ctx.strokeRect(secX0, zToY(sBaseZ + baseH), L * scSec, baseH * scSec);

    // Internal Headspace GAS CHANNEL (z = sBaseZ+1.45..2.0, x=4..26) + 3× Optical Gas Chambers + Flow Arrows
    ctx.fillStyle = 'rgba(34, 211, 238, 0.45)';
    ctx.strokeStyle = '#22d3ee';
    ctx.fillRect(secX0 + 4 * scSec, zToY(sBaseZ + 2.0), 22 * scSec, 0.55 * scSec);
    ctx.strokeRect(secX0 + 4 * scSec, zToY(sBaseZ + 2.0), 22 * scSec, 0.55 * scSec);
    xs.forEach((cx) => {
      ctx.fillStyle = 'rgba(14, 165, 233, 0.48)';
      ctx.strokeStyle = '#38bdf8';
      ctx.fillRect(secX0 + (cx - 2) * scSec, zToY(sBaseZ + 2.0), 4 * scSec, 1.05 * scSec);
      ctx.strokeRect(secX0 + (cx - 2) * scSec, zToY(sBaseZ + 2.0), 4 * scSec, 1.05 * scSec);
    });
    // Cyan flow arrows inside headspace gas channel
    ctx.fillStyle = '#e0f2fe';
    for (const axMm of [6.5, 12.0, 18.0, 23.5]) {
      const ax = secX0 + axMm * scSec;
      const ay = zToY(sBaseZ + 1.72);
      ctx.beginPath();
      ctx.moveTo(ax + 3, ay);
      ctx.lineTo(ax - 1.8, ay - 2);
      ctx.lineTo(ax - 1.8, ay + 2);
      ctx.closePath();
      ctx.fill();
    }

    if (locMode !== 'base') {
      // Optical Lid with vertical inlet/vent bores at x=4 and x=26
      const sLidZ = 4.5 + 2 * eGap;
      ctx.fillStyle = 'rgba(125, 211, 252, 0.32)';
      ctx.strokeStyle = '#bae6fd';
      ctx.fillRect(secX0, zToY(sLidZ + lidH), L * scSec, lidH * scSec);
      ctx.strokeRect(secX0, zToY(sLidZ + lidH), L * scSec, lidH * scSec);
      for (const pxMm of [4, 26]) {
        ctx.fillStyle = '#22d3ee';
        ctx.fillRect(secX0 + (pxMm - 0.55) * scSec, zToY(sLidZ + lidH), 1.1 * scSec, lidH * scSec);
      }

      // Stepped BARBED GAS INPUT FITTING at x=4 + Small Flexible Tube from Sample Tube Top Seal
      const sPortZ = 5.5 + 2 * eGap;
      const bx = secX0 + 4 * scSec;
      ctx.fillStyle = '#f97316';
      ctx.strokeStyle = '#fed7aa';
      ctx.lineWidth = 0.9;
      // Collar + 2 tapered barb ribs
      ctx.fillRect(bx - 1.35 * scSec, zToY(sPortZ + 0.8), 2.7 * scSec, 0.8 * scSec);
      ctx.beginPath();
      ctx.moveTo(bx - 1.3 * scSec, zToY(sPortZ + 1.7));
      ctx.lineTo(bx - 0.85 * scSec, zToY(sPortZ + 2.4));
      ctx.lineTo(bx + 0.85 * scSec, zToY(sPortZ + 2.4));
      ctx.lineTo(bx + 1.3 * scSec, zToY(sPortZ + 1.7));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(bx - 1.25 * scSec, zToY(sPortZ + 2.6));
      ctx.lineTo(bx - 0.8 * scSec, zToY(sPortZ + 3.6));
      ctx.lineTo(bx + 0.8 * scSec, zToY(sPortZ + 3.6));
      ctx.lineTo(bx + 1.25 * scSec, zToY(sPortZ + 2.6));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Internal Ø1.1 mm gas bore through barb
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(bx - 0.55 * scSec, zToY(sPortZ + 3.6), 1.1 * scSec, 3.6 * scSec);

      // Small Flexible Tube arching left into Schematic Sample Tube Top Seal
      const tubeCapX = rightX + 26;
      const tubeCapY = zToY(sBaseZ + 1.8);
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(bx, zToY(sPortZ + 3.6));
      ctx.bezierCurveTo(bx, zToY(sPortZ + 6.5), tubeCapX, zToY(sPortZ + 6.5), tubeCapX, tubeCapY - 12);
      ctx.stroke();
      // Sample Tube Top Seal & Tube Rim icon on far left
      ctx.fillStyle = 'rgba(249, 115, 22, 0.72)';
      ctx.strokeStyle = '#fed7aa';
      ctx.fillRect(tubeCapX - 13, tubeCapY - 12, 26, 7);
      ctx.strokeRect(tubeCapX - 13, tubeCapY - 12, 26, 7);
      ctx.fillStyle = 'rgba(92, 159, 137, 0.40)';
      ctx.strokeStyle = '#34d399';
      ctx.fillRect(tubeCapX - 11, tubeCapY - 5, 22, 20);
      ctx.strokeRect(tubeCapX - 11, tubeCapY - 5, 22, 20);
      ctx.fillStyle = '#fed7aa';
      ctx.font = '700 6.2px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('TUBE TOP', tubeCapX, tubeCapY + 22);
      ctx.fillText('GAS SEAL', tubeCapX, tubeCapY + 30);

      // Exhaust Vent Port at x=26
      ctx.fillStyle = 'rgba(249, 115, 22, 0.6)';
      ctx.strokeStyle = '#fed7aa';
      ctx.fillRect(secX0 + (26 - 1.1) * scSec, zToY(sPortZ + 2), 2.2 * scSec, 2 * scSec);
      ctx.strokeRect(secX0 + (26 - 1.1) * scSec, zToY(sPortZ + 2), 2.2 * scSec, 2 * scSec);
      ctx.fillStyle = '#08101c';
      ctx.fillRect(secX0 + (26 - 0.55) * scSec, zToY(sPortZ + 2), 1.1 * scSec, 2 * scSec);

      // Digital Scintillator Crystal + SiPM Die + 3D-CF Clamp Bridge
      const sScintZ = sPortZ + (locMode === 'exploded' ? eGap * 0.55 : 0.1);
      ctx.fillStyle = 'rgba(168, 85, 247, 0.72)';
      ctx.strokeStyle = '#e9d5ff';
      ctx.fillRect(secX0 + 12.75 * scSec, zToY(sScintZ + 1.5), 4.5 * scSec, 1.5 * scSec);
      ctx.strokeRect(secX0 + 12.75 * scSec, zToY(sScintZ + 1.5), 4.5 * scSec, 1.5 * scSec);

      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#38bdf8';
      ctx.fillRect(secX0 + 13.4 * scSec, zToY(sScintZ + 2.4), 3.2 * scSec, 0.9 * scSec);
      ctx.strokeRect(secX0 + 13.4 * scSec, zToY(sScintZ + 2.4), 3.2 * scSec, 0.9 * scSec);

      const sClampZ = sScintZ + 2.4 + (locMode === 'exploded' ? eGap * 0.4 : 0);
      ctx.fillStyle = 'rgba(30, 41, 59, 0.90)';
      ctx.strokeStyle = '#94a3b8';
      ctx.fillRect(secX0 + 12.0 * scSec, zToY(sClampZ + 1.2), 6.0 * scSec, 1.2 * scSec);
      ctx.strokeRect(secX0 + 12.0 * scSec, zToY(sClampZ + 1.2), 6.0 * scSec, 1.2 * scSec);

      const secLeaders: LeaderItem[] = [
        {
          tx: secX0 + 18 * scSec,
          ty: zToY(sClampZ + 0.6),
          accent: '#c084fc',
          lines: ['3D-CF SiPM CLAMP + SCINT', '4.5mm EJ-200 + 3mm SiPM (zero metal)'],
        },
        {
          tx: secX0 + 5.2 * scSec,
          ty: zToY(sPortZ + 2.6),
          accent: '#fb923c',
          lines: ['BARBED GAS INPUT FITTING', 'Flex tube <- sealed sample tube top'],
        },
        {
          tx: secX0 + 23.5 * scSec,
          ty: zToY(sBaseZ + 1.75),
          accent: '#22d3ee',
          lines: ['HEADSPACE GAS CHANNELS', '0.8×0.5mm main + 2× bypass -> vent'],
        },
        {
          tx: secX0 + 25 * scSec,
          ty: zToY(1.4),
          accent: '#2dd4bf',
          lines: ['24-BIT COUNTER + OPTICS PCB', '3× LED/PD + SPI · 355 mW peak'],
        },
      ];
      drawLeaderColumn(
        secLeaders,
        secX0 + L * scSec + 18,
        'left',
        botRightY + 24,
        botRightY + Math.max(150, botRightH) - 8,
        rightX + rightW - (secX0 + L * scSec + 30)
      );
    }
    ctx.restore();

    drawTitleBlock(
      'LOC GAS CHANNELS, BARB & SiPM CLAMP',
      'FREYA-LOC-R12',
      `BARBED GAS INLET <- FLEX TUBE (SAMPLE TUBE SEAL) | MAIN + 2× BYPASS CHANNELS`,
      `5 MODULES = 30.25 g | EJ-200 + SiPM + 3D-CF CLAMP | VIEW: ${locMode.toUpperCase()}`
    );
    return;
  }

  // =========================================================================
  // VIEW 6: 2D ORBITAL REENTRY ENGINEERING ILLUSTRATION (reentry2d)
  // =========================================================================
  if (viewMode === 'reentry2d') {
    drawHeaderBar(
      `FREYA CONFIG ${configKey} — 2D ORBITAL REENTRY & MULTI-PROBE DELIVERY SCHEMATIC (LIVE PHYSICS SYNC)`,
      `WET ${m.wetKg.toFixed(1)} kg · ${m.count}× ${m.probeKg.toFixed(1)} kg PROBES · N₂ ${liveMetrics.n2TotalG.toFixed(1)} g (+20%) · MISS ${liveMetrics.missKm.toFixed(1)} km`
    );

    const planetCx = w * 0.56;
    const planetR = Math.max(900, w * 1.18);
    const surfTopY = h - 82;
    const planetCy = surfTopY + planetR;
    const alt400 = h * 0.62;
    const alt125 = h * 0.31;
    const altExt = h * 0.13;

    ctx.save();
    ctx.beginPath();
    ctx.rect(pad + 4, pad + headerH + 5, w - (pad + 4) * 2, h - pad - headerH - 9);
    ctx.clip();

    const atmoGrad = ctx.createRadialGradient(planetCx, planetCy, planetR, planetCx, planetCy, planetR + alt125 + 24);
    atmoGrad.addColorStop(0, 'rgba(234, 88, 12, 0.22)');
    atmoGrad.addColorStop(0.5, 'rgba(249, 115, 22, 0.07)');
    atmoGrad.addColorStop(1, 'rgba(56, 189, 248, 0.0)');
    ctx.fillStyle = atmoGrad;
    ctx.beginPath();
    ctx.arc(planetCx, planetCy, planetR + alt125 + 24, Math.PI * 1.1, Math.PI * 1.9);
    ctx.lineTo(planetCx, planetCy);
    ctx.closePath();
    ctx.fill();

    const marsLimbPath = () => {
      ctx.arc(planetCx, planetCy, planetR, Math.PI * 1.08, Math.PI * 1.92);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
    };
    ctx.fillStyle = 'rgba(138, 63, 36, 0.30)';
    ctx.beginPath();
    marsLimbPath();
    ctx.fill();
    fillHatch(marsLimbPath, -35, 11, 'rgba(194, 96, 56, 0.22)');
    ctx.strokeStyle = '#ea580c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(planetCx, planetCy, planetR, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();

    const drawAtmoArc = (altPx: number, color: string, dash: number[], label: string) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.05;
      ctx.setLineDash(dash);
      ctx.beginPath();
      ctx.arc(planetCx, planetCy, planetR + altPx, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      ctx.setLineDash([]);
      const lx = pad + 14;
      const dx = lx - planetCx;
      const r = planetR + altPx;
      const ly = planetCy - Math.sqrt(Math.max(100, r * r - dx * dx));
      ctx.font = '600 8px "IBM Plex Mono", monospace';
      const mw = ctx.measureText(label).width;
      ctx.fillStyle = 'rgba(8, 16, 28, 0.85)';
      ctx.fillRect(lx - 2, ly - 13, mw + 8, 11);
      ctx.fillStyle = color;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText(label, lx, ly - 3);
      ctx.restore();
    };

    drawAtmoArc(alt400, 'rgba(148, 163, 184, 0.55)', [6, 5], `PARKING ORBIT ${m.orbitKm} km · v_c=${liveMetrics.circV.toFixed(0)} m/s`);
    drawAtmoArc(alt125, 'rgba(251, 146, 60, 0.65)', [5, 4], `EI 125 km · γ=${liveMetrics.fpaDeg.toFixed(2)}° · v=${liveMetrics.entryV.toFixed(0)} m/s`);
    drawAtmoArc(altExt, 'rgba(56, 189, 248, 0.58)', [3, 4], `EXTRACTION ${(f.extractionAltM / 1000).toFixed(1)} km`);

    const g1 = { x: w * 0.14, y: h * 0.28 };
    const g2 = { x: w * 0.27, y: h * 0.265 };
    const g3 = { x: w * 0.40, y: h * 0.275 };
    const g4 = { x: w * 0.52, y: h * 0.345 };
    const g5 = { x: w * 0.64, y: h * 0.50 };
    const g6 = { x: w * 0.74, y: h * 0.66 };
    const g7 = { x: w * 0.81, y: h * 0.75 };
    const landCenter = { x: w * 0.85, y: surfTopY };
    const orbiter = { x: w * 0.87, y: h * 0.25 };

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(g1.x, g1.y);
    ctx.bezierCurveTo(w * 0.20, h * 0.26, w * 0.33, h * 0.26, g3.x, g3.y);
    ctx.bezierCurveTo(w * 0.47, h * 0.29, w * 0.56, h * 0.38, g5.x, g5.y);
    ctx.bezierCurveTo(w * 0.69, h * 0.58, w * 0.72, h * 0.63, g6.x, g6.y);
    ctx.bezierCurveTo(w * 0.77, h * 0.70, w * 0.79, h * 0.73, g7.x, g7.y);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(249, 115, 22, 0.88)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w * 0.57, h * 0.40);
    ctx.quadraticCurveTo(g5.x, g5.y, w * 0.70, h * 0.60);
    ctx.stroke();

    // Gate 01
    ctx.save();
    ctx.translate(g1.x - 28, g1.y - 10);
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#94a3b8';
    ctx.fillRect(-9, -7, 18, 14);
    ctx.strokeRect(-9, -7, 18, 14);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
    ctx.strokeStyle = '#38bdf8';
    ctx.fillRect(-29, -3.5, 18, 7);
    ctx.strokeRect(-29, -3.5, 18, 7);
    ctx.fillRect(11, -3.5, 18, 7);
    ctx.strokeRect(11, -3.5, 18, 7);
    ctx.restore();
    ctx.save();
    ctx.translate(g1.x + 8, g1.y + 4);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.beginPath();
    ctx.moveTo(-4, -3);
    ctx.lineTo(-16, -7);
    ctx.lineTo(-16, 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(-3, -6);
    ctx.lineTo(-6, -4);
    ctx.lineTo(-6, 4);
    ctx.lineTo(-3, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Gate 02
    ctx.save();
    ctx.translate(g2.x, g2.y);
    ctx.strokeStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(0, 0, 13, -Math.PI * 0.85, -Math.PI * 0.15);
    ctx.stroke();
    // Pronounced N2 cold-gas RCS plumes (Gate 02 attitude slew)
    const drawMiniJet = (x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, col: string) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + (x1 - x0) * 0.52, y0 + (y1 - y0) * 0.52);
      ctx.lineTo(x0 + (x2 - x0) * 0.52, y0 + (y2 - y0) * 0.52);
      ctx.closePath();
      ctx.fill();
    };
    drawMiniJet(5, -5, 24, -20, 16, -5, 'rgba(56, 189, 248, 0.88)');
    drawMiniJet(-5, 5, -24, 20, -16, 5, 'rgba(251, 191, 36, 0.88)');
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(6, 3);
    ctx.lineTo(-6, 3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Gate 03 (De-Orbit Burn — 3-Square Space-Frame REM)
    ctx.save();
    ctx.translate(g3.x, g3.y);
    ctx.rotate(0.16);
    // Wide outer vacuum exhaust plume + incandescent white-yellow core
    const plumeGrad = ctx.createLinearGradient(6, 0, 56, 0);
    plumeGrad.addColorStop(0, 'rgba(254, 240, 138, 0.98)');
    plumeGrad.addColorStop(0.38, 'rgba(249, 115, 22, 0.88)');
    plumeGrad.addColorStop(0.75, 'rgba(220, 38, 38, 0.42)');
    plumeGrad.addColorStop(1, 'rgba(220, 38, 38, 0.0)');
    ctx.fillStyle = plumeGrad;
    ctx.beginPath();
    ctx.moveTo(6, -4);
    ctx.lineTo(56, -18);
    ctx.lineTo(56, 18);
    ctx.lineTo(6, 4);
    ctx.closePath();
    ctx.fill();
    const corePlumeGrad = ctx.createLinearGradient(6, 0, 32, 0);
    corePlumeGrad.addColorStop(0, '#ffffff');
    corePlumeGrad.addColorStop(0.55, 'rgba(254, 240, 138, 0.92)');
    corePlumeGrad.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = corePlumeGrad;
    ctx.beginPath();
    ctx.moveTo(6, -2.5);
    ctx.lineTo(32, -6.5);
    ctx.lineTo(32, 6.5);
    ctx.lineTo(6, 2.5);
    ctx.closePath();
    ctx.fill();
    // 3-square space-frame truss on aft of capsule
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 0.9;
    ctx.strokeRect(-8, -5.4, 13.5, 10.8);
    for (let bi = 0; bi < 3; bi++) {
      const by0 = -5.4 + bi * 3.6;
      ctx.beginPath();
      ctx.moveTo(-8, by0);
      ctx.lineTo(5.5, by0 + 3.6);
      ctx.moveTo(5.5, by0);
      ctx.lineTo(-8, by0 + 3.6);
      ctx.stroke();
      if (bi > 0) {
        ctx.beginPath();
        ctx.moveTo(-8, by0);
        ctx.lineTo(5.5, by0);
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#b9633b';
    ctx.beginPath();
    ctx.moveTo(-13, 0);
    ctx.lineTo(-8, -7);
    ctx.lineTo(-8, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Gate 04 (REM Jettison — 3-Square Space-Frame REM drifting aft)
    ctx.save();
    ctx.translate(g4.x, g4.y);
    ctx.rotate(0.62);
    ctx.fillStyle = '#b9633b';
    ctx.strokeStyle = '#fdba74';
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(2, -8);
    ctx.lineTo(-5, -5);
    ctx.lineTo(-5, 5);
    ctx.lineTo(2, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#94a3b8';
    ctx.setLineDash([3, 2]);
    ctx.beginPath();
    ctx.moveTo(-7, 0);
    ctx.lineTo(-20, -4);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 0.9;
    ctx.strokeRect(-33, -9.5, 12, 10.5);
    for (let bi = 0; bi < 3; bi++) {
      const by0 = -9.5 + bi * 3.5;
      ctx.beginPath();
      ctx.moveTo(-33, by0);
      ctx.lineTo(-21, by0 + 3.5);
      ctx.moveTo(-21, by0);
      ctx.lineTo(-33, by0 + 3.5);
      ctx.stroke();
      if (bi > 0) {
        ctx.beginPath();
        ctx.moveTo(-33, by0);
        ctx.lineTo(-21, by0);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Gate 05
    ctx.save();
    ctx.translate(g5.x, g5.y);
    ctx.rotate(0.76);
    const shockGrad = ctx.createRadialGradient(9, 0, 3, 5, 0, 26);
    shockGrad.addColorStop(0, 'rgba(255, 251, 235, 0.92)');
    shockGrad.addColorStop(0.45, 'rgba(251, 146, 60, 0.70)');
    shockGrad.addColorStop(0.8, 'rgba(234, 88, 12, 0.24)');
    shockGrad.addColorStop(1, 'rgba(234, 88, 12, 0.0)');
    ctx.fillStyle = shockGrad;
    ctx.beginPath();
    ctx.arc(3, 0, 25, -Math.PI * 0.56, Math.PI * 0.56);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(-2, 0, 20, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();
    ctx.fillStyle = '#ea580c';
    ctx.strokeStyle = '#ffedd5';
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(3, -12);
    ctx.lineTo(0, -12);
    ctx.lineTo(-9, -7);
    ctx.lineTo(-9, 7);
    ctx.lineTo(0, 12);
    ctx.lineTo(3, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(2.5, 0, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-4, -1.8, 3.2, 3.2);
    ctx.restore();

    // Gate 06
    ctx.save();
    ctx.translate(g6.x, g6.y);
    ctx.fillStyle = 'rgba(251, 146, 60, 0.40)';
    ctx.strokeStyle = '#fb923c';
    ctx.beginPath();
    ctx.arc(-7, -25, 14, Math.PI * 1.05, Math.PI * 1.95);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#08101c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-19, -28);
    ctx.lineTo(5, -28);
    ctx.stroke();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.8;
    for (const sx of [-19, -12, -2, 5]) {
      ctx.beginPath();
      ctx.moveTo(sx, -24);
      ctx.lineTo(0, -3);
      ctx.stroke();
    }
    ctx.fillStyle = '#d4b183';
    ctx.fillRect(-4.5, -3, 9, 8);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.lineTo(-14, 28);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(185, 99, 59, 0.55)';
    ctx.beginPath();
    ctx.moveTo(-14, 34);
    ctx.lineTo(-21, 28);
    ctx.lineTo(-7, 28);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Gate 07
    const spreadPx = configKey === 'A' ? 26 : 13;
    const startX = landCenter.x - ((m.count - 1) * spreadPx) / 2;
    for (let i = 0; i < m.count; i++) {
      const lx = Math.min(w - 28, Math.max(w * 0.72, startX + i * spreadPx));
      const dx = lx - planetCx;
      const ly = Math.min(h - titleBlockH - 22, planetCy - Math.sqrt(Math.max(100, planetR * planetR - dx * dx)));
      ctx.strokeStyle = 'rgba(92, 159, 137, 0.65)';
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(g7.x, g7.y);
      ctx.quadraticCurveTo((g7.x + lx) / 2, g7.y + 14, lx, ly);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#10b981';
      ctx.strokeStyle = '#a7f3d0';
      ctx.beginPath();
      ctx.arc(lx, ly, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Gate 08
    ctx.save();
    ctx.translate(orbiter.x, orbiter.y);
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#38bdf8';
    ctx.fillRect(-9, -6, 18, 12);
    ctx.strokeRect(-9, -6, 18, 12);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.fillRect(-30, -3.5, 19, 7);
    ctx.strokeRect(-30, -3.5, 19, 7);
    ctx.fillRect(11, -3.5, 19, 7);
    ctx.strokeRect(11, -3.5, 19, 7);
    ctx.beginPath();
    ctx.arc(0, 9, 5, 0, Math.PI);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.45)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(landCenter.x, surfTopY - 2);
    ctx.lineTo(orbiter.x, orbiter.y + 14);
    ctx.stroke();
    ctx.setLineDash([]);
    for (const frac of [0.3, 0.5, 0.7]) {
      const rx = landCenter.x + (orbiter.x - landCenter.x) * frac;
      const ry = surfTopY - 2 + (orbiter.y + 14 - (surfTopY - 2)) * frac;
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
      ctx.beginPath();
      ctx.arc(rx, ry, 8 + frac * 9, -Math.PI * 0.72, -Math.PI * 0.28);
      ctx.stroke();
    }
    ctx.restore();

    // Clean 2D Orbital Reentry Trajectory Blueprint (no unnecessary subassembly inset views)
    const drawNoteCard = (
      x: number,
      y: number,
      cardW: number,
      title: string,
      lines: string[],
      accent: string,
      targetPt?: { x: number; y: number }
    ) => {
      if (lines.length === 0) return;
      const lineH = 10.5;
      const cardH = 16 + lines.length * lineH + 4;
      ctx.save();
      if (targetPt) {
        const ax = targetPt.x < x ? x : targetPt.x > x + cardW ? x + cardW : x + cardW * 0.5;
        const ay = targetPt.y < y ? y : targetPt.y > y + cardH ? y + cardH : y + cardH * 0.5;
        ctx.strokeStyle = accent;
        ctx.lineWidth = 0.85;
        ctx.setLineDash([3, 2]);
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(targetPt.x, targetPt.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(targetPt.x, targetPt.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(8, 16, 28, 0.93)';
      ctx.fillRect(x, y, cardW, cardH);
      ctx.strokeStyle = accent;
      ctx.strokeRect(x, y, cardW, cardH);
      ctx.fillStyle = accent;
      ctx.font = '700 8.5px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(title, x + 5, y + 3.5, cardW - 10);
      lines.forEach((ln, idx) => {
        ctx.fillStyle = idx === 0 && overlays.formulas ? '#f8fafc' : '#cbd5e1';
        ctx.font = '8px "IBM Plex Mono", monospace';
        ctx.fillText(ln, x + 5, y + 15 + idx * lineH, cardW - 10);
      });
      ctx.restore();
    };

    if (overlays.formulas || overlays.comments || overlays.massAndN2) {
      const topY = contentTop + 4;
      const cW = Math.min(276, (w - pad * 2 - 48) / 3);

      const c1: string[] = [];
      if (overlays.formulas) c1.push('m_N2 = 1.20·Σm / (e^-λt - P_min/P₀)');
      if (overlays.massAndN2) {
        c1.push(`N₂: ${liveMetrics.n2RawG.toFixed(1)}g -> ${liveMetrics.n2TotalG.toFixed(1)}g (+20%+heel)`);
        c1.push(`2× COPV: ${sim.gas.effectiveTankLitres.toFixed(4)}L @ ${f.tankBar}->${f.tankMinBar}b`);
      }
      if (overlays.comments) c1.push(`8× ${f.jetN}N jets: 6×±30°@120° + CW/CCW roll`);
      drawNoteCard(pad + 14, topY, cW, '01–02 HOST SEP & 8-JET COLD-GAS RCS', c1, '#38bdf8', g1);

      const c3: string[] = [];
      if (overlays.formulas) c3.push('Δv = √(μ/r_a) - √(μ(2/r_a - 2/(r_a+r_p)))');
      if (overlays.formulas) c3.push('m_p = m₀(1 - exp(-Δv/(Isp·g₀)))');
      if (overlays.massAndN2) c3.push(`Δv=${sim.requiredDv.toFixed(1)}/${sim.deliveredDv.toFixed(1)}m/s · m_p=${sim.propellantUsedKg.toFixed(3)}kg`);
      if (overlays.comments) c3.push(`Orbit ${liveMetrics.waitOrbits} phasing · Miss ${liveMetrics.missKm.toFixed(1)}km (<=25km)`);
      drawNoteCard(w * 0.5 - cW / 2, topY, cW, `03 DE-ORBIT BURN (${m.orbitKm}->${m.periapsisKm}km)`, c3, '#f97316', g3);

      const c8: string[] = [];
      if (overlays.formulas) c8.push('FSPL = 32.44 + 20log(f_MHz) + 20log(d_km)');
      c8.push(`Margin +${sim.linkEval.linkMarginDb.toFixed(1)}dB · ${sim.linkEval.dataRateKbps}kbps (${m.rangeKm}km)`);
      if (overlays.massAndN2) c8.push(`Wet ${m.wetKg.toFixed(1)}kg | Reserve +${sim.massBudget.unallocatedReserveKg.toFixed(2)}kg`);
      if (overlays.comments) c8.push('72h SiPM assay + Electra UHF closed');
      drawNoteCard(w - pad - 14 - cW, topY, cW, '08 400 MHz ELECTRA UHF RELAY', c8, '#10b981', orbiter);

      const c5: string[] = [];
      if (overlays.formulas) c5.push('q_c = 1.903e-4·√(ρ/R_n)·v³ ; β=m/(C_DA)');
      if (overlays.formulas) c5.push('q_net = q_in - εσT_s⁴ - 2k(T_s-T_b)/t_rem');
      c5.push(`q_pk=${(liveMetrics.peakQWm2 / 1e4).toFixed(1)}W/cm² · ${liveMetrics.peakDecelG.toFixed(1)}g₀ · β=${liveMetrics.beta.toFixed(1)}`);
      if (overlays.massAndN2) c5.push(`SLA ${derived.tpsAxialThicknessMm.toFixed(0)}mm -> T_b=${liveMetrics.bulkTempC.toFixed(0)}°C, Rem=${liveMetrics.remTpsMm.toFixed(1)}mm`);
      if (overlays.comments) c5.push(`70° cone CG ${ed.cgD.toFixed(2)}D <= ${sim.cgStability.maxCgD.toFixed(2)}D NP`);
      drawNoteCard(pad + 14, h * 0.45, Math.min(286, w * 0.31), '04–05 HYPERSONIC ENTRY & SLA-561V', c5, '#fb923c', g5);

      const c6: string[] = [];
      if (overlays.formulas) c6.push('q = ½ρv² ; v_t = √(2mg_M / ρ₀C_DA)');
      c6.push(`Extract ${(f.extractionAltM / 1000).toFixed(1)}km: M=${liveMetrics.extMach.toFixed(2)}, q=${liveMetrics.extQPa.toFixed(0)}Pa`);
      if (overlays.comments) c6.push(`DGB ${m.pcmChuteM.toFixed(1)}m · ${m.count}× ${m.probeKg.toFixed(1)}kg (${m.probeChuteM.toFixed(2)}m drogue)`);
      drawNoteCard(pad + 14, h - pad - titleBlockH - 76, Math.min(286, w * 0.31), '06–07 DGB EXTRACT & PROBE RELEASE', c6, '#38bdf8', g6);
    }

    ctx.restore();
    drawTitleBlock(
      'ORBITAL REENTRY 2D BLUEPRINT',
      'FREYA-EDL-2D-R10',
      `CFG ${configKey} | WET ${m.wetKg.toFixed(1)} KG | ${m.count}× ${m.probeKg.toFixed(1)} KG PROBES`,
      `N₂ ${liveMetrics.n2TotalG.toFixed(1)}g (+20%) | TPS ${derived.tpsAxialThicknessMm.toFixed(0)}mm | SCAD ${passCount}/${derived.assertions.length}`
    );
    return;
  }

  // =========================================================================
  // VIEW 4: CARRIER 3-VIEW ENGINEERING BLUEPRINT (carrier)
  // =========================================================================
  if (viewMode === 'carrier') {
    const scad05Margin = derived.aftRadiusMm - scad.coverWallMm - scad.carrierRadiusMm;
    const scad03Margin = scad.pocketPitchRadiusMm - scad.pocketDiameterMm / 2 - scad.centerChamberRadiusMm;
    const scad04Margin = scad.carrierRadiusMm - (scad.pocketPitchRadiusMm + scad.pocketDiameterMm / 2);
    const chordMm = m.count > 1 ? 2 * scad.pocketPitchRadiusMm * Math.sin(Math.PI / m.count) : scad.carrierRadiusMm * 2;

    drawHeaderBar(
      `FREYA CONFIG ${configKey} — PROBE CARRIER 3-VIEW BLUEPRINT (PLAN + SECTION A-A + ISO)`,
      `N = ${m.count} POCKETS · FOAM ${derived.carrierFoamVolumeL.toFixed(1)} L · PITCH Ø${scad.pocketPitchRadiusMm * 2} mm · BARE-PWB AVIONICS`
    );

    const pTop = contentTop + 4;
    const pBot = h - pad - titleBlockH - 12;
    const pH = pBot - pTop;
    const innerW = w - pad * 2 - 20;
    const leftX = pad + 10;
    const leftW = Math.floor(innerW * 0.43);
    const midX = leftX + leftW + 10;
    const midW = Math.floor(innerW * 0.34);
    const rightX = midX + midW + 10;
    const rightW = innerW - leftW - midW - 20;
    const topH = Math.floor((pH - 10) * 0.52);
    const botY = pTop + topH + 10;
    const botH = pH - topH - 10;

    drawSubPanelFrame(leftX, pTop, leftW, pH, 'VIEW 1 · TOP-DOWN PLAN (LOOKING -Z)', '#d4b183');
    drawSubPanelFrame(midX, pTop, midW, topH, 'VIEW 2 · FRONT SECTION A-A (POCKETS & BARE-PWB)', '#38bdf8');
    drawSubPanelFrame(midX, botY, midW, botH, 'VIEW 3 · 3D ISOMETRIC CARRIER VIEW', '#34d399');

    // ---------------------------------------------------------------------
    // VIEW 1 · TOP-DOWN PLAN (LOOKING -Z)
    // ---------------------------------------------------------------------
    const cx = leftX + leftW * 0.5;
    const cy = pTop + 26 + (pH - 76) * 0.52;
    const maxR = Math.max(derived.aftRadiusMm, scad.carrierRadiusMm) * 1.12;
    const scale = Math.min((leftW - 56) / (maxR * 2.12), (pH - 104) / (maxR * 2.18));
    drawCalibratedMmGrid(cx, cy, scale, 25, 100, leftX + 1, pTop + 19, leftW - 2, pH - 20);
    drawGraphicScaleBar(leftX + 8, pTop + 24, scale, 200, 100);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
    ctx.setLineDash([8, 4, 2, 4]);
    ctx.beginPath();
    ctx.moveTo(cx - maxR * scale - 10, cy);
    ctx.lineTo(cx + maxR * scale + 10, cy);
    ctx.moveTo(cx, cy - maxR * scale - 10);
    ctx.lineTo(cx, cy + maxR * scale + 10);
    ctx.stroke();
    ctx.setLineDash([]);

    const aftClearR = (derived.aftRadiusMm - scad.coverWallMm) * scale;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(cx, cy, aftClearR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    const carR = scad.carrierRadiusMm * scale;
    const carPath = () => ctx.arc(cx, cy, carR, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(212, 177, 131, 0.20)';
    ctx.beginPath();
    carPath();
    ctx.fill();
    fillHatch(carPath, 45, 9, 'rgba(212, 177, 131, 0.16)', true);
    ctx.strokeStyle = '#d4b183';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    carPath();
    ctx.stroke();

    for (let i = 0; i < m.count; i++) {
      const midAng = ((i + 0.5) * 2 * Math.PI) / m.count - Math.PI / 2;
      ctx.strokeStyle = 'rgba(212, 177, 131, 0.34)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(midAng) * scad.centerChamberRadiusMm * scale, cy + Math.sin(midAng) * scad.centerChamberRadiusMm * scale);
      ctx.lineTo(cx + Math.cos(midAng) * carR, cy + Math.sin(midAng) * carR);
      ctx.stroke();
    }

    const ctrR = scad.centerChamberRadiusMm * scale;
    ctx.fillStyle = '#08101c';
    ctx.strokeStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(cx, cy, ctrR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#fb923c';
    ctx.beginPath();
    ctx.arc(cx, cy, ctrR * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    for (let k = 0; k < 3; k++) {
      const la = (k * 2 * Math.PI) / 3 - Math.PI / 2;
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(la) * ctrR * 0.82, cy + Math.sin(la) * ctrR * 0.82, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 7.5px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MORTAR', cx, cy - 4);
    ctx.fillText(`Ø${scad.centerChamberRadiusMm * 2}`, cx, cy + 5);

    const pitchR = scad.pocketPitchRadiusMm * scale;
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.30)';
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(cx, cy, pitchR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    const pockR = (scad.pocketDiameterMm / 2) * scale;
    const prbUpR = (scad.probeUpperDiameterMm / 2) * scale;
    const prbLowR = (scad.probeLowerDiameterMm / 2) * scale;
    const pocketPts: { x: number; y: number }[] = [];
    for (let i = 0; i < m.count; i++) {
      const ang = (i * 2 * Math.PI) / m.count - Math.PI / 2;
      const px = cx + Math.cos(ang) * pitchR;
      const py = cy + Math.sin(ang) * pitchR;
      pocketPts.push({ x: px, y: py });

      ctx.fillStyle = '#08101c';
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(px, py, pockR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(92, 159, 137, 0.32)';
      ctx.strokeStyle = '#5c9f89';
      ctx.beginPath();
      ctx.arc(px, py, prbUpR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(167, 243, 208, 0.45)';
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.arc(px, py, prbLowR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 8px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`P${i + 1}`, px, py - 3);
      ctx.fillStyle = '#a7f3d0';
      ctx.font = '7px "IBM Plex Mono", monospace';
      ctx.fillText(`${m.probeKg.toFixed(1)}kg`, px, py + 5);
    }

    if (pocketPts.length >= 2) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(pocketPts[0].x, pocketPts[0].y);
      ctx.lineTo(pocketPts[1].x, pocketPts[1].y);
      ctx.stroke();
    }

    // Section A-A cut line indicator across View 1
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.0;
    ctx.setLineDash([6, 3, 2, 3]);
    ctx.beginPath();
    ctx.moveTo(cx - aftClearR - 8, cy);
    ctx.lineTo(cx + aftClearR + 8, cy);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 8.5px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('A', cx - aftClearR - 14, cy);
    ctx.fillText('A', cx + aftClearR + 14, cy);

    drawDimArrow(cx - carR, Math.min(pBot - 24, cy + carR + 16), cx + carR, Math.min(pBot - 24, cy + carR + 16), `Carrier Ø${(scad.carrierRadiusMm * 2).toFixed(0)} mm`, '#d4b183', 8);
    drawDimArrow(cx - pitchR, Math.min(pBot - 9, cy + carR + 31), cx + pitchR, Math.min(pBot - 9, cy + carR + 31), `Pitch Ø${(scad.pocketPitchRadiusMm * 2).toFixed(0)} mm`, '#e2e8f0', 7);
    drawDimArrow(cx - aftClearR, Math.max(pTop + 42, cy - aftClearR - 12), cx + aftClearR, Math.max(pTop + 42, cy - aftClearR - 12), `Aft Bore Ø${((derived.aftRadiusMm - scad.coverWallMm) * 2).toFixed(0)} mm`, '#38bdf8', 7);

    // ---------------------------------------------------------------------
    // VIEW 2 · FRONT SECTION A-A (CARRIER CROSS-SECTION + BARE-PWB STACK)
    // ---------------------------------------------------------------------
    const carrierHeightMm = scad.pocketDepthMm + scad.carrierRoofMm;
    const sx = midX + midW * 0.5;
    const sH_mm = carrierHeightMm;
    const sW_mm = (derived.aftRadiusMm - scad.coverWallMm) * 2;
    const sScale = Math.min((midW - 44) / (sW_mm * 1.12), (topH - 72) / (sH_mm + derived.mortarHeightMm + 48));
    const sBaseY = pTop + topH - 28;
    const szY = (z: number) => sBaseY - z * sScale;
    drawCalibratedMmGrid(sx, sBaseY, sScale, 25, 100, midX + 1, pTop + 19, midW - 2, topH - 20);

    const sAftR = (derived.aftRadiusMm - scad.coverWallMm) * sScale;
    const sCarR = scad.carrierRadiusMm * sScale;
    const sCtrR = scad.centerChamberRadiusMm * sScale;
    const sPitchR = scad.pocketPitchRadiusMm * sScale;
    const sPockR = (scad.pocketDiameterMm / 2) * sScale;
    const sPrbUpR = (scad.probeUpperDiameterMm / 2) * sScale;
    const sPrbLowR = (scad.probeLowerDiameterMm / 2) * sScale;
    const sCarTop = szY(sH_mm);

    // Dashed aft extraction bore envelope
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 1.1;
    ctx.setLineDash([5, 3]);
    ctx.strokeRect(sx - sAftR, sCarTop - 16, sAftR * 2, sBaseY - sCarTop + 16);
    ctx.setLineDash([]);

    // Rohacell foam body
    ctx.fillStyle = 'rgba(212, 177, 131, 0.24)';
    ctx.strokeStyle = '#d4b183';
    ctx.lineWidth = 1.5;
    ctx.fillRect(sx - sCarR, sCarTop, sCarR * 2, sBaseY - sCarTop);
    ctx.strokeRect(sx - sCarR, sCarTop, sCarR * 2, sBaseY - sCarTop);

    // CFRP Roof Deck (2.5mm)
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.1;
    ctx.fillRect(sx - sCarR, sCarTop - 4, sCarR * 2, 4);
    ctx.strokeRect(sx - sCarR, sCarTop - 4, sCarR * 2, 4);

    // Central Mortar + Bare-PWB COTS Avionics Chamber
    ctx.fillStyle = '#08101c';
    ctx.strokeStyle = '#94a3b8';
    ctx.fillRect(sx - sCtrR, sCarTop, sCtrR * 2, sBaseY - sCarTop);
    ctx.strokeRect(sx - sCtrR, sCarTop, sCtrR * 2, sBaseY - sCarTop);

    // Carrier-OD Integrated-Top 3D-CF Pancake DGB Parachute Mortar (== Carrier OD so it ejects through top ring WITH carrier)
    const sMortarR = sCarR;
    const sMortarFlangeR = Math.min(sCarR * 1.16, (derived.mortarFlangeOuterDiameterMm / 2) * sScale);
    const sMortarH = Math.max(16, derived.mortarHeightMm * sScale);
    const sMortarTop = sCarTop - 4 - sMortarH;
    // 3D-Printed CF-PEEK matte carbon Carrier-OD barrel w/ triangular lightening cutouts + small top-side flange
    ctx.fillStyle = 'rgba(30, 41, 59, 0.84)';
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 1.25;
    ctx.fillRect(sx - sMortarR, sMortarTop, sMortarR * 2, sMortarH);
    ctx.strokeRect(sx - sMortarR, sMortarTop, sMortarR * 2, sMortarH);
    // Small top-side seating flange interfacing with top of 3D-CF Mating Ring
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.0;
    ctx.fillRect(sx - sMortarFlangeR, sMortarTop, sMortarFlangeR * 2, 3.5);
    ctx.strokeRect(sx - sMortarFlangeR, sMortarTop, sMortarFlangeR * 2, 3.5);
    // 3× Female Latch Fittings on top of mortar lid (mating to REM 3× male release pins)
    const sFemLatchR = (derived.remLatchBoltCircleMm / 2) * sScale;
    for (const s of [-1, 0, 1]) {
      const fx = sx + s * sFemLatchR;
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.0;
      ctx.fillRect(fx - 3.5, sMortarTop - 4.5, 7, 4.5);
      ctx.strokeRect(fx - 3.5, sMortarTop - 4.5, 7, 4.5);
    }
    // Triangular weight-saving isogrid cutouts along mortar skirt
    ctx.fillStyle = '#08101c';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.7;
    const sCutCount = 8;
    const sCutSpan = (sMortarR * 1.84) / sCutCount;
    for (let k = 0; k < sCutCount; k++) {
      const cx0 = sx - sMortarR * 0.92 + k * sCutSpan + 2;
      const cw = Math.max(4, sCutSpan - 4);
      ctx.beginPath();
      if (k % 2 === 0) {
        ctx.moveTo(cx0, sCarTop - 8.5);
        ctx.lineTo(cx0 + cw, sCarTop - 8.5);
        ctx.lineTo(cx0 + cw / 2, sMortarTop + 5);
      } else {
        ctx.moveTo(cx0, sMortarTop + 5);
        ctx.lineTo(cx0 + cw, sMortarTop + 5);
        ctx.lineTo(cx0 + cw / 2, sCarTop - 8.5);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // Perforated 3D-CF ejection sabot plate + composite breech cup
    ctx.fillStyle = '#475569';
    ctx.fillRect(sx - sMortarR + 3, sCarTop - 8.5, (sMortarR - 3) * 2, 1.8);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(sx - 4, sCarTop - 8.5, 8, 4);
    // Flat-packed radially pleated DGB canopy lines inside Carrier-OD pancake mortar
    ctx.strokeStyle = 'rgba(253, 186, 116, 0.45)';
    ctx.lineWidth = 0.65;
    const sPleatStep = Math.max(6, (sMortarR * 1.8) / 14);
    for (let px = sx - sMortarR + 6; px <= sx + sMortarR - 6; px += sPleatStep) {
      ctx.beginPath();
      ctx.moveTo(px, sMortarTop + 4);
      ctx.lineTo(px, sCarTop - 9);
      ctx.stroke();
    }
    ctx.fillStyle = '#fef3c7';
    ctx.font = '700 6.0px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`CARRIER-OD MORTAR Ø${derived.mortarOuterDiameterMm}×${derived.mortarHeightMm} + FLANGE Ø${derived.mortarFlangeOuterDiameterMm} · 3× FEM LATCH`, sx, sMortarTop + sMortarH * 0.50);

    // 4-Tier Circular 3D-CF Stacked Shelf Rack w/ Standoff Legs & Rectangular Bare PWBs (Altimeter, Chute Ctrl, UHF TX, Battery+BMS)
    const shelfW = sCtrR * 1.82;
    const pwbW = sCtrR * 1.46;
    for (const s of [-1, 1]) {
      const legX = sx + s * (shelfW * 0.43);
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 0.8;
      ctx.fillRect(legX - 1.4, szY(sH_mm * 0.80), 2.8, szY(sH_mm * 0.12) - szY(sH_mm * 0.80));
    }
    const secTiers: [number, string, string][] = [
      [0.78, 'ALTIMETER', '#38bdf8'],
      [0.57, 'CHUTE CTRL', '#22d3ee'],
      [0.35, 'UHF TX PWB', '#fb923c'],
      [0.14, 'BATT + BMS', '#facc15'],
    ];
    for (const [zf, lbl, col] of secTiers) {
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#64748b';
      ctx.fillRect(sx - shelfW / 2, szY(sH_mm * zf) + 5.8, shelfW, 2.8);
      drawBarePwbEdge(sx - pwbW / 2, szY(sH_mm * zf), pwbW, 5.8, lbl, col, true);
    }

    // Left & Right Stowed Probe Pockets with Bare FR-4 PWBs visible
    for (const s of [-1, 1]) {
      const px = sx + s * sPitchR;
      ctx.fillStyle = '#08101c';
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 1.1;
      ctx.fillRect(px - sPockR, sCarTop, sPockR * 2, sBaseY - sCarTop);
      ctx.strokeRect(px - sPockR, sCarTop, sPockR * 2, sBaseY - sCarTop);

      // Stowed probe body inside pocket (exact 300 mm Rev C true proportions: 42 nose + 158 lower + 100 upper)
      const prbNoseZ = Math.max(4, scad.pocketDepthMm - derived.probeTotalLengthMm - 10);
      const prbNoseH = scad.probeNoseLengthMm;
      const prbLowH = scad.probeLowerLengthMm - scad.probeNoseLengthMm;
      const prbUpH = scad.probeUpperLengthMm;
      const prbTopY = szY(prbNoseZ + derived.probeTotalLengthMm);
      const prbStepY = szY(prbNoseZ + prbNoseH + prbLowH);
      const prbNoseTopY = szY(prbNoseZ + prbNoseH);
      const prbTipY = szY(prbNoseZ);
      ctx.fillStyle = 'rgba(92, 159, 137, 0.25)';
      ctx.strokeStyle = '#5c9f89';
      ctx.fillRect(px - sPrbUpR, prbTopY, sPrbUpR * 2, prbUpH * sScale);
      ctx.strokeRect(px - sPrbUpR, prbTopY, sPrbUpR * 2, prbUpH * sScale);
      ctx.fillRect(px - sPrbLowR, prbStepY, sPrbLowR * 2, prbLowH * sScale);
      ctx.strokeRect(px - sPrbLowR, prbStepY, sPrbLowR * 2, prbLowH * sScale);
      drawBarePwbEdge(px - sPrbUpR * 0.78, prbTopY + 4, sPrbUpR * 1.56, 5.0, '', '#34d399', true);
      drawBarePwbEdge(px - sPrbUpR * 0.78, prbTopY + 11, sPrbUpR * 1.56, 5.0, '', '#38bdf8', true);
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.moveTo(px - sPrbLowR, prbNoseTopY);
      ctx.lineTo(px - 10.5 * sScale, prbTipY);
      ctx.lineTo(px + 10.5 * sScale, prbTipY);
      ctx.lineTo(px + sPrbLowR, prbNoseTopY);
      ctx.closePath();
      ctx.fill();
    }

    // 3× Integral 3D-Printed CF-PEEK parachute shroud loops + risers & 2× coiled piano-wire UHF antennas on 3D-CF roof
    for (const s of [-1, 1]) {
      const lx = sx + s * sCtrR * 0.88;
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 0.9;
      ctx.fillRect(lx - 2.5, sCarTop - 10, 5, 6);
      ctx.strokeRect(lx - 2.5, sCarTop - 10, 5, 6);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(lx, sCarTop - 10);
      ctx.lineTo(sx, sCarTop - 22);
      ctx.stroke();

      // Coiled-to-straight spring-steel rabbit-ear piano-wire UHF antenna in 3D-CF grommet boss on outer roof rim
      const antX = sx + s * (sCarR - 8);
      ctx.fillStyle = '#334155';
      ctx.fillRect(antX - 2, sCarTop - 8, 4, 4);
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(antX, sCarTop - 8);
      ctx.lineTo(antX + s * 15, sCarTop - 25);
      ctx.stroke();
      ctx.fillStyle = '#e879f9';
      ctx.beginPath();
      ctx.arc(antX + s * 15, sCarTop - 25, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    drawDimArrow(sx + sCarR + 10, sCarTop, sx + sCarR + 10, sBaseY, `H=${sH_mm}mm`, '#d4b183', 7);
    drawDimArrow(sx - sCarR, sBaseY + 13, sx + sCarR, sBaseY + 13, `Carrier Ø${(scad.carrierRadiusMm * 2).toFixed(0)} · 3D-CF Cutouts + Shrouds + Bare PWBs`, '#38bdf8', 7);

    // ---------------------------------------------------------------------
    // VIEW 3 · 3D ISOMETRIC CARRIER VIEW (TRUE ORTHOGRAPHIC 26° TILT PROJECTION)
    // ---------------------------------------------------------------------
    const ix = midX + midW * 0.5;
    const isoTiltCos = Math.sqrt(1 - 0.44 * 0.44);
    const iScale = Math.min(
      (midW - 44) / (Math.max(scad.carrierRadiusMm * 2, derived.mortarFlangeOuterDiameterMm) * 1.18),
      (botH - 56) / (scad.carrierRadiusMm * 0.88 + (sH_mm + derived.mortarHeightMm) * isoTiltCos + 24)
    );
    const iRx = scad.carrierRadiusMm * iScale;
    const iRy = iRx * 0.44;
    const iH = sH_mm * iScale * isoTiltCos;
    const iMortarH = derived.mortarHeightMm * iScale * isoTiltCos;
    const iTopY = botY + 26 + iRy + iMortarH;
    const iBotY = iTopY + iH;

    // Cylinder side wall + bottom ellipse
    ctx.fillStyle = 'rgba(212, 177, 131, 0.22)';
    ctx.strokeStyle = '#d4b183';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(ix, iBotY, iRx, iRy, 0, 0, Math.PI);
    ctx.lineTo(ix - iRx, iTopY);
    ctx.ellipse(ix, iTopY, iRx, iRy, 0, Math.PI, 0, true);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Dashed hidden rear edge of bottom ellipse
    ctx.strokeStyle = 'rgba(212, 177, 131, 0.35)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.ellipse(ix, iBotY, iRx, iRy, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Top CFRP Roof Deck Ellipse
    ctx.fillStyle = 'rgba(71, 85, 105, 0.58)';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(ix, iTopY, iRx, iRy, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // N Probe Pockets on isometric top face
    const iPitchRx = scad.pocketPitchRadiusMm * iScale;
    const iPitchRy = iPitchRx * 0.44;
    const iPockRx = (scad.pocketDiameterMm / 2) * iScale;
    const iPockRy = iPockRx * 0.44;
    for (let i = 0; i < m.count; i++) {
      const ang = (i * 2 * Math.PI) / m.count - Math.PI / 2;
      const ppx = ix + Math.cos(ang) * iPitchRx;
      const ppy = iTopY + Math.sin(ang) * iPitchRy;
      ctx.fillStyle = '#08101c';
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(ppx, ppy, iPockRx, iPockRy, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Probe cap protruding slightly
      ctx.fillStyle = 'rgba(92, 159, 137, 0.55)';
      ctx.strokeStyle = '#34d399';
      ctx.beginPath();
      ctx.ellipse(ppx, ppy - 3, iPockRx * 0.72, iPockRy * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Carrier-OD Integrated-Top Pancake Mortar seated atop Carrier Roof + Small Top-Side Flange + 3× Female REM Latches
    const iMortarRx = iRx;
    const iMortarRy = iMortarRx * 0.44;
    const iFlangeRx = (derived.mortarFlangeOuterDiameterMm / 2) * iScale;
    const iFlangeRy = iFlangeRx * 0.44;
    ctx.fillStyle = 'rgba(251, 146, 60, 0.24)';
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(ix, iTopY, iMortarRx, iMortarRy, 0, 0, Math.PI);
    ctx.lineTo(ix - iMortarRx, iTopY - iMortarH);
    ctx.ellipse(ix, iTopY - iMortarH, iMortarRx, iMortarRy, 0, Math.PI, 0, true);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Small top-side seating flange
    ctx.beginPath();
    ctx.ellipse(ix, iTopY - iMortarH, iFlangeRx, iFlangeRy, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.strokeStyle = '#38bdf8';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(ix, iTopY - iMortarH, iMortarRx, iMortarRy, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(251, 146, 60, 0.34)';
    ctx.strokeStyle = '#fb923c';
    ctx.fill();
    ctx.stroke();
    // 3× Female REM Latch Fittings on mortar top lid @ 0°, 120°, 240°
    const iLatchRx = (derived.remLatchBoltCircleMm / 2) * iScale;
    const iLatchRy = iLatchRx * 0.44;
    for (let k = 0; k < 3; k++) {
      const a = (k * 2 * Math.PI) / 3;
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(ix + Math.cos(a) * iLatchRx, iTopY - iMortarH + Math.sin(a) * iLatchRy, 3.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = '#a7f3d0';
    ctx.font = '600 7.2px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`ISO: ${m.count}× PROBES · CARRIER-OD MORTAR Ø${derived.mortarOuterDiameterMm} + TOP FLANGE Ø${derived.mortarFlangeOuterDiameterMm} · 3× LATCHES`, ix, botY + botH - 12, midW - 14);

    // ---------------------------------------------------------------------
    // RIGHT COLUMN: DIMENSIONS TABLE + SCAD MARGINS
    // ---------------------------------------------------------------------
    const tblH = drawDimSummaryBox(rightX, pTop, rightW, 'CARRIER PLAN DIMENSIONS', [
      ['Top Ring Bore ID', `Ø${(derived.matingRingInnerRadiusMm * 2).toFixed(1)} mm`],
      ['Mortar OD (==Car)', `Ø${derived.mortarOuterDiameterMm}×${derived.mortarHeightMm} mm`],
      ['Mortar Top Flange', `Ø${derived.mortarFlangeOuterDiameterMm} mm (top side)`],
      ['3× Female Latches', `BCD Ø${derived.remLatchBoltCircleMm} mm (120°)`],
      ['Carrier OD / H', `Ø${(scad.carrierRadiusMm * 2).toFixed(0)} × ${carrierHeightMm} mm`],
      ['Pitch Circle', `Ø${(scad.pocketPitchRadiusMm * 2).toFixed(1)} mm`],
      ['Center Bore', `Ø${(scad.centerChamberRadiusMm * 2).toFixed(1)} mm`],
      ['Pocket Bore', `Ø${scad.pocketDiameterMm.toFixed(1)} mm (${m.count}×)`],
      ['Adj. Chord', `${chordMm.toFixed(1)} mm`],
      ['Inner / Outer Web', `+${scad03Margin.toFixed(1)} / +${scad04Margin.toFixed(1)} mm`],
      ['Ring Eject Clr', `+${scad05Margin.toFixed(1)} mm`],
      ['Foam / Mortar', `${derived.carrierFoamVolumeL.toFixed(1)}L / ${derived.mortarVolumeL.toFixed(1)}L`],
    ]);

    const noteY = pTop + tblH + 10;
    const noteH = Math.max(82, pBot - noteY);
    ctx.save();
    ctx.fillStyle = 'rgba(8, 16, 28, 0.90)';
    ctx.fillRect(rightX, noteY, rightW, noteH);
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
    ctx.strokeRect(rightX, noteY, rightW, noteH);
    ctx.fillStyle = '#34d399';
    ctx.font = '700 8px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('CARRIER-OD MORTAR & 3D-CF BAY', rightX + 8, noteY + 7);
    const notes = [
      '• Mortar OD == Carrier OD (ejects thru ring)',
      '• Small top-side flange seats on 3D-CF ring',
      '• 3× Female REM latch fittings on mortar top',
      '• 3D-CF cutout roof, cradle & bare PWBs',
      '• 2× Rabbit-ear piano-wire UHF antennas',
    ];
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '7.5px "IBM Plex Mono", monospace';
    notes.forEach((n, idx) => {
      if (noteY + 23 + idx * 14 < noteY + noteH - 6) {
        ctx.fillText(n, rightX + 8, noteY + 23 + idx * 14, rightW - 16);
      }
    });
    ctx.restore();

    drawTitleBlock(
      'CARRIER BAY 3-VIEW BLUEPRINT',
      `FREYA-CAR-${configKey}`,
      `3-VIEW (PLAN + SEC A-A + ISO) | N=${m.count} PROBES (${(m.count * m.probeKg).toFixed(1)} KG)`,
      `PITCH Ø${scad.pocketPitchRadiusMm * 2} | WEB IN +${scad03Margin.toFixed(1)} / OUT +${scad04Margin.toFixed(1)} | BARE-PWB`
    );
    return;
  }

  // =========================================================================
  // VIEW 5: PROBE REV C FULL KINEMATICS SECTION (probe)
  // =========================================================================
  if (viewMode === 'probe') {
    const drogueFloorZ = derived.probeTotalLengthMm - 22;
    const drogueClearMm = drogueFloorZ - (scad.augerLengthMm + 20);
    drawHeaderBar(
      `FREYA SCIENCE PROBE REV C — FULL KINEMATICS SECTION (${scad.probeKinematicState.toUpperCase()})`,
      `MASS ${m.probeKg.toFixed(3)} kg CONST · AUGER ${scad.augerLengthMm} mm · DURICRUST ${liveMetrics.duricrustCm.toFixed(1)} cm · ${liveMetrics.impactShockG.toFixed(0)} g₀`
    );

    const totalH = derived.probeTotalLengthMm + scad.augerStrokeMm + 86;
    const availH = h - contentTop - titleBlockH - 72;
    const scale = Math.min(availH / totalH, (w * 0.21) / (scad.probeUpperDiameterMm * 1.45));
    const cx = w * 0.31;
    const baseY = h - pad - titleBlockH - 54;
    const zToY = (z: number) => baseY - z * scale;
    drawCalibratedMmGrid(cx, baseY, scale, 25, 50, pad + 6, contentTop + 2, w - pad * 2 - 12, h - pad - titleBlockH - contentTop - 6);
    drawGraphicScaleBar(pad + 14, h - pad - titleBlockH - 36, scale, 100, 50);

    const rLow = (scad.probeLowerDiameterMm / 2) * scale;
    const rUp = (scad.probeUpperDiameterMm / 2) * scale;
    const wallLowPx = 2.0 * scale;
    const wallUpPx = 2.5 * scale;

    // Left-top Dimension Summary Table
    drawDimSummaryBox(pad + 14, contentTop + 10, Math.min(182, w * 0.17), 'PROBE REV C DIMS', [
      ['Total Length', `${derived.probeTotalLengthMm} mm`],
      ['Lower Barrel', `Ø${scad.probeLowerDiameterMm}×${scad.probeLowerLengthMm}`],
      ['Upper Housing', `Ø${scad.probeUpperDiameterMm}×${scad.probeUpperLengthMm}`],
      ['Steel Harpoon Head', `Ø21->${scad.probeLowerDiameterMm}×${scad.probeNoseLengthMm}`],
      ['Harpoon Fins (3×)', `R = ${(scad.probeUpperDiameterMm / 2).toFixed(0)} mm (Top-Hat)`],
      ['7-Tube Ring', `R${scad.tubeCircleRadiusMm} · z130..162`],
      ['Scraper Plane', `z = ${scad.scraperZMm} mm`],
      ['Spline Hub', `z=${scad.driveHubZMm}..${scad.driveHubZMm + scad.driveHubHeightMm}`],
      ['Auger Length', `Ø${scad.augerDiameterMm}×${scad.augerLengthMm} mm`],
      ['Auger Stroke', `${scad.augerStrokeMm} mm`],
      ['Drogue Floor', `z = ${drogueFloorZ} mm`],
      ['Retract Clear', `+${drogueClearMm.toFixed(1)} mm`],
    ]);

    const soilLeft = cx - rUp - 68;
    const soilRight = cx + rUp + 22;
    const duricrustDepthMm = Math.min(scad.probeLowerLengthMm, liveMetrics.duricrustCm * 10);
    const groundY = zToY(duricrustDepthMm);
    const soilBotY = h - pad - titleBlockH - 8;
    const regolithPath = () => ctx.rect(soilLeft, groundY, soilRight - soilLeft, Math.max(8, soilBotY - groundY));
    ctx.fillStyle = 'rgba(185, 99, 59, 0.14)';
    ctx.beginPath();
    regolithPath();
    ctx.fill();
    fillHatch(regolithPath, -28, 12, 'rgba(217, 119, 6, 0.16)');

    const bennerTopY = zToY(Math.max(0, duricrustDepthMm - 20));
    const bennerBotY = Math.min(soilBotY - 2, zToY(Math.max(-scad.augerStrokeMm, duricrustDepthMm - 50)));
    ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
    ctx.fillRect(soilLeft, bennerTopY, soilRight - soilLeft, Math.max(4, bennerBotY - bennerTopY));
    ctx.fillStyle = '#34d399';
    ctx.font = '600 7.8px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('Benner 2–5cm', soilLeft + 4, (bennerTopY + bennerBotY) / 2 + 2);

    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(soilLeft, groundY);
    ctx.lineTo(soilRight, groundY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#fbbf24';
    ctx.font = '600 7.8px "IBM Plex Mono", monospace';
    ctx.fillText(`Duricrust ${liveMetrics.duricrustCm.toFixed(1)}cm`, soilLeft + 4, groundY - 5);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.setLineDash([7, 4, 2, 4]);
    ctx.beginPath();
    ctx.moveTo(cx, zToY(derived.probeTotalLengthMm + 48));
    ctx.lineTo(cx, Math.min(soilBotY - 4, zToY(-scad.augerStrokeMm - 10)));
    ctx.stroke();
    ctx.setLineDash([]);

    // Dashed top-hat alignment line showing machined harpoon tips reach exact R = 50 mm radius
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.30)';
    ctx.lineWidth = 0.8;
    ctx.setLineDash([3, 3]);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + s * rUp, zToY(scad.probeLowerLengthMm + 6));
      ctx.lineTo(cx + s * rUp, zToY(48));
      ctx.stroke();
    }
    ctx.setLineDash([]);

    for (const s of [-1, 1]) {
      const pFn = () => {
        ctx.moveTo(cx + s * 10.5 * scale, zToY(0));
        ctx.lineTo(cx + s * 13.5 * scale, zToY(10));
        ctx.lineTo(cx + s * rUp, zToY(48));
        ctx.lineTo(cx + s * 41.5 * scale, zToY(scad.probeNoseLengthMm));
        ctx.lineTo(cx + s * rLow, zToY(scad.probeNoseLengthMm));
        ctx.lineTo(cx + s * (rLow - wallLowPx * 1.4), zToY(scad.probeNoseLengthMm));
        ctx.lineTo(cx + s * (scad.augerDiameterMm / 2 + 2) * scale, zToY(0));
        ctx.closePath();
      };
      ctx.fillStyle = 'rgba(148, 163, 184, 0.40)';
      ctx.beginPath();
      pFn();
      ctx.fill();
      fillHatch(pFn, s * 45, 5, 'rgba(226, 232, 240, 0.34)');
      ctx.strokeStyle = '#cbd5e1';
      ctx.beginPath();
      pFn();
      ctx.stroke();
    }
    // Monolithic Hardened Steel Penetrating Head w/ integral R=50 mm harpoon fins & unobstructed open auger intake bore (NO base scraper!)

    const lowerWallH = (scad.probeLowerLengthMm - scad.probeNoseLengthMm) * scale;
    const upperWallH = scad.probeUpperLengthMm * scale;
    for (const s of [-1, 1]) {
      const lx = s === -1 ? cx - rLow : cx + rLow - wallLowPx;
      ctx.fillStyle = 'rgba(59, 130, 246, 0.34)';
      ctx.strokeStyle = '#60a5fa';
      ctx.fillRect(lx, zToY(scad.probeLowerLengthMm), wallLowPx, lowerWallH);
      ctx.strokeRect(lx, zToY(scad.probeLowerLengthMm), wallLowPx, lowerWallH);
      const ux = s === -1 ? cx - rUp : cx + rUp - wallUpPx;
      ctx.fillRect(ux, zToY(derived.probeTotalLengthMm), wallUpPx, upperWallH);
      ctx.strokeRect(ux, zToY(derived.probeTotalLengthMm), wallUpPx, upperWallH);
      ctx.beginPath();
      ctx.moveTo(cx + s * rLow, zToY(scad.probeLowerLengthMm));
      ctx.lineTo(cx + s * rUp, zToY(scad.probeLowerLengthMm + 6));
      ctx.lineTo(cx + s * rUp, zToY(scad.probeLowerLengthMm));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillRect(cx - rUp, zToY(derived.probeTotalLengthMm), rUp * 2, 4 * scale);
    ctx.strokeRect(cx - rUp, zToY(derived.probeTotalLengthMm), rUp * 2, 4 * scale);

    // 2× Coiled-to-Straight Spring-Steel Piano-Wire "Rabbit-Ear" V-Dipole UHF Antenna (identical to Carrier)
    const isStowedAnt = scad.probeKinematicState === 'stowed';
    for (const s of [-1, 1]) {
      const ax = cx + s * (rUp * 0.42);
      const ay = zToY(derived.probeTotalLengthMm);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(ax - 2.5, ay - 5, 5, 5);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ax - 3.2, ay - 2, 6.4, 2);
      // Dashed coiled-stowed profile at base
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.55)';
      ctx.lineWidth = 1.0;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.arc(ax, ay - 7, 4.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      if (!isStowedAnt) {
        // Sprung straight ±38° Rabbit-Ear V-Dipole piano-wire whips
        const tx = ax + s * 32;
        const ty = zToY(derived.probeTotalLengthMm + 42);
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.moveTo(ax, ay - 5);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.fillStyle = '#e879f9';
        ctx.beginPath();
        ctx.arc(tx, ty, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Passive post-penetration stability provided directly by 3× machined steel harpoon fins extending to R = 50 mm (zero moving anchor pins)

    const augerZBottom =
      scad.probeKinematicState === 'full_depth'
        ? -scad.augerStrokeMm
        : scad.probeKinematicState === 'transfer'
          ? 20
          : 0;
    const augerW = scad.augerDiameterMm * scale;
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(cx - augerW / 2, zToY(augerZBottom + scad.augerLengthMm), augerW, scad.augerLengthMm * scale);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.1;
    for (let zf = augerZBottom + 6; zf < augerZBottom + 160; zf += 11) {
      ctx.beginPath();
      ctx.moveTo(cx - augerW / 2 - 1, zToY(zf));
      ctx.lineTo(cx + augerW / 2 + 1, zToY(zf + 5));
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(249, 115, 22, 0.55)';
    ctx.strokeStyle = '#fb923c';
    ctx.fillRect(cx - 13 * scale, zToY(scad.driveHubZMm + scad.driveHubHeightMm), 26 * scale, scad.driveHubHeightMm * scale);
    ctx.strokeRect(cx - 13 * scale, zToY(scad.driveHubZMm + scad.driveHubHeightMm), 26 * scale, scad.driveHubHeightMm * scale);
    ctx.fillStyle = 'rgba(100, 116, 139, 0.55)';
    ctx.strokeStyle = '#cbd5e1';
    ctx.fillRect(cx - 16 * scale, zToY(scad.driveHubZMm + scad.driveHubHeightMm + 22), 32 * scale, 20 * scale);
    ctx.strokeRect(cx - 16 * scale, zToY(scad.driveHubZMm + scad.driveHubHeightMm + 22), 32 * scale, 20 * scale);

    const tR = scad.tubeCircleRadiusMm * scale;
    const tW = scad.tubeDiameterMm * scale;
    const probeCoverZ = scad.scraperZMm + 5;
    for (const side of [-1, 1]) {
      const isActive = side === 1 && (scad.probeKinematicState === 'transfer' || scad.probeKinematicState === 'sealed');
      ctx.fillStyle = isActive ? 'rgba(16, 185, 129, 0.65)' : 'rgba(92, 159, 137, 0.42)';
      ctx.strokeStyle = isActive ? '#a7f3d0' : '#5c9f89';
      ctx.fillRect(cx + side * tR - tW / 2, zToY(scad.tubeBottomMm + scad.tubeHeightMm), tW, scad.tubeHeightMm * scale);
      ctx.strokeRect(cx + side * tR - tW / 2, zToY(scad.tubeBottomMm + scad.tubeHeightMm), tW, scad.tubeHeightMm * scale);
      // Sample regolith fill inside tubes
      ctx.fillStyle = 'rgba(217, 119, 6, 0.72)';
      ctx.fillRect(cx + side * tR - tW / 2 + 1, zToY(scad.tubeBottomMm + scad.tubeHeightMm * (side === -1 ? 0.65 : 0.45)), tW - 2, scad.tubeHeightMm * (side === -1 ? 0.65 : 0.45) * scale);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(cx + side * tR - tW * 0.4, zToY(scad.tubeBottomMm - 1), tW * 0.8, 3.2 * scale);
    }
    // UPPER SCRAPER BLADE strictly BETWEEN top of 7-tube carousel & Carousel Sealing Cover
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + augerW * 0.5, zToY(scad.scraperZMm + 1));
    ctx.lineTo(cx + tR - tW * 0.2, zToY(scad.scraperZMm - 2));
    ctx.stroke();
    // Carousel Sealing Cover ABOVE scraper (z = probeCoverZ)
    ctx.fillStyle = 'rgba(249, 115, 22, 0.36)';
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 1.2;
    ctx.fillRect(cx - rLow + wallLowPx + 1, zToY(probeCoverZ + 4), (rLow - wallLowPx - 1) * 2, 4 * scale);
    ctx.strokeRect(cx - rLow + wallLowPx + 1, zToY(probeCoverZ + 4), (rLow - wallLowPx - 1) * 2, 4 * scale);

    // Dedicated Top Drogue Chute Storage Bay
    ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.strokeStyle = '#e2e8f0';
    ctx.fillRect(cx - rUp + wallUpPx, zToY(drogueFloorZ + 3), (rUp - wallUpPx) * 2, 3 * scale);
    ctx.strokeRect(cx - rUp + wallUpPx, zToY(drogueFloorZ + 3), (rUp - wallUpPx) * 2, 3 * scale);
    ctx.fillStyle = 'rgba(251, 146, 60, 0.40)';
    ctx.strokeStyle = '#fb923c';
    ctx.fillRect(cx - rUp + wallUpPx + 5, zToY(derived.probeTotalLengthMm - 5), (rUp - wallUpPx) * 2 - 10, (derived.probeTotalLengthMm - 5 - (drogueFloorZ + 3)) * scale);
    ctx.strokeRect(cx - rUp + wallUpPx + 5, zToY(derived.probeTotalLengthMm - 5), (rUp - wallUpPx) * 2 - 10, (derived.probeTotalLengthMm - 5 - (drogueFloorZ + 3)) * scale);

    // 5-Chip Lab-on-Chip Assay Ring w/ Gas Channels, Barbed Input Fittings & 3D-CF SiPM Clamps
    for (const side of [-1, 1]) {
      const lxChip = side === -1 ? cx - 38.1 * scale : cx + 28.9 * scale;
      ctx.fillStyle = 'rgba(46, 139, 87, 0.58)';
      ctx.strokeStyle = '#6ee7b7';
      ctx.lineWidth = 1.1;
      ctx.fillRect(lxChip, zToY(scad.probeLowerLengthMm + 38), 9.2 * scale, 30 * scale);
      ctx.strokeRect(lxChip, zToY(scad.probeLowerLengthMm + 38), 9.2 * scale, 30 * scale);
      const scintX = side === -1 ? lxChip + 0.6 * scale : lxChip + 5.8 * scale;
      ctx.fillStyle = '#a855f7';
      ctx.fillRect(scintX, zToY(scad.probeLowerLengthMm + 26), 2.4 * scale, 6 * scale);
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 0.7;
      const clampX = side === -1 ? lxChip - 0.6 * scale : lxChip + 8.0 * scale;
      ctx.fillRect(clampX, zToY(scad.probeLowerLengthMm + 27), 1.6 * scale, 8 * scale);
      ctx.strokeRect(clampX, zToY(scad.probeLowerLengthMm + 27), 1.6 * scale, 8 * scale);
      // Small flexible gas-collection tube routing from Carousel Sealing Cover up to LoC Barbed Gas Input Fitting
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(cx + side * tR, zToY(probeCoverZ + 4));
      ctx.lineTo(lxChip + 4.6 * scale, zToY(scad.probeLowerLengthMm + 8));
      ctx.stroke();
    }

    // Bare FR-4 PWB COTS Electronics Boards + 8-Cell 3D-CF Battery Carriage (Zero Interior Metal)
    const pwbSideW = Math.max(20, (rUp - wallUpPx - 18 * scale));
    drawBarePwbEdge(cx - rUp + wallUpPx + 3, zToY(scad.probeLowerLengthMm + 66), pwbSideW, Math.max(7, 8 * scale), 'RPi0', '#34d399', true);
    drawBarePwbEdge(cx - rUp + wallUpPx + 3, zToY(scad.probeLowerLengthMm + 52), pwbSideW, Math.max(7, 8 * scale), 'UHF', '#38bdf8', true);
    drawBarePwbEdge(cx + 17 * scale, zToY(scad.probeLowerLengthMm + 66), pwbSideW - 3, Math.max(7, 8 * scale), 'HV/SPI', '#a78bfa', true);
    // 8-Cell (2×4) Li-SOCl2 Battery Pack in 3D-printed CF-PEEK cutout carriage
    ctx.fillStyle = 'rgba(30, 41, 59, 0.80)';
    ctx.strokeStyle = '#94a3b8';
    ctx.fillRect(cx + 18 * scale, zToY(scad.probeLowerLengthMm + 54), 12 * scale, 18 * scale);
    ctx.strokeRect(cx + 18 * scale, zToY(scad.probeLowerLengthMm + 54), 12 * scale, 18 * scale);
    ctx.fillStyle = '#f59e0b';
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 2; c++) {
        ctx.fillRect(cx + 19 * scale + c * 5.2 * scale, zToY(scad.probeLowerLengthMm + 53) + r * 4.1 * scale, 4.2 * scale, 3.2 * scale);
      }
    }

    const midColX = cx + rUp + 36;
    const insetLeft = w * 0.72;
    drawLeaderColumn(
      [
        {
          tx: cx + rUp * 0.42 + (isStowedAnt ? 2 : 24),
          ty: zToY(derived.probeTotalLengthMm + (isStowedAnt ? 8 : 34)),
          lines: [
            '2× RABBIT-EAR ANTENNAS (CF BOSS)',
            isStowedAnt ? 'Stowed coiled (springs straight)' : 'Sprung straight ±38° V-dipole (400 MHz)',
          ],
          accent: '#e879f9',
        },
        {
          tx: cx + rUp - 8,
          ty: zToY(drogueFloorZ + 9),
          lines: [
            'DROGUE BAY (3D-CF CUTOUT FLOOR)',
            `0.85 m pack (z=${drogueFloorZ}..${derived.probeTotalLengthMm - 4} mm)`,
            `Retracted auger clears +${drogueClearMm.toFixed(0)} mm`,
          ],
          accent: '#fb923c',
        },
        {
          tx: cx + 26 * scale,
          ty: zToY(scad.probeLowerLengthMm + 50),
          lines: [
            '8-CELL 3D-CF BATT & BARE PWBs',
            '2×4 cells in CF carriage + RPi0/UHF/HV',
          ],
          accent: '#f59e0b',
        },
        { tx: cx + 38 * scale, ty: zToY(scad.probeLowerLengthMm + 24), lines: ['5× LoC + GAS BARBS & SiPM CLAMP', 'Flex gas tubes <- sealing cover · SCAD-13'], accent: '#6ee7b7' },
        { tx: cx + 13 * scale, ty: zToY(scad.driveHubZMm + 8), lines: ['SPLINE HUB + STEPPER', `SCAD-08 engage ${liveMetrics.hubEngageMm.toFixed(1)} mm`], accent: '#facc15' },
        { tx: cx + rLow - 4, ty: zToY(scad.scraperZMm), lines: [`UPPER SCRAPER (CAROUSEL<->COVER)`, `z=${scad.scraperZMm} under z=${probeCoverZ} sealing cover`], accent: '#38bdf8' },
        { tx: cx + tR, ty: zToY(scad.tubeBottomMm + 16), lines: ['ROTATING 7-TUBE CAROUSEL', 'Fills -> rotates 51.4° -> seals for gas'], accent: '#5c9f89' },
        { tx: cx + rUp * 0.94, ty: zToY(46), lines: ['STEEL HARPOON FINS (R=50mm)', 'Machined w/ head · Top-hat align'], accent: '#fbbf24' },
      ],
      midColX,
      'left',
      contentTop + 14,
      h - pad - titleBlockH - 16,
      insetLeft - midColX - 24
    );

    const insetW = w - pad - 12 - insetLeft;
    const totalInsetH = h - contentTop - titleBlockH - 22;
    const topInsetH = Math.floor((totalInsetH - 8) * 0.49);
    const botInsetY = contentTop + 4 + topInsetH + 8;
    const botInsetH = totalInsetH - topInsetH - 8;

    // TOP INSET: SECTION A-A (7-TUBE CAROUSEL: 5 EXP + 2 CTRL/CAL)
    drawSubPanelFrame(insetLeft, contentTop + 4, insetW, topInsetH, `SEC A-A: 7-TUBE CAROUSEL (5 EXP + 2 CTRL)`, '#34d399');
    const icx = insetLeft + insetW * 0.5;
    const icy = contentTop + 22 + (topInsetH - 36) * 0.5;
    const iScale = Math.min(insetW * 0.36, (topInsetH - 54) * 0.46) / (scad.probeLowerDiameterMm * 0.54);

    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(icx, icy, (scad.probeLowerDiameterMm / 2) * iScale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#475569';
    ctx.beginPath();
    ctx.arc(icx, icy, ((scad.probeLowerDiameterMm - 4) / 2) * iScale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(226, 232, 240, 0.18)';
    ctx.strokeStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(icx, icy, 16 * iScale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(icx, icy, (scad.augerDiameterMm / 2) * iScale, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 7; i++) {
      const ang = ((i - scad.carouselIndex) * 2 * Math.PI) / 7 - Math.PI / 2;
      const tx = icx + Math.cos(ang) * scad.tubeCircleRadiusMm * iScale;
      const ty = icy + Math.sin(ang) * scad.tubeCircleRadiusMm * iScale;
      const active = i === scad.carouselIndex;
      const isControl = i >= 5;
      ctx.fillStyle = active ? '#10b981' : isControl ? 'rgba(245, 158, 11, 0.42)' : 'rgba(92, 159, 137, 0.35)';
      ctx.strokeStyle = active ? '#a7f3d0' : isControl ? '#fbbf24' : '#5c9f89';
      ctx.beginPath();
      ctx.arc(tx, ty, (scad.tubeDiameterMm / 2) * iScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = active ? '#08101c' : '#e2e8f0';
      ctx.font = '700 7.5px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isControl ? (i === 5 ? 'C' : 'K') : `${i + 1}`, tx, ty);
    }
    ctx.fillStyle = '#94a3b8';
    ctx.font = '7.5px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`1-5 Exp · C=Ctrl · K=Cal · SCAD-10/11 PASS`, icx, contentTop + topInsetH - 5);

    // BOTTOM INSET: SECTION B-B (UPPER BAY 5-CHIP LAB-ON-CHIP RING + BARE PWB, z=208..238 mm)
    drawSubPanelFrame(insetLeft, botInsetY, insetW, botInsetH, `SEC B-B: 5-CHIP LoC + BARE-PWB BAY`, '#6ee7b7');
    const bCx = insetLeft + insetW * 0.5;
    const bCy = botInsetY + 18 + (botInsetH - 34) * 0.5;
    const bScale = Math.min(insetW * 0.38, (botInsetH - 52) * 0.46) / (scad.probeUpperDiameterMm * 0.54);

    // Upper Ø100 mm CFRP shell & Ø95 mm inner wall
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(bCx, bCy, (scad.probeUpperDiameterMm / 2) * bScale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#475569';
    ctx.beginPath();
    ctx.arc(bCx, bCy, ((scad.probeUpperDiameterMm - 5) / 2) * bScale, 0, Math.PI * 2);
    ctx.stroke();

    // Central Ø32 mm stepper housing
    ctx.fillStyle = 'rgba(100, 116, 139, 0.35)';
    ctx.strokeStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(bCx, bCy, 16 * bScale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 5 Lab-on-Chip cartridges w/ Digital Scintillator + 3D-CF SiPM Clamps (9.2 mm radial × 12 mm tangential) at R=33.5 mm
    for (let i = 0; i < 5; i++) {
      const angDeg = i * 52 - 104 + 90;
      const angRad = (angDeg * Math.PI) / 180;
      ctx.save();
      ctx.translate(bCx + Math.cos(angRad) * 33.5 * bScale, bCy + Math.sin(angRad) * 33.5 * bScale);
      ctx.rotate(angRad);
      ctx.fillStyle = 'rgba(46, 139, 87, 0.72)';
      ctx.strokeStyle = '#6ee7b7';
      ctx.lineWidth = 1;
      ctx.fillRect(-4.6 * bScale, -6 * bScale, 9.2 * bScale, 12 * bScale);
      ctx.strokeRect(-4.6 * bScale, -6 * bScale, 9.2 * bScale, 12 * bScale);
      // Purple Scintillator + Dark 3D-CF Cutout SiPM Clamp Bridge on outer radial face
      ctx.fillStyle = '#a855f7';
      ctx.fillRect(1.2 * bScale, -2.5 * bScale, 2.2 * bScale, 5.0 * bScale);
      ctx.fillStyle = '#334155';
      ctx.fillRect(3.4 * bScale, -6.0 * bScale, 1.3 * bScale, 12.0 * bScale);
      ctx.restore();
    }
    // Li-SOCl2 battery cell in 3D-CF cutout cradle & Compact Shared HV-Bias/SPI Bare FR-4 PWB in upper sector
    ctx.fillStyle = 'rgba(245, 158, 11, 0.38)';
    ctx.strokeStyle = '#64748b';
    ctx.beginPath();
    ctx.arc(bCx + 18 * bScale, bCy - 24 * bScale, 11 * bScale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#15803d';
    ctx.strokeStyle = '#34d399';
    ctx.fillRect(bCx - 30 * bScale, bCy - 32 * bScale, 18 * bScale, 16 * bScale);
    ctx.strokeRect(bCx - 30 * bScale, bCy - 32 * bScale, 18 * bScale, 16 * bScale);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(bCx - 28 * bScale, bCy - 30 * bScale, 2.5, 2.5);
    ctx.fillRect(bCx - 15 * bScale, bCy - 19 * bScale, 2.5, 2.5);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '7.2px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`5× LoC + 3D-CF Cutout SiPM Clamps (9.2mm) · PASS`, bCx, botInsetY + botInsetH - 6);

    // Rich vertical & horizontal dimension chains on left
    drawDimArrow(cx - rUp - 24, zToY(0), cx - rUp - 24, zToY(scad.probeLowerLengthMm), `Lower ${scad.probeLowerLengthMm}`, '#60a5fa', 8);
    drawDimArrow(cx - rUp - 24, zToY(scad.probeLowerLengthMm), cx - rUp - 24, zToY(derived.probeTotalLengthMm), `Upper ${scad.probeUpperLengthMm}`, '#94a3b8', 8);
    drawDimArrow(cx - rUp - 54, zToY(0), cx - rUp - 54, zToY(derived.probeTotalLengthMm), `L=${derived.probeTotalLengthMm} mm`, '#f1f5f9', 8);
    drawDimArrow(cx - rLow, baseY + 26, cx + rLow, baseY + 26, `Lower Ø${scad.probeLowerDiameterMm}`, '#60a5fa', 9);
    drawDimArrow(cx - rUp, zToY(derived.probeTotalLengthMm) - 16, cx + rUp, zToY(derived.probeTotalLengthMm) - 16, `Upper Ø${scad.probeUpperDiameterMm}`, '#60a5fa', 6);

    drawTitleBlock(
      'SCIENCE PROBE REV C SECTION',
      'FREYA-PRB-C-R10',
      `MASS ${m.probeKg.toFixed(3)} KG (20% MGA) | Ø${scad.probeLowerDiameterMm}/${scad.probeUpperDiameterMm}×${derived.probeTotalLengthMm}`,
      `STATE: ${scad.probeKinematicState.toUpperCase()} | BARE-PWB AVIONICS | DROGUE +${drogueClearMm.toFixed(0)}mm`
    );
    return;
  }

  // =========================================================================
  // VIEWS 1, 2, 3: CAPSULE 3-VIEW BLUEPRINTS (section / exploded / assembled)
  // Strict 1:1 Isotropic Orthographic Scale + Triangular/3-Square Space-Frame REM
  // =========================================================================
  const gap = viewMode === 'exploded' ? scad.explosionGapMm : 0;
  const totalStackMm = derived.capsuleHeightMm + scad.reentryModuleHeightMm + 28 + gap * 2.65;
  const coneSlope = Math.tan(((90 - scad.forebodyHalfAngleDeg) * Math.PI) / 180);

  const viewTitles: Record<'section' | 'exploded' | 'assembled', string> = {
    section: `FREYA CONFIG ${configKey} — 3-VIEW CAPSULE SECTION A-A (TRI-TRUSS REM · BARE-PWB)`,
    exploded: `FREYA CONFIG ${configKey} — 3-VIEW EXPLODED AXIAL STACK (GAP ${scad.explosionGapMm} mm · TRI-TRUSS REM)`,
    assembled: `FREYA CONFIG ${configKey} — 3-VIEW OUTER MOLD LINE (OML) ELEVATION (TRI-TRUSS REM)`,
  };
  drawHeaderBar(
    viewTitles[viewMode],
    `Ø${derived.diameterMm.toFixed(0)} × ${derived.capsuleHeightMm.toFixed(0)} mm CAP · ${liveMetrics.totalStackHeightMm.toFixed(0)} mm STACK · 3-SQ SPACE FRAME · 1:${(1 / printScaleFactor).toFixed(2)}`
  );

  const pTop = contentTop + 4;
  const pBot = h - pad - titleBlockH - 12;
  const pH = pBot - pTop;
  const innerW = w - pad * 2 - 20;
  const leftX = pad + 10;
  const leftW = Math.floor(innerW * 0.44);
  const midX = leftX + leftW + 10;
  const midW = Math.floor(innerW * 0.34);
  const rightX = midX + midW + 10;
  const rightW = innerW - leftW - midW - 20;
  const topH = Math.floor((pH - 10) * 0.51);
  const botY = pTop + topH + 10;
  const botH = pH - topH - 10;

  drawSubPanelFrame(
    leftX,
    pTop,
    leftW,
    pH,
    viewMode === 'exploded'
      ? 'VIEW 1 · EXPLODED AXIAL STACK (FRONT)'
      : viewMode === 'assembled'
        ? 'VIEW 1 · FRONT OML ELEVATION (3-SQ TRUSS REM)'
        : 'VIEW 1 · FRONT SECTION A-A (3-SQ TRUSS REM)',
    '#38bdf8'
  );
  drawSubPanelFrame(midX, pTop, midW, topH, 'VIEW 2 · TOP-DOWN PLAN (TRIANGULAR REM + 120° RCS)', '#34d399');
  drawSubPanelFrame(
    midX,
    botY,
    midW,
    botH,
    viewMode === 'exploded'
      ? 'VIEW 3 · 3D ISOMETRIC EXPLODED STACK'
      : 'VIEW 3 · 90°–270° SIDE ELEVATION (3× SQ SPACE FRAMES)',
    '#f59e0b'
  );

  // -------------------------------------------------------------------------
  // VIEW 1 · FRONT ELEVATION / SECTION A-A / EXPLODED AXIAL STACK
  // -------------------------------------------------------------------------
  const scale = Math.min((pH - 86) / (totalStackMm + 52), (leftW - 96) / (derived.diameterMm * 1.08));
  const rPx = derived.radiusMm * scale;
  const aftPx = derived.aftRadiusMm * scale;
  const cx = leftX + leftW * 0.54;
  const baseY = pBot - 32;
  const zY = (zMm: number) => baseY - zMm * scale;

  drawCalibratedMmGrid(cx, baseY, scale, 50, 100, leftX + 1, pTop + 19, leftW - 2, pH - 20);
  drawGraphicScaleBar(leftX + 8, pTop + 24, scale, 200, 100);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 0.9;
  ctx.setLineDash([10, 4, 2, 4]);
  ctx.beginPath();
  ctx.moveTo(cx, pTop + 22);
  ctx.lineTo(cx, baseY + 10);
  ctx.stroke();
  ctx.setLineDash([]);

  // 1. Heat Shield
  const shieldPath = () => {
    ctx.moveTo(cx, zY(0));
    ctx.lineTo(cx + rPx, zY(derived.shoulderZMm));
    ctx.lineTo(cx + rPx, zY(derived.shieldBackZMm));
    ctx.lineTo(cx, zY(derived.tpsAxialThicknessMm));
    ctx.lineTo(cx - rPx, zY(derived.shieldBackZMm));
    ctx.lineTo(cx - rPx, zY(derived.shoulderZMm));
    ctx.closePath();
  };
  ctx.fillStyle = viewMode === 'assembled' ? 'rgba(185, 99, 59, 0.78)' : 'rgba(185, 99, 59, 0.36)';
  ctx.beginPath();
  shieldPath();
  ctx.fill();
  if (viewMode !== 'assembled') fillHatch(shieldPath, 35, 7, 'rgba(251, 146, 60, 0.32)');
  ctx.strokeStyle = '#ea580c';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  shieldPath();
  ctx.stroke();

  if (viewMode !== 'assembled') {
    const recMm = Math.min(derived.tpsAxialThicknessMm * 0.7, liveMetrics.recMm);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.0;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(cx - rPx * 0.96, zY(derived.shoulderZMm + recMm * 0.85));
    ctx.lineTo(cx, zY(recMm));
    ctx.lineTo(cx + rPx * 0.96, zY(derived.shoulderZMm + recMm * 0.85));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(cx - rPx + 2, zY(derived.shieldBackZMm));
    ctx.lineTo(cx, zY(derived.tpsAxialThicknessMm));
    ctx.lineTo(cx + rPx - 2, zY(derived.shieldBackZMm));
    ctx.stroke();
  }

  // 2. 2-Piece Ultra-Thin Stainless Steel Clamshell Backshell (12 Top + 12 Bottom Bent Tabs & Long Internal Seam Flanges)
  const zBackOff = gap * 0.45;
  const clamshellSplitPx = viewMode === 'exploded' ? Math.max(10, Math.min(20, rPx * 0.14)) : 0;
  const wallPx = Math.max(2.0, 3.2 * scale);

  // Draw Left Clamshell Half (-X) and Right Clamshell Half (+X)
  for (const side of [-1, 1]) {
    const sxOff = side * clamshellSplitPx;
    const xBotOut = cx + sxOff + side * rPx;
    const xTopOut = cx + sxOff + side * aftPx;
    const xSeam = cx + sxOff;
    const yBot = zY(derived.shieldBackZMm + zBackOff);
    const yTop = zY(derived.coverSeamZMm + zBackOff);

    ctx.fillStyle =
      viewMode === 'assembled'
        ? side === -1
          ? 'rgba(203, 213, 225, 0.62)'
          : 'rgba(186, 198, 210, 0.54)'
        : 'rgba(203, 213, 225, 0.10)';
    ctx.beginPath();
    ctx.moveTo(xSeam, yBot);
    ctx.lineTo(xBotOut, yBot);
    ctx.lineTo(xTopOut, yTop);
    ctx.lineTo(xSeam, yTop);
    ctx.closePath();
    ctx.fill();

    // Brushed ultra-thin stainless steel outer skin profile
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.65;
    ctx.beginPath();
    ctx.moveTo(xBotOut, yBot);
    ctx.lineTo(xTopOut, yTop);
    ctx.stroke();

    // Inner surface of thin stainless steel clamshell + 12 VERTICAL VIRTUAL STRINGERS (inward U-shaped metal bends every 30°)
    if (viewMode !== 'assembled') {
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(xBotOut - side * wallPx, yBot);
      ctx.lineTo(xTopOut - side * wallPx, yTop);
      ctx.stroke();

      // Paired U-shaped vertical virtual stringer bends every 30° running meridionally inside smooth stainless skin
      for (const fRib of [0.26, 0.54, 0.80]) {
        const rxB = xSeam + side * (rPx - wallPx - 3) * fRib;
        const rxT = xSeam + side * (aftPx - wallPx - 3) * fRib;
        ctx.strokeStyle = 'rgba(203, 213, 225, 0.62)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(rxB - 1.3, yBot - 3);
        ctx.lineTo(rxT - 1.3, yTop + 3);
        ctx.moveTo(rxB + 1.3, yBot - 3);
        ctx.lineTo(rxT + 1.3, yTop + 3);
        ctx.stroke();
      }
    } else {
      // Smooth exterior with faint meridional highlight lines for the 30° inward U-shaped virtual stringer bends
      ctx.strokeStyle = 'rgba(241, 245, 249, 0.24)';
      ctx.lineWidth = 0.85;
      for (const fRib of [0.26, 0.54, 0.80]) {
        const rxB = xSeam + side * rPx * fRib;
        const rxT = xSeam + side * aftPx * fRib;
        ctx.beginPath();
        ctx.moveTo(rxB, yBot - 2);
        ctx.lineTo(rxT, yTop + 2);
        ctx.stroke();
      }
    }

    // Long INWARD-TURNED vertical internal mating flange along the 0°/180° clamshell split seam with internal screws!
    const flangeW = Math.max(4.5, 9 * scale);
    ctx.fillStyle = viewMode === 'assembled' ? 'rgba(148, 163, 184, 0.35)' : 'rgba(226, 232, 240, 0.30)';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.9;
    const flX0 = side === -1 ? xSeam - flangeW : xSeam;
    if (viewMode !== 'assembled') {
      ctx.fillRect(flX0, yTop + 3, flangeW, Math.max(8, yBot - yTop - 6));
      ctx.strokeRect(flX0, yTop + 3, flangeW, Math.max(8, yBot - yTop - 6));
    } else {
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.62)';
      ctx.lineWidth = 0.9;
      ctx.setLineDash([4, 2]);
      ctx.beginPath();
      ctx.moveTo(xSeam, yTop);
      ctx.lineTo(xSeam, yBot);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Row of 8 internal M3 seam screws & holes along the inward vertical clamshell flange
    const nSeamScrews = derived.clamshellSeamScrewsPerSide;
    for (let s = 0; s < nSeamScrews; s++) {
      const sy = yTop + 7 + ((yBot - yTop - 14) * (s + 0.5)) / nSeamScrews;
      const sxHole = side === -1 ? xSeam - flangeW * 0.5 : xSeam + flangeW * 0.5;
      if (viewMode !== 'assembled') {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(sxHole, sy, 1.45, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Top Inward Bent Tabs + Bottom Tabs Bent 90° PERPENDICULAR to Conical Aeroshell Wall -> Slanted 3D-CF Deck Bosses!
    const tabLenPx = Math.max(9, 18 * scale);
    const tabThickPx = Math.max(2.0, 2.6 * scale);
    if (viewMode !== 'assembled') {
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 0.85;
      const topTabX = side === -1 ? xTopOut + wallPx : xTopOut - wallPx - tabLenPx;
      ctx.fillRect(topTabX, yTop, tabLenPx, tabThickPx);
      ctx.strokeRect(topTabX, yTop, tabLenPx, tabThickPx);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(xTopOut - side * (wallPx + tabLenPx * 0.65) - 1.1, yTop - 3.5, 2.2, 7.5);

      // Compute exact unit tangent along cone wall (tx, ty pointing up-inward) & 90° inward perpendicular (nx, ny)
      const dxW = xTopOut - xBotOut;
      const dyW = yTop - yBot;
      const lenW = Math.hypot(dxW, dyW) || 1;
      const tx = dxW / lenW;
      const ty = dyW / lenW;
      const nx = side * ty; // Points strictly inward 90° perpendicular to the cone wall
      const ny = -side * tx; // Tilts downward-inward matching perpendicular angle!

      const bx0 = xBotOut - side * wallPx;
      const by0 = yBot - 1.5;
      const bossThick = Math.max(5.5, 9 * scale);

      // 1. Integrated Slanted 3D-CF Threaded Mounting Boss on avionics deck matching exact perpendicular tab angle
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(bx0, by0);
      ctx.lineTo(bx0 + nx * (tabLenPx + 3), by0 + ny * (tabLenPx + 3));
      ctx.lineTo(bx0 + nx * (tabLenPx + 3) - tx * bossThick, by0 + ny * (tabLenPx + 3) - ty * bossThick);
      ctx.lineTo(bx0 - tx * bossThick, by0 - ty * bossThick);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 2. Bottom Stainless Clamshell Tab bent 90° PERPENDICULAR inward to conical wall, seated flush on slanted CF boss!
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(bx0, by0);
      ctx.lineTo(bx0 + nx * tabLenPx, by0 + ny * tabLenPx);
      ctx.lineTo(bx0 + nx * tabLenPx + tx * tabThickPx, by0 + ny * tabLenPx + ty * tabThickPx);
      ctx.lineTo(bx0 + tx * tabThickPx, by0 + ty * tabThickPx);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 3. M3 Screw driven straight along cone-parallel normal (tx, ty) through perpendicular tab into slanted CF boss!
      const scX = bx0 + nx * (tabLenPx * 0.62);
      const scY = by0 + ny * (tabLenPx * 0.62);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(scX + tx * 4.5, scY + ty * 4.5);
      ctx.lineTo(scX - tx * (bossThick * 0.85), scY - ty * (bossThick * 0.85));
      ctx.stroke();

      // 4. Straight Screwdriver Reach-In Line through the Top Carrier-Ejection Hole (section view, right side)
      if (viewMode === 'section' && side === 1) {
        const reachLen = Math.hypot(xTopOut - xBotOut, yTop - yBot) * 1.12;
        const endX = scX + tx * reachLen;
        const endY = scY + ty * reachLen;
        ctx.save();
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.78)';
        ctx.lineWidth = 1.1;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(scX + tx * 5, scY + ty * 5);
        ctx.lineTo(endX, endY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#67e8f9';
        ctx.font = '700 6.2px "IBM Plex Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText('DRIVER ACCESS (CARRIER HOLE)', endX + 4, endY + 4);
        ctx.restore();
      }
    }
  }

  // Dedicated 3D-Printed Carbon-Fiber Top Cover Mating Ring (100% FLUSH OML, inward continuous flange & 24 screw holes)
  const zRingOff = gap * 1.48;
  const ringInPx = derived.matingRingInnerRadiusMm * scale;
  const ringOutPx = derived.matingRingOuterRadiusMm * scale;
  const ringHPx = Math.max(4.5, derived.matingRingHeightMm * scale);
  const yRingBot = zY(derived.coverSeamZMm - 3 + zRingOff);
  const yRingTop = yRingBot - ringHPx;
  for (const side of [-1, 1]) {
    const rxIn = cx + side * ringInPx;
    const rxOut = cx + side * ringOutPx;
    const x0 = Math.min(rxIn, rxOut);
    const rw = Math.abs(rxOut - rxIn);
    // Flush-OML continuous inward flange (strictly <= aftPx)
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 1.15;
    ctx.fillRect(x0, yRingTop, rw, ringHPx);
    ctx.strokeRect(x0, yRingTop, rw, ringHPx);
    // Screw holes strictly INSIDE flush OML: inner (12x inward clamshell tabs) & outer (12x flush mortar flange)
    ctx.fillStyle = '#facc15';
    const xInnerScrew = cx + side * (aftPx - 16 * scale);
    const xOuterScrew = cx + side * (aftPx - 6 * scale);
    ctx.fillRect(xInnerScrew - 1.0, yRingTop - 1, 2.0, ringHPx + 2);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(xOuterScrew - 1.0, yRingTop - 1, 2.0, ringHPx + 2);
  }
  // Open central hole label in exploded view
  if (viewMode === 'exploded') {
    ctx.fillStyle = '#34d399';
    ctx.font = '700 6.5px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`3D-CF MATING RING (FLUSH OML · OPEN Ø${(derived.matingRingInnerRadiusMm * 2).toFixed(0)} · 24 HOLES)`, cx, yRingTop - 4);
  }

  if (viewMode !== 'assembled') {
    // Structural Adhesive Glue Bondline (RTV-560 / EA-9394) bonding 1-pc 3D-CF honeycomb deck directly to 70° heat shield
    const deckOuterGluePx = derived.radiusMm * 0.94 * scale;
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2.0;
    ctx.setLineDash([4, 2]);
    ctx.beginPath();
    ctx.moveTo(cx - deckOuterGluePx, zY(derived.tpsAxialThicknessMm + 2.8 + derived.radiusMm * 0.94 * coneSlope + zBackOff));
    ctx.lineTo(cx, zY(derived.tpsAxialThicknessMm + 2.8 + zBackOff));
    ctx.lineTo(cx + deckOuterGluePx, zY(derived.tpsAxialThicknessMm + 2.8 + derived.radiusMm * 0.94 * coneSlope + zBackOff));
    ctx.stroke();
    ctx.setLineDash([]);
    if (viewMode === 'section') {
      ctx.fillStyle = '#f59e0b';
      ctx.font = '700 6.2px "IBM Plex Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText('GLUE BOND', cx - deckOuterGluePx * 0.36, zY(derived.tpsAxialThicknessMm + 16));
    }

    // MONOLITHIC 1-PIECE 3D-PRINTED CARBON-FIBER FILAMENT SPACE-FRAME AVIONICS & HEAT-SHIELD DECK (ZERO METAL)
    // - Conical honeycombed underside interfacing flush with the 70° inner heat shield
    // - Open triangulated 3D space-frame truss for maximum strength & low mass
    // - Central recessed circular cutout depression with flat carrier base mounting floor (20 mm <= 35 mm to TPS)
    // - Raised flat outer annular mounting surfaces for bare FR-4 aeroshell avionics PWBs & 3D-CF latches
    const deckOuterRMm = derived.radiusMm * 0.94;
    const deckOuterPx = deckOuterRMm * scale;
    const pocketRMm = derived.carrierPocketRadiusMm;
    const pocketPx = pocketRMm * scale;
    const hcThickMm = 12.0; // Conical honeycomb interface band thickness
    const zConeInner = (rMm: number) => derived.tpsAxialThicknessMm + 3 + rMm * coneSlope + zBackOff;
    const zConeHcTop = (rMm: number) => zConeInner(rMm) + hcThickMm;
    const floorTopZ = derived.carrierZMm + zBackOff;
    const floorBotZ = floorTopZ - 6;
    const shelfTopZ = derived.deckZMm + zBackOff;
    const shelfBotZ = shelfTopZ - 5;

    // (A) Conical Honeycombed Heat-Shield Interface Sub-Shell hugging 70° inner TPS
    ctx.fillStyle = 'rgba(30, 41, 59, 0.92)';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(cx - deckOuterPx, zY(zConeInner(deckOuterRMm)));
    ctx.lineTo(cx, zY(zConeInner(0)));
    ctx.lineTo(cx + deckOuterPx, zY(zConeInner(deckOuterRMm)));
    ctx.lineTo(cx + deckOuterPx, zY(zConeHcTop(deckOuterRMm)));
    ctx.lineTo(cx, zY(zConeHcTop(0)));
    ctx.lineTo(cx - deckOuterPx, zY(zConeHcTop(deckOuterRMm)));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Draw visible hexagonal honeycomb core cells along the conical heat-shield interface
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.72)';
    ctx.fillStyle = '#08101c';
    ctx.lineWidth = 0.7;
    const hcStepMm = Math.max(24, deckOuterRMm / 11);
    for (const side of [-1, 1]) {
      for (let r = hcStepMm * 0.6; r < deckOuterRMm - 10; r += hcStepMm) {
        const hx = cx + side * r * scale;
        const hy = zY(zConeInner(r) + hcThickMm * 0.52);
        const hRx = Math.max(2.6, hcStepMm * 0.34 * scale);
        const hRy = Math.max(1.8, hcThickMm * 0.36 * scale);
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3;
          const vx = hx + Math.cos(a) * hRx;
          const vy = hy + Math.sin(a) * hRy;
          if (k === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // (B) Triangulated Open 3D Space-Frame Truss Struts (under recessed carrier floor & outer avionics shelf)
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = Math.max(1.4, 2.2 * Math.min(1, scale * 2.2));
    ctx.lineCap = 'round';
    ctx.beginPath();
    // Under recessed central carrier floor: triangulated Warren struts from conical honeycomb to flat floor
    const innerNodes = [0, pocketRMm * 0.34, pocketRMm * 0.68, pocketRMm];
    for (const side of [-1, 1]) {
      for (let idx = 0; idx < innerNodes.length - 1; idx++) {
        const r0 = innerNodes[idx];
        const r1 = innerNodes[idx + 1];
        const rMid = (r0 + r1) * 0.5;
        const z0Bot = zConeHcTop(r0);
        const z1Bot = zConeHcTop(r1);
        if (floorBotZ - z0Bot > 2) {
          ctx.moveTo(cx + side * r0 * scale, zY(z0Bot));
          ctx.lineTo(cx + side * rMid * scale, zY(floorBotZ));
        }
        if (floorBotZ - z1Bot > 2) {
          ctx.moveTo(cx + side * rMid * scale, zY(floorBotZ));
          ctx.lineTo(cx + side * r1 * scale, zY(z1Bot));
        }
        // Vertical nodal rib
        if (floorBotZ - z0Bot > 3 && idx > 0) {
          ctx.moveTo(cx + side * r0 * scale, zY(z0Bot));
          ctx.lineTo(cx + side * r0 * scale, zY(floorBotZ));
        }
      }
      // Under raised outer annular avionics shelf: open space-frame truss diagonals
      const outerNodes = [pocketRMm + 4, (pocketRMm + deckOuterRMm) * 0.5, deckOuterRMm - 4];
      for (let idx = 0; idx < outerNodes.length - 1; idx++) {
        const r0 = outerNodes[idx];
        const r1 = outerNodes[idx + 1];
        const z0Bot = zConeHcTop(r0);
        const z1Bot = zConeHcTop(r1);
        ctx.moveTo(cx + side * r0 * scale, zY(z0Bot));
        ctx.lineTo(cx + side * r1 * scale, zY(shelfBotZ));
        ctx.moveTo(cx + side * r0 * scale, zY(shelfBotZ));
        ctx.lineTo(cx + side * r1 * scale, zY(z1Bot));
      }
      // Outer rim closure strut
      ctx.moveTo(cx + side * (deckOuterRMm - 4) * scale, zY(zConeHcTop(deckOuterRMm - 4)));
      ctx.lineTo(cx + side * (deckOuterRMm - 4) * scale, zY(shelfBotZ));
    }
    ctx.stroke();

    // (C) Central Recessed Cutout Depression: Flat Carrier Base Mounting Floor + Stepped Depression Side Walls
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.15;
    // Flat circular carrier mounting floor at z = carrierZMm
    ctx.fillRect(cx - pocketPx - 3, zY(floorTopZ), (pocketPx + 3) * 2, Math.max(2.5, (floorTopZ - floorBotZ) * scale));
    ctx.strokeRect(cx - pocketPx - 3, zY(floorTopZ), (pocketPx + 3) * 2, Math.max(2.5, (floorTopZ - floorBotZ) * scale));
    // Left & right stepped depression vertical truss walls + raised flat outer annular avionics mounting shelves
    for (const side of [-1, 1]) {
      const wallX = side === -1 ? cx - pocketPx - 4 : cx + pocketPx;
      const wallTopY = zY(shelfTopZ);
      const wallBotY = zY(floorBotZ);
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.05;
      ctx.fillRect(wallX, wallTopY, 4, Math.max(3, wallBotY - wallTopY));
      ctx.strokeRect(wallX, wallTopY, 4, Math.max(3, wallBotY - wallTopY));
      // Raised flat outer annular mounting shelf (flat mounting surface for aeroshell avionics)
      const shX0 = side === -1 ? cx - deckOuterPx : cx + pocketPx + 2;
      const shW = Math.max(8, deckOuterPx - pocketPx - 2);
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.1;
      ctx.fillRect(shX0, zY(shelfTopZ), shW, Math.max(2.5, (shelfTopZ - shelfBotZ) * scale));
      ctx.strokeRect(shX0, zY(shelfTopZ), shW, Math.max(2.5, (shelfTopZ - shelfBotZ) * scale));
    }

    // (D) Bare FR-4 Aeroshell Interior Avionics PWBs mounted on the FLAT outer annular mounting pads (clear of carrier depression!)
    const shelfPadW = Math.max(14, Math.min(34, (deckOuterPx - pocketPx - 8) * 0.82));
    const shelfMidOff = (pocketPx + deckOuterPx) * 0.5;
    drawBarePwbEdge(cx - shelfMidOff - shelfPadW / 2, zY(shelfTopZ) - 7.5, shelfPadW, 4.8, '', '#38bdf8', true);
    drawBarePwbEdge(cx + shelfMidOff - shelfPadW / 2, zY(shelfTopZ) - 7.5, shelfPadW, 4.8, '', '#34d399', true);

    // 3D-Printed CF-PEEK Carrier Hold-Down Latch Brackets at depression rim (zero metal)
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 0.9;
    for (const s of [-1, 1]) {
      const lx = cx + s * (pocketPx + 2);
      ctx.fillRect(lx - 3, zY(shelfTopZ) - 9, 6, 9);
      ctx.strokeRect(lx - 3, zY(shelfTopZ) - 9, 6, 9);
    }

    // Explicit low-CG clearance callout right at the carrier perimeter (<= 35 mm to heat shield)
    if (viewMode === 'section') {
      const gapCallX = cx + scad.carrierRadiusMm * scale + 2;
      const yGapTop = zY(derived.carrierZMm);
      const yGapBot = zY(derived.tpsInnerAtCarrierEdgeZMm);
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(gapCallX, yGapTop);
      ctx.lineTo(gapCallX, yGapBot);
      ctx.moveTo(gapCallX - 3, yGapTop);
      ctx.lineTo(gapCallX + 3, yGapTop);
      ctx.moveTo(gapCallX - 3, yGapBot);
      ctx.lineTo(gapCallX + 3, yGapBot);
      ctx.stroke();
      ctx.fillStyle = '#34d399';
      ctx.font = '700 6.8px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(
        `${derived.carrierHeatShieldGapMm.toFixed(0)}mm GAP (≤35)`,
        gapCallX + 5,
        (yGapTop + yGapBot) * 0.5 + 2
      );
    }

    const zCarOff = gap * 1.1;
    const carR = scad.carrierRadiusMm * scale;
    const carH = (scad.pocketDepthMm + scad.carrierRoofMm) * scale;
    const carPath = () => ctx.rect(cx - carR, zY(derived.carrierTopZMm + zCarOff), carR * 2, carH);
    ctx.fillStyle = 'rgba(212, 177, 131, 0.22)';
    ctx.beginPath();
    carPath();
    ctx.fill();
    fillHatch(carPath, 45, 7, 'rgba(212, 177, 131, 0.20)', true);
    ctx.strokeStyle = '#d4b183';
    ctx.strokeRect(cx - carR, zY(derived.carrierTopZMm + zCarOff), carR * 2, carH);

    const ctrW = scad.centerChamberRadiusMm * 2 * scale;
    ctx.fillStyle = '#08101c';
    ctx.strokeStyle = '#64748b';
    ctx.fillRect(cx - ctrW / 2, zY(derived.carrierZMm + scad.pocketDepthMm + zCarOff), ctrW, scad.pocketDepthMm * scale);
    ctx.strokeRect(cx - ctrW / 2, zY(derived.carrierZMm + scad.pocketDepthMm + zCarOff), ctrW, scad.pocketDepthMm * scale);

    // Bare FR-4 PWB electronics stack on 3D-CF cutout rails inside carrier central bay
    const cPwbW = ctrW * 0.82;
    drawBarePwbEdge(cx - cPwbW / 2, zY(derived.carrierZMm + scad.pocketDepthMm * 0.58 + zCarOff), cPwbW, 5.5, '', '#34d399', true);
    drawBarePwbEdge(cx - cPwbW / 2, zY(derived.carrierZMm + scad.pocketDepthMm * 0.34 + zCarOff), cPwbW, 5.5, '', '#38bdf8', true);
    drawBarePwbEdge(cx - cPwbW / 2, zY(derived.carrierZMm + scad.pocketDepthMm * 0.14 + zCarOff), cPwbW, 5.5, '', '#f59e0b', true);

    const pOff = scad.pocketPitchRadiusMm * scale;
    const pW = scad.pocketDiameterMm * scale;
    const pH = scad.pocketDepthMm * scale;
    const prbUpW = scad.probeUpperDiameterMm * scale;
    const prbLowW = scad.probeLowerDiameterMm * scale;
    for (const s of [-1, 1]) {
      const pcx = cx + s * pOff;
      ctx.fillStyle = '#08101c';
      ctx.strokeStyle = '#fb923c';
      ctx.fillRect(pcx - pW / 2, zY(derived.carrierZMm + scad.pocketDepthMm + zCarOff), pW, pH);
      ctx.strokeRect(pcx - pW / 2, zY(derived.carrierZMm + scad.pocketDepthMm + zCarOff), pW, pH);

      const pNoseH = scad.probeNoseLengthMm;
      const pLowH = scad.probeLowerLengthMm - scad.probeNoseLengthMm;
      const pUpH = scad.probeUpperLengthMm;
      const pz0 = derived.carrierZMm + Math.max(4, scad.pocketDepthMm - derived.probeTotalLengthMm - 10) + zCarOff;

      ctx.fillStyle = 'rgba(92, 159, 137, 0.42)';
      ctx.strokeStyle = '#5c9f89';
      ctx.beginPath();
      ctx.moveTo(pcx - 10 * scale, zY(pz0));
      ctx.lineTo(pcx - prbLowW / 2, zY(pz0 + pNoseH));
      ctx.lineTo(pcx + prbLowW / 2, zY(pz0 + pNoseH));
      ctx.lineTo(pcx + 10 * scale, zY(pz0));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(pcx - prbLowW / 2, zY(pz0 + pNoseH + pLowH), prbLowW, pLowH * scale);
      ctx.strokeRect(pcx - prbLowW / 2, zY(pz0 + pNoseH + pLowH), prbLowW, pLowH * scale);
      ctx.fillRect(pcx - prbUpW / 2, zY(pz0 + pNoseH + pLowH + pUpH), prbUpW, pUpH * scale);
      ctx.strokeRect(pcx - prbUpW / 2, zY(pz0 + pNoseH + pLowH + pUpH), prbUpW, pUpH * scale);
      // Bare PWB on 3D-CF standoffs inside probe upper bay
      drawBarePwbEdge(pcx - prbUpW * 0.36, zY(pz0 + pNoseH + pLowH + pUpH * 0.72), prbUpW * 0.72, 4.5, '', '#34d399', true);
    }

    // 3. Integrated-Top 3D-CF Pancake Mortar (exact Carrier OD -> ejects through 3D-CF top ring WITH carrier)
    //    + small top-side seating flange resting on top of the 3D-CF Mating Ring + 3× Female REM Latch Fittings on top!
    const mortarR = carR; // Exact Carrier OD
    const mortarFlangeR = (derived.mortarFlangeOuterDiameterMm / 2) * scale;
    const mortarH = derived.mortarHeightMm * scale;
    const mortarTopY = zY(derived.carrierTopZMm + derived.mortarHeightMm + zCarOff);
    const mortarBotY = mortarTopY + mortarH;
    // Matte charcoal 3D-printed CF-PEEK Carrier-OD barrel
    ctx.fillStyle = 'rgba(30, 41, 59, 0.88)';
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 1.25;
    ctx.fillRect(cx - mortarR, mortarTopY, mortarR * 2, mortarH);
    ctx.strokeRect(cx - mortarR, mortarTopY, mortarR * 2, mortarH);
    // Small top-side seating flange interfacing directly with the top face of the 3D-CF Mating Ring
    const flangeHpx = Math.max(3.5, derived.mortarIntegratedTopFlangeMm * scale);
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.1;
    ctx.fillRect(cx - mortarFlangeR, mortarTopY, mortarFlangeR * 2, flangeHpx);
    ctx.strokeRect(cx - mortarFlangeR, mortarTopY, mortarFlangeR * 2, flangeHpx);
    // Fastener pins where small top-side mortar flange seats onto the top of the 3D-CF Mating Ring
    const ringOverlapX = (derived.matingRingInnerRadiusMm + (derived.mortarFlangeOuterDiameterMm / 2 - derived.matingRingInnerRadiusMm) * 0.55) * scale;
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(cx - ringOverlapX - 1.1, mortarTopY, 2.2, flangeHpx + 3);
    ctx.fillRect(cx + ringOverlapX - 1.1, mortarTopY, 2.2, flangeHpx + 3);
    // Perforated CF sabot plate + pyro breech at mortar floor
    ctx.fillStyle = '#475569';
    ctx.fillRect(cx - mortarR + 2.5, mortarBotY - 3.8, (mortarR - 2.5) * 2, 1.5);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(cx - 3.5, mortarBotY - 4.0, 7, 3.4);
    // Flat-packed bright orange DGB canopy pleats inside Carrier-OD pancake mortar
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.78)';
    ctx.lineWidth = 0.85;
    const pleatCount = 12;
    for (let p = 1; p < pleatCount; p++) {
      const px = cx - mortarR + 3 + ((mortarR * 2 - 6) * p) / pleatCount;
      ctx.beginPath();
      ctx.moveTo(px, mortarTopY + flangeHpx + 0.8);
      ctx.lineTo(px, mortarBotY - 4.0);
      ctx.stroke();
    }
    // 3× Female Latch Fittings on top of Integrated-Top Pancake Mortar (mating to REM 3× Male Release Mechanisms)
    const latchOffPx = (derived.remLatchBoltCircleMm / 2) * scale;
    for (const s of [-1, 0, 1]) {
      const lx = cx + s * latchOffPx;
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.0;
      ctx.fillRect(lx - 3.5, mortarTopY - 4.5, 7, 4.5);
      ctx.strokeRect(lx - 3.5, mortarTopY - 4.5, 7, 4.5);
    }
  } else {
    // Assembled view: Integrated-Top Pancake Mortar small top-side flange & 3× female latch receptacles flush atop 3D-CF Mating Ring
    const mortarFlangeR = (derived.mortarFlangeOuterDiameterMm / 2) * scale;
    const flangeHpx = Math.max(4, derived.mortarIntegratedTopFlangeMm * scale);
    const mortarTopY = zY(derived.capsuleHeightMm);
    ctx.fillStyle = 'rgba(30, 41, 59, 0.85)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.15;
    ctx.fillRect(cx - mortarFlangeR, mortarTopY, mortarFlangeR * 2, flangeHpx);
    ctx.strokeRect(cx - mortarFlangeR, mortarTopY, mortarFlangeR * 2, flangeHpx);
    const latchOffPx = (derived.remLatchBoltCircleMm / 2) * scale;
    for (const s of [-1, 0, 1]) {
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#facc15';
      ctx.fillRect(cx + s * latchOffPx - 3.2, mortarTopY - 4, 6.4, 4);
      ctx.strokeRect(cx + s * latchOffPx - 3.2, mortarTopY - 4, 6.4, 4);
    }
  }

  // 4. Expendable Reentry Module — 3 SQUARE X-BRACED SPACE FRAMES (open truss, visible internal motor, COPVs & bare PWB)
  const zModOff = gap * 2.25;
  const modR = (scad.reentryModuleDiameterMm / 2) * scale;
  const modBottomZ = derived.capsuleHeightMm + zModOff;
  const stackTopZ = modBottomZ + scad.reentryModuleHeightMm + 28;
  const modTopY = zY(modBottomZ + scad.reentryModuleHeightMm);
  const modBotY = zY(modBottomZ);

  // 3× Male Release Mechanisms on bottom of REM (engaging Mortar 3× Female Latch Fittings)
  const remLatchPx = (derived.remLatchBoltCircleMm / 2) * scale;
  for (const s of [-1, 0, 1]) {
    const rx = cx + s * remLatchPx;
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 0.9;
    ctx.fillRect(rx - 3.5, modBotY - 5, 7, 5);
    ctx.strokeRect(rx - 3.5, modBotY - 5, 7, 5);
    // Downward-protruding male latch pin
    ctx.fillStyle = '#fde047';
    ctx.fillRect(rx - 1.4, modBotY, 2.8, 5);
  }

  // Internal Dual N2 COPV + Motor + Bare PWB visible through the open space frame!
  const tankD = derived.n2TankOuterDiameterMm * scale;
  const tankL = derived.n2TankLengthMm * scale;
  const tankOffX = modR * 0.58;
  const tankMidY = zY(modBottomZ + scad.reentryModuleHeightMm * 0.52);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(cx - tankOffX, tankMidY - tankL / 2 - 3);
  ctx.lineTo(cx + tankOffX, tankMidY - tankL / 2 - 3);
  ctx.stroke();
  for (const side of [-1, 1]) {
    drawCapsulePath(cx + side * tankOffX - tankD / 2, tankMidY - tankL / 2, tankD, tankL);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.36)';
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.stroke();
  }
  const motorR = modR * 0.30;
  ctx.fillStyle = 'rgba(220, 38, 38, 0.24)';
  ctx.strokeStyle = '#f87171';
  ctx.fillRect(cx - motorR, zY(modBottomZ + scad.reentryModuleHeightMm * 0.85), motorR * 2, scad.reentryModuleHeightMm * 0.62 * scale);
  ctx.strokeRect(cx - motorR, zY(modBottomZ + scad.reentryModuleHeightMm * 0.85), motorR * 2, scad.reentryModuleHeightMm * 0.62 * scale);
  // Bare FR-4 PWB flight controller mounted inside lower REM bay
  drawBarePwbEdge(cx - modR * 0.56, modBotY - 12, modR * 1.12, 5.5, '', '#34d399', true);

  // Draw the 3 Square X-Braced Space Frames on top so open truss geometry dominates!
  drawRemSideSpaceFrames(cx, modTopY, modR * 2, modBotY - modTopY - 3, 2.2);

  // 8× Cold-Gas RCS Nozzles: 6× @ 120° (3× +30° UP cyan, 3× -30° DN amber) + 2× Roll (CW/CCW emerald)
  const capRcsY = zY(modBottomZ + scad.reentryModuleHeightMm * 0.53);
  for (const side of [-1, 1]) {
    const rx0 = cx + side * modR;
    ctx.save();
    ctx.translate(rx0, capRcsY - 3.5);
    ctx.rotate(side === 1 ? -Math.PI / 6 : Math.PI / 6);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(0, -1.8);
    ctx.lineTo(side * 9, -4);
    ctx.lineTo(side * 9, 4);
    ctx.lineTo(0, 1.8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(rx0, capRcsY + 3.5);
    ctx.rotate(side === 1 ? Math.PI / 6 : -Math.PI / 6);
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(0, -1.8);
    ctx.lineTo(side * 9, -4);
    ctx.lineTo(side * 9, 4);
    ctx.lineTo(0, 1.8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#10b981';
  ctx.fillRect(cx - 3.5, capRcsY - 2, 7, 4);
  ctx.beginPath();
  ctx.moveTo(cx - 3.5, capRcsY - 1.2);
  ctx.lineTo(cx - 10, capRcsY - 3);
  ctx.lineTo(cx - 10, capRcsY + 3);
  ctx.lineTo(cx - 3.5, capRcsY + 1.2);
  ctx.closePath();
  ctx.fill();

  // De-orbit motor nozzle bell
  ctx.fillStyle = 'rgba(248, 113, 113, 0.38)';
  ctx.strokeStyle = '#f87171';
  ctx.beginPath();
  ctx.moveTo(cx - modR * 0.16, zY(modBottomZ + scad.reentryModuleHeightMm * 0.85));
  ctx.lineTo(cx - modR * 0.28, zY(stackTopZ));
  ctx.lineTo(cx + modR * 0.28, zY(stackTopZ));
  ctx.lineTo(cx + modR * 0.16, zY(modBottomZ + scad.reentryModuleHeightMm * 0.85));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (viewMode !== 'exploded') {
    const cgZMm = ed.cgD * derived.diameterMm;
    const npZMm = sim.cgStability.limitingNeutralD * derived.diameterMm;
    drawCgSymbol(cx, zY(cgZMm), 4.5, `CG ${ed.cgD.toFixed(3)}D`, 'right');
    drawNpSymbol(cx, zY(npZMm), 4, `NP ${sim.cgStability.limitingNeutralD.toFixed(3)}D`, 'left');
  }

  // View 1 Dimensions
  drawDimArrow(cx - rPx, baseY + 18, cx + rPx, baseY + 18, `Ø${derived.diameterMm.toFixed(0)} mm (70° Sphere-Cone)`, '#ea580c', 10);
  drawDimArrow(cx - rPx - 16, zY(0), cx - rPx - 16, zY(derived.capsuleHeightMm), `Cap ${derived.capsuleHeightMm.toFixed(0)}`, '#cbd5e1', 7);
  drawDimArrow(cx - rPx - 16, zY(modBottomZ), cx - rPx - 16, zY(stackTopZ), `RM ${(scad.reentryModuleHeightMm + 28).toFixed(0)}`, '#38bdf8', 7);
  drawDimArrow(cx - rPx - 40, zY(0), cx - rPx - 40, zY(stackTopZ), `Stack ${liveMetrics.totalStackHeightMm.toFixed(0)}`, '#facc15', 7);

  // -------------------------------------------------------------------------
  // VIEW 2 · TOP-DOWN PLAN (EQUILATERAL TRIANGULAR REM + 120° RCS + CAPSULE OD)
  // -------------------------------------------------------------------------
  const tCx = midX + midW * 0.5;
  const tCy = pTop + 22 + (topH - 36) * 0.5;
  const tScale = Math.min((midW - 42) / (derived.diameterMm * 1.08), (topH - 54) / (derived.diameterMm * 1.08));
  const tCapR = derived.radiusMm * tScale;
  const tAftR = derived.aftRadiusMm * tScale;
  const tModR = (scad.reentryModuleDiameterMm / 2) * tScale;

  // 70° Heat-Shield OD circle
  ctx.fillStyle = 'rgba(185, 99, 59, 0.14)';
  ctx.strokeStyle = '#ea580c';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(tCx, tCy, tCapR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 2-Piece Thin Stainless Steel Clamshell (2× exact 180° halves, raw unbent bottom edge, paired 90° inward vertical mating flanges along 0°–180°)
  const tRingInR = derived.matingRingInnerRadiusMm * tScale;
  const tRingOutR = derived.matingRingOuterRadiusMm * tScale;
  // Paired 90° inward vertical mating flanges on BOTH sides of the 0°–180° split seam
  ctx.fillStyle = 'rgba(250, 204, 21, 0.24)';
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 0.8;
  const tFlangeLen = Math.max(4, tCapR - tRingOutR - 2);
  for (const sSide of [-1, 1]) {
    const fxStart = sSide > 0 ? tCx + tRingOutR + 1 : tCx - tCapR + 1;
    // Upper 180° half inward flange (above seam) & lower 180° half inward flange (below seam)
    ctx.fillRect(fxStart, tCy - 2.6, tFlangeLen, 2.2);
    ctx.strokeRect(fxStart, tCy - 2.6, tFlangeLen, 2.2);
    ctx.fillRect(fxStart, tCy + 0.4, tFlangeLen, 2.2);
    ctx.strokeRect(fxStart, tCy + 0.4, tFlangeLen, 2.2);
  }
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1.1;
  ctx.setLineDash([4, 2]);
  ctx.beginPath();
  ctx.moveTo(tCx - tCapR, tCy);
  ctx.lineTo(tCx - tRingOutR, tCy);
  ctx.moveTo(tCx + tRingOutR, tCy);
  ctx.lineTo(tCx + tCapR, tCy);
  ctx.stroke();
  ctx.setLineDash([]);
  // 12 Vertical Virtual Stringers (inward U-shaped metal bends every 30°) + 12 Perp. Bottom Tabs -> Slanted CF Bosses
  for (let k = 0; k < derived.clamshellTabCount; k++) {
    const a = ((15 + k * 30) * Math.PI) / 180;
    const da = 0.025;
    // Paired U-shaped virtual stringer crease lines every 30° from tCapR to tRingOutR
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.42)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(tCx + Math.cos(a - da) * (tCapR - 2), tCy + Math.sin(a - da) * (tCapR - 2));
    ctx.lineTo(tCx + Math.cos(a - da) * (tRingOutR + 1), tCy + Math.sin(a - da) * (tRingOutR + 1));
    ctx.moveTo(tCx + Math.cos(a + da) * (tCapR - 2), tCy + Math.sin(a + da) * (tCapR - 2));
    ctx.lineTo(tCx + Math.cos(a + da) * (tRingOutR + 1), tCy + Math.sin(a + da) * (tRingOutR + 1));
    ctx.stroke();
    // Slanted integrated M3 boss screw hole (every 30°, accessible via carrier hole)
    const tx = tCx + Math.cos(a) * (tCapR - 5);
    const ty = tCy + Math.sin(a) * (tCapR - 5);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(tx, ty, 1.45, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3D-Printed Carbon-Fiber Top Cover Mating Ring (100% FLUSH OML + inward continuous flange + open bore + 24 screw holes)
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 1.35;
  ctx.beginPath();
  ctx.arc(tCx, tCy, tRingOutR, 0, Math.PI * 2);
  ctx.arc(tCx, tCy, tRingInR, 0, Math.PI * 2, true);
  ctx.fill('evenodd');
  ctx.beginPath();
  ctx.arc(tCx, tCy, tRingOutR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(tCx, tCy, tRingInR, 0, Math.PI * 2);
  ctx.stroke();
  // 12 inner M3 screw holes (inward top clamshell tabs) + 12 top-side mortar flange M3 screw holes + 3× Female REM Latches
  const tMortarFlangeR = (derived.mortarFlangeOuterDiameterMm / 2) * tScale;
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
  ctx.lineWidth = 1.0;
  ctx.setLineDash([3, 2]);
  ctx.beginPath();
  ctx.arc(tCx, tCy, tMortarFlangeR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  for (let k = 0; k < derived.clamshellTabCount; k++) {
    const aTab = ((15 + k * 30) * Math.PI) / 180;
    const aCov = ((k * 30) * Math.PI) / 180;
    const rTabHole = tRingInR + (tRingOutR - tRingInR) * 0.34;
    const rCovHole = tRingInR + Math.max(2, (tMortarFlangeR - tRingInR) * 0.55);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(tCx + Math.cos(aTab) * rTabHole, tCy + Math.sin(aTab) * rTabHole, 1.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(tCx + Math.cos(aCov) * rCovHole, tCy + Math.sin(aCov) * rCovHole, 1.35, 0, Math.PI * 2);
    ctx.fill();
  }
  // 3× Female REM Latch Fittings on top of Integrated-Top Pancake Mortar @ 0°, 120°, 240°
  const tFemLatchR = (derived.remLatchBoltCircleMm / 2) * tScale;
  for (let k = 0; k < 3; k++) {
    const a = (k * 2 * Math.PI) / 3;
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(tCx + Math.cos(a) * tFemLatchR, tCy + Math.sin(a) * tFemLatchR, 3.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Internal 1-piece 3D-CF space-frame deck outer avionics shelf, honeycomb web & recessed carrier cutout depression
  if (viewMode !== 'assembled') {
    const tDeckR = derived.radiusMm * 0.94 * tScale;
    const tPockDepR = derived.carrierPocketRadiusMm * tScale;
    const tCarR = scad.carrierRadiusMm * tScale;
    const tPitchR = scad.pocketPitchRadiusMm * tScale;
    const tPockR = (scad.pocketDiameterMm / 2) * tScale;
    // Radial space-frame spokes between recessed carrier cutout and outer deck rim
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.34)';
    ctx.lineWidth = 0.9;
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI) / 6;
      ctx.beginPath();
      ctx.moveTo(tCx + Math.cos(a) * tPockDepR, tCy + Math.sin(a) * tPockDepR);
      ctx.lineTo(tCx + Math.cos(a) * tDeckR, tCy + Math.sin(a) * tDeckR);
      ctx.stroke();
    }
    // 3× flat outer annular avionics PWB mounting pads on the raised 3D-CF shelf (0°, 120°, 240°)
    const tPadR = (tPockDepR + tDeckR) * 0.5;
    for (let k = 0; k < 3; k++) {
      const a = (k * 2 * Math.PI) / 3 + Math.PI / 6;
      ctx.save();
      ctx.translate(tCx + Math.cos(a) * tPadR, tCy + Math.sin(a) * tPadR);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillStyle = 'rgba(52, 211, 153, 0.28)';
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 0.85;
      ctx.fillRect(-7, -3.5, 14, 7);
      ctx.strokeRect(-7, -3.5, 14, 7);
      ctx.restore();
    }
    // Recessed carrier cutout depression ring & stowed carrier/probes outline
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(tCx, tCy, tPockDepR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(212, 177, 131, 0.45)';
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(tCx, tCy, tCarR, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < m.count; i++) {
      const ang = (i * 2 * Math.PI) / m.count - Math.PI / 2;
      ctx.beginPath();
      ctx.arc(tCx + Math.cos(ang) * tPitchR, tCy + Math.sin(ang) * tPitchR, tPockR, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  // Equilateral Triangle-Shaped Reentry Module Top Space Frame
  const triV = drawRemTopTriangleFrame(tCx, tCy, tModR, 2.8);

  // Strictly 180°-Opposed N₂ COPVs (90° & 270°, x=tCx) + Tank & Engine Support Struts + Camera Mount
  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 1.1;
  for (const s of [-1, 1]) {
    const ty = tCy + s * tModR * 0.42;
    ctx.beginPath();
    ctx.moveTo(tCx, ty);
    ctx.lineTo(tCx - tModR * 0.45, ty);
    ctx.stroke();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.40)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.arc(tCx, ty, Math.max(4, (derived.n2TankOuterDiameterMm / 2) * tScale), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(248, 113, 113, 0.34)';
  ctx.strokeStyle = '#f87171';
  ctx.beginPath();
  ctx.arc(tCx, tCy, Math.max(5, tModR * 0.26), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Camera mount bracket at 180° left flat chord
  ctx.fillStyle = '#e879f9';
  ctx.fillRect(tCx - tModR * 0.56 - 4, tCy - 3.5, 5, 7);

  // 6× ±30° RCS nozzles at the 3 equilateral triangle vertices (0°, 120°, 240°)
  for (let i = 0; i < 3; i++) {
    const v = triV[i];
    ctx.save();
    ctx.translate(v.x, v.y);
    ctx.rotate(v.a);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(0, -3.2);
    ctx.lineTo(9, -5.5);
    ctx.lineTo(9, -0.6);
    ctx.lineTo(0, -0.6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(0, 0.6);
    ctx.lineTo(9, 0.6);
    ctx.lineTo(9, 5.5);
    ctx.lineTo(0, 3.2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // 1× CW + 1× CCW roll jets
  ctx.fillStyle = '#10b981';
  ctx.beginPath();
  ctx.moveTo(tCx, tCy - tModR * 0.72 - 2);
  ctx.lineTo(tCx - 9, tCy - tModR * 0.72 - 5);
  ctx.lineTo(tCx - 9, tCy - tModR * 0.72 + 1);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(tCx, tCy + tModR * 0.72 + 2);
  ctx.lineTo(tCx - 9, tCy + tModR * 0.72 - 1);
  ctx.lineTo(tCx - 9, tCy + tModR * 0.72 + 5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 7.2px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`TOP: TRIANGLE REM (120° RCS + CW/CCW) ON Ø${derived.diameterMm.toFixed(0)} CAP`, tCx, pTop + topH - 11, midW - 14);

  // -------------------------------------------------------------------------
  // VIEW 3 · 90°–270° SIDE ELEVATION (section/assembled) OR 3D ISO EXPLODED STACK
  // -------------------------------------------------------------------------
  if (viewMode === 'exploded') {
    const ix = midX + midW * 0.5;
    const iScale = Math.min((midW - 44) / (derived.diameterMm * 1.15), (botH - 54) / (derived.diameterMm * 0.96));
    const iR = derived.radiusMm * iScale;
    const iAft = derived.aftRadiusMm * iScale;
    const iCar = scad.carrierRadiusMm * iScale;
    const iMod = (scad.reentryModuleDiameterMm / 2) * iScale;
    const isoF = 0.36;

    // Central Z-axis explosion line
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.38)';
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(ix, botY + 26);
    ctx.lineTo(ix, botY + botH - 22);
    ctx.stroke();
    ctx.setLineDash([]);

    // ⑥ Heat Shield Iso Cone (bottom)
    const y6 = botY + botH - 32;
    ctx.fillStyle = 'rgba(185, 99, 59, 0.45)';
    ctx.strokeStyle = '#ea580c';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(ix - iR, y6 - 7);
    ctx.lineTo(ix, y6 + 10);
    ctx.lineTo(ix + iR, y6 - 7);
    ctx.ellipse(ix, y6 - 7, iR, iR * isoF, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // ⑤ Monolithic 1-Piece 3D-CF Space-Frame Honeycomb Deck w/ Recessed Carrier Cutout Depression
    const y5 = y6 - 24;
    const iDeckR = iR * 0.94;
    const iDepR = derived.carrierPocketRadiusMm * iScale;
    ctx.fillStyle = 'rgba(30, 41, 59, 0.82)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(ix - iDeckR, y5);
    ctx.lineTo(ix, y5 + 11);
    ctx.lineTo(ix + iDeckR, y5);
    ctx.ellipse(ix, y5, iDeckR, iDeckR * isoF, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Recessed central circular cutout depression inside deck
    ctx.fillStyle = 'rgba(8, 16, 28, 0.85)';
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.ellipse(ix, y5 + 2.5, iDepR, iDepR * isoF, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // ④ 2-Piece Thin Stainless Steel Clamshell Halves (2× exact 180° semi-cones: clean raw unbent bottom edge + 90° inward vertical mating flanges)
    const y4 = y5 - 22;
    const hIsoShell = 16;
    const rBotIso = iR * 0.90;
    const rTopIso = iAft;
    for (const side of [-1, 1]) {
      const sx = ix + side * 11;
      const startAng = side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      const endAng = side < 0 ? Math.PI * 1.5 : Math.PI * 0.5;
      // 180° semi-conical skin with clean raw unbent bottom arc (zero bottom flange)
      ctx.fillStyle = 'rgba(203, 213, 225, 0.30)';
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(sx, y4, rBotIso, rBotIso * isoF, 0, startAng, endAng);
      ctx.ellipse(sx, y4 - hIsoShell, rTopIso, rTopIso * isoF, 0, endAng, startAng, true);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Twin 90° inward-bent vertical mating flanges along front & rear split edges (facing opposing 180° half)
      ctx.fillStyle = 'rgba(250, 204, 21, 0.38)';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 0.85;
      const fIn = 5.5;
      for (const ySign of [-1, 1]) {
        const yBotEdge = y4 + ySign * rBotIso * isoF;
        const yTopEdge = y4 - hIsoShell + ySign * rTopIso * isoF;
        ctx.beginPath();
        ctx.moveTo(sx, yBotEdge);
        ctx.lineTo(sx, yBotEdge - ySign * fIn);
        ctx.lineTo(sx, yTopEdge - ySign * fIn * 0.85);
        ctx.lineTo(sx, yTopEdge);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      // Vertical internal U-channel stiffeners
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.72)';
      ctx.lineWidth = 0.7;
      for (const angDeg of side < 0 ? [125, 160, 200, 235] : [-55, -20, 20, 55]) {
        const ar = (angDeg * Math.PI) / 180;
        ctx.beginPath();
        ctx.moveTo(sx + Math.cos(ar) * rBotIso, y4 + Math.sin(ar) * rBotIso * isoF);
        ctx.lineTo(sx + Math.cos(ar) * rTopIso, y4 - hIsoShell + Math.sin(ar) * rTopIso * isoF);
        ctx.stroke();
      }
    }

    // ③b 3D-CF Top Cover Mating Ring Iso (wide open central hole + continuous outer flange + 24 screw holes)
    const yRing = y4 - 23;
    const iRingOut = derived.matingRingOuterRadiusMm * iScale;
    const iRingIn = derived.matingRingInnerRadiusMm * iScale;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.ellipse(ix, yRing, iRingOut, iRingOut * isoF, 0, 0, Math.PI * 2);
    ctx.ellipse(ix, yRing, iRingIn, iRingIn * isoF, 0, 0, Math.PI * 2, true);
    ctx.fill('evenodd');
    ctx.beginPath();
    ctx.ellipse(ix, yRing, iRingOut, iRingOut * isoF, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(ix, yRing, iRingIn, iRingIn * isoF, 0, 0, Math.PI * 2);
    ctx.stroke();

    // ③ Rohacell Carrier + Integrated-Top Carrier-OD Mortar (ejects cleanly through 3D-CF ring bore WITH carrier!)
    const y3 = yRing - 18;
    ctx.fillStyle = 'rgba(212, 177, 131, 0.35)';
    ctx.strokeStyle = '#d4b183';
    ctx.beginPath();
    ctx.ellipse(ix, y3, iCar, iCar * isoF, 0, 0, Math.PI);
    ctx.lineTo(ix - iCar, y3 - 13);
    ctx.ellipse(ix, y3 - 13, iCar, iCar * isoF, 0, Math.PI, 0, true);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(ix, y3 - 13, iCar, iCar * isoF, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // ② Integrated-Top Carrier-OD Pancake Mortar + Small Top-Side Flange + 3× Female REM Latch Fittings
    const y2 = y3 - 22;
    const iFlangeOut = (derived.mortarFlangeOuterDiameterMm / 2) * iScale;
    ctx.fillStyle = 'rgba(30, 41, 59, 0.78)';
    ctx.strokeStyle = '#fb923c';
    ctx.beginPath();
    ctx.ellipse(ix, y2 + 5, iCar, iCar * isoF, 0, 0, Math.PI);
    ctx.lineTo(ix - iCar, y2);
    ctx.ellipse(ix, y2, iCar, iCar * isoF, 0, Math.PI, 0, true);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Small top-side flange seating on top of 3D-CF ring
    ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.strokeStyle = '#38bdf8';
    ctx.beginPath();
    ctx.ellipse(ix, y2, iFlangeOut, iFlangeOut * isoF, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // 3× Female REM Latch Fittings on mortar top
    const iLatchR = (derived.remLatchBoltCircleMm / 2) * iScale;
    for (let k = 0; k < 3; k++) {
      const a = (k * 2 * Math.PI) / 3;
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(ix + Math.cos(a) * iLatchR, y2 + Math.sin(a) * iLatchR * isoF, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // ① 3D Triangular-Prism Space-Frame Reentry Module (with 3× downward Male Release Pins)
    const y1Bot = y2 - 19;
    const y1Top = y1Bot - Math.max(22, scad.reentryModuleHeightMm * iScale * 0.72);
    const triPts = (cyIso: number) =>
      [0, 1, 2].map((k) => {
        const a = ((k * 120 - 30) * Math.PI) / 180;
        return { x: ix + Math.cos(a) * iMod, y: cyIso + Math.sin(a) * iMod * 0.46 };
      });
    const bPts = triPts(y1Bot);
    const tPts = triPts(y1Top);

    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.4;
    // Draw bottom triangle, top triangle, 3 vertical corner struts & X-bracing diagonals on visible faces
    for (const pts of [bPts, tPts]) {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      ctx.lineTo(pts[1].x, pts[1].y);
      ctx.lineTo(pts[2].x, pts[2].y);
      ctx.closePath();
      ctx.stroke();
    }
    for (let k = 0; k < 3; k++) {
      const n = (k + 1) % 3;
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(bPts[k].x, bPts[k].y);
      ctx.lineTo(tPts[k].x, tPts[k].y);
      ctx.stroke();
      // X-brace diagonals
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(bPts[k].x, bPts[k].y);
      ctx.lineTo(tPts[n].x, tPts[n].y);
      ctx.moveTo(bPts[n].x, bPts[n].y);
      ctx.lineTo(tPts[k].x, tPts[k].y);
      ctx.stroke();
    }
    // Motor bell on top of triangular prism
    ctx.fillStyle = 'rgba(248, 113, 113, 0.5)';
    ctx.strokeStyle = '#f87171';
    ctx.beginPath();
    ctx.moveTo(ix - 5, y1Top);
    ctx.lineTo(ix - 8, y1Top - 10);
    ctx.lineTo(ix + 8, y1Top - 10);
    ctx.lineTo(ix + 5, y1Top);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fde68a';
    ctx.font = '600 6.8px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('3D ISO: ① REM (3× MALE) · ② CARRIER-OD MORTAR (3× FEM) · ③ 3D-CF RING · ④ 2-PC SS · ⑤ CF DECK · ⑥ TPS', ix, botY + botH - 11, midW - 14);
  } else {
    // 90°–270° SIDE ELEVATION (section & assembled) — 3 Square X-Braced Space Frames + Twin COPVs + CW/CCW
    const sCx = midX + midW * 0.5;
    const sStackMm = derived.capsuleHeightMm + scad.reentryModuleHeightMm + 32;
    const sScale = Math.min((botH - 50) / (sStackMm + 16), (midW - 44) / (derived.diameterMm * 1.08));
    const sBaseY = botY + botH - 22;
    const szY = (zMm: number) => sBaseY - zMm * sScale;
    const sR = derived.radiusMm * sScale;
    const sAft = derived.aftRadiusMm * sScale;
    const sModR = (scad.reentryModuleDiameterMm / 2) * sScale;

    // 70° Heat Shield
    ctx.fillStyle = 'rgba(185, 99, 59, 0.58)';
    ctx.strokeStyle = '#ea580c';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(sCx, szY(0));
    ctx.lineTo(sCx + sR, szY(derived.shoulderZMm));
    ctx.lineTo(sCx + sR, szY(derived.shieldBackZMm));
    ctx.lineTo(sCx - sR, szY(derived.shieldBackZMm));
    ctx.lineTo(sCx - sR, szY(derived.shoulderZMm));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 2-Piece Thin Stainless Steel Clamshell Backshell (smooth unbroken OML, inward seam/tabs & vertical internal ribs)
    ctx.fillStyle = 'rgba(203, 213, 225, 0.36)';
    ctx.strokeStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(sCx - sR, szY(derived.shieldBackZMm));
    ctx.lineTo(sCx - sAft, szY(derived.coverSeamZMm));
    ctx.lineTo(sCx + sAft, szY(derived.coverSeamZMm));
    ctx.lineTo(sCx + sR, szY(derived.shieldBackZMm));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Hidden internal vertical longitudinal stiffener ribs (dashed inside smooth OML)
    ctx.save();
    ctx.setLineDash([2, 2]);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.lineWidth = 0.75;
    for (const rf of [-0.68, -0.35, 0.35, 0.68]) {
      ctx.beginPath();
      ctx.moveTo(sCx + rf * sR, szY(derived.shieldBackZMm + 2));
      ctx.lineTo(sCx + rf * sAft, szY(derived.coverSeamZMm - 2));
      ctx.stroke();
    }
    ctx.restore();
    // Vertical clamshell split seam & internal seam screw stations (hidden inside smooth OML)
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(sCx, szY(derived.shieldBackZMm));
    ctx.lineTo(sCx, szY(derived.coverSeamZMm));
    ctx.stroke();
    for (let k = 0; k < 6; k++) {
      const sy = szY(derived.shieldBackZMm + ((derived.coverSeamZMm - derived.shieldBackZMm) * (k + 0.5)) / 6);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(sCx, sy, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    // 3D-CF Top Cover Mating Ring (100% FLUSH with smooth conical OML, zero outward overhang)
    const sRingOut = derived.matingRingOuterRadiusMm * sScale;
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 1.0;
    ctx.fillRect(sCx - sRingOut, szY(derived.coverSeamZMm + 4), sRingOut * 2, Math.max(3, 8 * sScale));
    ctx.strokeRect(sCx - sRingOut, szY(derived.coverSeamZMm + 4), sRingOut * 2, Math.max(3, 8 * sScale));

    // Integrated-Top Pancake Mortar small top-side seating flange resting on top of 3D-CF Mating Ring + 3× Female/Male REM Latches
    const sFlangeOut = (derived.mortarFlangeOuterDiameterMm / 2) * sScale;
    const sFlangeH = Math.max(3, derived.mortarIntegratedTopFlangeMm * sScale);
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.0;
    ctx.fillRect(sCx - sFlangeOut, szY(derived.capsuleHeightMm), sFlangeOut * 2, sFlangeH);
    ctx.strokeRect(sCx - sFlangeOut, szY(derived.capsuleHeightMm), sFlangeOut * 2, sFlangeH);
    // 3× Female Latch Fittings on mortar top mating to 3× Male Release Mechanisms on REM bottom
    const sLatchR = (derived.remLatchBoltCircleMm / 2) * sScale;
    for (const s of [-0.866, 0, 0.866]) {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(sCx + s * sLatchR - 2.2, szY(derived.capsuleHeightMm) - 3.5, 4.4, 5.0);
    }

    // Reentry Module as 3 SQUARE X-BRACED SPACE FRAMES (90°–270° view showing twin COPVs & CW/CCW roll pods)
    const sModTopY = szY(derived.capsuleHeightMm + scad.reentryModuleHeightMm);
    const sModBotY = szY(derived.capsuleHeightMm);
    const sTankD = derived.n2TankOuterDiameterMm * sScale;
    const sTankL = derived.n2TankLengthMm * sScale;
    const sTankMidY = szY(derived.capsuleHeightMm + scad.reentryModuleHeightMm * 0.52);
    for (const side of [-1, 1]) {
      drawCapsulePath(sCx + side * sModR * 0.52 - sTankD / 2, sTankMidY - sTankL / 2, sTankD, sTankL);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.36)';
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.stroke();
    }
    drawBarePwbEdge(sCx - sModR * 0.55, sModBotY - 10, sModR * 1.1, 4.5, '', '#34d399', true);
    drawRemSideSpaceFrames(sCx, sModTopY, sModR * 2, sModBotY - sModTopY - 2, 1.9);

    // CW (left) & CCW (right) roll thrusters on outer truss chords
    const rollY = szY(derived.capsuleHeightMm + scad.reentryModuleHeightMm * 0.52);
    ctx.fillStyle = '#10b981';
    ctx.fillRect(sCx - sModR - 6, rollY - 3, 6, 6);
    ctx.fillRect(sCx + sModR, rollY - 3, 6, 6);
    ctx.fillStyle = '#34d399';
    ctx.font = '700 6.8px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText('CW↻', sCx - sModR - 8, rollY + 2);
    ctx.textAlign = 'left';
    ctx.fillText('CCW↺', sCx + sModR + 8, rollY + 2);

    // Motor bell
    ctx.fillStyle = 'rgba(248, 113, 113, 0.42)';
    ctx.strokeStyle = '#f87171';
    ctx.beginPath();
    ctx.moveTo(sCx - sModR * 0.16, szY(derived.capsuleHeightMm + scad.reentryModuleHeightMm * 0.85));
    ctx.lineTo(sCx - sModR * 0.28, szY(derived.capsuleHeightMm + scad.reentryModuleHeightMm + 28));
    ctx.lineTo(sCx + sModR * 0.28, szY(derived.capsuleHeightMm + scad.reentryModuleHeightMm + 28));
    ctx.lineTo(sCx + sModR * 0.16, szY(derived.capsuleHeightMm + scad.reentryModuleHeightMm * 0.85));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fde68a';
    ctx.font = '600 7.2px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('90°–270° SIDE: 3× SQ SPACE FRAMES · TWIN COPV · CW/CCW ROLL', sCx, botY + botH - 10, midW - 14);
  }

  // -------------------------------------------------------------------------
  // RIGHT COLUMN: MASTER DIMENSIONS TABLE + 5-SUBASSEMBLY & BARE-PWB NOTES
  // -------------------------------------------------------------------------
  const dimTblH = drawDimSummaryBox(rightX, pTop, rightW, 'MASTER DIMENSIONS (1:1)', [
    ['Capsule OD (70°)', `Ø${derived.diameterMm.toFixed(1)} mm`],
    ['Capsule H (0.75D)', `${derived.capsuleHeightMm.toFixed(1)} mm`],
    ['2-Pc SS Clamshell', `${derived.clamshellWallMm.toFixed(2)}mm SS · 30° U-stringers`],
    ['Bottom Tab Mounts', `90° perp tabs -> slanted CF bosses`],
    ['3D-CF Mating Ring', `Flush OML Ø${(derived.matingRingOuterRadiusMm * 2).toFixed(0)} / ID Ø${(derived.matingRingInnerRadiusMm * 2).toFixed(0)}`],
    ['TPS Axial t_TPS', `${derived.tpsAxialThicknessMm.toFixed(1)} mm (glue bond)`],
    ['Carrier Seat / Gap', `z=${derived.carrierZMm.toFixed(0)} (${derived.carrierHeatShieldGapMm.toFixed(0)}mm≤35)`],
    ['Avionics Shelf Z', `z=${derived.deckZMm.toFixed(0)} (-${derived.carrierDepressionDepthMm.toFixed(0)} recess)`],
    ['Carrier-OD Mortar', `Ø${derived.mortarOuterDiameterMm}×${derived.mortarHeightMm} · Flange Ø${derived.mortarFlangeOuterDiameterMm}`],
    ['REM 3-Pt Release', `3× Male (REM) <-> 3× Female (Mortar)`],
    ['Full Stack H', `${liveMetrics.totalStackHeightMm.toFixed(1)} mm`],
    ['CG / NP Ratio', `${ed.cgD.toFixed(3)}D / ${sim.cgStability.limitingNeutralD.toFixed(3)}D`],
  ]);

  const legY = pTop + dimTblH + 10;
  const legH = Math.max(96, pBot - legY);
  ctx.save();
  ctx.fillStyle = 'rgba(8, 16, 28, 0.90)';
  ctx.fillRect(rightX, legY, rightW, legH);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
  ctx.strokeRect(rightX, legY, rightW, legH);
  ctx.fillStyle = '#38bdf8';
  ctx.font = '700 8px "IBM Plex Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('CLAMSHELL, RING & MORTAR STACK', rightX + 8, legY + 7);

  const stackRows: [string, string][] = [
    ['① REM (3× MALE)', `Tri-truss · 3× male latches @ Ø${derived.remLatchBoltCircleMm}`],
    ['② INTEGRATED MORTAR', `OD Ø${derived.mortarOuterDiameterMm}==Car · Top Flange Ø${derived.mortarFlangeOuterDiameterMm} · 3× Fem`],
    ['③ 3D-CF MATING RING', `Flush OML Ø${(derived.matingRingOuterRadiusMm * 2).toFixed(0)} · ID Ø${(derived.matingRingInnerRadiusMm * 2).toFixed(0)} · 24 M3`],
    ['④ 2-PC SS CLAMSHELL', `Smooth OML · 30° U-stringers · perp bot tabs`],
    ['⑤ LOW-CG CARRIER', `Recessed ${derived.carrierHeatShieldGapMm.toFixed(0)}mm (≤35) · ejects w/ mortar`],
    ['⑥ 1-PC 3D-CF DECK', `Slanted M3 bosses (carrier-hole driver) · GLUED`],
  ];
  let ly = legY + 23;
  for (const [k, v] of stackRows) {
    if (ly + 14 > legY + legH - 4) break;
    ctx.fillStyle = k.startsWith('★') ? '#34d399' : '#f8fafc';
    ctx.font = '700 7.3px "IBM Plex Mono", monospace';
    ctx.fillText(k, rightX + 8, ly, rightW - 16);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '7.1px "IBM Plex Mono", monospace';
    ctx.fillText(v, rightX + 8, ly + 9.5, rightW - 16);
    ly += 21.5;
  }
  ctx.restore();

  drawTitleBlock(
    viewMode === 'exploded'
      ? 'CAPSULE 3-VIEW EXPLODED STACK'
      : viewMode === 'assembled'
        ? 'CAPSULE 3-VIEW OML ELEVATION'
        : 'CAPSULE 3-VIEW SECTION A-A',
    `FREYA-CAP-${configKey}-R10`,
    `3-VIEW | STACK ${liveMetrics.totalStackHeightMm.toFixed(0)} MM -> 200 MM STL (1:${(1 / printScaleFactor).toFixed(2)})`,
    `TRI-TRUSS REM | WET ${m.wetKg.toFixed(1)} KG | CG ${ed.cgD.toFixed(3)}D | SCAD ${passCount}/${derived.assertions.length}`
  );
}
