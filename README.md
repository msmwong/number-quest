# Number Quest

An untimed addition and subtraction game for kids, designed for iPad Safari and other modern browsers. Pick a difficulty and play 10 questions. The game reads each question aloud in Hong Kong Cantonese.

## Run locally

```sh
python3 -m http.server 8000 --directory dist
```

Open http://localhost:8000 and tap **Start round with sound**. Serve the files over HTTP rather than opening the HTML directly, because the game fetches its audio files.

## Where to make changes

- `dist/index.html`: game screens and styling
- `dist/game.js`: question generation, scoring, and play flow
- `dist/voice.js`: Cantonese narration and replay
- `dist/cantonese.mp3` and `dist/cantonese.json`: built-in Cantonese clips and timing index

There is no build step, server-side code, or account requirement in the game itself. Best scores are stored in the browser. The game uses an on-device Cantonese voice when the browser offers one, with bundled audio as a fallback. GitHub source and the hosted game are separate; pushing here does not deploy it.
