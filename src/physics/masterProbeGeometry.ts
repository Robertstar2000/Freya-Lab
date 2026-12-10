import type { ScadGeometryParams } from '../types/freya';
import { VIALS } from './masterPressureAssay';

// Dec 10 pitch slide 8 and its appendix (slide 12), using the R06 dry rotor
// drawing as geometry evidence. All inferred axial/packaging dimensions are
// concept placements only. No tolerances, flight closure or sensor CAD claimed.
export const MASTER_PROBE = {
  length: 298, pitchRadius: 22.9, vialOD: 10.8, vialID: 9.5,
  vialDepth: 60.5, vialFloor: 1.6, vialBottom: 139.9, allocationCc: 4,
  nominalRotorHeight: 66.1, gearTeeth: 76,
} as const;
export const MASTER_PROBE_VISUAL_MAP = [
  { label: 'Clamshell seam and penetration head', detail: 'Separate fixed shell halves with mating lips, interior rails and captive fastener heads. The tapered nose has an intake spigot, shoulder collar and three radial lugs.' },
  { label: 'Centerline auger and lower supports', detail: 'A ribbon-shaped flight on the auger shaft, a guide sleeve, and lower support bulkheads follow the cutaway.' },
  { label: 'Carousel drive and index gear', detail: 'Lower cylindrical housing, ribbed upper support, offset motor and pinion below an indexed 76-tooth reference ring. Tooth fit and motor placement are conceptual.' },
  { label: 'Twelve upright 4 cc vials', detail: 'Five D/L pairs, formate and null. Hollow barrels with rolled rims, lower support plate and small external ID tabs match the cutaway.' },
  { label: 'Individual lids, MEMS and sonic transducers', detail: 'Separate stepped lids, sealing rings and MEMS packages on a guided lift assembly. Each under-vial disc estimates mass by resonance during filling, then mixes the sealed vial.' },
  { label: 'Scraper, brush and lift drive', detail: 'A fixed rectangular scraper, separate brush with bristle rows, and an offset lift actuator. Working clearances remain open.' },
  { label: 'Avionics, packed chute and twin antenna coils', detail: 'Board standoffs, packages, headers and wire routing sit below a stepped chute canister. Two wound antenna coils on supports flank the canister.' },
] as const;

export function getMasterProbeGeometry(scad: ScadGeometryParams) {
  const p = MASTER_PROBE;
  const count = VIALS.length;
  const pitchDeg = 360 / count;
  const activeIndex = ((Math.trunc(scad.carouselIndex) % count) + count) % count;
  const vialHeight = p.vialDepth + p.vialFloor;
  const vialTop = p.vialBottom + vialHeight;
  const length = scad.probeLowerLengthMm + scad.probeUpperLengthMm;
  const shoulderZ = scad.probeLowerLengthMm + 24;
  return {
    ...p, length, count, pitchDeg, activeIndex, vialHeight, vialTop,
    lowerOD: scad.probeLowerDiameterMm, upperOD: scad.probeUpperDiameterMm,
    shoulderZ, noseZ: scad.probeNoseLengthMm,
    sealLift: scad.probeKinematicState === 'sealed' || scad.probeKinematicState === 'stowed' ? 0 : 12,
    driveZ: 114, avionicsZ: length - 62, chuteZ: length - 23,
    brushZ: vialTop + 2, scraperZ: scad.scraperZMm, augerTipZ: scad.probeKinematicState === 'full_depth' ? -scad.augerStrokeMm : 0,
    vialCenters: VIALS.map((label, i) => {
      const a = ((i-activeIndex)*pitchDeg) * Math.PI / 180;
      return {x:p.pitchRadius*Math.cos(a),y:p.pitchRadius*Math.sin(a),id:i+1,label};
    }),
    capacityCc: Math.PI*(p.vialID/2)**2*p.vialDepth/1000,
    adjacentGap: 2*p.pitchRadius*Math.sin(Math.PI/count)-p.vialOD,
  };
}

