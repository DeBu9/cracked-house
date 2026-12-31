// Sweeping: the brush trail, the two sweepers flanking the stone, and
// polishing faults shut. Sweeping cuts friction and straightens curl
// (see stone-physics), so the line visibly bends longer and straighter.
// Polishing a linked fault below the link threshold BREAKS the web.
import { polishFaultBySweeping } from './crack-faults.js';
import { linkFaultChains } from './cracks-link-into-a-web.js';

export class BrushTrail {
  constructor() { this.points = []; }
  add(x, y, hard) {
    const last = this.points[this.points.length - 1];
    if (!last || Math.hypot(x - last.x, y - last.y) > 7) {
      this.points.push({ x, y, hard: !!hard, age: 0 });
    }
    if (this.points.length > 260) this.points.shift();
  }
  age(dt) {
    for (const p of this.points) p.age += dt;
    this.points = this.points.filter((p) => p.age < 26);
  }
  clear() { this.points = []; }
}

// While the brush is down near a fault, the fault polishes partly shut.
// Returns severity polished away plus whether that polishing snapped a
// web link (the biggest chain shrank) — sweeping is how you break a web.
export function sweepOverFaults(stone, cracks, dt) {
  const before = linkFaultChains(cracks).maxChain;
  let polished = 0;
  for (const crack of cracks) {
    if (Math.hypot(stone.x - crack.x, stone.y - crack.y) < crack.radius + 26) {
      polished += polishFaultBySweeping(crack, dt * 0.16);
    }
  }
  const after = polished > 0 ? linkFaultChains(cracks).maxChain : before;
  return { polished, brokeWeb: before >= 2 && after < before, maxChain: after };
}

// Sweeper brush positions: two brushes working just ahead of the stone.
export function sweeperBrushes(stone, time) {
  const speed = Math.hypot(stone.vx, stone.vy) || 1;
  const fx = stone.vx / speed, fy = stone.vy / speed;
  const px = -fy, py = fx;
  const scrub = Math.sin(time * 26) * 9;
  return [1, -1].map((side) => ({
    x: stone.x + fx * 30 + px * side * 20 + px * scrub * side,
    y: stone.y + fy * 30 + py * side * 20 + py * scrub * side,
    angle: Math.atan2(fy, fx),
  }));
}
