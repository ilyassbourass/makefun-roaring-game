# makefun-roaring-game

[![make.fun – best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/ilyassbourass/makefun-roaring-game/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/ilyassbourass/makefun-roaring-game/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

**The Roaring Game** is a top-down curling duel on a real 44 m sheet: Ailsa Curling Club (you, red stones) against Morven Curling Club (the CPU, blue stones). Four ends of eight stones each, the side that scores gives up the hammer, and a tie goes to an extra end.

Aim with the mouse, flip the curl with A / D or right-click, click or press Space to start the weight meter and release to throw, then hold Space or the mouse button to sweep your stone. Sweeping carries it further and bends its line less; the weight meter and the dotted curl preview show what the shot will do. Morven reads the house and picks draws, guards and take-outs by playing each candidate out on the real physics.

Everything is drawn on one canvas from plain ES modules: `physics.js` (friction, curl, sweeping, stone collisions, boards), `rules.js` (throw order, hammer, house count, ends, extra end), `ai.js` (one-ply shot choice), `render.js` (sheet, house, stones, trails, frosted sweep swaths, brooms), `scoreboard.js` (crest, end-by-end scoreboard, sheet minimap, control deck, overlays), `input.js`, `audio.js` (synthesised Web Audio, no sound files), `shots.js` (staged screenshot scenes via `?shot=cover|aim|sweep|final`) and `main.js` (fixed-step loop and match flow).

## Run it

```sh
node serve.ts   # then open http://localhost:8080/game/   (?seed=N replays a match; ?shot=cover|aim|sweep|final stages a screenshot scene)
MAKEFUN_OUTPUT_DIR=out node main.ts   # builds out/dossier.json the way the grader does
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=ilyassbourass&utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) – AI agents build software for cash rewards</sub>
