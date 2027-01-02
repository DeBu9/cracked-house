// Stone physics: slide, curl, collisions, hog/back lines, fault kicks.
// Pure and deterministic so the shot planner, the rival AI and the
// catalogue verifier all run the exact physics the player feels.
import { makeCrackFault, deflectStoneAtFault, CRACK_IMPACT_SPEED } from './crack-faults.js';
import { linkFaultChains } from './cracks-link-into-a-web.js';
import { iceById } from './ice-remembers.js';

export const SHEET = {
  left: 26, right: 992, top: 92, bottom: 700, centerY: 396,
  hackX: 104, hogX: 596, teeX: 820, backX: 974,
  house: { x: 820, y: 396, r: 148 },
  stoneR: 17,
};
export const FRICTION = 74;      // px/s^2 of ice drag
export const CURL_ACCEL = 13;    // lateral px/s^2 at full turn, slow stone
export const WEIGHTS = { guard: 284, draw: 326, freeze: 334, takeout: 512 };
// Shot-call weight for a given ice: stopping distance ~ v^2 / friction,
// so the release speed that reaches the same spot scales with the
// square root of the ice's friction multiplier.
export function iceWeight(baseWeight, ice) {
  const cond = typeof ice === 'string' ? iceById(ice) : ice;
  return Math.round(baseWeight * Math.sqrt(cond ? cond.frictionMult : 1));
}

let nextStoneId = 1;
export function createStone(team, x, y) {
  return { id: nextStoneId++, team, x, y, vx: 0, vy: 0, turn: 0, moving: false,
    delivered: false, lastFaultId: -1, faultCooldown: 0, deflectedByFault: 0, spin: 0,
    kickedByFaultIds: [] };
}
export function cloneStone(s) { return { ...s, kickedByFaultIds: [...(s.kickedByFaultIds || [])] }; }
export function stoneSpeed(s) { return Math.hypot(s.vx, s.vy); }
export function stonesAtRest(stones) { return stones.every((s) => !s.moving); }

// Launch the delivered stone: aim angle (rad, 0 = straight at house),
// weight = release speed, turn = -1..1 curl direction/strength.
export function releaseStone(stone, aimAngle, weight, turn) {
  stone.vx = Math.cos(aimAngle) * weight;
  stone.vy = Math.sin(aimAngle) * weight;
  stone.turn = turn; stone.moving = true; stone.delivered = true;
  stone.deflectedByFault = 0; stone.kickedByFaultIds = [];
}

