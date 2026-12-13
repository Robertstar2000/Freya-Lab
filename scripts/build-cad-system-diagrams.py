#!/usr/bin/env python3
"""Printable concept-level mission and electronics diagrams for the CAD index."""
from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import landscape,A4
from textwrap import wrap
out=Path(__file__).resolve().parents[1]/'public/assets/current-cad/assembly-drawings'
out.mkdir(exist_ok=True,parents=True)
W,H=landscape(A4)
ink='#17364b'; teal='#147780'; slate='#496674'; pale='#edf4f8'
c=canvas.Canvas(str(out/'mission-and-electronics.pdf'),pagesize=(W,H),invariant=True)
c.setTitle('FREYA mission and electronics diagrams')
def text(x,y,s,n=11,b=False,color=ink):
 c.setFillColor(HexColor(color));c.setFont('Helvetica-Bold' if b else 'Helvetica',n);c.drawString(x,y,s)
def page(i,name,strap):
 c.setFillColor(HexColor(ink));c.rect(0,H-78,W,78,fill=1,stroke=0)
 text(30,H-26,f'FREYA · SYSTEM DIAGRAMS · SHEET {i} OF 2',10,True,'#9fe0db')
 text(30,H-59,name,24,True,'#ffffff')
 text(31,H-107,strap,10,color=slate)
def card(x,y,w,h,title,body,k=None):
 c.setFillColor(HexColor(pale));c.setStrokeColor(HexColor('#aabfc9'));c.roundRect(x,y,w,h,8,fill=1,stroke=1)
 text(x+11,y+h-21,(str(k)+'. ' if k is not None else '')+title,11,True)
 for i,s in enumerate(wrap(body,max(24,int((w-24)/5.1)))):text(x+11,y+h-40-i*13,s,9.5,color=slate)
def route(points):
 c.setStrokeColor(HexColor(teal));c.setLineWidth(1.35)
 p=c.beginPath();p.moveTo(*points[0])
 for xy in points[1:]:p.lineTo(*xy)
 c.drawPath(p)
 x,y=points[-1];u,v=points[-2]
 import math
 d=math.atan2(y-v,x-u)
 for a in (-.55,.55):c.line(x,y,x-7*math.cos(d+a),y-7*math.sin(d+a))
page(1,'Mission sequence and hardware handoffs','Architecture across Configurations A and B. Phases are logical, not a flight schedule.')
top=[('Parking orbit','Rideshare separation, orbit and approach.'),('Prepare for entry','Reorient; detach the reentry module before entry.'),('Atmospheric entry','Heat shield and backshell protect the carrier.'),('Carrier deployment','Cover clears; stowed parachute deploys and carrier separates.')]
bot=[('Relay results','Buffered measurements reach the orbiter on contact; orbiter later forwards to Earth.'),('Probe science','Lift, dose, assess mass, wipe, park, seal, mix, then log pressure and temperature.'),('Surface delivery','Probe descends under its own chute and seats nose first.'),('Probe release','Carrier releases probes; independent pull-away cords extract chute and antenna.')]
xs=[31+201*i for i in range(4)]
for i,(a,b) in enumerate(top):card(xs[i],342,175,102,a,b,i+1)
for i,(a,b) in enumerate(bot):card(xs[i],163,175,102,a,b,8-i)
for x,X in zip(xs,xs[1:]):route([(x+175,393),(X,393)]);route([(X,213),(x+175,213)])
route([(xs[-1]+87,342),(xs[-1]+87,265)])
text(31,110,'A: 2029 precursor, three probes per capsule. B: 2031 concept, seven per capsule; payload assignments remain open.',10,True)
text(31,75,'Related drawing sets: capsule, carrier, parachute mortar, probe kinematics and the first-results timeline.',9.5,color=slate)
c.showPage()
page(2,'Power, command and telemetry boundaries','Functional relationships only. This is not a wiring pinout or qualified interface design.')
card(31,358,217,95,'Carrier keep-alive supply','Isolated pre-release rail only. Separate from probe operation after separation.')
card(309,358,222,95,'Protected probe power','Carrier rail before release; independent cells afterward. The carrier rail never charges primary cells.')
card(592,358,217,95,'Flight computer','Owns sequencing and records; commands the controller and buffers results.')
card(31,183,217,106,'Probe sensors and motors','Lid MEMS and rotor piezos enter on separate paths. Controller drives auger, lid, carousel and scraper motor.')
card(309,183,222,106,'Probe controller','Signal conditioning, load switching, sensor acquisition and motor interfaces.')
card(592,183,217,106,'Probe radio and relay','Probe radio to a supported orbiter contact. Earth forwarding is independent.')
route([(248,405),(309,405)]);route([(531,405),(592,405)])
route([(420,358),(420,289)]);route([(662,358),(662,318),(501,318),(501,289)])
route([(309,244),(248,244)]);route([(248,223),(309,223)])
route([(531,233),(592,233)])
text(31,122,'Open interfaces: rotor-to-fixed piezo transfer, lid flex qualification, selected motors and relay compatibility.',10,True)
text(31,86,'See the probe electrical drawing set for sensor harnesses, control/data paths and power-distribution details.',9.5,color=slate)
c.showPage();c.save()
