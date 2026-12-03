import { readFile } from 'node:fs/promises';

import * as coverageModule from '../assets/web/coverage.js';
const compareCoverage = coverageModule.default?.compareCoverage ?? globalThis.compareCoverage;
const [planPath, samplePath] = process.argv.slice(2);
const readJson = async path => JSON.parse((await readFile(path, 'utf8')).replace(/^\uFEFF/, ''));
const isObject = value => value != null && typeof value === 'object' && !Array.isArray(value);

try {
  if (process.argv.length !== 4) throw new Error('Usage: node compare.mjs plan.json sample.json');
  const plan = await readJson(planPath);
  const sample = await readJson(samplePath);
  for (const input of [plan, sample]) {
    if (input.version !== 1 || input.unit !== 'css-px' || !isObject(input.context)) {
      throw new Error('Expected schema v1, css-px and a context object');
    }
  }
  for (const [key, value] of Object.entries(plan.context)) {
    if (!['string', 'number', 'boolean'].includes(typeof value) || sample.context[key] !== value) {
      throw new Error(`Context mismatch: ${key} (expected ${value}, got ${sample.context[key]})`);
    }
  }
  if (!isObject(sample.nodes) || !Array.isArray(plan.checks) || !plan.checks.length) {
    throw new Error('Expected sample nodes and at least one check');
  }
  for (const axis of ['x', 'y']) {
    if (!Array.isArray(plan.guides?.[axis]) || plan.guides[axis].some(value => !Number.isFinite(value))) {
      throw new Error(`Expected numerical guide positions for ${axis}`);
    }
  }

  const ids = new Set();
  const checks = plan.checks.map(check => {
    const { id, operands, expected, tolerance } = check;
    if (typeof id !== 'string' || !id || ids.has(id)
      || !Array.isArray(operands) || operands.length < 1 || operands.length > 2
      || operands.some(ref => typeof ref !== 'string' || !/^[\w-]+\.[\w-]+$/.test(ref))
      || !Number.isFinite(expected) || !Number.isFinite(tolerance) || tolerance < 0) {
      throw new Error(`Invalid or duplicate check: ${id}`);
    }
    ids.add(id);
    const values = operands.map(ref => {
      const [node, field] = ref.split('.');
      return sample.nodes[node]?.[field];
    });
    const missing = operands.filter((_, index) => !Number.isFinite(values[index]));
    if (missing.length) return { id, status: 'missing', missing, expected, tolerance };
    const actual = values[0] - (values[1] ?? 0);
    const delta = actual - expected;
    return { id, status: Math.abs(delta) <= tolerance ? 'pass' : 'fail', actual, expected, delta, tolerance };
  });

  const geometryPassed = checks.every(check => check.status === 'pass');
  const coverage = plan.coverage ? compareCoverage(
    plan.coverage.expected, sample.coverage?.measured ?? [], sample.coverage?.painted ?? []
  ) : { passed: null };
  const passed = geometryPassed && coverage.passed !== false;
  console.log(JSON.stringify({ passed, geometryPassed, coverage, context: sample.context, checks }, null, 2));
  process.exitCode = passed ? 0 : 1;
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
