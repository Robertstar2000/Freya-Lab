// ============================================================================
// FREYA INTEGRATED-TOP PANCAKE MORTAR — 120-DEGREE CUTAWAY MODEL (LIVE SYNCED)
// Config B | Carrier-OD Matched Ø412.0 x 127.3 mm (Volume 15.00 L)
// Shows: Internal Accordion-Pleated 2000 mm DGB Parachute Canopy,
//        Coiled Braided Kevlar Shroud Packs (16x lines, ~3400 mm ea),
//        3x Integral 3D-CF Shroud Anchor Loops + Central Swivel Bridle,
//        Perforated 3D-CF Sabot Pusher Plate, Central Pyro/Spring Breech,
//        Slim Top-Side Ring Seating Flange (Ø490.0 mm, 12x M3),
//        and 3x Top Female REM Latch Receptacles (BCD Ø334.0 mm).
// ============================================================================

cutaway_deg = 120; // Set to 0 for full closed 360-deg housing, 120 or 180 for cutaway inspection
mortar_od = 412.00;       // Matches Carrier OD -> ejects cleanly through 3D-CF top ring
mortar_r = mortar_od / 2;
mortar_h = 127.30;
wall_t = 6.0;
flange_od = 490.00; // Small top-side flange seating on 3D-CF Mating Ring
flange_r = flange_od / 2;
flange_t = 8.00;
rem_latch_bcd_r = 167.00;                     // 3x Female REM latch fittings @ 0, 120, 240 deg
breech_od = 58.0;
breech_h = 34.0;
sabot_z = 22.0;
sabot_t = 5.0;
canopy_r = mortar_r - 36.0;                                    // Leaves annular perimeter channel for coiled Kevlar shrouds
canopy_z0 = sabot_z + sabot_t + 3.0;
canopy_h = mortar_h - canopy_z0 - 18.0;
pleat_layers = 9;
shroud_channel_r = mortar_r - 20.0;
$fn = 96;

module cutaway_wedge(ang = cutaway_deg) {
  if (ang > 0) {
    translate([0, 0, -5])
      linear_extrude(height = mortar_h + 40)
        polygon([
          [0, 0],
          [flange_r * 1.4, -flange_r * 1.4 * tan(ang / 2)],
          [flange_r * 1.4,  flange_r * 1.4 * tan(ang / 2)]
        ]);
  }
}

module cf_mortar_barrel_and_flange() {
  difference() {
    union() {
      // Main Carrier-OD 3D-printed CF-PEEK barrel
      cylinder(r = mortar_r, h = mortar_h);
      // Small outward top-side seating flange interfacing with 3D-CF Mating Ring top face
      translate([0, 0, mortar_h - flange_t])
        cylinder(r = flange_r, h = flange_t);
    }
    // Hollow internal parachute & shroud pack chamber
    translate([0, 0, 7.0])
      cylinder(r = mortar_r - wall_t, h = mortar_h - 14.0);
    // 12x M3 countersunk screw holes on top seating flange
    for (i = [0 : 11]) rotate([0, 0, i * 30])
      translate([mortar_r + (flange_r - mortar_r) * 0.55, 0, mortar_h - flange_t - 1])
        cylinder(d = 3.4, h = flange_t + 2);
    // 12x triangular isogrid weight-relief windows around outer barrel
    for (i = [0 : 11]) rotate([0, 0, i * 30 + 15])
      translate([mortar_r - wall_t - 2, 0, mortar_h * 0.45])
        rotate([0, 90, 0]) cylinder(r = mortar_h * 0.22, h = wall_t + 4, $fn = 3);
  }
}

module three_female_rem_latches() {
  // 3x metallic-lined female latch receptacles on top lid receiving REM bottom male pins
  for (a = [0 : 120 : 240]) rotate([0, 0, a])
    translate([rem_latch_bcd_r, 0, mortar_h - 8]) {
      difference() {
        union() {
          cylinder(d = 46, h = 14);
          translate([0, 0, 10]) cylinder(d1 = 46, d2 = 38, h = 5);
        }
        translate([0, 0, 3]) cylinder(d = 24, h = 14); // Female tapered bore for REM male pin
        translate([0, 0, 8]) cylinder(d = 31, h = 3.5); // Ball-lock detent groove
      }
    }
}

