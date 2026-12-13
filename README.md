# FLOODLINE: Escape 16 Flooding Mazes with 3 Survival Tools & 48 Medals

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![entry](https://make.fun/badge/best-maze-game-20261212-1200/GeMseN-Test/floodline-maze-20261213.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/GeMseN-Test/floodline-maze-20261213/rank.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/GeMseN-Test/floodline-maze-20261213/reward.svg)](https://make.fun/c/best-maze-game-20261212-1200)

Entry for the make.fun bounty [Make the best maze game](https://make.fun/c/best-maze-game-20261212-1200).

## The game

One huge bright maze. Animated blue floodwater spreads through the
corridors behind you in real time, your explored route fills the map
gold, and the green EXIT is always worth racing for. Wrong turns cost
escape time, because the water is really coming.

- **16 seeded rooms** in 4 chapters (Shallows, Rising Tide, Rapids,
  The Deluge), growing from 11x9 to 23x17, sequentially unlocked and
  saved in localStorage.
- **3 survival tools**: Freeze stops the water for 5 seconds, Drill
  breaks the wall you face to carve a shortcut, Raft crosses up to 5
  flooded tiles.
- **48 medals**: 3 per room for finishing, beating par time, and
  filling the map / running a clean route.
- Timed and counted run: HUD shows room, time vs par, steps, map
  filled %, and medals. Minimap fills gold and blue as you explore.
- Controls: WASD / arrows, swipe, touch D-pad. F freeze, X drill,
  R raft, Space restart.
- Every room is BFS-verified solvable with a fair flood head start;
  par time is derived from the true shortest path.

## Run it

Static files, no build step, no network:

```sh
python3 -m http.server --directory game
# open http://127.0.0.1:8000/
```

Hand-in program (copies `game/` + `screenshots/` to `/output` and
writes the dossier):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Structure

- `game/index.html` — page, HUD, tool bar, room dots
- `game/src/maze.js` — seeded generation, BFS distances, solution
- `game/src/campaign.js` — 16 rooms, 4 chapters, par, save
- `game/src/renderer.js` — board + minimap canvas drawing
- `game/src/audio.js` — WebAudio sound effects, no audio files
- `game/src/main.js` — flood simulation, tools, input, medals
- `main.ts` — hand-in program
- `screenshots/` — room 1 start, room 4 flood chase, room 9 drilled
  shortcut, room 16 campaign complete
