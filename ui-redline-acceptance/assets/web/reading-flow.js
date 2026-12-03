// flow.items come from the live layout tree in visual order, independently of the plan.
// Each plan entry may declare a pair of semantic anchor keys (globally unique per page).
function auditReadingFlows(flows, plan, tolerance = 1) {
  const observed = [], issues = [];
  if (!flows.length) issues.push({reason: 'no-flows'});
  for (const {scope, axis, items} of flows) {
    const [head, tail] = axis === 'y' ? ['top', 'bottom'] : ['left', 'right'];
    const keys = new Set();
    if (!['x','y'].includes(axis) || items.length < 2) {
      issues.push({scope, reason: 'incomplete-flow'});
      continue;
    }
    for (const node of items) {
      if (!node.key || keys.has(node.key) || !Number.isFinite(node[head]) ||
          !Number.isFinite(node[tail]) || node[tail] < node[head]) {
        issues.push({scope, reason: 'unresolved-anchor', key: node.key});
      }
      keys.add(node.key);
    }
    for (let i = 1; i < items.length; i++) {
      const a = items[i - 1], b = items[i];
      const start = a[tail], end = b[head], distance = end - start;
      if (!(distance > 0)) continue;
      const gap = {scope, axis, from: a.key, fromEdge: tail, to: b.key, toEdge: head, start, end, distance};
      observed.push(gap);
      const matches = plan.filter(p => p.axis === axis && p.pair?.[0] === a.key && p.pair[1] === b.key);
      const reason = !matches.length ? 'missing-registration' : matches.length > 1 ? 'duplicate-registration' :
        !(Math.abs(matches[0].start-start) <= tolerance && Math.abs(matches[0].end-end) <= tolerance) ? 'wrong-edges' : '';
      if (reason) issues.push({...gap, reason});
    }
  }
  return {passed: !issues.length, observed, issues};
}
if (typeof module !== 'undefined' && module.exports) module.exports = {auditReadingFlows};
else globalThis.auditReadingFlows = auditReadingFlows;
