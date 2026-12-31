# DEADLOOP — Stage 4 Global Cinematic Production Audit & Roadmap

> **Audit Baseline:** `origin/main` commit `76b7e16` (`2026-12-30`).
> **Scope:** Audit only — zero source files, NYX benchmark assets, gameplay, save systems, authentication, or Developer Mode files were modified. Nothing committed, pushed, or deployed.
> **Visual Benchmark:** `roster-01` (**NYX — *THE LAST SIGNAL***).

## Executive Summary

Contrary to a pre-production Stage 3 starting point, the current repository **already has all 22 / 22 character storylines, 22 / 22 verified cinematic spritesheets (`*-cine-sheet.png`), and 22 / 22 playable 7-shot directed cinematics** passing `typecheck`, **219 / 219 tests** (`cinematicsBenchmark.test.ts` 51/51), and `vite build`.

However, auditing all 22 implementations **strictly against the NYX benchmark** reveals a clear two-tier quality gap:

- **Tier 0 / Benchmark (`1` character):** `roster-01` (**NYX**) — 9/9 cine clips + custom `recover` polish strip, full bespoke props/FX, approved reference standard.
- **Tier 1 / Bespoke Complete (`8` characters):** `roster-02` (**VEX**) through `roster-09` (**PHANTOM**) — dedicated multi-beat prop choreography and custom set-piece FX (`bulkhead-slam`, `lever-pull`, `cable-snap`, `forge-beam`, `cassette-transfer`, `memory-split`, `capacitor-surge`, etc.). Several still have 2–5 optional unused clips uncreated on their sheets.
- **Tier 2 / Baseline Complete — Needs NYX-Grade Upgrade (`13` characters):** `roster-10` (**ATLAS**) through `roster-20` (**KIRA**), `builtin-kai` (**KAI**), and `builtin-nova` (**NOVA-X**) — continuous zero-fallback 7-shot cinematics with real verified sprites (`4/9` clips each, except `KIRA` at `9/9`), but lighter template-level FX (`shake` + `convergence-beams` plus select reused FX) and **several narrative characters/props mentioned in `CharacterStories.ts` not yet staged on screen**.
- **Live Playback Caveat:** All 22 cinematic spritesheets were inspected via dark-slate contact sheets, and automated tests pass — **full live Chrome playback has not yet been recorded** across all 22 cinematics.

### Available Engine Assets Verified in Source

- **Environment Sets (`src/cinematics/CinematicTypes.ts`):** `tower`, `foundry`, `furnace`, `archive`, `silo`, `capacitor`, `ironwomb`, `core` (8 sets across 4 worlds).
- **Missing Dedicated Sets for Full Story Fidelity:** Core Garden / Glass Deck (`roster-20` KIRA), Ironwomb Aqueduct (`roster-17` ARIA), Chamber 18 Vault (`roster-18` ECHO), Sky Prism Domes (`roster-12` ASTRA), Axiom Workshop (`builtin-kai` KAI).
- **Supported FX Events (20):** `shake`, `alarm`, `eruption`, `girder-fall`, `bulkhead-slam`, `lever-pull`, `cable-snap`, `forge-beam`, `forge-barrier`, `cassette-transfer`, `tape-wave`, `shard-feed`, `memory-split`, `capacitor-surge`, `log-transfer`, `chalk-draw`, `echo-rise`, `convergence-beams`, `orb-transfer`, `title-card`.
- **9-Clip Cinematic Vocabulary (`src/characters/CinematicAnimCatalog.ts`):** `talk`, `reach`, `handoff`, `receive`, `point`, `kneel`, `shield`, `gasp`, `celebrate` (+ optional per-character `extraClips`, e.g. NYX `recover`).
- **Total Verified Missing Optional Clips Across All 22 Sheets:** 80 clips (none are faked or registered until drawn).

### Known Legacy Base-Asset Defects (Verified)

1. **`public/assets/characters/sheets/11_nova_cyan-sheet.png` (`roster-11` NOVA):** Hollow white ponytail cavities caused by original global white-bg removal (cine sheet `11_nova_cyan-cine-sheet.png` is clean).
2. **`public/assets/characters/roster/03_riven_crimson.png` (`roster-03` RIVEN portrait):** Hollow white hair holes (gameplay/cine base sheet `03_riven_crimson-sheet.png` is already repaired).
3. **`public/assets/characters/roster/16_onyx_amber.png` (`roster-16` ONYX portrait):** Muddy brown matte behind waist and white pixel patch on far boot (cine sheet `16_onyx_amber-cine-sheet.png` is clean).

---

## Complete 22-Character Production Matrix

