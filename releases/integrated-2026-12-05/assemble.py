"""Verify and unpack the complete public FREYA Lab static release."""
from pathlib import Path, PurePosixPath
import hashlib
import shutil
import sys
import tempfile
from zipfile import ZipFile

HERE = Path(__file__).resolve().parent
OUT = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else HERE / 'site'
ARCHIVE = 'FREYA-Public-Lab.zip'
PART = ARCHIVE + '.part-'
rows = [line.split(None, 1) for line in (HERE / 'SHA256SUMS').read_text().splitlines() if line.strip()]
sums = {p: sha for sha, p in rows}
parts = sorted(p for p in sums if p.startswith(PART))
assert parts == [f'{PART}{i:03d}' for i in range(len(parts))] and parts
if OUT.exists() or OUT == HERE:
    raise SystemExit(f'Choose a new output directory: {OUT}')
with tempfile.TemporaryDirectory() as tmp:
    package = Path(tmp) / ARCHIVE
    with package.open('wb') as dst:
        for name in parts:
            data = (HERE / name).read_bytes()
            if hashlib.sha256(data).hexdigest() != sums[name]:
                raise SystemExit(f'Checksum mismatch: {name}')
            dst.write(data)
    with package.open('rb') as src:
        h = hashlib.sha256()
        for chunk in iter(lambda: src.read(1024 * 1024), b''):
            h.update(chunk)
        if h.hexdigest() != sums[ARCHIVE]:
            raise SystemExit('Reconstructed ZIP checksum did not match')
    with ZipFile(package) as z:
        for i in z.infolist():
            parts_in_path = PurePosixPath(i.filename).parts
            if not parts_in_path or '..' in parts_in_path or i.filename.startswith('/') or '\\' in i.filename or ((i.external_attr >> 16) & 0o170000) == 0o120000:
                raise SystemExit(f'Unexpected path in release: {i.filename}')
        OUT.mkdir(parents=True)
        z.extractall(OUT)
print(f'Verified and assembled {OUT}')
