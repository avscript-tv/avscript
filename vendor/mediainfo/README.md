# MediaInfo local assets (optional)

Place the following files here to use MediaInfo without a CDN:

- mediainfo.min.js
- MediaInfoModule.wasm (or mediainfo.wasm, depending on the build)

Where to get them:
- From npm: `mediainfo.js` package — copy files from its `dist/` folder
- Or from the official MediaInfo.js release archive

How to run locally:
- From repo root:
  - `python3 -m http.server 8000`
  - Open: `http://localhost:8000/avscript%20v2.html`

In the app header, use the buttons:
- Test MI: checks if MediaInfo is loaded
- Retry / Details: re-try and view diagnostics
- MI CDN: set a custom base if needed

