import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkCoachModel, textProblem, vocabulary, LIMITS } from '../src/check.mjs';

const load = (f) => JSON.parse(readFileSync(new URL(`../examples/${f}`, import.meta.url), 'utf8'));
const paths = (r) => r.problems.map((p) => p.path);

test('the examples pass', () => {
  for (const f of ['club-u14-race.json', 'minimal.json']) assert.deepEqual(checkCoachModel(load(f)).problems, [], f);
});

test('the vocabulary holds no thresholds or teaching text beyond names and definitions', () => {
  const s = JSON.stringify(vocabulary);
  for (const word of ['good', 'bad', 'indicators', 'threshold', 'cue', 'how', 'phrasing']) {
    assert.equal(new RegExp(`"${word}"\\s*:`).test(s), false, word);
  }
  assert.ok(vocabulary.faults.length > 10 && vocabulary.drills.length > 10);
});

test('CM1: unknown keys are refused', () => {
  const m = load('minimal.json');
  assert.deepEqual(paths(checkCoachModel({ ...m, systemPrompt: 'x' })), ['systemPrompt']);
  assert.equal(checkCoachModel([]).ok, false);
});

test('CM2: ids must come from the vocabulary', () => {
  const m = load('club-u14-race.json');
  assert.deepEqual(paths(checkCoachModel({ ...m, priorities: ['made_up'] })), ['priorities[0]']);
  assert.deepEqual(paths(checkCoachModel({ ...m, drills: [{ ...m.drills[0], id: vocabulary.drills[0].id }], drillFor: {}, programs: [] })), ['drills[0].id']);
});

test('CM3: plain one-line text only', () => {
  for (const t of ['see https://x.test', 'a\nb', '<b>x</b>', 'mail a@b.test', 'call 802 555 0100', 'x'.repeat(LIMITS.cue + 1)]) {
    assert.notEqual(textProblem(t, LIMITS.cue), null, t);
  }
  assert.equal(textProblem('Hands forward, eyes ahead.', LIMITS.cue), null);
});

test('CM4: judgeAs one step at most', () => {
  const m = load('minimal.json');
  assert.equal(checkCoachModel({ ...m, judgeAs: { beginner: 'intermediate' } }).ok, true);
  assert.deepEqual(paths(checkCoachModel({ ...m, judgeAs: { beginner: 'racer' } })), ['judgeAs.beginner']);
});
