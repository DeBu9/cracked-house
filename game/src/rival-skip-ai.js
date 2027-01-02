// Rival skips: six named opponents with real styles. The AI plans around
// crack faults and linked fault webs by simulating candidate shots with
// the true physics and scoring the resulting house — a web on the draw
// line genuinely changes which shot it picks, and aggressive skips will
// happily link a web on purpose while patient ones refuse to.
import { simulateShot, SHEET, WEIGHTS, iceWeight } from './stone-physics.js';
import { scoreEnd, distToButton, stoneInHouse } from './end-scoring.js';
import { solveAimAngle } from './shot-planner.js';
import { chainSummary } from './cracks-link-into-a-web.js';

export const RIVAL_SKIPS = [
  { name: 'Maren Voss', style: 'Patient draw artist', aggression: 0.25, accuracy: 0.92, turnBias: 0.7, blurb: 'Draws around your guards; hates cracking good ice.' },
  { name: 'Duke Callahan', style: 'Take-out hammer', aggression: 0.95, accuracy: 0.8, turnBias: -0.4, blurb: 'Hits everything. The sheet will not survive him.' },
  { name: 'Yuki Amari', style: 'Fault cartographer', aggression: 0.5, accuracy: 0.97, turnBias: 0.3, blurb: 'Maps every crack and curls through the gaps.' },
  { name: 'Petra Lind', style: 'Guard-and-freeze', aggression: 0.35, accuracy: 0.88, turnBias: -0.8, blurb: 'Buries stones behind guards and freezes to shot rock.' },
  { name: 'Solomon Reid', style: 'Blank-end banker', aggression: 0.6, accuracy: 0.85, turnBias: 0.1, blurb: 'Blanks ends to keep hammer, then strikes for three.' },
  { name: 'Ingrid Halvorsen', style: 'Champion of the cracked house', aggression: 0.75, accuracy: 0.99, turnBias: 0.5, blurb: 'Final boss: plans three stones deep, faults included.' },
];

function boardValue(stones, team) {
  const { team: scorer, points } = scoreEnd(stones);
  let value = scorer === team ? points * 100 : scorer ? -points * 100 : 0;
  for (const s of stones) {
    const d = distToButton(s);
    if (stoneInHouse(s)) value += (s.team === team ? 1 : -1) * (30 - d / 8);
    else if (s.x > SHEET.hogX && s.x < SHEET.teeX) value += (s.team === team ? 6 : -6); // guard
  }
  return value;
}

// Candidate shots: draws to spots, take-outs of your best stones, guards,
// freezes. Each is simulated through the faults; aggression weights how
// much the skip enjoys removing stones (and cracking the sheet).
export function chooseAiShot(stones, cracks, skip, stonesLeft, rng = Math.random, ice = null) {
  const W = (base) => iceWeight(base, ice); // same spot, ice-true weight
  const team = 'rival';
  const candidates = [];
  const yourBest = stones.filter((s) => s.team === 'you' && stoneInHouse(s))
    .sort((a, b) => distToButton(a) - distToButton(b));
  const turn = skip.turnBias >= 0 ? 0.75 : -0.75;
  const add = (kind, tx, ty, weight, trn) => candidates.push({ kind, tx, ty, weight, turn: trn });
  add('draw', SHEET.house.x, SHEET.house.y, W(WEIGHTS.draw), turn);
  add('draw', SHEET.house.x - 46, SHEET.house.y - 52 * Math.sign(turn || 1), W(WEIGHTS.draw - 6), turn);
  add('draw', SHEET.house.x + 30, SHEET.house.y + 58 * Math.sign(turn || 1), W(WEIGHTS.draw + 4), -turn);
  add('guard', 648, SHEET.centerY - 8, W(WEIGHTS.guard), turn * 0.5);
  add('guard', 656, SHEET.centerY + 64, W(WEIGHTS.guard + 4), -turn * 0.5);
  for (const target of yourBest.slice(0, 3)) {
    add('takeout', target.x, target.y, W(WEIGHTS.takeout - 30 + skip.aggression * 70), turn * 0.25);
    add('freeze', target.x - 38, target.y, W(WEIGHTS.freeze), turn);
  }
  if (stonesLeft <= 1 && yourBest.length) add('takeout', yourBest[0].x, yourBest[0].y, W(545), 0);

  const linksBefore = chainSummary(cracks).linkCount;
  let best = null;
  for (const c of candidates) {
    const angle = solveAimAngle(stones, cracks, c.tx, c.ty, c.weight, c.turn, team, ice);
    const result = simulateShot(stones, cracks, angle, c.weight, c.turn, null, team, ice, { recordPath: false });
    let value = boardValue(result.stones, team);
    if (c.kind === 'takeout') value += skip.aggression * 26 - result.newCracks * (1 - skip.aggression) * 14;
    if (result.deflections > 0) value -= 9; // skips distrust fault kicks
    // Crossing a linked web is far less predictable than a lone fault.
    if (result.deflections > 0 && result.maxChain >= 2) value -= 12 * (result.maxChain - 1);
    // Linking a new web: the hammer loves it, the draw artist hates it.
    if (result.linkCount > linksBefore) {
      value += skip.aggression * 20 - (1 - skip.aggression) * 22;
    }
    value += rng() * 4;
    if (!best || value > best.value) best = { ...c, angle, value };
  }
  // Execution error shrinks with accuracy; the champion barely misses.
  const err = (1 - skip.accuracy);
  best.angle += (rng() - 0.5) * 0.02 * err * 4;
  best.weight *= 1 + (rng() - 0.5) * 0.05 * err * 3;
  best.sweepWhen = (t, s) => s.x > SHEET.hogX - 220 && rng() < 0.9;
  return best;
}
