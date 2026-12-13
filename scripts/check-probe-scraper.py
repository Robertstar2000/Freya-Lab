#!/usr/bin/env python3
"""Verify the stock ramp angle and selected nominal interference envelopes, not dust flow."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import re
import math
import struct
import subprocess
import tempfile

repo = Path(__file__).resolve().parents[1]
baseline = repo / 'public/assets/current-cad'
default = baseline / 'A/probe.scad'
assert default.read_bytes() == (baseline / 'B/probe.scad').read_bytes()
raw = default.read_text()
defs = raw.split('if(view=="plan")')[0]
with tempfile.TemporaryDirectory() as tmp:
    directory = Path(tmp)
    floor = directory/'floor.scad'
    floor.write_text(defs + 'chute_strip(scraper_x0,scraper_x1,-1.46,2.92,0,1.05);\n')
    mesh = directory/'floor.stl'
    subprocess.run(['openscad','--hardwarnings','--export-format','binstl','-o',str(mesh),str(floor)],
                   check=True,capture_output=True)
    vertices = []
    for row in struct.iter_unpack('<12fH',mesh.read_bytes()[84:]):
        vertices.extend(tuple(row[i:i+3]) for i in [3,6,9])
    start = min(x for x,_,_ in vertices)
    end = max(x for x,_,_ in vertices)
    za = min(z for x,_,z in vertices if x == start)
    zb = min(z for x,_,z in vertices if x == end)
    assert start > 5 and 19 < end < 20
    assert abs((za-zb)-(end-start)) < 1e-4, 'Expected 45 degrees down toward the vial'
    print(f'Native chute floor: {end-start:.2f} mm radial run, {za-zb:.2f} mm drop')
    bore = float(re.search(r'^scraper_shield_bore=([.\d]+);',raw,re.M)[1])
    segments = int(re.search(r'^\$fn=(\d+);',raw,re.M)[1])
    min_radial = bore/2*math.cos(math.pi/segments)-math.hypot(5,.55)
    assert .19 < min_radial < .23, min_radial
    print(f'Shield Ø{bore:g}: minimum modeled radial gap {min_radial:.3f} mm')
    # Measure the helix sign from native mesh vertices near its outer edge
    # at successive Z slices; do not assume OpenSCAD twist uses the right-hand rule.
    rotor_src=directory/'rotor.scad'
    rotor_src.write_text(defs + 'sampler_rotor();\n')
    rotor_mesh=directory/'rotor.stl'
    subprocess.run(['openscad','--hardwarnings','--export-format','binstl','-o',str(rotor_mesh),str(rotor_src)],
                   check=True,capture_output=True)
    slices={}
    for row in struct.iter_unpack('<12fH',rotor_mesh.read_bytes()[84:]):
        for i in (3,6,9):
            x,y,z=row[i:i+3]
            if math.hypot(x,y)>4.96 and 209<z<225:
                slices.setdefault(z,set()).add(math.atan2(y,x))
    section=list(sorted(slices.items()))
    assert len(section)>=5
    def center(angles):
        return math.atan2(sum(math.sin(a) for a in angles),sum(math.cos(a) for a in angles))
    for (z0,angles0),(z1,angles1) in zip(section,section[1:]):
        delta=(center(angles1)-center(angles0)+math.pi)%(2*math.pi)-math.pi
        assert abs(math.degrees(delta)/(z1-z0)-17)<.03
    print('Native helix increases +17° per mm in Z: clockwise shaft rotation lifts.')
    cases = ['park_clearance','dose_clearance','dose_cavity','dose_cavity_low',
             'dose_cavity_high','tool_rotor_clearance','auger_tool_clearance','full_stroke','auger_swept_tool_clearance','shield_collar_clearance']
    def check(case):
        args = ['-D','view="auger_tool_clearance"','-D','auger_tip_z=-40'] if case=='full_stroke' else ['-D',f'view="{case}"']
        trap = directory/f'{case}.stl'
        r = subprocess.run(['openscad','--hardwarnings',*args,'-o',str(trap),str(default)],
                           capture_output=True,text=True,timeout=80)
        assert 'Current top level object is empty.' in r.stderr and not trap.exists(),(case,r.stderr)
        assert not re.search(r'^(ERROR|WARNING):',r.stderr,re.M),r.stderr
        return case
    with ThreadPoolExecutor(max_workers=4) as worker:
        for case in worker.map(check,cases):
            print(f'{case}: clear')
