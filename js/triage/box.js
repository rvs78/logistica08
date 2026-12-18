// Box de triatge en primera persona (REQ-08): les constants només apareixen quan l'alumne fa l'acció.
import { COLORS, COLOR_KEYS, ZONES, TAGS } from '../../data/scenario.js';
import { STEP_NAMES } from './start.js';
import { $, $$, esc, ic, toast } from '../ui.js';
import * as sfx from '../audio/sfx.js';
import { FIXED, victimVoice } from '../../data/voices.js';

const SKIN = ['#e9c29f', '#d7a47c', '#b57d55', '#8a5a3b', '#f1d1b5'];
const CLOTH = ['#41608f', '#7a4a8c', '#3f6e4b', '#8b3a3a', '#5a5a5a', '#9a7b3c'];

export function patientSVG(v) {
  const skin = SKIN[v.name.length % SKIN.length], cloth = CLOTH[(v.age + v.name.length) % CLOTH.length];
  return `<svg class="pt" viewBox="0 0 400 560" role="img" aria-label="${esc(v.who)} estirat a la llitera, vist des de dalt">
    <defs><linearGradient id="sh" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".18"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></linearGradient></defs>
    <rect x="70" y="20" width="260" height="520" rx="26" fill="#3a4a5e"/><rect x="82" y="32" width="236" height="496" rx="20" fill="#e8eef2"/>
    <rect x="96" y="44" width="208" height="70" rx="30" fill="#ffffff" opacity=".7"/>
    <g class="legs"><rect x="148" y="350" width="44" height="170" rx="20" fill="#2f3b4f"/><rect x="208" y="350" width="44" height="170" rx="20" fill="#2f3b4f"/></g>
    <g class="arms"><rect x="104" y="170" width="34" height="170" rx="16" fill="${cloth}"/><rect x="262" y="170" width="34" height="170" rx="16" fill="${cloth}"/>
      <circle class="hand hl" cx="121" cy="345" r="17" fill="${skin}"/><circle class="hand hr" cx="279" cy="345" r="17" fill="${skin}"/></g>
    <g class="chest"><rect x="136" y="160" width="128" height="200" rx="38" fill="${cloth}"/><rect x="136" y="160" width="128" height="200" rx="38" fill="url(#sh)"/></g>
    <rect x="183" y="134" width="34" height="32" rx="10" fill="${skin}"/>
    ${v.sex === 'f' ? '<path d="M150 100 q-4 -70 50 -70 q54 0 50 70 q2 40 -14 56 l-8 -40 h-56 l-8 40 q-16 -16 -14 -56z" fill="#3b2a20" opacity=".9"/>' : ''}
    <ellipse cx="200" cy="104" rx="44" ry="52" fill="${skin}"/><path d="M158 92 q42 -64 84 0 q-6 -30 -42 -36 q-36 6 -42 36z" fill="#3b2a20" opacity=".85"/>
    <g class="eyes"><path d="M180 108 q8 5 14 0" stroke="#3b2a20" stroke-width="3" fill="none"/><path d="M206 108 q8 5 14 0" stroke="#3b2a20" stroke-width="3" fill="none"/></g>
    ${/cama|cuixa/i.test(v.injury) ? '<rect x="146" y="400" width="48" height="40" rx="8" fill="#f5f5f0" stroke="#c9c9c0"/>' : ''}
    ${/cap|cranial/i.test(v.injury) ? '<path d="M160 70 q40 -26 80 0" stroke="#f5f5f0" stroke-width="12" fill="none"/>' : ''}
    ${/braç/i.test(v.injury) ? '<rect x="100" y="250" width="42" height="34" rx="8" fill="#f5f5f0"/>' : ''}
    ${/abdomen/i.test(v.injury) ? '<rect x="160" y="300" width="80" height="34" rx="10" fill="#f5f5f0" stroke="#c9c9c0"/>' : ''}
  </svg>`;
}

