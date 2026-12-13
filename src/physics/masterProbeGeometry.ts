import { AUGER_TURNS_PER_MM, AUGER_FEED_MM_PER_REV } from './augerFeed';
import type { ScadGeometryParams } from '../types/freya';
import { VIALS } from './masterPressureAssay';

// December 12 engineering trade: concept dimensions, not flight allowables.
export const MASTER_PROBE = {
  length: 298, pitchRadius: 16, vialCount: 14, slotCount: 15, doseOffsetDeg: 5, wiperClockDeg: -7, vialDepth: 98, vialFloor: 1.6,
  vialBottom: 102.4, allocationCc: 4, headspaceCc: 0.4, vialInnerRadius: 10.5,
  vialOuterRadius: 21, vialWall: 0.4, airGap: 1, rotorOD: 44, rotorBore: 20,
  shellWall: 10, sleeveOD: 18, sleeveID: 12, driveBottom: 68, driveTop: 90,
  crownBayDiameterMm: 88, crownRecessDepthMm: 17,
  scraperDatum: 206, scraperSlopeDeg: 45, scraperInletMm: 5.2, scraperOutletMm: 19.5, scraperShieldBoreMm: 10.5, scraperShieldRadiusMm: 7.9, scraperErmDiameterMm: 6, scraperErmThicknessMm: 2.5,
} as const;
export const MASTER_PROBE_VISUAL_MAP = [
  { label: 'Composite shell and penetration head', detail: 'The steel nose retains its intake, piloted load seat, four axial bolt bores and three radial fins. The joint shoulder transfers load in bearing before the retainers. Twelve external shoulder gussets at 30° tie the lower shell into the top hat; they are clocked 15° off both seams. The 10 mm composite shell, rib roots and load spreaders still require impact qualification.' },
  { label: 'Centerline auger and fixed structural sleeve', detail: 'A fixed 18 mm OD / 12 mm ID sleeve surrounds the freely rotating 10 mm auger and transfers load between the piloted nose seat and a ribbed upper load bridge with its own axial bolt bores. The service cutaway sections the sleeve to show the screw; the seated assembly keeps it intact. No impact load credit is assigned to the rotating screw.' },
  { label: 'Direct-drive carousel mini stepper', detail: 'A concentric annular mini stepper turns the supported rotor directly, with no reduction gear. Its Ø40 mm motor envelope, 3-point mount and bearing stack fit the 68–90 mm allocation on paper. Three holes in the existing flange line up with molded clamshell ledges. The hollow motor is a placeholder; motor availability, torque and cold clearances are open.' },
  { label: 'Fourteen wedge-shaped 4 cc working vials', detail: 'Fifteen 24° stations, including one tool parking bay. Fourteen 98 mm wedge cavities retain 0.4 mm independent walls and a 1 mm clear gap. Native model gross is about 4.55 cc, or about 0.55 cc headspace at a 4 cc working charge.' },
  { label: 'Individual lids, MEMS and sonic transducers', detail: 'Fourteen lid pods each depict a seal land, PCB and MEMS package. The carriage uses a rim and bosses rather than a solid plate. The piezo beneath every floor estimates mass by resonance during filling and mixes after resealing.' },
  { label: 'Fixed scraper/wiper and notched lift ring', detail: 'A stationary sloped collection shield closely follows the flight tips around the rotating center auger, with a Ø10.5 mm bore and about 0.2 mm nominal radial clearance. Regolith rises past the inlet, shakes off the flights, and falls onto the shield, which directs it down the 45° chute to the open vial. The flexible blade trails it by 7° clockwise. A +5° dosing offset puts the blade in the gap while weighing. After the final clockwise pass, park the empty station under the 24° cover relief; fourteen lids close together. Seal force and cleaning are unverified.' },
  { label: 'Avionics and separate auger motor', detail: 'The aft controller and separate forward computer and radio mount directly on drilled clamshell-integral standoffs; no removable board rails or loose spacers. The cassette houses two transverse C-size primary-cell envelopes in a 60 × 57 × 33 mm bay. No optional capacitor is allocated in this design. The separate auger mini stepper still rotates and advances the auger: 8 turns/mm, 40 mm below the head. Full coupling travel is not yet validated.' },
  { label: 'Recessed top-hat deployment bay', detail: 'The Ø100 mm crown has a nominal Ø88 mm bay recessed 17 mm. A central folded parachute, two lateral shroud bundles and one piano-wire antenna stowed in a perimeter groove remain below the rim. A carrier-roof breakaway line pulls the coil upright after probe release; a separate line extracts the parachute. Packed volume, deployment and RF remain unverified.' },
] as const;

export function getMasterProbeGeometry(scad: ScadGeometryParams) {
  const p = MASTER_PROBE;
  const count = p.vialCount;
  const pitchDeg = 360 / p.slotCount;
  const forDose = !['stowed','sealed'].includes(scad.probeKinematicState);
  const activeIndex = ((Math.trunc(scad.carouselIndex) % count) + count) % count;
  const vialHeight = p.vialDepth + p.vialFloor;
  const vialTop = p.vialBottom + vialHeight;
  const length = scad.probeLowerLengthMm + scad.probeUpperLengthMm;
  const shoulderZ = scad.probeLowerLengthMm + 24;
  const r = p.vialInnerRadius + p.vialWall;
  const R = p.vialOuterRadius - p.vialWall;
  const s = p.airGap / 2 + p.vialWall;
  const segment = (x: number) => x*x*Math.asin(s/x) + s*Math.sqrt(x*x - s*s);
  const areaMm2 = Math.PI/p.slotCount*(R*R-r*r) - segment(R) + segment(r);
  return {
    ...p, length, count, pitchDeg, activeIndex, rotorStation: forDose ? activeIndex + 1 : 0, rotorOffset: forDose ? p.doseOffsetDeg : 0, vialHeight, vialTop,
    lowerOD: scad.probeLowerDiameterMm, upperOD: scad.probeUpperDiameterMm,
    shoulderZ, noseZ: scad.probeNoseLengthMm,
    sealLift: scad.probeKinematicState === 'sealed' || scad.probeKinematicState === 'stowed' ? 0 : 12,
    driveZ: (p.driveBottom + p.driveTop) / 2, avionicsZ: length - 62, chuteZ: length - p.crownRecessDepthMm,
    wiperZ: vialTop + 2, scraperZ: scad.scraperZMm, augerTravelMm:scad.augerStrokeMm, augerTipZ: scad.probeKinematicState === 'full_depth' ? -scad.augerStrokeMm : 0,
    vialCenters: Array.from({length:count}, (_, i) => {
      const label = VIALS[i] ?? `Station ${i+1}`;
      const a = ((forDose ? (i-activeIndex)*pitchDeg+p.doseOffsetDeg : (i+1)*pitchDeg)) * Math.PI / 180;
      return {x:p.pitchRadius*Math.cos(a),y:p.pitchRadius*Math.sin(a),id:i+1,label};
    }),
    capacityCc: areaMm2*p.vialDepth/1000, areaMm2,
    adjacentGap: p.airGap,
  };
}

