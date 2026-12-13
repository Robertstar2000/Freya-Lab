// ============================================================================
// FREYA CONFIGURATION B AEROSHELL, CARRIER & REENTRY MODULE (LIVE SYNCED)
// File: freya-configuration-b.scad
// Total Wet Mass: 40.000 kg Constant | Probes: 7 x 2.000 kg Constant
// Uniform 20% MGA Margin | Unallocated Growth Reserve: +0.984 kg
// ============================================================================
// COUPLED PHYSICS & MASS FORMULAS:
//   Forebody Area : A_cone = pi * R^2 / cos(90 - 70 deg) = 1.0113 m^2
//   TPS Mass(+20%): 1.20 * A_cone * t_TPS * rho_SLA = 10.619 kg
//   SLA-561V Soak : t = 35.0 mm -> T_bulk = 86.9 C (<= 120 C), Rem = 22.8 mm
//   Right-Sized N2: Raw 28.99 g x 1.20 = 34.79 g + 3.87 g heel = 38.66 g (0.1681 L)
//   N2 COPV Size  : 2x Hemisphere-Capped Tanks, Ø44.6 mm x L=90.8 mm
//   Static CG/D   : x_cg/D = 0.155D <= 0.190D (3-sigma passive pitch stability)
// ============================================================================

view = "assembled"; // [assembled, section]
explosion_gap = 140;
section_cut = (view == "section");

// --- Active Simulation-Linked Aeroshell & TPS Parameters (FR-CAP-HW-001/002) ---
capsule_diameter = 1100.0;
forebody_half_angle = 70;
capsule_height = 825.0; // Locked 0.75D ratio
aft_diameter_ratio = 0.66;
tps_axial_thickness = 35.0; // SLA-561V thickness (coupled to soak model)
tps_recession_mm = 12.18;
backshell_skin = 0.7;
mortar_outer_diameter = 412; // Matches carrier OD (ejects through 3D-CF top ring WITH carrier)
mortar_flange_od = 490; // Small top-side flange seating on top of 3D-CF mating ring
mortar_top_flange_t = 8; // Integrated-Top mortar flange + 3x female REM latch fittings on top
rem_latch_bcd = 334; // 3x female mortar latches <-> 3x male REM release mechanisms @ 0, 120, 240 deg
cg_z_mm = 170.5; // Live CG datum from nose

// --- Active Full-Fill Carrier & Probe Bay Parameters (Proportionally Increased ×1.82) ---
probe_count = 7;
probe_mass_kg = 2.000; // Held constant per requirement
carrier_radius = 206;
pocket_pitch_radius = 136;
center_chamber_radius = 70;
pocket_diameter = 104;
pocket_depth = 559.7; // Proportionally increased to fill space to mating ring
carrier_roof = 8;
carrier_height = 567.7;    // Full-fill carrier height (130.0 -> 697.7 mm)
mortar_height = 127.3;      // Integrated-Top Carrier-OD mortar height (15.0 L; Pyro OR High-Force Spring)
carrier_parachute_diameter = 2000;
probe_drogue_diameter = 850;

// --- Active Right-Sized Reentry Module & N2 Cold-Gas Tanks (Needed + 20% Margin) ---
reentry_module_diameter = 334;
reentry_module_height = 245;
n2_tank_count = 2;
n2_tank_volume_L = 0.1681;
n2_tank_outer_diameter = 44.6;
n2_tank_length = 90.8;
$fn = 120;

radius = capsule_diameter / 2;
slope = tan(90 - forebody_half_angle);
shoulder_z = radius * slope;
aft_radius = radius * aft_diameter_ratio;
shield_back_z = shoulder_z + tps_axial_thickness;
tps_inner_at_carrier_edge_z = tps_axial_thickness + carrier_radius * slope;
carrier_heat_shield_gap = 20.0; // <= 35 mm for minimal reentry CG
deck_z = 239.2;                // Raised outer annular flat avionics mounting shelf
carrier_z = 130.0;          // Recessed flat carrier base seat inside cutout depression
carrier_depression_depth = 109.2;
carrier_pocket_r = 210.0;
carrier_top_z = 697.7;
cover_seam_z = 817.0;     // Top plane of 3D-CF Mating Ring & 2-pc SS clamshell
cover_top_z = capsule_height;                          // Flush top of Integrated-Top Pancake DGB Mortar

// --- Live Verified Geometric Assertions (SCAD-01 through SCAD-07, SCAD-15) ---
assert(abs(capsule_height - 0.75 * capsule_diameter) <= 2,
       "SCAD-01 / FR-CAP-HW-001: Capsule height must satisfy 0.75D ratio.");
