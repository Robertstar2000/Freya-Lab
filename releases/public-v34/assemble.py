"""Verify and assemble the exact static FREYA v34 deployment."""
from pathlib import Path, PurePosixPath
import hashlib
import json
import os
import shutil
import tarfile
import tempfile

here = Path(__file__).resolve().parent
manifest = json.loads((here / "manifest.json").read_text())
target = here / "site"
if target.exists():
    raise SystemExit("Move the existing site/ directory aside before rebuilding.")
with tempfile.TemporaryDirectory(prefix="freya-", dir=here) as scratch:
    tmp = Path(scratch)
    archive = tmp / "release.tar.gz"
    output = tmp / "site"
    output.mkdir()
    digest = hashlib.sha256()
    with archive.open("wb") as assembled:
        for entry in manifest["parts"]:
            chunk = (here / entry["file"]).read_bytes()
            if len(chunk) != entry["bytes"] or hashlib.sha256(chunk).hexdigest() != entry["sha256"]:
                raise SystemExit("Invalid or incomplete archive part: " + entry["file"])
            assembled.write(chunk)
            digest.update(chunk)
    if digest.hexdigest() != manifest["archive_sha256"]:
        raise SystemExit("Full archive digest did not match the published release.")
    with tarfile.open(archive, "r:gz") as tar:
        for member in tar:
            p = PurePosixPath(member.name)
            if p.is_absolute() or not p.parts or ".." in p.parts or p.parts[0] not in (".openai", "dist"):
                raise SystemExit("Unexpected archive path: " + member.name)
            dest = output / Path(*p.parts)
            if member.isdir():
                dest.mkdir(parents=True, exist_ok=True)
                continue
            if not member.isfile() or dest.exists():
                raise SystemExit("Unexpected archive entry: " + member.name)
            dest.parent.mkdir(parents=True, exist_ok=True)
            with tar.extractfile(member) as src, dest.open("xb") as dst:
                shutil.copyfileobj(src, dst)
    if not (output / "dist/lab/index.html").is_file():
        raise SystemExit("Incomplete public Lab output.")
    os.rename(output, target)
print("Verified FREYA v34 is ready in site/dist/.")
