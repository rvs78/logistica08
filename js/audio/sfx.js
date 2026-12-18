import { voiceKey, speakable, VOICE_DEFS } from '../../data/voices.js';
// So sense fitxers: sirena de dos tons, motor, pitets de ràdio, batec, respiració i veus (síntesi del navegador).
// F3: les veus es substituiran per àudios generats (OpenRouter) amb filtre de ràdio.
let ctx = null, master = null, sirenNode = null, engine = null, muted = false, voices = true;
const ensure = () => {
  if (ctx) return ctx;
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = muted ? 0 : .6; master.connect(ctx.destination); } catch { ctx = null; }
  return ctx;
};
export const unlock = () => { ensure(); ctx && ctx.state === 'suspended' && ctx.resume(); };
export const setMuted = b => { muted = b; if (master) master.gain.value = b ? 0 : .6; if (b) speechSynthesis?.cancel(); };
export const isMuted = () => muted;
export const setVoices = b => { voices = b; if (!b) speechSynthesis?.cancel(); };
export const voicesOn = () => voices;

/** Sirena europea de dos tons (≈ 435/580 Hz, mig segon cadascun). */
export function siren(on) {
  if (!ensure()) return;
  if (on && !sirenNode) {
    const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    o.type = 'square'; f.type = 'lowpass'; f.frequency.value = 1800; g.gain.value = 0;
    o.connect(f); f.connect(g); g.connect(master); o.start();
    const t0 = ctx.currentTime;
    // Dos tons (435/580 Hz, mig segon cadascun) amb un LFO quadrat: sense límit de durada.
    o.frequency.value = 507.5; const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.type = 'square'; lfo.frequency.value = 1; lg.gain.value = 72.5; lfo.connect(lg); lg.connect(o.frequency); lfo.start();
    g.gain.linearRampToValueAtTime(.09, t0 + .2);
    sirenNode = { o, g, lfo };
  } else if (!on && sirenNode) {
    const { o, g, lfo } = sirenNode; sirenNode = null;
    g.gain.cancelScheduledValues(ctx.currentTime); g.gain.linearRampToValueAtTime(0, ctx.currentTime + .25); o.stop(ctx.currentTime + .3); lfo.stop(ctx.currentTime + .3);
  }
}
/** Motor: to greu que puja amb la velocitat. */
export function engineSpeed(v) {
  if (!ensure() || muted) return;
  if (!engine) {
    const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 260; g.gain.value = 0.0;
    o.connect(f); f.connect(g); g.connect(master); o.start(); engine = { o, g };
  }
  engine.o.frequency.setTargetAtTime(38 + Math.abs(v) * 4.2, ctx.currentTime, .1);
  engine.g.gain.setTargetAtTime(.025 + Math.min(.05, Math.abs(v) * .003), ctx.currentTime, .2);
}
export function stopEngine() { if (engine) { engine.o.stop(); engine = null; } siren(false); }

function tone(freq, dur, type = 'sine', vol = .15, when = 0) {
  if (!ensure() || muted) return;
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = freq;
  const t = ctx.currentTime + when; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + .05);
}
/** Timbre de trucada entrant (dos tocs). */
export const ring = () => { for (const w of [0, .18, .5, .68]) tone(w < .4 ? 880 : 988, .14, 'sine', .12, w); };
export const radioBeep = () => { tone(1250, .09, 'square', .07); tone(1650, .09, 'square', .07, .11); };
export const ok = () => { tone(660, .12, 'triangle', .12); tone(990, .18, 'triangle', .12, .1); };
export const bad = () => { tone(220, .25, 'sawtooth', .08); };
export const crash = () => { if (!ensure() || muted) return; noise(.35, 600, .25); };
export const pulseBeat = () => tone(70, .12, 'sine', .35);
export const breathSound = (inhale = true) => noise(inhale ? .9 : 1.1, inhale ? 900 : 600, .05);
export const rumble = () => noise(2.2, 90, .5);
function noise(dur, cutoff, vol) {
  if (!ensure() || muted) return;
  const n = Math.floor(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n);
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = b; f.type = 'lowpass'; f.frequency.value = cutoff; g.gain.value = vol; s.connect(f); f.connect(g); g.connect(master); s.start();
}

