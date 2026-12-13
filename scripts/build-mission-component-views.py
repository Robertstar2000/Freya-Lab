#!/usr/bin/env python3
"""Source-derived visible projections for selected capsule, carrier and module parts."""
import argparse, hashlib, importlib.util, json, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from reportlab.pdfgen import canvas
spec=importlib.util.spec_from_file_location("orthos",Path(__file__).with_name('build-probe-orthos.py'))
o=importlib.util.module_from_spec(spec)
spec.loader.exec_module(o)
catalog={
'capsule':('module capsule_assembly()',[
 ('tps','Conical heat shield','TPS profile and edge on the existing model. Layup and material acceptance are open.','sla561v_heat_shield();'),
 ('shell-half-1','Stainless clamshell half 1','Existing formed shell half, tabs and seam features.','ss_clamshell_half(0);'),
 ('shell-half-2','Stainless clamshell half 2','Opposite half; native seam and tab pattern.','ss_clamshell_half(1);'),
 ('seat-ring','Upper mating ring','Native flange contour and fastener features; installed clip and fastener selections remain open.','cf_top_cover_mating_ring();'),
 ('interface-deck','Heat shield support deck','Honeycomb pockets, peripheral shelf and truss as modeled; included PCB envelopes are not made deck parts.','cf_avionics_and_heat_shield_support_deck();'),
 ('stowed-carrier','Carrier and stowed-probe assembly','Installed carrier model with its configuration-specific probe pack; probe envelopes are not fabrication meshes.','carrier_and_stowed_probes();'),
 ('backshell-assembly','Capsule clamshell assembly','Both formed shell halves together with the actual modeled seams and fastener features.','ss_clamshell_backshell_2pc();'),
]),
'carrier_release':('color("#334155") carrier_roof_shrouds_and_rabbit_ear_antennas();',[
 ('roof','Carrier roof and shroud anchors','Grouped roof, anchor eyes and representative antenna envelopes.','carrier_roof_shrouds_and_rabbit_ear_antennas();'),
 ('release-bay','Single-bay carrier release','One representative bay with latch, pivot, pad and actuator envelopes; not the full carrier.','simplified_cf_release_with_trigger_actuator();'),
 ('integrated-top','Carrier top and avionics rack','Grouped source view; sheets for individual shelf profiles/actuator hardware still need isolation.','integrated_top_pancake_mortar_and_bare_pwb_bay();'),
]),
'mortar_cutaway':('// Render Cutaway Assembly',[
 ('mortar','Unsectioned pancake mortar housing','Barrel and flange from native modules without the review-only section cut.','cf_mortar_barrel_and_flange();'),
 ('latch-receptacles','Mortar receiver collars','Three latch receivers as modeled; lock hardware is not designed here.','three_female_rem_latches();'),
 ('sabot','Perforated parachute pusher plate','Native circular profile and removal of perforations; ejection authority is not assessed.','perforated_cf_sabot_plate();'),
 ('carrier-canopy','Folded carrier canopy envelope','Preexisting visualized canopy folds; not a textile pattern or fit test.','pleated_dgb_parachute_canopy();'),
 ('carrier-shrouds','Carrier shroud packs and anchors','Grouped shroud and attachment envelopes from the unsectioned model.','coiled_kevlar_shrouds_and_anchors();'),
]),
'reentry_module':('color("#64748B") rem_3pt_male_release_mechanisms();',[
 ('rem-latches','Reentry module latch detail','Native latch envelopes shown as a group; engagement not qualified.','rem_3pt_male_release_mechanisms();'),
 ('rem-frame','Reentry module triangular frame','Source-isolated truss and radial ties; unstated joints and wall construction are not inferred.','triangular_3square_space_frame();'),
 ('rem-avionics','Reentry avionics and standoffs','Source-isolated grouped board and stand-off envelopes.','bare_pwb_cots_avionics_deck();'),
 ('rem-camera','Reentry secondary supports and camera','Native support/camera group; not a camera fabrication drawing.','structural_support_struts_and_camera();'),
 ('rem-tank-support','Reentry tank supports','Preexisting support and tank envelope; no qualification or pressure vessel drawing.','dual_copv_saddles_and_manifold();'),
])}
def project(entry,tmp,cache):
 cfg,stem,m,row=entry
 path=o.BASE/cfg/(stem+'.scad')
 raw=path.read_bytes()
 assert m in raw.decode(), path
 src=raw.decode().split(m,1)[0]
 try:
  d,e,scope,why=o.detailed(row,tmp,model=src,step=2500 if cfg=='A' else 3500,timeout=95,export=cache/'parts')
  return cfg,stem,row,hashlib.sha256(raw).hexdigest(),(d,e,scope),why
 except Exception as e:
  return cfg,stem,row,hashlib.sha256(raw).hexdigest(),None,str(e).splitlines()[0]
