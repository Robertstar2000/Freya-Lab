import test from 'node:test';
import assert from 'node:assert/strict';
import { AUGER_TRAVEL_MM, AUGER_FEED_MM_PER_REV, AUGER_FULL_STROKE_TURNS } from '../src/physics/augerFeed';
import {createDefaultScad} from '../src/physics/scadModel';
import {getMasterProbeGeometry,masterProbeScad} from '../src/physics/masterProbeGeometry';
test('auger rotates eight turns for one millimeter, and advances twenty millimeters in 160 turns',()=>{
 const state=createDefaultScad('A');
 assert.equal(AUGER_TRAVEL_MM,20);
 assert.equal(AUGER_FEED_MM_PER_REV,.125);
 assert.equal(AUGER_FULL_STROKE_TURNS,160);
 assert.equal(getMasterProbeGeometry({...state,probeKinematicState:'full_depth'}).augerTipZ,-20);
 assert.match(masterProbeScad({...state,probeKinematicState:'full_depth'}),/auger_tip_z=-20/);
 assert.match(masterProbeScad(state),/auger_output_turns_per_mm=8/);
});
