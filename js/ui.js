// Utilitats de DOM: selectors, escapament, icones, diàlegs i avisos.
import { ICONS } from './icons.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function ic(name, cls = '') {
  const p = ICONS[name] || ICONS['info-circle'];
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
}

let stack = [];
/** Diàleg modal accessible. Retorna {el, close}. */
export function dialog(title, html, { wide = false, onClose, closable = true, cls = '' } = {}) {
  const lastFocus = document.activeElement;
  const wrap = document.createElement('div');
  wrap.className = 'modal';
  wrap.innerHTML = `<div class="dlg${wide ? ' wide' : ''} ${cls}" role="dialog" aria-modal="true" aria-labelledby="dlgT${stack.length}">
    <header><h2 id="dlgT${stack.length}">${title}</h2>${closable ? `<button class="iconbtn" data-close aria-label="Tanca">${ic('x')}</button>` : ''}</header>
    <div class="dlg-body">${html}</div></div>`;
  document.body.appendChild(wrap);
  document.body.classList.add('has-modal');
  let done = false;
  const close = (why) => {
    if (done) return; done = true;
    wrap.remove(); stack = stack.filter(x => x !== close);
    if (!stack.length) document.body.classList.remove('has-modal');
    document.removeEventListener('keydown', onKey);
    onClose && onClose(why); lastFocus && lastFocus.focus && lastFocus.focus({ preventScroll: true });
  };
  stack.push(close);
  const onKey = e => { if (e.key === 'Escape' && closable && stack[stack.length - 1] === close) close('esc'); };
  document.addEventListener('keydown', onKey);
  wrap.addEventListener('click', e => { if (closable && (e.target === wrap || e.target.closest('[data-close]'))) close('x'); });
  setTimeout(() => (wrap.querySelector('.dlg-body [autofocus]') || wrap.querySelector('[data-close]') || wrap.querySelector('button'))?.focus(), 30);
  return { el: wrap, close };
}

export function toast(html, kind = '') {
  const host = document.getElementById('toasts') || document.body;
  const t = document.createElement('div');
  t.className = `toast ${kind}`; t.setAttribute('role', 'status'); t.innerHTML = html;
  host.appendChild(t);
  setTimeout(() => t.classList.add('out'), 2800); setTimeout(() => t.remove(), 3400);
}

export const fmtClock = sec => { const m = Math.floor(sec / 60), s = Math.floor(sec % 60); return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`; };
