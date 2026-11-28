import type { ScadViewMode } from '../types/freya';
import rpiImgUrl from '../assets/images/cots_rpi_pwb_1795836110809.jpg';
import imuImgUrl from '../assets/images/cots_mems_imu_pwb_1795836111786.jpg';
import uhfImgUrl from '../assets/images/cots_uhf_transponder_pwb_1795836112657.jpg';
import battImgUrl from '../assets/images/cots_battery_pack_mount_1795836114771.jpg';
import sipmImgUrl from '../assets/images/cots_sipm_driver_pwb_1795836116331.jpg';
import retroSolidAImgUrl from '../assets/images/semi_retro_solid_a_1795838274009.jpg';
import retroHybridBImgUrl from '../assets/images/semi_retro_hybrid_b_1795838275917.jpg';
import locCartridgeImgUrl from '../assets/images/semi_loc_cartridge_1795838276867.jpg';
import dgbParachuteImgUrl from '../assets/images/semi_dgb_parachute_1795838277977.jpg';
import arduinoAltimeterImgUrl from '../assets/images/cots_arduino_altimeter_pwb_1795838280216.jpg';
import coiledAntennasLatchImgUrl from '../assets/images/semi_coiled_antennas_latch_1795838280608.jpg';

export type CotsPwbId =
  | 'rpi'
  | 'imu'
  | 'uhf'
  | 'battery'
  | 'sipm'
  | 'retro_solid_a'
  | 'retro_hybrid_b'
  | 'loc_cartridge'
  | 'dgb_parachute'
  | 'arduino_altimeter'
  | 'antennas_latch';

