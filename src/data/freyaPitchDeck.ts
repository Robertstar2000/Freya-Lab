import type { ActiveWorkspaceView, FlightSubTab, ScienceSubTab } from '../context/FreyaContext';
import type {
  FlightSimulationResult,
  FreyaSimulationState,
  SyncedRequirementResult,
} from '../types/freya';
import { createDefaultLocInputs, evaluateLabOnChip } from '../physics/labOnChipModel';
import { COTS_PWB_CATALOG } from '../utils/cotsPwbAssets';

export interface PitchSlideStat {
  label: string;
  value: string;
  sublabel?: string;
}

export interface PitchSlideAction {
  label: string;
  view: ActiveWorkspaceView;
  scienceSubTab?: ScienceSubTab;
  flightSubTab?: FlightSubTab;
}

export interface PitchSlideImage {
  src: string;
  caption: string;
  dims: string;
  massLabel: string;
}

export interface PitchSlideSpec {
  number: number;
  code: string;
  sectionTag: string;
  title: string;
  subtitle: string;
  leadStatement: string;
  keyStats: PitchSlideStat[];
  bullets: { heading: string; detail: string }[];
  comparisonTable?: {
    headers: string[];
    rows: string[][];
  };
  images?: PitchSlideImage[];
  presenterNotes: string;
  sourceAuthority: string;
  action?: PitchSlideAction;
}

export interface PitchDeckMetadata {
  artifactFilename: string;
  revisionLabel: string;
  specAuthority: string;
  slideCountLabel: string;
  targetVehicleSummary: string;
}

