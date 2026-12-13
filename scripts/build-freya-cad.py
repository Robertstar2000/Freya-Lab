#!/usr/bin/env python3
"""Publish matching native OpenSCAD baseline, STL meshes and geometry-derived orthographic sheets.

Dependencies: OpenSCAD CLI, NumPy, Pillow and ReportLab.
1. node --import tsx scripts/freya-cad-sources.ts /tmp/freya-baseline-cad
2. python scripts/build-freya-cad.py /tmp/freya-baseline-cad
Use --existing to package validated .stl/.svg and associated .log files from a prior build
of the same sources. Native SVG-only scenes have no 3D mesh.
"""
from argparse import ArgumentParser
from concurrent.futures import ProcessPoolExecutor
from functools import partial
from hashlib import sha256
from io import BytesIO
from pathlib import Path
import json, re, shutil, struct, subprocess
import numpy as np
from PIL import Image
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import landscape, A4

TARGETS={
    'probe': '14-vial probe assembly cutaway',
    'probe_mech': '14-vial probe internal mechanisms',
    'probe_shoulder': 'Shoulder section, 12 integral ribs (inspection)',
    'probe_shell_a': 'Clamshell half A with six integral ribs',
    'probe_shell_b': 'Clamshell half B with six integral ribs',
    'probe_power': 'Upper power bay and separate probe boards',
    'probe_battery': 'Two-cell primary battery cassette',
    'probe_battery_cradle': 'Two-cell cassette cradle and mounting holes',
    'probe_plan': '15-slot carousel bore plan (14 vials, 1 empty bay)',
    'carrier_release': 'Carrier and release detail',
    'mortar_cutaway': 'Parachute mortar cutaway',
    'reentry2d': 'Orbital reentry schematic',
    'reentry_rcs': 'Reentry module ten-nozzle detail',
    'reentry_module': 'Detached reentry module assembly',
    'capsule': 'Full capsule assembly',
}
FRONT=(np.array([-1,0,0]),np.array([0,0,1]),np.array([0,1,0]))
RIGHT=(np.array([0,1,0]),np.array([0,0,1]),np.array([1,0,0]))
TOP=(np.array([1,0,0]),np.array([0,1,0]),np.array([0,0,1]))
ax=np.array([-1.,1,0]); ax/=np.linalg.norm(ax)
look=np.array([1.,1,1]);look/=np.linalg.norm(look)
ISOMETRIC=(ax,np.cross(look,ax),look)
STL_DTYPE=np.dtype([('normal','<f4',(3,)),('vertex','<f4',(3,3)),('attribute','<u2')])

def digest(path):
    return sha256(path.read_bytes()).hexdigest()

def load_mesh(path):
    raw=path.read_bytes()
    n=struct.unpack_from('<I',raw,80)[0]
    if not n or len(raw)!=84+n*50:
        raise ValueError('expected a nonempty binary STL')
    tri=np.frombuffer(raw,dtype=STL_DTYPE,offset=84,count=n)['vertex'].astype(float)
    if not np.isfinite(tri).all():
        raise ValueError('non-finite mesh coordinates')
    return tri

def prepare_mesh(tri):
    uv,faces=np.unique(tri.reshape(-1,3),axis=0,return_inverse=True)
    normals=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])
    norm=np.linalg.norm(normals,axis=1);norm[norm<1e-12]=1
    normals/=norm[:,None]
    faces=faces.reshape(-1,3)
    edges=np.concatenate([faces[:,[0,1]],faces[:,[1,2]],faces[:,[2,0]]])
    edges.sort(axis=1)
    face_ids=np.tile(np.arange(len(faces)),3)
    order=np.lexsort((edges[:,1],edges[:,0]))
    sedges=edges[order]
    cuts=np.r_[0,np.flatnonzero(np.any(sedges[1:]!=sedges[:-1],axis=1))+1,len(sedges)]
    visible_edges=[]
    for i,j in zip(cuts[:-1],cuts[1:]):
        if j-i!=2 or np.dot(normals[face_ids[order[i]]],normals[face_ids[order[i+1]]])<.965:
            visible_edges.append(sedges[i])
    counts=np.diff(cuts)
    return uv,faces,normals,np.array(visible_edges),bool(np.all(counts==2))

