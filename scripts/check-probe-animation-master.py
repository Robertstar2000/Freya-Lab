#!/usr/bin/env python3
"""Check watertight print exports and nominal no-contact envelopes."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from collections import Counter, defaultdict
import hashlib, math, struct, subprocess, tempfile, sys
root=Path(__file__).resolve().parents[1]
cad=Path(sys.argv[1]) if len(sys.argv)>1 else root/'public/assets/current-cad'
p=cad/'A'
src=(p/'probe.scad').read_text()
assert src==(cad/'B/probe.scad').read_text()
for part in ['probe_shell_a','probe_shell_b','carousel_frame','scraper_print','crown_print']:
    dat=(p/f'{part}.stl').read_bytes()
    count=struct.unpack_from('<I',dat,80)[0]
    assert len(dat)==84+50*count and count>0
    e=Counter()
    graph=defaultdict(set)
    vs=set()
    for row in struct.iter_unpack('<12fH',dat[84:]):
        corners=[row[i:i+3] for i in (3,6,9)]
        assert len(set(corners))==3,part
        vs.update(corners)
        for x,y in zip(corners,corners[1:]+corners[:1]):
            e[tuple(sorted((x,y)))]+=1
            graph[x].add(y);graph[y].add(x)
    assert set(e.values())=={2},(part,Counter(e.values()))
    q=[next(iter(vs))]; done=set(q)
    for x in q:
        more=graph[x]-done
        done.update(more); q.extend(more)
    assert done==vs,(part,len(vs-done))
    if part=='carousel_frame':
        r=max(math.hypot(x,y) for x,y,z in vs)
        assert r<=22.001,r
        print(f'Carrier max radius {r:.3f} mm: nominal radial gap {22.5-r:.3f} mm')
    print(f'{part}: single connected watertight print; {count} faces; SHA-256 {hashlib.sha256(dat).hexdigest()}')
with tempfile.TemporaryDirectory() as d:
    parts=src.split('if(view=="plan")')[0]
    cases={
        'crown motor support vs. battery allocation':'intersection(){lid_motor_head_foot(); battery_envelope();}',
        'body board supports vs. battery allocation':'intersection(){{shell_board_mounts(1); shell_board_mounts(-1);} battery_envelope();}',
        'carousel motor ledge vs. rotary stack above drive top':'intersection(){shell_carousel_seat(); translate([0,0,drive_top-1]) cylinder(d=44,h=110);}',
        'loom grooves vs. retained outer-wall ligament':'intersection(){shell_loom_grooves(); ring(lower_od,49,shoulder_z-4);}',
        'crown-integral motor foot vs. science lid sweep':'intersection(){lid_motor_head_foot(); full_lid_sweep();}',
    }
    def check(item):
        i,(name,expr)=item
        f=Path(d)/f'case{i}.scad'
        f.write_text(parts+expr)
        mesh=f.with_suffix('.stl')
        r=subprocess.run(['openscad','--hardwarnings','-o',str(mesh),str(f)],capture_output=True,text=True,timeout=120)
        assert 'Current top level object is empty.' in r.stderr and not mesh.exists(),(name,r.stderr)
        return name
    with ThreadPoolExecutor(max_workers=3) as pool:
        for name in pool.map(check,enumerate(cases.items())):
            print(name+': clear at nominal CAD')
