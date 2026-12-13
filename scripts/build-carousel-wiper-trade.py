"""Source-checked carousel schematic and wiper decision record."""
from pathlib import Path
from math import sin,cos,radians,asin,degrees
import re,subprocess
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import landscape,letter
from reportlab.platypus import Paragraph
from reportlab.lib.styles import ParagraphStyle
repo=Path(__file__).resolve().parents[1]
base=repo/'public/assets/trades/clockwise-wiper'
base.mkdir(parents=True,exist_ok=True)
cad=repo/'public/assets/current-cad/A'
source=(cad/'probe.scad').read_text()
def value(k):return float(re.search(rf'(?m)^{k}=([-.\d]+);',source)[1])
count,slots,depth=int(value('vial_count')),int(value('station_count')),value('vial_depth')
pitch=360/slots
raw=(cad/'probe_plan.svg').read_text()
areas=[]
for loop in re.findall(r'^M (.*?)\bz',raw,re.M|re.S):
 pts=[(float(x),float(y)) for x,y in re.findall(r'(-?[\d.]+),(-?[\d.]+)',loop)]
 areas.append(sum(x*ny-y*nx for (x,y),(nx,ny) in zip(pts,pts[1:]+pts[:1]))/2)
assert len(areas)==28 and len([a for a in areas if a>0])==count and slots==15
gross=sum(a for a in areas if a>0)*depth/count/1000
out=Path(base,'carousel-and-wiper-trade.pdf')
p=canvas.Canvas(str(out),pagesize=landscape(letter),invariant=1)
p.setTitle('FREYA 15-slot clockwise carousel and seal-cleaning trade')
W,H=landscape(letter)
ink='#19374b'; teal='#07767a'; muted='#466577'; pale='#eaf4f6'; gold='#f6cf82'
def co(s):return HexColor(s)
def tx(x,y,s,n=10,color=ink,b=False):
 p.setFillColor(co(color));p.setFont('Helvetica-Bold' if b else 'Helvetica',n);p.drawString(x,y,s)
def block(x,y,w,t,n=10):
 a=Paragraph(t,ParagraphStyle('x',fontName='Helvetica',fontSize=n,leading=n*1.3,textColor=co(ink)))
 _,h=a.wrap(w,600);a.drawOn(p,x,y-h)
def box(x,y,w,h,t):
 p.setFillColor(co(t));p.rect(x,y,w,h,stroke=0,fill=1)
def line(x,y,X,Y,col=muted,n=.7):
 p.setStrokeColor(co(col));p.setLineWidth(n);p.line(x,y,X,Y)
def circle(x,y,r,color):
 p.setFillColor(co(color));p.circle(x,y,r,fill=1,stroke=0)
def polygon(points,color):
 a=p.beginPath();a.moveTo(*points[0])
 for point in points[1:]:a.lineTo(*point)
 a.close();p.setFillColor(co(color));p.setStrokeColor(co('#638e9e'));p.setLineWidth(.5);p.drawPath(a,fill=1,stroke=1)
def head(page,title,sub):
 box(0,H-107,W,107,'#102b3e')
 tx(33,H-30,'FREYA / CIRCULAR CAROUSEL / ENGINEERING CONCEPT',10,'#a5e3e1',True)
 tx(33,H-63,title,26,'#ffffff',True)
 tx(33,H-86,sub,10,'#d5ebed')
 tx(34,22,'NOMINAL MODEL / NOT FOR FABRICATION OR FLIGHT',8,muted,True)
 tx(720,22,f'{page} / 3',8,muted,True)
def item(x,y,w,title,body):
 tx(x,y,title,10.5,teal,True);block(x,y-12,w,body)
def table(items,y=470):
 for i,(title,body) in enumerate(items):
  box(34,y-60,724,57,pale if i%2==0 else '#f8fbfc')
  tx(45,y-20,title,9.6,teal,True)
  block(272,y-10,471,body,9.55)
  y-=64
head(1,'Fifteen slots, fourteen seals','Clockwise-only carousel with one empty home bay for the fixed integrated scraper and blade.')
box(34,116,355,356,pale)
tx(46,450,'TOP VIEW / EMPTY SLOT ALIGNED TO LID RELIEF',9.2,teal,True)
x,y,k=202,291,6.15
circle(x,y,22.5*k,'#ffffff')
for i in range(slots):
 a=i*pitch;g=0 if i==0 else .5
 def curve(r):
  h=pitch/2-degrees(asin(g/r))
  return [(x+k*r*cos(radians(a-h+j*2*h/12)),y+k*r*sin(radians(a-h+j*2*h/12))) for j in range(13)]
 polygon(curve(21)+curve(10.5)[::-1],gold if i==0 else '#bcdee0')
 tx(x+16*k*cos(radians(a))-5,y+16*k*sin(radians(a))-3,f'{i:02d}',8.3,ink,True)
