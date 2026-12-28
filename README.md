# Härmaküla

A small Three.js driving game: deliver gingerbread around a snowy Estonian village at night.

**Play:** https://tarmopr.github.io/game-winter-drive/

| Control | Keys |
| --- | --- |
| Drive | W A S D or arrows |
| Handbrake | Space |
| Look around | Q, E |
| High beam | L |
| Camera | C |
| Back to road | R |
| Sound | M |

Touch controls appear on phones, and standard gamepads are supported. Needs WebGL 2.

## Run locally

It is plain HTML, CSS and ES modules, with no build step. Three.js loads from jsDelivr. Any static file server works:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Deploy

Every push to `main` publishes the site to GitHub Pages through `.github/workflows/pages.yml`.
