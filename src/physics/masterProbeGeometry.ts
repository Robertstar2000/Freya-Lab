import type { ScadGeometryParams } from '../types/freya';
import { VIALS } from './masterPressureAssay';

// December 12 engineering trade: concept dimensions, not flight allowables.
export const MASTER_PROBE = {
  length: 298, pitchRadius: 16, vialCount: 14, vialDepth: 90, vialFloor: 1.6,
  vialBottom: 110.4, allocationCc: 4, headspaceCc: 0.4, vialInnerRadius: 10.5,
  vialOuterRadius: 21, vialWall: 0.4, airGap: 1, rotorOD: 44, rotorBore: 20,
  shellWall: 10, sleeveOD: 18, sleeveID: 12, driveBottom: 76, driveTop: 98,
  gearTeeth: 76, scraperDatum: 206,
} as const;
export const MASTER_PROBE_VISUAL_MAP = [
  { label: 'Composite shell and penetration head', detail: 'The steel nose retains its intake, stepped collar, fasteners and three radial fins. The cutaway leaves the service seam and shoulder visible. The 10 mm composite shell needs a verified reinforcement path and metal load spreaders; service interfaces are concept geometry only.' },
  { label: 'Centerline auger and fixed structural sleeve', detail: 'A fixed 18 mm OD / 12 mm ID sleeve surrounds the freely rotating 10 mm auger and transfers load between the flanged nose seat and a ribbed upper load bridge. The service cutaway sections the sleeve to show the screw; the seated assembly keeps it intact. No impact load credit is assigned to the rotating screw.' },
  { label: 'Carousel drive and index gear', detail: 'The compact drive package is relocated into the 76–98 mm axial envelope, below 14 indexed positions. The drive view shows the bearing stack, motor, coupler, pinion and ring gear. Tooth fit, supports and cold swept clearances are not verified.' },
  { label: 'Fourteen wedge-shaped 4 cc working vials', detail: 'One ring, spaced 25.714° apart, with separate 0.4 mm walls and a full 1 mm clear gap. Each 90 mm cavity is nominally 4.599 cc gross, with a target of at least 0.4 cc gas headspace at a full 4 cc charge.' },
  { label: 'Individual lids, MEMS and sonic transducers', detail: 'Fourteen lid pods each depict a seal land, PCB and MEMS package. The carriage uses a rim and bosses rather than a solid plate. The piezo beneath every floor estimates mass by resonance during filling and mixes after resealing.' },
  { label: 'Scraper, brush and lift drive', detail: 'A fixed scraper chute with raised cheeks, separate brush with bristle rows, and a guided lift with an actuator and follower. Working clearances remain open.' },
  { label: 'Avionics, packed chute and twin antenna coils', detail: 'Board standoffs, packages, headers and wire routing sit below a stepped chute canister. Two wound antenna coils on supports flank the canister.' },
] as const;

export function getMasterProbeGeometry(scad: ScadGeometryParams) {
  const p = MASTER_PROBE;
  const count = p.vialCount;
  const pitchDeg = 360 / count;
  const activeIndex = ((Math.trunc(scad.carouselIndex) % count) + count) % count;
  const vialHeight = p.vialDepth + p.vialFloor;
  const vialTop = p.vialBottom + vialHeight;
  const length = scad.probeLowerLengthMm + scad.probeUpperLengthMm;
  const shoulderZ = scad.probeLowerLengthMm + 24;
  const r = p.vialInnerRadius + p.vialWall;
  const R = p.vialOuterRadius - p.vialWall;
  const s = p.airGap / 2 + p.vialWall;
  const segment = (x: number) => x*x*Math.asin(s/x) + s*Math.sqrt(x*x - s*s);
  const areaMm2 = Math.PI/count*(R*R-r*r) - segment(R) + segment(r);
  return {
    ...p, length, count, pitchDeg, activeIndex, vialHeight, vialTop,
    lowerOD: scad.probeLowerDiameterMm, upperOD: scad.probeUpperDiameterMm,
    shoulderZ, noseZ: scad.probeNoseLengthMm,
    sealLift: scad.probeKinematicState === 'sealed' || scad.probeKinematicState === 'stowed' ? 0 : 12,
    driveZ: (p.driveBottom + p.driveTop) / 2, avionicsZ: length - 62, chuteZ: length - 23,
    brushZ: vialTop + 2, scraperZ: scad.scraperZMm, augerTipZ: scad.probeKinematicState === 'full_depth' ? -scad.augerStrokeMm : 0,
    vialCenters: Array.from({length:count}, (_, i) => {
      const label = VIALS[i] ?? `Station ${i+1}`;
      const a = ((i-activeIndex)*pitchDeg) * Math.PI / 180;
      return {x:p.pitchRadius*Math.cos(a),y:p.pitchRadius*Math.sin(a),id:i+1,label};
    }),
    capacityCc: areaMm2*p.vialDepth/1000, areaMm2,
    adjacentGap: p.airGap,
  };
}

