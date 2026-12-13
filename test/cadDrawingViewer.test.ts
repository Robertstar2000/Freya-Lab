import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {drawingUrl} from '../src/utils/drawingLinks';
const root=new URL('../public/assets/current-cad/',import.meta.url);
const get=(p:string)=>readFileSync(new URL(p,root));
const json=(p:string)=>JSON.parse(get(p).toString());
const index:Record<string,{kind:string,pages:string[]}> =json('viewer-index.json');
const prefix='/assets/current-cad/';
function sheet(path:string,page=1){
 const encoded=new URL(drawingUrl(prefix+path+'#page='+page),'https://unit.invalid');
 const file=encoded.searchParams.get('file')!;
 assert.equal(file,path);assert.equal(encoded.searchParams.get('page'),String(page));
 assert.ok(index[file]?.pages[page-1],file+' page '+page);
}
test('A/B assembly and every selectable component sheet open a same-tab browser preview',()=>{
 for(const c of ['A','B']){
  for(const a of json(`assembly-drawings/${c}/index.json`)){
   if(a.drawing)sheet(`assembly-drawings/${c}/${a.drawing}`);
  }
  for(const p of json(`mission-drawings/${c}/index.json`).drawings){
   const linked=new URL(p.drawingPath??'mission-component-views.pdf',new URL(`mission-drawings/${c}/`,root));
   sheet(linked.href.slice(root.href.length),p.page);
  }
  sheet(`${c}/reentry2d.svg`);
 }
 const probe=json('probe-drawings/subassemblies.json');
 for(const r of probe.drawings){sheet('probe-drawings/'+probe.pdf,r.page);sheet('probe-drawings/'+r.svg);}
 sheet('assembly-drawings/mission-and-electronics.pdf',2);
 sheet('probe-drawings/probe-kinematics.pdf',2);
 assert.equal(drawingUrl(prefix+'A/probe.stl'),prefix+'A/probe.stl');
});
test('drawing previews resolve to verified packaged assets, not external URLs',()=>{
 for(const [file,x] of Object.entries(index)){
  assert.ok(get(file).length>50,file);
  assert.ok(x.pages.length>0,file);
  for(const page of x.pages){
   assert.ok(get(page).length>50,page);
   assert.ok(new URL(page,root).href.startsWith(root.href),page);
   assert.match(page,/\.(svg|webp|png)$/);
  }
 }
 assert.match(get('viewer.html').toString(),/<img id="drawing"/);
});
test('one mechanical pack opens every released mechanical PDF sheet and no electronic-only manuals',()=>{
 const pack=json('assembly-drawings/mechanical-pack-index.json');
 assert.equal(pack.drawingFiles,pack.entries.length);
 assert.ok(pack.drawingFiles>=40);
 assert.ok(pack.pageCount>=120);
 assert.equal(index[pack.pdf].pages.length,pack.pageCount);
 let cursor=1;
 for(const r of pack.entries){
  assert.equal(r.firstPage,cursor);
  assert.equal(r.pageCount,index[r.source].pages.length);
  assert.deepEqual(index[pack.pdf].pages.slice(cursor-1,cursor-1+r.pageCount),index[r.source].pages);
  assert.doesNotMatch(r.source,/probe-electrical|mission-and-electronics|probe-first-results-timeline/);
  cursor+=r.pageCount;
 }
 assert.equal(cursor-1,pack.pageCount);
 assert.equal(get(pack.pdf).subarray(0,4).toString(),'%PDF');
 sheet(pack.pdf,pack.pageCount);
});
