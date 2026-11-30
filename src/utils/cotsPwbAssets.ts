import type { ScadViewMode } from '../types/freya';
import cfElectronicsMountsImgUrl from '../assets/images/cf_electronics_mounts_nobg.png';
import cfAeroshellDeckImgUrl from '../assets/images/cf_deck_true_prop_nobg.png';
import cfBatteryCradleImgUrl from '../assets/images/cf_battery_cradle_8cell_nobg.png';
import cfLocSipmClampImgUrl from '../assets/images/loc_gas_chip_true_prop_nobg.png';
import cfPancakeMortarImgUrl from '../assets/images/cf_pancake_mortar_flat_nobg.png';
import cfPancakeMortarCutawayImgUrl from '../assets/images/cf_pancake_mortar_cutaway_flat_nobg.png';
import cfReleaseMechImgUrl from '../assets/images/cf_simple_release_actuator_nobg.png';
import ssClamshellImgUrl from '../assets/images/ss_clamshell_180_flush_nobg.png';
import cfMatingRingImgUrl from '../assets/images/cf_mating_ring_true_prop_nobg.png';
import probeMechCutawayImgUrl from '../assets/images/probe_mech_cutaway_true_prop_nobg.png';
import remTriTrussImgUrl from '../assets/images/rem_tritruss_true_prop_nobg.png';
import retroSolidAImgUrl from '../assets/images/semi_retro_solid_a_nobg.png';
import retroHybridBImgUrl from '../assets/images/semi_retro_hybrid_b_nobg.png';

export type CotsPwbId =
  | 'rpi'
  | 'imu'
  | 'uhf'
  | 'battery'
  | 'sipm'
  | 'retro_solid_a'
  | 'retro_hybrid_b'
  | 'rem_tritruss'
  | 'probe_mech_cutaway'
  | 'loc_cartridge'
  | 'dgb_parachute'
  | 'dgb_parachute_cutaway'
  | 'arduino_altimeter'
  | 'antennas_latch'
  | 'aeroshell_deck'
  | 'ss_clamshell'
  | 'cf_mating_ring';

export type HardwareCategory = 'COTS BARE-PWB' | '3D-CF INTERIOR' | 'SEMI-COTS FAB';

export interface CotsPwbSpec {
  id: CotsPwbId;
  category: HardwareCategory;
  shortTitle: string;
  fullTitle: string;
  originPart: string;
  pwbSpec: string;
  mountingSpec: string;
  dimsMm: string;
  massG: number;
  imageUrl: string;
  accent: string;
}

