"""Rebuild the exact published dist. Usage: python releases/public-v59/assemble.py OUTPUT."""
from pathlib import Path
import hashlib,json,io,tarfile,sys
here=Path(__file__).resolve().parent
out=Path(sys.argv[1]).resolve()
out.mkdir(parents=True,exist_ok=True)
if any(out.iterdir()):raise SystemExit('Use an empty output folder.')
d=json.loads((here/'manifest.json').read_text())
old=here.parent/'public-v47'
prev=json.loads((old/'manifest.json').read_text())
sha=lambda b:hashlib.sha256(b).hexdigest()
def combine(root,parts):
 chunks=[]
 for a in parts:
  b=(root/a['file']).read_bytes()
  assert len(b)==a['bytes'] and sha(b)==a['sha256'], a['file']
  chunks.append(b)
 return b''.join(chunks)
old_blob=combine(old,prev['parts'])
assert sha(old_blob)==d['base_archive_sha256']
with tarfile.open(fileobj=io.BytesIO(old_blob),mode='r:gz') as z:z.extractall(out,filter='data')
root=out/'dist'
for s in d['deleted_paths']:(root/s).unlink()
new_blob=combine(here,d['parts'])
assert sha(new_blob)==d['delta_sha256']
with tarfile.open(fileobj=io.BytesIO(new_blob),mode='r:xz') as z:z.extractall(out,filter='data')
live={i.relative_to(root).as_posix():sha(i.read_bytes()) for i in root.rglob('*') if i.is_file()}
assert live==d['final_files_sha256'], 'Final file set or SHA-256 mismatch'
print('Verified exact FREYA public v59 mirror:',len(live),'files at',root)
