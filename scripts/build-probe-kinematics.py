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
slots=int(datum('station_count'))
base=datum('vial_z')
rim=base+datum('vial_depth')+datum('vial_floor')
stroke=datum('auger_travel_below_head')
turns=datum('auger_output_turns_per_mm')
lead=datum('auger_axial_lead_mm_per_rev')
assert abs(turns*lead-1)<1e-9
lift=datum('seal_lift')
scraper=datum('scraper_z')
slope=datum('scraper_slope')
x0,x1=(datum(k) for k in ('scraper_x0','scraper_x1'))
assert slope==45
run=x1-x0
step=360/slots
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
    arrow(*tip(b-9 if b>=a else b+9),*tip(b),c)
def strap(x,y,num,title,summary):
    circ(x+12,y+4,12,teal)
    center(x+12,y,num,10,True,'#ffffff')
    label(x+33,y+1,title,13,True)
    label(x+33,y-17,summary,9.2,False,grey)

p.bookmarkPage('probe-overview')
p.addOutlineEntry('K-01: Probe kinematics and operating sequence','probe-overview',0)
rect(0,H-103,W,103,navy)
label(31,H-29,'FREYA  /  PROBE ENGINEERING  /  MOTION STUDY  K-01',10.8,True,'#9de3e0')
label(31,H-62,'Probe kinematics and operating sequence',30,True,'#ffffff')
label(31,H-84,'Common A/B probe geometry  •  14 wedge stations  •  Nominal design datums in mm',11.5,False,'#c3dbe3')
label(W-212,H-30,'DECEMBER 13 BASELINE',10.5,True,'#ffffff')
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
    for s in (-1,1):
        poly([(cx+s*lr,zz(shoulder-32)),(cx+s*(hr-.6),zz(shoulder+4.5)),(cx+s*(hr-3.0),zz(shoulder+4.5)),(cx+s*lr,zz(shoulder-1))],'#7796a6')
    rect(cx-10,zz(48),20,zz(scraper)-zz(48),linec)
    ln(cx,zz(-44),cx,zz(length+10),muted,.7,(3,3))
    ln(cx-48,zz(0),cx+48,zz(0),muted,.75,(3,2))
    rect(cx-20,zz(datum('drive_bottom')),40,(datum('drive_top')-datum('drive_bottom'))*sc,'#658995',None,2)
    rect(cx-9,zz(229),18,18,teal,None,3)
    rect(cx-29,zz(282),58,10,linec,None,4)
    for sx in (-15,15):circ(cx+sx*sc,zz(260.5),13*sc,'#d6a562')
    for s in (-1,1):
        rect(cx+s*15-4.7,zz(base),9.4,zz(rim)-zz(base),amber,orange,2)
        rect(cx+s*15-3.6,zz(base)-2,7.2,2,teal,None,1)
    ln(cx+x0*sc,zz(scraper+run),cx+x1*sc,zz(scraper),orange,2)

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
        label(x+151,zz(rim+lift)+1,'Close once',9.4,True,teal)
        label(x+151,zz(rim+lift)-12,'after wiping',9.4,True,teal)
        label(x+151,zz(130),'Individual',9.4,True)
        label(x+151,zz(130)-14,'vial / MEMS',9.4,True)
        ln(cx+20,zz(137),x+147,zz(134),muted)
    tx=x+14
    lines=[
      ['Stowed state depicted; concept retention', 'and launch/impact locks still need verification.'],
      [f'{turns:g} output rev/mm × {stroke:g} mm = {turns*stroke:g} revolutions.', f'Nominal axial feed lead: {lead:g} mm/rev.'],
      ['Keep all vials open through the last fill and final wipe.', 'Lower the common cover once to seal all vials.'],
    ][j]
    ln(tx,244,x+w-14,244,linec,.6)
    for k,l in enumerate(lines):label(tx,224-15*k,l,10,k==0)

