<div align="center">
  <img src="./public/assets/ui/deadloop-logo.png" alt="DEADLOOP — The Last Reset" width="76%" />

  <h3><em>Every failure brings you closer to the truth.</em></h3>

  <p>
    <a href="https://deadloopv1.vercel.app/"><img src="https://img.shields.io/badge/PLAY_LIVE-deadloopv1.vercel.app-f56b2b?style=for-the-badge&logo=vercel&logoColor=white&labelColor=14111f" alt="Play Live" /></a>
    <img src="https://img.shields.io/badge/Phaser-3.90-3a86ff?style=for-the-badge&labelColor=14111f" alt="Phaser 3.90" />
    <img src="https://img.shields.io/badge/Worlds-4%20%C2%B7%20400%20Unique%20Levels-f58835?style=for-the-badge&labelColor=14111f" alt="4 Worlds 400 Unique Levels" />
    <img src="https://img.shields.io/badge/Obstacles-73%20Animated%20Sprites-00ff99?style=for-the-badge&labelColor=14111f" alt="73 Animated Obstacles" />
    <img src="https://img.shields.io/badge/Tests-144%2F144%20Passing-38d9a9?style=for-the-badge&labelColor=14111f" alt="144/144 Tests Passing" />
  </p>

  <img src="./docs/assets/deadloop-loop.svg" alt="DEADLOOP Movement Preview" width="100%" />
</div>

<br />

## Overview

**DEADLOOP: The Last Reset** is a hardcore 2D precision platformer built with **Phaser 3**, **TypeScript**, and **Vite**. Chain crisp 60 Hz platforming with **Dash**, **Phase-Shift**, and deterministic **Echo replay** across **4 handcrafted worlds**, **400 unique levels**, **22 playable characters**, **5 original soundtrack themes**, and a full **CrazyGames SDK v3** + **Firebase** integration.

- **Live Game:** https://deadloopv1.vercel.app/
- **Player Feedback Portal:** https://deadloopv1.vercel.app/feedback
- **Credits:** https://deadloopv1.vercel.app/credits

---

## Four Worlds · 400 Unique Levels

Every world has its own full-bleed biome artwork, tailored **colour grading palette** (`WorldPalette.ts`), original soundtrack, **100 unique levels** with aligned & grounded animated hazards, a dedicated boss arena, and automated clearance/checkpoint/reachability verification.

| World | Theme | Difficulty | Boss | Soundtrack | Signature Obstacles |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **01 · ASHFALL** | Volcanic Industrial Ruins | `BRUTAL` | **THE WARDEN** | `ashfall_theme.mp3` | Ceiling boulders, chained maces, saws, flame geysers, furnace vents, crumbling bridges |
| **02 · IRONWOMB** | Frozen Arctic Foundry | `SAVAGE` | **THE FORGE** | `ironwomb_theme.mp3` | Hydraulic pistons, cryo-geysers, valve pipes, falling icicles, drills, anchors, conveyor belts |
| **03 · GLITCHBONE** | Mutated Alien Jungle | `LETHAL` | **THE PARADOX** | `glitchbone_theme.mp3` | Chompers, toxic plumes, spore pods, vine walls, acid pools, alternating phase barriers, gravity zones |
| **04 · ZERO-PULSE** | Cosmic Void Loop Engine | `INSANE` | **THE ARCHITECT** | `zero_pulse_theme.mp3` | Orbital plasma rings, solar flares, energy columns, laser grids, disappearing decks, 3-Echo relays |

---

## Key Features

