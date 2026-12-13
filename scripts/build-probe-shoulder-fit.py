#!/usr/bin/env python3
"""Native cut plan and visible side profiles of the twelve-rib top-hat shoulder."""
import importlib.util, re, subprocess, tempfile
from pathlib import Path
from math import sin, cos, radians
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import landscape, A4
from reportlab.lib.colors import HexColor
from reportlab.platypus import Paragraph
from reportlab.lib.styles import ParagraphStyle

sp=importlib.util.spec_from_file_location('ortho',Path(__file__).with_name('build-probe-orthos.py'))
o=importlib.util.module_from_spec(sp);sp.loader.exec_module(o)
raw=(o.BASE/'A/probe.scad').read_text()
def value(k):return float(re.search(rf'^\s*{k}=([.\d]+);',raw,re.M)[1])
n=int(value('shoulder_gusset_count'));step=value('shoulder_gusset_pitch');phase=value('shoulder_gusset_clock')
datum=value('shoulder_z');drop=value('shoulder_gusset_drop');cut=datum-6
with tempfile.TemporaryDirectory() as folder:
 q=Path(folder); src=q/'cut.scad'; svg=src.with_suffix('.svg')
 src.write_text(o.SCAD+f'\nprojection(cut=true) translate([0,0,-{cut}]) shoulder_gussets();\n')
 subprocess.run(['openscad','--hardwarnings','-o',str(svg),str(src)],check=True,capture_output=True,timeout=90)
 rings=[]
 for match in re.findall(r'^M (.*?)\bz',svg.read_text(),re.M|re.S):
  rings.append([(float(x),float(y)) for x,y in re.findall(r'(-?[\d.]+),(-?[\d.]+)',match)])
 assert len(rings)==n
 for ring in rings:
  assert max((x*x+y*y)**.5 for x,y in ring) < 50
 rib=o.create(('shoulder-rib','Rib','','shoulder_gusset();'),q)
 shoulder=o.create(('upper-shoulder','Shoulder','','reinforced_shouldering();'),q)
out=o.OUT/'probe-shoulder-reinforcement.pdf'
p=canvas.Canvas(str(out),pagesize=landscape(A4),invariant=1)
p.setTitle('FREYA upper shoulder: twelve external gussets')
W,H=landscape(A4); navy='#102a3e'; teal='#08777b'; gray='#45687b'; ink='#18384e'
def c(h):return HexColor(h)
def txt(x,y,s,n=10,b=False,cl=ink,mid=False):
 p.setFillColor(c(cl));p.setFont('Helvetica-Bold' if b else 'Helvetica',n)
 (p.drawCentredString if mid else p.drawString)(x,y,s)
def box(x,y,w,h,fill):
 p.setFillColor(c(fill));p.rect(x,y,w,h,fill=1,stroke=0)
def line(x,y,X,Y,cl=gray,da=()):
 p.setStrokeColor(c(cl));p.setDash(da);p.setLineWidth(.85);p.line(x,y,X,Y);p.setDash()
def poly(loops,x,y,k,zref,fill,edge):
 path=p.beginPath()
 for pts in loops:
  for j,(u,v) in enumerate(pts):
   (path.moveTo if j==0 else path.lineTo)(x+k*u,y+k*(-v-zref))
  path.close()
 p.setStrokeColor(c(edge));p.setFillColor(c(fill));p.setLineWidth(.65);p.drawPath(path,fill=1,stroke=1,fillMode=0)
def para(s,x,y,w):
 a=Paragraph(s,ParagraphStyle('note',fontName='Helvetica',fontSize=9.2,leading=11.7,textColor=c(ink)))
 _,h=a.wrap(w,200);a.drawOn(p,x,y-h)
box(0,H-101,W,101,navy)
txt(32,H-29,'FREYA / OUTER PROBE STRUCTURE / CONFIGURATIONS A AND B',10,True,'#a1e4dd')
txt(32,H-58,'Twelve blended top-hat gussets',27,True,'#ffffff')
txt(32,H-81,'Native CAD section and side profiles · Nominal dimensions in millimeters',10,False,'#cce3e8')
for x,w in [(30,378),(421,391)]:box(x,145,w,313,'#eef6f7')
txt(44,474,f'TRANSVERSE SECTION z={cut:g} / LOOKING FROM +Z',9.7,True,teal)
txt(436,474,'SHOULDER ELEVATION AND SINGLE-GUSSET PROFILE',9.6,True,teal)
x,y,k=221,306,2.75
for r in (value('lower_od')/2,value('upper_od')/2):
 p.setStrokeColor(c('#7397a8'));p.setDash(3,2);p.setLineWidth(.65);p.circle(x,y,r*k,stroke=1,fill=0);p.setDash()
line(x-145,y,x+145,y,gray,(4,2))
poly(rings,x,y,k,0,'#ecb571','#815a35')
for i in range(n):
 a=radians(phase+i*step);rr=47*k
 txt(x+rr*cos(a),y+rr*sin(a)-3,str(i+1),8.1,True,teal,True)
txt(55,165,'12 × 30°  /  15° first rib off service split  /  outer limit Ø100',8.9,True)
x2,y2,k2=611,360,2.50
poly(shoulder[0],x2,y2,k2,datum,'#a5c0cc','#43647a')
line(445,y2,792,y2,teal,(3,2))
txt(438,y2+5,'SHOULDER DATUM',8.2,True,teal)
# Isolated rib at a larger scale, drawn from +Y so the radial web profile is visible.
poly(rib[0],615,241,2.65,datum-10,'#ecb571','#815a35')
txt(441,174,'DETAIL: BLENDED TOE / 4 mm WEB / 32 mm DROP',8.6,True)
txt(441,160,'Wide upper foot; no separate part or strength rating.',8.6)
para('<b>Geometry only.</b> Twelve ribs are visible in the cut plan; top hat remains Ø100 mm. Six ribs print with each clamshell half. The full-ring shoulder STL is for inspection. The blend retains about 0.78 cc more stock than the first straight-rib concept across all twelve ribs.',33,122,364)
para('<b>Release checks:</b> verify rib-root strength, layer/layup direction, assembled shell fastening, impact shock response, and carrier-release clearance. No guarantee against shoulder breakaway.',425,122,365)
line(31,58,809,58)
txt(31,43,'Reference OpenSCAD SHA-256  '+o.HASH,8,False,gray)
txt(31,25,'CONCEPT / NOT FOR FABRICATION OR FLIGHT',8.5,True,gray)
p.showPage();p.save()
