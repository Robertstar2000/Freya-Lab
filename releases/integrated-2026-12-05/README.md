# FREYA Mission Lab — integrated public release

This directory contains the **complete static deployment**, including the master Mission review, three-page abstract, CAD and OpenSCAD library, mission and probe demonstrators, requirements, and the numbered bibliography. The public release omits access-restricted mailbox and workspace links.

- Live Site: https://freya-mission-lab-r08.tallman-equi-9130.chatgpt.site/
- References: https://freya-mission-lab-r08.tallman-equi-9130.chatgpt.site/lab/index.html?view=reference

## Run locally

From this directory, with Git and Python 3 installed:

```sh
python3 assemble.py
python3 -m http.server 8080 --directory site
```

Then open http://localhost:8080. The component directories are kept together in this verified deployment artifact. The binary parts below are ordinary Git blobs, not Git LFS pointers; no external asset download or access token is needed. Project engineering is conceptual, not a fabrication or flight release. Historical model outputs and prototype meshes are not acceptance evidence.

The preceding repository source and public archive remain available; this release does not rewrite their history.
