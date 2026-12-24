# Hogwarts letter maker

Address an envelope, write the letter inside it, and send it as a link. Whoever
opens the link sees the front of the envelope and can open it to read the letter.
The night sky behind it follows the current weather in Dallas.

## Run it

Built with React and Vite. The Node version is in `.nvmrc`.

```bash
nvm use
npm install
npm run dev
```

`npm run build` writes the site to `dist/`, ready for any static host.

## Put it online

`.github/workflows/deploy.yml` publishes to GitHub Pages on every push to `main`.
Turn it on once under Settings > Pages > Source: GitHub Actions. Pages on a
private repository needs a paid GitHub plan.

## Good to know

- The letter is stored in the link itself, after the `#`. There is no database,
  nothing expires, and anyone who has the link can read the letter.
- A sent letter can't be changed. Edit it and send the new link.
- Links use the address of the site they were made on, so make them on the live
  site and not on localhost.
- Add `?weather=clear`, `partly`, `cloud`, `fog`, `drizzle`, `rain`, `snow` or
  `storm` to the address to try a sky.

## Where things are

- `src/Maker.jsx`: the form and the finished link
- `src/Recipient.jsx`: the page people open
- `src/Letter.jsx`, `src/letter.css`: the envelope, the letter and the opening
- `src/Sky.jsx`, `src/weather.js`: the sky and the Dallas weather
- `src/link.js`: packs a letter into a link and reads it back
- `src/assets/*.webp`: paper, envelope, wax, ink and cloud textures
- `public/preview.jpg`, `index.html`: what a link looks like in a text message
- `src/standard.js`: the text every new letter starts with
- `src/rooms.js`: words for the made-up rooms

## Credits

An unofficial fan project. The Hogwarts crest (`src/assets/crest.jpg`, the
original of the smaller images) and name belong to their owners. The envelope and
the letter are set in 4 Privet Drive (`src/assets/4PrivetDrive.otf`), a fan-made
font: check its licence before making this public. It has no accented letters and
few symbols, so those fall back to IM Fell English. That and the signature font,
Mrs Saint Delafield, come from Google Fonts. The weather comes from [Open-Meteo](https://open-meteo.com/).
