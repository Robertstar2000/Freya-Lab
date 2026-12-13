#!/usr/bin/env python3
"""FREYA probe electrical concepts: harness location, functional nets, channel map."""
from pathlib import Path
from hashlib import sha256
from math import sin,cos,radians,atan2
import re, subprocess
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import landscape,A3
from reportlab.lib.colors import HexColor
from reportlab.pdfbase.pdfmetrics import stringWidth

root=Path(__file__).resolve().parents[1]
base=root/'public/assets/current-cad'
source=(base/'A/probe.scad').read_bytes()
assert source==(base/'B/probe.scad').read_bytes()
raw=source.decode()
def dim(k): return float(re.search(r'^'+k+r'=([\d.]+);',raw,re.M)[1])
n=int(dim('vial_count')); lift=dim('seal_lift'); assert n==14
out=base/'probe-drawings';out.mkdir(exist_ok=True)
target=out/'probe-electrical.pdf'; W,H=landscape(A3)
p=canvas.Canvas(str(target),pagesize=(W,H),invariant=True)
p.setTitle('FREYA probe wiring, harness routing and power control')
p.setAuthor('FREYA Mission Engineering Lab')
navy='#10283c'; ink='#19354b'; slate='#496475'; pale='#eef4f6'; edge='#c6d7df'; white='#ffffff'
pr='#037873'; pz='#5653a6'; vib='#a84e19'; cmd='#256395'; power='#997208'; grey='#657f8c'
def color(c):return HexColor(c)
def text(x,y,s,sz=11,b=False,c=ink,center=False):
 p.setFillColor(color(c));p.setFont('Helvetica-Bold' if b else 'Helvetica',sz)
 (p.drawCentredString if center else p.drawString)(x,y,s)
def box(x,y,w,h,fill=white,stroke=edge,r=7):
 p.setFillColor(color(fill));p.setStrokeColor(color(stroke or fill));p.setLineWidth(.7)
 if r:p.roundRect(x,y,w,h,r,fill=1,stroke=bool(stroke))
 else:p.rect(x,y,w,h,fill=1,stroke=bool(stroke))
def path(pts,c=ink,width=1.3,dash=(),arrow=False,both=False):
 p.setStrokeColor(color(c));p.setLineWidth(width);p.setDash(dash)
 q=p.beginPath();q.moveTo(*pts[0])
 for a in pts[1:]:q.lineTo(*a)
 p.drawPath(q);p.setDash()
 def tip(t,b):
  angle=atan2(t[1]-b[1],t[0]-b[0]);h=7
  for o in [-.52,.52]:p.line(*t,t[0]-h*cos(angle+o),t[1]-h*sin(angle+o))
 if arrow:tip(pts[-1],pts[-2])
 if both:tip(pts[0],pts[1])
def dot(x,y,r,c):
 p.setFillColor(color(c));p.circle(x,y,r,fill=1,stroke=0)
def para(x,y,s,w,sz=11,c=slate,leading=15):
 row=''
 for word in s.split():
  v=(row+' '+word).strip()
  if row and stringWidth(v,'Helvetica',sz)>w:
   text(x,y,row,sz,c=c);row=word;y-=leading
  else:row=v
 if row:text(x,y,row,sz,c=c)
def poly(pts,fill,c=edge):
 q=p.beginPath();q.moveTo(*pts[0])
 for v in pts[1:]:q.lineTo(*v)
 q.close();p.setFillColor(color(fill));p.setStrokeColor(color(c));p.setLineWidth(.8);p.drawPath(q,stroke=1,fill=1)
def card(x,y,w,h,name,desc,c=ink):
 box(x,y,w,h);box(x,y,4,h,c,None,0);text(x+13,y+h-20,name,12,True,c);para(x+13,y+h-40,desc,w-27,10.6)
def page(i,title,sub,key):
 p.bookmarkPage(key);p.addOutlineEntry(f'E-{i:02}  {title}',key,0)
 box(0,H-103,W,103,navy,None,0)
 text(31,H-29,f'FREYA  /  PROBE ENGINEERING  /  ELECTRICAL E-{i:02}',11,True,'#98dfd9')
 text(31,H-64,title,28,True,white)
 text(31,H-84,sub,11.2,c='#c2dce8')
 text(W-232,H-30,'14-VIAL PROBE ARCHITECTURE',10,True,white)
 text(W-232,H-49,'INTERFACE CONCEPT / NOT TO SCALE',8.5,True,'#c2dce8')
