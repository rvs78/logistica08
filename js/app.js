// «Rèplica BCN» · encaminament, estat, entrada, briefing, partida i debriefing (spec 003).
import { PASS_SHA256, EMAIL_RE, STORE, VERSION, APP_NAME, ACTIVITY, MODULE, COURSE, GROUP, RA, SCHOOL, AUTHOR, EMAIL, CANVA } from './config.js';
import { START_POS, COLORS, COLOR_KEYS, ZONES, INCIDENTS, UNIFORM, AVATARS, UNIT } from '../data/scenario.js';
import { hash, buildVictims, contactRef, CONTACT_NAMES } from './triage/start.js';
import { evaluate } from './eval.js';
import { startPlay, clockOf, FAST } from './play.js';
import { openAttend } from './triage/card.js';
import { hasWebGL } from './world/game.js';
import { preloadAssets } from './world/materials.js';
import { playIntro, mapBackdrop, reducedMotion } from './intro.js';
import { modelPreview } from './preview.js';
import { loadModels } from './world/models.js';
import { buildReport } from './report.js';
import { timeline, timelineSVG, drawRouteMap } from './debrief.js';
import { rankingOn, rowOf, submit, flush, pending as rkPending, fetchRanking, shortName } from './ranking.js';
import { $, $$, esc, ic, dialog, toast } from './ui.js';
import * as sfx from './audio/sfx.js';

const app = $('#app');
let s = null, play = null, previews = [];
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
  if (!s || s.view === 'play') { hdr.hidden = true; return; }
  hdr.hidden = false;
  hdr.innerHTML = `
    <a class="brand" href="#" id="home">${mark()}<span><b>${APP_NAME}</b><small>${ACTIVITY} · ${GROUP}</small></span></a>
    ${s ? `<div class="score"><span class="who" title="${esc(s.email)}">${esc(s.name)}</span></div>
    <nav class="tools">
      <button class="iconbtn" id="b-opts" aria-label="Opcions" title="Opcions">${ic('adjustments')}</button>
      <button class="iconbtn" id="b-help" aria-label="Instruccions" title="Instruccions">${ic('help')}</button>
      <button class="iconbtn" id="b-out" aria-label="Surt" title="Surt">${ic('logout')}</button>
    </nav>` : '<span></span>'}`;
  $('#home').onclick = e => e.preventDefault();
  if (!s) return;
  $('#b-help').onclick = () => briefing();
  $('#b-opts').onclick = () => options();
  $('#b-out').onclick = () => {
    const d = dialog('Vols sortir?', `<p>La partida queda desada en aquest navegador. Si tornes a entrar amb el mateix correu, continues on ho havies deixat.</p>
      <div class="row end"><button class="btn ghost" data-close>Cancel·la</button><button class="btn" id="bye">${ic('logout')} Surt</button></div>`);
    $('#bye', d.el).onclick = () => { save(); s = null; d.close(); render(); };
  };
}
const mark = () => `<svg class="mark" viewBox="0 0 40 40" aria-hidden="true"><path d="M8 3h29v29l-5 5H3V8z" fill="#f2e800"/><path d="M11 27l9-14 9 14" fill="none" stroke="#141400" stroke-width="4.5" stroke-linejoin="round"/><path d="M8 33h25" stroke="#ff6a13" stroke-width="3"/></svg>`;

