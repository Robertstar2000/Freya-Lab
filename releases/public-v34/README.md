# FREYA Mars Mission Lab · public release v34

This is the complete v34 static deployment of the [public FREYA Mars Mission Lab](https://freya-mars-mission-lab.tallman-equi-9130.chatgpt.site/). It includes the revised Config A probe and its CAD, drawings, and nominal fit evidence, plus the updated numbered references and relevant section links. It retains the browser bulk-download Save As workflow, current technical requirements, trade studies and simulators.

The longer head has a 25 mm recessed register, offset auger passage, and six matching radial head/body mounting locations. The body is shortened so the stowed probe remains 300 mm overall. See the installed-fit JSON for what was checked; a dry geometry pass is not flight, release, fabrication or load qualification.

## Serve the exact static files locally

From this release directory:

```sh
python3 assemble.py
python3 -m http.server 8080 --directory site/dist
```

Open http://localhost:8080/lab/. The assembler checks all parts and the combined SHA-256. No Git LFS or external fetch is needed after cloning. The previous releases and the original Vite project remain intact.