def footer(i,msg):
 path([(31,73),(W-31,73)],edge,.7)
 text(31,54,msg,9.2,True)
 text(31,36,'Referenced A/B mechanical SCAD SHA-256: '+sha256(source).hexdigest(),8,c=slate)
 text(W-143,43,f'E-{i:02} / {i} OF 3',9,True)
 p.showPage()

page(1,'Harness routing and equipment locations','Longitudinal schematic · locations and cable paths are candidates, not existing CAD clearances','harness')
box(31,95,680,626,pale)
box(724,95,W-755,626,pale)
text(50,695,'PROBE SECTION / COVER SHOWN RAISED',12,True)
text(744,695,'HARNESS INTERFACES',12,True)
# probe body envelope, then physical board zones and sensor hardware
cx=357
poly([(239,660),(479,660),(479,533),(433,493),(433,230),(390,173),(366,133),(348,133),(318,173),(281,230),(281,493),(239,533)],'#e2ecf0','#9ab3bc')
path([(cx,140),(cx,606)],grey,.8,(4,4))
box(316,269,82,173,'#f8fbfc',edge,4);box(350,232,14,264,'#b2c5cd',None,0)
box(299,505,115,71,'#dbeaf3','#88abc0',5)
text(356,554,'CONTROLLER',10.8,True,navy,True)
text(356,536,'Interface + power',9,c=slate,center=True)
box(251,615,95,27,'#cfe2ef',cmd,4);text(298,624,'Computer',10,True,cmd,True)
box(369,615,95,27,'#cfe2ef',cmd,4);text(417,624,'Radio',10,True,cmd,True)
path([(327,615),(327,576)],cmd,1.9)
path([(395,615),(395,576)],cmd,1.9)
box(264,573,65,27,'#f5ecca',power,4);text(297,582,'Storage*',8.7,True,power,True)
path([(297,573),(285,573),(285,524),(299,524)],power,1.7,arrow=True)
text(355,652,'Fixed head zone',9.6,True,slate,True)
# Lid + flex loop
box(309,462,96,8,'#83bcb0',pr,1)
for x in [317,340,365,390]:box(x,470,10,6,pr,None,1)
path([(311,446),(405,446)],grey,.85,(3,3))
path([(414,450),(414,473)],grey,.9,arrow=True)
text(422,457,f'{lift:g} mm nominal',8.4,c=slate)
path([(398,474),(445,474),(453,484),(453,495),(443,504),(429,504),(429,538),(414,538)],pr,2.6)
dot(398,474,3.2,pr);dot(429,538,3.1,pr)
# Fixed auger stepper and its distinct driver connection.
box(346,482,24,17,'#bd8658',vib,2)
path([(355,505),(355,499)],vib,2.6)
text(358,488,'A',7.5,True,white,True)
# fixed ERM on raised tab with separate driver harness
box(376,478,18,8,vib,None,2)
path([(393,481),(469,481),(477,492),(477,516),(414,516)],vib,2.4)
# representative vessels and piezos
for x in [319,375]:
 box(x,282,21,151,'#f7e4c8','#b89a74',3)
 box(x+3,274,15,6,pz,None,1)
path([(326,277),(326,250),(347,250)],pz,2.2)
path([(385,277),(385,250),(368,250)],pz,2.2)
box(345,241,25,18,'#eeeafa',pz,3)
path([(369,249),(450,249),(466,267),(466,507),(414,507)],pz,2.3)
dot(364,249,3,pz)
box(314,217,88,14,'#a4b7c0',None,3)
text(356,184,'Fixed shell / rotor inside',9.6,True,slate,True)
# Short leaders and labels, grouped for clarity.
for x,y,c,title,point,route in [
 (51,591,power,'H5 · POWER INPUT',(264,587),[(172,586),(221,586),(221,587)]),
 (51,545,cmd,'H4 · COMPUTER + RADIO',(300,607),[(218,540),(225,540),(225,607)]),
 (51,479,pr,'H1 · LID SENSOR FLEX',(313,468),[(186,474),(238,474),(271,468)]),
 (51,316,pz,'H2 · ROTOR PIEZO HARNESS',(320,276),[(226,311),(246,311),(246,276)]),
 (490,547,pr,'FIXED STRAIN RELIEF',(429,538),[(487,543),(457,543)]),
 (490,475,vib,'H3 · SCRAPER MOTOR',(466,481),[(485,471),(477,471)]),
 (490,432,vib,'H6 · AUGER STEPPER',(360,495),[(485,428),(458,428),(458,493),(373,493)]),
 (490,266,pz,'ROTARY INTERFACE TBD',(370,249),[(487,261),(483,261),(483,235),(391,235),(391,249)])]:
 text(x,y,title,9.7,True,c)
 path(route+[point],c,.9);dot(*point,2,c)
