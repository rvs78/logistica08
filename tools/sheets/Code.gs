/**
 * Rèplica BCN · Rànquing de classe (F5) — Google Apps Script vinculat al full de càlcul del professor.
 *
 * doPost: el joc hi envia cada partida acabada (una fila a la pestanya «Partides»).
 * doGet:  retorna el rànquing (la millor partida de cada alumne) en JSON, SENSE correus:
 *         només el nom i la inicial del cognom.
 *
 * Instal·lació: vegeu tools/sheets/README.md.
 */
const SHEET = 'Partides';
const HEAD = ['Data', 'Nom', 'Correu', 'Grup', 'Partida', 'Nota', 'Punts', 'Qualificació',
  'Precisió (45)', 'Maniobres (15)', 'Recursos (15)', 'Seguretat (10)', 'Temps (15)',
  'Víctimes ateses', 'Triades', 'Encerts', 'Infratriatges', 'Sobretriatges', 'Vermells a temps', 'Temps mitjà (s)',
  'Durada (s)', 'Codi', 'Versió'];
// Clau de l'aula (la mateixa que RANKING_KEY a js/config.js). No és secreta del tot (és al codi del joc),
// però evita que hi escrigui qualsevol bot.
const KEY = 'rbcn-tes1m';
const EMAIL_RE = /^[a-z0-9._%+-]+@isvh\.cat$/;

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET);
  if (!sh) { sh = ss.insertSheet(SHEET); sh.appendRow(HEAD); sh.setFrozenRows(1); sh.getRange(1, 1, 1, HEAD.length).setFontWeight('bold'); }
  return sh;
}
const out_ = obj => ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
const num_ = (v, lo, hi) => { const n = Number(v); return isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo; };
const txt_ = (v, n) => String(v == null ? '' : v).replace(/^[=+\-@]/, "'").slice(0, n); // evita fórmules injectades

function doPost(e) {
  let d;
  try { d = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, error: 'json' }); }
  if (d.key !== KEY) return out_({ ok: false, error: 'key' });
  const email = String(d.email || '').toLowerCase();
  if (!EMAIL_RE.test(email) || !d.name) return out_({ ok: false, error: 'alumne' });
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const sh = sheet_();
    // No dupliquis la mateixa partida (reintents des del navegador).
    const last = sh.getLastRow();
    if (last > 1) {
      const rows = sh.getRange(Math.max(2, last - 200), 1, Math.min(200, last - 1), HEAD.length).getValues();
      if (rows.some(r => r[2] === email && String(r[21]) === String(d.code))) return out_({ ok: true, dup: true });
    }
    const b = d.blocks || {}, s = d.stats || {};
    sh.appendRow([new Date(num_(d.at, 0, 4e12) || Date.now()), txt_(d.name, 60), email, txt_(d.group, 20), num_(d.n, 1, 999),
      num_(d.grade, 1, 10), num_(d.total, 0, 100), txt_(d.qual, 20),
      num_(b.acc, 0, 45), num_(b.path, 0, 15), num_(b.res, 0, 15), num_(b.safe, 0, 10), num_(b.time, 0, 15),
      txt_(s.attended, 10), txt_(s.triaged, 10), num_(s.correct, 0, 99), num_(s.under, 0, 99), num_(s.over, 0, 99), txt_(s.saved, 10), num_(s.tAvg, 0, 9999),
      num_(d.secs, 0, 99999), txt_(d.code, 12), txt_(d.version, 10)]);
    return out_({ ok: true });
  } finally { lock.releaseLock(); }
}

function doGet(e) {
  const sh = sheet_(), last = sh.getLastRow();
  const group = e && e.parameter && e.parameter.group ? String(e.parameter.group) : '';
  if (last < 2) return out_({ ok: true, rows: [], total: 0 });
  const data = sh.getRange(2, 1, last - 1, HEAD.length).getValues();
  const best = {};
  data.forEach(r => {
    const email = r[2], grade = Number(r[5]);
    if (!email || (group && r[3] !== group)) return;
    const prev = best[email];
    if (!prev || grade > prev.grade || (grade === prev.grade && Number(r[19]) < prev.tAvg)) {
      best[email] = { email, name: r[1], grade, total: Number(r[6]), qual: r[7], saved: String(r[18]), tAvg: Number(r[19]), games: 0, at: r[0] instanceof Date ? r[0].getTime() : 0 };
    }
  });
  data.forEach(r => { if (best[r[2]]) best[r[2]].games++; });
  const short = n => { const p = String(n).trim().split(/\s+/); return p.length > 1 ? `${p[0]} ${p[1][0]}.` : p[0]; };
  const rows = Object.values(best).sort((a, b) => b.grade - a.grade || a.tAvg - b.tAvg)
    .map((x, i) => ({ pos: i + 1, name: short(x.name), grade: x.grade, total: x.total, qual: x.qual, saved: x.saved, tAvg: x.tAvg, games: x.games, at: x.at }));
  return out_({ ok: true, total: rows.length, rows: rows.slice(0, 50) });
}