export const COTS_PWB_CATALOG: Record<CotsPwbId, CotsPwbSpec> = {
  aeroshell_deck: {
    id: 'aeroshell_deck',
    category: '3D-CF INTERIOR',
    shortTitle: '1-Pc 3D-CF Deck (SCAD 5:1 · 62% Pocket)',
    fullTitle: 'Monolithic 1-Piece 3D-CF Space-Frame Deck (Ø752×151 mm) w/ Wide Recessed Carrier Pocket & 12 Slanted Bosses',
    originPart: '1-Piece 3D-Printed CF Filament · Glue-Bonded 70° Honeycombed Underside + 12 Slanted Perimeter M3 Bosses',
    pwbSpec: 'Wide Ø460 mm (62%) recessed carrier depression (≤ 35 mm to TPS) · narrow open-truss outer shelf w/ 3 flat PWB pads',
    mountingSpec: '12 integrated perimeter M3 bosses slanted perpendicular to aeroshell cone for straight screwdriver access via carrier hole',
    dimsMm: 'Ø752 × 151 mm (5:1 SCAD)',
    massG: 231,
    imageUrl: cfAeroshellDeckImgUrl,
    accent: '#38bdf8',
  },
  ss_clamshell: {
    id: 'ss_clamshell',
    category: 'SEMI-COTS FAB',
    shortTitle: '2× 180° SS Clamshell (90° Inward Flanges)',
    fullTitle: '2× 180° Thin 301-FH SS Clamshell Halves (Ø800→528×418 mm) — Unbent Bottom Edge & 90° Inward Mating Flanges',
    originPart: '0.18 / 0.20 mm 301-FH SS · 2× Strictly 180° Halves · Raw Flush Bottom Edge (No Bottom Flange) · 12 Inward 30° U-Ribs',
    pwbSpec: '90° inward-bent vertical mating flanges along both 0°/180° split edges (16× internal M3) bolt the 2 halves into a 360° cone',
    mountingSpec: 'Smooth flush OML · 6 discrete top inward tabs & 6 discrete 90° inward bottom tabs per half -> slanted 3D-CF deck bosses',
    dimsMm: 'Ø800→528 × 418 mm (2× 180°)',
    massG: 1471,
    imageUrl: ssClamshellImgUrl,
    accent: '#cbd5e1',
  },
  cf_mating_ring: {
    id: 'cf_mating_ring',
    category: '3D-CF INTERIOR',
    shortTitle: '3D-CF Top Mating Ring (91% Open Bore)',
    fullTitle: 'Sleek Flush-OML 3D-Printed CF Top Cover Mating Ring (ID Ø480 / OD Ø528 × 12 mm · 24 M3 Holes)',
    originPart: '3D-Printed Continuous Carbon-Fiber Thin Hoop Ring · 100% Flush OML · 24 mm Slim Radial Rim',
    pwbSpec: 'Huge 91% central extraction bore (Ø480 A / Ø442 B mm) clears Carrier & Carrier-OD Pancake Mortar (+15 mm radial)',
    mountingSpec: 'Dual concentric 12-hole M3 circles (24 total) for inward SS top tabs & top-side pancake mortar seating flange',
    dimsMm: 'ID Ø480 / OD Ø528 × 12 mm',
    massG: 436,
    imageUrl: cfMatingRingImgUrl,
    accent: '#34d399',
  },
  rem_tritruss: {
    id: 'rem_tritruss',
    category: 'SEMI-COTS FAB',
    shortTitle: 'Tri-Truss Reentry Module (SCAD 1.9:1)',
    fullTitle: 'Equilateral Triangular Space-Frame Reentry Module (Ø360×190 mm) w/ Retro Motor, 2× COPVs, 8-Jet RCS & 3× Male Latches',
    originPart: 'Squat 1.9:1 CFRP Tri-Truss (3× Square X-Braced Side Bays) · 180°-Opposed N₂ COPVs · 3× Bottom Male Release Pins',
    pwbSpec: 'Central solid/hybrid retro motor w/ upward graphite bell · 6× ±30° pitch/yaw + 2× CW/CCW roll cold-gas RCS nozzles',
    mountingSpec: '3× yellow-anodized bottom male release latches @ 0°/120°/240° mate directly into 3× female latches on pancake mortar lid',
    dimsMm: 'Ø360 × 190 mm (1.9:1 SCAD)',
    massG: 1411,
    imageUrl: remTriTrussImgUrl,
    accent: '#facc15',
  },
  probe_mech_cutaway: {
    id: 'probe_mech_cutaway',
    category: 'SEMI-COTS FAB',
    shortTitle: 'Probe Rev C Cutaway (Steel Harpoon Head)',
    fullTitle: 'Science Probe Rev C Cutaway (Ø65→100 × 300 mm) — Steel Harpoon Head (R50 Fins), Slim Ø10 mm Auger & 7-Tube Carousel',
    originPart: 'True 3:1 Stepped Probe · Monolithic Hardened Steel Head w/ 3× Integral R=50 mm Harpoon Fins · Slim Ø10 mm Helical Auger',
    pwbSpec: '3× swept steel harpoon fins extend to R=50 mm top-hat radius (zero moving spikes) -> upper scraper -> flex PTFE tubes -> 5× LoC',
    mountingSpec: 'Passive post-penetration torque & pullout stability · 0.85 m tail drogue bay + twin coiled-to-straight rabbit-ear antennas',
    dimsMm: 'Ø65/100 × 300 mm (R50 Harpoon Fins)',
    massG: 1150,
    imageUrl: probeMechCutawayImgUrl,
    accent: '#34d399',
  },
  rpi: {
    id: 'rpi',
    category: 'COTS BARE-PWB',
    shortTitle: 'Chute Release MCU on Circular 3D-CF Shelf',
    fullTitle: 'Probe Chute Release Controller / RPi Bare FR-4 PWB on Stacked Circular 3D-CF Shelf Rack',
    originPart: 'Bare Rectangular FR-4 Controller PWB + Circular 3D-Printed CF-PEEK Cutout Shelf',
    pwbSpec: 'Unenclosed bare FR-4 PWB · conformal coat · zero metal enclosure',
    mountingSpec: 'Circular 3D-CF cutout shelves stacked in cylinder w/ 4× perimeter CF standoff legs (fits Carrier Ø124/140 bay)',
    dimsMm: '45 × 18 × 5 mm on Ø112 mm shelf',
    massG: 11,
    imageUrl: cfElectronicsMountsImgUrl,
    accent: '#34d399',
  },
  imu: {
    id: 'imu',
    category: 'COTS BARE-PWB',
    shortTitle: '9-DOF IMU + Baro on 3D-CF Mount',
    fullTitle: '9-DOF MEMS IMU & Barometer Bare PWB on 3D-Printed CF-PEEK Support Deck',
    originPart: 'JP/DE Int’l COTS · TDK ICM-42688-P + Bosch BMP390 on 3D-CF Deck',
    pwbSpec: 'Bare 4-layer FR-4 PWB · QFN MEMS + TCXO · JST-GH (zero metal)',
    mountingSpec: '3D-printed CF-PEEK cutout standoffs + EPDM dampers + PEEK clip locks',
    dimsMm: '28 × 28 × 4 mm',
    massG: 6,
    imageUrl: cfAeroshellDeckImgUrl,
    accent: '#38bdf8',
  },
  uhf: {
    id: 'uhf',
    category: 'COTS BARE-PWB',
    shortTitle: '400 MHz UHF TX on Circular 3D-CF Shelf',
    fullTitle: '400 MHz UHF Radio Transmitter Bare Rectangular PWB on Circular 3D-CF Stacked Shelf',
    originPart: 'CH/US Int’l COTS · Bare FR-4 RF Transmitter PWB on Circular 3D-CF Carrier Tower',
    pwbSpec: 'Bare rectangular FR-4 PWB · 50Ω microstrip + dual edge-launch SMA coax feeds',
    mountingSpec: 'Mounted atop circular 3D-CF cutout shelf w/ 4× stacked perimeter CF standoff legs inside Carrier center bay',
    dimsMm: '44 × 24 × 6 mm on Ø112 mm shelf',
    massG: 13,
    imageUrl: cfElectronicsMountsImgUrl,
    accent: '#fb923c',
  },
  battery: {
    id: 'battery',
    category: '3D-CF INTERIOR',
    shortTitle: '8-Cell 3D-CF Battery Carriage + BMS',
    fullTitle: '8-Cell Li-SOCl₂ / 18650 Probe Battery Pack in 3D-Printed CF-PEEK Cutout Carriage & Bare BMS PWB',
    originPart: 'Exactly 8 Cells (2×4 Pack) + 3D-Printed CF-PEEK Skeletonized Carriage (Zero Metal)',
    pwbSpec: '8 Kapton-wrapped cylindrical cells + exposed bare FR-4 BMS PWB on 3D-CF standoffs',
    mountingSpec: '3D-printed CF-PEEK open-truss 8-cell carriage w/ triangular cutouts & CF snap straps',
    dimsMm: '76 × 68 × 38 mm (8 cells)',
    massG: 172,
    imageUrl: cfBatteryCradleImgUrl,
    accent: '#facc15',
  },
  sipm: {
    id: 'sipm',
    category: 'COTS BARE-PWB',
    shortTitle: 'Carrier / Probe PWBs on Circular 3D-CF Stack',
    fullTitle: 'Bare FR-4 Avionics & SiPM HV PWBs on Stacked Circular 3D-CF Shelves',
    originPart: 'COTS Bare Rectangular FR-4 PWBs on Circular 3D-Printed CF-PEEK Cutout Shelves',
    pwbSpec: 'Shared 30 V SiPM HV-Bias + bare rectangular FR-4 PWBs (zero metal boxes)',
    mountingSpec: 'Circular 3D-CF shelves w/ triangular cutouts joined by 4× stacked CF standoff legs',
    dimsMm: '40 × 32 × 4 mm on circular shelf',
    massG: 22,
    imageUrl: cfElectronicsMountsImgUrl,
    accent: '#a78bfa',
  },
  arduino_altimeter: {
    id: 'arduino_altimeter',
    category: 'COTS BARE-PWB',
    shortTitle: 'Circular 3D-CF Stack (TX, Ctrl, Alt, Batt)',
    fullTitle: 'Carrier Circular 3D-CF Stacked Avionics Tower — Transmitter, Chute Release Controller, Altimeter & Batteries',
    originPart: '4-Tier Circular 3D-Printed CF-PEEK Cutout Shelves w/ 4× Stacked Standoff Legs (Fits Carrier Ø124/140 Bay)',
    pwbSpec: 'Rectangular bare FR-4 PWBs: Digital Altimeter (Tier 1), Probe Chute Release Ctrl (Tier 2), 400 MHz UHF TX (Tier 3)',
    mountingSpec: 'Tier 4 bottom circular 3D-CF shelf holds battery pack + bare BMS PWB; vertical harness ties all 4 circular shelves',
    dimsMm: 'Ø112 × 135 mm circular tower',
    massG: 55,
    imageUrl: cfElectronicsMountsImgUrl,
    accent: '#22d3ee',
  },
  retro_solid_a: {
    id: 'retro_solid_a',
    category: 'SEMI-COTS FAB',
    shortTitle: 'Config A Solid Retro Motor (Ext)',
    fullTitle: 'Config A External Solid De-Orbit Retro Motor (Star-4G Class)',
    originPart: 'External Expendable REM · Carbon Case + Graphite-Phenolic Bell',
    pwbSpec: '285 s Isp solid grain · S&A igniter boss + braided harness',
    mountingSpec: 'External CFRP radial thrust ring + 6× Y-truss clevis struts',
    dimsMm: 'Ø132 × 280 mm',
    massG: 1305,
    imageUrl: retroSolidAImgUrl,
    accent: '#f97316',
  },
  retro_hybrid_b: {
    id: 'retro_hybrid_b',
    category: 'SEMI-COTS FAB',
    shortTitle: 'Config B Hybrid Retro Engine (Ext)',
    fullTitle: 'Config B Scaled Tri-Truss Hybrid REM — 2× Symmetrical COPVs, Hybrid N₂O/HTPB Engine, 8-Jet RCS & 3× Latches',
    originPart: 'Scaled Equilateral CFRP Tri-Truss (3× Square X-Braced Bays) · 2× Symmetrical COPVs + Central Hybrid Engine',
    pwbSpec: '305 s Isp throttled N₂O/HTPB hybrid engine w/ billet manifold & graphite bell + 8× corner cold-gas RCS thrusters',
    mountingSpec: '3× yellow-anodized bottom male latches @ 0°/120°/240° mate into Config B pancake mortar female fittings',
    dimsMm: 'Ø334 × 245 mm truss (Engine Ø148×325)',
    massG: 3576,
    imageUrl: retroHybridBImgUrl,
    accent: '#fb923c',
  },
  loc_cartridge: {
    id: 'loc_cartridge',
    category: '3D-CF INTERIOR',
    shortTitle: 'LoC Gas-Channel Chip (SCAD 2.5:1)',
    fullTitle: 'FREYA 30×12×9.2 mm Lab-on-Chip w/ Internal Gas Channels, Barbed Inlet Tube, Scintillator & 3D-CF Clamp',
    originPart: 'True 2.5:1 Elongated Cartridge · Microfluidic Gas Channels + Stepped Barbed Inlet <- Flex Tube from Sample Tube Seal',
    pwbSpec: '3× Ø4 mm optical gas cells + 0.8 mm main & 2× 0.45 mm bypass gas channels + 4.5 mm scintillator + 3 mm SiPM',
    mountingSpec: '3D-printed CF-PEEK cutout rail & slim arched SiPM clamp bridge + micro PEEK pins (zero metal)',
    dimsMm: '30 × 12 × 9.2 mm (2.5:1)',
    massG: 6.05,
    imageUrl: cfLocSipmClampImgUrl,
    accent: '#38bdf8',
  },
  dgb_parachute: {
    id: 'dgb_parachute',
    category: '3D-CF INTERIOR',
    shortTitle: 'Flat Pancake Mortar (SCAD 4.7:1)',
    fullTitle: 'Carrier-OD Flat Integrated-Top Pancake Mortar (Ø450×95 mm, 4.74:1 SCAD Ratio) w/ 3× Female REM Latches',
    originPart: '3D-Printed CF-PEEK Flat Pancake Barrel + Slim Top-Side Ring Flange + 3× Top Female Latch Fittings (120°)',
    pwbSpec: 'True SCAD flat pancake proportion Ø450×95 (A) / Ø412×141 (B) == Carrier OD · Top flange Ø528/490 · 3× Female REM Latches',
    mountingSpec: 'Slim top-side flange seats on top of 3D-CF ring · 3× top female latches mate to 3× male REM release pins',
    dimsMm: 'Ø450×95 (A) / Ø412×141 (B) mm',
    massG: 635,
    imageUrl: cfPancakeMortarImgUrl,
    accent: '#fb7185',
  },
  dgb_parachute_cutaway: {
    id: 'dgb_parachute_cutaway',
    category: '3D-CF INTERIOR',
    shortTitle: 'Mortar Cutaway (SCAD 4.7:1 Chute)',
    fullTitle: '120° Cutaway of Flat Pancake Mortar (4.74:1 SCAD Ratio) Exposing Pleated DGB Canopy & Coiled Shrouds',
    originPart: 'Sectioned Flat 3D-CF Pancake Housing · Horizontal Pleated Orange DGB Canopy + Perimeter Coiled Kevlar Shrouds',
    pwbSpec: '1.8 m (A) / 2.8 m (B) DGB canopy stacked flat over perforated 3D-CF sabot & low-profile central breech · 12–16× coiled Kevlar shrouds',
    mountingSpec: '3× integral 3D-CF anchor loops feed central braided riser swivel beneath flat top lid & 3× female REM latch pockets',
    dimsMm: 'Ø450×95 (A) / Ø412×141 (B) cutaway',
    massG: 635,
    imageUrl: cfPancakeMortarCutawayImgUrl,
    accent: '#f97316',
  },
  antennas_latch: {
    id: 'antennas_latch',
    category: '3D-CF INTERIOR',
    shortTitle: 'Simplified CF Release + Actuator',
    fullTitle: 'Simplified 3D-CF Single-Bar Carrier Release Latch w/ Compact Trigger Actuator & Rabbit-Ear Ant',
    originPart: '3D-Printed CF-PEEK Single-Bar Cutout Latch + Visible Compact Micro Linear Solenoid Trigger Actuator',
    pwbSpec: 'Single pivot latch bar (zero bellcranks) directly tripped by miniature solenoid/pin-puller actuator',
    mountingSpec: 'PEEK pivot pin + 3D-CF actuator cradle on Rohacell bay rim + 2× spring-straight rabbit-ear whips',
    dimsMm: '28×10 mm latch / Ø11×20 mm act.',
    massG: 54,
    imageUrl: cfReleaseMechImgUrl,
    accent: '#c084fc',
  },
};

