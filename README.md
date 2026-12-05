# FREYA Mission Lab

**Current integrated public Lab:** [Open the live Site](https://freya-mission-lab-r08.tallman-equi-9130.chatgpt.site/) or [assemble the complete static release from this repository](releases/integrated-2026-12-05/). The release includes the updated mission review, CAD & SCAD, both simulators, three-page abstract, and 28-source reference register.

## Earlier R08 source and archive

A conceptual Mars mission design lab. The **CAD & SCAD** tab opens the Config A R08 engineering library: assembly previews, OpenSCAD cutaways and exploded views, assembly and individual part drawings, and a sourcing register. R08 is the packaging review baseline, not a manufacturing or flight release. Existing pitch sources and later-config material are retained as prior content.

[Open the public FREYA Mission Lab](https://freya-mission-lab-r08.tallman-equi-9130.chatgpt.site/?view=scad)

[Watch the mobile-fitted R10 probe animation](https://freya-mission-lab-r08.tallman-equi-9130.chatgpt.site/?view=science#r10-walkthrough) in Science Sim → Probe Ops. This is an inert concept walkthrough; the public interactive simulator and engineering baseline remain R08.

## Run locally

Use a Node version supported by this project's Vite package. Install dependencies with `npm install`, then start the Lab with `npm run dev`, or run `npm run build` to create its static output. The first run pulls the R08 documents and mesh previews from the public Mission Lab into `public/r08/`. The tracked asset lock verifies every file by SHA-256. After a verified sync, ordinary builds need no additional network fetches for those files. To hydrate the assets separately, run `npm run sync:r08`.

The pitch presentation source is unchanged and is not one of the generated CAD assets.
