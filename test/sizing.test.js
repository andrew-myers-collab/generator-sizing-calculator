'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../src/sizing.js');

const root = path.join(__dirname, '..');
const it = (id, r, s, qty = 1, extra = {}) => Object.assign({ id, name: id, runningW: r, startingW: s, qty }, extra);

// Totals
test('totals: one item', () => {
  const t = S.totalLoad([it('a', 700, 2200)]);
  assert.deepStrictEqual(t, { runningW: 700, startingW: 2200, peakW: 2200, surgeItem: 'a' });
});
test('totals: qty multiplies running watts, not surge', () => {
  const t = S.totalLoad([it('a', 100, 300, 3)]);
  assert.strictEqual(t.runningW, 300);
  assert.strictEqual(t.peakW, 500);
});
test('totals: surge is the largest extra, not the sum', () => {
  const t = S.totalLoad([it('a', 100, 400), it('b', 100, 600)]);
  assert.strictEqual(t.peakW, 200 + 500);
  assert.strictEqual(t.surgeItem, 'b');
});
test('totals: no items gives zeros', () => {
  assert.deepStrictEqual(S.totalLoad([]), { runningW: 0, startingW: 0, peakW: 0, surgeItem: null });
});
test('totals: non-motor item adds no surge', () => {
  const t = S.totalLoad([it('a', 500, 500)]);
  assert.strictEqual(t.peakW, 500);
  assert.strictEqual(t.surgeItem, null);
});
test('totals: two equal surges pick the first', () => {
  const t = S.totalLoad([it('a', 100, 300), it('b', 200, 400)]);
  assert.strictEqual(t.surgeItem, 'a');
});
test('totals: unticked item ignored', () => {
  const t = S.totalLoad([it('a', 100, 300), it('b', 900, 2000, 1, { ticked: false })]);
  assert.strictEqual(t.runningW, 100);
  assert.strictEqual(t.surgeItem, 'a');
});
test('totals: invalid item is not counted', () => {
  const t = S.totalLoad([it('a', 100, 100), it('b', 500, 100)]);
  assert.strictEqual(t.runningW, 100);
});

// Verdict
const total = { runningW: 1350, startingW: 3550, peakW: 3550, surgeItem: 'Freezer' };
test('verdict: OK', () => {
  const v = S.verdict(total, { ratedW: 3500, startingW: 4375 });
  assert.strictEqual(v.status, 'OK');
  assert.strictEqual(v.usableW, 2800);
  assert.strictEqual(v.marginW, 1450);
  assert.deepStrictEqual(v.reasons, []);
});
test('verdict: TIGHT', () => {
  const v = S.verdict({ runningW: 1800, startingW: 2000, peakW: 2000 }, { ratedW: 2000, startingW: 2200 });
  assert.strictEqual(v.status, 'TIGHT');
});
test('verdict: TOO_SMALL by running', () => {
  const v = S.verdict({ runningW: 2500, startingW: 2600, peakW: 2600 }, { ratedW: 2000, startingW: 4000 });
  assert.strictEqual(v.status, 'TOO_SMALL');
  assert.strictEqual(v.reasons.length, 1);
  assert.match(v.reasons[0], /running/);
});
test('verdict: TOO_SMALL by starting', () => {
  const v = S.verdict(total, { ratedW: 2000, startingW: 2200 });
  assert.strictEqual(v.status, 'TOO_SMALL');
  assert.deepStrictEqual(v.reasons, ['starting 3550 W is above 2200 W']);
});
test('verdict: headroom 1.0 changes TIGHT to OK', () => {
  const t = { runningW: 1800, startingW: 2000, peakW: 2000 };
  const g = { ratedW: 2000, startingW: 2200 };
  assert.strictEqual(S.verdict(t, g, 0.8).status, 'TIGHT');
  assert.strictEqual(S.verdict(t, g, 1.0).status, 'OK');
});
test('verdict: headroom below 0.5 throws', () => {
  assert.throws(() => S.verdict(total, { ratedW: 3500, startingW: 4375 }, 0.4), RangeError);
  assert.throws(() => S.verdict(total, { ratedW: 3500, startingW: 4375 }, 1.1), RangeError);
});
test('verdict: margin can be negative', () => {
  const v = S.verdict(total, { ratedW: 1000, startingW: 5000 });
  assert.strictEqual(v.marginW, 800 - 1350);
});
test('verdict: reasons text has the numbers', () => {
  const v = S.verdict({ runningW: 2500, startingW: 5000, peakW: 5000 }, { ratedW: 2000, startingW: 2200 });
  assert.strictEqual(v.reasons.length, 2);
  assert.ok(v.reasons[0].includes('2500') && v.reasons[0].includes('2000'));
  assert.ok(v.reasons[1].includes('5000') && v.reasons[1].includes('2200'));
});

// Amps
test('amps: 1200 W is 10.0 A', () => assert.strictEqual(S.ampsAt(1200), 10.0));
test('amps: rounds to 0.1', () => {
  assert.strictEqual(S.ampsAt(1350), 11.3);
  assert.strictEqual(S.ampsAt(1000), 8.3);
});
test('amps: volts 240', () => assert.strictEqual(S.ampsAt(2400, 240), 10.0));

