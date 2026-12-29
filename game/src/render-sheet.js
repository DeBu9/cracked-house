// Rendering the sheet from above: pebbled ice, house rings, granite
// stones with handles, branching crack faults with labels, the brush
// trail, sweepers, and the planner line bending at faults.
import { SHEET } from './stone-physics.js';
import { sweeperBrushes } from './sweep-brush.js';
import { distToButton } from './end-scoring.js';

const TEAM_COLORS = { you: '#d92632', rival: '#f2b705' };
export function teamColor(team) { return TEAM_COLORS[team]; }

function pebbleIce(ctx) {
  const g = ctx.createLinearGradient(0, SHEET.top, 0, SHEET.bottom);
  g.addColorStop(0, '#dceef7'); g.addColorStop(0.5, '#eef7fb'); g.addColorStop(1, '#d4e8f2');
  ctx.fillStyle = g;
  ctx.fillRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  let seed = 42;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 900; i++) {
    ctx.fillRect(SHEET.left + rand() * (SHEET.right - SHEET.left),
      SHEET.top + rand() * (SHEET.bottom - SHEET.top), 2, 2);
  }
  // side boards + rink character
  ctx.fillStyle = '#123a5c';
  ctx.fillRect(SHEET.left - 8, SHEET.top - 10, SHEET.right - SHEET.left + 16, 10);
  ctx.fillRect(SHEET.left - 8, SHEET.bottom, SHEET.right - SHEET.left + 16, 10);
  ctx.fillStyle = '#bfe0f2'; ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('CRACKED HOUSE CURLING CLUB · SHEET 1 · EST. 2026', (SHEET.left + SHEET.right) / 2, SHEET.top - 16 + 14);
}

function sheetLines(ctx) {
  ctx.strokeStyle = 'rgba(30,90,140,0.55)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(SHEET.left, SHEET.centerY); ctx.lineTo(SHEET.right, SHEET.centerY); ctx.stroke();
  ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 6; // hog line
  ctx.beginPath(); ctx.moveTo(SHEET.hogX, SHEET.top); ctx.lineTo(SHEET.hogX, SHEET.bottom); ctx.stroke();
  ctx.fillStyle = '#c0392b'; ctx.font = 'bold 16px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('HOG', SHEET.hogX, SHEET.top + 24);
  ctx.strokeStyle = 'rgba(30,90,140,0.7)'; ctx.lineWidth = 3; // tee + back lines
  for (const x of [SHEET.teeX, SHEET.backX]) {
    ctx.beginPath(); ctx.moveTo(x, SHEET.top); ctx.lineTo(x, SHEET.bottom); ctx.stroke();
  }
  ctx.fillStyle = '#1e5a8c'; ctx.fillText('BACK', SHEET.backX - 6, SHEET.top + 24);
  // hack
  ctx.fillStyle = '#33414e';
  ctx.fillRect(SHEET.hackX - 26, SHEET.centerY - 30, 10, 60);
  ctx.font = 'bold 15px system-ui'; ctx.fillText('HACK', SHEET.hackX - 4, SHEET.centerY + 56);
}