export const COTS_PWB_LIST: CotsPwbSpec[] = Object.values(COTS_PWB_CATALOG);

export interface HardwareArtifactImage {
  id: string;
  filename: string;
  title: string;
  category: HardwareCategory;
  dimsMm: string;
  massG: number;
  imageUrl: string;
}

export const HARDWARE_ARTIFACT_IMAGES: HardwareArtifactImage[] = [
  {
    id: 'ss_clamshell',
    filename: 'freya-ss-clamshell-180deg-halves-transparent.png',
    title: COTS_PWB_CATALOG.ss_clamshell.fullTitle,
    category: COTS_PWB_CATALOG.ss_clamshell.category,
    dimsMm: COTS_PWB_CATALOG.ss_clamshell.dimsMm,
    massG: COTS_PWB_CATALOG.ss_clamshell.massG,
    imageUrl: ssClamshellImgUrl,
  },
  {
    id: 'cf_mating_ring',
    filename: 'freya-cf-top-mating-ring-transparent.png',
    title: COTS_PWB_CATALOG.cf_mating_ring.fullTitle,
    category: COTS_PWB_CATALOG.cf_mating_ring.category,
    dimsMm: COTS_PWB_CATALOG.cf_mating_ring.dimsMm,
    massG: COTS_PWB_CATALOG.cf_mating_ring.massG,
    imageUrl: cfMatingRingImgUrl,
  },
  {
    id: 'aeroshell_deck',
    filename: 'freya-cf-avionics-deck-transparent.png',
    title: COTS_PWB_CATALOG.aeroshell_deck.fullTitle,
    category: COTS_PWB_CATALOG.aeroshell_deck.category,
    dimsMm: COTS_PWB_CATALOG.aeroshell_deck.dimsMm,
    massG: COTS_PWB_CATALOG.aeroshell_deck.massG,
    imageUrl: cfAeroshellDeckImgUrl,
  },
  {
    id: 'dgb_parachute',
    filename: 'freya-cf-pancake-mortar-transparent.png',
    title: COTS_PWB_CATALOG.dgb_parachute.fullTitle,
    category: COTS_PWB_CATALOG.dgb_parachute.category,
    dimsMm: COTS_PWB_CATALOG.dgb_parachute.dimsMm,
    massG: COTS_PWB_CATALOG.dgb_parachute.massG,
    imageUrl: cfPancakeMortarImgUrl,
  },
  {
    id: 'dgb_parachute_cutaway',
    filename: 'freya-cf-pancake-mortar-cutaway-transparent.png',
    title: COTS_PWB_CATALOG.dgb_parachute_cutaway.fullTitle,
    category: COTS_PWB_CATALOG.dgb_parachute_cutaway.category,
    dimsMm: COTS_PWB_CATALOG.dgb_parachute_cutaway.dimsMm,
    massG: COTS_PWB_CATALOG.dgb_parachute_cutaway.massG,
    imageUrl: cfPancakeMortarCutawayImgUrl,
  },
  {
    id: 'rem_tritruss',
    filename: 'freya-rem-tritruss-transparent.png',
    title: COTS_PWB_CATALOG.rem_tritruss.fullTitle,
    category: COTS_PWB_CATALOG.rem_tritruss.category,
    dimsMm: COTS_PWB_CATALOG.rem_tritruss.dimsMm,
    massG: COTS_PWB_CATALOG.rem_tritruss.massG,
    imageUrl: remTriTrussImgUrl,
  },
  {
    id: 'retro_solid_a',
    filename: 'freya-config-a-solid-retro-motor-transparent.png',
    title: COTS_PWB_CATALOG.retro_solid_a.fullTitle,
    category: COTS_PWB_CATALOG.retro_solid_a.category,
    dimsMm: COTS_PWB_CATALOG.retro_solid_a.dimsMm,
    massG: COTS_PWB_CATALOG.retro_solid_a.massG,
    imageUrl: retroSolidAImgUrl,
  },
  {
    id: 'retro_hybrid_b',
    filename: 'freya-config-b-hybrid-retro-engine-transparent.png',
    title: COTS_PWB_CATALOG.retro_hybrid_b.fullTitle,
    category: COTS_PWB_CATALOG.retro_hybrid_b.category,
    dimsMm: COTS_PWB_CATALOG.retro_hybrid_b.dimsMm,
    massG: COTS_PWB_CATALOG.retro_hybrid_b.massG,
    imageUrl: retroHybridBImgUrl,
  },
  {
    id: 'probe_mech_cutaway',
    filename: 'freya-science-probe-rev-c-cutaway-transparent.png',
    title: COTS_PWB_CATALOG.probe_mech_cutaway.fullTitle,
    category: COTS_PWB_CATALOG.probe_mech_cutaway.category,
    dimsMm: COTS_PWB_CATALOG.probe_mech_cutaway.dimsMm,
    massG: COTS_PWB_CATALOG.probe_mech_cutaway.massG,
    imageUrl: probeMechCutawayImgUrl,
  },
  {
    id: 'loc_cartridge',
    filename: 'freya-loc-gas-channel-chip-transparent.png',
    title: COTS_PWB_CATALOG.loc_cartridge.fullTitle,
    category: COTS_PWB_CATALOG.loc_cartridge.category,
    dimsMm: COTS_PWB_CATALOG.loc_cartridge.dimsMm,
    massG: COTS_PWB_CATALOG.loc_cartridge.massG,
    imageUrl: cfLocSipmClampImgUrl,
  },
  {
    id: 'battery',
    filename: 'freya-8cell-cf-battery-carriage-transparent.png',
    title: COTS_PWB_CATALOG.battery.fullTitle,
    category: COTS_PWB_CATALOG.battery.category,
    dimsMm: COTS_PWB_CATALOG.battery.dimsMm,
    massG: COTS_PWB_CATALOG.battery.massG,
    imageUrl: cfBatteryCradleImgUrl,
  },
  {
    id: 'antennas_latch',
    filename: 'freya-cf-release-latch-actuator-transparent.png',
    title: COTS_PWB_CATALOG.antennas_latch.fullTitle,
    category: COTS_PWB_CATALOG.antennas_latch.category,
    dimsMm: COTS_PWB_CATALOG.antennas_latch.dimsMm,
    massG: COTS_PWB_CATALOG.antennas_latch.massG,
    imageUrl: cfReleaseMechImgUrl,
  },
  {
    id: 'electronics_mounts',
    filename: 'freya-cots-pwb-cf-electronics-rack-transparent.png',
    title: 'Carrier Circular Stacked 3D-CF Avionics Tower (TX, Chute Release Controller, Altimeter & Batteries)',
    category: 'COTS BARE-PWB',
    dimsMm: 'Ø112 × 135 mm circular shelf stack',
    massG: 55,
    imageUrl: cfElectronicsMountsImgUrl,
  },
];

