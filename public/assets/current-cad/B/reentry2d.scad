// ============================================================================
// FREYA MARS ORBITAL REENTRY & MULTI-PROBE DELIVERY — 2D ENGINEERING DRAWING
// File: reentry2d.scad (frozen baseline model inputs for this export)
// Configuration: Config B (2031 expanded science mission) | Wet Mass: 40.000 kg Constant
// Probe Manifest: 7 x 2.000 kg Constant | Reserve: +14.663 kg (+20% MGA)
// Projection: 2D Schematic Blueprint (X = Downrange / Phase, Y = Altitude / Radial)
// Units: mm on 420 x 297 mm ISO A3 Drawing Sheet (1:1 Sheet Space)
// ============================================================================
//
// --------------------- GOVERNING PHYSICAL CONSTANTS -------------------------
//   mu_Mars   = 4.282837e13 m^3/s^2      (JPL DE440 Mars GM)
//   R_Mars    = 3,389,500 m              (IAU volumetric mean radius)
//   omega_M   = 7.088218e-5 rad/s        (Sidereal rotation, 88,642.685 s)
//   g_Mars    = 3.72076 m/s^2            (Surface gravity)
//   g_0       = 9.80665 m/s^2            (Standard Isp gravity)
//   R_N2      = 296.8 J/(kg*K)           (Cold-gas N2 specific gas constant)
//   rho_0     = 0.015 kg/m^3, H_s = 11000 m (Mars atmospheric profile)
//   k_SG      = 1.9027e-4                (Sutton-Graves Mars CO2 convective const)
//   SLA-561V  = rho 250 kg/m^3, k=0.07 W/(m*K), H_abl=6.5 MJ/kg
//
// ---------------- GATE-BY-GATE FORMULAS & LIVE SUBSTITUTIONS ----------------
//
// [GATE 01] HOST SEPARATION & COLD-GAS RCS (confirmed ten jets; additional-pair placement and control allocation provisional)
//   Formula : m_sep = m_wet * dv_sep / (Isp * g_0)
//   Live    : dv_sep = 0.2 m/s, clearance = 20 m
//
// [GATE 02] 3-AXIS ATTITUDE CONTROL: 90-DEG RETROGRADE SLEW & 180-DEG HEAT-SHIELD SLEW
//   Formula : alpha = (2 * F_jet * L) / I_veh ;  t_slew = 2 * sqrt(theta / alpha)
//   Formula : m_N2,tot = [1.20 * (m_sep + m_90 + m_180)] / (exp(-lambda*2d) - P_min/P_0)
//   Live    : Raw = 28.99 g -> +20% usable = 34.79 g + 3.87 g heel
//             Total N2 = 38.66 g | V_COPV = 0.1681 L @ 200 -> 20 bar
//
// [GATE 03] HOHMANN DE-ORBIT BURN (400 km -> 35 km Periapsis)
//   Formula : dv_req = sqrt(mu/r_a) - sqrt(mu * (2/r_a - 2/(r_a + r_p)))
//   Formula : m_prop = m_0 * (1 - exp(-dv / (Isp * g_0)))
//   Live    : dv_req = 86.15 m/s | Delivered = 103.38 m/s | m_prop = 1.380 kg
//             Target Miss = 11.7 km (<= 100 km tolerance, FR-MIS-023)
//
// [GATE 04] PASSIVE HYPERSONIC ENTRY (125 km EI -> 13.5 km Extraction)
//   Formula : beta = m_entry / (C_D * A) ;  q_conv = k_SG * sqrt(rho / R_n) * v_air^3
//   Formula : q_net = q_in - eps*sigma*(T_s^4 - T_bg^4) - 2*k*(T_s - T_b)/t_rem
//   Formula : x_cg/D <= min(x_NP) - 3*sigma_NP - 0.05D  (Static Pitch Stability)
//   Live    : D = 1100 mm (70 deg cone), t_TPS = 35.0 mm SLA-561V
//             Peak q_tot = 6.03 W/cm^2 | Peak Load = 1.67 g_0
//             Bondline T_bulk = 86.9 C (<= 120 C) | Residual = 22.8 mm (Recession 12.2 mm)
//             Static CG = 0.155D (Max 0.190D modeled limit)
//
// [GATE 05] SUPERSONIC DGB PARACHUTE EXTRACTION (h_ext = 13.5 km)
//   Formula : q = 0.5 * rho(h) * v_air^2 ;  M = v_air / sqrt(gamma_CO2 * R_CO2 * T(h))
//   Live    : M_ext = 1.15 (<= 2.2) | q_ext = 138 Pa (Pathfinder/MSL DGB box)
//             Carrier Canopy = 2000 mm DGB | Aft clearance uses baseline envelope only
//
// [GATE 06] SEQUENTIAL PROBE RELEASE (h_rel = 5.0 km, 2 s cadence)
//   Formula : v_term = sqrt((2 * m_probe * g_Mars) / (rho_0 * C_D * A_drogue))
//   Live    : 7 probes x 2.000 kg | Drogue = 850 mm | v_imp = 48.9 m/s
//
// [GATE 07] SUBSURFACE PENETRATION & HARPOON/AUGER SAMPLING (Duricrust R = 3 MPa)
//   Formula : z_P = (m / 2B) * ln(1 + B * v_n^2 / A_b),  A_b = R*A, B = 0.5*rho_s*C_d*A
//   Formula : a_peak = (A_b + B * v_n^2) / (m * g_0)
//   Live    : Lower Barrel = 65 mm | Depth = 18.33 cm (nose only; sample recovery at ≥5 cm requires verification)
//             Modeled Peak Shock = 838 g_0 | Three fixed swept fins per current probe CAD
//
// [GATE 08] CANDIDATE 400 MHz UHF PROXIMITY RELAY (Range 400 km)
//   Formula : P_rx = EIRP + G_rx - [32.44 + 20*log10(f_MHz) + 20*log10(d_km)] - L
//   Live    : Margin = +23.5 dB | Rate = 128 kbps | One-sol assay endurance and relay allocation open
// ============================================================================