export function masterProbeScad(scad: ScadGeometryParams, detail = false) {
  const g=getMasterProbeGeometry(scad);
  return `// FREYA 2029 twelve-vial precursor · Dec 10 pitch slides 8 / 12 and R06 dry rotor
// Concept CAD only. Nominal working allocation 4 cc; cylindrical bore capacity ${g.capacityCc.toFixed(3)} cc.
// Slide 8 photoreal and slide 12 annotated visuals inform the modeled features.
// Hardware details, wiring, axial placements and fits are illustrative, not a fabrication release.
// Each independent vial: weigh by resonance during fill, then mix after resealing with the SAME piezo disc;
// separate lid MEMS reads pressure afterwards.
// Assignments: ${VIALS.map((v,i)=>`${i+1} ${v}`).join(' | ')}
$fn=52;
view="${detail ? 'mechanisms' : 'section'}"; // [section,assembled,mechanisms,carousel,plan]
vial_count=${g.count};
index_position=${g.activeIndex}; // [0:11]
pitch_radius=${g.pitchRadius};
vial_od=${g.vialOD};
vial_id=${g.vialID};
vial_depth=${g.vialDepth};
vial_floor=${g.vialFloor};
vial_z=${g.vialBottom};
vial_h=vial_depth+vial_floor;
rim_z=vial_z+vial_h;
scraper_z=${g.scraperZ};
seal_lift=${g.sealLift}; // [0:20]
length=${g.length};
lower_od=${g.lowerOD};
upper_od=${g.upperOD};
shoulder_z=${g.shoulderZ};
nose_z=${g.noseZ};
auger_tip_z=${g.augerTipZ};
auger_d=${scad.augerDiameterMm};
rotor_r=pitch_radius+vial_od/2+1;
assert(vial_count==12 && 2*pitch_radius*sin(180/vial_count)>vial_od,"12 positions must not overlap");
assert(rotor_r<lower_od/2-2,"Dry rotor must fit the lower shell");
module stations(index=0) {
  for(i=[0:vial_count-1]) rotate([0,0,(i-index)*360/vial_count]) translate([pitch_radius,0,0]) children();
}
module ring(od,id,h) {
  difference() { cylinder(d=od,h=h); translate([0,0,-.05]) cylinder(d=id,h=h+.1); }
}
module screw_head(d=3.2,h=1.1) {
  color("#c2b7a2") difference(){
    cylinder(d=d,h=h,$fn=18);
    translate([0,0,h-.38]) cylinder(d=d*.44,h=.45,$fn=6);
  }
}
module vial() {
  color("#de9b43") difference() {
    union(){
      cylinder(d=vial_od,h=vial_h);
      translate([0,0,vial_h-1.5]) cylinder(d1=vial_od-.3,d2=vial_od+.25,h=1.05);
      translate([0,0,vial_h-.46]) cylinder(d=vial_od+.25,h=.46);
    }
    translate([0,0,vial_floor]) cylinder(d=vial_id,h=vial_depth+.2);
  }
  color("#c9c6ba") translate([vial_od/2-.05,-.7,vial_h*.45]) cube([.17,1.4,4.3]);
}
module sonic_disc() {
  color("#426d86") cylinder(d=8.6,h=.48);
  color("#56bfdc") translate([0,0,.44]) cylinder(d=7.6,h=1.16);
}
module rotor_disc(z) {
  color("#96816a") translate([0,0,z]) difference(){
    cylinder(r=rotor_r,h=1.6);
    translate([0,0,-.2]) cylinder(d=20,h=2);
    stations() translate([0,0,-.2]) cylinder(d=vial_id,h=2);
    for(a=[0:60:300]) rotate([0,0,a]) translate([11.6,0,-.2]) cylinder(d=6.8,h=2);
  }
}
module ring_gear(teeth=76) {
  color("#b8894b") difference(){
    union(){
      cylinder(r=pitch_radius+3,h=2);
      for(k=[0:teeth-1]) rotate([0,0,k*360/teeth]) translate([pitch_radius+2.55,-.40,0]) cube([1.15,.8,2]);
    }
    translate([0,0,-.2]) cylinder(d=20,h=2.4);
  }
}
module rotor(){
  rotor_disc(vial_z+.1);
  rotor_disc(rim_z-20);
  color("#957c62") translate([0,0,vial_z-4.4]) ring(25.5,20,5.2);
  translate([0,0,vial_z-4]) rotate([0,0,-index_position*360/vial_count])
    ring_gear(${MASTER_PROBE.gearTeeth});
  stations(index_position) {
    translate([0,0,vial_z]) vial();
    translate([0,0,vial_z-1.9]) sonic_disc();
  }
}
module lifted_seal(){
  translate([0,0,seal_lift]) {
    // Skeletal common plate with a relieved active-station underside.
    color("#b9c7d4") translate([0,0,rim_z+1.2]) difference(){
      ring(2*rotor_r,16,2.2);
      stations() translate([0,0,1.4]) cylinder(d=5.3,h=1.0);
      for(a=[15:60:315]) rotate([0,0,a]) translate([14,0,-.1]) cylinder(d=5.5,h=2.5);
    }
    for(s=[-1,1]) color("#9ca9b6") translate([s*18,-23,rim_z+1.2]) ring(5,2.4,4.5);
    stations() {
      color("#a2a1a0") translate([0,0,rim_z]) cylinder(d1=vial_od-.2,d2=vial_od-1.15,h=1.3);
      color("#36434b") translate([0,0,rim_z-.32]) ring(vial_id+.28,vial_id-1,.36);
      color("#567967") translate([-2.3,-2.0,rim_z+3.35]) cube([4.6,4,1.25]);
      color("#cdd3d0") translate([-1.3,-1.3,rim_z+4.55]) cube([2.6,2.6,.25]);
    }
  }
}
module shell_blank(){
  difference(){
    rotate_extrude() polygon([
      [lower_od/2-2,nose_z],[lower_od/2,nose_z],
      [lower_od/2,shoulder_z-3],[upper_od/2,shoulder_z+3],[upper_od/2,length-2],
      [upper_od/2-2,length],[upper_od/2-2.5,length-.8],[upper_od/2-2.5,shoulder_z+4],
      [lower_od/2-2,shoulder_z-2]
    ]);
    // Screw counterbores along both service edges.
    for(s=[-1,1], z=[shoulder_z+9,length-9])
      translate([s*(upper_od/2-3.3),0,z]) rotate([90,0,0]) cylinder(d=2.4,h=12,center=true);
  }
}
module shell_half(side){
  intersection(){
    union(){
      color("#475460") shell_blank();
      // Interior seam rails/lips sit inside the skin and stop below the crown.
      for(s=[-1,1]) {
        color("#66747a") translate([s*(upper_od/2-3.7)-1.6,-2,shoulder_z+4]) cube([3.2,4,length-shoulder_z-9]);
        color("#66747a") translate([s*(lower_od/2-2.5)-.7,-1.5,nose_z+8]) cube([1.4,3,shoulder_z-nose_z-15]);
      }
    }
    if(side<0) translate([-upper_od,-upper_od,nose_z-.1]) cube([2*upper_od,upper_od-.28,length]);
    else translate([-upper_od,.28,nose_z-.1]) cube([2*upper_od,upper_od,length]);
  }
}
module cutaway_shell(){
  shell_half(-1);
  if (view=="assembled") shell_half(1);
  else for(s=[-1,1], z=[shoulder_z+9,length-9])
    translate([s*(upper_od/2-4.25),-.75,z]) rotate([-90,0,0]) screw_head(3.1,.8);
}
module nose_and_auger(){
  color("#736e65") difference(){
    union(){
      cylinder(d=18,h=5);
      translate([0,0,4.9]) cylinder(d1=18,d2=lower_od,h=nose_z-4.8);
      translate([0,0,nose_z-2.75]) cylinder(d=lower_od+.9,h=4.5);
      translate([0,0,nose_z+1.65]) cylinder(d=lower_od-4,h=4.4);
      for(a=[0:120:240]) rotate([0,0,a]) rotate([90,0,0]) linear_extrude(height=5.2,center=true)
        polygon([[lower_od/2-8,nose_z-14],[lower_od/2+9,nose_z-5],[lower_od/2+9,nose_z+1.7],[lower_od/2-1,nose_z+5]]);
    }
    translate([0,0,-1]) cylinder(d=auger_d+2,h=nose_z+8);
    for(a=[0:120:240]) rotate([0,0,a])
      translate([lower_od/2+5.7,0,nose_z-5.5]) cylinder(d=2.3,h=8);
  }
  for(a=[0:120:240]) rotate([0,0,a])
    translate([lower_od/2+5.7,0,nose_z+.5]) screw_head(2.65,1);
  color("#adb6b8") {
    translate([0,0,auger_tip_z]) cylinder(d=auger_d*.54,h=rim_z+2-auger_tip_z);
    flight_h=rim_z-16-auger_tip_z;
    translate([0,0,auger_tip_z+1]) linear_extrude(height=flight_h,twist=-flight_h*17,slices=ceil(flight_h*1.8))
      translate([auger_d*.20,-.85]) polygon([[0,0],[auger_d*.30,.25],[auger_d*.30,1.4],[0,1.7]]);
  }
}
module drive_and_bearings(){
  drive_z=${g.driveZ};
  // Stepped support drum and bearing bore; support ribs and fasteners from the longitudinal concept.
  color("#817669") translate([0,0,drive_z-11]) ring(lower_od-5,auger_d+2.5,15);
  color("#a9a28f") translate([0,0,drive_z+3.9]) ring(lower_od-6,auger_d+2.1,2.8);
  color("#67655d") translate([0,0,drive_z-13.5]) ring(lower_od-5.7,auger_d+2.5,2.8);
  color("#b0a895") translate([0,0,drive_z+6.6]) ring(18,auger_d+1.6,7);
  for(a=[0:90:270]) rotate([0,0,a]) {
    translate([lower_od/2-5.1,0,drive_z+6.64]) screw_head(2.4,.75);
    color("#857b6b") translate([13,-1.5,drive_z+6.4]) cube([5.2,3,7.4]);
  }
  color("#9a6144") translate([0,-26.5,drive_z+7]) cylinder(d=7.1,h=13);
  color("#aa9f82") translate([0,-26.5,drive_z+19.9]) cylinder(d=5.1,h=2);
  color("#acaaa1") translate([0,-26.5,drive_z+21.8]) cylinder(d=2,h=vial_z-drive_z-21.4);
  color("#cfab65") translate([0,-28.2,vial_z-4]) {
    cylinder(d=3.7,h=2,$fn=18);
    for(a=[0:30:330]) rotate([0,0,a]) translate([1.75,-.21,0]) cube([.32,.42,2]);
  }
}
module sample_tools(){
  // Lift guides behind the carousel, not through the vial cavities.
  for(s=[-1,1]){
    color("#969a8d") translate([s*18,-23,rim_z-2.5]) cylinder(d=2,h=21.8);
    color("#635847") translate([s*18,-23,rim_z-2.5]) cylinder(d=3.9,h=2.2);
  }
  color("#8b7361") translate([-26,-8,rim_z+2]) cylinder(d=5.2,h=10);
  color("#b6b4a6") translate([-26,-8,rim_z+12]) cylinder(d=2.2,h=5);
  color("#c6a367") translate([5,-3.4,scraper_z]) cube([pitch_radius+1,6.8,.9]); // fixed one-vial scraper
  color("#a99470") translate([pitch_radius+5.5,-3.4,scraper_z-.2]) cube([1.2,6.8,4]);
  rotate([0,0,60]) {
    color("#a4835a") translate([pitch_radius-4,-2,rim_z+2]) cube([8,4,1.2]);
    color("#c19b64") for(i=[0:6],j=[0:1]) translate([pitch_radius-3.6+i*1.15,-1+2*j,rim_z+.35])
      cylinder(d=.54,h=1.75,$fn=8);
  }
}
module cable_run(points,d=1) {
  for(i=[0:len(points)-2]) hull(){
    translate(points[i]) sphere(d=d,$fn=10);
    translate(points[i+1]) sphere(d=d,$fn=10);
  }
}
module avionics_and_chute(){
  board_z=${g.avionicsZ}; chute_z=${g.chuteZ}; board_y=-8;
  color("#357b63") translate([-27,board_y-1.7,board_z]) cube([54,1.7,29]);
  for(s=[-1,1], zz=[3,26]) {
    color("#a79b75") translate([s*23,board_y-1.7,board_z+zz]) rotate([90,0,0]) cylinder(d=3.8,h=5.3);
    translate([s*23,board_y,board_z+zz]) rotate([-90,0,0]) screw_head(2.3,.6);
  }
  // IC packages, related passives and two keyed header rows face the open service side.
  for(chip=[[-15,9,8,10],[3,8,13,12],[-4,20,7,4]])
    color("#353d40") translate([chip[0],board_y-.05,board_z+chip[1]]) cube([chip[2],1.25,chip[3]]);
  color("#e5b45e") for(s=[-1,1],i=[0:12])
    translate([s*19,board_y,board_z+5+1.45*i]) cube([1.1,.52,.55]);
  color("#b7a992") for(i=[0:6])
    translate([-16+5.3*i,board_y,board_z+23.7]) cube([2.2,.72,1.1]);
  color("#ded0a7") for(xp=[-14,14]) translate([xp-4,board_y-.03,board_z+.7]) cube([8,2.3,2.4]);
  color("#9a6145") cable_run([[-18,board_y+2,board_z+1],[-29,-12,board_z-2],[-29,-14,rim_z+16]],.98);
  color("#c69f59") cable_run([[18,board_y+2,board_z+1],[29,-12,board_z-2],[29,-14,rim_z+17]],.98);
  color("#837c70") translate([0,0,chute_z]) cylinder(d=32,h=11);
  color("#b2a797") translate([0,0,chute_z+10.9]) cylinder(d1=34,d2=32,h=2.1);
  color("#d6ae69") for(i=[0:3]) translate([0,0,chute_z+1.2+i*2])
    ring(32.4,31.8,.55);
  for(s=[-1,1]) {
    color("#887a62") translate([s*27-2.8,-3,chute_z+2]) cube([5.6,6,9.2]);
    translate([s*27,0,chute_z+11]) screw_head(2.7,1);
    color("#c2ad85") translate([s*27,-1.5,length-12.2])
      linear_extrude(height=5.2,twist=4*360,slices=100) translate([7.7,0]) circle(d=1.18,$fn=18);
    color("#938267") cable_run([[s*27,-9,length-11],[s*30,-13,length-14],[s*30,-14,chute_z+3]],1.15);
  }
}
module probe_stack(){
  nose_and_auger(); drive_and_bearings(); rotor(); lifted_seal(); sample_tools(); avionics_and_chute();
}
if(view=="plan") projection(cut=true) translate([0,0,-(rim_z-.16)]) rotor();
else if(view=="carousel") rotor();
else if(view=="mechanisms") probe_stack();
else { cutaway_shell(); probe_stack(); }
`;
}
