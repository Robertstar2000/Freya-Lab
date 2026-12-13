import { augerLiftFrame } from '../physics/augerFeed';
import { DEMO_RELAY_WINDOWS, describeGroundScience, groundScienceCaption, augerCutawayMotion, groundScienceDissolve } from '../physics/groundSciencePlayback';
import { VIALS, VIAL_COUNT, CAROUSEL_SLOT_COUNT, WIPER_TRAIL_DEG, VIAL_STEP_DEG, VIAL_WORKING_CC, VIAL_WALL_GAP_MM, receivesMarsRegolith } from '../physics/masterPressureAssay';
import {AUGER_CUTAWAY_FRAMES, FEED_ROTOR_FRAMES, getProbeCutaway, selectProbeCutaway} from './probeCutawayAssets';
import { MASTER_PROBE } from '../physics/masterProbeGeometry';

// Prior frames are composited as a single opaque raster, so captions and dust
// particles do not individually bleed through each other. Export uses the same path.
let outgoingCanvas:HTMLCanvasElement|undefined;
export function overlayProbeFrame(ctx:CanvasRenderingContext2D, alpha:number,
    draw:(offscreen:CanvasRenderingContext2D)=>void) {
  if(alpha<=0||typeof document==='undefined')return;
  const frame=outgoingCanvas??=document.createElement('canvas');
  if(frame.width!==960||frame.height!==520){frame.width=960;frame.height=520;}
  const c=frame.getContext('2d');if(!c)return;
  c.clearRect(0,0,960,520);draw(c);
  ctx.save();ctx.globalAlpha=alpha;ctx.drawImage(frame,0,0);ctx.restore();
}
/** Share CAD-rendered animation and deterministic dissolves between live playback and MP4. */
export function drawGroundScienceScene(ctx:CanvasRenderingContext2D,progress:number,probeId:number){
  paintScienceFrame(ctx,progress,probeId);
  const blend=groundScienceDissolve(progress);
  if(blend)overlayProbeFrame(ctx,blend.outgoing,off=>paintScienceFrame(off,blend.previous,probeId));
}
function paintScienceFrame(ctx: CanvasRenderingContext2D, progress: number, probeId: number) {
  const f=describeGroundScience(progress), {cue,motion,vial,monitor}=f;
  const [title,desc]=groundScienceCaption(f);
  const ink='#ebf7ff', muted='#a0bbcf', teal='#65e8d4', gold='#f5b769', lineColor='#294760';
  ctx.save();ctx.textAlign='left';ctx.textBaseline='alphabetic';
  const text=(s:string,x:number,y:number,size=15,color=ink,bold=false)=>{
    ctx.fillStyle=color;ctx.font=`${bold?'700':'500'} ${size}px system-ui,sans-serif`;ctx.fillText(s,x,y);
  };
  const box=(x:number,y:number,w:number,h:number,fill:string,border?:string,r=0)=>{
    ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();if(border){ctx.strokeStyle=border;ctx.lineWidth=1.1;ctx.stroke();}
  };
  const line=(pts:number[][],c:string,w=2)=>{
    ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke();
  };
  const ellipse=(x:number,y:number,rx:number,ry:number,fill:string,border?:string)=>{
    ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();if(border){ctx.strokeStyle=border;ctx.lineWidth=1.3;ctx.stroke();}
  };
  const arrow=(x:number,y:number,a:number,b:number,c=teal)=>{
    line([[x,y],[a,b]],c,2.3);const t=Math.atan2(b-y,a-x);
    line([[a-12*Math.cos(t-.52),b-12*Math.sin(t-.52)],[a,b],[a-12*Math.cos(t+.52),b-12*Math.sin(t+.52)]],c,2.3);
  };
  const clampUnit=(t:number)=>Math.max(0,Math.min(1,t));
  const wrap=(s:string,x:number,y:number,max:number)=>{
    let str='';ctx.font='500 15px system-ui,sans-serif';
    for(const word of s.split(' ')){const next=str?str+' '+word:word;if(ctx.measureText(next).width>max&&str){text(str,x,y,15,muted);y+=22;str=word;}else str=next;}
    if(str)text(str,x,y,15,muted);
  };
  const gradient=ctx.createLinearGradient(0,0,960,520);gradient.addColorStop(0,'#14273a');gradient.addColorStop(1,'#081522');
  box(0,0,960,520,'#081522');ctx.fillStyle=gradient;ctx.fillRect(0,0,960,520);
  text('FREYA   /   SCIENCE FROM THE GROUND',32,35,15,teal,true);
  text(title,32,75,32,ink,true);text(`PROBE ${String(probeId).padStart(2,'0')}   /   ENGINEERING ILLUSTRATION`,625,36,12,muted,true);
  box(30,98,552,359,'#0a1927',lineColor,12);box(596,98,333,359,'#0d2030',lineColor,12);
  wrap(desc,616,130,287);
  const observing=cue==='relay'||cue==='pressure';
  if (!observing) {
    const cutKey=selectProbeCutaway(cue,motion);
    const render=getProbeCutaway(cutKey);
    if(render){
      const ax=31,ay=99,aw=550,ah=357;
      ctx.save();ctx.beginPath();ctx.roundRect(ax,ay,aw,ah,11);ctx.clip();
      ctx.drawImage(render.image,ax,ay,aw,ah);
      let anchors=render.points;
      // Interpolate adjacent lid plates, retaining the measured 12 mm stroke.
      if(cue==='lift'||cue==='close'){
        const step=(cue==='lift'?motion:1-motion)*4, lo=Math.floor(step), hi=Math.ceil(step);
        const plate0=getProbeCutaway(`lid-${lo}`),plate1=getProbeCutaway(`lid-${hi}`);
        if(plate0&&plate1&&lo!==hi){
          ctx.drawImage(plate0.image,ax,ay,aw,ah);ctx.globalAlpha=step-lo;
          ctx.drawImage(plate1.image,ax,ay,aw,ah);ctx.globalAlpha=1;
          anchors=Object.fromEntries(Object.entries(plate0.points).map(([name,[x,y]])=>{
            const [x1,y1]=plate1.points[name]??[x,y];
            return [name,[x+(x1-x)*(step-lo),y+(y1-y)*(step-lo)] as const];
          }));
        }
      }
      const dim=ctx.createLinearGradient(0,ay,0,ay+ah);
      dim.addColorStop(0,'rgba(6,18,28,.69)');dim.addColorStop(.25,'rgba(6,18,28,0)');
      dim.addColorStop(.76,'rgba(6,18,28,0)');dim.addColorStop(1,'rgba(6,18,28,.91)');
      ctx.fillStyle=dim;ctx.fillRect(ax,ay,aw,ah);
      const point=(key:string)=>{const [x,y]=anchors[key]??[.5,.5];return [ax+aw*x,ay+ah*y] as const};
      const mark=(key:string,name:string,lx:number,ly:number,c=teal)=>{
        if(!anchors[key])return;
        const [x,y]=point(key);
        line([[x,y],[lx-9,ly-5]],c,1.1);ellipse(x,y,3,3,c);
        ctx.font='700 12px system-ui,sans-serif';
        box(lx-6,ly-15,ctx.measureText(name).width+15,21,'rgba(6,19,31,.82)',undefined,5);
        text(name,lx,ly,12,ink,true);
      };
      const filmTitle:Record<string,string>={
        lift:'COMMON LID  /  12 MM LIFT',auger:'AUGER DESCENT  /  REGOLITH RISE',
        fill:'ACTIVE DOSE STATION  /  45° FEED',settle:'FIXED CHUTE  /  MOTOR OFF',
        weigh:'BOTTOM PIEZO  /  RESONANCE',index:'CAROUSEL  /  CLOCKWISE INDEX',
        brush:'EMPTY HOME BAY  /  FIXED RIM WIPER',close:'COMMON LID  /  CLOSE TO SEAL',
        medium:'SEALED WEDGE VIAL  /  MEDIUM RELEASE',mix:'BOTTOM PIEZO  /  SONIC MIXING',
      };
      text(filmTitle[cue]??'PROBE CUTAWAY',49,125,14,ink,true);
      text('CAD GEOMETRY  ·  ILLUSTRATIVE FINISH AND MOTION',48,438,11,'#cfe2ef',true);
      if(cutKey==='auger-section'){
        const t=augerCutawayMotion(motion,40), [cx,tip0]=point('nose'), [,tipMax]=point('maxTip'),
          [ox,oy]=point('augerOutlet'), [lx,ly]=point('augerLow');
        const tip=tip0+(tipMax-tip0)*t.depthFraction;
        const spin=augerLiftFrame(t.visibleTurn,AUGER_CUTAWAY_FRAMES.length);
        const layer=getProbeCutaway(AUGER_CUTAWAY_FRAMES[spin.current]);
        const next=getProbeCutaway(AUGER_CUTAWAY_FRAMES[spin.next]);
        // The front-facing portion of the fixed structure is cut away. Only the
        // shaft rotates; its lower end emerges progressively, up to 40 mm.
        const soil=ctx.createLinearGradient(0,tip0+1,0,ay+ah);
        soil.addColorStop(0,'#9b573a74');soil.addColorStop(1,'#482d2980');
        ctx.fillStyle=soil;ctx.fillRect(ax,tip0+1,aw,Math.max(0,ay+ah-tip0-1));
        line([[ax+15,tip0+1],[ax+aw-15,tip0+1]],'#d39b76a8',1);
        if(layer&&render.points.nose){
          ctx.save();ctx.beginPath();ctx.rect(ax,ay,aw,Math.max(0,tip-ay));ctx.clip();
          ctx.drawImage(layer.image,ax,ay,aw,ah);
          if(next){ctx.globalAlpha=spin.blend;ctx.drawImage(next.image,ax,ay,aw,ah);}
          ctx.restore();
          line([[cx-4,tip],[cx+4,tip]],'#eecea3',1.4);
          arrow(cx-28,tip0-8,cx-28,tip+3,gold);
          arrow(lx+25,ly,ox+25,oy,teal);
          for(let j=0;j<23;j++){
            const u=t.grainTravel*1.55-j*.037;
            if(u<0||u>1)continue;
            const halfBore=render.points.boreLeft
              ? Math.abs(point('boreRight')[0]-point('boreLeft')[0])*.43:5;
            const px=ox+Math.sin(u*62+j*.6)*halfBore,py=tip+(oy-tip)*u;
            ellipse(px,py,1.15+(j%3)*.38,1.15+(j%3)*.38,j%3===0?'#eeb578':'#c27c49');
          }
        }
        text(`↓ ${Math.round(t.depthMm)} / 40 mm AUGER FEED`,49,169,15,gold,true);
        text('↑ REGOLITH ON THE FLIGHTS',350,198,12,teal,true);
        mark('tubeWall','FIXED TUBE · FRONT CUT AWAY',357,295,gold);
        text('↻ CLOCKWISE FROM ABOVE',49,196,12,teal,true);
        text('TRAVEL AND GRAIN PATH ILLUSTRATED',49,406,10,'#d2e6ef',true);
        mark('augerOutlet','FIXED SCRAPER ABOVE',386,166);
      } else if(cutKey==='feed'){
        const spinning=cue==='fill'&&f.scraperVibrating;
        const spin=augerLiftFrame(motion*4,FEED_ROTOR_FRAMES.length);
        const first=getProbeCutaway(FEED_ROTOR_FRAMES[spin.current]);
        const second=getProbeCutaway(FEED_ROTOR_FRAMES[spin.next]);
        if(spinning&&first&&second){
          // Whole, depth-correct poses: the near lip stays in front of the rotating flight.
          ctx.drawImage(first.image,ax,ay,aw,ah);
          ctx.globalAlpha=spin.blend;ctx.drawImage(second.image,ax,ay,aw,ah);
          ctx.globalAlpha=1;ctx.fillStyle=dim;ctx.fillRect(ax,ay,aw,ah);
          text(filmTitle[cue],49,125,14,ink,true);
          text('CAD GEOMETRY  ·  ILLUSTRATIVE FINISH AND MOTION',48,438,11,'#cfe2ef',true);
        }
        mark('flightTop',spinning?'↻ AUGER · CW FROM ABOVE':'AUGER',51,164);
        mark('shield','CLOSE-FIT COLLECTION SHIELD',295,170,gold);
        mark('outlet','45° CHUTE TO VIAL',389,343,gold);
        mark('tubeWall','FIXED TUBE · SECTION',52,258);
        const [ix,iy]=point('inlet'),[ox,oy]=point('outlet'),[dx,dy]=point('drop'),
          [ux,uy]=point('augerLow'),[hx,hy]=point('flightTop'),[sx,sy]=point('catch');
        if(spinning&&render.points.catch){
          mark('motor','VIBRATOR ON',386,220);
          const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
          for(let j=0;j<32;j++){
            const q=(motion*2+j*.061)%1;
            // Rise above the chute, shed from a turning flight, hit the shield,
            // then flow through its throat and down the ramp into the parked vial.
            const rise=clampUnit(q/.28), shed=clampUnit((q-.28)/.19),
              guide=clampUnit((q-.47)/.15), slide=clampUnit((q-.62)/.23), drop=clampUnit((q-.85)/.15);
            const x=q<.28?mix(ux,hx,rise)+Math.sin(rise*17+j)*2
              :q<.47?mix(hx,sx,shed):q<.62?mix(sx,ix,guide):q<.85?mix(ix,ox,slide):mix(ox,dx,drop);
            const y=q<.28?mix(uy,hy,rise):q<.47?mix(hy,sy,shed*shed)-2*Math.sin(shed*Math.PI)
              :q<.62?mix(sy,iy,guide):q<.85?mix(iy,oy,slide):mix(oy,dy,drop);
            const h=1.05+(j%4)*.48, jitter=q>=.47&&q<.85?Math.sin(motion*125+j*3)*1.4:0;
            ellipse(x+(j%5-2)*.61,y+jitter-1.5,h,h,j%4===0?'#ffd19a':'#d29662');
          }
          if(render.points.motor){
            const [mx,my]=point('motor'),u=(motion*12)%1;
            ctx.globalAlpha=.58-u*.40;
            ellipse(mx,my,8+9*u,3+5*u,'rgba(0,0,0,0)',teal);
            ctx.globalAlpha=1;
          }
        }
      } else if(cutKey==='park'){
        mark(cue==='brush'?'wiper':'home',cue==='brush'?'TRAILING WIPER':'FIXED PARKING AZIMUTH',404,299);
        text(cue==='brush'?'FINAL CLOCKWISE PASS':'24° CLOCKWISE PER INDEX',50,405,12,gold,true);
      } else if(cutKey==='piezo'){
        mark('mems','LID MEMS',405,322);
        mark('piezo','BOTTOM PIEZO',50,342);
        text('ENLARGED DRY-SIDE AND LID DETAILS',49,406,11,'#d2e6ef',true);
        if((cue==='mix'||cue==='weigh')&&render.points.piezo){
          const [x,y]=point('piezo');
          for(let j=0;j<3;j++){
            const r=5+((motion*34+j*11)%32);
            ctx.globalAlpha=1-r/41;ellipse(x,y,r,r*.33,'rgba(0,0,0,0)',teal);
          }
          ctx.globalAlpha=1;
        }
        if(cue==='medium')text('MEDIUM PATH NOT YET MODELED',49,387,12,gold,true);
      } else if(cutKey.startsWith('lid-')){
        mark('lid','COMMON COVER',397,216);
        mark('rim','VIAL RIM',72,295);
      }
      ctx.restore();
    } else {
    // Schematic axial section of the current wedge cassette. Two opposite samples
    // are visible here; the plan view displays the complete annulus.
    const lid=cue==='lift'?motion:cue==='close'?1-motion:cue==='mix'||cue==='medium'?0:1;
    const controlVial=vial!==null&&!receivesMarsRegolith(vial);
    const mediumVisible=cue==='mix'?1:cue==='medium'?motion:0;
    const shell=ctx.createLinearGradient(165,0,418,0);shell.addColorStop(0,'#31495a');shell.addColorStop(.52,'#1b3447');shell.addColorStop(1,'#334955');
    ctx.beginPath();[[170,124],[435,124],[435,207],[403,229],[403,386],[339,431],[267,431],[202,386],[202,229],[170,207]].forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=shell;ctx.fill();ctx.strokeStyle='#6f8e9d';ctx.lineWidth=2;ctx.stroke();
    box(192,133,221,66,'#153040','#38677b',8);
    box(220,147,138,30,'#28594d','#67a095',4);
    for(let i=0;i<5;i++)box(229+i*24,153,14,13,'#16332e','#719184',2);
    ellipse(368,160,12,12,'#415668','#99b8c6');ellipse(389,160,8,9,'#4c5361','#99b8c6');
    // Nose collar and drive below the deep wedge vessels.
    box(217,379,172,13,'#52636c','#a5bcc4',3);
    box(227,385,152,17,'#34445d','#69889e',3);
    ellipse(303,422,24,10,'#675b54','#9a7a60');
    box(276,233,54,143,'#21394b','#698c9f',3);
    line([[279,237],[279,373]],'#839fac',2);line([[327,237],[327,373]],'#839fac',2);
    const fallbackStroke=cue==='auger'?augerCutawayMotion(motion).depthMm:0;
    line([[303,419+.60*fallbackStroke],[303,206]],'#a9c2d1',4);
    for(let i=0;i<14;i++){const y=218+i*13;line([[293,y],[312,y+6]],'#7896a9',1.4);}
    const stageVial=vial??0;
    for(const [j,x] of [233,333].entries()){
      const active=j===1&&(cue==='fill'||cue==='settle'||cue==='weigh'||cue==='mix'||cue==='brush');
      const loaded=cue==='brush'||cue==='close'||cue==='medium'||cue==='mix'||cue==='index'||((cue==='fill'||cue==='settle'||cue==='weigh')&&(j===1||stageVial>0));
      const amount=!loaded||(active&&controlVial)?0:active&&f.fillGuard?f.fillGuard.netMassFraction*43:43;
      box(x,259,40,103,'#13263b',active?gold:'#88a9b9',3);
      line([[x+3,264],[x+3,357],[x+36,357],[x+36,264]],active?'#a5754a':'#59788b',1);
      if(mediumVisible>0)box(x+5,355-mediumVisible*46,30,mediumVisible*46,'#245e63',undefined,4);
      if(amount>0){
        box(x+5,355-amount,30,amount,mediumVisible?'#786651':'#a9683b',undefined,4);
        line([[x+6,355-amount],[x+33,355-amount]],'#e3a56c',1.6);
      }
      line([[x+6,282],[x+32,282]],'#768690',1);
      box(x-2,255-35*lid,44,8,'#8da3ad','#c1d2d5',3);
      // One separate MEMS sensor on each liftable lid pod.
      box(x+13,248-35*lid,14,6,'#50b2a7',undefined,2);
      box(x+8,363,24,5,active&&(cue==='mix'||cue==='weigh')?teal:'#6a659c',undefined,2);
      if (active&&cue==='mix') {
        for(let n=0;n<8;n++){const a=motion*14+n*1.9;ellipse(x+19+12*Math.cos(a),340+10*Math.sin(a),2,2,'#ffe0a7');}
        for(let n=0;n<3;n++)line([[x+8,370+n*3],[x+30,370+n*3]],teal,1);
      }
    }
    if(cue==='medium'){
      text('POST-SEAL MEDIUM',409,285,12,teal,true);
      line([[404,281],[374,281],[353,264]],teal,1.4);
      text('LID MEMS',410,259,12,teal,true);line([[405,255],[360,251]],teal,1.3);
    }
    if(cue==='lift'||cue==='close'){
      const lift=cue==='lift';arrow(155,lift?264:213,155,lift?213:264);text(lift?'OPEN':'SEAL',82,240,14,teal,true);
      line([[213,244-35*lid],[410,244-35*lid]],'#b4c7d1',5);
    }
    if(cue==='auger'){
      arrow(281,393,281,221,gold);
      arrow(327,397,327,417+.36*fallbackStroke,teal);
      text(`AUGER DOWN ${Math.round(fallbackStroke)} / 40 mm`,418,399,11,teal,true);
      for(let n=0;n<15;n++){const y=223+((1-motion)*213+n*23)%180;ellipse(303+Math.sin(n*3+motion*11)*9,y,2.6,2.6,gold);}
      text('CENTERLINE AUGER',45,336,14,gold,true);line([[184,332],[268,332]],gold,1.2);
      text('FIXED TUBE · CUTAWAY',45,362,12,muted,true);line([[177,358],[275,358]],muted,1.1);
    }
    if(cue==='auger'||cue==='fill'||cue==='settle'||cue==='weigh'||cue==='index'){
      // Fixed to the housing, above the vial rim. Material only moves while a vial is parked.
      line([[302,204],[353,255]],cue==='fill'?gold:'#caa578',4);
      line([[317,219],[317,211],[338,213]],muted,1.8);
    }
    if(cue==='fill'||cue==='settle'||cue==='weigh'||cue==='index'){
      if(f.scraperVibrating){
        for(let n=0;n<8;n++){
          const u=(motion+n*.143)%1;
          const x=u<.5?303+50*(u/.5):353;
          const y=u<.5?200+51*(u/.5):251+57*((u-.5)/.5);
          ellipse(x,y,2.5,2.5,gold);
        }
        text('45° SCRAPER CHUTE',411,249,13,gold,true);line([[405,244],[350,252]],gold,1);
        ellipse(332,218,7,3,teal);
        for(const d of [-1,1]) line([[332+d*9,214],[332+d*13,218],[332+d*10,222]],teal,1.3);
        text('VIBRATOR PULSING',407,271,11,teal,true);
      }else if(cue==='settle'){
        ellipse(332,218,7,3,muted);
        text('VIBRATOR OFF · SETTLING',401,269,11,teal,true);
      }else if(cue==='weigh'){
        const hx=453,hy=317;box(hx-9,hy-47,125,83,'#0b2635','#367485',6);
        text('PIEZO RESONANCE',hx,hy-28,10,teal,true);
        line(Array.from({length:87},(_,i)=>[hx+i,hy-7+Math.sin(i*.29-motion*13)*7]),teal,1.5);
        text(controlVial?'CONTROL TARE':f.fillGuard?.doseInhibited?'DOSE INHIBITED':'MEASURING MASS',hx,hy+22,10,gold,true);
        line([[hx-10,hy+15],[395,hy+50],[349,hy+50]],teal,1.2);
      }
    }
    if(cue==='index'){
      arrow(242,390,376,390,teal);
      text(`${VIAL_STEP_DEG.toFixed(0)}° CW STEP · DOSING OFF`,228,417,13,teal,true);
      text('45° SCRAPER CHUTE',411,249,13,gold,true);line([[405,244],[350,252]],gold,1);
    }
    if(cue==='brush'){
      line([[402,237],[363,237],[365,249],[404,249]],gold,3);
      arrow(251,386,382,386);text('CAROUSEL INDEX',218,410,13,teal,true);
      text('FIXED WIPER',420,242,14,gold,true);line([[421,238],[402,238]],gold,1);
    }
    if(cue==='mix'){text('ONE PIEZO ACTIVE',405,346,13,teal,true);line([[402,348],[365,369],[347,369]],teal,1.4);}
    }
    // Vial map indicates every station, and highlights exactly the current one.
    const cx=758,cy=299, active=vial??-1, scale=3.78;
    const rotorRadius=MASTER_PROBE.rotorOD*scale/2, boreRadius=MASTER_PROBE.rotorBore*scale/2;
    const sleeveOutside=MASTER_PROBE.sleeveOD*scale/2, sleeveInside=MASTER_PROBE.sleeveID*scale/2;
    ellipse(cx,cy,rotorRadius,rotorRadius,'#0d2639','#3b6275');
    ellipse(cx,cy,boreRadius,boreRadius,'#182c3d','#52778a');
    ellipse(cx,cy,sleeveOutside,sleeveOutside,'#334d60','#688b9d');
    ellipse(cx,cy,sleeveInside,sleeveInside,'#122839','#567889');
    ellipse(cx,cy,5*scale,5*scale,'#245962','#85cac7');
    text('AUGER',cx-17,cy+4,10,ink,true);
    const wedge=(angle:number,ri:number,ro:number,offset:number,fill:string,stroke?:string)=>{
      const halfAt=(r:number)=>Math.PI/CAROUSEL_SLOT_COUNT-Math.asin(offset/r);
      const outer=halfAt(ro),inner=halfAt(ri);
      ctx.beginPath();
      ctx.arc(cx,cy,ro*scale,angle-outer,angle+outer);
      ctx.arc(cx,cy,ri*scale,angle+inner,angle-inner,true);
      ctx.closePath();ctx.fillStyle=fill;ctx.fill();
      if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=.8;ctx.stroke();}
    };
    VIALS.forEach((_,i)=>{
      // CAD azimuth increases counterclockwise; canvas positive azimuth is clockwise.
      const a=(f.carouselRotationDeg-(i+1)*VIAL_STEP_DEG)*Math.PI/180, labelRadius=MASTER_PROBE.pitchRadius*scale;
      const x=cx+labelRadius*Math.cos(a),y=cy+labelRadius*Math.sin(a);
      const isActive=i===active, done=cue==='brush'||cue==='close'||cue==='medium'||cue==='mix'||(vial!==null&&i<=vial&&cue==='index')||(vial!==null&&i<vial&&(cue==='fill'||cue==='settle'||cue==='weigh'));
      const {vialInnerRadius:ri,vialOuterRadius:ro,vialWall}=MASTER_PROBE;
      const gap=VIAL_WALL_GAP_MM/2;
      wedge(a,ri,ro,gap,isActive?'#ffe1a9':'#7194a4');
      wedge(a,ri+vialWall,ro-vialWall,gap+vialWall,isActive?gold:done?'#745139':'#234456');
      text(String(i+1).padStart(2,'0'),x-6,y+3.5,9.5,isActive?'#161d26':ink,true);
    });
    const park=f.carouselRotationDeg*Math.PI/180, socket=MASTER_PROBE.pitchRadius*scale;
    wedge(park,MASTER_PROBE.vialInnerRadius,MASTER_PROBE.vialOuterRadius,0,'rgba(99,226,201,.17)',teal);
    text('00',cx+socket*Math.cos(park)-6,cy+socket*Math.sin(park)+3,9.5,teal,true);
    const w=WIPER_TRAIL_DEG*Math.PI/180;
    line([[cx+42*Math.cos(w),cy+42*Math.sin(w)],[cx+80*Math.cos(w),cy+80*Math.sin(w)]],teal,1.8);
    if(cue==='auger'||cue==='fill'||cue==='settle'||cue==='weigh'||cue==='index'){
      // Station does not turn. The selected vial stops at the entry marker.
      line([[845,299],[866,299],[866,268]],gold,1.5);
      text('FIXED',872,273,10,gold,true);
      text('SCRAPER',872,286,10,gold,true);
    }
    if(f.fillGuard){
      text(`${Math.round(100*f.fillGuard.netMassFraction)}% OF MASS LIMIT   ·   ${f.scraperVibrating?'DOSING':'MOTOR OFF'}`,618,405,12,gold,true);
      box(619,435,284,5,'#214051',undefined,2);
      box(619,435,284*f.fillGuard.netMassFraction,5,f.fillGuard.doseInhibited?teal:gold,undefined,2);
    }
    text(cue==='index'&&vial!==null?`INDEX: VIAL ${vial+1} → ${vial+2}`:vial===null?`${VIAL_COUNT} vials + 1 empty parking bay`:`VIAL ${vial+1} OF ${VIAL_COUNT}  /  ${VIALS[vial]}`,618,424,14,ink,true);
  } else {
    const opened=f.relayWindow>=0;
    if (opened) {
      // Open relay: visually follow the packet on both links.
      const packet=motion;
      ellipse(136,305,75,75,'#914932','#cf8763');ellipse(475,221,50,50,'#245e81','#7dbde5');
      ellipse(464,210,17,12,'#567a70');ellipse(490,235,13,8,'#56866e');
      ellipse(113,327,18,12,'#753926');ellipse(147,290,26,16,'#a96048');
      box(103,223,13,20,'#f4af69',undefined,3);line([[108,224],[97,198],[97,209]],teal,2);line([[112,224],[123,198],[123,209]],teal,2);
      box(263,214,44,19,'#8e97a8','#d8e6ef',3);box(219,215,39,16,'#234d80','#6ca1db',2);box(312,215,39,16,'#234d80','#6ca1db',2);
      const legs=[[121,215,258,224],[353,224,425,221]];
      legs.forEach(([x,y,a,b],i)=>{arrow(x,y,a,b,teal);const u=packet*2-i;if(u>=0&&u<=1)ellipse(x+(a-x)*u,y+(b-y)*u,5,5,'#ffe5ad');});
      text('MARS PROBE',94,407,14,gold,true);text('RELAY ORBITER',233,266,14,ink,true);text('EARTH / DSN',434,299,14,teal,true);
      text('BUFFERED PRESSURE SUMMARY',103,148,19,ink,true);
      text('Readings still being logged while the packet is relayed.',66,436,13,muted);
    } else {
      text('MEMS PRESSURE TREND',60,144,20,ink,true);
      text(`Three example traces · ${VIAL_COUNT} stations · not flight data`,60,168,13,muted);
      const colors=['#65e8d4','#f5b769','#a594f7'];
      for(let i=0;i<5;i++)line([[85,223+i*42],[543,223+i*42]],lineColor,1);
      line([[85,211],[85,397],[543,397]],'#92a7b9',1.2);
      for(let n=0;n<3;n++){const end=Math.round(100*monitor);line(Array.from({length:Math.max(2,end+1)},(_,i)=>{
        const u=(i/100);return [86+u*450,359-n*10-(1-Math.exp(-u*(n+1.8)))*(42+n*25)+Math.sin(i*.23+n)*3];
      }),colors[n],2.6);}
      text('START',85,425,12,muted);text('ONE SOL',478,425,12,muted);
    }
    text(opened?`WINDOW ${f.relayWindow+1} OPEN`:'RELAY CLOSED  ·  BUFFERING',617,228,19,opened?teal:gold,true);
    text(`Time since landing: ${(f.elapsedSec/3600).toFixed(1)} h`,618,267,14,ink,true);
    text(`Summaries sent: ${f.sent} of ${DEMO_RELAY_WINDOWS.length}`,618,293,14,ink,true);
    text('ONE-SOL WINDOW DEMONSTRATION',616,337,11,muted,true);
    box(618,352,287,14,'#254256',undefined,4);
    DEMO_RELAY_WINDOWS.forEach(([a,b])=>box(618+287*a,352,287*(b-a),14,'#239587',undefined,2));
    line([[618+287*monitor,347],[618+287*monitor,372]],ink,2);
    text('Example windows, not a DSN forecast.',618,405,13,muted);
    text('Summary: timestamp, latest/min/max P, T.',618,428,13,muted);
  }
  line([[32,473],[929,473]],lineColor,1);
  text('4.0 cc working · 1 mm gaps   /   Bottom piezo: weigh, then mix   /   Lid MEMS: pressure',32,500,14,muted);
  ctx.restore();
}
