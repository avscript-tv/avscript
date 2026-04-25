# AVScript Project Format — Specification

## 1. Purpose

Define a standardized local project format for AVScript:
- Text-based JSON file: `*.avsproj.json` (alias `*.avs`)
- Packaged project (ZIP): `*.avspkg` (containing `project.avsproj.json` + `/media/*`)

The format must:
- Store timeline settings, asset metadata (fps, audio, resolution), clip list, titles, and markers.
- Be portable and browser-friendly (no server required).
- Support import/export to FCPXML 1.13 and round-trip validation.

---

## 2. File Format (`*.avsproj.json`)

```json
{
  "format": "avscript.project",
  "version": "1.0.0",
  "createdAt": "2025-09-11T13:37:00Z",
  "modifiedAt": "2025-09-11T13:45:00Z",

  "project": {
    "id": "p_01q2w3e4r5",
    "name": "Demo AVS Project",
    "authors": ["Author Name"]
  },

  "settings": {
    "timeline": {
      "fps": 25,
      "timecodeFormat": "NDF",
      "resolution": { "w": 1920, "h": 1080 },
      "audioRate": 48000
    }
  },

  "assets": [
    {
      "id": "a_dji0001",
      "name": "DJI_0001.MP4",
      "path": "file:///RELINK/DJI_0001.MP4",
      "mediaType": "video",
      "fps": 29.97,
      "frameRateMode": "CFR",
      "durationSec": 12.48,
      "width": 1920,
      "height": 1080,
      "audioChannels": 2,
      "audioSampleRate": 48000,
      "codecV": "H.264",
      "codecA": "AAC",
      "hash": "sha1-abcdef"
    }
  ],

  "clips": [
    { "id":"c1","src":"a_dji0001","in":3.12,"out":7.40,"desc":"Wide shot" },
    { "id":"c2","black":true,"durationSec":3.0,"desc":"VO gap" }
  ],

  "titles": [
    {
      "id":"t1",
      "text":"Basic Title",
      "startSec":10.0,
      "durationSec":2.4,
      "style":{"font":"Helvetica","fontSize":60,"color":"#FFFFFF","align":"center"}
    }
  ],

  "markers": [
    { "id":"m1","type":"standard","startSec":2.0,"value":"Beat" },
    { "id":"m2","type":"to do","startSec":5.0,"value":"Fix color","completed":false },
    { "id":"m3","type":"chapter","startSec":8.0,"value":"Scene 2" }
  ]
}
```

---

## 3. Packaged Project (`*.avspkg`)

ZIP structure:

```
project.avsproj.json
media/
  DJI_0001.MP4
  AUDIO_01.wav
```

- `project.avsproj.json` is the main file.
- `/media/` contains original or proxy files.
- On browser load: `assets[].path` gets mapped to `blob:` URLs.
- Optional: `assets[].hash` (SHA-1/256) is used for reliable relinking.

---

## 4. Import / Export Rules

### Import FCPXML → AVS
- `<asset>` → `assets[]`
- `<asset-clip>` and `<gap>` → `clips[]`
- `<title>` → `titles[]`
- `<marker>` → `markers[]` with type (standard, to do, chapter)

### Export AVS → FCPXML
- Timeline fps is written only in `<format id="r1">`.
- Each asset must carry accurate fps and audio parameters.
- Clips (`clips[]`) become `<asset-clip>` or `<gap>`.
- Titles (`titles[]`) become `<title>` elements.
- Markers (`markers[]`) map into `<marker>` with type and completed.

---

Tip: `*.avsproj.json` is the lightweight, portable representation; `*.avspkg` bundles media for archival or handoff.

