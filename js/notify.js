// Notificacions i trucades entrants del CECOS (SEM) i del CECAT (Protecció Civil).
// · Trucada: sona, cal respondre-la (botó o tecla R); en respondre es llegeix el missatge i s'executa onAnswer.
// · Notificació: targeta informativa que desapareix sola.
import { SENDERS } from '../data/scenario.js';
import { esc, ic } from './ui.js';
import * as sfx from './audio/sfx.js';

export function notifier(host) {
  const wrap = document.createElement('div'); wrap.className = 'notifs'; wrap.setAttribute('aria-live', 'assertive');
  host.appendChild(wrap);
  const queue = [];
  let ringT = 0;
  const chip = document.createElement('div'); chip.className = 'nchip'; chip.hidden = true; wrap.appendChild(chip);
  // Només es mostra una trucada pendent; la resta esperen en cua (comptador).
  function layout() {
    const calls = queue.filter(q => q.call && !q.answered);
    calls.forEach((q, k) => q.el && q.el.classList.toggle('queued', k > 0));
    chip.hidden = calls.length < 2; chip.innerHTML = `${calls.length - 1} ${calls.length > 2 ? "trucades" : "trucada"} més en espera`;
    const infos = queue.filter(q => !q.call || q.answered); infos.slice(0, -1).forEach(q => dismiss(q)); // com a màxim una trucada i un avís a la vista
  }
  const ringing = () => queue.some(q => q.call && !q.answered);
  function ringLoop() { clearInterval(ringT); if (!ringing()) return; sfx.ring(); ringT = setInterval(() => ringing() ? sfx.ring() : clearInterval(ringT), 2200); }
  function card(item) {
    const S = SENDERS[item.from] || { n: item.from, full: '', cls: '' };
    const el = document.createElement('div');
    el.className = `notif ${S.cls}${item.call ? ' call' : ''}`;
    el.innerHTML = `<div class="nh">${ic(item.call ? 'phone' : (item.from === 'CECAT' ? 'alert-triangle' : 'radio'))}<b>${esc(S.n)}</b><small>${esc(item.call ? `Trucada entrant · ${S.full}` : S.full)}</small><time>${esc(item.clock)}</time></div>
      <p class="nt">${item.call ? esc(item.teaser || 'Nou avís per a la vostra unitat.') : esc(item.text)}</p>
      ${item.call ? `<div class="na"><button class="btn sm case">${ic('phone')} Respon <kbd>R</kbd></button></div>` : ''}`;
    item.el = el; if (item.call) wrap.prepend(el); else wrap.insertBefore(el, chip);
    if (item.call) el.querySelector('button').onclick = () => answer(item);
    else setTimeout(() => dismiss(item), item.ttl || 5000);
    return el;
  }
  function answer(item) {
    if (!item || item.answered) return;
    item.answered = true; clearInterval(ringT); ringLoop();
    item.el.classList.remove('call'); item.el.classList.add('answered');
    item.el.querySelector('.nt').textContent = item.text;
    item.el.querySelector('.na')?.remove();
    item.onAnswer && item.onAnswer();
    setTimeout(() => dismiss(item), 4500);
    layout();
  }
  function dismiss(item) { item.el?.classList.add('out'); setTimeout(() => item.el?.remove(), 400); const i = queue.indexOf(item); if (i >= 0) queue.splice(i, 1); }
  return {
    /** Trucada que cal respondre. */
    call(from, text, { teaser, clock, onAnswer } = {}) { const it = { from, text, teaser, clock, onAnswer, call: true }; queue.push(it); card(it); layout(); ringLoop(); return it; },
    /** Notificació informativa. */
    note(from, text, { clock, ttl } = {}) { const it = { from, text, clock, ttl }; queue.push(it); card(it); layout(); return it; },
    answerNext() { answer(queue.find(q => q.call && !q.answered)); },
    get pending() { return queue.filter(q => q.call && !q.answered).length; },
    dispose() { clearInterval(ringT); wrap.remove(); }
  };
}