def raster_view(mesh,axes,common,show_lines,shape=(1024,730),frame=None):
    verts,faces,normals,edges,_=mesh
    u,v,w=axes
    width,height=shape
    uv=verts@np.stack([u,-v,w],axis=1)
    bounds=uv.min(axis=0),uv.max(axis=0)
    scale=min((width-76)/common,(height-65)/common)
    center=(bounds[0][:2]+bounds[1][:2])/2
    if frame:
        center, scale = frame
    uv[:,:2]=(uv[:,:2]-center)*scale + np.array([width/2,height/2])
    zbuffer=np.full((height,width),-np.inf,dtype=np.float32)
    img=np.empty((height,width,3),dtype=np.uint8);img[:]=[245,249,251]
    # Geometric z-buffer: every source facet projects, with hidden surfaces occluded.
    shades=135+np.clip(normals@(w*.58+v*.34-u*.18),0,1)*77
    palette=np.stack([shades*.77,shades*.89,shades*.99],axis=1).astype(np.uint8)
    for i,indices in enumerate(faces):
        a,b,c=uv[indices]
        den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
        if abs(den)<1e-8: continue
        lo=np.ceil(np.minimum(np.minimum(a[:2],b[:2]),c[:2])).astype(int)
        hi=np.floor(np.maximum(np.maximum(a[:2],b[:2]),c[:2])).astype(int)
        x0,y0=np.maximum(lo,0);x1,y1=np.minimum(hi,[width-1,height-1])
        if x1<x0 or y1<y0:continue
        X=np.arange(x0,x1+1)[None,:]-c[0];Y=np.arange(y0,y1+1)[:,None]-c[1]
        A=((b[1]-c[1])*X+(c[0]-b[0])*Y)/den
        B=((c[1]-a[1])*X+(a[0]-c[0])*Y)/den
        C=1-A-B
        z=A*a[2]+B*b[2]+C*c[2]
        zp=zbuffer[y0:y1+1,x0:x1+1]
        mask=(A>=-1e-6)&(B>=-1e-6)&(C>=-1e-6)&(z>zp)
        zp[mask]=z[mask];img[y0:y1+1,x0:x1+1][mask]=palette[i]
    if show_lines:
        for edge in edges:
            a,b=uv[edge]; length=np.max(np.abs(b[:2]-a[:2]))
            dots=a+np.linspace(0,1,max(2,int(length*1.4)))[:,None]*(b-a)
            xx=np.clip(np.rint(dots[:,0]).astype(int),0,width-1);yy=np.clip(np.rint(dots[:,1]).astype(int),0,height-1)
            show=dots[:,2]>=zbuffer[yy,xx]-(1.4/scale)
            img[yy[show],xx[show]]=[30,66,87]
    return Image.fromarray(img)

def put_image(pdf,image,x,y,w,h):
    buff=BytesIO();image.save(buff,format='PNG');buff.seek(0)
    pdf.drawImage(ImageReader(buff),x,y,width=w,height=h)