/* ---------------- Encaminament ---------------- */
function render() {
  if (play) { play.dispose(); play = null; }
  if (titleBg && (s || document.body.dataset.screen !== 'login')) { titleBg.stop(); titleBg = null; }
  previews.forEach(p => p.stop()); previews = [];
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
let titleBg = null;
function login() {
  document.body.dataset.screen = 'login';
  app.innerHTML = `
  <section class="title-screen">
    <canvas class="ts-bg" aria-hidden="true"></canvas>
    <div class="ts-grain" aria-hidden="true"></div>
    <header class="ts-top"><span class="ts-unit">${ic('ambulance')} SEM · ${UNIT}</span><span class="ts-meta">${esc(MODULE)} · ${GROUP} · ${RA}</span></header>
    <div class="ts-main">
      <div class="ts-logo">
        <p class="ts-kicker">06:42 · Terratrèmol M6,1 · Barcelona</p>
        <h1 class="ts-h1"><span>Rèplica</span><span class="bcn">BCN</span></h1>
        <p class="ts-band" aria-hidden="true"></p>
        <p class="ts-lead">Ets TES del SEM. Sis hores després del terratrèmol, recorre l'Eixample, troba les víctimes, porta-les al PMA de les Glòries i fes-hi el <b>triatge START</b>.</p>
        <nav class="ts-menu" aria-label="Menú principal">
          <button class="mi primary" data-m="start">${ic('player-play')}<span>Comença</span></button>
          <button class="mi" data-m="how">${ic('help')}<span>Com es juga</span></button>
          <button class="mi" data-m="rank">${ic('trophy')}<span>Rànquing de la classe</span></button>
          <button class="mi" data-m="opts">${ic('adjustments')}<span>Opcions</span></button>
          <button class="mi" data-m="intro">${ic('refresh')}<span>Torna a veure la intro</span></button>
        </nav>
      </div>
      <aside class="ts-card" aria-labelledby="idT">
        <p class="ts-card-k">Identificació</p>
        <h2 id="idT">Fitxa del TES</h2>
        <form id="lg" novalidate>
          <label class="field">Nom i cognoms<input name="name" autocomplete="name" required placeholder="Com sortirà a l'informe"></label>
          <label class="field">Correu de l'institut<input name="email" type="email" autocomplete="email" required placeholder="nom@isvh.cat"></label>
          <label class="field">Contrasenya de classe<input name="pass" type="password" autocomplete="current-password" required></label>
          <button class="btn big cta">${ic('player-play')} Entra de torn</button>
          <p class="err" id="lgErr" role="alert"></p>
        </form>
        <p class="note">${ic('device-floppy')} La partida es desa en aquest navegador: amb el mateix correu continues on ho havies deixat.</p>
      </aside>
    </div>
    <footer class="ts-foot">
      <img src="./assets/img/isvh.webp" alt="${SCHOOL}" width="640" height="188">
      <p><b>${esc(MODULE)}</b><span>${COURSE} · ${GROUP}</span></p>
      <p><b>${AUTHOR}</b><a href="mailto:${EMAIL}">${ic('mail')} ${EMAIL}</a></p>
    </footer>
  </section>`;
  titleBg && titleBg.stop(); titleBg = mapBackdrop($('.ts-bg'));
  $$('.ts-menu .mi').forEach(b => b.onclick = () => {
    const m = b.dataset.m;
    if (m === 'start') { const c = $('.ts-card'); c.classList.remove('flash'); void c.offsetWidth; c.classList.add('flash'); c.scrollIntoView({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' }); $('#lg input[name=name]').focus({ preventScroll: true }); }
    if (m === 'opts') options();
    if (m === 'rank') rankingDialog();
    if (m === 'how') briefing();
    if (m === 'intro') playIntro().then(() => $('.ts-menu .mi')?.focus());
  });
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
    // Partida desada amb un altre nombre de víctimes (versió anterior del joc): es descarta i es torna a començar el torn.
    if (s.game && s.game.victims?.length !== buildVictims(s.game.seed).length) { s.game = null; if (s.view === 'play') s.view = 'brief'; }
    flush(); // partides pendents d'enviar al rànquing
    if (s.view === 'play' && !s.game) s.view = 'brief';
    save(); render();
  };
}

/* ---------------- Opcions (abans d'entrar; es desen al navegador) ---------------- */
const PREFS_KEY = 'rbcn-prefs';
export const prefs = (() => { try { return { sound: true, reduce: false, easy: false, quality: 'mid', ...JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') }; } catch { return { sound: true, reduce: false, quality: 'mid' }; } })();
function applyPrefs() {
  document.documentElement.classList.toggle('no-motion', !!prefs.reduce);
  document.documentElement.classList.toggle('easy', !!prefs.easy);
  sfx.setMuted(!prefs.sound); dispatchEvent(new Event('rbcn-motion'));
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* */ }
}
applyPrefs();
function options() {
  const d = dialog(`${ic('adjustments')} Opcions`, `
    <form class="opts" id="opF">
      <label class="tgl"><input type="checkbox" name="sound" ${prefs.sound ? 'checked' : ''}> <span><b>So i veus</b><small>Ràdio del CECOS i el CECAT, víctimes, sirena, ambient i música.</small></span></label>
      <label class="tgl"><input type="checkbox" name="reduce" ${prefs.reduce ? 'checked' : ''}> <span><b>Redueix el moviment</b><small>Atura la intro, els fons animats, el gir dels personatges i la sacsejada de les rèpliques.</small></span></label>
      <label class="tgl"><input type="checkbox" name="easy" ${prefs.easy ? 'checked' : ''}> <span><b>Lletra d'alta llegibilitat</b><small>Canvia el text per Atkinson Hyperlegible, pensada per a persones amb baixa visió o dislèxia.</small></span></label>
      <label class="field">Qualitat gràfica del joc <select name="quality"><option value="low">Baixa · portàtils senzills</option><option value="mid">Mitjana</option><option value="high">Alta</option></select></label>
      <div class="row end"><button class="btn cta" data-close>${ic('check')} Fet</button></div>
    </form>`);
  const f = $('#opF', d.el); f.quality.value = prefs.quality;
  f.onchange = () => { prefs.sound = f.sound.checked; prefs.reduce = f.reduce.checked; prefs.easy = f.easy.checked; prefs.quality = f.quality.value; if (s) s.quality = prefs.quality; applyPrefs(); };
  f.onsubmit = e => e.preventDefault();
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
    <rect x="${k === 'f' ? 35 : 32}" y="108" width="${k === 'f' ? 50 : 56}" height="16" rx="6" fill="${U.shoulders}"/>
    <path d="M52 62 l8 9 l8 -9" fill="${U.shoulders}"/>
    <rect x="${k === 'f' ? 35 : 32}" y="98" width="${k === 'f' ? 50 : 56}" height="5" fill="${U.reflect}"/><rect x="${k === 'f' ? 35 : 32}" y="108" width="${k === 'f' ? 50 : 56}" height="5" fill="${U.reflect}"/>
    <rect x="${k === 'f' ? 22 : 19}" y="66" width="13" height="52" rx="6" fill="${U.jacket}"/><rect x="${k === 'f' ? 85 : 88}" y="66" width="13" height="52" rx="6" fill="${U.jacket}"/>
    <rect x="${k === 'f' ? 22 : 19}" y="92" width="13" height="26" rx="5" fill="${U.shoulders}"/><rect x="${k === 'f' ? 85 : 88}" y="92" width="13" height="26" rx="5" fill="${U.shoulders}"/>
    <rect x="40" y="166" width="17" height="5" fill="${U.shoulders}"/><rect x="63" y="166" width="17" height="5" fill="${U.shoulders}"/>
    <rect x="${k === 'f' ? 22 : 19}" y="100" width="13" height="5" fill="${U.reflect}"/><rect x="${k === 'f' ? 85 : 88}" y="100" width="13" height="5" fill="${U.reflect}"/>
    <circle cx="${k === 'f' ? 28.5 : 25.5}" cy="122" r="6" fill="${A.skin}"/><circle cx="${k === 'f' ? 91.5 : 94.5}" cy="122" r="6" fill="${A.skin}"/>
    
    <rect x="53" y="50" width="14" height="14" fill="${A.skin}"/>
    <circle cx="60" cy="36" r="18" fill="${A.skin}"/>
    ${k === 'f' ? `<path d="M41 36 q0 -24 19 -24 q19 0 19 24 q-4 -12 -19 -13 q-15 1 -19 13z" fill="${A.hair}"/><path d="M76 30 q14 10 6 34 q-4 -14 -9 -20z" fill="${A.hair}"/>` : `<path d="M42 34 q0 -20 18 -20 q18 0 18 20 q-4 -9 -18 -9 q-14 0 -18 9z" fill="${A.hair}"/>`}
    <circle cx="53" cy="37" r="2" fill="#2b2b2b"/><circle cx="67" cy="37" r="2" fill="#2b2b2b"/><path d="M54 45 q6 4 12 0" stroke="#7a4a3a" stroke-width="2" fill="none"/>
  </svg>`;
}

/* ---------------- Briefing ---------------- */
const BLOCKS = [['Precisió del triatge', 'color correcte; l\'infratriatge resta el doble que el sobretriatge', 45], ['Maniobres immediates', 'les que calen (via aèria, hemorràgia, PLS) i cap de sobres; en una catàstrofe no es fa RCP', 15], ['Gestió de recursos', 'primer contacte, polsera, vermells a temps i retriatge', 15], ['Seguretat i escena', 'zona vermella i xocs', 10], ['Temps de triatge', 'menys de 60 s per víctima (ideal 30 s)', 15]];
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
        <li><b>Condueix</b> fins a l'avís (ruta blava del minimapa). Al mòbil, toca el minimapa per triar un avís. Si una rèplica talla un carrer, el GPS recalcula. No entris a la <b>zona vermella</b>: només hi treballen els Bombers.</li>
        <li><b>Baixa de l'ambulància</b> (<kbd>F</kbd>) i acosta't a peu a les víctimes. <b>Primer contacte</b>: demana-li que camini i mira si respira (obre la via aèria si no respira). Decideix: punt de trobada, llitera i ambulància (ha de ser a menys de 30 m; capacitat 2) o cobrir i comunicar.</li>
        <li><b>Atenció a bord.</b> Fes les maniobres immediates que calguin i torna al volant. Si la primera víctima requereix trasllat prioritari o portes dues víctimes, segueix la ruta blava fins a les Glòries. Amb una víctima estable pots recollir-ne una altra o seleccionar el PMA.</li>
        <li><b>Hospital de campanya.</b> Atura’t dins l’anell verd i prem <kbd>E</kbd> o «Descarrega i fes START». Al PMA (Punt Mèdic Avançat), revisa la fitxa de cada víctima i tria el color START i on poses la polsera. Si algú empitjora, torna-hi per fer el retriatge.</li>
        <li><b>Balanç</b>: nota, matriu de triatge, errors explicats i informe PDF per a Classroom.</li>
      </ol>
    </section>
    <section class="keys">
      <h3>${ic('keyboard')} Controls</h3>
      <ul><li><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> o fletxes: conduir / caminar · <kbd>Maj</kbd>: córrer</li><li><kbd>Espai</kbd>: frenar · <kbd>F</kbd>: baixar / pujar a l'ambulància</li><li><kbd>E</kbd>: atendre l'avís / descarregar / retriatge · <kbd>R</kbd>: respondre la trucada</li><li><kbd>H</kbd>: sirena · <kbd>M</kbd>: so · <kbd>V</kbd>: vista de cabina / darrere l'ambulància</li><li>Pantalla tàctil: botons a les cantonades</li></ul>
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
  const n = s.game ? s.game.n : s.attempts.length + 1;
  app.innerHTML = `<section class="brief game">
    <header class="bh"><p class="ts-kicker">Briefing · torn ${n}${s.game ? ' · en curs' : ''}</p><h1 id="csT">Tria el teu TES</h1>
      <p class="lead">Seràs aquest tècnic o tècnica durant tot el torn, amb l'uniforme d'alta visibilitat del SEM.</p></header>
    <div class="cs">
      <div class="avopts" role="radiogroup" aria-labelledby="csT" aria-describedby="avHint">${Object.entries(AVATARS).map(([k, a], i) => `<button class="avopt" role="radio" data-av="${k}" aria-checked="${s.avatar === k}" tabindex="${(s.avatar ? s.avatar === k : i === 0) ? 0 : -1}">
        <span class="avstage">${gl ? `<canvas class="avprev" aria-hidden="true"></canvas>` : ''}${avatarSVG(k)}</span>
        <b>${a.n}</b><small>${UNIT} · Suport Vital Bàsic</small><i class="avpick-tag" aria-hidden="true">${ic('check')} Seleccionat</i></button>`).join('')}</div>
      <div class="mission">
        <article class="mcard"><p class="mk">Situació</p><p>Dimarts, 06:42: terratrèmol M6,1. Ara són les 12:42 (<b>H+6</b>, fase secundària). SISMICAT activat. Sant Pau i el Clínic, saturats.</p></article>
        <article class="mcard"><p class="mk">Missió</p><p>Respon el <b>CECOS</b>, baixa a peu a cada avís, fes el primer contacte, porta les víctimes al <b>PMA de les Glòries</b> i fes-hi el <b>triatge START</b>.</p></article>
        <article class="mcard"><p class="mk">Atenció</p><p>El <b>CECAT</b> avisa de rèpliques i carrers tallats. No entris a la zona vermella. Els vermells tenen poc temps.</p></article>
        <ul class="legend" aria-label="Controls">
          <li><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> conduir / caminar</li><li><kbd>F</kbd> baixar / pujar</li><li><kbd>E</kbd> atendre</li><li><kbd>R</kbd> respondre</li><li><kbd>H</kbd> sirena</li><li><kbd>V</kbd> vista</li>
        </ul>
      </div>
    </div>
    <div class="row end bstart">
      <button class="linkbtn" id="bHow">${ic('info-circle')} Instruccions completes i puntuació</button>
      <p class="avhint" id="avHint" role="status"></p>
      ${last ? `<button class="btn ghost" id="bRes">${ic('chart-bar')} Darrer informe (${String(last.grade).replace('.', ',')})</button>` : ''}
      ${gl ? '' : `<p class="warnline">${ic('alert-triangle')} Aquest dispositiu no permet 3D: pots fer el mode de només triatge.</p>`}
      <button class="btn big case cta" id="bGo">${ic('ambulance')} ${s.game ? 'Continua el torn' : (gl ? 'Comença el torn' : 'Comença el triatge')}</button>
    </div></section>`;
  // Vista prèvia 3D: només es mou la targeta seleccionada, enfocada o amb el ratolí a sobre.
  if (gl) $$('.avopt').forEach(b => previews.push(modelPreview($('.avprev', b), b.dataset.av === 'm' ? 'tes_m' : 'tes_f', { active: () => b.getAttribute('aria-checked') === 'true' || b.matches(':hover, :focus-visible') })));
  $('#bHow').onclick = () => briefing();
  const opts = $$('.avopt');
  const pick = b => { s.avatar = b.dataset.av; opts.forEach(x => { x.setAttribute('aria-checked', String(x === b)); x.tabIndex = x === b ? 0 : -1; }); $('#avHint').textContent = ''; save(); };
  opts.forEach((b, i) => {
    b.onclick = () => pick(b);
    // Patró de grup de ràdio: les fletxes mouen el focus i seleccionen.
    b.onkeydown = e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const nb = opts[(i + d + opts.length) % opts.length]; pick(nb); nb.focus(); };
  });
  $('#bRes') && ($('#bRes').onclick = () => go('result'));
  $('#bGo').onclick = () => {
    if (!s.avatar && !s.game) { $('#avHint').textContent = 'Tria primer el teu TES: TES noia o TES noi.'; opts[0].focus(); return; }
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
    save, quality: s.quality || prefs.quality || 'mid', assets: ASSETS, models: MODELS,
    onHelp: (resume) => briefing(resume),
    onEnd: () => { play = null; finishGame(); }
  });
}
function finishGame() {
  const g = s.game, r = evaluate(g);
  const a = { at: Date.now(), n: g.n, grade: r.grade, total: r.total, secs: Math.round(g.t), stats: r.stats, game: g };
  s.attempts.push(a);
  s.game = null; s.view = 'result'; save(); render();
  // F5: envia la partida al rànquing de la classe (si el professor l'ha activat).
  if (rankingOn()) { a.rk = 'sending'; rkStatus(a); submit(rowOf(s, a, r)).then(st => { a.rk = st; save(); rkStatus(a); }).catch(() => { a.rk = 'queued'; save(); rkStatus(a); }); }
}
function rkStatus(a) {
  const el = $('#rkSt'); if (!el) return;
  const t = { sending: [ 'loader', 'Enviant el resultat al rànquing de la classe…', '' ], sent: ['circle-check', 'Resultat enviat al rànquing de la classe.', 'ok'], queued: ['wifi-off', 'No s\'ha pogut enviar el resultat: es tornarà a provar quan tornis a entrar.', 'warn'] }[a.rk];
  if (!t) { el.hidden = true; return; }
  el.hidden = false; el.className = `rkst ${t[2]}`; el.innerHTML = `${ic(t[0])} ${t[1]}`;
}
/* ---------------- Rànquing de la classe (F5) ---------------- */
const rankOfG = g => g >= 9 ? 'S' : g >= 7.5 ? 'A' : g >= 6 ? 'B' : g >= 5 ? 'C' : 'D';
async function rankingDialog() {
  const mine = s?.attempts?.length ? Math.max(...s.attempts.map(x => x.grade)) : null, myName = s?.name ? shortName(s.name) : null;
  const d = dialog(`${ic('trophy')} Rànquing de la classe · ${esc(GROUP)}`, `<div id="rkBody" aria-live="polite"><p class="muted">${rankingOn() ? 'Carregant el rànquing…' : ''}</p></div>
    <p class="muted small">Es mostra la millor partida de cada alumne, amb el nom i la inicial del cognom. Les notes completes i els informes són al full del professor.</p>
    <div class="row end"><button class="btn ghost" data-close>Tanca</button></div>`, { wide: true, cls: 'rkdlg' });
  const body = $('#rkBody', d.el);
  if (!rankingOn()) { body.innerHTML = `<p class="okline">${ic('info-circle')} El professor encara no ha activat el rànquing d'aquesta classe.</p>`; return; }
  try {
    const j = await fetchRanking();
    if (!j.rows.length) { body.innerHTML = '<p class="muted">Encara no hi ha cap partida al rànquing. Sigues el primer!</p>'; return; }
    let marked = false;
    body.innerHTML = `<table class="rktab"><caption class="sr-only">Rànquing: posició, alumne, nota, qualificació, vermells a temps i partides</caption>
      <thead><tr><th scope="col">#</th><th scope="col">Alumne</th><th scope="col">Nota</th><th scope="col">Rang</th><th scope="col">Vermells a temps</th><th scope="col">Partides</th></tr></thead>
      <tbody>${j.rows.map(x => { const me = !marked && myName && x.name === myName && mine != null && Math.abs(x.grade - mine) < .05; if (me) marked = true;
        return `<tr class="${me ? 'me' : ''}${x.pos <= 3 ? ' top' : ''}"><td>${x.pos <= 3 ? `<span class="medal m${x.pos}">${x.pos}</span>` : x.pos}</td><td>${esc(x.name)}${me ? ' <b class="you">tu</b>' : ''}</td><td><b>${dec(Number(x.grade).toFixed(1))}</b></td><td><span class="rk rk-${rankOfG(x.grade)}">${rankOfG(x.grade)}</span></td><td>${esc(x.saved)}</td><td>${x.games}</td></tr>`; }).join('')}</tbody></table>
      <p class="muted small">${j.total} alumnes al rànquing${j.total > j.rows.length ? ` (es mostren els ${j.rows.length} primers)` : ''}.${rkPending() ? ` Tens ${rkPending()} partida(es) pendents d'enviar.` : ''}</p>`;
  } catch { body.innerHTML = `<p class="warnline">${ic('wifi-off')} No s'ha pogut carregar el rànquing. Torna-ho a provar d'aquí a una estona.</p>`; }
}
// Sense WebGL: les víctimes que s'han de traslladar passen directament a l'atenció a bord (el primer contacte es dona per fet).
function triageOnly() {
  const g = s.game;
  g.victims.forEach(v => { const d = contactRef(v.vit); v.contact = { decision: d, steps: ['walk', 'breath'], auto: true }; v.status = d === 'carrega' ? 'hospital' : d; v.deliveredAt = 1; });
  const list = g.victims.filter(v => v.status === 'hospital');
  openAttend(document.body, list, { g, clock: () => clockOf(g.t), avatar: g.avatar, models: MODELS, onDone: v => { v.status = 'done'; save(); }, onClose: () => finishGame() });
}

/* ---------------- Balanç ---------------- */
const rankOf = g => g >= 9 ? 'S' : g >= 7.5 ? 'A' : g >= 6 ? 'B' : g >= 5 ? 'C' : 'D';
const dec = n => String(n).replace('.', ',');
const pctCls = p => p >= 70 ? 'ok' : p >= 40 ? 'mid' : 'ko';
const chip = k => k ? `<span class="tchip ${k}"><i>${COLORS[k].shape}</i>${COLORS[k].n}</span>` : '<span class="tchip none">—</span>';
function resultScreen() {
  const a = s.attempts[s.attempts.length - 1], g = a.game, r = evaluate(g);
  const incName = id => INCIDENTS.find(i => i.id === id)?.where || '';
  const tl = timeline(g, FAST ? .1 : 1);
  app.innerHTML = `<section class="result"><h1 class="sr-only">Informe del torn ${a.n}</h1>
    <header class="rhead">
      <div class="grade ${r.grade >= 5 ? 'pass' : 'fail'}"><small>Informe del torn ${a.n}</small><p class="rank"><span class="sr-only">Qualificació </span>${rankOf(r.grade)}</p><span class="nota" aria-hidden="true">Nota</span><b><span class="sr-only">Nota </span>${dec(r.grade)}</b><span>${r.qual}</span><em>${dec(r.total)} / 100 punts</em></div>
      <div class="rmain"><div class="row ractions top">
        <button class="btn case" id="bPdf">${ic('file-download')} Informe PDF</button>
        <button class="btn ghost" id="bAgain">${ic('refresh')} Nova partida</button>
        <button class="btn ghost" id="bRank">${ic('trophy')} Rànquing de la classe</button>
        <a class="btn ghost" href="${CANVA}" target="_blank" rel="noopener">${ic('presentation')} Repassa la UD3 (START)</a>
      </div>
      <p class="rkst" id="rkSt" role="status" hidden></p>
      <div class="blocks">${r.blocks.map(b => `<div class="blk"><p><b>${b.n}</b><span>${dec(b.pts)} / ${b.max} · ${b.pct} %</span></p><div class="bar ${pctCls(b.pct)}"><i style="width:${b.pct}%"></i></div></div>`).join('')}</div></div>
    </header>
    <div class="rstats">
      ${[['Víctimes ateses', `${r.stats.attended} / ${r.stats.victims}`], ['Triades a l\'hospital', `${r.stats.triaged} / ${r.stats.hospNeeded}`], ['Encerts de color', String(r.stats.correct)], ['Infratriatges', String(r.stats.under)], ['Sobretriatges', String(r.stats.over)], ['Vermells a temps', `${r.stats.saved} / ${r.stats.reds}`], ['Retriatges fets', r.stats.retriage], ['Temps mitjà de triatge', `${r.stats.tAvg} s`], ['Durada de la partida', `${Math.floor(a.secs / 60)} min ${String(a.secs % 60).padStart(2, '0')} s`]].map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('')}
    </div>
    <div class="rgrid rsum2">
      <section class="card improve">
        <h2>${ic('target-arrow')} Què has de millorar</h2>
        ${r.improve.length ? `<ol class="implist">${r.improve.slice(0, 6).map(x => `<li><span>${esc(x.txt)}</span><a class="dchip" href="${CANVA}" target="_blank" rel="noopener" title="Obre la UD3 al Canva (pestanya nova)">diap. ${esc(x.d)}</a></li>`).join('')}</ol>`
          : `<p class="okline">${ic('circle-check')} Res a destacar: has fet un torn excel·lent.</p>`}
        ${r.strengths.length ? `<h3>${ic('star')} Punts forts</h3><ul class="strong">${r.strengths.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      </section>
      <section class="card errs">
        <h2>${ic('alert-triangle')} Errors del torn</h2>
        <ul class="errgrid">${[['under', 'Infratriatges'], ['over', 'Sobretriatges'], ['maneuver', 'Maniobres mal triades'], ['rcp', 'RCP en una catàstrofe'], ['contact', 'Primer contacte'], ['late', 'Vermells fora de temps'], ['unattended', 'Víctimes no ateses'], ['retriage', 'Retriatges'], ['tag', 'Polsera a la roba'], ['slow', 'Triatges de més de 60 s'], ['redZone', 'Entrades a zona vermella'], ['crashes', 'Xocs'], ['hint', 'Pistes fetes servir']].map(([k, n]) => `<li class="${r.errs[k] ? 'bad' : 'ok'}"><b>${r.errs[k]}</b><span>${n}</span></li>`).join('')}</ul>
        <div class="deliver">
          <h3>${ic('send')} Lliura l'informe</h3>
          <ol class="steps2"><li>Desa l'informe PDF (${'nota, errors, línia de temps, recorregut i totes les partides'}).</li><li>Puja'l a la tasca de <b>Classroom</b> del mòdul 0053.</li></ol>
          <div class="row"><button class="btn case big" id="bPdf2">${ic('file-download')} Desa l'informe PDF</button>${navigator.canShare ? `<button class="btn ghost" id="bShare">${ic('share')} Envia'l</button>` : ''}</div>
        </div>
      </section>
    </div>
    <div class="rgrid">
      <section class="card">
        <h2>${ic('target')} Matriu de triatge</h2>
        <p class="muted">Files: color correcte segons START · columnes: el teu color. La diagonal són els encerts; sota la diagonal, infratriatge.</p>
        <table class="matrix"><caption class="sr-only">Matriu de triatge: color correcte per files i color assignat per columnes</caption><thead><tr><td></td>${COLOR_KEYS.map(k => `<th scope="col">${chip(k)}</th>`).join('')}</tr></thead>
        <tbody>${COLOR_KEYS.map(ref => `<tr><th scope="row">${chip(ref)}</th>${COLOR_KEYS.map(got => { const n = r.matrix[ref][got]; return `<td class="${n ? (ref === got ? 'hit' : 'miss') : ''}">${n || ''}</td>`; }).join('')}</tr>`).join('')}</tbody></table>
        <p class="muted small">Recorda (diap. 32): vermell = crítiques, tractament immediat; groc = greus, tractament precoç; verd = lleus, diferit; negre = mortes.</p>
      </section>
      <section class="card review">
        <h2>${ic('book')} Per repassar</h2>
        ${r.review.length ? `<p class="muted">Diapositives de «UD3 · La resposta» on es treballa cada error d'aquesta partida.</p>
        <ol class="rvlist">${r.review.map(x => `<li><span class="dnum">diap. ${esc(x.d)}</span><span>${esc(x.topic)}</span><b>${x.n} ${x.n === 1 ? 'error' : 'errors'}</b></li>`).join('')}</ol>`
        : `<p class="okline">${ic('circle-check')} Cap error: no hi ha res a repassar d'aquesta partida.</p>`}
        <a class="btn ghost sm" href="${CANVA}" target="_blank" rel="noopener">${ic('presentation')} Obre la UD3 al Canva<span class="sr-only"> (s'obre en una pestanya nova)</span></a>
      </section>
    </div>
    <section class="card tlcard">
      <h2>${ic('timeline')} Línia de temps del torn</h2>
      <p class="muted">Cada fila és una víctima, des de la trucada del CECOS fins al triatge. Temps en minuts de joc des de l'inici del torn.</p>
      <div class="tlwrap">${tl.rows.length ? timelineSVG(tl) : '<p class="muted">No has respost cap avís.</p>'}</div>
      <ul class="tllegend" aria-hidden="true"><li><i class="lg-wait"></i>Esperant atenció</li><li><i class="lg-ride"></i>A bord de l'ambulància</li><li><i class="lg-pma"></i>Al PMA, esperant el triatge</li><li><i class="lg-tri"></i>Triatge (color assignat)</li><li><i class="lg-dec"></i>Enviada al punt de trobada</li><li><i class="lg-dec cov"></i>Coberta (morta)</li><li><i class="lg-dl"></i>Temps límit d'un vermell</li><li><i class="lg-lost">✕</i>Parada</li></ul>
      ${tl.missing ? `<p class="muted small">${tl.missing} ${tl.missing === 1 ? 'víctima no surt' : 'víctimes no surten'} perquè el seu avís no va arribar a entrar.</p>` : ''}
    </section>
    <section class="card mapcard">
      <h2>${ic('map-2')} Recorregut</h2>
      <div class="mapwrap"><canvas id="routeMap" role="img" aria-label=""></canvas>
        <div class="mapside">
          <dl class="mapstats" id="mapStats"></dl>
          <ul class="maplegend" aria-hidden="true"><li><i class="lg-heat"></i>On has passat més temps (blau → vermell)</li><li><i class="lg-route"></i>Ambulància</li><li><i class="lg-foot"></i>A peu</li><li><i class="lg-inc"></i>Avís (número)</li><li><i class="lg-x"></i>Xoc · <i class="lg-xr"></i>entrada a zona vermella</li><li><i class="lg-red"></i>Zona vermella (Bombers)</li></ul>
        </div>
      </div>
    </section>
    <section class="card">
      <h2>${ic('list-details')} Víctima per víctima</h2>
      <ol class="vlist">${r.rows.map(row => {
        const v = row.v, ok = !row.notes.length;
        return `<li class="${ok ? 'good' : 'bad'}">
          <header><b>${esc(v.who)}</b><small>${esc(incName(v.inc))} · ${esc(v.injury)}</small></header>
          <p class="tl">${ic('first-aid-kit')} ${row.cGot ? esc(CONTACT_NAMES[row.cGot]) : 'No atesa'}${v.contact?.at != null ? ` <time>${clockOf(v.contact.at)}</time>` : ''}
            ${v.deliveredAt != null ? ` → ${ic('building-hospital')} hospital${v.arrivedAt != null ? ` <time>${clockOf(v.arrivedAt)}</time>` : ''}` : ''}${v.triage ? ` → ${chip(v.triage.color)} <small>${esc(ZONES[v.triage.zone] || '')} · ${v.triage.secs} s</small>` : ''}
            ${row.hosp ? ` · correcte: ${chip(row.ref)}` : ''}</p>
          ${ok ? `<p class="okline">${ic('circle-check')} Tot correcte.</p>` : `<ul>${row.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>`}
        </li>`;
      }).join('')}</ol>
    </section>
    <div class="row end ractions">
      <button class="btn ghost" data-top>${ic('chevron-right')} Torna a dalt</button>
    </div>
  </section>`;
  const ms = drawRouteMap($('#routeMap'), g, { theme: 'dark', width: 1100 });
  const km = n => n >= 1000 ? `${dec((n / 1000).toFixed(1))} km` : `${n} m`;
  $('#mapStats').innerHTML = [['Distància recorreguda', km(ms.dist)], ['A peu', km(ms.foot)], ['Xocs', String(ms.crashes)], ['Entrades a zona vermella', String(ms.red)]].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  $('#routeMap').setAttribute('aria-label', `Mapa del recorregut: ${km(ms.dist)} recorreguts, ${km(ms.foot)} a peu, ${ms.crashes} xocs i ${ms.red} entrades a la zona vermella. Avisos atesos: ${(g.announced || []).length}.`);
  $('#bAgain').onclick = () => { s.game = null; go('brief'); };
  $('#bRank').onclick = rankingDialog; rkStatus(a);
  $('[data-top]').onclick = () => { scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' }); $('#bPdf').focus({ preventScroll: true }); };
  $('#bPdf2').onclick = () => $('#bPdf').click();
  if ($('#bShare')) $('#bShare').onclick = async () => {
    const b = $('#bShare'); b.disabled = true;
    try {
      const doc = await buildReport(s, a, r, { K: FAST ? .1 : 1, save: false });
      const file = new File([doc.output('blob')], doc.__name, { type: 'application/pdf' });
      if (navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title: 'Informe · Rèplica BCN' });
      else { doc.save(doc.__name); toast(`${ic('check')} Aquest dispositiu no pot compartir fitxers: s'ha desat el PDF.`); }
    } catch (e) { if (e?.name !== 'AbortError') toast(`${ic('alert-triangle')} No s'ha pogut enviar l'informe.`, 'warn'); }
    b.disabled = false;
  };
  $('#bPdf').onclick = async () => {
    const b = $('#bPdf'); b.disabled = true;
    try { await buildReport(s, a, r, { K: FAST ? .1 : 1 }); toast(`${ic('check')} Informe descarregat. Lliura'l a Classroom.`); }
    catch (e) { console.error(e); toast(`${ic('alert-triangle')} No s'ha pogut generar l'informe.`, 'warn'); }
    b.disabled = false;
  };
}

/* ---------------- Inici ---------------- */
addEventListener('beforeunload', save);
// Intro una vegada per sessió (no a les proves); després, la pantalla de títol.
render(); // Sempre comença a l'entrada (contrasenya de classe); la partida es recupera en entrar amb el mateix correu.
let seenIntro = false; try { seenIntro = !!sessionStorage.getItem('rbcn-intro'); sessionStorage.setItem('rbcn-intro', '1'); } catch { /* sense emmagatzematge */ }
if (!FAST && !seenIntro) playIntro().then(() => $('.ts-menu .mi')?.focus());
