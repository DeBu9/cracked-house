# CRACKED HOUSE — every take-out cracks the ice, and linked cracks form a web that kicks the next stone sideways

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/DeBu9/cracked-house/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/DeBu9/cracked-house/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
![shot lines](https://img.shields.io/badge/verified%20shot%20lines-62%2C208-2b6cb0)
![problems](https://img.shields.io/badge/cracked--end%20problems-24-1e7a46)
![medals](https://img.shields.io/badge/medals-20-b7791f)
![rival skips](https://img.shields.io/badge/rival%20skips-6-7c3aed)

**62,208 verified shot lines · 24 cracked-end problems · 20 medals · 6 rival skips**

A complete curling game with one destructive twist: hard take-outs **crack the
ice sheet** where the stones collide. The branching fault stays for the whole
match, kicks later stones sideways and steals their weight. And when faults
overlap they **link into a glowing fault web** — crossing a linked web kicks
far harder than a lone crack (verified: the same draw rests 112px off its
clean-ice line through a triple web, vs 37px through a single fault). The web
can be broken: sweep one link polished shut and the chain snaps. Aggressive
play reshapes the sheet you must then play on — the planner draws the same
shot on clean ice as a grey ghost so you watch the web shove the real line
off it, and rival skips plan around the damage too (the take-out hammer will
link a web on purpose; the draw artist refuses).

![Mid-end: a triple fault web guards the house](screenshots/1-sheet.jpg)
![Impact close-up: the take-out cracks the ice and links the web](screenshots/2-takeout-crack.jpg)
![Planner ghost line splitting where the web kicks](screenshots/3-planner.jpg)
![Victory card over the cracked sheet](screenshots/4-victory.jpg)

## How to play (30 seconds)

Mouse aims · `W`/`S` weight · `A`/`D` curl · `Enter` deliver · hold `Space`
(or the SWEEP button) to sweep — sweeping bends the line longer and straighter,
polishes faults shut and can snap a fault web · `P` planner · `M` mute · `R` restart.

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

20 medals track living with your damage: First Fault, Link the Web, Break
the Web, Curl Around the Damage, Polisher, Clean Sheet, Champion of the
Cracked House, and more. Progress, medals and settings save in
`localStorage`. All sound is synthesized WebAudio.

## The counts, verified

The headline catalogue is a true combination count: **24 aim points × 12
weights × 9 curls × 6 sweep plans × 4 fault-web states = 62,208 shot lines**
(clean ice / single fault / linked pair / triple web), every one simulated
with the shipped physics by `tools/verify-shot-catalogue.mjs` — all come to
rest at finite positions, 14,126 of the triple-web lines deflect off the web,
and the tool also asserts a web kicks harder than a lone fault and that
polishing a link shut snaps the chain. Run it:
`node tools/verify-shot-catalogue.mjs`. The 24 problems, 20 medals and 6
skips are the shipped catalogue sizes, also checked by the same tool.

## Source layout

One clear job per file, named for the hook and its systems:

- `game/src/crack-faults.js` — fault creation, deflection, sweep-polishing
- `game/src/cracks-link-into-a-web.js` — overlapping faults link into a web; web kick multiplier
- `game/src/stone-physics.js` — slide, curl, collisions, crack-on-impact, chain events
- `game/src/sweep-brush.js` — brush trail, sweepers, polishing, web-snapping
- `game/src/shot-planner.js` — predicted line + clean-ice ghost + the 62,208-line catalogue
- `game/src/rival-skip-ai.js` — 6 skips that simulate shots through faults and webs
- `game/src/end-scoring.js` — scoring, hammer, free-guard zone
- `game/src/scenario-catalogue.js` — 24 cracked-end problems
- `game/src/medals.js`, `save.js`, `sound-synth.js`, `render-sheet.js`, `main.js`

No network, no external assets or fonts; open `game/index.html` via any static
server (`node serve.ts` from the kit, or `python3 -m http.server` in `game/`).

Built for the make.fun bounty **best-curling-game-20261228-2125**: see the competition page at https://make.fun/bounty/best-curling-game-20261228-2125 . MIT licensed.
