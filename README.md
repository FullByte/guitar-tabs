# AlphaTab Local Viewer

Small AlphaTab viewer for supported score files stored in `midi/`.

Overview:

- `index.html` loads the app shell.
- `styles.css` contains the page styling.
- `alphatab-config.js` sets the AlphaTab font path.
- `app.js` contains the player and library logic.
- `library.json` is the generated score index used by the app.
- `update-midi-library.ps1` refreshes `library.json` and moves unsupported files into `midi/unsupported/`.

The library sync script includes only these file types:

- `*.gp3`
- `*.gp4`
- `*.gp5`
- `*.gpx`
- `*.gp`
- `*.xml`
- `*.cap`

Unsupported files found in `midi/` are moved into `midi/unsupported/`.

## Refresh the library

Run:

```powershell
./update-midi-library.ps1
```

This will:

- scan `midi/`
- move unsupported files to `midi/unsupported/`
- rebuild `library.json`