text(49,110,'*The energy-storage pack and board placements shown here are provisional.',8.8,c=slate)
right=W-755-34
card(741,567,right,104,'H1  Lid pressure flex','All 14 MEMS sensors share a lid-side harness. An anchored service loop follows the guided lift without winding around the rotor. Provide strain relief at the cover and fixed shell.',pr)
card(741,443,right,112,'H2  Rotating piezo harness','All 14 bottom piezos are wired on the rotor. The rotating-to-fixed interface to the controller is open; use the modeled dry-side carrier exits below the vials. No cable wraps around the sleeve.',pz)
card(741,352,right,79,'H3  Fixed scraper ERM','Dedicated fixed motor route. Use the separate printed rear-wall groove for power/drive; keep strain relief out of the moving envelope.',vib)
card(741,270,right,72,'H6  Auger mini stepper','Dedicated driver harness to one motor that rotates and advances the auger. Keep the harness off the translating shaft.',vib)
card(741,189,right,71,'H4  Command and telemetry','The flight computer commands the controller, which interfaces to the separate radio. RF wiring is separate.',cmd)
card(741,107,right,72,'H5  Managed energy storage','Battery and/or supercapacitor power feeds the controller. Storage placement and charging topology are open.',power)
footer(1,'Illustrative routing only. Validate routing, assembly clearance, flex fatigue, strain relief and post-impact continuity.')

page(2,'Computer command and electrical interfaces','Functional wiring block diagram · distinct signal, actuator and power paths · not a pinout','electrical')
# Left sensors, middle controller, right computer/radio
card(31,570,269,97,'H1  14 lid MEMS sensors','P01–P14: measurements, power and configuration travel on the flex. Bus and addressing are not selected.',pr)
card(31,467,269,90,'H2  14 bottom piezo elements','Z01–Z14: rotor interface carries resonance readout and sonic drive, one active mode at a time.',pz)
card(31,370,269,85,'H3  Scraper eccentric-weight motor','Fixed driver uses a dosing pulse only. Stop and settle before resonance.',vib)
card(31,280,269,79,'H6  Auger mini stepper','Dedicated driver for the single motor that rotates and advances the auger.',vib)
box(330,280,468,419,'#eaf1f6','#9bb7c7')
text(352,675,'CONTROLLER BOARD',18,True,navy)
text(352,653,'Executes computer commands; no independent mission authority',10.5,True,slate)
card(351,565,201,68,'MEMS interface','Pressure acquisition and channel identification.',pr)
card(573,565,200,68,'Command / status','Dispatch, readings, timestamps and fault returns.',cmd)
card(351,448,201,99,'Piezo interface','Channel select, protected resonance readout and isolated sonic drive.',pz)
card(573,448,200,99,'Hardware interlocks','Vibrator off + settled before weighing. Enforce drive/sense exclusion.',vib)
card(351,313,201,100,'Actuator drivers','Scraper motor; auger, carousel and lid actuator outputs shown at function level.',vib)
card(573,313,200,100,'Power management','Storage monitoring, protection, regulation and controlled load switches.',power)
path([(300,613),(351,613)],pr,2.5,arrow=True,both=True)
path([(300,499),(351,499)],pz,2.5,arrow=True,both=True)
path([(351,385),(322,385),(322,407),(300,407)],vib,2.0,arrow=True)
path([(351,339),(322,339),(322,316),(300,316)],vib,2.45,arrow=True)
card(829,584,329,115,'FLIGHT COMPUTER · MASTER','Commands all operation: dosing, weighing, clockwise indexing, wiping, closure, mixing, pressure, radio and allowable power states. Receives readings and faults.',cmd)
path([(829,625),(774,625)],cmd,2.45,arrow=True,both=True)
card(829,438,329,106,'RADIO · PERIPHERAL','Command and telemetry interface via the controller board. Computer authorizes radio activity; protocol and physical link remain open.',cmd)
path([(773,592),(809,592),(809,489),(829,489)],cmd,2.25,arrow=True,both=True)
card(829,280,329,112,'REGULATED POWER OUTPUTS','A protected boot rail starts the computer. The computer then commands load enables for radio, sensor and actuator rails. Voltages and limits are open.',power)
path([(773,353),(829,353)],power,2.6,arrow=True)
# separate lower power strip
box(31,111,W-62,142,'#faf6e8','#d9ca93')
text(51,233,'PER-PROBE STORAGE AND PRE-DROP KEEP-ALIVE',10.9,True,power)
card(49,130,235,86,'Primary battery (candidate)','Monitor voltage, current and temperature. Carrier supply must not charge primary cells.',power)
card(303,130,245,86,'Supercapacitor bank (option)','Monitor and protect the bank. Charge control and balancing as applicable.',power)
card(574,130,295,86,'Protected source interface','Provide appropriate isolation and source control if both are fitted. No direct parallel connection is assumed.',power)
path([(284,170),(294,170),(294,120),(565,120),(565,162),(574,162)],power,1.3,dash=(3,2),arrow=True)
path([(548,175),(574,175)],power,1.6,arrow=True)
path([(722,216),(722,313)],power,2.55,arrow=True)
card(905,130,234,86,'Carrier keep-alive before drop','Isolated supply to the low-power rail. Open at release; auto-transfer to probe storage.',power)
path([(904,174),(869,174)],power,1.5,dash=(3,2),arrow=True)
footer(2,'Logic and power paths are functional only. No connector pinout, protocol, drive voltage, or power rating is assigned.')

