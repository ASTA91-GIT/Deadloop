<div align="center">
  <img src="./public/assets/ui/deadloop-logo.png" alt="DEADLOOP — The Last Reset" width="76%" />

  <h3><em>Every failure brings you closer to the truth.</em></h3>

  <p>
    <a href="https://deadloopv1.vercel.app/"><img src="https://img.shields.io/badge/PLAY_LIVE-deadloopv1.vercel.app-f56b2b?style=for-the-badge&logo=vercel&logoColor=white&labelColor=14111f" alt="Play Live" /></a>
    <img src="https://img.shields.io/badge/Phaser-3.90-3a86ff?style=for-the-badge&labelColor=14111f" alt="Phaser 3.90" />
    <img src="https://img.shields.io/badge/Worlds-4%20%C2%B7%20400%20Unique%20Levels-f58835?style=for-the-badge&labelColor=14111f" alt="4 Worlds 400 Unique Levels" />
    <img src="https://img.shields.io/badge/Obstacles-73%20Animated%20Sprites-00ff99?style=for-the-badge&labelColor=14111f" alt="73 Animated Obstacles" />
    <img src="https://img.shields.io/badge/Tests-90%2F90%20Passing-38d9a9?style=for-the-badge&labelColor=14111f" alt="90/90 Tests Passing" />
  </p>

  <img src="./docs/assets/deadloop-loop.svg" alt="DEADLOOP Movement Preview" width="100%" />
</div>

<br />

### 🌍 Four Worlds · 400 Unique Levels

Every world features its own full-bleed biome artwork, **100 handcrafted/unique levels** (12 distinct archetypes, zero repeated layouts), **grounded & animated signature obstacles**, a unique boss arena, and verified spawn/checkpoint safety.

| World | Theme | Difficulty | Boss | Signature Obstacles |
| :--- | :--- | :---: | :---: | :--- |
| **01 · ASHFALL** | Volcanic Industrial Ruins | `BRUTAL` | **THE WARDEN** | Ceiling boulders, chained maces, saws, flame geysers, furnace vents, crumbling bridges |
| **02 · IRONWOMB** | Frozen Arctic Foundry | `SAVAGE` | **THE FORGE** | Hydraulic pistons, cryo-geysers, valve pipes, falling icicles, drills, anchors, conveyor belts |
| **03 · GLITCHBONE** | Mutated Alien Jungle | `LETHAL` | **THE PARADOX** | Chompers, toxic plumes, spore pods, vine walls, acid pools, alternating phase barriers, gravity zones |
| **04 · ZERO-PULSE** | Cosmic Void Loop Engine | `INSANE` | **THE ARCHITECT** | Orbital plasma rings, solar flares, energy columns, laser grids, disappearing decks, 3-Echo relays |

---

### ✨ Key Features

- **Zero-Pulse Landing Page** — Full-bleed 16:9 title screen with the official cracked-infinity logo, floating ember motes, quick-jump world pills, live completion bar, and custom **`Aero`** typography bundled locally (`public/assets/fonts/Aero.ttf`)
- **Precision 60 Hz Physics** — Custom deterministic swept-AABB controller with coyote time, jump buffering, variable jump height, wall sliding/jumping, `0.18s` instant respawn & `0.5s` high-fall flat splat
- **Dual Protagonists & 22 Animated Runners** — 20 pixel-art roster runners + 2 cyber-armor suits with 24-frame spritesheets; Male 8-way **Dash** & Female **Phase-Shift** barrier crossing (`C` / `Tab`), unlocked every 20 Memory Shards
- **Deterministic Echo System** — Record & replay up to 3 translucent Echoes (`E`) to hold pressure switches, open linked doors, and clear multi-Echo puzzle vaults
- **THE LAST RESET Storyline** — 4-act animated stories for all **22 characters**, collectible Memory Shards, interconnected character arcs, and **3 major endings** (+ secret post-credits scene)
- **Grounded Physical Mounts & Animations** — Dynamic ceiling brackets, riveted shackle pivot pins (diagonal `mace`/`anchor` chains aligned to their exact ring link), telescoping hydraulic shafts, deck-mounted vent nozzles, floor pylons, guide rails, and zero-trap checkpoints across all 400 levels
- **Mobile-First Controls & Crisp DOM HUD** — Viewport-native multi-touch controls (`d-pad`, `JUMP`, `DASH`/`PHASE`, `SWAP`, `ECHO`, `↻`, `⏸`), safe-area insets, portrait rotate prompt, and sharp CSS-pixel HUD strip (`Aero`) unaffected by canvas zoom
- **Cloud Saves & Accounts** — Google Sign-In (`Firebase Auth` + same-origin Vercel `/__/auth/*` proxy), Firestore `players/{uid}` cloud sync with serialized mutex, safe guest-to-Google migration, Account A/B isolation, separate Runner Name identity, and CrazyGames SDK v3 portal fallback

---

### 🎮 Controls

| Desktop Key | Mobile Touch | Action |
| :---: | :---: | :--- |
| `A` `D` / `←` `→` | `◀` `▶` D-Pad | Move (sliding thumb supported) |
| `Space` `W` `↑` | `JUMP` | Jump · Variable Height · Wall Jump |
| `Shift` `X` `J` | `DASH` / `PHASE` | Dash (Male) / Phase-Shift (Female) |
| `C` / `Tab` | `SWAP` | Switch Protagonist |
| `E` | `ECHO` | Record / Deploy Echo |
| `R` | `↻` | Instant Restart |
| `Esc` `P` | `⏸` | Pause Menu |
| `F3` | — | Physics Telemetry & Hitboxes |

---

### 🛠️ Tech Stack

`Phaser 3.90` · `TypeScript (Strict)` · `Vite 8` · `Vitest 5` · `Firebase Auth & Firestore` · `CrazyGames SDK v3` · `Web Audio API` · `Vercel`

### 🚀 Quick Start

```bash
npm install
npm run dev        # http://localhost:5173
npm run typecheck  # TypeScript strict check
npm run test       # 90 tests across 20 suites
npm run build      # Production build -> dist/
```

<details>
<summary><b>Environment Variables (Vercel / Local Cloud Sync)</b></summary>

Copy `.env.example` to `.env` if enabling Firebase Auth & Firestore locally:

```env
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=deadloopv1.vercel.app
VITE_FIREBASE_PROJECT_ID=deadloop-c4f5c
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
```

Guest mode works out of the box with zero configuration.

</details>

---

### 🏁 Milestones

```text
M1   Foundation & Scenes          ██████████  DONE
M2   Precision Physics            ██████████  DONE
M3   Protagonists & 22 Runners    ██████████  DONE
M4   Echo Replay System           ██████████  DONE
M5   Hazards & Mechanisms         ██████████  DONE
M6   4 Biomes · 400 Unique Levels ██████████  DONE
M7   Menus, Story & Cloud Sync    ██████████  DONE
M8   Achievements & Statistics    ██████████  DONE
M9   Art, Audio, Mobile & Aero    ██████████  DONE
M10  CrazyGames SDK & Release QA  ██████████  DONE
```

<div align="center">
  <sub>Built with <strong>Phaser 3</strong> + <strong>TypeScript</strong> · Hosted on <strong>Vercel</strong> · Ready for <strong>CrazyGames</strong></sub>
</div>