### Core Gameplay & Precision Physics
- **Deterministic 60 Hz Physics** — Custom swept-AABB controller with fixed timestep accumulation, coyote time, jump buffering, variable jump height, wall sliding/jumping, `0.18s` instant respawn, and `0.5s` high-fall flat splat.
- **Dual Abilities & Instant Swap** — Male runners use directional **Dash**; female runners use **Phase-Shift** to cross phase barriers (`C` / `Tab`).
- **Deterministic Echo Recording & Replay** — Record and replay up to 3 translucent Echoes (`E`) to hold pressure switches, open linked doors, and solve multi-Echo timing puzzles.
- **Grounded Animated Obstacles (73 Sprites)** — Dynamic ceiling brackets, riveted shackle pivot pins, aligned rotating hazards across all 4 worlds, telescoping hydraulic shafts, deck-mounted vent nozzles, floor pylons, guide rails, and safe checkpoints.
- **First-Minute Onboarding (`W1-01`)** — Contextual desktop & touch prompts with session-persistent dismissal and clear goal guidance, preserving DEADLOOP's hardcore difficulty curve.

### Visuals, UI & Characters
- **World-Specific Colour Grading** — Independent scrims, feathered edge vignettes, surface rims, hazard strips, goal beacons, and muted ambient particles tuned per biome for maximum gameplay readability.
- **High-Detail Character Select Dossier** — All **22 playable characters** (20 roster runners + 2 cyber-armor suits, each with a 24-frame spritesheet) displayed with upright high-resolution portraits (`NEAREST` filtering), bevelled blueprint roster cards, a concentric pedestal showcase, live `EQUIPPED` / `UNLOCKED` / `LOCKED` badges, 3-column specs (`ABILITY`, `CLASS`, `STATUS`), and canonical story title, origin, and quote.
- **Dual-Font Typography** — **`Aero`** display headings bundled locally paired with crisp upright **`Oxanium`** UI labels, pills, specs, and subtitles for high readability across desktop and mobile.
- **Streamlined Menu & Pause Flow** — Conditional **`▶ PLAY` / `▶ CONTINUE`** CTA, non-destructive `NEW GAME` confirmation, unmistakable raised secondary buttons and pill link chips, locked-world indicators, and Pause **`SELECT WORLD`** jumping straight to the World Select hub.
- **Graphics Presets & FPS Counter** — Live-switchable **`QUALITY`**, **`BALANCED`**, and **`PERFORMANCE`** presets (accessible in Settings and Pause menu) controlling render scale, particles, ambient motion, and glow — **never** altering gameplay physics or simulation timing — plus an optional throttled FPS / frame-time overlay.

### Audio, Performance & Story
- **Centralized `AudioManager` & 5 Original Tracks** — `lobby_theme.mp3` plus 4 biome soundtracks with seamless looping, smooth crossfades, independent Music & SFX volume persistence, death/respawn playback continuity, browser autoplay unlocking, and CrazyGames mute integration.
- **Fast Initial Loading & Lazy Assets** — Initial preload trimmed to essential menu & World 1 assets (`~2.5 MB`, down `70%` from `~8.4 MB`), with safe deduplicated lazy loading for Worlds 2–4, extra character sheets, and soundtracks.
- **THE LAST RESET Narrative** — 4-act animated stories for all **22 characters**, **20 collectible Memory Shards**, character bonds, boss archives, and **3 major endings** (+ post-credits sequence).

### Platform, Saves & Community
- **Cloud Saves & Accounts** — Instant guest play plus optional **Google Sign-In** (`Firebase Auth`) and Firestore `players/{uid}` cloud sync with serialized mutex, safe guest-to-Google migration, Account A/B isolation, and separate Runner Name identity.
- **Mobile Horizontal Experience** — Retina HiDPI canvas scaling, viewport-native multi-touch controls (`◀` `▶` d-pad, `JUMP`, `DASH`/`PHASE`, `SWAP`, `ECHO`, `↻`, `⏸`), safe-area insets, landscape fullscreen prompt, and crisp CSS-pixel HUD strip.
- **CrazyGames SDK v3 Ready** — Proper `loadingStart()` / `loadingStop()` and `gameplayStart()` / `gameplayStop()` lifecycles, portal-safe navigation for `/feedback` and `/credits`, audio mute sync, and production gating of development shortcuts.
- **Player Feedback System** — Public submission portal at `/feedback` (guest & signed-in, 7 categories, bug-report details, 1–5 star rating, validation, rate limiting) and a protected developer dashboard at `/admin/feedback` backed by Vercel serverless API routes and Firestore security rules.

