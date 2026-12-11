import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const sourcePath = path.resolve(__dirname, '../src/utils/skillValidation.ts');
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

const { validateSkillEntry, getSkillApiError } = moduleExports;

test('accepts a valid skill entry and collapses extra whitespace', () => {
  const result = validateSkillEntry(
    { name: '  TypeScript   Basics  ', category: 'Programming', level: 'Intermediate' },
    [{ name: 'React', category: 'Programming', level: 'Advanced' }]
  );

  assert.equal(result.valid, true);
  assert.deepEqual(result.skill, {
    name: 'TypeScript Basics',
    category: 'Programming',
    level: 'Intermediate',
  });
});

test('rejects empty, short, or overly long skill names', () => {
  const emptyRes = validateSkillEntry(
    { name: '   ', category: 'Programming', level: 'Beginner' },
    []
  );
  assert.equal(emptyRes.valid, false);
  assert.equal(emptyRes.error, 'Skill name is required.');

  const shortRes = validateSkillEntry(
    { name: 'C', category: 'Programming', level: 'Beginner' },
    []
  );
  assert.equal(shortRes.valid, false);
  assert.match(shortRes.error, /at least 2 characters/);

  const longRes = validateSkillEntry(
    { name: 'A'.repeat(61), category: 'Programming', level: 'Beginner' },
    []
  );
  assert.equal(longRes.valid, false);
  assert.match(longRes.error, /60 characters or fewer/);
});

test('prevents duplicate skills case-insensitively with normalized spacing', () => {
  const existing = [{ name: 'React JS', category: 'Programming', level: 'Expert' }];

  const dupRes = validateSkillEntry(
    { name: '  react   js ', category: 'Programming', level: 'Beginner' },
    existing
  );

  assert.equal(dupRes.valid, false);
  assert.equal(dupRes.error, '"react js" is already in this skill list.');
});

test('rejects invalid category or experience level', () => {
  const badCategory = validateSkillEntry(
    { name: 'Python', category: 'UnknownCategory', level: 'Beginner' },
    []
  );
  assert.equal(badCategory.valid, false);
  assert.equal(badCategory.error, 'Please select a valid skill category.');

  const badLevel = validateSkillEntry(
    { name: 'Python', category: 'Programming', level: 'Master' },
    []
  );
  assert.equal(badLevel.valid, false);
  assert.equal(badLevel.error, 'Please select a valid experience level.');
});

test('getSkillApiError extracts server error message or uses fallback', () => {
  const axiosErr = { response: { data: { message: 'Skill list limit exceeded.' } } };
  assert.equal(getSkillApiError(axiosErr, 'Fallback'), 'Skill list limit exceeded.');

  const stdErr = new Error('Network timeout');
  assert.equal(getSkillApiError(stdErr, 'Fallback'), 'Network timeout');

  assert.equal(getSkillApiError(null, 'Failed to add skill.'), 'Failed to add skill.');
});