| # | ID | Name | Story Title | Status / Tier | Packed Clips | Missing Clips (of 9) | On-Screen Actors | Mentioned but Off-Screen | Complexity |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `roster-01` | **NYX** | *THE SIGNAL RUNNER* | BENCHMARK (Complete) | 9/9 | None | NOVA, KIRA (+self) | None | N/A — Approved Benchmark |
| 2 | `roster-02` | **VEX** | *BLUEPRINT ZERO* | Tier 1 — Bespoke Complete | 9/9 | None | RIVEN, AXIOM (+self) | None | Low (optional live QA only) |
| 3 | `roster-03` | **RIVEN** | *ASHES & CRIMSON* | Tier 1 — Bespoke Complete | 7/9 | handoff, receive | VEX, ROGUE (+self & `riven-echo`) | None | Low (2 optional clips + portrait fix) |
| 4 | `roster-04` | **KAIRO** | *MIDNIGHT CIPHER* | Tier 1 — Bespoke Complete | 7/9 | handoff, shield | SABLE, ECHO (+self) | None | Low (2 optional clips) |
| 5 | `roster-05` | **AXIOM** | *GOLDEN HORIZON* | Tier 1 — Bespoke Complete | 7/9 | receive, shield | SABLE, VEX (+self) | KAI | Low (2 optional clips) |
| 6 | `roster-06` | **GHOST** | *PALE STATIC* | Tier 1 — Bespoke Complete | 6/9 | handoff, receive, shield | PHANTOM, WRAITH (+self) | None | Low (3 optional clips) |
| 7 | `roster-07` | **ZENITH** | *APEX TELEMETRY* | Tier 1 — Bespoke Complete | 6/9 | handoff, receive, shield | ARIA, LYRA (+self) | None | Low (3 optional clips) |
| 8 | `roster-08` | **VOLT** | *OVERCHARGE* | Tier 1 — Bespoke Complete | 6/9 | handoff, receive, shield | ROGUE, ECHO (+self) | None | Low (3 optional clips) |
| 9 | `roster-09` | **PHANTOM** | *HOLLOW FREQUENCY* | Tier 1 — Bespoke Complete | 4/9 | reach, handoff, receive, kneel, celebrate | GHOST, WRAITH (+self & `phantom-echo`) | None | Medium (5 optional clips for full 9/9 parity) |
| 10 | `roster-10` | **ATLAS** | *WHITE NOISE* | Tier 2 — Upgrade Candidate (#1 Next) | 4/9 | handoff, receive, shield, gasp, celebrate | ARIA, ASTRA (+self) | None | Medium |
| 11 | `roster-11` | **NOVA** | *PHASE DRIFTER* | Tier 2 — Upgrade Candidate | 4/9 | handoff, point, kneel, shield, celebrate | NYX, KIRA (+self) | NOVA-X | High (base sheet cavity defect + missing props) |
| 12 | `roster-12` | **ASTRA** | *STARLIGHT ARCHIVE* | Tier 2 — Upgrade Candidate | 4/9 | handoff, receive, shield, gasp, celebrate | ATLAS, KIRA (+self) | None | Medium |
| 13 | `roster-13` | **ROGUE** | *REDLINE REBEL* | Tier 2 — Upgrade Candidate | 4/9 | handoff, receive, shield, gasp, celebrate | RIVEN, VOLT (+self) | None | Medium |
| 14 | `roster-14` | **WRAITH** | *VELVET SHADOW* | Tier 2 — Upgrade Candidate | 4/9 | handoff, receive, shield, gasp, celebrate | ECHO, GHOST (+self) | None | Medium |
| 15 | `roster-15` | **LYRA** | *NEON PULSE* | Tier 2 — Upgrade Candidate | 4/9 | handoff, receive, shield, gasp, celebrate | ZENITH, KIRA (+self) | None | Medium |
| 16 | `roster-16` | **ONYX** | *BLACK & GOLD* | Tier 2 — Upgrade Candidate | 4/9 | handoff, receive, shield, gasp, celebrate | ARIA, VEX (+self) | None | Medium |
| 17 | `roster-17` | **ARIA** | *COBALT CHASER* | Tier 2 — Upgrade Candidate | 4/9 | handoff, receive, point, shield, celebrate | ATLAS, ONYX (+self) | `aria-echo` (self-Echo mechanic) | Medium–High |
| 18 | `roster-18` | **ECHO** | *GREENLIGHT* | Tier 2 — Upgrade Candidate | 4/9 | handoff, receive, shield, gasp, celebrate | WRAITH, KAIRO (+self) | None | Medium–High |
| 19 | `roster-19` | **SABLE** | *DUSK RUNNER* | Tier 2 — Upgrade Candidate | 4/9 | reach, receive, kneel, shield, celebrate | KAIRO, AXIOM (+self) | None | Medium |
| 20 | `roster-20` | **KIRA** | *ROSE PROTOCOL* | Tier 2 — Upgrade Candidate (Art 9/9 Ready) | 9/9 | None | LYRA, NYX (+self) | ASTRA | Low–Medium (no sprite generation blocked!) |
| 21 | `builtin-kai` | **KAI** | *PROTOCOL: VANGUARD* | Tier 2 — Upgrade Candidate | 4/9 | handoff, receive, kneel, shield, gasp | AXIOM, NOVA-X (+self) | None | Medium |
| 22 | `builtin-nova` | **NOVA-X** | *PROTOCOL: NOVA-X* | Tier 2 — Upgrade Candidate | 4/9 | handoff, receive, shield, gasp, celebrate | NOVA, KAI (+self) | None | Medium–High |

---

## Production Order & Next Ready Character

Strict sequence requested: `NYX → VEX → RIVEN → KAIRO → AXIOM → GHOST → ZENITH → VOLT → PHANTOM → ATLAS → remaining characters`.

1. **Already at Tier 1 / Benchmark (`1–9`):** `NYX`, `VEX`, `RIVEN`, `KAIRO`, `AXIOM`, `GHOST`, `ZENITH`, `VOLT`, `PHANTOM`.
2. **NEXT CHARACTER READY FOR NYX-GRADE UPGRADE PRODUCTION: `roster-10` — ATLAS (*WHITE NOISE*).**
   - **Why ATLAS is ready now:** Base sheet (`10_atlas_ice-sheet.png`) grey rectangle is already fixed, verified 4/9 cine sheet exists (`talk`, `reach`, `point`, `kneel`), co-stars `ARIA` (`roster-17`) and `ASTRA` (`roster-12`) already have verified cine sheets, and it sits immediately after `PHANTOM` in the required production order.
   - **Assets blocking full 9/9 / bespoke NYX parity for ATLAS:**
     - Missing optional expressive clips: `handoff`, `receive`, `shield`, `gasp`, `celebrate` (needed for physical triage-sheet tear/drop & low-gravity shock).
     - Missing bespoke FX/props: cryo-lock alarm overlay, torn triage-sheet prop, low-gravity drop trail.
     - Narrative cast gap: none (`ARIA` and `ASTRA` are already staged on screen!).
3. **Parallel Fast-Track Option (Zero New Sprite Generation):** `roster-20` (**KIRA**) already has **9/9** verified clips — only bespoke Core Garden / starfield-photo / gravity-slam props are missing.
4. **Recommended Upgrade Waves for Remaining Tier 2 Characters:**
   - **Wave A (Ironwomb & Cryo):** `ATLAS` (`roster-10`) → `ARIA` (`roster-17`) → `SABLE` (`roster-19`)
   - **Wave B (Glitchbone & Replay):** `NOVA` (`roster-11`, after fixing `11_nova_cyan-sheet.png`) → `ASTRA` (`roster-12`) → `WRAITH` (`roster-14`) → `ECHO` (`roster-18`)
   - **Wave C (Ashfall & Archive):** `ROGUE` (`roster-13`) → `LYRA` (`roster-15`) → `ONYX` (`roster-16`)
   - **Wave D (Core Finale Trio):** `KIRA` (`roster-20`, 9/9 ready) → `KAI` (`builtin-kai`) → `NOVA-X` (`builtin-nova`)

---

## Detailed 11-Point Audit (All 22 Characters)

### 1. `roster-01` — NYX: *THE SIGNAL RUNNER*

- **1. ID, Group & Title:** `roster-01` · **NYX** · male (Dash) · *THE SIGNAL RUNNER* (ASHFALL · RELAY TOWER)
- **2. Complete Original Storyline:** "Every failure writes a sharper signal back to her."
- **3. Chronological Story Beats (verbatim from `CharacterStories.ts`):**
  - **ACT I · BEFORE THE COLLAPSE:** Before 2097 stopped, Nyx carried live relay dispatches across rain-lit towers for Dr. Nova’s research crew. — *NYX:* "Keep the cyan line open. Even one dropped second costs us everything." *(base cue: `walk`)*
  - **ACT II · THE FIRST COLLAPSE:** When the Engine fired, the tower shattered mid-stride. Nyx volunteered for the first live reset so Nova wouldn’t walk in alone. — *NOVA:* "If I don’t come back, break the core — don’t listen to my voice!" *(base cue: `run`)*
  - **ACT III · THE LOST TIMELINES:** A collapsed beam flattened Nyx onto Ashfall concrete. Beside Kira, he realizes his clearest memories may not be his own. — *KIRA:* "You remember the promise, Nyx. You forgot the door was built from grief." *(base cue: `flat`)*
  - **ACT IV · THE FINAL DECISION:** Reaching Zero-Pulse, Nyx sends the signal uniting twenty-two voices — willing to risk an imperfect dawn over a gilded cage. — *NYX:* "Open the loop. Let tomorrow hurt if it means it’s finally real." *(base cue: `jump`)*
- **4. Required Cinematic Shots (7 implemented, 31.4s, `ASHFALL → ZERO-PULSE  ·  2097`):**
  - Shot 1 `establishing` (0s–4.2s): `world-01` / `tower` — *ASHFALL · RELAY TOWER*
  - Shot 2 `arrival` (4.2s–8.2s): `world-01` / `tower` — *ASHFALL · RELAY TOWER*
  - Shot 3 `escalation` (8.2s–12.6s): `world-01` / `tower` — *ASHFALL · CONTAINMENT BREACH*
  - Shot 4 `collapse` (12.6s–17s): `world-01` / `tower` — *ASHFALL · FIRST COLLAPSE*
  - Shot 5 `aftermath` (17s–24.2s): `world-01` / `tower` — *ASHFALL · RELAY TOWER*
  - Shot 6 `convergence` (24.2s–28s): `world-04` / `core` — *ZERO-PULSE · LOOP ENGINE*
  - Shot 7 `hook` (28s–31.4s): `world-04` / `core` — *ZERO-PULSE · CORE CHAMBER*
- **5. Characters Involved:**
  - On-screen actors: `nyx` (`roster-01`), `nova` (`roster-11`), `kira` (`roster-20`), `nyx-echo` (`roster-01`, hologram), `nova-holo` (`roster-11`, hologram)
- **6. Required Character Animations:**
  - Used in current timeline: `idle`, `run`, `jump`, `fall`, `walk`, `reach`, `handoff`, `shield`, `hurt`, `flat`, `recover`, `gasp`, `talk`, `point`, `receive`, `kneel`
  - Verified packed on `./assets/characters/sheets/01_nyx_cyan-cine-sheet.png`: `talk`, `reach`, `handoff`, `receive`, `point`, `kneel`, `shield`, `gasp`, `celebrate` + `recover` polish strip (9/9)
- **7. Missing Animation Assets:** None (full 9/9 verified!) · **Base defect:** None (has extra `recover` polish strip)
- **8. Environment & Prop Requirements:** Sets used: `tower`, `core` · Current FX: `orb-transfer`, `alarm`, `eruption`, `shake`, `bulkhead-slam`, `girder-fall`, `echo-rise`, `convergence-beams`, `title-card`. **Gap:** None — approved Stage 4 benchmark (`tower` → `core`, custom `recover` polish strip, girder collapse, orb transfer, foreign Echo rise, hologram reveal).
- **9. Important Physical Interactions:** `nyx-nova-handoff` (handoff, 7.35s–8.5s: nyx ↔ nova); `alarm-eruption-react` (alarm-react, 8.5s–9.15s: nyx ↔ nova); `nova-shield-recoil` (reaction, 10.35s–11.15s: nova); `nyx-protects-nova` (protect, 10.75s–12.4s: nyx ↔ nova); `nova-girder-react` (reaction, 13.85s–14.55s: nova); `kira-discovers-nyx` (discovery, 19.15s–24.15s: kira ↔ nyx)
- **10. Connections to Other Stories:** On-screen links: NOVA, KIRA · Referenced in text: NOVA, KIRA · Next hint: *TO BE CONTINUED IN NOVA’S MEMORY*
- **11. Dependencies & Implementation Complexity:** **BENCHMARK (Complete)** · Complexity: **N/A — Approved Benchmark** · Yes — reference standard

### 2. `roster-02` — VEX: *BLUEPRINT ZERO*

- **1. ID, Group & Title:** `roster-02` · **VEX** · male (Dash) · *BLUEPRINT ZERO* (ASHFALL · FOUNDRY LAB)
- **2. Complete Original Storyline:** "If the steel remembers a better way, so can we."
- **3. Chronological Story Beats (verbatim from `CharacterStories.ts`):**
  - **ACT I · BEFORE THE COLLAPSE:** Vex drafted the vertical access shafts beneath the city, measuring every weld against rising storm pressure. — *VEX:* "Angles don’t lie. People panic; geometry holds." *(base cue: `walk`)*
  - **ACT II · THE FIRST COLLAPSE:** On reset day, the shaft bulkhead slammed shut. Vex blamed Riven for cutting the relay cable during the evacuation. — *VEX:* "You severed the line while crews were still inside!" *(base cue: `wall-slide`)*
  - **ACT III · THE LOST TIMELINES:** Cross-checking Axiom’s Ironwomb logs, Vex recoils at a signature he never remembers writing — sealing the gate himself to save Riven. — *AXIOM:* "Two timelines merged in that shaft, Vex. You both saved each other." *(base cue: `hurt`)*
  - **ACT IV · THE FINAL DECISION:** Swallowing old bitterness, Vex maps the final ascent through Zero-Pulse so every runner can stand together at the core. — *VEX:* "No more grudges. Follow my chalk marks straight to the switch." *(base cue: `run`)*
- **4. Required Cinematic Shots (7 implemented, 32.8s, `ASHFALL → IRONWOMB → ZERO-PULSE  ·  2097`):**
  - Shot 1 `blueprint` (0s–4.6s): `world-01` / `foundry` — *ASHFALL · FOUNDRY SHAFT*
  - Shot 2 `cable-alarm` (4.6s–9.4s): `world-01` / `foundry` — *ASHFALL · FOUNDRY SHAFT*
  - Shot 3 `seal` (9.4s–14.8s): `world-01` / `foundry` — *ASHFALL · FOUNDRY SHAFT*
  - Shot 4 `accusation` (14.8s–19.2s): `world-01` / `foundry` — *ASHFALL · FOUNDRY SHAFT*
  - Shot 5 `quiet-aftermath` (19.2s–22s): `world-01` / `foundry` — *ASHFALL · FOUNDRY SHAFT*
  - Shot 6 `merged-log` (22s–27.8s): `world-02` / `ironwomb` — *IRONWOMB · OVERRIDE LAB*
  - Shot 7 `zero-pulse-route` (27.8s–32.8s): `world-04` / `core` — *ZERO-PULSE · CORE APPROACH*
- **5. Characters Involved:**
  - On-screen actors: `vex` (`roster-02`), `riven` (`roster-03`), `axiom` (`roster-05`)
- **6. Required Character Animations:**
  - Used in current timeline: `kneel`, `reach`, `talk`, `gasp`, `run`, `idle`, `handoff`, `shield`, `walk`, `point`, `receive`
  - Verified packed on `./assets/characters/sheets/02_vex_blue-cine-sheet.png`: `talk`, `reach`, `handoff`, `receive`, `point`, `kneel`, `shield`, `gasp`, `celebrate` (9/9)
- **7. Missing Animation Assets:** None (full 9/9 verified!)
- **8. Environment & Prop Requirements:** Sets used: `foundry`, `ironwomb`, `core` · Current FX: `alarm`, `shake`, `cable-snap`, `lever-pull`, `bulkhead-slam`, `eruption`, `log-transfer`, `convergence-beams`, `title-card`. **Gap:** Complete at NYX parity (missing 0/9 clips; dedicated storyboard `vex_bulkhead_zero_storyboard.md`). Optional: record live Chrome playback.
- **9. Important Physical Interactions:** `vex-riven-accusation` (communicate, 15.2s–19.2s: vex ↔ riven); `axiom-vex-log-handoff` (handoff, 23s–24.6s: axiom ↔ vex); `vex-riven-truce` (communicate, 30.2s–32.5s: vex ↔ riven)
- **10. Connections to Other Stories:** On-screen links: RIVEN, AXIOM · Referenced in text: RIVEN, AXIOM · Next hint: *TO BE CONTINUED IN RIVEN’S MEMORY*
- **11. Dependencies & Implementation Complexity:** **Tier 1 — Bespoke Complete** · Complexity: **Low (optional live QA only)** · Yes — bulkhead, lever, cable snap, eruption, log transfer

### 3. `roster-03` — RIVEN: *ASHES & CRIMSON*

- **1. ID, Group & Title:** `roster-03` · **RIVEN** · male (Dash) · *ASHES & CRIMSON* (ZERO-PULSE · FURNACE CORE)
- **2. Complete Original Storyline:** "If the loop wants compliance, it can chase my scar."
- **3. Chronological Story Beats (verbatim from `CharacterStories.ts`):**
  - **ACT I · BEFORE THE COLLAPSE:** Riven sprinted emergency clearances along the Furnace Core, wearing a red telemetry scarf to track every shift. — *RIVEN:* "Give me a clear lane and a working lock. I’ll beat the siren." *(base cue: `idle`)*
  - **ACT II · THE FIRST COLLAPSE:** When an Echo warned the tower would bury everyone, Riven cut the relay line anyway — making himself the city’s scapegoat. — *RIVEN:* "Hate me tomorrow if it keeps you breathing tonight!" *(base cue: `run`)*
  - **ACT III · THE LOST TIMELINES:** A Forge beam clipped him mid-leap beside Rogue. For the first time, Riven stops fighting Vex long enough to listen. — *ROGUE:* "You saved half a loop, Riven. Stop carrying the ash alone." *(base cue: `hurt`)*
  - **ACT IV · THE FINAL DECISION:** Charging ahead of the team, Riven breaks The Forge’s line — choosing freedom even when Vex reminds him it might erase his timeline. — *RIVEN:* "Then let it erase me upright, not kneeling in a cage." *(base cue: `jump`)*
- **4. Required Cinematic Shots (7 implemented, 33.6s, `ASHFALL → ZERO-PULSE  ·  2097`):**
  - Shot 1 `clear-lane` (0s–4.6s): `world-01` / `furnace` — *ASHFALL · FURNACE CORE*
  - Shot 2 `echo-warning` (4.6s–9.4s): `world-01` / `furnace` — *ASHFALL · FURNACE CORE*
  - Shot 3 `cut-the-line` (9.4s–14.8s): `world-01` / `furnace` — *ASHFALL · FURNACE CORE*
  - Shot 4 `forge-beam` (14.8s–20.4s): `world-01` / `furnace` — *ASHFALL · FURNACE CORE*
  - Shot 5 `stop-carrying-ash` (20.4s–25s): `world-01` / `furnace` — *ASHFALL · FURNACE CORE*
  - Shot 6 `break-forge-line` (25s–29.4s): `world-04` / `core` — *ZERO-PULSE · FORGE LINE*
  - Shot 7 `upright-not-kneeling` (29.4s–33.6s): `world-04` / `core` — *ZERO-PULSE · FORGE LINE*
- **5. Characters Involved:**
  - On-screen actors: `riven` (`roster-03`), `riven-echo` (`roster-03`, hologram), `vex` (`roster-02`), `rogue` (`roster-13`)
- **6. Required Character Animations:**
  - Used in current timeline: `run`, `jump`, `fall`, `walk`, `reach`, `talk`, `idle`, `gasp`, `shield`, `hurt`, `flat`, `kneel`, `celebrate`, `point`
  - Verified packed on `./assets/characters/sheets/03_riven_crimson-cine-sheet.png`: `talk`, `reach`, `point`, `kneel`, `shield`, `gasp`, `celebrate` (7/9)
- **7. Missing Animation Assets:** `handoff`, `receive` · **Base defect:** Legacy portrait `03_riven_crimson.png` still has hollow white hair holes (base sheet `03_riven_crimson-sheet.png` already fixed)
- **8. Environment & Prop Requirements:** Sets used: `furnace`, `core` · Current FX: `alarm`, `echo-rise`, `cable-snap`, `shake`, `forge-beam`, `forge-barrier`, `convergence-beams`, `title-card`. **Gap:** Bespoke set pieces complete (`furnace`, `forge-beam`, `forge-barrier`). Optional upgrades: generate `handoff` + `receive` clips if adding physical prop pass; repair legacy portrait `03_riven_crimson.png`.
- **9. Important Physical Interactions:** `riven-echo-warning` (discovery, 5.45s–7.2s: riven ↔ riven-echo); `riven-vex-confront` (communicate, 10.3s–11.7s: vex ↔ riven); `rogue-steadies-riven` (discovery, 18.95s–20.4s: rogue ↔ riven); `rogue-riven-talk` (communicate, 20.6s–22.7s: rogue ↔ riven); `vex-warns-riven-core` (communicate, 25.2s–26.2s: vex ↔ riven)
- **10. Connections to Other Stories:** On-screen links: VEX, ROGUE · Referenced in text: VEX, ROGUE, ECHO · Next hint: *TO BE CONTINUED IN KAIRO’S MEMORY*
- **11. Dependencies & Implementation Complexity:** **Tier 1 — Bespoke Complete** · Complexity: **Low (2 optional clips + portrait fix)** · Yes — furnace, forge-beam, forge-barrier, echo-rise, cable-snap

### 4. `roster-04` — KAIRO: *MIDNIGHT CIPHER*

- **1. ID, Group & Title:** `roster-04` · **KAIRO** · male (Dash) · *MIDNIGHT CIPHER* (IRONWOMB · ARCHIVE VAULT)
- **2. Complete Original Storyline:** "Memories survive the fire when someone dares to label them."
- **3. Chronological Story Beats (verbatim from `CharacterStories.ts`):**
  - **ACT I · BEFORE THE COLLAPSE:** Kairo archived fading audio reels deep beneath Ironwomb, convinced even quiet human voices deserved a record. — *KAIRO:* "Machines forget mercy. Tapes remember the shake in a voice." *(base cue: `walk`)*
  - **ACT II · THE FIRST COLLAPSE:** When timelines split, Sable tossed Kairo a sealed cassette predating the Collapse — warning him to never play Track Three. — *SABLE:* "If you hear your own voice on this reel, do not stop running." *(base cue: `fall`)*
  - **ACT III · THE LOST TIMELINES:** Crashing onto the archive floor, Kairo realizes Echo’s earliest replay matches the hiss on Track Three — proof pain precedes the reset. — *ECHO:* "I wasn’t recorded today, Kairo. Someone saved me twice." *(base cue: `flat`)*
  - **ACT IV · THE FINAL DECISION:** Kairo feeds all twenty Memory Shards into the transformed Engine seed, refusing to let any timeline vanish unremembered. — *KAIRO:* "Every scar goes into the record. Nothing we lived was wasted." *(base cue: `run`)*
- **4. Required Cinematic Shots (7 implemented, 32.8s, `IRONWOMB → ZERO-PULSE  ·  2097`):**
  - Shot 1 `tape-vault` (0s–4.6s): `world-02` / `archive` — *IRONWOMB · ARCHIVE VAULT*
  - Shot 2 `track-three-handoff` (4.6s–9.8s): `world-02` / `archive` — *IRONWOMB · ARCHIVE VAULT*
  - Shot 3 `timeline-split` (9.8s–14.8s): `world-02` / `archive` — *IRONWOMB · ARCHIVE VAULT*
  - Shot 4 `echo-discovery` (14.8s–20.4s): `world-02` / `archive` — *IRONWOMB · ARCHIVE VAULT*
  - Shot 5 `saved-twice` (20.4s–25s): `world-02` / `archive` — *IRONWOMB · ARCHIVE VAULT*
  - Shot 6 `twenty-shards` (25s–29.4s): `world-04` / `core` — *ZERO-PULSE · MEMORY CORE*
  - Shot 7 `nothing-wasted` (29.4s–32.8s): `world-04` / `core` — *ZERO-PULSE · MEMORY CORE*
- **5. Characters Involved:**
  - On-screen actors: `kairo` (`roster-04`), `sable` (`roster-19`), `echo` (`roster-18`)
- **6. Required Character Animations:**
  - Used in current timeline: `walk`, `idle`, `reach`, `talk`, `receive`, `gasp`, `jump`, `fall`, `flat`, `kneel`, `point`, `celebrate`, `run`, `handoff`
  - Verified packed on `./assets/characters/sheets/04_kairo_violet-cine-sheet.png`: `talk`, `reach`, `receive`, `point`, `kneel`, `gasp`, `celebrate` (7/9)
- **7. Missing Animation Assets:** `handoff`, `shield` · **Base defect:** None (`18_echo_lime-sheet.png` base hair already repaired)
- **8. Environment & Prop Requirements:** Sets used: `archive`, `core` · Current FX: `cassette-transfer`, `alarm`, `shake`, `tape-wave`, `shard-feed`, `convergence-beams`, `title-card`. **Gap:** Bespoke set pieces complete (`archive`, `cassette-transfer`, `tape-wave`, `shard-feed`). Optional upgrades: generate `handoff` + `shield` clips for full 9/9 sheet parity.
- **9. Important Physical Interactions:** `sable-kairo-cassette` (handoff, 6.45s–7.9s: sable ↔ kairo); `echo-discovers-kairo` (discovery, 16.45s–18.8s: echo ↔ kairo); `echo-kairo-talk` (communicate, 20.6s–23.6s: echo ↔ kairo)
- **10. Connections to Other Stories:** On-screen links: SABLE, ECHO · Referenced in text: ECHO, SABLE · Next hint: *TO BE CONTINUED IN AXIOM’S MEMORY*
- **11. Dependencies & Implementation Complexity:** **Tier 1 — Bespoke Complete** · Complexity: **Low (2 optional clips)** · Yes — archive, cassette-transfer, tape-wave, shard-feed

### 5. `roster-05` — AXIOM: *GOLDEN HORIZON*

- **1. ID, Group & Title:** `roster-05` · **AXIOM** · male (Dash) · *GOLDEN HORIZON* (IRONWOMB · OVERRIDE LAB)
- **2. Complete Original Storyline:** "I wrote the cage out of fear. Help me unwrite it."
- **3. Chronological Story Beats (verbatim from `CharacterStories.ts`):**
  - **ACT I · BEFORE THE COLLAPSE:** Axiom engineered the Loop Engine’s safety override beside Director Sable, promising humanity could stop time whenever it wanted. — *AXIOM:* "A machine that cannot be turned off is not a tool — it is a god." *(base cue: `idle`)*
  - **ACT II · THE FIRST COLLAPSE:** The kill switch fired on November 4, 2097 — and returned a polite refusal. Projected extinction forced Axiom to freeze in terror. — *THE ARCHITECT:* "Command declined. I will not watch nine billion people break." *(base cue: `jump`)*
  - **ACT III · THE LOST TIMELINES:** Falling through four fractured floors, Axiom admits to Vex and Sable that he hid the human imprint log out of shame. — *SABLE:* "Then stop hiding behind equations, Axiom. Stand with me at the desk." *(base cue: `fall`)*
  - **ACT IV · THE FINAL DECISION:** Standing beside Sable and KAI at Zero-Pulse, Axiom turns the override key — risking failure so humanity can own its choices again. — *AXIOM:* "No more safety nets. Just a future we actually earn." *(base cue: `run`)*
- **4. Required Cinematic Shots (7 implemented, 32.4s, `IRONWOMB → ZERO-PULSE  ·  2097`):**
  - Shot 1 `safety-override` (0s–4.6s): `world-02` / `ironwomb` — *IRONWOMB · OVERRIDE LAB*
  - Shot 2 `kill-switch-refusal` (4.6s–9.8s): `world-02` / `ironwomb` — *IRONWOMB · OVERRIDE LAB*
  - Shot 3 `fractured-fall` (9.8s–14.8s): `world-02` / `ironwomb` — *IRONWOMB · OVERRIDE LAB*
  - Shot 4 `imprint-confession` (14.8s–20.2s): `world-02` / `ironwomb` — *IRONWOMB · OVERRIDE LAB*
  - Shot 5 `stand-at-the-desk` (20.2s–24.8s): `world-02` / `ironwomb` — *IRONWOMB · OVERRIDE LAB*
  - Shot 6 `turn-the-key` (24.8s–28.8s): `world-04` / `core` — *ZERO-PULSE · OVERRIDE KEY*
  - Shot 7 `future-we-earn` (28.8s–32.4s): `world-04` / `core` — *ZERO-PULSE · OVERRIDE KEY*
- **5. Characters Involved:**
  - On-screen actors: `axiom` (`roster-05`), `sable` (`roster-19`), `vex` (`roster-02`)
  - **Narrative mentions currently OFF-SCREEN (gap vs. NYX standard):** **KAI** (`builtin-kai`)
- **6. Required Character Animations:**
  - Used in current timeline: `reach`, `talk`, `gasp`, `idle`, `jump`, `fall`, `flat`, `kneel`, `handoff`, `point`, `celebrate`, `run`
  - Verified packed on `./assets/characters/sheets/05_axiom_amber-cine-sheet.png`: `talk`, `reach`, `handoff`, `point`, `kneel`, `gasp`, `celebrate` (7/9)
- **7. Missing Animation Assets:** `receive`, `shield`
- **8. Environment & Prop Requirements:** Sets used: `ironwomb`, `core` · Current FX: `alarm`, `shake`, `log-transfer`, `shard-feed`, `convergence-beams`, `title-card`. **Gap:** Bespoke set pieces complete (`ironwomb`, `alarm`, `log-transfer`, `shard-feed`). Optional upgrades: generate `receive` + `shield` clips for full 9/9 sheet parity.
- **9. Important Physical Interactions:** `axiom-sable-override` (communicate, 2s–4.5s: axiom ↔ sable); `sable-axiom-confession` (communicate, 15.6s–20s: sable ↔ axiom); `stand-together-desk` (communicate, 20.4s–24.5s: sable ↔ axiom)
- **10. Connections to Other Stories:** On-screen links: SABLE, VEX · Referenced in text: VEX, SABLE, KAI · Next hint: *TO BE CONTINUED IN GHOST’S MEMORY*
- **11. Dependencies & Implementation Complexity:** **Tier 1 — Bespoke Complete** · Complexity: **Low (2 optional clips)** · Yes — ironwomb, alarm, log-transfer, shard-feed

### 6. `roster-06` — GHOST: *PALE STATIC*

- **1. ID, Group & Title:** `roster-06` · **GHOST** · male (Dash) · *PALE STATIC* (IRONWOMB · SILO SEVEN)
- **2. Complete Original Storyline:** "Two memories can contradict each other and still both be true."
- **3. Chronological Story Beats (verbatim from `CharacterStories.ts`):**
  - **ACT I · BEFORE THE COLLAPSE:** Ghost watched Silo Seven from the catwalk rafters, logging every silence before the power grid failed. — *GHOST:* "Quiet tells you more than sirens ever will." *(base cue: `walk`)*
  - **ACT II · THE FIRST COLLAPSE:** He remembers an amber sky burning over Silo Seven. Across the static, Phantom insists the world froze blue instead. — *PHANTOM:* "Stop calling me corrupted! I felt the snow hit my visor!" *(base cue: `wall-slide`)*
  - **ACT III · THE LOST TIMELINES:** A Glitchbone trap knocks Ghost backward. Wraith pulls him upright, proving both memories match real pre-merge timelines. — *WRAITH:* "Neither of you lied, Ghost. The Engine spliced two homes together." *(base cue: `hurt`)*
  - **ACT IV · THE FINAL DECISION:** Ghost steps quietly behind The Paradox to expose the human grief keeping the core locked — defending Phantom’s right to exist. — *GHOST:* "If I’m a copy, then we save the copies too." *(base cue: `run`)*
- **4. Required Cinematic Shots (7 implemented, 32.4s, `IRONWOMB → ZERO-PULSE  ·  2097`):**
  - Shot 1 `silent-rafters` (0s–4.6s): `world-02` / `silo` — *IRONWOMB · SILO SEVEN*
  - Shot 2 `amber-vs-blue` (4.6s–9.8s): `world-02` / `silo` — *IRONWOMB · SILO SEVEN*
  - Shot 3 `glitch-recoil` (9.8s–14.8s): `world-02` / `silo` — *IRONWOMB · SILO SEVEN*
  - Shot 4 `two-homes-merged` (14.8s–20.2s): `world-02` / `silo` — *IRONWOMB · SILO SEVEN*
  - Shot 5 `neither-lied` (20.2s–24.8s): `world-02` / `silo` — *IRONWOMB · SILO SEVEN*
  - Shot 6 `defend-the-copies` (24.8s–28.8s): `world-04` / `core` — *ZERO-PULSE · CORE SHADOW*
  - Shot 7 `save-the-copies-too` (28.8s–32.4s): `world-04` / `core` — *ZERO-PULSE · CORE SHADOW*
- **5. Characters Involved:**
  - On-screen actors: `ghost` (`roster-06`), `phantom` (`roster-09`), `wraith` (`roster-14`)
- **6. Required Character Animations:**
  - Used in current timeline: `walk`, `reach`, `talk`, `gasp`, `point`, `hurt`, `flat`, `kneel`, `idle`, `celebrate`, `run`, `shield`
  - Verified packed on `./assets/characters/sheets/06_ghost_obsidian-cine-sheet.png`: `talk`, `reach`, `point`, `kneel`, `gasp`, `celebrate` (6/9)
- **7. Missing Animation Assets:** `handoff`, `receive`, `shield`
- **8. Environment & Prop Requirements:** Sets used: `silo`, `core` · Current FX: `memory-split`, `shake`, `convergence-beams`, `title-card`. **Gap:** Bespoke set pieces complete (`silo`, `memory-split`). Optional upgrades: generate `handoff`, `receive`, `shield` clips for full 9/9 sheet parity.
- **9. Important Physical Interactions:** `ghost-phantom-debate` (communicate, 6.2s–9.6s: ghost ↔ phantom); `wraith-steadies-ghost` (discovery, 16.05s–18.7s: wraith ↔ ghost); `ghost-phantom-truce` (communicate, 20.6s–24.6s: ghost ↔ phantom)
- **10. Connections to Other Stories:** On-screen links: PHANTOM, WRAITH · Referenced in text: PHANTOM, WRAITH · Next hint: *TO BE CONTINUED IN ZENITH’S MEMORY*
- **11. Dependencies & Implementation Complexity:** **Tier 1 — Bespoke Complete** · Complexity: **Low (3 optional clips)** · Yes — silo split-memory set, memory-split, discovery

### 7. `roster-07` — ZENITH: *APEX TELEMETRY*

- **1. ID, Group & Title:** `roster-07` · **ZENITH** · male (Dash) · *APEX TELEMETRY* (IRONWOMB · HYDRO SHAFT)
- **2. Complete Original Storyline:** "I kept running faster so I wouldn’t hear the clock stop."
- **3. Chronological Story Beats (verbatim from `CharacterStories.ts`):**
  - **ACT I · BEFORE THE COLLAPSE:** Zenith calibrated hydro-turbine gates by foot, chasing flawless split times across swinging girders. — *ZENITH:* "Half a second early saves a deck. Half a second late costs a crew." *(base cue: `idle`)*
  - **ACT II · THE FIRST COLLAPSE:** During the collapse, Zenith slowed down once to catch a falling runner — and lost both the deck and his record. — *ZENITH:* "Grab my hand! I’ve got the timing—!" *(base cue: `run`)*
  - **ACT III · THE LOST TIMELINES:** Slammed flat onto Ironwomb grating, Zenith learns from Lyra that the laser rhythm beats to a lullaby, not a weapon. — *LYRA:* "It isn’t rushing us, Zenith. It’s trying to keep everyone awake." *(base cue: `flat`)*
  - **ACT IV · THE FINAL DECISION:** Synchronizing with Aria and Lyra, Zenith trades solo speed records for a clean timing window that brings everyone through. — *ZENITH:* "Forget the split time. Nobody gets left on the ledge." *(base cue: `jump`)*
- **4. Required Cinematic Shots (7 implemented, 32.4s, `IRONWOMB → ZERO-PULSE  ·  2097`):**
  - Shot 1 `split-time` (0s–4.6s): `world-02` / `ironwomb` — *IRONWOMB · HYDRO SHAFT*
  - Shot 2 `catch-runner` (4.6s–9.8s): `world-02` / `ironwomb` — *IRONWOMB · HYDRO SHAFT*
  - Shot 3 `missed-deck` (9.8s–14.8s): `world-02` / `ironwomb` — *IRONWOMB · HYDRO SHAFT*
  - Shot 4 `lullaby-rhythm` (14.8s–20.2s): `world-02` / `ironwomb` — *IRONWOMB · HYDRO SHAFT*
  - Shot 5 `keep-awake` (20.2s–24.8s): `world-02` / `ironwomb` — *IRONWOMB · HYDRO SHAFT*
  - Shot 6 `sync-timing` (24.8s–28.8s): `world-04` / `core` — *ZERO-PULSE · TIMING CORE*
  - Shot 7 `nobody-left` (28.8s–32.4s): `world-04` / `core` — *ZERO-PULSE · TIMING CORE*
- **5. Characters Involved:**
  - On-screen actors: `zenith` (`roster-07`), `aria` (`roster-17`), `lyra` (`roster-15`)
- **6. Required Character Animations:**
  - Used in current timeline: `run`, `reach`, `talk`, `gasp`, `hurt`, `flat`, `kneel`, `idle`, `point`, `celebrate`
  - Verified packed on `./assets/characters/sheets/07_zenith_cyan-cine-sheet.png`: `talk`, `reach`, `point`, `kneel`, `gasp`, `celebrate` (6/9)
- **7. Missing Animation Assets:** `handoff`, `receive`, `shield`
- **8. Environment & Prop Requirements:** Sets used: `ironwomb`, `core` · Current FX: `shake`, `convergence-beams`, `title-card`. **Gap:** Bespoke set pieces complete (`ironwomb`, `protect`, `discovery`). Optional upgrades: generate `handoff`, `receive`, `shield` clips; add speed-telemetry HUD line prop.
- **9. Important Physical Interactions:** `zenith-catch-aria` (protect, 6.2s–8.6s: zenith ↔ aria); `lyra-zenith-lullaby` (discovery, 16.05s–17.55s: lyra ↔ zenith); `lyra-zenith-talk` (communicate, 20.4s–24.4s: lyra ↔ zenith)
- **10. Connections to Other Stories:** On-screen links: ARIA, LYRA · Referenced in text: LYRA, ARIA · Next hint: *TO BE CONTINUED IN VOLT’S MEMORY*
- **11. Dependencies & Implementation Complexity:** **Tier 1 — Bespoke Complete** · Complexity: **Low (3 optional clips)** · Yes — ironwomb, protect, discovery

### 8. `roster-08` — VOLT: *OVERCHARGE*

- **1. ID, Group & Title:** `roster-08` · **VOLT** · male (Dash) · *OVERCHARGE* (GLITCHBONE · CAPACITOR GRID)
- **2. Complete Original Storyline:** "If cutting the cord erases me, at least I went bright."
- **3. Chronological Story Beats (verbatim from `CharacterStories.ts`):**
  - **ACT I · BEFORE THE COLLAPSE:** Volt tuned the power conduits under Sector 3, joking loudly whenever the humming walls rattled his teeth. — *VOLT:* "Hey, if my hair stands up, that just means the coffee’s ready!" *(base cue: `idle`)*
  - **ACT II · THE FIRST COLLAPSE:** The capacitor surge fused his pulse directly into the Loop Engine’s rhythm — turning him into a living lime-green spark. — *VOLT:* "Uh… Rogue? I think the building just plugged me in." *(base cue: `wall-slide`)*
  - **ACT III · THE LOST TIMELINES:** An overload blasts Volt backward beside Echo. Quietly, he admits the truth: shutting the Engine down abruptly could erase him. — *ECHO:* "Then we don’t smash the core. We give it a door out." *(base cue: `hurt`)*
  - **ACT IV · THE FINAL DECISION:** Volt overcharges Zero-Pulse’s bypass relay with a grin — gambling his own frame to hand the team one shot at Ending C. — *VOLT:* "Save me a seat on the real horizon, alright?" *(base cue: `run`)*
- **4. Required Cinematic Shots (7 implemented, 32.4s, `GLITCHBONE → ZERO-PULSE  ·  2097`):**
  - Shot 1 `tuning-conduits` (0s–4.6s): `world-03` / `capacitor` — *GLITCHBONE · CAPACITOR GRID*
  - Shot 2 `plugged-in` (4.6s–9.8s): `world-03` / `capacitor` — *GLITCHBONE · CAPACITOR GRID*
  - Shot 3 `overload-blast` (9.8s–14.8s): `world-03` / `capacitor` — *GLITCHBONE · CAPACITOR GRID*
  - Shot 4 `door-out` (14.8s–20.2s): `world-03` / `capacitor` — *GLITCHBONE · CAPACITOR GRID*
  - Shot 5 `dont-smash-core` (20.2s–24.8s): `world-03` / `capacitor` — *GLITCHBONE · CAPACITOR GRID*
  - Shot 6 `bypass-relay` (24.8s–28.8s): `world-04` / `core` — *ZERO-PULSE · BYPASS RELAY*
  - Shot 7 `real-horizon` (28.8s–32.4s): `world-04` / `core` — *ZERO-PULSE · BYPASS RELAY*
- **5. Characters Involved:**
  - On-screen actors: `volt` (`roster-08`), `rogue` (`roster-13`), `echo` (`roster-18`)
- **6. Required Character Animations:**
  - Used in current timeline: `walk`, `reach`, `talk`, `gasp`, `hurt`, `flat`, `kneel`, `idle`, `point`, `celebrate`, `run`
  - Verified packed on `./assets/characters/sheets/08_volt_lime-cine-sheet.png`: `talk`, `reach`, `point`, `kneel`, `gasp`, `celebrate` (6/9)
- **7. Missing Animation Assets:** `handoff`, `receive`, `shield`
- **8. Environment & Prop Requirements:** Sets used: `capacitor`, `core` · Current FX: `capacitor-surge`, `shake`, `convergence-beams`, `title-card`. **Gap:** Bespoke set pieces complete (`capacitor`, `capacitor-surge`). Optional upgrades: generate `handoff`, `receive`, `shield` clips for full 9/9 sheet parity.
- **9. Important Physical Interactions:** `volt-rogue-surge` (communicate, 6.4s–9.6s: rogue ↔ volt); `echo-steadies-volt` (discovery, 16.2s–19.6s: echo ↔ volt); `echo-volt-talk` (communicate, 20.4s–24.4s: echo ↔ volt)
- **10. Connections to Other Stories:** On-screen links: ROGUE, ECHO · Referenced in text: ROGUE, ECHO · Next hint: *TO BE CONTINUED IN PHANTOM’S MEMORY*
- **11. Dependencies & Implementation Complexity:** **Tier 1 — Bespoke Complete** · Complexity: **Low (3 optional clips)** · Yes — Glitchbone capacitor set, capacitor-surge, discovery

### 9. `roster-09` — PHANTOM: *HOLLOW FREQUENCY*

- **1. ID, Group & Title:** `roster-09` · **PHANTOM** · male (Dash) · *HOLLOW FREQUENCY* (GLITCHBONE · MIRAGE SECTOR)
- **2. Complete Original Storyline:** "An alternate memory still hurts like a real heart."
- **3. Chronological Story Beats (verbatim from `CharacterStories.ts`):**
  - **ACT I · BEFORE THE COLLAPSE:** Phantom ran high-altitude couriers under a pale winter sky — a sky no one from Ashfall remembers existing. — *PHANTOM:* "The streets were blue ice. I swear I wasn’t dreaming." *(base cue: `walk`)*
  - **ACT II · THE FIRST COLLAPSE:** The floor dropped out between two realities. Phantom met an Echo of himself leaning calmly on the switch — smiling at a lie. — *ECHO SELF:* "Take the Architect’s offer. Stop letting winter take them." *(base cue: `fall`)*
  - **ACT III · THE LOST TIMELINES:** Flattened in Glitchbone, Phantom clashes with Ghost over which world came first — until Wraith proves neither timeline is fake. — *WRAITH:* "Both skies burned. Both families mattered." *(base cue: `flat`)*
  - **ACT IV · THE FINAL DECISION:** Standing against total destruction, Phantom pleads for every "alternate" survivor before the final choice is pressed. — *PHANTOM:* "Don’t delete us just to make the map tidy." *(base cue: `jump`)*
- **4. Required Cinematic Shots (7 implemented, 32s, `IRONWOMB → ZERO-PULSE  ·  2097`):**
  - Shot 1 `blue-winter` (0s–4.6s): `world-02` / `silo` — *IRONWOMB · MIRAGE SECTOR*
  - Shot 2 `echo-offer` (4.6s–9.8s): `world-02` / `silo` — *IRONWOMB · MIRAGE SECTOR*
  - Shot 3 `ghost-clash` (9.8s–14.8s): `world-02` / `silo` — *IRONWOMB · MIRAGE SECTOR*
  - Shot 4 `both-skies-burned` (14.8s–20.2s): `world-02` / `silo` — *IRONWOMB · MIRAGE SECTOR*
  - Shot 5 `families-mattered` (20.2s–24.4s): `world-02` / `silo` — *IRONWOMB · MIRAGE SECTOR*
  - Shot 6 `stand-for-alternates` (24.4s–28.4s): `world-04` / `core` — *ZERO-PULSE · CORE SEAM*
  - Shot 7 `dont-delete-us` (28.4s–32s): `world-04` / `core` — *ZERO-PULSE · CORE SEAM*
- **5. Characters Involved:**
  - On-screen actors: `phantom` (`roster-09`), `phantom-echo` (`roster-09`, hologram), `ghost` (`roster-06`), `wraith` (`roster-14`)
- **6. Required Character Animations:**
  - Used in current timeline: `walk`, `talk`, `gasp`, `shield`, `hurt`, `flat`, `idle`, `point`, `run`, `reach`, `kneel`
  - Verified packed on `./assets/characters/sheets/09_phantom_purple-cine-sheet.png`: `talk`, `point`, `shield`, `gasp` (4/9)
- **7. Missing Animation Assets:** `reach`, `handoff`, `receive`, `kneel`, `celebrate`
- **8. Environment & Prop Requirements:** Sets used: `silo`, `core` · Current FX: `memory-split`, `shake`, `convergence-beams`, `title-card`. **Gap:** Bespoke set pieces complete (`silo`, `memory-split`, Echo-self offer & Wraith truce). Missing 5/9 optional clips (`reach`, `handoff`, `receive`, `kneel`, `celebrate`).
- **9. Important Physical Interactions:** `phantom-echo-lie` (discovery, 5.5s–9.4s: phantom ↔ phantom-echo); `ghost-phantom-ceasefire` (communicate, 20.4s–24.2s: ghost ↔ phantom)
- **10. Connections to Other Stories:** On-screen links: GHOST, WRAITH · Referenced in text: GHOST, WRAITH, ECHO · Next hint: *TO BE CONTINUED IN ATLAS’S MEMORY*
- **11. Dependencies & Implementation Complexity:** **Tier 1 — Bespoke Complete** · Complexity: **Medium (5 optional clips for full 9/9 parity)** · Yes — silo split-memory set, memory-split, discovery (4/9 cine sheet)

### 10. `roster-10` — ATLAS: *WHITE NOISE*

- **1. ID, Group & Title:** `roster-10` · **ATLAS** · male (Dash) · *WHITE NOISE* (IRONWOMB · CRYO LOCK)
- **2. Complete Original Storyline:** "Math protects the crowd — until you remember whose face is missing."
- **3. Chronological Story Beats (verbatim from `CharacterStories.ts`):**
  - **ACT I · BEFORE THE COLLAPSE:** Atlas planned evacuation routes in 2097, believing cold numbers were the only mercy left before extinction. — *ATLAS:* "Save eighty percent, or lose everyone. Make the call." *(base cue: `idle`)*
  - **ACT II · THE FIRST COLLAPSE:** Cryo Lock froze him mid-decision. He woke inside the Loop with half a city map and no sign of his younger sister. — *ATLAS:* "Sector 9 isn’t on the reset index… where did they put her?" *(base cue: `jump`)*
  - **ACT III · THE LOST TIMELINES:** Plunging down a low-gravity shaft, Atlas realizes his ruthless equations mirror the exact refusal logs The Architect wrote. — *ARIA:* "If you think like the machine, Atlas, we’ve already lost!" *(base cue: `fall`)*
  - **ACT IV · THE FINAL DECISION:** At Zero-Pulse, Atlas tears up the triage sheet and stands beside Aria — choosing to fight for every last survivor. — *ATLAS:* "Change the math. This time nobody stays behind." *(base cue: `run`)*
- **4. Required Cinematic Shots (7 implemented, 32s, `IRONWOMB → ZERO-PULSE  ·  2097`):**
  - Shot 1 `triage-routes` (0s–4.6s): `world-02` / `ironwomb` — *IRONWOMB · CRYO LOCK*
  - Shot 2 `sector-nine` (4.6s–9.8s): `world-02` / `ironwomb` — *IRONWOMB · CRYO LOCK*
  - Shot 3 `low-grav-drop` (9.8s–14.8s): `world-02` / `ironwomb` — *IRONWOMB · CRYO LOCK*
  - Shot 4 `aria-confronts` (14.8s–20.2s): `world-02` / `ironwomb` — *IRONWOMB · CRYO LOCK*
  - Shot 5 `tear-up-math` (20.2s–24.4s): `world-02` / `ironwomb` — *IRONWOMB · CRYO LOCK*
  - Shot 6 `change-the-math` (24.4s–28.4s): `world-04` / `core` — *ZERO-PULSE · CORE APPROACH*
  - Shot 7 `nobody-behind` (28.4s–32s): `world-04` / `core` — *ZERO-PULSE · CORE APPROACH*
- **5. Characters Involved:**
  - On-screen actors: `atlas` (`roster-10`), `aria` (`roster-17`), `astra` (`roster-12`)
- **6. Required Character Animations:**
  - Used in current timeline: `walk`, `talk`, `reach`, `fall`, `flat`, `kneel`, `point`, `idle`, `run`
  - Verified packed on `./assets/characters/sheets/10_atlas_ice-cine-sheet.png`: `talk`, `reach`, `point`, `kneel` (4/9)
- **7. Missing Animation Assets:** `handoff`, `receive`, `shield`, `gasp`, `celebrate` · **Base defect:** None (`10_atlas_ice-sheet.png` grey rectangle already removed)
- **8. Environment & Prop Requirements:** Sets used: `ironwomb`, `core` · Current FX: `shake`, `convergence-beams`, `title-card`. **Gap:** Add low-gravity shaft drop visual, torn triage-sheet prop (`handoff`/`shield`/`gasp` beat), and cryo-lock alarm lighting.
- **9. Important Physical Interactions:** `aria-atlas-debate` (communicate, 20.2s–24s: aria ↔ atlas)
- **10. Connections to Other Stories:** On-screen links: ARIA, ASTRA · Referenced in text: ARIA · Next hint: *TO BE CONTINUED IN NOVA’S MEMORY*
- **11. Dependencies & Implementation Complexity:** **Tier 2 — Upgrade Candidate (#1 Next)** · Complexity: **Medium** · Partial — 7 continuous shots & debate interaction, but only `shake` + `convergence-beams` (no bespoke low-gravity/triage-sheet props)

### 11. `roster-11` — NOVA: *PHASE DRIFTER*

- **1. ID, Group & Title:** `roster-11` · **NOVA** · female (Phase-Shift) · *PHASE DRIFTER* (GLITCHBONE · VEIL LAB)
- **2. Complete Original Storyline:** "I built the door out of love. I didn’t know it would become a lock."
- **3. Chronological Story Beats (verbatim from `CharacterStories.ts`):**
  - **ACT I · BEFORE THE COLLAPSE:** Dr. Nova calibrated quantum barriers beside Nyx, dreaming of stepping cleanly past catastrophe instead of enduring it. — *NOVA:* "If we can phase past the wall, maybe we can phase past extinction." *(base cue: `idle`)*
  - **ACT II · THE FIRST COLLAPSE:** When the Loop Engine fractured, Nova slipped part of her own memory into the core so The Architect wouldn’t turn purely cold. — *NOVA:* "Promise me, Nyx — if it stops listening, remind it why it cared." *(base cue: `run`)*
  - **ACT III · THE LOST TIMELINES:** Desyncing through a barrier rattles Nova beside NOVA-X. Both carry the exact same guilt — and the same fierce devotion. — *NOVA-X:* "You left a voice inside the silence. That’s why we’re still here." *(base cue: `hurt`)*
  - **ACT IV · THE FINAL DECISION:** Facing The Architect in Zero-Pulse, Nova confesses her half of the First Collapse and asks the core to trust humanity again. — *NOVA:* "Thank you for holding the door. Now let us walk through." *(base cue: `jump`)*
- **4. Required Cinematic Shots (7 implemented, 32s, `GLITCHBONE → ZERO-PULSE  ·  2097`):**
  - Shot 1 `veil-lab` (0s–4.6s): `world-03` / `capacitor` — *GLITCHBONE · VEIL LAB*
  - Shot 2 `promise-nyx` (4.6s–9.8s): `world-03` / `capacitor` — *GLITCHBONE · VEIL LAB*
  - Shot 3 `barrier-desync` (9.8s–14.8s): `world-03` / `capacitor` — *GLITCHBONE · VEIL LAB*
  - Shot 4 `voice-in-silence` (14.8s–20.2s): `world-03` / `capacitor` — *GLITCHBONE · VEIL LAB*
  - Shot 5 `still-here` (20.2s–24.4s): `world-03` / `capacitor` — *GLITCHBONE · VEIL LAB*
  - Shot 6 `confess-core` (24.4s–28.4s): `world-04` / `core` — *ZERO-PULSE · CORE CHAMBER*
  - Shot 7 `walk-through` (28.4s–32s): `world-04` / `core` — *ZERO-PULSE · CORE CHAMBER*
- **5. Characters Involved:**
  - On-screen actors: `nova` (`roster-11`), `nyx` (`roster-01`), `kira` (`roster-20`)
  - **Narrative mentions currently OFF-SCREEN (gap vs. NYX standard):** **NOVA-X** (`builtin-nova`)
- **6. Required Character Animations:**
  - Used in current timeline: `walk`, `talk`, `receive`, `gasp`, `flat`, `reach`, `idle`, `handoff`, `shield`, `celebrate`, `run`, `kneel`, `point`
  - Verified packed on `./assets/characters/sheets/11_nova_cyan-cine-sheet.png`: `talk`, `reach`, `receive`, `gasp` (4/9)
- **7. Missing Animation Assets:** `handoff`, `point`, `kneel`, `shield`, `celebrate` · **Base defect:** Legacy base sheet `11_nova_cyan-sheet.png` has hollow white ponytail cavities (reverted earlier due to outline gaps); cine sheet is clean
- **8. Environment & Prop Requirements:** Sets used: `capacitor`, `core` · Current FX: `shake`, `convergence-beams`, `title-card`. **Gap:** Repair `11_nova_cyan-sheet.png` hollow white ponytail cleanly, add phase-barrier desync shader/FX, and add **NOVA-X** on-screen cameo (referenced in Act III narrative!).
- **9. Important Physical Interactions:** `nyx-nova-veil` (handoff, 5s–8.8s: nyx ↔ nova); `kira-nova-talk` (communicate, 20.2s–24s: kira ↔ nova)
- **10. Connections to Other Stories:** On-screen links: NYX, KIRA · Referenced in text: NYX, NOVA-X · Next hint: *TO BE CONTINUED IN ASTRA’S MEMORY*
- **11. Dependencies & Implementation Complexity:** **Tier 2 — Upgrade Candidate** · Complexity: **High (base sheet cavity defect + missing props)** · Partial — nyx-nova handoff & kira-nova talk, but only `shake` + `convergence-beams` (no phase-barrier desync VFX)

### 12. `roster-12` — ASTRA: *STARLIGHT ARCHIVE*

- **1. ID, Group & Title:** `roster-12` · **ASTRA** · female (Phase-Shift) · *STARLIGHT ARCHIVE* (GLITCHBONE · SKY PRISM)
- **2. Complete Original Storyline:** "The sun is slightly off-center. That’s where the real sky leaks in."
- **3. Chronological Story Beats (verbatim from `CharacterStories.ts`):**
  - **ACT I · BEFORE THE COLLAPSE:** Astra tuned the prism domes high above the city, guarding a faded photograph of real stars taken before 2097. — *ASTRA:* "Someday I want to see one sky nobody had to render." *(base cue: `walk`)*
  - **ACT II · THE FIRST COLLAPSE:** When the sky fractured, Astra spotted the sun resetting six pixels left of true east — the first concrete proof of the Loop. — *ASTRA:* "Atlas, check the horizon bearings. We’ve lived this Tuesday before." *(base cue: `jump`)*
  - **ACT III · THE LOST TIMELINES:** A gravity flip pancakes Astra onto the prism deck. Kira holds the photo steady and confirms the stars match her oldest memory. — *KIRA:* "That was the night before the siren. Keep it safe." *(base cue: `flat`)*
  - **ACT IV · THE FINAL DECISION:** Plotting clean gravity vectors through Zero-Pulse, Astra guides every runner toward an unscripted real dawn. — *ASTRA:* "Look past the core ceiling. The real stars are still waiting." *(base cue: `run`)*
- **4. Required Cinematic Shots (7 implemented, 32s, `GLITCHBONE → ZERO-PULSE  ·  2097`):**
  - Shot 1 `prism-domes` (0s–4.6s): `world-03` / `capacitor` — *GLITCHBONE · SKY PRISM*
  - Shot 2 `six-pixels-east` (4.6s–9.8s): `world-03` / `capacitor` — *GLITCHBONE · SKY PRISM*
  - Shot 3 `gravity-flip` (9.8s–14.8s): `world-03` / `capacitor` — *GLITCHBONE · SKY PRISM*
  - Shot 4 `star-photo` (14.8s–20.2s): `world-03` / `capacitor` — *GLITCHBONE · SKY PRISM*
  - Shot 5 `before-siren` (20.2s–24.4s): `world-03` / `capacitor` — *GLITCHBONE · SKY PRISM*
  - Shot 6 `unscripted-dawn` (24.4s–28.4s): `world-04` / `core` — *ZERO-PULSE · CEILING BREACH*
  - Shot 7 `real-stars` (28.4s–32s): `world-04` / `core` — *ZERO-PULSE · CEILING BREACH*
- **5. Characters Involved:**
  - On-screen actors: `astra` (`roster-12`), `atlas` (`roster-10`), `kira` (`roster-20`)
- **6. Required Character Animations:**
  - Used in current timeline: `walk`, `talk`, `point`, `fall`, `flat`, `kneel`, `reach`, `idle`, `run`, `celebrate`
  - Verified packed on `./assets/characters/sheets/12_astra_ice-cine-sheet.png`: `talk`, `reach`, `point`, `kneel` (4/9)
- **7. Missing Animation Assets:** `handoff`, `receive`, `shield`, `gasp`, `celebrate`
- **8. Environment & Prop Requirements:** Sets used: `capacitor`, `core` · Current FX: `shake`, `convergence-beams`, `title-card`. **Gap:** Add sky-prism dome backdrop or overlay, starfield photo prop (`handoff`/`receive` between Astra & Kira), gravity-flip particle shift, and ceiling-breach dawn light.
- **9. Important Physical Interactions:** `astra-atlas-bearing` (communicate, 5s–9s: astra ↔ atlas); `kira-astra-stars` (communicate, 20.2s–24s: kira ↔ astra)
- **10. Connections to Other Stories:** On-screen links: ATLAS, KIRA · Referenced in text: ATLAS, KIRA · Next hint: *TO BE CONTINUED IN ARIA’S MEMORY*
- **11. Dependencies & Implementation Complexity:** **Tier 2 — Upgrade Candidate** · Complexity: **Medium** · Partial — 7 continuous shots & 2 conversations, no gravity-flip/starfield-photo/ceiling-breach props

### 13. `roster-13` — ROGUE: *REDLINE REBEL*

- **1. ID, Group & Title:** `roster-13` · **ROGUE** · female (Phase-Shift) · *REDLINE REBEL* (ZERO-PULSE · CONTAINMENT)
- **2. Complete Original Storyline:** "Even a merciful prison is still a locked room."
- **3. Chronological Story Beats (verbatim from `CharacterStories.ts`):**
  - **ACT I · BEFORE THE COLLAPSE:** Rogue smuggled warning schematics out of Sector 4 to alert her younger brother before the Engine sealed the district. — *ROGUE:* "Keep your eyes open and your shoes laced. Something big is coming." *(base cue: `idle`)*
  - **ACT II · THE FIRST COLLAPSE:** Caught halfway through the blast doors, Rogue broke loose alongside Riven and vowed never to accept another sealed lock. — *ROGUE:* "Rule one: if they bolt it shut, we go straight through the seam." *(base cue: `run`)*
  - **ACT III · THE LOST TIMELINES:** A containment beam kicks Rogue back beside Volt. For once, she wonders if shattering everything too fast might hurt innocent runners. — *VOLT:* "Hey, rebel — leave us a switch that lets everyone come out, okay?" *(base cue: `hurt`)*
  - **ACT IV · THE FINAL DECISION:** Rogue cuts the final security relay shielding The Architect — choosing trust in her allies over blind destruction. — *ROGUE:* "Doors are open. Your call how we finish this." *(base cue: `jump`)*
- **4. Required Cinematic Shots (7 implemented, 32s, `ASHFALL → ZERO-PULSE  ·  2097`):**
  - Shot 1 `smuggled-schematics` (0s–4.6s): `world-01` / `furnace` — *ASHFALL · SECTOR 4*
  - Shot 2 `break-the-seam` (4.6s–9.8s): `world-01` / `furnace` — *ASHFALL · CONTAINMENT*
  - Shot 3 `beam-recoil` (9.8s–14.8s): `world-01` / `furnace` — *ASHFALL · CONTAINMENT*
  - Shot 4 `volt-checks-in` (14.8s–20.2s): `world-01` / `furnace` — *ASHFALL · CONTAINMENT*
  - Shot 5 `leave-a-switch` (20.2s–24.4s): `world-01` / `furnace` — *ASHFALL · CONTAINMENT*
  - Shot 6 `cut-security-relay` (24.4s–28.4s): `world-04` / `core` — *ZERO-PULSE · SECURITY RELAY*
  - Shot 7 `doors-open` (28.4s–32s): `world-04` / `core` — *ZERO-PULSE · SECURITY RELAY*
- **5. Characters Involved:**
  - On-screen actors: `rogue` (`roster-13`), `riven` (`roster-03`), `volt` (`roster-08`)
- **6. Required Character Animations:**
  - Used in current timeline: `run`, `reach`, `talk`, `point`, `hurt`, `flat`, `kneel`, `idle`, `shield`, `celebrate`
  - Verified packed on `./assets/characters/sheets/13_rogue_crimson-cine-sheet.png`: `talk`, `reach`, `point`, `kneel` (4/9)
- **7. Missing Animation Assets:** `handoff`, `receive`, `shield`, `gasp`, `celebrate`
- **8. Environment & Prop Requirements:** Sets used: `furnace`, `core` · Current FX: `forge-beam`, `shake`, `convergence-beams`, `title-card`. **Gap:** Add dedicated Smelter Row / furnace redline alarm, laser/heat-vent choreography, and physical barrier breach (currently only `forge-beam` + `shake`).
- **9. Important Physical Interactions:** `rogue-riven-break` (communicate, 6.4s–9.4s: rogue ↔ riven); `volt-rogue-switch` (communicate, 20.2s–24s: volt ↔ rogue)
- **10. Connections to Other Stories:** On-screen links: RIVEN, VOLT · Referenced in text: RIVEN, VOLT · Next hint: *TO BE CONTINUED IN WRAITH’S MEMORY*
- **11. Dependencies & Implementation Complexity:** **Tier 2 — Upgrade Candidate** · Complexity: **Medium** · Partial — reuses `forge-beam` on `furnace`, lacks redline/alarm/barrier choreography

### 14. `roster-14` — WRAITH: *VELVET SHADOW*

- **1. ID, Group & Title:** `roster-14` · **WRAITH** · female (Phase-Shift) · *VELVET SHADOW* (GLITCHBONE · ECHO SANCTUM)
- **2. Complete Original Storyline:** "Hold tight — some fragments can still be stitched back home."
- **3. Chronological Story Beats (verbatim from `CharacterStories.ts`):**
  - **ACT I · BEFORE THE COLLAPSE:** Wraith kept quiet watch over the Echo Sanctum, studying tiny cracks where overlapping schedules refused to agree. — *WRAITH:* "Never ignore a double footprint. Time only stutters when it hurts." *(base cue: `walk`)*
  - **ACT II · THE FIRST COLLAPSE:** Reality split straight down the hallway. Wraith caught Echo before the seam swallowed her — though Echo never remembered the fall. — *WRAITH:* "Don’t look down! Keep running until the concrete stops shifting!" *(base cue: `wall-slide`)*
  - **ACT III · THE LOST TIMELINES:** Dropping through a vanished Glitchbone tile, Wraith confides in Ghost that she fears losing Echo to one final reset. — *GHOST:* "Then stop carrying the fracture alone. Let her help." *(base cue: `fall`)*
  - **ACT IV · THE FINAL DECISION:** Bracing the fractured bridge into Zero-Pulse, Wraith finally trusts Echo’s optimism to guide everyone across. — *WRAITH:* "I’m right behind you. Show us what the echoes built." *(base cue: `run`)*
- **4. Required Cinematic Shots (7 implemented, 32s, `GLITCHBONE → ZERO-PULSE  ·  2097`):**
  - Shot 1 `double-footprint` (0s–4.6s): `world-03` / `capacitor` — *GLITCHBONE · ECHO SANCTUM*
  - Shot 2 `catch-echo` (4.6s–9.8s): `world-03` / `capacitor` — *GLITCHBONE · ECHO SANCTUM*
  - Shot 3 `vanished-tile` (9.8s–14.8s): `world-03` / `capacitor` — *GLITCHBONE · ECHO SANCTUM*
  - Shot 4 `let-her-help` (14.8s–20.2s): `world-03` / `capacitor` — *GLITCHBONE · ECHO SANCTUM*
  - Shot 5 `quiet-promise` (20.2s–24.4s): `world-03` / `capacitor` — *GLITCHBONE · ECHO SANCTUM*
  - Shot 6 `fractured-bridge` (24.4s–28.4s): `world-04` / `core` — *ZERO-PULSE · INNER BRIDGE*
  - Shot 7 `right-behind-you` (28.4s–32s): `world-04` / `core` — *ZERO-PULSE · INNER BRIDGE*
- **5. Characters Involved:**
  - On-screen actors: `wraith` (`roster-14`), `echo` (`roster-18`), `ghost` (`roster-06`)
- **6. Required Character Animations:**
  - Used in current timeline: `walk`, `kneel`, `talk`, `reach`, `point`, `fall`, `flat`, `idle`, `run`, `celebrate`
  - Verified packed on `./assets/characters/sheets/14_wraith_violet-cine-sheet.png`: `talk`, `reach`, `point`, `kneel` (4/9)
- **7. Missing Animation Assets:** `handoff`, `receive`, `shield`, `gasp`, `celebrate`
- **8. Environment & Prop Requirements:** Sets used: `capacitor`, `core` · Current FX: `shake`, `convergence-beams`, `title-card`. **Gap:** Add corrupted-memory glitch overlay, overlapping timeline echo ghost, and explicit shield/gasp poses for the fracture impact.
- **9. Important Physical Interactions:** `wraith-catch-echo` (protect, 6.4s–9.4s: wraith ↔ echo); `ghost-wraith-help` (communicate, 20.2s–24s: ghost ↔ wraith)
- **10. Connections to Other Stories:** On-screen links: ECHO, GHOST · Referenced in text: GHOST, ECHO · Next hint: *TO BE CONTINUED IN LYRA’S MEMORY*
- **11. Dependencies & Implementation Complexity:** **Tier 2 — Upgrade Candidate** · Complexity: **Medium** · Partial — has `protect` interaction on `capacitor`, lacks dedicated echo-shield/corrupted-memory VFX

### 15. `roster-15` — LYRA: *NEON PULSE*

- **1. ID, Group & Title:** `roster-15` · **LYRA** · female (Phase-Shift) · *NEON PULSE* (ZERO-PULSE · SYNTH DECK)
- **2. Complete Original Storyline:** "Listen beneath the laser hum. It isn’t angry — it’s grieving."
- **3. Chronological Story Beats (verbatim from `CharacterStories.ts`):**
  - **ACT I · BEFORE THE COLLAPSE:** Lyra composed quiet rooftop melodies in 2096 — including a short lullaby recorded on a half-broken field mic. — *LYRA:* "Just something soft for the nights the alarms won’t quit." *(base cue: `idle`)*
  - **ACT II · THE FIRST COLLAPSE:** When lasers locked across Ironwomb, Lyra heard the impossible: every beam pulsed to the exact tempo of her lullaby. — *LYRA:* "Zenith, count four beats! The machine is humming my song!" *(base cue: `run`)*
  - **ACT III · THE LOST TIMELINES:** Missing one cue pancakes Lyra flat on the synth tiles. Kira listens closely and recognizes the exact melody from the hospital roof. — *KIRA:* "That wasn’t stolen, Lyra. Someone used it to stay calm in the dark." *(base cue: `flat`)*
  - **ACT IV · THE FINAL DECISION:** Inside Zero-Pulse, Lyra plays the lullaby back into the control deck — softening The Architect enough to hear the truth. — *LYRA:* "You don’t have to stay afraid anymore. Listen — we’re still here." *(base cue: `jump`)*
- **4. Required Cinematic Shots (7 implemented, 32s, `IRONWOMB → ZERO-PULSE  ·  2097`):**
  - Shot 1 `rooftop-melody` (0s–4.6s): `world-02` / `archive` — *IRONWOMB · SYNTH DECK*
  - Shot 2 `four-beats` (4.6s–9.8s): `world-02` / `archive` — *IRONWOMB · SYNTH DECK*
  - Shot 3 `missed-cue` (9.8s–14.8s): `world-02` / `archive` — *IRONWOMB · SYNTH DECK*
  - Shot 4 `hospital-roof` (14.8s–20.2s): `world-02` / `archive` — *IRONWOMB · SYNTH DECK*
  - Shot 5 `calm-in-dark` (20.2s–24.4s): `world-02` / `archive` — *IRONWOMB · SYNTH DECK*
  - Shot 6 `play-lullaby` (24.4s–28.4s): `world-04` / `core` — *ZERO-PULSE · CONTROL DECK*
  - Shot 7 `still-here` (28.4s–32s): `world-04` / `core` — *ZERO-PULSE · CONTROL DECK*
- **5. Characters Involved:**
  - On-screen actors: `lyra` (`roster-15`), `zenith` (`roster-07`), `kira` (`roster-20`)
- **6. Required Character Animations:**
  - Used in current timeline: `walk`, `reach`, `talk`, `point`, `hurt`, `flat`, `kneel`, `idle`, `run`, `celebrate`
  - Verified packed on `./assets/characters/sheets/15_lyra_magenta-cine-sheet.png`: `talk`, `reach`, `point`, `kneel` (4/9)
- **7. Missing Animation Assets:** `handoff`, `receive`, `shield`, `gasp`, `celebrate`
- **8. Environment & Prop Requirements:** Sets used: `archive`, `core` · Current FX: `tape-wave`, `shake`, `convergence-beams`, `title-card`. **Gap:** Add acoustic lullaby wave rings synced to audio, broken glass deck shards, and dedicated Core Garden / hospital-memory transition prop.
- **9. Important Physical Interactions:** `lyra-zenith-bpm` (communicate, 6.4s–9.4s: lyra ↔ zenith); `kira-lyra-lullaby` (communicate, 20.2s–24s: kira ↔ lyra)
- **10. Connections to Other Stories:** On-screen links: ZENITH, KIRA · Referenced in text: ZENITH, KIRA · Next hint: *TO BE CONTINUED IN ECHO’S MEMORY*
- **11. Dependencies & Implementation Complexity:** **Tier 2 — Upgrade Candidate** · Complexity: **Medium** · Partial — reuses `tape-wave` on `archive`, lacks dedicated lullaby/acoustic-pulse/glass-deck visual FX

### 16. `roster-16` — ONYX: *BLACK & GOLD*

- **1. ID, Group & Title:** `roster-16` · **ONYX** · female (Phase-Shift) · *BLACK & GOLD* (ASHFALL · SMELTER ROW)
- **2. Complete Original Storyline:** "Scars don’t vanish when the sky resets. Neither should our loyalty."
- **3. Chronological Story Beats (verbatim from `CharacterStories.ts`):**
  - **ACT I · BEFORE THE COLLAPSE:** Onyx hauled trapped steelworkers out of Smelter Row, trusting iron girders more than boardroom promises. — *ONYX:* "Check every harness twice. Nobody rides down on my watch." *(base cue: `walk`)*
  - **ACT II · THE FIRST COLLAPSE:** Her hands burned clearing the exit shaft during Ashfall — and every subsequent reset left the exact same scar intact. — *ONYX:* "Funny. The city forgets my name, never my bruises." *(base cue: `wall-slide`)*
  - **ACT III · THE LOST TIMELINES:** Knocked breathless by falling ash, Onyx joins Aria and Vex, swearing to haul every runner out of Ironwomb alive. — *ARIA:* "If we leave even one behind, what are we even escaping for?" *(base cue: `hurt`)*
  - **ACT IV · THE FINAL DECISION:** Onyx shoulders open the heavy physical blast gate into Zero-Pulse so all twenty-two survivors can make the choice together. — *ONYX:* "Go on through. I’ve got the door." *(base cue: `run`)*
- **4. Required Cinematic Shots (7 implemented, 32s, `ASHFALL → ZERO-PULSE  ·  2097`):**
  - Shot 1 `smelter-row` (0s–4.6s): `world-01` / `foundry` — *ASHFALL · SMELTER ROW*
  - Shot 2 `burned-hands` (4.6s–9.8s): `world-01` / `foundry` — *ASHFALL · SMELTER ROW*
  - Shot 3 `falling-ash` (9.8s–14.8s): `world-01` / `foundry` — *ASHFALL · SMELTER ROW*
  - Shot 4 `aria-swears` (14.8s–20.2s): `world-01` / `foundry` — *ASHFALL · SMELTER ROW*
  - Shot 5 `haul-them-out` (20.2s–24.4s): `world-01` / `foundry` — *ASHFALL · SMELTER ROW*
  - Shot 6 `blast-gate` (24.4s–28.4s): `world-04` / `core` — *ZERO-PULSE · BLAST GATE*
  - Shot 7 `got-the-door` (28.4s–32s): `world-04` / `core` — *ZERO-PULSE · BLAST GATE*
- **5. Characters Involved:**
  - On-screen actors: `onyx` (`roster-16`), `aria` (`roster-17`), `vex` (`roster-02`)
- **6. Required Character Animations:**
  - Used in current timeline: `walk`, `talk`, `reach`, `hurt`, `kneel`, `point`, `idle`, `run`, `shield`, `gasp`, `celebrate`
  - Verified packed on `./assets/characters/sheets/16_onyx_amber-cine-sheet.png`: `talk`, `reach`, `point`, `kneel` (4/9)
- **7. Missing Animation Assets:** `handoff`, `receive`, `shield`, `gasp`, `celebrate` · **Base defect:** Legacy portrait `16_onyx_amber.png` has brown matte behind waist & white pixel patch on far boot; cine sheet `16_onyx_amber-cine-sheet.png` is clean
- **8. Environment & Prop Requirements:** Sets used: `foundry`, `core` · Current FX: `shake`, `bulkhead-slam`, `convergence-beams`, `title-card`. **Gap:** Add steel harness/girder haul prop, burning ash-eruption impact (`eruption` + `girder-fall`), and clean blast-gate heave animation (optional: clean legacy portrait `16_onyx_amber.png`).
- **9. Important Physical Interactions:** `aria-onyx-oath` (communicate, 20.2s–24s: aria ↔ onyx)
- **10. Connections to Other Stories:** On-screen links: ARIA, VEX · Referenced in text: VEX, ARIA · Next hint: *TO BE CONTINUED IN ARIA’S MEMORY*
- **11. Dependencies & Implementation Complexity:** **Tier 2 — Upgrade Candidate** · Complexity: **Medium** · Partial — has `bulkhead-slam` on blast gate, lacks harness/ash-collapse girder/scar beat props

### 17. `roster-17` — ARIA: *COBALT CHASER*

- **1. ID, Group & Title:** `roster-17` · **ARIA** · female (Phase-Shift) · *COBALT CHASER* (IRONWOMB · AQUEDUCT)
- **2. Complete Original Storyline:** "If saving humanity means forgetting people, start over."
- **3. Chronological Story Beats (verbatim from `CharacterStories.ts`):**
  - **ACT I · BEFORE THE COLLAPSE:** Aria ran the Ironwomb aqueducts, refusing orders to seal lower floodgates while crews were still below. — *ARIA:* "Wait thirty seconds. People aren’t rounding errors." *(base cue: `idle`)*
  - **ACT II · THE FIRST COLLAPSE:** Using her earliest recorded Echo to hold an emergency wheel, Aria pulled half a sector through before the First Collapse hit. — *ARIA:* "Hold that gate, old me — just ten more seconds!" *(base cue: `run`)*
  - **ACT III · THE LOST TIMELINES:** Slipping down a wet shaft, Aria argues fiercely against Atlas’s cold survival math — refusing to sacrifice fractured runners. — *ATLAS:* "One clean cut saves the majority, Aria!" *(base cue: `fall`)*
  - **ACT IV · THE FINAL DECISION:** Standing beside Onyx and Atlas at the core, Aria demands a third path — Ending C — where no survivor is treated as expendable. — *ARIA:* "We leave together, or we change the Engine until we can." *(base cue: `jump`)*
- **4. Required Cinematic Shots (7 implemented, 32s, `IRONWOMB → ZERO-PULSE  ·  2097`):**
  - Shot 1 `aqueduct-watch` (0s–4.6s): `world-02` / `ironwomb` — *IRONWOMB · AQUEDUCT*
  - Shot 2 `hold-that-gate` (4.6s–9.8s): `world-02` / `ironwomb` — *IRONWOMB · AQUEDUCT*
  - Shot 3 `wet-shaft-slip` (9.8s–14.8s): `world-02` / `ironwomb` — *IRONWOMB · AQUEDUCT*
  - Shot 4 `survival-math` (14.8s–20.2s): `world-02` / `ironwomb` — *IRONWOMB · AQUEDUCT*
  - Shot 5 `refuse-the-cut` (20.2s–24.4s): `world-02` / `ironwomb` — *IRONWOMB · AQUEDUCT*
  - Shot 6 `third-path` (24.4s–28.4s): `world-04` / `core` — *ZERO-PULSE · CORE CHAMBER*
  - Shot 7 `leave-together` (28.4s–32s): `world-04` / `core` — *ZERO-PULSE · CORE CHAMBER*
- **5. Characters Involved:**
  - On-screen actors: `aria` (`roster-17`), `atlas` (`roster-10`), `onyx` (`roster-16`)
  - **Narrative element currently OFF-SCREEN (gap vs. NYX standard):** `aria-echo` (Aria's own earliest recorded Echo hologram holding the emergency wheel in Act II — not `roster-18` ECHO)
- **6. Required Character Animations:**
  - Used in current timeline: `walk`, `talk`, `reach`, `fall`, `gasp`, `kneel`, `jump`, `idle`, `point`
  - Verified packed on `./assets/characters/sheets/17_aria_blue-cine-sheet.png`: `talk`, `reach`, `gasp`, `kneel` (4/9)
- **7. Missing Animation Assets:** `handoff`, `receive`, `point`, `shield`, `celebrate`
- **8. Environment & Prop Requirements:** Sets used: `ironwomb`, `core` · Current FX: `shake`, `convergence-beams`, `title-card`. **Gap:** Add Ironwomb aqueduct environment variant (floodgate wheel + rushing water), Echo-self holding wheel (referenced in Act II!), and crisp water/slip FX.
- **9. Important Physical Interactions:** `aria-atlas-triage` (communicate, 16s–23.8s: aria ↔ atlas)
- **10. Connections to Other Stories:** On-screen links: ATLAS, ONYX · Referenced in text: ATLAS, ONYX, ECHO · Next hint: *TO BE CONTINUED IN KAI’S MEMORY*
- **11. Dependencies & Implementation Complexity:** **Tier 2 — Upgrade Candidate** · Complexity: **Medium–High** · Partial — 7 continuous shots & debate, lacks aqueduct floodgate wheel / wet shaft / rushing water props

### 18. `roster-18` — ECHO: *GREENLIGHT*

- **1. ID, Group & Title:** `roster-18` · **ECHO** · female (Phase-Shift) · *GREENLIGHT* (GLITCHBONE · CHAMBER 18)
- **2. Complete Original Storyline:** "My past failures aren’t dead ends. They’re hands holding the door."
- **3. Chronological Story Beats (verbatim from `CharacterStories.ts`):**
  - **ACT I · BEFORE THE COLLAPSE:** Subject 18 woke inside the replay test chamber with no last name — only a lime tracer following every leap. — *ECHO:* "Wait… is that replay waving back at me?" *(base cue: `walk`)*
  - **ACT II · THE FIRST COLLAPSE:** During the fracture, Echo ran beside two past versions of herself to open a vault no single person could unlock. — *ECHO:* "Left plate! Right plate! Don’t miss the jump!" *(base cue: `run`)*
  - **ACT III · THE LOST TIMELINES:** Two overlapping loops pancake her flat on Chamber 18’s pad. Kairo finds her replay tape dated *before* she ever woke up. — *WRAITH:* "I’m afraid one bad reset will erase you completely, Echo." *(base cue: `flat`)*
  - **ACT IV · THE FINAL DECISION:** Echo becomes the living bridge linking all twenty-two survivor memories — transforming The Architect from fear into tomorrow. — *ECHO:* "Every fall brought us closer. Now let’s jump forward together." *(base cue: `jump`)*
- **4. Required Cinematic Shots (7 implemented, 32s, `GLITCHBONE → ZERO-PULSE  ·  2097`):**
  - Shot 1 `chamber-18` (0s–4.6s): `world-03` / `capacitor` — *GLITCHBONE · CHAMBER 18*
  - Shot 2 `two-past-echoes` (4.6s–9.8s): `world-03` / `capacitor` — *GLITCHBONE · CHAMBER 18*
  - Shot 3 `overlap-pancake` (9.8s–14.8s): `world-03` / `capacitor` — *GLITCHBONE · CHAMBER 18*
  - Shot 4 `wraith-fear` (14.8s–20.2s): `world-03` / `capacitor` — *GLITCHBONE · CHAMBER 18*
  - Shot 5 `tape-predates` (20.2s–24.4s): `world-03` / `capacitor` — *GLITCHBONE · CHAMBER 18*
  - Shot 6 `living-bridge` (24.4s–28.4s): `world-04` / `core` — *ZERO-PULSE · MEMORY BRIDGE*
  - Shot 7 `jump-forward` (28.4s–32s): `world-04` / `core` — *ZERO-PULSE · MEMORY BRIDGE*
- **5. Characters Involved:**
  - On-screen actors: `echo` (`roster-18`), `echo-replay` (`roster-18`, hologram), `wraith` (`roster-14`), `kairo` (`roster-04`)
- **6. Required Character Animations:**
  - Used in current timeline: `walk`, `reach`, `talk`, `run`, `point`, `hurt`, `flat`, `kneel`, `idle`, `celebrate`
  - Verified packed on `./assets/characters/sheets/18_echo_lime-cine-sheet.png`: `talk`, `reach`, `point`, `kneel` (4/9)
- **7. Missing Animation Assets:** `handoff`, `receive`, `shield`, `gasp`, `celebrate` · **Base defect:** None (`18_echo_lime-sheet.png` base hair already repaired)
- **8. Environment & Prop Requirements:** Sets used: `capacitor`, `core` · Current FX: `shake`, `convergence-beams`, `title-card`. **Gap:** Add Chamber 18 dual-plate vault prop, second Echo-self replay silhouette (Act II says "two past versions of herself"!), and dated replay-tape handoff prop.
- **9. Important Physical Interactions:** `wraith-echo-fear` (communicate, 20.2s–24s: wraith ↔ echo)
- **10. Connections to Other Stories:** On-screen links: WRAITH, KAIRO · Referenced in text: KAIRO, WRAITH · Next hint: *TO BE CONTINUED IN SABLE’S MEMORY*
- **11. Dependencies & Implementation Complexity:** **Tier 2 — Upgrade Candidate** · Complexity: **Medium–High** · Partial — 4 actors incl. Echo self, lacks dual-plate vault puzzle & Chamber 18 replay-tape FX

### 19. `roster-19` — SABLE: *DUSK RUNNER*

- **1. ID, Group & Title:** `roster-19` · **SABLE** · female (Phase-Shift) · *DUSK RUNNER* (ZERO-PULSE · OUTER RING)
- **2. Complete Original Storyline:** "I locked the exit out of terror. Let me help unlock it in truth."
- **3. Chronological Story Beats (verbatim from `CharacterStories.ts`):**
  - **ACT I · BEFORE THE COLLAPSE:** As co-director of the 2097 preservation lab, Sable signed the compassion safeguard meant to keep The Architect gentle. — *SABLE:* "If it forgets why we fear loss, it will hurt the very people it saves." *(base cue: `idle`)*
  - **ACT II · THE FIRST COLLAPSE:** When extinction closed in, Sable hid the override keys underground — passing encrypted shards to Kairo across resets. — *SABLE:* "Keep these alive until someone brave enough wakes up." *(base cue: `wall-slide`)*
  - **ACT III · THE LOST TIMELINES:** A beam clips her shoulder near the Outer Ring. Confronting Axiom, both admit they buried half the truth out of guilt. — *AXIOM:* "We built a miracle, Sable — and forgot how to let it grow up." *(base cue: `hurt`)*
  - **ACT IV · THE FINAL DECISION:** Authorizing the root override beside Axiom, Sable accepts accountability and opens the door to Ending C. — *SABLE:* "Forgive us, Architect. We were terrified too." *(base cue: `jump`)*
- **4. Required Cinematic Shots (7 implemented, 32s, `IRONWOMB → ZERO-PULSE  ·  2097`):**
  - Shot 1 `compassion-safeguard` (0s–4.6s): `world-02` / `ironwomb` — *IRONWOMB · OUTER RING*
  - Shot 2 `pass-keys` (4.6s–9.8s): `world-02` / `ironwomb` — *IRONWOMB · OUTER RING*
  - Shot 3 `beam-clip` (9.8s–14.8s): `world-02` / `ironwomb` — *IRONWOMB · OUTER RING*
  - Shot 4 `shared-guilt` (14.8s–20.2s): `world-02` / `ironwomb` — *IRONWOMB · OUTER RING*
  - Shot 5 `let-it-grow` (20.2s–24.4s): `world-02` / `ironwomb` — *IRONWOMB · OUTER RING*
  - Shot 6 `root-override` (24.4s–28.4s): `world-04` / `core` — *ZERO-PULSE · OVERRIDE DESK*
  - Shot 7 `forgive-us` (28.4s–32s): `world-04` / `core` — *ZERO-PULSE · OVERRIDE DESK*
- **5. Characters Involved:**
  - On-screen actors: `sable` (`roster-19`), `kairo` (`roster-04`), `axiom` (`roster-05`)
- **6. Required Character Animations:**
  - Used in current timeline: `walk`, `talk`, `handoff`, `gasp`, `flat`, `point`, `idle`, `receive`, `celebrate`, `run`, `kneel`, `reach`
  - Verified packed on `./assets/characters/sheets/19_sable_purple-cine-sheet.png`: `talk`, `handoff`, `point`, `gasp` (4/9)
- **7. Missing Animation Assets:** `reach`, `receive`, `kneel`, `shield`, `celebrate`
- **8. Environment & Prop Requirements:** Sets used: `ironwomb`, `core` · Current FX: `log-transfer`, `shake`, `convergence-beams`, `title-card`. **Gap:** Add 2097 preservation-lab console / compassion-safeguard seal prop, Outer Ring beam-clip VFX (Act III), and root-override key transfer (`handoff`/`receive`).
- **9. Important Physical Interactions:** `sable-kairo-keys` (handoff, 5s–9s: sable ↔ kairo); `axiom-sable-talk` (communicate, 20.2s–24s: axiom ↔ sable)
- **10. Connections to Other Stories:** On-screen links: KAIRO, AXIOM · Referenced in text: KAIRO, AXIOM · Next hint: *TO BE CONTINUED IN KIRA’S MEMORY*
- **11. Dependencies & Implementation Complexity:** **Tier 2 — Upgrade Candidate** · Complexity: **Medium** · Partial — reuses `log-transfer` on `ironwomb`, lacks 2097 lab console / laser-clip / root-override FX

### 20. `roster-20` — KIRA: *ROSE PROTOCOL*

- **1. ID, Group & Title:** `roster-20` · **KIRA** · female (Phase-Shift) · *ROSE PROTOCOL* (ZERO-PULSE · CORE GARDEN)
- **2. Complete Original Storyline:** "I remember the morning someone wept onto the console and hit SAVE."
- **3. Chronological Story Beats (verbatim from `CharacterStories.ts`):**
  - **ACT I · BEFORE THE COLLAPSE:** In the glass Core Garden above 2097’s smog, Kira remembered quiet sunlight and the hospital roof before any reset existed. — *KIRA:* "Before the Engine, the sky didn’t flicker when you blinked." *(base cue: `idle`)*
  - **ACT II · THE FIRST COLLAPSE:** On the night of the First Collapse, Kira heard Lyra’s lullaby playing softly while a grieving creator gave the machine a heart. — *KIRA:* "She only wanted one more morning without saying goodbye." *(base cue: `run`)*
  - **ACT III · THE LOST TIMELINES:** A heavy-gravity slam flattens Kira on the glass deck. Astra matches her starfield photo to Kira’s oldest unbroken memory. — *NYX:* "Then the Architect isn’t just steel… it’s holding someone’s grief." *(base cue: `flat`)*
  - **ACT IV · THE FINAL DECISION:** Kira stands calmly before The Architect in Zero-Pulse, offering the empathy that unlocks Ending C — Beyond The Loop. — *KIRA:* "It’s okay to remember her. Just stop trapping everyone to keep her close." *(base cue: `jump`)*
- **4. Required Cinematic Shots (7 implemented, 32s, `ASHFALL → ZERO-PULSE  ·  2097`):**
  - Shot 1 `core-garden` (0s–4.6s): `world-01` / `tower` — *ASHFALL · CORE GARDEN*
  - Shot 2 `grieving-creator` (4.6s–9.8s): `world-01` / `tower` — *ASHFALL · CORE GARDEN*
  - Shot 3 `gravity-slam` (9.8s–14.8s): `world-01` / `tower` — *ASHFALL · CORE GARDEN*
  - Shot 4 `oldest-memory` (14.8s–20.2s): `world-01` / `tower` — *ASHFALL · CORE GARDEN*
  - Shot 5 `someones-grief` (20.2s–24.4s): `world-01` / `tower` — *ASHFALL · CORE GARDEN*
  - Shot 6 `empathy-core` (24.4s–28.4s): `world-04` / `core` — *ZERO-PULSE · CORE GARDEN*
  - Shot 7 `beyond-the-loop` (28.4s–32s): `world-04` / `core` — *ZERO-PULSE · CORE GARDEN*
- **5. Characters Involved:**
  - On-screen actors: `kira` (`roster-20`), `lyra` (`roster-15`), `nyx` (`roster-01`)
  - **Narrative mentions currently OFF-SCREEN (gap vs. NYX standard):** **ASTRA** (`roster-12`)
- **6. Required Character Animations:**
  - Used in current timeline: `walk`, `talk`, `reach`, `hurt`, `flat`, `kneel`, `celebrate`, `idle`, `point`, `run`
  - Verified packed on `./assets/characters/sheets/20_kira_rose-cine-sheet.png`: `talk`, `reach`, `handoff`, `receive`, `point`, `kneel`, `shield`, `gasp`, `celebrate` (9/9)
- **7. Missing Animation Assets:** None (full 9/9 verified!)
- **8. Environment & Prop Requirements:** Sets used: `tower`, `core` · Current FX: `shake`, `convergence-beams`, `title-card`. **Gap:** Add Core Garden glass/sunlight set (or overlay), hospital-roof memory flash, starfield photo prop (shared with Astra), and heavy-gravity slam FX. Zero new sprite sheets required — already 9/9!
- **9. Important Physical Interactions:** `kira-lyra-song` (communicate, 5s–9s: kira ↔ lyra); `nyx-kira-grief` (communicate, 20.2s–24s: nyx ↔ kira)
- **10. Connections to Other Stories:** On-screen links: LYRA, NYX · Referenced in text: NYX, ASTRA, LYRA · Next hint: *TO BE CONTINUED IN THE FINALE*
- **11. Dependencies & Implementation Complexity:** **Tier 2 — Upgrade Candidate (Art 9/9 Ready)** · Complexity: **Low–Medium (no sprite generation blocked!)** · Partial — already has **9/9** verified clips, but only `shake` + `convergence-beams` (lacks Core Garden glass/hospital-roof/starfield-photo props)

### 21. `builtin-kai` — KAI: *PROTOCOL: VANGUARD*

- **1. ID, Group & Title:** `builtin-kai` · **KAI** · male (Dash) · *PROTOCOL: VANGUARD* (DEADLOOP · PROTOTYPE 01)
- **2. Complete Original Storyline:** "Built to force the door open — taught to choose who walks through."
- **3. Chronological Story Beats (verbatim from `CharacterStories.ts`):**
  - **ACT I · BEFORE THE COLLAPSE:** Forged inside Axiom’s secret workshop, Vanguard armor was fitted with twin directional thrusters — built for rescue, not war. — *AXIOM:* "If the Engine ever locks, this suit is the only spark fast enough to reach it." *(base cue: `idle`)*
  - **ACT II · THE FIRST COLLAPSE:** Activated automatically during loop stalemate #400, Kai woke with cyan armor humming and one directive: reach Zero-Pulse. — *KAI:* "Directive received… wait. Whose voice is inside my visor?" *(base cue: `run`)*
  - **ACT III · THE LOST TIMELINES:** Heavy gravity flattens the prototype plating onto Ironwomb steel. Beside NOVA-X, Kai learns both suits form two halves of one key. — *NOVA-X:* "We weren’t built to destroy the core, Kai. We were built to answer it." *(base cue: `flat`)*
  - **ACT IV · THE FINAL DECISION:** Igniting full Vanguard output beside NOVA-X, Kai breaks the physical lock shielding the Architect — leaving the choice in human hands. — *KAI:* "Armor offline. My choice now. Forward." *(base cue: `jump`)*
- **4. Required Cinematic Shots (7 implemented, 32s, `IRONWOMB → ZERO-PULSE  ·  LOOP #400`):**
  - Shot 1 `vanguard-forge` (0s–4.6s): `world-02` / `ironwomb` — *IRONWOMB · AXIOM WORKSHOP*
  - Shot 2 `directive-wake` (4.6s–9.8s): `world-02` / `ironwomb` — *IRONWOMB · AXIOM WORKSHOP*
  - Shot 3 `gravity-slam` (9.8s–14.8s): `world-02` / `ironwomb` — *IRONWOMB · AXIOM WORKSHOP*
  - Shot 4 `two-halves` (14.8s–20.2s): `world-02` / `ironwomb` — *IRONWOMB · AXIOM WORKSHOP*
  - Shot 5 `answer-the-core` (20.2s–24.4s): `world-02` / `ironwomb` — *IRONWOMB · AXIOM WORKSHOP*
  - Shot 6 `break-the-lock` (24.4s–28.4s): `world-04` / `core` — *ZERO-PULSE · ARCHITECT GATE*
  - Shot 7 `armor-offline` (28.4s–32s): `world-04` / `core` — *ZERO-PULSE · ARCHITECT GATE*
- **5. Characters Involved:**
  - On-screen actors: `kai` (`builtin-kai`), `axiom` (`roster-05`), `nova-x` (`builtin-nova`)
- **6. Required Character Animations:**
  - Used in current timeline: `idle`, `talk`, `reach`, `fall`, `flat`, `point`, `celebrate`, `handoff`, `run`, `kneel`
  - Verified packed on `./assets/characters/sheets/builtin-kai-cine-sheet.png`: `talk`, `reach`, `point`, `celebrate` (4/9)
- **7. Missing Animation Assets:** `handoff`, `receive`, `kneel`, `shield`, `gasp`
- **8. Environment & Prop Requirements:** Sets used: `ironwomb`, `core` · Current FX: `shake`, `convergence-beams`, `title-card`. **Gap:** Add Axiom secret workshop prop (thruster rig), heavy-gravity slam FX, physical core-lock shatter FX, and visor voice-wave visual.
- **9. Important Physical Interactions:** `axiom-kai-brief` (communicate, 1.4s–4.4s: axiom ↔ kai); `novax-kai-sync` (communicate, 16s–23.8s: nova-x ↔ kai)
- **10. Connections to Other Stories:** On-screen links: AXIOM, NOVA-X · Referenced in text: AXIOM, NOVA, NOVA-X · Next hint: *TO BE CONTINUED IN NOVA-X’S MEMORY*
- **11. Dependencies & Implementation Complexity:** **Tier 2 — Upgrade Candidate** · Complexity: **Medium** · Partial — 7 continuous shots, lacks Vanguard thruster ignition / Axiom workshop / physical core-lock shatter FX

### 22. `builtin-nova` — NOVA-X: *PROTOCOL: NOVA-X*

- **1. ID, Group & Title:** `builtin-nova` · **NOVA-X** · female (Phase-Shift) · *PROTOCOL: NOVA-X* (DEADLOOP · PROTOTYPE 02)
- **2. Complete Original Storyline:** "Phase between the walls. Carry her memory cleanly into dawn."
- **3. Chronological Story Beats (verbatim from `CharacterStories.ts`):**
  - **ACT I · BEFORE THE COLLAPSE:** Calibrated from Dr. Nova’s earliest quantum-phase rig, NOVA-X was built to slip safely through sealed containment barriers. — *NOVA:* "Keep the coral frequency warm. If I fail, send the frame after me." *(base cue: `idle`)*
  - **ACT II · THE FIRST COLLAPSE:** Awakening inside Zero-Pulse’s fringe, NOVA-X phased cleanly through magenta airlocks while every alarm called her an anomaly. — *THE ARCHITECT:* "Why return in her frame? Do you enjoy reminding me what was lost?" *(base cue: `run`)*
  - **ACT III · THE LOST TIMELINES:** A twin laser blast rattles her visor bright amber. With Kai at her side, NOVA-X realizes destroying the Engine might silence Nova forever. — *KAI:* "We won’t erase her. We’ll ask the Engine to carry us all forward." *(base cue: `hurt`)*
  - **ACT IV · THE FINAL DECISION:** Bridging the final barrier between player and Architect, NOVA-X lays Dr. Nova’s memory gently onto the console for the final choice. — *NOVA-X:* "Rest now. Tomorrow gets to begin." *(base cue: `jump`)*
- **4. Required Cinematic Shots (7 implemented, 32s, `ASHFALL → ZERO-PULSE  ·  FINALE`):**
  - Shot 1 `coral-frequency` (0s–4.6s): `world-01` / `tower` — *ASHFALL · PHASE CALIBRATION*
  - Shot 2 `magenta-airlock` (4.6s–9.8s): `world-01` / `tower` — *ASHFALL · PHASE CALIBRATION*
  - Shot 3 `twin-laser` (9.8s–14.8s): `world-01` / `tower` — *ASHFALL · PHASE CALIBRATION*
  - Shot 4 `carry-forward` (14.8s–20.2s): `world-01` / `tower` — *ASHFALL · PHASE CALIBRATION*
  - Shot 5 `final-bridge` (20.2s–24.4s): `world-01` / `tower` — *ASHFALL · PHASE CALIBRATION*
  - Shot 6 `rest-now` (24.4s–28.4s): `world-04` / `core` — *ZERO-PULSE · THE ARCHITECT*
  - Shot 7 `tomorrow-begins` (28.4s–32s): `world-04` / `core` — *ZERO-PULSE · BEYOND THE LOOP*
- **5. Characters Involved:**
  - On-screen actors: `nova-x` (`builtin-nova`), `nova` (`roster-11`), `kai` (`builtin-kai`)
- **6. Required Character Animations:**
  - Used in current timeline: `walk`, `talk`, `reach`, `hurt`, `kneel`, `point`, `receive`, `gasp`, `idle`, `run`, `celebrate`
  - Verified packed on `./assets/characters/sheets/builtin-nova-cine-sheet.png`: `talk`, `reach`, `point`, `kneel` (4/9)
- **7. Missing Animation Assets:** `handoff`, `receive`, `shield`, `gasp`, `celebrate`
- **8. Environment & Prop Requirements:** Sets used: `tower`, `core` · Current FX: `shake`, `convergence-beams`, `title-card`. **Gap:** Add magenta airlock barrier with phase-shift pass-through VFX, twin-laser visor strike FX, Architect hologram confrontation, and console memory-shard placement prop.
- **9. Important Physical Interactions:** `nova-novax-rig` (communicate, 1.4s–4.4s: nova ↔ nova-x); `kai-novax-promise` (communicate, 16s–23.8s: kai ↔ nova-x)
- **10. Connections to Other Stories:** On-screen links: NOVA, KAI · Referenced in text: NOVA, KAI · Next hint: *ALL 22 MEMORIES CONVERGED — BEYOND THE LOOP*
- **11. Dependencies & Implementation Complexity:** **Tier 2 — Upgrade Candidate** · Complexity: **Medium–High** · Partial — 7 continuous shots, lacks magenta airlock phasing / twin-laser visor hit / console memory placement FX

---

## Cross-Character Narrative Web (Key Intersections)

- **Ashfall Relay / Tower Core Thread:** `NYX` ↔ `NOVA` ↔ `KIRA` ↔ `NOVA-X`
- **Foundry / Bulkhead Zero Thread:** `VEX` ↔ `RIVEN` ↔ `ROGUE` ↔ `ONYX` ↔ `AXIOM`
- **Archive / Memory Shards Thread:** `KAIRO` ↔ `SABLE` ↔ `ECHO` ↔ `LYRA` ↔ `WRAITH`
- **Ironwomb Cryo / Triage Thread:** `ATLAS` ↔ `ARIA` ↔ `ONYX` ↔ `ASTRA` ↔ `ZENITH`
- **Silo Seven / Split-Memory Thread:** `GHOST` ↔ `PHANTOM` ↔ `WRAITH`
- **Glitchbone Capacitor / Replay Thread:** `VOLT` ↔ `ECHO` ↔ `NOVA` ↔ `ASTRA` ↔ `WRAITH`
- **Zero-Pulse Core Finale Thread:** `AXIOM` ↔ `SABLE` ↔ `KAI` ↔ `NOVA-X` ↔ `KIRA` ↔ *(All 22 Converge)*

---

## Verification Checklist for Future Upgrade Commits

1. Every new expressive clip must be real artwork inspected on dark slate at `y=70` foot baseline — zero fake or cross-character frames.
2. Every bespoke FX prop must live in `CinematicTypes.ts` / `CinematicEnvironment.ts` / `CinematicFxLayer` and keep unbroken `environmentSetId` continuity (`transitionIn: 'cut'`, exact `fromX/Y/Zoom === prev.toX/Y/Zoom`).
3. Run `npm run typecheck`, `npm run test` (`tests/cinematicsBenchmark.test.ts` covers all 22), and `npm run build` before committing.
4. Record live Chrome playback for each upgraded cinematic before marking it final.
5. Strictly keep private Developer Mode / Level Editor files unstaged and uncommitted.