export function masterProbeScad(scad: ScadGeometryParams, detail = false) {
  const g=getMasterProbeGeometry(scad);
  return `// FREYA 2029 fourteen-vial wedge carousel · December 12 engineering trade
// Concept CAD only. Fourteen 4 cc working allocations; gross wedge capacity ${g.capacityCc.toFixed(3)} cc; target at least 0.4 cc gas headspace.
// The external form retains the original top hat and fins; internal geometry follows the December 12 trade.
// Hardware details, wiring, axial placements and fits are illustrative, not a fabrication release.
// Each independent vial: weigh by resonance during fill, then mix after resealing with the same bottom piezo pad;
// separate lid MEMS reads pressure afterwards.
// Stations follow the separate science manifest; assay assignments are provisional.
$fn=52;
view="${detail ? 'mechanisms' : 'section'}"; // [section,assembled,mechanisms,carousel,open_lid,vial_detail,plan]
vial_count=${g.count};
index_position=${g.activeIndex}; // [0:13]
vial_ri=${g.vialInnerRadius};
vial_ro=${g.vialOuterRadius};
vial_wall=${g.vialWall};
air_gap=${g.airGap};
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
rotor_d=${g.rotorOD};
rotor_bore=${g.rotorBore};
shell_wall=${g.shellWall};
sleeve_od=${g.sleeveOD};
sleeve_id=${g.sleeveID};
drive_bottom=${g.driveBottom};
drive_top=${g.driveTop};
pitch=360/vial_count;
assert(vial_count==14 && air_gap>=1,"14 separate positions with 1 mm minimum gap");
assert(rotor_d<lower_od-2*shell_wall,"Dry rotor must fit the lower shell");
assert(sleeve_od<rotor_bore && auger_d<sleeve_id,"Central running clearances must be positive");
module stations(index=0) {
  for(i=[0:vial_count-1]) rotate([0,0,(i-index)*pitch]) children();
}
module wedge(ri,ro,s) {
  big=2*ro;
  intersection(){
    difference(){ circle(r=ro); circle(r=ri); }
    rotate(pitch/2) translate([0,-big]) square([big,big-s]);
    rotate(-pitch/2) translate([0,s]) square([big,big]);
  }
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
    linear_extrude(height=vial_h) wedge(vial_ri,vial_ro,air_gap/2);
    translate([0,0,vial_floor]) linear_extrude(height=vial_depth+.02)
      wedge(vial_ri+vial_wall,vial_ro-vial_wall,air_gap/2+vial_wall);
  }
}
module bottom_piezo() {
  // Dry side module. Pad and electrodes stay behind the intact pressure boundary.
  color("#23465d") translate([13.5,-1.5,-.65]) cube([5,3,.66]);
  color("#49bfc0") translate([13.8,-1.25,-.86]) cube([4.4,2.5,.25]);
  for(y=[-.72,.72]) color("#c4924b") translate([18.15,y-.18,-.83]) cube([.52,.36,.22]);
}
module ring_gear(teeth=76) {
  color("#b8894b") union(){
    ring(42,rotor_bore,2);
    for(k=[0:teeth-1]) rotate([0,0,k*360/teeth]) translate([20.8,-.34,0]) cube([1.12,.68,2]);
  }
}
module rotor(){
  color("#96816a") translate([0,0,vial_z-4]) ring(rotor_d,rotor_bore,2);
  for(z=[vial_z+20,rim_z-8]) {
    color("#768993") translate([0,0,z]) ring(rotor_d,41.8,2.5);
    // Short retention clips engage only the outer arc, not the inter-vial gap.
    stations(index_position) color("#9ea8a8") translate([20.83,-.8,z-.45]) cube([.98,1.6,3.35]);
  }
  translate([0,0,vial_z-8]) rotate([0,0,-index_position*pitch]) ring_gear(${MASTER_PROBE.gearTeeth});
  stations(index_position) translate([0,0,vial_z]) { vial(); bottom_piezo(); }
}
module lid_pod(){
  color("#a2a1a0") difference(){
    linear_extrude(height=1.4) wedge(vial_ri,vial_ro,air_gap/2);
    translate([15.65,0,-.1]) cylinder(d=.85,h=1.6,$fn=18);
  }
  color("#36434b") translate([0,0,-.18]) linear_extrude(height=.22) difference() {
    wedge(vial_ri+.08,vial_ro-.08,air_gap/2+.08);
    wedge(vial_ri+.27,vial_ro-.27,air_gap/2+.27);
  }
  color("#287b70") translate([13.9,-1.55,1.35]) cube([5.05,3.1,.54]);
  color("#44bfbb") translate([15,-1.19,1.85]) cube([3.5,2.38,1.52]);
  color("#a8dedd") translate([15.33,-.75,3.34]) cube([2.65,1.5,.21]);
}
module lifted_seal(lift=seal_lift){
  translate([0,0,rim_z+lift]) {
    color("#627a9c") translate([0,0,1.32]) ring(rotor_d,41.6,2.1);
    stations() {
      lid_pod();
      color("#7896a6") translate([20.48,-.52,1.26]) cube([1.16,1.04,1.43]);
    }
  }
}
module shell_blank(){
  difference(){
    rotate_extrude() polygon([
      [lower_od/2-shell_wall,nose_z],[lower_od/2,nose_z],
      [lower_od/2,shoulder_z-3],[upper_od/2,shoulder_z+3],[upper_od/2,length-2],
      [upper_od/2-2,length],[upper_od/2-2.5,length-.8],[upper_od/2-2.5,shoulder_z+4],
      [lower_od/2-shell_wall,shoulder_z-2]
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
        color("#66747a") translate([s*(lower_od/2-shell_wall+.8)-.7,-1.5,nose_z+8]) cube([1.4,3,shoulder_z-nose_z-15]);
      }
    }
    if(side<0) translate([-upper_od,-upper_od,nose_z-.1]) cube([2*upper_od,upper_od-.28,length]);
    else translate([-upper_od,.28,nose_z-.1]) cube([2*upper_od,upper_od,length]);
  }
}
module cutaway_shell(){
  if (view=="assembled") { color("#475460") shell_blank(); }
  else shell_half(-1);
  if (view!="assembled") for(s=[-1,1], z=[shoulder_z+9,length-9])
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
    flight_h=rim_z+5-auger_tip_z;
    translate([0,0,auger_tip_z+1]) linear_extrude(height=flight_h,twist=-flight_h*17,slices=ceil(flight_h*.72))
      translate([auger_d*.20,-.85]) polygon([[0,0],[auger_d*.30,.25],[auger_d*.30,1.4],[0,1.7]]);
  }
}
module load_sleeve(inspect=false){
  // Display section only: the actual assembly keeps the complete fixed sleeve.
  color("#8193a2") difference(){
    translate([0,0,nose_z+3.5]) ring(sleeve_od,sleeve_id,rim_z-3-nose_z-3.5);
    if(inspect) translate([-10,.05,drive_top+1]) cube([20,10,rim_z-drive_top-4]);
  }
  color("#a9a28f") translate([0,0,nose_z+3]) ring(lower_od-2*shell_wall,sleeve_id,3.3);
  color("#8496a2") difference(){
    translate([0,0,rim_z-3.2]) ring(sleeve_od,sleeve_id,scraper_z+15-(rim_z-3.2));
    translate([0,-4.5,rim_z-2]) cube([12,9,8.8]);
  }
  color("#8496a2") translate([0,0,shoulder_z-6]) ring(24,12,5.3);
}
// Skeletal load bridge: open sight lines over the sensor ring. No strength credit
// is assigned to unverified ribs, joints or the reduced section around the outlet.
module upper_load_bridge(){
  color("#8298a7") union(){
    rotate_extrude() polygon([[29.2,shoulder_z-1.45],[35.1,shoulder_z-1.45],
                               [43.2,shoulder_z+1.45],[37.2,shoulder_z+1.45]]);
    for(a=[72,194,280]) rotate([0,0,a]) hull(){
      translate([10.9,-2.0,shoulder_z-2.0]) cube([2,4,2.2]);
      translate([33.1,-2.6,shoulder_z-.55]) cube([4.5,5.2,2.2]);
    }
  }
  for(a=[72,194,280]) rotate([0,0,a])
    translate([36.1,0,shoulder_z+1.05]) screw_head(2.7,.78);
}
module drive_and_bearings(inspect=false){
  load_sleeve(inspect); upper_load_bridge();
  // Stepped bearing seats and open motor bay remain in the z=76–98 envelope.
  color("#718995") for(z=[drive_bottom,drive_top-2.6])
    translate([0,0,z]) ring(43,sleeve_od-.24,2.6);
  color("#a99577") for(z=[drive_bottom+2.4,drive_top-4.8])
    translate([0,0,z]) ring(23.6,sleeve_od-.20,2.5);
  for(a=[50,158,262]) rotate([0,0,a]){
    color("#82939f") translate([16.7,-1.65,drive_bottom+2.35]) cube([4.22,3.3,drive_top-drive_bottom-4.62]);
    translate([18.9,0,drive_top-.18]) screw_head(2.4,.63);
  }
  color("#947444") translate([12.9,5.4,drive_bottom+2.42]) cylinder(d=8.9,h=drive_top-drive_bottom-4.8,$fn=28);
  color("#718694") translate([12.9,5.4,drive_top-2.5]) cylinder(d=5.8,h=2.85,$fn=24);
  color("#b4bfc4") translate([12.9,5.4,drive_top+.1]) cylinder(d=2,h=vial_z-drive_top-4);
  color("#c6aa61") translate([12.9,5.4,vial_z-7.45]) union(){
    cylinder(d=5.8,h=1.65,$fn=24);
    for(a=[0:30:330]) rotate([0,0,a]) translate([2.8,-.23,0]) cube([.4,.46,1.65]);
  }
}
module sample_tools(){
  // Above-sweep linear guides, actuator and bearing blocks are inspection envelopes.
  for(s=[-1,1]){
    color("#718995") translate([s*19,-9,rim_z+7]) cylinder(d=1.6,h=13);
    color("#858b83") translate([s*19,-9,rim_z+9]) ring(3.4,1.58,3.8);
  }
  color("#8b7361") translate([-23,-8,rim_z+14]) cylinder(d=5.2,h=7);
  color("#aeb9bc") translate([-23,-8,rim_z+8.8]) cylinder(d=2.15,h=5.32);
  color("#8b7361") translate([-23.9,-8.8,rim_z+8.6]) cube([4.6,1.6,1.42]);
  // Fixed shallow chute: center outlet feeds exactly one parked station.
  color("#c6a367") translate([5,-1.46,scraper_z]) cube([14.5,2.92,1.05]);
  for(y=[-1.68,1.07]) color("#b58a48") translate([8,y,scraper_z+.78]) cube([11.3,.61,1.4]);
  rotate([0,0,-360/vial_count*2]) {
    color("#a4835a") translate([13,-1.3,rim_z+5]) cube([6,2.6,1.1]);
    color("#c19b64") for(i=[0:6],j=[0:1]) translate([13.4+i*.83,-.72+j*1.44,rim_z+3])
      cylinder(d=.42,h=2.1,$fn=12);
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
  for(chip=[[-15,9,8,10],[3,8,13,12],[-4,20,6.7,4]])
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
module probe_stack(inspect=false){
  nose_and_auger(); drive_and_bearings(inspect); rotor(); lifted_seal(); sample_tools(); avionics_and_chute();
}
if(view=="plan") projection(cut=true) translate([0,0,-(rim_z-2)]) stations(index_position) translate([0,0,vial_z]) vial();
else if(view=="carousel") rotor();
else if(view=="mechanisms") probe_stack(true);
else if(view=="open_lid") { rotor(); lifted_seal(12); sample_tools(); }
else if(view=="vial_detail") {
  vial(); bottom_piezo(); translate([0,0,vial_h+12]) lid_pod();
}
else { cutaway_shell(); probe_stack(view=="section"); }
`;
}
