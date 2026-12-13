#!/usr/bin/env python3
"""Render presentation cutaways from live SCAD, not hand-invented probe geometry.

Run with Python 3, OpenSCAD, Blender 4 and ImageMagick. Material appearance and
lighting are illustrative. Motion/measurements are drawn by the playback engine.
Run build-probe-auger-cutaway.py afterward to complete the scene manifest.
"""
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from pathlib import Path
import json
import subprocess as sp
import tempfile
import sys

ROOT=Path(__file__).resolve().parents[1]
SRC=ROOT/'public/assets/current-cad/A/probe.scad'
OUT=ROOT/'public/assets/probe-cutaways'
raw=SRC.read_bytes()
assert raw==(ROOT/'public/assets/current-cad/B/probe.scad').read_bytes()
defs=raw.decode().split('if(view=="plan")')[0]
objects={
 'shell':'shell_half(-1);',
 'auger':'nose_and_auger();',
 'drive':'drive_and_bearings(true); auger_motor_mount();',
 'crown':'crown_stowage();',
 'avionics':'upper_power_hardware();',
 'home':'rotor();',
 'dose':'rotor();',
 'lid':'lifted_seal(0);',
 'tool':'fixed_scraper(); integrated_tool_web(); integrated_wiper();',
 'feedRotor':'intersection(){sampler_rotor();translate([-7,-7,rim_z-16]) cube([14,14,43]);}',
 'feedTube':'intersection(){load_sleeve();translate([-10,0,rim_z-26]) cube([20,11,49]);}',
 'feedVial':'rotate([0,0,dose_clock]) translate([0,0,vial_z]) vial();',
 'vial':'intersection(){ vial(); translate([0,-5,-1]) cube([24,10,7]); }',
 'piezo':'bottom_piezo();',
 'pod':'translate([0,0,vial_h+4]) lid_pod();',
}
def process(wd,item):
 name,shape=item
 scad=wd/f'{name}.scad'
 spec=defs
 if name=='dose':
  spec=spec.replace('index_position=0;','index_position=1;').replace('rotor_offset=0;','rotor_offset=5;')
 scad.write_text(spec+shape)
 cmd=['openscad','--hardwarnings','--export-format','binstl','-o',str(wd/f'{name}.stl'),str(scad)]
 try: sp.run(cmd,check=True,capture_output=True,timeout=180)
 except sp.CalledProcessError as e: raise RuntimeError(e.stderr.decode()) from e
 print('mesh',name,flush=True)

feed_only='--feed-only' in sys.argv
if feed_only:
 objects={k:v for k,v in objects.items() if k in ('tool','feedRotor','feedVial','feedTube')}
OUT.mkdir(exist_ok=True,parents=True)
with tempfile.TemporaryDirectory(prefix='freya-render-') as tmp:
 wd=Path(tmp)
 with ThreadPoolExecutor(max_workers=5) as pool:
  list(pool.map(lambda item: process(wd,item),objects.items()))
 sp.run(['blender','-b','-t','8','--python-exit-code','1','--python',str(ROOT/'scripts/render-probe-cutaways.blender.py'),'--',tmp]+(['--feed-only'] if feed_only else []),check=True)
 frames=json.loads((wd/'camera.json').read_text())
 for key in frames:
  sp.run(['convert',str(wd/f'{key}.png'),'-strip','-quality','88',str(OUT/f'{key}.webp')],check=True)
 manifest=OUT/'manifest.json'
 if feed_only:
  prior=json.loads(manifest.read_text())
  assert prior['scadSha256']==sha256(raw).hexdigest()
  frames={**prior['frames'],**frames}
 manifest.write_text(json.dumps({'scadSha256':sha256(raw).hexdigest(),'frames':frames},indent=2)+'\n')
