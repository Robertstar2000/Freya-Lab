"""Blender-native PBR, studio lighting, exact mesh transforms; no topology edits."""
from pathlib import Path
import sys
import json
import bpy
from math import pi
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

wd=Path(sys.argv[sys.argv.index('--')+1])
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=40
scene.cycles.use_denoising=False
scene.cycles.max_bounces=6
scene.render.image_settings.file_format='PNG'
scene.render.resolution_x=1104
scene.render.resolution_y=718
scene.render.resolution_percentage=100
scene.world=bpy.data.worlds.new('Soft fill')
scene.world.use_nodes=True
scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.17,.24,.36,1)
scene.world.node_tree.nodes['Background'].inputs[1].default_value=.38
scene.view_settings.view_transform='AgX'

def material(name,c,metal,rough,micro=0,coat=0):
 m=bpy.data.materials.new(name);m.use_nodes=True
 n=m.node_tree.nodes; l=m.node_tree.links; p=n['Principled BSDF']
 p.inputs['Base Color'].default_value=(*c,1);p.inputs['Metallic'].default_value=metal
 p.inputs['Roughness'].default_value=rough;p.inputs['Coat Weight'].default_value=coat
 if micro:
  t=n.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=150
  b=n.new('ShaderNodeBump');b.inputs['Strength'].default_value=micro;b.inputs['Distance'].default_value=.12
  l.new(t.outputs['Fac'],b.inputs['Height']);l.new(b.outputs['Normal'],p.inputs['Normal'])
 return m
shell=material('Carbon composite',(.049,.062,.075),.33,.27,.13,.22)
steel=material('Satin stainless steel',(.30,.35,.42),.83,.26,.08)
drive=material('Machined titanium',(.17,.22,.26),.82,.35,.08)
brass=material('Amber anodized inspection finish',(.43,.215,.054),.59,.32,.06)
topmetal=material('Silver lid pods',(.36,.47,.52),.72,.3,.05)
board=material('Solder mask green',(.038,.20,.145),.2,.34,.09)
piezo=material('Piezo package',(.04,.28,.29),.52,.25,.10)
tan=material('Fabric and nickel crown stowage',(.43,.28,.14),.22,.47,.19)
vmat=material('Warm stainless vessel',(.44,.31,.19),.64,.28,.07)
back=material('Matte slate studio backing',(.022,.039,.062),.04,.73)

def stl(key,mat):
 bpy.ops.wm.stl_import(filepath=str(wd/f'{key}.stl'))
 o=bpy.context.object;o.name=key;o.data.materials.append(mat)
 return o
objects={k:stl(k,m) for k,m in {'shell':shell,'auger':steel,'drive':drive,'crown':tan,'avionics':board,
 'feedRotor':steel,'feedVial':vmat,'home':vmat,'dose':vmat,'lid':topmetal,'tool':brass,'vial':vmat,'piezo':piezo,'pod':topmetal}.items()}
def look(o,target):
 o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()

bpy.ops.mesh.primitive_plane_add(size=1600); background=bpy.context.object
background.data.materials.append(back)
camera=bpy.data.objects.new('Camera',bpy.data.cameras.new('Orthographic'))
scene.collection.objects.link(camera);scene.camera=camera
camera.data.type='ORTHO';camera.data.clip_end=2400

def light(name,strength,color,size):
 data=bpy.data.lights.new(name,'AREA');data.shape='DISK';data.energy=strength;data.color=color;data.size=size
 obj=bpy.data.objects.new(name,data);scene.collection.objects.link(obj);return obj
key=light('Key softbox',1,(1,.88,.73),1)
fill=light('Cool edge',1,(.54,.76,1),1)
rim=light('White rim',1,(1,.96,.89),1)

def setup(name,shown,target,offset,scale,lift=0,marks={}):
 for k,o in objects.items():o.hide_render=k not in shown
 objects['lid'].location.z=lift
 c=Vector(target);cam=Vector(offset)
 camera.location=c+cam;look(camera,c);camera.data.ortho_scale=scale
 # Backdrop lies behind the selected stage in the camera plane for soft shadows.
 background.location=c-cam.normalized()*scale*.72
 background.rotation_euler=cam.to_track_quat('Z','Y').to_euler()
 # Absolute energy follows the square of framing size for stable close-ups.
 for obj,d,p,s in [(key,(.22,.65,1.15),48,.70),(fill,(-.62,.50,.18),26,.55),(rim,(.46,-.72,.64),43,.60)]:
  obj.location=c+Vector(d)*scale;look(obj,c);obj.data.energy=p*scale**2;obj.data.size=s*scale
 bpy.context.view_layer.update()
 proj={}
 for k,v in marks.items():
  r=world_to_camera_view(scene,camera,Vector(v))
  proj[k]=[round(r.x,5),round(1-r.y,5)]
 scene.render.filepath=str(wd/f'{name}.png')
 bpy.ops.render.render(write_still=True)
 return proj
frames={}
frames['probe']=setup('probe',['shell','auger','drive','home','lid','tool','crown','avionics'],(0,0,151),(143,660,89),516,0,
                      {'crown':(0,3,292),'auger':(0,7,170),'nose':(0,1,33)})
for k in range(5):
 lift=k*3
 frames[f'lid-{k}']=setup(f'lid-{k}',['home','lid','tool','auger'],(1,0,206),(85,190,103),95,lift,
             {'lid':(15.53,6.91,204+lift),'rim':(12,13.4,202),'auger':(0,0,222)})
# The installed rotor and scraper sit in the same orthographic camera as the
# single parked vial. Omit neighboring hardware from this inspection view.
feed_target=(7,0,209)
feed_eye=(35,-155,78)
feed_scale=60
feed_marks={'augerLow':(4.0,-1.5,194),'flightTop':(4.4,-.8,224.5),
           'shield':(-5.0,-4,223.9),'catch':(4.9,-4.1,221.95),
           'inlet':(6.65,0,220.05),'outlet':(19.18,0,207.6),'drop':(19.18,0,200.7),
           'motor':(16.1,-2.7,219.9)}
frames['feed']=setup('feed',['feedVial','tool','feedRotor'],feed_target,feed_eye,feed_scale,0,feed_marks)
frames['feed-base']=setup('feed-base',['feedVial','tool'],feed_target,feed_eye,feed_scale,0,feed_marks)
scene.render.film_transparent=True
background.hide_render=True
scene.render.image_settings.color_mode='RGBA'
scene.cycles.samples=20
for j in range(4):
 name=f'feed-rotor-{j}'
 objects['feedRotor'].rotation_euler.z=pi*j/2
 frames[name]=setup(name,['feedRotor'],feed_target,feed_eye,feed_scale,0,feed_marks)
scene.render.film_transparent=False
scene.render.image_settings.color_mode='RGB'
scene.cycles.samples=40
background.hide_render=False
frames['park']=setup('park',['home','tool','auger'],(0,0,199),(20,46,330),76,0,
             {'wiper':(17,-2.08,204),'home':(17,0,200)})
# Two enlarged views of the exact sensor assemblies. Turn the dry-side vial
# floor up and move the separate pressure lid beside it for inspection.
for name in ['vial','piezo']:
 objects[name].rotation_euler.y=pi
 objects[name].location=(8,0,0)
objects['pod'].location=(-7,0,-104)
frames['piezo']=setup('piezo',['vial','piezo','pod'],(0,0,-1),(-1,-10,28),34,0,
             {'piezo':(-8,-.2,.48),'mems':(9,0,2.75),'vial':(-9,1,-3)})
(wd/'camera.json').write_text(json.dumps(frames))
