# FFS Station C8 — Corrections log

This log is shown in WildEye under **Species Rules**.  
When accuracy feedback is consolidated into `ffs-c8-rules.md` and committed to GitHub, **append a new row at the top** of the table below (newest first).

| Date | Issue | Rule change |
|------|--------|-------------|
| 2026-12-12 | I__00535 overexposed leaves labeled Asian Elephant | Rule 8: camera-flash leaves are vegetation → No animal detected; do not invent elephant, pig, or deer from leaf glare |
| 2026-12-12 | T__00904 person holding curved blade; Foreign Object in Scene stayed No | Rule 10/14: knife/sickle in hand → Human (armed); held blade is a weapon, not Foreign Object in Scene |
| 2026-12-11 | I__00040 Common Palm Civet mislabeled as Gaur | New Rule 3d: Gaur = huge wild cattle only; never a small long-tailed civet/mongoose/cat; I__00040 is Common Palm Civet |
| 2026-11-22 | Stronger Small Indian Civet vs Common Palm Civet field guide | Rule 2 rewritten: ringed tail + dorsal bands/spot rows vs white face mask + unringed black-tipped tail; comparison table |
| 2026-11-18 | Field-team flags: humans, injury/foreign, expert review, scene objects | Rule 14 + main Excel columns + Supabase flags (no separate ZIP Excels) |
| 2026-11-18 | Cross-check: porcupine twigs; second deer as Jackal; hare camouflage | Rule 3c porcupine ≠ twigs/stumps; Rule 0/12 second deer never Jackal; Rule 3b look carefully for camouflaged hare |
| 2026-11-18 | Verified Stripe-necked Mongoose photo set (9 images) | Rule 1 expanded with golden refs in `test-fixtures/golden/stripe-necked-mongoose/`; neck stripe + rusty hindquarters; not Grey Mongoose |
| 2026-11-18 | Civet batch labeled Palm; most are Small Indian Civet | New Small Indian Civet golden set (`test-fixtures/golden/small-indian-civet/`); Rule 2: bold ringed tail → Small Indian Civet; added I__01360 to Common Palm Civet; tighten Palm vs Small distinction |
| 2026-11-18 | Verified Leopard Cat photo set (2 images) | Rule 6 expanded with golden refs in `test-fixtures/golden/leopard-cat/`; small spotted cat + forehead stripes; not Common Leopard/civet/Tiger |
| 2026-11-18 | Verified Indian Muntjac photo set (13 images) | Rule 4 expanded with golden refs in `test-fixtures/golden/indian-muntjac/`; reddish coat + forehead ridges; not chevrotain/Spotted Deer/Sambar/hare |
| 2026-11-18 | Verified Indian Hare photo set (11 images) | New Rule 3b + golden refs in `test-fixtures/golden/indian-hare/`; long ears / lagomorph; not chevrotain |
| 2026-11-18 | Verified Indian Chevrotain photo set (10 images) | Rule 3 expanded with golden refs in `test-fixtures/golden/indian-chevrotain/`; white flank spots/stripes + hooves; not muntjac/cat/civet |
| 2026-11-18 | Verified Grey Mongoose photo set (8 images) | Rule 1 expanded with golden refs in `test-fixtures/golden/grey-mongoose/`; no neck stripe → Grey Mongoose, not Stripe-necked |
| 2026-11-18 | Verified Common Palm Civet photo set (10 images) | Rule 2 expanded with field traits + golden refs in `test-fixtures/golden/common-palm-civet/`; do not confuse with mongoose/Jackal/Large Indian Civet |
| 2026-11-18 | Grey Mongoose mislabeled Stripe-necked; Jackal used; Large Indian Civet used | Rule 1: both mongooses present — require neck stripe for Stripe-necked; ban Jackal; ban Large Indian Civet (not in Kerala); normalize those labels to Unidentified |
| 2026-11-18 | Standard species name list for Station C8 | Canonical dimension (`lib/species-dimension.ts` + optional Supabase `species_dimension`); Rule 0; aliases map e.g. Wild Boar→Indian Wild Pig, Elephant→Asian Elephant |
| 2026-11-02 | I__00046: wild boar piglets called Elephant | Rule 13 Wild Boar vs Elephant; Rule 9 no elephant default for small striped animals |
| 2026-11-02 | I__00796: Sambar + Spotted Deer, only Sambar named | Rule 12 multi-species: `species_common` = "A + B"; count = total animals; Rule 7 cannot drop a clear second species |
| 2026-11-02 | Partial-body rule for all animals (not Tiger-only) | Rules 7–9 + prompt: any clear partial wildlife of any species → best species name, never empty |
| 2026-11-02 | I__00359: clear partial Tiger called No animal | Rule 6 Tiger naming; Rule 7 not blocking clear carnivores; Rule 9 + vision prompt: partial Tiger with stripes → Tiger |
| 2026-11-02 | In-app Species Rules + preview error feedback | Species Rules page + pending feedback in next analysis; corrections log updates on every rules git commit |
| 2026-10-24 | Highlight humans with weapons in red on dashboard | Rule 10 weapons subsection; `has_weapon` in vision JSON; species **Human (armed)**; UI red row/badge |
| 2026-10-24 | I__00134 still empty despite person+bag+legs | Fix normalize bug (`has_human` with `has_animal` false was forced to empty); vision detail high; Rule 10 requires `has_animal` true with `has_human`; legs+bag called out |
| 2026-10-24 | I__00134 bag+sandals labeled empty; I__00142 three fingers on camera not reported | Rule 10 expanded: human belongings and body parts (fingers/hand) → Human (count 1 if only parts/gear); never "no human or animal visible" |
| 2026-10-24 | I__00126–128 labeled Human though empty of people; I__00130 had 3 humans; I__00131 had 3 humans but "no animals"; I__00133–134 wrongly got 3 humans | Rule 10 (humans per frame); burst copy no longer propagates Human or empty-frame labels to followers; Human excluded as burst reconcile anchor |
| 2026-10-24 | I__00038 / I__00039 / I__00061 (and similar): ~¾ elephant leaving frame labeled "No animal detected"; I__00041 used partial unconfirmed phrase | Rule 8 tightened; new Rule 9 — partial/edge animals get best species guess + individual count |
