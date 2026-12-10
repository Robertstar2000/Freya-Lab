// ============================================================================
// FREYA EXPENDABLE REENTRY MODULE — 3× MALE RELEASE LATCHES & PROPULSION (LIVE SYNCED)
// File: freya-reentry-module-detail.scad | Config B (2031 expanded science mission)
// Interface: 3x Male Release Mechanisms @ 0, 120, 240 deg (BCD 334.0 mm)
//            mating directly into 3x Female Latch Fittings on top of Integrated-Top Pancake Mortar!
// Cold-Gas N2: 38.66 g (0.1681 L, Needed + 20% Margin + 20 bar Heel)
// De-Orbit Motor: Throttlable N2O/HTPB Hybrid | dv=103.4 m/s | m_prop=1.380 kg
// ============================================================================
$fn = 96;
mod_d = 334;
mod_h = 245;
latch_bcd = 334.0; // Matches 3x Female Latch Fittings on top of Integrated-Top Pancake Mortar
tank_d = 44.6;
tank_l = 90.8;
tank_offset = mod_d * 0.28;

module rem_3pt_male_release_mechanisms() {
  // Lower triangular base ring + 3x MALE RELEASE MECHANISMS @ 0, 120, 240 deg (BCD 334.0 mm)
  // Protrude downward from bottom of Reentry Module into 3x Female Latch Fittings on top of Pancake Mortar!
  R = latch_bcd / 2;
  difference() {
    cylinder(d = mod_d + 6, h = 14);
    translate([0, 0, -1]) cylinder(d = mod_d - 22, h = 16);
  }
  for (a = [0 : 120 : 240]) rotate([0, 0, a]) translate([R, 0, 0]) {
    // Upper actuator housing seated on bottom triangular vertex node
    color("#F59E0B") translate([0, 0, 0]) cylinder(d = 24, h = 14, $fn = 24);
    // Downward-protruding MALE release latch probe/pin with chamfered lead-in tip & locking collar
    color("#E2E8F0") {
      translate([0, 0, -14]) cylinder(d = 14, h = 14, $fn = 24);
      translate([0, 0, -19]) cylinder(d1 = 9, d2 = 14, h = 5, $fn = 24); // Chamfered lead-in nose
    }
    // Spring-plunger kick-off pusher beside each male latch
    color("#34D399") translate([-14, 0, -6]) cylinder(d = 6, h = 10, $fn = 16);
  }
}

module strut_between(p1, p2, d = 10) {
  hull() {
    translate(p1) sphere(d = d);
    translate(p2) sphere(d = d);
  }
}

module triangular_3square_space_frame() {
  // Equilateral triangular top profile (vertices @ 0, 120, 240 deg) + 3 square X-braced truss bays per wall
  R = mod_d / 2;
  z0 = 14;
  z1 = mod_h;
  for (i = [0 : 2]) {
    a0 = i * 120;
    a1 = (i + 1) * 120;
    v0 = [R * cos(a0), R * sin(a0)];
    v1 = [R * cos(a1), R * sin(a1)];
    // 3 square X-braced bays along each triangular face
    for (b = [0 : 2]) {
      f0 = b / 3;
      f1 = (b + 1) / 3;
      p0 = [v0[0] + (v1[0] - v0[0]) * f0, v0[1] + (v1[1] - v0[1]) * f0];
      p1 = [v0[0] + (v1[0] - v0[0]) * f1, v0[1] + (v1[1] - v0[1]) * f1];
      strut_between([p0[0], p0[1], z0], [p1[0], p1[1], z0], 10); // Bottom chord
      strut_between([p0[0], p0[1], z1], [p1[0], p1[1], z1], 10); // Top chord
      strut_between([p0[0], p0[1], z0], [p0[0], p0[1], z1], 10); // Vertical post
      strut_between([p0[0], p0[1], z0], [p1[0], p1[1], z1], 7);  // X-brace +
      strut_between([p1[0], p1[1], z0], [p0[0], p0[1], z1], 7);  // X-brace -
    }
    // Y-spider radial tie from triangle vertex to central motor thrust ring
    strut_between([v0[0], v0[1], 28], [0, 0, 28], 11);
  }
}

module bare_pwb_cots_avionics_deck() {
  // Unenclosed International COTS Bare FR-4 PWBs mounted on 3D-printed CF-PEEK cutout hex standoffs + silicone grommets (zero metal)
  // Raspberry Pi Zero 2 W (65x30x1.6mm), 9-DOF MEMS IMU (28x28x1.6mm), 400MHz UHF XCVR (44x24x1.6mm)
  color("#15803D") {
    translate([-32.5, -15, 22]) cube([65, 30, 1.6]); // RPi Zero 2 W bare FR-4 PWB
    translate([42, -14, 22]) cube([28, 28, 1.6]);    // 9-DOF MEMS IMU bare FR-4 PWB
    translate([-82, -12, 22]) cube([44, 24, 1.6]);   // 400 MHz UHF Transponder bare FR-4 PWB
  }
  color("#1E293B") for (sx = [-28, 28]) for (sy = [-11, 11])
    translate([sx, sy, 14]) cylinder(d = 4.5, h = 8, $fn = 6); // 3D-printed CF-PEEK hex standoffs + PEEK lock pins
}

