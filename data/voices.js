// Veus del joc (Piper TTS, generades amb tools/voices/build.mjs i desades a assets/audio/voices/).
// Cada veu: model de Piper, locutor (si n'hi ha), to (pitch) i si sona per ràdio (filtre a WebAudio).
import { INCIDENTS, RADIO, AFTERSHOCKS, UNIT } from './scenario.js';

export const VOICE_DEFS = {
  cecos: { model: 'ca_ES-upc_ona-medium', pitch: 1.0, rate: 1.0, radio: true },      // operadora del CECOS
  cecat: { model: 'ca_ES-upc_pau-x_low', pitch: .97, rate: 1.0, radio: true },       // CECAT
  pma: { model: 'ca_ES-upc_ona-medium', pitch: .9, rate: 1.03, radio: true },        // PMA Glòries
  tes_f: { model: 'ca_ES-upc_ona-medium', pitch: 1.07, rate: 1.0 },                  // avatar TES noia
  tes_m: { model: 'ca_ES-upc_pau-x_low', pitch: .95, rate: 1.0 },                    // avatar TES noi
  mate_f: { model: 'ca_ES-upc_ona-medium', pitch: 1.12, rate: 1.04 },                // company/a (sexe contrari a l'avatar)
  mate_m: { model: 'ca_ES-upc_pau-x_low', pitch: 1.05, rate: 1.02 },
  v_ca_f: { model: 'ca_ES-upc_ona-medium', pitch: 1.0, rate: .95 },
  v_ca_f_old: { model: 'ca_ES-upc_ona-medium', pitch: .88, rate: .88 },
  v_ca_f_teen: { model: 'ca_ES-upc_ona-medium', pitch: 1.18, rate: 1.0 },
  v_ca_m: { model: 'ca_ES-upc_pau-x_low', pitch: 1.0, rate: .95 },
  v_ca_m_old: { model: 'ca_ES-upc_pau-x_low', pitch: .88, rate: .88 },
  v_es_f: { model: 'es_ES-sharvard-medium', speaker: 1, pitch: 1.0, rate: .95 },
  v_es_m: { model: 'es_ES-davefx-medium', pitch: .94, rate: .9 }
};

/** Veu d'una víctima segons sexe, llengua i edat (franja de l'arquetip). */
export function victimVoice(v) {
  const age = v.ageBand ? (v.ageBand[0] + v.ageBand[1]) / 2 : v.age || 40;
  if (v.lang === 'es') return v.sex === 'f' ? 'v_es_f' : 'v_es_m';
  if (v.sex === 'f') return age < 18 ? 'v_ca_f_teen' : age >= 60 ? 'v_ca_f_old' : 'v_ca_f';
  return age >= 60 ? 'v_ca_m_old' : 'v_ca_m';
}
/** Emissor de ràdio → veu. */
export function senderVoice(from, avatar = 'f') {
  if (from === 'CECOS') return 'cecos';
  if (from === 'CECAT') return 'cecat';
  if (from === 'PMA') return 'pma';
  if (from === 'Companya') return avatar === 'f' ? 'mate_m' : 'mate_f';
  if (from === 'Tu') return avatar === 'f' ? 'tes_f' : 'tes_m';
  return 'cecos';
}
/** Text que es llegeix: sense acotacions entre parèntesis. */
export const speakable = t => String(t || '').replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim();
/** Clau estable d'un àudio (veu + text). */
export function voiceKey(voice, text) {
  const s = voice + '|' + speakable(text);
  let h = 2166136261 >>> 0; for (const c of s) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return `${voice}-${h.toString(36)}`;
}

// Frases fixes (sense noms ni edats, perquè es puguin pregravar).
export const FIXED = {
  heard: n => `CECOS, rebut l'avís ${n}. Hi anem.`,
  loadedUrgent: 'Trasllat prioritari. Sortim ara cap al PMA de les Glòries.',
  loadedOne: 'Víctima a la llitera i a bord. Hi ha lloc per a una més.',
  loadedFull: 'Víctima a bord. Anem plens: cap al PMA de les Glòries.',
  toMeeting: 'Camina: l\'enviem al punt de trobada. Protecció Civil se n\'encarrega.',
  covered: 'CECOS, tenim una persona morta. L\'hem coberta sense moure-la.',
  worse: n => `Atenció: una víctima de l'avís ${n} empitjora. Si no arriba aviat al PMA, no se'n sortirà.`,
  arrest: n => `Una víctima de l'avís ${n} ha entrat en parada.`,
  arrestOnboard: 'La víctima que porteu a bord ha entrat en parada.',
  retriage: 'Un pacient del box groc ha canviat: està més confús i no respon bé. Cal retriatge al PMA.',
  registered: 'Registrat. Passeu al següent.',
  shock: (mag, street) => `Rèplica de magnitud ${mag}. Carrer tallat per runa: ${street}. Recalculeu la ruta i no us atureu sota balcons ni façanes.`,
  walkAsk: 'Si pots, posa\'t dret i camina.',
  obeyAsk: 'Em sents? Prem-me la mà.'
};

/** Totes les frases a gravar: [{ voice, text }]. */
export function allLines() {
  const L = [], add = (voice, text) => { if (speakable(text)) L.push({ voice, text: speakable(text) }); };
  RADIO.start.forEach(([w, t]) => add(senderVoice(w), t));
  for (const k of ['redZone', 'hospital', 'allDone']) add(senderVoice(RADIO[k][0]), RADIO[k][1]);
  INCIDENTS.forEach((inc, i) => {
    add('cecos', `${UNIT}, ${inc.call}`);
    for (const av of ['f', 'm']) add(senderVoice('Tu', av), FIXED.heard(i + 1));
    add('cecos', FIXED.worse(i + 1)); add('cecos', FIXED.arrest(i + 1));
    inc.victims.forEach(v => { const voice = victimVoice({ ...v, ageBand: v.age }); add(voice, v.sayWalk); add(voice, v.sayObey); });
  });
  AFTERSHOCKS.forEach(a => add('cecat', FIXED.shock(a.mag, a.street)));
  add('cecos', FIXED.arrestOnboard); add('pma', FIXED.retriage); add('pma', FIXED.registered);
  for (const av of ['f', 'm']) {
    const mate = senderVoice('Companya', av), me = senderVoice('Tu', av);
    add(mate, FIXED.loadedOne); add(mate, FIXED.loadedFull); add(mate, FIXED.loadedUrgent); add(mate, FIXED.toMeeting);
    add(me, FIXED.covered); add(me, FIXED.walkAsk); add(me, FIXED.obeyAsk);
  }
  const seen = new Set(); return L.filter(l => { const k = voiceKey(l.voice, l.text); if (seen.has(k)) return false; seen.add(k); return true; });
}
