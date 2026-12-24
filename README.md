# Hogwarts letter maker

Type in your guests' names and an invitation, and an owl delivers each guest a
wax-sealed envelope that opens into a parchment letter. Save each letter as a
video or a picture, or save every guest's video in one zip.

## Run it

Built with React and Vite. You need Node.js 22.12 or newer.

```bash
npm install
npm run dev
```

`npm run build` writes the finished app to `dist/index.html`, one file you can
open directly in a browser. The letter's fonts come from Google Fonts, so it
needs an internet connection to look right.

## Where things are

- `src/App.jsx`: the form and saving
- `src/Player.jsx`: the preview and its controls
- `src/engine.js`: draws the animation
- `src/presets.js`: sample wording, wax colours and shapes
- `src/recorder.js`: records the animation as a video

## Good to know

- Guests go one per line, with an optional address after a comma.
- `{name}` in the message becomes the guest's name.
- Videos record at playing speed and have no sound. Keep the tab in view.
- Videos save as MP4 where the browser supports it, otherwise WebM.

An unofficial fan project. The Hogwarts crest (`src/assets/crest.jpg`) and name
belong to their owners, so keep this for personal use.

## Fonts

The envelope is addressed in 4 Privet Drive (`src/assets/4PrivetDrive.otf`), a
fan-made font. Check its licence before making this project public. It has no
accented letters, so those fall back to another script font.
