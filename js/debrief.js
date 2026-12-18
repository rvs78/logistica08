// Balanç (F4, REQ-09): línia de temps de la partida i mapa del recorrido amb mapa de calor.
// Dades pures (timeline) + dibuix en SVG (pantalla) i canvas (pantalla i PDF).
import { P, COLS, ROWS, BLOCK, CHAMFER, GLORIES, HOSPITAL, RED_ZONE, SAGRADA, INCIDENTS, COLORS, VSTREETS, HSTREETS } from '../data/scenario.js';
import { contactRef, startRef, CONTACT_NAMES } from './triage/start.js';

const incNum = id => INCIDENTS.findIndex(i => i.id === id) + 1;
export const mmss = t => `${Math.floor(Math.max(0, t) / 60)}:${String(Math.round(Math.max(0, t)) % 60).padStart(2, '0')}`;

/** Una fila per víctima d'un avís que el CECOS ha arribat a trucar. Temps en segons de joc (g.t). */
export function timeline(g, K = 1) {
  const calls = Object.fromEntries((g.callLog || []).map(c => [c.id, c]));
  const end = Math.max(1, Math.round(g.t || 0));
  const rows = g.victims.filter(v => calls[v.inc]).map(v => {
    const c = calls[v.inc], vit0 = v.vit0 || v.vit;
    const ref = contactRef(vit0) === 'carrega' ? startRef(v.triage?.vitAt || vit0).color : null;
    return {
      id: v.id, who: v.who, inc: v.inc, n: incNum(v.inc),
      called: c.calledAt, answered: c.answeredAt, contact: v.contact?.at ?? null, decision: v.contact?.decision || null,
      loaded: v.loadedAt ?? null, arrived: v.arrivedAt ?? null, triage: v.triage?.at ?? null, color: v.triage?.color || null,
      retriage: v.retriage?.at ?? null, recolor: v.retriage?.color || null, lost: v.lostAt ?? null,
      deadline: v.deadline && startRef(vit0).color === 'red' ? Math.round(v.deadline * K) : null, ref
    };
  }).sort((a, b) => a.called - b.called || a.id.localeCompare(b.id));
  const missing = g.victims.length - rows.length;
  return { end, rows, missing };
}

/** Frase curta per a lectors de pantalla i per al PDF. */
export function rowSummary(r) {
  const p = [`avís ${r.n} a ${mmss(r.called)}`];
  if (r.contact != null) p.push(`primer contacte a ${mmss(r.contact)} (${CONTACT_NAMES[r.decision]})`); else p.push('no atesa');
  if (r.arrived != null) p.push(`al PMA a ${mmss(r.arrived)}`);
  if (r.triage != null) p.push(`triatge ${COLORS[r.color].n} a ${mmss(r.triage)}`);
  if (r.retriage != null) p.push(`retriatge ${COLORS[r.recolor].n} a ${mmss(r.retriage)}`);
  if (r.lost != null) p.push(`parada a ${mmss(r.lost)}`);
  return p.join(', ');
}

const HEX = { red: '#e53935', yellow: '#f2c200', green: '#2e9d4f', black: '#111' };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Gantt de la partida en SVG (tema fosc del joc). */
export function timelineSVG(tl) {
  const LW = 190, W = 940, RH = 30, top = 34, H = top + tl.rows.length * RH + 16;
  const x = t => LW + (W - LW - 16) * Math.min(1, Math.max(0, t) / tl.end);
  const step = tl.end > 2400 ? 600 : tl.end > 900 ? 300 : 120;
  let o = `<svg class="tlsvg" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="tlT tlD" xmlns="http://www.w3.org/2000/svg">
    <title id="tlT">Línia de temps de la partida</title><desc id="tlD">${esc(tl.rows.map(r => `${r.who}: ${rowSummary(r)}`).join('. '))}</desc>`;
  for (let t = 0; t <= tl.end; t += step) o += `<line x1="${x(t)}" x2="${x(t)}" y1="${top - 8}" y2="${H - 10}" class="tl-grid"/><text x="${x(t)}" y="${top - 14}" class="tl-ax" text-anchor="middle">${t / 60} min</text>`;
  tl.rows.forEach((r, i) => {
    const y = top + i * RH + RH / 2;
    o += `<text x="8" y="${y + 4}" class="tl-lab"><tspan class="tl-n">${r.n}</tspan><tspan dx="7">${esc(r.who.length > 22 ? r.who.slice(0, 21) + '…' : r.who)}</tspan></text>`;
    const until = r.contact ?? tl.end;
    o += `<line x1="${x(r.called)}" x2="${x(until)}" y1="${y}" y2="${y}" class="tl-wait"/>`;
    if (r.loaded != null) o += `<line x1="${x(r.loaded)}" x2="${x(r.arrived ?? tl.end)}" y1="${y}" y2="${y}" class="tl-ride"/>`;
    if (r.arrived != null && (r.triage == null || r.triage > r.arrived)) o += `<line x1="${x(r.arrived)}" x2="${x(r.triage ?? tl.end)}" y1="${y}" y2="${y}" class="tl-pma"/>`;
    if (r.deadline != null) o += `<line x1="${x(r.deadline)}" x2="${x(r.deadline)}" y1="${y - 10}" y2="${y + 10}" class="tl-dl"/>`;
    o += `<circle cx="${x(r.called)}" cy="${y}" r="3.5" class="tl-call"/>`;
    if (r.contact != null && r.decision !== 'carrega') o += `<rect x="${x(r.contact) - 5}" y="${y - 5}" width="10" height="10" transform="rotate(45 ${x(r.contact)} ${y})" class="tl-dec ${r.decision}"/>`;
    if (r.triage != null) o += `<circle cx="${x(r.triage)}" cy="${y}" r="7" fill="${HEX[r.color]}" class="tl-tri"/>`;
    if (r.retriage != null) o += `<circle cx="${x(r.retriage)}" cy="${y}" r="7" fill="${HEX[r.recolor]}" class="tl-tri re"/>`;
    if (r.lost != null) o += `<path d="M${x(r.lost) - 5} ${y - 5}l10 10m0-10l-10 10" class="tl-lost"/>`;
  });
  return o + '</svg>';
}

