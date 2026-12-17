// «Rèplica BCN» · encaminament, estat, entrada, briefing, partida i debriefing (spec 003).
import { PASS_SHA256, EMAIL_RE, STORE, VERSION, APP_NAME, ACTIVITY, MODULE, COURSE, GROUP, RA, SCHOOL, AUTHOR, EMAIL, CANVA } from './config.js';
import { START_POS, COLORS, COLOR_KEYS, ZONES, INCIDENTS, UNIFORM, AVATARS, UNIT } from '../data/scenario.js';
import { hash, buildVictims, contactRef, CONTACT_NAMES } from './triage/start.js';
import { evaluate } from './eval.js';
import { startPlay, clockOf, FAST } from './play.js';
import { openBox } from './triage/box.js';
import { hasWebGL } from './world/game.js';
import { preloadAssets } from './world/materials.js';
import { loadModels } from './world/models.js';
import { buildReport } from './report.js';
import { $, $$, esc, ic, dialog, toast } from './ui.js';
import * as sfx from './audio/sfx.js';

const app = $('#app');
let s = null, play = null;
const save = () => { if (!s) return; try { localStorage.setItem(STORE + ':' + s.email, JSON.stringify(s)); localStorage.setItem(STORE, s.email); } catch { /* */ } };
const fresh = (email, name) => ({ v: VERSION, email, name, created: Date.now(), attempts: [], game: null, view: 'brief', seen: false });
function newGame() {
  const n = s.attempts.length;
  const seed = hash(s.email + '#' + n);
  return {
    seed, n: n + 1, t: 0, car: { ...START_POS }, avatar: s.avatar || 'f', mode: 'car', announced: [], log: [], safety: { redZone: 0, crashes: 0 }, siren: false, target: null,
    victims: buildVictims(seed).map(v => ({ ...v, vit0: { ...v.vit }, status: 'scene' })), started: Date.now()
  };
}

/* ---------------- Capçalera ---------------- */
function header() {
  const hdr = $('#hdr');
  if (s && s.view === 'play') { hdr.hidden = true; return; }
  hdr.hidden = false;
  hdr.innerHTML = `
    <a class="brand" href="#" id="home" aria-label="${APP_NAME}">${mark()}<span><b>${APP_NAME}</b><small>${ACTIVITY} · ${GROUP}</small></span></a>
    ${s ? `<div class="score"><span class="who" title="${esc(s.email)}">${esc(s.name)}</span></div>
    <nav class="tools">
      <button class="iconbtn" id="b-help" aria-label="Instruccions" title="Instruccions">${ic('help')}</button>
      <button class="iconbtn" id="b-out" aria-label="Surt" title="Surt">${ic('logout')}</button>
    </nav>` : '<span></span>'}`;
  $('#home').onclick = e => e.preventDefault();
  if (!s) return;
  $('#b-help').onclick = () => briefing();
  $('#b-out').onclick = () => {
    const d = dialog('Vols sortir?', `<p>La partida queda desada en aquest navegador. Si tornes a entrar amb el mateix correu, continues on ho havies deixat.</p>
      <div class="row end"><button class="btn ghost" data-close>Cancel·la</button><button class="btn" id="bye">${ic('logout')} Surt</button></div>`);
    $('#bye', d.el).onclick = () => { save(); s = null; d.close(); render(); };
  };
}
const mark = () => `<svg class="mark" viewBox="0 0 40 40" aria-hidden="true"><rect x="3" y="3" width="34" height="34" rx="9" fill="#C62828"/><path d="M20 10v20M10 20h20" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>`;

/* ---------------- Encaminament ---------------- */
function render() {
  if (play) { play.dispose(); play = null; }
  header();
  if (!s) return login();
  document.body.dataset.screen = s.view;
  if (s.view === 'result' && s.attempts.length) return resultScreen();
  if (s.view === 'play' && s.game) return startGame();
  s.view = 'brief'; briefScreen();
}
const go = v => { s.view = v; save(); render(); };