/* ---------- Veus gravades (Piper TTS) amb filtre de ràdio ---------- */
let manifest = null, voiceBus = null, musicBus = null, ambBus = null;
const buffers = new Map();
fetch('./assets/audio/voices/manifest.json').then(r => r.ok ? r.json() : {}).then(m => { manifest = m; }).catch(() => { manifest = {}; });
function buses() {
  if (!ensure()) return false;
  if (!voiceBus) { voiceBus = ctx.createGain(); voiceBus.gain.value = 1; voiceBus.connect(master); musicBus = ctx.createGain(); musicBus.gain.value = .16; musicBus.connect(master); ambBus = ctx.createGain(); ambBus.gain.value = .22; ambBus.connect(master); }
  return true;
}
async function bufferOf(file) {
  if (buffers.has(file)) return buffers.get(file);
  const p = fetch(`./assets/audio/voices/${file}`).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b));
  buffers.set(file, p); return p;
}
// Cadena de ràdio: passa-banda 300–3.400 Hz, lleugera saturació, soroll de fons i pitet de PTT.
function radioChain(dest) {
  const hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), ws = ctx.createWaveShaper(), g = ctx.createGain();
  hp.type = 'highpass'; hp.frequency.value = 320; lp.type = 'lowpass'; lp.frequency.value = 3300;
  const n = 1024, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / n * 2 - 1; c[i] = Math.tanh(2.2 * x); } ws.curve = c;
  g.gain.value = .9; hp.connect(lp); lp.connect(ws); ws.connect(g); g.connect(dest);
  return hp;
}
let queue = Promise.resolve(), speaking = 0, pending = 0, gen = 0;
const live = new Set(); // fonts de veu que sonen ara
/** Reprodueix una frase gravada (o la síntesi del navegador si no n'hi ha). Les de ràdio fan cua. */
export function speak(text, voice = 'cecos', { radio } = {}) {
  if (muted || !voices || !speakable(text)) return Promise.resolve();
  const def = VOICE_DEFS[voice] || {}, useRadio = radio ?? def.radio;
  const file = manifest && manifest[voiceKey(voice, text)];
  const my = gen;
  const run = async () => {
    if (my !== gen) return; // la partida ha acabat: no es diu
    if (!file || !buses()) return fallbackSay(text, voice);
    let buf; try { buf = await bufferOf(file); } catch { return fallbackSay(text, voice); }
    if (muted) return;
    if (my !== gen) return;
    const src = ctx.createBufferSource(); src.buffer = buf; live.add(src); src.addEventListener('ended', () => live.delete(src));
    if (useRadio) {
      tone(1400, .07, 'square', .05); // pitet de PTT
      const nz = noiseSrc(buf.duration + .3, .012); nz && nz.connect(radioChain(voiceBus));
      src.connect(radioChain(voiceBus));
    } else src.connect(voiceBus);
    duck(true); speaking++;
    // Espera el final de la frase, amb un màxim per si el navegador té l'àudio suspès.
    await Promise.race([new Promise(res => { src.onended = res; src.start(ctx.currentTime + (useRadio ? .12 : 0)); }), new Promise(res => setTimeout(res, (buf.duration + .6) * 1000))]);
    speaking--; if (!speaking) duck(false);
    if (useRadio) tone(900, .06, 'square', .04);
  };
  // Totes les veus passen per una sola cua: la ràdio i les respostes del TES no se solapen mai.
  if (pending >= 4) return Promise.resolve(); // si s'acumulen, es descarten les frases noves
  pending++;
  queue = queue.then(run, run).then(() => { pending--; }, () => { pending--; });
  return queue;
}
function noiseSrc(dur, vol) {
  if (!ensure()) return null;
  const n = Math.floor(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * vol;
  const s = ctx.createBufferSource(); s.buffer = b; s.start(); return s;
}
function duck(on) { if (musicBus) musicBus.gain.setTargetAtTime(on ? .05 : .16, ctx.currentTime, .2); if (ambBus) ambBus.gain.setTargetAtTime(on ? .1 : .22, ctx.currentTime, .2); }

/* ---------- Ambient de ciutat i música per capes (generats, sense fitxers) ---------- */
let amb = null, music = null;
export function startAmbience() {
  if (!buses() || amb) return;
  // Brogit urbà: soroll rosa filtrat en bucle.
  const len = ctx.sampleRate * 4, b = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let b0 = 0, b1 = 0, b2 = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b0 = .997 * b0 + w * .029; b1 = .985 * b1 + w * .032; b2 = .95 * b2 + w * .048; d[i] = (b0 + b1 + b2) * .35; } }
  const src = ctx.createBufferSource(); src.buffer = b; src.loop = true;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; src.connect(lp); lp.connect(ambBus); src.start();
  // Esdeveniments: sirenes llunyanes, alarmes de cotxe i helicòpter.
  const timers = [];
  const every = (min, max, f) => { const go = () => { f(); timers.push(setTimeout(go, (min + Math.random() * (max - min)) * 1000)); }; timers.push(setTimeout(go, (min + Math.random() * (max - min)) * 1000)); };
  every(14, 30, distantSiren); every(20, 45, carAlarm); every(35, 70, helicopter);
  amb = { src, timers };
}
function distantSiren() {
  if (muted || !ambBus) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner(), lp = ctx.createBiquadFilter();
  o.type = 'triangle'; lp.type = 'lowpass'; lp.frequency.value = 1400; p.pan.value = Math.random() * 2 - 1;
  const t0 = ctx.currentTime, dur = 6 + Math.random() * 4;
  for (let k = 0; k < dur * 2; k++) o.frequency.setValueAtTime((k % 2 ? 580 : 435) * (1 - k / (dur * 2) * .03), t0 + k * .5); // Doppler: baixa en allunyar-se
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(.05, t0 + dur * .4); g.gain.linearRampToValueAtTime(0, t0 + dur);
  o.connect(lp); lp.connect(g); g.connect(p); p.connect(ambBus); o.start(t0); o.stop(t0 + dur);
}
function carAlarm() {
  if (muted || !ambBus) return;
  const t0 = ctx.currentTime, p = ctx.createStereoPanner(), g = ctx.createGain(); p.pan.value = Math.random() * 1.6 - .8; g.gain.value = .025; g.connect(p); p.connect(ambBus);
  for (let k = 0; k < 14; k++) { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = k % 2 ? 1150 : 900; o.connect(g); o.start(t0 + k * .35); o.stop(t0 + k * .35 + .3); }
}
function helicopter() {
  if (muted || !ambBus) return;
  const t0 = ctx.currentTime, dur = 9, n = noiseSrc(dur, .5); if (!n) return;
  const lp = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
  lp.type = 'lowpass'; lp.frequency.value = 220; lfo.frequency.value = 11; lg.gain.value = .05; lfo.connect(lg); lg.connect(g.gain);
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(.06, t0 + 3); g.gain.linearRampToValueAtTime(0, t0 + dur);
  n.connect(lp); lp.connect(g); g.connect(ambBus); lfo.start(t0); lfo.stop(t0 + dur);
}
/** Música per capes: dron greu (base), pols d'urgència i batec al box. mode: 'drive' | 'urgent' | 'box' | 'off'. */
export function setMusic(mode) {
  if (!buses()) return;
  if (!music) {
    const mk = (f, type = 'sawtooth') => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; return o; };
    const pad = ctx.createGain(); pad.gain.value = 0; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 2;
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = .07; lg.gain.value = 180; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
    const oscs = [lfo];
    [55, 82.4, 110.3, 164.8].forEach((f, i) => { const o = mk(f * (1 + (i % 2 ? .004 : -.003))); o.connect(lp); o.start(); oscs.push(o); });
    lp.connect(pad); pad.connect(musicBus);
    const pulse = ctx.createGain(); pulse.gain.value = 0; pulse.connect(musicBus);
    let beatT = 0;
    music = { pad, pulse, oscs, mode: 'off', beat: (bpm, f, vol) => { clearInterval(beatT); if (!bpm) return; beatT = setInterval(() => { if (muted) return; const o = mk(f, 'sine'), g = ctx.createGain(), t = ctx.currentTime; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + .22); o.connect(g); g.connect(pulse); o.start(t); o.stop(t + .25); }, 60000 / bpm); } };
  }
  if (music.mode === mode) return; music.mode = mode;
  const t = ctx.currentTime;
  music.pad.gain.setTargetAtTime(mode === 'off' ? 0 : mode === 'box' ? .05 : .09, t, 1.2);
  music.pulse.gain.setTargetAtTime(mode === 'off' ? 0 : 1, t, .3);
  music.beat(mode === 'urgent' ? 112 : mode === 'box' ? 66 : 0, mode === 'box' ? 62 : 98, mode === 'box' ? .55 : .3);
}
export function stopAmbience() { if (amb) { try { amb.src.stop(); } catch { /* */ } amb.timers.forEach(clearTimeout); amb = null; } if (music) { setMusic('off'); music.oscs?.forEach(o => { try { o.stop(); } catch { /* */ } }); music = null; } }