---

## Controls

| Desktop Key | Mobile Touch | Action |
| :---: | :---: | :--- |
| `A` `D` / `←` `→` | `◀` `▶` D-Pad | Move (sliding thumb supported) |
| `Space` `W` `↑` | `JUMP` | Jump · Variable Height · Wall Jump |
| `Shift` `X` `J` | `DASH` / `PHASE` | Dash (Male) / Phase-Shift (Female) |
| `C` / `Tab` | `SWAP` | Switch Protagonist |
| `E` | `ECHO` | Record / Deploy Echo |
| `R` | `↻` | Instant Restart |
| `Esc` `P` | `⏸` | Pause Menu |
| `F3` *(dev build only)* | — | Physics Telemetry & Hitboxes |

---

## Project Structure

```text
api/                     Vercel serverless routes (feedback submission & admin API)
docs/                    Storyline notes & README assets
public/
  assets/audio/          5 original MP3 music tracks
  assets/characters/     22 upright portraits & 24-frame spritesheets
  assets/fonts/          Bundled Aero display font
  assets/obstacles/      73 biome-specific obstacle PNG sprites
  assets/ui/             Logo, favicon, OG image & icons
  assets/worlds/         Full-bleed artwork for all 4 biomes
src/
  audio/                 AudioManager, MusicEngine & procedural SoundFX
  characters/            RosterCatalog, CharacterAbilities & CharacterStories
  core/                  AssetLoader, GameConfig, GraphicsSettings, MenuState,
                         OnboardingState, WorldPalette, SaveManager, CloudSync
  credits/               Standalone /credits landing page
  entities/              Player & deterministic Mechanisms physics/collisions
  feedback/              /feedback portal & /admin/feedback dashboard
  levels/                4 worlds expanded & aligned to 400 unique levels
  narrative/             StoryLore, Memory Shards, Bonds & Endings
  physics/               FixedTimestep & swept-AABB player physics
  platform/              CrazyGames SDK v3 integration & portal-safe navigation
  scenes/                Boot, Preload, Menu, OptionsHub, PhysicsTest, Pause,
                         CharacterStory, NarrativeEnding, UI
  systems/               EchoManager, ObstacleSpriteCatalog, ObstacleSpritePool
  ui/                    IndustrialButton, FpsOverlay & TouchControls
tests/                   30 automated Vitest suites (144 tests)
```

---

## Tech Stack

`Phaser 3.90` · `TypeScript` · `Vite 8` · `Vitest 5` · `Firebase Auth & Firestore` · `CrazyGames SDK v3` · `Web Audio API` · `Vercel`

---

## Quick Start

```bash
npm install
npm run dev        # Start local dev server (http://localhost:5173)
npm run typecheck  # TypeScript strict check
npm run test       # 144 tests across 30 suites
npm run build      # Typecheck + production build -> dist/
npm run preview    # Preview built dist/ bundle locally
```

<details>
<summary><b>Environment Variables (Optional — Guest Play Works Without Config)</b></summary>

Copy `.env.example` to `.env` for local Firebase Auth / Firestore testing, and configure server-only variables in Vercel for the feedback API:

```env
# Client (safe public Firebase Web App config)
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=deadloop-c4f5c.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=deadloop-c4f5c
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...

# Server-only Vercel env vars (NEVER prefix with VITE_)
FIREBASE_SERVICE_ACCOUNT_JSON=...
FEEDBACK_ADMIN_UIDS=uid1,uid2
FEEDBACK_ADMIN_EMAILS=you@example.com
FEEDBACK_RATE_LIMIT_SALT=...
```

</details>

---

## Credits

**Created & Developed by [Ram Khandekar](https://www.linkedin.com/in/ram-khandekar/)** · GitHub: [@ASTA91-GIT](https://github.com/ASTA91-GIT)

<div align="center">
  <sub><em>Built from an idea. Refined through every failure.</em> &nbsp;·&nbsp; © 2026 DEADLOOP</sub>
</div>
