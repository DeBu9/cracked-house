// Shot planner + the verified shot-line catalogue. The planner runs the
// real physics on clones, so the predicted line genuinely bends where a
// crack fault — or a linked fault web — will kick the stone; it also
// draws the same shot on clean ice as a ghost line so the kick is
// visible as the gap between the two lines. The catalogue is every
// combination of aim x weight x curl x sweep plan x fault-web state x
// ice condition (cold fast / standard / warm grippy — the ice
// remembers, and its temperature decides how far damage throws you),
// simulated and counted by tools/verify-shot-catalogue.mjs.
import { simulateShot, SHEET } from './stone-physics.js';
import { makeCrackFault } from './crack-faults.js';
import { linkFaultChains } from './cracks-link-into-a-web.js';

export const CATALOGUE = {
  aimPoints: 24,   // aim lines across the house and guards
  weights: 12,     // guard weight through take-out weight
  curls: 9,        // full in-turn through full out-turn
  sweepPlans: 6,   // never / early / late / full / fault-polish / stop-go
  webStates: 4,    // clean ice / single fault / linked pair / triple web
  iceConditions: 3, // cold fast / standard / warm grippy
};
export const CATALOGUE_TOTAL = CATALOGUE.aimPoints * CATALOGUE.weights *
  CATALOGUE.curls * CATALOGUE.sweepPlans * CATALOGUE.webStates *
  CATALOGUE.iceConditions; // 186,624

// The four fault-web states every catalogue shot is simulated on. The
// linked pair and triple web really link under linkFaultChains, so the
// web kick is inside the verified count, not just in the title.
export const WEB_STATES = [
  { name: 'clean ice', faults: [] },
  { name: 'single fault', faults: [[726, 402, 0.82, 0.5]] },
  { name: 'linked pair', faults: [[692, 340, 0.78, -0.4], [728, 420, 0.85, 0.5]] },
  { name: 'triple web', faults: [[692, 322, 0.78, -0.4], [728, 402, 0.88, 0.5], [692, 482, 0.74, 0.9]] },
];
export function catalogueFaults(webStateIndex) {
  const faults = WEB_STATES[webStateIndex].faults.map(([x, y, sev, ang], i) => {
    const c = makeCrackFault(x, y, 150 + sev * 380, ang, 3100 + webStateIndex * 97 + i * 13);
    c.severity = sev; c.born = -10;
    return c;
  });
  linkFaultChains(faults);
  return faults;
}

export function sweepPlanByIndex(i) {
  switch (i % 6) {
    case 0: return null;
    case 1: return (t) => t < 1.6;
    case 2: return (t) => t > 2.2;
    case 3: return () => true;
    case 4: return (t, s) => s.x > SHEET.hogX - 160;
    default: return (t) => Math.floor(t * 1.4) % 2 === 0;
  }
}
export function catalogueShot(aimI, weightI, curlI, sweepI) {
  const aimAngle = -0.115 + (aimI / (CATALOGUE.aimPoints - 1)) * 0.23;
  const weight = 252 + (weightI / (CATALOGUE.weights - 1)) * 300;
  const turn = -1 + (curlI / (CATALOGUE.curls - 1)) * 2;
  return { aimAngle, weight, turn, sweep: sweepPlanByIndex(sweepI) };
}

// Predicted line for the HUD: the real path on this damaged sheet, the
// ghost path the same shot would take on clean ice, and the first point
// where a fault/web kicks the stone off that ghost line.
export function predictLine(stones, cracks, aimAngle, weight, turn, sweeping, ice = null) {
  const plan = sweeping ? () => true : null;
  const result = simulateShot(stones, cracks, aimAngle, weight, turn, plan, 'you', ice);
  const clean = simulateShot(stones, [], aimAngle, weight, turn, plan, 'you', ice);
  return { path: result.path, cleanPath: clean.path, rest: result.delivered,
    cleanRest: clean.delivered, hits: result.hits, newCracks: result.newCracks,
    deflections: result.deflections, kickPoint: result.deflectPoints[0] || null,
    maxChain: result.maxChain,
    kickDistance: Math.hypot(result.delivered.x - clean.delivered.x,
      result.delivered.y - clean.delivered.y) };
}

// Where a stone aimed at (tx,ty) with given weight/turn must be released:
// solve the aim angle by simulating, so draws curl onto the button and
// take-outs arrive on line despite faults. Used by AI and shot presets.
export function solveAimAngle(stones, cracks, tx, ty, weight, turn, team = 'you', ice = null) {
  let angle = Math.atan2(ty - SHEET.centerY, tx - SHEET.hackX);
  for (let i = 0; i < 5; i++) {
    const r = simulateShot(stones, cracks, angle, weight, turn, null, team, ice, { recordPath: false });
    const rest = r.delivered;
    // Lateral miss at the target's x, corrected into an angle change.
    const miss = (rest.y - ty) * Math.min(1, Math.max(0.25, (tx - SHEET.hackX) / 720));
    angle -= miss / Math.max(240, tx - SHEET.hackX);
    if (Math.abs(miss) < 2) break;
  }
  return angle;
}
