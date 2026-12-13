#!/usr/bin/env python3
"""Assembly-first CAD release: exact existing meshes and verified native exports."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import argparse, importlib.util, hashlib, json, tempfile, subprocess, struct
from reportlab.pdfgen import canvas
p=Path(__file__).with_name('build-probe-orthos.py')
spec=importlib.util.spec_from_file_location('draw',p)
o=importlib.util.module_from_spec(spec);spec.loader.exec_module(o)
base=o.BASE
catalog=[
 ('capsule','Capsule assembly','Heat shield, clamshell, mating ring, carrier and attached reentry module. The three views show installed envelopes.','capsule'),
 ('carrier','Carrier and release assembly','Roof, avionics and representative release station. See the installed carrier sheet for the complete three-/seven-probe pack.','carrier_release'),
 ('mortar','Parachute mortar assembly','Review cutaway of housing, flange and deployment pack. A cutaway is not a printable assembly.','mortar_cutaway'),
 ('probe','Probe assembly','Seated probe cutaway preserves the master animation layout. The companion section PDF explains the moving mechanisms.','probe'),
 ('carousel','Carousel assembly','Fourteen preloaded vessels, separate bottom piezos, and one empty parking slot. Service frame solid is a separate release.','carousel_assembly'),
 ('head','Probe head assembly','Top-hat crown, antenna groove, chute and shrouds, battery bay and dry avionics; the removable crown print is listed separately.','head_assembly'),
 ('reentry-module','Detached reentry module','Installed concept structure and avionics envelopes, not a flight-qualified assembly or procurement model.','reentry_module'),
]
def render(item,cfg,out,temp,compiled):
 id,title,desc,stem=item
 folder=out/cfg
 root=base/cfg
 old=root/(stem+'.scad');mesh=root/(stem+'.stl')
 q=old
 if stem in ('carousel_assembly','head_assembly'):
  q=folder/(stem+'.scad');mesh=q.with_suffix('.stl')
  prefix=(root/'probe.scad').read_text().split('if(view=="plan")')[0]
  shape='rotor();' if id=='carousel' else 'crown_stowage(); upper_power_hardware(); auger_motor_mount();'
  if id=='head':
   shape+='\nintersection(){ union(){shell_half(-1);shell_half(1);} translate([-60,-60,shoulder_z]) cube([120,120,100]);}'
  q.write_text('// Installed assembly view, not the print-only part.\n'+prefix+'\n'+shape+'\n')
  check=subprocess.run(['openscad','--hardwarnings','--export-format','binstl','-o',str(mesh),str(q)],capture_output=True,text=True,timeout=110)
  if check.returncode and mesh.exists():mesh.unlink()
 elif id=='capsule':
  # Exact multipart installed shell + carrier geometry, with each source solid
  # separate. This does not stand in for the complete pre-entry vehicle model.
  bins=compiled/'release/mission-drawings'/cfg/'parts'
  names=('tps','backshell-assembly','seat-ring','stowed-carrier')
  chunks=[(bins/(x+'.stl')).read_bytes() for x in names]
  deck=folder/'parts'
  deck_ids=('deck-base','deck-carrier-seat','deck-shelf','deck-fasteners','deck-webs','deck-boards')
  have_deck=all((deck/(k+'.stl')).exists() for k in deck_ids)
  if have_deck:chunks.extend((deck/(k+'.stl')).read_bytes() for k in deck_ids)
  counts=[struct.unpack_from('<I',d,80)[0] for d in chunks]
  assert all(len(d)==84+50*n and n for d,n in zip(chunks,counts))
  mesh=folder/'capsule-entry-assembly.stl'
  mesh.write_bytes(b'FREYA multipart entry capsule envelope'.ljust(80,b' ')+struct.pack('<I',sum(counts))+b''.join(x[84:] for x in chunks))
  q=folder/'capsule-entry-assembly.scad'
  prefix=old.read_text().split('module capsule_assembly()',1)[0]
  q.write_text('// Installed envelope. Separate components; not a boolean-unioned print.\n'+prefix+
   '\nsla561v_heat_shield();\nss_clamshell_backshell_2pc();\ncf_top_cover_mating_ring();\ncarrier_and_stowed_probes();\n'+
   ('cf_avionics_and_heat_shield_support_deck();\n' if have_deck else ''))
  desc=('Heat shield, backshell, top ring, detailed internal deck and stowed carrier. Detached reentry module indexed separately.' if have_deck else
   'Exact heat shield, backshell, top ring and stowed carrier envelopes. Detached module and internal deck are indexed separately.')
 elif not mesh.is_file():
  ready=compiled/f'{stem}-{cfg}.stl'
  status=compiled/f'{stem}-{cfg}.status'
  if ready.is_file() and status.is_file() and status.read_text().strip()=='0':
   mesh=folder/(stem+'.stl')
   mesh.write_bytes(ready.read_bytes())
 rel=lambda x: Path('../../'+cfg+'/'+x.name).as_posix() if x.parent==root else x.name
 record={'id':id,'name':title,'note':desc,'source':rel(q),'sourceSha256':hashlib.sha256(q.read_bytes()).hexdigest()}
 if id=='capsule':
  record['fullSource']=rel(old)
  record['meshNote']='Multipart 1:1 entry assembly; not a fused or print-ready mesh.'
 detail_pdf=folder/(id+'-three-view.pdf')
 doc=canvas.Canvas(str(detail_pdf),pagesize=(o.W,o.H),invariant=True)
 doc.setTitle(f'FREYA {title}, Configuration {cfg}')
 row=(id,title,desc,'')
 if mesh.is_file():
  curves,edges,scope,err=o.detailed(row,temp,existing=mesh)
  if not edges: raise ValueError((id,err))
  record.update(mesh=rel(mesh),meshSha256=hashlib.sha256(mesh.read_bytes()).hexdigest())
 else:
  # If an assembly cannot be converted to a verified solid, use a genuine
  # native projection, not a schematic labeled as a mesh.
  source=q.read_text()
  if stem=='capsule':
   source=source.split('if (section_cut) {')[0]
   shape='capsule_assembly();'
  elif stem=='reentry_module':
   detail_pdf.unlink(missing_ok=True)
   record['unavailable']='Full assembly STL not verified. Open the original source and separately released component sheets below.'
   return record
  else:
   raise RuntimeError(f'{cfg}: missing expected mesh {mesh}')
  try:
   edges=None;scope=None
   curves=o.create((id,title,desc,shape),temp,model=source,step=3500)
  except Exception as exc:
   detail_pdf.unlink(missing_ok=True)
   record['unavailable']='Whole-assembly export not verified. Use the native source and component sheets.'
   return record
  record['unavailable']='Full-assembly STL not verified. Use the native source and individual component models.'
 o.OUT=folder;o.HASH=record['sourceSha256']
 drawing=o.render(row,curves,1,doc,section=f'ASSEMBLY REVIEW / CONFIGURATION {cfg}',total=1,detail=(edges,scope))
 doc.save()
 record.update(drawing=detail_pdf.name,preview=drawing['svg'],drawingDetail=drawing['drawingDetail'])
 return record

def work(item,c,out,compiled):
 with tempfile.TemporaryDirectory() as d: return render(item,c,out,Path(d),compiled)
def main():
 cli=argparse.ArgumentParser();cli.add_argument('--output',type=Path,required=True);cli.add_argument('--compiled',type=Path,required=True);cli.add_argument('--config',choices=['A','B'],required=True);cli.add_argument('--only',choices=[r[0] for r in catalog])
 a=cli.parse_args(); c=a.config
 (a.output/c).mkdir(parents=True,exist_ok=True)
 # o.OUT/HASH mutable in the sheet writer; keep one config per process
 # and draw sequentially so credits, names and source hashes remain exact.
 entries=[]
 for i in catalog:
  if a.only and i[0]!=a.only: continue
  r=work(i,c,a.output,a.compiled);entries.append(r);print(c,i[0],r.get('drawingDetail'),r.get('mesh'),r.get('unavailable'),flush=True)
 target=a.output/c/'index.json'
 if a.only:entries=[entries[0] if r['id']==a.only else r for r in json.loads(target.read_text())]
 target.write_text(json.dumps(entries,indent=2)+'\n')
if __name__=='__main__':main()