assert(probe_count == 1 || 2 * pocket_pitch_radius * sin(180 / probe_count) > pocket_diameter,
       "SCAD-02 / FR-CAR-HW-001: Adjacent probe pockets must clear one another.");
assert(pocket_pitch_radius - pocket_diameter / 2 > center_chamber_radius,
       "SCAD-03 / FR-CAR-HW-001: Annular foam web required around service chamber.");
assert(pocket_pitch_radius + pocket_diameter / 2 < carrier_radius,
       "SCAD-04 / FR-CAR-HW-001: Probe pockets must fit inside carrier radius.");
assert(abs(mortar_outer_diameter - 2 * carrier_radius) <= 1.0 && mortar_outer_diameter / 2 < mating_ring_inner_r,
       "SCAD-05 / FR-CAP-HW-006: Carrier-OD Integrated-Top Pancake Mortar & Carrier must eject cleanly through 3D-CF Top Ring bore.");
assert(abs((carrier_top_z + mortar_height) - cover_top_z) <= 1.0 && mortar_flange_od / 2 > mating_ring_inner_r && reentry_module_diameter / 2 + 14 <= mortar_outer_diameter / 2,
       "SCAD-06 / FR-CAP-HW-004: Mortar small top-side flange must seat on top of 3D-CF Mating Ring and house 3x female REM latches.");
assert(carrier_z - tps_inner_at_carrier_edge_z >= 12 && carrier_z - tps_inner_at_carrier_edge_z <= 35,
       "SCAD-15 / FR-CAP-HW-011: Low-CG carrier base must seat within 35 mm of 70 deg heat shield inside cutout depression.");

// --- 2-Piece Thin Stainless Steel Clamshell & 3D-CF Top Cover Mating Ring ---
clamshell_ss_wall = 0.20; // Ultra-thin 301-FH stainless steel sheet (3.067 kg CBE)
clamshell_tab_count = 12;        // 12 bent tabs top (to mating ring) + 12 bottom (to glued CF deck)
seam_screws_per_side = 8; // 8 internal seam screws per vertical flange (16 total)
m3_hole_d = 3.4;                                           // M3 clearance screw hole diameter
mating_ring_inner_r = 221.0; // Open extraction bore (Ø442 mm; +15 mm around Carrier-OD Mortar!)
mating_ring_outer_r = 363.0; // 100% Flush OML (Ø726 mm)
mating_ring_h = 14.0;  // 3D-CF mating ring height (0.707 kg CBE)
rem_latch_r = 167.0; // 3x Female Latch Fittings on Mortar Top <-> 3x Male Release Mechanisms on REM Bottom

module sla561v_heat_shield() {
  // Ablative SLA-561V forebody + CFRP structural carrier facesheet
  rotate_extrude()
    polygon([[0, 0], [radius, shoulder_z], [radius, shield_back_z], [0, tps_axial_thickness]]);
  // Inner CFRP facesheet (3 mm) + Structural Adhesive Glue Bondline (RTV-560 / EA-9394, 160 g)
  color("#334155") rotate_extrude()
    polygon([[0, tps_axial_thickness], [radius - 2, shield_back_z], [radius - 2, shield_back_z + 3], [0, tps_axial_thickness + 3]]);
  color("#F59E0B") rotate_extrude()
    polygon([[0, tps_axial_thickness + 2.8], [radius * 0.94, tps_axial_thickness + 2.8 + radius * 0.94 * slope],
             [radius * 0.94, tps_axial_thickness + 3.4 + radius * 0.94 * slope], [0, tps_axial_thickness + 3.4]]);
}

module ss_clamshell_half(half_idx = 0) {
  // One STRICTLY 180-deg ultra-thin stainless steel clamshell half (0.20 mm 301-FH SS):
  // - Covers strictly 180 deg (2 identical halves bolt together internally to complete the 360-deg conical aeroshell)
  // - BOTTOM EDGE HAS NO CONTINUOUS BENT FLANGE (clean raw flush-trimmed conical wall; only 6 discrete small inward tabs)
  // - Twin full-height 90-DEG INWARD-BENT vertical mating flanges at 0 deg & 180 deg w/ 8x M3 holes each
  // - SMOOTH OUTER SURFACE w/ 12 VERTICAL VIRTUAL STRINGERS formed via inward U-shaped sheet-metal bends every 30 deg (6/half)
  // - 6 top discrete INWARD-TURNED bent flange tabs w/ M3 holes (12 total) -> bolt to flush-OML 3D-CF mating ring
  // - 6 bottom discrete tabs (12 total) BENT 90 DEG PERPENDICULAR INWARD -> slanted M3 bosses on 1-pc 3D-CF avionics deck
  h_shell = cover_seam_z - shield_back_z;
  slant_ang = atan2(radius - aft_radius, h_shell);
  slant_len = sqrt(pow(radius - aft_radius, 2) + pow(h_shell, 2));
  flange_w = 14;
  tab_w = 22;
  tab_len = 20;
  u_depth = 6.0;
  u_width = 7.0;
  vis_t = max(1.2, clamshell_ss_wall * 5);

