#!/usr/bin/env python3
"""Isolate hardware from active SCAD source and compile native orthographic paths."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from hashlib import sha256
import re, subprocess, tempfile, math, html, json, importlib.util
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4, landscape

spec_line=importlib.util.spec_from_file_location('cad_linework',Path(__file__).with_name('cad-drawing-linework.py'))
linework=importlib.util.module_from_spec(spec_line)
spec_line.loader.exec_module(linework)

ROOT=Path(__file__).resolve().parents[1]
BASE=ROOT/'public/assets/current-cad'
OUT=BASE/'probe-drawings'
MASTER=(BASE/'A/probe.scad').read_bytes()
assert MASTER==(BASE/'B/probe.scad').read_bytes(), 'Probe baselines differ; render separate configurations.'
HASH=sha256(MASTER).hexdigest()
SCAD=MASTER.decode().split('if(view=="plan")')[0]
assert SCAD.endswith('}\n'), 'Active view selector signature moved'
BARE=re.sub(r'//[^\n]*','',SCAD)

def split(x):
 out=[]; last=0; d=p=b=0
 for i,c in enumerate(x):
  d+=(c=='{')-(c=='}');p+=(c=='(')-(c==')');b+=(c=='[')-(c==']')
  if c in ';}' and d==p==b==0:
   q=x[last:i+1].strip()
   if q: out.append(q)
   last=i+1
 return out

def body(name):
 m=re.search(r'\bmodule\s+'+name+r'\s*\([^\n]*?\)\s*\{',BARE)
 start=m.end();d=1;i=start
 while d:
  c=BARE[i];d+=(c=='{')-(c=='}');i+=1
 return split(BARE[start:i-1])

def select(name,*rows,pre=()):
 src=body(name)
 return '\n'.join(src[i] for i in (*pre,*rows))

def peel(statement):
 return split(statement[statement.find('{')+1:statement.rfind('}')])

L=lambda *rows:select('sample_tools',*rows,pre=(1,2,3))
AV=lambda *rows:select('avionics_and_chute',*rows,pre=(0,1))
AM=lambda *rows:select('auger_motor_mount',*rows,pre=(0,))
LS=lambda *rows:'inspect=false;\n'+select('load_sleeve',*rows)
S=[]
def add(id,title,desc,shape): S.append((id,title,desc,shape))
add('shell-a','Clamshell half A with six integral ribs','Shell half with seam lips and service counterbores. The composite layup is not modeled.','shell_half(-1);')
add('shell-b','Clamshell half B with six integral ribs','Opposite shell half, with model-native service edge and counterbores.','shell_half(1);')
add('nose','Steel nose, collar and fins','Central intake and four axial pilot bores; three radial fins are integral to the modeled body.',select('nose_and_auger',0))
add('nose-retainers','Fin retainer heads','Three repeated screw-head envelopes; threads and shanks are not modeled.',select('nose_and_auger',1))
add('auger','Center auger','Nominal inspection position. The commanded 40 mm stroke is on the motion sheet; threads and stroke engagement are not modeled.',select('nose_and_auger',2))
add('sleeve','Fixed load sleeve','Intact nominal sleeve, not the sectioned display used for the assembly cutaway.',LS(0))
add('nose-seat','Piloted compression seat','Model includes the four axial counterbores and stepped load-bearing interfaces.',LS(1))
add('feed-collar','Slotted outlet collar','Outlet window for the 45° chute; the upper sleeve flange has a separate shallow seat and keyed exit.',LS(2))
add('sleeve-flange','Upper sleeve flange','Nominal annular flange with relieved shield seat and keyed chute exit. Local load capacity is not qualified.',LS(3))
add('load-bridge','Ribbed upper load bridge','Saddle, ribs and three counterbored mounting bosses. The model does not establish strength.', 'upper_load_bridge();')
add('drive-mounts','Carousel stepper flange and mount','Lower and upper fixed flanges, including their native bolt-circle profiles.',select('drive_and_bearings',2,7))
add('annular-stepper','Annular carousel stepper envelope','Fixed stator model and repeated exterior blocks. A motor part number has not been selected.',select('drive_and_bearings',3,4))
add('bearings','Carousel bearing seats','Two identical annular seats shown at their installed separation.',select('drive_and_bearings',5,6))
add('drive-coupling','Carousel direct drive coupling','Smooth directly driven collar and mating flange; no reduction gear.',select('drive_and_bearings',8,9))
add('auger-mount','Auger motor mounting flange','Four-hole mounting flange isolated so the bolt pattern and central opening show in plan.',AM(1))
add('auger-supports','Auger motor mount supports','Three repeated support tabs at the top-hat shoulder, isolated from the drilled flange.',AM(2))
add('auger-stepper','Auger mini stepper envelope','Ø19 motor envelope, directly powering both rotation and axial feed in the concept.',AM(3))
add('auger-coupler','Auger coupler envelope','Illustrative annular geometry. It does not prove engagement throughout the 40 mm stroke.',AM(4))
add('rotor-frame','Carousel carrier and driven flange','Carrier frame, repeated retention clips and smooth driven flange. Vials omitted on this sheet.',select('rotor',0,1,2,3))
add('rotor','15-slot carousel with 14 vials','Fourteen wedge vessels and piezos; the unoccupied 15th slot aligns to the lid relief.','rotor();')
add('wedge-vial','Wedge vial, one of fourteen','One representative vessel. Model cavity is 98 mm deep with 4.0 cc nominal working capacity.','vial();')
add('bottom-piezo','Dry-side piezo, one of fourteen','One representative package with model electrodes on the dry side of the pressure boundary.','bottom_piezo();')
add('lid-ring','Individual seal pods on lifting ring','Fourteen sensing pods and one relieved parking sector. Nominal lift is 12 mm.','lifted_seal();')
add('lid-pod','Lid, seal and MEMS, one of fourteen','One representative pod with seal and MEMS package. Footprint and routing are conceptual.','lid_pod();')
add('seal','Seal element, one of fourteen','Model-native seal outline from an individual lifting pod.',select('lid_pod',1))
add('mems','Lid MEMS and board, one of fourteen','Representative sensor and board envelope; no selected sensor bill of materials.',select('lid_pod',2,3,4))
add('lift-guides','Lid lift guides and bearing blocks','Repeated guide rods and bearing blocks shown at their modeled installed separation.',L(0))
add('lid-mount','Lid stepper mounting bracket','Crown-integral two-hole motor foot, center shaft passage and two support struts.','lid_motor_head_foot();')
add('lid-stepper','Lid mini stepper envelope','Ø12 direct-drive motor envelope. No selected motor or torque qualification.',L(4))
add('lid-screw','Lid lead screw and follower','Native lead-screw and follower envelopes; actual thread shape is not modeled.',L(5,6,7))
add('scraper','Integrated fixed scraper and wiper head','Fixed sloped collection shield encircles the auger bore and hands off to the 45° chute. ERM mount and trailing wiper shown.','fixed_scraper(); integrated_tool_web(); integrated_wiper();')
add('scraper-erm','Scraper eccentric-weight motor and mount','6 × 2.5 mm nominal coin motor envelope with eccentric marker and raised, captive underside mount; selection and travel clearance unverified.','scraper_erm();')
add('wiper','Compliant rim wiper envelope','One fixed blade 7 degrees clockwise after the scraper. No retracting actuator; stiffness is unverified.','integrated_wiper();')
add('pcb','Probe controller board','Controller board on the aft side of the cassette, with four mount bores and header envelopes.',AV(2,3,4,5,6))
add('electronics-tray','Electronics trays and standoffs','Integral printed standoffs and blind pilot bores isolated from the two shell halves.','shell_board_mounts(-1); shell_board_mounts(1);')
add('harness','Probe harness routing','Two modeled harness runs. Conductors, connectors and strain-relief are not detailed.',AV(7,8))
add('chute','Folded parachute pack','Seven visualized fabric folds in the recessed crown. Packed volume, actual fold count and retention remain open.','canopy_pack();')
add('antenna','Piano-wire antenna in perimeter groove','One continuous wire, with a vertical root and a tangential transition into the flat coil.','piano_wire_coil();')
add('antenna-mount','Antenna groove and fixed feed-through','Native trough profile and through-wall antenna root. No reel or separate rotary mount.','crown_tray();')
add('shell-fasteners','Shell service screw heads','Repeated inspection head envelopes. They are not selected or fully modeled fasteners.',body('cutaway_shell')[2])

add('crown-tray','Recessed top-hat tray','Ø88 mm clear bay, 17 mm below top datum. Four seat holes, a perimeter antenna groove and one feed-through.','crown_tray();')
add('shroud-packs','Packed parachute shrouds','Two lateral shroud bundles inside the piano-wire perimeter groove. Fabric and actual line count are not specified here.','shroud_packs();')
add('riser-anchor','Crown riser tie-down eyes','Two illustrated tie-down eyes with seat blocks. Anchor strength and actual riser attachment are not qualified.','crown_riser_anchors();')
add('crown-stowed','Top-hat stowage assembly','Recessed canopy, lateral shroud bundles, perimeter antenna groove and integrated crown tray.','crown_stowage();')

add('power-bay','Upper probe power and avionics','Battery cassette in the middle; controller on the aft side, flight computer and radio on the opposite side.','upper_power_hardware();')
add('battery-cassette','Two-cell primary battery cassette','Installation envelope 60 × 57 × 33 mm (X/Y/Z); cells lie on their sides, above the auger motor and below the crown.','battery_cassette();')
add('battery-cradle','Battery cradle, straps and feet','Four Ø2.35 mm mounting pilots and nominal retention hoops. Strength and shock retention are not qualified.','battery_cradle();')
add('battery-cells','Two reference primary cells','Two Ø26 × 50.4 mm catalog packaging envelopes; chemistry and delivered capacity are selected by test, not geometry.','battery_cells();')
add('flight-computer','Flight computer board and mounts','25 × 25 mm concept board envelope with four mounting points. No board selection or pinout is implied.','flight_computer_bay();')
add('radio-board','Probe radio board and mounts','23 × 23 mm concept board envelope with four mounting points. No selected radio or RF qualification is implied.','radio_bay();')

add('external-gusset','Integral triangular shoulder rib detail','Reference feature, not a discrete part. Six ribs print with each shell half; 4 mm typical web and 32 mm drop.','shoulder_gusset();')
add('reinforced-shoulder','Top-hat shoulder with all twelve gussets','Source-native shoulder band. Gussets stay within Ø100 mm and sit 15 degrees off the two shell seams; no impact qualification.','reinforced_shouldering();')

add('scraper-rotor','Scraper, auger rotor and receiving vial','Installed relationship: Ø10.5 mm shield bore around the Ø10 mm nominal auger, 45° chute and one vial mouth at +5° dose dwell.','fixed_scraper(); integrated_tool_web(); integrated_wiper(); intersection(){sampler_rotor();translate([-7,-7,rim_z-18]) cube([14,14,50]);} intersection(){rotate([0,0,dose_clock]) translate([0,0,vial_z]) vial();translate([-25,-25,rim_z-12]) cube([50,50,13]);}')
add('scraper-shield','Sloped collection shield and chute handoff','Cut from the same fixed-scraper model: the Ø10.5 mm center bore clears the rotor, and the sloped catch surface opens toward the chute.','scraper_collection_shield();')

add('carousel-print','One-piece carousel carrier print','Three carrier hoops, four dry-side webs and open piezo tails. The fourteen independent vessels are not printed as part of this carrier.','rotor_service_frame();')
add('scraper-print','Fixed feed-tool print','Stationary collection shield, 45 degree chute, integral ERM saddle and blade seat. Motor and flexible blade omitted.','fixed_scraper(false); integrated_tool_web();')
add('carousel-seat','Clamshell-integral carousel motor ledges','Three nominal Ø2.2 mm holes on the existing Ø34.5 mm bolt circle; the two ledges are split with the housing.','shell_carousel_seat();')
add('loom-paths','Clamshell wiring grooves','Two open rear-wall paths for segregated dry harnesses. This drawing isolates the removed volume; no pressure boundary is pierced.','shell_loom_grooves();')
# Fixed axes expressed as OpenSCAD rotations before native projection.
VIEWS=('FRONT / FROM +Y','RIGHT / FROM +X','TOP / FROM +Z')
OPS=('rotate([0,0,180]) rotate([90,0,0])','rotate([0,0,-90]) rotate([0,-90,0])','')
STEP=1000
def create(row,tmp,model=SCAD,cache=None,step=STEP):
 id,title,desc,shape=row
 source=tmp/(id+'.scad');native=tmp/(id+'.svg')
 q=model+'\nmodule selected() {\n'+shape+'\n}\n'
 for i,op in enumerate(OPS):
  q+=f'translate([{step*i},0]) projection(cut=false) {op} selected();\n'
 source.write_text(q)
 cached=cache/(id+'.scad') if cache else None
 if cached and cached.exists() and cached.read_text()==q and cached.with_suffix('.svg').exists():
  native=cached.with_suffix('.svg')
 else:
  run=subprocess.run(['openscad','--hardwarnings','-o',str(native),str(source)],capture_output=True,text=True,timeout=200)
  if run.returncode or not native.exists():
   raise RuntimeError(f'{id}: {run.stderr}')
 raw=native.read_text()
 cont=[[] for op in OPS]
 for match in re.findall(r'^M (.*?)\bz',raw,re.M|re.S):
  points=[(float(x),float(y)) for x,y in re.findall(r'(-?[\d.]+(?:e[-+]?\d+)?),(-?[\d.]+(?:e[-+]?\d+)?)',match,re.I)]
  if len(points)<3: continue
  idx=round(sum(p[0] for p in points)/len(points)/step)
  if not 0<=idx<3: raise ValueError(f'{id}: incorrect panel')
  cont[idx].append([(x-idx*step,y) for x,y in points])
 if any(not c for c in cont): raise ValueError(f'{id}: missing native contours')
 if id=='auger-mount' and len(cont[2])!=6:
  raise ValueError('Auger motor flange plan must show outer perimeter, bore and four fastener holes')
 return cont

W,H=landscape(A4)
DARK='#10283b'
TEAL='#157980'
INK='#24485b'
BG='#f2f7fa'
FILL='#dcebf0'
BORDER='#c2d4db'

def detailed(row,tmp,model=SCAD,existing=None,step=STEP,timeout=115,export=None):
 id,title,desc,shape=row
 selected=tmp/(id+'-solid.scad')
 mesh=existing or selected.with_suffix('.stl')
 if existing is None:
  selected.write_text(model+'\n'+shape+'\n')
 if export and existing is None:
  export.mkdir(exist_ok=True,parents=True)
  (export/(id+'.scad')).write_bytes(selected.read_bytes())
 try:
  if existing is None:
   p=subprocess.run(['openscad','--hardwarnings','--export-format','binstl','-o',str(mesh),str(selected)],
      capture_output=True,text=True,timeout=timeout)
   if not mesh.exists() or p.returncode:
    raise RuntimeError((p.stderr or 'No solid emitted').strip().splitlines()[0])
  t=linework.read(mesh)
  edges=linework.lines(mesh)
  if not any(v for v,h in edges): raise RuntimeError('The compiled solid returned no usable linework')
  bounds=[]
  for ax in linework.AXES:
   x0,y0,x1,y1=get_bounds(t.reshape(-1,3)@ax)
   bounds.append([[(x0,y0),(x1,y0),(x1,y1),(x0,y1)]])
  if export and existing is None:
   (export/(id+'.stl')).write_bytes(mesh.read_bytes())
  # Rectangles supply view bounds only. The actual drawing is entirely linework.
  return bounds,edges,'STL',None
 except (RuntimeError,ValueError,subprocess.TimeoutExpired) as e:
  return create(row,tmp,model,step=step),None,None,str(e)

def get_bounds(points):
 return (*points[:,:2].min(axis=0),*points[:,:2].max(axis=0))

def render(row, result, page, pdf, section="PROBE HARDWARE / A + B COMMON GEOMETRY", total=None,detail=None):
 id,title,desc,_=row
 edges,scope=(detail or (None,None))
 pdf.bookmarkPage(id);pdf.addOutlineEntry(title,id,level=0,closed=False)
 svg=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.4f} {H:.4f}" width="297mm" height="210mm" role="img"><title>{html.escape(title)}</title>',
      '<style>text{font-family:Arial,sans-serif} path{vector-effect:non-scaling-stroke}</style>']
 def rect(x,y,w,h,c,sc=None):
  pdf.setFillColor(HexColor(c))
  if sc: pdf.setStrokeColor(HexColor(sc));pdf.setLineWidth(.65)
  pdf.rect(x,H-y-h,w,h,fill=1,stroke=int(bool(sc)))
  svg.append(f'<rect x="{x:.3f}" y="{y:.3f}" width="{w:.3f}" height="{h:.3f}" fill="{c}"'+(f' stroke="{sc}" stroke-width=".65"' if sc else '')+'/>')
 def txt(x,y,t,sz,color=INK,bold=False):
  pdf.setFillColor(HexColor(color));pdf.setFont('Helvetica-Bold' if bold else 'Helvetica',sz);pdf.drawString(x,H-y,t)
  svg.append(f'<text x="{x:.3f}" y="{y:.3f}" fill="{color}" font-size="{sz}"'+(' font-weight="bold"' if bold else '')+f'>{html.escape(t)}</text>')
 def line(x,y,X,Y,c=TEAL):
  pdf.setStrokeColor(HexColor(c));pdf.setLineWidth(.6);pdf.line(x,H-y,X,H-Y)
  svg.append(f'<line x1="{x:.3f}" y1="{y:.3f}" x2="{X:.3f}" y2="{Y:.3f}" stroke="{c}" stroke-width=".6"/>')
 rect(0,0,W,H,'#ffffff')
 rect(0,0,W,96,DARK)
 txt(31,31,f'FREYA / {section} / SHEET {page:02d} OF {(total or len(S)):02d}',10,'#8fd7dc',True)
 txt(31,67,title,27,'#ffffff',True)
 txt(31,110,'ORTHOGRAPHIC DETAIL · SOLID VISIBLE / DASHED HIDDEN · MILLIMETERS' if edges else 'NATIVE PROJECTED PROFILE · MILLIMETERS',9,TEAL,True)
 txt(31,130,desc,min(11,770/max(1,len(desc)) * 1.85),INK,False)
 panel=(W-72)/3
 for i,(curves,view) in enumerate(zip(result,VIEWS)):
  x=31+i*(panel+5)
  y=151
  rect(x,y,panel,334,BG,BORDER)
  txt(x+10,y+19,view,9,TEAL,True)
  flat=[p for c in curves for p in c]
  left,right=min(p[0] for p in flat),max(p[0] for p in flat)
  low,high=min(p[1] for p in flat),max(p[1] for p in flat)
  dw,dh=right-left,high-low
  scale=min((panel-49)/max(dw,.1),249/max(dh,.1),80)
  Cx=x+panel/2;Cy=y+158
  place=lambda a,b:(Cx+(a-(left+right)/2)*scale,Cy+(b-(low+high)/2)*scale)
  p=pdf.beginPath();source=[]
  for curve in curves:
   for j,(a,b) in enumerate(curve):
    X,Y=place(a,b)
    (p.lineTo if j else p.moveTo)(X,H-Y)
    source.append(f'{"L" if j else "M"}{X:.3f} {Y:.3f}')
   p.close()
   source.append('Z')
  if scope!='STL':
   pdf.setFillColor(HexColor(FILL));pdf.setStrokeColor(HexColor(INK));pdf.setLineWidth(.6);pdf.drawPath(p,fill=1,stroke=1,fillMode=0)
   svg.append(f'<path d="{" ".join(source)}" fill="{FILL}" stroke="{INK}" fill-rule="evenodd" stroke-width=".6"/>')
  if edges:
   for hidden, segments in [(True,edges[i][1]),(False,edges[i][0])]:
    pdf.setStrokeColor(HexColor('#7493a1' if hidden else '#1a435c'))
    pdf.setLineWidth(.32 if hidden else .59)
    pdf.setDash(2.1,1.3) if hidden else pdf.setDash()
    q=pdf.beginPath(); sv=[]
    for a,b in segments:
     X,Y=place(*a);XX,YY=place(*b)
     q.moveTo(X,H-Y);q.lineTo(XX,H-YY);sv.append(f'M{X:.2f} {Y:.2f}L{XX:.2f} {YY:.2f}')
    pdf.drawPath(q,stroke=1,fill=0)
    dash=' stroke-dasharray="2.1 1.3"' if hidden else ''
    svg.append(f'<path d="{" ".join(sv)}" fill="none" stroke="{"#7493a1" if hidden else "#1a435c"}" stroke-width="{.32 if hidden else .59}"{dash}/>')
   pdf.setDash()
  txt(x+10,y+302,f'PROJECTED SIZE  {dw:.2f} × {dh:.2f} mm',9,INK,True)
  bar=10**math.floor(math.log10(96/scale))
  if bar*scale<34:bar*=2
  xx=x+11;yy=y+318;XX=xx+bar*scale
  line(xx,yy,XX,yy);line(xx,yy-2,xx,yy+2);line(XX,yy-2,XX,yy+2)
  txt(XX+6,yy+3,f'{bar:g} mm',8,TEAL,False)
 line(31,508,W-31,508,BORDER)
 txt(31,525,'Depth-checked lines from the CAD mesh. Panels scale independently; use the dimension labels and scale bars.' if edges else 'Native projected outline only. This subject has no depth-classified linework.',9,INK,False)
 txt(31,542,'Concept review only. Selection of envelopes does not establish fit, motion, shock survival or fabrication tolerances.',9,INK,True)
 txt(31,560,f'BASELINE SCAD SHA-256  {HASH}',8,TEAL,False)
 txt(31,576,'Small internal cuts may overlap in projection. See the separate sections, mounting schedule, and source model.',8,INK,False)
 svg.append('</svg>')
 svgname=f'three-view-{id}.svg';(OUT/svgname).write_text('\n'.join(svg))
 pdf.showPage()
 return {'id':id,'title':title,'page':page,'description':desc,'svg':svgname,'drawingDetail':'visible-hidden' if edges else 'profile-only'}

def main():
 global OUT
 import argparse
 cli=argparse.ArgumentParser()
 cli.add_argument('--output',type=Path,default=OUT)
 args=cli.parse_args()
 OUT=args.output
 OUT.mkdir(exist_ok=True,parents=True)
 assert len({r[0] for r in S})==len(S)
 pdfname='probe-three-view-sheets.pdf'
 with tempfile.TemporaryDirectory() as tmp, ThreadPoolExecutor(max_workers=4) as pool:
  tmp=Path(tmp)
  pdf=canvas.Canvas(str(OUT/pdfname),pagesize=(W,H),invariant=True)
  pdf.setTitle('FREYA probe hardware: three-view drawing set')
  pdf.setAuthor('FREYA Engineering Lab')
  rows=[]
  for page,(row,(views,edges,scope,err)) in enumerate(zip(S,pool.map(lambda r:detailed(r,tmp,export=OUT/'parts'),S)),1):
   record=render(row,views,page,pdf,detail=(edges,scope))
   record['source']='parts/'+row[0]+'.scad'
   if edges:
    record['mesh']='parts/'+row[0]+'.stl'
   rows.append(record)
   print(f'{page:02d} {row[0]}: {scope or err}',flush=True)
  pdf.save()
 (OUT/'subassemblies.json').write_text(json.dumps({'sourceSha256':HASH,'pdf':pdfname,'drawings':rows},indent=2,ensure_ascii=False)+'\n')

if __name__=='__main__':main()