/* ---------------- Entrada ---------------- */
async function sha(t) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
function coverSVG() {
  const P = 60, cols = 9, rows = 6, b = 51, c = 7;
  let blocks = '';
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const x = 20 + i * P, y = 20 + j * P;
    const sag = i === 2 && j === 2, hosp = i === 7 && (j === 2 || j === 3);
    if (hosp) continue;
    blocks += `<path d="M${x + c} ${y}h${b - 2 * c}l${c} ${c}v${b - 2 * c}l${-c} ${c}h${-(b - 2 * c)}l${-c} ${-c}v${-(b - 2 * c)}z" fill="${sag ? '#8c7b62' : '#3a4256'}"/>`;
  }
  return `<svg viewBox="0 0 560 380" class="cover" role="img" aria-label="Plànol esquemàtic de l'Eixample amb els avisos i l'hospital de campanya">
    <rect width="560" height="380" fill="#1E2742"/>${blocks}
    <rect x="438" y="140" width="60" height="110" rx="6" fill="#2f4a3a"/><path d="M468 178v34M451 195h34" stroke="#fff" stroke-width="7" stroke-linecap="round"/>
    ${[[150, 140, '1'], [215, 200, '2'], [100, 260, '3'], [270, 230, '4']].map(([x, y, n]) => `<circle cx="${x}" cy="${y}" r="15" fill="#ff8a3d" stroke="#fff" stroke-width="3"/><text x="${x}" y="${y + 5}" text-anchor="middle" font-size="14" font-weight="700" fill="#fff" font-family="DM Sans">${n}</text>`).join('')}
    <path d="M440 200 H330 V140 H160" fill="none" stroke="#4fc3ff" stroke-width="5" stroke-dasharray="2 9" stroke-linecap="round"/>
    <rect x="214" y="130" width="70" height="20" fill="#c62828" opacity=".85"/>
  </svg>`;
}
function login() {
  document.body.dataset.screen = 'login';
  app.innerHTML = `
  <section class="login">
    <div class="lcol">
      <p class="kicker">${esc(MODULE)} · ${GROUP} · ${RA}</p>
      <h1>Rèplica <em>BCN</em></h1>
      <p class="lead">Terratrèmol a Barcelona. Són les 12:42, <b>H+6</b>. Condueixes una ambulància SVB del SEM per l'Eixample, atens els avisos en l'ordre que decideixis i portes les víctimes a l'<b>hospital de campanya de les Glòries</b>. Allà fas el <b>triatge START</b> en primera persona.</p>
      <form id="lg" novalidate>
        <label class="field">Nom i cognoms<input name="name" autocomplete="name" required placeholder="Com sortirà a l'informe"></label>
        <label class="field">Correu de l'institut<input name="email" type="email" autocomplete="email" required placeholder="nom@isvh.cat"></label>
        <label class="field">Contrasenya de classe<input name="pass" type="password" autocomplete="current-password" required></label>
        <button class="btn big">${ic('player-play')} Entra</button>
        <p class="err" id="lgErr" role="alert"></p>
      </form>
      <p class="note">${ic('device-floppy')} La partida es desa en aquest navegador. Si tornes a entrar amb el mateix correu, continues on ho havies deixat.</p>
    </div>
    <div class="lart">
      <figure class="ltile">${coverSVG()}
        <figcaption><span class="u">UD3 · La resposta · Atenció sanitària</span><b>Troba, trasllada i classifica: START a l'hospital de campanya</b>
          <span class="mchain" aria-hidden="true"><i>1 Avisos</i><i>2 Primer contacte</i><i>3 Trasllat</i><i>4 Triatge START</i><i>5 Balanç</i></span></figcaption>
      </figure>
    </div>
    <footer class="lfoot">
      <img src="./assets/img/isvh.webp" alt="${SCHOOL}" width="640" height="188">
      <p><b>${esc(MODULE)}</b><span>${COURSE} · ${GROUP}</span></p>
      <p><b>${APP_NAME}</b><span>${ACTIVITY}</span></p>
      <p><b>${AUTHOR}</b><a href="mailto:${EMAIL}">${ic('mail')} ${EMAIL}</a></p>
    </footer>
  </section>`;
  $('#lg').onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target), err = $('#lgErr');
    const name = String(f.get('name')).trim().replace(/\s+/g, ' ');
    const email = String(f.get('email')).trim().toLowerCase();
    const fail = m => { err.innerHTML = `${ic('circle-x')} ${m}`; };
    if (name.split(' ').length < 2) return fail('Escriu el nom i almenys un cognom: sortiran a l\'informe.');
    if (!EMAIL_RE.test(email)) return fail('El correu ha d\'acabar en @isvh.cat.');
    if (!window.crypto?.subtle) return fail('Aquest navegador no pot validar l\'accés. Fes servir Chrome, Edge, Firefox o Safari actualitzats.');
    if (await sha(String(f.get('pass'))) !== PASS_SHA256) return fail('La contrasenya no és correcta.');
    let prev = null; try { prev = JSON.parse(localStorage.getItem(STORE + ':' + email)); } catch { /* */ }
    s = prev && prev.v === VERSION ? prev : fresh(email, name);
    s.name = name;
    if (s.view === 'play' && !s.game) s.view = 'brief';
    save(); render();
  };
}