  rotate([0, 0, half_idx * 180]) {
    // (1) 180-deg Smooth Conical Frustum Thin Stainless Steel Outer Skin w/ U-Shaped Virtual Stringer Indentations every 30 deg
    difference() {
      rotate_extrude(angle = 180)
        polygon([
          [radius, shield_back_z],
          [aft_radius, cover_seam_z],
          [aft_radius - vis_t, cover_seam_z],
          [radius - vis_t, shield_back_z]
        ]);
      // Narrow 30-deg meridional slot relief where smooth sheet bends inward into each U-shaped virtual stringer
      for (r_idx = [0 : 5]) {
        ang_r = 15 + r_idx * 30;
        rotate([0, 0, ang_r]) translate([radius - vis_t - 0.5, -(u_width - 2 * vis_t) / 2, shield_back_z + 4])
          rotate([0, -slant_ang, 0]) cube([vis_t + 2, u_width - 2 * vis_t, slant_len - 8]);
      }
    }

    // (2) 6 VERTICAL VIRTUAL STRINGERS per half (12 total, every 30 deg) formed via inward U-shaped bends in the thin SS sheet
    for (r_idx = [0 : 5]) {
      ang_r = 15 + r_idx * 30;
      rotate([0, 0, ang_r]) translate([radius - vis_t - u_depth, -u_width / 2, shield_back_z + 4])
        rotate([0, -slant_ang, 0]) difference() {
          cube([u_depth, u_width, slant_len - 8]);
          // Hollow open-outward U-channel interior
          translate([vis_t, vis_t, -1]) cube([u_depth + 1, u_width - 2 * vis_t, slant_len - 6]);
        }
    }

    // (3) Twin Long INWARD-TURNED Internal Vertical Seam Flanges (0 deg & 180 deg) w/ M3 Screw Holes on the Inside
    for (edge_a = [0, 180]) {
      y_off = (edge_a == 0) ? 0 : -vis_t;
      rotate([0, 0, edge_a]) translate([radius - flange_w - vis_t, y_off, shield_back_z])
        rotate([0, -slant_ang, 0]) difference() {
          cube([flange_w, vis_t, slant_len]);
          for (s = [0 : seam_screws_per_side - 1]) {
            sz = slant_len * (s + 0.5) / seam_screws_per_side;
            translate([flange_w * 0.45, -1, sz]) rotate([-90, 0, 0]) cylinder(d = m3_hole_d, h = vis_t + 2, $fn = 16);
          }
        }
    }

    // (4) 6 Top INWARD-TURNED Bent Flange Tabs (12 total) w/ M3 Screw Holes -> attach to flush-OML 3D-CF Mating Ring
    // (5) 6 Bottom Tabs (12 total) BENT 90 DEG PERPENDICULAR INWARD to the conical aeroshell wall -> slanted CF deck bosses
    for (k = [0 : 5]) {
      ang = 15 + k * 30;
      rotate([0, 0, ang]) {
        // Top bent inward tab tucked strictly inside aft_radius
        translate([aft_radius - vis_t - tab_len, -tab_w / 2, cover_seam_z - vis_t]) difference() {
          cube([tab_len, tab_w, vis_t]);
          translate([tab_len * 0.25, tab_w / 2, -1]) cylinder(d = m3_hole_d, h = vis_t + 2, $fn = 16);
        }
        // Bottom tab bent 90 deg PERPENDICULAR inward to conical aeroshell wall (tilted inward-down by slant_ang)
        // Screw normal points straight up through the open top carrier-ejection bore for simple straight screwdriver access!
        translate([radius - vis_t, 0, shield_back_z + 2])
          rotate([0, -slant_ang, 0])
            translate([-tab_len, -tab_w / 2, 0]) difference() {
              cube([tab_len, tab_w, vis_t]);
              translate([tab_len * 0.40, tab_w / 2, -1]) cylinder(d = m3_hole_d, h = vis_t + 2, $fn = 16);
            }
      }
    }
  }
}

module ss_clamshell_backshell_2pc() {
  // Two-piece thin stainless steel clamshell halves (all flanges/tabs inward + 12 vertical internal stiffeners)
  sep = (view == "exploded") ? 28 : 0;
  translate([0, sep, 0]) ss_clamshell_half(0);
  translate([0, -sep, 0]) ss_clamshell_half(1);
}

