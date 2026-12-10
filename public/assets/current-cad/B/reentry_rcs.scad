// FREYA · Ten-nozzle reentry-module geometry detail · Config B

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

rcs_10jet_attitude_system(334, 245);
