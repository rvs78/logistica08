// So sense fitxers: sirena de dos tons, motor, pitets de ràdio, batec, respiració i veus (síntesi del navegador).
// F3: les veus es substituiran per àudios generats (OpenRouter) amb filtre de ràdio.
let ctx = null, master = null, sirenNode = null, engine = null, muted = false, voices = true;
const ensure = () => {
  if (ctx) return ctx;
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = .6; master.connect(ctx.destination); } catch { ctx = null; }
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
    for (let k = 0; k < 2400; k++) o.frequency.setValueAtTime(k % 2 ? 580 : 435, t0 + k * .5);
    g.gain.linearRampToValueAtTime(.09, t0 + .2);
    sirenNode = { o, g };
  } else if (!on && sirenNode) {
    const { o, g } = sirenNode; sirenNode = null;
    g.gain.cancelScheduledValues(ctx.currentTime); g.gain.linearRampToValueAtTime(0, ctx.currentTime + .25); o.stop(ctx.currentTime + .3);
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

/** Veu: síntesi del navegador (català si n'hi ha; si no, castellà). */
let voiceList = [];
const loadVoices = () => { try { voiceList = speechSynthesis.getVoices(); } catch { voiceList = []; } };
if (typeof speechSynthesis !== 'undefined') { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
export function say(text, { who = 'radio', female = true } = {}) {
  if (muted || !voices || typeof speechSynthesis === 'undefined' || !text) return;
  const clean = text.replace(/\(.*?\)/g, '').replace(/…/g, ', ').trim(); if (!clean) return;
  const u = new SpeechSynthesisUtterance(clean);
  const ca = voiceList.filter(v => /^ca/i.test(v.lang)), es = voiceList.filter(v => /^es/i.test(v.lang));
  const pool = ca.length ? ca : es; if (pool.length) { u.voice = pool[female ? 0 : pool.length - 1]; u.lang = u.voice.lang; } else u.lang = 'ca-ES';
  u.rate = who === 'radio' ? 1.08 : .98; u.pitch = who === 'radio' ? 1 : (female ? 1.1 : .85); u.volume = .95;
  speechSynthesis.speak(u);
}
export const stopVoices = () => { try { speechSynthesis.cancel(); } catch { /* */ } };
