// Proves de l'algoritme START (spec 003, criteri 1). node tests/start.test.mjs
import assert from 'node:assert/strict';
import { startRef, contactRef, buildVictims, pathScore, colorScore, hash } from '../js/triage/start.js';
import { INCIDENTS } from '../data/scenario.js';
const base = { walks: false, breathes: true, airway: false, rr: 20, radial: true, crt: 1, obeys: true };
// Diapositiva 31: «START en acció: quin color?»
const cases = [
  ['Cas 1 · camina', { ...base, walks: true }, 'green'],
  ['Cas 2 · FR 36', { ...base, rr: 36 }, 'red'],
  ['Cas 3 · FR 20, ompliment 3 s', { ...base, rr: 20, crt: 3, radial: false }, 'red'],
  ['Cas 4 · FR 18, pols present, obeeix', { ...base, rr: 18 }, 'yellow'],
  ['Cas 5 · respira en obrir la via aèria', { ...base, breathes: false, airway: true, rr: 12 }, 'red'],
  ['Cas 6 · FR 22, pols radial absent', { ...base, rr: 22, radial: false, crt: 3 }, 'red'],
  ['No respira ni amb via aèria', { ...base, breathes: false, airway: false, rr: 0 }, 'black'],
  ['No obeeix', { ...base, obeys: false }, 'red']
];
for (const [n, v, c] of cases) assert.equal(startRef(v).color, c, n);
// Arquetips: categoria estable per a moltes llavors.
const expected = { walker: 'green', rr_high: 'red', yellow_frac: 'yellow', no_pulse: 'red', airway_red: 'red', yellow_tce: 'yellow', no_obey: 'red', dead: 'black' };
for (let s = 0; s < 300; s++) for (const v of buildVictims(hash('alumne' + s + '@isvh.cat'))) assert.equal(startRef(v.vit).color, expected[v.arch], `${v.arch} llavor ${s}`);
const n = INCIDENTS.reduce((a, i) => a + i.victims.length, 0);
assert.equal(buildVictims(1).length, n);
assert.deepEqual(buildVictims(42), buildVictims(42), 'mateixa llavor → mateixes víctimes');
// Primer contacte
assert.equal(contactRef({ ...base, walks: true }), 'trobada');
assert.equal(contactRef({ ...base, breathes: false }), 'cobreix');
assert.equal(contactRef({ ...base, breathes: false, airway: true }), 'carrega');
assert.equal(contactRef(base), 'carrega');
// Camí
assert.equal(pathScore(base, ['walk', 'breath', 'pulse', 'obey'], 20).v, 1);
assert.equal(pathScore(base, ['walk', 'breath', 'crt', 'obey'], 20).v, 1);
assert.equal(pathScore(base, ['walk', 'breath', 'obey'], 20).v, 0, 'falta perfusió');
assert.equal(pathScore(base, ['walk', 'breath', 'pulse', 'obey', 'monitor'], 20).v, .75, 'monitor innecessari');
assert.equal(pathScore(base, ['walk', 'obey', 'breath', 'pulse'], 20).v, .75, 'ordre');
assert.equal(pathScore(base, ['walk', 'breath', 'pulse', 'obey'], 30).v, .75, 'FR mal comptada');
assert.equal(pathScore({ ...base, rr: 36 }, ['walk', 'breath'], 36).v, 1);
// Color
assert.equal(colorScore('red', 'red').v, 1);
assert.equal(colorScore('yellow', 'red').v, .5);
assert.equal(colorScore('red', 'yellow').v, 0);
assert.equal(colorScore('red', 'black').kind, 'under');
console.log(`start.test: ${cases.length} casos + arquetips (300 llavors) + camí: OK`);
