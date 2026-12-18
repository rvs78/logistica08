// Proves de la puntuació (spec 003, criteri 2). node tests/eval.test.mjs
import assert from 'node:assert/strict';
import { evaluate } from '../js/eval.js';
import { buildVictims, startRef, contactRef, deteriorate } from '../js/triage/start.js';
import { COLORS } from '../data/scenario.js';
const need = c => ({ green: ['walk'], black: ['walk', 'breath', 'airway'] }[c]);
function play(mutate = () => {}) {
  const V = buildVictims(1234).map(v => ({ ...v, vit0: v.vit }));
  for (const v of V) {
    const d = contactRef(v.vit); v.contact = { decision: d, steps: ['walk', 'breath'] };
    if (d !== 'carrega') continue;
    const ref = startRef(v.vit);
    const steps = need(ref.color) || ref.need.map(s => s === 'perf' ? 'pulse' : s);
    v.triage = { color: ref.color, zone: COLORS[ref.color].zone, tag: 'canell', steps, rrEst: v.vit.rr, secs: 25, vitAt: v.vit };
    v.deliveredAt = 200;
    mutate(v, ref);
  }
  return { victims: V, safety: { redZone: 0, crashes: 0 } };
}
const perfect = evaluate(play());
assert.ok(perfect.grade >= 9, `partida perfecta ${perfect.grade}`);
const empty = evaluate({ victims: buildVictims(1234).map(v => ({ ...v, vit0: v.vit })), safety: {} });
assert.equal(empty.grade, 1, `partida buida ${empty.grade}`);
// Un sol infratriatge resta més que un sol sobretriatge.
let done = false; const under = evaluate(play((v, ref) => { if (!done && ref.color === 'yellow') { v.triage.color = 'green'; v.triage.zone = 'lleus'; done = true; } }));
done = false; const over = evaluate(play((v, ref) => { if (!done && ref.color === 'yellow') { v.triage.color = 'red'; v.triage.zone = 'reanim'; done = true; } }));
assert.ok(under.total < over.total, `infra ${under.total} < sobre ${over.total}`);
// Zona vermella penalitza.
const rz = play(); rz.safety.redZone = 1; assert.ok(evaluate(rz).total < perfect.total);
console.log(`eval.test: perfecta ${perfect.grade} (${perfect.total} p), buida ${empty.grade}, infra ${under.total} < sobre ${over.total}: OK`);
// Retriatge (F2): un groc que empitjora i no es retria resta punts; retriat correctament, no.
import { worsen } from '../js/triage/start.js';
const withRe = (done) => { const g = play(); const v = g.victims.find(x => x.worsens && x.triage); v.needsRetriage = true; v.vit = worsen(v);
  if (done) v.retriage = { color: 'red', zone: 'reanim', tag: 'canell', steps: ['walk', 'breath', 'pulse', 'obey'], rrEst: v.vit.rr, secs: 20, vitAt: v.vit }; return evaluate(g); };