/** Veu del navegador (només si falta l'àudio gravat). */
let voiceList = [];
const loadVoices = () => { try { voiceList = speechSynthesis.getVoices(); } catch { voiceList = []; } };
if (typeof speechSynthesis !== 'undefined') { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
function fallbackSay(text, voice) {
  if (muted || !voices || typeof speechSynthesis === 'undefined') return Promise.resolve();
  const clean = speakable(text).replace(/…/g, ', '); if (!clean) return Promise.resolve();
  const female = /ona|_f|cecos|pma/.test(VOICE_DEFS[voice]?.model + voice);
  const u = new SpeechSynthesisUtterance(clean);
  const es = /^v_es/.test(voice);
  const pool = voiceList.filter(v => (es ? /^es/i : /^ca/i).test(v.lang)); if (pool.length) { u.voice = pool[female ? 0 : pool.length - 1]; u.lang = u.voice.lang; } else u.lang = es ? 'es-ES' : 'ca-ES';
  u.pitch = female ? 1.05 : .85;
  return new Promise(res => { u.onend = u.onerror = res; setTimeout(res, 1500 + clean.length * 90); speechSynthesis.speak(u); });
}
/** Compatibilitat amb l'F1: say(text, {voice}). */
export function say(text, { voice = 'cecos', radio } = {}) { return speak(text, voice, { radio }); }
export const stopVoices = () => { gen++; live.forEach(s => { try { s.stop(); } catch { /* */ } }); live.clear(); try { speechSynthesis.cancel(); } catch { /* */ } };