circle(x,y,9*k,'#dbe8ed');circle(x,y,5*k,'#718e9e')
line(x+5*k,y,x+19.5*k,y,'#aa6d22',1.4)
a=radians(-7);line(x+10.45*k*cos(a),y+10.45*k*sin(a),x+21*k*cos(a),y+21*k*sin(a),teal,1.4)
tx(46,135,'00 = no vial, no piezo and no lid pod.',8.8,ink,True)
item(413,455,334,'SELECTED GEOMETRY',f'{slots} stations at {pitch:.0f}°; 14 sealed assay vials. Retain the Ø65 mm body, 10 mm radial shell, Ø44 mm rotor and 1 mm inter-vial gap. The upper ring is relieved at home slot 00; no cut through any sealed vessel.')
item(413,355,334,'VOLUME AND AXIAL PACKAGING',f'Each {depth:.0f} mm cavity provides about <b>{gross:.3f} cc gross</b> in the native plan, or about {gross-4:.3f} cc nominal headspace after a 4.00 cc charge before installed tolerances. The 0.40 cc minimum headspace is a target. Lower the vial floors and drive stack 8 mm to preserve the rim at z = 202 mm.')
item(413,239,334,'FULL LID STROKE', 'The native conservative swept envelope clears the fixed integrated tool through the full 12 mm lid travel at parked home, even with a 0.5° relief debit per side. At the earlier separated tool clocking, one notch does not clear both tools.')
item(413,144,334,'UNCHANGED', 'Fourteen piezos and lid MEMS, the 40 mm / 320-turn auger, and the separate top-hat chute and antenna groove. The empty station is not a fifteenth assay.')
p.showPage()
head(2,'A fixed blade follows the scraper','Test the compliant blade first; keep the brush as the comparator. No retracting actuator.')
table([
 ('DOSE / WEIGH','Viewed from above, park the receiving vial +5° upstream of the scraper. The wiper is 7° clockwise downstream, so it sits in the gap off both rims. The fixed chute slopes 45° down from the auger. Its 2.50 mm outlet remains over the cavity at nominal and ±0.35° example stop errors; do not infer a demonstrated flow rate.'),
 ('ADVANCE / WIPE','Pulse the scraper ERM only while dosing. Stop and settle before bottom-piezo resonance readout. Then advance 24° clockwise. The fixed blade sweeps the departing rim. After the last dose or tare, do a final clockwise pass with the lid held up and vibration off.'),
 ('HOME / SEAL / MIX','Confirm empty home 00 beneath the scraper and wiper, then lower the common cover once. After closing, vibration-mix the preloaded contents of each vial. A wiper is not a seal.'),
 ('WHY TRY A BLADE?','A flexible edge can lift larger grit without bristles; it can also redeposit dust, abrade a seal land or raise indexing torque. Fit a low-preload replaceable prototype and test a debris capture geometry that does not dump into open wells or the rotor running clearance.'),
 ('WHY KEEP A BRUSH?','A brush may sweep fine dust with lower load but can trap material or shed. Compare both with the same hardware, simulator material, loading and duty cycle. No brush or blade has qualified this carousel.'),
 ('PRECEDENT, NOT VALIDATION','NASA Glenn found a notched PTFE blade promising for lunar seal simulant, but contact angle and redeposition mattered. That helps select a bench candidate. It is not proof of sealing on FREYA.')])
p.linkURL('https://ntrs.nasa.gov/citations/20240005707',(36,85,752,153),relative=0)
p.showPage()
head(3,'Judge it by the pressure signal','Acceptance order: seal integrity first, independent preservation of the controls, then carryover and wear.')
table([
 ('PRIMARY / LEAKAGE','Establish the smallest reportable assay pressure change and observation interval. Allocate an allowable leakage drift below that signal, separate from sensor and thermal error. Measure pressure decay on instrumented sealed vials after wiping, including dust exposure, cold and representative post-impact alignment.'),
 ('NORMAL SAMPLE VIALS','Small transfers of the same dry regolith are secondary if the total dose stays within tolerance and there is no preloaded-medium carryover. Do not require an unsupported zero-grain transfer specification for normal dry sample-to-sample handling.'),
 ('NO-REGOLITH CONTROLS','Abiotic comparison and procedural blank omit Martian regolith. Skipping the dispenser does not prevent a fixed tool from spreading grains. Test an independent exclusion method and measure control contamination; no guard or numerical threshold is frozen. Prevent any exposed-reagent carryover.'),
 ('RUN THE TWO-TOOL COMPARISON','Use the same seal force, alignment and clean starting reference. Compare clean, fine-heavy and coarse cases over repeated cycles. Log leakage, rim grit, transfer to blank/control, blade or bristle debris, peak indexing torque and resonance contact/settling.'),
 ('MECHANICAL RELEASE GATES','Measure C-ring stiffness and seal squeeze at all fourteen rims. Verify home interlock, bearing and harness clearances, blind contamination controls, and worst-case cold and shock. The pressure assay itself does not establish a biological origin.'),
 ('IMPACT MODEL SCOPE','The live Lab retains the pinned 2 kg nominal impact sensitivity cases; lowering the drivetrain does not by itself establish mass, center of gravity, actual sample access or shock survival.')])
p.showPage();p.save()
for pg,n in [(1,'carousel-packaging'),(2,'wiper-operation')]:
 subprocess.run(['pdftoppm','-f',str(pg),'-l',str(pg),'-singlefile','-scale-to','1420','-png',str(out),str(base/n)],check=True)