def probe_sheet(pdf,destination,key,title,source_sha,mesh_sha,mesh,tri,engine,inspection):
    W,H=landscape(A4)
    dark=HexColor('#10283b'); text=HexColor('#234057'); teal=HexColor('#137e82'); bg=HexColor('#f5f9fb')
    light=HexColor('#dbe8ee')
    def txt(x,y,value,size=10,weight=False,color=text):
        pdf.setFillColor(color);pdf.setFont('Helvetica-Bold' if weight else 'Helvetica',size)
        pdf.drawString(x,y,value)
    def top(page,heading):
        pdf.setFillColor(dark);pdf.rect(0,H-82,W,82,fill=1,stroke=0)
        txt(29,H-24,f'FREYA  /  PROBE ENGINEERING  /  CONFIGURATION {key}  /  SHEET {page} OF 4',10,True,HexColor('#8fd7dc'))
        txt(29,H-56,heading,23,True,HexColor('#ffffff'))
    def footer(page):
        pdf.setStrokeColor(light);pdf.line(28,69,W-28,69)
        txt(28,54,'Units: mm unless noted. Nominal design datums. Concept review only; not for fabrication or flight.',8.8,True)
        txt(28,39,'SCAD SHA-256:  '+source_sha,7)
        txt(28,26,'STL SHA-256:    '+mesh_sha,7)
        txt(685,39,engine,7)
        txt(685,26,f'{len(tri):,} triangles',7)
        pdf.showPage()
    def leaders(rows, center_x, z0, scale):
        for index,(z,dx,name,line) in enumerate(rows,1):
            y=z0+z*scale; target_x=center_x+dx*scale
            peg_y=478-(index-1)*46
            pdf.setStrokeColor(HexColor('#7b9cab'));pdf.setLineWidth(.7)
            p=pdf.beginPath();p.moveTo(target_x,y);p.lineTo(293,y);p.lineTo(325,peg_y+3);p.lineTo(348,peg_y+3);pdf.drawPath(p)
            pdf.setFillColor(teal);pdf.circle(target_x,y,2.5,fill=1,stroke=0)
            pdf.circle(362,peg_y+3,8,fill=1,stroke=0)
            txt(359.2,peg_y, str(index),8,True,HexColor('#ffffff'))
            txt(378,peg_y+5,name,11,True,dark);txt(378,peg_y-9,line,8.3)
    top(1,title)
    txt(29,490,'SECTION / LOOKING INTO OPEN SERVICE SIDE',9,True,teal)
    # Exact front projection: explicit millimeter-to-pixel transform.
    x,y,w,h=29,83,276,390; world_mid=149; disp=1.235; mid=x+w/2; z0=y+h/2-world_mid*disp
    px=3; front=raster_view(mesh,FRONT,298,True,(int(w*px),int(h*px)),(np.array([0,-world_mid]),disp*px))
    put_image(pdf,front,x,y,w,h)
    pdf.setStrokeColor(HexColor('#6d8d9b'));pdf.setLineWidth(.65)
    pdf.line(50,z0,50,z0+298*disp)
    for z in [0,298]:
        yy=z0+z*disp;pdf.line(44,yy,57,yy)
    pdf.saveState();pdf.translate(44,z0+104);pdf.rotate(90);txt(0,0,'298 NOMINAL OVERALL',8.5,True);pdf.restoreState()
    leaders([
        (290,28,'Recessed top-hat stowage','Folded canopy, shroud packs and piano wire in a perimeter groove.'),
        (260,-17,'Two-cell power bay and avionics','Horizontal cells below crown; separate controller, computer and radio packages.'),
        (220,42,'External shoulders and internal load bridge','12 curved triangular gussets, printed into the two clamshell halves; 30° pitch.'),
        (215,15,'14 independent liftable lids','Separate seal lands, pressure ports, PCBs and lid MEMS.'),
        (206,-17,'Integrated fixed scraper and rim wiper','A 45° chute, ERM and trailing wiper share the lid relief.'),
        (158,-15,'14-vial rotor and cut-open sleeve','Two wall faces with 1.00 clear gap; center auger shown.'),
        (110,14,'Bottom piezos and retention hardware','One dry-side pad per vial; carrier clips and smooth drive flange.'),
        (87,-13,'Lower drive and bearing stack','Annular mini stepper, independent bearings and direct coupling.'),
        (28,-16,'Nose collar, intake and three fins','Piloted seat and four axial fastener bores; external envelope retained.'),
    ],mid,z0,disp)
    footer(1)
    top(2,'Orthographic views and interface details')
    # Overall views at the same scale.
    for i,(name,basis) in enumerate([('FRONT / +Y',FRONT),('RIGHT / +X',RIGHT),('ISOMETRIC',ISOMETRIC)]):
        x=29+i*132;y=209;w=123;h=246
        txt(x,470,name,9,True,teal)
        projected=mesh[0]@np.stack([basis[0],-basis[1]],axis=1)
        center=(projected.min(axis=0)+projected.max(axis=0))/2
        put_image(pdf,raster_view(mesh,basis,298,True,(369,738),(center,2.10)),x,y,w,h)
    txt(450,470,'ENLARGED DETAILS / DIFFERENT SCALE',9,True,teal)
    for i,(name,basis,world,mag) in enumerate([
       ('A  Lids · bridge · sample feed',FRONT,[0,-217],5.6),
       ('B  Bottom pads · direct-drive flange',FRONT,[0,-96],5.6),
    ]):
        x=450;y=338-i*134;w=360;h=107
        txt(x,y+112,name,9.5,True,dark)
        put_image(pdf,raster_view(mesh,basis,298,True,(1080,321),(np.array(world),mag*3)),x,y,w,h)
    txt(29,186,'NOMINAL DIMENSIONS',9,True,teal)
    txt(29,167,'BODY Ø65   /   TOP HAT Ø100   /   SHELL WALL 10',9,True)
    txt(29,150,'ROTOR Ø44   /   BORE Ø45   /   15 STATIONS AT 24° (14 VIALS)',8.7)
    txt(29,133,'VIAL DEPTH 98   /   4.00 mL WORKING   /   HEADSPACE ≥0.40 mL',8.7)
    txt(29,116,'CENTER AUGER Ø10   /   FIXED SLEEVE Ø18 / Ø12',8.7)
    txt(29,99,'DRIVE ENVELOPE z=68–90   /   VIAL RIM z=202',8.7)
    txt(450,180,'The views are derived from the accompanying STL.',9,True,dark)
    txt(450,162,'Use probe_plan.svg for the native 15-slot bore section.',8.8)
    txt(450,146,'Use OpenSCAD “assembled” for the complete fixed sleeve;',8.8)
    txt(450,130,'“open_lid” and “vial_detail” isolate the service features.',8.8)
    txt(450,114,'Sensor routing, actuator fit, load and clearance remain unverified.',8.5)
    footer(2)
    top(3,'Carousel service views and station plan')
    open_lid,vial,plan=inspection
    native=plan.read_text()
    subpaths=re.findall(r'^M (.*?)\bz',native,re.M|re.S)
    if len(subpaths)!=28:
        raise ValueError('Inspection plan must contain 14 outer and 14 inner contours')
    # Plot the exact OpenSCAD SVG paths as vectors. Text and datum markers are drawing overlays.
    cx,cy,k=173,340,5.95
    pdf.setFillColor(bg);pdf.rect(29,198,283,281,fill=1,stroke=0)
    geometry=pdf.beginPath()
    for contour in subpaths:
        for index,(sx,sy) in enumerate(re.findall(r'(-?[\d.]+),(-?[\d.]+)',contour)):
            f=geometry.moveTo if index==0 else geometry.lineTo
            f(cx+k*float(sx),cy-k*float(sy))
        geometry.close()
    pdf.setFillColor(HexColor('#94aebb'));pdf.setStrokeColor(HexColor('#214a5c'));pdf.setLineWidth(.55)
    pdf.drawPath(geometry,fill=1,stroke=1)
    for i in range(14):
        theta=2*np.pi*(i+1)/15
        pdf.setFillColor(text);pdf.setFont('Helvetica-Bold',8)
        pdf.drawCentredString(cx+15*k*np.cos(theta),cy+15*k*np.sin(theta)-3,str(i+1))
    txt(cx+15*k-6,cy-3,'00',8,True,teal)
    txt(29,488,'MID-VIAL PLAN / NATIVE OPENSCAD SECTION',9,True,teal)
    txt(29,183,'14 native bores; label 00 is the empty parking sector.',9,True)
    txt(29,166,'1.00 mm gap is normal to each adjacent wall pair.',8.7)
    txt(29,149,'No colored surfaces or hand-drawn geometry were',8.7)
    txt(29,134,'substituted for the native vector profiles.',8.7)
    arm=np.array([-.86,.51,0.]);arm/=np.linalg.norm(arm)
    eye=np.array([.51,.86,.58]);eye/=np.linalg.norm(eye)
    angle=(arm,np.cross(eye,arm),eye)
    for title3,model,xa,w3 in [('LID RAISED 12 / ISOLATED CAROUSEL',open_lid,328,251),('SINGLE VIAL / LID SEPARATED',vial,592,219)]:
        txt(xa,488,title3,9,True,teal)
        specimen=prepare_mesh(model)
        coordinates=specimen[0]@np.stack([angle[0],-angle[1]],axis=1)
        center=(coordinates.min(axis=0)+coordinates.max(axis=0))/2
        a3=min((w3-24)/max(np.ptp(coordinates[:,0]),1),(281-23)/max(np.ptp(coordinates[:,1]),1))
        put_image(pdf,raster_view(specimen,angle,120,True,(int(w3*3),843),(center,a3*3)),xa,198,w3,281)
    txt(328,183,'OpenSCAD view: open_lid',9,True)
    txt(328,166,'The renderer suppresses the housing and upper',8.7)
    txt(328,149,'bridge so the seal pods and scraper can be inspected.',8.7)
    txt(592,183,'OpenSCAD view: vial_detail',9,True)
    txt(592,166,'Dry-side piezo below the floor; independent',8.7)
    txt(592,149,'pressure-sensor pod above the seal land.',8.7)
    txt(29,102,'Inspection views compile the same SCAD with a different view selection. They are not separate fabricated hardware configurations.',8.7)
    footer(3)
    top(4,'Fastener locations and mounting interfaces')
    txt(29,484,'HOLE AND INTERFACE SCHEDULE / NOMINAL, NOT THREAD OR TORQUE SPECIFICATIONS',9,True,teal)
    pdf.setFillColor(HexColor('#e8f2f5'));pdf.rect(29,449,W-58,23,fill=1,stroke=0)
    txt(41,456,'INTERFACE',8.8,True);txt(253,456,'LOCATION AND BORE',8.8,True);txt(598,456,'PRIMARY FUNCTION',8.8,True)
    schedule=[
        ('Nose collar / pilot seat','4 × Ø3.20 through seat; Ø5.10 counterbore','Takes axial load on shoulder,'),
        ('z = 42.25 to 45.90','Ø55.0 bolt circle, clocked 45°; Ø2.55 nose pilots','not on screw shanks alone.'),
        ('Upper load-bridge saddle','3 × Ø2.70; Ø4.50 counterbores; radius 36.25','Registers shoulder bridge;'),
        ('z ≈ 223 to 228','Boss angles 72°, 194°, 280° from the +X axis','retains against separation.'),
        ('Carousel annular stepper','3 × Ø2.20 on Ø34.50 at 20° + 120° increments','Locates the stator mount;'),
        ('Fixed flange z = 76','Driven flange holes on Ø33.80 bolt circle','rotor supported by bearings.'),
        ('Direct auger mini stepper','4 × Ø2.20 on Ø23.50, 45° + 90° increments','Coaxial direct-coupler mount;'),
        ('Flange z = 230','Ø9.00 central opening; Ø19 motor envelope','sleeve remains the load member.'),
        ('Mini stepper / lid lead screw','2 × Ø2.20 at 13.50 pitch; Ø5.00 center passage','Raises guide-supported lid'),
        ('Mount center X=-27 Y=-9 z=232','Lead screw direct from motor; no gear stage','through a separate follower.'),
        ('Avionics PCB and removable tray','4 × Ø2.20 on 46 × 23 rectangle through PCB/tray','Standoffs and access for'),
        ('X = ±23; z = 239 and 262','Bores parallel to Y; PCB front datum Y = -22','removal and harness restraint.'),
    ]
    for i,(a,b,c) in enumerate(schedule):
        yy=431-20*i
        if (i//2)%2==0:
            pdf.setFillColor(bg);pdf.rect(29,yy-5,W-58,18,fill=1,stroke=0)
        txt(41,yy,a,8.9,i%2==0);txt(253,yy,b,8.75);txt(598,yy,c,8.65)
    txt(29,178,'WHY THESE DRIVES ARE GEARLESS',9,True,teal)
    txt(29,160,'Carousel: annular stepper indexes a bearing-supported rotor. Auger: same stepper rotates and advances the shaft.',9)
    txt(29,143,'Auger feed: 8 turns/mm, 40 mm below head, 0.125 mm/rev, 320 turns. Lid: direct lead screw with parallel guides.',9)
    txt(29,126,'No motor is selected. Check auger coupling engagement over the full stroke, transfer at the scraper, end stops and cold torque.',8.8)
    txt(29,109,'Verify tool access and assembly order, then test fastener pull-out, composite bearing and off-axis loading.',8.8)
    footer(4)
    # Fill the browser card with the model, rather than unused landscape margins.
    basis=(np.array([-1.,.36,0.])/np.linalg.norm([-1.,.36,0.]),None,None)
    u=basis[0]; wv=np.array([.36,1.,.44]);wv/=np.linalg.norm(wv)
    angled=(u,np.cross(wv,u),wv)
    raster_view(mesh,angled,298,True,(460,780)).save(destination.with_suffix('.png'),optimize=True)
    return list(map(float,np.ptp(mesh[0],axis=0))),mesh[-1]

def make_pdf(destination,key,title,source_sha,mesh_sha,tri,engine,inspection=None):
    mesh=prepare_mesh(tri)
    common=max(float(np.ptp(mesh[0]@basis[i])) for basis in (FRONT,RIGHT,TOP,ISOMETRIC) for i in [0,1])
    views=[('FRONT','view from +Y',FRONT),('RIGHT','view from +X',RIGHT),
           ('TOP','view from +Z',TOP),('ISOMETRIC','illustrative 3-axis view',ISOMETRIC)]
    dims=np.ptp(mesh[0],axis=0)
    pdf=canvas.Canvas(str(destination),pagesize=landscape(A4),invariant=True)
    W,H=landscape(A4)
    pdf.setTitle(f'FREYA {key} — {title} / OpenSCAD-derived drawing')
    if title in (TARGETS['probe'],TARGETS['probe_mech']):
        result=probe_sheet(pdf,destination,key,title,source_sha,mesh_sha,mesh,tri,engine,inspection)
        pdf.save()
        return result
    pdf.setFillColor(HexColor('#10263a'));pdf.rect(0,H-83,W,83,fill=1,stroke=0)
    pdf.setFillColor(HexColor('#83e0e4'));pdf.setFont('Helvetica-Bold',10)
    pdf.drawString(28,H-25,f'FREYA   /   CONFIGURATION {key}   /   BASELINE CONCEPT CAD')
    pdf.setFillColor(HexColor('#ffffff'));pdf.setFont('Helvetica-Bold',22)
    pdf.drawString(28,H-57,title)
    for i,(name,direction,basis) in enumerate(views):
        x=26+(i%2)*(W-43)/2;y=H-112-(i//2)*196
        image=raster_view(mesh,basis,common,True,(920,640))
        buff=BytesIO();image.save(buff,format='PNG');buff.seek(0)
        pdf.setFillColor(HexColor('#123549'));pdf.setFont('Helvetica-Bold',10);pdf.drawString(x,y,name)
        pdf.setFont('Helvetica',9);pdf.drawString(x+82,y,direction)
        # The same common projection scale is retained in each frame.
        pdf.drawImage(ImageReader(buff),x,y-178,width=256,height=178)
    pdf.setFillColor(HexColor('#123549'));pdf.setFont('Helvetica-Bold',9)
    if title in (TARGETS['probe_power'],TARGETS['probe_battery'],TARGETS['probe_battery_cradle']):
        pdf.drawString(28,94,'PER-PROBE CASSETTE DESIGN BOX: 60 X × 57 Y × 33 Z mm, z=244–277. Cell axes parallel to Y.')
        pdf.setFont('Helvetica',8.2)
        pdf.drawString(28,80,'Two Ø26 × 50.4 mm reference envelopes. 152–176 g with margin versus 264 g storage allocation. No heater or supercap fitted.')
        pdf.setFont('Helvetica-Bold',9)
    if title==TARGETS['probe_shoulder']:
        pdf.drawString(28,94,'12 exterior webs at 30° centres; 15° clocking keeps ribs away from the two clamshell seams.')
        pdf.setFont('Helvetica',8.2)
        pdf.drawString(28,80,'Inspection slice only: print the two clamshell halves, each with six integral 4 mm webs. Strength and release fit remain unverified.')
        pdf.setFont('Helvetica-Bold',9)
    if title in (TARGETS['probe_shell_a'],TARGETS['probe_shell_b']):
        pdf.drawString(28,94,'One native solid shell half with six integrated ribs. No separate gussets or fasteners.')
        pdf.setFont('Helvetica',8.2)
        pdf.drawString(28,80,'Opposite half mirrors the radial layout. Concept only; print layup, joint strength and impact survival are unverified.')
        pdf.setFont('Helvetica-Bold',9)
    pdf.drawString(28,65,'Source-identical visible projection; occluded features remain in the linked SCAD and STL. Concept only; not release for fabrication.')
    pdf.setFont('Helvetica',8)
    pdf.drawString(28,50,f'{engine}   |   X × Y × Z extent: '+' × '.join(f'{d:.2f}' for d in dims)+f' mm   |   {len(tri):,} triangles   |   '+('Closed 2-manifold edge count' if mesh[-1] else 'Non-manifold edges: inspect before manufacturing'))
    pdf.setFont('Courier',7);pdf.drawString(28,36,'SCAD SHA-256: '+source_sha);pdf.drawString(28,24,' STL SHA-256: '+mesh_sha)
    pdf.showPage();pdf.save()
    raster_view(mesh,ISOMETRIC,common,True,(900,650)).save(destination.with_suffix('.png'),optimize=True)
    return list(map(float,dims)),mesh[-1]

def build_one(src,out,engine,existing, item):
    cfg,target=item
    src_dir=src/cfg
    origin=src_dir/(target+'.scad');target_dir=out/cfg
    target_dir.mkdir(exist_ok=True,parents=True)
    source=target_dir/(target+'.scad');shutil.copyfile(origin,source)
    source_sha=digest(source)
    info={'id':target,'title':TARGETS[target],'source':source.name,'sourceSha256':source_sha}
    ext='svg' if target in ('reentry2d','probe_plan') else 'stl'
    output=target_dir/f'{target}.{ext}'
    ready=src_dir/f'{target}.{ext}'
    compiler_log=src_dir/f'{target}.log'
    log=''
    try:
        if existing:
            if not ready.exists():
                failure=compiler_log.read_text(errors='replace') if compiler_log.exists() else 'No verified compiled output was produced.'
                reason=next((s for s in failure.splitlines() if s.startswith(('ERROR','WARNING'))), 'Baseline compile did not complete.')
                raise ValueError(reason)
            if compiler_log.exists(): log=compiler_log.read_text(errors='replace')
            shutil.copyfile(ready,output)
        else:
            args=['openscad','--hardwarnings']
            if ext=='stl': args += ['--export-format','binstl']
            r=subprocess.run(args+['-o',str(output),str(source)],capture_output=True,text=True,timeout=220)
            log=r.stdout+r.stderr
            if r.returncode:
                raise ValueError(next((l for l in r.stderr.splitlines() if l.startswith(('ERROR','WARNING'))),'Baseline compile did not complete.'))
        if ext=='svg':
            if '<path' not in output.read_text():raise ValueError('No projected paths produced.')
            info.update(vector=output.name,vectorSha256=digest(output))
        else:
            tri=load_mesh(output)
            model_sha=digest(output)
            pdf=target_dir/(target+'.pdf')
            inspection=None
            if target in ('probe','probe_mech'):
                inspection=(load_mesh(src_dir/'inspection_open_lid.stl'),
                            load_mesh(src_dir/'inspection_vial_detail.stl'),src_dir/'inspection_plan.svg')
            dims,manifold=make_pdf(pdf,cfg,TARGETS[target],source_sha,model_sha,tri,engine,inspection)
            export_warning=not manifold or 'not be a valid 2-manifold' in log
            info.update(mesh=output.name,meshSha256=model_sha,pdf=pdf.name,pdfSha256=digest(pdf),preview=pdf.with_suffix('.png').name,
                        triangles=len(tri),boundsMm=[round(d,3) for d in dims],closedEdgeTopology=not export_warning)
    except (OSError,subprocess.TimeoutExpired,ValueError) as error:
        output.unlink(missing_ok=True)
        info.update(unavailable=str(error)[:300])
    return cfg,info

def main():
    p=ArgumentParser();p.add_argument('sources',type=Path);p.add_argument('--output',type=Path,default=Path('public/assets/current-cad'))
    p.add_argument('--existing',action='store_true');p.add_argument('--workers',type=int,default=3)
    p.add_argument('--targets',nargs='+',choices=TARGETS,help='Rebuild selected targets and preserve existing records for others.')
    args=p.parse_args()
    out=args.output.resolve();src=args.sources.resolve()
    process=subprocess.run(['openscad','--version'],capture_output=True,text=True,check=True);engine=(process.stdout+process.stderr).strip()
    records={'engine':engine,'baseline':'Animation-master probe with dry routing and integral clamshell, carousel, scraper and crown mounts','designNotes':[
        {'title':'Seated sample collection shield',
         'reason':'A nonrotating sloped shield with a nominal Ø10.5 mm bore catches material shed above the chute. The relieved flange and chute handoff are nominal geometry only; soil transfer and flange strength remain unverified.'},
        {'title':'Twelve external shoulder gussets',
         'reason':'Six curved triangular webs are integral to each clamshell print, at 30° pitch and 15° off the seams; they connect the lower shell to the top hat within the nominal Ø100 mm exterior. This is a conceptual load path, not verified penetration survival.'},
        {'title':'Dedicated two-cell primary battery envelope',
         'reason':'60 × 33 × 57 mm estimated pack oriented 60 X × 57 Y × 33 Z. Two horizontal Ø26 × 50.4 mm reference cells and their cradle sit below the crown. Computer, controller and radio envelopes are separate. Heat or buffer is not fitted; pack, thermal and shock qualification remain open.'},
        {'title':'Recessed top-hat stowage',
         'reason':'Nominal Ø88 x 17 mm crown bay houses the folded chute, lateral shroud coils and one piano-wire antenna in an integral perimeter groove below the top datum. Physical pack, payout and RF testing are outstanding.'},
        {'title':'14-vial packaging, not a flight release',
         'reason':'Fourteen 98 mm cavities on fifteen 24° slots with 1 mm gaps and 4 cc working allocations. Empty slot 00 clears the fixed 45° scraper chute and trailing wiper. The fixed sleeve around the auger carries the conceptual axial load. Cold fit, shock survival, seals and mass closure remain open.'},
        {'title':'Gearless mini-stepper mounts and fastener bores',
         'reason':'The probe concept shows a direct annular carousel stepper, coaxial auger motor and offset lid lead screw, with drilled load rings and a clamshell-integral board standoffs and drive ledges. Part selection, shaft couplings, impact locks and joint loads are not qualified.'},
        {'title':'Ten attitude-control thrusters',
         'reason':'Six canted nozzles serve X/Y and off-axis control. Four tangential roll nozzles form two opposite-facing pairs at stations 180° apart; the clockwise and counterclockwise commands each pair opposite stations and opposing exhaust directions. Dimensions, clearances, valve allocation and control authority remain unverified.'}
    ],'configurations':{'A':[],'B':[]}}
    targets=args.targets or TARGETS
    if args.targets:
        previous=json.loads((out/'manifest.json').read_text())
        for c in ['A','B']:
            records['configurations'][c].extend(r for r in previous['configurations'][c] if r['id'] not in targets)
    if any(t in targets for t in ('probe','probe_mech')):
        seen={}
        for c in ('A','B'):
            d=src/c
            master=d/'probe.scad'
            for view, ext in [('open_lid','stl'),('vial_detail','stl'),('plan','svg')]:
                f=d/f'inspection_{view}.{ext}'
                sig=(digest(master),view)
                if sig in seen and seen[sig]!=f:
                    shutil.copyfile(seen[sig],f)
                else:
                    options=['--export-format','binstl'] if ext=='stl' else []
                    command=['openscad','--hardwarnings',*options,'-D',f'view="{view}"','-o',str(f),str(master)]
                    subprocess.run(command,check=True,capture_output=True,timeout=160)
                    seen[sig]=f
    with ProcessPoolExecutor(max_workers=args.workers) as pool:
        for cfg,info in pool.map(partial(build_one,src,out,engine,args.existing),[(c,t) for c in ['A','B'] for t in targets]):
            records['configurations'][cfg].append(info)
            print(cfg,info['id'],info.get('triangles','SVG' if 'vector' in info else info.get('unavailable')),flush=True)
    for c in ['A','B']:
        records['configurations'][c].sort(key=lambda item:list(TARGETS).index(item['id']))
    (out/'manifest.json').write_text(json.dumps(records,indent=2)+'\n')

if __name__=='__main__': main()
