#!/usr/bin/env python3
"""Draw the probe first-results path, distinguishing design gates from demo timing."""
from pathlib import Path
from hashlib import sha256
import re, subprocess
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A3, landscape
from reportlab.lib.colors import HexColor
from reportlab.pdfbase.pdfmetrics import stringWidth

root=Path(__file__).resolve().parents[1]
src=root/'src/physics'
clock=(src/'groundSciencePlayback.ts').read_text()
assay=(src/'masterPressureAssay.ts').read_text()
def value(name,txt):return float(re.search(r'\b'+name+r'\s*=\s*([.\d]+)',txt)[1])
handling_s=value('DEMO_HANDLING_SEC',clock)
sol_h=value('SOL_HOURS',assay)
first=float(re.search(r'DEMO_RELAY_WINDOWS\s*=\s*\[\[([.\d]+)',clock)[1])
monitor_h=(sol_h-handling_s/3600)*first
impact_h=handling_s/3600+monitor_h
def fmt(sec):
 sec=round(sec); h,rem=divmod(sec,3600);m,s=divmod(rem,60)
 return f'{h} h {m:02} min {s:02} s'
assert 0<first<1 and handling_s>0
base=root/'public/assets/current-cad/probe-drawings'
target=base/'probe-first-results-timeline.pdf'
W,H=landscape(A3)
p=canvas.Canvas(str(target),pagesize=(W,H),invariant=True)
p.setTitle('FREYA timeline from penetration to first results transmission')
p.setAuthor('FREYA Mission Engineering Lab')
navy='#10283d'; ink='#18354d'; slate='#496574'; edge='#c5d6dd'; white='#ffffff'
teal='#097870'; power='#96521e'; amber='#fff1df'; light='#ecf5f5'; blue='#255d87'
def col(c):return HexColor(c)
def text(x,y,s,size=11,b=False,c=ink,center=False):
 p.setFillColor(col(c));p.setFont('Helvetica-Bold' if b else 'Helvetica',size)
 (p.drawCentredString if center else p.drawString)(x,y,s)
def box(x,y,w,h,fill=white,stroke=edge,r=8):
 p.setFillColor(col(fill));p.setStrokeColor(col(stroke or fill));p.setLineWidth(.7)
 if r:p.roundRect(x,y,w,h,r,fill=1,stroke=bool(stroke))
 else:p.rect(x,y,w,h,fill=1,stroke=bool(stroke))
def line(x,y,a,b,c=edge,w=1,dash=()):
 p.setStrokeColor(col(c));p.setLineWidth(w);p.setDash(dash);p.line(x,y,a,b);p.setDash()
def dot(x,y,r,c):
 p.setFillColor(col(c));p.circle(x,y,r,fill=1,stroke=0)
def block(x,y,s,w,size=10.7,c=slate,leading=15):
 row=''
 for word in s.split():
  v=(row+' '+word).strip()
  if row and stringWidth(v,'Helvetica',size)>w:
   text(x,y,row,size,c=c);row=word;y-=leading
  else:row=v
 if row:text(x,y,row,size,c=c)
def arrow(x,y,a,color=teal):
 line(x,y,a,y,color,1.5);line(a,y,a-7,y+3.4,color,1.5);line(a,y,a-7,y-3.4,color,1.5)
def stage(x,y,w,i,name,desc,c=teal):
 box(x,y,w,108);dot(x+16,y+88,9,c);text(x+16,y+84.6,str(i),9,True,white,True)
 text(x+31,y+85,name,12,True);block(x+13,y+64,desc,w-24,10.35,leading=13.75)

box(0,H-103,W,103,navy,None,0)
text(31,H-29,'FREYA  /  PROBE OPERATIONS  /  TIMELINE T-01',11,True,'#a1e1dd')
text(31,H-63,'Penetration to first results transmission',30,True,white)
text(31,H-84,'Flight computer commands all probe operations. The lower timing example is simulator-only.',11.4,c='#c5e0eb')
text(W-238,H-30,'14-VIAL PROBE',10.5,True,white)
text(W-238,H-50,'READ LEFT TO RIGHT  /  NOT TO SCALE',8.6,True,'#c5e0eb')

