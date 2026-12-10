// FREYA · Ten-nozzle reentry-module geometry detail · Config B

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

rcs_10jet_attitude_system(334, 245);
