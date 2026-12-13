import {getProbeCutaway} from './probeCutawayAssets';
import type { ScadGeometryParams } from '../types/freya';
import { getMasterProbeGeometry } from '../physics/masterProbeGeometry';

export function probeExteriorProfile(scad: ScadGeometryParams) {
  const g=getMasterProbeGeometry(scad);
  const bodyRadius=g.lowerOD/2,hatRadius=g.upperOD/2;
  return { length:g.length,bodyRadius,hatRadius,shoulderZ:g.shoulderZ,noseZ:g.noseZ,
    noseTipRadius:9, noseSpigotHeight:5, shoulderRibCount:12, shoulderRibDrop:32, finAngles:[0,120,240] as const, finThickness:5.2,
    // The swept roots and outer shoulders are taken from the probe SCAD nose, not the old anchor-pin glyph.
    finOutline:[[bodyRadius-8,g.noseZ-14],[bodyRadius+9,g.noseZ-5],[bodyRadius+9,g.noseZ+1.7],[bodyRadius-1,g.noseZ+5]] as readonly [number,number][],
  };
}

type ExteriorOptions={centerX:number;tipY:number;scale:number;selected?:boolean;detail?:boolean};
export function drawProbeExterior(ctx:CanvasRenderingContext2D,scad:ScadGeometryParams,opts:ExteriorOptions) {
  const {centerX,tipY,scale,selected=false,detail=true}=opts;
  const g=probeExteriorProfile(scad), {length,bodyRadius:r,hatRadius:h,shoulderZ:s,noseZ:n}=g;
  ctx.save();
  ctx.translate(centerX,tipY);
  ctx.scale(scale,scale);
  ctx.lineJoin='round';
  const shape=(pts:readonly (readonly number[])[],color:string|CanvasGradient,edge:string,w=1)=>{
    ctx.beginPath();pts.forEach(([x,z],i)=>i?ctx.lineTo(x,-z):ctx.moveTo(x,-z));ctx.closePath();
    ctx.fillStyle=color;ctx.fill();ctx.lineWidth=w;ctx.strokeStyle=edge;ctx.stroke();
  };
  const ring=(x:number,z:number,rad:number,col:string)=>{
    ctx.beginPath();ctx.arc(x,-z,rad,0,2*Math.PI);ctx.fillStyle=col;ctx.fill();
  };
  const finish=(radius:number,colors:string[])=>{
    const grad=ctx.createLinearGradient(-radius,0,radius,0);
    [0,.21,.46,.7,1].forEach((f,i)=>grad.addColorStop(f,colors[i]));
    return grad;
  };
  const fins=g.finAngles.map(deg=>{
    const a=(deg+103)*Math.PI/180;
    return {side:Math.cos(a),depth:Math.sin(a)};
  });
  const body=finish(h,['#344653','#7893a3','#c1d3dc','#6d8796','#3a505f']);
  const steel=finish(h,['#3f4849','#888982','#d9d6c2','#92938a','#515950']);
  const edge=selected?'#8de6f3':'#bed0d4';
  const paintFin=({side,depth}:{side:number;depth:number})=>{
    const pts=g.finOutline.map(([rad,z])=>[rad*side,z+(depth>0?-1:0)]);
    shape(pts,depth>0?'#b9a27a':'#77766d',depth>0?'#efcd9b':'#b3a78b',detail?1.5:2.5);
    if(detail&&Math.abs(side)>.25)ring((r+3.3)*side,n-1,1.3,'#474946');
  };
  fins.filter(f=>f.depth<0).forEach(paintFin);
  shape([[-r,n-1],[-r,s-3],[-h,s+3],[-h,length-3],[-h+3,length],[h-3,length],[h,length-3],[h,s+3],[r,s-3],[r,n-1]],body,edge,detail?1.5:3);
  // Show the visible projections of the integral shoulder webs. The drawing library
  // has the installed twelve-station plan; this is an exterior animation silhouette.
  for (const side of [-1,1]) {
    for (const f of [0.67,0.91]) {
      const z0=s-g.shoulderRibDrop;
      shape([[side*r*f,z0],[side*(h-.7)*f,s+4.5],[side*(h-3.5)*f,s+4.5],[side*(r-.8)*f,s-1]],'#708897','#a4b7c1',detail?1.15:1.65);
    }
  }
  shape([[-r,n+1],[r,n+1],[r,n-2],[g.noseTipRadius,g.noseSpigotHeight],[g.noseTipRadius,0],[-g.noseTipRadius,0],[-g.noseTipRadius,g.noseSpigotHeight],[-r,n-2]],steel,'#c6c2a8',detail?1.5:3);
  shape([[-r-.45,n-2],[-r-.45,n+2],[r+.45,n+2],[r+.45,n-2]],steel,'#d9c8a5',detail?1:2);
  fins.filter(f=>f.depth>=0).forEach(paintFin);
  if(detail){
    ctx.strokeStyle='#425c68';ctx.lineWidth=1.25;
    ctx.beginPath();ctx.moveTo(-h,-(length-9));ctx.lineTo(h,-(length-9));ctx.moveTo(-r,-(s-12));ctx.lineTo(r,-(s-12));ctx.stroke();
    ctx.beginPath();ctx.moveTo(h*.18,-(length-11));ctx.lineTo(h*.18,-(s+8));ctx.stroke();
    for(const side of [-1,1])for(const z of [s+11,length-14]) {
      ring(side*(h-8),z,2.3,'#d8ded8');ring(side*(h-8),z,.9,'#3a4951');
    }
    ctx.fillStyle='#1c3747';ctx.font='bold 13px system-ui,sans-serif';ctx.textAlign='center';ctx.fillText('FREYA',-5,-(s+(length-s)*.48));
  }
  ctx.restore();
}