rx=833; rw=W-rx-31
rect(rx,panel_y,rw,panel_h,pale,None,10)
label(rx+17,695,'Rotor indexing • plan view',15,True)
label(rx+17,673,'View from above; rotor turns, sleeve stays still.',10.3,False,grey)
cx=rx+rw/2; cy=540; r1=37; r2=80
for i in range(slots):
    a=90-i*step
    seq=[a-step/2+1.1+j*(step-2.2)/8 for j in range(9)]
    pts=[(cx+r2*cos(radians(u)),cy+r2*sin(radians(u))) for u in seq] + [(cx+r1*cos(radians(u)),cy+r1*sin(radians(u))) for u in seq[::-1]]
    poly(pts,teal if i==0 else '#c4d9df','#ffffff')
    center(cx+61*cos(radians(a)),cy+61*sin(radians(a))-3,('00' if i==0 else str(i)),8.4,True,'#ffffff' if i==0 else ink)
circ(cx,cy,30,'#a8c0c9')
circ(cx,cy,17,teal)
center(cx,cy-4,'FIXED',7.3,True,'#ffffff')
rect(cx-7,cy+83,14,12,orange,None,2)
label(cx+14,cy+87,'Fixed scraper',9.3,True,orange)
arc_arrow(cx,cy,98,36,-23)
label(rx+16,cy-127,f'{slots} stations × {step:.0f}° · {count} vials',13.3,True,teal)
label(rx+16,cy-147,'Clockwise only; 00 is the empty home bay.',9.4,False,grey)

for i,(h,s) in enumerate([
 ('FIXED REFERENCES', 'Nose datum; load sleeve, scraper and wiper.'),
 ('COMMANDED MOTIONS','Auger turn + descent, lid lift, rotor indexing.'),
 ('SEQUENCE GATES','Dose at +5°; blade clear while weighing.')]):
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
label(W-122,47,'K-01  /  1 OF 2',8.5,True)
p.showPage()

# Local schematic: distinguish the moving material, rotating rotor and translating lid.
# Positions and colors are explanatory; no contact or debris dynamics are calculated.
from reportlab.pdfbase.pdfmetrics import stringWidth

p.bookmarkPage('sample-handling')
p.addOutlineEntry('K-02: Scrape, fill, wipe and seal','sample-handling',0)
rect(0,H-101,W,101,navy)
label(31,H-29,'FREYA  /  PROBE ENGINEERING  /  MOTION DETAIL  K-02',10.8,True,'#9de3e0')
label(31,H-62,'Scrape, fill, wipe and seal',30,True,'#ffffff')
label(31,H-83,'15 slots / 14 vials  •  Sequence and relative motion  •  Local views, not to scale',11.5,False,'#c3dbe3')
label(W-212,H-30,'DECEMBER 13 BASELINE',10.5,True,'#ffffff')
label(W-212,H-49,'CONCEPT  /  NOT FOR FABRICATION',9.2,True,'#c3dbe3')

def lines(x,y,text,w,size=10,color=grey,line_height=14):
    row=''
    for word in text.split():
        candidate=(row+' '+word).strip()
        if row and stringWidth(candidate,'Helvetica',size)>w:
            label(x,y,row,size,c=color)
            row=word; y-=line_height
        else:
            row=candidate
    if row: label(x,y,row,size,c=color)

xL=31; xR=604; yu=419; yd=94; pw=554; ph=307
for x,y in [(xL,yu),(xR,yu),(xL,yd),(xR,yd)]:
    rect(x,y,pw,ph,'#ffffff',linec,10)

def tile(x,y,n,name,subtitle,caption):
    strap(x+16,y+279,n,name,subtitle)
    ln(x+16,y+58,x+pw-17,y+58,linec,.6)
    lines(x+17,y+42,caption,pw-32)

def particle(cx,cy,s=2.6):
    circ(cx,cy,s,orange)

def vial(x,y,w=66,h=94,active=False,material=False):
    rect(x,y,w,h,amber if active else pale,orange if active else linec,3)
    rect(x+5,y+6,w-10,h-6,'#ffffff')
    if material:
        poly([(x+5,y+6),(x+w-5,y+6),(x+w-5,y+28),(x+w*.54,y+21),(x+5,y+26)],'#f3cf9d')
        for i in range(8):
            particle(x+9+(i*17)%(w-17),y+11+(i*5)%12,1.8)
    ln(x-2,y+h,x+w+2,y+h,orange if active else muted,1.2)
    rect(x+w*.32,y-6,w*.36,5,teal,None,1)

