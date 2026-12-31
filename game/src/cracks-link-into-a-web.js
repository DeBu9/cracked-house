// Cracks link into a web: the second layer of the hook. One fault kicks
// a stone; faults whose damage zones overlap LINK into a chain (a web),
// and crossing a linked fault kicks far harder and steals more weight.
// The web is not permanent fate: sweep one link's fault polished below
// the link threshold and the chain breaks back into single faults.
export const LINK_MIN_SEVERITY = 0.28; // polish below this and a link snaps

// Two faults link when their damage zones overlap and both are still
// severe enough to hold the connection.
export function faultsLink(a, b) {
  if (a.severity < LINK_MIN_SEVERITY || b.severity < LINK_MIN_SEVERITY) return false;
  const reach = (a.radius + b.radius) * 0.95;
  const dx = a.x - b.x, dy = a.y - b.y;
  return dx * dx + dy * dy < reach * reach;
}

// Recompute every fault's chain: connected components of linked faults.
// Each fault gets chainId, chainSize and stress (summed severity of its
// web). Returns the link pairs (for rendering the glowing web) plus a
// summary. Cheap: a sheet never carries more than a dozen faults.
export function linkFaultChains(cracks) {
  const parent = cracks.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const links = [];
  for (let i = 0; i < cracks.length; i++) {
    for (let j = i + 1; j < cracks.length; j++) {
      if (faultsLink(cracks[i], cracks[j])) {
        links.push([cracks[i], cracks[j]]);
        parent[find(i)] = find(j);
      }
    }
  }
  const groups = new Map();
  cracks.forEach((c, i) => {
    const root = find(i);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(c);
  });
  let maxChain = 0, webs = 0;
  for (const [root, group] of groups) {
    const stress = group.reduce((sum, c) => sum + c.severity, 0);
    for (const c of group) { c.chainId = root; c.chainSize = group.length; c.stress = stress; }
    if (group.length > 1) webs++;
    maxChain = Math.max(maxChain, group.length);
  }
  return { links, maxChain, webs, linkCount: links.length };
}

export function chainSummary(cracks) {
  if (!cracks.length) return { links: [], maxChain: 0, webs: 0, linkCount: 0 };
  return linkFaultChains(cracks);
}

// How much harder a linked fault kicks than a lone fault of the same
// severity: x1 alone, x1.45 in a pair, x1.9 in a triple web, capped.
export function webKickMultiplier(crack) {
  const size = Math.min(4, crack.chainSize || 1);
  return 1 + 0.45 * (size - 1);
}
