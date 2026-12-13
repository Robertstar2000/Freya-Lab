# FREYA CAD feature audit: implementation status

The current A/B probe has 14 assay vials, 15 physical slots, and a fixed clockwise scraper and wiper. The 40 mm single-motor auger, fourteen pressure and piezo channels, and the top-hat deployment concept are retained.

| Reference detail | Current disposition |
| --- | --- |
| Recess in Ø100 mm top hat | Modeled as a Ø88 mm bay, 17 mm deep. Includes divider ribs, four seat bores, a perimeter groove and one fixed feed-through. |
| Folded probe parachute | Central folded-pack envelope below the rim. The folds are illustrative; a cloth pack test is still required. |
| Coiled shrouds and attachment | Separate lateral line bundles and two riser tie-down eye envelopes. |
| Piano-wire antenna and breakaway lines | One flat coil in the outer groove. Fixed lead transitions from upright direction into the horizontal coil. Two independent light lines are anchored to the inside top of the carrier: one at the antenna free end and one at the packed chute. They part only after extraction; permanent root and bridle remain attached. |
| Top-hat, fins, centerline auger, shell seams, support seats, piezo and MEMS | Preserved from the audited baseline. Lower mechanical paths were not changed by crowning. |
| Old round vials, geared carrier-release illustration, lab-on-chip | Not reinstated; they conflict with or are superseded by the active baseline. |
| Capsule and carrier appearance references | Current native component views expose the heat shield, clamshell halves, mating ring, deck, representative carrier latch hardware and mortar parts already modeled. These are not fabricated-part release sheets. |
| Old eight-cell rack image, extra electronic housings and wiring, propulsion artwork | Not copied as specifications. Part count, routing, materials, and interfaces cannot be recovered reliably from illustrations. Schematic interfaces and CAD envelopes remain distinct. |
| Sloped auger collection shield | The stationary catch surface seats around the rotor with a nominal Ø10.5 mm bore. The trough narrows into the 45° chute. The relieved collar was checked in CAD; Mars-regolith flow, tolerances and flange strength remain open. |
| Fixed wiper and slot-00 lid relief | Nominal full-stroke clearance with the integrated tool and empty parking bay. Leakage, independent control protection, final wiper material, cleaning and torque remain open. |
| Vial preload and rotating piezo interconnect | Media are preloaded, sealed and sterilized on Earth; no in-flight fluid release hardware. The rotating electrical interface remains open. |
| Complete capsule and detached reentry assembly STL and all fabricated part sheets | Not released. Config-specific native component views do not replace assembly validation or a complete controlled parts register. |

Nominal solid checks verify packaging only. The carrier-roof interface and tether routings are schematic; stowed STL excludes the detachable carrier and loose extraction lines. Separate dynamic tests must demonstrate clear separation before tension, full extraction before weak-link break, inflation and the installed antenna angle and RF behavior. Neither attachment hardware nor line breaking loads, lengths or deployment timing are selected.
