// Puntuació (spec 003 · Avaluació): 100 punts → nota = 1 + 9 × punts / 100. Funció pura.
import { startRef, contactRef, colorScore, pathScore, maneuverScore, CONTACT_NAMES, STEP_NAMES } from './triage/start.js';
import { COLORS, ZONES, TAGS } from '../data/scenario.js';

const r1 = n => Math.round(n * 10) / 10;
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
export const timeScore = t => t <= 30 ? 1 : t >= 120 ? 0 : t <= 60 ? 1 - .5 * (t - 30) / 30 : .5 - .5 * (t - 60) / 60;
// Diapositives de «UD3 · La resposta» que expliquen cada tipus d'error (content-map.md).
export const SLIDES = {
  '09b': 'Sectoritzar: la zona vermella és només per als equips de rescat',
  '23–25': 'Medicina de catàstrofes: el millor per al màxim nombre',
  '27': 'El triatge és continu i dinàmic: retriatge a cada punt',
  '30–31': 'Algoritme START: camina → respira → perfusió → ordres',
  '32': 'Colors, prioritats i polsera al canell o al turmell',
  '34': 'Respecte als cadàvers: cobrir sense moure (Doc 3.3)',
  '38–39': 'Zones de l\'Àrea Sanitària: estabilització, observació, lleus, cadàvers'
};
export const qualOf = g => g >= 9 ? 'Excel·lent' : g >= 7 ? 'Notable' : g >= 6 ? 'Bé' : g >= 5 ? 'Suficient' : 'Insuficient';

/**
 * @param {object} g  estat de la partida: { victims:[{vit, contact:{decision,steps}, triage:{color,zone,tag,steps,rrEst,secs,vitAt}, deliveredAt, deadline}], safety:{redZone, crashes} }
 */