def tag(x,y,s,c=teal):
    label(x,y,s,9.6,True,c)

# A: only auger and grains move; chute and sleeve are stationary.
tile(xL,yu,'A','Scrape at the fixed outlet','Section through the auger centerline and fill station.',
     'Regolith rises past the chute inlet, shakes off the auger flights and falls onto the stationary shield. The shield feeds the 45° chute and the parked vial.')
x=xL;y=yu
rect(x+70,y+97,56,107,pale,linec,3)
rect(x+84,y+101,28,102,'#ffffff')
ln(x+98,y+97,x+98,y+245,teal,3)
for k in range(9):
    ln(x+86,y+107+k*15,x+110,y+116+k*15,teal,1.6)
arc_arrow(x+98,y+210,20,275,20)
arrow(x+57,y+114,x+57,y+188,orange)
tag(x+19,y+254,'AUGER: CW FROM ABOVE')
# Stationary curved back lip is shown in section, with a clear bore around
# the rotor and the near-side lip cut away to expose the handoff.
poly([(x+70,y+239),(x+77,y+237),(x+85,y+228),(x+85,y+222),(x+74,y+225)],'#b8733b')
poly([(x+110,y+226),(x+121,y+224),(x+121,y+228),(x+110,y+233)],'#d6a46f')
arrow(x+107,y+251,x+118,y+233,orange,1.25)
tag(x+270,y+260,'CLOSE-FIT SHIELD: Ø10.5 MM',orange)
ln(x+264,y+257,x+122,y+233,muted,.8)
poly([(x+110,y+226),(x+186,y+150),(x+186,y+157),(x+110,y+233)],'#b8733b')
ln(x+141,y+203,x+175,y+222,muted,2.5)
ln(x+110,y+226,x+157,y+226,muted,.6,(2,2))
p.setStrokeColor(HexColor(muted));p.setLineWidth(.65)
p.arc(x+80,y+196,x+140,y+256,-45,45)
rect(x+154,y+205,24,14,teal,None,4)
circ(x+166,y+212,4,'#b9ded8');circ(x+168,y+213,2,'#e1a353')
for dx in (-1,1):
    o=x+166+dx*15
    ln(o,y+206,o+dx*4,y+210,teal,1.2);ln(o+dx*4,y+210,o,y+214,teal,1.2)
for a,b in [(117,231),(128,220),(142,206),(155,193),(167,181),(179,169),(186,151),(186,144)]:particle(x+a,y+b)
arrow(x+126,y+231,x+184,y+173,orange,1.3)
arrow(x+186,y+149,x+186,y+140,orange,1.3)
vial(x+158,y+77,59,62,True,True)
tag(x+270,y+200,f'FIXED CHUTE: {slope:.0f}° DOWN',orange)
label(x+270,y+182,f'{run:.1f} mm run / {run:.1f} mm drop',10,False,grey)
ln(x+264,y+197,x+199,y+165,muted,.8)
tag(x+270,y+232,'MOTOR BENEATH RAISED TAB',teal)
ln(x+264,y+227,x+176,y+216,muted,.8)
tag(x+270,y+129,'OPEN VIAL AT THE FILL STATION')
tag(x+270,y+110,'ROTOR PARKED')
ln(x+263,y+124,x+217,y+124,muted,.8)

# B: size-control flow stops before carousel advances, neighboring vials remain undosed.
tile(xR,yu,'B','Fill and check mass','Section through one sample vial and its neighbors.',
     'Park, pulse the motor only during filling, switch it off, let it settle, weigh by piezo, then index. Keep every vial open; the two no-regolith controls bypass dosing and need separate protection.')
x=xR;y=yu
for i in range(3):
    vial(x+32+i*84,y+99,65,87,i==1,i==1)
ln(x+114,y+251,x+148,y+217,orange,5)
arrow(x+148,y+213,x+148,y+190,orange,2)
for a,b in [(139,208),(145,198),(154,204),(153,190)]:
    particle(x+a,y+b,1.9)