/* ---------------- Avatar ---------------- */
function avatarSVG(k) {
  const A = AVATARS[k], U = UNIFORM;
  return `<svg viewBox="0 0 120 200" class="avsvg" aria-hidden="true">
    <ellipse cx="60" cy="192" rx="34" ry="6" fill="rgb(0 0 0 / .15)"/>
    <rect x="40" y="118" width="17" height="66" rx="5" fill="${U.trousers}"/><rect x="63" y="118" width="17" height="66" rx="5" fill="${U.trousers}"/>
    <rect x="40" y="160" width="17" height="5" fill="${U.reflect}"/><rect x="63" y="160" width="17" height="5" fill="${U.reflect}"/>
    <rect x="38" y="180" width="21" height="10" rx="3" fill="${U.boots}"/><rect x="61" y="180" width="21" height="10" rx="3" fill="${U.boots}"/>
    <rect x="${k === 'f' ? 35 : 32}" y="62" width="${k === 'f' ? 50 : 56}" height="62" rx="10" fill="${U.jacket}"/>
    <rect x="${k === 'f' ? 35 : 32}" y="62" width="${k === 'f' ? 50 : 56}" height="12" rx="6" fill="${U.shoulders}"/>
    <rect x="${k === 'f' ? 35 : 32}" y="98" width="${k === 'f' ? 50 : 56}" height="5" fill="${U.reflect}"/><rect x="${k === 'f' ? 35 : 32}" y="108" width="${k === 'f' ? 50 : 56}" height="5" fill="${U.reflect}"/>
    <rect x="${k === 'f' ? 22 : 19}" y="66" width="13" height="52" rx="6" fill="${U.jacket}"/><rect x="${k === 'f' ? 85 : 88}" y="66" width="13" height="52" rx="6" fill="${U.jacket}"/>
    <rect x="${k === 'f' ? 22 : 19}" y="100" width="13" height="5" fill="${U.reflect}"/><rect x="${k === 'f' ? 85 : 88}" y="100" width="13" height="5" fill="${U.reflect}"/>
    <circle cx="${k === 'f' ? 28.5 : 25.5}" cy="122" r="6" fill="${A.skin}"/><circle cx="${k === 'f' ? 91.5 : 94.5}" cy="122" r="6" fill="${A.skin}"/>
    <text x="60" y="88" text-anchor="middle" font-family="DM Sans" font-weight="800" font-size="13" fill="#123d22">SEM</text>
    <rect x="53" y="50" width="14" height="14" fill="${A.skin}"/>
    <circle cx="60" cy="36" r="18" fill="${A.skin}"/>
    ${k === 'f' ? `<path d="M41 36 q0 -24 19 -24 q19 0 19 24 q-4 -12 -19 -13 q-15 1 -19 13z" fill="${A.hair}"/><path d="M76 30 q14 10 6 34 q-4 -14 -9 -20z" fill="${A.hair}"/>` : `<path d="M42 34 q0 -20 18 -20 q18 0 18 20 q-4 -9 -18 -9 q-14 0 -18 9z" fill="${A.hair}"/>`}
    <circle cx="53" cy="37" r="2" fill="#2b2b2b"/><circle cx="67" cy="37" r="2" fill="#2b2b2b"/><path d="M54 45 q6 4 12 0" stroke="#7a4a3a" stroke-width="2" fill="none"/>
  </svg>`;
}

