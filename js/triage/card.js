// Maniobres a bord i fitxa START a la recepció del PMA.
import { COLORS, COLOR_KEYS, ZONES, TAGS, UNIT } from '../../data/scenario.js';
import { MANEUVERS } from './start.js';
import { patientSVG } from './box.js';
import { createInterior } from '../world/interior.js';
import { $, $$, esc, ic, toast } from '../ui.js';
import * as sfx from '../audio/sfx.js';
import { victimVoice } from '../../data/voices.js';

const FEED = {
  airway: (v, vit) => !vit.breathes ? (vit.airway ? 'Obres la via aèria (front-mentó)… i comença a respirar.' : 'Obres la via aèria (front-mentó)… i continua sense respirar.') : 'Obres la via aèria: ja respirava.',
  bleed: v => v.bleed ? 'Comprimeixes la ferida amb gasses i un embenat compressiu: sagna molt menys.' : 'Poses gasses, però no hi ha cap hemorràgia que calgui comprimir.',
  pls: () => 'La col·loques en posició lateral de seguretat.',
  rcp: () => 'Comences compressions toràciques i col·loques els elèctrodes del DEA…'
};
const MAN_IC = { airway: 'wind', bleed: 'droplet', pls: 'rotate-clockwise', rcp: 'heartbeat' };

