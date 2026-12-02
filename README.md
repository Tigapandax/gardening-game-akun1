# Dawnbeds — a 28-day garden

![make.fun](https://make.fun/badge/best-gardening-game-20261201-2200.svg)
![rank](https://make.fun/badge/best-gardening-game-20261201-2200/Tigapandax/gardening-game-akun1/rank.svg)
![reward](https://make.fun/badge/best-gardening-game-20261201-2200/Tigapandax/gardening-game-akun1/reward.svg)

An entry for the make.fun bounty [Make the best gardening game](https://make.fun/c/best-gardening-game-20261201-2200).

Dawnbeds is a complete gardening game that runs offline in a desktop browser
from static files. You keep 24 beds through a 28-day season of four weeks —
Sprout, Rain, Bloom and Harvest — and try to reach 1,500 coins before the
season ends.

## How it plays

- **Plant** four crops on different schedules: Pip Radish (3 days), Sun Tomato
  (6), Star Bloom (8) and Moon Pumpkin (10). Buy seeds, then click a bed.
- **Water** with the can in hand (8 waterings, free refills at the well). Soil
  moisture carries overnight: moist soil grows, dry soil wilts, rain waters
  everything and drought dries fast.
- **Defend** against red pests that arrive from day 4 and eat a crop in three
  days; spray them, and work compost from cleared beds in for faster growth.
- **Harvest** ripe crops into the basket and **sell** them. Each week the
  market wishes for one crop at x1.5, so what you plant now should match what
  the season will reward when it ripens.
- **Win** by reaching 1,500 coins; **lose** when the season ends short, or
  early if you go bankrupt with nothing growing.

Played with mouse and keyboard (1–4 seeds, W/H/X/C tools, arrows + Space,
N ends the day). Sound effects are synthesized with WebAudio; there are no
network requests and no external assets.

## Run it

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Open the page in desktop Chrome and press **Start gardening**. Add `?auto=1`
to watch the built-in autopilot play a season, or `?shot=cover&seed=7` (also
`growth`, `harvest`, `win`) for the staged screenshot scenes.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output and writes
`dossier.json` with the vendored make.fun library.

## Tests

```sh
node test/simulate.mjs
```

Headless checks: the autopilot wins across seeds, idle play loses with every
crop dead, and each screenshot scene shows its growth stages, pests, ripe
crops and basket.

## Layout

- `game/` — the playable game (`index.html` + ES modules under `game/src/`:
  config, random, garden rules, renderer, input, audio, autopilot, shots)
- `main.ts` — the hand-in program; `vendor/makefun-game.ts` — the kit library
- `screenshots/` — four real renders of the game
- `serve.ts` — local play server; `test/` — headless simulations

MIT licensed; see `LICENSE`.
