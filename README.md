# AVScript

A browser-based tool for marking video clips (IN/OUT) and exporting an FCPXML
timeline ready to open in Final Cut Pro.

Runs **fully locally** — no upload, no server, no account. Drop your video
files into the browser, mark in/out points, build a clip list, and export
FCPXML 1.13 (or CSV / PDF / JSON) for editing.

> A hosted SaaS version with multi-user libraries and cloud media lives at
> [avscript.tv](https://avscript.tv). This repository is the **standalone
> local version** — same core, no backend.

---

## Features

- **Single-file app** (`avscript v2.html`) — vanilla JS, no build step
- **Media bin** — drag & drop, MediaInfo (WASM) analysis: duration, FPS,
  resolution, audio
- **FPS detection** — MP4 header scan via MP4Box, fallback MediaInfo retry,
  per-file confirmation in the bin
- **Player** — frame-accurate scrub, J/K/L transport, I/O markers
- **Timeline** — clip list with IN/OUT, descriptions, black slugs, markers
  (standard / to-do / chapter)
- **Autosave** — to localStorage and optionally to a `.avs` file via
  File System Access API
- **FCPXML 1.13** — import seed (for relink + accurate FPS), export to FCPX
- **Validator** — blocks export for VFR sources without seed or unconfirmed FPS
- **Project format** — portable JSON (`*.avsproj.json`) or zipped package
  (`*.avspkg`); see [`AVScript_Project_Format.md`](AVScript_Project_Format.md)

---

## Requirements

- **Python 3** — used as a local HTTP server (ships with macOS, no install)
- **Chrome / Chromium** — only tested browser; Safari and Firefox may have
  issues with the Web Worker + WASM combination

CSS (Tailwind) and the Inter font load from CDN, so internet is needed on
first run for styling. The app itself works offline once cached.

Vendored dependencies live in `vendor/`:

- `vendor/mediainfo/` — MediaInfo WASM + worker
- `vendor/mp4box/` — MP4Box.js for fast header-only FPS detection

CDNs (unpkg, jsdelivr) are used as a fallback if the local vendor files are
missing.

---

## Run it

The app uses WebAssembly so it **cannot** be opened directly via `file://`
in Chrome. Serve it over HTTP:

```sh
python3 -m http.server 8080
```

Then open: <http://localhost:8080/avscript%20v2.html>

Leave the terminal running while you use the app.

---

## Keyboard shortcuts

### Transport
| Key   | Action                                 |
|-------|----------------------------------------|
| J     | REW (2× → 3× → 4× → 5× → 1×)           |
| L     | FWD (2× → 3× → 4× → 5× → 1×)           |
| Space | Play / Pause                           |
| K     | Stop                                   |
| ← / → | 1 frame back / forward                 |
| ↑ / ↓ | Volume + / −                           |

### Mark
| Key | Action            |
|-----|-------------------|
| I   | Mark TC IN        |
| O   | Mark TC OUT       |
| D   | Clear TC IN/OUT   |

### Insert
| Key | Action     |
|-----|------------|
| W   | Add black  |
| E   | Add clip   |

---

## Workflow

1. Add video files to the **Media bin** (drag & drop or "Choose files").
2. Confirm FPS for each source in the bin (canonical values dropdown).
3. Use the player to scrub and mark IN/OUT points.
4. Optionally import an **FCPXML seed** from FCPX (helps with relink and
   exact FPS).
5. Run **Validator** to check the timeline.
6. Export **FCPXML 1.13**, CSV, or JSON.

Notes:
- VFR sources without a seed will block export — transcode to CFR or import
  a seed first.
- Relink matches by base filename — avoid duplicates from different folders.

---

## Project structure

```
.
├── avscript v2.html             Main single-file app
├── avsTCcore.mjs                Timecode / FPS core module
├── mi-worker.js                 MediaInfo Web Worker
├── package.json                 Metadata only (no runtime deps)
├── AVScript_Project_Format.md   .avsproj.json / .avspkg specification
├── AGENTS.md                    Repo conventions / contributing notes
├── assets/                      Static assets
├── vendor/                      Local MediaInfo + MP4Box bundles
├── xml exchange/                Sample FCPXML files for testing
└── scripts/                     Dev scripts (git init helper)
```

---

## License

[MIT](LICENSE) — © 2026 Tomislav Brdjanović

Vendored libraries keep their own licenses:
- MediaInfo: see [`vendor/mediainfo/License.html`](vendor/mediainfo/License.html)
- MP4Box.js: BSD-3-Clause / LGPL — see [github.com/gpac/mp4box.js](https://github.com/gpac/mp4box.js)