tag(x+279,y+209,'DRY REGOLITH TO ONE VIAL',orange)
tag(x+279,y+178,'MOTOR OFF · SETTLE BEFORE WEIGHING')
tag(x+279,y+130,'BOTTOM PIEZO WEIGHS THIS DOSE')
ln(x+271,y+126,x+154,y+95,muted,.9)
tag(x+279,y+93,'CUTOFF BEFORE INDEX')

# C: plan at the rims. The wiper is fixed at the SCAD offset, not a moving actuator.
tile(xL,yd,'C','Wipe the sealing rims','Plan view: lid stays raised during cleaning.',
     'After the last check, keep the lid up and motor off. Make a final clockwise pass past the fixed wiper; independently protect no-regolith controls.')
x=xL;y=yd
px=x+137;py=y+156;ir=34;orr=75
for i in range(slots):
    aa=i*step
    seq=[aa-step/2+1.15+j*(step-2.3)/7 for j in range(8)]
    pts=[(px+orr*cos(radians(u)),py+orr*sin(radians(u))) for u in seq]
    pts += [(px+ir*cos(radians(u)),py+ir*sin(radians(u))) for u in seq[::-1]]
    poly(pts,'#f3cf9d' if i==0 else '#d9e7eb','#ffffff')
circ(px,py,24,linec);center(px,py-3,'FIXED',7.3,True)
rect(px+72,py-4,17,8,orange,None,2)
br=-7; bx=px+63*cos(radians(br));by=py+63*sin(radians(br))
p.saveState();p.translate(bx,by);p.rotate(br)
rect(-19,-1.5,38,3,green,None,1)
p.restoreState()
arc_arrow(px,py,88,135,72)
tag(x+270,y+205,'CLOCKWISE ROTATION ONLY')
tag(x+270,y+160,'FIXED SCRAPER',orange)
ln(x+264,y+157,px+89,py,muted,.85)
tag(x+270,y+104,'FIXED WIPER · 7° TRAILING')
ln(x+264,y+101,bx+6,by-3,muted,.85)

# D: a guided linear closure; dashed outline records the open position.
tile(xR,yd,'D','Lower and seal','Section through two independent lid pods.',
     'Park empty slot 00 at the lid relief, then close all 14 independent seals together. Then vibration-mix the existing preload.')
x=xR;y=yd
for i in range(2):
    vial(x+55+i*98,y+80,66,82,i==0,i==0)
rect(x+41,y+175,184,7,green,None,2)
for i in range(2):
    xx=x+55+i*98
    rect(xx+4,y+162,58,13,'#7ea49e',green,2)
    rect(xx+11,y+161,44,4,ink,None,1)
    rect(xx+21,y+182,24,9,teal,None,2)
ln(x+38,y+220,x+226,y+220,muted,1.2,(3,3))
for xx in (x+47,x+221):ln(xx,y+211,xx,y+244,muted,.95)
arrow(x+239,y+220,x+239,y+180)
tag(x+273,y+224,'RAISED POSITION (DASHED)')
tag(x+273,y+192,'GUIDED LID MOVES DOWN')
tag(x+273,y+164,'MEMS ON EACH LID POD')
ln(x+266,y+166,x+185,y+185,muted,.75)
tag(x+273,y+135,'INDIVIDUAL SEAL AT EACH RIM')
ln(x+265,y+138,x+190,y+161,muted,.75)
tag(x+273,y+101,'ROTOR PARKED')

ln(31,70,W-31,70,linec,.65)
label(31,54,'COMMANDED MOTION ONLY. VIBRATION, CLEARANCE, SEAL COMPRESSION AND MARS-G REGOLITH TRANSFER REMAIN UNVERIFIED.',9,True)
label(31,37,'Source A/B probe.scad SHA-256: '+sha256(source).hexdigest(),8.3,False,grey)
label(W-122,47,'K-02  /  2 OF 2',8.5,True)
p.showPage();p.save()
for page, filename in [(1,pdf.with_suffix('')),(2,output/'probe-handling-motions')]:
    subprocess.run(['pdftoppm','-f',str(page),'-l',str(page),'-singlefile','-r','105','-png',str(pdf),str(filename)],check=True)
