#!/usr/bin/env python3
"""Use the native installed probe bodies, each compiled separately for review."""
import argparse, subprocess, struct, tempfile
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
p=Path(__file__).resolve().parents[1]/'public/assets/current-cad'
def main():
 ap=argparse.ArgumentParser();ap.add_argument('--output',type=Path,required=True);a=ap.parse_args();out=a.output
 out.mkdir(parents=True,exist_ok=True)
 master=(p/'A/probe.scad').read_text()
 assert master==(p/'B/probe.scad').read_text()
 common=master.split('if(view=="plan")')[0]
 shapes=['nose_and_auger();','drive_and_bearings(false);','auger_motor_mount();','sample_tools();']
 with tempfile.TemporaryDirectory() as d:
  def mesh(i):
   model=Path(d)/f'group-{i}.scad';target=model.with_suffix('.stl')
   model.write_text(common+'\n'+shapes[i]+'\n')
   subprocess.run(['openscad','--hardwarnings','--export-format','binstl','-o',str(target),str(model)],timeout=80,check=True,capture_output=True)
   return target.read_bytes()
  with ThreadPoolExecutor(max_workers=4) as ex: bodies=list(ex.map(mesh,range(len(shapes))))
 refs=['A/probe_shell_a.stl','A/probe_shell_b.stl','A/probe_power.stl',
       'probe-drawings/parts/rotor.stl','probe-drawings/parts/lid-ring.stl','probe-drawings/parts/crown-stowed.stl']
 bodies += [(p/name).read_bytes() for name in refs]
 num=0
 for b in bodies:
  n=struct.unpack_from('<I',b,80)[0];assert n and len(b)==84+50*n;num+=n
 name=out/'probe-assembled.stl'
 name.write_bytes(b'FREYA native complete probe - multipart review geometry'.ljust(80,b' ')+struct.pack('<I',num)+b''.join(b[84:] for b in bodies))
 (out/'probe-assembled.scad').write_text(master.replace('view="section";','view="assembled";'))
 print(num,'triangles from ten exact modeled groups; multipart, not fused',flush=True)
if __name__=='__main__':main()
