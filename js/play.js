// Controlador de la partida (F1 + F2): regles del món obert, avatar a peu, trucades del CECOS, avisos del CECAT,
// rèpliques que tallen carrers, primer contacte, box de triatge i retriatge al PMA de les Glòries.
import { INCIDENTS, HOSPITAL, RED_ZONE, RADIO, START_CLOCK, COLORS, ZONES, SENDERS, AFTERSHOCKS, RETRIAGE_AFTER, UNIT, AVATARS } from '../data/scenario.js';
import { deteriorate, worsen, CONTACT_NAMES } from './triage/start.js';
import { CAP, transferReason, atDock, canUnload } from './transport.js';
import { createGame } from './world/game.js';
import { buildGraph, route, nextTurn } from './world/nav.js';
import { minimap, radioLine } from './hud.js';
import { notifier } from './notify.js';
import { openAttend } from './triage/card.js';
import { $, $$, esc, ic, dialog, toast } from './ui.js';
import * as sfx from './audio/sfx.js';
import { FIXED, senderVoice, victimVoice } from '../data/voices.js';

export const FAST = /[?&]test=1/.test(location.search);
const K = FAST ? .1 : 1; // escala de temps a les proves
export const clockOf = t => { const s = Math.floor(START_CLOCK + Math.max(0, t)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return `H+${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}`; };
const incOf = id => INCIDENTS.find(i => i.id === id);
const incNum = id => INCIDENTS.findIndex(i => i.id === id) + 1;
const FOOT_R = 14, AMB_R = 30, DOOR_R = 8;

export function startPlay(host, g, { save, onEnd, onHelp, quality = 'mid', assets = null, models = null }) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('no-motion');
  // Estat F2 (compatible amb partides de l'F1).
  g.called = g.called || [...(g.announced || [])]; g.announced = g.announced || []; g.shocks = g.shocks || []; g.cuts = g.cuts || [];
  g.mode = g.mode || 'car'; g.avatar = g.avatar || 'f'; g.callLog = g.callLog || [];
  host.innerHTML = `
  <section class="play" aria-label="Ciutat">
    <div class="stage" id="stage"></div>
    <div class="hud top-l">
      <div class="clockcard"><b id="hClock">${clockOf(g.t)}</b><small>SISMICAT · fase secundària · 6–24 h</small></div>
      <div class="statcard"><span title="Unitat">${ic('ambulance')} <b>${UNIT}</b></span><span>${ic('first-aid-kit')} <b id="hLoad">0/${CAP}</b></span><span id="hMode">${ic('steering-wheel')} <b id="hKmh">0</b> km/h</span><span>${ic('heartbeat')} <b id="hSaved">0</b> a temps</span></div>
      <div id="gpsTurn" class="gps-turn" hidden></div>
      <div class="tescard">${ic(g.avatar === 'm' ? 'man' : 'woman')}<span><b>${esc(AVATARS[g.avatar].n)}</b><small>Uniforme del SEM</small></span></div>
    </div>
    <div class="hud top-r">
      <div class="map-area">
        <canvas id="mini" class="mini" aria-label="Minimapa"></canvas>
        <button id="bMap" aria-haspopup="dialog" aria-label="Avisos i destinació del GPS"><span>Avisos</span></button>
      </div>
      <button class="transfer" id="transfer" hidden></button>
      <ol class="avisos" id="avisos" aria-label="Avisos actius"></ol>
    </div>
    <div class="hud bot-l"><div class="radio"><header>${ic('radio')} Comunicacions · CECOS · CECAT · PMA</header><ol id="radio" aria-live="polite"></ol></div></div>
    <div class="hud bot-r">
      <button class="btn case prompt" id="prompt" hidden></button>
      <div class="hbtns">
        <button class="hb" id="bFoot" title="Baixa / puja a l'ambulància (F)">${ic('door-exit')}<span id="bFootT">Baixa</span></button>
        <button class="hb" id="bSiren" aria-pressed="false" title="Sirena (H)">${ic('speakerphone')}<span>Sirena</span></button>
        <button class="hb" id="bSound" title="So (M)">${ic('volume')}<span>So</span></button>
        <button class="hb" id="bHelp" title="Instruccions">${ic('help')}<span>Ajuda</span></button>
        <button class="hb" id="bFs" title="Pantalla completa">${ic('maximize')}<span>Pantalla</span></button>
        <button class="hb end" id="bEnd" title="Acaba l'operació">${ic('flag')}<span>Acaba</span></button>
      </div>
    </div>
    <div class="touch" aria-hidden="true">
      <div class="tl"><button data-k="left">◀</button><button data-k="right">▶</button></div>
      <div class="tr"><button data-k="brake">■</button><button data-k="down">▼</button><button data-k="up">▲</button></div>
    </div>
  </section>`;
  const game = createGame($('#stage', host), { seed: g.seed, quality, pos: g.car, reduced, avatar: g.avatar, onFoot: g.mode === 'foot' ? g.foot : null, assets, models });
  let G = buildGraph(g.cuts);
  g.shocks.forEach(k => { const a = AFTERSHOCKS[k]; game.addRubble(a.x, a.z, a.cut[0][1] === a.cut[1][1]); });
  const mini = minimap($('#mini', host));
  const radioEl = $('#radio', host);
  const notes = notifier($('.play', host));
  let routePts = null, routeT = 0, saveT = 0, promptFor = null, inRed = false, ended = false, busy = false;
  sfx.startAmbience(); sfx.setMusic('drive');

  /* ---------- Comunicacions ---------- */
  const who = k => SENDERS[k]?.n || k;
  // spoken: frase pregravada (sense noms) que es llegeix; text: el que es mostra (subtítol i registre).
  const log = (from, text, { speak = true, spoken } = {}) => {
    g.log.push({ t: Math.round(g.t), who: from, text });
    radioLine(radioEl, clockOf(g.t).slice(0, 7), who(from), text);
    if (speak) sfx.speak(spoken || text, senderVoice(from, g.avatar));
  };
  const radio = (from, text, opt = {}) => { log(from, text, opt); sfx.radioBeep(); if (from === 'CECAT' || from === 'PMA') notes.note(from, text, { clock: clockOf(g.t).slice(0, 7) }); };
  g.log.slice(-14).forEach(e => radioLine(radioEl, clockOf(e.t).slice(0, 7), who(e.who), e.text));
  if (!g.log.length) RADIO.start.forEach(([w, t], k) => setTimeout(() => !ended && radio(w, t, { speak: k === 0 }), 600 + k * 2600));

  /** Trucada del CECOS amb un avís: l'avís només s'assigna (apareix al mapa) quan es respon. */
  function callIncident(id) {
    const inc = incOf(id), calledAt = Math.round(g.t);
    if (!g.called.includes(id)) g.called.push(id);
    notes.call('CECOS', `${UNIT}, ${inc.call} ${inc.victims.length > 1 ? 'Us l\'assigno.' : 'Us l\'assigno.'}`, {
      teaser: `Avís ${incNum(id)} · ${inc.where}`, clock: clockOf(g.t).slice(0, 7),
      onAnswer: () => {
        if (g.announced.includes(id)) return;
        g.announced.push(id); g.callLog.push({ id, calledAt, answeredAt: Math.round(g.t) });
        game.showIncident(id, true); log('CECOS', `${UNIT}, ${inc.call}`);
        log('Tu', FIXED.heard(incNum(id)));
        renderAvisos(); save();
      }
    });
  }
  // Trucades pendents d'una partida desada.
  g.called.filter(id => !g.announced.includes(id)).forEach(callIncident);
  // Avisos de rèpliques que no van arribar a trucar (p. ex. si es va recarregar la pàgina just després de la rèplica).
  AFTERSHOCKS.forEach((a, k) => { if (g.shocks?.includes(k) && a.spawn && !g.called.includes(a.spawn)) setTimeout(() => !ended && callIncident(a.spawn), 3000 * K); });

  /* ---------- Avisos ---------- */
  const pending = id => g.victims.filter(v => v.inc === id && v.status === 'scene');
  g.victims.forEach(v => { if (v.status === 'hospital') v.status = 'onboard'; }); // box interromput: tornen a bord
  const isAnn = id => g.announced.includes(id);
  g.announced.forEach(id => { game.showIncident(id, true); refreshIncident(id); });
  function refreshIncident(id) {
    g.victims.filter(v => v.inc === id).forEach(v => { if (v.status !== 'scene') game.hideFigure(id, +v.id.split('-')[1]); });
    if (!pending(id).length) game.setIncidentDone(id);
  }
  const onboard = () => g.victims.filter(v => v.status === 'onboard');
  const transfer = $('#transfer', host);
  const gps = $('#gpsTurn', host);
  const turns = { left: '↰ Esquerra', right: '↱ Dreta', ahead: '↑ Recte', back: '↶ Canvia de sentit' };
  transfer.onclick = () => {
    if (busy) return;
    if (game.mode === 'foot') return toggleFoot();
    if (canUnload(game.car, game.mode, onboard())) return hospital();
    chooseDestination('H');
  };
  function chooseDestination(id) {
    if (busy || (id !== 'H' && (transferReason(onboard()) || !pending(id).length))) return;
    g.target = id; renderAvisos(); save();
  }
  $('#bMap', host).onclick = () => {
    if (busy || game.paused) return;
    game.pause(true);
    const reminder = transferReason(onboard()) ? '<p>Cal lliurar les víctimes al PMA abans de recollir-ne més.</p>' : '';
    const d = dialog('Destinació del GPS', reminder + '<ol class="avisos">' + $('#avisos', host).innerHTML + '</ol>', {
      cls: 'destinations', onClose: () => game.pause(false)
    });
    $$('.av', d.el).forEach(b => b.onclick = () => { chooseDestination(b.dataset.id); d.close(); });
  };
  function renderAvisos() {
    routeT = 0;
    const forced = transferReason(onboard());
    if (forced) g.target = 'H';
    else if (g.target && g.target !== 'H' && !pending(g.target).length) g.target = null;
    transfer.hidden = !onboard().length;
    const list = INCIDENTS.filter(i => isAnn(i.id));
    const re = g.victims.filter(v => v.needsRetriage && !v.retriage).length;
    $('#avisos', host).innerHTML = list.map(i => {
      const p = pending(i.id).length, sel = g.target === i.id;
      return `<li><button class="av${p ? '' : ' done'}${sel ? ' sel' : ''}" data-id="${i.id}" ${p && !forced ? '' : 'disabled'}><b>${incNum(i.id)}</b><span>${esc(i.where)}<small>${p ? `${p} pendent${p > 1 ? 's' : ''}` : 'atès'}</small></span></button></li>`;
    }).join('') + `<li><button class="av hosp${g.target === 'H' ? ' sel' : ''}" data-id="H"><b>${ic('building-hospital')}</b><span>PMA · Àrea Sanitària<small>Glòries${re ? ` · ${re} retriatge` : ''}</small></span></button></li>`;
    $$('#avisos .av', host).forEach(b => b.onclick = () => chooseDestination(b.dataset.id));
  }
  renderAvisos();

  const retriageList = () => g.victims.filter(v => v.needsRetriage && !v.retriage);
  function autoTarget(ob, forced) {
    if (forced || (ob && !INCIDENTS.some(i => isAnn(i.id) && pending(i.id).length))) return 'H';
    if (g.target) return g.target;
    let best = null, bd = Infinity; const p = game.pos;
    INCIDENTS.forEach(i => { if (isAnn(i.id) && pending(i.id).length) { const d = Math.hypot(i.x - p.x, i.z - p.z); if (d < bd) { bd = d; best = i.id; } } });
    return best || (ob || retriageList().length ? 'H' : null);
  }

  /* ---------- Regles (cada fotograma) ---------- */
  const mark = k => { (g.marks ||= []).push({ k, x: Math.round(game.pos.x), z: Math.round(game.pos.z), t: Math.round(g.t) }); };
  game.car.onCrash = () => { g.safety.crashes++; mark('crash'); sfx.crash(); game.shake(.4); };
  game.onTick((dt) => {
    g.t += dt;
    const car = game.car, foot = game.mode === 'foot', me = game.pos;
    g.car = { x: car.x, z: car.z, heading: car.h }; g.mode = game.mode;
    if (foot) g.foot = { x: game.walker.x, z: game.walker.z, h: game.walker.h };
    // Recorregut per al balanç (F4): un punt cada 2 s, [x, z, 0 = ambulància | 1 = a peu].
    if (g.t - (g.trailT ?? -9) >= 2) { g.trailT = g.t; const tr = (g.trail ||= []); if (tr.length < 4000) tr.push([Math.round(me.x), Math.round(me.z), foot ? 1 : 0]); }
    // Trucades del CECOS
    INCIDENTS.forEach(i => { if (i.at != null && !g.called.includes(i.id) && g.t >= i.at * K) callIncident(i.id); });
    // Rèpliques (CECAT): sacsejada, runa que talla un carrer, GPS que recalcula i, de vegades, un avís nou.
    AFTERSHOCKS.forEach((a, k) => {
      if (g.shocks.includes(k) || g.t < a.at * K) return;
      g.shocks.push(k); g.cuts.push(a.cut); G = buildGraph(g.cuts); routeT = 0;
      game.addRubble(a.x, a.z, a.cut[0][1] === a.cut[1][1]); game.shake(2.2); sfx.rumble();
      radio('CECAT', FIXED.shock(a.mag, a.street));
      if (a.spawn) setTimeout(() => !ended && callIncident(a.spawn), 5000 * K);
    });
    // Temps límit de les víctimes vermelles
    g.victims.forEach(v => {
      if (!v.deadline || v.deliveredAt != null || v.status === 'cobreix' || v.status === 'trobada') return;
      const dl = v.deadline * K;
      if (!v.warned && g.t > dl - 120 * K) { v.warned = true; radio('CECOS', `${UNIT}: una víctima de ${incOf(v.inc).where} (avís ${incNum(v.inc)}) empitjora. Si no arriba aviat al PMA, no se'n sortirà.`, { spoken: FIXED.worse(incNum(v.inc)) }); }
      if (!v.lost && g.t > dl) { v.lost = true; v.lostAt = Math.round(g.t); v.vit = deteriorate(v); const ob = v.status === 'onboard'; if (ob) renderAvisos(); radio('CECOS', `${ob ? 'La víctima que porteu a bord' : `Una víctima de ${incOf(v.inc).where} (avís ${incNum(v.inc)})`} ha entrat en parada.`, { spoken: ob ? FIXED.arrestOnboard : FIXED.arrest(incNum(v.inc)) }); }
    });
    // Empitjorament al PMA (retriatge dels grocs)
    g.victims.forEach(v => {
      if (!v.worsenAt || v.needsRetriage || g.t < v.worsenAt) return;
      v.needsRetriage = true; v.vit = worsen(v);
      radio('PMA', `${v.who} (${COLORS[v.triage.color].n.toLowerCase()}) ha canviat: està més confús i no respon bé. Cal retriatge al PMA.`, { spoken: FIXED.retriage }); renderAvisos();
    });
    // Zona vermella (amb l'ambulància o a peu)
    const nowRed = me.x > RED_ZONE.x0 && me.x < RED_ZONE.x1 && me.z > RED_ZONE.z0 - 2 && me.z < RED_ZONE.z1 + 2;
    if (nowRed && !inRed) { g.safety.redZone++; mark('red'); radio(...RADIO.redZone); sfx.bad(); }
    inRed = nowRed;
    // Proximitat i indicacions
    let p = null;
    const nearInc = r => INCIDENTS.find(i => isAnn(i.id) && pending(i.id).length && Math.hypot(i.x - me.x, i.z - me.z) < r);
    const passengers = onboard(), forced = transferReason(passengers);
    const dock = atDock(car);
    if (foot) {
      const i = !forced && nearInc(FOOT_R);
      if (i) p = { kind: 'inc', id: i.id };
      else if (!passengers.length && atDock(me) && retriageList().length) p = { kind: 'retri' };
      else if (Math.hypot(car.x - me.x, car.z - me.z) <= DOOR_R) p = { kind: 'board' };
    } else if (canUnload(car, game.mode, passengers)) p = { kind: 'hosp' };
    else if (!forced && Math.abs(car.v) < .14) {
      if (dock && !passengers.length && retriageList().length) p = { kind: 'retri' };
      else if (nearInc(26)) p = { kind: 'exit' };
    }
    setPrompt(busy ? null : p);
    // GPS
    routeT -= dt;
    if (routeT <= 0) {
      routeT = .35; const tg = autoTarget(passengers.length, forced);
      if (passengers.length && tg !== 'H') transfer.textContent = '1/2 · Anar al PMA de les Glòries';
      if (tg === 'H') {
        const path = route(G, me.x, me.z, HOSPITAL.door.x, HOSPITAL.door.z, true);
        routePts = foot && passengers.length ? [[me.x, me.z], [car.x, car.z]] : path.pts;
        if (passengers.length) {
          const reason = forced === 'full' ? 'Ambulància plena' : forced ? 'Trasllat prioritari' : 'Trasllat';
          transfer.textContent = foot ? 'Torna a l’ambulància · F' : dock
            ? (p?.kind === 'hosp' ? 'PMA · Descarrega i fes START' : 'PMA · Atura’t per fer START')
            : reason + ' · PMA Glòries · ' + Math.round(path.d) + ' m';
        }
      }
      else if (tg) { const i = incOf(tg); routePts = route(G, me.x, me.z, i.x, i.z).pts; }
      else routePts = null;
      const guide = !foot && !p && !busy && nextTurn(routePts, car.h);
      gps.hidden = !guide;
      if (guide) {
        const meters = guide.distance ? ' · ' + guide.distance + ' m' : '';
        gps.textContent = turns[guide.turn] + meters;
      }
      g.auto = tg;
    }
    sfx.engineSpeed(foot ? 0 : car.v);
    if (!busy) sfx.setMusic(g.victims.some(v => v.deadline && !v.lost && v.deliveredAt == null && g.t > v.deadline * K - 180 * K && isAnn(v.inc)) ? 'urgent' : 'drive');
    saveT -= dt; if (saveT <= 0) { saveT = 5; save(); }
    // Fi: totes les trucades ateses, rèpliques passades i cap víctima pendent
    const allCalled = INCIDENTS.every(i => isAnn(i.id)) && g.shocks.length === AFTERSHOCKS.length;
    if (!busy && !g.allDone && allCalled && g.victims.every(v => !['scene', 'onboard', 'hospital'].includes(v.status)) && !retriageList().length && !g.victims.some(v => v.worsenAt && !v.needsRetriage)) {
      g.allDone = true; radio(...RADIO.allDone); askEnd(true);
    }
  });
  // HUD per fotograma
  let hudRaf = 0;
  const hud = () => {
    hudRaf = requestAnimationFrame(hud);
    if (busy || game.paused) return;
    const foot = game.mode === 'foot';
    $('#hClock', host).textContent = clockOf(g.t);
    $('#hKmh', host).textContent = foot ? game.walker.kmh : game.car.kmh;
    $('#hLoad', host).textContent = `${onboard().length}/${CAP}`;
    $('#hSaved', host).textContent = g.victims.filter(v => v.deadline && v.deliveredAt != null && !v.lost).length;
    $('#bFootT', host).textContent = foot ? 'Puja' : 'Baixa';
    mini.draw({ car: game.car, foot: foot ? game.walker : null, t: game.t, route: routePts,
      incidents: INCIDENTS.filter(i => isAnn(i.id) && pending(i.id).length).map(i => ({ x: i.x, z: i.z, n: incNum(i.id), sel: g.auto === i.id, urgent: pending(i.id).some(v => v.deadline && !v.lost) })) });
  };
  hud();

  const PROMPTS = {
    inc: id => `${ic('first-aid-kit')} Atén l'avís ${incNum(id)} <kbd>E</kbd>`,
    exit: () => `${ic('door-exit')} Baixa de l'ambulància <kbd>F</kbd>`,
    board: () => `${ic('ambulance')} Puja a l'ambulància <kbd>F</kbd>`,
    hosp: () => `${ic('building-hospital')} Descarrega i fes START <kbd>E</kbd>`,
    retri: () => `${ic('refresh')} Retriatge al PMA <kbd>E</kbd>`
  };
  function setPrompt(p) {
    const key = p ? p.kind + (p.id || '') : null;
    if (key === promptFor) return;
    promptFor = key; routeT = 0;
    const b = $('#prompt', host);
    if (!p) { b.hidden = true; return; }
    b.hidden = false; b.innerHTML = PROMPTS[p.kind](p.id); b.dataset.kind = p.kind;
    b.onclick = () => ({ inc: () => contact(p.id), exit: toggleFoot, board: toggleFoot, hosp: hospital, retri: retriage })[p.kind]();
  }
  function toggleFoot() {
    if (busy) return;
    if (game.mode === 'car') {
      if (canUnload(game.car, game.mode, onboard())) { toast('Prem E o «Descarrega i fes START» per lliurar les víctimes.'); return; }
      if (Math.abs(game.car.v) >= .14) { toast(`${ic('alert-triangle')} Atura l'ambulància abans de baixar.`, 'warn'); return; }
      game.setMode('foot'); sfx.siren(g.siren);
    } else {
      if (Math.hypot(game.car.x - game.walker.x, game.car.z - game.walker.z) > DOOR_R) { toast(`${ic('ambulance')} Torna fins a l'ambulància per pujar-hi.`, 'warn'); return; }
      game.setMode('car');
    }
    g.mode = game.mode; g.foot = { x: game.walker.x, z: game.walker.z, h: game.walker.h };
    setPrompt(null); routeT = 0; save();
  }

  /* ---------- Primer contacte (a peu) ---------- */
  function contact(id) {
    if (busy) return;
    if (transferReason(onboard()) || !pending(id).length) return;
    if (game.mode !== 'foot') { toast(`${ic('door-exit')} Baixa de l'ambulància per valorar les víctimes.`, 'warn'); return; }
    const inc = incOf(id);
    if (!isAnn(id) || Math.hypot(game.pos.x - inc.x, game.pos.z - inc.z) >= FOOT_R) return;
    busy = true; game.lock(true);
    const vs = pending(id);
    const ambNear = () => Math.hypot(game.car.x - inc.x, game.car.z - inc.z) < AMB_R;
    const d = dialog(`${ic('first-aid-kit')} Primer contacte · ${esc(inc.title)}`, `
      <p class="muted">${esc(inc.where)} · ${clockOf(g.t)}. Valora cada víctima amb els primers passos de START i decideix què en fas. Capacitat de l'ambulància: ${CAP} (ara: <b id="cLoad">${onboard().length}</b>).${ambNear() ? '' : ` <b class="warnline">${ic('alert-triangle')} L'ambulància és lluny: per carregar una víctima, acosta-la a menys de ${AMB_R} m.</b>`}</p>
      <div class="vcards">${vs.map(v => `
        <article class="vcard" data-v="${v.id}">
          <header><b>${esc(v.who)}</b><small>${esc(v.injury)}</small></header>
          <p>${esc(v.lost ? 'No es mou. No sembla que respiri.' : v.desc)}</p>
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
      <div class="row end departure"><span id="cReason" role="status"></span><button class="btn ghost" data-close id="leaveScene">Tanca</button></div>`, {
        wide: true, cls: 'contact', onClose: () => {
          refreshIncident(id); renderAvisos(); setPrompt(null); save();
          const fresh = onboard().filter(v => !v.care && !v.triage);
          if (fresh.length) attendOnboard(fresh);
          else { busy = false; game.lock(false); }
        }
      });
    $$('.vcard', d.el).forEach(card => {
      const v = g.victims.find(x => x.id === card.dataset.v);
      v.contact = v.contact || { steps: [] };
      const obs = $('.obs', card), add = (txt, cls = '') => { obs.insertAdjacentHTML('beforeend', `<li class="${cls}">${txt}</li>`); };
      $$('[data-a]', card).forEach(b => b.onclick = () => {
        const a = b.dataset.a; v.contact.steps.push(a); b.disabled = true;
        if (a === 'walk') { add(v.vit.walks ? `${ic('walk')} S'aixeca i camina. «${esc(v.sayWalk)}»` : `${ic('hand-stop')} No pot caminar.${v.sayWalk && !v.lost ? ` «${esc(v.sayWalk)}»` : ''}`, v.vit.walks ? 'ok' : ''); if (v.sayWalk && !v.lost) sfx.speak(v.sayWalk, victimVoice(v)); }
        if (a === 'breath') { if (v.vit.breathes) add(`${ic('lungs')} Respira.`, 'ok'); else { add(`${ic('lungs')} No respira.`, 'ko'); $('[data-a=airway]', card).disabled = false; } }
        if (a === 'airway') add(v.vit.airway ? `${ic('wind')} En obrir la via aèria, comença a respirar.` : `${ic('wind')} Tot i obrir la via aèria, no respira.`, v.vit.airway ? 'ok' : 'ko');
      });
      $$('[data-d]', card).forEach(b => b.onclick = () => {
        const dec = b.dataset.d;
        if (v.status !== 'scene') return;
        if (dec === 'carrega' && transferReason(onboard())) { toast(`${ic('alert-triangle')} Ambulància plena: porta primer aquestes víctimes al PMA i torna.`, 'warn'); sfx.bad(); return; }
        if (dec === 'carrega' && !ambNear()) { toast(`${ic('ambulance')} L'ambulància és massa lluny per portar-hi la llitera. Acosta-la a l'avís.`, 'warn'); sfx.bad(); return; }
        if (dec === 'cobreix' && !v.contact.steps.includes('breath')) { toast(`${ic('alert-triangle')} Abans de cobrir-la, comprova si respira (i obre la via aèria).`, 'warn'); return; }
        v.contact.decision = dec; v.contact.at = Math.round(g.t);
        v.status = dec === 'carrega' ? 'onboard' : dec;
        if (dec === 'carrega') {
          v.loadedAt = Math.round(g.t);
          const reason = transferReason(onboard());
          const message = reason === 'full' ? FIXED.loadedFull : reason ? FIXED.loadedUrgent : FIXED.loadedOne;
          log('Companya', v.who + ' · ' + message, { spoken: message });
          if (reason) {
            g.target = 'H';
            $$('[data-d=carrega]', d.el).forEach(button => button.disabled = true);
            $('#cReason', d.el).textContent = reason === 'full' ? 'Ambulància plena' : 'Trasllat prioritari';
            const leave = $('#leaveScene', d.el);
            leave.textContent = 'Cap al PMA · Continua a bord';
            leave.classList.replace('ghost', 'case');
          } else $('#leaveScene', d.el).textContent = 'Continua a bord';
        }
        if (dec === 'trobada') log('Companya', `${v.who}: camina; l'enviem al punt de trobada. Protecció Civil se n'encarrega.`, { spoken: FIXED.toMeeting });
        if (dec === 'cobreix') log('Tu', `CECOS, a ${inc.where} hi ha una persona morta. L'hem coberta sense moure-la.`, { spoken: FIXED.covered });
        card.classList.add('decided'); card.querySelector('.dec').innerHTML = `<p class="done">${ic('check')} ${esc(CONTACT_NAMES[dec])}</p>`;
        $('#cLoad', d.el).textContent = onboard().length;
        save();
        if (!pending(id).length) setTimeout(() => d.close(), 900);
      });
    });
  }

  /* ---------- PMA: descàrrega i triatge ---------- */
  const scheduleWorsen = v => { if (v.worsens && v.triage?.color !== 'red' && !v.lost && !v.worsenAt) v.worsenAt = g.t + RETRIAGE_AFTER * K; };
  function hospital() {
    const list = onboard();
    if (busy || !canUnload(game.car, game.mode, list)) return;
    setPrompt(null); g.target = null; routeT = 0;

    busy = true; game.lock(true);
    list.forEach(v => { v.status = 'hospital'; v.deliveredAt ??= Math.round(g.t / K); v.arrivedAt ??= Math.round(g.t); });
    radio(...RADIO.hospital);
    transfer.hidden = true;
    sfx.siren(false); game.setSiren(false); g.siren = false; $('#bSiren', host).setAttribute('aria-pressed', 'false');
    const deliver = () => {
      list.forEach(v => { v.status = 'done'; scheduleWorsen(v); log('PMA', `Rebut: ${v.who} · ${COLORS[v.triage.color].n.toUpperCase()} → ${ZONES[COLORS[v.triage.color].zone]}.`, { speak: false }); });
      save();
      const d = dialog(`${ic('building-hospital')} Lliurament al PMA de les Glòries`, `
        <ul class="deliv">${list.map(v => `<li><span class="tchip ${v.triage.color}"><i>${COLORS[v.triage.color].shape}</i>${COLORS[v.triage.color].n}</span> <b>${esc(v.who)}</b> → ${esc(ZONES[COLORS[v.triage.color].zone])}</li>`).join('')}</ul>
        <p class="muted">L'equip del PMA les rep amb el color que els has posat. Si algú empitjora, et demanaran un retriatge.</p>
        <div class="row end"><button class="btn case" data-close>${ic('ambulance')} Torna al carrer</button></div>`, { onClose: () => { busy = false; game.lock(false); sfx.setMusic('drive'); renderAvisos(); save(); } });
    };
    save();
    const waiting = list.filter(v => !v.triage);
    if (!waiting.length) return deliver();
    sfx.setMusic('box');
    openAttend(document.body, waiting, {
      g, clock: () => clockOf(g.t), models, stage: 'hospital',
      onDone: () => save(), onClose: deliver
    });
  }
  function attendOnboard(vs) {
    busy = true; game.lock(true); sfx.setMusic('box');
    openAttend(document.body, vs, {
      g, clock: () => clockOf(g.t), models, stage: 'onboard',
      onDone: () => save(),
      onClose: () => {
        // La llitera i el TES ja són dins del vehicle.
        game.setMode('car'); g.mode = 'car';
        busy = false; game.lock(false); sfx.setMusic('drive'); renderAvisos(); save();
      }
    });
  }
  function retriage() {
    if (busy || !atDock(game.pos) || onboard().length || Math.abs(game.car.v) >= .14) return;
    g.target = null; routeT = 0;
    const list = retriageList(); if (!list.length) return;
    busy = true; game.lock(true);
    sfx.setMusic('box');
    openAttend(document.body, list, {
      g, clock: () => clockOf(g.t), avatar: g.avatar, models, retriage: true,
      onDone: (v) => { log('PMA', `Retriatge: ${v.who} → ${COLORS[v.retriage.color].n.toUpperCase()}.`, { speak: false }); save(); },
      onClose: () => { busy = false; game.lock(false); sfx.setMusic('drive'); renderAvisos(); save(); }
    });
  }

  /* ---------- Botons i tecles ---------- */
  const toggleSiren = () => { if (busy) return; g.siren = !g.siren; game.setSiren(g.siren); sfx.siren(g.siren); $('#bSiren', host).setAttribute('aria-pressed', String(g.siren)); };
  $('#bSiren', host).onclick = toggleSiren;
  $('#bFoot', host).onclick = toggleFoot;
  const sound = () => { sfx.setMuted(!sfx.isMuted()); $('#bSound', host).innerHTML = `${ic(sfx.isMuted() ? 'volume-off' : 'volume')}<span>So</span>`; if (sfx.isMuted()) sfx.stopEngine(); else if (g.siren) sfx.siren(true); };
  $('#bSound', host).onclick = sound;
  $('#bHelp', host).onclick = () => { game.pause(true); onHelp(() => game.pause(false)); };
  $('#bFs', host).onclick = () => { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); } catch { /* */ } };
  $('#bEnd', host).onclick = () => askEnd(false);
  function askEnd(auto) {
    if (busy && !auto) return;
    const left = g.victims.filter(v => ['scene', 'onboard'].includes(v.status)).length; // inclou les dels avisos que encara no han entrat
    game.pause(true);
    const d = dialog(auto ? `${ic('circle-check')} Operació completada` : 'Vols acabar l\'operació?', `
      <p>${auto ? 'Has atès tots els avisos assignats pel CECOS.' : left ? `Encara queden <b>${left}</b> víctimes per atendre o traslladar (o avisos per arribar): compten com a no ateses.` : 'Totes les víctimes estan ateses.'}</p>
      <p class="muted">Veuràs la valoració (nota, matriu de triatge i explicació de cada error) i podràs descarregar l'informe PDF.</p>
      <div class="row end">${auto ? '' : '<button class="btn ghost" data-close>Continua jugant</button>'}<button class="btn case" id="goEnd">${ic('chart-bar')} Fes el balanç</button></div>`, { closable: !auto, onClose: (w) => { if (w !== 'end') game.pause(false); } });
    $('#goEnd', d.el).onclick = () => { d.close('end'); finish(); };
  }
  function finish() { ended = true; save(); dispose(); onEnd(); }
  const onKey = e => {
    if (game.paused || busy || e.repeat || e.target.closest?.('input, textarea, select') || document.querySelector('.modal, .box')) return;
    if (e.code === 'KeyR' && notes.pending) { e.preventDefault(); notes.answerNext(); return; }
    if (e.code === 'KeyE' && promptFor && ['inc', 'hosp', 'retri'].includes($('#prompt', host).dataset.kind)) { e.preventDefault(); $('#prompt', host).click(); }
    if (e.code === 'KeyF') { e.preventDefault(); toggleFoot(); }
    if (e.code === 'KeyH') toggleSiren();
    if (e.code === 'KeyV') { const v = game.toggleView(); toast(`${ic(v === 'cab' ? 'steering-wheel' : 'ambulance')} ${v === 'cab' ? 'Vista de cabina (1a persona)' : 'Vista darrere l\'ambulància (3a persona)'} · tecla V`); }
    if (e.code === 'KeyM') sound();
  };
  addEventListener('keydown', onKey);
  // Controls tàctils
  $$('.touch [data-k]', host).forEach(b => {
    const k = b.dataset.k, on = e => { e.preventDefault(); game.setTouch(k, 1); }, off = () => game.setTouch(k, 0);
    b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off);
  });
  if (g.siren) { game.setSiren(true); sfx.siren(true); $('#bSiren', host).setAttribute('aria-pressed', 'true'); }

  function dispose() { cancelAnimationFrame(hudRaf); removeEventListener('keydown', onKey); mini.dispose(); notes.dispose(); game.dispose(); sfx.stopEngine(); sfx.stopVoices(); sfx.stopAmbience(); }
  const unfinished = onboard().filter(v => !v.care && !v.triage && v.deliveredAt == null);
  if (onboard().some(v => v.deliveredAt != null)) hospital();
  else if (unfinished.length) attendOnboard(unfinished);
  const api = { game, g, dispose, contact, hospital, retriage, finish, radio, notes, toggleFoot, callIncident };
  if (FAST) window.__rbcn = api;
  return api;
}