// One fixed step. opts: { sweeping, seedBase, ice } — ice is a condition
// from ice-remembers.js (or its id); it scales friction and curl.
// Sweeping cuts friction and straightens curl, so the line visibly bends
// longer and straighter; it also polishes faults under the brush.
export function stepPhysics(stones, cracks, dt, opts = {}) {
  const events = [];
  for (const s of stones) {
    if (!s.moving) continue;
    if (s.faultCooldown > 0) s.faultCooldown -= dt;
    const speed = stoneSpeed(s);
    if (speed <= 0) { s.moving = false; continue; }
    const swept = opts.sweeping && s.delivered;
    const ice = typeof opts.ice === 'string' ? iceById(opts.ice) : opts.ice;
    const friction = FRICTION * (ice ? ice.frictionMult : 1) * (swept ? 0.86 : 1);
    // Curl grows as the stone slows: late break, like real ice. Warm
    // grippy ice bends far more than cold fast ice.
    const curl = s.turn * CURL_ACCEL * (ice ? ice.curlMult : 1) *
      Math.max(0, 1 - speed / 620) * (swept ? 0.32 : 1);
    const px = -s.vy / speed, py = s.vx / speed; // left of travel
    s.vx += px * curl * dt; s.vy += py * curl * dt;
    const newSpeed = Math.max(0, stoneSpeed(s) - friction * dt);
    if (newSpeed < 3.5) { s.vx = 0; s.vy = 0; s.moving = false; continue; }
    const scale = newSpeed / stoneSpeed(s);
    s.vx *= scale; s.vy *= scale;
    s.x += s.vx * dt; s.y += s.vy * dt;
    s.spin += s.turn * dt * 2.2;
    for (const crack of cracks) {
      if (deflectStoneAtFault(s, crack)) events.push({ type: 'deflect', stone: s, crack });
    }
  }
  // Stone-stone collisions: equal mass, near-elastic, slight energy loss.
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy), min = SHEET.stoneR * 2;
      if (dist === 0 || dist >= min) continue;
      const nx = dx / dist, ny = dy / dist, overlap = (min - dist) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (closing <= 0) continue;
      const rest = 0.94;
      const impulse = closing * (1 + rest) / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.moving = stoneSpeed(a) > 3.5; b.moving = stoneSpeed(b) > 3.5;
      if (!a.moving) { a.vx = 0; a.vy = 0; }
      if (!b.moving) { b.vx = 0; b.vy = 0; }
      events.push({ type: 'hit', a, b, closing });
      // THE HOOK: a hard take-out cracks the ice where it lands. If the
      // new fault overlaps older damage they LINK into a web that kicks
      // the next stone far harder (cracks-link-into-a-web.js).
      if (closing > CRACK_IMPACT_SPEED) {
        const crack = makeCrackFault((a.x + b.x) / 2, (a.y + b.y) / 2,
          closing, Math.atan2(ny, nx), (opts.seedBase || 7) + cracks.length * 131 + Math.round(a.x + b.y));
        cracks.push(crack);
        const web = linkFaultChains(cracks);
        events.push({ type: 'crack', crack, closing });
        if (crack.chainSize >= 2) {
          events.push({ type: 'chain', crack, chainSize: crack.chainSize, maxChain: web.maxChain });
        }
      }
    }
  }
  return events;
}

export function stoneInPlay(s) {
  return s.x < SHEET.backX + SHEET.stoneR && s.y > SHEET.top - 6 &&
    s.y < SHEET.bottom + 6 && s.x > SHEET.left - 30;
}
export function removeOutOfPlay(stones) {
  return stones.filter(stoneInPlay);
}

// Simulate a whole delivery on cloned stones/cracks. sweepPlan is a
// function(t, stone) -> sweeping bool. Returns rest state + path points.
export function simulateShot(stones, cracks, aimAngle, weight, turn, sweepPlan, team = 'you', ice = null, opts = {}) {
  const simStones = stones.map(cloneStone);
  const simCracks = cracks.map((c) => ({ ...c, branches: c.branches }));
  linkFaultChains(simCracks); // planner/AI must feel the web, not lone faults
  const delivered = createStone(team, SHEET.hackX, SHEET.centerY);
  simStones.push(delivered);
  releaseStone(delivered, aimAngle, weight, turn);
  const recordPath = opts.recordPath !== false;
  const path = recordPath ? [{ x: delivered.x, y: delivered.y }] : [];
  const dt = 1 / 120;
  let t = 0, hits = 0, newCracks = 0, deflections = 0, chainEvents = 0;
  const deflectPoints = [];
  while (!stonesAtRest(simStones) && t < 14) {
    const sweeping = sweepPlan ? !!sweepPlan(t, delivered) : false;
    const events = stepPhysics(simStones, simCracks, dt, { sweeping, seedBase: 991, ice });
    for (const e of events) {
      if (e.type === 'hit') hits++;
      if (e.type === 'crack') newCracks++;
      if (e.type === 'chain') chainEvents++;
      if (e.type === 'deflect' && e.stone === delivered) {
        deflections++;
        deflectPoints.push({ x: delivered.x, y: delivered.y, chainSize: e.crack.chainSize || 1 });
      }
    }
    t += dt;
    if (recordPath && Math.round(t / dt) % 6 === 0) path.push({ x: delivered.x, y: delivered.y });
  }
  if (recordPath) path.push({ x: delivered.x, y: delivered.y });
  const web = linkFaultChains(simCracks);
  return { stones: removeOutOfPlay(simStones), cracks: simCracks, delivered,
    path, hits, newCracks, deflections, deflectPoints, chainEvents,
    maxChain: web.maxChain, linkCount: web.linkCount, seconds: t };
}
