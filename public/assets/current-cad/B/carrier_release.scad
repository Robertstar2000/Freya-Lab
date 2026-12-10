// ============================================================================
// FREYA CARRIER AVIONICS, INTEGRATED-TOP PANCAKE MORTAR & SIMPLIFIED RELEASE (LIVE SYNCED)
// File: freya-carrier-release-detail.scad | Config B (7 Probes)
// Requirements: FR-CAR-HW-001 (Full-Fill Bay H=567.7 mm), FR-CAR-HW-002 (Simplified Release + Actuator)
// Mortar Note : Integrated-Top Pancake DGB Mortar (Barrel Ø412 == Carrier OD x 127.3 mm, 15.0 L)
//               ejects cleanly through 3D-CF Top Ring WITH carrier; small top-side flange (Ø490 mm) seats on top of ring;
//               3x FEMALE LATCH FITTINGS on top face engage 3x MALE release mechanisms on bottom of Reentry Module (BCD Ø334 mm).
// Foam Volume : 26.35 L Rohacell-31 | Canopy: 2.00 m DGB
// ============================================================================
$fn = 96;
carrier_r = 206;
center_r = 70;
pitch_r = 136;
pocket_d = 104;
pocket_h = 559.7; // Proportionally increased full-fill bay depth (×1.82)
roof_t = 8;
mortar_od = 412;          // EXACT SAME external diameter as carrier (2 * carrier_r) to eject through top ring WITH carrier!
mortar_flange_od = 490; // Small top-side flange interfacing with TOP SIDE of 3D-CF Mating Ring
mortar_top_t = 8; // Integrated aerodynamic top lid & small top-side flange thickness
mortar_h = 127.3;       // Proportionally increased mortar height (15.0 L)
rem_latch_r = 167.0; // 3x Female Latch Fittings radius matching Reentry Module 3x Male Release Mechanisms
probe_count = 7;

module carrier_roof_shrouds_and_rabbit_ear_antennas() {
  // 8 mm 3D-printed CF-PEEK cutout roof + 3x integral 3D-printed CF shroud anchor loops (ZERO interior metal)
  translate([0, 0, pocket_h]) difference() {
    cylinder(r = carrier_r, h = roof_t);
    for (a = [30 : 60 : 330]) rotate([0, 0, a])
      translate([carrier_r * 0.72, 0, -1]) cylinder(d = 26, h = roof_t + 2, $fn = 3);
  }
  for (a = [0 : 120 : 240]) rotate([0, 0, a]) {
    translate([carrier_r * 0.90, 0, pocket_h - 4]) cylinder(d = 22, h = 4);
    translate([carrier_r * 0.90, 0, pocket_h + roof_t]) difference() {
      union() { cylinder(d = 20, h = 4); translate([-3, -6, 4]) cube([6, 12, 14]); }
      translate([-4, 0, 12]) rotate([0, 90, 0]) cylinder(d = 6, h = 10);
    }
  }
  color("#E879F9") for (s = [-1, 1]) {
    translate([s * (carrier_r * 0.92), 0, pocket_h + roof_t]) {
      cylinder(d = 10, h = 9);
      translate([0, 0, 9]) rotate([0, s * 38, 0]) cylinder(d = 1.6, h = 187);
    }
  }
}

