import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const sourcePath = path.resolve(__dirname, '../src/utils/dashboardData.ts');
const sourceCode = fs.readFileSync(sourcePath, 'utf8');

const transpiled = ts.transpileModule(sourceCode, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2020,
    strict: true,
  },
});

const moduleExports = {};
const loadModule = new Function('exports', transpiled.outputText);
loadModule(moduleExports);

const {
  parseSessionsSummary,
  parseMatchesSummary,
  parseCreditSummary,
  parseExchangesSummary,
  formatDashboardLoadError,
  resolveDisplayStats,
} = moduleExports;

test('parseSessionsSummary preserves API total count while capping preview to 3', () => {
  const payload = {
    count: 7,
    sessions: [
      { _id: '1' },
      { _id: '2' },
      { _id: '3' },
      { _id: '4' },
    ],
  };

  const result = parseSessionsSummary(payload);
  assert.equal(result.total, 7);
  assert.equal(result.preview.length, 3);
  assert.deepEqual(
    result.preview.map((s) => s._id),
    ['1', '2', '3']
  );
});

test('parseSessionsSummary handles missing or empty payloads safely', () => {
  assert.deepEqual(parseSessionsSummary(null), { preview: [], total: 0 });
  assert.deepEqual(parseSessionsSummary({ sessions: [{ _id: 'a' }] }), {
    preview: [{ _id: 'a' }],
    total: 1,
  });
});

test('parseMatchesSummary caps matches to 4 and handles empty data', () => {
  const matches = [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }, { id: 5 }];
  assert.equal(parseMatchesSummary({ matches }).length, 4);
  assert.deepEqual(parseMatchesSummary({}), []);
});

test('parseCreditSummary parses valid payload and provides safe defaults', () => {
  assert.deepEqual(
    parseCreditSummary({
      balance: 85,
      totalEarned: 120,
      totalSpent: 35,
      reputationScore: 142,
    }),
    {
      balance: 85,
      totalEarned: 120,
      totalSpent: 35,
      reputationScore: 142,
    }
  );

  assert.deepEqual(parseCreditSummary({}), {
    balance: 0,
    totalEarned: 0,
    totalSpent: 0,
    reputationScore: 100,
  });
});

test('resolveDisplayStats prefers live creditSummary over cached user fields', () => {
  assert.deepEqual(
    resolveDisplayStats(
      { balance: 95, totalEarned: 100, totalSpent: 5, reputationScore: 130 },
      { credits: 50, reputationScore: 100 }
    ),
    { credits: 95, reputationScore: 130 }
  );

  assert.deepEqual(resolveDisplayStats(null, { credits: 50, reputationScore: 110 }), {
    credits: 50,
    reputationScore: 110,
  });

  assert.deepEqual(resolveDisplayStats(null, null), {
    credits: 0,
    reputationScore: 100,
  });
});

test('parseExchangesSummary filters to pending and accepted exchanges only', () => {
  const result = parseExchangesSummary({
    exchanges: [
      { _id: '1', status: 'pending' },
      { _id: '2', status: 'completed' },
      { _id: '3', status: 'accepted' },
      { _id: '4', status: 'rejected' },
      { _id: '5', status: 'pending' },
      { _id: '6', status: 'accepted' },
      { _id: '7', status: 'cancelled' },
    ],
  });

  assert.equal(result.totalActive, 4);
  assert.equal(result.active.length, 3);
  assert.deepEqual(
    result.active.map((ex) => ex._id),
    ['1', '3', '5']
  );
});

test('formatDashboardLoadError returns null when all sections succeed and formats failures', () => {
  assert.equal(formatDashboardLoadError([]), null);
  assert.equal(
    formatDashboardLoadError(['upcoming sessions', 'credit summary']),
    'Could not load upcoming sessions, credit summary. Please try again.'
  );
});
