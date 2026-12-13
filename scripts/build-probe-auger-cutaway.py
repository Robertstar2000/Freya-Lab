#!/usr/bin/env python3
"""Add CAD-based cutaway layers for the moving 40 mm auger illustration."""
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from pathlib import Path
import json
import subprocess as sp
import tempfile
import os

root=Path(__file__).resolve().parents[1]
src=root/'public/assets/current-cad/A/probe.scad'
out=root/'public/assets/probe-cutaways'
manifest=out/'manifest.json'
raw=src.read_bytes()
data=json.loads(manifest.read_text())
assert data['scadSha256']==sha256(raw).hexdigest()
defs=raw.decode().split('if(view=="plan")')[0]
a=defs.index('module nose_and_auger(){')
b=defs.index('  sampler_rotor();',a)
nose=defs[a:b].replace('nose_and_auger','nose_only')+'}\n'
shaft='module shaft_only(){sampler_rotor();}\n'
fixed='''nose_only(); shell_half(-1); crown_stowage(); upper_power_hardware();
intersection(){
  union(){drive_and_bearings(true); rotor(); lifted_seal(12);}
  translate([-55,-55,60]) cube([110,54,172]);
}
fixed_scraper(); integrated_wiper();
// Rear half of the source-native upper bridge: ties the sleeve zone into the shell.
intersection(){
  upper_load_bridge();
  translate([-55,-55,rim_z+14]) cube([110,55,25]);
}
'''
sleeve='''intersection(){
  load_sleeve();
  translate([-12,-13,nose_z+2]) cube([24,13,scraper_floor(scraper_x0)-nose_z+2.6]);
}
'''
def mesh(d,name,body):
 spec=d/(name+'.scad')
 spec.write_text(defs.replace('auger_tip_z=0;','auger_tip_z=-40;')+nose+shaft+body)
 sp.run(['openscad','--hardwarnings','--export-format','binstl','-o',str(d/(name+'.stl')),str(spec)],
        check=True,capture_output=True,timeout=160)
with tempfile.TemporaryDirectory(prefix='freya-section-') as temp:
 d=Path(temp)
 with ThreadPoolExecutor(max_workers=3) as w:
  list(w.map(lambda p: mesh(d,*p),[('section',fixed),('sleeve',sleeve),('shaft','shaft_only();')]))
 renderer=root/'scripts/render-probe-cutaways.blender.py'
 prefix=renderer.read_text().split('objects={k:stl')[0]
 helper=renderer.read_text().split('def look(o,target):')[1].split('frames={}')[0].replace(" if 'lid' in objects: objects['lid'].location.z=lift\n", '')
 (d/'layers.py').write_text(prefix+'objects={k:stl(k,m) for k,m in {"section":drive,"sleeve":sleeveBlue,"shaft":steel}.items()}\n'+'def look(o,target):'+helper+"""
scene.cycles.samples=24
target=(0,0,132)
offset=(35,640,0)
scale=566
marks={'augerOutlet':(0,0,220),'nose':(0,0,0),'maxTip':(0,0,-40),
       'augerLow':(0,0,47),'hat':(-41,0,255),
       'tubeFoot':(-8.95,0,48),'tubeWall':(-8.95,0,128),'tubeMouth':(-8.95,0,219),
       'boreLeft':(-5.6,0,128),'boreRight':(5.6,0,128)}
frames={'auger-section':setup('auger-section',['section','sleeve'],target,offset,scale,0,marks)}
scene.render.film_transparent=True
background.hide_render=True
scene.render.image_settings.color_mode='RGBA'
scene.cycles.samples=15
for k in range(4):
 objects['shaft'].rotation_euler.z=k*pi/2
 frame_key=f'auger-spin-{k}'
 frames[frame_key]=setup(frame_key,['shaft'],target,offset,scale,0,marks)
(wd/'camera.json').write_text(json.dumps(frames))
""")
 sp.run(['blender','-b','-t','8','--python-exit-code','1','--python',str(d/'layers.py'),'--',temp],
        check=True,env={**os.environ,'BLENDER_USER_CONFIG':temp})
 frames=json.loads((d/'camera.json').read_text())
 # Use a fully composited reference frame for the Open Full Size and the
 # manual assay views. The animation itself composites all shaft poses.
 from PIL import Image, ImageDraw
 still=Image.open(d/'auger-section.png').convert('RGBA')
 spin=Image.open(d/'auger-spin-1.png').convert('RGBA')
 points=frames['auger-section']; y0=points['nose'][1]; y1=points['maxTip'][1]
 y=round(still.height*(y0+.78*(y1-y0)))
 alpha=spin.getchannel('A')
 ImageDraw.Draw(alpha).rectangle((0,y,still.width,still.height),fill=0)
 spin.putalpha(alpha)
 still.alpha_composite(spin);still.save(d/'auger-preview.png')
 frames['auger-preview']=points
 for k in frames:
  sp.run(['convert',str(d/(k+'.png')),'-strip','-quality','91',str(out/(k+'.webp'))],check=True)
 # Re-read here so a feed-only render completed during this job is preserved.
 data=json.loads(manifest.read_text())
 assert data['scadSha256']==sha256(raw).hexdigest()
 data['frames'].update(frames)
 manifest.write_text(json.dumps(data,indent=2)+'\n')
