// Controlador de la partida: regles del món obert, HUD, primer contacte i pas al box de triatge.
import { INCIDENTS, HOSPITAL, RED_ZONE, RADIO, START_CLOCK, COLORS } from '../data/scenario.js';
import { contactRef, deteriorate, startRef, CONTACT_NAMES } from './triage/start.js';
import { createGame } from './world/game.js';
import { buildGraph, route } from './world/nav.js';
import { minimap, radioLine } from './hud.js';
import { openBox } from './triage/box.js';
import { $, $$, esc, ic, dialog, toast } from './ui.js';
import * as sfx from './audio/sfx.js';

export const FAST = /[?&]test=1/.test(location.search);
export const clockOf = t => { const s = Math.floor(START_CLOCK + Math.max(0, t)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return `H+${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}`; };
const incOf = id => INCIDENTS.find(i => i.id === id);
const CAP = 2;

export function startPlay(host, g, { save, onEnd, onHelp, quality = 'mid' }) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('no-motion');
  host.innerHTML = `
  <section class="play" aria-label="Ciutat">
    <div class="stage" id="stage"></div>
    <div class="hud top-l">
      <div class="clockcard"><b id="hClock">${clockOf(g.t)}</b><small>Fase secundària · 6–24 h</small></div>
      <div class="statcard"><span>${ic('ambulance')} <b id="hLoad">0/${CAP}</b></span><span>${ic('steering-wheel')} <b id="hKmh">0</b> km/h</span><span>${ic('heartbeat')} <b id="hSaved">0</b> a temps</span></div>
    </div>
    <div class="hud top-r">
      <canvas id="mini" class="mini" aria-label="Minimapa"></canvas>
      <ol class="avisos" id="avisos" aria-label="Avisos actius"></ol>
    </div>
    <div class="hud bot-l"><div class="radio"><header>${ic('radio')} Ràdio · CECAT / SEM</header><ol id="radio" aria-live="polite"></ol></div></div>
    <div class="hud bot-r">
      <button class="btn case prompt" id="prompt" hidden></button>
      <div class="hbtns">
        <button class="hb" id="bSiren" aria-pressed="false" title="Sirena (H)">${ic('speakerphone')}<span>Sirena</span></button>
        <button class="hb" id="bSound" title="So (M)">${ic('volume')}<span>So</span></button>
        <button class="hb" id="bHelp" title="Instruccions">${ic('help')}<span>Ajuda</span></button>
        <button class="hb" id="bFs" title="Pantalla completa (F)">${ic('maximize')}<span>Pantalla</span></button>
        <button class="hb end" id="bEnd" title="Acaba l'operació">${ic('flag')}<span>Acaba</span></button>
      </div>
    </div>
    <div class="touch" aria-hidden="true">
      <div class="tl"><button data-k="left">◀</button><button data-k="right">▶</button></div>
      <div class="tr"><button data-k="brake">■</button><button data-k="down">▼</button><button data-k="up">▲</button></div>
    </div>
  </section>`;
  const game = createGame($('#stage', host), { seed: g.seed, quality, pos: g.car, reduced });
  const G = buildGraph();
  const mini = minimap($('#mini', host));
  const radioEl = $('#radio', host);
  let routePts = null, routeT = 0, saveT = 0, promptFor = null, inRed = false, ended = false, busy = false;

  // Ràdio
  const radio = (who, text, { speak = true, keep = true } = {}) => {
    const clk = clockOf(g.t).slice(0, 7);
    if (keep) g.log.push({ t: Math.round(g.t), who, text });
    radioLine(radioEl, clk, who, text);
    sfx.radioBeep(); if (speak) sfx.say(text, { who: 'radio', female: who !== 'Companya' });
  };
  g.log.slice(-14).forEach(e => radioLine(radioEl, clockOf(e.t).slice(0, 7), e.who, e.text));
  if (!g.log.length) RADIO.start.forEach(([w, t], k) => setTimeout(() => !ended && radio(w, t, { speak: k === 0 }), 600 + k * 2600));

  // Estat dels avisos ja anunciats (en reprendre una partida).
  /* ---------- Avisos ---------- */
  const pending = id => g.victims.filter(v => v.inc === id && v.status === 'scene');
  g.victims.forEach(v => { if (v.status === 'hospital') v.status = 'onboard'; }); // box interromput: tornen a bord
  const announced = new Set(g.announced);
  announced.forEach(id => { game.showIncident(id, true); refreshIncident(id); });
  function refreshIncident(id) {
    g.victims.filter(v => v.inc === id).forEach(v => { if (v.status !== 'scene') game.hideFigure(id, +v.id.split('-')[1]); });
    if (!pending(id).length) game.setIncidentDone(id);
  }
  function renderAvisos() {
    const list = INCIDENTS.filter(i => announced.has(i.id));
    $('#avisos', host).innerHTML = list.map((i, k) => {
      const p = pending(i.id).length, sel = g.target === i.id;
      return `<li><button class="av${p ? '' : ' done'}${sel ? ' sel' : ''}" data-id="${i.id}" ${p ? '' : 'disabled'}><b>${INCIDENTS.indexOf(i) + 1}</b><span>${esc(i.where)}<small>${p ? `${p} pendent${p > 1 ? 's' : ''}` : 'atès'}</small></span></button></li>`;
    }).join('') + `<li><button class="av hosp${g.target === 'H' ? ' sel' : ''}" data-id="H"><b>${ic('building-hospital')}</b><span>Hospital de campanya<small>Glòries</small></span></button></li>`;
    $$('#avisos .av', host).forEach(b => b.onclick = () => { g.target = b.dataset.id; routeT = 0; renderAvisos(); b.blur(); });
  }
  renderAvisos();
  const onboard = () => g.victims.filter(v => v.status === 'onboard');
  function autoTarget() {
    const ob = onboard().length;
    if (g.target && g.target !== 'H' && !pending(g.target).length) g.target = null;
    if (ob >= CAP || (ob && !INCIDENTS.some(i => announced.has(i.id) && pending(i.id).length))) return 'H';
    if (g.target) return g.target;
    // L'avís pendent més proper.
    let best = null, bd = Infinity;
    INCIDENTS.forEach(i => { if (announced.has(i.id) && pending(i.id).length) { const d = Math.hypot(i.x - game.car.x, i.z - game.car.z); if (d < bd) { bd = d; best = i.id; } } });
    return best || (ob ? 'H' : null);
  }

  /* ---------- Regles (cada fotograma) ---------- */
  game.car.onCrash = () => { g.safety.crashes++; sfx.crash(); game.shake(.4); };
  game.onTick((dt) => {
    g.t += dt;
    const car = game.car;
    g.car = { x: car.x, z: car.z, heading: car.h };
    // Anuncis
    INCIDENTS.forEach(i => { if (!announced.has(i.id) && g.t >= i.at * (FAST ? .1 : 1)) { announced.add(i.id); g.announced = [...announced]; game.showIncident(i.id, true); radio('CECAT', i.radio); renderAvisos(); } });
    // Temps límit de les víctimes vermelles
    g.victims.forEach(v => {
      if (!v.deadline || v.deliveredAt || v.status === 'cobreix' || v.status === 'trobada') return;
      const dl = v.deadline * (FAST ? .1 : 1);
      if (!v.warned && g.t > dl - (FAST ? 12 : 120)) { v.warned = true; radio('SEM', `Atenció: una víctima de ${incOf(v.inc).where} empitjora. Si no arriba aviat a l'hospital, no se'n sortirà.`); }
      if (!v.lost && g.t > dl) { v.lost = true; v.vit = deteriorate(v); radio('SEM', `${v.status === 'onboard' ? 'La víctima que porteu a bord' : `Una víctima de ${incOf(v.inc).where}`} ha entrat en parada.`); }
    });
    // Zona vermella
    const nowRed = car.x > RED_ZONE.x0 && car.x < RED_ZONE.x1 && car.z > RED_ZONE.z0 - 2 && car.z < RED_ZONE.z1 + 2;
    if (nowRed && !inRed) { g.safety.redZone++; radio(...RADIO.redZone); sfx.bad(); }
    inRed = nowRed;
    // Proximitat
    let p = null;
    if (Math.abs(car.v) < 3.5) {
      for (const i of INCIDENTS) if (announced.has(i.id) && pending(i.id).length && Math.hypot(i.x - car.x, i.z - car.z) < 24) { p = { kind: 'inc', id: i.id }; break; }
      if (!p && onboard().length && Math.hypot(HOSPITAL.door.x - car.x, HOSPITAL.door.z - car.z) < HOSPITAL.r) p = { kind: 'hosp' };
    }
    setPrompt(p);
    // GPS
    routeT -= dt;
    if (routeT <= 0) {
      routeT = .5; const tg = autoTarget();
      if (tg === 'H') routePts = route(G, car.x, car.z, HOSPITAL.door.x, HOSPITAL.door.z, true).pts;
      else if (tg) { const i = incOf(tg); routePts = route(G, car.x, car.z, i.x, i.z).pts; }
      else routePts = null;
      g.auto = tg;
    }
    sfx.engineSpeed(car.v);
    saveT -= dt; if (saveT <= 0) { saveT = 5; save(); }
    // Fi: tots els avisos anunciats i resolts
    if (!g.allDone && announced.size === INCIDENTS.length && g.victims.every(v => !['scene', 'onboard', 'hospital'].includes(v.status))) { g.allDone = true; radio(...RADIO.allDone); askEnd(true); }
  });
  // HUD per fotograma (encara que estigui en pausa)
  let hudRaf = 0;
  const hud = () => {
    hudRaf = requestAnimationFrame(hud);
    $('#hClock', host).textContent = clockOf(g.t);
    $('#hKmh', host).textContent = game.car.kmh;
    $('#hLoad', host).textContent = `${onboard().length}/${CAP}`;
    $('#hSaved', host).textContent = g.victims.filter(v => v.deadline && v.deliveredAt && !v.lost).length;
    const sel = g.auto;
    mini.draw({ car: game.car, t: game.t, route: routePts, incidents: INCIDENTS.filter(i => announced.has(i.id) && pending(i.id).length).map(i => ({ x: i.x, z: i.z, n: INCIDENTS.indexOf(i) + 1, sel: sel === i.id, urgent: pending(i.id).some(v => v.deadline && !v.lost) })) });
  };
  hud();

  function setPrompt(p) {
    const key = p ? p.kind + (p.id || '') : null;
    if (key === promptFor) return; promptFor = key;
    const b = $('#prompt', host);
    if (!p) { b.hidden = true; return; }
    b.hidden = false;
    b.innerHTML = p.kind === 'inc' ? `${ic('first-aid-kit')} Atén l'avís <kbd>E</kbd>` : `${ic('building-hospital')} Descarrega a l'hospital <kbd>E</kbd>`;
    b.onclick = () => p.kind === 'inc' ? contact(p.id) : hospital();
  }

  /* ---------- Primer contacte ---------- */
  function contact(id) {
    if (busy) return; busy = true; game.lock(true);
    const inc = incOf(id);
    const vs = pending(id);
    const d = dialog(`${ic('first-aid-kit')} Primer contacte · ${esc(inc.title)}`, `
      <p class="muted">${esc(inc.where)} · ${clockOf(g.t)}. Valora cada víctima amb els primers passos de START i decideix què en fas. Capacitat de l'ambulància: ${CAP} (ara: <b id="cLoad">${onboard().length}</b>).</p>
      <div class="vcards">${vs.map(v => `
        <article class="vcard" data-v="${v.id}">
          <header><b>${esc(v.who)}</b><small>${esc(v.injury)}</small></header>
          <p>${esc(v.desc)}</p>
          <div class="acts">
            <button class="btn sm ghost" data-a="walk">${ic('walk')} Demana-li que camini</button>
            <button class="btn sm ghost" data-a="breath">${ic('lungs')} Mira si respira</button>
            <button class="btn sm ghost" data-a="airway" disabled>${ic('wind')} Obre la via aèria</button>
          </div>
          <ul class="obs"></ul>
          <div class="dec">
            <button class="btn sm" data-d="trobada">${ic('walk')} Punt de trobada</button>
            <button class="btn sm" data-d="carrega">${ic('ambulance')} Llitera i ambulància</button>
            <button class="btn sm dark" data-d="cobreix">${ic('eye-off')} Cobrir i comunicar</button>
          </div>
        </article>`).join('')}</div>
      <div class="row end"><button class="btn ghost" data-close>${ic('arrow-back-up')} Torna a l'ambulància</button></div>`, { wide: true, cls: 'contact', onClose: () => { busy = false; game.lock(false); refreshIncident(id); renderAvisos(); save(); } });
    $$('.vcard', d.el).forEach(card => {
      const v = g.victims.find(x => x.id === card.dataset.v);
      v.contact = v.contact || { steps: [] };
      const obs = $('.obs', card), add = (txt, cls = '') => { obs.insertAdjacentHTML('beforeend', `<li class="${cls}">${txt}</li>`); };
      $$('[data-a]', card).forEach(b => b.onclick = () => {
        const a = b.dataset.a; v.contact.steps.push(a); b.disabled = true;
        if (a === 'walk') { if (v.vit.walks) { add(`${ic('walk')} S'aixeca i camina. «${esc(v.sayWalk)}»`, 'ok'); sfx.say(v.sayWalk, { who: 'v', female: v.sex === 'f' }); } else add(`${ic('hand-stop')} No pot caminar.${v.sayWalk ? ` «${esc(v.sayWalk)}»` : ''}`); if (!v.vit.walks && v.sayWalk) sfx.say(v.sayWalk, { who: 'v', female: v.sex === 'f' }); }
        if (a === 'breath') { if (v.vit.breathes) add(`${ic('lungs')} Respira.`, 'ok'); else { add(`${ic('lungs')} No respira.`, 'ko'); $('[data-a=airway]', card).disabled = false; } }
        if (a === 'airway') { if (v.vit.airway) add(`${ic('wind')} En obrir la via aèria, comença a respirar.`, 'ok'); else add(`${ic('wind')} Tot i obrir la via aèria, no respira.`, 'ko'); }
      });
      $$('[data-d]', card).forEach(b => b.onclick = () => {
        const dec = b.dataset.d;
        if (dec === 'carrega' && onboard().length >= CAP) { toast(`${ic('alert-triangle')} Ambulància plena: porta primer aquestes víctimes a l'hospital i torna.`, 'warn'); sfx.bad(); return; }
        if (dec === 'cobreix' && !v.contact.steps.includes('breath')) { toast(`${ic('alert-triangle')} Abans de cobrir-la, comprova si respira (i obre la via aèria).`, 'warn'); return; }
        v.contact.decision = dec; v.contact.at = Math.round(g.t);
        v.status = dec === 'carrega' ? 'onboard' : dec;
        if (dec === 'carrega') { v.loadedAt = Math.round(g.t); radio('Companya', `${v.who} a bord. ${onboard().length >= CAP ? 'Anem plens: cap a les Glòries.' : 'Hi ha lloc per a una víctima més.'}`); }
        if (dec === 'trobada') radio('Companya', `${v.who}: camina; l'enviem al punt de trobada. Protecció Civil se n'encarrega.`, { speak: false });
        if (dec === 'cobreix') radio('Tu', `CECAT, a ${inc.where} hi ha una persona morta. L'hem coberta sense moure-la.`, { speak: false });
        card.classList.add('decided'); card.querySelector('.dec').innerHTML = `<p class="done">${ic('check')} ${esc(CONTACT_NAMES[dec])}</p>`;
        $('#cLoad', d.el).textContent = onboard().length;
        save();
        if (!pending(id).length) setTimeout(() => d.close(), 900);
      });
    });
  }

  /* ---------- Hospital ---------- */
  function hospital() {
    if (busy) return;
    const list = onboard(); if (!list.length) return;
    busy = true; game.lock(true);
    list.forEach(v => { v.status = 'hospital'; v.deliveredAt = v.deliveredAt || Math.round(g.t / (FAST ? .1 : 1)); });
    radio(...RADIO.hospital);
    sfx.siren(false); game.setSiren(false); g.siren = false; $('#bSiren', host).setAttribute('aria-pressed', 'false');
    openBox(document.body, list, {
      g, fast: FAST, clock: () => clockOf(g.t),
      onDone: (v) => { v.status = 'done'; radio('SEM', `Registrat: ${v.who} → ${COLORS[v.triage.color].n.toUpperCase()}.`, { speak: false }); save(); },
      onClose: () => { busy = false; game.lock(false); renderAvisos(); save(); }
    });
  }

  /* ---------- Botons i tecles ---------- */
  const toggleSiren = () => { g.siren = !g.siren; game.setSiren(g.siren); sfx.siren(g.siren); $('#bSiren', host).setAttribute('aria-pressed', String(g.siren)); };
  $('#bSiren', host).onclick = toggleSiren;
  const sound = () => { sfx.setMuted(!sfx.isMuted()); $('#bSound', host).innerHTML = `${ic(sfx.isMuted() ? 'volume-off' : 'volume')}<span>So</span>`; if (sfx.isMuted()) sfx.stopEngine(); else if (g.siren) sfx.siren(true); };
  $('#bSound', host).onclick = sound;
  $('#bHelp', host).onclick = () => { game.pause(true); onHelp(() => game.pause(false)); };
  $('#bFs', host).onclick = () => { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); } catch { /* */ } };
  $('#bEnd', host).onclick = () => askEnd(false);
  function askEnd(auto) {
    if (busy && !auto) return;
    const left = g.victims.filter(v => ['scene', 'onboard'].includes(v.status)).length + INCIDENTS.filter(i => !announced.has(i.id)).reduce((a, i) => a + i.victims.length, 0);
    game.pause(true);
    const d = dialog(auto ? `${ic('circle-check')} Operació completada` : 'Vols acabar l\'operació?', `
      <p>${auto ? 'Has atès tots els avisos de la teva zona.' : left ? `Encara queden <b>${left}</b> víctimes per atendre o traslladar: compten com a no ateses.` : 'Totes les víctimes estan ateses.'}</p>
      <p class="muted">Veuràs la valoració (nota, matriu de triatge i explicació de cada error) i podràs descarregar l'informe PDF.</p>
      <div class="row end">${auto ? '' : '<button class="btn ghost" data-close>Continua jugant</button>'}<button class="btn case" id="goEnd">${ic('chart-bar')} Fes el balanç</button></div>`, { closable: !auto, onClose: (w) => { if (w !== 'end') game.pause(false); } });
    $('#goEnd', d.el).onclick = () => { d.close('end'); finish(); };
  }
  function finish() { ended = true; save(); dispose(); onEnd(); }
  const onKey = e => {
    if (e.target.closest('input, textarea, select') || document.querySelector('.modal, .box')) return;
    if (e.code === 'KeyE' && promptFor) { e.preventDefault(); $('#prompt', host).click(); }
    if (e.code === 'KeyH') toggleSiren();
    if (e.code === 'KeyM') sound();
    if (e.code === 'KeyF') $('#bFs', host).click();
  };
  addEventListener('keydown', onKey);
  // Controls tàctils
  $$('.touch [data-k]', host).forEach(b => {
    const k = b.dataset.k, on = e => { e.preventDefault(); game.setTouch(k, 1); }, off = () => game.setTouch(k, 0);
    b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off);
  });
  if (g.siren) { game.setSiren(true); sfx.siren(true); $('#bSiren', host).setAttribute('aria-pressed', 'true'); }

  function dispose() { cancelAnimationFrame(hudRaf); removeEventListener('keydown', onKey); mini.dispose(); game.dispose(); sfx.stopEngine(); sfx.stopVoices(); }
  const api = { game, g, dispose, contact, hospital, finish, radio };
  if (FAST) window.__rbcn = api;
  return api;
}
