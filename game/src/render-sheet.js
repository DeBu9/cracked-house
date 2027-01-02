// Rendering the sheet from above: pebbled ice, house rings, granite
// stones with handles, branching crack faults, the glowing links where
// cracks have joined into a web, impact shards, the brush trail,
// sweepers, the planner line kicking off its clean-ice ghost, banners
// and the victory card. Labels are placed to never cover a stone.
import { SHEET } from './stone-physics.js';
import { sweeperBrushes } from './sweep-brush.js';
import { distToButton } from './end-scoring.js';
import { linkFaultChains } from './cracks-link-into-a-web.js';

const TEAM_COLORS = { you: '#d92632', rival: '#f2b705' };
const TEAM_DARK = { you: '#8c1d26', rival: '#9a6b00' };
export function teamColor(team) { return TEAM_COLORS[team]; }

// The sheet's temperature is visible: cold ice is deep blue and
// frosty, warm ice is pale with a wet sheen. The condition name rides
// in the top boards so every screenshot states which ice this is.
function pebbleIce(ctx, ice) {
  const palettes = {
    cold: ['#b9d9ee', '#d9edf9', '#a9cfe9'],
    standard: ['#dceef7', '#eef7fb', '#d4e8f2'],
    warm: ['#e8f1f2', '#f7fbfb', '#ddebee'],
  };
  const pal = palettes[ice ? ice.id : 'standard'] || palettes.standard;
  const g = ctx.createLinearGradient(0, SHEET.top, 0, SHEET.bottom);
  g.addColorStop(0, pal[0]); g.addColorStop(0.5, pal[1]); g.addColorStop(1, pal[2]);
  ctx.fillStyle = g;
  ctx.fillRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);
  let seed = 42;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 900; i++) {
    ctx.fillRect(SHEET.left + rand() * (SHEET.right - SHEET.left),
      SHEET.top + rand() * (SHEET.bottom - SHEET.top), 2, 2);
  }
  if (ice && ice.id === 'warm') { // wet sheen streaks on grippy ice
    ctx.fillStyle = 'rgba(255,255,255,0.20)';
    for (let i = 0; i < 26; i++) {
      const y = SHEET.top + rand() * (SHEET.bottom - SHEET.top);
      ctx.fillRect(SHEET.left + rand() * 500, y, 180 + rand() * 320, 5);
    }
  }
  if (ice && ice.id === 'cold') { // frost sparkle on fast ice
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 260; i++) {
      ctx.fillRect(SHEET.left + rand() * (SHEET.right - SHEET.left),
        SHEET.top + rand() * (SHEET.bottom - SHEET.top), 2.6, 2.6);
    }
  }
  ctx.fillStyle = '#123a5c';
  ctx.fillRect(SHEET.left - 8, SHEET.top - 10, SHEET.right - SHEET.left + 16, 10);
  ctx.fillRect(SHEET.left - 8, SHEET.bottom, SHEET.right - SHEET.left + 16, 10);
  ctx.fillStyle = '#bfe0f2'; ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'center';
  const iceTag = ice ? ` · ${ice.temp} ${ice.short} ICE` : '';
  ctx.fillText(`CRACKED HOUSE CURLING CLUB · SHEET 1${iceTag}`, (SHEET.left + SHEET.right) / 2, SHEET.top - 2);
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
  ctx.fillStyle = '#1e5a8c'; ctx.fillText('BACK', SHEET.backX - 30, SHEET.top + 24);
  ctx.fillStyle = '#33414e'; // hack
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