sheet_w = 420;
sheet_h = 297;
line_w = 0.7;
$fn = 96;

module stroke_polyline(pts, w = line_w) {
  for (i = [0 : len(pts) - 2])
    hull() {
      translate(pts[i]) circle(d = w);
      translate(pts[i + 1]) circle(d = w);
    }
}

module dashed_arc(r, a0, a1, steps = 28, w = 0.6) {
  for (i = [0 : 2 : steps - 1]) {
    t0 = a0 + (a1 - a0) * i / steps;
    t1 = a0 + (a1 - a0) * min(steps, i + 1) / steps;
    hull() {
      translate([r * cos(t0), r * sin(t0)]) circle(d = w);
      translate([r * cos(t1), r * sin(t1)]) circle(d = w);
    }
  }
}

module drawing_border_and_titleblock() {
  // ISO A3 Outer & Inner Frame
  difference() {
    square([sheet_w, sheet_h]);
    translate([8, 8]) square([sheet_w - 16, sheet_h - 16]);
  }
  // Engineering Title Block (Bottom Right)
  translate([sheet_w - 148, 8]) difference() {
    square([140, 38]);
    translate([1, 1]) square([138, 36]);
  }
  translate([sheet_w - 144, 36]) text("FREYA ORBITAL REENTRY 2D SCHEMATIC", size = 4.2, font = "Liberation Mono:style=Bold");
  translate([sheet_w - 144, 28]) text("CONFIG B | WET 40.0 KG | 7x 2.0 KG PROBES", size = 3.2, font = "Liberation Mono");
  translate([sheet_w - 144, 20]) text("N2: 38.7g (+20%) | TPS: 35mm | MISS: 11.7km", size = 3.0, font = "Liberation Mono");
  translate([sheet_w - 144, 12]) text("FREYA-EDL-2D | MODEL ONLY", size = 3.0, font = "Liberation Mono");
}

module mars_limb_and_strata() {
  // Planetary limb + 125 km EI + 400 km Parking Orbit arcs centered below sheet
  translate([160, -290]) {
    // Mars surface datum (R = 340 mm schematic)
    difference() { circle(r = 340); circle(r = 338.8); }
    // Extraction gate altitude arc
    dashed_arc(362, 62, 118, 36, 0.5);
    // 125 km Entry Interface (EI) arc
    dashed_arc(405, 62, 118, 40, 0.7);
    // 400 km Parking Orbit arc
    dashed_arc(510, 66, 116, 44, 0.6);
  }
}

module reentry_trajectory_and_gates() {
  // Continuous trajectory polyline from 400 km orbit through EI, peak heating, DGB extraction to surface
  traj = [
    [35, 220], [85, 222], [135, 214], [185, 194],
    [225, 152], [255, 116], [282, 86], [304, 62], [322, 46]
  ];
  stroke_polyline(traj, 1.2);

  // 70 deg sphere-cone capsule icon at peak heating (185, 194 -> 225, 152)
  translate([225, 152]) rotate(-42) {
    polygon([[-5, 0], [4, 7], [4, -7]]);
    // Bow shock wave front
    translate([-8, 0]) difference() { circle(r = 11); translate([2, -12]) square([14, 24]); }
  }

  // DGB Parachute extraction icon at (282, 86)
  translate([282, 86]) {
    translate([0, 14]) difference() { circle(r = 8); translate([-9, -9]) square([18, 9]); }
    stroke_polyline([[0, 0], [-7, 14]], 0.5);
    stroke_polyline([[0, 0], [7, 14]], 0.5);
    square([5, 5], center = true);
  }

  // Sequential probe dispersion lines to Martian surface
  for (i = [0 : 6]) {
    x_land = 296 + i * 6.5;
    stroke_polyline([[304, 62], [x_land, 46]], 0.55);
    translate([x_land, 46]) circle(d = 2.6);
  }
}

module annotations_and_formulas() {
  translate([22, 246]) text("01 HOST SEPARATION / COLD-GAS ATTITUDE CONTROL", size = 3.5, font = "Liberation Mono");
  translate([22, 236]) text("02 DE-ORBIT BURN (400->35km): dv=103.4m/s, m_p=1.380kg", size = 3.6, font = "Liberation Mono");
  translate([168, 178]) text("03 HYPERSONIC ENTRY (70 deg): q=6.0 W/cm2, 1.7g0", size = 3.5, font = "Liberation Mono");
  translate([168, 169]) text("   SLA-561V 35mm -> T_b=86.9C, Rem=22.8mm", size = 3.3, font = "Liberation Mono");
  translate([218, 108]) text("04 DGB EXTRACT 13.5km: M=1.15, q=138Pa", size = 3.5, font = "Liberation Mono");
  translate([220, 68])  text("05 7x PROBES (0.85m drogue): z=18.3cm, 838g0", size = 3.4, font = "Liberation Mono");
  translate([285, 250]) text("06 CANDIDATE UHF: +23.5dB (128kbps)", size = 3.5, font = "Liberation Mono");
}

// Current pressure assay after penetration is a separate governed science operation.
// Render Clean 2D Orbital Reentry Trajectory Blueprint (no redundant subassembly insets)
color("#1E293B") drawing_border_and_titleblock();
color("#B9633B") mars_limb_and_strata();
color("#0284C7") reentry_trajectory_and_gates();
color("#0F172A") annotations_and_formulas();