export function getCotsItemsForView(
  viewMode: ScadViewMode,
  configKey: 'A' | 'B' = 'A'
): CotsPwbSpec[] {
  const retroMotor =
    configKey === 'B' ? COTS_PWB_CATALOG.retro_hybrid_b : COTS_PWB_CATALOG.retro_solid_a;

  switch (viewMode) {
    case 'reentry_module':
      return [
        COTS_PWB_CATALOG.rem_tritruss,
        retroMotor,
        COTS_PWB_CATALOG.aeroshell_deck,
        COTS_PWB_CATALOG.rpi,
      ];
    case 'mortar_cutaway':
      return [
        COTS_PWB_CATALOG.dgb_parachute_cutaway,
        COTS_PWB_CATALOG.dgb_parachute,
        COTS_PWB_CATALOG.cf_mating_ring,
        COTS_PWB_CATALOG.antennas_latch,
      ];
    case 'carrier_release':
      return [
        COTS_PWB_CATALOG.dgb_parachute,
        COTS_PWB_CATALOG.dgb_parachute_cutaway,
        COTS_PWB_CATALOG.antennas_latch,
        COTS_PWB_CATALOG.arduino_altimeter,
      ];
    case 'carrier':
      return [
        COTS_PWB_CATALOG.dgb_parachute,
        COTS_PWB_CATALOG.dgb_parachute_cutaway,
        COTS_PWB_CATALOG.antennas_latch,
        COTS_PWB_CATALOG.arduino_altimeter,
      ];
    case 'probe':
      return [
        COTS_PWB_CATALOG.probe_mech_cutaway,
        COTS_PWB_CATALOG.loc_cartridge,
        COTS_PWB_CATALOG.battery,
        COTS_PWB_CATALOG.sipm,
      ];
    case 'probe_mech':
      return [
        COTS_PWB_CATALOG.probe_mech_cutaway,
        COTS_PWB_CATALOG.loc_cartridge,
        COTS_PWB_CATALOG.battery,
        COTS_PWB_CATALOG.sipm,
      ];
    case 'loc_chip':
      return [
        COTS_PWB_CATALOG.loc_cartridge,
        COTS_PWB_CATALOG.probe_mech_cutaway,
        COTS_PWB_CATALOG.sipm,
        COTS_PWB_CATALOG.battery,
      ];
    case 'section':
      return [
        COTS_PWB_CATALOG.ss_clamshell,
        COTS_PWB_CATALOG.cf_mating_ring,
        COTS_PWB_CATALOG.aeroshell_deck,
        COTS_PWB_CATALOG.dgb_parachute_cutaway,
      ];
    case 'exploded':
      return [
        COTS_PWB_CATALOG.ss_clamshell,
        COTS_PWB_CATALOG.aeroshell_deck,
        COTS_PWB_CATALOG.dgb_parachute,
        COTS_PWB_CATALOG.rem_tritruss,
      ];
    case 'assembled':
      return [
        COTS_PWB_CATALOG.ss_clamshell,
        COTS_PWB_CATALOG.cf_mating_ring,
        COTS_PWB_CATALOG.rem_tritruss,
        COTS_PWB_CATALOG.dgb_parachute,
      ];
    case 'reentry2d':
      return [];
    default:
      return [
        COTS_PWB_CATALOG.ss_clamshell,
        COTS_PWB_CATALOG.cf_mating_ring,
        COTS_PWB_CATALOG.aeroshell_deck,
        COTS_PWB_CATALOG.dgb_parachute_cutaway,
      ];
  }
}

