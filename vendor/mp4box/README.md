# MP4Box.js (local)

Drop the MP4Box bundle here (no network needed at runtime):

- `vendor/mp4box/mp4box.all.min.js`

Source (manual download):
- GitHub: [gpac/mp4box.js](https://github.com/gpac/mp4box.js) — build artifact
  `mp4box.all.min.js`

License: BSD-3-Clause / LGPL — see the upstream repository.

In this project it is used by `vendor/mp4box/mp4box.worker.js` for fast
header-only FPS reads from MP4 (`moov/stts`) without decoding the video.