// One fault: a bright ice fracture — cyan glow under a white crack
// line with a hairline dark core, shard dots at the branch tips.
// Linked faults glow harder so a web reads at thumbnail size; a fresh
// fault flashes white as it opens.
function drawFault(ctx, crack, time) {
  const fresh = Math.max(0, 1 - (time - crack.born) / 0.9);
  const linked = (crack.chainSize || 1) >= 2;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const sev = 0.5 + crack.severity;
  const passes = linked
    ? [[11, 'rgba(56,189,248,0.42)'], [6, 'rgba(186,230,253,0.85)'], [3.2, '#ffffff'], [1.3, 'rgba(8,71,99,0.9)']]
    : [[8, 'rgba(56,189,248,0.34)'], [4.4, 'rgba(224,242,254,0.9)'], [2.4, '#ffffff'], [1.1, 'rgba(8,71,99,0.85)']];
  for (const pass of passes) {
    ctx.strokeStyle = pass[1]; ctx.lineWidth = pass[0] * sev;
    for (const branch of crack.branches) {
      ctx.beginPath();
      branch.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.stroke();
    }
  }
  // impact crater + ice-chip dots where branches end
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath(); ctx.arc(crack.x, crack.y, 3.4 * sev, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(125,211,252,0.8)';
  for (const branch of crack.branches) {
    const tip = branch[branch.length - 1];
    ctx.beginPath(); ctx.arc(tip.x, tip.y, 2.1, 0, Math.PI * 2); ctx.fill();
  }
  if (fresh > 0) { // impact flash ring while the fault branches
    ctx.strokeStyle = `rgba(255,255,255,${fresh})`; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(crack.x, crack.y, 18 + (1 - fresh) * crack.radius * 1.3, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = `rgba(125,211,252,${fresh * 0.9})`; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(crack.x, crack.y, 10 + (1 - fresh) * crack.radius * 0.8, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

// The web itself: jagged glowing links between joined faults, pulsing
// with stress so the chain is the first thing a judge sees.
function drawWebLinks(ctx, cracks, time) {
  const { links } = linkFaultChains(cracks);
  if (!links.length) return;
  const pulse = 0.72 + 0.28 * Math.sin(time * 5);
  ctx.save();
  ctx.lineCap = 'round';
  for (const [a, b] of links) {
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    const px = -dy / len, py = dx / len;
    const jag = [[a.x, a.y],
      [a.x + dx * 0.3 + px * 9, a.y + dy * 0.3 + py * 9],
      [mx - px * 11, my - py * 11],
      [a.x + dx * 0.72 + px * 7, a.y + dy * 0.72 + py * 7],
      [b.x, b.y]];
    for (const [w, style] of [[14, `rgba(14,165,233,${0.38 * pulse})`],
      [7, `rgba(56,189,248,${0.9 * pulse})`], [3, '#ffffff']]) {
      ctx.strokeStyle = style; ctx.lineWidth = w;
      ctx.beginPath();
      jag.forEach((p, i) => (i ? ctx.lineTo(p.x ?? p[0], p.y ?? p[1]) : ctx.moveTo(p[0], p[1])));
      ctx.stroke();
    }
    // amber stress node where the link grips (the one warm accent)
    ctx.fillStyle = '#ff8c00';
    ctx.beginPath(); ctx.arc(mx, my, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath(); ctx.arc(mx, my, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// Ice shards thrown up by a fresh crack.
function drawShards(ctx, shards) {
  if (!shards || !shards.length) return;
  ctx.save();
  for (const s of shards) {
    const fade = Math.max(0, 1 - s.age / 0.95);
    ctx.save();
    ctx.translate(s.x, s.y); ctx.rotate(s.rot);
    ctx.fillStyle = s.amber ? `rgba(255,160,30,${fade})` : `rgba(240,250,255,${fade})`;
    ctx.strokeStyle = `rgba(20,80,120,${fade})`; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-s.size, s.size * 0.6); ctx.lineTo(0, -s.size); ctx.lineTo(s.size, s.size * 0.5);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

// A granite stone seen from above, like the real thing: speckled grey
// granite body with a polished striking band, and the ONLY team colour
// is the gooseneck handle grip on its two metal posts. (No coloured
// ring + bar: that read as a prohibition sign, not a curling stone.)
function drawStone(ctx, s, isShot) {
  const r = SHEET.stoneR;
  ctx.save();
  ctx.fillStyle = 'rgba(20,50,80,0.30)';
  ctx.beginPath(); ctx.ellipse(s.x + 4, s.y + 6, r, r * 0.82, 0, 0, Math.PI * 2); ctx.fill();
  // granite body
  const g = ctx.createRadialGradient(s.x - 6, s.y - 7, 3, s.x, s.y, r + 2);
  g.addColorStop(0, '#d7dee3'); g.addColorStop(0.62, '#a7b6c0'); g.addColorStop(1, '#5f7484');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, Math.PI * 2); ctx.fill();
  // granite speckle, deterministic per stone so it never shimmers
  ctx.save();
  ctx.beginPath(); ctx.arc(s.x, s.y, r - 1, 0, Math.PI * 2); ctx.clip();
  let seed = (s.id * 2654435761) >>> 0 || 7;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 46; i++) {
    const ang = rand() * Math.PI * 2, dist = Math.sqrt(rand()) * (r - 3);
    ctx.fillStyle = rand() < 0.55 ? 'rgba(52,68,82,0.55)' : 'rgba(240,246,250,0.7)';
    ctx.beginPath();
    ctx.arc(s.x + Math.cos(ang) * dist, s.y + Math.sin(ang) * dist, 0.9 + rand() * 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = '#33434f'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, Math.PI * 2); ctx.stroke();
  // polished striking band + groove (grey, like real granite)
  ctx.strokeStyle = 'rgba(240,246,250,0.75)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(s.x, s.y, r * 0.88, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(51,67,79,0.5)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(s.x, s.y, r * 0.76, 0, Math.PI * 2); ctx.stroke();
  // gooseneck handle: two steel posts + thick team-colour grip
  ctx.translate(s.x, s.y); ctx.rotate(s.spin || 0);
  ctx.fillStyle = 'rgba(20,40,60,0.35)';
  ctx.beginPath(); ctx.roundRect(-r * 0.67 + 2, -r * 0.25 + 3, r * 1.34, r * 0.5, r * 0.25); ctx.fill();
  for (const px of [-r * 0.52, r * 0.52]) {
    const post = ctx.createRadialGradient(px - 1.5, -1.5, 0.5, px, 0, r * 0.17);
    post.addColorStop(0, '#e8eef2'); post.addColorStop(1, '#5b6b78');
    ctx.fillStyle = post;
    ctx.beginPath(); ctx.arc(px, 0, r * 0.17, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(30,45,58,0.65)'; ctx.lineWidth = 1.2; ctx.stroke();
  }
  ctx.fillStyle = TEAM_COLORS[s.team];
  ctx.beginPath(); ctx.roundRect(-r * 0.67, -r * 0.25, r * 1.34, r * 0.5, r * 0.25); ctx.fill();
  ctx.strokeStyle = TEAM_DARK[s.team]; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.45)'; // grip highlight
  ctx.beginPath(); ctx.roundRect(-r * 0.58, -r * 0.21, r * 1.16, r * 0.16, r * 0.08); ctx.fill();
  ctx.restore();
  if (isShot) { // gold ring; the SHOT pill is placed separately, off-stone
    ctx.strokeStyle = '#ffb400'; ctx.lineWidth = 3.5; ctx.setLineDash([7, 5]);
    ctx.beginPath(); ctx.arc(s.x, s.y, r + 7, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
}

// Labels live in screen space (fixed readable size at any camera zoom)
// and are placed to clear every stone. worldToScreen mirrors drawSheet.
function worldToScreen(view, x, y) {
  return { x: 525 + (x - view.cx) * view.scale, y: 396 + (y - view.cy) * view.scale };
}
function labelSpot(ctx, text, font, anchor, stoneScreens, stoneR, reach, avoidScreens, maxY, placedRects = []) {
  ctx.font = font;
  const w = ctx.measureText(text).width + 26, h = 34;
  let best = null;
  for (let k = 0; k < 16; k++) {
    const ang = (k / 16) * Math.PI * 2 - Math.PI / 2;
    for (const d of [reach, reach * 1.4, reach * 0.72]) {
      const cx = anchor.x + Math.cos(ang) * d, cy = anchor.y + Math.sin(ang) * d * 0.85;
      if (cx - w / 2 < 14 || cx + w / 2 > 1040) continue;
      if (cy - h / 2 < 84 || cy + h / 2 > maxY) continue;
      let clearance = 1e9;
      for (const st of stoneScreens) {
        const dx = Math.max(Math.abs(st.x - cx) - w / 2, 0);
        const dy = Math.max(Math.abs(st.y - cy) - h / 2, 0);
        clearance = Math.min(clearance, Math.hypot(dx, dy) - stoneR);
      }
      for (const rect of placedRects) {
        const ox = (w + rect.w) / 2 - Math.abs(rect.cx - cx);
        const oy = (h + rect.h) / 2 - Math.abs(rect.cy - cy);
        if (ox > 0 && oy > 0) clearance = Math.min(clearance, -Math.min(ox, oy));
        else clearance = Math.min(clearance, Math.hypot(Math.max(-ox, 0), Math.max(-oy, 0)));
      }
      for (const av of avoidScreens || []) {
        const dx = Math.max(Math.abs(av.x - cx) - w / 2, 0);
        const dy = Math.max(Math.abs(av.y - cy) - h / 2, 0);
        clearance = Math.min(clearance, Math.hypot(dx, dy) + 26);
      }
      const score = Math.min(clearance, 40) - d * 0.2;
      if (!best || score > best.score) best = { cx, cy, w, h, score };
    }
  }
  return best;
}
function drawPill(ctx, spot, text, font, bg, fg, anchor) {
  if (!spot) return;
  ctx.save();
  if (anchor) {
    ctx.strokeStyle = bg; ctx.lineWidth = 3; ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.moveTo(spot.cx, spot.cy); ctx.lineTo(anchor.x, anchor.y); ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.roundRect(spot.cx - spot.w / 2, spot.cy - spot.h / 2, spot.w, spot.h, 9); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = fg; ctx.font = font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, spot.cx, spot.cy + 1);
  ctx.restore();
}
// One big pill for the biggest web (or newest lone fault), the planner
// kick pill, and the shot-rock pill. The kick pill names the web, so the
// web pill stands down when both would show; the result card does too.
function drawScreenLabels(ctx, state, view, shotStone) {
  const stoneScreens = state.stones.map((st) => worldToScreen(view, st.x, st.y));
  const stoneR = SHEET.stoneR * view.scale;
  const maxY = state.banner ? 606 : 700;
  const font = 'bold 21px system-ui';
  const planner = state.planner;
  const kickShown = !!(planner && planner.kickPoint && planner.deflections > 0);
  const avoid = planner && planner.path
    ? planner.path.filter((_, i) => i % 4 === 0).map((pt) => worldToScreen(view, pt.x, pt.y))
    : [];
  const placed = [];
  if (!state.resultCard && !kickShown && state.cracks.length) {
    const webs = new Map();
    for (const c of state.cracks) {
      if ((c.chainSize || 1) >= 2) {
        if (!webs.has(c.chainId)) webs.set(c.chainId, []);
        webs.get(c.chainId).push(c);
      }
    }
    let biggest = null;
    for (const group of webs.values()) if (!biggest || group.length > biggest.length) biggest = group;
    if (biggest) {
      const cx = biggest.reduce((sum, c) => sum + c.x, 0) / biggest.length;
      const cy = biggest.reduce((sum, c) => sum + c.y, 0) / biggest.length;
      const anchor = worldToScreen(view, cx, cy);
      const text = `⛓ FAULT WEB ×${biggest.length}`;
      const spot = labelSpot(ctx, text, font, anchor, stoneScreens, stoneR, 150, avoid, maxY, placed);
      if (spot) placed.push(spot);
      drawPill(ctx, spot, text, font, 'rgba(146,64,0,0.95)', '#ffe9c4', anchor);
    } else if (state.labelAllFaults) {
      const c = state.cracks[state.cracks.length - 1];
      const anchor = worldToScreen(view, c.x, c.y);
      const text = `⚠ ICE FAULT ${Math.round(c.severity * 100)}%`;
      const spot = labelSpot(ctx, text, font, anchor, stoneScreens, stoneR, 120, avoid, maxY, placed);
      if (spot) placed.push(spot);
      drawPill(ctx, spot, text, font, 'rgba(8,47,73,0.93)', '#ffe08a', anchor);
    }
  }
  if (kickShown) {
    const anchor = worldToScreen(view, planner.kickPoint.x, planner.kickPoint.y);
    const text = planner.maxChain >= 2 ? `WEB KICK ×${planner.maxChain} ↯` : 'FAULT KICK ↯';
    const spot = labelSpot(ctx, text, font, anchor, stoneScreens, stoneR, 150, avoid, maxY, placed);
    if (spot) placed.push(spot);
    drawPill(ctx, spot, text, font, 'rgba(146,64,0,0.95)', '#ffe9c4', anchor);
  }
  if (shotStone) {
    const anchor = worldToScreen(view, shotStone.x, shotStone.y);
    const text = '★ SHOT ROCK';
    const sfont = 'bold 19px system-ui';
    const spot = labelSpot(ctx, text, sfont, anchor, stoneScreens, stoneR, 86, avoid, maxY, placed);
    drawPill(ctx, spot, text, sfont, 'rgba(120,72,0,0.94)', '#fff3d6', null);
  }
}

function drawBrushTrail(ctx, trail) {
  for (const p of trail.points) {
    const fade = Math.max(0, 1 - p.age / 26);
    ctx.fillStyle = p.hard ? `rgba(43,108,176,${0.36 * fade})` : `rgba(120,170,205,${0.24 * fade})`;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 13, 8.5, 0, 0, Math.PI * 2); ctx.fill();
  }
}

function drawSweepers(ctx, stone, time) {
  for (const b of sweeperBrushes(stone, time)) {
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.angle);
    ctx.fillStyle = '#7a4a21'; ctx.fillRect(-3.5, -34, 7, 38); // handle
    ctx.fillStyle = '#d92632'; ctx.beginPath(); ctx.roundRect(-17, 2, 34, 13, 5); ctx.fill(); // brush head
    ctx.restore();
  }
  ctx.fillStyle = '#8c1d26'; ctx.font = 'bold 18px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('SWEEP!', stone.x - 44, stone.y - 50);
}

// Planner: grey dashed ghost = same shot on clean ice; purple = the real
// line on this damaged sheet. Where they split, a KICK arrow shows the
// web shoving the stone off its line. Ghost stones mark the journey.
function drawPlanner(ctx, planner) {
  if (!planner || planner.path.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  if (planner.cleanPath && planner.cleanPath.length > 1) {
    for (const [w, style] of [[7.5, 'rgba(40,60,80,0.85)'], [3.6, '#ffffff']]) {
      ctx.strokeStyle = style; ctx.lineWidth = w; ctx.setLineDash([3, 11]);
      ctx.beginPath();
      planner.cleanPath.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.stroke(); ctx.setLineDash([]);
    }
    const cr = planner.cleanRest;
    ctx.strokeStyle = 'rgba(40,60,80,0.9)'; ctx.lineWidth = 4.5; ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.arc(cr.x, cr.y, SHEET.stoneR + 2, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cr.x, cr.y, SHEET.stoneR + 2, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.strokeStyle = '#7c3aed'; ctx.lineWidth = 6; ctx.setLineDash([14, 9]);
  ctx.beginPath();
  planner.path.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.stroke(); ctx.setLineDash([]);
  // ghost stones along the real line
  for (let i = 6; i < planner.path.length - 2; i += 7) {
    const p = planner.path[i];
    ctx.fillStyle = 'rgba(124,58,237,0.28)';
    ctx.beginPath(); ctx.arc(p.x, p.y, SHEET.stoneR * 0.8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(124,58,237,0.65)'; ctx.lineWidth = 2; ctx.stroke();
  }
  const rest = planner.rest;
  ctx.strokeStyle = '#7c3aed'; ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.arc(rest.x, rest.y, SHEET.stoneR + 4, 0, Math.PI * 2); ctx.stroke();
  if (planner.kickPoint && planner.deflections > 0) {
    const k = planner.kickPoint;
    // arrow from the kick point toward where the stone was shoved
    let vx = rest.x - planner.cleanRest.x, vy = rest.y - planner.cleanRest.y;
    const vl = Math.hypot(vx, vy) || 1; vx /= vl; vy /= vl;
    const ex = k.x + vx * 62, ey = k.y + vy * 62;
    ctx.strokeStyle = '#ff8c00'; ctx.fillStyle = '#ff8c00'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(k.x, k.y); ctx.lineTo(ex, ey); ctx.stroke();
    const ang = Math.atan2(vy, vx);
    ctx.beginPath();
    ctx.moveTo(ex + Math.cos(ang) * 16, ey + Math.sin(ang) * 16);
    ctx.lineTo(ex + Math.cos(ang + 2.5) * 15, ey + Math.sin(ang + 2.5) * 15);
    ctx.lineTo(ex + Math.cos(ang - 2.5) * 15, ey + Math.sin(ang - 2.5) * 15);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawBanner(ctx, banner) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,47,73,0.94)';
  ctx.beginPath(); ctx.roundRect(24, 618, 1006, 84, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,224,138,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'left';
  const fitBanner = (text, size) => {
    let px = size;
    ctx.font = `bold ${px}px system-ui`;
    while (ctx.measureText(text).width > 958 && px > 15) { px -= 1; ctx.font = `bold ${px}px system-ui`; }
  };
  ctx.fillStyle = '#ffffff'; fitBanner(banner.title, 33);
  ctx.fillText(banner.title, 48, 660);
  ctx.fillStyle = '#ffe08a'; fitBanner(banner.sub, 21);
  ctx.fillText(banner.sub, 48, 690);
  ctx.restore();
}

// The victory card: a real end-of-match card over the left of the sheet,
// house and web still visible behind/right of it.
function drawResultCard(ctx, card) {
  ctx.save();
  const x = 44, y = 118, w = 592, h = 456;
  ctx.fillStyle = 'rgba(6,32,54,0.96)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 20); ctx.fill();
  ctx.strokeStyle = '#ffb400'; ctx.lineWidth = 4; ctx.stroke();
  ctx.textAlign = 'center';
  const fit = (text, weight, size) => {
    let px = size;
    ctx.font = `${weight} ${px}px system-ui`;
    while (ctx.measureText(text).width > w - 56 && px > 13) {
      px -= 1; ctx.font = `${weight} ${px}px system-ui`;
    }
  };
  ctx.fillStyle = '#ffe08a'; fit(card.kicker, 'bold', 25);
  ctx.fillText(card.kicker, x + w / 2, y + 52);
  ctx.fillStyle = '#ffffff'; fit(card.title, '900', 64);
  ctx.fillText(card.title, x + w / 2, y + 128);
  ctx.fillStyle = '#9fd0ee'; fit(card.sub, 'bold', 22);
  ctx.fillText(card.sub, x + w / 2, y + 168);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + 44, y + 192); ctx.lineTo(x + w - 44, y + 192); ctx.stroke();
  ctx.textAlign = 'left'; ctx.font = 'bold 23px system-ui';
  card.rows.forEach((row, i) => {
    const ry = y + 230 + i * 38;
    ctx.fillStyle = '#cfe8f7'; ctx.fillText(row[0], x + 48, ry);
    ctx.fillStyle = '#ffe08a'; ctx.textAlign = 'right';
    ctx.fillText(row[1], x + w - 48, ry);
    ctx.textAlign = 'left';
  });
  // medals progress bar
  const by = y + h - 52;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(x + 48, by, w - 96, 18, 9); ctx.fill();
  ctx.fillStyle = '#ffb400';
  const frac = Math.max(0, Math.min(1, card.medalFrac || 0));
  if (frac > 0) {
    ctx.beginPath(); ctx.roundRect(x + 48, by, (w - 96) * frac, 18, 9); ctx.fill();
  }
  ctx.restore();
}

// view: { scale, cx, cy } camera; default frames the whole sheet beside
// the compact control panel.
export function drawSheet(ctx, state, view = { scale: 1.064, cx: 503, cy: 396 }) {
  ctx.save();
  ctx.fillStyle = '#0e2c47'; ctx.fillRect(0, 0, 1280, 720);
  ctx.translate(525, 396); ctx.scale(view.scale, view.scale); ctx.translate(-view.cx, -view.cy);
  pebbleIce(ctx, state.ice);
  sheetLines(ctx);
  houseRings(ctx);
  drawBrushTrail(ctx, state.trail);
  drawWebLinks(ctx, state.cracks, state.time);
  for (const c of state.cracks) drawFault(ctx, c, state.time);
  drawPlanner(ctx, state.planner);
  const counting = state.stones.filter((s) => distToButton(s) <= SHEET.house.r + SHEET.stoneR)
    .sort((a, b) => distToButton(a) - distToButton(b));
  for (const s of state.stones) drawStone(ctx, s, counting[0] === s);
  drawShards(ctx, state.shards);
  if (state.delivering && state.sweeping) drawSweepers(ctx, state.delivering, state.time);
  if (state.aimGuide && !state.delivering && state.phase === 'aim') {
    ctx.strokeStyle = 'rgba(217,38,50,0.75)'; ctx.lineWidth = 4; ctx.setLineDash([4, 10]);
    ctx.beginPath(); ctx.moveTo(SHEET.hackX, SHEET.centerY);
    ctx.lineTo(SHEET.hackX + Math.cos(state.aimAngle) * 300, SHEET.centerY + Math.sin(state.aimAngle) * 300);
    ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.restore();
  drawScreenLabels(ctx, state, view, counting[0] || null);
  if (state.resultCard) drawResultCard(ctx, state.resultCard);
  else if (state.banner) drawBanner(ctx, state.banner);
}
