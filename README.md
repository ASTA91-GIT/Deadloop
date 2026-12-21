# DEADLOOP

> *Every failure brings you closer to the truth.*

Hardcore 2D precision platformer built with **Phaser 3**, **TypeScript**, and **Vite**, targeting **CrazyGames**.

## Current Status — Milestone 1 (Foundation & Scene Architecture)

Implemented:
- Vite + TypeScript (strict) + Phaser 3 + Vitest project setup (`base: './'` for CrazyGames CDN compatibility).
- Modular folder architecture (`src/` and `public/`) aligned with the full production roadmap.
- Core engine modules: `GameConfig`, `SceneKeys`, `EventBus`, `FixedTimestep`, `GameState`, `InputManager`.
- Complete base scene lifecycle: `BootScene` → `PreloadScene` → `MenuScene` → `GameScene` (+ parallel `UIScene` and `PauseScene` overlay).
- Reusable `IndustrialButton` component and dark industrial visual shell.

Not yet implemented (scheduled in subsequent milestones):
- Milestone 2: Player movement & custom deterministic physics.
- Milestone 3: Male (Cyan / Dash) and Female (Magenta / Phase-Shift) protagonists.
- Milestone 4: Deterministic Echo recording & replay (`EchoRecorder`, `EchoPlayback`, `EchoManager`, `EchoInteraction`).
- Milestone 5: Hazards, switches, moving platforms, checkpoints, death/respawn.
- Milestone 6: 4 worlds × 10 handcrafted Tiled levels.
- Milestone 7–8: Full menus, profile, storage, achievements, statistics, settings.
- Milestone 9: Pixel art, animations, Web Audio API synth/OST, optimization.
- Milestone 10: Official CrazyGames SDK integration & QA.

## Scripts

```bash
npm run dev        # Start local Vite dev server
npm run typecheck  # Strict TypeScript check
npm run test       # Run Vitest unit tests
npm run build      # Typecheck + production bundle to dist/
npm run preview    # Preview production bundle
```

## Controls (Milestone 1 Shell)

- `Enter` / `Space` / Click `PLAY` — Enter Chamber 00 simulation shell.
- `Esc` / `P` — Toggle Pause overlay.
- `R` — Reset simulation tick counter.
- `F3` — Toggle fixed-timestep telemetry readout.
