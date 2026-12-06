"""Render the public, silent Architecture 1 illustration from the simulator's story."""
from pathlib import Path
import json, math, subprocess,sys
from PIL import Image, ImageDraw, ImageFont
R=Path(__file__).resolve().parent
OUT=Path(sys.argv[1])
W,H,FPS=960,540,20
STORY=json.loads((R/'story.json').read_text())
INK='#edf7f9'; MUTE='#9eb7c4'; BG='#0d2331'; PANEL='#142f3e'; EDGE='#315062'; TEAL='#73d5c3'; GOLD='#efbc71'; ROSE='#fa9d9a'; LILAC='#c6b7f2'
D=Path('/usr/share/fonts/truetype/dejavu')
def font(size,b=False):
    return ImageFont.truetype(str(D/('DejaVuSans-Bold.ttf' if b else 'DejaVuSans.ttf')),size)
fonts={(i,j):font(i,j) for i in (15,16,18,19,20,21,23,24,27,32,38) for j in (False,True)}
def text(dr,xy,s,size=18,color=INK,b=False,anchor=None):
    dr.text(xy,s,font=fonts[size,b],fill=color,anchor=anchor)
def wrap(dr,s,x,y,w,size=20,color=INK,spacing=6):
    line=''
    ff=fonts[size,False]
    for word in s.split():
        v=f'{line} {word}'.strip()
        if dr.textlength(v,font=ff)>w:
            text(dr,(x,y),line,size,color);y+=size+spacing;line=word
        else:line=v
    if line:text(dr,(x,y),line,size,color)
def line(dr,coords,color=EDGE,width=1):
    dr.line(coords,fill=color,width=width,joint='curve')
def card(dr,x,y,w,h):
    dr.rounded_rectangle((x,y,x+w,y+h),radius=11,fill=PANEL,outline=EDGE,width=2)
def cellmap(dr,idx=-1,stage=0,p=0):
    card(dr,38,160,493,272)
    text(dr,(57,173),'ONE CAROUSEL · PROBE 1 SHOWN',16,MUTE,True)
    cx,cy,rr=197,309,84
    dr.ellipse((cx-107,cy-107,cx+107,cy+107),outline=EDGE,width=2)
    labels=['Sterile','Blank']+[f'{j//2+1} '+('L' if j%2==0 else 'D') for j in range(8)]
    for i,role in enumerate(STORY['roles']):
        angle=2*math.pi*i/10-math.pi/2
        x=cx+rr*math.cos(angle);y=cy+rr*math.sin(angle)
        sel=i==idx
        cc=LILAC if i<2 else TEAL if i%2==0 else GOLD
        dr.ellipse((x-24,y-24,x+24,y+24),fill='#314950' if sel else '#132936',outline=cc if sel else EDGE,width=3 if sel else 1)
        text(dr,(x,y-9),f'C{i+1:02}',15,cc,True,anchor='mm')
        text(dr,(x,y+9),labels[i],15,INK,anchor='mm')
        if sel and i>0: line(dr,[(x-11,y+17),(x-11+22*p,y+17)],TEAL,2)
    line(dr,[(327,222),(327,391)],EDGE,2)
    text(dr,(347,241),'4 cc per vial',20,INK,True)
    text(dr,(347,272),'30 cells total',16,MUTE)
    text(dr,(347,320),'R05 BOTTOM DRIVE',15,TEAL,True)
    text(dr,(347,346),'Gear and pinion',15,MUTE)
    text(dr,(347,369),'Two coaxial bushings',15,MUTE)