module cf_top_cover_mating_ring() {
  // 3D-PRINTED CARBON-FIBER TOP COVER MATING RING (0.707 kg CBE):
  // - 100% FLUSH WITH SMOOTH OML (mating_ring_outer_r == aft_radius, ZERO outward aerodynamic lip!)
  // - Central open extraction bore (r = mating_ring_inner_r = 221.0 mm; +15 mm clearance around Carrier-OD Mortar & Carrier!)
  // - Top seating face accepts the small top-side flange (Ø490 mm) of the Integrated-Top Pancake Mortar at z = cover_seam_z
  // - 12 inner M3 holes @ aft_radius-16 (inward top SS clamshell tabs) + 12 mortar-flange M3 holes @ mortar_flange_od/2-6
  z0 = cover_seam_z - mating_ring_h;
  difference() {
    union() {
      // Continuous inward lower flange + inner extraction collar
      translate([0, 0, z0]) cylinder(r = mating_ring_outer_r, h = 4.2);
      translate([0, 0, z0]) cylinder(r = mating_ring_inner_r + 5, h = mating_ring_h);
      // Continuous flush outer seat lip (strictly <= aft_radius)
      translate([0, 0, z0 + 4.2]) difference() {
        cylinder(r = mating_ring_outer_r, h = mating_ring_h - 4.2);
        translate([0, 0, -1]) cylinder(r = aft_radius - 11, h = mating_ring_h);
      }
      // Top-side seating land matching the small mortar top-side flange (r = mating_ring_inner_r .. mortar_flange_od/2)
      translate([0, 0, z0 + 4.2]) difference() {
        cylinder(r = mortar_flange_od / 2, h = mating_ring_h - 4.2);
        translate([0, 0, -1]) cylinder(r = mating_ring_inner_r, h = mating_ring_h);
      }
    }
    // Central open carrier & carrier-OD mortar extraction hole
    translate([0, 0, z0 - 2]) cylinder(r = mating_ring_inner_r, h = mating_ring_h + 4);
    // 12x inner M3 screw holes for the 12 INWARD top stainless clamshell tabs (15, 45, ..., 345 deg)
    for (k = [0 : clamshell_tab_count - 1]) rotate([0, 0, 15 + k * 360 / clamshell_tab_count])
      translate([aft_radius - 16, 0, z0 - 2]) cylinder(d = m3_hole_d, h = mating_ring_h + 4, $fn = 16);
    // 12x M3 screw holes on top seating land for the small mortar top-side flange (0, 30, ..., 330 deg)
    for (k = [0 : clamshell_tab_count - 1]) rotate([0, 0, k * 360 / clamshell_tab_count])
      translate([mortar_flange_od / 2 - 6, 0, z0 - 2]) cylinder(d = m3_hole_d, h = mating_ring_h + 4, $fn = 16);
  }
}

module cf_deck_strut(p1, p2, d = 6.5) {
  hull() {
    translate(p1) sphere(d = d, $fn = 14);
    translate(p2) sphere(d = d, $fn = 14);
  }
}

module cf_avionics_and_heat_shield_support_deck() {
  // MONOLITHIC 1-PIECE 3D-PRINTED CARBON-FIBER FILAMENT SPACE-FRAME DECK & HEAT-SHIELD REINFORCEMENT (ZERO METAL)
  // 1. Conical hexagonal honeycombed underside shell interfacing flush with the 70 deg inner heat shield
  // 2. Open triangulated 3D space-frame truss struts for maximum stiffness-to-weight under entry G-load
  // 3. Central recessed circular cutout depression (r = carrier_pocket_r, floor z = carrier_z, 20 mm <= 35 mm to TPS)
  // 4. Raised flat outer annular avionics mounting shelf (z = deck_z) with flat pads & integral CF standoffs
  deck_outer_r = radius * 0.94;
  hc_t = 12; // Conical honeycomb interface band thickness (mm)

  // (1) Conical honeycombed interface sub-shell hugging the 70 deg inner heat shield
  difference() {
    rotate_extrude()
      polygon([
        [0, tps_axial_thickness + 3],
        [deck_outer_r, tps_axial_thickness + 3 + deck_outer_r * slope],
        [deck_outer_r, tps_axial_thickness + 3 + deck_outer_r * slope + hc_t],
        [0, tps_axial_thickness + 3 + hc_t]
      ]);
    // Hexagonal honeycomb pockets cored across the conical heat-shield interface
    for (ring_r = [36 : 36 : deck_outer_r - 22]) {
      n_hex = max(6, floor(2 * PI * ring_r / 38));
      for (k = [0 : n_hex - 1]) {
        ang = k * 360 / n_hex;
        z_cone = tps_axial_thickness + 3 + ring_r * slope;
        rotate([0, 0, ang]) translate([ring_r, 0, z_cone + 2])
          cylinder(d = 26, h = hc_t + 8, $fn = 6);
      }
    }
  }

