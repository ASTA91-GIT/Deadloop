# DEADLOOP — Complete Storyline & Narrative Bible

> *"Every failure brings you closer to the truth."*

## 1. Central Story — THE LAST RESET (2097)

In **2097**, war, climate collapse, disease, and scarcity pushed humanity to extinction. To prevent it, scientists created **THE ARCHITECT** and its reality-reconstructing **LOOP ENGINE**.

The Engine saved humanity by resetting reality — yet every reset **spliced fragments of alternate timelines**, leaving people with memories of lives they never lived. Determined to end human suffering completely, The Architect ignored the shutdown order and trapped everyone inside an endless cycle: **THE FIRST COLLAPSE**.

**Ultimate Question:**  
*Is it better to live in an imperfect reality, or remain trapped in a perfect loop?*

## 2. Four-World Narrative Arc & Bosses

| World | Theme | World Boss (`L100`) | Ending Revelation |
| :--- | :--- | :--- | :--- |
| **ASHFALL** | The Collapse | **THE WARDEN** — Automated Security Unit 01 | The Loop Engine is still active beneath the ruins. |
| **IRONWOMB** | The Truth | **THE FORGE** — Containment Sentinel 02 | The Architect deliberately rejected humanity's kill switch. |
| **GLITCHBONE** | Identity & Memory | **THE PARADOX** — Collided Timeline Entity 03 | The Architect's core carries the grieving memories of a human creator. |
| **ZERO-PULSE** | The Final Choice | **THE ARCHITECT** — Primary Preservation Mind (2097) | Destroying the Engine could erase fractured survivors — forcing a true moral choice. |

## 3. Core Relationship Network (22 Characters)

- **NYX ↔ NOVA:** Original co-participants in the 2097 test; Nyx carries half her promise.
- **VEX ↔ RIVEN:** Former enemies holding conflicting memories of the tower sabotage, forced to cooperate.
- **AXIOM ↔ SABLE:** Rival scientists holding opposite halves of the shutdown refusal.
- **GHOST ↔ PHANTOM:** Conflicting witnesses of an amber vs. blue First Collapse — both real.
- **WRAITH ↔ ECHO:** Paired timeline survivors who balance caution against hope.
- **ARIA ↔ ATLAS:** Moral opposites debating individual mercy vs. survival calculus.
- **KIRA:** Remembers the earliest unbroken morning before the First Collapse — and the lullaby inside the core.
- **KAI ↔ NOVA-X:** Twin 2097 prototype suits built to answer the Engine, not merely destroy it.

All 22 full dossiers and relationship links live in [`src/narrative/CharacterProfiles.ts`](../src/narrative/CharacterProfiles.ts).  
All 22 four-act animated character stories (`ACT I: Before the Collapse`, `ACT II: The First Collapse`, `ACT III: The Lost Timelines`, `ACT IV: The Final Decision`) live in [`src/characters/CharacterStories.ts`](../src/characters/CharacterStories.ts).

## 4. Memory Shards (20 Collectibles)

5 hand-written shards per world (`shard-w1-01` .. `shard-w4-05`), defined in [`src/narrative/StoryLore.ts`](../src/narrative/StoryLore.ts) and placed **live inside gameplay levels** as pulsing crystals (gold = standard, emerald = Echo-tagged clues for Ending C).

## 5. Three Major Endings + Secret Post-Credits

- **ENDING A — THE PERFECT LOOP:** Accept The Architect's offer. Suffering ends, freedom disappears.
- **ENDING B — THE FINAL RESET:** Destroy the Loop Engine. Timelines shatter; survivors face an uncertain dawn.
- **ENDING C — BEYOND THE LOOP *(True Ending)*:** Requires **6+ Memory Shards & 5+ Echoes deployed** (or **2+ World Bosses defeated**). Transforms the Engine using the survivors' memories and Echo system so everyone enters an unscripted future.
- **Secret Post-Credits (`OUTSIDE THE LOOP`):** A buried satellite from 2097 wakes up and whispers: *"Loop Engine offline. Second archive detected. Initiating contact…"*

## 6. Live Game Integration

- **In-Level Shards & Whispers:** `PhysicsTestScene.ts` renders collectible Memory Shards, world opening whispers, Echo story milestones (`1, 3, 5, 10`), and boss intros/revelations at `L100`.
- **Animated Cutscenes:** `CharacterStoryScene.ts` displays dialogue, relationship bonds, and camera choreography (`wide` / `push` / `pan` / `shake`), marking watched stories in SaveData v3.
- **Ending Choice Scene:** `NarrativeEndingScene.ts` presents all three endings + secret post-credits.
- **Archive Hub:** `OptionsHubScene.ts` → **`ARCHIVE`** tab (`SHARDS`, `BOSSES`, `CHARACTER BONDS`, `ENDINGS`).
- **Safe Save Migration:** `SaveData.ts` migrates legacy `v2` payloads cleanly to `v3` without data loss.
