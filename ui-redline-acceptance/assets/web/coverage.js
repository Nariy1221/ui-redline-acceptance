// Shared by the browser, Node comparator and the Mini Program adapter.
function compareCoverage(expected, measured, painted) {
  const sources = { expected, measured, painted };
  for (const [name, ids] of Object.entries(sources)) {
    if (!Array.isArray(ids) || ids.some(id => typeof id !== 'string' || !id)) {
      throw new TypeError('Expected stable string IDs for ' + name);
    }
  }
  const counts = {};
  for (const [name, ids] of Object.entries(sources)) {
    const count = new Map();
    for (const id of ids) count.set(id, (count.get(id) || 0) + 1);
    counts[name] = count;
  }
  const issues = [];
  for (const id of new Set([...expected, ...measured, ...painted])) {
    const e = counts.expected.get(id) || 0;
    const m = counts.measured.get(id) || 0;
    const p = counts.painted.get(id) || 0;
    if (e !== 1 || m !== 1 || p !== 1) {
      issues.push({ id, position: e ? expected.indexOf(id) + 1 : null, expected: e, measured: m, painted: p });
    }
  }
  return { passed: issues.length === 0, total: expected.length, issues };
}
if (typeof module !== 'undefined' && module.exports) module.exports = { compareCoverage };
else globalThis.compareCoverage = compareCoverage;