/* ---------------- Briefing ---------------- */
const BLOCKS = [['Precisió del triatge', 'color correcte; l\'infratriatge resta el doble que el sobretriatge', 45], ['Camí de l\'algoritme', 'passos necessaris, en ordre i sense passos de més', 15], ['Gestió de recursos', 'primer contacte, zona, polsera i vermells a temps', 15], ['Seguretat i escena', 'zona vermella i xocs', 10], ['Temps de triatge', 'menys de 60 s per víctima (ideal 30 s)', 15]];
function briefHTML() {
  return `<div class="intro">
    <section class="case">
      <h3>${ic('alert-triangle')} El cas</h3>
      <p>Dimarts, 06:42. Un terratrèmol de magnitud 6,1 amb epicentre davant del litoral sacseja Barcelona. El CECAT ha activat el pla d'emergències sísmiques (SISMICAT). Ara són les 12:42: <b>H+6, fase secundària (6–24 h)</b>. La prioritat sanitària és el transport i l'hospital de campanya, que el SEM ha muntat a les <b>Glòries</b>. Sant Pau i el Clínic estan saturats.</p>
      <p>Ets TES de la unitat <b>${UNIT}</b> del SEM. El <b>CECOS</b> (Centre Coordinador del SEM) et truca per assignar-te els avisos; el <b>CECAT</b> (Protecció Civil) avisa de rèpliques, carrers tallats i zones de risc. <b>Tu tries l'ordre</b>. Les víctimes vermelles tenen poc temps.</p>
      <p class="muted">Escenari fictici. Carrers reals de l'Eixample en una trama simplificada.</p>
    </section>
    <section>
      <h3>${ic('checklist')} Com es juga</h3>
      <ol class="steps">
        <li><b>Respon les trucades del CECOS</b> (<kbd>R</kbd>): l'avís no apareix al mapa fins que el respons.</li>
        <li><b>Condueix</b> fins a l'avís (ruta blava del minimapa). Si una rèplica talla un carrer, el GPS recalcula. No entris a la <b>zona vermella</b>: només hi treballen els Bombers.</li>
        <li><b>Baixa de l'ambulància</b> (<kbd>F</kbd>) i acosta't a peu a les víctimes. <b>Primer contacte</b>: demana-li que camini i mira si respira (obre la via aèria si no respira). Decideix: punt de trobada, llitera i ambulància (ha de ser a menys de 30 m; capacitat 2) o cobrir i comunicar.</li>
        <li><b>Hospital de campanya de les Glòries</b>: atura't a l'anell verd i descarrega al <b>PMA</b> (Punt Mèdic Avançat).</li>
        <li><b>Box de triatge (START)</b>: les constants només apareixen quan les mesures. Compta tu les respiracions. Tria el color, la zona del PMA i on poses la polsera. Si un groc empitjora, el PMA et demana <b>retriatge</b>.</li>
        <li><b>Balanç</b>: nota, matriu de triatge, errors explicats i informe PDF per a Classroom.</li>
      </ol>
    </section>
    <section class="keys">
      <h3>${ic('keyboard')} Controls</h3>
      <ul><li><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> o fletxes: conduir / caminar · <kbd>Maj</kbd>: córrer</li><li><kbd>Espai</kbd>: frenar · <kbd>F</kbd>: baixar / pujar a l'ambulància</li><li><kbd>E</kbd>: atendre l'avís / descarregar / retriatge · <kbd>R</kbd>: respondre la trucada</li><li><kbd>H</kbd>: sirena · <kbd>M</kbd>: so</li><li>Pantalla tàctil: botons a les cantonades</li></ul>
    </section>
    <section>
      <h3>${ic('chart-bar')} Puntuació (nota = 1 + 9 × punts / 100)</h3>
      <table class="wt">${BLOCKS.map(([a, b, c]) => `<tr><td><b>${a}</b><br><small class="muted">${b}</small></td><td class="num">${c}</td></tr>`).join('')}</table>
      <p><a class="linkbtn" href="${CANVA}" target="_blank" rel="noopener">${ic('presentation')} Presentació «UD3 · La resposta» (START, diapositives 30–32)</a></p>
    </section>
  </div>`;
}
function briefing(onClose) {
  const d = dialog(`${ic('info-circle')} Instruccions`, briefHTML() + `<div class="row end"><button class="btn" data-close>${ic('check')} Entesos</button></div>`, { wide: true, onClose });
  return d;
}
function briefScreen() {
  const last = s.attempts[s.attempts.length - 1];
  const gl = hasWebGL();
  app.innerHTML = `<section class="brief">
    <header class="bh"><p class="kicker">${esc(RA)} · ${esc(MODULE)}</p><h1>Briefing · ${s.game ? `partida ${s.game.n} en curs` : `partida ${s.attempts.length + 1}`}</h1></header>
    <section class="avpick" aria-labelledby="avT">
      <h2 id="avT">${ic('user')} Tria el teu avatar</h2>
      <p class="muted">Seràs aquest TES durant tota la partida, amb l'uniforme d'alta visibilitat del SEM.</p>
      <div class="avopts" role="radiogroup">${Object.entries(AVATARS).map(([k, a]) => `<button class="avopt" role="radio" data-av="${k}" aria-checked="${s.avatar === k}">${avatarSVG(k)}<b>${a.n}</b><small>${UNIT} · SEM</small></button>`).join('')}</div>
    </section>
    ${briefHTML()}
    <div class="row end bstart">
      ${last ? `<button class="btn ghost" id="bRes">${ic('chart-bar')} Darrer balanç (${String(last.grade).replace('.', ',')})</button>` : ''}
      ${gl ? '' : `<p class="warnline">${ic('alert-triangle')} Aquest dispositiu no permet 3D: pots fer el mode de només triatge.</p>`}
      <label class="q">Qualitat gràfica <select id="qual"><option value="low">Baixa</option><option value="mid" selected>Mitjana</option><option value="high">Alta</option></select></label>
      <button class="btn big case" id="bGo">${ic('ambulance')} ${s.game ? 'Continua la partida' : (gl ? 'Surt amb l\'ambulància' : 'Comença el triatge')}</button>
    </div></section>`;
  $$('.avopt').forEach(b => b.onclick = () => { s.avatar = b.dataset.av; $$('.avopt').forEach(x => x.setAttribute('aria-checked', String(x === b))); $('#bGo').disabled = false; save(); });
  $('#bGo').disabled = !s.avatar && !s.game;
  $('#qual').value = s.quality || 'mid';
  $('#qual').onchange = e => { s.quality = e.target.value; save(); };
  $('#bRes') && ($('#bRes').onclick = () => go('result'));
  $('#bGo').onclick = () => {
    sfx.unlock();
    if (!s.game) s.game = newGame();
    s.seen = true;
    if (!gl) return triageOnly();
    go('play');
  };
}