export function buildFreyaPitchDeck(
  state: FreyaSimulationState,
  sim: FlightSimulationResult,
  syncedRequirements: SyncedRequirementResult[]
): { meta: PitchDeckMetadata; slides: PitchSlideSpec[] } {
  const cfg = state.configKey;
  const m = state.mission;
  const d = sim.scadDerived;
  const mb = sim.massBudget;
  const loc = evaluateLabOnChip(createDefaultLocInputs(), state, sim);
  const duricrust = sim.penetration[1];
  const scadPass = d.assertions.filter((a) => a.passed).length;
  const srsPass = syncedRequirements.filter((r) => r.liveStatus === 'PASS').length;
  const srsConfirmed = syncedRequirements.filter(
    (r) => r.disposition.solutionStatus === 'confirmed'
  ).length;
  const srsProvisional = syncedRequirements.filter(
    (r) => r.disposition.solutionStatus === 'provisional'
  ).length;

  const probeCbeG = Math.round(mb.probeSumCbeKg * 1000);
  const probeMgaG = Math.round(mb.probeSumAllocatedKg * 1000);
  const peakDecelG = sim.entry?.peakDecelG ?? 0;
  const tpsResidualMm = sim.thermalSoak?.minRemainingMm ?? 0;
  const extractionMach = sim.entry?.extractionMach ?? 0;
  const extractionQPa = sim.entry?.extractionQPa ?? 0;

  const meta: PitchDeckMetadata = {
    artifactFilename: 'FREYA_Pitch_V12.pptx',
    revisionLabel: 'Rev 12 · Live Lab Synchronized',
    specAuthority: 'FDS-001 Rev 0.9 / FREYA-SRS-FDS001-R12',
    slideCountLabel: '10 Mission Slides + References Plate',
    targetVehicleSummary:
      cfg === 'A'
        ? `Config A · Late-2028 Precursor (1 × ${m.wetKg.toFixed(1)} kg vehicle · ${m.count} probes)`
        : `Config B · 2031 Science Fleet (2 × ${m.wetKg.toFixed(1)} kg vehicles · ${m.count * 2} probes total)`,
  };

  const slides: PitchSlideSpec[] = [
    {
      number: 1,
      code: 'SLIDE 01',
      sectionTag: 'MISSION THESIS · OVERVIEW',
      title: 'FREYA: Subsurface Mars Astrobiology Penetrator Network',
      subtitle:
        'Multi-point 2–5 cm regolith sampling & unambiguous carbon/hydrogen fixation vs. abiotic oxidant verification inside a 20 kg / 50 kg rideshare envelope',
      leadStatement:
        'FREYA replaces single-site flagship dependency with a modular 70° sphere-cone delivery capsule carrying 3 (Config A, 2028) or 7 (Config B, 2031) autonomous ~2 kg penetrator probes engineered to test whether shallow Martian regolith hosts active chemolithoautotrophic biochemistry.',
      keyStats: [
        {
          label: 'Active Vehicle',
          value: `Config ${cfg}`,
          sublabel: cfg === 'A' ? 'Late-2028 Precursor' : '2031 Science Vehicle',
        },
        {
          label: 'Vehicle Wet Mass',
          value: `${m.wetKg.toFixed(1)} kg`,
          sublabel: `Realloc ${mb.reallocatedTotalWithMgaKg.toFixed(2)} kg (+20% MGA)`,
        },
        {
          label: 'Probe Mass (CBE / +MGA)',
          value: `${probeCbeG} / ${probeMgaG} g`,
          sublabel: `vs ${Math.round(m.probeKg * 1000)} g SRS target`,
        },
        {
          label: 'Penetrator Array',
          value: `${m.count} Probes`,
          sublabel: cfg === 'B' ? '2 vehicles = 14 sites' : '3 independent sites',
        },
      ],
      bullets: [
        {
          heading: 'Targeted Scientific Question',
          detail:
            'Directly resolves the 1976 Viking ambiguity by pairing dual-radiotracer anabolic fixation (14CO2/14CO & 3H2/3H2O) with HCl carbonate deconvolution, 100 nm hydrophobic/hydrophilic extraction, and a 5-channel abiotic oxidant screen.',
        },
        {
          heading: 'Coupled Two-Phase Architecture',
          detail:
            'Late-2028 Config A (1 vehicle × 20 kg, 3 probes) validates entry, drogue extraction, harpoon emplacement, Lab-on-Chip fluidics, and UHF relay prior to the 2031 Config B fleet (2 vehicles × 50 kg, 14 probes total).',
        },
        {
          heading: 'Passive Entry + Harpoon Emplacement',
          detail:
            'Jettisonable equilateral Tri-Truss Reentry Module handles de-orbit & attitude; passive 70° sphere-cone decelerates; Carrier-OD Integrated-Top Pancake Mortar extracts carrier; monolithic R=50 mm steel harpoon fins lock each probe during drilling.',
        },
      ],
      presenterNotes:
        'Open by framing FREYA as a high-leverage astrobiology network rather than a miniaturized rover: distributed shallow-subsurface sampling paired with modern radiotracer + SiPM + microfluidic controls closes the chemical gaps left by Viking and Phoenix.',
      sourceAuthority: 'FREYA_Pitch_V12.pptx · Abstract & FR-MIS-001',
      action: { label: 'Open Live Mission Sim', view: 'mission' },
    },
    {
      number: 2,
      code: 'SLIDE 02',
      sectionTag: 'SCIENCE RATIONALE · TARGET ZONE',
      title: 'Why 2–5 cm Subsurface & Why Distributed Penetrators',
      subtitle:
        'Diurnal thermal cycling, perchlorate kinetics, and regional spatial diversity drive FREYA toward shallow-skin access across multiple sites',
      leadStatement:
        'Review of InSight HP3 thermal attenuation and Steven Benner’s NITLS analysis shifts priority from deep 1.5 m frozen regolith to the diurnally warmed 2–5 cm near-surface skin where transient brine films can support slow metabolism.',
      keyStats: [
        {
          label: 'Target Sample Zone',
          value: '2 – 5 cm',
          sublabel: '50 mm axial auger below steel nose',
        },
        {
          label: 'Duricrust Penetration',
          value: `${(duricrust.ponceletDepthM * 100).toFixed(1)} cm`,
          sublabel: `@ ${duricrust.impactSpeedMps.toFixed(1)} m/s (${duricrust.peakDecelG.toFixed(0)} g₀)`,
        },
        {
          label: 'IMPRESS Reference',
          value: 'Ø50 mm / 2 kg',
          sublabel: 'Spacek et al. 2026 baseline lineage',
        },
        {
          label: 'Zero Autonomous Claims',
          value: 'Raw Return',
          sublabel: 'Earth peer-review interpretation',
        },
      ],
      bullets: [
        {
          heading: 'Perchlorates Do Not Sterilize Cold Regolith',
          detail:
            'Per Benner NITLS note (f) & Phoenix data, perchlorate oxidation of organics is kinetically negligible at Martian temperatures; extant organics and potential halophilic microbes can coexist.',
        },
        {
          heading: 'Shallow Diurnal Thermal Skin Advantage',
          detail:
            'Thermal skin depth is ~3.2 cm per sol (InSight HP3). Unlike perpetually frozen deep strata (−55 °C to −120 °C), 2–5 cm regolith experiences daily temperature cycling and elevated local water activity.',
        },
        {
          heading: 'Distributed Penetrators vs. Single-Site Risk',
          detail:
            'Independent probes with autonomous power, ultrasonic mass proof, Lab-on-Chip payloads, and coiled rabbit-ear UHF antennas eliminate single-point science loss if a local rock or duricrust patch blocks one landing point.',
        },
      ],
      comparisonTable: {
        headers: ['Benchmark Case', 'Impact Speed', 'Target Depth', 'FREYA Design Lesson'],
        rows: [
          ['Viking 1 & 2 (1976)', 'Soft land', '0–10 cm scoop', '70° SLA-561V EDL + oxidant false-positive controls mandatory'],
          ['Phoenix (2008)', 'Soft land', '0–5 cm trench', '0.4–0.6 wt% perchlorates require HCl purge & OX-1..5 screen'],
          ['InSight HP3 (2018)', 'Hammer mole', 'Blocked shallow', 'Cohesive duricrust demands hard steel nose + harpoon stability'],
          ['Deep Space 2 (1999)', '190 m/s (lost)', '0.6 m target', 'Drive FREYA drogue speed control, carrier beacon & 1.4x shock test'],
          ['IMPRESS (2026)', '115 m/s plan', '0.2–1.0 m', '2 kg penetrator mass class; drop tests remain open qualification'],
        ],
      },
      presenterNotes:
        'Emphasize the engineering pivot captured in the Expert Review Addendum and Rev 12: 1.5 m burial is no longer forced for biology; instead, 50 mm auger extraction below the embedded harpoon head directly reaches the 2–5 cm horizon with ultrasonic mass confirmation.',
      sourceAuthority: 'Benner 2026-11-12 NITLS Note (f) · Expert Addendum · Heritage Benchmarks',
      action: { label: 'Inspect Penetration & Soils', view: 'science', scienceSubTab: 'hardware' },
    },
    {
      number: 3,
      code: 'SLIDE 03',
      sectionTag: 'SCIENCE OPTION A · PITCH SLIDE 3',
      title: 'Benner NITLS Assay: Wet Incubation & Differential Extraction',
      subtitle:
        'Dual-radiotracer carbon & hydrogen fixation paired with HCl carbonate purge, 100 nm polar/lipid partitioning & 5-channel oxidant photometry',
      leadStatement:
        'Pitch Slide 3 defines the primary astrobiology chemistry pathway derived from Steven Benner’s 2-page NITLS outline: separate biotic reductive anabolism from abiotic carbonate precipitation and soil-oxidant reactivity using hydrophobic-to-hydrophilic 3H/14C isotope enrichment.',
      keyStats: [
        {
          label: 'Aliquot & Incubation',
          value: '~1.0 g · 0–5 °C',
          sublabel: 'Dark · 6–8 mbar Mars ambient',
        },
        {
          label: 'Tracers (Sec. g/h/i)',
          value: '14CO2/CO · 3H2/H2O',
          sublabel: '+ unlabeled CO/H2 nutrient boost',
        },
        {
          label: 'Carbonate Clearance',
          value: '≥ 99.4% HCl',
          sublabel: 'Unlabeled flush + pH < 2 purge',
        },
        {
          label: 'Lipid Biomarker Signal',
          value: '3H / 14C Ratio',
          sublabel: 'Toluene hydrophobic vs H2O polar',
        },
      ],
      bullets: [
        {
          heading: '100 nm Filter Partitioning (NITLS Sec. b & Step 5)',
          detail:
            'After HCl removes abiotic mineral (bi)carbonates, filtered extracts separate water-soluble polar metabolites (water ± detergent) from hydrogen-rich membrane lipids (toluene ± surfactant or scintillation solvent); higher 3H/14C in oil fractions signals active reductive anabolism.',
        },
        {
          heading: 'SiPM Solid-Scintillator Pulse-Height Spectroscopy (Sec. j & k)',
          detail:
            'EJ-200 / CsI(Tl) wafers coupled directly to 3×3 mm SiPMs cooled near 0–5 °C (cutting dark count ~5x vs 21 °C) discriminate 18.6 keV beta- (3H) from 156 keV beta- (14C) with calibrated spillover uncertainty.',
        },
        {
          heading: '5-Channel Optical Oxidant Context Screen (Sec. m)',
          detail:
            'Microfluidic optical cells measure TiSO4 (410 nm H2O2), FOX (560 nm total peroxides), NBT (560 nm O2- absorbance), Hydroethidine (580 nm O2- specific fluorescence), and Rhodazine D / Indigo Carmine (555 nm dissolved O2).',
        },
      ],
      presenterNotes:
        'Walk step-by-step through why Slide 3 solves the Viking ambiguity: Viking could not separate abiotic mineral adsorption or peroxide decomposition from lipid biosynthesis. FREYA adds both the HCl carbonate purge and polar/nonpolar 3H/14C ratio plus explicit T6 no-soil/killed and T7 calibration standards.',
      sourceAuthority: 'FREYA_Pitch_V12.pptx Slide 3 · Benner 2026-11-12 NITLS Sec. (g)–(m)',
      action: { label: 'Run Science Assay Sim', view: 'science', scienceSubTab: 'assay' },
    },
    {
      number: 4,
      code: 'SLIDE 04',
      sectionTag: 'SCIENCE OPTION B · PITCH SLIDE 4 & LOC BOUNDARY',
      title: 'Sealed Dry Gas-Trap Option & 5-Module Lab-on-Chip Allocation',
      subtitle:
        'Non-interchangeable dry 0.25 cm³ baseline (-10 to 0 °C, 1–5 sols) vs. wet extraction, partitioned across on-chip optics/SiPMs and external mechanics',
      leadStatement:
        'Pitch Slide 4 preserves a zero-added-water sealed gas-trap alternative at −10 to 0 °C while the Rev 12 Lab-on-Chip subsystem handles ~35–40% of analytical tasks (15 optical cells + 5 digital SiPM counters = 30.25 g) strictly downstream of macro augers and 100 nm particulate barriers.',
      keyStats: [
        {
          label: 'Slide 4 Dry Gas-Trap',
          value: '0.25 cm³ · Dry',
          sublabel: '−10 to 0 °C · 1–5 sols dark',
        },
        {
          label: 'Lab-on-Chip Array',
          value: '5 × 6.05 g Chips',
          sublabel: `${loc.totalChipMassG.toFixed(2)} g total (${loc.probeMassPct.toFixed(2)}% probe)`,
        },
        {
          label: 'Optical Micro-Cells',
          value: '15 Ch · 12.57 µL',
          sublabel: '3 cells/chip · I2C 0x10..0x14',
        },
        {
          label: 'LoC Duty Power',
          value: '355 mW Active',
          sublabel: `${loc.averagePowerMw.toFixed(2)} mW avg @ 1% duty`,
        },
      ],
      comparisonTable: {
        headers: ['Trade Dimension', 'Slide 3 · Wet Extraction (Benner)', 'Slide 4 · Sealed Dry Gas-Trap', 'Governing Hardware / SRS'],
        rows: [
          ['Sample Quantity', '~1.0 g regolith per test vessel', '0.25 cm³ regolith per vessel', 'Helical auger + 7-tube carousel + ultrasonic mass sensor (FR-MIS-028)'],
          ['Water / Solvents', 'Trace 3H2O, post-HCl purge, H2O / toluene', 'Zero added water; dry headspace', 'Isolated PTFE tubing + 100 nm filters; T6/T7 isolated (FR-BIO-002)'],
          ['Thermal & Pressure', '0 to +5 °C · 6–8 mbar Mars ambient', '−10 to 0 °C · sealed dry headspace', 'Light-tight 3D-CF gaskets + P/T sensor on every LoC (FR-PRB-HW-004)'],
          ['Duration & Energy', '~68 h incubation + 4 h extract inside 72 h', '1–5 sols (24.7–123.3 h) continuous', '20 Wh bus w/ 4 Wh ring-fenced UHF downlink reserve (FR-MIS-010)'],
          ['LoC Responsibility', '15 optical oxidant cells + 5 SiPM beta counters', 'Direct headspace + cold/CO2 trap beta counts', '35–40% on-chip; soil, auger, HCl & 100 nm filter off-chip (FR-PRB-HW-010)'],
        ],
      },
      images: [
        {
          src: COTS_PWB_CATALOG.loc_cartridge.imageUrl,
          caption: 'Lab-on-Chip Gas Cartridge w/ Barbed Inlet & 3D-CF SiPM Clamp',
          dims: '30 × 12 × 9.2 mm (5× per probe)',
          massLabel: '6.05 g/chip · 30.25 g array',
        },
      ],
      bullets: [
        {
          heading: 'Why Raw Soil Never Enters the Lab-on-Chip',
          detail:
            'Basaltic Martian dust clogs 0.6 × 0.6 mm microchannels immediately. Macro drilling, ultrasonic weighing, HCl acidification, and 100 nm particulate filtration happen inside the 7-tube carousel so only particle-free gas or filtrate reaches the chips.',
        },
      ],
      presenterNotes:
        'Highlight two critical engineering rules from current-specification.json: (1) never mix Slide 3 water/temperature assumptions into Slide 4 dry-assay baselines without an explicit trade, and (2) raw calibrated intensities, absorbances, and pulse-height counts are buffered on-board without autonomous life verdicts.',
      sourceAuthority: 'FREYA_Pitch_V12.pptx Slide 4 · LOC_SPEC · FR-BIO-001..011',
      action: { label: 'Inspect Lab-on-Chip Subsystem', view: 'science', scienceSubTab: 'loc' },
    },
    {
      number: 5,
      code: 'SLIDE 05',
      sectionTag: 'FLIGHT VEHICLE · REV 12 CAD LOCK',
      title: 'Entry Vehicle & Separation Hardware (OpenSCAD Rev 12)',
      subtitle:
        'Equilateral Tri-Truss Reentry Module, 2× 180° ultra-thin SS clamshell, flush 3D-CF mating ring, glued honeycomb deck & Carrier-OD Pancake Mortar',
      leadStatement:
        'Every exterior and structural joint across the entry stack is parameterized in OpenSCAD with zero interior metallic brackets—cutting vehicle structural CBE while holding low entry CG/D <= 0.25 and +15 mm radial extraction clearance.',
      keyStats: [
        {
          label: '70° Sphere-Cone',
          value: `Ø${d.diameterMm.toFixed(0)} × ${d.capsuleHeightMm.toFixed(0)} mm`,
          sublabel: 'NASA Viking/Pathfinder/MSL OML',
        },
        {
          label: '2× 180° SS Clamshell',
          value: `${d.clamshellWallMm.toFixed(2)} mm 301-FH`,
          sublabel: 'Raw bot edge · 90° inward flanges',
        },
        {
          label: 'Carrier CG Gap',
          value: `${d.carrierHeatShieldGapMm.toFixed(1)} mm`,
          sublabel: 'Recessed 3D-CF deck (≤ 35 mm)',
        },
        {
          label: 'SCAD Assertions',
          value: `${scadPass} / ${d.assertions.length} PASS`,
          sublabel: 'Parametric clearance lock',
        },
      ],
      images: [
        {
          src: COTS_PWB_CATALOG.rem_tritruss.imageUrl,
          caption: 'Equilateral Tri-Truss Reentry Module',
          dims: cfg === 'A' ? 'Ø360 × 190 mm' : 'Ø334 × 245 mm',
          massLabel: cfg === 'A' ? '1,411 g wet' : '3,718 g wet',
        },
        {
          src: COTS_PWB_CATALOG.ss_clamshell.imageUrl,
          caption: '2× 180° Thin 301-FH SS Clamshell Halves',
          dims: `Ø${d.diameterMm.toFixed(0)}→${Math.round(d.matingRingOuterRadiusMm * 2)} mm`,
          massLabel: `${Math.round(d.clamshellSsCbeKg * 1000)} g CBE`,
        },
        {
          src: COTS_PWB_CATALOG.aeroshell_deck.imageUrl,
          caption: '1-Pc 3D-CF Space-Frame Deck (Glued to TPS)',
          dims: `Ø${Math.round(d.diameterMm * 0.94)} mm · 12 bosses`,
          massLabel: cfg === 'A' ? '231 g CBE' : '839 g CBE',
        },
        {
          src: COTS_PWB_CATALOG.dgb_parachute_cutaway.imageUrl,
          caption: 'Carrier-OD Integrated-Top Pancake Mortar',
          dims: `Ø${d.mortarOuterDiameterMm.toFixed(0)} × ${d.mortarHeightMm.toFixed(0)} mm`,
          massLabel: `${m.pcmChuteM.toFixed(1)} m DGB`,
        },
      ],
      bullets: [
        {
          heading: 'Smooth Unbroken OML & 91% Open Top Extraction Bore',
          detail:
            'Two strictly 180° SS clamshell halves join internally along twin 90° inward vertical flanges (16× M3), reinforced by 12 vertical inward U-stringers (30°) and discrete top/bottom inward tabs screwing into the flush 3D-CF mating ring (ID clears carrier + mortar +15 mm/side) and 12 slanted 3D-CF deck bosses.',
        },
        {
          heading: 'Carrier-OD Integrated-Top Mortar & 3-Point REM Release',
          detail:
            'Eliminates any separate top cover: the 3D-CF pancake mortar matches the carrier OD so it ejects with the carrier, rests on a small top-side flange, and carries 3 female latch fittings mated to the Tri-Truss REM male release pins.',
        },
      ],
      presenterNotes:
        'Point out how the Rev 12 structural redesign eliminates fastener penetrations through the SLA-561V forebody TPS (glued 1-piece 3D-CF deck instead) and removes separate cover ejection hazards via the Carrier-OD Integrated-Top Pancake Mortar.',
      sourceAuthority: 'scadModel.ts (Primary) · FR-CAP-HW-010/011 · FR-REM-HW-010',
      action: { label: 'Inspect Interactive CAD & SCAD', view: 'scad' },
    },
    {
      number: 6,
      code: 'SLIDE 06',
      sectionTag: 'SCIENCE PROBE REV C · PENETRATOR DESIGN',
      title: 'Science Probe Rev C: Monolithic Steel Harpoon Head & Carousel',
      subtitle:
        'Ø65/100 × 300 mm stepped chassis (1.15 kg CBE / 1.38 kg +20% MGA) with R=50 mm integral steel harpoon fins, Ø10 mm auger & 7-tube carousel',
      leadStatement:
        'Replacing moving anchor spikes and keeper solenoids with three 120° swept harpoon-like fins machined directly into the hardened steel penetrating head delivers passive pullout & torsional drilling stability inside a 31% under-cap mass budget.',
      keyStats: [
        {
          label: 'Probe Dimensions',
          value: `Ø${state.scad.probeLowerDiameterMm}/${state.scad.probeUpperDiameterMm} × ${d.probeTotalLengthMm} mm`,
          sublabel: 'Stepped top-hat penetrator',
        },
        {
          label: 'Harpoon Fin Span',
          value: `R = ${Math.round(state.scad.probeUpperDiameterMm / 2)} mm`,
          sublabel: '3× monolithic steel fins (0 moving parts)',
        },
        {
          label: 'Probe Mass (CBE / +MGA)',
          value: `${(probeCbeG / 1000).toFixed(2)} / ${(probeMgaG / 1000).toFixed(2)} kg`,
          sublabel: `${mb.probeSavingsVsTargetPct.toFixed(1)}% under ${m.probeKg.toFixed(1)} kg target`,
        },
        {
          label: 'Surface Power Bus',
          value: `${m.energyWh} Wh Li-SOCl2`,
          sublabel: '8 cells (2×4) in 3D-CF carriage',
        },
      ],
      images: [
        {
          src: COTS_PWB_CATALOG.probe_mech_cutaway.imageUrl,
          caption: 'Science Probe Rev C Cutaway (R50 Steel Harpoon Head & Carousel)',
          dims: 'Ø65/100 × 300 mm · 10 mm auger',
          massLabel: `${probeCbeG} g CBE (${probeMgaG} g +MGA)`,
        },
        {
          src: COTS_PWB_CATALOG.battery.imageUrl,
          caption: '8-Cell 3D-CF Cutout Probe Battery Carriage + BMS',
          dims: '76 × 68 × 38 mm (20+ Wh)',
          massLabel: '172 g CBE (PRB-PWR)',
        },
      ],
      bullets: [
        {
          heading: 'Unobstructed Open Nose Bore & Upper Inter-Layer Scraper',
          detail:
            'Soil enters cleanly through the unobstructed steel tip bore; after post-impact IMU tilt and harpoon burial gates pass (FR-MIS-026), the central Ø10 mm auger drives 50 mm below the tip and lifts regolith to the upper scraper above the 7-tube carousel (5 experiment + T6 blank + T7 cal std).',
        },
        {
          heading: 'Zero Interior Metal & Coiled Rabbit-Ear UHF Dipole',
          detail:
            'All internal racks, 8-cell battery carriage, 7-vial rotor, and 5× LoC SiPM clamps are 3D-printed CF-PEEK with lightening cutouts; spring-straightening coiled piano-wire antennas decouple from the 0.50 m drogue via elastic straps.',
        },
      ],
      presenterNotes:
        'Notice that eliminating moving radial anchor pins/springs removes a high-g jam mechanism while machining the R=50 mm harpoon fins directly as part of the hardened steel head ensures exact radial alignment with the upper Ø100 mm top-hat envelope.',
      sourceAuthority: 'FR-MIS-025..032 · FR-PRB-HW-010..012 · Probe Rev C Drawing',
      action: { label: 'Open Probe Blueprint & Mech', view: 'scad' },
    },
    {
      number: 7,
      code: 'SLIDE 07',
      sectionTag: 'FLIGHT & EDL SEQUENCE · PITCH SLIDE 7',
      title: '9-Phase Autonomous Delivery & Telemetry Sequence',
      subtitle:
        'Event-gated choreography from host upper-stage separation through passive hypersonic entry, sequential carrier drops, and Proximity-1 UHF return',
      leadStatement:
        'Every transition requires measured physical gate closure (attitude lock, burn confirmation, Mach/q DGB extraction corridor, probe release sense, ultrasonic sample proof, and hermetic seal check)—never blind open-loop timers.',
      keyStats: [
        {
          label: 'De-Orbit Δv (Config ' + cfg + ')',
          value: `${sim.deliveredDv.toFixed(1)} m/s`,
          sublabel: `Margin ${sim.dvMarginMps >= 0 ? '+' : ''}${sim.dvMarginMps.toFixed(1)} m/s`,
        },
        {
          label: 'Peak Entry / TPS',
          value: `${peakDecelG.toFixed(1)} g₀`,
          sublabel: `${tpsResidualMm.toFixed(1)} mm SLA-561V residual`,
        },
        {
          label: 'DGB Extraction Box',
          value: `M ${extractionMach.toFixed(2)} · ${extractionQPa.toFixed(0)} Pa`,
          sublabel: sim.entry?.pathfinderChuteEnvelopeOk ? 'Inside Viking/MSL box' : 'Check DGB envelope',
        },
        {
          label: 'UHF Link Margin',
          value: `+${sim.linkEval.linkMarginDb.toFixed(1)} dB`,
          sublabel: `400 MHz · ${sim.linkEval.dataRateKbps.toFixed(0)} kbps @ 400 km`,
        },
      ],
      comparisonTable: {
        headers: ['Phase', 'Milestone & Gate', 'Hardware Authority', 'Telemetry Word / Record'],
        rows: [
          ['01 Rideshare', 'Host second-stage sep (Terran R proposed)', 'Keyed host adapter + REM', 'Bit 0 Health · Bit 1 Host Sep'],
          ['02 Orient', 'Optical/MEMS attitude + 8-jet N2 slew', 'Tri-Truss REM (2× COPV)', 'Bit 2 Burn Attitude Confirmed'],
          ['03 Deorbit', 'Retrograde burn + 180° shield slew + jettison', 'Solid (A) / Hybrid (B) REM', 'Bit 3 Burn Confirmed + REM Handover'],
          ['04 Entry', 'Passive 70° sphere-cone hypersonic decel', '301-FH SS + SLA-561V TPS', 'Accel/Temp log to carrier flash'],
          ['05 Extraction', 'Simultaneous pancake mortar + carrier DGB chute', 'Carrier-OD Mortar + 3D-CF Ring', 'Bit 4 Carrier Extracted + Discards'],
          ['06 Release', '5 km release gate · 2 s staggered single-bar drops', 'Carrier 3D-CF latches', `Bits 5–7 (A) / Bits 5–7,9–12 (B)`],
          ['07 Delivery', '0.50 m drogue -> nose-first R50 harpoon emplace', 'Probe Steel Head + Shroud Ant', 'Bit 8 Carrier Land · Probe Impact g'],
          ['08 Science', 'Augr drill -> Ultrasonic -> Seal -> LoC / SiPM', 'Carousel + 5× LoC + Bare PWB', 'Raw intensities, PHS histograms, P/T'],
          ['09 Data Return', '400 MHz CCSDS Proximity-1 orbiter relay', '10 W TX + Rabbit-Ear Dipole', `${loc.telemetryClosure.codedWithHistogramsMBPerProbe.toFixed(2)} MB/probe buffered`],
        ],
      },
      bullets: [
        {
          heading: 'Monotonic Cumulative Carrier Status Word',
          detail:
            'Even if post-impact conditions block an individual probe, the parachuted carrier broadcasts a monotonic 9-bit (Config A) or 13-bit (Config B) status beacon pinning down exactly which separation, extraction, and drop gates succeeded.',
        },
      ],
      presenterNotes:
        'Connect Slide 7 directly to the live 60fps Mission Overview Canvas: operators can adjust orbit altitude, burn Δv, heat shield thickness, or chute diameter and watch every number on this slide update in real time.',
      sourceAuthority: 'FREYA_Pitch_V12.pptx Slide 7 · flightEngine.ts · FR-MIS-006/024',
      action: { label: 'Watch 9-Phase Animation', view: 'science', scienceSubTab: 'animation' },
    },
    {
      number: 8,
      code: 'SLIDE 08',
      sectionTag: 'SYSTEM CLOSURE · MASS, POWER & RF',
      title: 'Coupled Mass Reallocation, Surface Energy & Link Closure',
      subtitle:
        'Uniform +20% Mass Growth Allowance (MGA) across every vehicle and probe subsystem using all-3D-CF cutout interiors and right-sized COPVs',
      leadStatement:
        `Config ${cfg} closes with ${mb.unallocatedReserveKg >= 0 ? '+' : ''}${mb.unallocatedReserveKg.toFixed(2)} kg unallocated vehicle margin inside its ${mb.targetTotalWetKg.toFixed(0)} kg wet cap while keeping every probe ${mb.probeSavingsVsTargetPct.toFixed(1)}% under the 2.00 kg ceiling.`,
      keyStats: [
        {
          label: `Config ${cfg} Reallocated (+20%)`,
          value: `${mb.reallocatedTotalWithMgaKg.toFixed(2)} kg`,
          sublabel: `Target Ceiling: ${mb.targetTotalWetKg.toFixed(1)} kg`,
        },
        {
          label: 'Unallocated Margin',
          value: `${mb.unallocatedReserveKg >= 0 ? '+' : ''}${mb.unallocatedReserveKg.toFixed(2)} kg`,
          sublabel: `Savings vs SRS alloc: ${mb.totalSavingsVsTargetPct.toFixed(1)}%`,
        },
        {
          label: 'N2 Cold-Gas Supply',
          value: `${(mb.n2TotalRequiredKg * 1000).toFixed(1)} g`,
          sublabel: `${mb.n2TankRequiredLitres.toFixed(3)} L @ ${state.flight.tankBar} bar`,
        },
        {
          label: '72 h Science Residual',
          value: `+${sim.scienceEval.residualEnergyWh.toFixed(2)} Wh`,
          sublabel: `Inside ${m.energyWh} Wh bus (4 Wh TX rsv)`,
        },
      ],
      comparisonTable: {
        headers: ['Subsystem Line', `CBE (kg)`, `+20% MGA Alloc (kg)`, 'SRS Target (kg)', 'Governing Req'],
        rows: mb.vehicleRows
          .filter((r) => r.id !== 'MAS-RSV')
          .slice(0, 7)
          .map((r) => [
            r.name.split('(')[0].trim(),
            r.cbeKg.toFixed(3),
            r.allocatedKg.toFixed(3),
            r.targetAllocatedKg.toFixed(3),
            r.requirementId,
          ]),
      },
      bullets: [
        {
          heading: 'Hardware Mass Discipline Without Double Counting',
          detail:
            'Propellant, N2 (+20% pulse margin + 2-day 20-orbit leakage heel), TPS, 2× 180° SS clamshell + 52 fasteners + adhesive bondline, 3D-CF mating ring, carrier-OD mortar, and probes are summed strictly once at the launch boundary.',
        },
        {
          heading: 'Ring-Fenced UHF Return Reserve & Flash Capacity',
          detail:
            `${loc.telemetryClosure.codedWithHistogramsMBPerProbe.toFixed(2)} MB coded telemetry per probe occupies ${loc.telemetryClosure.flashBufferUtilizationPct.toFixed(1)}% of ${m.bufferMB} MB flash and clears in ${loc.telemetryClosure.passesRequiredFleet.toFixed(2)} orbiter passes at +${sim.linkEval.linkMarginDb.toFixed(1)} dB margin.`,
        },
      ],
      presenterNotes:
        'This slide is backed live by computeCoupledMassBudget() and evaluateLabOnChip(). Toggle between Config A (20 kg) and Config B (50 kg) right in the Pitch toolbar to show how both vehicles maintain positive margin after +20% MGA.',
      sourceAuthority: 'massBudget.ts · flightEngine.ts · FR-MIS-004/010 · FR-SYS-001..005',
      action: { label: 'Explore Trade Optimizer', view: 'flight', flightSubTab: 'trades' },
    },
    {
      number: 9,
      code: 'SLIDE 09',
      sectionTag: 'PROGRAM ROADMAP · 2028 -> 2031',
      title: 'Two-Step Mars Campaign: 2028 Precursor to 2031 Science Fleet',
      subtitle:
        'Common 70° sphere-cone / Rev C probe baseline scales smoothly from a 20 kg tech-demonstration rideshare to 14 distributed probes across two landing zones',
      leadStatement:
        'A phased precursor-then-science deployment retires rideshare separation, hypersonic entry, DGB extraction, harpoon emplacement, and Lab-on-Chip blank fidelity in 2028 before committing two 50 kg science vehicles in 2031.',
      keyStats: [
        {
          label: 'Config A · Late 2028',
          value: '1 × 20 kg · 3 Probes',
          sublabel: 'Ø800×600 mm · Solid motor',
        },
        {
          label: 'Config B · 2031',
          value: '2 × 50 kg · 14 Probes',
          sublabel: 'Ø1200×900 mm · Hybrid N2O/HTPB',
        },
        {
          label: 'Proposed Host Interface',
          value: 'Terran R Rideshare',
          sublabel: 'Provisional pending TBD-01 ICD',
        },
        {
          label: 'Relay Baseline',
          value: '400 MHz Proximity-1',
          sublabel: 'Pending TBD-04 / TBD-34 MOUs',
        },
      ],
      comparisonTable: {
        headers: ['Program Parameter', 'Config A · Late-2028 Precursor', 'Config B · 2031 Science Vehicles'],
        rows: [
          ['Vehicle / Probe Count', '1 vehicle · 3 science probes', '2 independent vehicles · 7 probes each (14 total)'],
          ['Launch Wet Mass Ceiling', '≤ 20.0 kg per vehicle', '≤ 50.0 kg per vehicle'],
          ['Aeroshell Dimensions', 'Ø800 × 600 mm (70° sphere-cone, 0.18 mm SS)', 'Ø1200 × 900 mm (70° sphere-cone, 0.20 mm SS)'],
          ['De-Orbit Propulsion', 'Solid motor (Isp 285 s nominal) + Tri-Truss REM', 'Hybrid N2O/HTPB engine (Isp 305 s) + twin tanks'],
          ['Carrier / Probe Chutes', '1.8 m DGB carrier / 0.50 m probe drogue', '2.8 m DGB carrier / 0.50 m probe drogue'],
          ['Flash / Telemetry Word', '64 MB non-volatile · 9-bit carrier status word', '256 MB non-volatile · 13-bit carrier status word'],
          ['Mission Role', 'Validate EDL, harpoon stability, blanks & UHF relay; first 2–5 cm bio + oxidant screen', 'Full multi-region Benner isotope-ratio + oxidant + kinetic mapping across 14 sites'],
        ],
      },
      bullets: [
        {
          heading: 'Architectural Commonality Reduces Non-Recurring Engineering',
          detail:
            'Both Config A and Config B share the identical Science Probe Rev C hull, monolithic R=50 mm steel harpoon head, 7-tube carousel, 5× Lab-on-Chip array, 3D-CF interior design grammar, and CCSDS Proximity-1 flight software stack.',
        },
      ],
      presenterNotes:
        'Be transparent about external dependencies: Terran R upper-stage rideshare and 2028/2031 orbiter relay hosting remain explicitly gated under TBD-01 and TBD-04/TBD-34 until formal ICDs and service agreements are executed.',
      sourceAuthority: 'FR-MIS-001/002/009 · current-specification.json Appendix A',
      action: { label: 'Compare EDL Flight Curves', view: 'flight', flightSubTab: 'edl' },
    },
    {
      number: 10,
      code: 'SLIDE 10',
      sectionTag: 'GOVERNANCE & RISK RETIREMENT',
      title: 'Verification Matrix, Live SRS Compliance & Open Closure Gates',
      subtitle:
        'Separating solved CAD/analytical parameters from physical environmental, planetary-protection, and chemistry tests required before Flight Readiness',
      leadStatement:
        `Of ${syncedRequirements.length} controlled requirements in FREYA-SRS-FDS001-R12, ${srsPass} currently pass live simulation gates (${srsConfirmed} solved via SCAD/heritage, ${srsProvisional} analytically provisional), while physical drop-tower, DHMR, GEVS, and Benner ground assays govern final closure.`,
      keyStats: [
        {
          label: 'Total SRS Requirements',
          value: `${syncedRequirements.length}`,
          sublabel: 'FREYA-SRS-FDS001-R12',
        },
        {
          label: 'Live Sim Passes',
          value: `${srsPass} / ${syncedRequirements.length}`,
          sublabel: 'Coupled to active state',
        },
        {
          label: 'Confirmed Solutions',
          value: `${srsConfirmed}`,
          sublabel: 'SCAD drawing & heritage backed',
        },
        {
          label: 'Provisional Analytical',
          value: `${srsProvisional}`,
          sublabel: 'Awaiting physical test closeout',
        },
      ],
      comparisonTable: {
        headers: ['Closure Gate', 'Domain', 'Required Physical / Authority Evidence', 'Linked SRS IDs'],
        rows: [
          ['TBD-01 / TBD-00', 'Host & Config', 'Signed host launch ICD (Terran R or alt) & FREYA_Pitch_V12.pptx checksum manifest', 'FR-MIS-002, FR-MIS-012'],
          ['TBD-02 / TBD-03', '6-DOF EDL & Sep', 'Monte Carlo dispersed entry corridor, ±5° pointing, & Tri-Truss REM separation test', 'FR-MIS-008, FR-CAP-HW-005'],
          ['TBD-04 / TBD-34', 'Mars Relay', 'NASA/ESA Electra / TGO Proximity-1 service agreement & RF compatibility lock', 'FR-MIS-009, FR-SYS-021'],
          ['TBD-06 / TBD-09', 'Benner Assay', 'Simulant matrix recovery, HCl ≥ 99.4% carbonate purge & SiPM 3H/14C calibration matrix', 'FR-BIO-001..006'],
          ['TBD-31', 'Planetary Prot.', 'COSPAR Category IVb ≤ 30 spores/probe via validated DHMR bake-out & ISO-5 biobarrier', 'FR-SYS-016, FR-MIS-033'],
          ['TBD-32 / TBD-35', 'Shock & Rad Safety', '1.4× GEVS vibration + gas-gun dense basalt shock test + 10 CFR 30 isotope containment', 'FR-PRB-HW-011, FR-BIO-011'],
        ],
      },
      bullets: [
        {
          heading: 'Pre-Flight Risk Discipline (Anti-Overclaiming Policy)',
          detail:
            'Software model passes and static Euler buckling checks never close hardware qualification alone. Instrumented drop-tower testing of the monolithic steel harpoon probe and ground simulant trials of the 5-chip LoC manifold are the highest-leverage next Phase-A/B test milestones.',
        },
      ],
      presenterNotes:
        'Investors and technical reviewers trust teams that distinguish verified CAD/physics closure from open hardware qualification. This table shows exact accountability from simulation through protoflight qualification.',
      sourceAuthority: 'FREYA-SRS-FDS001-R12 · Section 5 Closure Register',
      action: { label: 'Open Full Requirements Spec', view: 'requirements' },
    },
    {
      number: 11,
      code: 'SLIDE 11',
      sectionTag: 'REFERENCES & CONFIGURATION CONTROL',
      title: 'Primary Technical Sources, Literature & Pitch Provenance',
      subtitle:
        'Controlled lineage across FREYA_Pitch_V12.pptx, FDS-001 Rev 0.9 / SRS Rev 12, NASA Mars EDL reconstructions, IMPRESS, and Steven Benner’s NITLS assay framework',
      leadStatement:
        'All equations, materials, biological controls, and mission parameters in FREYA Mission Lab trace to verifiable peer-reviewed planetary literature, NASA/COSPAR/CCSDS standards, and configuration-managed engineering baselines.',
      keyStats: [
        {
          label: 'Pitch Artifact',
          value: 'V12 · 10+1 Slides',
          sublabel: 'FREYA_Pitch_V12.pptx',
        },
        {
          label: 'SRS Baseline',
          value: 'Rev 12',
          sublabel: 'FDS-001 Rev 0.9 heritage',
        },
        {
          label: 'Science Basis',
          value: 'Benner 2026-11-12',
          sublabel: 'NITLS 2-page outline',
        },
        {
          label: 'Heritage Precedent',
          value: '6 NASA / 1 Cautionary',
          sublabel: 'Viking..InSight + DS2',
        },
      ],
      comparisonTable: {
        headers: ['Ref Code', 'Author / Standard & Title', 'Role in FREYA Baseline'],
        rows: [
          ['FDS-001 / SRS-R12', 'Zubrin, Mills et al. (2026) — FREYA Mission Vehicle Design Spec & SRS Rev 12', 'Governing A/B architecture, requirements & live lab state'],
          ['NITLS-2026', 'Benner, S. A. (2026-11-12) — NITLS Subsurface Assay Outline (2 pp.)', 'Slide 3/4 isotope fixation, HCl purge, 100 nm extract & 5-ch oxidant screen'],
          ['IMPRESS-2026', 'Spacek, J., Benner, S. A. et al. (2026), Astrobiology 26(9), 688–699', '2 kg / 50 mm planetary penetrator mass & emplacement reference'],
          ['SiPM / Scint', 'Failla et al. (2025) Sensors 25(20); Alton et al. (2023) Radiation 3', 'Above-breakdown SiPM readout & thin solid-scintillator tritium precedent'],
          ['Mars Reactivity', 'Quinn et al. (2013) Astrobiology 13; Hecht et al. (2009) Science 325', 'Perchlorate radiolysis & Viking oxidant false-positive controls'],
          ['NASA EDL / PP', 'Viking/Pathfinder/MER/MSL/InSight; DS2 Report; NPR 8715.24 / STD-8719.27', '70° sphere-cone aeroheating, DGB Mach/q box, Cat IVb & shock lessons'],
          ['Standards', 'GSFC-STD-7000B (GEVS) · CCSDS 211.0-B (Proximity-1) · AIAA S-081B', 'Launch vibroacoustic/pyroshock, UHF relay & COPV range qualification'],
        ],
      },
      bullets: [
        {
          heading: 'Provisional Concept Governance Notice',
          detail:
            'Design values, CAD assertions, and assay kinetics are live engineering planning baselines under FREYA-SRS-FDS001-R12 configuration control and require physical qualification prior to flight commit (FR-MIS-011).',
        },
      ],
      presenterNotes:
        'Close with full source transparency and invite reviewers to switch into the live CAD, Science Sim, Flight & Trades, or Requirements Spec views—or export the full Lab + SRS .zip archive directly from the top bar.',
      sourceAuthority: 'FREYA_Pitch_V12.pptx Slide 11 · simulation_sources.json · science_review.json',
      action: { label: 'Inspect Formulas & Sources', view: 'flight', flightSubTab: 'formulas' },
    },
  ];

  return { meta, slides };
}