export type HardwareCategory = 'COTS BARE-PWB' | 'SEMI-COTS FAB';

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
  rpi: {
    id: 'rpi',
    category: 'COTS BARE-PWB',
    shortTitle: 'RPi Zero 2 W (Bare PWB)',
    fullTitle: 'Raspberry Pi Zero 2 W / CM4 Flight Computer',
    originPart: 'UK/Int’l COTS · BCM2710A1 Quad-Core Bare FR-4 PWB',
    pwbSpec: 'Unenclosed bare PWB · conformal coat · 0.5W sleep',
    mountingSpec: '4× M2.5 Ti hex standoffs + silicone grommets + Al-7075 rail',
    dimsMm: '65 × 30 × 5 mm',
    massG: 14,
    imageUrl: rpiImgUrl,
    accent: '#34d399',
  },
  imu: {
    id: 'imu',
    category: 'COTS BARE-PWB',
    shortTitle: '9-DOF MEMS IMU + Baro PWB',
    fullTitle: '9-DOF MEMS IMU & Barometer Sensor Board',
    originPart: 'JP/DE Int’l COTS · TDK ICM-42688-P + Bosch BMP390',
    pwbSpec: 'Bare 4-layer FR-4 PWB · QFN MEMS + TCXO · JST-GH',
    mountingSpec: '4× M2 Ti standoffs + EPDM dampers + Al-7075 L-bracket',
    dimsMm: '28 × 28 × 4 mm',
    massG: 8,
    imageUrl: imuImgUrl,
    accent: '#38bdf8',
  },
  uhf: {
    id: 'uhf',
    category: 'COTS BARE-PWB',
    shortTitle: '400 MHz Radio TX / Transponder PWB',
    fullTitle: '400 MHz UHF Radio Transmitter & Relay Transponder Board',
    originPart: 'CH/US Int’l COTS · Semtech SX1262 / CC1120 Bare RF PWB',
    pwbSpec: 'Bare FR-4 PWB · 50Ω microstrip + dual edge-launch SMA',
    mountingSpec: '4× M2.5 SS hex standoffs + Al thermal saddle + coax tie-down',
    dimsMm: '44 × 24 × 6 mm',
    massG: 16,
    imageUrl: uhfImgUrl,
    accent: '#fb923c',
  },
  battery: {
    id: 'battery',
    category: 'COTS BARE-PWB',
    shortTitle: 'Li-SOCl₂ / 18650 Pack + BMS PWB',
    fullTitle: 'Space-Heritage Li-SOCl₂ / 18650 Battery Pack & Bare BMS PWB',
    originPart: 'FR/TW Int’l COTS · Saft LSH-20 / Molicel + Bare BMS PWB',
    pwbSpec: 'Nickel-tabbed cells + Kapton wrap + exposed FR-4 BMS PWB',
    mountingSpec: 'Machined Al-7075 cradle + twin SS P-clamps + EPDM pads',
    dimsMm: '66 × 58 × 22 mm',
    massG: 148,
    imageUrl: battImgUrl,
    accent: '#facc15',
  },
  sipm: {
    id: 'sipm',
    category: 'COTS BARE-PWB',
    shortTitle: 'Shared SiPM HV-Bias & SPI Bus PWB',
    fullTitle: 'Shared 30 V SiPM HV-Bias & 5× Digital Scintillator SPI Bus Bare PWB',
    originPart: 'JP/DE Int’l COTS · 30V Boost Bias + SPI Bus + TMC2209 Driver',
    pwbSpec: 'Bare FR-4 PWB · feeds 5× per-LoC digital scintillators + Kapton FPC',
    mountingSpec: '4× M2.5 Ti standoffs + Al-7075 bulkhead bracket (replaces 95 g block)',
    dimsMm: '40 × 32 × 4 mm',
    massG: 28,
    imageUrl: sipmImgUrl,
    accent: '#a78bfa',
  },
  arduino_altimeter: {
    id: 'arduino_altimeter',
    category: 'COTS BARE-PWB',
    shortTitle: 'Arduino + Digital Altimeter PWBs',
    fullTitle: 'Arduino ATmega328P Sequencer & Digital Barometric Altimeter Bare PWBs',
    originPart: 'IT/DE Int’l COTS · Arduino Nano Bare PWB + Bosch BMP390/MS5611',
    pwbSpec: 'Unenclosed bare FR-4 PWBs · static-port barb + UART/I²C',
    mountingSpec: 'M2.5 Ti hex standoffs + orange silicone grommets on Al-7075 deck',
    dimsMm: '45 × 18 & 24 × 20 mm',
    massG: 12,
    imageUrl: arduinoAltimeterImgUrl,
    accent: '#22d3ee',
  },
  retro_solid_a: {
    id: 'retro_solid_a',
    category: 'SEMI-COTS FAB',
    shortTitle: 'Config A Solid Retro Motor',
    fullTitle: 'Config A Solid De-Orbit Retro Motor (Star-4G Class)',
    originPart: 'Semi-COTS Fabricated · Carbon-Ti Case + Graphite-Phenolic Bell',
    pwbSpec: '285 s Isp solid grain · S&A igniter boss + braided harness',
    mountingSpec: 'Machined Al-7075 radial thrust ring + 6× Y-truss clevis struts',
    dimsMm: 'Ø132 × 280 mm',
    massG: 2650,
    imageUrl: retroSolidAImgUrl,
    accent: '#f97316',
  },
  retro_hybrid_b: {
    id: 'retro_hybrid_b',
    category: 'SEMI-COTS FAB',
    shortTitle: 'Config B Hybrid Retro Engine',
    fullTitle: 'Config B Throttlable N₂O / HTPB Hybrid De-Orbit Engine',
    originPart: 'Semi-COTS Fabricated · N₂O Tank + Solenoid Valve + HTPB Chamber',
    pwbSpec: '305 s Isp throttled hybrid · closed-loop Δv burn cutoff',
    mountingSpec: 'Al-7075 gimbal/truss A-frame struts + upper tank tie-back collar',
    dimsMm: 'Ø148 × 325 mm',
    massG: 3180,
    imageUrl: retroHybridBImgUrl,
    accent: '#fb923c',
  },
  loc_cartridge: {
    id: 'loc_cartridge',
    category: 'SEMI-COTS FAB',
    shortTitle: 'LoC + Digital Scintillator & SiPM Clamp',
    fullTitle: 'FREYA 30×12×9.2 mm Lab-on-Chip w/ Digital Scintillator Counter & Ti SiPM Clamp',
    originPart: 'Semi-COTS Fab · Borosilicate/PMMA + EJ-200/SiPM + 24-bit Counter PWB',
    pwbSpec: '3× Ø4 mm cells + 4.5 mm scintillator + 3 mm SiPM + 24-bit SPI counter',
    mountingSpec: 'Machined Ti-6Al-4V dual-finger SiPM clamp bridge + PEEK gasket + 2× M1.3',
    dimsMm: '30 × 12 × 9.2 mm',
    massG: 7,
    imageUrl: locCartridgeImgUrl,
    accent: '#38bdf8',
  },
  dgb_parachute: {
    id: 'dgb_parachute',
    category: 'SEMI-COTS FAB',
    shortTitle: 'Wide 70 mm Pancake DGB Mortar & Shrouds',
    fullTitle: 'Short Wide 70 mm Pancake DGB Parachute Mortar (Full Top-Cover Width)',
    originPart: 'Semi-COTS Fab · Spun Al-7075/CFRP Dish + Ripstop Kevlar DGB Canopy',
    pwbSpec: '70 mm tall × Ø482 (A) / Ø736 mm (B) wide dish · frees avionics chamber',
    mountingSpec: 'Perimeter bolt flange + 3× forged Ti bridle clevises + pyro sabot plate',
    dimsMm: 'Ø482/736 × 70 mm pancake',
    massG: 620,
    imageUrl: dgbParachuteImgUrl,
    accent: '#fb7185',
  },
  antennas_latch: {
    id: 'antennas_latch',
    category: 'SEMI-COTS FAB',
    shortTitle: '2× Rabbit-Ear Piano-Wire Ant + Latch',
    fullTitle: '2× Coiled-to-Straight Rabbit-Ear Piano-Wire UHF Antennas & SMA Release Latch',
    originPart: 'Semi-COTS Fabricated · Spring-Steel Piano Wire (Carrier & Probe Shared)',
    pwbSpec: 'Stowed coiled -> springs straight (±38° V-dipole rabbit-ear) + cam pawl',
    mountingSpec: 'Dual PTFE SMA bulkhead standoffs + Al-7075 bellcrank & cam bracket',
    dimsMm: '2× 187 mm whip / 48×32 mm',
    massG: 94,
    imageUrl: coiledAntennasLatchImgUrl,
    accent: '#c084fc',
  },
};

