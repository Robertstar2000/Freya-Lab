# FREYA CAD feature audit: implementation status

The current probe is the common 14-vial hardware concept for A and B. The crown change does not alter the science geometry, 40 mm single-motor auger feed, pressure and piezo channels, or fill/weigh/brush/common-close sequence.

| Reference detail | Current disposition |
| --- | --- |
| Recess in Ø100 mm top hat | Modeled as a Ø88 mm bay, 17 mm deep. Includes divider ribs, four seat bores and two antenna feedthroughs. |
| Folded probe parachute | Central folded-pack envelope below the rim. The folds are illustrative; a cloth pack test is still required. |
| Coiled shrouds and attachment | Separate lateral line bundles and two riser tie-down eye envelopes. |
| Coiled piano-wire antennas | Two dedicated reel envelopes in separate sectors from parachute and shrouds. No claim of RF tuning or verified payout. |
| Top-hat, fins, centerline auger, shell seams, support seats, piezo and MEMS | Preserved from the audited baseline. Lower mechanical paths were not changed by crowning. |
| Old round vials, geared carrier-release illustration, lab-on-chip | Not reinstated; they conflict with or are superseded by the active baseline. |
| Capsule and carrier appearance references | Current native component views expose the heat shield, clamshell halves, mating ring, deck, representative carrier latch hardware and mortar parts already modeled. These are not fabricated-part release sheets. |
| Old eight-cell rack image, extra electronic housings and wiring, propulsion artwork | Not copied as specifications. Part count, routing, materials, and interfaces cannot be recovered reliably from illustrations. Schematic interfaces and CAD envelopes remain distinct. |
| Brush contact and scraper/brush-to-cover clearance | Open mechanism issue. Existing motion sequence remains the requirement; the illustrated rigid parts interfere in intermediate closure and the brush does not reach the nominal rims. |
| Isolated medium path and rotating piezo interconnect | Open, not represented by guessed hardware. |
| Complete capsule and detached reentry assembly STL and all fabricated part sheets | Not released. Config-specific native component views do not replace assembly validation or a complete controlled parts register. |

Nominal native Boolean checks found no solid overlap among canopy, shroud packs and wire reels, between stowed hardware and raised divider ribs, or between the new crown and the existing avionics/auger motor envelopes. The modeled stowed items reach z = 292.85 mm, 5.15 mm below the nominal top datum of 298 mm. Intended mounting contact with the tray floor is not a deployment clearance. These static checks do not verify actual installed pack volume, deployments, RF, or qualification.
