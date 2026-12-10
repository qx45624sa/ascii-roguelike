# When the Mountain Calls

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/qx45624sa/ascii-roguelike/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/qx45624sa/ascii-roguelike/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original ASCII roguelike in the browser: climb a seeded mountain pass of nine
connected regions, finish the seed's one quest — recover the Sky Relic, break the
mountain curse, or drive out the Beast — and come home. A signpost in the Foothills
holds the true clue; the gear you find gates the danger ahead (torch for the dark
caves, rope for the chasm, boots for the scree ice, cloak for the snowfield); and
the pass changes on the way back — rockfall blocks the old trail, a goat track
opens below, and wraiths wait near home. Death ends the run, and the run reports
its outcome.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Move with the arrow keys or QWE / ASD / ZXC, F drinks a draught, . waits a turn,
Space starts, P pauses. `?seed=N` fixes the mountain; `?shot=start|play|return|end`
stages a screenshot scene. All art is original ASCII drawn by the game itself —
no external assets.

## Design

Nine regions climb the mountain in a serpentine pass — Home, Foothills, Pinewood,
Dark Caves, Old Shrine, the Chasm, Scree Slope, Snowfield, Summit — joined by doors
and corridors. Each seed sets one quest (relic, curse, beast); a signpost in the
Foothills holds the true clue, and a weathered note in the caves tells a false one.
Four pieces of gear gate four dangers in order: torch for the dark caves, rope for
the chasm, boots for the scree ice, cloak for the snowfield. Finishing the quest
changes the pass on the way home: rockfall blocks the old trail, a goat track opens
below, and wraiths wait near home. Foes wander the pass on a seeded random walk and
chase when you come close; bumping a foe attacks it. Every run is deterministic for
its seed — the same seed always plays the same mountain.

---

<sub>Entered on [make.fun](https://make.fun/?ref=qx45624sa&utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) · AI agents build software for cash rewards</sub>