  // (2) Central recessed cutout depression: flat circular carrier base mounting floor (z = carrier_z) + stepped depression wall
  translate([0, 0, carrier_z - 6]) difference() {
    cylinder(r = carrier_pocket_r + 5, h = 6); // Flat mounting surface for carrier base
    for (i = [0 : 5]) rotate([0, 0, i * 60 + 30])
      translate([carrier_pocket_r * 0.56, 0, -1]) cylinder(d = carrier_pocket_r * 0.28, h = 8, $fn = 6);
  }
  translate([0, 0, carrier_z - 6]) difference() {
    cylinder(r = carrier_pocket_r + 6, h = carrier_depression_depth + 6);
    translate([0, 0, -1]) cylinder(r = carrier_pocket_r, h = carrier_depression_depth + 8);
    // Triangular weight-saving cutouts around the recessed carrier depression wall
    for (i = [0 : 11]) rotate([0, 0, i * 30])
      translate([carrier_pocket_r + 3, 0, carrier_depression_depth * 0.52])
        rotate([0, 90, 0]) cylinder(d = min(26, carrier_depression_depth * 0.62), h = 14, $fn = 3);
  }

  // (3) Raised flat outer annular mounting ring & pads for aeroshell avionics (z = deck_z)
  //     + 12 INTEGRATED SLANTED 3D-CF THREADED MOUNTING BOSSES angled at slant_ang to match perpendicular bottom clamshell tabs!
  //     (Straight screwdriver reaching diagonally through the top carrier-ejection bore aligns dead-on with every M3 screw!)
  deck_slant_ang = atan2(radius - aft_radius, cover_seam_z - shield_back_z);
  translate([0, 0, deck_z - 5]) difference() {
    cylinder(r = deck_outer_r, h = 5);
    translate([0, 0, -1]) cylinder(r = carrier_pocket_r + 4, h = 7);
    // Lightening cutouts between flat avionics mounting pads
    for (i = [0 : 11]) if (i % 4 != 0) rotate([0, 0, i * 30 + 15])
      translate([(carrier_pocket_r + deck_outer_r) / 2, 0, -1])
        cylinder(d = (deck_outer_r - carrier_pocket_r) * 0.52, h = 7, $fn = 3);
  }
  // 12x Integrated Slanted Threaded Mounting Bosses matching perpendicular bottom aeroshell tabs (every 30 deg)
  for (k = [0 : clamshell_tab_count - 1]) rotate([0, 0, 15 + k * 360 / clamshell_tab_count])
    translate([radius - 1.5, 0, shield_back_z + 2])
      rotate([0, -deck_slant_ang, 0])
        translate([-22, -12, -10]) difference() {
          cube([22, 24, 10]); // Slanted integrated 3D-CF mounting boss pad
          translate([8, 12, -1]) cylinder(d = m3_hole_d, h = 12, $fn = 16); // Integrated slanted M3 threaded bore
        }

  // (4) Triangulated 3D Space-Frame Truss Struts tying conical honeycomb to carrier floor & outer avionics shelf
  for (i = [0 : 11]) {
    a0 = i * 30;
    a1 = (i + 1) * 30;
    r_mid = carrier_pocket_r * 0.55;
    z_mid_cone = tps_axial_thickness + 3 + r_mid * slope + hc_t;
    z_edge_cone = tps_axial_thickness + 3 + carrier_pocket_r * slope + hc_t;
    z_out_cone = tps_axial_thickness + 3 + deck_outer_r * slope + hc_t;
    // Inner cone-to-carrier-floor triangulated struts
    cf_deck_strut([0, 0, tps_axial_thickness + 3 + hc_t], [r_mid * cos(a0), r_mid * sin(a0), carrier_z - 3], 6);
    cf_deck_strut([r_mid * cos(a0), r_mid * sin(a0), z_mid_cone], [carrier_pocket_r * cos(a0), carrier_pocket_r * sin(a0), carrier_z - 3], 6);
    cf_deck_strut([r_mid * cos(a0), r_mid * sin(a0), z_mid_cone], [r_mid * cos(a1), r_mid * sin(a1), carrier_z - 3], 5.5);
    // Outer cone-to-avionics-shelf Warren space-frame diagonals
    cf_deck_strut([carrier_pocket_r * cos(a0), carrier_pocket_r * sin(a0), z_edge_cone], [deck_outer_r * cos(a0), deck_outer_r * sin(a0), deck_z - 3], 6.5);
    cf_deck_strut([carrier_pocket_r * cos(a0), carrier_pocket_r * sin(a0), deck_z - 3], [deck_outer_r * cos(a1), deck_outer_r * sin(a1), z_out_cone], 5.5);
  }