page(3,'Channel identification and control sequence','Nominal home reference · retain the vial identity through indexing and subsequent readout','channels')
box(31,101,530,621,pale)
text(52,696,'14 VIALS / 28 SENSOR AND ACTUATOR CHANNELS',12,True)
text(52,678,'Pressure sensor follows the lid pod; piezo follows the rotating vial.',10.4,c=slate)
for a,b,c in [(68,'VIAL AT HOME',ink),(211,'LID PRESSURE',pr),(372,'BOTTOM PIEZO',pz)]:
 text(a,641,b,10,True,c)
for i in range(1,n+1):
 y=608-(i-1)*31
 if i%2:box(53,y-8,484,27,'#e3edf0',None,3)
 text(69,y,f'V{i:02}',11,True)
 text(214,y,f'P{i:02}',11,True,pr)
 text(374,y,f'Z{i:02}',11,True,pz)
text(52,174,'Home is a drawing reference, not the required final park position.',10,True)
para(52,154,'Record the indexed park position and map stationary lid channels to actual vial IDs after closure. Do not assume nominal home mapping at arbitrary angles.',478,10.5)
area=W-613
box(578,101,area,621,'#f4f7f8')
text(598,696,'COMPUTER-OWNED ORDER OF OPERATIONS',12,True)
for j,(name,desc,col) in enumerate([
 ('Dose with lid raised','Computer commands one parked sample vial and enables the scraper vibrator only during dosing.',vib),
 ('Stop, settle, measure, then index','Controller driver stops the vibrator. Check the selected piezo after settling. Computer authorizes the next index after the dose check.',pz),
 ('Wipe and close all 14 once','After the final dose or tare, make a final clockwise pass with motor off and cover raised. Confirm empty slot 00 is parked, then lower the common cover.',pr),
 ('Mix, monitor and report','Command the piezos one at a time to mix. Collect individually identified MEMS readings and manage radio transmission under computer command.',cmd),
 ('Manage power throughout','Computer commands operating modes; controller reports storage and rail health and enforces protection limits.',power)
 ]):
 y=660-j*104
 dot(614,y+3,11,col);text(614,y-1,str(j+1),9.2,True,white,True)
 text(635,y,name,12,True,col)
 para(635,y-20,desc,area-88,11,leading=15)
 if j<4:path([(605,y-60),(W-53,y-60)],edge,.55)
text(598,160,'Boot: protected standby power and hardware limits apply before software commands.',9.6,True,slate)
text(598,133,'Open: rotary feedthrough, flex bend radius, isolation, addressing, and rail budgets.',9.6,True,slate)
footer(3,'Pxx and Zxx are logical identifiers, not a PCB footprint, wire list, or connector pin assignment.')
p.save()
subprocess.run(['pdftoppm','-f','2','-l','2','-singlefile','-r','105','-png',str(target),str(out/'probe-electrical-preview')],check=True)
