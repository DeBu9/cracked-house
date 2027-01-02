// End scoring and hammer rules, in the sport's own spirit: only the
// team closest to the button scores, one per stone beating the best
// opponent stone; the team scored upon takes hammer (last stone) next
// end; a blank end keeps hammer where it is.
import { SHEET } from './stone-physics.js';

export function distToButton(s) {
  return Math.hypot(s.x - SHEET.house.x, s.y - SHEET.house.y);
}
export function stoneInHouse(s) {
  return distToButton(s) <= SHEET.house.r + SHEET.stoneR;
}
export function countingStones(stones) {
  return stones.filter(stoneInHouse)
    .sort((a, b) => distToButton(a) - distToButton(b));
}
export function scoreEnd(stones) {
  const counting = countingStones(stones);
  if (!counting.length) return { team: null, points: 0, counting };
  const team = counting[0].team;
  const bestOpp = counting.find((s) => s.team !== team);
  const limit = bestOpp ? distToButton(bestOpp) : Infinity;
  const points = counting.filter((s) => s.team === team && distToButton(s) < limit).length;
  return { team, points, counting };
}
export function nextHammer(currentHammer, scoredTeam) {
  if (!scoredTeam) return currentHammer; // blank end: hammer stays
  return scoredTeam === 'you' ? 'rival' : 'you';
}
// Free-guard zone: between hog line and tee line, outside the house.
export function inFreeGuardZone(s) {
  return s.x > SHEET.hogX && s.x < SHEET.teeX && !stoneInHouse(s) &&
    Math.abs(s.y - SHEET.centerY) < SHEET.house.r;
}
export function shotName(weight, ice) {
  // Name by standard-ice equivalent weight, so a cold-ice draw (295)
  // still reads "Draw", not "Guard".
  const w = weight / Math.sqrt(ice ? ice.frictionMult : 1);
  if (w < 300) return 'Guard';
  if (w < 345) return 'Draw';
  if (w < 430) return 'Hit & roll';
  return 'Take-out';
}
