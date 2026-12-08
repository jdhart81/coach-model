// Checks a FallLineIQ coach model file (format v1). No dependencies.
//
//   node src/check.mjs my-model.json
//
// The same rules run again on FallLineIQ's server when a model is published.
//  CM1 Only the format's keys are allowed; the file is data, never instructions.
//  CM2 Fault ids, drill ids, levels and languages come from vocabulary/vocabulary.json; your own drill ids are
//      unique, do not reuse a FallLineIQ drill id, and each drill fixes at least one fault.
//  CM3 Text is one plain line within its limit: no links, markup, email addresses or phone numbers.
//  CM4 judgeAs moves a level by one step at most.
//  CM5 Size limits (below).
//  CM6 Every problem comes back with the path of the field and plain words, so an agent can fix it.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const vocabulary = JSON.parse(readFileSync(new URL('../vocabulary/vocabulary.json', import.meta.url), 'utf8'));

export const FORMAT_VERSION = 1;
export const LIMITS = Object.freeze({
  cue: 160, how: 600, name: 60, note: 280, drills: 40, drillFixes: 8, programs: 12, weeks: 26, weekItems: 8, fileChars: 64 * 1024,
});

const LEVELS = vocabulary.levels;
const FAULTS = new Set(vocabulary.faults.map((f) => f.id));
const DRILLS = new Set(vocabulary.drills.map((d) => d.id));
const OWN_DRILL_ID = /^[a-z0-9][a-z0-9-]{1,39}$/;

const isObj = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const isLevel = (v) => LEVELS.includes(v);