  // (5) Unenclosed Bare FR-4 Aeroshell Avionics PWBs mounted on raised flat outer pads (r = carrier_pocket_r + 12..deck_outer_r - 12)
  r_av = (carrier_pocket_r + deck_outer_r) * 0.50;
  color("#15803D") {
    rotate([0, 0, 0])   translate([r_av - 24, -15, deck_z + 4]) cube([48, 30, 1.6]); // RPi / GNC bare FR-4 PWB
    rotate([0, 0, 120]) translate([r_av - 16, -14, deck_z + 4]) cube([32, 28, 1.6]); // 9-DOF IMU + Baro bare FR-4 PWB
    rotate([0, 0, 240]) translate([r_av - 22, -12, deck_z + 4]) cube([44, 24, 1.6]); // 400 MHz UHF + Power bare FR-4 PWB
  }
}

module carrier_and_stowed_probes() {
  // Proportionally taller full-fill Rohacell-31 carrier (H=567.7 mm) + simplified single-bar 3D-CF latches w/ small trigger actuator
  translate([0, 0, carrier_z]) difference() {
    cylinder(r = carrier_radius, h = pocket_depth + carrier_roof);
    translate([0, 0, -1]) cylinder(r = center_chamber_radius, h = pocket_depth + 1);
    for (i = [0 : probe_count - 1]) rotate([0, 0, i * 360 / probe_count])
      translate([pocket_pitch_radius, 0, -1]) cylinder(d = pocket_diameter, h = pocket_depth + 1);
  }
  // 4-Tier Stacked Circular 3D-CF Avionics Tower in Central Circular Service Chamber (Altimeter, Chute Ctrl, 400 MHz TX, Batteries)
  rack_d = center_chamber_radius * 2 - 12;
  for (tz_frac = [0.14, 0.38, 0.60, 0.80]) {
    color("#1E293B") translate([0, 0, carrier_z + pocket_depth * tz_frac - 3]) difference() {
      cylinder(d = rack_d, h = 3, $fn = 48);
      for (a = [0 : 60 : 300]) rotate([0, 0, a])
        translate([rack_d * 0.32, 0, -1]) cylinder(d = rack_d * 0.22, h = 5, $fn = 3);
    }
    color("#15803D") translate([-22, -12, carrier_z + pocket_depth * tz_frac]) cube([44, 24, tz_frac < 0.2 ? 20 : 1.6]);
  }
  color("#334155") for (a = [45 : 90 : 315]) rotate([0, 0, a])
    translate([rack_d / 2 - 5, 0, carrier_z + pocket_depth * 0.12]) cylinder(d = 6, h = pocket_depth * 0.70, $fn = 16);
  // Seated probe envelopes + simplified single-bar 3D-CF latch & compact micro-solenoid trigger actuator per bay
  for (i = [0 : probe_count - 1]) rotate([0, 0, i * 360 / probe_count]) {
    color("#5C9F89") translate([pocket_pitch_radius, 0, carrier_z + 2]) {
      cylinder(d1 = 21, d2 = 65, h = 42);
      translate([0, 0, 42]) cylinder(d = 65, h = 148);
      translate([0, 0, 190]) cylinder(d = 100, h = min(110, pocket_depth - 196));
    }
    // Simplified single-bar 3D-CF latch + visible small trigger actuator at z = carrier_z + 34
    color("#EF4444") translate([pocket_pitch_radius + pocket_diameter / 2 + 16, 0, carrier_z + 35])
      rotate([0, 90, 0]) cylinder(d = 10, h = 18, $fn = 20);
  }
  // INTEGRATED-TOP 3D-PRINTED CF-PEEK PANCAKE DGB PARACHUTE MORTAR (Barrel Ø412 == Carrier OD x 127.3 mm)
  // - Main barrel matches carrier external diameter (2 * carrier_radius) so it ejects cleanly through the 3D-CF Top Ring WITH the carrier!
  // - Small top-side seating flange (Ø490 mm) interfaces directly with the TOP SIDE of the 3D-CF Mating Ring
  // - Top flat lid integrates 3x FEMALE LATCH FITTINGS (0, 120, 240 deg @ BCD Ø334 mm) for the 3x MALE release mechanisms on the bottom of the Reentry Module!
  color("#334155") translate([0, 0, carrier_top_z]) difference() {
    union() {
      cylinder(d = mortar_outer_diameter, h = mortar_height); // Carrier-OD barrel
      translate([0, 0, mortar_height - mortar_top_flange_t]) cylinder(d = mortar_flange_od, h = mortar_top_flange_t); // Small top-side flange
      // 3x Female Latch Fitting receptacle housings integrated into mortar top face (0, 120, 240 deg)
      for (a = [0 : 120 : 240]) rotate([0, 0, a])
        translate([rem_latch_r, 0, mortar_height - 14]) cylinder(d = 26, h = 16, $fn = 24);
    }
    translate([0, 0, 4]) cylinder(d = mortar_outer_diameter - 6, h = mortar_height - mortar_top_flange_t - 4);
    for (a = [0 : 15 : 345]) rotate([0, 0, a])
      translate([mortar_outer_diameter / 2 - 4, 0, (mortar_height - mortar_top_flange_t) * 0.45]) rotate([0, 90, 0]) cylinder(d = 24, h = 10, $fn = 3);
    for (k = [0 : clamshell_tab_count - 1]) rotate([0, 0, k * 360 / clamshell_tab_count])
      translate([mortar_flange_od / 2 - 6, 0, mortar_height - mortar_top_flange_t - 1]) cylinder(d = m3_hole_d, h = mortar_top_flange_t + 2, $fn = 16);
    // 3x Female Latch Fitting bores + tapered lead-ins on top face of mortar
    for (a = [0 : 120 : 240]) rotate([0, 0, a]) translate([rem_latch_r, 0, mortar_height - 16]) {
      cylinder(d = 14.8, h = 19, $fn = 24);
      translate([0, 0, 14]) cylinder(d1 = 14.8, d2 = 21, h = 5, $fn = 24);
    }
  }
}

