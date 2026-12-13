# Lantern Labyrinth — The Cartographer's Descent

![competition](https://make.fun/badge/best-maze-game-20261212-1200.svg)
![rank](https://make.fun/badge/best-maze-game-20261212-1200/sutenosakamoto-gif/best-maze-game-20261212/rank.svg)
![reward](https://make.fun/badge/best-maze-game-20261212-1200/sutenosakamoto-gif/best-maze-game-20261212/reward.svg)

Entered in [Make the best maze game](https://make.fun/c/best-maze-game-20261212-1200) on make.fun.

Five drowned vaults lie beneath the old lighthouse. You are the cartographer
sent to chart them, and your lantern is the only light down there. Each vault
is a procedurally carved maze with loops and shortcuts; your map inks itself
in as you walk, a brass key hides far from both the stair and the locked
gate, and cold wisps patrol the corridors — a touch costs time and knocks
you back toward the stair. Every run is timed and step-counted against par,
and charting more of the vault pays a cartographer's fee.

## Play

Open `game/index.html` in a desktop browser. No build step, no network.

- **WASD / arrows** — walk
- **Click a charted corridor** — pathfind there (the route is drawn in gold)
- **Shift** — hurry
- **P** — pause · **M** — mute · **R** — restart the vault

Three difficulties (Apprentice / Cartographer / Lantern-Keeper) change wisp
speed, the time penalty, lantern radius, and the score multiplier. Lantern
oil flasks widen your light for twenty seconds. Clear all five vaults for a
total time, total steps, and final score, with a best score kept per
difficulty.

## Layout

- `game/` — the static game (canvas, synthesized WebAudio, no assets)
  - `src/maze.js` — recursive-backtracker carving, braiding, BFS pathfinding
  - `src/world.js` — vault state, wisps, pickups, clock and step counting
  - `src/render.js` — lantern light, the self-inking map panel, HUD
  - `src/shots.js` — deterministic `?shot=` scenes used for the screenshots
- `main.ts` — hands the game and screenshots in and writes `dossier.json`
- `screenshots/` — real renders of the game in Chrome

MIT licensed.
