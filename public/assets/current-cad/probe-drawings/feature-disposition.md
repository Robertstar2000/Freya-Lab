# FREYA CAD feature audit: implementation status

The current probe is the common 14-vial hardware concept for A and B. The crown change does not alter the science geometry, 40 mm single-motor auger feed, pressure and piezo channels, or fill/weigh/brush/common-close sequence.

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
| Brush contact and scraper/brush-to-cover clearance | Open mechanism issue. Existing motion sequence remains the requirement; the illustrated rigid parts interfere in intermediate closure and the brush does not reach the nominal rims. |
| Isolated medium path and rotating piezo interconnect | Open, not represented by guessed hardware. |
| Complete capsule and detached reentry assembly STL and all fabricated part sheets | Not released. Config-specific native component views do not replace assembly validation or a complete controlled parts register. |

Nominal solid checks verify packaging only. The carrier-roof interface and tether routings are schematic; stowed STL excludes the detachable carrier and loose extraction lines. Separate dynamic tests must demonstrate clear separation before tension, full extraction before weak-link break, inflation and the installed antenna angle and RF behavior. Neither attachment hardware nor line breaking loads, lengths or deployment timing are selected.
