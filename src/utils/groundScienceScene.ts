import { DEMO_RELAY_WINDOWS, describeGroundScience, GROUND_SCIENCE_CUES } from '../physics/groundSciencePlayback';
import { VIALS } from '../physics/masterPressureAssay';

/** Draw the same original vector artwork in the live mission and the video export. */
export function drawGroundScienceScene(ctx: CanvasRenderingContext2D, progress: number, probeId: number) {
  const f=describeGroundScience(progress), {cue,motion,vial,monitor}=f;
  const [title,desc]=GROUND_SCIENCE_CUES[cue];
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
    // Stable longitudinal cutaway, based on the December 10 geometry. Only three vials
    // are visible in section; the overview at right always accounts for all twelve.
    const lid=cue==='lift'?motion:cue==='close'?1-motion:cue==='mix'?0:1;
    const shell=ctx.createLinearGradient(165,0,418,0);shell.addColorStop(0,'#31495a');shell.addColorStop(.52,'#1b3447');shell.addColorStop(1,'#334955');
    ctx.beginPath();[[170,124],[435,124],[435,207],[403,229],[403,386],[339,431],[267,431],[202,386],[202,229],[170,207]].forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=shell;ctx.fill();ctx.strokeStyle='#6f8e9d';ctx.lineWidth=2;ctx.stroke();
    box(192,133,221,66,'#153040','#38677b',8);
    box(220,147,138,30,'#28594d','#67a095',4);
    for(let i=0;i<5;i++)box(229+i*24,153,14,13,'#16332e','#719184',2);
    ellipse(368,160,12,12,'#415668','#99b8c6');ellipse(389,160,8,9,'#4c5361','#99b8c6');
    box(216,371,173,13,'#4c5355','#968f7e',3);ellipse(303,422,24,10,'#675b54','#9a7a60');
    line([[303,419],[303,206]],'#a9c2d1',4);
    for(let i=0;i<14;i++){const y=218+i*13;line([[293,y],[312,y+6]],'#7896a9',1.4);}
    const stageVial=vial??0;
    for(const [j,x] of [229,317,365].entries()){
      const active=j===1&&(cue==='fill'||cue==='weigh'||cue==='mix'||cue==='brush');
      const filled=cue==='brush'||cue==='close'||cue==='mix'||cue==='index'||((cue==='fill'||cue==='weigh')&&(j===1||stageVial>0));
      const amount=!filled?19:active&&f.fillGuard?19+f.fillGuard.netMassFraction*30:49;
      box(x,259,38,102,'#13263b',active?gold:'#88a9b9',6);
      box(x+4,356-amount,30,amount,filled?'#a9683b':'#3d777b',undefined,4);
      line([[x+5,356-amount],[x+32,356-amount]],filled?'#e3a56c':'#69b8bc',1.6);
      line([[x+6,282],[x+32,282]],'#768690',1);
      box(x-2,255-35*lid,42,9,'#8da3ad','#c1d2d5',3);
      box(x+11,250-35*lid,16,5,'#4c9b8f',undefined,2);
      box(x+7,363,24,5,active&&(cue==='mix'||cue==='weigh')?teal:'#6a659c',undefined,2);
      if (active&&cue==='mix') {
        for(let n=0;n<8;n++){const a=motion*14+n*1.9;ellipse(x+19+12*Math.cos(a),340+10*Math.sin(a),2,2,'#ffe0a7');}
        for(let n=0;n<3;n++)line([[x+8,371+n*4],[x+30,371+n*4]],teal,1);
      }
    }
    if(cue==='lift'||cue==='close'){
      const lift=cue==='lift';arrow(155,lift?264:213,155,lift?213:264);text(lift?'OPEN':'SEAL',82,240,14,teal,true);
      line([[213,244-35*lid],[410,244-35*lid]],'#b4c7d1',5);
    }
    if(cue==='auger'){
      arrow(281,393,281,221,gold);
      for(let n=0;n<15;n++){const y=223+((1-motion)*213+n*23)%180;ellipse(303+Math.sin(n*3+motion*11)*9,y,2.6,2.6,gold);}
      text('CENTERLINE AUGER',45,336,14,gold,true);line([[173,332],[267,332]],gold,1.2);
    }
    if(cue==='auger'||cue==='fill'||cue==='weigh'||cue==='index'){
      // Fixed to the housing, above the vial rim. Material only moves while a vial is parked.
      line([[302,235],[314,235],[333,248],[337,252]],cue==='fill'?gold:'#caa578',4);
    }
    if(cue==='fill'||cue==='weigh'||cue==='index'){
      if(cue==='fill'){
        for(let n=0;n<8;n++){
          const u=(motion+n*.143)%1;
          const x=u<.5?303+34*(u/.5):337;
          const y=u<.5?231+21*(u/.5):252+56*((u-.5)/.5);
          ellipse(x,y,2.5,2.5,gold);
        }
        text('FIXED SCRAPER',411,249,13,gold,true);line([[405,244],[350,244]],gold,1);
      }else if(cue==='weigh'){
        const hx=453,hy=317;box(hx-9,hy-47,125,83,'#0b2635','#367485',6);
        text('PIEZO RESONANCE',hx,hy-28,10,teal,true);
        line(Array.from({length:87},(_,i)=>[hx+i,hy-7+Math.sin(i*.29-motion*13)*7]),teal,1.5);
        text(f.fillGuard?.doseInhibited?'DOSE INHIBITED':'MEASURING MASS',hx,hy+22,10,gold,true);
        line([[hx-10,hy+15],[395,hy+50],[351,hy+50]],teal,1.2);
      }
    }
    if(cue==='index'){
      arrow(242,390,376,390,teal);
      text('30° STEP · DOSING OFF',228,417,13,teal,true);
      text('FIXED SCRAPER',411,249,13,gold,true);line([[405,244],[350,244]],gold,1);
    }
    if(cue==='brush'){
      line([[402,237],[363,237]],gold,6);
      for(let n=0;n<9;n++)line([[365+n*4,241],[363+n*4,252+Math.sin(n+motion*19)*2]],gold,1.2);
      arrow(251,386,382,386);text('CAROUSEL INDEX',218,410,13,teal,true);
      text('BRUSH',431,242,14,gold,true);line([[421,238],[402,238]],gold,1);
    }
    if(cue==='mix'){text('ONE PIEZO ACTIVE',405,346,13,teal,true);line([[402,348],[365,369],[347,369]],teal,1.4);}
    // Vial map indicates every station, and highlights exactly the current one.
    const cx=758,cy=299, active=vial??-1;
    ellipse(cx,cy,90,90,'#0d2639','#3b6275');ellipse(cx,cy,24,24,'#182c3d','#52778a');text('AUGER',cx-17,cy+4,10,muted,true);
    VIALS.forEach((_,i)=>{
      const a=(i-f.carouselIndex)*Math.PI/6, x=cx+70*Math.cos(a),y=cy+70*Math.sin(a);
      const isActive=i===active, done=cue==='brush'||cue==='close'||cue==='mix'||(vial!==null&&i<=vial&&cue==='index')||(vial!==null&&i<vial&&(cue==='fill'||cue==='weigh'));
      ellipse(x,y,14.5,14.5,isActive?gold:done?'#745139':'#234456',isActive?'#ffe1a9':'#7194a4');
      text(String(i+1).padStart(2,'0'),x-7,y+4,10,isActive?'#161d26':ink,true);
    });
    if(cue==='auger'||cue==='fill'||cue==='weigh'||cue==='index'){
      // Station does not turn. The selected vial stops at the entry marker.
      line([[845,299],[866,299],[866,268]],gold,1.5);
      text('FIXED',872,273,10,gold,true);
      text('SCRAPER',872,286,10,gold,true);
    }
    if(f.fillGuard){
      text(`${Math.round(100*f.fillGuard.netMassFraction)}% OF MASS LIMIT   ·   ${f.fillGuard.doseInhibited?'STOP':'DOSING'}`,618,405,12,gold,true);
      box(619,435,284,5,'#214051',undefined,2);
      box(619,435,284*f.fillGuard.netMassFraction,5,f.fillGuard.doseInhibited?teal:gold,undefined,2);
    }
    text(cue==='index'&&vial!==null?`INDEX: VIAL ${vial+1} → ${vial+2}`:vial===null?'12 independently sealed 4 cc vials':`VIAL ${vial+1} OF 12   /   ${VIALS[vial]}`,618,424,14,ink,true);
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
      text('Example traces  ·  relative pressure, not flight data',60,168,13,muted);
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
  text('4 cc vial allocation   /   Piezo: weigh during fill, mix after sealing   /   MEMS: pressure and temperature',32,500,14,muted);
  ctx.restore();
}
