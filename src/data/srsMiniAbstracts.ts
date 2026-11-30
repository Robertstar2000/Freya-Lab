/**
 * Authoritative 1-paragraph mini-abstract explanations for every section,
 * paragraph, sub-paragraph, and individual Requirement ID (160/160) in
 * FREYA-SRS-FDS001-R12.
 */

export const SRS_SECTION_ABSTRACTS = {
  docControl:
    'This document control header establishes formal configuration governance for the FREYA System Requirements Specification (FREYA-SRS-FDS001-R12). It locks the active baseline revision, governing source authority, active vehicle configuration (Config A or Config B), and live compliance counts so every engineering review, trade study, direct .pdf SRS download, .csv compliance export, and CAD/STL package traces unambiguously to a single synchronized design state.',

  sec1:
    'Section 1.0 defines the overall mission context, scope boundaries, and live physics coupling of this specification. Rather than treating requirements as static prose that drifts from the hardware design, this section binds the governing mission description directly to the live orbital, thermal, mechanical, and science models so any parameter change immediately exposes margin impacts.',

  sec1_1:
    'Paragraph 1.1 summarizes the overarching FREYA mission concept—deploying a compact multi-probe Mars surface network via a passive 70° sphere-cone entry vehicle and detachable reentry module. It establishes the top-level architectural intent that every downstream hardware, software, and science requirement must serve.',

  sec1_2:
    'Paragraph 1.2 delineates the exact engineering boundaries of the specification across Configurations A and B, clarifying what falls under mission control, flight hardware, flight software, and qualification governance. Defining explicit scope boundaries prevents unallocated requirements or unverified host-vehicle assumptions from slipping through review gates.',

  sec1_3:
    'Paragraph 1.3 provides a real-time verification snapshot linking the active workspace inputs (orbit, wet mass, aeroshell/TPS sizing, DGB extraction, and UHF energy) to their computed physical outputs and governing SRS IDs. This table allows systems engineers to confirm top-level mission closure at a glance before inspecting subsystem registers.',

  sec2:
    'Section 2.0 decomposes the integrated FREYA flight system into four physically separable elements plus their parametric CAD clearances and bottom-up mass budget. Establishing crisp physical, structural, and electrical boundaries between elements is mandatory because each element separates cleanly in flight and transfers authority to the next surviving element.',

  sec2_elements: {
    Aeroshell:
      'Paragraph 2.1 defines the passive 70° sphere-cone entry capsule shielding the stowed payload from hypersonic heating and deceleration. Its outer backshell consists of 2× strictly 180° ultra-thin stainless steel clamshell halves (0.18/0.20 mm) with a smooth unbroken aerodynamic OML and a raw flush bottom edge (NO continuous bent bottom flange)—joined along twin full-height 90° inward-bent vertical mating flanges with internal M3 screws (8/side = 16), stiffened internally by 12 vertical virtual stringers formed via inward U-shaped bends every 30° (6/half running bottom-to-top to avoid aerodynamic drag), plus 12 inward top bent tabs screwing into a flush-OML 3D-printed carbon-fiber top cover mating ring (wide open central hole clearing the carrier and carrier-OD Integrated-Top Pancake Mortar together, top-side seating land for the small mortar flange, 24 M3 screw holes) and 12 discrete 90°-perpendicular inward bottom tabs screwing into 12 matching slanted M3 bosses on the perimeter of a monolithic 1-piece 3D-CF filament honeycomb space-frame avionics deck structurally glued (RTV-560/EA-9394) to the 70° SLA-561V heat shield with a recessed cutout seating the carrier within ≤ 35 mm of the TPS.',
    'Reentry module':
      'Paragraph 2.2 defines the detachable upper propulsion and attitude-control stage responsible for host separation, retro-burn alignment, de-orbit deceleration, and heat-shield entry pointing. Isolating propulsion and cold-gas attitude control into a jettisonable triangular 3-square space-frame module—latched via 3 bottom-mounted male release mechanisms into the 3 female latch fittings on top of the Integrated-Top Pancake Mortar—eliminates propulsion mass before atmospheric entry and keeps the entry capsule purely passive and aerodynamically stable.',
    Carrier:
      'Paragraph 2.3 defines the parachuted dispenser bus extracted from the aeroshell at 10 km altitude to sequence and release the individual science probes. Its Carrier-OD Integrated-Top 3D-CF Pancake DGB Parachute Mortar (matching exact carrier OD Ø450 mm A / Ø412 mm B so it ejects cleanly through the 3D-CF top ring WITH the carrier simultaneously when the mortar fires, topped by a small top-side ring seating flange and 3 female REM latch fittings), integral shroud loops, battery cradle, bare-PWB electronics racks, and simplified single-bar 3D-CF probe release latches driven by a compact micro linear actuator are all 3D-printed continuous carbon-fiber (CF-PEEK) with weight-saving cutouts and zero interior metal.',
    Probe:
      'Paragraph 2.4 defines the self-contained ~2 kg target (1.15 kg CBE / 1.38 kg +20% MGA) surface science penetrator responsible for drogue-stabilized impact, post-penetration stability via 3× integral swept harpoon-like fins machined monolithically from the hardened steel penetrating head (extending out to the R = 50 mm upper top-hat radius with zero moving anchor pins, springs, or keeper solenoid), subsurface regolith extraction via an unobstructed open steel nose bore (no base scraper) and helical auger lifting soil to an upper scraper blade positioned between the 7-tube carousel and sealing cover, sealed Lab-on-Chip microfluidic gas-channel assay execution via flexible transfer tubes, and UHF Earth relay. All internal probe racks, 8-cell 3D-CF battery carriage, bulkheads, and per-LoC SiPM clamps are 3D-printed CF-PEEK with lightening cutouts (zero interior metal), maximizing science margin inside the distributed surface network.',
  } as Record<string, string>,

  sec2_5:
    'Paragraph 2.5 enforces live parametric OpenSCAD geometric assertions (SCAD-01 through SCAD-15) across the smooth-OML 2× strictly 180° thin stainless steel clamshell halves (raw unbent bottom edge, twin 90° inward vertical mating flanges, 12+12 inward tabs & 12 vertical inward U-stringers every 30°), flush-OML 3D-CF top cover mating ring (open bore clearing carrier + carrier-OD mortar together, 24 screw holes, SCAD-05), Carrier-OD Integrated-Top 3D-CF pancake mortar with small top-side ring seating flange and 3× female REM latch fittings (SCAD-06), glue-bonded 1-piece 3D-CF filament space-frame honeycomb avionics/heat-shield deck with 12 slanted perimeter bosses, low-CG recessed carrier cutout (≤ 35 mm above inner TPS, SCAD-15), probe carrier bays, axial auger, 7-tube carousel, and 3D-CF clamped Lab-on-Chip modules.',

  sec2_6:
    'Paragraph 2.6 documents the bottom-up minimum-mass reallocation across every vehicle and single-probe subsystem—explicitly accounting for the smooth-OML 2× 180° ultra-thin stainless steel clamshell halves (raw unbent bottom edge, twin 90° inward vertical mating flanges, 12+12 discrete inward tabs, 12 vertical inward U-stringers every 30°, and 52× M3 fasteners), flush-OML 3D-printed CF top cover mating ring (MAS-RNG), Carrier-OD Integrated-Top 3D-CF Pancake Mortar with small top-side ring flange and 3× female REM latch fittings (MAS-CHT, eliminating any separate pre-ejected top cover), adhesive glue bondline to the 70° TPS, monolithic 1-piece 3D-CF filament honeycomb space-frame avionics deck, 8-cell probe battery carriage, and 100% 3D-printed carbon-fiber cutout interior structures—with a uniform +20% Mass Growth Allowance (MGA) compared against the baseline SRS Target Allocations.',

  sec3:
    'Section 3.0 anchors FREYA’s aerothermal, aerodynamic, parachute, and UHF proximity relay assumptions to flight-proven NASA 70° sphere-cone Mars missions (Viking, Pathfinder, MER, Phoenix, MSL) while isolating Deep Space 2 strictly as an unsuccessful cautionary benchmark. Explicit heritage traceability prevents over-claiming TRL on unflown penetrator operations and highlights exact qualification tests required to avoid historical failure modes.',

  sec4:
    'Section 4.0 is the authoritative 160-requirement verification register decomposing FREYA mission goals into testable, configuration-controlled hardware, software, all-3D-CF zero-metal interior structural, planetary protection, environmental qualification, system assurance, and science payload obligations. Each requirement carries an explicit rationale abstract, verification method, acceptance threshold, inline engineering chart/diagram where informative, and live simulation compliance state so engineering shortfalls are surfaced immediately.',

  sec4_groups: {
    Mission:
      'Sub-section 4.1 captures the top-level mission architecture, orbital reference, mass caps, targeting windows, end-to-end phase sequence, and integrated probe mechanical/telemetry requirements. These requirements exist to establish unambiguous system-level performance targets and operational constraints from which all lower-tier subsystem budgets are derived.',
    'High-level probe requirements':
      'Sub-section 4.2 specifies the mandatory 14-step operational choreography (FR-PRB-SEQ-001 through FR-PRB-SEQ-014) executed by every probe from carrier release through impact, anchoring, regolith extraction, ultrasonic weighing, sealed Lab-on-Chip gas routing, and continuous telemetry. Locking this sequence ensures mechanical, fluidic, optical, radiation, and RF events occur in strictly verified order with zero cross-contamination or premature actuation.',
    Probe:
      'Sub-section 4.3 breaks the autonomous surface probe down into its nine hardware subsystems (sample acquisition, sealed fluidics, power, environment sensing, scintillator/photosensor detectors, flight computer, drogue chute, thermal enclosure, and piano-wire shroud UHF antenna) and nine flight-software services. Separating hardware and software obligations guarantees survival across high-g impact, reset resilience, and traceable science data provenance.',
    'Reentry module':
      'Sub-section 4.4 specifies the hardware and flight software governing the detachable orbital propulsion and attitude-control module, including optical/IMU sensing, main de-orbit engine, twin 180°-opposed N₂ tanks, 8-jet cold-gas manifold, pyrotechnic/mechanical inhibits, and pre-jettison state handover. These requirements prevent premature ignition, attitude-gas exhaustion, or re-contact during separation prior to Mars atmospheric entry.',
    Capsule:
      'Sub-section 4.5 defines the 70° sphere-cone aeroshell structure, ablative heat shield, passive entry stability, entry acceleration/thermal sensing, top-cover release, carrier extraction path, and software inhibit logic. Because atmospheric entry cannot be aborted once initiated, these requirements enforce strict physical gating and aerodynamic margins so the carrier is extracted only inside the qualified supersonic DGB parachute envelope.',
    Carrier:
      'Sub-section 4.6 governs the parachuted probe dispenser frame, independent probe release actuators, descent altimeter/timer, cumulative mission status journal, independent power, and UHF status radio. These requirements ensure each probe deploys cleanly on cadence without tangling and that cumulative mission milestones are radioed out even if individual probes fail after landing.',
    'System assurance':
      'Sub-section 4.7 establishes cross-cutting systems engineering discipline across mass accounting, RF/energy/memory baselines, TPS qualification, penetration evidence, interface ownership, software configuration control, data integrity, and fault closure. These assurance requirements prevent double-counting margins, unverified assumptions, or silent software state ambiguity across multi-vehicle handovers.',
    'Science payload':
      'Sub-section 4.8 enforces rigorous astrobiology and analytical chemistry controls on the life-detection payload, including experiment baseline lock, blank/killed/recovery controls, water-state logging, radiotracer mass balance, isotope discrimination, detection limits, energy closure, and contamination barriers. These requirements exist to ensure any returned life-detection signal is scientifically defensible and distinguishable from abiotic Martian oxidant chemistry.',
  } as Record<string, string>,

  sec5:
    'Section 5.0 tracks every open engineering decision, unresolved parameter (TBD), accountable owner, and required physical verification evidence. Maintaining an explicit closure register guarantees that placeholder assumptions cannot be mistaken for flight-qualified design values during Preliminary or Critical Design Reviews.',

  sec6:
    'Section 6.0 resolves discrepancies between legacy concept documents and the current synchronized engineering baseline while preserving full citation lineage to authoritative Mars EDL, astrobiology, and spacecraft engineering references.',

  sec6_1:
    'Paragraph 6.1 records formal engineering dispositions whenever earlier presentations, spreadsheets, or subsystem drafts conflicted on mass, geometry, sequence, or assay parameters. Documenting explicit conflict dispositions prevents design teams from reverting to superseded numbers.',

  sec6_2:
    'Paragraph 6.2 compiles the primary aerospace, planetary science, and instrumentation literature citations that substantiate FREYA’s physical models, heritage envelopes, and analytical methods. Grounding engineering choices in peer-reviewed primary sources supports independent technical audit.',

  sec7:
    'Section 7.0 synthesizes the Benner (2026-11-12 NITLS) two-page experimental outline and the Slide 3/4 assay trades into one unified engineering report inside the Requirements Specification—defining the exact 9-step operational sequence, chemistry and control rules, and the physical allocation boundary between the 5-module Lab-on-Chip array and external carousel, auger, filtration, and avionics hardware.',

  appA:
    'Appendix A publishes the exact planetary constants and live mathematical equations executing inside the FREYA physics engine. Exposing the governing equations alongside live substituted values makes the entire simulation transparent, reproducible, and auditable against hand calculations.',

  appA_1:
    'Paragraph A.1 locks the authoritative Martian gravitational, atmospheric, thermodynamic, and radiometric constants used uniformly across orbital mechanics, aerothermal heating, parachute drag, impact penetration, and RF link calculations. Centralizing constants eliminates subtle cross-discipline discrepancies.',

  appA_2:
    'Paragraph A.2 documents each live governing equation—showing its symbolic form, live substituted Config A/B parameters, computed output, and mapped SRS requirements—so reviewers can verify exact analytical compliance without inspecting source code.',
};