export type CotsImageMap = Partial<Record<CotsPwbId, HTMLImageElement>>;

const cachedImages: CotsImageMap = {};
const listeners = new Set<() => void>();
let preloadPromise: Promise<CotsImageMap> | null = null;

function notifyListeners(): void {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore subscriber callback error
    }
  });
}

export function getCachedCotsImages(): CotsImageMap {
  return cachedImages;
}

export function getCotsImage(id: CotsPwbId): HTMLImageElement | null {
  const img = cachedImages[id];
  if (img && img.complete && img.naturalWidth > 0) {
    return img;
  }
  return null;
}

export function preloadCotsPwbImages(): Promise<CotsImageMap> {
  if (preloadPromise) return preloadPromise;

  preloadPromise = Promise.all(
    COTS_PWB_LIST.map(
      (item) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.referrerPolicy = 'no-referrer';
          img.onload = () => {
            cachedImages[item.id] = img;
            notifyListeners();
            resolve();
          };
          img.onerror = () => {
            resolve();
          };
          img.src = item.imageUrl;
        })
    )
  ).then(() => cachedImages);

  return preloadPromise;
}

export function ensureCotsImagesLoading(): Promise<CotsImageMap> {
  return preloadCotsPwbImages();
}

export function subscribeCotsImages(listener: () => void): () => void {
  listeners.add(listener);
  void preloadCotsPwbImages();
  return () => {
    listeners.delete(listener);
  };
}