/** Obre el box per a una llista de víctimes (una darrere l'altra). */
export function openBox(root, list, { g, fast, clock, onDone, onClose, retriage = false, avatar = 'f' }) {
  const K = fast ? .1 : 1;
  let idx = 0;
  const box = document.createElement('div');
  box.className = 'box'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Box de triatge');
  root.appendChild(box); document.body.classList.add('has-box');
  next();

  function next() {
    if (idx >= list.length) { box.remove(); document.body.classList.remove('has-box'); onClose(); return; }
    const v = list[idx];
    const st = { steps: [], rrEst: null, color: null, zone: null, tag: null, t0: performance.now(), running: false, breathing: v.vit.breathes };
    // El pas «camina» ja fet al primer contacte (o al triatge anterior) compta: triatge continu.
    if (retriage || v.contact?.steps?.includes('walk')) st.steps.push('walk');
    const vit = v.vit;
    box.innerHTML = `
      <header class="bhead">
        <div class="bwho"><span class="tesb ${avatar}" title="${avatar === 'm' ? 'TES noi' : 'TES noia'} · uniforme del SEM">${ic(avatar === 'm' ? 'man' : 'woman')}</span><div><small>Hospital de campanya de les Glòries · PMA · ${retriage ? '<b class="rtag">Retriatge</b>' : 'Box de triatge'}</small><h2>${esc(v.who)} <span class="muted">· víctima ${idx + 1} de ${list.length}</span></h2></div></div>
        <div class="bclock"><span id="bOp">${clock()}</span><b id="bT">00:00</b><small>objectiu &lt; 60 s</small></div>
      </header>
      <div class="bgrid">
        <aside class="bacts" aria-label="Accions START">
          <p class="kicker">Valoració START</p>
          <button class="act" data-a="walk">${ic('walk')}<span>Intenta posar-te dret<small>Camina?</small></span></button>
          <button class="act" data-a="breath">${ic('lungs')}<span>Mira, escolta i sent · 15 s<small>Respira? Compta la FR</small></span></button>
          <button class="act" data-a="airway">${ic('wind')}<span>Obre la via aèria<small>Front-mentó</small></span></button>
          <button class="act" data-a="pulse">${ic('heartbeat')}<span>Pols radial<small>Perfusió</small></span></button>
          <button class="act" data-a="crt">${ic('hand-finger')}<span>Prem l'ungla<small>Ompliment capil·lar</small></span></button>
          <button class="act" data-a="obey">${ic('hand-click')}<span>«Prem-me la mà»<small>Ordres senzilles</small></span></button>
          <button class="act dim" data-a="monitor">${ic('heart-rate-monitor')}<span>Monitor<small>SpO₂ i FC</small></span></button>
        </aside>
        <figure class="patient">
          <div class="ptwrap ${st.breathing ? 'breathing' : ''}" style="--dur:${vit.rr ? (60 / vit.rr).toFixed(2) : 4}s">${patientSVG(v)}</div>
          <div class="overlay" id="ov" hidden></div>
          <figcaption><b>${esc(v.injury)}</b><span>${retriage ? `Triada abans com a ${COLORS[v.triage?.color]?.n.toUpperCase() || '—'}. El PMA avisa que ha canviat: torna-la a valorar.` : esc(v.desc)}</span></figcaption>
        </figure>
        <aside class="fitxa" aria-label="Fitxa de constants">
          <p class="kicker">Fitxa</p>
          <dl id="fx">
            <dt>Camina</dt><dd data-f="walk">${st.steps.includes('walk') ? `${vit.walks ? '<b class="ok">Sí</b>' : '<b class="no">No</b>'} <small>(${retriage ? 'triatge anterior' : 'primer contacte'})</small>` : '—'}</dd>
            <dt>Respira</dt><dd data-f="breath">—</dd>
            <dt>FR</dt><dd data-f="rr">—</dd>
            <dt>Via aèria</dt><dd data-f="airway">—</dd>
            <dt>Pols radial</dt><dd data-f="pulse">—</dd>
            <dt>Ompliment capil·lar</dt><dd data-f="crt">—</dd>
            <dt>Ordres senzilles</dt><dd data-f="obey">—</dd>
            <dt class="dim">SpO₂ / FC</dt><dd data-f="monitor" class="dim">—</dd>
          </dl>
          <ol class="trail" id="trail" aria-label="Passos fets"></ol>
        </aside>
      </div>
      <footer class="bdec">
        <div class="grp"><p class="kicker">1 · Color</p><div class="opts" id="oColor">${COLOR_KEYS.map(k => `<button class="tc ${k}" data-c="${k}" aria-pressed="false"><i>${COLORS[k].shape}</i><b>${COLORS[k].n}</b><small>${COLORS[k].s}</small></button>`).join('')}</div></div>
        <div class="grp"><p class="kicker">2 · Zona de l'hospital</p><div class="opts" id="oZone">${Object.entries(ZONES).map(([k, n]) => `<button class="zo" data-z="${k}" aria-pressed="false">${esc(n)}</button>`).join('')}</div></div>
        <div class="grp"><p class="kicker">3 · Polsera de triatge</p><div class="opts" id="oTag">${Object.entries(TAGS).map(([k, n]) => `<button class="zo" data-t="${k}" aria-pressed="false">${esc(n)}</button>`).join('')}</div></div>
        <button class="btn case big" id="bOk" disabled>${ic('check')} Confirma i següent</button>
      </footer>`;
    const fx = f => $(`[data-f="${f}"]`, box);
    const trail = () => { $('#trail', box).innerHTML = st.steps.map(s => `<li>${esc(STEP_NAMES[s])}</li>`).join(''); };
    trail();
    const timer = setInterval(() => { const s = (performance.now() - st.t0) / 1000; $('#bT', box).textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`; $('#bT', box).classList.toggle('late', s > 60); $('#bOp', box).textContent = clock(); }, 250);
    const ov = $('#ov', box);
    const lockActs = b => { st.running = b; $$('.act', box).forEach(x => x.disabled = b); };
    const say = (txt) => sfx.speak(txt, victimVoice(v));
    const tesSay = (txt) => sfx.speak(txt, avatar === 'm' ? 'tes_m' : 'tes_f');
    const wait = ms => new Promise(r => setTimeout(r, ms * K));
    const actions = {
      async walk() {
        ov.hidden = false; ov.innerHTML = `<p class="big">${ic('walk')} «Si pots, posa't dret i camina.»</p>`;
        await tesSay(FIXED.walkAsk); await wait(600);
        fx('walk').innerHTML = vit.walks ? '<b class="ok">Sí</b>' : '<b class="no">No</b>';
        ov.innerHTML = `<p class="big">${vit.walks ? 'S\'aixeca i camina.' : 'No pot posar-se dret.'}</p>${v.sayWalk ? `<p>«${esc(v.sayWalk)}»</p>` : ''}`;
        if (v.sayWalk) say(v.sayWalk); await wait(1400);
      },
      async breath() {
        let taps = 0;
        ov.hidden = false;
        ov.innerHTML = `<p class="big">${ic('lungs')} Mira, escolta i sent</p><p>Observa el tòrax i toca a cada respiració que vegis.</p>
          <div class="count"><button class="btn big case" id="tap">${ic('hand-click')} Respiració <kbd>Espai</kbd></button><b id="nTap">0</b></div>
          <div class="bar"><i id="pBar"></i></div>`;
        const tap = () => { taps++; $('#nTap', box).textContent = taps; sfx.breathSound(true); };
        $('#tap', box).onclick = tap; $('#tap', box).focus();
        const key = e => { if (e.code === 'Space') { e.preventDefault(); tap(); } };
        addEventListener('keydown', key);
        const T = 15000 * K, t0 = performance.now();
        await new Promise(res => { const iv = setInterval(() => { const p = Math.min(1, (performance.now() - t0) / T); const b = $('#pBar', box); if (b) b.style.width = `${p * 100}%`; if (p >= 1) { clearInterval(iv); res(); } }, 100); });
        removeEventListener('keydown', key);
        if (fast && window.__tapOverride != null) taps = window.__tapOverride;
        st.rrEst = taps * 4;
        fx('breath').innerHTML = st.breathing ? '<b class="ok">Sí</b>' : '<b class="no">No</b>';
        fx('rr').innerHTML = st.breathing ? `<b>${st.rrEst}</b> rpm <small>(${taps} en 15 s × 4)</small>` : '<b>0</b>';
        ov.innerHTML = `<p class="big">${st.breathing ? `Has comptat ${taps} respiracions en 15 s → FR ≈ ${st.rrEst} rpm.` : 'El tòrax no es mou: no respira.'}</p>`;
        await wait(1500);
      },
      async airway() {
        ov.hidden = false; ov.innerHTML = `<p class="big">${ic('wind')} Maniobra front-mentó…</p>`; await wait(1800);
        if (vit.breathes) { fx('airway').innerHTML = 'Ja respirava'; ov.innerHTML = '<p class="big">Ja respirava: no calia obrir la via aèria.</p>'; }
        else if (vit.airway) {
          st.breathing = true; $('.ptwrap', box).classList.add('breathing');
          fx('airway').innerHTML = '<b class="ok">Respira en obrir-la</b>'; fx('breath').innerHTML = '<b class="ok">Sí, amb la via oberta</b>';
          ov.innerHTML = '<p class="big">En obrir la via aèria, comença a respirar.</p>';
        } else { fx('airway').innerHTML = '<b class="no">No respira</b>'; ov.innerHTML = '<p class="big">Tot i obrir la via aèria, no respira.</p>'; }
        await wait(1500);
      },
      async pulse() {
        ov.hidden = false; ov.innerHTML = `<p class="big">${ic('heartbeat')} Busques el pols radial al canell…</p><div class="wrist ${vit.radial ? 'beat' : ''}" style="--hr:${vit.hr ? (60 / vit.hr).toFixed(2) : 1}s"><i></i></div>`;
        if (vit.radial) { const n = Math.round(4 * vit.hr / 60); for (let k = 0; k < n; k++) setTimeout(() => sfx.pulseBeat(), k * 60000 / vit.hr * K); }
        await wait(4000);
        fx('pulse').innerHTML = vit.radial ? '<b class="ok">Present</b>' : '<b class="no">Absent</b>';
        ov.innerHTML = `<p class="big">${vit.radial ? 'Notes el pols radial.' : 'No trobes el pols radial.'}</p>`; await wait(1200);
      },
      async crt() {
        ov.hidden = false;
        ov.innerHTML = `<p class="big">${ic('hand-finger')} Prems l'ungla 2 s i deixes anar…</p><div class="nail" id="nail"><i></i></div><p class="sw"><b id="sw">0,0</b> s</p>`;
        const nail = $('#nail', box); await wait(1200);
        nail.classList.add('pressed'); await wait(2000);
        nail.classList.remove('pressed');
        const dur = vit.crt || 6, t0 = performance.now();
        nail.style.setProperty('--crt', `${dur * K}s`); nail.classList.add('release');
        await new Promise(res => { const iv = setInterval(() => { const s = (performance.now() - t0) / 1000 / K; const e = $('#sw', box); if (e) e.textContent = Math.min(s, dur).toFixed(1).replace('.', ','); if (s >= Math.min(dur, 5)) { clearInterval(iv); res(); } }, 50); });
        fx('crt').innerHTML = vit.crt ? `<b class="${vit.crt > 2 ? 'no' : 'ok'}">${String(vit.crt).replace('.', ',')} s</b>` : '<b class="no">No es recolora</b>';
        await wait(1000);
      },
      async obey() {
        ov.hidden = false; ov.innerHTML = `<p class="big">${ic('hand-click')} «Em sents? Prem-me la mà.»</p>`; await tesSay(FIXED.obeyAsk); await wait(700);
        const line = v.sayObey || (vit.obeys ? '(et prem la mà)' : '(no respon)');
        ov.innerHTML = `<p class="big">${vit.obeys ? 'Et prem la mà.' : 'No fa cas a l\'ordre.'}</p><p>«${esc(line)}»</p>`; say(line);
        fx('obey').innerHTML = vit.obeys ? '<b class="ok">Obeeix</b>' : '<b class="no">No obeeix</b>';
        await wait(1500);
      },
      async monitor() {
        ov.hidden = false; ov.innerHTML = `<p class="big">${ic('heart-rate-monitor')} Col·loques el pulsioxímetre…</p>`; await wait(2500);
        fx('monitor').innerHTML = vit.hr ? `${vit.spo2} % · ${vit.hr} bpm` : 'Sense lectura';
        ov.innerHTML = `<p class="big">SpO₂ ${vit.spo2 || '—'} % · FC ${vit.hr || '—'} bpm</p><p class="muted">Recorda: el START no fa servir el monitor.</p>`; await wait(1500);
      }
    };
    $$('.act', box).forEach(b => b.onclick = async () => {
      if (st.running) return;
      const a = b.dataset.a; st.steps.push(a); trail(); b.classList.add('done');
      lockActs(true);
      try { await actions[a](); } finally { if (box.isConnected) { ov.hidden = true; lockActs(false); } }
    });
    const pick = (sel, attr, key) => $$(sel, box).forEach(b => b.onclick = () => {
      st[key] = b.dataset[attr]; $$(sel, box).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      $('#bOk', box).disabled = !(st.color && st.zone && st.tag);
    });
    pick('#oColor .tc', 'c', 'color'); pick('#oZone .zo', 'z', 'zone'); pick('#oTag .zo', 't', 'tag');
    $('#bOk', box).onclick = () => {
      if (st.running) return;
      clearInterval(timer);
      const secs = Math.round((performance.now() - st.t0) / 1000);
      v[retriage ? 'retriage' : 'triage'] = { color: st.color, zone: st.zone, tag: st.tag, steps: st.steps.slice(), rrEst: st.rrEst, secs, vitAt: { ...v.vit }, at: Math.round(g.t) };
      sfx.ok(); toast(`${ic('check')} ${esc(v.who)}: ${COLORS[st.color].n.toUpperCase()} → ${esc(ZONES[st.zone])}`);
      onDone(v); idx++; next();
    };
    setTimeout(() => $('.act', box)?.focus(), 50);
  }
}
