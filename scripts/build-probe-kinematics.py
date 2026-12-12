#!/usr/bin/env python3
"""Build the schematic, using the checked common A/B OpenSCAD dimensions."""
from hashlib import sha256
from math import cos, sin, radians
from pathlib import Path
import re
import subprocess
from reportlab.lib.colors import HexColor, white
from reportlab.lib.pagesizes import A3, landscape
from reportlab.pdfgen import canvas

root=Path(__file__).resolve().parents[1]
cad=root/'public/assets/current-cad'
source=(cad/'A/probe.scad').read_bytes()
assert source==(cad/'B/probe.scad').read_bytes(), 'Review A/B kinematic dimensions separately'
scad=source.decode()
def datum(name):
    return float(re.search(rf'^\s*{name}=([.\d-]+);',scad,re.M)[1])
length, upper, lower, shoulder, nose=(datum(k) for k in ['length','upper_od','lower_od','shoulder_z','nose_z'])
count=int(datum('vial_count'))
base=datum('vial_z')
rim=base+datum('vial_depth')+datum('vial_floor')
stroke=datum('auger_travel_below_head')
turns=datum('auger_output_turns_per_mm')
lead=datum('auger_axial_lead_mm_per_rev')
assert abs(turns*lead-1)<1e-9
lift=datum('seal_lift')
scraper=datum('scraper_z')
step=360/count
output=cad/'probe-drawings'
output.mkdir(exist_ok=True)
pdf=output/'probe-kinematics.pdf'
W,H=landscape(A3)
p=canvas.Canvas(str(pdf),pagesize=(W,H),invariant=1)
p.setTitle('FREYA probe kinematics | Engineering concept')
p.setAuthor('FREYA Engineering Lab')

navy='#102b3e'; ink='#18384d'; grey='#4a6676'; pale='#edf4f6'; linec='#bccdd3'
teal='#077b78'; green='#327a67'; orange='#9d5017'; amber='#fae9d5'; muted='#73909d'
def label(x,y,s,size=10,b=False,c=ink):
    p.setFillColor(HexColor(c)); p.setFont('Helvetica-Bold' if b else 'Helvetica',size); p.drawString(x,y,s)
def center(x,y,s,size=10,b=False,c=ink):
    p.setFillColor(HexColor(c)); p.setFont('Helvetica-Bold' if b else 'Helvetica',size); p.drawCentredString(x,y,s)
def ln(x,y,a,b,c=ink,w=1,dash=()):
    p.setStrokeColor(HexColor(c));p.setLineWidth(w);p.setDash(dash);p.line(x,y,a,b);p.setDash()
def rect(x,y,w,h,fill,edge=None,r=0):
    p.setFillColor(HexColor(fill));p.setStrokeColor(HexColor(edge or fill));p.setLineWidth(.75)
    if r:p.roundRect(x,y,w,h,r,fill=1,stroke=bool(edge))
    else:p.rect(x,y,w,h,fill=1,stroke=bool(edge))
def circ(x,y,r,col):
    p.setFillColor(HexColor(col));p.circle(x,y,r,fill=1,stroke=0)
def arrow(x,y,a,b,c=teal,width=1.75,dash=()):
    from math import atan2
    ln(x,y,a,b,c,width,dash);angle=atan2(b-y,a-x)
    for delta in (-.5,.5):ln(a,b,a-7*cos(angle+delta),b-7*sin(angle+delta),c,width)
def poly(points,fill,edge=None):
    path=p.beginPath();path.moveTo(*points[0])
    for pt in points[1:]:path.lineTo(*pt)
    path.close();p.setFillColor(HexColor(fill));p.setStrokeColor(HexColor(edge or fill));p.drawPath(path,fill=1,stroke=bool(edge))
def arc_arrow(cx,cy,r,a,b,c=teal):
    p.setStrokeColor(HexColor(c));p.setLineWidth(1.9)
    p.arc(cx-r,cy-r,cx+r,cy+r,a,b-a)
    def tip(t):return (cx+r*cos(radians(t)),cy+r*sin(radians(t)))
    arrow(*tip(b-9),*tip(b),c)
def strap(x,y,num,title,summary):
    circ(x+12,y+4,12,teal)
    center(x+12,y,num,10,True,'#ffffff')
    label(x+33,y+1,title,13,True)
    label(x+33,y-17,summary,9.2,False,grey)

