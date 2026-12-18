// F5 · Rànquing de classe: cada partida acabada s'envia al full de càlcul del professor (Google Apps Script)
// i el rànquing es llegeix d'allà. Si no hi ha connexió, la partida queda a la safata i es reintenta.
import { RANKING_URL, RANKING_KEY, GROUP } from './config.js';
import { hash } from './triage/start.js';

const OUTBOX = 'rbcn-outbox';
const FAST = new URLSearchParams(location.search).has('test');
/** URL del servei (a les proves es pot substituir des de localStorage per un servidor local). */
export function rankingUrl() {
  if (FAST) { try { const u = localStorage.getItem('rbcn-ranking-url'); if (u) return u; } catch { /* */ } }
  return RANKING_URL;
}
export const rankingOn = () => !!rankingUrl();
export const verifyCode = (email, at, total) => (hash(`${email}|${at}|${total}`) % 1e6).toString(36).toUpperCase().padStart(4, '0');

const readBox = () => { try { return JSON.parse(localStorage.getItem(OUTBOX) || '[]'); } catch { return []; } };
const writeBox = b => { try { localStorage.setItem(OUTBOX, JSON.stringify(b.slice(-30))); } catch { /* */ } };

/** Prepara la fila d'una partida (sense dades de joc innecessàries). */
export function rowOf(s, a, r) {
  const B = Object.fromEntries(r.blocks.map(b => [b.k, b.pts])), st = r.stats;
  return {
    key: RANKING_KEY, name: s.name, email: s.email, group: GROUP, n: a.n, at: a.at, grade: r.grade, total: r.total, qual: r.qual,
    blocks: { acc: B.acc, path: B.path, res: B.res, safe: B.safe, time: B.time },
    stats: { attended: `${st.attended}/${st.victims}`, triaged: `${st.triaged}/${st.hospNeeded}`, correct: st.correct, under: st.under, over: st.over, saved: `${st.saved}/${st.reds}`, tAvg: st.tAvg },
    secs: a.secs, code: verifyCode(s.email, a.at, r.total), version: '7'
  };
}

async function post(row) {
  const res = await fetch(rankingUrl(), { method: 'POST', body: JSON.stringify(row), headers: { 'Content-Type': 'text/plain;charset=utf-8' } });
  const j = await res.json(); if (!j.ok) throw new Error(j.error || 'error');
  return j;
}
/** Envia la partida; si falla, queda a la safata. Retorna 'sent' | 'queued' | 'off'. */
export async function submit(row) {
  if (!rankingOn()) return 'off';
  const box = readBox().filter(x => !(x.email === row.email && x.code === row.code)); box.push(row); writeBox(box);
  return (await flush()) ? 'sent' : 'queued';
}
/** Reintenta les partides pendents. Retorna true si la safata queda buida. */
let flushing = null;
export function flush() {
  // Un sol enviament alhora: si ja n'hi ha un en marxa, s'espera i es torna a mirar la safata.
  const run = () => doFlush().finally(() => { flushing = null; });
  flushing = flushing ? flushing.then(run, run) : run();
  return flushing;
}
async function doFlush() {
  if (!rankingOn()) return false;
  const box = readBox(), keep = [];
  for (const row of box) { try { await post(row); } catch { keep.push(row); } }
  writeBox(keep); return keep.length === 0;
}
export const pending = () => readBox().length;
/** Rànquing del grup: la millor partida de cada alumne (només nom i inicial). */
export async function fetchRanking() {
  const u = new URL(rankingUrl()); u.searchParams.set('group', GROUP);
  const res = await fetch(u, { cache: 'no-store' }); const j = await res.json();
  if (!j.ok) throw new Error(j.error || 'error');
  return j;
}
/** Nom curt (com el mostra el full): nom + inicial del primer cognom. */
export const shortName = n => { const p = String(n).trim().split(/\s+/); return p.length > 1 ? `${p[0]} ${p[1][0]}.` : p[0]; };
