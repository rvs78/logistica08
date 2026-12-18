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
function connections(G, x, z) {
  const edges = new Map();
  const add = k => {
    const n = G.nodes.get(k);
    if (n) edges.set(k, Math.hypot(n.x - x, n.z - z));
  };
  if (x >= COLS * P) {
    // Des de l'esplanada es pot anar directament a la porta o a Cartagena.
    add('H');
    for (let j = 0; j <= ROWS; j++) add(key(COLS, j));
    return edges;
  }
  const i = Math.round(x / P), j = Math.round(z / P);
  const vertical = Math.abs(x - i * P) < 12, horizontal = Math.abs(z - j * P) < 12;
  if (vertical && horizontal) add(key(i, j));
  else if (vertical || horizontal) {
    const a = vertical ? key(i, Math.floor(z / P)) : key(Math.floor(x / P), j);
    const b = vertical ? key(i, Math.ceil(z / P)) : key(Math.ceil(x / P), j);
    add(a); add(b);
    // No inicialitzar Dijkstra a l'altra banda d'un tall o de la zona vermella.
    if (edges.size === 2 && !G.adj.get(a).some(([k]) => k === b))
      edges.delete(edges.get(a) > edges.get(b) ? a : b);
  }
  if (!edges.size) add(nearestNode(G, x, z).k);
  return edges;
}

/** Camí mínim incloent la distància fins als extrems i el tram final. */
export function route(G, x, z, tx, tz, toHospital = false) {
  const starts = connections(G, x, z);
  const goals = toHospital ? new Map([['H', 0]]) : connections(G, tx, tz);
  const dist = new Map(starts), prev = new Map(), done = new Set();
  let end = null, d = Infinity;
  // Dins del mateix tram obert, sense volta per la cruïlla.
  if (!toHospital && starts.size === 2 && [...starts.keys()].every(k => goals.has(k)))
    d = Math.hypot(x - tx, z - tz);
  while (true) {
    let u = null, ud = d;
    for (const [k, cost] of dist) if (!done.has(k) && cost < ud) { u = k; ud = cost; }
    if (u === null) break;
    if (goals.has(u) && ud + goals.get(u) < d) { end = u; d = ud + goals.get(u); }
    done.add(u);
    for (const [v, w] of G.adj.get(u)) {
      if (ud + w < (dist.get(v) ?? Infinity)) { dist.set(v, ud + w); prev.set(v, u); }
    }
  }
  const pts = [[tx, tz]];
  for (let k = end; k; k = prev.get(k)) {
    const n = G.nodes.get(k);
    if (n.x !== pts[0][0] || n.z !== pts[0][1]) pts.unshift([n.x, n.z]);
  }
  if (x !== pts[0][0] || z !== pts[0][1]) pts.unshift([x, z]);
  return { pts, d };
}

/** Primer canvi de direcció del GPS. L'eix +Z correspon al sud. */
export function nextTurn(points, heading) {
  if (!points?.length) return null;
  let previous = heading, distance = 0;
  for (let k = 1; k < points.length; k++) {
    const [x, z] = points[k - 1], [tx, tz] = points[k];
    const length = Math.hypot(tx - x, tz - z);
    // El primer punt pot ser el centre d'una cruïlla que ja estem creuant.
    if (length < 9 && k === 1) continue;
    const bearing = Math.atan2(tx - x, tz - z);
    const delta = Math.atan2(Math.sin(bearing - previous), Math.cos(bearing - previous));
    if (Math.abs(delta) > .72) {
      const turn = Math.abs(delta) > 2.45 ? 'back' : delta > 0 ? 'left' : 'right';
      return { turn, distance: Math.round(distance) };
    }
    previous = bearing;
    distance += length;
  }
  return distance ? { turn: 'ahead', distance: Math.round(distance) } : null;
}
