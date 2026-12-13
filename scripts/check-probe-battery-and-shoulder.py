#!/usr/bin/env python3
"""Nominal source-derived clearance and integral-rib checks; no strength or tolerance claim."""
import concurrent.futures, re, subprocess, tempfile
from pathlib import Path
root=Path(__file__).resolve().parents[1]
cad=root/'public/assets/current-cad'
a=(cad/'A/probe.scad').read_text()
assert a==(cad/'B/probe.scad').read_text()
s=a.split('if(view=="plan")',1)[0]
def var(k):
 return float(re.search(rf'^\s*{k}=([.\d]+);',s,re.M)[1])
assert (var('shoulder_gusset_count'),var('shoulder_gusset_pitch'),var('shoulder_gusset_clock'))==(12,30,15)
assert (var('battery_x'),var('battery_y'),var('battery_z'))==(60,57,33)
# Contact fixtures exclude the deliberately joined roots of the gussets themselves.
fixtures={
 'Cell envelopes versus cradle':'intersection(){battery_cells();battery_cradle();}',
 'Pack versus three boards':'intersection(){battery_cassette();union(){avionics_and_chute();flight_computer_bay();radio_bay();}}',
 'Power bay versus crown':'intersection(){upper_power_hardware();crown_stowage();}',
 'Power bay versus full shell':'intersection(){upper_power_hardware();shell_blank();}',
 'Pack versus nominal auger and drive':'intersection(){battery_cassette();union(){nose_and_auger();auger_motor_mount();}}',
 'Pack versus science head actuators':'intersection(){battery_cassette();sample_tools();}',
 'Boards versus actuators':'intersection(){union(){flight_computer_bay();radio_bay();avionics_and_chute();}union(){sample_tools();auger_motor_mount();}}',
 'Pack outside nominal keep-out':'difference(){battery_cassette();translate([-30.005,-28.505,243.995]) cube([60.01,57.01,33.01]);}',
 'Gussets outside nominal radial limit':'difference(){shoulder_gussets(); translate([0,0,shoulder_z-shoulder_gusset_drop-1])cylinder(d=99.98,h=shoulder_gusset_drop+12,$fn=360);}',
 'Gussets cross service seam':'intersection(){shoulder_gussets(); translate([-55,-.30,shoulder_z-shoulder_gusset_drop-1])cube([110,.60,shoulder_gusset_drop+12]);}',
}
def examine(row):
 name,code=row
 path=Path(folder)/(re.sub(r'[^a-z]+','-',name.lower())+'.scad')
 path.write_text(s+code+'\n')
 r=subprocess.run(['openscad','--hardwarnings','--export-format','binstl','-o',str(path.with_suffix('.stl')),str(path)],capture_output=True,text=True,timeout=160)
 ok='Current top level object is empty.' in r.stderr and not path.with_suffix('.stl').exists()
 print(('CLEAR' if ok else 'INTERSECTION')+': '+name,flush=True)
 if not ok:print(r.stderr)
 return ok
with tempfile.TemporaryDirectory() as folder, concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
 checks=list(pool.map(examine,fixtures.items()))
assert all(checks)

# Compare the twelve added ribs with the plain shell. Independent overlap
# islands prove that each gusset penetrates the parent material in this solid model.
from struct import unpack_from
with tempfile.TemporaryDirectory() as temp:
 p=Path(temp)/'root-overlap.scad'; mesh=p.with_suffix('.stl')
 plain=s.replace('      shoulder_gussets();','      // Bare clamshell for this junction verification only.',1)
 p.write_text(plain+'\nintersection(){shell_blank(); shoulder_gussets();}\n')
 r=subprocess.run(['openscad','--hardwarnings','--export-format','binstl','-o',str(mesh),str(p)],check=True,capture_output=True,text=True,timeout=160)
 raw=mesh.read_bytes(); n=unpack_from('<I',raw,80)[0]; adj={}
 for i in range(n):
  tri=[unpack_from('<3f',raw,84+50*i+12+12*j) for j in range(3)]
  for v in tri:adj.setdefault(v,set()).update(tri)
 seen=set(); count=0
 for v in adj:
  if v in seen:continue
  count+=1;todo=[v];seen.add(v)
  while todo:
   for w in adj[todo.pop()]:
    if w not in seen:seen.add(w);todo.append(w)
 assert count==12, count
 print('INTEGRAL: all twelve gussets have volumetric overlap with the parent shell.')
