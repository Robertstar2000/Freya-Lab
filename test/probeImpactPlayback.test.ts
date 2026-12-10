import test from 'node:test';
import assert from 'node:assert/strict';
import {createDefaultScad} from '../src/physics/scadModel';
import {probeExteriorProfile} from '../src/utils/probePenetrationScene';
import {STANDALONE_IMPACT_END,standaloneAssayJump,standaloneAssayProgress,standaloneImpactFrame} from '../src/physics/probeImpactPlayback';
import {GROUND_SCIENCE_JUMPS,describeGroundScience} from '../src/physics/groundSciencePlayback';

test('both renderers share the CAD top hat, tapered nose and three swept fins',()=>{
 const p=probeExteriorProfile(createDefaultScad('A'));
 assert.equal(p.length,298);
 assert.equal(p.hatRadius*2,100);
 assert.equal(p.bodyRadius*2,65);
 assert.equal(p.noseZ,42);
 assert.deepEqual(p.finAngles,[0,120,240]);
 assert.equal(p.finOutline[1][0],41.5);
 assert.ok(p.finOutline[1][0]<p.hatRadius);
});

test('standalone animation shows approach, increasing depth and a settled frame before science',()=>{
 const depth=183;
 assert.ok(standaloneImpactFrame(0,depth).depthMm<0);
 const middle=standaloneImpactFrame(STANDALONE_IMPACT_END*.45,depth);
 assert.ok(middle.depthMm>0&&middle.depthMm<depth);
 assert.deepEqual(standaloneImpactFrame(STANDALONE_IMPACT_END*.9,depth),{depthMm:depth,settled:true});
 for(const jump of GROUND_SCIENCE_JUMPS)assert.equal(describeGroundScience(standaloneAssayProgress(standaloneAssayJump(jump.fraction))).cue,jump.id);
});
