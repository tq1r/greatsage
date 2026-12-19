# Great Sage

**Chess intelligence for the games you actually play.**

Great Sage imports completed games from a public Chess.com profile, puts them on a focused analysis board, and explains strong moves and likely opposing ideas in plain language. It also includes a practice mode against Stockfish.

> Great Sage is a post-game review and training tool. It does not connect to live Chess.com games and is not intended to provide assistance during rated play.

## Features

- **Chess.com sync** — enter a public username to import recent completed games through the Published Data API. No password, extension, or OAuth token is required.
- **Interactive game review** — step through every move with the keyboard, inspect the score, flip the board, and copy any position as FEN.
- **Stockfish 19 coaching** — run a local WASM engine for the best move, evaluation, principal variations, and a board arrow.
- **Opponent-plan explanations** — turn the engine's likely reply into a readable explanation of captures, checks, development, space, and king safety.
- **Puzzles from your games** — the Sage Brain, Great Sage's own TypeScript chess layer, replays your games, finds the moments where a stronger move existed, and turns them into puzzles with a three-step hint ladder (idea, piece, square) and plain-language explanations.
- **Live coach** — mirror the moves of a real match you are playing elsewhere and get on-demand advice from the Sage Brain: strongest idea, hanging-piece warnings, material balance, and PGN export for a post-mortem review.
- **Practice vs Sage** — play White or Black against three strength settings, request hints, and flip the board at any time.
- **Private by default** — engine analysis runs in your browser. Imported games are kept in memory and only the username is stored in `localStorage`.
- **Responsive interface** — desktop sidebar, tablet rail, and mobile navigation.

## Tech stack

- React 19 + TypeScript + Vite
- chess.js for PGN parsing, legal moves, and FEN state
- Stockfish 19 lite single-threaded WASM
- Lucide icons and locally bundled Fontsource fonts
- Vitest + Testing Library

## Getting started

```bash
npm install
npm run dev
```

The development server copies the Stockfish engine into `public/stockfish/` automatically. Open the local URL printed by Vite.

### Production

```bash
npm run build
npm run preview
```

The app is a static site and can be deployed from `dist/`.

### Deploy on Vercel

Vercel is a good fit for this Vite application. Import the GitHub repository into Vercel and use:

- **Framework preset:** Vite
- **Build command:** `npm run build`
- **Output directory:** `dist`
- **Environment variables:** none required

The prebuild step copies Stockfish into the deployment automatically, so the engine works without a separate backend. Vercel serves the `.wasm` asset with the correct WebAssembly MIME type.

### Tests

```bash
npm test
```

## How Chess.com sync works

Great Sage calls these public endpoints in the browser:

- `https://api.chess.com/pub/player/{username}`
- `https://api.chess.com/pub/player/{username}/games/archives`
- the latest monthly archive, plus earlier archives on demand

Only completed game archives are used. Chess.com availability and browser cross-origin behavior depend on the public API.

## Project structure

```text
src/
  components/       Board, coach, puzzles, live coach, dialogs, move list, player bars
  lib/
    chesscom.ts     Chess.com API client and normalization
    coach.ts        Position-aware natural-language coaching
    engine.ts       Stockfish worker lifecycle and UCI parsing
    livecoach.ts    On-demand live-match advice and PGN export
    puzzles.ts      Turns game moments into hint-laddered puzzles
    review.ts       PGN-to-board timeline conversion
    sagebrain.ts    Custom lightweight eval and search for guided training
  App.tsx           Review, training, live coaching, and practice workspaces
  styles.css        Responsive visual system
scripts/
  copy-engine.mjs   Copies the WASM engine before dev/build
```

## Licensing

The application source is provided for this project. Stockfish is licensed under GPLv3; its license is copied to `public/stockfish/LICENSE.txt` during setup. The chess piece SVG renderers come from `react-chessboard` (MIT).
