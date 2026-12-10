# When the Mountain Calls — The ASCII Roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/qx45624sa/ascii-roguelike/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/qx45624sa/ascii-roguelike/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An ASCII roguelike in a desktop browser: one adventurer `@` climbs a seeded mountain pass of nine connected regions. Each seed sets exactly one quest — recover the Sun Relic, break the Stone Curse, or drive out the Pale Beast. A signpost (and a hermit) gives a true clue naming the region. Gear found in the pass gates the danger: a torch holds wolves at bay, a rope crosses the chasm, boots climb the scree, a cloak endures the snow. Finish the quest and the pass changes behind you — rockfall blocks the old trail, a storm spreads, wraiths wait near home. Death ends the run; coming home ends it well.

Original ASCII art, no external assets, no network requests. Plain static files under `game/`; open `game/index.html` in desktop Chrome.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Arrows / WASD / HJKL to move, `.` or Space to wait, `Q` to drink a draught, `P` or Esc to pause, Enter or click to confirm. `?seed=6` replays a seed; `?shot=start|play|return|end` stages the four screenshot scenes.

## Run it (make.fun entry)

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json`.
