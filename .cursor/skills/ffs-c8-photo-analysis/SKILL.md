---
name: ffs-c8-photo-analysis
description: >-
  Apply Forest First Samithi (FFS) Station C8 Wayanad camera-trap species
  classification rules, and improve them from accuracy feedback. Use whenever
  analyzing camera-trap photos, editing the vision LLM prompt or species names,
  reviewing misclassified wildlife images, or when the user reports a wrong
  species, accuracy issue, false animal, or empty-frame mistake.
---

# FFS Station C8 Photo Analysis

Station: **FFS Station C8, Wayanad, Kerala** (Forest First Samithi).

## Runtime source of truth (every photo analysis)

The vision model loads rules from:

[`lib/llm/ffs-c8-rules.md`](../../../lib/llm/ffs-c8-rules.md)

injected by [`lib/llm/analyze.ts`](../../../lib/llm/analyze.ts) on **every** `analyzeImage` call.

When changing classification behavior for the live app, **edit that rules file** (not only this skill). Keep this skill’s [Corrections log](#corrections-log) in sync.

## When this skill applies

- Photo analysis / species identification work in this repo
- User reports: wrong species, wrong count, false animal, missed animal, empty-frame error, naming inconsistency
- Edits to `lib/llm/analyze.ts`, `lib/llm/ffs-c8-rules.md`, or related batch/CSV species fields

## Accuracy feedback loop (mandatory)

Feedback arrives from chat **or** from WildEye preview (**Mark error / add feedback** → `POST /api/feedback`). Pending feedback is injected into the next vision call immediately. Permanent rule-book text still lives in git.

When consolidating feedback into the rule book:

1. **Read** [`lib/llm/ffs-c8-rules.md`](../../../lib/llm/ffs-c8-rules.md) and this skill.
2. **Update the rules** in `lib/llm/ffs-c8-rules.md` so the next analysis avoids the same mistake (tighten the relevant section; do not delete unrelated rules).
3. **Append** a short entry under [Corrections log](#corrections-log) in this file **and** the same row at the top of [`lib/llm/ffs-c8-corrections-log.md`](../../../lib/llm/ffs-c8-corrections-log.md) (shown in the app under **Species Rules**):
   - Date (ISO)
   - What was wrong
   - What rule/text was changed
4. **Commit and push to GitHub** on `main` (or the active branch) so Vercel redeploys with the improved rules:
   - Stage: `lib/llm/ffs-c8-rules.md`, `lib/llm/ffs-c8-corrections-log.md`, this `SKILL.md`, and any related code
   - Commit message focuses on why (e.g. `Tighten C8 rules: prefer Stripe-necked Mongoose over Brown Mongoose`)
   - `git push` so production picks up the change — the in-app Species Rules page updates after deploy
5. Follow [sync-readme-on-change](../sync-readme-on-change/SKILL.md) if README species/prompt docs need a one-line update.

Do this in the **same turn** as the fix — do not wait for the user to ask for a commit when the change is an accuracy correction to these rules.

## Classification rules (summary)

Full text lives in `lib/llm/ffs-c8-rules.md`. Canonical name list: [`lib/species-dimension.ts`](../../../lib/species-dimension.ts). Apply strictly:

0. **Canonical names** — wildlife labels from the dimension list only (e.g. Asian Elephant, Indian Wild Pig, Spotted Deer, Common Leopard). Never Jackal; never Large Indian Civet.
1. **Mongoose** — both occur; Grey = grizzled coat, no neck stripe (`test-fixtures/golden/grey-mongoose/`); Stripe-necked = clear neck stripe + often rusty hindquarters (`test-fixtures/golden/stripe-necked-mongoose/`).
2. **Civet** — "Small Indian Civet" / "Common Palm Civet" only (no Large Indian Civet). Palm: white face mask + **unringed** black-tipped tail (`test-fixtures/golden/common-palm-civet/`). Small Indian: dorsal bands/flank spots + **bold black/whitish ringed** tail (`test-fixtures/golden/small-indian-civet/`).
3. **Indian Chevrotain** — tiny, white flank spots/stripes, spindly hooves (`test-fixtures/golden/indian-chevrotain/`); not muntjac/cat/civet.
3b. **Indian Hare** — long upright ears, lagomorph (`test-fixtures/golden/indian-hare/`); not chevrotain; check camouflaged leaf litter carefully.
3c. **Indian Crested Porcupine** — quills on an animal only; never twigs/tree trunks.
3d. **Gaur** — huge wild cattle only (hump, stockings, short tail). Never a small long-tailed civet/mongoose/cat. I__00040-style palm civet ≠ Gaur.
4. **Deer** — never White-tailed Deer; use Spotted Deer, Sambar Deer, Indian Muntjac (not Chital). Muntjac: reddish unspotted coat + dark forehead ridges (`test-fixtures/golden/indian-muntjac/`); not chevrotain/hare. Second deer never Jackal.
5. **Primates** — "South-Eastern Langur"; "Bonnet Macaque".
6. **Wild cats** — Tiger; Common Leopard; Leopard Cat (`test-fixtures/golden/leopard-cat/`: small spotted cat + forehead stripes); plain mid-size cat not on list → Unidentified.
7. **Background animals** — need ≥2 anatomical features for vague secondary shapes only; any clear main-subject animal (partial or full) must be reported.
8. **Empty frames** — "No animal detected" only when truly empty. Overexposed leaves from camera flash are plants, not animals (`test-fixtures/golden/empty-overexposed-leaf/I__00535.jpg` → No animal detected). Do not invent Asian Elephant / pig / deer from flash-blown foliage.
9. **Partial / edge-of-frame** — intelligent species guess + count for **all** species (not "No animal").
10. **Humans** — per-frame only; include body parts (fingers) and belongings (bag/sandals); correct count; never invent or miss people across burst neighbors.
11. **Armed humans** — if a person clearly carries/holds a weapon (including knife, sickle, machete), `has_weapon` true and species **Human (armed)** (dashboard shows these rows in red). A held blade is not “Foreign Object in Scene”.
12. **Multiple species** — list every clear species in `species_common` joined with ` + `; `individual_count` = total animals.
13. **Indian Wild Pig vs Asian Elephant** — striped/small piglets with snouts are Indian Wild Pig; never Asian Elephant.

## Corrections log

Append newest entries at the top.

| Date | Issue | Rule change |
|------|--------|-------------|
| 2026-12-12 | I__00535 overexposed leaves labeled Asian Elephant | Rule 8: flash-blown leaves → No animal detected; never invent elephant/pig/deer from leaf glare |
| 2026-12-12 | Person holding curved blade; Foreign Object in Scene = No | Rule 10/14: knife/sickle in hand → Human (armed); held blade is not a scene foreign object |
| 2026-12-11 | I__00040 Common Palm Civet labeled Gaur | New Rule 3d: Gaur only for huge cattle; long-tailed small mammals never Gaur |
| 2026-11-22 | Small Indian Civet vs Common Palm Civet field traits | Rule 2: ringed tail vs white mask + unringed black-tipped tail |
| 2026-11-18 | Field-team review flags in main Excel + Supabase | Rule 14; Has Human / injury / expert / foreign-object columns |
| 2026-11-18 | Cross-check gaps: porcupine twigs; second deer→Jackal; camouflaged hare | Rule 3c; Rule 0/12; Rule 3b careful scan |
| 2026-11-18 | Stripe-necked Mongoose verified photo set | Rule 1 + golden fixtures; neck stripe + rusty hindquarters; not Grey |
| 2026-11-18 | Civet batch mostly Small Indian (ringed tails), not Palm | Small Indian Civet golden set + Rule 2 distinction; I__01360 added to Palm |
| 2026-11-18 | Leopard Cat verified photo set | Rule 6 + golden fixtures; small spotted cat; not Common Leopard/civet |
| 2026-11-18 | Indian Muntjac verified photo set | Rule 4 + golden fixtures; reddish coat + forehead ridges; not chevrotain/Spotted Deer |
| 2026-11-18 | Indian Hare verified photo set | Rule 3b + golden fixtures; long ears; not chevrotain |
| 2026-11-18 | Indian Chevrotain verified photo set | Rule 3 + golden fixtures; flank white spots/stripes + hooves |
| 2026-11-18 | Grey Mongoose verified photo set | Rule 1 + golden fixtures; no neck stripe → Grey Mongoose |
| 2026-11-18 | Common Palm Civet verified photo set | Rule 2 + golden fixtures for palm civet traits |
| 2026-11-18 | Grey→Stripe-necked mongoose errors; Jackal; Large Indian Civet | Both mongooses present; ban Jackal; ban Large Indian Civet |
| 2026-11-18 | Standard species name list | Canonical dimension + Rule 0; aliases (Wild Boar→Indian Wild Pig, Elephant→Asian Elephant, …) |
| 2026-11-02 | I__00046 wild boar piglets labeled Elephant | New Rule 13: Wild Boar vs Elephant (stripes, snout, scale); Rule 9 must not default to Elephant |
| 2026-11-02 | I__00796 Sambar + Spotted Deer; only Sambar reported | New Rule 12: multi-species frames use "A + B"; count = total; Rule 7 must not drop clear second species |
| 2026-11-02 | Partial-animal rule must apply to all species, not only Tiger | Rules 7–9 + prompt generalized: any clear partial wildlife → species name, never empty |
| 2026-11-02 | I__00359 partial Tiger labeled No animal | Rule 6 adds Tiger; Rule 7 caution only for vague backgrounds; Rule 9 + prompt: partial striped Tiger → Tiger, never empty |
| 2026-11-02 | In-app Species Rules + preview error feedback | Species Rules page reads `ffs-c8-rules.md` + `ffs-c8-corrections-log.md`; preview Mark error → feedback store → next analysis prompt; commit updates rule book UI |
| 2026-10-24 | Highlight humans with weapons in red on dashboard | Rule 10 weapons subsection; `has_weapon` in vision JSON; species **Human (armed)**; UI red row/badge |
| 2026-10-24 | I__00134 still empty despite person+bag+legs | Fix normalize bug (has_human with has_animal false was forced to empty); vision detail high; Rule 10 requires has_animal true with has_human; legs+bag called out |
| 2026-10-24 | I__00134 bag+sandals labeled empty; I__00142 three fingers on camera not reported | Rule 10 expanded: human belongings and body parts (fingers/hand) → Human (count 1 if only parts/gear); never "no human or animal visible" |
| 2026-10-24 | I__00126–128 labeled Human though empty of people; I__00130 had 3 humans; I__00131 had 3 humans but "no animals"; I__00133–134 wrongly got 3 humans | Rule 10 (humans per frame); burst copy no longer propagates Human or empty-frame labels to followers; Human excluded as burst reconcile anchor |
| 2026-10-24 | I__00038 / I__00039 / I__00061 (and similar): ~¾ elephant leaving frame labeled "No animal detected"; I__00041 used "Partial animal visible at frame edge…" instead of a species | Rule 8 tightened; new Rule 9 — partial/edge animals get best species guess + individual count; prompt no longer allows the unconfirmed-partial species string |