export function evaluate(g) {
  const V = g.victims;
  const hosp = V.filter(v => contactRef(v.vit0 || v.vit) === 'carrega'); // havien d'anar a l'hospital
  const triaged = V.filter(v => v.triage?.color);
  const rows = V.map(v => {
    const vit0 = v.vit0 || v.vit;
    const cRef = contactRef(vit0), cGot = v.contact?.decision || null;
    // Un vermell que ha entrat en parada abans d'arribar-hi s'ha de cobrir: no és un error de primer contacte.
    const cWant = v.lost && cGot === 'cobreix' && (v.lostAt == null || v.contact.at == null || v.contact.at >= v.lostAt) ? 'cobreix' : cRef;
    const atTriage = v.triage?.vitAt || v.vit;
    const ref = startRef(atTriage);
    const cs0 = v.triage?.color ? colorScore(ref.color, v.triage.color) : { v: 0, kind: 'none' };
    const cs = v.triage?.hint ? { ...cs0, v: cs0.v * .8 } : cs0; // la pista (esquema START) compta menys
    // F5: maniobres immediates a bord (partides antigues: camí de l'algoritme al box).
    const ps = !v.triage?.color ? { v: 0, notes: [] } : v.triage.man ? maneuverScore(v, atTriage, v.triage.man) : pathScore(atTriage, v.triage.steps || [], v.triage.rrEst);
    const initRed = startRef(vit0).color === 'red';
    const onTime = initRed ? !!(v.deliveredAt && (!v.deadline || v.deliveredAt <= v.deadline)) : null;
    const notes = [], refs = [];
    // Cada error porta la diapositiva de la UD3 on es treballa (REQ-09).
    const N = (txt, d) => { notes.push(`${txt} (diap. ${d})`); refs.push(d); };
    if (cGot && cGot !== cWant) N(`Primer contacte: «${CONTACT_NAMES[cGot]}»; calia «${CONTACT_NAMES[cWant]}».`, cGot === 'cobreix' || cWant === 'cobreix' ? '30–31 i 34' : '30–31');
    if (!cGot) N('No l\'has atès: el millor per al màxim nombre de víctimes.', '23–25');
    if (cs.kind === 'under') N(`Infratriatge: ${COLORS[v.triage.color].n.toUpperCase()} quan era ${COLORS[ref.color].n.toUpperCase()}. ${ref.why}`, '30–31');
    if (cs.kind === 'over') N(`Sobretriatge: ${COLORS[v.triage.color].n.toUpperCase()} quan era ${COLORS[ref.color].n.toUpperCase()}. ${ref.why}`, '30–31');
    ps.notes.forEach(n => N(n, '30–31'));
    if (v.triage?.hint) N('Has fet servir la pista (esquema START): aquest triatge compta una mica menys.', '30–31');
    if (v.triage?.color && v.triage.zone !== COLORS[v.triage.color].zone) N(`Zona: «${ZONES[v.triage.zone] || '—'}»; el color ${COLORS[v.triage.color].n} va a «${ZONES[COLORS[v.triage.color].zone]}».`, '32 i 38–39');
    if (v.triage?.color && v.triage.tag === 'roba') N('La polsera va al canell o al turmell, mai a la roba: es pot perdre durant l\'evacuació.', '32');
    if (v.needsRetriage) {
      if (!v.retriage) N('Ha empitjorat al PMA i no li has fet el retriatge: el triatge és continu i dinàmic.', '27');
      else { const rr = startRef(v.retriage.vitAt).color; if (rr !== v.retriage.color) N(`Retriatge: ${COLORS[v.retriage.color].n.toUpperCase()} quan ara era ${COLORS[rr].n.toUpperCase()}. ${startRef(v.retriage.vitAt).why}`, '27 i 30–31'); }
    }
    if (onTime === false) N(v.deliveredAt ? 'Ha arribat a l\'hospital després del seu temps límit: els vermells necessiten tractament immediat.' : 'Víctima vermella que no ha arribat a l\'hospital a temps: els vermells necessiten tractament immediat.', '32');
    return { id: v.id, v, cRef, cWant, cGot, ref: ref.color, got: v.triage?.color || null, acc: cs, path: ps, onTime, notes, refs, hosp: cRef === 'carrega' };
  });

  const accRows = rows.filter(r => r.hosp);
  const acc = accRows.length ? accRows.reduce((a, r) => a + r.acc.v, 0) / accRows.length : 0;
  const path = accRows.length ? accRows.reduce((a, r) => a + r.path.v, 0) / accRows.length : 0;
  const contactOk = mean(rows.map(r => r.cGot === r.cWant ? 1 : 0));
  // Zona i polsera: sobre totes les víctimes que havien d'arribar a l'hospital (les no triades compten 0).
  const den = Math.max(hosp.length, triaged.length) || 1;
  const zoneOk = triaged.filter(v => v.triage.zone === COLORS[v.triage.color].zone).length / den;
  const tagOk = triaged.filter(v => v.triage.tag && v.triage.tag !== 'roba').length / den;
  const reds = rows.filter(r => r.onTime !== null), redOk = reds.length ? mean(reds.map(r => r.onTime ? 1 : 0)) : 0;
  // Retriatge (F2): només compta si algun pacient ha empitjorat al PMA.
  const needRe = V.filter(v => v.needsRetriage);
  const reOk = needRe.length ? needRe.filter(v => v.retriage && v.retriage.color === startRef(v.retriage.vitAt).color).length / needRe.length : null;
  const res = mean([contactOk, tagOk, redOk, ...(reOk === null ? [] : [reOk])]); // la zona ara la posa el PMA segons el color
  const attended = V.length ? rows.filter(r => r.cGot).length / V.length : 0;
  const sf = g.safety || {};
  const safety = Math.max(0, 10 - 3 * (sf.redZone || 0) - .5 * (sf.crashes || 0)) / 10 * attended;
  const triFrac = hosp.length ? Math.min(1, triaged.filter(v => contactRef(v.vit0 || v.vit) === 'carrega').length / hosp.length) : 0;
  const tAvg = triaged.length ? mean(triaged.map(v => v.triage.secs || 0)) : 0;
  const time = triaged.length ? timeScore(tAvg) * triFrac : 0;

  const blocks = [
    { k: 'acc', n: 'Precisió del triatge', max: 45, f: acc },
    { k: 'path', n: 'Maniobres immediates', max: 15, f: path },
    { k: 'res', n: 'Gestió de recursos', max: 15, f: res },
    { k: 'safe', n: 'Seguretat i escena', max: 10, f: safety },
    { k: 'time', n: 'Temps de triatge', max: 15, f: time }
  ].map(b => ({ ...b, pts: r1(b.max * b.f), pct: Math.round(100 * b.f) }));
  const total = r1(blocks.reduce((a, b) => a + b.pts, 0));
  const grade = r1(1 + 9 * total / 100);
  // Matriu de confusió (files: referència; columnes: assignat).
  const keys = ['red', 'yellow', 'green', 'black'];
  const matrix = Object.fromEntries(keys.map(k => [k, Object.fromEntries(keys.map(c => [c, 0]))]));
  rows.filter(r => r.got).forEach(r => { matrix[r.ref][r.got]++; });
  const saved = rows.filter(r => r.onTime).length;
  // Per repassar: diapositives dels errors, de més a menys freqüents.
  const cnt = {};
  rows.forEach(r => r.refs.forEach(d => d.split(' i ').forEach(x => { cnt[x] = (cnt[x] || 0) + 1; })));
  if (sf.redZone) cnt['09b'] = (cnt['09b'] || 0) + sf.redZone;
  const review = Object.entries(cnt).map(([d, n]) => ({ d, n, topic: SLIDES[d] || '' })).sort((x, y) => y.n - x.n);
  return {
    total, grade, qual: qualOf(grade), blocks, rows, matrix, review,
    stats: { victims: V.length, attended: rows.filter(r => r.cGot).length, triaged: triaged.length, hospNeeded: hosp.length, tAvg: Math.round(tAvg), saved, reds: reds.length,
      under: rows.filter(r => r.acc.kind === 'under').length, over: rows.filter(r => r.acc.kind === 'over').length, correct: rows.filter(r => r.acc.kind === 'ok').length,
      contactOk: Math.round(100 * contactOk), retriage: needRe.length ? `${needRe.filter(v => v.retriage).length} / ${needRe.length}` : '—', zoneOk: Math.round(100 * zoneOk), tagOk: Math.round(100 * tagOk), redZone: sf.redZone || 0, crashes: sf.crashes || 0 }
  };
}
export { STEP_NAMES, TAGS };