def main():
 cli=argparse.ArgumentParser()
 cli.add_argument('--output',type=Path,default=o.BASE/'mission-drawings')
 cli.add_argument('--config',choices=['A','B','both'],default='both')
 cli.add_argument('--verified-meshes',type=Path,help='Package only verified individual STL files from a completed or staged component export.')
 cli.add_argument('--extended',action='store_true',help='Attempt slower shroud and full-frame projections.')
 args=cli.parse_args()
 out=args.output
 out.mkdir(exist_ok=True,parents=True)
 for cfg in ('AB' if args.config=='both' else args.config):
  p=out/cfg
  p.mkdir(exist_ok=True)
  entries=[(cfg,stem,m,row) for stem,(m,rows) in catalog.items() for row in rows]
  excluded=[]
  if not args.extended:
   excluded=[dict(id=row[0],source=stem+'.scad',reason='Not part of the selected native view release.') for _,stem,_,row in entries if stem=='reentry_module' or row[0]=='carrier-shrouds']
   ids={k['id'] for k in excluded}
   entries=[e for e in entries if e[3][0] not in ids]
  with tempfile.TemporaryDirectory() as t, ThreadPoolExecutor(max_workers=4) as pool:
   if args.verified_meshes:
    temp=Path(t)
    def staged(entry):
     cfg,stem,m,row=entry
     digest=hashlib.sha256((o.BASE/cfg/(stem+'.scad')).read_bytes()).hexdigest()
     k=row[0];parts=args.verified_meshes/cfg/'parts'
     solid=parts/(k+'.stl');src=parts/(k+'.scad')
     if not solid.is_file() or not src.is_file():
      return cfg,stem,row,digest,None,'Native source is available; no verified individual mesh in this release.'
     try:
      target=p/'parts';target.mkdir(exist_ok=True)
      local=target/solid.name
      local.write_bytes(solid.read_bytes())
      (target/src.name).write_bytes(src.read_bytes())
      d,e,scope,why=o.detailed(row,temp,existing=local)
      return cfg,stem,row,digest,(d,e,scope),why
     except (RuntimeError,ValueError) as ex:
      return cfg,stem,row,digest,None,type(ex).__name__
    material=list(pool.map(staged,entries))
   else:
    material=list(pool.map(lambda entry:project(entry,Path(t),p),entries))
  passed=[x for x in material if x[4] is not None]
  skipped=[dict(id=r[2][0],source=r[1]+'.scad',reason=r[5]) for r in material if r[4] is None]
  assert passed, f'No components for {cfg}'
  pdf=canvas.Canvas(str(p/'mission-component-views.pdf'),pagesize=(o.W,o.H),invariant=True)
  ledger=[]
  for n,(cfg,stem,row,digest,view,_) in enumerate(passed,1):
   o.OUT=p; o.HASH=digest
   record=o.render(row,view[0],n,pdf,section=f'MISSION HARDWARE / CONFIGURATION {cfg}',total=len(passed),detail=view[1:])
   ledger.append(dict(record,source=f'../../{cfg}/{stem}.scad',sourceSha256=digest,drawingScope='Concept envelope or assembly selection'))
   isolated='parts/'+row[0]+'.scad'
   if (p/isolated).is_file(): ledger[-1]['partSource']=isolated
   mesh='parts/'+row[0]+'.stl'
   if (p/mesh).is_file(): ledger[-1]['mesh']=mesh
   # Individual vector pages are inside the PDF; avoid redundant stand-alone files.
   (p/record['svg']).unlink()
   del record['svg']
   del ledger[-1]['svg']
  pdf.save()
  (p/'index.json').write_text(json.dumps({'configuration':cfg,'drawings':ledger,'notExported':skipped+excluded},indent=2,ensure_ascii=False)+'\n')
  print(cfg, len(ledger), 'exported;',skipped,flush=True)
if __name__=='__main__':main()