export const REQUIREMENT_MINI_ABSTRACTS: Record<string, string> = {
  // 4.1 MISSION
  'FR-MIS-001':
    'Establishes the two-tier program roadmap—a lower-risk 3-probe Config A precursor in 2028 followed by two 7-probe Config B science vehicles in 2031—so the vehicle architecture scales via common subsystems rather than requiring two unrelated spacecraft designs.',
  'FR-MIS-002':
    'Prevents late integration failures by forbidding unverified launch-vehicle assumptions; every mechanical load path, umbilical, and separation envelope with the host upper stage must be formally defined and verified before integration.',
  'FR-MIS-003':
    'Fixes a standardized 400 km circular Mars parking orbit as the common baseline for de-orbit Δv, coast duration, entry velocity, and relay geometry so all trade studies remain directly comparable while still allowing documented off-default trades.',
  'FR-MIS-004':
    'Enforces hard wet-mass ceilings (20 kg Config A, 50 kg Config B) with zero double-counting of propellant, cold gas, or reserves, because even modest mass creep degrades ballistic coefficient, entry heating, parachute opening loads, and launch rideshare eligibility.',
  'FR-MIS-005':
    'Ensures the mission actually produces interpretable Mars science by mandating that every returned measurement carries traceable spatial, temporal, depth, and environmental metadata rather than orphan sensor readings.',
  'FR-MIS-006':
    'Locks a single canonical flight sequence from Mars approach through data return with explicit verification gates between phases, preventing incompatible mode assumptions across guidance, entry, carrier, and probe flight software.',
  'FR-MIS-007':
    'Protects mission value against single-point failures by ensuring every Config B vehicle and every deployed probe operates with an independent ID, state machine, and fault stream so one failure cannot corrupt fleet-wide telemetry.',
  'FR-MIS-008':
    'Prevents catastrophic entry-corridor misses or backshell heating failures by requiring confirmed entry geometry, attitude rate bounds, and reentry-module separation before committing the passive capsule to Mars atmospheric entry.',
  'FR-MIS-009':
    'Prevents building an orphaned surface asset with no return link; claiming Earth data return requires a formally approved Mars orbiter proximity relay agreement and verified RF protocol compatibility.',
  'FR-MIS-010':
    'Sets a realistic 72-hour primary science window that balances biological incubation times against primary battery capacity, while requiring continued periodic reporting afterward to harvest bonus data until battery depletion.',
  'FR-MIS-011':
    'Enforces disciplined flight-readiness governance so no vehicle can be committed to launch with unclosed safety, performance, or verification gaps hidden under informal waivers.',
  'FR-MIS-012':
    'Preserves full configuration traceability back to the originating mission pitch deck via filename, revision, slide map, and checksum, preventing requirements drift during iterative engineering reviews.',
  'FR-MIS-013':
    'Defines objective science success thresholds—including what constitutes a valid negative finding—before flight so mission success is evaluated rigorously rather than retroactively redefined after landing.',
  'FR-MIS-014':
    'Prevents premature mechanical lock-in by requiring coupled trades across assay chemistry, sample acquisition, electronics, and energy before freezing probe mass and outer mold line geometry.',
  'FR-MIS-015':
    'Addresses the primary historical risk of Mars penetrators by demanding physical test evidence of post-impact tilt, sample-inlet depth, and actual regolith recovery across Mars-analog soils rather than relying purely on analytical penetration formulas.',
  'FR-MIS-016':
    'Verifies that the integrated probe survives realistic impact shock as a complete assembly—confirming that delicate optics, Lab-on-Chip fluidics, seals, and UHF radios remain operational after deceleration rather than testing parts only in isolation.',
  'FR-MIS-017':
    'Protects against brittle point-design optimization by requiring coupled uncertainty analysis across atmosphere, mass, CG, deployment, and thermal dispersions to guarantee positive flight margins across the entire feasible operating box.',
  'FR-MIS-018':
    'Quantifies end-to-end probability of science return while accounting for shared-cause failures (such as carrier chute failure) versus independent single-probe failures, guiding where redundancy delivers the highest reliability return.',
  'FR-MIS-019':
    'Ensures landing-site selection objectively balances astrobiological priority against engineering survivability—weighing rock/slope hazards, soil penetrability, thermal environment, and orbiter relay geometry together.',
  'FR-MIS-020':
    'Eliminates hidden power or thermal shortfalls by tying science, heating, and relay operations to a unified physical-time schedule that strictly protects the energy reserve needed to transmit finished data.',
  'FR-MIS-021':
    'Prevents apples-to-oranges trade conclusions by requiring all design alternatives to be evaluated under identical environmental constants, margins, and provenance records.',
  'FR-MIS-022':
    'Focuses limited development budget and test schedule on the highest-leverage qualification tests—ranking test campaigns by the architectural risks and uncertainties they actually retire.',
  'FR-MIS-023':
    'Couples orbital mechanics directly to Earth visibility by requiring de-orbit burn timing to hit the designated landing zone while keeping the entire burn-to-surface trajectory inside a verified Mars-to-Earth telemetry window.',
  'FR-MIS-024':
    'Defines the complete probe telemetry contract from carrier drop through ongoing science operations so ground operations receive immediate milestone proof plus structured per-tube optical, radiation, calibration, temperature, and tilt records.',
  'FR-MIS-025':
    'Specifies a compact single-axis coaxial auger passing through the metal nose and payload stack to reach 50 mm below the nose tip while keeping the high-torque stepper rigidly mounted above the assay ring, maximizing sampling depth within tight mass and diameter bounds.',
  'FR-MIS-026':
    'Eliminates moving radial anchor pin/spring/solenoid failure modes by machining three 120° harpoon-like stabilizing fins directly into the hardened steel penetrating head—extending out to the exact R = 50 mm top-hat radius to passively resist auger pullout and torque once burial/IMU stability is confirmed.',
  'FR-MIS-027':
    'Establishes the 7-position through-bore sample carousel (5 experiment tubes + 2 protected control/calibration positions) and stationary groove scraper so regolith is metered cleanly into active vessels without contaminating blanks or calibration standards.',
  'FR-MIS-028':
    'Provides direct physical proof of sample acquisition before committing reagents by equipping every carousel tube with an ultrasonic transducer that measures collected regolith mass via calibrated acoustic resonance.',
  'FR-MIS-029':
    'Guarantees gas-tight containment and zero cross-talk during incubation by requiring an actuated sealing lid with dedicated gas lines from each tube to its Lab-on-Chip channel, verified seal integrity, and individual radiation sensing per tube stream.',
  'FR-MIS-030':
    'Consolidates all probe mechanical actuators and flight avionics into a coherent electromechanical architecture—pairing slow high-torque steppers, a single cover-closing solenoid (passive harpoon head needs no anchor solenoid), IMU, thermal sensors, battery, and RF transmitter under one deterministic controller.',
  'FR-MIS-031':
    'Defines the stepped probe structural envelope—combining a monolithic hardened steel penetrating head with R = 50 mm integral harpoon fins and a 3D-printed CFRP honeycomb body (lower Ø65 mm shaft, upper Ø100 mm top hat)—to maximize penetration and passive stability within a 2 kg cap.',
  'FR-MIS-032':
    'Binds the entire probe subsystem to strict sequential execution of FR-PRB-SEQ-001 through FR-PRB-SEQ-014 within the 72-hour test objective, preventing out-of-order actuation that could spoil samples or waste battery capacity.',

  // 4.2 HIGH-LEVEL PROBE REQUIREMENTS
  'FR-PRB-SEQ-001':
    'Provides immediate RF confirmation of probe separation from the carrier, allowing mission control to distinguish a carrier release-latch failure from a subsequent parachute or impact failure.',
  'FR-PRB-SEQ-002':
    'Sequences drogue chute deployment strictly after initial release telemetry begins so the probe clears the carrier wake and establishes radio liveness before aerodynamic opening loads occur.',
  'FR-PRB-SEQ-003':
    'Confirms positive drogue inflation via telemetry so engineers know whether a probe entered Mars soil within its qualified vertical impact velocity envelope or experienced a chute failure.',
  'FR-PRB-SEQ-004':
    'Establishes the fundamental structural and avionics survivability threshold for a Mars penetrator—requiring full post-impact operability of power, computer, sensors, mechanics, and RF communications.',
  'FR-PRB-SEQ-005':
    'Captures peak impact deceleration (g) and estimated penetration depth immediately after landing, providing critical ground-truth data on local regolith hardness and verifying that the sample inlet reached subsurface soil.',
  'FR-PRB-SEQ-006':
    'Requires mechanical anchoring stability during drilling so reaction torque and axial thrust from regolith extraction cannot unseat, lift, or overturn the embedded probe.',
  'FR-PRB-SEQ-007':
    'Keeps preloaded biological growth agents hermetically protected through launch, cruise, and impact shock, opening the experiment tubes only after regolith has been successfully recovered on the auger.',
  'FR-PRB-SEQ-008':
    'Executes controlled transfer of subsurface regolith from the auger flutes into each active experiment tube while keeping the control and calibration tubes undisturbed.',
  'FR-PRB-SEQ-009':
    'Confirms that every active experiment tube actually received a quantified mass of Martian soil via ultrasonic resonance before sealing, eliminating ambiguity between a true negative biological result and an empty tube.',
  'FR-PRB-SEQ-010':
    'Hermetically reseals the filled tubes and connects each headspace gas path to its dedicated Lab-on-Chip microfluidic channel, preventing volatile gas leakage into the low-pressure Martian atmosphere.',
  'FR-PRB-SEQ-011':
    'Transmits an explicit experiment-start milestone packet once filling, weighing, sealing, and gas-path verification succeed, establishing the exact T0 clock for kinetic assay analysis on Earth.',
  'FR-PRB-SEQ-012':
    'Continuously monitors up to three micro-photosensors per Lab-on-Chip module to detect subtle colorimetric/optical absorbance shifts driven by chemical or metabolic reactions over the incubation period.',
  'FR-PRB-SEQ-013':
    'Monitors evolved gas from each sample tube independently with a radiation sensor (digital scintillator + SiPM), ensuring radiotracer uptake or gas-evolution signatures are attributed unambiguously to their exact source tube.',
  'FR-PRB-SEQ-014':
    'Maintains periodic science packets containing per-tube optical color and radiation counts throughout usable battery life, capturing both rapid early reactions and slower late-stage metabolic kinetics.',

  // 4.3 PROBE HARDWARE & SOFTWARE
  'FR-PRB-HW-001':
    'Requires the sample-acquisition hardware to deliver a known quantity of subsurface soil from a verifiable depth without disturbing probe emplacement, directly preventing the "empty sample cup" ambiguity that compromises planetary life-detection missions.',
  'FR-PRB-HW-002':
    'Mandates physically isolated chambers, verified resealing, and dedicated tube-to-chip gas lines so volatile gases or reagents from active test cells can never bleed into blank or killed control channels.',
  'FR-PRB-HW-003':
    'Guarantees uninterrupted regulated power and high peak-current delivery across impact shock, motor/solenoid actuation, heaters, and UHF RF bursts so voltage sags cannot trigger flight-computer brownouts.',
  'FR-PRB-HW-004':
    'Captures essential environmental context—impact g-load, burial depth, sample/detector temperatures, pressure, and hydration history—needed to calibrate detectors and validate physical conditions inside the assay chamber.',
  'FR-PRB-HW-005':
    'Requires calibrated scintillation radiation sensing (background, live time, temperature, and bias compensated) plus three micro-photosensors per chip so subtle biological signals can be separated from thermal drift or cosmic-ray background.',
  'FR-PRB-HW-006':
    'Protects high-value science and engineering records in non-volatile memory hardened against impact shock, brownouts, and processor resets so no collected data is lost between orbiter relay passes.',
  'FR-PRB-HW-007':
    'Ensures the independent drogue chute transfers aerodynamic deceleration cleanly into the probe body structure and reports positive deployment state, controlling both impact velocity and near-vertical entry angle.',
  'FR-PRB-HW-008':
    'Maintains separate, bounded thermal zones for the biological sample and sensitive silicon detectors against harsh Martian diurnal temperature swings so assays neither freeze prematurely nor overheat electronics.',
  'FR-PRB-HW-009':
    'Uses spring-straightening coiled piano-wire shroud antennas decoupled by elastic canopy straps to guarantee an unobstructed upright UHF radiator after impact without adding deployment motors or fragile booms.',
  'FR-PRB-SW-001':
    'Guarantees deterministic software provenance at power-on—logging probe ID, firmware/calibration hashes, reset cause, and monotonic time—and starts release telemetry before chute actuation so every flight event is traceable.',
  'FR-PRB-SW-002':
    'Implements software safety interlocks that block drilling or reagent release whenever energy, containment, anchor deployment, or post-impact stability gates fail, preventing self-inflicted hardware damage.',
  'FR-PRB-SW-003':
    'Manages active assay loads against measured battery state of charge while ring-fencing a mandatory energy reserve for UHF downlink, preventing the probe from finishing an experiment with no power left to transmit the results.',
  'FR-PRB-SW-004':
    'Maintains an unbreakable software registry mapping every physical tube, ultrasonic mass reading, Lab-on-Chip channel, photosensor, and radiation counter so downstream scientists can never misassign data across channels.',
  'FR-PRB-SW-005':
    'Encodes the complete 14-step surface workflow in an explicit, reset-safe state machine so an unexpected power glitch or watchdog reboot resumes safely rather than restarting drilling or double-firing solenoids.',
  'FR-PRB-SW-006':
    'Preserves full raw optical and radiation counts alongside detector bias, live time, and temperature metadata, enabling Earth-side reanalysis even if onboard calibration assumptions are later refined.',
  'FR-PRB-SW-007':
    'Restricts onboard data reduction strictly to version-controlled calibration, blank, and recovery corrections with propagated uncertainty, preventing undocumented filtering from hiding anomalies or creating false positives.',
  'FR-PRB-SW-008':
    'Protects the science journal with cryptographic/CRC checksums and immutable raw storage so radiation-induced bit flips or revised reduction algorithms never corrupt original flight measurements.',
  'FR-PRB-SW-009':
    'Manages sequenced UHF packetization, persistent queuing, and confirmed-delivery tracking so vital milestone and periodic science packets survive multi-hour orbiter relay gaps without silent packet loss.',

  // 4.4 REENTRY MODULE HARDWARE & SOFTWARE
  'FR-REM-HW-001':
    'Ensures the reentry module has validity-qualified attitude and rate knowledge (via optical camera pods and MEMS IMU) before every thruster maneuver so retro burns and heat-shield slews execute accurately.',
  'FR-REM-HW-002':
    'Requires independently inhibited actuator interfaces between the flight computer, main motor, and cold-gas valves so a single software bug or transient electrical glitch cannot cause inadvertent thrusting.',
  'FR-REM-HW-003':
    'Provides the primary de-orbit Δv impulse with a verified structural load path into the capsule—and in Config B keeps the hybrid oxidizer tanks strictly isolated from attitude-control nitrogen to prevent cross-system failure.',
  'FR-REM-HW-004':
    'Sizes twin balanced nitrogen tanks, regulators, and manifolds for the 200 bar reference architecture while segregating cold-gas plumbing from Config B oxidizer hardware for safety and mass balance.',
  'FR-REM-HW-005':
    'Establishes the 8-jet 3-axis cold-gas architecture (three +30° up and three −30° down at 120° spacing plus two opposing roll jets) with segregated gas budgets per maneuver so one phase cannot starve downstream entry alignment.',
  'FR-REM-HW-006':
    'Enforces independent hardware inhibits and positive release sensing on both retro ignition and module jettison, preventing premature jettison before burn completion or uncommanded motor firing near the host stage.',
  'FR-REM-HW-007':
    'Guarantees dedicated reentry-module power delivery across separation, attitude slews, retro burn, and final state handover so the module never draws down the surviving capsule or carrier batteries.',
  'FR-REM-HW-008':
    'Specifies a clean top-mounted structural load path and zero-debris separation interface so releasing the reentry module cannot damage the capsule backshell, TPS, or downstream parachute extraction path.',
  'FR-REM-HW-009':
    'Transfers measured burn performance, attitude convergence, gas usage, and release confirmation across the umbilical before separation so the surviving vehicle retains full orbital-phase diagnostic history.',
  'FR-REM-SW-001':
    'Validates Config A/B identity, sensor health, actuator readiness, clock sync, and power margins at boot so the reentry module cannot enter autonomous orbital maneuvers with corrupted configuration tables.',
  'FR-REM-SW-002':
    'Automates the host upper-stage clearance maneuver and confirms safe separation distance before arming attitude slews or main propulsion, protecting both FREYA and the host spacecraft from collision or plume impingement.',
  'FR-REM-SW-003':
    'Computes vehicle orbital state and selects a verified retro-burn window aligned to the landing target, ensuring de-orbit occurs only when trajectory and relay geometry meet mission constraints.',
  'FR-REM-SW-004':
    'Controls the cold-gas attitude slew to point the retro nozzle precisely along the required burn vector within pointing and angular-rate limits, preventing off-axis Δv errors that would miss the Mars entry corridor.',
  'FR-REM-SW-005':
    'Gates main retro-motor ignition strictly behind valid attitude, exact burn epoch, and hardware arming enables while monitoring burn progression, guarding against catastrophic off-nominal or premature burns.',
  'FR-REM-SW-006':
    'Executes the mandatory post-burn 180° reorientation so the ablative 70° sphere-cone heat shield faces directly into the hypersonic velocity vector before the reentry module separates.',
  'FR-REM-SW-007':
    'Provides autonomous fault detection and response for bad sensors, stuck valves, under-burns, or hung jettison latches so orbital anomalies transition cleanly to safe/abort modes instead of cascading.',
  'FR-REM-SW-008':
    'Tracks cold-gas consumption separately for host separation, retro alignment, and entry alignment, immediately flagging reserve deficits before a maneuver can exhaust control authority.',
  'FR-REM-SW-009':
    'Commits final confirmed mission state to the retained vehicle prior to separation and immediately revokes control authority over jettisoned actuators, preventing ghost commands or state corruption post-separation.',

  // 4.5 CAPSULE HARDWARE & SOFTWARE
  'FR-CAP-HW-001':
    'Locks the flight-proven 70° sphere-cone forebody and 4:3 diameter-to-height geometry (800×600 mm Config A, 1200×900 mm Config B), directly inheriting NASA Mars hypersonic aerodynamic databases and wake-stability characteristics.',
  'FR-CAP-HW-002':
    'Provides validity-flagged deceleration and thermal measurements during hypersonic entry so flight software can accurately detect peak-g passage and trigger downstream cover/chute deployment at the right dynamic pressure.',
  'FR-CAP-HW-003':
    'Secures the loaded probe carrier rigidly inside the aeroshell across launch vibration, retro-burn thrust, and peak Mars entry deceleration while allowing snag-free release at extraction.',
  'FR-CAP-HW-004':
    'Requires independent mechanical inhibits and positive seating/release sensing on the Integrated-Top Pancake Mortar flange so the integrated top cover cannot release prematurely during hypersonic heating and ejects cleanly at the exact instant the supersonic DGB parachute mortar fires.',
  'FR-CAP-HW-005':
    'Enforces positive static and dynamic aerodynamic stability (CG forward of the limiting transonic neutral point) across hypersonic-to-subsonic deceleration so the passive capsule self-rights without active thrusters.',
  'FR-CAP-HW-006':
    'Ensures the supersonic DGB parachute mortar and riser structure withstand opening shock loads and pull the loaded carrier and carrier-OD mortar cleanly out through the 3D-CF top mating ring bore without snagging.',
  'FR-CAP-HW-007':
    'Verifies that the top reentry-module attachment interface carries orbital launch/burn loads while leaving a smooth, thermally qualified aft surface after jettison that will not overheat or obstruct mortar release.',
  'FR-CAP-HW-008':
    'Preserves continuous power and mission-event logging across reentry-module jettison and carrier extraction while forbidding duplicated avionics mass credit across the capsule/carrier boundary.',
  'FR-CAP-HW-009':
    'Designs the discarded aeroshell separation dynamics to fall safely clear of the parachuting carrier and released probes while explicitly assuming zero post-discard telemetry or control from the shell.',
  'FR-CAP-SW-001':
    'Verifies source identity, timestamp continuity, and module-detached proof before accepting orbital handover data, preventing stale or corrupted reentry-module packets from corrupting entry state.',
  'FR-CAP-SW-002':
    'Continuously time-tags and validity-checks entry accelerometers and thermocouples so downstream phase estimators and post-flight reconstructions distinguish genuine physical spikes from sensor faults.',
  'FR-CAP-SW-003':
    'Determines parachute extraction readiness from real physical deceleration and state gates rather than fragile open-loop timers alone, compensating for Martian atmospheric density variations.',
  'FR-CAP-SW-004':
    'Enforces software inhibits blocking integrated-top release and mortar firing outside the qualified Mach and dynamic-pressure box, preventing parachute shredding at excessive dynamic pressure or late ground impact.',
  'FR-CAP-SW-005':
    'Orchestrates simultaneous integrated-top mortar lid release and supersonic DGB mortar firing inside the qualified extraction corridor, with positive separation sensing and timeout fault handling.',
  'FR-CAP-SW-006':
    'Verifies simultaneous top-lid ejection, DGB parachute inflation, and carrier extraction through the 3D-CF mating ring bore while logging carrier-separation confirmation during Mars EDL.',
  'FR-CAP-SW-007':
    'Preserves all entry commands, acceleration/thermal measurements, deployment confirmations, and fault records for transfer to the surviving carrier so EDL engineering performance is never lost with the discarded shell.',
  'FR-CAP-SW-008':
    'Explicitly maps every entry and extraction software function to a single owning processor, power rail, and command authority, eliminating split-brain control conflicts during capsule-to-carrier transition.',
  'FR-CAP-SW-009':
    'Cleanly terminates capsule software authority once extraction completes, preventing the surviving carrier from awaiting sensor updates or actuator responses from discarded aeroshell hardware.',

  // 4.6 CARRIER HARDWARE & SOFTWARE
  'FR-CAR-HW-001':
    'Defines the probe carrier bay geometry—3 bays on Config A or 7 radial bays around a central avionics chamber on Config B—with snag-free drop corridors so released probes cannot collide with the carrier frame.',
  'FR-CAR-HW-002':
    'Gives every probe bay an independent release actuator and positive drop sensor (with centralized mechanical links in Config B), preventing a single jammed latch from blocking the remaining probes and confirming every drop.',
  'FR-CAR-HW-003':
    'Sizes the carrier DGB parachute and forged shroud risers to survive supersonic extraction shock and decelerate the fully loaded carrier into the safe altitude and speed corridor required for probe release.',
  'FR-CAR-HW-004':
    'Provides validity-qualified descent altitude and velocity estimation (including dedicated central-chamber altimeter and timer in Config B) so probe release begins accurately near the 5 km reference altitude.',
  'FR-CAR-HW-005':
    'Equips the carrier controller with non-volatile memory that retains inherited orbital/entry milestones and latches each individual probe-drop confirmation across resets or power glitches.',
  'FR-CAR-HW-006':
    'Installs an independent UHF status transmitter and antenna on the carrier so cumulative mission milestones (de-orbit, entry, extraction, and probe drops) reach Mars orbiters even if individual probes fail at touchdown.',
  'FR-CAR-HW-007':
    'Sizes an autonomous carrier battery and peak-power buffer to cover descent avionics, sequential release actuators, event logging, and repeated post-release UHF status broadcasts with positive margin.',
  'FR-CAR-HW-008':
    'Engineers clean zero-snag mechanical and electrical disconnects between capsule, carrier, and probes so separation never pulls harnesses, shorts power buses, or corrupts latched event registers.',
  'FR-CAR-HW-009':
    'Ensures the carrier-to-probe interface leaves every released probe completely self-sufficient in power, sensing, science control, storage, and RF transmission immediately upon bay release.',
  'FR-CAR-SW-001':
    'Restores transferred mission history, active A/B configuration, and unique vehicle ID at carrier boot so independent descent operations begin with unbroken situational awareness.',
  'FR-CAR-SW-002':
    'Estimates carrier altitude and release readiness with explicit sensor validity flags so noisy radar/barometric readings cannot trigger premature probe release too high or too close to terrain.',
  'FR-CAR-SW-003':
    'Executes sequential probe releases in the approved balanced order and 2-second nominal cadence, maintaining carrier parachute stability and ensuring physical separation between descending probes.',
  'FR-CAR-SW-004':
    'Implements a monotonic latching status machine that accumulates core mission milestones and per-bay drop confirmations without overwriting prior proofs, guaranteeing complete mission reconstruction from any single received packet.',
  'FR-CAR-SW-005':
    'Maintains a time-tagged confirmation and fault journal for every probe bay, distinguishing commanded release from physically sensed separation to pinpoint mechanical versus electrical faults.',
  'FR-CAR-SW-006':
    'Formats cumulative carrier status into self-describing, checksum-protected, sequenced telemetry frames so orbiter relays and ground stations can reliably reassemble intermittent bursts.',
  'FR-CAR-SW-007':
    'Schedules high-current probe-release actuations and repeated RF transmissions within carrier battery and capacitor limits so simultaneous loads never brown out the carrier controller.',
  'FR-CAR-SW-008':
    'Buffers carrier status messages through plasma or geometric relay blackouts and limits retries to valid orbiter access windows, conserving carrier energy for high-probability downlink opportunities.',
  'FR-CAR-SW-009':
    'Safes any remaining release actuators and manages continued periodic status beacons if the carrier survives touchdown intact, maximizing mission-status return without risking inadvertent post-landing actuation.',

  // 4.7 SYSTEM ASSURANCE
  'FR-SYS-001':
    'Prevents mass-budget accounting errors by tracking wet mass, burned propellant, cold-gas withdrawals, jettisoned stages, and retained entry mass distinctly at every flight-phase boundary.',
  'FR-SYS-002':
    'Enforces consistent Config A mass derivation from physics-sized propulsion and TPS allocations first before scaling remaining margins, ensuring real aerothermal or propulsion growth is never masked by arbitrary bookkeeping.',
  'FR-SYS-003':
    'Locks explicit, auditable reference RF parameters (400 MHz, 400 km slant range, 10 W TX, antenna gains, 6 dB losses, −120 dBm threshold) so UHF link margins are evaluated on a verifiable apples-to-apples basis.',
  'FR-SYS-004':
    'Separates preliminary energy assumptions (20 Wh battery, 0.2 W baseline load, 1 s/60 s bursts) from measured hardware draws and forces full-sequence energy reconciliation to determine true usable battery life.',
  'FR-SYS-005':
    'Assigns explicit ownership across the 64 MB (Config A) and 256 MB (Config B) non-volatile buffers so flight logs, diagnostics, and science packets cannot silently overwrite one another during extended relay blackouts.',
  'FR-SYS-006':
    'Requires full qualification of the ablative forebody TPS assembly (evaluating honeycomb-reinforced SLA-561V including bondline and inspection) under combined dispersed heating, pressure, shear, and post-entry soak to guarantee survival.',
  'FR-SYS-007':
    'Prevents overly optimistic sampling claims by separating predicted nose penetration depth from actual subsurface sample-inlet depth and verified post-impact instrument survival.',
  'FR-SYS-008':
    'Eliminates "dropped balls" across vehicle separations by assigning a single accountable owner and formal Interface Control Document (ICD) to every mechanical, electrical, data, and command boundary.',
  'FR-SYS-009':
    'Prevents fatal flight-software configuration mix-ups (such as flying Config A parameters on a Config B vehicle) through versioned, range-checked configuration and calibration tables.',
  'FR-SYS-010':
    'Forces flight software to distinguish commanded actions from physically measured, estimated, inferred, unknown, or failed states so autonomy and ground operators never mistake a sent command for a verified physical outcome.',
  'FR-SYS-011':
    'Preserves consistent event timekeeping and reset provenance across orbital, entry, carrier, and probe handovers so multi-element timelines can be accurately reconstructed during post-flight analysis.',
  'FR-SYS-012':
    'Safeguards end-to-end scientific and engineering data integrity by binding raw values, units, vehicle/tube/chip/sensor IDs, calibration versions, and quality flags directly into every mission data product.',
  'FR-SYS-013':
    'Applies aerospace software assurance rigor—requirements traceability, unit/integration tests, hardware-in-the-loop verification, and controlled release records—to eliminate avoidable software-induced mission loss.',
  'FR-SYS-014':
    'Ensures engineering analyses are reproducible and grounded in true physical time rather than sped-up visualization timings by logging solver versions, inputs, units, assumptions, and validity bounds for every simulation result.',
  'FR-SYS-015':
    'Requires explicit safe and abort fault-handling policies across the integrated vehicle for failed separation, incomplete burns, missed deployment gates, power deficits, and data corruption so off-nominal events degrade gracefully.',

  // 4.8 SCIENCE PAYLOAD
  'FR-BIO-001':
    'Prevents scope creep and incompatible assay hardware by locking the baseline flight science workflow (preloaded tubes, regolith fill, reseal, and Lab-on-Chip gas analysis) under configuration control before integration.',
  'FR-BIO-002':
    'Guarantees scientific credibility in Mars life detection by requiring comprehensive negative, reagent-only, matrix, killed, and recovery controls capable of ruling out false-positive abiotic chemical reactions.',
  'FR-BIO-003':
    'Records temperature, pressure, hydration history, and water activity under tightly controlled incubation envelopes because liquid-water availability and thermal regime critically govern both biological metabolism and abiotic soil chemistry.',
  'FR-BIO-004':
    'Enforces full radiotracer mass balance across gas, liquid, solid, and loss fractions so isotope uptake or gas release claims are backed by closed quantitative accounting rather than uncalibrated count spikes.',
  'FR-BIO-005':
    'Requires a calibrated, identifiable mathematical response matrix with propagated uncertainty for any tritium (³H) versus carbon-14 (¹⁴C) discrimination claim, preventing spectral overlap from mimicking biological uptake.',
  'FR-BIO-006':
    'Prevents post-hoc data cherry-picking by requiring blank thresholds, detection/quantification limits, replicate statistics, and independent optical vs. radiation decision rules to be predeclared prior to flight.',
  'FR-BIO-007':
    'Forces hard engineering closure between astrobiology timelines and spacecraft power—forbidding multi-sol procedures from being credited inside the 72-hour baseline unless battery, heater, and downlink budgets explicitly close.',
  'FR-BIO-008':
    'Protects scientific objectivity by requiring probes to transmit calibrated raw measurements and qualified analytical products rather than an opaque, unqualified autonomous "life / no-life" verdict.',
  'FR-BIO-009':
    'Protects both planetary-protection compliance and trace-level analytical sensitivity by specifying strict reagent containment, pre-flight cleanliness, and inter-channel carryover limits for all sample-contacting parts.',
  'FR-BIO-010':
    'Guards against repeating Viking-era chemical ambiguity by requiring explicit product and selectivity controls whenever an oxidant screen is included so molecular oxygen, peroxides, and superoxides can be distinguished cleanly.',

  // NEWLY ADDED GAP-ANALYSIS & FINALIZED-HARDWARE REQUIREMENTS (16)
  'FR-MIS-033':
    'Closes the ground-to-launch operational gap by defining sterile Category IVb cleanroom handling, late-access biological reagent loading, 200 bar N₂ fueling, and breakaway umbilical health checks so flight-ready probes are not compromised during fairing integration.',
  'FR-PRB-HW-010':
    'Formally codifies FREYA’s upgraded per-LoC digital scintillator radiation counter and 3D-printed CF-PEEK cutout dual-finger SiPM clamp bridge with PEEK lock pins (≤ 9.2 mm clamped stack, 30.25 g total across 5 chips, zero interior metal), eliminating the bulky 95 g standalone SiPM block while guaranteeing vibration-proof optical coupling and radial clearance inside the upper probe barrel.',
  'FR-PRB-HW-011':
    'Directly addresses the leading historical failure mode of Mars penetrators (Deep Space 2) by requiring verified 1.4× shock-margin survival across bare FR-4 PWBs on 3D-CF cutout standoffs, the 8-cell (2×4) Li-SOCl₂ primary pack in its 3D-CF cutout carriage, quartz oscillators, and microfluidic wafers under 1,000–3,000 g penetrator deceleration via physical gas-gun/drop-tower testing.',
  'FR-PRB-HW-012':
    'Guarantees that the probe’s dual coiled piano-wire antennas spring cleanly into an unobstructed upright V-dipole rabbit-ear array after impact and sustain ≥ 6 dB UHF proximity link margin even under ±30° terrain tilt and Martian dust accumulation.',
  'FR-REM-HW-010':
    'Locks the finalized equilateral-triangle open 3-square space-frame Reentry Module structure, 180°-opposed balanced N₂ tank mounting struts, and 3 bottom-mounted actuated male release mechanisms (at 0°, 120°, 240°) that lock directly into the 3 female latch fittings on top of the Integrated-Top Pancake Mortar for snag-free pre-entry jettison.',
  'FR-CAP-HW-010':
    'Codifies the Carrier-OD Integrated-Top 3D-printed CF-PEEK Pancake DGB Parachute Mortar (barrel OD Ø450 mm A / Ø412 mm B matching exact carrier external diameter so it ejects cleanly through the 3D-CF top ring WITH the carrier simultaneously upon firing), featuring a small outward top-side seating flange (Ø528 A / Ø490 B) resting on the top face of the 3D-CF mating ring and 3 integral female latch fittings on its top surface mating to the 3 male release mechanisms on the bottom of the Reentry Module.',
  'FR-CAP-HW-011':
    'Specifies the smooth-OML 2× strictly 180° ultra-thin stainless steel clamshell halves (0.18/0.20 mm) with a raw flush bottom edge (NO continuous bent bottom flange) and zero external aerodynamic interference: joined along twin full-height 90° inward-bent vertical mating flanges with internal M3 screws (8/side = 16), stiffened internally by 12 vertical virtual stringers formed via inward U-shaped bends every 30°, with 12 inward top bent flange tabs screwing into a flush-OML 3D-printed carbon-fiber top cover mating ring (wide central hole Ø480 A / Ø442 B clearing carrier + carrier-OD mortar together, top-side seating land for the small mortar flange, 24 M3 screw holes) and 12 discrete 90°-perpendicular inward bottom tabs screwing into 12 matching slanted M3 bosses on the perimeter of a glue-bonded (RTV-560/EA-9394) monolithic 1-piece 3D-CF filament honeycomb space-frame avionics deck seating the carrier base ≤ 35 mm above the 70° TPS (20 mm nominal, SCAD-15), plus 100% 3D-CF zero-metal interior structures.',
  'FR-CAR-HW-010':
    'Establishes the carrier’s all-3D-CF zero-metal interior architecture—mounting unenclosed bare FR-4 PWB avionics (Arduino, digital altimeter, UHF transmitter) and the battery pack in skeletonized 3D-CF cutout racks and cradles beneath the Carrier-OD Integrated-Top Pancake Mortar, coupled to simplified single-bar 3D-CF probe release latches triggered by a compact micro linear solenoid actuator, integral 3D-CF shroud anchor loops, and spring-straightening rabbit-ear piano-wire antennas.',
  'FR-SYS-016':
    'Enforces legally binding international space law (Outer Space Treaty Article IX) and COSPAR/NASA-STD-8719.27 Planetary Protection Category IVb rules for extant-life Mars missions, capping landed bioburden at ≤ 30 viable spores via validated Dry Heat Microbial Reduction (DHMR) bake-out so terrestrial microbes cannot cause false positives or contaminate Mars.',
  'FR-SYS-017':
    'Ensures the entire spacecraft—including the smooth-OML 2× strictly 180° thin stainless steel clamshell halves (raw unbent bottom edge, twin 90° inward vertical mating flanges, 12 inward top + 12 discrete 90°-perpendicular inward bottom tabs, and 12 vertical inward U-stringers every 30°), flush-OML 3D-CF top cover mating ring (24 M3 fasteners), Carrier-OD Integrated-Top Pancake Mortar (small top-side flange + 3× female REM latch fittings), 3× male REM release mechanisms, adhesive-glued monolithic 1-piece 3D-CF filament space-frame honeycomb avionics/heat-shield deck with 12 slanted bosses, unenclosed bare FR-4 PWBs on 3D-CF cutout standoffs, 8-cell 3D-CF battery carriages, simplified single-bar release latches + micro actuator, and 3D-CF clamped SiPM optics—survives violent launch random vibration, acoustic loads, and separation pyroshock per NASA GEVS (GSFC-STD-7000B).',
  'FR-SYS-018':
    'Mitigates the primary reliability risk of using COTS bare-PWB microprocessors (Raspberry Pi Zero, Arduino, SPI counters) in deep space by requiring verified ≥ 10 krad(Si) TID tolerance, electronic current-trip Single-Event Latch-up (SEL) breakers, hardware watchdogs, and CRC-scrubbed boot memory.',
  'FR-SYS-019':
    'Prevents self-inflicted avionics interference and Martian dust electrostatic discharge (ESD) failures by requiring MIL-STD-461G EMI isolation between the 10 W UHF transmitter, inductive actuators, and sensitive 30 V SiPM/optical channels plus continuous conductive grounding from the metal nose through the CFRP hull.',
  'FR-SYS-020':
    'Prevents optical fogging, biological chamber contamination, and cryogenic solder fatigue by enforcing ASTM E595 low-outgassing materials limits (TML ≤ 1.0%, CVCM ≤ 0.1%), space-qualified conformal coating on bare PWBs, and Mars-pressure thermal-vacuum survival across −120 °C to +20 °C.',
  'FR-SYS-021':
    'Guarantees real operational interoperability with NASA and ESA Mars relay orbiters (MRO Electra, MAVEN, TGO) by mandating CCSDS 211.0-B Proximity-1 UHF physical, coding, and hailing protocol compliance rather than a non-standard RF waveform that orbiters cannot decode.',
  'FR-SYS-022':
    'Enforces mandatory launch-range pressure-vessel safety (AIAA S-081 / AFSPCMAN 91-710) on the 200 bar twin N₂ micro-COPVs and Config B oxidizer tanks—requiring ≥ 1.5× proof testing, ≥ 2.0× burst margin, and Leak-Before-Burst certification to protect launch personnel and the host spacecraft.',
  'FR-SYS-023':
    'Ensures responsible Mars orbital stewardship per NASA-STD-8719.14 by placing the jettisoned Reentry Module onto an immediate atmospheric-disposal trajectory and passivating residual pressurized gases, stored charge, and RF transmitters at end of life.',
  'FR-BIO-011':
    'Secures legal and launch-range authorization for flying ¹⁴C / ³H radiotracer biological assays by restricting per-tube activity to microcurie levels inside double hermetic containment verified for launch-abort safety.',
};