// Validation
test('validate: VAL001 empty name', () => {
  const v = S.validateItem(it('a', 1, 1, 1, { name: '  ' }));
  assert.ok(!v.ok && v.errors[0].startsWith('VAL001'));
});
test('validate: VAL002 watts out of range or not integer', () => {
  assert.ok(S.validateItem(it('a', 20001, 20001)).errors.some((e) => e.startsWith('VAL002')));
  assert.ok(S.validateItem(it('a', 10.5, 20)).errors.some((e) => e.startsWith('VAL002')));
  assert.ok(S.validateItem(it('a', -1, 20)).errors.some((e) => e.startsWith('VAL002')));
});
test('validate: VAL003 starting below running', () => {
  assert.ok(S.validateItem(it('a', 500, 400)).errors.some((e) => e.startsWith('VAL003')));
});
test('validate: VAL004 qty out of range', () => {
  assert.ok(S.validateItem(it('a', 1, 1, 0)).errors.some((e) => e.startsWith('VAL004')));
  assert.ok(S.validateItem(it('a', 1, 1, 21)).errors.some((e) => e.startsWith('VAL004')));
});
test('validate: valid item passes', () => {
  assert.deepStrictEqual(S.validateItem(it('a', 0, 20000, 20)), { ok: true, errors: [] });
});

// Safety
test('safety: at least 6 entries, each with a source', () => {
  const s = S.safetyText();
  assert.ok(s.length >= 6);
  s.forEach((e) => { assert.ok(e.id && e.text && e.source); });
});
test('safety: backfeed says never, CO says outdoors', () => {
  const s = S.safetyText();
  assert.match(s.find((e) => /backfeed/.test(e.text)).text, /never/i);
  assert.ok(s.some((e) => /outdoors/.test(e.text)));
});
test('safety: no forbidden instruction phrases', () => {
  // Build the phrases in pieces so the repo grep stays clean.
  const bad = [['wi', 're it'], ['spl', 'ice'], ['transfer sw', 'itch install'], ['male-to', '-male']].map((p) => p.join(''));
  const all = JSON.stringify(S.safetyText()).toLowerCase();
  bad.forEach((b) => assert.ok(!all.includes(b), b));
});

// Sample
test('sample: planted result', () => {
  const items = S.loadSample().filter((i) => ['fridge', 'freezer', 'led', 'router', 'fan'].includes(i.id));
  const t = S.totalLoad(items);
  assert.deepStrictEqual(t, { runningW: 1350, startingW: 3550, peakW: 3550, surgeItem: 'Freezer' });
  assert.strictEqual(S.verdict(t, { ratedW: 3500, startingW: 4375 }).status, 'OK');
  assert.strictEqual(S.verdict(t, { ratedW: 2000, startingW: 2200 }).status, 'TOO_SMALL');
});
test('sample: JSON files parse, validate, and match the module', () => {
  const apps = JSON.parse(fs.readFileSync(path.join(root, 'sample', 'appliances.json'), 'utf8'));
  const gens = JSON.parse(fs.readFileSync(path.join(root, 'sample', 'generators.json'), 'utf8'));
  assert.strictEqual(apps.length, 14);
  apps.forEach((a) => assert.ok(S.validateItem(a).ok, a.id));
  assert.deepStrictEqual(apps, S.loadSample());
  assert.strictEqual(gens.length, 3);
  gens.forEach((g) => assert.ok(g.ratedW > 0 && g.startingW >= g.ratedW));
});

// Page
test('page: no http in any src or href', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const attrs = html.match(/\b(src|href)\s*=\s*"[^"]*"/g) || [];
  assert.ok(attrs.length >= 1);
  attrs.forEach((a) => assert.ok(!/http/i.test(a), a));
});
test('page: has safety-box id and print rule keeps it', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(html.includes('id="safety-box"'));
  assert.match(html, /@media print[\s\S]*#safety-box\s*\{\s*display:\s*block/);
});

// Demo
test('demo: exits 0 and prints the planted lines', () => {
  const r = spawnSync(process.execPath, [path.join(root, 'demo.js')], { encoding: 'utf8' });
  assert.strictEqual(r.status, 0);
  assert.match(r.stdout, /Running 1350 W {3}Peak 3550 W \(surge: Freezer\) {3}Running 11\.3 A/);
  assert.match(r.stdout, /2000\/2200 W {2}TOO_SMALL +starting 3550 W is above 2200 W/);
  assert.match(r.stdout, /3500\/4375 W {2}OK +margin 1450 W/);
  assert.match(r.stdout, /SAFETY \(6 statements\)/);
});
test('demo: exits 2 on a bad sample file', () => {
  const tmp = path.join(require('os').tmpdir(), 'gsc-bad-' + process.pid + '.json');
  fs.writeFileSync(tmp, '[{"id":"x","name":"","runningW":1,"startingW":1,"qty":1}]');
  const r = spawnSync(process.execPath, [path.join(root, 'demo.js'), tmp], { encoding: 'utf8' });
  fs.unlinkSync(tmp);
  assert.strictEqual(r.status, 2);
});
