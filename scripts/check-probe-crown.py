#!/usr/bin/env python3
"""Read-only native boolean checks of the nominal probe crown; not a deployment test."""
from pathlib import Path
from struct import unpack_from
from subprocess import run
from tempfile import TemporaryDirectory
from math import hypot

cad=Path(__file__).resolve().parents[1]/'public/assets/current-cad'
a=(cad/'A/probe.scad').read_bytes()
assert a==(cad/'B/probe.scad').read_bytes()
common=a.decode().split('if(view=="plan")',1)[0]
pack='canopy_pack();shroud_packs();piano_wire_coil();'
fixtures={
 'folded-hardware':'union(){'+pack+'crown_riser_anchors();}',
 'canopy-vs-lines-and-wire':'intersection(){canopy_pack();union(){shroud_packs();piano_wire_coil();}}',
 'lines-vs-wire':'intersection(){shroud_packs();union(){piano_wire_coil();}}',
 'pack-vs-ribs':'intersection(){union(){'+pack+'} intersection(){crown_tray();translate([0,0,crown_floor+.21]) cylinder(d=99,h=18);}}',
 'stowed-wire-vs-tray':'intersection(){piano_wire_coil();crown_tray();}',
 'crown-vs-avionics':'intersection(){crown_stowage();union(){avionics_and_chute();auger_motor_mount();}}',
}
with TemporaryDirectory() as tmp:
 for name,code in fixtures.items():
  source=Path(tmp)/(name+'.scad');mesh=source.with_suffix('.stl')
  source.write_text(common+code+'\n')
  p=run(['openscad','--hardwarnings','--export-format','binstl','-o',str(mesh),str(source)],capture_output=True,text=True,timeout=100)
  if name=='folded-hardware':
   assert p.returncode==0,p.stderr
   b=mesh.read_bytes()
   vertices=[unpack_from('<3f',b,84+50*i+12+12*j) for i in range(unpack_from('<I',b,80)[0]) for j in range(3)]
   z=max(v[2] for v in vertices)
   r=max(hypot(*v[:2]) for v in vertices)
   assert z<298 and r<44,(z,r)
   print(f'{name}: max Z={z:.2f} mm; max radius={r:.2f} mm.')
  else:
   assert 'Current top level object is empty.' in p.stderr and not mesh.exists(),p.stderr
   print(f'{name}: clear.')
