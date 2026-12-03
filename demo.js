'use strict';
// Print the demo. Optional argument: path to an appliances JSON file.
const fs = require('fs');
const path = require('path');
const S = require('./src/sizing.js');

const file = process.argv[2] || path.join(__dirname, 'sample', 'appliances.json');
let items;
try {
  items = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!Array.isArray(items)) throw new Error('not a list');
  items.forEach((it, i) => {
    const v = S.validateItem(it);
    if (!v.ok) throw new Error('item ' + i + ': ' + v.errors.join('; '));
  });
} catch (e) {
  console.error('Bad sample file: ' + e.message);
  process.exit(2);
}
const gens = JSON.parse(fs.readFileSync(path.join(__dirname, 'sample', 'generators.json'), 'utf8'));

const pick = ['fridge', 'freezer', 'led', 'router', 'fan'];
const chosen = items.filter((it) => pick.includes(it.id));
console.log('Selection: ' + chosen.map((it) => it.name).join(', '));
const t = S.totalLoad(chosen);
console.log('Running ' + t.runningW + ' W   Peak ' + t.peakW + ' W (surge: ' + t.surgeItem + ')   Running ' + S.ampsAt(t.runningW) + ' A');
for (const g of gens) {
  const v = S.verdict(t, g);
  const label = g.ratedW + '/' + g.startingW + ' W';
  const note = v.status === 'TOO_SMALL' ? v.reasons.join('; ') : 'margin ' + v.marginW + ' W';
  console.log(label.padEnd(13) + v.status.padEnd(10) + ' ' + note);
}
const safety = S.safetyText();
console.log('SAFETY (' + safety.length + ' statements)');
safety.forEach((s) => console.log('- ' + s.text + ' [' + s.source + ']'));
