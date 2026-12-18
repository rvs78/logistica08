// Informe PDF (REQ-09) amb jsPDF: nota, blocs, matriu, víctima per víctima, ràdio i intents.
import { APP_NAME, ACTIVITY, MODULE, COURSE, GROUP, RA, SCHOOL, AUTHOR } from './config.js';
import { COLORS, COLOR_KEYS, ZONES, INCIDENTS, TAGS } from '../data/scenario.js';
import { CONTACT_NAMES, STEP_NAMES, MANEUVERS, hash } from './triage/start.js';
import { timeline, rowSummary, drawRouteMap } from './debrief.js';
import { CANVA } from './config.js';

const NAVY = [30, 39, 66], INK = [43, 49, 66], MUTED = [92, 100, 120], CASE = [169, 80, 42], OK = [31, 122, 74], MID = [138, 90, 0], KO = [179, 38, 30], LINE = [215, 219, 228];
const TC = { red: [198, 40, 40], yellow: [224, 168, 0], green: [46, 125, 50], black: [27, 27, 27] };
// Helvetica (WinAnsi): canvia els caràcters que no hi són.
const t = s => String(s ?? '').replace(/→/g, '>').replace(/≥/g, '>=').replace(/≤/g, '<=').replace(/₂/g, '2').replace(/[«»]/g, '"').replace(/[■▲●✕]/g, '').replace(/[^\x00-\xFF–—‘’“”•…€]/g, '');
const dec = n => String(n).replace('.', ',');
const colorPct = p => p >= 70 ? OK : p >= 40 ? MID : KO;
const opc = s => { const x = 6 * 3600 + Math.round(s); return `H+${String(Math.floor(x / 3600)).padStart(2, '0')}:${String(Math.floor(x % 3600 / 60)).padStart(2, '0')}`; };

