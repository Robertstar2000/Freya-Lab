import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createDefaultState, runFreyaSimulation} from '../src/physics/flightEngine';
import {masterProbeScad} from '../src/physics/masterProbeGeometry';
import {generateLiveScadSource, type ScadExportTarget} from '../src/physics/scadModel';

const assetDir=resolve('public/assets/current-cad');
const manifest=JSON.parse(readFileSync(resolve(assetDir,'manifest.json'),'utf8')) as {
 engine:string;
 configurations:Record<'A'|'B',Array<{id:string;source:string;sourceSha256:string;
 mesh?:string;meshSha256?:string;triangles?:number;pdf?:string;pdfSha256?:string;
 preview?:string;closedEdgeTopology?:boolean;vector?:string;vectorSha256?:string;unavailable?:string}>>;
 designNotes:Array<{title:string;reason:string}>;
};

const digest=(file:Buffer)=>createHash('sha256').update(file).digest('hex');
test('every current CAD download is bound to the exact baseline OpenSCAD source and labeled geometry type',()=>{
 assert.match(manifest.engine,/OpenSCAD/);
 assert.match(manifest.designNotes.map(x=>x.reason).join(' '),/180° apart/);
 for(const config of ['A','B'] as const) {
  const state=createDefaultState(config),sim=runFreyaSimulation(state);
  const read=(name:string)=>readFileSync(resolve(assetDir,config,name));
  const models=manifest.configurations[config];
  for(const record of models) {
   const {id,source,sourceSha256,mesh,pdf,vector}=record;
   const src=read(source);
   assert.equal(digest(src),sourceSha256);
   if(id==='probe_plan') {
    assert.equal(src.toString(),masterProbeScad(state.scad,false,true).replace('view="section";','view="plan";'));
   } else if(id==='probe'||id==='probe_mech') {
    assert.equal(src.toString(),masterProbeScad(state.scad,id==='probe_mech',true));
   } else {
    assert.equal(src.toString(),generateLiveScadSource(state,sim.scadDerived,id as ScadExportTarget,sim));
   }
   if(vector) {
    assert.equal(digest(read(vector)),record.vectorSha256);
    assert.match(read(vector).toString(),/<path/);
    if (id==='probe_plan') {
     const paths=Array.from(read(vector).toString().matchAll(/^M ([\s\S]*?)\bz/gm),m=>m[1]);
     assert.equal(paths.length,28,'Fourteen wedge vial bores: fourteen outer and fourteen inner contours');
     const areas=paths.map(path=>{
      const xy=Array.from(path.matchAll(/(-?[\d.]+),(-?[\d.]+)/g),m=>[+m[1],+m[2]]);
      return xy.reduce((a,[x,y],i)=>{const [nx,ny]=xy[(i+1)%xy.length];return a+x*ny-y*nx;},0)/2;
     });
     const bores=areas.filter(a=>a>0);
     assert.equal(bores.length,14,'Fourteen cutaway cavities have separate, opposite-winding boundaries');
     assert.ok(bores.every(a=>a*98/1000>4.53 && a*98/1000<4.56),'OpenSCAD standard display polygon has enough gross volume for working charge and headspace');
    }
    assert.equal(mesh,undefined);
   } else if(mesh && pdf) {
    const solid=read(mesh);
    assert.equal(digest(solid),record.meshSha256);
    assert.ok(solid.readUInt32LE(80)>0);
    assert.equal(solid.readUInt32LE(80),record.triangles);
    assert.equal(solid.length,84+50*record.triangles!);
    const views=read(pdf);
    assert.equal(digest(views),record.pdfSha256);
    assert.equal(views.subarray(0,4).toString(),'%PDF');
    if(id==='probe'||id==='probe_mech') assert.equal(
     (views.toString('latin1').match(/\/Type \/Page\b/g)??[]).length,4,
     'Probe review includes section, detail, carousel service and mounting sheets'
    );
    assert.ok(record.preview && read(record.preview).subarray(1,4).toString()==='PNG');
   } else {
    assert.ok(record.unavailable,`Missing status for ${config} ${id}`);
   }
  }
  assert.ok(models.find(row=>row.id==='probe')?.closedEdgeTopology,'Primary probe STL must pass closed-edge topology checks');
  assert.ok(models.find(row=>row.id==='probe_mech')?.closedEdgeTopology,'Mechanisms STL must pass closed-edge topology checks');
  assert.ok(models.find(row=>row.id==='probe_plan')?.vector,'Vial count must have the native bore plan');
  for(const id of ['probe_power','probe_battery','probe_battery_cradle','probe_shoulder','probe_shell_a','probe_shell_b']){
   const part=models.find(row=>row.id===id);
   assert.ok(part?.mesh&&part.pdf,`Missing updated 2D/STL pair: ${id}`);
   assert.ok(part.closedEdgeTopology,`Expected a closed-edge mesh: ${id}`);
  }
  assert.ok(models.find(row=>row.id==='carrier_release')?.mesh,'Carrier CAD must have the exact STL');
  assert.ok(models.find(row=>row.id==='reentry2d')?.vector,'Current reentry 2D source must have the exact native SVG');
  for(const id of ['reentry_rcs','reentry_module','capsule']) {
   const record=models.find(row=>row.id===id);
   assert.ok(record, 'Updated ten-nozzle source: '+id);
   assert.match(read(record.source).toString(),/rcs_nozzle_count = 10;/);
   const geometry=read(record.source).toString();
   assert.match(geometry,/Nozzles 7–10: two opposite-facing tangential/);
   assert.match(geometry,/for \(station = \[\-1, 1\]\)\s+translate\(\[0, station \* \(module_d \/ 2 \+ 2\), module_h \* 0\.53\]\)/);
   assert.match(geometry,/for \(exhaust = \[\-1, 1\]\)\s+translate\(\[exhaust \* 6, 0, 0\]\)\s+rotate\(\[0, exhaust \* 90, 0\]\)/);
   assert.doesNotMatch(geometry,/provisional mirrored upper shoulders/);
   assert.doesNotMatch(read(record.source).toString(),/rcs_8jet|8x Cold-Gas/i);
  }
  assert.ok(models.find(row=>row.id==='reentry_rcs')?.mesh,'Ten-nozzle detail must have the exact STL');
  assert.ok(!models.find(row=>row.id==='loc_chip'));
 }
});
