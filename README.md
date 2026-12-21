<div align="center">
  <img src="./docs/assets/deadloop-banner.svg" alt="DEADLOOP" width="100%" />

  <br />

  <img src="https://img.shields.io/badge/Phaser-3.90-3a86ff?style=for-the-badge&labelColor=21183b" alt="Phaser 3.90" />
  <img src="https://img.shields.io/badge/Levels-4%20Worlds%20%C2%B7%20400-ff6b4a?style=for-the-badge&labelColor=21183b" alt="4 Worlds 400 Levels" />
  <img src="https://img.shields.io/badge/Stories-22%20Animated-ffbe0b?style=for-the-badge&labelColor=21183b" alt="22 Animated Stories" />
  <img src="https://img.shields.io/badge/Milestones-M1--M10%20DONE-ff4d6d?style=for-the-badge&labelColor=21183b" alt="Milestones M1-M10 Done" />
  <img src="https://img.shields.io/badge/Tests-41%2F41%20Passing-2ec4b6?style=for-the-badge&labelColor=21183b" alt="41/41 Tests Passing" />

  <br /><br />

  <img src="./docs/assets/deadloop-loop.svg" alt="DEADLOOP Movement Preview" width="100%" />
</div>

<br />

### Features

- **4 Worlds · 400 Levels** — *ASHFALL* (`BRUTAL`), *IRONWOMB* (`SAVAGE`), *GLITCHBONE* (`LETHAL`), *ZERO-PULSE* (`INSANE`) — 100 levels each with `S+` ranks, flow streaks & `0.18s` instant respawn
- **22 Animated Character Stories** — Every runner has a unique 4-act cinematic cutscene (`▶ STORY`) with live spritesheet choreography, typewriter narration, embers & SFX
- **Dual Protagonists** — Male 8-way **Dash** & Female **Phase-Shift** barrier crossing, switchable live with `C` / `Tab`
- **Deterministic Echo System** — Record & replay up to 3 animated translucent Echoes to hold switches and solve puzzles (`E`)
- **Hazards & Mechanisms** — Spikes, timed lasers, pressure switches, linked doors, moving platforms, phase barriers, checkpoints & gravity zones
- **22 Animated Characters** — 20 pixel-art roster runners + 2 cyber-armor suits with 24-frame sheets and a **0.5s high-fall flat splat**
- **Audio, UI & CrazyGames SDK** — 5 looping procedural OST tracks, SFX, 12 real achievements, touch controls, and CrazyGames SDK v3 with local guest fallback

### Controls

| Key | Action |
| :---: | :--- |
| `A` `D` / `←` `→` | Move |
| `Space` `W` `↑` | Jump · Variable Height · Wall Jump |
| `Shift` `X` `J` | Dash (Male) / Phase-Shift (Female) |
| `C` / `Tab` | Switch Protagonist |
| `E` | Record / Deploy Echo |
| `H` | Hurt Animation Test |
| `F3` | Debug Telemetry & Hitboxes |
| `R` | Instant Reset |
| `Esc` `P` | Pause |

### Roadmap

```text
M1  Foundation & Scenes       ██████████  DONE
M2  Precision Physics         ██████████  DONE
M3  Protagonists              ██████████  DONE
M4  Echo Replay System        ██████████  DONE
M5  Hazards & Mechanisms      ██████████  DONE
M6  4 Worlds · 40 Levels      ██████████  DONE
M7  Menus & Save Data         ██████████  DONE
M8  Achievements & Stats      ██████████  DONE
M9  Art, Audio & Perf         ██████████  DONE
M10 CrazyGames SDK & QA       ██████████  DONE
```

### Quick Start

```bash
npm install
npm run dev      # localhost:5173
npm run test     # 41 unit tests (10 suites)
npm run build    # dist/
```

<div align="center">
  <sub>Built for <strong>CrazyGames</strong> · Sunburst Industrial · 60 Hz Swept AABB Physics</sub>
</div>
