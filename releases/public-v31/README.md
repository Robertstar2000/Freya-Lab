# FREYA Mars Mission Lab · public release v31

**Live Lab:** https://freya-mars-mission-lab.tallman-equi-9130.chatgpt.site/

This is the complete, self-contained v31 static deployment, not a patch for the earlier Vite source. It includes the one-sided Config A probe chassis and component CAD, engineering/COTS catalogs, current requirements and trade reports, the eight ranked Critical trade studies, four bulk CAD downloads, the animations and simulators, and their numbered references. The CAD remains an inert concept and dry-fit baseline, not flight qualification.

- Public Site source revision: `ca67913e102da308883790a19f3b9642878176f6`
- Compressed release SHA-256: `e9ea638ef4f173f88ec47932b117566b54420ff9813040bfc4b9476e0ee948e3`
- Full requirements and trade PDFs are included under `dist/lab/r08/reference/` after extraction.
- Earlier repository source and integrated releases are unchanged.

## Open a local copy

From this release directory, with Python 3 installed:

```sh
python3 assemble.py
python3 -m http.server 8080 --directory site/dist
```

Open http://localhost:8080/lab/. The assembler verifies each archive part byte-for-byte and checks the whole compressed archive before extracting. The binary parts are ordinary Git objects, so no Git LFS or additional network download is required after cloning.