function houseRings(ctx) {
  const { x, y, r } = SHEET.house;
  const rings = [[r, '#2b6cb0'], [r * 0.66, '#ffffff'], [r * 0.38, '#d92632'], [r * 0.14, '#ffffff']];
  for (const [rr, color] of rings) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(20,50,80,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.fillStyle = '#123a5c'; ctx.font = 'bold 17px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('BUTTON', x, y - r - 12);
}

function drawFault(ctx, crack, time, labelled) {
  const fresh = Math.max(0, 1 - (time - crack.born) / 0.8);
  ctx.save();
  ctx.lineCap = 'round';
  for (const pass of [[5, 'rgba(10,60,90,0.30)'], [2.4, '#0b4f6c']]) {
    ctx.strokeStyle = pass[1]; ctx.lineWidth = pass[0] * (0.5 + crack.severity);
    for (const branch of crack.branches) {
      ctx.beginPath();
      branch.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.stroke();
    }
  }
  if (fresh > 0) { // impact flash ring while the fault branches
    ctx.strokeStyle = `rgba(255,255,255,${fresh})`; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(crack.x, crack.y, 18 + (1 - fresh) * crack.radius, 0, Math.PI * 2); ctx.stroke();
  }
  if (labelled) {
    ctx.font = 'bold 19px system-ui'; ctx.textAlign = 'center';
    const label = `⚠ ICE FAULT ${Math.round(crack.severity * 100)}%`;
    const w = ctx.measureText(label).width + 18;
    ctx.fillStyle = 'rgba(8,47,73,0.92)';
    ctx.beginPath(); ctx.roundRect(crack.x - w / 2, crack.y - crack.radius - 38, w, 30, 8); ctx.fill();
    ctx.fillStyle = '#ffe08a'; ctx.fillText(label, crack.x, crack.y - crack.radius - 16);
  }
  ctx.restore();
}

function drawStone(ctx, s, isShot) {
  ctx.save();
  ctx.fillStyle = 'rgba(20,50,80,0.28)';
  ctx.beginPath(); ctx.ellipse(s.x + 4, s.y + 6, SHEET.stoneR, SHEET.stoneR * 0.82, 0, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createRadialGradient(s.x - 6, s.y - 7, 3, s.x, s.y, SHEET.stoneR + 2);
  g.addColorStop(0, '#f4f6f8'); g.addColorStop(0.75, '#9fb2bf'); g.addColorStop(1, '#5d7182');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(s.x, s.y, SHEET.stoneR, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#33414e'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = TEAM_COLORS[s.team];
  ctx.beginPath(); ctx.arc(s.x, s.y, SHEET.stoneR * 0.76, 0, Math.PI * 2); ctx.fill();
  // handle, rotated by spin so curl reads on screen
  ctx.translate(s.x, s.y); ctx.rotate(s.spin || 0);
  ctx.fillStyle = '#20262c';
  ctx.beginPath(); ctx.roundRect(-9, -3.5, 18, 7, 3.5); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (isShot) {
    ctx.strokeStyle = '#0b4f6c'; ctx.lineWidth = 3; ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.arc(s.x, s.y, SHEET.stoneR + 7, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#0b4f6c'; ctx.font = 'bold 16px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('SHOT ROCK', s.x, s.y + SHEET.stoneR + 20);
  }
}

function drawBrushTrail(ctx, trail) {
  for (const p of trail.points) {
    const fade = Math.max(0, 1 - p.age / 26);
    ctx.fillStyle = p.hard ? `rgba(43,108,176,${0.34 * fade})` : `rgba(120,170,205,${0.22 * fade})`;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 15, 9, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (trail.points.length > 4) {
    const mid = trail.points[Math.floor(trail.points.length / 2)];
    ctx.fillStyle = '#1e5a8c'; ctx.font = 'bold 16px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('BRUSH TRAIL', mid.x - 30, mid.y + 42);
  }
}

function drawSweepers(ctx, stone, time) {
  for (const b of sweeperBrushes(stone, time)) {
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.angle);
    ctx.fillStyle = '#7a4a21'; ctx.fillRect(-3.5, -34, 7, 38); // handle
    ctx.fillStyle = '#d92632'; ctx.beginPath(); ctx.roundRect(-17, 2, 34, 13, 5); ctx.fill(); // brush head
    ctx.restore();
  }
  ctx.fillStyle = '#8c1d26'; ctx.font = 'bold 17px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('SWEEP!', stone.x, stone.y - 44);
}

function drawPlanner(ctx, planner) {
  if (!planner || planner.path.length < 2) return;
  ctx.save();
  ctx.strokeStyle = '#7c3aed'; ctx.lineWidth = 5; ctx.setLineDash([13, 9]); ctx.lineCap = 'round';
  ctx.beginPath();
  planner.path.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.stroke(); ctx.setLineDash([]);
  const rest = planner.rest;
  ctx.strokeStyle = '#7c3aed'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(rest.x, rest.y, SHEET.stoneR + 4, 0, Math.PI * 2); ctx.stroke();
  ctx.font = 'bold 21px system-ui'; ctx.textAlign = 'center';
  const note = planner.deflections > 0 ? 'PLANNER LINE BENDS AT THE FAULT ↯' : 'PLANNER LINE';
  const w = ctx.measureText(note).width + 24;
  ctx.fillStyle = 'rgba(76,29,149,0.92)';
  ctx.beginPath(); ctx.roundRect(360 - w / 2, 150, w, 36, 10); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.fillText(note, 360, 176);
  ctx.restore();
}

// view: { scale, cx, cy } camera for close-up screenshot scenes.
export function drawSheet(ctx, state, view = { scale: 1, cx: 509, cy: 396 }) {
  ctx.save();
  ctx.fillStyle = '#0e2c47'; ctx.fillRect(0, 0, 1280, 720);
  ctx.translate(509, 396); ctx.scale(view.scale, view.scale); ctx.translate(-view.cx, -view.cy);
  pebbleIce(ctx);
  sheetLines(ctx);
  houseRings(ctx);
  drawBrushTrail(ctx, state.trail);
  state.cracks.forEach((c, i) => drawFault(ctx, c, state.time, i === state.cracks.length - 1 || state.labelAllFaults));
  drawPlanner(ctx, state.planner);
  const counting = state.stones.filter((s) => distToButton(s) <= SHEET.house.r + SHEET.stoneR)
    .sort((a, b) => distToButton(a) - distToButton(b));
  for (const s of state.stones) drawStone(ctx, s, counting[0] === s);
  if (state.delivering && state.sweeping) drawSweepers(ctx, state.delivering, state.time);
  if (state.aimGuide && !state.delivering) {
    ctx.strokeStyle = 'rgba(217,38,50,0.75)'; ctx.lineWidth = 4; ctx.setLineDash([4, 10]);
    ctx.beginPath(); ctx.moveTo(SHEET.hackX, SHEET.centerY);
    ctx.lineTo(SHEET.hackX + Math.cos(state.aimAngle) * 300, SHEET.centerY + Math.sin(state.aimAngle) * 300);
    ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.restore();
  if (state.banner) { // big legible caption for screenshot scenes / events
    ctx.save();
    ctx.fillStyle = 'rgba(8,47,73,0.93)';
    ctx.beginPath(); ctx.roundRect(36, 606, 940, 92, 14); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 34px system-ui'; ctx.textAlign = 'left';
    ctx.fillText(state.banner.title, 60, 650);
    ctx.fillStyle = '#ffe08a'; ctx.font = 'bold 22px system-ui';
    ctx.fillText(state.banner.sub, 60, 684);
    ctx.restore();
  }
}