/* ---------------- Partida ---------------- */
let ASSETS = null, MODELS = null;
async function startGame() {
  if (!ASSETS) {
    app.innerHTML = `<section class="loading"><p class="kicker">${esc(RA)}</p><h1>Preparant Barcelona…</h1><div class="bar ok"><i id="ldBar" style="width:0%"></i></div><p class="muted">Textures, models 3D i veus</p></section>`;
    const [a, m] = await Promise.all([preloadAssets(p => { const b = $('#ldBar'); if (b) b.style.width = `${Math.round(p * 90)}%`; }), loadModels()]);
    ASSETS = a; MODELS = m;
    if (s?.view !== 'play') return;
  }
  app.innerHTML = '';
  play = startPlay(app, s.game, {
    save, quality: s.quality || 'mid', assets: ASSETS, models: MODELS,
    onHelp: (resume) => briefing(resume),
    onEnd: () => { play = null; finishGame(); }
  });
}
function finishGame() {
  const g = s.game, r = evaluate(g);
  s.attempts.push({ at: Date.now(), n: g.n, grade: r.grade, total: r.total, secs: Math.round(g.t), stats: r.stats, game: g });
  s.game = null; s.view = 'result'; save(); render();
}
// Sense WebGL: les víctimes que s'han de traslladar passen directament al box (el primer contacte es dona per fet).
function triageOnly() {
  const g = s.game;
  g.victims.forEach(v => { const d = contactRef(v.vit); v.contact = { decision: d, steps: ['walk', 'breath'], auto: true }; v.status = d === 'carrega' ? 'hospital' : d; v.deliveredAt = 1; });
  const list = g.victims.filter(v => v.status === 'hospital');
  openBox(document.body, list, { g, fast: FAST, clock: () => clockOf(g.t), onDone: v => { v.status = 'done'; save(); }, onClose: () => finishGame() });
}

