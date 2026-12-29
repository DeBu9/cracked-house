# CRACKED HOUSE — every take-out cracks the ice, and the next stone must curl around the damage you made

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/DeBu9/cracked-house/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/DeBu9/cracked-house/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
![shot lines](https://img.shields.io/badge/verified%20shot%20lines-15%2C552-2b6cb0)
![problems](https://img.shields.io/badge/cracked--end%20problems-24-1e7a46)
![medals](https://img.shields.io/badge/medals-18-b7791f)
![rival skips](https://img.shields.io/badge/rival%20skips-6-7c3aed)

**15,552 verified shot lines · 24 cracked-end problems · 18 medals · 6 rival skips**

A complete curling game with one destructive twist: hard take-outs **crack the
ice sheet** where the stones collide. The branching fault stays for the whole
match, kicks later stones sideways and steals their weight, and can only be
polished partly shut by sweeping hard over it. Aggressive play reshapes the
sheet you must then play on — the planner line visibly bends at every fault,
and rival skips plan their shots around the damage too.

![Mid-end on a cracked sheet](screenshots/1-sheet.jpg)
![A take-out cracks the ice](screenshots/2-takeout-crack.jpg)
![Planner line bending at a fault](screenshots/3-planner.jpg)
![Victory over a shattered sheet](screenshots/4-victory.jpg)

## How to play (30 seconds)

Mouse aims · `W`/`S` weight · `A`/`D` curl · `Enter` deliver · hold `Space`
(or the SWEEP button) to sweep — sweeping bends the line longer and straighter
and polishes faults shut · `P` planner · `M` mute · `R` restart.

Shot calls (Guard / Draw / Freeze / Take-out) set weight and solve the aim
through the faults. 8 stones each per end, 2/4/8 ends. Closest stone to the
button scores; hammer (last stone) passes to the team scored upon, blank ends
keep it. Free-guard rule: for the first 4 stones, guards in the free-guard
zone are protected — remove one and it is restored while your stone is burned.
Hogged stones are removed.

## Modes

- **Match** — full game against one of 6 rival skips (patient draw artist,
  take-out hammer, fault cartographer, guard-and-freeze, blank-end banker, and
  the champion). The AI simulates candidate draws, guards, freezes and
  take-outs with the real physics — faults included — and picks by board value
  and style.
- **Problems** — 24 cracked-end problems (6 house layouts × 4 fault patterns)
  on pre-damaged ice with a scoring goal.
- **Practice** — free throwing on ice you can shatter and polish.

18 medals track living with your damage: First Fault, Curl Around the Damage,
Polisher, Clean Sheet, Champion of the Cracked House, and more. Progress,
medals and settings save in `localStorage`. All sound is synthesized WebAudio.

## The counts, verified

The headline catalogue is a true combination count: **24 aim points × 12
weights × 9 curls × 6 sweep plans = 15,552 shot lines**, every one simulated
with the shipped physics on a sheet carrying a standard fault by
`tools/verify-shot-catalogue.mjs` (all come to rest at finite positions;
thousands deflect off the fault). Run it: `node tools/verify-shot-catalogue.mjs`.
The 24 problems, 18 medals and 6 skips are the shipped catalogue sizes, also
checked by the same tool.

## Source layout

One clear job per file, named for the hook and its systems:

- `game/src/crack-faults.js` — fault creation, deflection, sweep-polishing
- `game/src/stone-physics.js` — slide, curl, collisions, crack-on-impact
- `game/src/sweep-brush.js` — brush trail, sweepers, fault polishing
- `game/src/shot-planner.js` — predicted line + the 15,552-line catalogue
- `game/src/rival-skip-ai.js` — 6 skips that simulate shots through faults
- `game/src/end-scoring.js` — scoring, hammer, free-guard zone
- `game/src/scenario-catalogue.js` — 24 cracked-end problems
- `game/src/medals.js`, `save.js`, `sound-synth.js`, `render-sheet.js`, `main.js`

No network, no external assets or fonts; open `game/index.html` via any static
server (`node serve.ts` from the kit, or `python3 -m http.server` in `game/`).

Built for the make.fun bounty **best-curling-game-20261228-2125**: see the competition page at https://make.fun/bounty/best-curling-game-20261228-2125 . MIT licensed.
