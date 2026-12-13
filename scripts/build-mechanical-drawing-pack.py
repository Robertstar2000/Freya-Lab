#!/usr/bin/env python3
"""Combine every released mechanical PDF and reuse the exact in-browser sheet previews."""
import json
from pathlib import Path
import fitz
BASE=Path(__file__).resolve().parents[1]/'public/assets/current-cad'
DEST='assembly-drawings/all-mechanical-drawings.pdf'
KEY='assembly-drawings/mechanical-pack-index.json'
def save(path,d):
 (BASE/path).write_text(json.dumps(d,indent=2,ensure_ascii=False)+'\n')
def main():
 catalog=json.loads((BASE/'viewer-index.json').read_text())
 titles={
  'assembly-drawings/mission-and-electronics.pdf',
  'probe-drawings/probe-electrical.pdf',
  'probe-drawings/probe-first-results-timeline.pdf',
  DEST,
 }
 groups=[]
 for c in 'AB':
  pre=f'assembly-drawings/{c}/'
  rows=json.loads((BASE/pre/'index.json').read_text())
  groups.append((f'Configuration {c} · Assemblies',[(pre+r['drawing'],r['name']) for r in rows if r.get('drawing')]))
 for c in 'AB':
  groups.append((f'Configuration {c} · Capsule and carrier components',[
   (f'mission-drawings/{c}/mission-component-views.pdf','Mission hardware component views'),
   (f'assembly-drawings/{c}/capsule-deck-details.pdf','Capsule deck detail and mounting features'),
  ]))
 probe=json.loads((BASE/'probe-drawings/subassemblies.json').read_text())
 groups.append(('Common probe · Components and installation',[
  ('probe-drawings/'+probe['pdf'],'58 probe component three-views'),
  ('probe-drawings/probe-kinematics.pdf','Probe mechanical motion and handling'),
 ]+[(k,v['title']) for k,v in sorted(catalog.items()) if k.startswith('probe-drawings/') and k.endswith('.pdf') and k not in titles and k not in ('probe-drawings/'+probe['pdf'],'probe-drawings/probe-kinematics.pdf')]))
 for c in 'AB':
  groups.append((f'Configuration {c} · CAD release and section sheets',[(k,v['title']) for k,v in sorted(catalog.items()) if k.startswith(c+'/') and k.endswith('.pdf')]))
 toc=[]; entries=[]; pages=[]; labels=[]; count=0; selected=set()
 with fitz.open() as pack:
  for section,files in groups:
   toc.append([1,section,count+1])
   for path,title in files:
    assert path not in selected,path
    selected.add(path)
    with fitz.open(BASE/path) as src:
     n=len(src);start=count+1
     assert n and len(catalog[path]['pages'])==n,(path,n)
     pack.insert_pdf(src)
     toc.append([2,title,start])
     entries.append(dict(section=section,title=title,source=path,firstPage=start,pageCount=n))
     pages.extend(catalog[path]['pages'])
     for i in range(1,n+1):
      sub=probe['drawings'][i-1]['title'] if path=='probe-drawings/'+probe['pdf'] else title+(f' · page {i}' if n>1 else '')
      labels.append(f'{count+i}. {section.split(" · ")[0]}: {sub}')
     count+=n
  expected={k for k in catalog if k.endswith('.pdf') and k not in titles}
  assert selected==expected,(expected-selected,selected-expected)
  pack.set_metadata({'title':'FREYA | All Mechanical Drawings','author':'FREYA Engineering Lab','subject':'Released assembly, component, mounting, kinematic and section drawings; configurations A and B'})
  pack.set_toc(toc)
  pack.save(BASE/DEST,garbage=4,deflate=True,no_new_id=True)
 catalog[DEST]={'title':'FREYA | All Mechanical Drawings','kind':'pdf','pages':pages,'sheetLabels':labels}
 save('viewer-index.json',catalog)
 save(KEY,{'title':'FREYA | All Mechanical Drawings','pdf':DEST,'pageCount':count,'drawingFiles':len(selected),'entries':entries})
 print(f'{count} sheets from {len(selected)} mechanical drawing PDFs.')
if __name__=='__main__':main()
