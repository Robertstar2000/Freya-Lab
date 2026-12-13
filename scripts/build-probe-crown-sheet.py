#!/usr/bin/env python3
"""Layered native top projections retain the details hidden in the assembly silhouette."""
import hashlib, importlib.util, math, tempfile
from pathlib import Path
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4, landscape
from reportlab.pdfgen import canvas
p=Path(__file__).with_name('build-probe-orthos.py')
spec=importlib.util.spec_from_file_location('orthos',p)
o=importlib.util.module_from_spec(spec)
spec.loader.exec_module(o)
items=[
 ('crown-tray','Recess and divider ribs','#dce8ee','#304e63', 'crown_tray();'),
 ('crown-ribs','Divider ribs and recess rim','#b7cbd6','#304e63','intersection(){crown_tray(); translate([0,0,crown_floor+1]) cylinder(d=100,h=1);}'),
 ('chute','Folded canopy','#e59b61','#763f1f', 'canopy_pack();'),
 ('shroud-packs','Parachute shroud packs','#f6d991','#935f2c','shroud_packs();'),
 ('antenna-mount','Insulated reel envelopes','#a0c8cf','#315966','wire_reels();'),
 ('antenna','Coiled piano wire','#d9e0e3','#495e6a','piano_wire_coils();'),
 ('riser-anchor','Riser tie-downs','#7b919e','#294c60','crown_riser_anchors();')]
from concurrent.futures import ThreadPoolExecutor
with tempfile.TemporaryDirectory() as root, ThreadPoolExecutor(max_workers=4) as pool:
 tmp=Path(root)
 layers=list(pool.map(lambda a:o.create((a[0],a[1],'',a[-1]),tmp),items))
W,H=landscape(A4)
out=o.OUT/'probe-top-hat-stowage.pdf'
c=canvas.Canvas(str(out),pagesize=(W,H),invariant=True)
c.setTitle('FREYA top-hat recessed deployment stowage')
def clr(s):return HexColor(s)
def label(x,y,v,size=11,b=False,col='#173348'):
 c.setFillColor(clr(col));c.setFont('Helvetica-Bold' if b else 'Helvetica',size);c.drawString(x,y,v)
def rect(x,y,w,h,fill):
 c.setFillColor(clr(fill));c.rect(x,y,w,h,stroke=0,fill=1)
def line(x,y,a,b,col='#426779'):
 c.setStrokeColor(clr(col));c.setLineWidth(.65);c.line(x,y,a,b)
def render(shapes,layer,xx,yy,k,offset=(0,0),sign=1):
 path=c.beginPath()
 for loop in shapes:
  for n,(x,y) in enumerate(loop):
   (path.lineTo if n else path.moveTo)(xx+(x-offset[0])*k,yy+sign*(y-offset[1])*k)
  path.close()
 c.setFillColor(clr(layer[2]));c.setStrokeColor(clr(layer[3]));c.setLineWidth(.6)
 c.drawPath(path,fill=1,stroke=1,fillMode=0)
rect(0,H-102,W,102,'#102b3e')
label(31,H-28,'FREYA / PROBE HARDWARE / TOP HAT / COMMON A + B',10,True,'#9ee4df')
label(31,H-62,'Recessed parachute and antenna stowage',25,True,'#ffffff')
label(31,H-84,'Source-derived concept geometry  |  All dimensions nominal in mm  |  Not for fabrication',10,False,'#c3dbe3')
label(34,468,'PLAN / FROM +Z / NATIVE LAYERED OUTLINES',10,True)
x,y,k=208,256,3.53
for item,proj in zip(items,layers):render(proj[2],item,x,y,k)
for point,num,at in [((1,3),'1',(219,254)),((-32,-3),'2',(85,222)),((1,32),'3',(230,408)),((38,-1),'4',(382,227))]:
 X,Y=x+point[0]*k,y+point[1]*k
 line(X,Y,*at)
 c.setFillColor(clr('#116f75'));c.circle(at[0],at[1],9,fill=1,stroke=0)
 label(at[0]-3,at[1]-3,num,9,True,'#ffffff')
label(408,468,'FRONT / FROM +Y / SAME NATIVE SOLIDS',10,True)
X,Y,K=605,397,3.4
for item,proj in zip(items,layers):render(proj[0],item,X,Y,K,offset=(0,-288),sign=-1)
# OpenSCAD export uses SVG coordinates and reverses the ordinate in the native source.
# Reverse it here so the top rim is visibly above the pack and floor.
label(408,333,'PACKING AND INTERFACES',10,True,'#087b7d')
lines=[
 ('1  Central chute','Folded canopy sits in the center, below the rim.'),
 ('2  Shroud pockets','Two lateral coils keep the parachute lines out of the wire wells.'),
 ('3  Piano-wire antennas','Two separate coils and reel envelopes, with feedthroughs.'),
 ('4  Retention features','Divider ribs, tie-down eyes and four crown seat bores.')]
for i,(a,b) in enumerate(lines):
 at=311-i*42
 label(408,at,a,11,True);label(408,at-15,b,9.8)
rect(405,112,398,38,'#eaf4f5')
label(416,128,'Nominal bay Ø88 × 17 deep, inside the Ø100 top hat.',10,True)
line(34,72,804,72,'#bdd2dd')
label(34,53,'Pack sizing, deployment and snag clearance, impact retention, and antenna/RF tests remain open.',10,True)
label(34,34,'COMMON PROBE SCAD SHA-256  '+o.HASH,8,False,'#426779')
c.showPage()
c.save()