rect(0,H-103,W,103,navy)
label(31,H-29,'FREYA  /  PROBE ENGINEERING  /  MOTION STUDY  K-01',10.8,True,'#9de3e0')
label(31,H-62,'Probe kinematics and operating sequence',30,True,'#ffffff')
label(31,H-84,'Common A/B probe geometry  •  14 wedge stations  •  Nominal design datums in mm',11.5,False,'#c3dbe3')
label(W-212,H-30,'DECEMBER 12 BASELINE',10.5,True,'#ffffff')
label(W-212,H-49,'CONCEPT  /  NOT FOR FABRICATION',9.2,True,'#c3dbe3')

x0=31; panel_y=183; panel_h=537; w=254; gap=12
panels=[x0+i*(w+gap) for i in range(3)]
sc=.91; z0=313
def zz(z):return z0+z*sc
for x in panels:rect(x,panel_y,w,panel_h,'#ffffff',linec,10)

def shell(cx):
    hr=upper*.5*sc; lr=lower*.5*sc
    poly([(cx-hr,zz(length)),(cx+hr,zz(length)),(cx+hr,zz(shoulder+3)),(cx+lr,zz(shoulder-3)),(cx+lr,zz(nose)),(cx+9*sc,zz(0)),(cx-9*sc,zz(0)),(cx-lr,zz(nose)),(cx-lr,zz(shoulder-3)),(cx-hr,zz(shoulder+3))],pale,linec)
    for s in (-1,1):
        poly([(cx+s*(lr-4),zz(nose)),(cx+s*(lr+10),zz(nose+2)),(cx+s*(lr+10),zz(nose-6)),(cx+s*(lr-3),zz(nose-12))],grey)
    rect(cx-10,zz(48),20,zz(scraper)-zz(48),linec)
    ln(cx,zz(-44),cx,zz(length+10),muted,.7,(3,3))
    ln(cx-48,zz(0),cx+48,zz(0),muted,.75,(3,2))
    rect(cx-20,zz(datum('drive_bottom')),40,(datum('drive_top')-datum('drive_bottom'))*sc,'#658995',None,2)
    rect(cx-9,zz(229),18,18,teal,None,3)
    rect(cx-29,zz(270),58,13,linec,None,4)
    for s in (-1,1):
        rect(cx+s*15-4.7,zz(base),9.4,zz(rim)-zz(base),amber,orange,2)
        rect(cx+s*15-3.6,zz(base)-2,7.2,2,teal,None,1)
    rect(cx+7,zz(scraper)+1,24,2.2,orange)

def moving(cx,feed,lid):
    z=zz(-feed)
    ln(cx,z,cx,zz(225),teal,2.7)
    for l in range(12):
        y=z+13+9*l
        ln(cx-3,y,cx+3,y+3,teal,1)
    rect(cx-20,zz(rim+lid),40,5.4,teal,None,1)
    for sx in (-14,14):rect(cx+sx-3,zz(rim+lid)+5.5,6,3.7,green,None,1)

for j,x in enumerate(panels):
    cx=x+104
    strap(x+15,695,str(j+1),['Stowed / impact','Advance / acquire','Index / close / read'][j],
          ['Lid down; auger at the nose datum.','Hold one vial under the fixed scraper.','Weigh before indexing the next vial.'][j])
    shell(cx);moving(cx,[0,stroke,0][j],[0,lift,lift][j])
    if j==0:
        label(x+151,zz(229)+1,'Mini stepper',9.4,True)
        ln(cx+9,zz(239),x+146,zz(231),muted)
        label(x+151,zz(146),'Fixed sleeve',9.4,True)
        ln(cx+7,zz(152),x+146,zz(149),muted)
        label(x+151,zz(0)-2,'Nose datum',9.4,True)
        label(x+151,zz(0)-17,'z = 0',9.4,False,grey)
    elif j==1:
        arc_arrow(cx+1,zz(228),22,24,307)
        label(x+151,zz(245),'Same motor',9.4,True,teal)
        label(x+151,zz(245)-14,'turns + feeds',9.4,True,teal)
        arrow(cx+42,zz(rim),cx+42,zz(rim+lift)+3)
        label(x+151,zz(rim+lift)+5,f'Lid +{lift:g}',9.4,True)
        arrow(cx+32,zz(0),cx+32,zz(-stroke))
        ln(cx+4,zz(-stroke),cx+34,zz(-stroke),muted)
        label(x+145,zz(-20)-1,f'{stroke:g} mm',12,True,teal)
        label(x+145,zz(-20)-14,'below head',9.2,True)
    else:
        arrow(cx+40,zz(rim+lift),cx+40,zz(rim),teal,1.7,(2,2))
        label(x+151,zz(rim+lift)+1,'Close after',9.4,True,teal)
        label(x+151,zz(rim+lift)-12,'final index',9.4,True,teal)
        label(x+151,zz(130),'Individual',9.4,True)
        label(x+151,zz(130)-14,'vial / MEMS',9.4,True)
        ln(cx+20,zz(137),x+147,zz(134),muted)
    tx=x+14
    lines=[
      ['Stowed state depicted; concept retention', 'and launch/impact locks still need verification.'],
      [f'{turns:g} output rev/mm × {stroke:g} mm = {turns*stroke:g} revolutions.', f'Nominal axial feed lead: {lead:g} mm/rev.'],
      ['Lid stays raised during index and rim brush.', 'Seal, release medium, mix, then read pressure.'],
    ][j]
    ln(tx,244,x+w-14,244,linec,.6)
    for k,l in enumerate(lines):label(tx,224-15*k,l,10,k==0)

