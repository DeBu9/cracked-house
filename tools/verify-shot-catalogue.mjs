// Verifies the headline count: every aim x weight x curl x sweep-plan x
// fault-web-state combination in the shot-line catalogue is simulated
// with the real game physics and must come to rest somewhere finite.
// The four web states are clean ice, a single fault, a linked pair and
// a triple web — the linked states really link, so the web kick is
// inside the verified count. Also checks the other title counts, that
// a web kicks harder than a lone fault, and that sweeping a link
// polished shut breaks the web.
import { simulateShot } from '../game/src/stone-physics.js';
import { makeCrackFault, polishFaultBySweeping } from '../game/src/crack-faults.js';
import { CATALOGUE, CATALOGUE_TOTAL, catalogueShot, catalogueFaults, WEB_STATES }
  from '../game/src/shot-planner.js';
import { linkFaultChains } from '../game/src/cracks-link-into-a-web.js';
import { SCENARIOS, SCENARIO_COUNT } from '../game/src/scenario-catalogue.js';
import { MEDALS, MEDAL_COUNT } from '../game/src/medals.js';
import { RIVAL_SKIPS } from '../game/src/rival-skip-ai.js';

let simulated = 0;
const perState = [];
const t0 = Date.now();
for (let web = 0; web < CATALOGUE.webStates; web++) {
  const faults = catalogueFaults(web);
  const summary = linkFaultChains(faults);
  let deflected = 0, inHouse = 0, guards = 0, takeoutWeight = 0, count = 0;
  const restZones = new Set();
  for (let a = 0; a < CATALOGUE.aimPoints; a++)
    for (let w = 0; w < CATALOGUE.weights; w++)
      for (let c = 0; c < CATALOGUE.curls; c++)
        for (let s = 0; s < CATALOGUE.sweepPlans; s++) {
          const shot = catalogueShot(a, w, c, s);
          const r = simulateShot([], faults, shot.aimAngle, shot.weight, shot.turn, shot.sweep);
          const rest = r.delivered;
          if (!Number.isFinite(rest.x) || !Number.isFinite(rest.y)) {
            throw new Error(`non-finite rest at web ${web} aim ${a} weight ${w} curl ${c} sweep ${s}`);
          }
          simulated++; count++;
          if (r.deflections > 0) deflected++;
          const dButton = Math.hypot(rest.x - 820, rest.y - 396);
          if (dButton <= 165) inHouse++;
          if (rest.x > 596 && rest.x < 820 && dButton > 165) guards++;
          if (shot.weight > 430) takeoutWeight++;
          restZones.add(`${Math.round(rest.x / 40)},${Math.round(rest.y / 40)}`);
        }
  perState.push({ name: WEB_STATES[web].name, maxChain: summary.maxChain,
    count, deflected, inHouse, guards, takeoutWeight, zones: restZones.size });
}

console.log(`catalogue: ${CATALOGUE.aimPoints} aims x ${CATALOGUE.weights} weights x ${CATALOGUE.curls} curls x ${CATALOGUE.sweepPlans} sweep plans x ${CATALOGUE.webStates} fault-web states = ${CATALOGUE_TOTAL}`);
for (const st of perState) {
  console.log(`  ${st.name} (max chain x${st.maxChain}): ${st.count} simulated, deflected ${st.deflected}, in house ${st.inHouse}, guard rests ${st.guards}, take-out lines ${st.takeoutWeight}, rest zones ${st.zones}`);
}
console.log(`simulated: ${simulated} (all finite rest positions) in ${((Date.now() - t0) / 1000).toFixed(1)}s`);

// The web must kick harder than a lone fault on the same draw.
const draw = { aim: 0, weight: 326, turn: 0.3 };
const clean = simulateShot([], catalogueFaults(0), draw.aim, draw.weight, draw.turn, null).delivered;
const lone = simulateShot([], catalogueFaults(1), draw.aim, draw.weight, draw.turn, null).delivered;
const webbed = simulateShot([], catalogueFaults(3), draw.aim, draw.weight, draw.turn, null).delivered;
const loneKick = Math.hypot(lone.x - clean.x, lone.y - clean.y);
const webKick = Math.hypot(webbed.x - clean.x, webbed.y - clean.y);
console.log(`same draw vs clean ice: single fault moves rest ${loneKick.toFixed(0)}px, triple web moves it ${webKick.toFixed(0)}px`);
if (!(webKick > loneKick * 1.4)) throw new Error('triple web does not kick harder than a lone fault');

// Polishing one link below the threshold breaks the web.
const pair = [makeCrackFault(692, 340, 450, -0.4, 9001), makeCrackFault(728, 420, 470, 0.5, 9002)];
pair[0].severity = 0.78; pair[1].severity = 0.85;
if (linkFaultChains(pair).maxChain !== 2) throw new Error('linked pair did not link');
polishFaultBySweeping(pair[0], 0.6);
const afterPolish = linkFaultChains(pair).maxChain;
console.log(`polish a link shut: max chain x2 -> x${afterPolish} (web snapped)`);
if (afterPolish !== 1) throw new Error('polishing did not break the web');

console.log(`scenarios: ${SCENARIO_COUNT} (unique ids: ${new Set(SCENARIOS.map((s) => s.id)).size})`);
console.log(`medals: ${MEDAL_COUNT} (unique ids: ${new Set(MEDALS.map((m) => m.id)).size})`);
console.log(`rival skips: ${RIVAL_SKIPS.length} (${RIVAL_SKIPS.map((s) => s.name).join(', ')})`);
if (simulated !== CATALOGUE_TOTAL || CATALOGUE_TOTAL < 1000) throw new Error('catalogue count mismatch');
if (SCENARIO_COUNT !== 24 || MEDAL_COUNT !== 20 || RIVAL_SKIPS.length !== 6) throw new Error('count mismatch');
if (perState[2].maxChain !== 2 || perState[3].maxChain !== 3) throw new Error('web states do not link');
console.log('VERIFY PASS');