text(31,706,'01  /  COMMANDED PROBE OPERATIONS',11.8,True,teal)
text(W-308,706,'Advance only after the preceding checks pass.',10.2,True,slate)
x0=31; gap=14; w=(W-62-4*gap)/5
for i,(name,desc) in enumerate([
 ('Impact and health check','T+0: probe penetrates. Start or resume the flight computer, capture impact status, and check that sample handling is available.'),
 ('Open cover and sample','Lift the cover to start filling. Vials were preloaded, sealed and sterilized before flight. The auger feeds the scraper at 8 turns/mm, up to 40 mm below the head.'),
 ('Fill, settle and weigh','Pulse the underside vibrator only during a parked vial’s fill. Stop and settle, weigh by piezo, then index. Repeat with the cover open; control vials get tare checks.'),
 ('Wipe and seal once','After the last check, make a final clockwise wipe with the cover up and motor off. Park slot 00; lower the common cover once to close all vials on separate seals.'),
 ('Mix and set baseline','After resealing, vibration-mix each vial with its bottom piezo. It already contains its assigned medium. Log pressure and temperature.')
 ]):
 x=x0+i*(w+gap);stage(x,581,w,i+1,name,desc)
 if i<4:arrow(x+w+1,635,x+w+gap-1)

text(31,547,'02  /  FIRST RESULTS AND RELAY',11.8,True,blue)
r=(W-62-3*16)/4
for j,(name,desc) in enumerate([
 ('Accumulate readings','Measure from the baseline. Associate each pressure and temperature history with its vial, dose or tare, and validity flags.'),
 ('Build + buffer packet','Computer prepares an initial summary when readings pass the defined readiness checks. Continue logging while out of contact.'),
 ('Transmit to the orbiter','At the first supported probe-to-orbiter pass after the packet is ready, the computer authorizes the radio to send it. Keep it buffered if no pass is available.'),
 ('Forward to Earth','The orbiter relays the packet to Earth when its own downlink is available. Probe transmission and receipt on Earth are different events.')
 ]):
 x=31+j*(r+16);stage(x,426,r,j+6,name,desc,blue)
 if j<3:arrow(x+r+1,481,x+r+15,blue)

box(31,99,W-62,300,light,'#a9cec9')
text(49,371,'ILLUSTRATIVE LAB CLOCK',12.4,True,teal)
text(49,351,'The current demo compresses the commanded operations to a nominal 10 min, then opens its first synthetic relay window.',10.7,c=slate)
line(111,281,W-111,281,teal,2)
for x,up,down in [
 (117,'T+0','Impact'),
 (425,f'T+{handling_s/60:g} min','Demo pressure baseline'),
 (W-211,'T+'+fmt(impact_h*3600),'First demo results send'),
 ]:
 dot(x,281,5,teal);text(x,304,up,12,True,teal,True);text(x,257,down,10.3,True,ink,True)
text(671,310,'NO FLIGHT CONTACT PREDICTED',9.4,True,blue,True)
text(49,222,f'Demo wait after baseline = {first:g} × ({sol_h:g} h − {handling_s/60:g} min) = {fmt(monitor_h*3600)}.',10.5,c=slate)
box(47,114,W-94,79,amber,None,6)
text(61,172,'FLIGHT TIMING IS OPEN',10.9,True,power)
block(61,153,'The readiness threshold, sample-handling durations and landing-site relay schedule are not validated. The first eligible uplink is the first supported pass after a valid initial summary exists. Impact health telemetry is not a science result; an initial pressure summary does not establish a gas identity or life.',W-129,11,leading=15)
line(31,73,W-31,73,edge,.7)
text(31,54,'Clock source: FREYA Lab groundSciencePlayback.ts and masterPressureAssay.ts. One Martian sol is an analysis horizon, not a delivery promise.',9.1,True)
fingerprint=sha256((src/'groundSciencePlayback.ts').read_bytes()).hexdigest()
text(31,36,'Playback source SHA-256: '+fingerprint,8,c=slate)
text(W-122,44,'T-01 / 1 OF 1',9,True)
p.showPage();p.save()
subprocess.run(['pdftoppm','-f','1','-l','1','-singlefile','-r','105','-png',str(target),str(base/'probe-first-results-timeline-preview')],check=True)