module structural_support_struts_and_camera() {
  // Explicit tubular support struts tying triangular space frame to:
  // (1) central de-orbit engine, (2) 180-deg opposed N2 COPVs, (3) integrated RCS gussets, (4) optical camera mount
  R = mod_d / 2;
  // 1. 6x Upper & Lower A-Frame Engine Thrust Struts
  for (a = [0 : 60 : 300]) {
    r_out = (a % 120 == 0) ? R * 0.92 : R * 0.50;
    strut_between([r_out * cos(a), r_out * sin(a), 14], [mod_d * 0.18 * cos(a), mod_d * 0.18 * sin(a), 46], 7);
    strut_between([r_out * cos(a), r_out * sin(a), mod_h], [mod_d * 0.18 * cos(a), mod_d * 0.18 * sin(a), 32 + mod_h * 0.58], 7);
  }
  // 2. 180-deg Balanced N2 COPV Tie-Back Struts (90 deg & 270 deg, x = 0 for strict mass balance)
  for (s = [-1, 1]) {
    strut_between([-R * 0.48, s * tank_offset, 50], [0, s * tank_offset, 50], 6.5);
    strut_between([R * 0.36, s * (tank_offset - 18), 50], [0, s * tank_offset, 50], 6.5);
    strut_between([-R * 0.48, s * tank_offset, 34 + tank_l * 0.72], [0, s * tank_offset, 34 + tank_l * 0.72], 6.5);
  }
  // 3. Optical Navigation & Separation Camera Mount on 180-deg chord (-X flat face)
  color("#E879F9") {
    strut_between([-R * 0.50, 0, mod_h], [-R * 0.58, 0, mod_h - 24], 6);
    strut_between([-R * 0.50, 0, mod_h - 38], [-R * 0.58, 0, mod_h - 24], 6);
    translate([-R * 0.64, -12, mod_h - 34]) cube([16, 24, 22]); // Anodized Al-7075 L-bracket + bare CMOS PWB
    translate([-R * 0.74, 0, mod_h - 23]) rotate([0, -90, 0]) cylinder(d = 12, h = 12); // Optical lens barrel
  }
}

module thrust_spider_and_motor() {
  // Central motor thrust collar rings + motor casing + graphite/phenolic bell nozzle
  translate([0, 0, 24]) cylinder(d = mod_d * 0.40, h = 16);
  translate([0, 0, 32 + mod_h * 0.56]) cylinder(d = mod_d * 0.38, h = 8);
  translate([0, 0, 32]) {
    cylinder(d = mod_d * 0.34, h = mod_h * 0.62);
    translate([0, 0, mod_h * 0.62])
      cylinder(d1 = mod_d * 0.14, d2 = mod_d * 0.30, h = 38);
  }
}

module dual_copv_saddles_and_manifold() {
  // Strictly 180-deg separated N2 COPV tanks at 90 deg (+Y) and 270 deg (-Y), x = 0 for CG balance
  for (s = [-1, 1]) {
    translate([0, s * tank_offset, 34]) {
      difference() {
        translate([-tank_d * 0.58, -tank_d * 0.58, 0]) cube([tank_d * 1.16, tank_d * 1.16, 12]);
        translate([0, 0, 6]) cylinder(d = tank_d + 1.5, h = 14);
      }
      color("#38BDF8") translate([0, 0, tank_d / 2 + 8]) hull() {
        sphere(d = tank_d);
        translate([0, 0, max(1, tank_l - tank_d)]) sphere(d = tank_d);
      }
    }
  }
  // High-pressure Ti manifold + dual-stage regulator (200 -> 4 bar) + fill/drain port
  color("#94A3B8") translate([0, 0, 34 + tank_l + 10]) {
    rotate([90, 0, 0]) cylinder(d = 5, h = tank_offset * 2, center = true);
    cube([26, 20, 16], center = true); // Regulator & transducer block
  }
}

// Existing gusset supports remain on the detached module.
for (a = [0 : 120 : 240]) rotate([0, 0, a]) {
  strut_between([mod_d / 2, 0, mod_h * 0.34], [mod_d / 2 + 6, 0, mod_h * 0.46], 5);
  strut_between([mod_d / 2, 0, mod_h * 0.68], [mod_d / 2 + 6, 0, mod_h * 0.58], 5);
}

// Ten cold-gas attitude-control nozzle envelopes. Count is the governing baseline.
// Positions/orientations of the two additional nozzles are provisional; no
// clearance, plume, valve allocation or three-axis performance is certified.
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
  // Nozzles 7–8: existing mirrored tangential stations.
  for (s = [-1, 1])
    translate([0, s * (module_d / 2 + 2), module_h * 0.53]) {
      translate([-8, -5, -8]) cube([16, 10, 16]);
      rotate([0, -90, 0]) translate([0, 0, 6]) cylinder(d1 = 4, d2 = 11, h = 15, $fn = 48);
    }
  // Nozzles 9–10: provisional mirrored upper shoulders, axes parallel to +Z.
  for (s = [-1, 1])
    translate([0, s * (module_d / 2 + 2), module_h * 0.78]) {
      translate([-7, -6, -7]) cube([14, 12, 9]);
      cylinder(d1 = 4, d2 = 11, h = 15, $fn = 48);
    }
}


color("#64748B") rem_3pt_male_release_mechanisms();
color("#94A3B8") triangular_3square_space_frame();
structural_support_struts_and_camera();
bare_pwb_cots_avionics_deck();
color("#DC2626") thrust_spider_and_motor();
dual_copv_saddles_and_manifold();
color("#38BDF8") rcs_10jet_attitude_system(mod_d, mod_h);