/* ---------------- Balanç ---------------- */
const dec = n => String(n).replace('.', ',');
const pctCls = p => p >= 70 ? 'ok' : p >= 40 ? 'mid' : 'ko';
const chip = k => k ? `<span class="tchip ${k}"><i>${COLORS[k].shape}</i>${COLORS[k].n}</span>` : '<span class="tchip none">—</span>';
function resultScreen() {
  const a = s.attempts[s.attempts.length - 1], g = a.game, r = evaluate(g);
  const incName = id => INCIDENTS.find(i => i.id === id)?.where || '';
  app.innerHTML = `<section class="result">
    <header class="rhead">
      <div class="grade ${r.grade >= 5 ? 'pass' : 'fail'}"><small>Nota</small><b>${dec(r.grade)}</b><span>${r.qual}</span><em>${dec(r.total)} / 100 punts</em></div>
      <div class="blocks">${r.blocks.map(b => `<div class="blk"><p><b>${b.n}</b><span>${dec(b.pts)} / ${b.max} · ${b.pct} %</span></p><div class="bar ${pctCls(b.pct)}"><i style="width:${b.pct}%"></i></div></div>`).join('')}</div>
    </header>
    <div class="rstats">
      ${[['Víctimes ateses', `${r.stats.attended} / ${r.stats.victims}`], ['Triades a l\'hospital', `${r.stats.triaged} / ${r.stats.hospNeeded}`], ['Encerts de color', String(r.stats.correct)], ['Infratriatges', String(r.stats.under)], ['Sobretriatges', String(r.stats.over)], ['Vermells a temps', `${r.stats.saved} / ${r.stats.reds}`], ['Retriatges fets', r.stats.retriage], ['Temps mitjà de triatge', `${r.stats.tAvg} s`], ['Durada de la partida', `${Math.floor(a.secs / 60)} min ${String(a.secs % 60).padStart(2, '0')} s`]].map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('')}
    </div>
    <div class="rgrid">
      <section class="card">
        <h2>${ic('target')} Matriu de triatge</h2>
        <p class="muted">Files: color correcte segons START · columnes: el teu color. La diagonal són els encerts; sota la diagonal, infratriatge.</p>
        <table class="matrix"><thead><tr><th></th>${COLOR_KEYS.map(k => `<th>${chip(k)}</th>`).join('')}</tr></thead>
        <tbody>${COLOR_KEYS.map(ref => `<tr><th>${chip(ref)}</th>${COLOR_KEYS.map(got => { const n = r.matrix[ref][got]; return `<td class="${n ? (ref === got ? 'hit' : 'miss') : ''}">${n || ''}</td>`; }).join('')}</tr>`).join('')}</tbody></table>
        <p class="muted small">Recorda (diap. 32): vermell = crítiques, tractament immediat; groc = greus, tractament precoç; verd = lleus, diferit; negre = mortes.</p>
      </section>
      <section class="card">
        <h2>${ic('list-details')} Víctima per víctima</h2>
        <ol class="vlist">${r.rows.map(row => {
          const v = row.v, ok = !row.notes.length;
          return `<li class="${ok ? 'good' : 'bad'}">
            <header><b>${esc(v.who)}</b><small>${esc(incName(v.inc))} · ${esc(v.injury)}</small></header>
            <p class="tl">${ic('first-aid-kit')} ${row.cGot ? esc(CONTACT_NAMES[row.cGot]) : 'No atesa'}${v.contact?.at != null ? ` <time>${clockOf(v.contact.at)}</time>` : ''}
              ${v.deliveredAt ? ` → ${ic('building-hospital')} hospital` : ''}${v.triage ? ` → ${chip(v.triage.color)} <small>${esc(ZONES[v.triage.zone] || '')} · ${v.triage.secs} s</small>` : ''}
              ${row.hosp ? ` · correcte: ${chip(row.ref)}` : ''}</p>
            ${ok ? `<p class="okline">${ic('circle-check')} Tot correcte.</p>` : `<ul>${row.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>`}
          </li>`;
        }).join('')}</ol>
      </section>
    </div>
    <div class="row end ractions">
      <a class="btn ghost" href="${CANVA}" target="_blank" rel="noopener">${ic('presentation')} Repassa la UD3 (START)</a>
      <button class="btn ghost" id="bAgain">${ic('refresh')} Nova partida</button>
      <button class="btn case" id="bPdf">${ic('file-download')} Informe PDF</button>
    </div>
  </section>`;
  $('#bAgain').onclick = () => { s.game = null; go('brief'); };
  $('#bPdf').onclick = async () => {
    const b = $('#bPdf'); b.disabled = true;
    try { await buildReport(s, a, r); toast(`${ic('check')} Informe descarregat. Lliura'l a Classroom.`); }
    catch (e) { console.error(e); toast(`${ic('alert-triangle')} No s'ha pogut generar l'informe.`, 'warn'); }
    b.disabled = false;
  };
}

/* ---------------- Inici ---------------- */
render(); // Sempre comença a l'entrada (contrasenya de classe); la partida es recupera en entrar amb el mateix correu.
addEventListener('beforeunload', save);
