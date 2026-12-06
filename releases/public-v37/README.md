# FREYA Mission Lab v37

This directory mirrors the public FREYA Mars Mission Lab static deployment for v37. It includes the 55-source audit and its linked requirements and review items, the FREYA Pitch image gallery, and the precursor propulsion trade, along with the existing Lab pages and downloadable assets.

## Open locally

Download or clone this directory with all the archive parts. Run:

```sh
python3 assemble.py
python3 -m http.server 8000 --bind 127.0.0.1 --directory site/dist
```

Open `http://127.0.0.1:8000/lab/`. Assembly checks every part and the complete archive against `manifest.json` before extracting. The original PowerPoint and private source documents are not in this release.

[Open the live Lab](https://freya-mars-mission-lab.tallman-equi-9130.chatgpt.site/)
