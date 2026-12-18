// Algoritme START de referència (UD3, diapositives 30–32) i generació de víctimes amb llavor.
// Funcions pures: es poden provar amb Node (tests/start.test.mjs).
import { INCIDENTS, ARCH, NAMES, DETERIORATED, WORSENED } from '../../data/scenario.js';

/* ---------- Llavor ---------- */
export function hash(str) { let h = 2166136261 >>> 0; for (const c of String(str)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; }
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
const between = (r, [a, b], step = 1) => a === b ? a : Math.round((a + r() * (b - a)) / step) * step;

/** Víctimes d'una partida. Mateixa llavor → mateixes víctimes. */
export function buildVictims(seed) {
  const r = rng(seed), used = new Set();
  const out = [];
  INCIDENTS.forEach(inc => inc.victims.forEach((v, k) => {
    const A = ARCH[v.arch];
    let name; do { name = pick(r, NAMES[v.sex]); } while (used.has(name) && used.size < 20); used.add(name);
    const age = between(r, v.age);
    out.push({
      id: `${inc.id}-${k}`, inc: inc.id, arch: v.arch, sex: v.sex, lang: v.lang || 'ca', ageBand: v.age, name, age,
      who: `${name}, ${v.sex === 'f' ? (age < 18 ? 'noia' : 'dona') : (age < 18 ? 'noi' : 'home')} de ${age} anys`,
      injury: v.injury, desc: v.desc, sayWalk: v.sayWalk || '', sayObey: v.sayObey || '', deadline: v.deadline || 0, worsens: !!v.worsens, bleed: !!v.bleed,
      vit: {
        walks: A.walks, breathes: A.breathes, airway: !!A.airway, rr: between(r, A.rr), radial: A.radial,
        crt: between(r, A.crt, .5), obeys: A.obeys, spo2: between(r, A.spo2), hr: between(r, A.hr)
      }
    });
  }));
  return out;
}
export const deteriorate = v => ({ ...v.vit, ...DETERIORATED });
export const worsen = v => ({ ...v.vit, ...WORSENED });

/* ---------- START ---------- */
// Passos: walk (camina?), breath (mira, escolta, sent + FR), airway (obre la via aèria), pulse (pols radial),
// crt (ompliment capil·lar), obey (ordre senzilla), monitor (SpO₂/FC: distractor, no és un criteri START).
export const STEP_ORDER = { walk: 0, breath: 1, airway: 2, pulse: 3, crt: 3, obey: 4, monitor: 9 };
export const STEP_NAMES = {
  walk: 'Camina?', breath: 'Respira? (FR)', airway: 'Obrir la via aèria', pulse: 'Pols radial', crt: 'Ompliment capil·lar', obey: 'Ordres senzilles', monitor: 'Monitor (SpO₂/FC)'
};

/** Color de referència i passos necessaris per a unes constants. `perf` = pulse o crt. */
export function startRef(vit) {
  if (vit.walks) return { color: 'green', need: ['walk'], why: 'Camina → VERD (pas 1).' };
  if (!vit.breathes) return vit.airway
    ? { color: 'red', need: ['walk', 'breath', 'airway'], why: 'No respira; en obrir la via aèria respira → VERMELL (pas 2).' }
    : { color: 'black', need: ['walk', 'breath', 'airway'], why: 'No respira ni amb la via aèria oberta → NEGRE (pas 2).' };
  if (vit.rr > 30) return { color: 'red', need: ['walk', 'breath'], why: `FR ${vit.rr} rpm, més de 30 → VERMELL (pas 3).` };
  if (!vit.radial || vit.crt > 2) return { color: 'red', need: ['walk', 'breath', 'perf'], why: 'Pols radial absent / ompliment capil·lar de més de 2 s → VERMELL (pas 4).' };
  if (!vit.obeys) return { color: 'red', need: ['walk', 'breath', 'perf', 'obey'], why: 'No obeeix ordres senzilles → VERMELL (pas 5).' };
  return { color: 'yellow', need: ['walk', 'breath', 'perf', 'obey'], why: 'No camina, FR ≤ 30, perfusió correcta i obeeix → GROC (pas 5).' };
}

/** Decisió correcta al primer contacte. */
export function contactRef(vit) {
  if (vit.walks) return 'trobada';
  if (!vit.breathes && !vit.airway) return 'cobreix';
  return 'carrega';
}
export const CONTACT_NAMES = { trobada: 'Al punt de trobada (camina)', carrega: 'Llitera i ambulància', cobreix: 'Cobrir i comunicar (no respira)' };

const RANK = { green: 0, yellow: 1, red: 2 };
/** 1 encert · 0,5 sobretriatge · 0 infratriatge. */
export function colorScore(ref, got) {
  if (!got) return { v: 0, kind: 'none' };
  if (ref === got) return { v: 1, kind: 'ok' };
  if (got === 'black') return { v: 0, kind: 'under' };
  if (ref === 'black') return { v: .5, kind: 'over' };
  return RANK[got] > RANK[ref] ? { v: .5, kind: 'over' } : { v: 0, kind: 'under' };
}

/** Puntuació del camí (0–1) i observacions. `steps`: llista d'accions en ordre; `rrEst`: FR comptada per l'alumne. */
export function pathScore(vit, steps, rrEst) {
  const ref = startRef(vit), done = new Set(steps), notes = [];
  const has = s => s === 'perf' ? (done.has('pulse') || done.has('crt')) : done.has(s);
  const missing = ref.need.filter(s => !has(s));
  if (missing.length) return { v: 0, notes: [`Falta ${missing.map(s => s === 'perf' ? 'la perfusió (pols radial o ompliment capil·lar)' : STEP_NAMES[s].toLowerCase()).join(', ')}.`] };
  let v = 1;
  const needSet = new Set(ref.need.flatMap(s => s === 'perf' ? ['pulse', 'crt'] : [s]));
  const extra = [...done].filter(s => !needSet.has(s));
  if (extra.length) { v -= .25 * extra.length; notes.push(`Passos innecessaris: ${extra.map(s => STEP_NAMES[s]).join(', ')}${extra.includes('monitor') ? ' (el monitor no és un criteri START)' : ''}.`); }
  const ord = steps.filter((s, i) => steps.indexOf(s) === i).map(s => STEP_ORDER[s]).filter(n => n < 9);
  if (ord.some((n, i) => i && n < ord[i - 1])) { v -= .25; notes.push('L\'ordre no és el de START (camina → respira → perfusió → ordres).'); }
  if (done.has('breath') && vit.breathes && rrEst != null && Math.abs(rrEst - vit.rr) > 4) { v -= .25; notes.push(`FR comptada ${rrEst} rpm; la real era ${vit.rr} rpm.`); }
  return { v: Math.max(0, v), notes };
}

/* ---------- Maniobres immediates (a bord, abans d'enviar la víctima a l'hospital de campanya) ---------- */
// Durant el triatge START només es fan maniobres salvadores ràpides; la RCP no (qui no respira amb la via aèria oberta és NEGRE).
export const MANEUVERS = {
  airway: 'Obrir la via aèria (front-mentó)',
  bleed: 'Comprimir l\'hemorràgia',
  pls: 'Posició lateral de seguretat (PLS)',
  rcp: 'RCP i DEA'
};
/** Maniobres necessàries (`need`) i acceptables (`ok`) per a una víctima amb aquestes constants. */
export function maneuverRef(v, vit = v.vit) {
  const need = [], ok = new Set();
  if (!vit.breathes && vit.airway) { need.push('airway'); ok.add('pls'); }
  if (!vit.breathes) ok.add('airway'); // START: abans de dir que és negre cal obrir la via aèria
  if (v.bleed && vit.breathes) need.push('bleed');
  if (vit.breathes && !vit.obeys) need.push('pls');
  need.forEach(n => ok.add(n));
  return { need, ok };
}
/** 1 si fa les maniobres necessàries i cap de sobrera; la RCP compta 0. */
export function maneuverScore(v, vit, done = []) {
  const { need, ok } = maneuverRef(v, vit), D = new Set(done), notes = [];
  if (D.has('rcp')) return { v: 0, notes: ['Has començat una RCP: en el triatge d\'una catàstrofe no es fa RCP. Qui no respira ni amb la via aèria oberta és NEGRE i passes a la víctima següent.'] };
  let sc = 1;
  const miss = need.filter(n => !D.has(n));
  miss.forEach(n => { sc -= .5; notes.push({ airway: 'Calia obrir la via aèria (front-mentó): és el que es fa quan una víctima no respira.', bleed: 'Calia comprimir l\'hemorràgia: és una maniobra salvadora que es fa durant el triatge.', pls: 'Calia posar-la en PLS: respira però no obeeix i pot perdre la via aèria.' }[n]); });
  const extra = [...D].filter(n => !ok.has(n));
  if (extra.length) { sc -= .25 * extra.length; notes.push(`Maniobres que no calien: ${extra.map(n => MANEUVERS[n]).join(', ')} (fan perdre temps).`); }
  return { v: Math.max(0, sc), notes };
}
