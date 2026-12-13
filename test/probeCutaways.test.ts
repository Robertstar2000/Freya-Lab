import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {PROBE_CUTAWAY_KEYS,selectProbeCutaway} from '../src/utils/probeCutawayAssets';

test('animation, manual sample preparation and MP4 use shared cutaway cues',()=>{
 assert.equal(selectProbeCutaway('lift',0),'lid-0');
 assert.equal(selectProbeCutaway('lift',.5),'lid-2');
 assert.equal(selectProbeCutaway('lift',1),'lid-4');
 assert.equal(selectProbeCutaway('close',1),'lid-0');
 assert.equal(selectProbeCutaway('seal'),'lid-0');
 assert.equal(selectProbeCutaway('auger'),'auger-section');
 assert.equal(selectProbeCutaway('fill'),'feed');
 assert.equal(selectProbeCutaway('brush'),'park');
 assert.equal(selectProbeCutaway('weigh'),'piezo');
 assert.equal(selectProbeCutaway('mix'),'piezo');
 assert.equal(selectProbeCutaway('impact'),'probe');
});

test('approved animation renders retain their pinned render source and all camera landmarks are in frame',()=>{
 const asset='public/assets/probe-cutaways/';
 const {scadSha256,frames}=JSON.parse(readFileSync(asset+'manifest.json','utf-8'));
 const renderBasis=readFileSync(asset+'animation-master-render-source.scad');
 assert.equal(scadSha256,createHash('sha256').update(renderBasis).digest('hex'));
 // The animation is the view/sequence master, not a rendering of revised hidden hardware.
 for(const key of [...PROBE_CUTAWAY_KEYS,'auger-preview']){
   const webp=readFileSync(asset+key+'.webp');
   assert.equal(webp.subarray(8,12).toString(),'WEBP');
   assert.ok(Object.keys(frames[key]).length>=2);
   for(const pt of Object.values(frames[key]) as number[][]){
    assert.ok(pt.every(v=>Number.isFinite(v)&&v>=0&&v<=1),key);
   }
 }
});

test('feed close-up aligns the rotating layer and shows the fall from above the inlet into the vial',()=>{
 const {frames}=JSON.parse(readFileSync('public/assets/probe-cutaways/manifest.json','utf-8'));
 const {augerLow,flightTop,catch:shieldCatch,inlet,outlet,drop}=frames.feed;
 assert.ok(augerLow[1]>flightTop[1]);
 assert.ok(flightTop[1]<shieldCatch[1] && shieldCatch[1]<inlet[1]);
 assert.ok(inlet[1]<outlet[1] && outlet[1]<drop[1]);
 assert.ok(inlet[0]<outlet[0]);
 for(const name of ['feed-rotor-0','feed-rotor-1','feed-rotor-2','feed-rotor-3'])
  assert.deepEqual(frames[name],frames.feed);
});

test('the lift cutaway shows the fixed tube continuously from the nose to the feed shield',()=>{
 const {frames}=JSON.parse(readFileSync('public/assets/probe-cutaways/manifest.json','utf-8'));
 const {tubeFoot,tubeWall,tubeMouth,boreLeft,boreRight,augerOutlet,nose}=frames['auger-section'];
 assert.ok(tubeMouth[1]<tubeWall[1] && tubeWall[1]<tubeFoot[1] && tubeFoot[1]<nose[1]);
 assert.ok(Math.abs(tubeMouth[1]-augerOutlet[1])<.02);
 assert.ok(Math.abs(boreLeft[0]-boreRight[0])>.015);
 assert.ok(Math.abs((boreLeft[0]+boreRight[0])/2-augerOutlet[0])<.005);
 assert.deepEqual(frames['auger-preview'].tubeWall,tubeWall);
 assert.ok(frames.feed.tubeWall[1]>frames.feed.shield[1]);
 for(const rotation of [0,1,2,3])
  assert.deepEqual(frames['feed-rotor-'+rotation].tubeWall,frames.feed.tubeWall);
});
