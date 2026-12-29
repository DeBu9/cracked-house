// Verifies the headline count: every aim x weight x curl x sweep-plan
// combination in the shot-line catalogue is simulated with the real
// game physics on a sheet carrying one standard fault, and must come
// to rest somewhere finite. Also checks the other title counts.
import { simulateShot } from '../game/src/stone-physics.js';
import { makeCrackFault } from '../game/src/crack-faults.js';
import { CATALOGUE, CATALOGUE_TOTAL, catalogueShot } from '../game/src/shot-planner.js';
import { SCENARIOS, SCENARIO_COUNT } from '../game/src/scenario-catalogue.js';
import { MEDALS, MEDAL_COUNT } from '../game/src/medals.js';
import { RIVAL_SKIPS } from '../game/src/rival-skip-ai.js';

const fault = makeCrackFault(726, 402, 470, 0.5, 11);
fault.severity = 0.82;
let simulated = 0, deflected = 0, inHouse = 0, guards = 0, takeoutWeight = 0;
const restZones = new Set();
const t0 = Date.now();
for (let a = 0; a < CATALOGUE.aimPoints; a++)
  for (let w = 0; w < CATALOGUE.weights; w++)
    for (let c = 0; c < CATALOGUE.curls; c++)
      for (let s = 0; s < CATALOGUE.sweepPlans; s++) {
        const shot = catalogueShot(a, w, c, s);
        const r = simulateShot([], [fault], shot.aimAngle, shot.weight, shot.turn, shot.sweep);
        const rest = r.delivered;
        if (!Number.isFinite(rest.x) || !Number.isFinite(rest.y)) {
          throw new Error(`non-finite rest at aim ${a} weight ${w} curl ${c} sweep ${s}`);
        }
        simulated++;
        if (r.deflections > 0) deflected++;
        const dButton = Math.hypot(rest.x - 820, rest.y - 396);
        if (dButton <= 165) inHouse++;
        if (rest.x > 596 && rest.x < 820 && dButton > 165) guards++;
        if (shot.weight > 430) takeoutWeight++;
        restZones.add(`${Math.round(rest.x / 40)},${Math.round(rest.y / 40)}`);
      }

console.log(`catalogue: ${CATALOGUE.aimPoints} aims x ${CATALOGUE.weights} weights x ${CATALOGUE.curls} curls x ${CATALOGUE.sweepPlans} sweep plans = ${CATALOGUE_TOTAL}`);
console.log(`simulated: ${simulated} (all finite rest positions) in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
console.log(`deflected by the standard fault: ${deflected}`);
console.log(`resting in the house: ${inHouse}; guard-zone rests: ${guards}; take-out-weight lines: ${takeoutWeight}`);
console.log(`distinct rest zones (40px grid): ${restZones.size}`);
console.log(`scenarios: ${SCENARIO_COUNT} (unique ids: ${new Set(SCENARIOS.map((s) => s.id)).size})`);
console.log(`medals: ${MEDAL_COUNT} (unique ids: ${new Set(MEDALS.map((m) => m.id)).size})`);
console.log(`rival skips: ${RIVAL_SKIPS.length} (${RIVAL_SKIPS.map((s) => s.name).join(', ')})`);
if (simulated !== CATALOGUE_TOTAL || CATALOGUE_TOTAL < 1000) throw new Error('catalogue count mismatch');
if (SCENARIO_COUNT !== 24 || MEDAL_COUNT !== 18 || RIVAL_SKIPS.length !== 6) throw new Error('count mismatch');
console.log('VERIFY PASS');
