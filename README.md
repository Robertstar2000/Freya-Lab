# FREYA Mars Mission Engineering Lab

Current engineering workspace for the planned 2029 FREYA precursor and proposed 2031 follow-on. The December 10, 2026 pitch governs mission allocations; the current probe workflow weighs during fill, then reseals and mixes before MEMS pressure monitoring.

- Use **Mission** for governing allocations and **Mission Sim** for modeled flight and the continuous post-impact science animation.
- Use **Requirements Spec** for the current register, evidence, open verification gates, and PDF/CSV/JSON.
- Use **CAD & SCAD** for generated files tied to identified OpenSCAD sources. Concepts and exported meshes are not hardware qualification.
- Use **Flight & Trades** for current design decisions and modeled versus open margins.

## Develop and test

Use Node.js 24 or newer. Run `npm ci`, then `npm run dev`, `npm run lint`, `npm test`, or `npm run build`. The static output is `dist/`; no client secret or API key is required.

See the CAD download manifest and its generator for provenance and export limitations.
