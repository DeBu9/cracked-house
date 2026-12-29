// Sweeping: the brush trail, the two sweepers flanking the stone, and
// polishing faults shut. Sweeping cuts friction and straightens curl
// (see stone-physics), so the line visibly bends longer and straighter.
import { polishFaultBySweeping } from './crack-faults.js';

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
// Returns total severity polished away this call (for sound + message).
export function sweepOverFaults(stone, cracks, dt) {
  let polished = 0;
  for (const crack of cracks) {
    if (Math.hypot(stone.x - crack.x, stone.y - crack.y) < crack.radius + 26) {
      polished += polishFaultBySweeping(crack, dt * 0.16);
    }
  }
  return polished;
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
