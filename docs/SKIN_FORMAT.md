# DEADLOOP Custom Skin Format Specification (v1)

Players can upload their own skins directly from **Menu → Characters → Upload Skin (.json / .png)**.
Two formats are supported:

---

## Format 1 — Palette Skin (`.deadloop-skin.json`)

Lightweight color & scarf configuration for the built-in articulated scarf hero.
- **Max file size:** `16 KB`
- **All colors:** 6-digit hex (`#RRGGBB`)
- **`scarfLength`:** integer from `3` to `12` (default `7`)

```json
{
  "format": "deadloop-skin",
  "version": 1,
  "type": "palette",
  "name": "MINT PHANTOM",
  "author": "YOU",
  "scarfLength": 8,
  "colors": {
    "outline": "#141224",
    "hair": "#2ec4b6",
    "hairHighlight": "#9bf6ff",
    "skin": "#f7d6bf",
    "coat": "#1e1b33",
    "coatTrim": "#ffbe0b",
    "coatShade": "#121024",
    "scarf": "#ff4d6d",
    "scarfAlt": "#ff8fa3",
    "pants": "#2b2d42",
    "shoes": "#9bf6ff",
    "visor": "#ffd166",
    "particle": "#9bf6ff"
  }
}
```

Any omitted key inside `colors` falls back safely to the default **KAI — SUNBURST** color.

---

## Format 2 — Pixel-Art Sprite Sheet (`.png`)

Full custom sprite replacement sliced cleanly at `32 × 32` pixels per frame.

- **Recommended dimensions:** `192 × 32` px (6 horizontal frames)
- **Allowed dimensions:** multiples of `32` px, min `192 × 32`, max `512 × 512`
- **Max file size:** `512 KB`
- **Background:** transparent PNG
- **Orientation:** character must **face right** (auto-flipped when moving left)
- **Foot alignment:** bottom pixel of feet should touch `y = 31` (bottom row of cell)

### Frame Order

| Frame | X Offset | State | Description |
| :---: | :---: | :--- | :--- |
| `0` | `0` | `IDLE` | Standing breathing pose |
| `1` | `32` | `RUN A` | Stride contact frame 1 |
| `2` | `64` | `RUN B` | Stride contact frame 2 |
| `3` | `96` | `JUMP` | Upward launch pose |
| `4` | `128` | `FALL` | Descending pose |
| `5` | `160` | `WALL-SLIDE` | Braced against wall (facing right) |

You can download starter templates for both formats directly inside **Menu → Characters**.
