// Graf de carrers (cruïlles de la trama) i camí més curt (Dijkstra) per al GPS. Evita la zona vermella.
import { P, COLS, ROWS, RED_ZONE, HOSPITAL } from '../../data/scenario.js';

const key = (i, j) => `${i},${j}`;
/** @param {Array} cuts trams tallats per les rèpliques: [[i,j],[i,j]] */
export function buildGraph(cuts = []) {
  const nodes = new Map(), adj = new Map();
  const addN = (k, x, z) => { nodes.set(k, { k, x, z }); adj.set(k, []); };
  for (let i = 0; i <= COLS; i++) for (let j = 0; j <= ROWS; j++) addN(key(i, j), i * P, j * P);
  addN('H', HOSPITAL.door.x, HOSPITAL.door.z);
  const cut = new Set();
  [RED_ZONE.edge, ...cuts].forEach(([a, b]) => { cut.add(key(...a) + '|' + key(...b)); cut.add(key(...b) + '|' + key(...a)); });
  const link = (a, b) => { if (cut.has(a + '|' + b)) return; const A = nodes.get(a), B = nodes.get(b), d = Math.hypot(A.x - B.x, A.z - B.z); adj.get(a).push([b, d]); adj.get(b).push([a, d]); };
  for (let i = 0; i <= COLS; i++) for (let j = 0; j <= ROWS; j++) { if (i < COLS) link(key(i, j), key(i + 1, j)); if (j < ROWS) link(key(i, j), key(i, j + 1)); }
  for (let j = 0; j <= ROWS; j++) link(key(COLS, j), 'H'); // esplanada oberta de les Glòries
  return { nodes, adj };
}
// Punt de la xarxa més proper: cruïlla més propera que no quedi a l'altra banda d'una illa.
function nearestNode(G, x, z) {
  let best = null, bd = Infinity;
  for (const n of G.nodes.values()) { const d = Math.hypot(n.x - x, n.z - z); if (d < bd) { bd = d; best = n; } }
  return best;
}
// Els dos extrems del tram de carrer on és un punt (si és en un carrer), per sortir en la bona direcció.
function segmentEnds(x, z) {
  const fi = x / P, fj = z / P, ri = Math.round(fi), rj = Math.round(fj);
  if (Math.abs(fi - ri) * P < 12) { const j0 = Math.max(0, Math.min(ROWS - 1, Math.floor(fj))); return [key(ri, j0), key(ri, j0 + 1)]; }
  if (Math.abs(fj - rj) * P < 12) { const i0 = Math.max(0, Math.min(COLS - 1, Math.floor(fi))); return [key(i0, rj), key(i0 + 1, rj)]; }
  return null;
}
function dijkstra(G, starts, goals) {
  const dist = new Map(), prev = new Map(), done = new Set();
  for (const [k, d] of starts) if (G.nodes.has(k)) dist.set(k, d);
  while (true) {
    let u = null, ud = Infinity;
    for (const [k, d] of dist) if (!done.has(k) && d < ud) { ud = d; u = k; }
    if (u === null) return null;
    if (goals.has(u)) { const path = [u]; while (prev.has(path[0])) path.unshift(prev.get(path[0])); return { path, d: ud + goals.get(u) }; }
    done.add(u);
    for (const [v, w] of G.adj.get(u)) { const nd = ud + w; if (nd < (dist.get(v) ?? Infinity)) { dist.set(v, nd); prev.set(v, u); } }
  }
}
/** Ruta de (x,z) a (tx,tz) com a llista de punts. */
export function route(G, x, z, tx, tz, toHospital = false) {
  const ends = segmentEnds(x, z);
  const starts = ends ? ends.filter(k => G.nodes.has(k)).map(k => [k, Math.hypot(G.nodes.get(k).x - x, G.nodes.get(k).z - z)]) : [[nearestNode(G, x, z).k, 0]];
  const goals = new Map();
  if (toHospital) goals.set('H', 0);
  else { const te = segmentEnds(tx, tz); (te || [nearestNode(G, tx, tz).k]).forEach(k => goals.set(k, Math.hypot(G.nodes.get(k).x - tx, G.nodes.get(k).z - tz))); }
  const res = dijkstra(G, starts, goals);
  if (!res) return { pts: [[x, z], [tx, tz]], d: Math.hypot(tx - x, tz - z) };
  return { pts: [[x, z], ...res.path.map(k => [G.nodes.get(k).x, G.nodes.get(k).z]), [tx, tz]], d: res.d };
}
