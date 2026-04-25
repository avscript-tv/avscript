# Repository Guidelines

## Project Structure & Module Organization
- Root
  - `avscript v2.html` — main single‑file app (HTML/CSS/JS).
  - `vendor/` — local, vendored client scripts
    - `mp4box/mp4box.worker.js` (MP4 header FPS via MP4Box)
    - `mediainfo/mediainfo.worker.js` (MediaInfo helpers + header fallback)
    - Put `vendor/mp4box/mp4box.all.min.js` or `vendor/mp4box/mp4box.js` manually.
  - `scripts/` — utility scripts (e.g., `init-git.sh`).
  - `xml exchange/` — sample FCPXMLs (manual QA only).

## Build, Test, and Development Commands
- Serve locally (no build step):
  - `cd /Users/<you>/Documents/avs2`
  - `python3 -m http.server 8000`
  - Open `http://localhost:8000/avscript%20v2.html`
- Verify vendor bundles (optional):
  - `http://localhost:8000/vendor/mp4box/mp4box.all.min.js`

## Coding Style & Naming Conventions
- Language: vanilla JS (ES2019+), HTML, Tailwind via CDN.
- Indentation: 2 spaces; prefer `const/let`; semicolons required.
- Keep logic in `avscript v2.html` minimal and modular (small helpers).
- Filenames: kebab‑case or lowercase; vendor paths fixed as above.

## Testing Guidelines
- Manual checks (no test runner):
  - FPS: header‑only (MP4Box) snaps to canonical values; confirm per‑file FPS in the bin.
  - Relink: “Skeniraj folder”, auto‑match po base filename; Validator (VFR/Missing/Unconfirmed).
  - Timeline: ▶ per‑clip, Play All/Stop, black slugs, TC overlay i clip timeline.
  - Audio: VU metar + vertikalni volume (mute/100%).
  - FCPXML: import seed, export, open in FCPX (timeline not empty; fps match).

## Commit & Pull Request Guidelines
- Use Conventional Commits:
  - `feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `perf:`
  - Example: `feat: MP4 header FPS via MP4Box worker`
- PRs should include:
  - Summary of changes, screenshots/GIFs for UI changes.
  - Notes on vendor additions (e.g., mp4box bundle path).
  - Manual test steps (local server, files used, results).

## Security & Configuration Tips
- Prefer local vendor bundles; avoid network calls at runtime.
- Don't commit large binary files; only workers/bundled JS.
- Export koristi confirmed FPS (canonical) ili header snap; blokiraj VFR bez seeda.

## FPS Confirmation Workflow
- Detection order on upload:
  1) MP4 header scan (MP4Box worker), then fallback header worker.
  2) If missing/uncertain, user triggers “Quick FPS (10s)” or MI retry.
- Confirm per‑file FPS in Media bin (dropdown of canonical values). Export uses the confirmed value first, then snapped/detected fps.
- Validator blocks export if any source lacks confirmed FPS or is flagged VFR without seed.
