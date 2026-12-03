// Compact labels for selected spacing relationships at a vertical review gutter.
function spacingMarks(plan, sample) {
  const checks = new Map(plan.checks.map(check => [check.id, check]));
  const marks = [];
  for (const group of plan.spacingGroups || []) {
    for (const id of group.checks) {
      const check = checks.get(id);
      if (!check || check.operands.length !== 2) throw new Error('Missing spacing check: ' + id);
      const [end, start] = check.operands.map(ref => {
        const [node, field] = ref.split('.');
        return sample.nodes[node]?.[field];
      });
      if (![end, start].every(Number.isFinite)) throw new Error('Missing spacing edge: ' + id);
      const failed = Math.abs(end - start - check.expected) > check.tolerance;
      marks.push({ id, label: group.label, failed, y: (end + start) / 2 + (sample.context.scrollTop || 0) });
    }
  }
  return marks;
}
module.exports = { spacingMarks };
