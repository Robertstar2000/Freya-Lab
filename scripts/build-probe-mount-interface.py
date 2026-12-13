#!/usr/bin/env python3
"""Draw the integration drill and routing schedule keyed to the native CAD axes."""
from pathlib import Path
from hashlib import sha256
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.colors import HexColor, white
base=Path(__file__).resolve().parents[1]/'public/assets/current-cad'
out=base/'probe-drawings/probe-integrated-mounts.pdf'
src=(base/'A/probe.scad').read_bytes()
sty=getSampleStyleSheet()
sty.add(ParagraphStyle(name='CellX',fontName='Helvetica',fontSize=9.4,leading=12.1,textColor=HexColor('#112e42')))
sty.add(ParagraphStyle(name='HdrX',parent=sty['CellX'],fontName='Helvetica-Bold',textColor=white))
def p(s):return Paragraph(s,sty['CellX'])
rows=[
 ['Region','Nominal installed locations, mm','Cut / printed interface','Keep separate or verify'],
 ['Body service seam','X = ±46.70, Z = 233 / 289; axes parallel to Y.','Ø2.40 through the integral upper edge lips.','Confirm clamp, screw access, actual clearance and strength of printed seam.'],
 ['Body board mounts','Controller aft: X = ±23, Z = 239 / 262. Computer forward: X = −22.60 / −5.40, Z = 250 / 269. Radio forward: X = 5.40 / 22.60, Z = 250 / 267.','Ø5.60 integral stems, Ø2.20 axial pilot envelopes facing the boards. Aft face Y = −34.75; forward face +34.50.','Screw/insert and PCB thickness to be matched after selection.'],
 ['Body carousel mount','Radius 17.25; at 20°, 140°, 260° from +X. Split ledge Z = 65.4–67.95.','Three Ø2.20 holes match the lower motor foot. Fixed shelf remains separate from the rotating carrier.','Selected motor, bearings and fastener retention. The hollow motor is provisional.'],
 ['Crown lid motor','Motor axis X = −27, Y = −9. Foot Z = 232. Fasteners X = −33.75 / −20.25 at Y = −9.','Ø5.00 center opening and two Ø2.20 holes. Two legs join underside of crown; upper well stays recessed.','Lead screw, end stops, linkage and flex through 12 mm lift. Motor envelope is not a part selection.'],
 ['Coaxial auger motor','Mount Z = 230; fastener radius 11.75 at 45°, 135°, 225°, 315°.','Four Ø2.20 flange holes and Ø9 center opening. Three overlapping printed feet, no loose spacers.','Check full 40 mm travel, motion coupling and thrust bearing.'],
 ['Fixed scraper + rotor','ERM center X = 15.90, Y = 0, Z = 219.70. Blade 7° clockwise from feed. Rotor OD = 44.','Open ERM saddle for Ø6 × 2.5 envelope; wire exit and flexible blade slot. Dry carrier tail exits below vial floors.','Retain and electrically isolate ERM; protect piezos, wires and seals. Verify no fouling or grit export.'],
 ['Fixed loom lanes','Azimuths −104° and −76°; Z = 51–220.','Two axial open grooves, 2.30 wide; radial outer extent about 24.4. No channel through a vial or the exterior skin.','Final gauge, bend radii, connector retention and routing at board and moving interfaces.'],
]
data=[[Paragraph(x,sty['HdrX']) for x in rows[0]]]+[[p(c) for c in row] for row in rows[1:]]
t=Table(data,colWidths=[108,230,222,208],repeatRows=1)
t.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),HexColor('#133044')),('ROWBACKGROUNDS',(0,1),(-1,-1),[HexColor('#edf4f7'),white]),('GRID',(0,0),(-1,-1),.35,HexColor('#a7bdc8')),('VALIGN',(0,0),(-1,-1),'TOP'),('TOPPADDING',(0,0),(-1,-1),6),('BOTTOMPADDING',(0,0),(-1,-1),6)]))
story=[Paragraph('FREYA Probe Integrated Mounts and Wiring Channels',sty['Title']),p('Installation coordinate schedule • Z along the probe axis, nose tip at Z=0; azimuth CCW from +X viewed from above. Nominal OpenSCAD dimensions, not a drilling release.'),Spacer(1,12),t,Spacer(1,10),p('Pair with the matching three-view sheets. Internal cuts may be hidden in the projected silhouettes. Thread and insert selection, tolerances and shock retention are open.'),Spacer(1,5),p('A/B probe OpenSCAD SHA-256: '+sha256(src).hexdigest())]
SimpleDocTemplate(str(out),pagesize=landscape(A4),rightMargin=25,leftMargin=25,topMargin=22,bottomMargin=22,invariant=True,title='FREYA probe integration mounting schedule').build(story)
