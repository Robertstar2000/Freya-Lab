export type RequirementScope = 'Both missions' | '2029 precursor' | '2031 follow-on';
export type RequirementGroup = 'Mission & delivery' | 'Probe & sampling' | 'Science & assay' | 'Relay & assurance';
export interface CurrentRequirement {
  id: string;
  group: RequirementGroup;
  scope: RequirementScope;
  requirement: string;
  source: string;
  evidence: string;
  verification: string;
}
export const REQUIREMENTS_REVISION = 'FREYA governing requirements · 13 Dec 2026 animation-master probe baseline';
export const REQUIREMENT_GROUPS: RequirementGroup[] = ['Mission & delivery','Probe & sampling','Science & assay','Relay & assurance'];
export const CURRENT_MISSION_BASELINES = [
  {config:'A',year:2029,capsules:1,capsuleDiameterM:0.8,retroBurnAllocationKg:20,probesPerCapsule:3,probeDesignMassKg:2,carrierChuteDiameterM:1.5},
  {config:'B',year:2031,capsules:2,capsuleDiameterM:1.1,retroBurnAllocationKg:40,probesPerCapsule:7,probeDesignMassKg:null,carrierChuteDiameterM:2},
] as const;

export const CURRENT_REQUIREMENTS: readonly CurrentRequirement[] = [
  {
    id:'M-01',group:'Mission & delivery',scope:'2029 precursor',
    requirement:'Deliver three identical 2 kg probes in one Ø0.8 m entry capsule. Allocate 20 kg at retro burn for the module, capsule and probes. Use a nominal Ø1.5 m carrier chute.',
    source:'December 10 pitch, slides 4, 7, 8',
    evidence:'Configuration A manifest and coupled mass and descent models.',
    verification:'Check as-built mass, stowed clearance, carrier extraction and sequential release.',
  },{
    id:'M-02',group:'Mission & delivery',scope:'2031 follow-on',
    requirement:'Plan two Ø1.1 m capsules at 40 kg each, seven probes per capsule, and a nominal Ø2.0 m carrier chute. Carry one payload set in three probes and a different set in the other four on each capsule.',
    source:'December 10 pitch, slides 4, 7',
    evidence:'Configuration B is an allocation and delivery model, not a settled payload design.',
    verification:'Freeze science payload sets, per-probe masses, packaging and qualification after precursor results.',
  },{
    id:'M-03',group:'Mission & delivery',scope:'Both missions',
    requirement:'Sequence rideshare separation, orientation, retro burn and module detach, passive entry, cover release and carrier extraction, one-at-a-time probe release, and nose-first delivery. Maintain delivery telemetry and hand over from capsule to probes during extraction.',
    source:'December 10 pitch, slide 6',
    evidence:'Mission Sim exercises event ordering and deployment timing.',
    verification:'Verify the full sequence with real trigger and fault cases, including missed delivery and telemetry handoff.',
  },{
    id:'M-04',group:'Mission & delivery',scope:'Both missions',
    requirement:'Use a 400 km parking orbit for the orbital scenario; compute and confirm attitude and the deorbit burn before ignition. Use optical navigation and a MEMS IMU. The 2029 baseline shows a solid retro motor; the 2031 concept shows hybrid propulsion.',
    source:'400 km lab baseline; December 10 pitch, slides 6–7',
    evidence:'Mission Sim models orbit, burn and the entry interface. Host and navigation readiness are unconfirmed.',
    verification:'Confirm rideshare interfaces and verify attitude estimation, deorbit targeting, maneuver authority and hot/cold ignition.',
  },{
    id:'M-05',group:'Mission & delivery',scope:'Both missions',
    requirement:'Provide passive atmospheric entry using an ablative heat shield and low center of gravity; verify cover release, carrier and chute deployment after the entry gate.',
    source:'December 10 pitch, slides 6–7',
    evidence:'Entry and descent models only; not qualification evidence.',
    verification:'Validate center of gravity, aerothermal margins, heat shield materials and deployment under representative loading.',
  },{
    id:'M-06',group:'Mission & delivery',scope:'Both missions',
    requirement:'Use ten cold-gas thrusters per configuration. Four tangential roll nozzles occupy two stations 180° apart, with two opposite-facing nozzles per station. Fire opposite-side pairs for clockwise or counterclockwise roll. Allocate the other six to X/Y translation and attitude changes about other axes.',
    source:'December 10 pitch, slide 7; owner-confirmed count and roll-pair topology',
    evidence:'The count and roll-pair topology are confirmed; mounting details and all-axis control authority are not yet verified.',
    verification:'Verify the ten-thruster layout, axis authority, packaging, plumbing and control allocation before hardware release.',
  },{
    id:'P-01',group:'Probe & sampling',scope:'2029 precursor',
    requirement:'Use a nominal 298 mm penetrator concept with a Ø100 mm top hat, Ø65 mm lower barrel, tapered nose and three fixed harpoon fins at 120° around the nose shoulder. Target approximately 50 m/s impact and acquire regolith from at least 5 cm below the surface.',
    source:'December 10 pitch, slides 8 and 12; December 12 carousel and impact trade study',
    evidence:'Probe OpenSCAD shows the concept; reference impact model estimates nose depth, not recovered sample depth. Default sandstone Poncelet depth is about 37 mm, below target.',
    verification:'Measure chute-stabilized impact, hardware survival and actual acquisition depth across representative terrain.',
  },{
    id:'P-02',group:'Probe & sampling',scope:'2029 precursor',
    requirement:'Use the same mini stepper to rotate and advance the center auger clockwise as viewed from above, inside the stationary structural sleeve. Target 8 auger revolutions per mm of axial descent and a maximum 40 mm stroke below the head (0.125 mm/rev; 320 turns end to end). Seat a stationary, sloped collection shield around the auger with a nominal Ø10.5 mm bore and about 0.2 mm radial flight clearance. Verify that the manufactured assembly runs without contact. Guide grains dislodged above the inlet onto the fixed chute. Slope the fixed chute 45° below horizontal from the central auger to the vial opening. Fit an enclosed eccentric-weight vibration motor beneath the fixed scraper to assist dry transfer to the parked vial. No-regolith controls shall bypass dosing and vibration.',
    source:'December 10 pitch, slide 8; December 12 auger feed and December 13 scraper angle',
    evidence:'OpenSCAD records the nominal rate, stroke, shield and 45° feed floor. The nominal shield, rotor and lid do not intersect at the checked positions. Torque transfer, tolerance stack-up and actual regolith delivery are not validated.',
    verification:'Measure travel over 320 turns. Verify coupling and stops, then test assisted flow, bridging and carryover with coarse and fines-rich Mars simulants at Mars gravity.',
  },{
    id:'P-03',group:'Probe & sampling',scope:'2029 precursor',
    requirement:'Provide 15 physical slots on one ring at 24° pitch: 14 independently sealed wedge vials and empty home slot 00. Maintain a 1.00 mm nominal clear inter-vial gap. Provide 4.00 cc working volume and at least 0.40 cc target gas headspace per vial. Use only clockwise motion viewed from the lid. For each dose/weigh dwell, park the vial nominally 5° upstream so the fixed wiper lies in the gap, pulse the ERM only during dosing, stop and settle, measure the added mass using the bottom piezo, then index only after the mass check passes.',
    source:'December 12 clockwise carousel and seal-cleaning trade',
    evidence:'Native 98 mm cavities give approximately 4.55 cc gross. The modeled unretracted wiper and 2.50 mm chute outlet clear the checked fill stops. The 0.4 cc headspace remains a minimum design target, not an as-built result.',
    verification:'Measure installed volume and headspace, terminal-chute flow, angular repeatability and contact-free resonance over thermal and post-impact tolerances. Verify no reverse index and a positive dose/advance interlock.',
  },{
    id:'P-04',group:'Probe & sampling',scope:'2029 precursor',
    requirement:'Keep the common lid raised through dosing and the final clockwise cleaning pass. A fixed flexible blade wiper, nominally 7° clockwise downstream of the scraper, may wipe during indexing. After the last dose or tare, turn off the vibrator and complete the final wipe pass. Confirm empty slot 00 and the scraper/wiper are aligned with the common science lid relief before lowering it once to seal the 14 occupied positions.',
    source:'December 12 clockwise carousel and seal-cleaning trade',
    evidence:'Native conservative swept-envelope checks clear the full 12 mm stroke with the blade parked. This is not evidence of sealing, blade performance, or no-regolith control protection.',
    verification:'Test lid-home interlock, C-ring stiffness and simultaneous seal compression. Measure leakage-induced pressure drift over the observation interval and require it to stay within an allocated share of the smallest reportable pressure signal. Repeat with coarse and fine simulant, cold and post-impact; check indexing torque and blade wear.',
  },{
    id:'P-05',group:'Probe & sampling',scope:'2029 precursor',
    requirement:'Support the 14-vial assembly within the nominal Ø65 mm body and 10 mm radial shell. Use the printed carbon-composite outer wall and fixed sleeve around the auger as parallel concept load paths to the top-hat bulkhead. The rotating screw, drive, vessels and sensors are not primary struts. Retain and protect the rotor, lids and sensors during impact. Print six integral triangular external gussets with each clamshell half, totaling twelve at 30° pitch. Use a blended lower toe and broad upper foot without thinning the root. Clock the gussets 15° off the service splits and retain the nominal 100 mm top-hat envelope.',
    source:'December 12 14-vial carousel and impact-survival trade study',
    evidence:'Geometry and first-order loads only. The 10,000 g axial screen is not a qualification result; assembled mass and component shock remain open.',
    verification:'Qualify the actual printed layup, rib roots, clamshell seams, end rings and joints. Do not accept mass removal as strength-equivalent without comparative evidence. Instrument the nose, rotor and lid during representative axial and off-axis impact. Verify sealed-vial isolation and full post-impact operation.',
  },{
    id:'P-06',group:'Probe & sampling',scope:'2029 precursor',
    requirement:'Stow the folded probe parachute and shrouds below the top-hat rim. Stow one piano-wire antenna in a circular groove near the outside edge, with its fixed lead transitioning from the nominal vertical installed direction into the horizontal coil. Attach separate weak pull-away lines from inside the carrier top to the free antenna end and to the packed parachute. After the probe drops, each line shall extract its own item and then break away. The antenna root and parachute bridle remain attached to the probe.',
    source:'Owner-directed probe deployment and stowage revision',
    evidence:'Native nominal crown groove and wire transition; independent pull-away paths shown in the carrier interface view and deployment drawing. No reels.',
    verification:'Demonstrate probe clearance before line tension, independently verify full wire/chute extraction before breakaway, and test lead angle, snagging, retention, inflation and RF. Weak-link loads, lengths and relative timing are not frozen.',
  },{
    id:'P-07',group:'Probe & sampling',scope:'2029 precursor',
    requirement:'Use seal integrity to select the rim cleaner. Small transfers of the same dry regolith between sampled vials are a secondary risk if net dose stays within tolerance and the transfer does not carry preloaded medium. Independently protect the no-regolith controls and prevent transfer of exposed reagents. No claim of acceptable blank contamination is made from the shared tool alone.',
    source:'Owner-selected seal priority; December 12 clockwise carousel and seal-cleaning trade',
    evidence:'The thin compliant blade is the first prototype and a brush is the comparator. No new actuator is required. The independent control protection is not yet designed.',
    verification:'Measure leakage, control contamination, reagent carryover, residual grit, blade debris and peak torque on the same rig. Validate control shielding or another independent exclusion method; do not infer protection from skipping dosing.',
  },{
    id:'P-08',group:'Probe & sampling',scope:'2029 precursor',
    requirement:'Reserve a dedicated 60 × 57 × 33 mm upper-head power envelope per probe at z=244–277 mm. The nominal two-cell cassette sits below the unchanged parachute/antenna crown. Package the flight computer, controller and radio separately, on removable screws in integral shell standoffs. Keep serviceable wiring outside the battery cell envelope.',
    source:'Owner-directed per-probe power-storage trade and mechanical fit review',
    evidence:'Native OpenSCAD locates two reference Ø26 × 50.4 mm primary cells and their mounting cradle. Estimated storage mass is 152–176 g with margin against a 264 g per-probe allocation. This is not flight cell selection or an updated total mass closure.',
    verification:'Check actual connector and removal clearances, shock restraint, thermal behavior, cold pulse current, installed center of gravity and mass. Heat and optional capacitor buffering are trade options, not installed hardware.',
  },{
    id:'P-09',group:'Probe & sampling',scope:'2029 precursor',
    requirement:'Use the owner-approved FREYA Probe Ops – Preloaded Vials animation as the controlling probe arrangement and kinematic sequence. Do not use illustration pixel scales as manufacturing dimensions. Keep the lid closed before fill, lift clear, descend and rotate the center auger, dose and settle one position at a time, weigh before clockwise indexing, bypass the two no-regolith controls, then final-wipe, park 00, reseal once, vibration-mix individually, log pressure and temperature and buffer for relay. No in-flight medium release.',
    source:'Owner-designated 13 December corrected probe animation',
    evidence:'Animation-to-CAD and operations crosswalk in the probe integration trade; CAD and animation preserve the same fixed/moving relationships.',
    verification:'Use the chapter-by-chapter crosswalk at each design review. Test the full end-to-end sequence with electrical and mechanical interlocks and without relying on illustrative timing or relay windows.',
  },{
    id:'P-10',group:'Probe & sampling',scope:'2029 precursor',
    requirement:'Print the board mounts, carousel motor ledges, seam holes, and segregated axial loom grooves in the clamshell halves. Print the carrier hoops, retention webs and dry piezo exits as one carousel frame. Integrate the stationary chute, collection shield, vibration motor cradle and wiper seat as one feed-tool print. Integrate the lid motor foot and parachute and antenna stowage in the crown. Keep sensors, seals, replaceable blade, metal load interfaces and the fourteen pressure vessels separate. Prefer standard motors, bearings, fasteners and connectors and use custom parts only where the geometry or acceptance test requires them.',
    source:'Animation-master integration and part-count trade, 13 December 2026',
    evidence:'Native isolated SCAD, STL and three-view sheets show the printed interfaces. Placeholder holes are not approved threads or selected motors.',
    verification:'Check seating, tool access, layer strength, fastener bearing/pull-out, post-impact retention and printed tolerances. Confirm a continuous dry harness route across fixed, lifting and rotary domains without fouling the auger, carrier, battery or seals.',
  },{
    id:'P-11',group:'Probe & sampling',scope:'2029 precursor',
    requirement:'Keep the 14 dry-side piezo connections on the rotating assembly; use a non-winding rotating-to-fixed interface. Keep the 14 pressure sensors on a separate flex harness following the lid stroke. Provide strain relief at fixed and moving anchors. Separate sensor lines from motor and power lines; do not route conductors through vial floors, seal lands or the auger bore.',
    source:'Animation-master electrical interface trade and probe wiring drawing',
    evidence:'Open dry-routing features and nominal paths are modeled. The rotating interface, protection of controls, final wiring bend radius and terminal pinout are not released.',
    verification:'Select and bench-test the interface across the full clockwise fill, wipe, park and service sequence. Verify resonance versus harness/coupling noise, piezo drive isolation, pressure addressability, flex cycle life, post-impact continuity, and no wire crossing of the sample path.',
  },{
    id:'S-01',group:'Science & assay',scope:'2029 precursor',
    requirement:'Provide 14 individually identified assay positions. Preload the assigned medium or control charge; seal and sterilize the vials before flight. Keep them sealed until opening for the filling sequence. The demonstration allocates five matched D/L pairs (glucose, ribose, glyceraldehyde, lactate and alanine), formate, a null control, an Abiotic comparison and a Procedural blank. Composition and acceptance criteria are provisional. The precursor readout is pressure.',
    source:'December 10 pitch, slides 3, 5 and 8; December 12 engineering allocation and provisional controls',
    evidence:'Fourteen-vial manifest and simulation mapping. Control compositions and acceptance limits remain open.',
    verification:'Verify formulation, identity, compatibility, sterility, controls and acceptance limits before qualification.',
  },{
    id:'S-02',group:'Science & assay',scope:'2029 precursor',
    requirement:'During filling, use each vial’s bottom piezoelectric transducer to estimate added regolith mass from resonance against the preloaded-vial tare. Switch off the scraper vibrator and wait for a verified settling criterion before resonance. Inhibit dosing at the calibrated limit; do not advance on an unconfirmed sample dose.',
    source:'December 10 pitch, slide 8; current mass-before-mix operating decision',
    evidence:'Science Sim illustrates the dose-to-resonance cutoff. No flight calibration is available.',
    verification:'Calibrate against independent measured masses with the assigned preload present. Verify vibration decay, the mass-check gate, overfill protection and headspace.',
  },{
    id:'S-03',group:'Science & assay',scope:'2029 precursor',
    requirement:'After all vials have been resealed, vibrate each vial individually with the same piezoelectric transducer to mix the added regolith with its preloaded medium. No in-flight medium release or metering step is required.',
    source:'December 10 pitch, slide 8; current per-vial mix sequence',
    evidence:'The live operating sequence models sealed, one-vial-at-a-time mixing.',
    verification:'Verify mix repeatability, energy and heat input, carryover and independent vial containment.',
  },{
    id:'S-04',group:'Science & assay',scope:'2029 precursor',
    requirement:'Use one MEMS pressure sensor on each of the 14 individually closing lid pods. Establish pressure baselines and separately record each sealed vial by probe and vial identity. Record temperature alongside pressure with timestamps, and characterize headspace volume. Target interpretable results within one Martian sol.',
    source:'December 10 pitch, slides 5 and 8',
    evidence:'Science Sim uses synthetic pressure and leakage scenarios, not observations from Mars.',
    verification:'Qualify sensitivity, drift, temperature compensation, leakage and time-series completeness in representative conditions.',
  },{
    id:'S-05',group:'Science & assay',scope:'2029 precursor',
    requirement:'Compare paired D/L pressure trajectories against formate and qualified controls, including the null, abiotic comparison and procedural blank as appropriate. Report uncertainty, temperature, leaks, mass asymmetry and invalid or missing records. A pressure difference is not itself proof of life.',
    source:'December 10 pitch, science objective; current extended abstract interpretation limits',
    evidence:'Current lab distinguishes synthetic paired asymmetry from qualified evidence and from proof of biological origin.',
    verification:'Set analysis, validity and non-detection thresholds before evaluating blinded controls.',
  },{
    id:'S-06',group:'Science & assay',scope:'2029 precursor',
    requirement:'Use the flight computer as the master for all probe operations. A separate controller board shall execute commands and report readings and faults; interface to 14 lid MEMS sensors by flex, 14 rotor piezos via a rotating-to-fixed electrical interface, the scraper ERM motor, the single auger stepper that both rotates and advances the auger, and the radio. The controller shall manage and protect battery and/or supercapacitor power, provide protected computer startup power, and enable loads as commanded. Both boards and all probe loads shall use the probe’s own power allotment, independently of the carrier and reentry module after release. Before release, support an isolated carrier-fed keep-alive rail. Prevent backfeed or charging of primary cells, and transfer to probe power at separation without resetting or losing mission state.',
    source:'December 12 owner-specified computer, controller, harness and energy-storage architecture; electrical drawings E-01 to E-03.',
    evidence:'Schematic harness, logical channel, power and separate mechanical board envelopes; no adapter, bus, pinout, power rating or rotating feedthrough has been selected.',
    verification:'Verify lid flex travel, post-impact harness continuity, rotating interface and vial channel identity, piezo drive/read isolation, computer command authority, storage protection, and carrier-to-probe handoff under open and intermittent connection.',
  },{
    id:'C-01',group:'Relay & assurance',scope:'2029 precursor',
    requirement:'Use the single deployable piano-wire antenna defined by P-06; establish a measured link budget for that configuration. Continue logging and buffer timestamped pressure and temperature records while out of contact. Upload when a supported probe-to-orbiter link is available; forward to Earth during an available downlink.',
    source:'December 10 pitch, slide 6; current relay-window operating decision',
    evidence:'Illustrative link inputs and window playback only; no measured antenna gain, relay service, or Earth-contact schedule confirmed.',
    verification:'Qualify antenna deployment, radio link, relay partner compatibility, buffering, time tags and end-to-end delivery.',
  },{
    id:'Q-01',group:'Relay & assurance',scope:'Both missions',
    requirement:'Track configuration identity and valid telemetry. Demonstrate energy and thermal budgets plus probe survival and safe containment before flight.',
    source:'December 10 pitch, slides 4–8; engineering verification gates',
    evidence:'Model and conceptual CAD results do not qualify flight hardware.',
    verification:'Close coupled system, environmental, shock, radio and planetary-protection evidence before flight release.',
  },
];

export const CURRENT_REQUIREMENTS_DOCUMENT = {
  revision: REQUIREMENTS_REVISION,
  authority: 'FREYA Mission Pitch (12-10), slides 4–8 and 12, for mission allocations; December 12 review supersedes earlier carousel geometry for the 2029 probe.',
  qualification: 'Design baseline. No flight hardware requirement is qualified by this register.',
  baselines: CURRENT_MISSION_BASELINES,
  requirements: CURRENT_REQUIREMENTS,
};
