import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';

import * as coverageModule from '../assets/web/coverage.js';
const compareCoverage = coverageModule.default?.compareCoverage ?? globalThis.compareCoverage;
const readJson = async path => JSON.parse((await readFile(path, 'utf8')).replace(/^\uFEFF/, ''));
const isObject = value => value != null && typeof value === 'object' && !Array.isArray(value);

function checkContext(context, actual) {
  for (const [key, value] of Object.entries(context)) {
    if (!['string', 'number', 'boolean'].includes(typeof value) || actual[key] !== value) {
      throw new Error(`Context mismatch: ${key} (expected ${value}, got ${actual[key]})`);
    }
  }
}

function verifyScope(inventory, checks, context) {
  if (inventory === undefined) return { status: 'unverified' };
  if (!isObject(inventory) || typeof inventory.label !== 'string' || !inventory.label.trim() ||
      !isObject(inventory.context) || !Object.keys(inventory.context).length ||
      !Array.isArray(inventory.entries) || !inventory.entries.length) {
    throw new Error('Expected a scope label, matching context and non-empty entries');
  }
  checkContext(inventory.context, context);
  const seen = new Set();
  const results = new Map(checks.map(check => [check.id, check.status]));
  const issues = [];
  let measured = 0;
  let failed = 0;
  for (const entry of inventory.entries) {
    if (!isObject(entry) || typeof entry.id !== 'string' || !entry.id.trim() || seen.has(entry.id) ||
        !Array.isArray(entry.checks) || !entry.checks.length ||
        entry.checks.some(id => typeof id !== 'string' || !id.trim()) ||
        new Set(entry.checks).size !== entry.checks.length) {
      throw new Error('Invalid or duplicate scope entry: ' + entry?.id);
    }
    seen.add(entry.id);
    const unplanned = entry.checks.filter(id => !results.has(id));
    const missing = entry.checks.filter(id => results.get(id) === 'missing');
    if (unplanned.length || missing.length) issues.push({ id: entry.id, unplanned, missing });
    else measured++;
    if (entry.checks.some(id => results.get(id) === 'fail')) failed++;
  }
  return { status: issues.length ? 'incomplete' : 'verified', label: inventory.label,
    expected: inventory.entries.length, measured, failed, issues };
}

try {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { scope: { type: 'string' }, 'require-scope': { type: 'boolean' } },
  });
  if (positionals.length !== 2) {
    throw new Error('Usage: node compare.mjs plan.json sample.json [--scope inventory.json] [--require-scope]');
  }
  const [plan, sample] = await Promise.all(positionals.map(readJson));
  for (const input of [plan, sample]) {
    if (input.version !== 1 || input.unit !== 'css-px' || !isObject(input.context)) {
      throw new Error('Expected schema v1, css-px and a context object');
    }
  }
  checkContext(plan.context, sample.context);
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

  const passedChecks = checks.filter(check => check.status === 'pass').length;
  const geometryPassed = passedChecks === checks.length;
  const coverage = plan.coverage ? compareCoverage(
    plan.coverage.expected, sample.coverage?.measured ?? [], sample.coverage?.painted ?? []
  ) : { passed: null };
  const inventory = values.scope === undefined ? undefined : await readJson(values.scope);
  const scope = verifyScope(inventory, checks, sample.context);
  const fails = !geometryPassed || coverage.passed === false || scope.status === 'incomplete';
  const passed = fails ? false : scope.status === 'verified' ? true : null;
  let summary = scope.status === 'unverified'
    ? `所选检查通过 ${passedChecks}/${checks.length}，范围未核对`
    : `${scope.label}，已测 ${scope.measured}/${scope.expected}，超差 ${scope.failed} 项，检查通过 ${passedChecks}/${checks.length}`;
  if (coverage.passed === false) summary += '，绘制或量测覆盖未通过';
  console.log(JSON.stringify({ passed, summary, geometryPassed, scope, coverage, context: sample.context, checks }, null, 2));
  process.exitCode = fails || (values['require-scope'] && passed !== true) ? 1 : 0;
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
