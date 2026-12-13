#!/usr/bin/env python3
"""Connect additional verified assembly and isolated deck exports to both catalogs."""
from pathlib import Path
import argparse,json,struct,shutil
def dump(path,value):path.write_text(json.dumps(value,indent=2,ensure_ascii=False)+'\n')
def read(path):return json.loads(path.read_text())
def ok_mesh(p):
 if not p.is_file():return False
 b=p.read_bytes()
 return len(b)>=134 and len(b)==84+50*struct.unpack_from('<I',b,80)[0]
def main():
 p=argparse.ArgumentParser();p.add_argument('--closed-probe',type=Path,required=True);a=p.parse_args()
 base=Path(__file__).resolve().parents[1]/'public/assets/current-cad'
 for c in 'AB':
  asm=base/'assembly-drawings'/c
  mission=base/'mission-drawings'/c
  rows=read(asm/'index.json')
  for r in rows:
   if r['id']=='mortar':
    if (asm/'mortar-assembled.scad').is_file():
     r['closedSource']='mortar-assembled.scad'
     if ok_mesh(asm/'mortar-assembled.stl'):r['closedMesh']='mortar-assembled.stl'
   if r['id']=='probe':
    src=a.closed_probe/'probe-assembled.scad'
    if src.is_file():
     if c=='A':shutil.copy(src,asm/src.name)
     r['closedSource']=src.name if c=='A' else '../A/'+src.name
     mesh=src.with_suffix('.stl')
     if ok_mesh(mesh):
      if c=='A':shutil.copy(mesh,asm/mesh.name)
      r['closedMesh']=mesh.name if c=='A' else '../A/'+mesh.name
  dump(asm/'index.json',rows)
  deck=asm/'deck-index.json'
  if not deck.exists():continue
  main=read(mission/'index.json')
  add=read(deck)
  if any('page'in r for r in add):
   main['drawings']=[r for r in main['drawings'] if not r.get('drawingPath','').endswith('capsule-deck-details.pdf')]
   prefix='../../assembly-drawings/'+c+'/'
   for r in add:
    if 'page' not in r:continue
    part=dict(r,source='../../'+c+'/capsule.scad',partSource=prefix+r['source'],drawingPath=prefix+'capsule-deck-details.pdf')
    if part.get('mesh'):part['mesh']=prefix+part['mesh']
    main['drawings'].append(part)
   if all('mesh'in r for r in add):
    main['notExported']=[x for x in main['notExported'] if x['id']!='interface-deck']
   dump(mission/'index.json',main)
if __name__=='__main__':main()