/* ---------------- Mapa del recorregut ---------------- */
const PAD = 14, WW = GLORIES.x1 + PAD + 24, ZZ = ROWS * P + 20 + 24;
const THEMES = {
  dark: { bg: '#141a26', block: '#2c3445', sagrada: '#5b5040', park: '#22382b', street: 'rgba(255,255,255,.42)', route: 'rgba(255,255,255,.55)', label: '#fff', hosp: '#2e7d32' },
  light: { bg: '#f4f5f8', block: '#d9dde6', sagrada: '#e3d6c0', park: '#d6ead9', street: 'rgba(40,48,66,.6)', route: 'rgba(20,26,38,.55)', label: '#fff', hosp: '#2e7d32' }
};
const RAMP = [[0, [40, 90, 255]], [.35, [0, 200, 255]], [.6, [255, 230, 0]], [.85, [255, 120, 0]], [1, [230, 30, 30]]];
const ramp = v => { for (let i = 1; i < RAMP.length; i++) if (v <= RAMP[i][0]) { const [a, ca] = RAMP[i - 1], [b, cb] = RAMP[i], f = (v - a) / (b - a); return ca.map((c, k) => Math.round(c + (cb[k] - c) * f)); } return RAMP[RAMP.length - 1][1]; };

/** Dibuixa el recorregut (mapa de calor + traça + avisos + incidències) en un canvas. Retorna estadístiques. */
export function drawRouteMap(canvas, g, { theme = 'dark', width = 1000 } = {}) {
  const T = THEMES[theme], sc = width / WW;
  canvas.width = Math.round(WW * sc); canvas.height = Math.round(ZZ * sc);
  const c = canvas.getContext('2d'), X = x => (x + PAD + 12) * sc, Z = z => (z + PAD + 12) * sc;
  c.fillStyle = T.bg; c.fillRect(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) {
    const cx = (i + .5) * P, cz = (j + .5) * P, h = BLOCK / 2, k = CHAMFER;
    c.fillStyle = i === SAGRADA.col && j === SAGRADA.row ? T.sagrada : T.block;
    c.beginPath();
    [[-h + k, -h], [h - k, -h], [h, -h + k], [h, h - k], [h - k, h], [-h + k, h], [-h, h - k], [-h, -h + k]].forEach(([dx, dz], n) => n ? c.lineTo(X(cx + dx), Z(cz + dz)) : c.moveTo(X(cx + dx), Z(cz + dz)));
    c.closePath(); c.fill();
  }
  c.fillStyle = T.park; c.fillRect(X(GLORIES.x0), Z(GLORIES.z0), (GLORIES.x1 - GLORIES.x0) * sc, (GLORIES.z1 - GLORIES.z0) * sc);
  c.save(); c.beginPath(); c.rect(X(RED_ZONE.x0), Z(RED_ZONE.z0 - 4), (RED_ZONE.x1 - RED_ZONE.x0) * sc, (RED_ZONE.z1 - RED_ZONE.z0 + 8) * sc); c.clip();
  c.strokeStyle = 'rgba(229,57,53,.8)'; c.lineWidth = 3 * sc; for (let k = -40; k < 200; k += 8) { c.beginPath(); c.moveTo(X(RED_ZONE.x0 + k), Z(RED_ZONE.z0 - 10)); c.lineTo(X(RED_ZONE.x0 + k + 30), Z(RED_ZONE.z1 + 10)); c.stroke(); }
  c.restore();
  // Mapa de calor: densitat del recorregut en cel·les de 6 m, interpolant entre punts i amb desenfocament.
  const CELL = 6, gw = Math.ceil(WW / CELL), gh = Math.ceil(ZZ / CELL), D = new Float32Array(gw * gh);
  const tr = g.trail || [];
  const add = (x, z) => { const i = Math.floor((x + PAD + 12) / CELL), j = Math.floor((z + PAD + 12) / CELL); if (i >= 0 && j >= 0 && i < gw && j < gh) D[j * gw + i] += 1; };
  let dist = 0, foot = 0;
  for (let k = 0; k < tr.length; k++) {
    const [x, z] = tr[k]; add(x, z);
    if (k) { const [x0, z0] = tr[k - 1], d = Math.hypot(x - x0, z - z0); if (d < 120) { dist += d; if (tr[k][2]) foot += d; const n = Math.floor(d / 4); for (let s = 1; s < n; s++) add(x0 + (x - x0) * s / n, z0 + (z - z0) * s / n); } }
  }
  const blur = (src) => { const o = new Float32Array(src.length); for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { let s = 0, n = 0; for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) { const a = i + di, b = j + dj; if (a >= 0 && b >= 0 && a < gw && b < gh) { s += src[b * gw + a]; n++; } } o[j * gw + i] = s / n; } return o; };
  const B = blur(blur(D)); let max = 0; for (const v of B) max = Math.max(max, v);
  if (max > 0) {
    const hc = document.createElement('canvas'); hc.width = gw; hc.height = gh;
    const hx = hc.getContext('2d'), im = hx.createImageData(gw, gh);
    for (let k = 0; k < B.length; k++) { const v = Math.sqrt(B[k] / max); if (v < .06) continue; const [r, gg, b] = ramp(v); im.data[k * 4] = r; im.data[k * 4 + 1] = gg; im.data[k * 4 + 2] = b; im.data[k * 4 + 3] = Math.round(70 + 150 * v); }
    hx.putImageData(im, 0, 0); c.imageSmoothingEnabled = true; c.drawImage(hc, 0, 0, gw * CELL * sc, gh * CELL * sc);
  }
  // Traça: ambulància contínua, a peu puntejada.
  c.lineJoin = c.lineCap = 'round'; c.lineWidth = Math.max(1, 1.6 * sc * 2.4);
  for (let k = 1; k < tr.length; k++) {
    const [x0, z0] = tr[k - 1], [x, z, f] = tr[k]; if (Math.hypot(x - x0, z - z0) > 120) continue;
    c.strokeStyle = T.route; c.setLineDash(f ? [3, 4] : []); c.beginPath(); c.moveTo(X(x0), Z(z0)); c.lineTo(X(x), Z(z)); c.stroke();
  }
  c.setLineDash([]);
  // Noms de carrer
  c.fillStyle = T.street; c.font = `600 ${Math.max(9, 12 * sc * 1.1)}px "DM Sans", sans-serif`; c.textAlign = 'center';
  VSTREETS.forEach((n, i) => { if (i % 2) c.fillText(n, X(i * P), Z(-6)); });
  c.textAlign = 'left'; HSTREETS.forEach((n, j) => c.fillText(n, X(-10) + 2, Z(j * P) - 3));
  // Hospital
  const r0 = 11 * sc * 1.6; c.fillStyle = T.hosp; c.beginPath(); c.arc(X(HOSPITAL.x), Z(HOSPITAL.z), r0, 0, 7); c.fill();
  c.fillStyle = '#fff'; c.fillRect(X(HOSPITAL.x) - r0 * .2, Z(HOSPITAL.z) - r0 * .6, r0 * .4, r0 * 1.2); c.fillRect(X(HOSPITAL.x) - r0 * .6, Z(HOSPITAL.z) - r0 * .2, r0 * 1.2, r0 * .4);
  // Incidències de la conducció
  (g.marks || []).forEach(m => {
    const x = X(m.x), z = Z(m.z), s = 6 * sc * 1.5;
    c.strokeStyle = m.k === 'red' ? '#e53935' : '#ff8a00'; c.lineWidth = 3 * sc * 1.2;
    c.beginPath(); c.moveTo(x - s, z - s); c.lineTo(x + s, z + s); c.moveTo(x + s, z - s); c.lineTo(x - s, z + s); c.stroke();
  });
  // Avisos assignats (número de l'avís; vora verda si totes les víctimes ateses)
  const ann = g.announced || [];
  INCIDENTS.forEach((inc, k) => {
    if (!ann.includes(inc.id)) return;
    const vs = g.victims.filter(v => v.inc === inc.id), done = vs.every(v => v.contact?.decision);
    const x = X(inc.x), z = Z(inc.z), r = 10 * sc * 1.6;
    c.fillStyle = done ? '#1f2a3d' : '#b3261e'; c.strokeStyle = done ? '#7ee2a0' : '#fff'; c.lineWidth = 2.2;
    c.beginPath(); c.arc(x, z, r, 0, 7); c.fill(); c.stroke();
    c.fillStyle = T.label; c.font = `800 ${Math.round(r * 1.15)}px "Barlow Condensed", "DM Sans", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(k + 1), x, z + 1);
  });
  c.textBaseline = 'alphabetic';
  return { dist: Math.round(dist), foot: Math.round(foot), crashes: (g.marks || []).filter(m => m.k === 'crash').length, red: (g.marks || []).filter(m => m.k === 'red').length, points: tr.length };
}