module central_pyro_spring_breech() {
  // Dual-mode gas-generator / high-force helical spring ejection breech at floor center
  color("#991B1B") translate([0, 0, 5]) difference() {
    cylinder(d = breech_od, h = breech_h);
    translate([0, 0, 6]) cylinder(d = breech_od - 14, h = breech_h);
  }
  // Internal ejection spring coils
  color("#CBD5E1") for (z = [10 : 4.5 : breech_h - 2])
    translate([0, 0, z]) rotate_extrude() translate([14, 0, 0]) circle(d = 3.2, $fn = 16);
}

module perforated_cf_sabot_plate() {
  color("#334155") translate([0, 0, sabot_z]) difference() {
    cylinder(r = canopy_r + 6, h = sabot_t);
    translate([0, 0, -1]) cylinder(d = breech_od + 2, h = sabot_t + 2);
    for (a = [0 : 30 : 330]) rotate([0, 0, a])
      translate([canopy_r * 0.62, 0, -1]) cylinder(d = 12, h = sabot_t + 2);
  }
}

module pleated_dgb_parachute_canopy() {
  // Accordion-folded bright aerospace-orange 2000 mm Disk-Gap-Band canopy
  layer_h = canopy_h / pleat_layers;
  color("#EA580C") for (k = [0 : pleat_layers - 1]) {
    z_l = canopy_z0 + k * layer_h;
    r_outer = canopy_r - (k % 2 == 0 ? 0 : 7);
    translate([0, 0, z_l]) difference() {
      cylinder(r = r_outer, h = layer_h * 0.86);
      translate([0, 0, -0.5]) cylinder(d = breech_od + 4, h = layer_h + 1);
    }
  }
}

module coiled_kevlar_shrouds_and_anchors() {
  // Neatly coiled yellow braided Kevlar shroud packs stowed in outer annular channel
  color("#EAB308") {
    for (layer = [0 : 4]) {
      z_c = 14 + layer * ((mortar_h - 32) / 4);
      for (ring = [0 : 2]) {
        r_c = shroud_channel_r - 6 + ring * 5.2;
        translate([0, 0, z_c])
          rotate_extrude() translate([r_c, 0, 0]) circle(d = 4.2, $fn = 16);
      }
    }
    // 3x upper riser bridles converging from 3D-CF anchor loops to central swivel knot
    for (a = [0 : 120 : 240]) rotate([0, 0, a]) {
      hull() {
        translate([shroud_channel_r - 8, 0, mortar_h - 20]) sphere(d = 6.5, $fn = 16);
        translate([0, 0, mortar_h - 13]) sphere(d = 9.0, $fn = 16);
      }
    }
  }
  // 3x integral 3D-CF shroud anchor loops on inner upper rim
  color("#1E293B") for (a = [0 : 120 : 240]) rotate([0, 0, a])
    translate([shroud_channel_r - 10, 0, mortar_h - 22])
      rotate([90, 0, 0]) difference() {
        cylinder(d = 18, h = 7, center = true);
        cylinder(d = 9, h = 9, center = true);
      }
}

// Render Cutaway Assembly
difference() {
  union() {
    color("#27272A") cf_mortar_barrel_and_flange();
    color("#64748B") three_female_rem_latches();
  }
  cutaway_wedge(cutaway_deg);
}
difference() {
  union() {
    perforated_cf_sabot_plate();
    pleated_dgb_parachute_canopy();
  }
  cutaway_wedge(cutaway_deg);
}
// Keep breech and perimeter coiled shrouds + riser knot clearly visible in cutaway
central_pyro_spring_breech();
difference() {
  coiled_kevlar_shrouds_and_anchors();
  cutaway_wedge(max(0, cutaway_deg - 28)); // Slight proud overhang of coiled shrouds at cut face
}