type PenetrationPanelOptions={
  x:number;y:number;width:number;height:number;depthMm:number;maxDepthMm:number;
  probeId:number;settled:boolean;detailLine?:string;
};

export function drawPenetrationPanel(ctx:CanvasRenderingContext2D,scad:ScadGeometryParams,opts:PenetrationPanelOptions) {
  const {x,y,width,height,probeId,settled,detailLine}=opts;
  const g=probeExteriorProfile(scad);
  const f=Math.min(width/440,height/520);
  const floor=318, cx=213;
  const mm=Math.min(.88,123/Math.max(1,opts.maxDepthMm));
  const tip=floor+opts.depthMm*mm;
  const topY=tip-g.length*mm;
  ctx.save();
  ctx.beginPath();ctx.rect(x,y,width,height);ctx.clip();
  ctx.fillStyle='#081625';ctx.fillRect(x,y,width,height);
  ctx.translate(x+(width-440*f)/2,y+(height-520*f)/2);ctx.scale(f,f);
  const rect=(x:number,y:number,w:number,h:number,c:string|CanvasGradient)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h);};
  const line=(pts:number[][],color:string,w=1)=>{
    ctx.beginPath();pts.forEach(([px,py],i)=>i?ctx.lineTo(px,py):ctx.moveTo(px,py));
    ctx.lineWidth=w;ctx.strokeStyle=color;ctx.stroke();
  };
  const words=(value:string,x:number,y:number,size:number,color='#e7f2fa',weight=500,align:CanvasTextAlign='left')=>{
    ctx.textBaseline='alphabetic';ctx.textAlign=align;ctx.fillStyle=color;
    ctx.font=`${weight} ${size}px system-ui,sans-serif`;ctx.fillText(value,x,y);
  };
  const upper=ctx.createLinearGradient(0,52,0,floor);
  upper.addColorStop(0,'#19233a');upper.addColorStop(1,'#6b3b34');
  const lower=ctx.createLinearGradient(0,floor,0,466);
  lower.addColorStop(0,'#8a4d34');lower.addColorStop(.3,'#693c30');lower.addColorStop(1,'#30202a');
  rect(0,50,440,268,upper);rect(0,floor,440,148,lower);
  for(let row=0;row<6;row++){
    const yy=floor+12+row*23;
    line(Array.from({length:16},(_,i)=>[i*30,yy+Math.sin(i*.8+row)*3]),'#b36f4b55',1.1);
  }
  for(let i=0;i<118;i++){
    const xx=(i*149+11)%440, yy=floor+6+(i*67)%138;
    rect(xx,yy,1.2+(i%3),1.2,i%3===0?'#f2aa7356':'#251f2c63');
  }
  line([[0,floor],[440,floor]],'#fcbd85',1.8);
  words('REGOLITH SURFACE',15,floor-8,10,'#ffe0ba',700);
  // The track and displaced grains appear only after the nose crosses the surface.
  if(opts.depthMm>0){
    const d=tip-floor, drift=Math.min(1,d/55);
    ctx.beginPath();ctx.moveTo(cx-38*mm,floor);
    ctx.quadraticCurveTo(cx-23*mm,tip-10,cx,tip+4);
    ctx.quadraticCurveTo(cx+23*mm,tip-10,cx+38*mm,floor);ctx.closePath();ctx.fillStyle='#462a2e';ctx.fill();
    for(let i=0;i<16;i++){
      const side=i%2?1:-1, spread=0.6+(i%7)*.09;
      const px=cx+side*(29+(i%8)*7)*drift,y=floor-32*Math.sin(spread)*drift+(i%4)*7;
      rect(px,y,2+(i%3),2,'#eba56bbe');
    }
  }
  const rulerX=414;
  line([[rulerX,floor],[rulerX,floor+Math.min(132,Math.max(0,opts.maxDepthMm*mm))]],'#fed1a8',1.2);
  for(let z=0;z<=opts.maxDepthMm;z+=50){
    const yy=floor+z*mm;
    line([[rulerX-7,yy],[rulerX+2,yy]],'#fed1a8');
    words(String(z/10),rulerX-11,yy+3,10,'#ffe2c4',600,'right');
  }
  words('cm',rulerX-2,floor-8,10,'#ffe2c4',650,'right');
  if(settled){
    const root=cx-14*mm;
    line([[root,topY],[root,topY-52]],'#cab7fb',2);
  }
  drawProbeExterior(ctx,scad,{centerX:cx,tipY:tip,scale:mm,selected:true});
  const hatY=tip-(g.length-25)*mm;
  line([[cx-g.hatRadius*mm,hatY],[122,hatY],[112,hatY-9]],'#8de6f3',1.2);
  words('TOP HAT',18,hatY-13,11,'#a1eeff',750);
  words(`Ø${g.hatRadius*2} mm`,18,hatY+2,11,'#e4f1fa');
  const belowY=tip-(g.shoulderZ-59)*mm;
  const barrelLabelY=Math.abs(belowY-floor)<34?floor+36:belowY-6;
  line([[cx-g.bodyRadius*mm,belowY],[146,belowY],[129,barrelLabelY+4]],'#b6d2df',1);
  words(`Ø${g.bodyRadius*2} mm BARREL`,20,barrelLabelY,10,'#deecf6',650);
  const finsY=tip-(g.noseZ-2)*mm;
  line([[cx+(g.bodyRadius+5)*mm,finsY],[309,finsY],[322,finsY-9]],'#ffd9a6',1.25);
  words('FIXED FINS',324,finsY-12,10,'#ffe0ad',750);
  // Plan inset proves the rear/forward view of the three separate fins.
  const planX=354,planY=113, rs=.61;
  ctx.beginPath();ctx.arc(planX,planY,49,0,2*Math.PI);ctx.fillStyle='#122034';ctx.fill();ctx.strokeStyle='#588498';ctx.stroke();
  ctx.beginPath();ctx.arc(planX,planY,g.bodyRadius*rs,0,2*Math.PI);ctx.fillStyle='#6e8a98';ctx.fill();ctx.strokeStyle='#b7cbd2';ctx.stroke();
  for(const deg of g.finAngles){
    ctx.save();ctx.translate(planX,planY);ctx.rotate((deg-90)*Math.PI/180);
    rect(g.bodyRadius*rs-2,-3,(g.finOutline[1][0]-g.bodyRadius)*rs+4,6,'#f0c890');
    ctx.restore();
  }
  ctx.beginPath();ctx.arc(planX,planY,4,0,2*Math.PI);ctx.fillStyle='#233543';ctx.fill();
  words('3 HARPOON FINS · 120°',planX,175,10,'#ffdfae',700,'center');
  words(`P${probeId} · PENETRATION CUTAWAY`,15,29,16,'#d9f5ff',750);
  words(settled?'PROBE SEATED':opts.depthMm>0?'NOSE ENTERING REGOLITH':'APPROACHING THE SURFACE',14,492,11,'#8de6f3',700);
  words(`Nose depth ${Math.max(0,opts.depthMm/10).toFixed(1)} cm`,425,492,12,'#eff4f6',700,'right');
  if(detailLine)words(detailLine,15,510,10,'#b5c8d6');
  ctx.restore();
}

