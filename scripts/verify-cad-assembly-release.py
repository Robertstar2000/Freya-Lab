#!/usr/bin/env python3
"""Verify file linkage and inventory modeled details; not design qualification."""
from pathlib import Path
from hashlib import sha256
import json, struct, math
base=Path(__file__).resolve().parents[1]/'public/assets/current-cad'
docs=base/'assembly-drawings'
def read(ref):
 p=ref.resolve();assert p.is_relative_to(base.resolve()),p
 b=p.read_bytes()
 return {'path':p.relative_to(base.resolve()).as_posix(),'sha256':sha256(b).hexdigest(),'bytes':len(b)}
def inspect(ref):
 a=read(ref);b=ref.read_bytes()
 n=struct.unpack_from('<I',b,80)[0]
 assert n>0 and len(b)==84+50*n,ref
 assert all(math.isfinite(v) for row in struct.iter_unpack('<12fH',b[84:]) for v in row[3:12]),ref
 a['triangles']=n
 return a
def record(folder,row):
 src=read(folder/row.get('partSource',row['source']))
 a={'id':row['id'],'source':src}
 if row.get('sourceSha256'):
  assert row['sourceSha256']==read(folder/row['source'])['sha256']
 if row.get('mesh'):
  a['mesh']=inspect(folder/row['mesh'])
  if 'meshSha256'in row:assert a['mesh']['sha256']==row['meshSha256']
 else:a['scope']=row.get('unavailable','No released mesh for the listed source.')
 for field in ('drawing','preview','svg','fullSource','closedSource','cutawaySource'):
  if row.get(field):a[field]=read(folder/row[field])
 for field in ('closedMesh','cutawayMesh'):
  if row.get(field):a[field]=inspect(folder/row[field])
 return a
def j(path):return json.loads(path.read_text())
book={}
folder=base/'probe-drawings'
probe=j(folder/'subassemblies.json')
book['commonProbeParts']=[record(folder,r) for r in probe['drawings']]
book['assemblies']={};book['missionParts']={};book['deckParts']={}
for c in 'AB':
 folder=docs/c
 book['assemblies'][c]=[record(folder,r) for r in j(folder/'index.json')]
 if (folder/'deck-index.json').exists():
  book['deckParts'][c]=[record(folder,r) for r in j(folder/'deck-index.json')]
 folder=base/'mission-drawings'/c
 m=j(folder/'index.json')
 book['missionParts'][c]=[record(folder,r) for r in m['drawings']]
 for r in m['notExported']:
  a={'id':r['id'],'source':read(base/c/r['source']),'scope':r['reason']}
  book['missionParts'][c].append(a)
book['drawings']=[read(x) for x in [
 docs/'mission-and-electronics.pdf',
 base/'probe-drawings'/'probe-electrical.pdf',
 base/'probe-drawings'/'probe-kinematics.pdf',
 base/'probe-drawings'/'probe-first-results-timeline.pdf',
 base/'probe-drawings'/'probe-three-view-sheets.pdf',
 *(base/'mission-drawings'/c/'mission-component-views.pdf' for c in 'AB'),
]]
book['scope']='Verified file identity and mesh inventory. STL retains modeled geometry only; material properties, wiring pinouts, threads and tolerances not present in source are not implied. Multipart or cutaway review assemblies are not fabrication solids.'
(docs/'download-inventory.json').write_text(json.dumps(book,indent=2,ensure_ascii=False)+'\n')
print(len(book['commonProbeParts']), 'probe part entries; assembly and mission A/B hashes verified.')
