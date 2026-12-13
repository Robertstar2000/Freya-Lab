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
 ('crown-groove','Perimeter groove','#8ca8b5','#315966','translate([0,0,crown_floor-1.8]) ring(2*(wire_r+1.3),2*(wire_r-1.3),1.8);'),
 ('antenna','Coiled piano wire','#eef4f6','#374e60','piano_wire_coil();'),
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
for point,num,at in [((1,3),'1',(219,254)),((-32,-3),'2',(85,222)),((0,41),'3',(230,417)),((38,-1),'4',(382,227))]:
 X,Y=x+point[0]*k,y+point[1]*k
 line(X,Y,*at)
 c.setFillColor(clr('#116f75'));c.circle(at[0],at[1],9,fill=1,stroke=0)
 label(at[0]-3,at[1]-3,num,9,True,'#ffffff')
label(408,468,'FRONT / FROM +Y / SAME NATIVE SOLIDS',10,True)
X,Y,K=605,397,3.4
for item,proj in zip(items,layers):
 if item[0]!='crown-groove':render(proj[0],item,X,Y,K,offset=(0,-288),sign=-1)
# OpenSCAD export uses SVG coordinates and reverses the ordinate in the native source.
# Reverse it here so the top rim is visibly above the pack and floor.
label(408,333,'PACKING AND INTERFACES',10,True,'#087b7d')
lines=[
 ('1  Central chute','Folded canopy sits in the center, below the rim.'),
 ('2  Shroud pockets','Two lateral shroud bundles stay inside the antenna groove.'),
 ('3  Piano-wire antenna','One flat coil lies in the outer groove; its fixed root turns upright.'),
 ('4  Retention features','Divider ribs, tie-down eyes and four crown seat bores.')]
for i,(a,b) in enumerate(lines):
 at=311-i*42
 label(408,at,a,11,True);label(408,at-15,b,9.8)
rect(405,112,398,38,'#eaf4f5')
label(416,128,'Nominal bay Ø88 × 17 deep, inside the Ø100 top hat.',10,True)
line(34,72,804,72,'#bdd2dd')
label(34,53,'The groove is nominally 2.6 mm wide and 1.8 mm deep. Flip to page 2 for the carrier extraction sequence.',10,True)
label(34,34,'COMMON PROBE SCAD SHA-256  '+o.HASH,8,False,'#426779')
c.showPage()
rect(0,H-102,W,102,'#102b3e')
label(31,H-28,'FREYA / CARRIER-TO-PROBE INTERFACE / DEPLOYMENT CONCEPT',10,True,'#9ee4df')
label(31,H-62,'Two independent breakaway lines',26,True,'#ffffff')
label(31,H-84,'Sequence only. Attachment locations are provisional; line lengths, timing and breaking loads are not assigned.',10,False,'#c3dbe3')
def path(pts,colour,width=1.8,dashed=False):
 c.setStrokeColor(clr(colour));c.setLineWidth(width)
 if dashed:c.setDash(4,3)
 for a,b in zip(pts,pts[1:]):c.line(*a,*b)
 c.setDash()
def dot(x,y,colour):
 c.setFillColor(clr(colour));c.circle(x,y,3.5,fill=1,stroke=0)
def probe(x,top):
 rect(x-40,top-36,80,36,'#7995a5')
 rect(x-26,top-63,52,27,'#7995a5')
 path([(x-26,top-63),(x,top-77),(x+26,top-63)],'#7995a5',3)
 rect(x-32,top-7,64,7,'#eff4f6')
 rect(x-17,top-5,34,5,'#aebdc5')
def steps(x,title,body):
 label(x+12,457,title,11,True)
 from reportlab.platypus import Paragraph
 from reportlab.lib.styles import ParagraphStyle
 p=Paragraph(body,ParagraphStyle('s',fontName='Helvetica',fontSize=9,leading=12,textColor=clr('#173348')))
 _,h=p.wrap(213,99);p.drawOn(c,x+12,167-h)
wire='#a45628'; chute='#07777d'; metal='#456c7b'
for x in [36,303,570]:
 rect(x,112,235,324,'#edf4f6')
 path([(x+21,402),(x+212,402)],metal,5)
 label(x+30,414,'INSIDE TOP OF CARRIER',8,True)
 dot(x+85,399,wire);dot(x+156,399,chute)
x=36;probe(x+117,314)
path([(x+85,399),(x+62,370),(x+84,346),(x+81,309)],wire,1.7,True)
path([(x+156,399),(x+176,367),(x+130,337),(x+124,310)],chute,1.7,True)
steps(x,'1 / STOWED IN CARRIER','The antenna lies flat in the perimeter groove. Its free end and the packed parachute each have their own light line to the carrier roof.')
x=303;probe(x+117,256)
path([(x+85,399),(x+78,307),(x+82,286)],wire)
path([(x+82,286),(x+81,263),(x+81,253)],'#28475a',2.7)
path([(x+156,399),(x+142,317),(x+128,278)],chute)
rect(x+113,268,29,10,'#d6a477')
path([(x+127,269),(x+119,255)],metal)
steps(x,'2 / PROBE CLEARS AND DROPS','Separation takes up slack. One line lifts the wire from its groove toward vertical; the other extracts the folded chute. Their relative timing is not assumed.')
x=570;probe(x+117,249)
path([(x+85,399),(x+82,362)],wire,1.7,True)
path([(x+156,399),(x+153,372)],chute,1.7,True)
for a,b in [(x+82,351),(x+153,361)]:
 path([(a-5,b-6),(a+5,b+6)],'#ab4b42',1.9);path([(a-5,b+6),(a+5,b-6)],'#ab4b42',1.9)
path([(x+81,246),(x+81,325)],'#28475a',2.7)
path([(x+119,249),(x+149,306),(x+171,306),(x+119,249)],metal)
c.setStrokeColor(clr(chute));c.setLineWidth(3);c.arc(x+139,291,x+181,329,0,180)
steps(x,'3 / BREAK AWAY AFTER EXTRACTION','The weak sections part after their respective items have been pulled out. The antenna remains attached at its root; the parachute remains attached by the probe-side bridle.')
label(37,72,'Verify clearance, line routing, repeatable payout, weak-link break loads, chute inflation, and the installed antenna angle/RF.',9.9,True)
label(37,49,'Only the light pull-away lines break. The parachute shrouds and the antenna root remain attached to the probe.',9.7)
c.showPage()
c.save()