export function drawStandaloneProbeImpact(
  ctx:CanvasRenderingContext2D,scad:ScadGeometryParams,depthMm:number,maxDepthMm:number,settled:boolean,
) {
  const g=probeExteriorProfile(scad);
  ctx.save();
  ctx.fillStyle='#0a1929';ctx.fillRect(0,0,960,520);
  drawPenetrationPanel(ctx,scad,{x:0,y:0,width:510,height:520,depthMm,maxDepthMm,probeId:1,settled,
    detailLine:'Illustrated motion · duricrust case from the mission model'});
  ctx.fillStyle='#122638';ctx.beginPath();ctx.roundRect(515,55,420,401,12);ctx.fill();
  ctx.strokeStyle='#354d65';ctx.stroke();
  const label=(s:string,x:number,y:number,px:number,bold=false,c='#edf5fb')=>{
    ctx.textAlign='left';ctx.textBaseline='alphabetic';
    ctx.fillStyle=c;ctx.font=`${bold?700:500} ${px}px system-ui,sans-serif`;ctx.fillText(s,x,y);
  };
  const preview=getProbeCutaway('probe');
  if(preview){
    ctx.save();ctx.beginPath();ctx.roundRect(516,56,418,399,11);ctx.clip();
    ctx.drawImage(preview.image,176,0,752,718,516,56,418,399);
    const scrim=ctx.createLinearGradient(0,56,0,455);
    scrim.addColorStop(0,'#071421dd');scrim.addColorStop(.21,'#07142100');
    scrim.addColorStop(.78,'#07142100');scrim.addColorStop(1,'#071421ed');
    ctx.fillStyle=scrim;ctx.fillRect(516,56,418,399);
    label('PROBE CUTAWAY  /  CURRENT CAD',537,86,13,true,'#81e5f2');
    label('Top hat, deep vial ring and center auger',537,431,14,true);
    ctx.restore();ctx.restore();return;
  }
  label('PROBE GEOMETRY',543,90,13,true,'#81e5f2');
  label('Impact comes before science',543,123,24,true);
  const specs=[
    ['Wider top hat',`Ø${g.hatRadius*2} mm upper housing, stepped above`,`the Ø${g.bodyRadius*2} mm lower barrel.`],
    ['Three fixed harpoon fins','The fins ring the nose shoulder at 120°','intervals; they enter with the nose.'],
    ['After the probe settles','The narrow body is partly below the','surface. Vial handling begins next.'],
  ];
  specs.forEach(([title,a,b],i)=>{
    const y=175+85*i;
    label(title,543,y,17,true,'#ffe1af');
    label(a,543,y+24,15,false,'#c4d1db');label(b,543,y+45,15,false,'#c4d1db');
  });
  label('CAD-based exterior · no change to modeled impact depth',543,422,12,false,'#8fb4c8');
  ctx.restore();
}