const LINK = /(https?:|www\.|\b[\w-]+\.(com|org|net|io|ca|fr|de|ch|at|co|app|ly|me)\b)/i;
const MARKUP = /[<>`{}[\]\\]|\*\*|__/;
const EMAIL = /\S@\S/;
const PHONE = /(\+?\d[\d\s().-]{7,}\d)/;
const CONTROL = new RegExp('[\\u0000-\\u001f\\u007f\\u2028\\u2029]');

/** CM3: the problem with one line of text, or null. */
export function textProblem(v, max) {
  if (typeof v !== 'string') return 'must be text';
  if (v !== v.trim() || !v) return 'must not be empty or start or end with a space';
  if (v.length > max) return `is ${v.length} characters; the most is ${max}`;
  if (CONTROL.test(v)) return 'must be one line with no control characters';
  if (LINK.test(v)) return 'must not contain a link';
  if (EMAIL.test(v)) return 'must not contain an email address';
  if (PHONE.test(v)) return 'must not contain a phone number';
  if (MARKUP.test(v)) return 'must be plain words, no markup or brackets';
  return null;
}

/** CM1-CM6. `raw` is the parsed JSON; pass the text's length to check the file size. */
export function checkCoachModel(raw, textLength) {
  const problems = [];
  const bad = (path, problem) => problems.push({ path, problem });
  if (textLength !== undefined && textLength > LIMITS.fileChars) bad('', `the file is ${textLength} characters; the most is ${LIMITS.fileChars}`);
  if (!isObj(raw)) return { ok: false, problems: [...problems, { path: '', problem: 'must be one JSON object' }] };
  const keys = (o, path, allowed) => {
    for (const k of Object.keys(o)) if (!allowed.includes(k)) bad(path ? `${path}.${k}` : k, `is not part of the format (allowed: ${allowed.join(', ')})`);
  };
  const text = (v, path, max) => { const p = textProblem(v, max); if (p) bad(path, p); };
  const faults = (v, path, max) => {
    if (!Array.isArray(v)) { bad(path, 'must be a list of fault ids'); return; }
    if (v.length > max) bad(path, `has ${v.length} entries; the most is ${max}`);
    v.forEach((f, i) => { if (!FAULTS.has(f)) bad(`${path}[${i}]`, `"${String(f)}" is not a fault id in the vocabulary`); });
    if (new Set(v).size !== v.length) bad(path, 'lists a fault more than once');
  };

  keys(raw, '', ['formatVersion', 'name', 'language', 'track', 'priorities', 'judgeAs', 'cues', 'drills', 'drillFor', 'programs']);
  if (raw.formatVersion !== FORMAT_VERSION) bad('formatVersion', `must be ${FORMAT_VERSION}`);
  text(raw.name, 'name', LIMITS.name);
  if (!vocabulary.languages.includes(raw.language)) bad('language', `must be one of ${vocabulary.languages.join(', ')}`);
  if (raw.track !== undefined && !vocabulary.tracks.includes(raw.track)) bad('track', `must be one of ${vocabulary.tracks.join(', ')}`);
  if (raw.priorities !== undefined) faults(raw.priorities, 'priorities', FAULTS.size);

  if (raw.judgeAs !== undefined) {
    if (!isObj(raw.judgeAs)) bad('judgeAs', 'must be an object of level: level');
    else for (const [from, to] of Object.entries(raw.judgeAs)) {
      if (!isLevel(from)) bad(`judgeAs.${from}`, `"${from}" is not a level (${LEVELS.join(', ')})`);
      else if (!isLevel(to)) bad(`judgeAs.${from}`, `"${String(to)}" is not a level (${LEVELS.join(', ')})`);
      else if (Math.abs(LEVELS.indexOf(from) - LEVELS.indexOf(to)) > 1) bad(`judgeAs.${from}`, 'can move a level by one step at most');
    }
  }

  if (raw.cues !== undefined) {
    if (!isObj(raw.cues)) bad('cues', 'must be an object of fault id: wording');
    else for (const [fault, set] of Object.entries(raw.cues)) {
      const path = `cues.${fault}`;
      if (!FAULTS.has(fault)) { bad(path, `"${fault}" is not a fault id in the vocabulary`); continue; }
      if (!isObj(set) || !Object.keys(set).length) { bad(path, 'must be an object with "default" and/or level wordings'); continue; }
      for (const [who, words] of Object.entries(set)) {
        if (who !== 'default' && !isLevel(who)) bad(`${path}.${who}`, `"${who}" is not "default" or a level`);
        else text(words, `${path}.${who}`, LIMITS.cue);
      }
    }
  }

  const ownIds = new Set();
  if (raw.drills !== undefined) {
    if (!Array.isArray(raw.drills)) bad('drills', 'must be a list');
    else {
      if (raw.drills.length > LIMITS.drills) bad('drills', `has ${raw.drills.length} drills; the most is ${LIMITS.drills}`);
      raw.drills.forEach((d, i) => {
        const path = `drills[${i}]`;
        if (!isObj(d)) { bad(path, 'must be an object'); return; }
        keys(d, path, ['id', 'name', 'how', 'fixes', 'minLevel']);
        if (typeof d.id !== 'string' || !OWN_DRILL_ID.test(d.id)) bad(`${path}.id`, 'must be 2-40 lowercase letters, digits or hyphens');
        else if (DRILLS.has(d.id)) bad(`${path}.id`, `"${d.id}" is already a FallLineIQ drill; choose another id`);
        else if (ownIds.has(d.id)) bad(`${path}.id`, `"${d.id}" is used twice`);
        else ownIds.add(d.id);
        text(d.name, `${path}.name`, LIMITS.name);
        text(d.how, `${path}.how`, LIMITS.how);
        faults(d.fixes, `${path}.fixes`, LIMITS.drillFixes);
        if (Array.isArray(d.fixes) && !d.fixes.length) bad(`${path}.fixes`, 'must name at least one fault the drill fixes');
        if (d.minLevel !== undefined && !isLevel(d.minLevel)) bad(`${path}.minLevel`, `must be one of ${LEVELS.join(', ')}`);
      });
    }
  }
  const knownDrill = (id) => typeof id === 'string' && (ownIds.has(id) || DRILLS.has(id));

  if (raw.drillFor !== undefined) {
    if (!isObj(raw.drillFor)) bad('drillFor', 'must be an object of fault id: drill id');
    else for (const [fault, id] of Object.entries(raw.drillFor)) {
      if (!FAULTS.has(fault)) bad(`drillFor.${fault}`, `"${fault}" is not a fault id in the vocabulary`);
      else if (!knownDrill(id)) bad(`drillFor.${fault}`, `"${String(id)}" is not one of your drills or a FallLineIQ drill id`);
    }
  }

  if (raw.programs !== undefined) {
    if (!Array.isArray(raw.programs)) bad('programs', 'must be a list');
    else {
      if (raw.programs.length > LIMITS.programs) bad('programs', `has ${raw.programs.length} programs; the most is ${LIMITS.programs}`);
      raw.programs.forEach((p, i) => {
        const path = `programs[${i}]`;
        if (!isObj(p)) { bad(path, 'must be an object'); return; }
        keys(p, path, ['name', 'weeks']);
        text(p.name, `${path}.name`, LIMITS.name);
        if (!Array.isArray(p.weeks) || !p.weeks.length) { bad(`${path}.weeks`, 'must be a list of at least one week'); return; }
        if (p.weeks.length > LIMITS.weeks) bad(`${path}.weeks`, `has ${p.weeks.length} weeks; the most is ${LIMITS.weeks}`);
        p.weeks.forEach((w, j) => {
          const wp = `${path}.weeks[${j}]`;
          if (!isObj(w)) { bad(wp, 'must be an object'); return; }
          keys(w, wp, ['focus', 'drills', 'note']);
          if (w.focus !== undefined) faults(w.focus, `${wp}.focus`, LIMITS.weekItems);
          if (w.drills !== undefined) {
            if (!Array.isArray(w.drills) || w.drills.length > LIMITS.weekItems) bad(`${wp}.drills`, `must be a list of at most ${LIMITS.weekItems} drill ids`);
            else w.drills.forEach((id, k) => { if (!knownDrill(id)) bad(`${wp}.drills[${k}]`, `"${String(id)}" is not one of your drills or a FallLineIQ drill id`); });
          }
          if (w.note !== undefined) text(w.note, `${wp}.note`, LIMITS.note);
        });
      });
    }
  }

  return problems.length ? { ok: false, problems } : { ok: true, model: raw, problems: [] };
}

// command line
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const file = process.argv[2];
  if (!file) { console.error('usage: node src/check.mjs <model.json>'); process.exit(2); }
  const textIn = readFileSync(file, 'utf8');
  let raw;
  try { raw = JSON.parse(textIn); } catch (e) { console.log(`${file}: not valid JSON (${e.message})`); process.exit(1); }
  const r = checkCoachModel(raw, textIn.length);
  if (r.ok) { console.log(`${file}: OK, ready to publish`); process.exit(0); }
  console.log(`${file}: ${r.problems.length} problem${r.problems.length === 1 ? '' : 's'}`);
  for (const p of r.problems) console.log(`  ${p.path || '(file)'}: ${p.problem}`);
  process.exit(1);
}
