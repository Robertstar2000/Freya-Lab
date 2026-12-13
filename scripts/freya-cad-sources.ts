import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createDefaultState,runFreyaSimulation} from '../src/physics/flightEngine';
import { masterProbeScad } from '../src/physics/masterProbeGeometry';
import {generateLiveScadSource, type ScadExportTarget} from '../src/physics/scadModel';

const out=resolve(process.argv[2]??'public/assets/current-cad');
for (const config of ['A','B'] as const) {
  const state=createDefaultState(config), result=runFreyaSimulation(state);
  const dir=resolve(out,config);mkdirSync(dir,{recursive:true});
  for (const target of ['probe','carrier_release','mortar_cutaway','probe_mech','probe_power','probe_shoulder','probe_shell_a','probe_shell_b','probe_battery','probe_battery_cradle','reentry2d','reentry_rcs','reentry_module','capsule'] as ScadExportTarget[]) {
    const source=target==='probe'||target==='probe_mech' ? masterProbeScad(state.scad,target==='probe_mech',true) : generateLiveScadSource(state,result.scadDerived,target,result);
    writeFileSync(resolve(dir,target+'.scad'),source);
    if(target==='probe') {
      if (!source.includes('view="section";')) throw new Error('Probe section default not found');
      writeFileSync(resolve(dir,'probe_plan.scad'),source.replace('view="section";','view="plan";'));
      for (const part of ['carousel_frame','scraper_print','crown_print'] as const)
        writeFileSync(resolve(dir,part+".scad"),source.replace('view="section";','view="' + part + '";'));
    }
  }
}
