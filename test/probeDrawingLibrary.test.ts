import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const base=new URL('../public/assets/current-cad/',import.meta.url);
const dir=new URL('probe-drawings/',base);
const text=(file:string)=>readFileSync(new URL(file,dir),'utf8');
const pdf=(file:string)=>readFileSync(new URL(file,dir)).subarray(0,4).toString();
test('component drawing schedule ships with the exact shared probe source and all view files',()=>{
 const index=JSON.parse(text('subassemblies.json')) as {
   sourceSha256:string;pdf:string;drawings:{id:string;title:string;page:number;svg?:string}[];
 };
 const hash=(file:string)=>createHash('sha256').update(readFileSync(new URL(file,base))).digest('hex');
 assert.equal(index.sourceSha256,hash('A/probe.scad'));
 assert.equal(index.sourceSha256,hash('B/probe.scad'));
 assert.equal(pdf(index.pdf),'%PDF');
 assert.ok(index.drawings.length>=24);
 assert.equal(new Set(index.drawings.map(r=>r.id)).size,index.drawings.length);
 assert.equal(new Set(index.drawings.map(r=>r.page)).size,index.drawings.length);
 for(const id of ['nose','auger','sleeve','auger-mount','rotor','scraper-erm','scraper-rotor','scraper-shield','wedge-vial','lid-pod','scraper','wiper','pcb','chute','antenna','battery-cassette','battery-cradle','flight-computer','radio-board','external-gusset','reinforced-shoulder'])
   assert.ok(index.drawings.some(r=>r.id===id),`no drawing for ${id}`);
 for(const r of index.drawings){
   assert.ok(Number.isInteger(r.page)&&r.page>0);
   assert.ok(r.title.length>0);
   assert.ok(r.svg);
   assert.match(text(r.svg),/<svg\b/);
   assert.match(text(r.svg),/FRONT/i);
   assert.match(text(r.svg),/RIGHT/i);
   assert.match(text(r.svg),/TOP/i);
 }
});
test('motion sheet and its visible Lab entry are present',()=>{
 assert.equal(pdf('probe-kinematics.pdf'),'%PDF');
 const motion=readFileSync(new URL('probe-kinematics.pdf',dir)).toString('latin1');
 assert.equal((motion.match(/\/Type \/Page\b/g)??[]).length,2);
 assert.equal(readFileSync(new URL('probe-handling-motions.png',dir)).subarray(1,4).toString(),'PNG');
 assert.equal(readFileSync(new URL('probe-kinematics.png',dir)).subarray(1,4).toString(),'PNG');
 const ui=readFileSync(new URL('../src/components/ProbeDrawingLibrary.tsx',import.meta.url),'utf8');
 assert.match(ui,/40 mm descent/);
 assert.match(ui,/probe-kinematics\.pdf/);
 assert.match(ui,/probe-kinematics\.pdf#page=2/);
 assert.match(ui,/Filter by component/);
});

test('probe wiring drawing exposes the three electrical sheets from the Lab',()=>{
 const doc=readFileSync(new URL('probe-electrical.pdf',dir)).toString('latin1');
 assert.equal(pdf('probe-electrical.pdf'),'%PDF');
 assert.equal((doc.match(/\/Type \/Page\b/g)??[]).length,3);
 const ui=readFileSync(new URL('../src/components/ProbeDrawingLibrary.tsx',import.meta.url),'utf8');
 assert.match(ui,/probe-electrical\.pdf/);
});

test('the penetration and first-results timeline is available from the probe drawing library',()=>{
 assert.equal(pdf('probe-first-results-timeline.pdf'),'%PDF');
 const ui=readFileSync(new URL('../src/components/ProbeDrawingLibrary.tsx',import.meta.url),'utf8');
 assert.match(ui,/probe-first-results-timeline\.pdf/);
 assert.match(ui,/not a flight schedule/);
});

test('probe installation and integral shoulder section drawings ship with STL links',()=>{
 for(const filename of ['probe-battery-fit.pdf','probe-shoulder-reinforcement.pdf']) assert.equal(pdf(filename),'%PDF');
 const ui=readFileSync(new URL('../src/components/ProbeDrawingLibrary.tsx',import.meta.url),'utf8');
 assert.match(ui,/six curved triangular gussets/);
 assert.match(ui,/probe_shell_a\.stl/);
 assert.match(ui,/probe_shell_b\.stl/);
});

test('animation-master isolated print exports and design trace are included',()=>{
 const files=['carousel_frame','scraper_print','crown_print'];
 const av=readFileSync(new URL('A/probe.scad',base),'utf8');
 for(const name of files){
   const source=readFileSync(new URL('A/'+name+'.scad',base),'utf8');
   assert.equal(source,av.replace('view="section";','view="'+name+'";'));
   const mesh=readFileSync(new URL('A/'+name+'.stl',base));
   assert.ok(mesh.readUInt32LE(80)>0);
   assert.equal(mesh.length,84+mesh.readUInt32LE(80)*50);
   assert.deepEqual(mesh,readFileSync(new URL('B/'+name+'.stl',base)));
 }
 const trace=text('animation-master-trade.md');
 for(const phrase of ['Preloaded Vials','Clockwise','non-winding','COTS first']) assert.ok(trace.includes(phrase));
});
