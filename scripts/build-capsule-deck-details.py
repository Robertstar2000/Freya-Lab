#!/usr/bin/env python3
"""Exact source-isolated deck detail; no new dimensions or hidden hardware are inferred."""
from pathlib import Path
import argparse, hashlib, importlib.util, tempfile, re, json
from concurrent.futures import ThreadPoolExecutor
from reportlab.pdfgen import canvas
spec=importlib.util.spec_from_file_location('draw',Path(__file__).with_name('build-probe-orthos.py'))
o=importlib.util.module_from_spec(spec);spec.loader.exec_module(o)
def main():
 cli=argparse.ArgumentParser();cli.add_argument('--config',choices='AB',required=True);cli.add_argument('--output',type=Path,required=True);a=cli.parse_args()
 cfg=a.config; out=a.output/cfg; out.mkdir(parents=True,exist_ok=True)
 source=(o.BASE/cfg/'capsule.scad').read_text()
 a0=source.index('module cf_avionics_and_heat_shield_support_deck() {')
 b=source.index('module carrier_and_stowed_probes()',a0)
 body=re.sub(r'//[^\n]*','',source[a0:b])
 body=body[body.index('{')+1:body.rindex('}')]
 groups=o.split(body)
 assert len(groups)==11
 specs=[
  ('deck-base','Honeycomb heat-shield interface','Conical underside with all native hexagonal pockets. Do not substitute a solid cone for this interface.',(2,)),
  ('deck-carrier-seat','Carrier floor and recessed seat','Central floor, hexagonal openings and integral depression wall with side apertures.',(3,4)),
  ('deck-shelf','Outer avionics shelf','Native annular ring and triangular reliefs. Predicted outer envelope only; no part tolerances selected.',(6,)),
  ('deck-fasteners','Inclined shell attachment bosses','All repeated model bosses and clearance holes at their installed orientation.',(7,)),
  ('deck-webs','Heat-shield reinforcement web','Existing triangulated support struts joining the inner cone to the carrier floor and outer shelf.',(8,)),
  ('deck-boards','Aeroshell avionics board envelopes','The three installed board footprints as modeled, not PCB manufacturing data.',(10,)),
 ]
 rows=[(k,t,d,'\n'.join(groups[j] for j in (0,1,5,9,*ls))) for k,t,d,ls in specs]
 model=source[:source.index('module capsule_assembly()',b)]
 with tempfile.TemporaryDirectory() as d,ThreadPoolExecutor(max_workers=4) as ex:
  def build(row):
   try:return o.detailed(row,Path(d),model=model,timeout=85,step=3500,export=out/'parts')
   except Exception as e:return (None,None,None,type(e).__name__)
  kits=list(ex.map(build,rows))
 o.OUT=out;o.HASH=hashlib.sha256(source.encode()).hexdigest()
 pdf=canvas.Canvas(str(out/'capsule-deck-details.pdf'),pagesize=(o.W,o.H),invariant=True)
 entries=[]
 for row,(proj,edges,scope,err) in zip(rows,kits):
  k,t,desc,_=row
  record={'id':k,'title':t,'description':desc,'source':'parts/'+k+'.scad'}
  if proj:
   details=o.render(row,proj,len([r for r in entries if 'page'in r])+1,pdf,section=f'CAPSULE DECK / CONFIGURATION {cfg}',total=sum(x[0] is not None for x in kits),detail=(edges,scope))
   record.update({a:b for a,b in details.items() if a in ('page','drawingDetail')})
   if edges:record['mesh']='parts/'+k+'.stl'
   (out/details['svg']).unlink()
  else:record['unavailable']='No verified 3D export for this modeled solid; OpenSCAD available.'
  entries.append(record)
 pdf.save()
 (out/'deck-index.json').write_text(json.dumps(entries,indent=2)+'\n')
 print(cfg,[(r['id'],r.get('drawingDetail')) for r in entries],flush=True)
if __name__=='__main__': main()
