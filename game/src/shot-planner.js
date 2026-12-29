// Shot planner + the verified shot-line catalogue. The planner runs the
// real physics on clones, so the predicted line genuinely bends where a
// crack fault will kick the stone. The catalogue is every combination of
// aim point x weight x curl x sweep plan, simulated and counted.
import { simulateShot, SHEET } from './stone-physics.js';

export const CATALOGUE = {
  aimPoints: 24,   // aim lines across the house and guards
  weights: 12,     // guard weight through take-out weight
  curls: 9,        // full in-turn through full out-turn
  sweepPlans: 6,   // never / early / late / full / fault-polish / stop-go
};
export const CATALOGUE_TOTAL =
  CATALOGUE.aimPoints * CATALOGUE.weights * CATALOGUE.curls * CATALOGUE.sweepPlans; // 15,552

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

// Predicted line for the HUD: path points plus where the fault kicks it.
export function predictLine(stones, cracks, aimAngle, weight, turn, sweeping) {
  const result = simulateShot(stones, cracks, aimAngle, weight, turn,
    sweeping ? () => true : null);
  return { path: result.path, rest: result.delivered, hits: result.hits,
    newCracks: result.newCracks, deflections: result.deflections };
}

// Where a stone aimed at (tx,ty) with given weight/turn must be released:
// solve the aim angle by simulating, so draws curl onto the button and
// take-outs arrive on line despite faults. Used by AI and shot presets.
export function solveAimAngle(stones, cracks, tx, ty, weight, turn, team = 'you') {
  let angle = Math.atan2(ty - SHEET.centerY, tx - SHEET.hackX);
  for (let i = 0; i < 5; i++) {
    const r = simulateShot(stones, cracks, angle, weight, turn, null, team);
    const rest = r.delivered;
    // Lateral miss at the target's x, corrected into an angle change.
    const miss = (rest.y - ty) * Math.min(1, Math.max(0.25, (tx - SHEET.hackX) / 720));
    angle -= miss / Math.max(240, tx - SHEET.hackX);
    if (Math.abs(miss) < 2) break;
  }
  return angle;
}
