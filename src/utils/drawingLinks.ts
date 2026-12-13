const cad='/assets/current-cad/';
export function drawingUrl(original:string){
 const resolved=new URL(original,'https://freya.invalid');
 if(resolved.origin!=='https://freya.invalid'||!resolved.pathname.startsWith(cad)||
    !/\.(pdf|svg|png)$/i.test(resolved.pathname)) return original;
 const params=new URLSearchParams({file:decodeURIComponent(resolved.pathname.slice(cad.length))});
 const page=/^#page=(\d+)$/.exec(resolved.hash)?.[1];
 if(page)params.set('page',page);
 return cad+'viewer.html?'+params.toString();
}
