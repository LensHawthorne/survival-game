# 🔥 Emberlight — Survive the Night

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/LensHawthorne/survival-game/rank.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/LensHawthorne/survival-game/reward.svg)](https://make.fun/c/best-survival-game-20261130-2200)

A 2D survival game for the [make.fun best survival game bounty](https://make.fun/c/best-survival-game-20261130-2200). You are a lone wanderer in a pine clearing: gather by day, build a campfire before dusk, and survive the wolves that circle its light all night. Last 3 nights to win.

## How to play

- **Move** — WASD or arrow keys.
- **Gather** — click a pine, a rock or a berry bush (or press E near one). Wood, stone and berries go into your pack.
- **Campfire [1]** — 5 wood + 3 stone. Its light is the only ground wolves will not cross, and your health mends beside it.
- **Stake wall [2]** — 6 wood. A wooden barricade wolves must chew through.
- **Throw a stone [Space]** — costs 1 stone, aim with the mouse. Two hits sends a wolf fleeing.
- **Eat a berry [Q]** — +25 hunger. An empty stomach eats your health.
- **Win** — survive until the dawn of day 4. **Lose** — your health reaches zero.

## The night is the game

Each day lasts 90 seconds: a long bright day for gathering, a short dusk, a dangerous night. Wolves arrive at nightfall and hunt you in the dark — but they will not enter the campfire's light. They circle the glow, lunge at its edge, and wait for a mistake. Your choices spend one resource to save another: stone is both wall material and ammunition, wood is both walls and the fire itself.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

Plain static files under `game/` — no build step, no network requests, no libraries. The source is split into one file per job under `game/src/` (`clock.js`, `world.js`, `player.js`, `wolves.js`, `building.js`, `render.js`, `ui.js`, `input.js`, `audio.js`, `shots.js`, `rng.js`).

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library.
