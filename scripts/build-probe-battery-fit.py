#!/usr/bin/env python3
"""Layered OpenSCAD projections for the folded-crown battery installation drawing."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import importlib.util, tempfile, re
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import landscape, A4
from reportlab.lib.colors import HexColor
from reportlab.platypus import Paragraph
from reportlab.lib.styles import ParagraphStyle

sc=Path(__file__).with_name('build-probe-orthos.py')
spec=importlib.util.spec_from_file_location('cad_orthos',sc)
o=importlib.util.module_from_spec(spec);spec.loader.exec_module(o)
raw=(o.BASE/'A/probe.scad').read_text()
def dim(s):return float(re.search(rf'^\s*{s}=([.\d]+);',raw,re.M)[1])
bx,by,bz,z0=(dim(k) for k in ('battery_x','battery_y','battery_z','battery_base'))
assert (bx,by,bz,z0)==(60,57,33,244)
layers=[
 ('controller','avionics_and_chute();','#71a995','#386b64'),
 ('computer','flight_computer_bay();','#91c6bd','#3e8b8c'),
 ('radio','radio_bay();','#a2bbdb','#4c7595'),
 ('auger','auger_motor_mount();','#849bae','#3f6279'),
 ('cradle','battery_cradle();','#d0dee5','#425e73'),
 ('cells','battery_cells();','#efc18b','#875f3d')]
with tempfile.TemporaryDirectory() as t, ThreadPoolExecutor(max_workers=3) as pool:
 data=list(pool.map(lambda i:o.create((i[0],i[0],'',i[1]),Path(t)),layers))
out=o.OUT/'probe-battery-fit.pdf'
W,H=landscape(A4)
pdf=canvas.Canvas(str(out),pagesize=(W,H),invariant=1)
pdf.setTitle('FREYA Per-Probe Battery Installation and Coordinate Drawing')
ink='#193749';gray='#496677';teal='#08767a'
def col(h):return HexColor(h)
def t(x,y,s,n=10,b=False,c=ink):
 pdf.setFillColor(col(c));pdf.setFont('Helvetica-Bold' if b else 'Helvetica',n);pdf.drawString(x,y,s)
def note(s,x,y,w,n=9.3):
 q=Paragraph(s,ParagraphStyle('n',fontName='Helvetica',fontSize=n,leading=n*1.23,textColor=col(ink)));_,h=q.wrap(w,200);q.drawOn(pdf,x,y-h)
def rect(x,y,w,h,fill=None,stroke=None,dash=()):
 if fill:pdf.setFillColor(col(fill))
 if stroke:pdf.setStrokeColor(col(stroke))
 pdf.setLineWidth(.75);pdf.setDash(dash);pdf.rect(x,y,w,h,fill=bool(fill),stroke=bool(stroke));pdf.setDash()
def ln(x,y,X,Y,c=gray,d=()):
 pdf.setStrokeColor(col(c));pdf.setDash(d);pdf.setLineWidth(.75);pdf.line(x,y,X,Y);pdf.setDash()
def projected(loops,k,xx,yy,z_ref,fc,sc):
 p=pdf.beginPath()
 for loop in loops:
  for j,(x,y) in enumerate(loop):
   (p.moveTo if j==0 else p.lineTo)(xx+k*x,yy+k*(-y-z_ref))
  p.close()
 pdf.setFillColor(col(fc));pdf.setStrokeColor(col(sc));pdf.setLineWidth(.6);pdf.drawPath(p,fill=1,stroke=1,fillMode=0)
rect(0,H-103,W,103,'#10293d')
t(31,H-28,'FREYA / BATTERY PACKAGING / CONFIGURATIONS A AND B',10,True,'#9ce3dd')
t(31,H-61,'Two-cell cassette below the top hat',27,True,'#ffffff')
t(31,H-85,'Installation and clearance drawing · millimeters · native projected parts with envelope and datum overlays',10,False,'#d0e4eb')
t(32,470,'PLAN / VIEW FROM +Z',10,True,teal)
t(416,470,'FRONT / VIEW FROM +Y',10,True,teal)
rect(31,173,368,285,'#f0f6f7')
rect(415,173,394,285,'#f0f6f7')
x,y,k=212,315,2.65
pdf.setStrokeColor(col('#8aa8b6'));pdf.setLineWidth(.75);pdf.circle(x,y,47.5*k,fill=0,stroke=1)
for item,d in zip(layers,data):projected(d[2],k,x,y,0,*item[-2:])
rect(x-bx*k/2,y-by*k/2,bx*k,by*k,None,teal,(4,2))
ln(x-bx*k/2,y-by*k/2-10,x+bx*k/2,y-by*k/2-10,teal)
t(x-17,y-by*k/2-24,'60 X',9,True,teal)
ln(x+bx*k/2+9,y-by*k/2,x+bx*k/2+9,y+by*k/2,teal)
t(x+bx*k/2+14,y-7,'57 Y',9,True,teal)
t(49,187,'DASHED: 60 X × 57 Y PACK ENVELOPE',8.9,True)
x2,y2,k2=613,260,3.60
def zz(z):return y2+k2*(z-228)
for item,d in zip(layers,data):projected(d[0],k2,x2,y2,228,*item[-2:])
rect(x2-bx*k2/2,zz(z0),bx*k2,bz*k2,None,teal,(4,2))
ln(434,zz(278),790,zz(278),'#5e8896',(4,2))
t(434,zz(278)+8,'CROWN UNDERSIDE z=278',9,True,teal)
t(678,zz(z0)-14,'CASSETTE z=244–277',8.6,True,teal)
t(434,187,'33 mm RESERVATION IN Z; NATIVE CELLS AND CRADLE SHOWN',8.9,True)
t(32,148,'LEGEND',9,True,teal)
for i,((key,_,fc,_),name) in enumerate(zip(layers,['Controller','Flight computer','Radio','Auger motor/mount','Cassette cradle','Primary cell envelopes'])):
 xx=32+(i//3)*195; yy=126-(i%3)*16
 rect(xx,yy,11,10,fc);t(xx+16,yy+1,name,8.7)
note('<b>Fit review:</b> 152–176 g with margin vs. 264 g storage allocation. Neither heater nor optional capacitor is modeled. Connector strain relief, insertion and removal, post-shock retention, thermal behavior and delivered power remain open.',433,148,374,9.2)
ln(32,60,809,60)
t(32,44,'The enclosure projection is an overlay, not a fabrication cross section. See accompanying native STL/PDF pairs for component shape.',8.7,True)
t(32,27,'A/B PROBE SCAD SHA-256  '+o.HASH,7.9,False,gray)
pdf.showPage();pdf.save()