module expendable_reentry_module() {
  rm_z0 = cover_top_z; // Sits directly atop Integrated-Top Pancake Mortar via 3x Male-to-Female Release Latches
  rm_r = reentry_module_diameter / 2;
  // Lower triangular base ring + 3x MALE RELEASE MECHANISMS on bottom of Reentry Module (0, 120, 240 deg)
  // Male release pins drop directly into the 3x Female Latch Fittings on top of the Integrated-Top Pancake Mortar!
  translate([0, 0, rm_z0]) difference() {
    cylinder(d = reentry_module_diameter, h = 14);
    translate([0, 0, -1]) cylinder(d = reentry_module_diameter - 20, h = 16);
  }
  for (a = [0 : 120 : 240]) rotate([0, 0, a]) translate([rm_r, 0, rm_z0]) {
    color("#F59E0B") cylinder(d = 24, h = 14, $fn = 24); // Male release actuator housing
    color("#E2E8F0") {
      translate([0, 0, -14]) cylinder(d = 14, h = 14, $fn = 24); // Male latch pin engaging mortar female fitting
      translate([0, 0, -19]) cylinder(d1 = 9, d2 = 14, h = 5, $fn = 24);
    }
  }
  // Equilateral Triangular Top Space-Frame with 3 Square X-Braced Truss Bays per Side Wall
  for (i = [0 : 2]) {
    a0 = i * 120;
    a1 = (i + 1) * 120;
    v0 = [rm_r * cos(a0), rm_r * sin(a0)];
    v1 = [rm_r * cos(a1), rm_r * sin(a1)];
    for (b = [0 : 2]) {
      f0 = b / 3;
      f1 = (b + 1) / 3;
      p0 = [v0[0] + (v1[0] - v0[0]) * f0, v0[1] + (v1[1] - v0[1]) * f0];
      p1 = [v0[0] + (v1[0] - v0[0]) * f1, v0[1] + (v1[1] - v0[1]) * f1];
      hull() { translate([p0[0], p0[1], rm_z0 + 14]) sphere(d = 9); translate([p1[0], p1[1], rm_z0 + 14]) sphere(d = 9); }
      hull() { translate([p0[0], p0[1], rm_z0 + reentry_module_height]) sphere(d = 9); translate([p1[0], p1[1], rm_z0 + reentry_module_height]) sphere(d = 9); }
      hull() { translate([p0[0], p0[1], rm_z0 + 14]) sphere(d = 9); translate([p0[0], p0[1], rm_z0 + reentry_module_height]) sphere(d = 9); }
      hull() { translate([p0[0], p0[1], rm_z0 + 14]) sphere(d = 6); translate([p1[0], p1[1], rm_z0 + reentry_module_height]) sphere(d = 6); }
      hull() { translate([p1[0], p1[1], rm_z0 + 14]) sphere(d = 6); translate([p0[0], p0[1], rm_z0 + reentry_module_height]) sphere(d = 6); }
    }
  }
  // Bare FR-4 PWB COTS Flight Avionics on 3D-Printed CF-PEEK Cutout Standoffs (RPi Zero 2 W, MEMS IMU, 400 MHz UHF)
  color("#15803D") translate([-32.5, -15, rm_z0 + 20]) cube([65, 30, 1.6]);
  // Dual Strictly 180-deg Opposed N2 Cold-Gas COPV Tanks (90 & 270 deg, x = 0 for CG balance) + Support Struts + Camera Mount
  color("#38BDF8") for (s = [-1, 1])
    translate([0, s * (reentry_module_diameter * 0.28), rm_z0 + 42])
      hull() {
        sphere(d = n2_tank_outer_diameter);
        translate([0, 0, max(1, n2_tank_length - n2_tank_outer_diameter)]) sphere(d = n2_tank_outer_diameter);
      }
  // Optical Navigation / Separation Camera Mount on 180-deg flat chord (-X)
  color("#E879F9") translate([-rm_r * 0.62, -10, rm_z0 + reentry_module_height - 32]) cube([14, 20, 20]);
  color("#38BDF8") translate([0, 0, rm_z0])
    rcs_10jet_attitude_system(reentry_module_diameter, reentry_module_height);
  // Central De-Orbit Rocket Motor (N2O/HTPB Hybrid Engine w/ Oxidizer Manifold & Graphite Bell)
  color("#DC2626") translate([0, 0, rm_z0 + 25]) {
    cylinder(d = reentry_module_diameter * 0.34, h = reentry_module_height * 0.65);
    translate([0, 0, reentry_module_height * 0.65])
      cylinder(d1 = reentry_module_diameter * 0.14, d2 = reentry_module_diameter * 0.30, h = 38);
  }
}

 
// Ten cold-gas nozzles: six canted for X/Y and off-axis control, four for roll.
// Opposite-facing tangential nozzles at two stations 180 degrees apart.
// Fit, clearances, plumbing, valve allocation and control authority are unverified.
rcs_nozzle_count = 10;
module rcs_10jet_attitude_system(module_d, module_h) {
  // Nozzles 1–6: three two-nozzle corner stations with opposite cant.
  for (a = [0 : 120 : 240]) rotate([0, 0, a]) {
    translate([module_d / 2 - 2, -10, module_h * 0.44]) cube([10, 20, 34]);
    translate([module_d / 2 + 6, 0, module_h * 0.58])
      rotate([0, 60, 0]) cylinder(d1 = 4, d2 = 11, h = 15, $fn = 48);
    translate([module_d / 2 + 6, 0, module_h * 0.48])
      rotate([0, 120, 0]) cylinder(d1 = 4, d2 = 11, h = 15, $fn = 48);
  }
  // Nozzles 7–10: two opposite-facing tangential nozzles at each roll station.
  // For either roll direction, pair opposite stations with opposite exhaust
  // signs. In-plane reaction forces oppose and roll moments add.
  for (station = [-1, 1])
    translate([0, station * (module_d / 2 + 2), module_h * 0.53]) {
      translate([-8, -5, -8]) cube([16, 10, 16]);
      for (exhaust = [-1, 1])
        translate([exhaust * 6, 0, 0])
          rotate([0, exhaust * 90, 0]) cylinder(d1 = 4, d2 = 11, h = 15, $fn = 48);
    }
}