/** Atén una llista de víctimes, una darrere l'altra. `retriage`: al PMA, amb les constants actuals. */
export function openAttend(root, list, { g, clock, onDone, onClose, retriage = false, stage = 'combined', models = null }) {
  const onboard = stage === 'onboard', hospital = stage === 'hospital';
  let idx = 0;
  const el = document.createElement('div');
  el.className = 'box attend'; el.dataset.stage = stage; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', retriage ? 'Retriatge al PMA' : !onboard ? 'Triatge START al PMA' : 'Atenció a bord de l\'ambulància');
  el.innerHTML = `<div class="at-view"><canvas id="atCv" aria-hidden="true"></canvas><div class="at-svg" hidden></div><p class="at-fx" id="atFx" aria-live="polite"></p></div><div class="at-side" id="atSide"></div>`;
  root.appendChild(el); document.body.classList.add('has-box');
  // Modal de debò: el que hi ha darrere no rep el focus.
  const behind = [...document.body.children].filter(n => n !== el && !n.inert && n.tagName !== 'SCRIPT'); behind.forEach(n => { n.inert = true; });
  const inter = createInterior($('#atCv', el), { models, hospital: !onboard });
  let timer = 0;
  next();

  function close() { clearInterval(timer); inter?.dispose(); behind.forEach(n => { n.inert = false; }); el.remove(); document.body.classList.remove('has-box'); onClose(); }
  function next() {
    clearInterval(timer);
    if (idx >= list.length) return close();
    const v = list[idx], vit = v.vit, st = { man: [], t0: performance.now(), color: null, tag: null, hint: false, airway: false };
    const v0 = v.vit0 || vit, arrest = !vit.breathes && !vit.airway && v0.breathes, changed = vit.obeys !== v0.obeys || arrest;
    // Descripció i resposta coherents amb les constants actuals (empitjorament o parada).
    const desc = v.lost || arrest ? 'No es mou, no respon i no sembla que respiri.' : changed ? 'Ha empitjorat: està confús i no respon bé al que li dius.' : v.desc;
    const obeyLine = !v.lost && !changed && v.sayObey ? v.sayObey : vit.obeys ? '(et prem la mà)' : '(no et prem la mà)';
    // Si al carrer ja li vas obrir la via aèria i va començar a respirar, a bord la mantens oberta.
    if (!retriage && !vit.breathes && vit.airway && v.contact?.steps?.includes('airway')) { st.man.push('airway'); st.airway = true; }
    if (hospital && v.care) {
      st.man = [...v.care.man];
      st.airway = st.man.includes('airway');
    }
    const rendered = inter?.setVictim(v, vit);
    $('#atCv', el).hidden = !rendered;
    $('.at-svg', el).hidden = !!rendered;
    if (hospital) st.man.forEach(k => inter?.act(k));
    if (st.airway && !vit.breathes && vit.airway) inter?.setVitals({ ...vit, breathes: true });
    if (!rendered) $('.at-svg', el).innerHTML = patientSVG(v);
    $('#atFx', el).textContent = '';
    const head = `<header class="at-head"><div><small>${retriage ? 'PMA de les Glòries · retriatge' : onboard ? `${esc(UNIT)} · atenció a bord` : 'PMA Glòries · Triatge START'}</small><h2>${esc(v.who)}</h2><span class="at-n">Víctima ${idx + 1} de ${list.length}</span></div>
      <div class="at-clock"><span>${clock()}</span><b id="atT">00:00</b><small>${onboard ? 'Atenció immediata' : 'ideal ≤ 30 s · màx. 60 s'}</small></div></header>`;
    const tick = () => { const s = Math.round((performance.now() - st.t0) / 1000), b = $('#atT', el); if (b) { b.previousElementSibling.textContent = clock(); b.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; b.classList.toggle('late', s > 60); } };
    timer = setInterval(tick, 500);
    $('#atSide', el).scrollTop = 0;
    if (hospital) phase2(); else phase1();

    // 1 · Atenció immediata
    function phase1() {
      $('#atSide', el).innerHTML = `${head}
        <section class="at-sec"><p class="kicker">${ic('eye')} Què veus</p><p class="at-desc"><b>${esc(v.injury)}.</b> ${esc(desc)}</p>${retriage ? '<p class="warnline">Ha canviat des del primer triatge: torna-la a valorar.</p>' : ''}</section>
        <section class="at-sec"><p class="kicker">${ic('first-aid-kit')} 1 · Atenció immediata <small>(només si cal)</small></p>
          <div class="at-man">${Object.keys(MANEUVERS).map(k => `<button class="mbtn" data-m="${k}" aria-pressed="false">${ic(MAN_IC[k])}<span>${esc(MANEUVERS[k])}</span></button>`).join('')}</div>
          <ul class="at-log" id="atLog"></ul></section>
        <div class="at-go"><button class="btn case big" id="atSend">${ic(onboard ? 'ambulance' : 'clipboard-list')} ${onboard ? (idx + 1 < list.length ? 'Següent víctima a bord' : 'Torna al volant') : 'Obre la fitxa START'}</button>
          <p class="muted small">${onboard ? 'El triatge START es fa a l’hospital de campanya. Segueix el GPS fins a l’anell verd i atura’t per descarregar.' : 'Valora les constants i tria el color START.'}</p></div>`;
      $$('.mbtn', el).forEach(b => b.onclick = () => {
        const k = b.dataset.m; if (st.man.includes(k)) return;
        st.man.push(k); b.setAttribute('aria-pressed', 'true'); b.disabled = true;
        if (k === 'airway') st.airway = true;
        const msg = FEED[k](v, vit);
        $('#atLog', el).insertAdjacentHTML('beforeend', `<li>${ic(MAN_IC[k])} ${esc(msg)}</li>`); $('#atFx', el).textContent = msg;
        inter?.act(k); if (k === 'airway' && !vit.breathes && vit.airway) inter?.setVitals({ ...vit, breathes: true });
        ($('.mbtn:not(:disabled)', el) || $('#atSend', el))?.focus();
        sfx.click?.();
      });
      st.man.forEach(k => { const b = $(`.mbtn[data-m="${k}"]`, el); if (b) { b.setAttribute('aria-pressed', 'true'); b.disabled = true; } $('#atLog', el).insertAdjacentHTML('beforeend', `<li>${ic(MAN_IC[k])} ${esc(FEED[k](v, vit))}</li>`); });
      $('#atSend', el).onclick = onboard ? () => {
        v.care = { man: [...st.man], vitAt: { ...vit }, at: Math.round(g.t) };
        onDone(v); idx++; next();
      } : phase2;
      setTimeout(() => $('.mbtn:not(:disabled)', el)?.focus({ preventScroll: true }), 60);
    }

    // 2 · Fitxa de l'estat i color
    function phase2() {
      $('#atSide', el).scrollTop = 0;
      $('#atFx', el).textContent = '';
      const breath = vit.breathes ? 'Sí' : (st.airway ? (vit.airway ? 'Només amb la via aèria oberta' : 'No, ni amb la via aèria oberta') : 'No (no has obert la via aèria)');
      const rr = vit.breathes || (st.airway && vit.airway) ? `${vit.rr} respiracions per minut` : '0';
      const rows = [
        ['walk', 'Pot caminar?', vit.walks ? 'Sí' : 'No'],
        ['lungs', 'Respira?', breath],
        ['wind', 'Freqüència respiratòria (FR)', rr],
        ['heartbeat', 'Pols al canell (radial)', vit.radial ? 'Present' : 'Absent'],
        ['hand-finger', 'Ompliment capil·lar', vit.crt ? `${String(vit.crt).replace('.', ',')} s` : '—'],
        ['hand-click', 'Fa cas a ordres senzilles?', `${vit.obeys ? 'Sí' : 'No'} · ${obeyLine}`]
      ];
      $('#atSide', el).innerHTML = `${head}
        <section class="at-sec"><p class="kicker">${ic('clipboard-list')} Estat de la víctima</p>
          <dl class="at-vit">${rows.map(([i, k, val]) => `<div><dt>${ic(i)} ${k}</dt><dd>${esc(val)}</dd></div>`).join('')}
          <div class="dim"><dt>${ic('heart-rate-monitor')} Monitor (SpO₂ / FC)</dt><dd>${vit.hr ? `${vit.spo2} % · ${vit.hr} bpm` : 'Sense lectura'} <small>no és un criteri START</small></dd></div></dl>
          ${st.man.length ? `<p class="muted small">Maniobres fetes: ${st.man.map(k => esc(MANEUVERS[k])).join(', ')}.</p>` : ''}</section>
        <section class="at-sec"><p class="kicker" id="atColorL">${ic('tag')} Color START</p>
          <div class="opts" id="atColor" role="group" aria-labelledby="atColorL">${COLOR_KEYS.map(k => `<button class="tc ${k}" data-c="${k}" aria-pressed="false"><i>${COLORS[k].shape}</i><b>${COLORS[k].n}</b></button>`).join('')}</div>
          <p class="muted small" id="atZone">&nbsp;</p>
          <p class="kicker" id="atTagL">Polsera de triatge</p>
          <div class="opts" id="atTag" role="group" aria-labelledby="atTagL">${Object.entries(TAGS).map(([k, n]) => `<button class="zo" data-t="${k}" aria-pressed="false">${esc(n)}</button>`).join('')}</div>
          <details class="at-hint" id="atHint"><summary>${ic('bulb')} Vull una pista: esquema START <small>(compta menys)</small></summary>
            <ol><li>Camina? → <b>VERD</b></li><li>No respira? Obre la via aèria: si respira → <b>VERMELL</b>; si no → <b>NEGRE</b></li><li>FR de més de 30 → <b>VERMELL</b></li><li>Sense pols radial o ompliment capil·lar de més de 2 s → <b>VERMELL</b></li><li>No fa cas a ordres senzilles → <b>VERMELL</b></li><li>Si no → <b>GROC</b></li></ol></details></section>
        <div class="at-go"><button class="btn ghost" id="atBack" ${hospital ? 'hidden' : ''}>${ic('arrow-back-up')} Torna a l'atenció</button><button class="btn case big" id="atOk" disabled>${ic('check')} Confirma el color</button></div>`;
      if (!v.lost && !changed && v.sayObey && /[a-zà-ú]/i.test(v.sayObey.replace(/\(.*?\)/g, ''))) sfx.speak(v.sayObey, victimVoice(v), { radio: false });
      const upd = () => { $('#atOk', el).disabled = !(st.color && st.tag); $('#atZone', el).textContent = st.color ? `Anirà a: ${ZONES[COLORS[st.color].zone]}.` : ' '; };
      const pick = (sel, key, attr) => $$(sel, el).forEach(b => b.onclick = () => { st[key] = b.dataset[attr]; $$(sel, el).forEach(x => x.setAttribute('aria-pressed', String(x === b))); upd(); });
      pick('#atColor .tc', 'color', 'c'); pick('#atTag .zo', 'tag', 't');
      $('#atHint', el).addEventListener('toggle', e => { if (e.target.open) st.hint = true; });
      if (!hospital) $('#atBack', el).onclick = () => {
        st.color = st.tag = null;
        phase1();
      };
      $('#atOk', el).onclick = () => {
        const secs = Math.round((performance.now() - st.t0) / 1000);
        v[retriage ? 'retriage' : 'triage'] = { color: st.color, zone: COLORS[st.color].zone, tag: st.tag, man: st.man.slice(), airway: st.airway, hint: st.hint, steps: [], secs, vitAt: { ...vit }, at: Math.round(g.t) };
        sfx.ok();
        // El lliurament del PMA ja resumeix els colors. Un avís aquí taparia la fitxa següent o el botó de retorn.
        if (!hospital) toast(`${ic('check')} ${esc(v.who)}: ${COLORS[st.color].n.toUpperCase()} → ${esc(ZONES[COLORS[st.color].zone])}`);
        onDone(v); idx++; next();
      };
      setTimeout(() => $('#atColor .tc', el)?.focus({ preventScroll: true }), 60);
    }
  }
}
