// Puntuació (spec 003 · Avaluació): 100 punts → nota = 1 + 9 × punts / 100. Funció pura.
import { startRef, contactRef, colorScore, pathScore, CONTACT_NAMES, STEP_NAMES } from './triage/start.js';
import { COLORS, ZONES, TAGS } from '../data/scenario.js';

const r1 = n => Math.round(n * 10) / 10;
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
export const timeScore = t => t <= 30 ? 1 : t >= 120 ? 0 : t <= 60 ? 1 - .5 * (t - 30) / 30 : .5 - .5 * (t - 60) / 60;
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
    const atTriage = v.triage?.vitAt || v.vit;
    const ref = startRef(atTriage);
    const cs = v.triage?.color ? colorScore(ref.color, v.triage.color) : { v: 0, kind: 'none' };
    const ps = v.triage?.color ? pathScore(atTriage, v.triage.steps || [], v.triage.rrEst) : { v: 0, notes: [] };
    const initRed = startRef(vit0).color === 'red';
    const onTime = initRed ? !!(v.deliveredAt && (!v.deadline || v.deliveredAt <= v.deadline)) : null;
    const notes = [];
    if (cGot && cGot !== cRef) notes.push(`Primer contacte: «${CONTACT_NAMES[cGot]}»; calia «${CONTACT_NAMES[cRef]}».`);
    if (!cGot) notes.push('No l\'has atès.');
    if (cs.kind === 'under') notes.push(`Infratriatge: ${COLORS[v.triage.color].n.toUpperCase()} quan era ${COLORS[ref.color].n.toUpperCase()}. ${ref.why}`);
    if (cs.kind === 'over') notes.push(`Sobretriatge: ${COLORS[v.triage.color].n.toUpperCase()} quan era ${COLORS[ref.color].n.toUpperCase()}. ${ref.why}`);
    notes.push(...ps.notes);
    if (v.triage?.color && v.triage.zone !== COLORS[v.triage.color].zone) notes.push(`Zona: «${ZONES[v.triage.zone] || '—'}»; el color ${COLORS[v.triage.color].n} va a «${ZONES[COLORS[v.triage.color].zone]}».`);
    if (v.triage?.color && v.triage.tag === 'roba') notes.push('La polsera va al canell o al turmell, mai a la roba: es pot perdre durant l\'evacuació (diap. 32).');
    if (v.needsRetriage) {
      if (!v.retriage) notes.push('Ha empitjorat al PMA i no li has fet el retriatge (el triatge és continu i dinàmic, diap. 27).');
      else { const rr = startRef(v.retriage.vitAt).color; if (rr !== v.retriage.color) notes.push(`Retriatge: ${COLORS[v.retriage.color].n.toUpperCase()} quan ara era ${COLORS[rr].n.toUpperCase()}. ${startRef(v.retriage.vitAt).why}`); }
    }
    if (onTime === false) notes.push(v.deliveredAt ? 'Ha arribat a l\'hospital després del seu temps límit.' : 'Víctima vermella que no ha arribat a l\'hospital a temps.');
    return { id: v.id, v, cRef, cGot, ref: ref.color, got: v.triage?.color || null, acc: cs, path: ps, onTime, notes, hosp: cRef === 'carrega' };
  });

  const accRows = rows.filter(r => r.hosp);
  const acc = accRows.length ? accRows.reduce((a, r) => a + r.acc.v, 0) / accRows.length : 0;
  const path = accRows.length ? accRows.reduce((a, r) => a + r.path.v, 0) / accRows.length : 0;
  const contactOk = mean(rows.map(r => r.cGot === r.cRef ? 1 : 0));
  // Zona i polsera: sobre totes les víctimes que havien d'arribar a l'hospital (les no triades compten 0).
  const den = Math.max(hosp.length, triaged.length) || 1;
  const zoneOk = triaged.filter(v => v.triage.zone === COLORS[v.triage.color].zone).length / den;
  const tagOk = triaged.filter(v => v.triage.tag && v.triage.tag !== 'roba').length / den;
  const reds = rows.filter(r => r.onTime !== null), redOk = reds.length ? mean(reds.map(r => r.onTime ? 1 : 0)) : 0;
  // Retriatge (F2): només compta si algun pacient ha empitjorat al PMA.
  const needRe = V.filter(v => v.needsRetriage);
  const reOk = needRe.length ? needRe.filter(v => v.retriage && v.retriage.color === startRef(v.retriage.vitAt).color).length / needRe.length : null;
  const res = mean([contactOk, zoneOk, tagOk, redOk, ...(reOk === null ? [] : [reOk])]);
  const attended = V.length ? rows.filter(r => r.cGot).length / V.length : 0;
  const sf = g.safety || {};
  const safety = Math.max(0, 10 - 3 * (sf.redZone || 0) - .5 * (sf.crashes || 0)) / 10 * attended;
  const triFrac = hosp.length ? Math.min(1, triaged.filter(v => contactRef(v.vit0 || v.vit) === 'carrega').length / hosp.length) : 0;
  const tAvg = triaged.length ? mean(triaged.map(v => v.triage.secs || 0)) : 0;
  const time = triaged.length ? timeScore(tAvg) * triFrac : 0;

  const blocks = [
    { k: 'acc', n: 'Precisió del triatge', max: 45, f: acc },
    { k: 'path', n: 'Camí de l\'algoritme', max: 15, f: path },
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
  return {
    total, grade, qual: qualOf(grade), blocks, rows, matrix,
    stats: { victims: V.length, attended: rows.filter(r => r.cGot).length, triaged: triaged.length, hospNeeded: hosp.length, tAvg: Math.round(tAvg), saved, reds: reds.length,
      under: rows.filter(r => r.acc.kind === 'under').length, over: rows.filter(r => r.acc.kind === 'over').length, correct: rows.filter(r => r.acc.kind === 'ok').length,
      contactOk: Math.round(100 * contactOk), retriage: needRe.length ? `${needRe.filter(v => v.retriage).length} / ${needRe.length}` : '—', zoneOk: Math.round(100 * zoneOk), tagOk: Math.round(100 * tagOk), redZone: sf.redZone || 0, crashes: sf.crashes || 0 }
  };
}
export { STEP_NAMES, TAGS };
