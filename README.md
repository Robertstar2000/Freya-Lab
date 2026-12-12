# FREYA Mars Mission Engineering Lab

Current engineering workspace for the planned 2029 FREYA precursor and proposed 2031 follow-on. The December 10, 2026 pitch governs mission allocations; the December 12 14-vial baseline weighs during fill, then reseals, releases isolated medium and mixes before MEMS pressure monitoring.

- Use **Mission** for governing allocations and **Mission Sim** for modeled flight and the continuous post-impact science animation.
- Use **Requirements Spec** for the current register, evidence, open verification gates, and PDF/CSV/JSON.
- Use **CAD & SCAD** for generated files tied to identified OpenSCAD sources. Concepts and exported meshes are not hardware qualification.
- Use **Flight & Trades** for current design decisions and modeled versus open margins.

## Develop and test

Use Node.js 24 or newer. Run `npm ci`, then `npm run dev`, `npm run lint`, `npm test`, or `npm run build`. The static output is `dist/`; no client secret or API key is required.

See the CAD download manifest and its generator for provenance and export limitations.

## 14-vial probe baseline

The December 12 revision replaces the active carousel with 14 independently sealed wedge vessels and updates the CAD downloads and pressure simulation. The Mission Lab trade study records the 10 mm shell assumption, the stationary auger sleeve, and the open shock, mass and sample-access gates. The pressure response is illustrative and is not a life-detection claim. The original mission pitch is a historical source.

### Probe drawing library

Open **CAD & SCAD → Motion and subcomponent drawings**. The motion sheet records the commanded 40 mm auger stroke (8 shaft turns/mm), lid lift, and 14-position indexing; sheet 2 details the fixed scraper, fill and weigh, brush, and seal motions. Both sheets are schematics, not interference or validation results. The component index links individual front, right-side and top sheets and the complete PDF. The component geometry is projected from the common active OpenSCAD source. Build the assets with `python scripts/build-probe-kinematics.py` and `python scripts/build-probe-orthos.py`.