rx=833; rw=W-rx-31
rect(rx,panel_y,rw,panel_h,pale,None,10)
label(rx+17,695,'Rotor indexing • plan view',15,True)
label(rx+17,673,'View from above; rotor turns, sleeve stays still.',10.3,False,grey)
cx=rx+rw/2; cy=540; r1=37; r2=80
for i in range(count):
    a=90-i*step
    seq=[a-step/2+1.1+j*(step-2.2)/8 for j in range(9)]
    pts=[(cx+r2*cos(radians(u)),cy+r2*sin(radians(u))) for u in seq] + [(cx+r1*cos(radians(u)),cy+r1*sin(radians(u))) for u in seq[::-1]]
    poly(pts,teal if i==0 else '#c4d9df','#ffffff')
    center(cx+61*cos(radians(a)),cy+61*sin(radians(a))-3,str(i+1),8.4,True,'#ffffff' if i==0 else ink)
circ(cx,cy,30,'#a8c0c9')
circ(cx,cy,17,teal)
center(cx,cy-4,'FIXED',7.3,True,'#ffffff')
rect(cx-7,cy+83,14,12,orange,None,2)
label(cx+14,cy+87,'Fixed scraper',9.3,True,orange)
arc_arrow(cx,cy,98,-23,36)
label(rx+16,cy-127,f'One station = 360° / {count} = {step:.3f}°',13.3,True,teal)
label(rx+16,cy-147,'Rotation shown schematically, not a command direction.',9.4,False,grey)

for i,(h,s) in enumerate([
 ('FIXED REFERENCES', 'Nose datum; load sleeve, scraper and brush.'),
 ('COMMANDED MOTIONS','Auger turn + descent, lid lift, rotor indexing.'),
 ('SEQUENCE GATES','Park to dose/weigh; raise lid to index.')]):
    yy=340-i*49
    label(rx+16,yy,h,9.9,True)
    label(rx+16,yy-16,s,9.7,False,grey)

rect(31,88,W-62,76,'#fff1e2',None,8)
label(46,142,'OPEN VERIFICATION ITEMS',10,True,orange)
label(46,124,'This sheet shows commanded positions only. It does not resolve the moving shaft, feed thread, thrust bearing, motor coupling, or interference through the stroke.',10.5)
label(46,107,'Confirm engagement, travel stops, retraction and regolith transfer at the fixed scraper; verify lid/rotor interlocks and post-impact function. Config B assay allocation is not frozen.',10.5)
ln(31,72,W-31,72,linec,.65)
label(31,53,'SCHEMATIC  /  BODY Z DATUMS FROM CURRENT OPENSCAD  /  NOT A SOLVED MOTION MODEL',9,True)
label(31,37,'Source A/B probe.scad SHA-256: '+sha256(source).hexdigest(),8.3,False,grey)
label(W-122,47,'K-01  /  1 OF 1',8.5,True)
p.showPage();p.save()
subprocess.run(['pdftoppm','-f','1','-l','1','-singlefile','-r','105','-png',str(pdf),str(pdf.with_suffix(''))],check=True)
