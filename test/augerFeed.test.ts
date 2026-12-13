import test from 'node:test';
import assert from 'node:assert/strict';
import { AUGER_TRAVEL_MM, AUGER_FEED_MM_PER_REV, AUGER_FULL_STROKE_TURNS } from '../src/physics/augerFeed';
import {createDefaultScad} from '../src/physics/scadModel';
import {getMasterProbeGeometry,masterProbeScad} from '../src/physics/masterProbeGeometry';
test('auger rotates eight turns for one millimeter, and advances forty millimeters in 320 turns',()=>{
 const state=createDefaultScad('A');
 assert.equal(AUGER_TRAVEL_MM,40);
 assert.equal(AUGER_FEED_MM_PER_REV,.125);
 assert.equal(AUGER_FULL_STROKE_TURNS,320);
 assert.equal(getMasterProbeGeometry({...state,probeKinematicState:'full_depth'}).augerTipZ,-40);
 assert.match(masterProbeScad({...state,probeKinematicState:'full_depth'}),/auger_tip_z=-40/);
 assert.match(masterProbeScad(state),/auger_output_turns_per_mm=8/);
});

test('clockwise from the lid advances through positive-angle artwork in reverse order',async()=>{
 const {augerLiftFrame,AUGER_LIFT_TURN_SIGN}=await import('../src/physics/augerFeed');
 assert.equal(AUGER_LIFT_TURN_SIGN,-1);
 assert.deepEqual(augerLiftFrame(.125),{current:0,next:3,blend:.5});
 assert.deepEqual([0,.25,.5,.75,1].map(turn=>augerLiftFrame(turn).current),[0,3,2,1,0]);
});
