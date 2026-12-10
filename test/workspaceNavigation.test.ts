import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readWorkspaceLocation, workspaceHref, WORKSPACE_NAV} from '../src/utils/workspaceNavigation';

const at = (path: string) => new URL(path,'https://freya.example');
test('every workspace tab has a stable shareable route', () => {
  assert.equal(WORKSPACE_NAV.length,9);
  for (const [id] of WORKSPACE_NAV) assert.equal(readWorkspaceLocation(at(workspaceHref(id))).view,id);
});
test('retired workspace links open the current equivalents', () => {
  assert.equal(readWorkspaceLocation(at('/#science-experiment-trade-study')).flight,'science-experiment');
  assert.equal(readWorkspaceLocation(at('/?view=flight&flight=compatibility#scr-t22')).flight,'trades');
  assert.equal(readWorkspaceLocation(at('/?view=science&science=assay')).science,'assay');
  assert.equal(readWorkspaceLocation(at('/?view=science&science=loc')).science,'assay');
  assert.deepEqual(readWorkspaceLocation(at('/?view=unknown&science=unknown')), {view:'mission',flight:'edl',science:'animation'});
});