module integrated_top_pancake_mortar_and_bare_pwb_bay() {
  // 100% 3D-Printed CF-PEEK Integrated-Top Pancake Mortar:
  // - Barrel OD (Ø412 mm) == Carrier OD (2 * carrier_r) so mortar ejects cleanly through 3D-CF Top Ring WITH carrier!
  // - Small outward top-side seating flange (Ø490 mm) rests on TOP SIDE of 3D-CF Mating Ring
  // - 3x FEMALE LATCH FITTINGS on top face @ 0, 120, 240 deg receive 3x MALE release mechanisms from bottom of Reentry Module!
  color("#334155") translate([0, 0, pocket_h + roof_t]) difference() {
    union() {
      cylinder(d = mortar_od, h = mortar_h); // Carrier-OD mortar barrel (ejects through top ring bore!)
      // Small outward seating flange on TOP SIDE ONLY interfacing with top side of 3D-CF Mating Ring
      translate([0, 0, mortar_h - mortar_top_t]) cylinder(d = mortar_flange_od, h = mortar_top_t);
      // 3x Female Latch Fitting collars on top surface of Integrated-Top Pancake Mortar (0, 120, 240 deg)
      for (a = [0 : 120 : 240]) rotate([0, 0, a])
        translate([rem_latch_r, 0, mortar_h - 14]) cylinder(d = 26, h = 16, $fn = 24);
    }
    translate([0, 0, 4]) cylinder(d = mortar_od - 6, h = mortar_h - mortar_top_t - 4);
    // Triangular weight-saving truss cutouts around mortar sidewall
    for (a = [0 : 15 : 345]) rotate([0, 0, a])
      translate([mortar_od / 2 - 4, 0, (mortar_h - mortar_top_t) * 0.45]) rotate([0, 90, 0]) cylinder(d = 24, h = 10, $fn = 3);
    // 12x Perimeter M3 releasable holes on small top-side flange matching 3D-CF Top Cover Mating Ring
    for (k = [0 : 11]) rotate([0, 0, k * 30])
      translate([mortar_flange_od / 2 - 6, 0, mortar_h - mortar_top_t - 1]) cylinder(d = 3.4, h = mortar_top_t + 2, $fn = 16);
    // 3x Female Latch Fitting bore cavities + chamfered lead-in for Reentry Module Male Release Pins
    for (a = [0 : 120 : 240]) rotate([0, 0, a]) translate([rem_latch_r, 0, mortar_h - 16]) {
      cylinder(d = 14.8, h = 19, $fn = 24); // Female receptacle bore
      translate([0, 0, 14]) cylinder(d1 = 14.8, d2 = 21, h = 5, $fn = 24); // Chamfered lead-in
    }
  }
  // 3D-Printed CF-PEEK perforated ejection sabot + central Pyro/High-Force Spring actuator seat
  color("#475569") translate([0, 0, pocket_h + roof_t + 4]) difference() {
    cylinder(d = mortar_od - 8, h = 5);
    for (a = [0 : 30 : 330]) rotate([0, 0, a])
      translate([mortar_od * 0.28, 0, -1]) cylinder(d = 24, h = 8, $fn = 3);
  }
  color("#F97316") translate([0, 0, pocket_h + roof_t + 9]) cylinder(d = 54, h = 24); // Pyro cartridge OR High-Force Spring seat
  // 4-Tier Stacked Circular 3D-Printed CF-PEEK Shelf Rack (Ø=2*center_r-12) w/ 4x Stacked Perimeter Standoff Legs
  // Fits cleanly inside Carrier Central Circular Bay (Ø140 mm); holds rectangular bare FR-4 PWBs + Battery Pack:
  rack_d = center_r * 2 - 12;
  tier_zs = [pocket_h * 0.14, pocket_h * 0.38, pocket_h * 0.60, pocket_h * 0.80];
  color("#1E293B") {
    // 4x circular perforated 3D-CF shelves (triangular lightening cutouts)
    for (tz = tier_zs) translate([0, 0, tz - 3.0]) difference() {
      cylinder(d = rack_d, h = 3.0, $fn = 48);
      for (a = [0 : 60 : 300]) rotate([0, 0, a])
        translate([rack_d * 0.32, 0, -1]) cylinder(d = rack_d * 0.22, h = 5.0, $fn = 3);
    }
    // 4x stacked vertical CF-PEEK perimeter standoff legs connecting all circular shelves
    for (a = [45 : 90 : 315]) rotate([0, 0, a])
      translate([rack_d / 2 - 5, 0, tier_zs[0] - 3]) cylinder(d = 6.0, h = (tier_zs[3] - tier_zs[0]) + 6, $fn = 16);
  }
  // Rectangular Bare FR-4 PWBs mounted atop the 4 stacked circular 3D-CF shelves:
  color("#15803D") {
    translate([-12, -10, tier_zs[3]]) cube([24, 20, 1.6]); // Tier 4 Top: Digital Altimeter bare PWB
    translate([-22.5, -9, tier_zs[2]]) cube([45, 18, 1.6]); // Tier 3: Probe Chute Release Controller bare PWB
    translate([-22, -12, tier_zs[1]]) cube([44, 24, 1.6]);  // Tier 2: 400 MHz UHF Radio Transmitter bare PWB
    translate([-28, -24, tier_zs[0]]) cube([56, 48, 22]);   // Tier 1 Bottom: Battery Pack + bare BMS PWB
  }
  color("#38BDF8") translate([-carrier_r, 0, tier_zs[3] + 1]) rotate([0, 90, 0]) cylinder(d = 3, h = carrier_r - 12);
}

module simplified_cf_release_with_trigger_actuator() {
  // SIMPLIFIED 3D-Printed CF-PEEK Single-Bar Release Latch + Visible Small Trigger Actuator (N=7x)
  // Eliminates multi-link bellcranks: one small micro linear solenoid actuator directly pulls the 3D-CF latch bar!
  translate([pitch_r, 0, 0]) {
    difference() {
      cylinder(d = pocket_d, h = pocket_h);
      translate([0, 0, -1]) cylinder(d = pocket_d - 4, h = pocket_h + 2);
    }
    // 3D-CF compliant wave-flexure ejection pad pushing probe aft (-Z) once unlatched
    translate([0, 0, pocket_h - 14]) cylinder(d = pocket_d - 12, h = 10);
    // Single simplified 3D-CF cutout pivot latch bar retaining probe rim (z = 34 mm)
    color("#1E293B") translate([pocket_d / 2 - 4, -5, 32]) difference() {
      cube([28, 10, 6]); // Single skeletonized 3D-CF latch arm
      translate([8, 2.5, -1]) cube([10, 5, 8]); // Weight-saving cutout
    }
    // PEEK pivot pin
    color("#94A3B8") translate([pocket_d / 2 + 6, 0, 29]) cylinder(d = 3.2, h = 12, $fn = 16);
    // Visible Small Trigger Actuator (compact micro linear solenoid / pull-pin actuator in 3D-CF cradle)
    color("#EF4444") translate([pocket_d / 2 + 22, 0, 35]) rotate([0, 90, 0]) cylinder(d = 11, h = 20, $fn = 24);
    color("#F59E0B") translate([pocket_d / 2 + 16, 0, 35]) rotate([0, 90, 0]) cylinder(d = 3.0, h = 8, $fn = 16); // Trigger plunger pin
    translate([pocket_d / 2 + 2, 0, 6]) cylinder(d = 6, h = 10); // 3D-CF drogue lanyard loop
  }
}

color("#334155") carrier_roof_shrouds_and_rabbit_ear_antennas();
integrated_top_pancake_mortar_and_bare_pwb_bay();
simplified_cf_release_with_trigger_actuator();