export const COTS_PWB_LIST: CotsPwbSpec[] = Object.values(COTS_PWB_CATALOG);

export function getCotsItemsForView(
  viewMode: ScadViewMode,
  configKey: 'A' | 'B' = 'A'
): CotsPwbSpec[] {
  const retroMotor =
    configKey === 'B' ? COTS_PWB_CATALOG.retro_hybrid_b : COTS_PWB_CATALOG.retro_solid_a;

  switch (viewMode) {
    case 'reentry_module':
      return [
        retroMotor,
        COTS_PWB_CATALOG.imu,
        COTS_PWB_CATALOG.rpi,
        COTS_PWB_CATALOG.battery,
      ];
    case 'carrier_release':
      return [
        COTS_PWB_CATALOG.arduino_altimeter,
        COTS_PWB_CATALOG.antennas_latch,
        COTS_PWB_CATALOG.uhf,
        COTS_PWB_CATALOG.battery,
      ];
    case 'carrier':
      return [
        COTS_PWB_CATALOG.dgb_parachute,
        COTS_PWB_CATALOG.arduino_altimeter,
        COTS_PWB_CATALOG.antennas_latch,
        COTS_PWB_CATALOG.battery,
      ];
    case 'probe':
      return [
        COTS_PWB_CATALOG.loc_cartridge,
        COTS_PWB_CATALOG.sipm,
        COTS_PWB_CATALOG.uhf,
        COTS_PWB_CATALOG.antennas_latch,
      ];
    case 'probe_mech':
      return [
        COTS_PWB_CATALOG.loc_cartridge,
        COTS_PWB_CATALOG.sipm,
        COTS_PWB_CATALOG.antennas_latch,
        COTS_PWB_CATALOG.battery,
      ];
    case 'loc_chip':
      return [
        COTS_PWB_CATALOG.loc_cartridge,
        COTS_PWB_CATALOG.sipm,
        COTS_PWB_CATALOG.rpi,
      ];
    case 'section':
      return [
        retroMotor,
        COTS_PWB_CATALOG.dgb_parachute,
        COTS_PWB_CATALOG.loc_cartridge,
        COTS_PWB_CATALOG.arduino_altimeter,
      ];
    case 'exploded':
      return [
        retroMotor,
        COTS_PWB_CATALOG.dgb_parachute,
        COTS_PWB_CATALOG.antennas_latch,
        COTS_PWB_CATALOG.loc_cartridge,
      ];
    case 'assembled':
      return [
        retroMotor,
        COTS_PWB_CATALOG.dgb_parachute,
        COTS_PWB_CATALOG.imu,
        COTS_PWB_CATALOG.uhf,
      ];
    case 'reentry2d':
    default:
      return [
        retroMotor,
        COTS_PWB_CATALOG.dgb_parachute,
        COTS_PWB_CATALOG.loc_cartridge,
        COTS_PWB_CATALOG.uhf,
      ];
  }
}

const imageCache: Partial<Record<CotsPwbId, HTMLImageElement>> = {};
let loadPromise: Promise<void> | null = null;
const listeners = new Set<() => void>();

export function subscribeCotsImages(cb: () => void): () => void {
  listeners.add(cb);
  ensureCotsImagesLoading();
  return () => {
    listeners.delete(cb);
  };
}

export function ensureCotsImagesLoading(): Promise<void> {
  if (loadPromise) return loadPromise;
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    loadPromise = Promise.resolve();
    return loadPromise;
  }
  loadPromise = Promise.all(
    COTS_PWB_LIST.map(
      (item) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            imageCache[item.id] = img;
            listeners.forEach((fn) => fn());
            resolve();
          };
          img.onerror = () => resolve();
          img.src = item.imageUrl;
        })
    )
  ).then(() => undefined);
  return loadPromise;
}

export function getCotsImage(id: CotsPwbId): HTMLImageElement | null {
  ensureCotsImagesLoading();
  const img = imageCache[id];
  return img && img.complete && img.naturalWidth > 0 ? img : null;
}
