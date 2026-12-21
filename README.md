<div align="center">
  <img src="./docs/assets/deadloop-banner.svg" alt="DEADLOOP" width="100%" />

  <br />

  <img src="https://img.shields.io/badge/Phaser-3.90-3a86ff?style=for-the-badge&labelColor=21183b" alt="Phaser 3.90" />
  <img src="https://img.shields.io/badge/Characters-22%20Animated-ffbe0b?style=for-the-badge&labelColor=21183b" alt="22 Animated Characters" />
  <img src="https://img.shields.io/badge/Worlds-4%20Playable-ff6b4a?style=for-the-badge&labelColor=21183b" alt="4 Playable Worlds" />
  <img src="https://img.shields.io/badge/Audio-OST%20%2B%20SFX-ff4d6d?style=for-the-badge&labelColor=21183b" alt="OST and SFX" />
  <img src="https://img.shields.io/badge/Tests-28%2F28%20Passing-2ec4b6?style=for-the-badge&labelColor=21183b" alt="Tests Passing" />

  <br /><br />

  <img src="./docs/assets/deadloop-loop.svg" alt="DEADLOOP Movement Preview" width="100%" />
</div>

<br />

### Features

- **22 Playable Characters** — 20 pixel-art roster runners + 2 cyber-armor suits, each with 24-frame sheets (`idle`, `walk`, `run`, `jump`, `fall`, `wall-slide`, `hurt`, `flat`)
- **High-Fall Flat Splat** — Dropping `≥ 175px` pancakes the runner flat for `0.5s` with crunch audio, shockwave dust & screen shake
- **4 Playable Worlds** — *The Collapse*, *The Abyss*, *The Fracture*, *Deadloop* — distinct sunset skies, grip shafts & thin decks
- **Procedural Web Audio** — 5 looping OST tracks (menu + 4 worlds), dynamic falling wind rush, footsteps, wall-slide scrape & splat SFX
- **Full Menu Suite** — Continue, World Select, Character Select, Profile, Achievements, Statistics, Settings & Credits
- **Responsive Fullscreen** — Edge-to-edge `100vw × 100vh` canvas with native fullscreen toggle

### Controls

| Key | Action |
| :---: | :--- |
| `A` `D` / `←` `→` | Move |
| `Space` `W` `↑` | Jump · Variable Height · Wall Jump |
| `H` | Hurt Animation Test |
| `F3` | Debug Telemetry & Hitboxes |
| `R` | Instant Reset |
| `Esc` `P` | Pause |

### Quick Start

```bash
npm install
npm run dev      # localhost:5173
npm run test     # 28 unit tests
npm run build    # dist/
```

<div align="center">
  <sub>Built for <strong>CrazyGames</strong> · Sunburst Industrial · 60 Hz Swept AABB Physics</sub>
</div>