assert.ok(withRe(false).total < withRe(true).total, 'retriatge');
assert.equal(withRe(true).total, perfect.total, 'retriatge correcte = partida perfecta');
console.log('eval.test: retriatge OK');
// F4: cobrir un vermell que ja ha entrat en parada no és un error de primer contacte; cada error porta diapositiva.
{
  const g = play(); const v = g.victims.find(x => startRef(x.vit0).color === 'red' && x.triage);
  delete v.triage; v.deliveredAt = null; v.lost = true; v.lostAt = 100; v.contact = { decision: 'cobreix', steps: ['walk', 'breath', 'airway'], at: 150 };
  const r = evaluate(g), row = r.rows.find(x => x.id === v.id);
  assert.ok(!row.notes.some(n => n.startsWith('Primer contacte')), 'cobrir un mort no és error de contacte');
  assert.ok(row.notes.some(n => /temps/.test(n)), 'sí que consta que no ha arribat a temps');
  assert.ok(r.rows.every(x => x.notes.every(n => /\(diap\. [0-9–b i]+\)$/.test(n))), 'totes les observacions porten diapositiva');
  assert.ok(r.review.length && r.review.every(x => x.topic), 'per repassar amb tema');
  assert.deepEqual(perfect.review, [], 'partida perfecta: res a repassar');
  console.log('eval.test: diapositives i vermells en parada OK');
}
// F5: atenció a bord amb maniobres i fitxa de pistes.
{
  const { maneuverRef } = await import('../js/triage/start.js');
  const g = play((v) => { v.triage.man = maneuverRef(v, v.vit).need; v.triage.steps = []; });
  const r = evaluate(g);
  assert.equal(r.grade, 10, `atenció a bord perfecta ${r.grade}`);
  const g2 = play((v) => { v.triage.man = ['rcp']; v.triage.steps = []; });
  const r2 = evaluate(g2);
  assert.ok(r2.blocks.find(b => b.k === 'path').pts === 0 && r2.rows.some(x => x.notes.some(n => /RCP/.test(n))), 'RCP sense punts i explicada');
  const g3 = play((v) => { v.triage.man = maneuverRef(v, v.vit).need; v.triage.hint = true; });
  assert.ok(evaluate(g3).total < r.total, 'la pista compta menys');
  console.log('eval.test: atenció a bord (maniobres, RCP i pista) OK');
}
// Balanç: errors per tipus i coses a millorar.
{
  const { maneuverRef } = await import('../js/triage/start.js');
  const ok = evaluate(play((v) => { v.triage.man = maneuverRef(v, v.vit).need; }));
  assert.deepEqual(ok.improve, [], 'partida perfecta: res a millorar');
  assert.ok(ok.strengths.length >= 2, 'punts forts');
  let one = false;
  const bad = evaluate(play((v, ref) => { v.triage.man = maneuverRef(v, v.vit).need; if (!one && ref.color === 'red') { v.triage.color = 'yellow'; one = true; } }));
  assert.equal(bad.errs.under, 1); assert.ok(/infratriat/i.test(bad.improve[0].txt), 'l\'infratriatge surt primer');
  console.log('eval.test: errors i coses a millorar OK');
}
// Revisió: un vermell en parada abans del primer contacte s'ha de cobrir; carregar-lo és pitjor.
{
  const mk = dec => { const g = play(); const v = g.victims.find(x => startRef(x.vit0).color === 'red' && x.triage);
    v.lost = true; v.lostAt = 100; v.deliveredAt = null; v.vit = { ...v.vit, walks: false, breathes: false, airway: false, rr: 0, radial: false, crt: 0, obeys: false, hr: 0, spo2: 0 };
    v.contact = { decision: dec, steps: ['walk', 'breath', 'airway'], at: 150 };
    if (dec === 'cobreix') delete v.triage; else v.triage = { ...v.triage, color: 'black', zone: 'cadav', man: ['airway'], vitAt: v.vit };
    return evaluate(g); };
  const cover = mk('cobreix'), load = mk('carrega');
  assert.ok(cover.total > load.total, `cobrir (${cover.total}) > carregar (${load.total})`);
  console.log('eval.test: vermell en parada abans del contacte OK');
}

// Els canvis durant el trasllat no reescriuen l'estat en què es van fer les maniobres.
{
  const game = play();
  const v = game.victims.find(v => v.arch === 'no_pulse');
  v.care = { man: ['bleed'], vitAt: { ...v.vit }, at: 100 };
  v.lost = true; v.lostAt = 150; v.vit = deteriorate(v);
  v.triage = { ...v.triage, color: 'black', zone: COLORS.black.zone, man: v.care.man, vitAt: v.vit };
  const row = evaluate(game).rows.find(r => r.id === v.id);
  assert.equal(row.acc.v, 1);
  assert.equal(row.path.v, 1);
  assert.equal(row.onTime, false);
  console.log('eval.test: maniobres a bord, canvi en ruta i color al PMA OK');
}

// Una arribada dins el primer segon de simulació també és una entrega vàlida.
assert.equal(evaluate(play(v => { v.deliveredAt = 0; })).total, perfect.total);