def schematic(dr,idx,p,stage):
    card(dr,551,160,368,272)
    if stage==0:
        text(dr,(573,178),'THE PRECURSOR',16,TEAL,True)
        for i in range(3):
            x=604+i*103
            dr.rounded_rectangle((x-17,231,x+17,319),5,fill='#254757',outline=TEAL,width=2)
            dr.polygon([(x-17,319),(x+17,319),(x,344)],fill='#486575')
            text(dr,(x,363),f'Probe {i+1}',16,INK,anchor='mt')
        text(dr,(575,397),'Independent measurements on each probe.',15,MUTE)
        return
    if stage==1 and idx==0:
        text(dr,(573,179),'C01 · STERILE CONTROL',16,LILAC,True)
        wrap(dr,'Handled independently. The shared auger does not fill this control.',574,239,313,21)
        text(dr,(574,386),'The isolation method is not yet verified.',15,MUTE)
        return
    y=249
    text(dr,(573,178),['','NATIVE SAMPLE PATH','SIDE TRANSDUCER','SEALING TOP + MEMS'][stage],16,TEAL,True)
    dr.rounded_rectangle((735,y+50,805,y+118),10,fill='#1f4557',outline=GOLD,width=3)
    wave=p if stage==1 else (1-p if stage==3 else 1)
    ly=y+48-int(wave*27)
    dr.rounded_rectangle((726,ly,814,ly+8),4,fill=INK)
    dr.ellipse((765,ly-9,776,ly+1),fill=LILAC)
    dr.rounded_rectangle((809,y+76,823,y+94),3,fill=TEAL)
    if stage==1:
        for j in range(14):
            f=(p+j*.085)%1
            x=620+144*f
            yy=y+29+55*max(0,(f-.73)/.27)
            dr.ellipse((x,yy,x+4,yy+4),fill=GOLD)
        # Side cutaway of a helical auger feeding an elevated transfer point.
        line(dr,[(604,259),(604,366)],MUTE,3)
        helix=[(604+10*math.sin(u*.19-p*math.tau),260+u) for u in range(106)]
        line(dr,helix,TEAL,3)
        for j in range(4):
            u=(p+j*.25)%1
            xx=604+5*math.sin(u*18)
            yy=361-94*u
            dr.ellipse((xx-2,yy-2,xx+2,yy+2),fill=GOLD)
        text(dr,(576,221),'Centerline auger',16,MUTE)
    if stage==2:
        for j in range(3):
            r=9+j*6+6*p
            dr.arc((816-r,y+85-r,816+r,y+85+r),-55,55,fill=TEAL,width=2)
        wrap(dr,'Mass check and mixing are represented schematically.',573,217,298,16,MUTE)
    if stage==3:
        wrap(dr,'Separate lift/close drive. One pressure sensor is mounted on each sealing top.',573,216,308,16,MUTE)
    text(dr,(573,394),'Mechanism illustration, not a motion test.',15,MUTE)
def chart(dr,p,stage):
    card(dr,38,160,881,272)
    text(dr,(60,179),'SYNTHETIC PRESSURE CHANGE FROM SEAL',16,TEAL,True)
    if stage==4:
        x0,y0=101,385
        line(dr,[(101,218),(101,y0),(878,y0)],MUTE,2)
        text(dr,(61,217),'ΔP',16,MUTE)
        text(dr,(686,397),'Normalized time →',16,MUTE)
        for n,(cc,slope) in enumerate([(LILAC,.13),('#91aab8',.26),(TEAL,.75),(GOLD,.43)]):
            pts=[]
            for j in range(max(2,int(70*p))):
                t=j/69
                v=.18*t+.33*t*t+slope*t
                pts.append((x0+730*t,y0-108*v))
            line(dr,pts,cc,3)
        for j,(s,cc) in enumerate(zip(('Sterile','Blank','Pair 1 L','Pair 1 D'),(LILAC,'#91aab8',TEAL,GOLD))):
            text(dr,(133+150*j,233),s,16,cc,True)
    else:
        for i in range(4):
            x=62+i*207
            dr.rounded_rectangle((x,222,x+182,324),9,fill='#203b4a',outline=EDGE,width=2)
            text(dr,(x+15,240),f'Pair {i+1}',21,INK,True)
            text(dr,(x+15,279),'L vs D',23,TEAL,True)
        wrap(dr,'Check both controls and alternative explanations. No life verdict.',63,354,802,23,MUTE)
def image(t):
    im=Image.new('RGB',(W,H),BG); d=ImageDraw.Draw(im)
    ch=next((i for i,c in reversed(list(enumerate(STORY['chapters']))) if t>=c['start']),0)
    c=STORY['chapters'][ch]; s=STORY['steps'][ch]; elapsed=t-c['start'];q=min(1,elapsed/c['duration'])
    title=s['title']
    text(d,(38,27),'FREYA / 2029 PRECURSOR / VERSION A',16,TEAL,True)
    text(d,(918,29),f'{ch+1:02} / 06',16,MUTE,anchor='ra')
    text(d,(38,70),title,38,INK,True)
    text(d,(38,121),'TEN-CELL CHIRAL MANOMETRY  /  CONCEPT WALKTHROUGH',16,MUTE)
    idx=min(9,int(elapsed/1.5)) if ch==1 else -1
    if ch<4:
        cellmap(d,idx,ch,elapsed/1.5%1)
        schematic(d,idx,elapsed/1.5%1 if ch==1 else q,ch)
    else:chart(d,q,ch)
    wrap(d,s['caption'],39,449,879,20,INK)
    d.rounded_rectangle((38,510,919,516),3,fill='#294452')
    d.rounded_rectangle((38,510,38+881*t/40,516),3,fill=TEAL)
    return im
OUT.mkdir(parents=True,exist_ok=True)
image(.5).save(OUT/'A1-science-poster.webp',quality=88)
cmd=['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-an','-c:v','libx264','-preset','fast','-crf','24','-profile:v','main','-pix_fmt','yuv420p','-movflags','+faststart',str(OUT/'A1-precursor-science.mp4')]
p=subprocess.Popen(cmd,stdin=subprocess.PIPE)
for i in range(40*FPS):p.stdin.write(image(i/FPS).tobytes())
p.stdin.close()
if p.wait():raise SystemExit('Video encoding failed')
