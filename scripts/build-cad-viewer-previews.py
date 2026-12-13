#!/usr/bin/env python3
"""Build a mobile-readable lossless preview for each indexed PDF page."""
from concurrent.futures import ProcessPoolExecutor
from hashlib import sha256
from pathlib import Path
import json
import fitz
from PIL import Image
BASE=Path(__file__).resolve().parents[1]/'public/assets/current-cad'
OUT=BASE/'viewer-previews'
def title(path):
 return path.stem.replace('_',' ').replace('-',' ').strip().capitalize()
def make(path):
 key=path.relative_to(BASE).as_posix()
 if path.suffix.lower()!='.pdf':
  return key,{'title':title(path),'kind':'vector' if path.suffix.lower()=='.svg' else 'image','pages':[key]}
 stem=sha256(key.encode()).hexdigest()[:12]
 with fitz.open(path) as file:
  n=len(file)
  names=[]
  # Preserve the vector engineering sheets where the identical page SVG already exists.
  vec=[]
  if key=='probe-drawings/probe-three-view-sheets.pdf':
   deck=json.loads((BASE/'probe-drawings/subassemblies.json').read_text())
   vec=[f'probe-drawings/{r["svg"]}' for r in deck['drawings']]
  elif 'assembly-drawings/' in key and key.endswith('-three-view.pdf') and n==1:
   candidate=path.with_name('three-view-'+path.name.removesuffix('-three-view.pdf')+'.svg')
   if candidate.is_file():vec=[candidate.relative_to(BASE).as_posix()]
  if len(vec)==n:
   for item in vec:assert (BASE/item).is_file(),item
   names=vec
  else:
   for i,page in enumerate(file,1):
    f=OUT/f'{stem}-{i:02d}.webp'
    size=1720/max(page.rect.width,page.rect.height)
    bm=page.get_pixmap(matrix=fitz.Matrix(size,size),alpha=False)
    im=Image.frombytes('RGB',(bm.width,bm.height),bm.samples)
    im.save(f,format='WEBP',lossless=True,method=3)
    names.append(f.relative_to(BASE).as_posix())
  t=(file.metadata or {}).get('title')
  return key,{'title':t if t and t.lower()!='untitled' else title(path),'kind':'pdf','pages':names}
def main():
 OUT.mkdir(exist_ok=True)
 files=sorted(p for p in BASE.rglob('*') if p.is_file() and p.suffix.lower() in ('.pdf','.svg','.png')
  and OUT not in p.parents and p.name!='all-mechanical-drawings.pdf')
 with ProcessPoolExecutor(max_workers=6) as pool: result=dict(pool.map(make,files))
 (BASE/'viewer-index.json').write_text(json.dumps(result,indent=2,ensure_ascii=False)+'\n')
 print(len(result),'drawing files;',sum(len(r['pages']) for r in result.values()),'browser-viewable pages')
 # Run build-mechanical-drawing-pack.py afterward to rebuild the pack and its preview entry.
if __name__=='__main__':main()
