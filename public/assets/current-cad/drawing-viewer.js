'use strict';
const params=new URLSearchParams(location.search);
const file=params.get('file')||'';
const el=id=>document.getElementById(id);
const state={file:null,index:0};
const choose=el('page'), before=el('prev'), next=el('next'), image=el('drawing'), sheet=el('sheet'), zoom=el('zoom'), status=el('pageStatus'), error=el('error');
function fail(message){
 error.textContent=message;error.hidden=false;status.textContent='Drawing unavailable';
}
function show(i,replace=true){
 if(!Number.isInteger(i)||i<0||i>=state.file.pages.length)return;
 state.index=i;
 choose.value=String(i);
 before.disabled=i===0;next.disabled=i===state.file.pages.length-1;
 image.alt=state.file.title+', sheet '+(i+1);image.src=new URL(state.file.pages[i],location.href).href;
 sheet.scrollTop=0;sheet.scrollLeft=0;error.hidden=true;
 status.textContent='Sheet '+(i+1)+' of '+state.file.pages.length;
 if(replace){params.set('page',String(i+1));history.replaceState(null,'','?'+params);}
}
choose.addEventListener('change',()=>show(Number(choose.value)));
before.addEventListener('click',()=>show(state.index-1));
next.addEventListener('click',()=>show(state.index+1));
zoom.addEventListener('click',()=>{
 const enabled=sheet.classList.toggle('zoom');
 zoom.setAttribute('aria-pressed',String(enabled));zoom.textContent=enabled?'Fit width':'Zoom in';
});
image.addEventListener('error',()=>fail('This sheet preview could not load. Use Download original above to open the source drawing.'));
fetch('./viewer-index.json').then(r=>{
 if(!r.ok)throw Error('index');return r.json();
}).then(idx=>{
 if(!Object.hasOwn(idx,file)||!idx[file].pages.length){fail('This drawing is not in the current library. Use the CAD library link above to return.');return;}
 state.file=idx[file];el('title').textContent=state.file.title;
 document.title=state.file.title+' | FREYA drawings';
 const a=el('original');a.href=new URL(file,location.href).href;
 a.textContent=state.file.kind==='pdf'?'Download original PDF':'Download original drawing';
 for(let i=0;i<state.file.pages.length;i++){const option=document.createElement('option');option.value=String(i);option.textContent=state.file.sheetLabels?.[i]??String(i+1);choose.append(option);}
 el('tools').hidden=false;sheet.hidden=false;
 const single=state.file.pages.length===1;
 for(const item of [el('pick'),before,next])item.hidden=single;
 const n=Number(params.get('page')??'1');show(Number.isInteger(n)&&n>=1&&n<=state.file.pages.length?n-1:0,false);
}).catch(()=>fail('The drawing inventory could not load. Return to the CAD library to try again.'));
