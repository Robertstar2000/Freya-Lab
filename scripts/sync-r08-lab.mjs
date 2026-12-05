/** Fetch the published release assets to public/r08 before serving the app.
 * Exact bytes are verified before replacing a file. Existing verified files work offline.
 */
import {createHash} from 'node:crypto';
import {readFile,mkdir,rename,writeFile,unlink} from 'node:fs/promises';
import {dirname,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const root = fileURLToPath(new URL('../public/r08/',import.meta.url));
const lock = JSON.parse(await readFile(new URL('./r08-asset-lock.json',import.meta.url),'utf8'));
const origin = new URL(process.env.FREYA_R08_ASSET_BASE_URL || lock.assetBase);
if (!['http:','https:'].includes(origin.protocol) || origin.username || origin.password || !origin.pathname.endsWith('/')) {
  throw new Error('R08 asset base must be an HTTP(S) directory URL without credentials.');
}
const queue = Object.entries(lock.files);
if (!queue.length) throw new Error('R08 asset manifest is empty.');
const hash = (b)=>createHash('sha256').update(b).digest('hex');
let count=0;
async function pull() {
  for (;;) {
    const item=queue.shift();
    if (!item) return;
    const [name,expected]=item;
    if (name.startsWith('/') || name.split('/').some((p)=>!p || p==='.' || p==='..') || !/^[A-Za-z0-9_./-]+$/.test(name) || !/^[a-f0-9]{64}$/.test(expected)) {
      throw new Error('Invalid path or digest in the R08 manifest: '+name);
    }
    const dest=resolve(root,name);
    if (!dest.startsWith(resolve(root)+sep)) throw new Error('Path escapes the R08 asset directory.');
    const present=await readFile(dest).catch((e)=>{if(e.code==='ENOENT')return null;throw e;});
    if (present && hash(present)===expected) continue;
    const from=new URL(name,origin);
    const response=await fetch(from,{redirect:'error', signal:AbortSignal.timeout(45000)});
    if (!response.ok) throw new Error('R08 asset '+name+': HTTP '+response.status);
    const bytes=Buffer.from(await response.arrayBuffer());
    if (hash(bytes)!==expected) throw new Error('R08 asset hash mismatch: '+name);
    await mkdir(dirname(dest),{recursive:true});
    const temporary=dest+'.incoming-'+process.pid;
    try {await writeFile(temporary,bytes);await rename(temporary,dest);}
    finally {await unlink(temporary).catch((e)=>{if(e.code!=='ENOENT')throw e;});}
    count++;
  }
}
await Promise.all(Array.from({length:8},pull));
console.log('FREYA R08 public release: '+Object.keys(lock.files).length+' assets verified ('+count+' downloaded).');
