import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const cad=new URL('../public/assets/current-cad/',import.meta.url);
const bytes=(url:URL)=>readFileSync(url);
const json=(url:URL)=>JSON.parse(bytes(url).toString('utf8'));
const sha=(url:URL)=>createHash('sha256').update(bytes(url)).digest('hex');
const digestFile=(base:URL,ref:string)=>sha(new URL(ref,base));
const isPdf=(base:URL,p:string)=>assert.equal(bytes(new URL(p,base)).subarray(0,4).toString(),'%PDF');
const stl=(base:URL,p:string)=>{
 const b=bytes(new URL(p,base));
 const count=b.readUInt32LE(80);
 assert.ok(count>0,p);
 assert.equal(b.length,84+50*count,p);
};

test('both configurations lead with the requested assemblies and have working downloads',()=>{
 for(const c of ['A','B']){
  const base=new URL('assembly-drawings/'+c+'/',cad);
  const rows=json(new URL('index.json',base));
  assert.deepEqual(rows.slice(0,6).map((x:{id:string})=>x.id),
    ['capsule','carrier','mortar','probe','carousel','head']);
  for(const [i,r] of rows.entries()){
   assert.equal(digestFile(base,r.source),r.sourceSha256);
   if(i<6){
    assert.ok(r.mesh && r.drawing && r.preview,r.id);
    assert.equal(r.drawingDetail,'visible-hidden');
   }
   if(r.mesh){stl(base,r.mesh);assert.equal(digestFile(base,r.mesh),r.meshSha256);}
   if(r.fullSource)assert.ok(bytes(new URL(r.fullSource,base)).length>1000);
   if(r.drawing)isPdf(base,r.drawing);
   if(r.closedSource)assert.ok(bytes(new URL(r.closedSource,base)).length>1000);
   if(r.closedMesh)stl(base,r.closedMesh);
   if(r.preview)assert.match(bytes(new URL(r.preview,base)).toString(),/stroke-dasharray/);
  }
 }
});

test('probe components expose isolated SCAD/STL, and drawings retain hidden linework',()=>{
 const base=new URL('probe-drawings/',cad);
 const d=json(new URL('subassemblies.json',base));
 assert.equal(d.drawings.length,58);
 for(const r of d.drawings){
  assert.ok(bytes(new URL(r.source,base)).length>1000,r.id);
  assert.equal(r.drawingDetail,'visible-hidden',r.id);
  stl(base,r.mesh);
  assert.match(bytes(new URL(r.svg,base)).toString(),/stroke-dasharray/);
 }
});

test('mission component indexes link detailed sheets and label source-only exceptions',()=>{
 for(const c of ['A','B']){
  const base=new URL('mission-drawings/'+c+'/',cad);
  const d=json(new URL('index.json',base));
  assert.ok(d.drawings.length>=12,c);
  isPdf(base,'mission-component-views.pdf');
  for(const r of d.drawings){
   if(r.sourceSha256) assert.equal(digestFile(base,r.source),r.sourceSha256);
   if(r.drawingPath)isPdf(base,r.drawingPath);
   assert.ok(bytes(new URL(r.partSource??r.source,base)).length>1000);
   if(r.mesh)stl(base,r.mesh);
   else assert.equal(r.drawingDetail,'profile-only');
  }
  for(const r of d.notExported){
   assert.ok(r.reason);
   assert.ok(bytes(new URL(c+'/'+r.source,cad)).length>1000);
  }
 }
 for(const p of ['assembly-drawings/mission-and-electronics.pdf','probe-drawings/probe-electrical.pdf','probe-drawings/probe-kinematics.pdf','probe-drawings/probe-first-results-timeline.pdf'])isPdf(cad,p);
});