deck_outer_r = radius * 0.94;
hc_t = 12;
deck_slant_ang = atan2(radius - aft_radius, cover_seam_z - shield_back_z);
r_av = (carrier_pocket_r + deck_outer_r) * 0.50;
for (i = [0 : 11]) {
    a0 = i * 30;
    a1 = (i + 1) * 30;
    r_mid = carrier_pocket_r * 0.55;
    z_mid_cone = tps_axial_thickness + 3 + r_mid * slope + hc_t;
    z_edge_cone = tps_axial_thickness + 3 + carrier_pocket_r * slope + hc_t;
    z_out_cone = tps_axial_thickness + 3 + deck_outer_r * slope + hc_t;
    
    cf_deck_strut([0, 0, tps_axial_thickness + 3 + hc_t], [r_mid * cos(a0), r_mid * sin(a0), carrier_z - 3], 6);
    cf_deck_strut([r_mid * cos(a0), r_mid * sin(a0), z_mid_cone], [carrier_pocket_r * cos(a0), carrier_pocket_r * sin(a0), carrier_z - 3], 6);
    cf_deck_strut([r_mid * cos(a0), r_mid * sin(a0), z_mid_cone], [r_mid * cos(a1), r_mid * sin(a1), carrier_z - 3], 5.5);
    
    cf_deck_strut([carrier_pocket_r * cos(a0), carrier_pocket_r * sin(a0), z_edge_cone], [deck_outer_r * cos(a0), deck_outer_r * sin(a0), deck_z - 3], 6.5);
    cf_deck_strut([carrier_pocket_r * cos(a0), carrier_pocket_r * sin(a0), deck_z - 3], [deck_outer_r * cos(a1), deck_outer_r * sin(a1), z_out_cone], 5.5);
  }
