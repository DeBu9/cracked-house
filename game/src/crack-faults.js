// Crack faults: the hook. Hard take-outs crack the ice at the impact
// point; the fault stays for the whole match, deflects later stones that
// cross it, and can be polished partly shut by sweeping hard over it.
// Faults that overlap link into a web (cracks-link-into-a-web.js) and
// kick far harder than a lone fault.
import { webKickMultiplier } from './cracks-link-into-a-web.js';

export const CRACK_IMPACT_SPEED = 150; // closing speed that starts a fault

function seededRandom(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

// A fault is a branching polyline fan from the impact point. Severity
// (0..1) grows with impact speed and drives deflection strength.
export function makeCrackFault(x, y, impactSpeed, impactAngle, seed) {
  const severity = Math.min(1, 0.35 + (impactSpeed - CRACK_IMPACT_SPEED) / 380);
  const rand = seededRandom(seed);
  const branches = [];
  const branchCount = 7 + Math.round(severity * 5);
  for (let i = 0; i < branchCount; i++) {
    const base = impactAngle + (rand() - 0.5) * 2.4 + (i / branchCount) * Math.PI * 2;
    const points = [{ x, y }];
    let px = x, py = y, ang = base;
    // Short, sharply kinked segments: a fracture starburst, not a twig.
    const segs = 3 + Math.floor(rand() * 3);
    for (let j = 0; j < segs; j++) {
      const len = (7 + rand() * 13) * (0.55 + severity * 0.7);
      ang += (rand() - 0.5) * 1.25;
      px += Math.cos(ang) * len; py += Math.sin(ang) * len;
      points.push({ x: px, y: py });
      if (rand() < 0.6) { // hairline side-fracture off the main crack
        const ta = ang + (rand() < 0.5 ? 0.9 : -0.9);
        const mx = px + Math.cos(ta) * len * 0.4, my = py + Math.sin(ta) * len * 0.4;
        points.push({ x: mx, y: my });
        points.push({ x: mx + Math.cos(ta + 0.7) * len * 0.3, y: my + Math.sin(ta + 0.7) * len * 0.3 });
        points.push({ x: px, y: py });
      }
    }
    branches.push(points);
  }
  return {
    x, y, severity, angle: impactAngle, branches,
    radius: 30 + severity * 36, born: 0, polished: 0, id: seed,
    chainId: -1, chainSize: 1, stress: severity,
  };
}

// When a moving stone crosses a fault, the fault kicks it sideways along
// the fault angle and steals speed. A fault linked into a web reaches
// further, kicks up to ~2.35x harder and steals more weight: the web
// kicks back. Returns true if it deflected.
export function deflectStoneAtFault(stone, crack) {
  const web = webKickMultiplier(crack);
  const reach = crack.radius + (Math.min(4, crack.chainSize || 1) - 1) * 10;
  const dx = stone.x - crack.x, dy = stone.y - crack.y;
  if (dx * dx + dy * dy > reach * reach) return false;
  // One kick per fault per stone: crossing a triple web can mean three
  // kicks, but no fault ever machine-guns a slow stone stuck on it.
  if (stone.kickedByFaultIds && stone.kickedByFaultIds.includes(crack.id)) return false;
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed < 24) return false;
  const side = Math.sign(Math.sin(crack.angle) * stone.vx - Math.cos(crack.angle) * stone.vy) || 1;
  const kick = (0.05 + crack.severity * 0.16) * web * side; // radians of deflection
  const cos = Math.cos(kick), sin = Math.sin(kick);
  const vx = stone.vx * cos - stone.vy * sin;
  const vy = stone.vx * sin + stone.vy * cos;
  const keep = 1 - crack.severity * 0.10 - (web - 1) * 0.04; // fault steals weight
  stone.vx = vx * keep; stone.vy = vy * keep;
  stone.lastFaultId = crack.id; stone.faultCooldown = 1.2;
  if (stone.kickedByFaultIds) stone.kickedByFaultIds.push(crack.id);
  stone.deflectedByFault = (stone.deflectedByFault || 0) + 1;
  return true;
}

// Sweeping hard over a fault polishes it partly shut: severity falls,
// so later stones deflect less. Never fully heals during a match.
export function polishFaultBySweeping(crack, amount) {
  const before = crack.severity;
  crack.severity = Math.max(0.12, crack.severity - amount);
  crack.polished += before - crack.severity;
  return before - crack.severity;
}

export function faultNearHouse(crack, house) {
  return Math.hypot(crack.x - house.x, crack.y - house.y) < house.r + 90;
}