export function masterProbeScad(scad: ScadGeometryParams, detail = false, parked = false) {
  const g=getMasterProbeGeometry(scad);
  return `// FREYA probe animation master (13 Dec 2026, corrected preloaded-vial cut).
// FREYA 2029 clockwise carousel: 15 stations, 14 assay vials and one empty tool bay.
// Concept CAD only: 98 mm cavity, 4.55 cc modeled gross, and 4.0 cc working charge per vial.
// Prototype fixed blade wiper; no validation of cleaning, seal leakage or control protection.
// Closed assay lid notch is separate from the unchanged top-hat parachute and antenna recess.
$fn=52;
view="${detail ? 'mechanisms' : 'section'}"; // [section,assembled,mechanisms,carousel,open_lid,vial_detail,plan,crown,crown_empty,breakaway,power,battery,battery_cradle,power_envelope,shoulder,scraper_feed,scraper_print,crown_print,carousel_frame,cavity,legacy_fail,park_clearance,dose_clearance,dose_cavity,dose_cavity_low,dose_cavity_high]
vial_count=${g.count};
station_count=${g.slotCount};
index_position=${parked ? 0 : g.rotorStation}; // [0:14]
rotor_offset=${parked ? 0 : g.rotorOffset}; // zero is empty station home; the fill/weigh offset is 5 degrees
vial_ri=${g.vialInnerRadius};
vial_ro=${g.vialOuterRadius};
vial_wall=${g.vialWall};
air_gap=${g.airGap};
vial_depth=${g.vialDepth};
vial_floor=${g.vialFloor};
vial_z=${g.vialBottom};
vial_h=vial_depth+vial_floor;
rim_z=vial_z+vial_h;
scraper_z=${g.scraperZ}; // underside at the outlet
scraper_slope=${g.scraperSlopeDeg}; // degrees below horizontal, moving radially outward
scraper_x0=${g.scraperInletMm};
scraper_x1=${g.scraperOutletMm};
scraper_shield_bore=${g.scraperShieldBoreMm};
scraper_shield_r=${g.scraperShieldRadiusMm};
function scraper_floor(x)=scraper_z+(scraper_x1-x)*tan(scraper_slope);

seal_lift=${g.sealLift}; // [0:20]
length=${g.length};
// Crown packaging datum. Chute and antenna packs stay below the top plane.
crown_floor=${g.length-g.crownRecessDepthMm};
crown_bay_d=${g.crownBayDiameterMm};
crown_seat_d=${g.upperOD-3.2};
crown_clear_depth=length-crown_floor;
assert(crown_clear_depth==17 && crown_seat_d<upper_od,"Recess stays inside the probe crown");

lower_od=${g.lowerOD};
upper_od=${g.upperOD};
shoulder_z=${g.shoulderZ};
nose_z=${g.noseZ};
// Axial feed requirement, not a modeled or qualified thread and coupling.
auger_travel_below_head=${g.augerTravelMm};
auger_output_turns_per_mm=${AUGER_TURNS_PER_MM};
auger_axial_lead_mm_per_rev=${AUGER_FEED_MM_PER_REV};
auger_full_travel_turns=auger_travel_below_head*auger_output_turns_per_mm;
auger_tip_z=${g.augerTipZ};
auger_d=${scad.augerDiameterMm};
rotor_d=${g.rotorOD};
rotor_bore=${g.rotorBore};
shell_wall=${g.shellWall};
sleeve_od=${g.sleeveOD};
sleeve_id=${g.sleeveID};
drive_bottom=${g.driveBottom};
drive_top=${g.driveTop};
pitch=360/station_count;
assert(station_count==15 && vial_count==14 && air_gap>=1,"15 positions with one unoccupied and 1 mm clear gap");
assert(rotor_d<lower_od-2*shell_wall,"Dry rotor must fit the lower shell");
assert(sleeve_od<rotor_bore && auger_d<sleeve_id,"Central running clearances must be positive");
module stations(index=0) {
  for(i=[0:station_count-1]) rotate([0,0,(i-index)*pitch]) children();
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
// Hole sizes in this model are diametral clearance/pilot envelopes, not threads.
// Use numbered bolt circles on load rings; keep all reliefs out of the vial sweep.
module axial_bores(count,r,d,z,h,clock=0){
  for(i=[0:count-1]) rotate([0,0,clock+i*360/count])
    translate([r,0,z]) cylinder(d=d,h=h,$fn=26);
}
module axial_foot(od,id,h,br,d=2.2,clock=0){
  difference(){ ring(od,id,h); axial_bores(3,br,d,-.12,h+.24,clock); }
}
// Dry-side wire routing and continuous printed carrier. The wedge vessels stay
// separate pressure boundaries; this frame uses neither the vial walls nor the 1 mm air gaps.
module rotor_service_frame(){
  difference(){
    union(){
      for(z=[vial_z-4,vial_z+20,rim_z-8])
        translate([0,0,z]) ring(rotor_d,z<vial_z?rotor_bore:41.8,z<vial_z?2:2.5);
      // Four perimeter posts join the three hoops without approaching the sealed mouths.
      for(a=[36,132,228,324]) rotate([0,0,a])
        translate([20.83,-.53,vial_z-3.5]) cube([1.02,1.06,vial_h-3.05]);
      occupied_stations(index_position,rotor_offset) translate([19.25,-.77,vial_z-2.16])
        cube([1.92,1.54,1.58]);
    }
    occupied_stations(index_position,rotor_offset) translate([18.8,-.50,vial_z-2.8])
      cube([2.47,1.0,2.35]);
  }
}
module rotor(){
  color("#96816a") rotor_service_frame();
  for(z=[vial_z+20,rim_z-8]) {
    // Hoop is now part of the single rotor_service_frame().
    // Short retention clips engage only the outer arc, not the inter-vial gap.
    occupied_stations(index_position,rotor_offset) color("#9ea8a8") translate([20.83,-.8,z-.45]) cube([.98,1.6,3.35]);
  }
  // Smooth driven flange, not a gear. Coupling and locked-state hardware are placeholders.
  color("#8cabae") translate([0,0,vial_z-8]) difference(){
    ring(43.2,rotor_bore,2.4);
    axial_bores(3,16.9,2.2,-.12,2.7,20);
  }
  color("#6e9fa1") translate([0,0,vial_z-6.05]) ring(41.6,rotor_bore,2.22);
  occupied_stations(index_position,rotor_offset) translate([0,0,vial_z]) { vial(); bottom_piezo(); }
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
    color("#627a9c") translate([0,0,1.32]) difference(){ring(rotor_d,41.6,2.1); translate([0,0,-.1]) parking_wedge(2.3);}
    occupied_stations() {
      lid_pod();
      color("#7896a6") translate([20.48,-.52,1.26]) cube([1.16,1.04,1.43]);
    }
  }
}
// External shoulder load-transfer ribs. 15-degree clock offset keeps rib roots
// away from both longitudinal service seams. Native geometry is not impact proof.
shoulder_gusset_count=12;
shoulder_gusset_pitch=30;
shoulder_gusset_clock=15;
shoulder_gusset_t=4.0;
shoulder_gusset_drop=32;
assert(shoulder_gusset_count*shoulder_gusset_pitch==360);
// Blended lower toe with an axial tangent and a broad top-hat foot.
// The conservative outward blend is not a strength-equivalent mass reduction.
function shoulder_blend(a,b,c,d,t)=a*pow(1-t,3)+3*b*pow(1-t,2)*t+3*c*(1-t)*t*t+d*t*t*t;
module shoulder_gusset(){
  r=lower_od/2; R=upper_od/2; z=shoulder_z;
  slope=(R-.7-(r+.25))/33.5;
  join=r+.25+5*slope;
  toe=[for(i=[0:12]) let(t=i/12)
    [shoulder_blend(r-.2,r-.2,join-slope*8/3,join,t),z-shoulder_gusset_drop+8*t]];
  web=[for(i=[1:24]) let(t=i/24)
    [join+slope*28.5*t+.72*pow(sin(180*t),2),z-24+28.5*t]];
  rotate([90,0,0]) linear_extrude(height=shoulder_gusset_t,center=true)
    polygon(concat([[r-1.15,z-shoulder_gusset_drop]],toe,web,[[R-.7,z+5.2],[R-3.9,z+5.2],[r-1.15,z-1]]));
}
module shoulder_gussets(){
  for(i=[0:shoulder_gusset_count-1])
    rotate([0,0,shoulder_gusset_clock+i*shoulder_gusset_pitch]) shoulder_gusset();
}
module reinforced_shouldering(){
  intersection(){
    shell_blank();
    translate([0,0,shoulder_z-shoulder_gusset_drop-1])
      cylinder(d=upper_od+2,h=shoulder_gusset_drop+11);
  }
}
module shell_blank(){
  difference(){
    union(){
    rotate_extrude() polygon([
      [lower_od/2-shell_wall,nose_z],[lower_od/2,nose_z],
      [lower_od/2,shoulder_z-3],[upper_od/2,shoulder_z+3],[upper_od/2,length-2],
      [upper_od/2-2,length],[upper_od/2-2.5,length-.8],[upper_od/2-2.5,shoulder_z+4],
      [lower_od/2-shell_wall,shoulder_z-2]
    ]);
      shoulder_gussets();
    }
    // Screw counterbores along both service edges.
    for(s=[-1,1], z=[shoulder_z+9,length-9])
      translate([s*(upper_od/2-3.3),0,z]) rotate([90,0,0]) cylinder(d=2.4,h=12,center=true);
  }
}
// Inner-wall loom paths. Open axial grooves, with separated dry harness lanes;
// they are behind the rotor's outer envelope and do not pass through the skin.
module shell_loom_grooves(){
  for(a=[-104,-76]) rotate([0,0,a])
    translate([21.7,-1.15,nose_z+9]) cube([2.65,2.30,shoulder_z-nose_z-13]);
}
module shell_board_mounts(side){
  // Board pilots in printed standoffs. Final inserts/threads depend on selected PCB.
  xz=side<0?[for(x=[-23,23],z=[239,262])[x,z]]:
    [for(x=[-22.6,-5.4,5.4,22.6],z=[250, (x<0?269:267)])[x,z]];
  for(p=xz) let(x=p[0],z=p[1],y=sqrt(pow(upper_od/2-1.0,2)-x*x),face=side<0?34.75:34.50)
    translate([x,side*face,z]) rotate([-side*90,0,0])
      difference(){cylinder(d=5.6,h=y-face,$fn=28);
        translate([0,0,-.04]) cylinder(d=2.2,h=min(5,y-face-.25),$fn=24);}
}
module shell_carousel_seat(){
  // The printed half-ledges replace a standalone mounting adapter.
  // The drive's matching fixed flange and replaceable bearings remain separate.
  difference(){
    translate([0,0,drive_bottom-2.6]) ring(47,27,2.55);
    axial_bores(3,17.25,2.2,drive_bottom-2.71,2.83,20);
  }
}
module shell_half(side){
  difference(){intersection(){
    union(){
      color("#475460") shell_blank();
      color("#657984") shell_board_mounts(side);
      color("#657984") shell_carousel_seat();
      // Interior seam rails/lips sit inside the skin and stop below the crown.
      for(s=[-1,1]) {
        color("#66747a") translate([s*(upper_od/2-3.7)-1.6,-2,shoulder_z+4]) cube([3.2,4,length-shoulder_z-9]);
        color("#66747a") translate([s*(lower_od/2-shell_wall+.8)-.7,-1.5,nose_z+8]) cube([1.4,3,shoulder_z-nose_z-15]);
      }
    }
    if(side<0) translate([-upper_od,-upper_od,nose_z-.1]) cube([2*upper_od,upper_od-.28,length]);
    else translate([-upper_od,.28,nose_z-.1]) cube([2*upper_od,upper_od,length]);
  }
  shell_loom_grooves();
  // Clearances pass through both the shell surface and the integrated edge lip.
  for(s=[-1,1],z=[shoulder_z+9,length-9])
     translate([s*(upper_od/2-3.3),0,z]) rotate([90,0,0]) cylinder(d=2.4,h=12,center=true);
  }
}
module cutaway_shell(){
  if (view=="assembled") { shell_half(-1); shell_half(1); }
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
    axial_bores(4,27.5,2.55,nose_z-2.8,9.1,45);
    for(a=[0:120:240]) rotate([0,0,a])
      translate([lower_od/2+5.7,0,nose_z-5.5]) cylinder(d=2.3,h=8);
  }
  for(a=[0:120:240]) rotate([0,0,a])
    translate([lower_od/2+5.7,0,nose_z+.5]) screw_head(2.65,1);
  sampler_rotor();
}
// OpenSCAD negative twist makes the modeled flight advance in +azimuth as Z
// increases. Negative shaft rotation (CW seen from +Z) lifts at fixed azimuth.
auger_flight_twist_deg_per_mm=-17;
function auger_flight_radius()=norm([auger_d*.50,.55]);
module sampler_rotor(phase=0){
  // Reuse the installed shaft/flight geometry, not a second auger model.
  color("#adb6b8") rotate([0,0,phase]){
    translate([0,0,auger_tip_z]) cylinder(d=auger_d*.54,h=shoulder_z+23-auger_tip_z);
    flight_h=scraper_floor(scraper_x0)+4-auger_tip_z;
    translate([0,0,auger_tip_z+1]) linear_extrude(height=flight_h,twist=flight_h*auger_flight_twist_deg_per_mm,slices=ceil(flight_h*.72))
      translate([auger_d*.20,-.85]) polygon([[0,0],[auger_d*.30,.25],[auger_d*.30,1.4],[0,1.7]]);
  }
}
module load_sleeve(inspect=false){
  // Display section only: the actual assembly keeps the complete fixed sleeve.
  color("#8193a2") difference(){
    translate([0,0,nose_z+3.5]) ring(sleeve_od,sleeve_id,rim_z-3-nose_z-3.5);
    if(inspect) translate([-10,.05,drive_top+1]) cube([20,10,rim_z-drive_top-4]);
  }
  // Piloted compression joint: stepped seat bears directly onto the nose collar.
  // The four indexed counterbores locate retainers; they are not the sole shear path.
  color("#a9a28f") difference(){
    union(){
      translate([0,0,nose_z+.25]) ring(62,sleeve_id,3.65);
      translate([0,0,nose_z+3.68]) ring(46.5,17.7,3.1);
    }
    axial_bores(4,27.5,3.2,nose_z+.12,4.0,45);
    axial_bores(4,27.5,5.1,nose_z+2.22,1.8,45);
  }
  color("#8496a2") difference(){
    translate([0,0,rim_z-3.2]) ring(sleeve_od,sleeve_id,scraper_z+15-(rim_z-3.2));
    // Sloped feed window opens toward the 45 degree chute; the collar retains
    // its outer material below the window and around the remaining circumference.
    chute_strip(0,12,-2.05,4.10,-1.0,5.4);
    // Open the discharge throat above the end of the helix.
    translate([0,-2.05,scraper_floor(scraper_x0)-.85]) cube([6.2,4.10,7.35]);
  }
  color("#8496a2") difference(){
    translate([0,0,shoulder_z-6]) ring(24,12,5.3);
    // Upper flange has a shallow circular seat and a narrow keyed exit;
    // the remaining annulus is retained. Load capacity at the relief is open.
    translate([0,0,scraper_floor(scraper_x0)+.61]) cylinder(r=scraper_shield_r+.22,h=6.5);
    chute_strip(0,12,-2.05,4.10,-1.0,5.4);
    translate([0,-1.25,scraper_floor(scraper_x0)-.72]) cube([8.1,2.5,7.35]);
  }
}
// Skeletal load bridge: open sight lines over the sensor ring. No strength credit
// is assigned to unverified ribs, joints or the reduced section around the outlet.
module upper_load_bridge(){
  // Wide stepped load web and registered shoulder saddle; no strength qualification.
  color("#8298a7") difference(){
    union(){
      rotate_extrude() polygon([[29.2,shoulder_z-1.45],[35.1,shoulder_z-1.45],
                                 [43.2,shoulder_z+1.45],[37.2,shoulder_z+1.45]]);
      for(a=[72,194,280]) rotate([0,0,a]) {
        hull(){
          translate([10.9,-2.35,shoulder_z-2.0]) cube([2.0,4.7,2.45]);
          translate([33.1,-2.85,shoulder_z-.56]) cube([4.6,5.7,2.55]);
        }
        hull(){
          translate([31.9,-3.1,shoulder_z+.38]) cube([6.1,6.2,2.6]);
          translate([37.8,-2.1,shoulder_z+2.55]) cube([3.8,4.2,1.8]);
        }
      }
    }
    for(a=[72,194,280]) rotate([0,0,a]){
      translate([36.25,0,shoulder_z-.9]) cylinder(d=2.7,h=5.7,$fn=26);
      translate([36.25,0,shoulder_z+2]) cylinder(d=4.5,h=2.8,$fn=28);
    }
  }
}
module drive_and_bearings(inspect=false){
  load_sleeve(inspect); upper_load_bridge();
  // Annular miniature stepper concept: fixed stator and a directly driven hollow rotor.
  // Independent bearing seats, smooth lift-out coupling, bolt circle through the fixed flange.
  color("#657e8a") translate([0,0,drive_bottom]) axial_foot(43,18,2.55,17.25,2.2,20);
  color("#9a7858") translate([0,0,drive_bottom+2.38]) ring(39.7,28.2,15.2);
  for(a=[45:90:315]) rotate([0,0,a])
    color("#496773") translate([17.7,-1.9,drive_bottom+3.1]) cube([2.68,3.8,13.2]);
  color("#b8a179") translate([0,0,drive_bottom+2.41]) ring(24.6,17.85,2.3);
  color("#b8a179") translate([0,0,drive_top-4.0]) ring(24.6,17.85,2.3);
  color("#718d98") translate([0,0,drive_top-2.85]) axial_foot(41.6,19.2,2.5,17.25,2.2,20);
  color("#7aa9a6") translate([0,0,drive_top-.6]) ring(27.8,20.15,vial_z-7.7-(drive_top-.6));
  color("#92b5b1") translate([0,0,vial_z-8.15]) difference(){
    ring(39.5,20.15,1.15);
    axial_bores(3,16.9,2.2,-.12,1.4,20);
  }
}
module mini_stepper(d=18,h=12){
  color("#516d7c") cylinder(d=d,h=h,$fn=38);
  color("#9aa8aa") translate([0,0,h-.12]) cylinder(d=d-.7,h=1.15,$fn=38);
  for(a=[45:90:315]) rotate([0,0,a])
    color("#bf9e61") translate([d*.28,-1.45,1.1]) cube([d*.20,2.9,h-2.1]);
}
module auger_motor_mount(){
  mz=shoulder_z+6;
  // Four flange mounting bores around the direct coupler; fasteners not modeled in the bores.
  color("#8397a6") difference(){
    translate([0,0,mz]) ring(29,9,2.25);
    axial_bores(4,11.75,2.2,mz-.12,2.5,45);
  }
  // Three feet overlap the flange; print as one piece instead of separate spacers.
  for(a=[14,136,252]) rotate([0,0,a])
    color("#8397a6") translate([10.6,-1.55,shoulder_z+2.15]) cube([3.2,3.1,4.20]);
  translate([0,0,mz+2.15]) mini_stepper(19,12);
  color("#a2b9ba") translate([0,0,mz-2.95]) ring(8.5,5.35,5.2);
}
module scraper_erm_envelope(){
  // Indicative 6 × 2.5 mm coin ERM under the chute root, outside the rotating center shaft.
  // Not a flight motor selection: the eccentric marker is an inspection convention.
  color("#2e6e79") difference(){
    cylinder(d=6,h=2.5,$fn=42);
    translate([0,0,-.02]) cylinder(d=4.7,h=.31,$fn=36);
  }
  color("#d8ad5f") translate([.85,.14,.12]) cylinder(d=2.0,h=.26,$fn=24);
}
module scraper_erm_saddle(){
  z=rim_z+17.7;
  // Integral two-sided cradle. Open underside allows removal; a COTS strap or
  // qualified bond is still needed for retention, not a separate rigid bracket.
  translate([15.9,0,z+.55]) {
    translate([-1.82,-3.62,2.02]) cube([3.64,7.24,.65]);
    difference(){
      intersection(){ring(7.7,6.22,2.48);translate([-2.47,-4,-.02]) cube([4.94,8,2.55]);}
      translate([.65,-4.05,-.10]) cube([1.1,1.5,2.15]); // exit for motor pigtail
    }
  }
}
module scraper_erm(installed=true){
  // A captive mount couples the vibration to the feed floor, not to the vial or lid.
  // The motor and lid keep-out are packaging concepts; dynamic clearance is not verified.
  // A raised tab is integral with the fixed scraper. A motor directly below the
  // chute floor would sit in the lid-pod sweep.
  motor_z=rim_z+17.7;
  if(installed) translate([15.9,0,motor_z]) scraper_erm_envelope();
  color("#76959e") union(){
    scraper_erm_saddle();
    translate([9.24,1.18,scraper_floor(9.24)+.25]) cube([.55,.58,4.2]);
    hull(){
      translate([9.35,1.19,scraper_floor(9.35)+2.3]) cube([.46,.55,.50]);
      translate([14.1,-1.18,motor_z+2.29]) cube([3.65,2.36,.78]);
    }
  }
}
module lid_motor_head_foot(){
  lx=-27;ly=-9;lz=shoulder_z+8;
  difference(){
    union(){
      translate([lx-9,ly-8,lz]) cube([18,16,2.2]);
      for(y=[-15,-3]) hull(){
        translate([-35.8,y-.85,lz+1.9]) cube([2.4,1.7,2.1]);
        translate([-37.0,y-1.15,crown_floor-3.3]) cube([3.15,2.30,1.2]);
      }
    }
    translate([lx,ly,lz-.1]) cylinder(d=5,h=2.45,$fn=22);
    for(s=[-1,1]) translate([lx+s*6.75,ly,lz-.1]) cylinder(d=2.2,h=2.45,$fn=22);
  }
}
module sample_tools(){
  // Above-sweep linear guides, actuator and bearing blocks are inspection envelopes.
  for(s=[-1,1]){
    color("#718995") translate([s*19,-9,rim_z+7]) cylinder(d=1.6,h=13);
    color("#858b83") translate([s*19,-9,rim_z+9]) ring(3.4,1.58,3.8);
  }
  // Direct mini stepper drives a lead screw; housing mounts on an offset two-hole bracket.
  lx=-27; ly=-9; lz=shoulder_z+8;
  // The motor foot now prints with the service crown, not the lid.
  translate([lx,ly,lz+2.08]) mini_stepper(12,10);
  color("#aeb9bc") translate([lx,ly,rim_z+7.9]) cylinder(d=2.15,h=lz-rim_z-7.8,$fn=30);
  color("#9a7d4a") translate([lx,ly,rim_z+8.2]) ring(5.7,2.13,3.15);
  color("#9a7d4a") translate([lx+2.18,ly-1.05,rim_z+8.19]) cube([6.18,2.1,3.05]);
  fixed_scraper();
  integrated_tool_web();
  integrated_wiper();
}

module cable_run(points,d=1) {
  for(i=[0:len(points)-2]) hull(){
    translate(points[i]) sphere(d=d,$fn=10);
    translate(points[i+1]) sphere(d=d,$fn=10);
  }
}
module avionics_and_chute(){
  board_z=${g.avionicsZ}; board_y=-33;
  // Removable tray and PCB have corresponding four bores on a 46 × 23 pattern.
  color("#357b63") difference(){
    translate([-27,board_y-1.7,board_z]) cube([54,1.7,29]);
    for(s=[-1,1], zz=[3,26])
      translate([s*23,board_y+1,board_z+zz]) rotate([90,0,0]) cylinder(d=2.2,h=6,$fn=24);
  }
  // Controller sits on integral shell-board mounts at its existing four PCB holes.
  // IC packages, related passives and two keyed header rows face the open service side.
  for(chip=[[-15,9,8,10],[3,8,13,12],[-4,20,6.7,4]])
    color("#353d40") translate([chip[0],board_y-.05,board_z+chip[1]]) cube([chip[2],1.25,chip[3]]);
  color("#e5b45e") for(s=[-1,1],i=[0:12])
    translate([s*19,board_y,board_z+5+1.45*i]) cube([1.1,.52,.55]);
  color("#b7a992") for(i=[0:6])
    translate([-16+5.3*i,board_y,board_z+23.7]) cube([2.2,.72,1.1]);
  color("#ded0a7") for(xp=[-14,14]) translate([xp-4,board_y-.03,board_z+.7]) cube([8,2.3,2.4]);
  color("#9a6145") cable_run([[-18,board_y-2,board_z+1],[-17,-24,board_z-2],[-14,-16,shoulder_z+5],[-13,-15,rim_z+16]],.98);
  color("#c69f59") cable_run([[18,board_y-2,board_z+1],[17,-24,board_z-2],[14,-16,shoulder_z+5],[13,-15,rim_z+17]],.98);
}

// Upper-head power packaging. Two Ø26 x 50.4 cells lie across Y.
// The 60 x 57 x 33 X/Y/Z box is a planning envelope, not an occupied solid.
battery_x=60;
battery_y=57;
battery_z=33;
battery_base=244;
battery_pitch=30;
battery_cell_d=26;
battery_cell_l=50.4;
battery_center_z=battery_base+battery_z/2;
module battery_envelope(){
  color("#4f8e92",.23) translate([-battery_x/2,-battery_y/2,battery_base])
    cube([battery_x,battery_y,battery_z]);
}
module battery_cells(){
  for(x=[-battery_pitch/2,battery_pitch/2]) {
    color("#c08845") translate([x,0,battery_center_z]) rotate([90,0,0])
      cylinder(d=battery_cell_d,h=battery_cell_l,center=true,$fn=44);
    color("#b0b7b9") for(y=[-24.7,24.7])
      translate([x,y,battery_center_z]) rotate([90,0,0])
        cylinder(d=23.9,h=.72,center=true,$fn=40);
    color("#d3d8d3") translate([x,25.1,battery_center_z]) rotate([90,0,0])
      cylinder(d=7.3,h=1.6,center=true,$fn=26);
  }
}
module battery_cradle(){
  // Keeper hoops, end braces and four carrier mounting pilots; no shock credit.
  color("#476777") difference(){
    union(){
      for(x=[-15,15],y=[-22,22])
        translate([x,y,battery_center_z]) rotate([90,0,0]) ring(29.8,26.5,3);
      for(y=[-23,23]) {
        translate([-29,y-2.1,battery_base]) cube([58,4.2,2.5]);
        for(x=[-24,24])
          translate([x-3,y-2,battery_base+1.8]) cube([6,4,1.6]);
        translate([-23,y-1.35,battery_base+30.45]) cube([46,2.7,2.55]);
      }
      // Slender side rails tie the end shoulders without filling the central lane.
      for(x=[-29.9,28.3])
        translate([x,-23.8,battery_base+15.0]) cube([1.6,47.6,2.4]);
    }
    for(x=[-24,24],y=[-23,23])
      translate([x,y,battery_base-.13]) cylinder(d=2.35,h=4.9,$fn=26);
  }
}
module battery_cassette(){
  battery_cradle(); battery_cells();
}
module positive_bay_board(x,kind){
  // Flight computer and radio are separate concept envelopes, not selected PCBs.
  y=33; z=247;
  bw=kind=="computer"?25:23;
  bh=kind=="computer"?25:23;
  color(kind=="computer"?"#286f65":"#447274") difference(){
    translate([x-bw/2,y,z]) cube([bw,1.5,bh]);
    for(dx=[-8.6,8.6], dz=[3,bh-3])
      translate([x+dx,y+1.7,z+dz]) rotate([90,0,0]) cylinder(d=1.8,h=2.1,$fn=22);
  }
  color("#243f48") translate([x-5.2,y-1.5,z+8]) cube([10.4,1.58,8.1]);
  color("#c2a363") for(i=[0:6])
    translate([x-6.1+i*1.68,y-.65,z+3.5]) cube([.82,.7,1.3]);
  // Separate PCB envelopes, but no separate spacer strip: front-shell pilots receive the boards.
}
module flight_computer_bay(){ positive_bay_board(-14,"computer"); }
module radio_bay(){ positive_bay_board(14,"radio"); }
module upper_power_hardware(){
  battery_cassette(); avionics_and_chute(); flight_computer_bay(); radio_bay();
}

// Recessed crown, perimeter groove and two independent pull-away lines.
// Stowed solids and separate schematic deployment state are not qualification evidence.
// Fixed feed-through; one continuous spring-wire antenna, no reel.
// Groove is part of the tray. The local lead bends from vertical to horizontal.
wire_r=41;
wire_d=.87;
wire_root_a=-87;
wire_start_a=-80;
wire_end_a=245;
wire_z=crown_floor-.70;
module wire_root_feedthrough(){
  translate([wire_r*cos(wire_root_a),wire_r*sin(wire_root_a),crown_floor-3.15])
    cylinder(d=1.8,h=3.35,$fn=24);
}
function wire_p(a,z)=[wire_r*cos(a),wire_r*sin(a),z];
function wire_blend(a,b,c,d,t)=a*pow(1-t,3)+3*b*pow(1-t,2)*t+3*c*(1-t)*t*t+d*t*t*t;
function wire_transition()=
  [for(i=[0:8]) let(t=i/8)
    wire_p(wire_blend(wire_root_a,wire_root_a,-82,wire_start_a,t),
           wire_blend(crown_floor-2.8,crown_floor-1.6,wire_z,wire_z,t))];
module piano_wire_coil(){
  // Axial tangent at the root, tangential at groove entry.
  points=concat(wire_transition(),
    [for(i=[1:52]) wire_p(wire_start_a+(wire_end_a-wire_start_a)*i/52,wire_z)]);
  color("#c9d3da") cable_run(points,wire_d);
}
module crown_tray(){
  color("#576875") difference(){
    union(){
      translate([0,0,crown_floor-3]) cylinder(d=crown_seat_d,h=3.2);
      lid_motor_head_foot();
      translate([0,0,crown_floor]) ring(crown_seat_d,crown_bay_d,length-crown_floor-.25);
      // Four machined-in divider ribs keep folded cloth clear of the wire wells.
      for(a=[0:90:270]) rotate([0,0,a]) rotate([0,0,45])
        translate([23,-.9,crown_floor-.06]) cube([14,1.8,7.06]);
    }
    axial_bores(4,46,2.3,crown_floor-3.16,crown_clear_depth+3.3,45);
    axial_bores(4,46,3.7,length-1.6,1.8,45);
    // Groove: nominal 2.6 mm wide x 1.8 mm deep. Feed root at one end only.
    translate([0,0,crown_floor-1.8]) ring(2*(wire_r+1.3),2*(wire_r-1.3),2.1);
    wire_root_feedthrough();
    // Sweep an oversize lead relief along the vertical-to-horizontal transition.
    cable_run(wire_transition(),1.55);
  }
}
module canopy_pack(){
  // Fold stack in central recessed pocket; no hard chute canister.
  color("#a75632") translate([-20,-12,crown_floor+.25]) cube([40,24,1.2]);
  for(n=[0:6]) color(n%2 ? "#cd7038" : "#e19049")
    translate([-19+abs(3-n)*.27,-11.6,crown_floor+1.35+n*1.43])
      linear_extrude(height=1.46)
        offset(r=1.35) square([35.4-abs(3-n)*.54,20.5]);
  for(x=[-11,11]) color("#9f6635")
    translate([x-.95,-11.5,crown_floor+10.85]) cube([1.9,23,1.0]);
}
module shroud_packs(){
  // Repeated coil examples; number of actual shroud lines is not inferred from the picture.
  for(x=[-28,28]) translate([x,0,crown_floor+2.1]){
    color("#af9167") for(i=[0:3]) ring(6+2.5*i,4.95+2.5*i,1.12);
    color("#ba9a6b") translate([0,0,1.05]) rotate([0,0,90])
      translate([-7,-.75,0]) cube([14,1.5,1.0]);
  }
}
module crown_riser_anchors(){
  for(x=[-36,36]) color("#77888e") translate([x,0,crown_floor+5.0]) rotate([90,0,0])
    ring(5.8,2.6,1.7);
  for(x=[-36,36]) color("#596871") translate([x-1.7,-1.4,crown_floor+0.07])
    cube([3.4,2.8,3.6]);
}
module crown_stowage(){
  crown_tray(); canopy_pack(); shroud_packs(); piano_wire_coil(); crown_riser_anchors();
}
// Interface illustration only. The roof coupon and line lengths are schematic
// and excluded from stowed CAD/STL; final anchors, tethers and stroke are unselected.
module carrier_breakaway(){
  crown_stowage();
  roof_z=length+26;
  wire_anchor=[-20,-28,roof_z];
  chute_anchor=[12,16,roof_z];
  color("#65818e",.55) translate([-46,-40,roof_z]) cube([92,80,3]);
  for(p=[wire_anchor,chute_anchor])
    color("#637d83") translate(p) rotate([90,0,0]) ring(5,2.3,1.4);
  // The wire free end pulls out of the groove. The chute line pulls the packed canopy.
  color("#b46d37") cable_run([wire_p(wire_end_a,wire_z),[-20,-34,length+3],wire_anchor],.48);
  color("#34928f") cable_run([[7,2,crown_floor+12],[11,13,length+4],chute_anchor],.48);
}
module probe_stack(inspect=false){
  nose_and_auger(); drive_and_bearings(inspect); auger_motor_mount(); rotor(); lifted_seal(); sample_tools(); upper_power_hardware(); crown_stowage();
}


// Parking station 00 is fixed at the scraper azimuth when the carousel is home.
// The outer relieved rim leaves a C-shaped lift ring, not a through-hole in any vessel.
module occupied_stations(index=0,offset=0){
  for(i=[1:vial_count]) rotate([0,0,(i-index)*pitch+offset]) children();
}
module parking_wedge(h,half_angle=12){
  linear_extrude(height=h)
    polygon([[0,0],[30,-30*tan(half_angle)],[30,30*tan(half_angle)]]);
}
// Extrude the radial X/Z profile along Y. The two planar edges share the 45° slope.
module chute_strip(x0,x1,y,w,base,thickness){
  translate([0,y+w,0]) rotate([90,0,0]) linear_extrude(height=w)
    polygon([[x0,scraper_floor(x0)+base],[x1,scraper_floor(x1)+base],
             [x1,scraper_floor(x1)+base+thickness],[x0,scraper_floor(x0)+base+thickness]]);
}
// Integral saddle above the fixed outlet collar. Its open throat tapers into
// the unchanged chute; neither the shield nor its bore rotates with the auger.
module scraper_collection_shield(){
  z=scraper_floor(scraper_x0);
  function deck(x)=z+1.27+(scraper_x0-x)*.22;
  color("#c6a367") difference(){
    union(){
      intersection(){
        translate([0,0,z+.75]) cylinder(r=scraper_shield_r,h=6.5);
        translate([0,8,0]) rotate([90,0,0]) linear_extrude(height=16)
          polygon([[-8,deck(-8)-.42],[8,deck(8)-.42],[8,deck(8)+.36],[-8,deck(-8)+.36]]);
        // Wide catchment around the rotor; funnel sides converge on the chute.
        translate([0,0,z]) linear_extrude(height=6.5)
          polygon([[-8,-8],[.8,-8],[7.9,-1.05],[7.9,1.05],[.8,8],[-8,8]]);
      }
      // Rear/side upstand, highest behind the auger, leaving the mouth open.
      intersection(){
        translate([0,0,z]) ring(scraper_shield_r*2,14.42,7.2);
        translate([0,8,0]) rotate([90,0,0]) linear_extrude(height=16)
          polygon([[-8,deck(-8)-.22],[.9,deck(.9)-.22],[.9,deck(.9)+1.2],[-8,deck(-8)+2.45]]);
        translate([0,0,z]) linear_extrude(height=7.3)
          polygon([[-8,-8],[.45,-7.9],[1.1,-7.65],[1.1,7.65],[.45,7.9],[-8,8]]);
      }
      // Short angled handoff overlaps both the catch deck and chute root.
      translate([0,1.05,0]) rotate([90,0,0]) linear_extrude(height=2.1)
        polygon([[5.2,z+.40],[7.8,scraper_floor(7.8)+.56],[7.8,scraper_floor(7.8)+1.12],
                 [6.3,deck(6.3)+.18],[5.2,deck(5.2)+.12]]);
    }
    translate([0,0,z-.5]) cylinder(d=scraper_shield_bore,h=9);
  }
}
module fixed_scraper(installed=true){
  scraper_collection_shield();
  color("#c6a367") chute_strip(scraper_x0,scraper_x1,-1.46,2.92,0,1.05);
  for(y=[-1.68,1.07]) color("#b58a48") chute_strip(8,19.3,y,.61,.78,1.4);
  for(y=[-1.68,1.25]) color("#b58a48") chute_strip(18.2,scraper_x1,y,.43,.99,1.19);
  scraper_erm(installed);
}
module reference_brush(){
lx=-27;
ly=-9;
lz=shoulder_z+8;
rotate([0,0,-360/vial_count*2]) {
    color("#a4835a") translate([13,-1.3,rim_z+5]) cube([6,2.6,1.1]);
    color("#c19b64") for(i=[0:6],j=[0:1]) translate([13.4+i*.83,-.72+j*1.44,rim_z+3])
      cylinder(d=.42,h=2.1,$fn=12);
  }
}
// One fixed station. Viewed from +Z, clockwise is negative azimuth.
// The wiper is 7 degrees downstream of the scraper, with no wiper actuator.
wiper_clock=-7;
dose_clock=wiper_clock+pitch/2; // +5 deg: the wiper is centered on the inter-vial gap.
module wiper_blade(){

  // Compliant wiper packaging envelope; blade stiffness and deflection are not characterized.
  color("#bb8651") translate([10.45,-.30,rim_z-.20]) cube([10.65,.60,1.72]);
}
module integrated_wiper(){ rotate([0,0,wiper_clock]) wiper_blade(); }
module integrated_tool_web(){
  // Fixed attach web to the underside of the scraper. Groove, actuator or slide is not needed.
  color("#728695") rotate([0,0,wiper_clock]) difference(){
    translate([10.45,-.50,rim_z+1.53]) cube([10.5,1.00,1.1]);
    translate([10.39,-.31,rim_z+1.43]) cube([10.65,.62,.62]);
  }
  color("#728695") hull(){
    translate([10.65,-1.44,scraper_floor(10.65)-.77]) cube([1.40,.45,.94]);
    rotate([0,0,wiper_clock]) translate([10.65,-.39,rim_z+2.32]) cube([1.40,.78,.35]);
  }
}
module tools_for_closing(legacy=false){
  fixed_scraper();
  if(legacy) reference_brush();
  else {integrated_tool_web(); integrated_wiper();}
}
module annular_volume_vials(angle){
  stations(-angle/pitch) translate([0,0,vial_z]) vial();
}
module drop_corridor(){
  translate([18.9,-1.25,rim_z-.4]) cube([1.3,2.50,scraper_z-rim_z+.4]);
}
module full_lid_sweep(notch_error=0){
  // Conservative full-stroke envelope: fills all internal voids and abstracts the separate
  // lid pods, seals, sensor housings and common ring into one blocked annulus.
  // Narrow the nominal relief by +/- parking angular error, on both sides.
  translate([0,0,rim_z-.18]) difference(){
    ring(rotor_d+.02,2*vial_ri-.02,12+3.74);
    translate([0,0,-.02]) parking_wedge(12+4,12-notch_error);
  }
}
module cavity(){
  linear_extrude(height=vial_depth) wedge(vial_ri+vial_wall,vial_ro-vial_wall,air_gap/2+vial_wall);
}
module drive_obstacle(){
  // Conservative drive-stack top: widest fixed flange (OD 41.6) near z=90.
  translate([0,0,drive_top-2.85]) ring(41.6,19.2,2.5);
}
if(view=="plan") projection(cut=true) translate([0,0,-(rim_z-2)]) occupied_stations(index_position,rotor_offset) translate([0,0,vial_z]) vial();
else if(view=="power") upper_power_hardware();
else if(view=="battery") battery_cassette();
else if(view=="battery_cradle") battery_cradle();
else if(view=="power_envelope") { upper_power_hardware(); battery_envelope(); }
else if(view=="shoulder") reinforced_shouldering();
else if(view=="cavity") cavity();
else if(view=="legacy_fail") intersection(){full_lid_sweep(); tools_for_closing(legacy=true);}
else if(view=="park_clearance") intersection(){full_lid_sweep(.5); tools_for_closing();}
else if(view=="tool_rotor_clearance") intersection(){fixed_scraper();annular_volume_vials(dose_clock);}
else if(view=="auger_tool_clearance") intersection(){nose_and_auger();tools_for_closing();}
else if(view=="auger_swept_tool_clearance") intersection(){
  tools_for_closing();
  translate([0,0,rim_z-1]) cylinder(r=auger_flight_radius()+.15,h=35,$fn=104);
}
else if(view=="shield_collar_clearance") intersection(){load_sleeve();scraper_collection_shield();}
else if(view=="dose_clearance") intersection(){integrated_wiper();annular_volume_vials(dose_clock);}
else if(view=="dose_cavity"||view=="dose_cavity_low"||view=="dose_cavity_high") difference(){
  intersection(){drop_corridor();translate([0,0,rim_z-.30]) cylinder(r=22,h=.31);}
  translate([0,0,rim_z-.31]) rotate([0,0,dose_clock+(view=="dose_cavity_low"?-.35:(view=="dose_cavity_high"?.35:0))]) linear_extrude(height=.35)
    wedge(vial_ri+vial_wall,vial_ro-vial_wall,air_gap/2+vial_wall);
}
else if(view=="carousel_frame") rotor_service_frame();
else if(view=="scraper_print") { fixed_scraper(false); integrated_tool_web(); }
else if(view=="crown_print") crown_tray();
else if(view=="carousel") rotor();
else if(view=="crown") crown_stowage();
else if(view=="crown_empty") crown_tray();
else if(view=="breakaway") carrier_breakaway();
else if(view=="mechanisms") probe_stack(true);
else if(view=="scraper_feed") {
  fixed_scraper(); integrated_tool_web(); integrated_wiper();
  intersection(){sampler_rotor();translate([-7,-7,rim_z-17]) cube([14,14,49]);}
  rotate([0,0,dose_clock]) translate([0,0,vial_z]) vial();
}
else if(view=="open_lid") { rotor(); lifted_seal(12); sample_tools(); }
else if(view=="vial_detail") {
  vial(); bottom_piezo(); translate([0,0,vial_h+12]) lid_pod();
}
else { cutaway_shell(); probe_stack(view=="section"); }
`;
}
