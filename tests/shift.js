// Torn complet en una pàgina de prova. Saltem els trajectes, que es proven a roads.js.
// Les maniobres, decisions i polseres es confirmen amb els botons de la partida real.
import { startPlay } from '../js/play.js';
import { buildVictims, startRef, contactRef, maneuverRef } from '../js/triage/start.js';
import { AFTERSHOCKS, INCIDENTS, HOSPITAL, START_POS } from '../data/scenario.js';
import { evaluate } from '../js/eval.js';
import { setMuted } from '../js/audio/sfx.js';

export async function playShift() {
  setMuted(true);
  const seed = 77;
  const g = {
    seed, car: { ...START_POS }, avatar: 'm', t: 0, called: [], announced: [], shocks: [], log: [],
    safety: { redZone: 0, crashes: 0 },
    victims: buildVictims(seed).map(v => ({ ...v, status: 'scene', vit0: { ...v.vit } }))
  };
  const api = startPlay(document.querySelector('#app'), g, { save() {}, onEnd() {}, quality: 'low' });
  const click = (sel, root = document) => {
    const button = root.querySelector(sel);
    if (!button || button.disabled) throw Error('Botó no disponible: ' + sel);
    button.click();
  };
  const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
  const care = v => {
    for (const man of maneuverRef(v).need) {
      const b = document.querySelector('[data-m=' + man + ']');
      if (!b.disabled) b.click();
    }
    click('#atSend');
  };
  const classify = v => {
    click('.tc.' + startRef(v.vit).color);
    click('[data-t=canell]'); click('#atOk');
  };
  let trips = 0;
  for (const inc of INCIDENTS) {
    if (!g.called.includes(inc.id)) api.callIncident(inc.id);
    while (api.notes.pending) api.notes.answerNext();
    const pending = () => g.victims.filter(v => v.inc === inc.id && v.status === 'scene');
    while (pending().length) {
      const before = pending();
      api.game.teleport(inc.x + 7, inc.z, 0);
      api.toggleFoot();
      api.game.walkTo(inc.x, inc.z);
      api.contact(inc.id);
      for (const v of before) {
        const card = document.querySelector('[data-v="' + v.id + '"]');
        const decision = '[data-d=' + contactRef(v.vit) + ']';
        if (card.querySelector(decision).disabled) continue;
        click('[data-a=walk]', card); click('[data-a=breath]', card);
        if (!v.vit.breathes) click('[data-a=airway]', card);
        click(decision, card);
      }
      click('#leaveScene');
      if (pending().length === before.length) throw Error('Avís bloquejat: ' + inc.id);
      const list = g.victims.filter(v => v.status === 'onboard');
      if (!list.length) { api.toggleFoot(); continue; }
      list.forEach(care);
      if (list.some(v => v.triage)) throw Error('Triatge abans d’arribar al PMA');
      api.game.teleport(HOSPITAL.door.x, HOSPITAL.door.z, 0);
      api.hospital();
      list.forEach(classify);
      click('.dlg-body [data-close]');
      trips++;
      await frame();
    }
  }
  // L'arribada de la rèplica no ha de dependre de la rapidesa del navegador ni de la xarxa.
  // El vehicle ocupa el primer tram quan cau la runa. El segon és lliure i es tanca immediatament.
  const [first, second] = AFTERSHOCKS;
  const { game } = api, { car } = game;
  if (g.shocks.length) throw Error('Rèplica abans de preparar la prova');
  game.teleport(first.x, first.z, 0);
  g.t = 160; // En mode de prova activa les dues rèpliques i els dos empitjoraments.
  await frame();
  if (g.shocks.length !== 2 || !car.blocked(second.x, second.z)) throw Error('Falta el tall de carrer');
  if (car.blocked(first.x, first.z)) throw Error('Runa sobre l’ambulància');
  car.input.up = 1;
  for (let k = 0; k < 180; k++) car.step(1 / 60);
  car.input.up = 0;
  if (car.z - first.z < 14) throw Error('Vehicle atrapat sota la runa');
  await frame();
  if (!car.blocked(first.x, first.z)) throw Error('El tram continua obert després de sortir-ne');
  game.teleport(HOSPITAL.door.x, HOSPITAL.door.z, 0);
  const changed = g.victims.filter(v => v.needsRetriage);
  api.retriage();
  for (const v of changed) { care(v); classify(v); }
  await frame();
  const { grade, stats, errs } = evaluate(g);
  return { trips, done: g.allDone, grade, stats, errs };
}