export async function buildReport(s, a, r, { K = 1, save = true } = {}) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = 210, H = 297, M = 14, CW = W - 2 * M, g = a.game;
  let y = 0;
  const now = new Date(), date = now.toLocaleDateString('ca-ES') + ' ' + now.toLocaleTimeString('ca-ES', { hour: '2-digit', minute: '2-digit' });
  const code = (hash(`${s.email}|${a.at}|${r.total}`) % 1e6).toString(36).toUpperCase().padStart(4, '0');
  const set = (sz, st = 'normal', c = INK) => { doc.setFont('helvetica', st); doc.setFontSize(sz); doc.setTextColor(...c); };
  const foot = () => { const n = doc.getNumberOfPages(); for (let i = 1; i <= n; i++) { doc.setPage(i); set(7.5, 'normal', MUTED); doc.setDrawColor(...LINE); doc.line(M, H - 11, W - M, H - 11); doc.text(t(`${APP_NAME} · ${s.name} · ${s.email} · codi ${code}`), M, H - 7); doc.text(`${i} / ${n}`, W - M, H - 7, { align: 'right' }); } };
  const need = h => { if (y + h > H - 16) { doc.addPage(); y = 16; } };
  const title = (txt, sz = 13) => { y += 4; need(14); set(sz, 'bold', NAVY); doc.text(t(txt), M, y); y += 2.5; doc.setDrawColor(...CASE); doc.setLineWidth(.6); doc.line(M, y, M + 22, y); doc.setLineWidth(.2); y += 5; };
  const para = (txt, sz = 9.5, c = INK, st = 'normal', x = M, w = CW) => { set(sz, st, c); const L = doc.splitTextToSize(t(txt), w); need(L.length * sz * .42 + 1); doc.text(L, x, y); y += L.length * sz * .42 + 1.2; };
  const bar = (x, yy, w, h, pct, col) => { doc.setFillColor(232, 235, 242); doc.roundedRect(x, yy, w, h, h / 2, h / 2, 'F'); if (pct > 0) { doc.setFillColor(...col); doc.roundedRect(x, yy, Math.max(h, w * Math.min(1, pct / 100)), h, h / 2, h / 2, 'F'); } };
  const table = (cols, rows, { sz = 8.2 } = {}) => {
    const lh = sz * .42, pad = 1.6;
    const head = () => { doc.setFillColor(232, 235, 242); doc.rect(M, y, CW, lh + 2 * pad, 'F'); set(sz, 'bold', NAVY); let x = M; cols.forEach(c => { doc.text(t(c.h), x + pad, y + pad + lh * .8); x += c.w; }); y += lh + 2 * pad; };
    need(lh * 3 + 8); head();
    rows.forEach(row => {
      const cells = row.map((v, i) => doc.splitTextToSize(t(typeof v === 'object' && v ? v.txt : v), cols[i].w - 2 * pad));
      const h = Math.max(...cells.map(c => c.length)) * lh + 2 * pad;
      if (y + h > H - 16) { doc.addPage(); y = 16; head(); }
      let x = M;
      row.forEach((v, i) => { const c = typeof v === 'object' && v ? v : {}; set(sz, c.bold ? 'bold' : 'normal', c.col || INK); doc.text(cells[i], x + pad, y + pad + lh * .8); x += cols[i].w; });
      doc.setDrawColor(...LINE); doc.line(M, y + h, M + CW, y + h); y += h;
    });
    y += 3;
  };

  /* ---- Pàgina 1 ---- */
  doc.setFillColor(...NAVY); doc.rect(0, 0, W, 34, 'F');
  set(18, 'bold', [255, 255, 255]); doc.text(t(`${APP_NAME} · Informe de la partida`), M, 14);
  set(9, 'normal', [220, 225, 240]); doc.text(t(`${MODULE} · ${COURSE} · ${GROUP}`), M, 21); doc.text(t(`${RA} · ${ACTIVITY} · ${SCHOOL}`), M, 26.5);
  doc.text(t(`Data: ${date}`), W - M, 14, { align: 'right' }); doc.text(t(`Codi de verificació: ${code}`), W - M, 21, { align: 'right' });
  y = 44; set(12, 'bold', NAVY); doc.text(t(s.name), M, y);
  set(9.5, 'normal', MUTED); doc.text(t(`${s.email} · partida ${a.n} · durada ${opc(a.secs).replace('H+06:', '')} min de joc · intents: ${s.attempts.length}`), M, y + 5.5);
  y = 56; const gc = r.grade >= 5 ? OK : KO;
  doc.setFillColor(...gc); doc.roundedRect(M, y, 52, 40, 4, 4, 'F');
  set(9, 'normal', [255, 255, 255]); doc.text('Nota', M + 5, y + 7); set(34, 'bold', [255, 255, 255]); doc.text(dec(r.grade), M + 5, y + 24); set(10, 'bold', [255, 255, 255]); doc.text(t(r.qual), M + 5, y + 32);
  set(8, 'normal', [255, 255, 255]); doc.text(`${dec(r.total)} / 100 punts`, M + 47, y + 36, { align: 'right' });
  const sx = M + 58, sw = CW - 58; let by = y + 3;
  r.blocks.forEach(b => { set(8.8, 'normal', INK); doc.text(t(b.n), sx, by); set(8.8, 'bold', NAVY); doc.text(`${dec(b.pts)} / ${b.max}  ·  ${b.pct} %`, sx + sw, by, { align: 'right' }); bar(sx, by + 1.9, sw, 2.2, b.pct, colorPct(b.pct)); by += 7.8; });
  y = 104;
  para('Nota = 1 + 9 × punts / 100. Precisió (45): encert 1, sobretriatge 0,5, infratriatge 0. Maniobres (15): les immediates que calen i cap de sobres (en una catàstrofe no es fa RCP). Recursos (15): primer contacte, polsera, víctimes vermelles a temps i retriatge. Seguretat (10): zona vermella i xocs. Temps (15): temps mitjà de triatge.', 8, MUTED);
  title('Estadístiques', 11.5);
  const st = r.stats;
  const stats = [['Víctimes ateses', `${st.attended} / ${st.victims}`], ['Triades a l\'hospital', `${st.triaged} / ${st.hospNeeded}`], ['Encerts de color', String(st.correct)], ['Infratriatges', String(st.under)], ['Sobretriatges', String(st.over)], ['Vermells a temps', `${st.saved} / ${st.reds}`], ['Retriatges fets', String(st.retriage)], ['Temps mitjà de triatge', `${st.tAvg} s`], ['Entrades a zona vermella', String(st.redZone)], ['Xocs', String(st.crashes)]];
  const cw = CW / 3; stats.forEach((x, i) => { const xx = M + (i % 3) * cw, yy = y + Math.floor(i / 3) * 14; doc.setFillColor(247, 243, 236); doc.roundedRect(xx, yy, cw - 3, 12, 2, 2, 'F'); set(7.6, 'normal', MUTED); doc.text(t(x[0]), xx + 3, yy + 4.6); set(11, 'bold', NAVY); doc.text(t(x[1]), xx + 3, yy + 10); });
  y += 59;
  title('Matriu de triatge', 11.5);
  para('Files: color correcte segons START. Columnes: color assignat. La diagonal són encerts.', 8, MUTED);
  const cell = 24, x0 = M + 30;
  COLOR_KEYS.forEach((k, i) => { set(8.5, 'bold', TC[k]); doc.text(t(COLORS[k].n), x0 + i * cell + cell / 2, y + 4, { align: 'center' }); });
  y += 6;
  COLOR_KEYS.forEach(ref => {
    set(8.5, 'bold', TC[ref]); doc.text(t(COLORS[ref].n), M, y + 5.5);
    COLOR_KEYS.forEach((got, i) => { const n = r.matrix[ref][got]; doc.setDrawColor(...LINE); if (n) { doc.setFillColor(...(ref === got ? [227, 243, 234] : [251, 229, 227])); doc.rect(x0 + i * cell, y, cell, 8, 'FD'); } else doc.rect(x0 + i * cell, y, cell, 8); if (n) { set(10, 'bold', INK); doc.text(String(n), x0 + i * cell + cell / 2, y + 5.6, { align: 'center' }); } });
    y += 8;
  });
  y += 4;

  /* ---- Per repassar (obre la pàgina 2, amb la línia de temps) ---- */
  doc.addPage(); y = 12; title('Què has de millorar', 13);
  if (r.improve?.length) r.improve.forEach((x, i) => para(`${i + 1}. ${x.txt} (diap. ${x.d})`, 9, INK));
  else para('Res a destacar: torn excel·lent.', 9, OK, 'bold');
  if (r.strengths?.length) { y += 1; para(`Punts forts: ${r.strengths.join(' · ')}`, 8.6, OK, 'bold'); }
  if (r.errs) {
    const E = r.errs, L = [['Infratriatges', E.under], ['Sobretriatges', E.over], ['Maniobres mal triades', E.maneuver], ['RCP en una catàstrofe', E.rcp], ['Primer contacte', E.contact], ['Vermells fora de temps', E.late], ['No ateses', E.unattended], ['Retriatges', E.retriage], ['Polsera a la roba', E.tag], ['Triatges > 60 s', E.slow], ['Zona vermella', E.redZone], ['Xocs', E.crashes], ['Pistes', E.hint]];
    y += 2; need(22); set(8.5, 'bold', NAVY); doc.text('Errors del torn', M, y); y += 2;
    const cw4 = CW / 4; L.forEach((x, i) => { const xx = M + (i % 4) * cw4, yy = y + Math.floor(i / 4) * 7.5; doc.setFillColor(...(x[1] ? [251, 229, 227] : [227, 243, 234])); doc.rect(xx, yy, cw4 - 2, 6.5, 'F'); set(7.6, 'bold', x[1] ? KO : OK); doc.text(String(x[1]), xx + 2, yy + 4.5); set(7.4, 'normal', INK); doc.text(t(x[0]), xx + 8, yy + 4.5); });
    y += Math.ceil(L.length / 4) * 7.5 + 2;
  }
  title('Per repassar', 13);
  if (r.review.length) {
    para('Diapositives de «UD3 · La resposta» on es treballa cada error d\'aquesta partida (de més a menys errors):', 8.5, MUTED);
    table([{ h: 'Diapositiva', w: 26 }, { h: 'Què has de repassar', w: CW - 48 }, { h: 'Errors', w: 22 }], r.review.map(x => [{ txt: `diap. ${x.d}`, bold: true, col: CASE }, x.topic, String(x.n)]), { sz: 8.2 });
    para(`Presentació de la UD3: ${CANVA}`, 8, MUTED);
  } else para('Cap error en aquesta partida: no hi ha res a repassar.', 9, OK, 'bold');

  /* ---- Línia de temps ---- */
  title('Línia de temps del torn', 13);
  const tl = timeline(g, K);
  para('Cada fila és una víctima, des de la trucada del CECOS fins al triatge. Eix: minuts de joc des de l\'inici del torn. Gris discontinu: esperant atenció · groc: a bord · blau: al PMA esperant el triatge · cercle: color del triatge (amb vora discontínua, retriatge) · rombe: punt de trobada o coberta · ratlla vermella: temps límit d\'un vermell · X: parada.', 7.8, MUTED);
  if (tl.rows.length) {
    const LW = 50, px0 = M + LW, pw = CW - LW - 2, RH = 6.4, X = tt => px0 + pw * Math.min(1, Math.max(0, tt) / tl.end);
    const step = tl.end > 2400 ? 600 : tl.end > 900 ? 300 : 120;
    need(10 + tl.rows.length * RH); y += 4;
    const y0 = y;
    doc.setLineWidth(.15); doc.setDrawColor(...LINE);
    for (let tt = 0; tt <= tl.end; tt += step) { doc.line(X(tt), y0 - 1.5, X(tt), y0 + tl.rows.length * RH); set(6.8, 'normal', MUTED); doc.text(`${tt / 60} min`, X(tt), y0 - 2.5, { align: 'center' }); }
    tl.rows.forEach((row, i) => {
      const yy = y0 + i * RH + RH / 2;
      set(7.4, 'bold', CASE); doc.text(String(row.n), M, yy + 1); set(7.4, 'normal', INK); doc.text(t(row.who.length > 27 ? row.who.slice(0, 26) + '…' : row.who), M + 4, yy + 1);
      doc.setLineDashPattern([.8, .8], 0); doc.setDrawColor(150, 156, 170); doc.setLineWidth(.5); doc.line(X(row.called), yy, X(row.contact ?? tl.end), yy); doc.setLineDashPattern([], 0);
      if (row.loaded != null) { doc.setDrawColor(230, 196, 0); doc.setLineWidth(1.8); doc.line(X(row.loaded), yy, X(row.arrived ?? tl.end), yy); }
      if (row.arrived != null && (row.triage == null || row.triage > row.arrived)) { doc.setDrawColor(47, 123, 255); doc.setLineWidth(1.8); doc.line(X(row.arrived), yy, X(row.triage ?? tl.end), yy); }
      if (row.deadline != null) { doc.setDrawColor(...KO); doc.setLineWidth(.6); doc.line(X(row.deadline), yy - 2.4, X(row.deadline), yy + 2.4); }
      doc.setLineWidth(.3); doc.setFillColor(...NAVY); doc.circle(X(row.called), yy, .8, 'F');
      if (row.contact != null && row.decision !== 'carrega') { const cx = X(row.contact); doc.setFillColor(...(row.decision === 'cobreix' ? TC.black : TC.green)); doc.setDrawColor(255, 255, 255); doc.triangle(cx, yy - 1.6, cx + 1.6, yy, cx, yy + 1.6, 'F'); doc.triangle(cx, yy - 1.6, cx - 1.6, yy, cx, yy + 1.6, 'F'); }
      if (row.triage != null) { doc.setFillColor(...TC[row.color]); doc.setDrawColor(...INK); doc.circle(X(row.triage), yy, 1.5, 'FD'); }
      if (row.retriage != null) { doc.setFillColor(...TC[row.recolor]); doc.setDrawColor(...INK); doc.setLineDashPattern([.5, .4], 0); doc.circle(X(row.retriage), yy, 1.5, 'FD'); doc.setLineDashPattern([], 0); }
      if (row.lost != null) { const cx = X(row.lost); doc.setDrawColor(...KO); doc.setLineWidth(.6); doc.line(cx - 1.3, yy - 1.3, cx + 1.3, yy + 1.3); doc.line(cx + 1.3, yy - 1.3, cx - 1.3, yy + 1.3); }
    });
    doc.setLineWidth(.2); y = y0 + tl.rows.length * RH + 4;
    table([{ h: 'Víctima', w: 46 }, { h: 'Seqüència (minuts de joc)', w: CW - 46 }], tl.rows.map(row => [`${row.n} · ${row.who}`, rowSummary(row)]), { sz: 7.2 });
    if (tl.missing) para(`${tl.missing} víctimes no surten perquè el seu avís no va arribar a entrar.`, 7.8, MUTED);
  } else para('No has respost cap avís.', 9, MUTED);

  /* ---- Recorregut ---- */
  const cv = document.createElement('canvas'), ms = drawRouteMap(cv, g, { theme: 'light', width: 1400 });
  const mh = CW * cv.height / cv.width; need(mh + 34); // el títol no queda sol al final de la pàgina
  title('Recorregut i mapa de calor', 13);
  doc.addImage(cv.toDataURL('image/jpeg', .86), 'JPEG', M, y, CW, mh); doc.setDrawColor(...LINE); doc.rect(M, y, CW, mh); y += mh + 4;
  const km = n => n >= 1000 ? `${dec((n / 1000).toFixed(1))} km` : `${n} m`;
  para(`Distància: ${km(ms.dist)} (a peu: ${km(ms.foot)}) · xocs: ${ms.crashes} · entrades a la zona vermella: ${ms.red}. Color: on has passat més temps (blau poc, vermell molt). Línia contínua: ambulància; puntejada: a peu. Cercles: avisos (vora verda si totes les víctimes ateses). Creus: xocs (taronja) i entrades a la zona vermella (vermell). Creu blanca sobre verd: PMA de les Glòries.`, 7.8, MUTED);

  /* ---- Víctima per víctima ---- */
  doc.addPage(); y = 16; title('Víctima per víctima', 13);
  const incName = id => INCIDENTS.find(i => i.id === id)?.where || '';
  table([{ h: 'Víctima', w: 40 }, { h: 'Primer contacte', w: 32 }, { h: 'Triatge', w: 40 }, { h: 'Correcte', w: 18 }, { h: 'Observacions', w: CW - 130 }],
    r.rows.map(row => {
      const v = row.v, tr = v.triage;
      return [{ txt: `${v.who}\n${incName(v.inc)}\n${v.injury}`, bold: false },
        row.cGot ? CONTACT_NAMES[row.cGot] : 'No atesa',
        tr ? { txt: `${COLORS[tr.color].n.toUpperCase()} · ${ZONES[tr.zone]}\nPolsera: ${TAGS[tr.tag]}\n${tr.secs} s · ${tr.man ? `maniobres: ${tr.man.length ? tr.man.map(x => MANEUVERS[x]).join(', ') : 'cap'}${tr.hint ? ' · amb pista' : ''}` : `passos: ${[...new Set(tr.steps)].map(x => STEP_NAMES[x]).join(' > ')}`}${tr.rrEst != null ? `\nFR comptada: ${tr.rrEst} rpm` : ''}${v.retriage ? `\nRetriatge: ${COLORS[v.retriage.color].n.toUpperCase()}` : (v.needsRetriage ? '\nRetriatge: no fet' : '')}`, col: TC[tr.color], bold: true } : '—',
        row.hosp ? { txt: COLORS[row.ref].n.toUpperCase(), col: TC[row.ref], bold: true } : CONTACT_NAMES[row.cRef],
        row.notes.length ? row.notes.join('\n') : { txt: 'Tot correcte.', col: OK, bold: true }];
    }), { sz: 7.4 });

  /* ---- Ràdio ---- */
  title('Registre de la ràdio', 13);
  table([{ h: 'Hora', w: 20 }, { h: 'Qui', w: 22 }, { h: 'Missatge', w: CW - 42 }], g.log.map(e => [opc(e.t), e.who, e.text]), { sz: 7.4 });
  title('Intents', 13);
  table([{ h: 'Partida', w: 18 }, { h: 'Data', w: 44 }, { h: 'Víctimes triades', w: 34 }, { h: 'Punts', w: 24 }, { h: 'Nota', w: CW - 120 }],
    s.attempts.map(x => [String(x.n), new Date(x.at).toLocaleString('ca-ES'), `${x.stats.triaged} / ${x.stats.hospNeeded}`, dec(x.total), { txt: dec(x.grade), bold: true }]));
  need(40); title('Valoració del professor', 11.5); doc.setDrawColor(...LINE); doc.roundedRect(M, y, CW, 30, 2, 2); set(8, 'normal', MUTED); doc.text(t(`Nota final: ______      Signatura: ${AUTHOR}`), M + 3, y + 26); y += 34;
  foot();
  const safe = s.name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '_');
  doc.__name = `Logistica_UD3_Replica_BCN_${safe}_p${a.n}.pdf`;
  if (save) doc.save(doc.__name);
  return doc;
}
