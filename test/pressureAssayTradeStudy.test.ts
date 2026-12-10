import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import test from 'node:test';
import assert from 'node:assert/strict';
import {PressureAssayTradeStudy} from '../src/components/PressureAssayTradeStudy';
import {createDefaultState, runFreyaSimulation} from '../src/physics/flightEngine';
import {readWorkspaceLocation, STUDY_HASH} from '../src/utils/workspaceNavigation';

const supersededHardware = /lab.on.chip|microfluidic|scintillator|\bLoC\b/i;
test('active trade study has the current pressure workflow and preserves the old route', () => {
  const route = readWorkspaceLocation(new URL('https://freya.example/'+STUDY_HASH));
  assert.equal(route.flight,'science-experiment');
  const markup = renderToStaticMarkup(React.createElement(PressureAssayTradeStudy));
  assert.match(markup,/Twelve-vial pressure assay trade study/);
  assert.match(markup,/While filling, use the piezoelectric transducer to estimate added mass by resonance/);
  assert.match(markup,/After sealing and mixing, establish the pressure baseline/);
  assert.doesNotMatch(markup,supersededHardware);
});
test('coupled trade mass rows account for pressure hardware using existing provisional allowances', () => {
  const {probeRows} = runFreyaSimulation(createDefaultState('A')).massBudget;
  assert.doesNotMatch(JSON.stringify(probeRows),supersededHardware);
  for (const [id,name,mass] of [['PRB-CAR','Twelve-vial',.142],['PRB-SCI','MEMS',.105],['PRB-DET','Pressure acquisition',.022]] as const) {
    const row = probeRows.find(r=>r.id===id);
    assert.ok(row);
    assert.ok(row.name.includes(name));
    assert.equal(row.cbeKg,mass);
  }
});
