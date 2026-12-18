// Textures PBR de Poly Haven (CC0, 1k) i cel HDR. Es carreguen abans de construir la ciutat.
import * as THREE from 'three';
import { HDRLoader } from '../../vendor/addons/loaders/HDRLoader.js';

const T = './assets/tex/';
const SETS = ['asphalt_02', 'hexagonal_concrete_paving', 'clay_roof_tiles', 'rubble', 'damaged_plaster', 'beige_wall_001', 'yellow_plaster', 'white_stucco'];
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });

/** Precàrrega d'imatges (sense WebGL). Retorna {img:{set:{diff,nor,rough}}, hdr}. */
export async function preloadAssets(onProgress = () => {}) {
  const img = {}; let n = 0; const total = SETS.length * 3 + 1;
  await Promise.all(SETS.map(async s => {
    img[s] = {};
    await Promise.all(['diff', 'nor', 'rough'].map(async k => { try { img[s][k] = await loadImg(`${T}${s}_${k}.jpg`); } catch { img[s][k] = null; } onProgress(++n / total); }));
  }));
  let hdr = null;
  try { hdr = await new HDRLoader().loadAsync(`${T}sky_1k.hdr`); } catch { hdr = null; }
  onProgress(1);
  return { img, hdr };
}

/** Fàbrica de materials a partir de les imatges precarregades. */
export function makeMaterials(assets, renderer, quality = 'mid') {
  const pbr = quality !== 'low' && assets;
  const tex = (im, { srgb = false, rep = [1, 1] } = {}) => {
    if (!im) return null;
    const t = new THREE.Texture(im); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep);
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const set = (name, rep, extra = {}) => {
    const I = assets?.img?.[name] || {};
    if (!pbr) return new THREE.MeshLambertMaterial({ map: tex(I.diff, { srgb: true, rep }), ...extra });
    return new THREE.MeshStandardMaterial({ map: tex(I.diff, { srgb: true, rep }), normalMap: tex(I.nor, { rep }), roughnessMap: tex(I.rough, { rep }), roughness: 1, metalness: 0, ...extra });
  };
  // Entorn (il·luminació d'imatge) a partir del HDR.
  let env = null;
  if (pbr && assets.hdr) { const pm = new THREE.PMREMGenerator(renderer); assets.hdr.mapping = THREE.EquirectangularReflectionMapping; env = pm.fromEquirectangular(assets.hdr).texture; pm.dispose(); }
  return {
    env, pbr,
    asphalt: set('asphalt_02', [1, 1]),
    paving: set('hexagonal_concrete_paving', [1, 1]),
    roof: set('clay_roof_tiles', [1, 1]),
    rubble: set('rubble', [1, 1], { color: '#a3a19b' }),
    damaged: set('damaged_plaster', [1, 1]),
    plasterImg: ['beige_wall_001', 'yellow_plaster', 'white_stucco'].map(k => assets?.img?.[k]?.diff).filter(Boolean),
    plasterNor: ['beige_wall_001', 'yellow_plaster', 'white_stucco'].map(k => assets?.img?.[k]?.nor ? tex(assets.img[k].nor) : null)
  };
}

/* ===================== Textures procedurals de la ciutat (canvas, sense fitxers) ===================== */
// Tots els noms de botigues són inventats (sense marques reals). Rètols en català.

export function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const noise = (g, x, y, w, h, r, n, a = .06, s = 2) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(0,0,0,${r() * a})`; g.fillRect(x + r() * w, y + r() * h, s, s); } };
function crack(g, r, x, y, len, ang, wdt = 1.3) {
  g.strokeStyle = 'rgba(35,28,24,.85)'; g.lineWidth = wdt; g.beginPath(); g.moveTo(x, y);
  for (let k = 0; k < len; k++) {
    x += Math.cos(ang) * 7 + (r() - .5) * 6; y += Math.sin(ang) * 7 + (r() - .5) * 6; g.lineTo(x, y);
    if (r() < .18 && wdt > .6) { g.stroke(); crack(g, r, x, y, len / 3 | 0, ang + (r() - .5) * 1.6, wdt * .6); g.strokeStyle = 'rgba(35,28,24,.85)'; g.lineWidth = wdt; g.beginPath(); g.moveTo(x, y); }
  }
  g.stroke();
}

/* Façanes: rajola de 2 obertures-unitat × 2 plantes (24 m × 6,4 m) en un canvas de 1024 × 288.
   Estils: 'modern' (Eixample amb balcons), 'cracked' (Eixample esquerdat), 'block' (bloc dels 70), 'office' (mur cortina). */
export const FACADE_STYLES = [
  { style: 'modern', base: '#c9b79c' }, { style: 'modern', base: '#d6c3a5' }, { style: 'modern', base: '#bfa98a' },
  { style: 'modern', base: '#d9c9ae' }, { style: 'modern', base: '#c4a585', galeria: true },
  { style: 'cracked', base: '#cdb99a' }, { style: 'cracked', base: '#b8a284' },
  { style: 'block', base: '#9c5a3c', brick: true }, { style: 'block', base: '#b9b2a6' },
  { style: 'office', base: '#3d5566' }, { style: 'office', base: '#4a5d58' }
];
export function facadeStyleTex(st, r, plaster) {
  return canvasTex(1024, 288, (g, W, Hh) => {
    g.fillStyle = st.base; g.fillRect(0, 0, W, Hh);
    if (st.style === 'office') return officeTile(g, W, Hh, st, r);
    if (plaster && st.style !== 'block') { g.globalCompositeOperation = 'multiply'; g.globalAlpha = .85; const sx = r() * Math.max(1, plaster.width - 680); g.drawImage(plaster, sx, 0, 680, 192, 0, 0, W, Hh); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    else noise(g, 0, 0, W, Hh, r, 5000, .05);
    g.save(); g.scale(2, 2); const w = W / 2, h = Hh / 2; // coordenades lògiques: 512 × 144 (cada planta 72)
    for (let fl = 0; fl < 2; fl++) {
      const y0 = fl * 72;
      if (st.style === 'block') blockFloor(g, w, y0, st, r); else modernFloor(g, w, y0, st, r);
    }
    if (st.style === 'cracked') {
      for (let k = 0; k < 5; k++) crack(g, r, r() * w, r() * h, 10 + r() * 10, r() * Math.PI * 2, 1.4);
      for (let k = 0; k < 3; k++) { // arrebossat caigut: es veu el maó
        const x = r() * (w - 40), y = r() * (h - 25), pw = 18 + r() * 30, ph = 10 + r() * 14;
        g.fillStyle = '#9a5b42'; g.beginPath(); g.moveTo(x, y + ph * .3); g.lineTo(x + pw * .4, y); g.lineTo(x + pw, y + ph * .2); g.lineTo(x + pw * .8, y + ph); g.lineTo(x + pw * .1, y + ph * .9); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(60,30,20,.6)'; g.lineWidth = .6; for (let b = 0; b < ph; b += 3) { g.beginPath(); g.moveTo(x, y + b); g.lineTo(x + pw, y + b); g.stroke(); }
      }
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(90,80,70,0)'); gr.addColorStop(1, 'rgba(90,80,70,.25)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }
    g.restore();
  });
}
function modernFloor(g, w, y0, st, r) {
  g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, y0 + 66, w, 3); // imposta
  for (let k = 0; k < 8; k++) {
    const x = 14 + k * 64, open = r() < .25;
    if (st.galeria && k % 4 === 1) { // galeria tancada (tribuna) de fusta i vidre
      g.fillStyle = '#5b3b26'; g.fillRect(x - 6, y0 + 10, 110, 56); g.fillStyle = '#7d9aa8';
      for (let p = 0; p < 6; p++) g.fillRect(x - 2 + p * 18, y0 + 14, 14, 30);
      g.fillStyle = '#4a2f1e'; g.fillRect(x - 8, y0 + 46, 114, 6); k++; continue;
    }
    g.fillStyle = '#2a2f38'; g.fillRect(x, y0 + 14, 34, 46);                // obertura
    g.fillStyle = open ? '#4b5260' : (r() < .5 ? '#6f8a6a' : '#8a6f52'); // persiana de llibret
    g.fillRect(x + 2, y0 + 16, 30, open ? 14 : 42);
    if (!open) { g.fillStyle = 'rgba(0,0,0,.18)'; for (let b = 0; b < 40; b += 4) g.fillRect(x + 2, y0 + 17 + b, 30, 1); g.fillRect(x + 16.5, y0 + 16, 1, 42); }
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x - 4, y0 + 58, 42, 4);       // balcó
    g.fillStyle = '#3b3b3b'; for (let b = 0; b < 8; b++) g.fillRect(x - 3 + b * 5.3, y0 + 50, 1.4, 8);
    g.fillRect(x - 4, y0 + 49, 42, 1.5);
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x - 2, y0 + 11, 38, 2); // llinda
    if (r() < .12) { g.fillStyle = r() < .5 ? '#c94f3d' : '#e9e4d8'; g.fillRect(x + 1, y0 + 51, 32, 6); } // roba estesa / bandera
  }
}
function blockFloor(g, w, y0, st, r) {
  if (st.brick) { g.strokeStyle = 'rgba(60,30,20,.35)'; g.lineWidth = .5; for (let y = y0; y < y0 + 72; y += 3) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }
  else { g.strokeStyle = 'rgba(0,0,0,.08)'; g.lineWidth = .5; for (let x = 0; x < w; x += 4) { g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y0 + 72); g.stroke(); } }
  // Finestra corredissa en banda horitzontal
  g.fillStyle = '#d7d9db'; g.fillRect(6, y0 + 16, w - 12, 32);
  for (let x = 8; x < w - 8; x += 40) {
    g.fillStyle = '#25303a'; g.fillRect(x, y0 + 18, 36, 28);
    const down = r() * 26; g.fillStyle = r() < .5 ? '#c9c2b0' : '#a9b3b8'; g.fillRect(x, y0 + 18, 36, down); // persiana enrotllable
    g.fillStyle = 'rgba(0,0,0,.15)'; for (let b = 0; b < down; b += 2.5) g.fillRect(x, y0 + 18 + b, 36, .6);
    g.fillStyle = '#bfc3c6'; g.fillRect(x + 17, y0 + 18, 1.5, 28);
  }
  // Balconada d'obra amb barana
  g.fillStyle = st.brick ? '#c9c2b4' : '#8f8a80'; g.fillRect(0, y0 + 50, w, 16);
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, y0 + 66, w, 3);
  for (let k = 0; k < 3; k++) if (r() < .6) { const x = 20 + r() * (w - 60); g.fillStyle = '#e8e8e6'; g.fillRect(x, y0 + 52, 22, 12); g.fillStyle = '#9ea3a6'; for (let b = 0; b < 4; b++) g.fillRect(x + 3 + b * 4.5, y0 + 54, 2, 8); } // aire condicionat
}
function officeTile(g, W, Hh, st, r) {
  const fh = Hh / 2;
  for (let fl = 0; fl < 2; fl++) {
    const y0 = fl * fh;
    g.fillStyle = '#2b3036'; g.fillRect(0, y0 + fh - 26, W, 26); // forjat (spandrel)
    for (let x = 0; x < W; x += 64) {
      const gr = g.createLinearGradient(x, y0, x + 64, y0 + fh); const c = new THREE.Color(st.base).offsetHSL(0, 0, (r() - .5) * .06);
      gr.addColorStop(0, '#' + c.clone().offsetHSL(0, -.05, .25).getHexString()); gr.addColorStop(.55, '#' + c.getHexString()); gr.addColorStop(1, '#' + c.clone().offsetHSL(0, 0, -.12).getHexString());
      g.fillStyle = gr; g.fillRect(x, y0, 64, fh - 26);
      if (r() < .25) { g.fillStyle = 'rgba(230,230,225,.55)'; g.fillRect(x + 4, y0 + 4, 56, (fh - 34) * r()); } // estors
      if (r() < .07) { // vidre trencat
        g.fillStyle = '#0d1014'; g.beginPath(); g.moveTo(x + 8, y0 + 10); for (let k = 0; k < 9; k++) g.lineTo(x + 8 + r() * 48, y0 + 8 + r() * (fh - 40)); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1; for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(x + 32, y0 + fh / 2 - 13); g.lineTo(x + r() * 64, y0 + r() * (fh - 26)); g.stroke(); }
      }
      g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.moveTo(x + 10, y0); g.lineTo(x + 30, y0); g.lineTo(x + 4, y0 + fh - 26); g.lineTo(x, y0 + fh - 26); g.fill(); // reflex
      g.fillStyle = '#9aa3aa'; g.fillRect(x, y0, 3, fh); // muntant
    }
    g.fillStyle = '#9aa3aa'; g.fillRect(0, y0 + fh - 28, W, 3);
  }
}

/* Aparadors de planta baixa: 3 atles de 1024² amb 10 cel·les (512 × 204) cadascun. */
export const SHOPS = [
  { id: 'burger', name: 'BURGER GLÒRIES', sub: 'Hamburgueses · Patates', bg: '#7a1f12', fg: '#ffd23f', awn: '#b3261e', prod: ['#e0a030', '#7a3b12', '#3f8f3a'], icon: 'burger' },
  { id: 'kebab', name: 'KEBAB SAGRADA', sub: 'Döner · Falafel · Pizza', bg: '#14532d', fg: '#ffffff', awn: '#1e7a3c', prod: ['#c0392b', '#e6b85c', '#f2e3c6'] },
  { id: 'moda', name: 'MODA EIXAMPLE', sub: 'Nova col·lecció', bg: '#141414', fg: '#f4f1ea', serif: true, awn: '#2a2a2a', prod: ['#d8c3a5', '#8e2b3a', '#2c3e50', '#e8e8e8'], mannequin: true },
  { id: 'esports', name: 'ESPORTS MARINA', sub: 'Running · Bàsquet · Pàdel', bg: '#0d47a1', fg: '#ffffff', awn: '#1565c0', prod: ['#ff6f00', '#ffffff', '#212121', '#00acc1'] },
  { id: 'mobils', name: 'MÒBILS 24h', sub: 'Reparació · Accessoris', bg: '#4a148c', fg: '#7cf7ff', awn: '#6a1b9a', prod: ['#222222', '#444444', '#90caf9'] },
  { id: 'super', name: 'SUPERMERCAT PROXIM', sub: 'Obert de 9 a 21 h', bg: '#2e7d32', fg: '#fff59d', awn: '#ef6c00', prod: ['#ef5350', '#ffca28', '#66bb6a', '#42a5f5', '#ffffff'] },
  { id: 'farmacia', name: 'FARMÀCIA', sub: 'Servei de guàrdia', bg: '#0b3d2e', fg: '#ffffff', cross: true, awn: '#1b5e20', prod: ['#ffffff', '#81c784', '#e3f2fd'] },
  { id: 'forn', name: 'FORN DE PA CAL ROVIRA', sub: 'Pa · Coques · Cafè', bg: '#5d3a1a', fg: '#f7e7c6', serif: true, awn: '#8d5524', prod: ['#c68642', '#e0ac69', '#a0522d'] },
  { id: 'bar', name: 'BAR CAFÈ ROSSELLÓ', sub: 'Esmorzars · Menú del dia', bg: '#7b1e2b', fg: '#ffe9c4', serif: true, awn: '#a12c3a', prod: ['#6d4c41', '#fbe9e7', '#3e2723'] },
  { id: 'banc', name: 'BANC QUADRAT', sub: 'Oficina i caixer', bg: '#0f2a4a', fg: '#ffffff', awn: null, atm: true },
  { id: 'oficines', name: 'OFICINES', sub: 'Gestoria · Assessoria', bg: '#455a64', fg: '#ffffff', awn: null, office: true },
  { id: 'ferreteria', name: 'FERRETERIA PADILLA', sub: 'Eines · Pintura · Claus', bg: '#e65100', fg: '#1d1d1d', awn: '#ef6c00', prod: ['#9e9e9e', '#d32f2f', '#fbc02d', '#455a64'] }
];
const EXTRA = ['portal', 'portal2', 'lloga', 'shutter', 'shutter2', 'tancat'];
/** Llista de cel·les: {kind, shop?, damaged, atlas, u0,u1,v0,v1}. */
export function shopAtlases(r) {
  const cells = [...SHOPS.map(s => ({ kind: 'shop', shop: s, damaged: false })), ...SHOPS.map(s => ({ kind: 'shop', shop: s, damaged: true })), ...EXTRA.map(k => ({ kind: k, damaged: k === 'tancat' }))];
  const CW = 512, CH = 204, texs = [];
  for (let a = 0; a * 10 < cells.length; a++) {
    texs.push(canvasTex(1024, 1024, g => {
      g.fillStyle = '#b9ad9a'; g.fillRect(0, 0, 1024, 1024);
      for (let k = 0; k < 10; k++) {
        const cell = cells[a * 10 + k]; if (!cell) break;
        const x0 = (k % 2) * CW, y0 = Math.floor(k / 2) * CH;
        g.save(); g.beginPath(); g.rect(x0, y0, CW, CH); g.clip(); drawCell(g, x0, y0, CW, CH, cell, r); g.restore();
        const ins = 3;
        Object.assign(cell, { atlas: a, u0: (x0 + ins) / 1024, u1: (x0 + CW - ins) / 1024, v1: 1 - (y0 + ins) / 1024, v0: 1 - (y0 + CH - ins) / 1024 });
      }
    }, false));
  }
  texs.forEach(t => { t.anisotropy = 8; });
  return { cells, texs };
}
function fitText(g, txt, maxW, size, font) { let s = size; do { g.font = `bold ${s}px ${font}`; s -= 1; } while (g.measureText(txt).width > maxW && s > 10); }
function drawCell(g, x0, y0, W, H, cell, r) {
  // Paret de pedra
  g.fillStyle = '#c2b6a3'; g.fillRect(x0, y0, W, H); noise(g, x0, y0, W, H, r, 900, .07);
  g.fillStyle = 'rgba(0,0,0,.12)'; for (let y = y0 + 20; y < y0 + H; y += 22) g.fillRect(x0, y, W, 1);
  const k = cell.kind;
  if (k === 'portal' || k === 'portal2') {
    const dc = k === 'portal' ? '#5a3a22' : '#2f4a3a', dx = x0 + W / 2 - 70;
    g.fillStyle = '#8d8270'; g.fillRect(dx - 12, y0 + 22, 164, H - 22);
    g.fillStyle = '#2b3138'; g.beginPath(); g.moveTo(dx, y0 + 70); g.arc(dx + 70, y0 + 70, 70, Math.PI, 0); g.lineTo(dx + 140, y0 + H); g.lineTo(dx, y0 + H); g.fill();
    g.fillStyle = '#7d9aa8'; g.beginPath(); g.moveTo(dx + 8, y0 + 70); g.arc(dx + 70, y0 + 70, 62, Math.PI, 0); g.closePath(); g.fill();
    g.strokeStyle = '#2b3138'; g.lineWidth = 3; for (let a = 1; a < 6; a++) { g.beginPath(); g.moveTo(dx + 70, y0 + 70); g.lineTo(dx + 70 - Math.cos(a / 6 * Math.PI) * 62, y0 + 70 - Math.sin(a / 6 * Math.PI) * 62); g.stroke(); }
    g.fillStyle = dc; g.fillRect(dx + 6, y0 + 74, 62, H - 76); g.fillRect(dx + 72, y0 + 74, 62, H - 76);
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2; for (const px of [dx + 14, dx + 80]) { g.strokeRect(px, y0 + 84, 46, 40); g.strokeRect(px, y0 + 132, 46, 56); }
    g.fillStyle = '#c9a54a'; g.fillRect(dx + 62, y0 + 130, 4, 14); g.fillRect(dx + 74, y0 + 130, 4, 14);
    g.fillStyle = '#e9e4d6'; g.fillRect(dx + 160, y0 + 90, 34, 22); g.fillStyle = '#1d2a44'; g.font = 'bold 16px sans-serif'; g.fillText(String(100 + Math.floor(r() * 300)), dx + 162, y0 + 107);
    return;
  }
  // Rètol (fris)
  const s = cell.shop;
  const fasc = () => {
    if (!s) return;
    g.save();
    if (cell.damaged) { g.translate(x0 + 14, y0 + 12); g.rotate(-.05 + r() * .02); g.translate(-x0 - 14, -y0 - 12); }
    g.fillStyle = s.bg; g.fillRect(x0 + 12, y0 + 10, W - 24, 48);
    g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 2; g.strokeRect(x0 + 16, y0 + 14, W - 32, 40);
    let tx = x0 + 30;
    if (s.cross) { cross(g, x0 + 44, y0 + 34, 30, '#35d046'); tx = x0 + 70; }
    if (s.icon === 'burger') { burger(g, x0 + 44, y0 + 34); tx = x0 + 70; }
    fitText(g, s.name, x0 + W - 30 - tx, 34, s.serif ? 'Georgia, serif' : 'DM Sans, Arial, sans-serif');
    g.fillStyle = s.fg; g.textBaseline = 'middle'; g.fillText(s.name, tx, y0 + 35);
    g.restore();
  };
  // Aparador
  const fx = x0 + 16, fy = y0 + 66, fw = W - 32, fh = H - 74;
  g.fillStyle = '#26292d'; g.fillRect(fx, fy, fw, fh);
  if (k === 'shutter' || k === 'shutter2') { fasc(); shutter(g, fx, fy, fw, fh, k === 'shutter2' ? '#5f7a63' : '#8d9196', r, 1); return; }
  const gx = fx + 6, gy = fy + 6, gw = fw - 12, gh = fh - 16;
  const gr = g.createLinearGradient(gx, gy, gx + gw * .6, gy + gh); gr.addColorStop(0, '#5f7886'); gr.addColorStop(.5, '#2c3b45'); gr.addColorStop(1, '#1b252c');
  g.fillStyle = gr; g.fillRect(gx, gy, gw, gh);
  const doorW = gw * .2, dX = gx + gw - doorW;
  if (k === 'lloga') {
    g.fillStyle = 'rgba(236,234,226,.88)'; g.fillRect(gx, gy, gw, gh);
    g.strokeStyle = 'rgba(160,150,140,.5)'; for (let i = 0; i < 30; i++) { g.beginPath(); const xx = gx + r() * gw; g.moveTo(xx, gy); g.lineTo(xx + 20, gy + gh); g.stroke(); }
    g.fillStyle = '#c62828'; g.fillRect(gx + gw / 2 - 90, gy + 24, 180, 64); g.fillStyle = '#fff'; g.font = 'bold 30px DM Sans, Arial, sans-serif'; g.textBaseline = 'middle'; g.fillText('ES LLOGA', gx + gw / 2 - 72, gy + 46);
    g.font = 'bold 15px DM Sans, Arial, sans-serif'; g.fillText('LOCAL 120 m²', gx + gw / 2 - 52, gy + 74);
    return;
  }
  // Productes
  if (s) {
    if (s.mannequin) for (let m = 0; m < 4; m++) { const mx = gx + 30 + m * 80; g.fillStyle = '#e8dccb'; g.beginPath(); g.arc(mx, gy + 30, 8, 0, 7); g.fill(); g.fillStyle = s.prod[m % s.prod.length]; g.beginPath(); g.moveTo(mx - 14, gy + 40); g.lineTo(mx + 14, gy + 40); g.lineTo(mx + 20, gy + 100); g.lineTo(mx - 20, gy + 100); g.fill(); }
    else if (s.office || s.atm) { g.fillStyle = 'rgba(220,224,228,.75)'; for (let y = gy + 4; y < gy + gh - 4; y += 6) g.fillRect(gx + 2, y, gw - doorW - 6, 3); }
    else if (s.prod) for (let sh = 0; sh < 3; sh++) {
      const yy = gy + 30 + sh * 30; g.fillStyle = 'rgba(200,200,200,.35)'; g.fillRect(gx + 6, yy + 18, gw - doorW - 14, 2);
      for (let xx = gx + 10; xx < dX - 16; xx += 9 + r() * 8) { g.fillStyle = s.prod[Math.floor(r() * s.prod.length)]; const ph = 8 + r() * 10; g.fillRect(xx, yy + 18 - ph, 6 + r() * 4, ph); }
    }
    if (s.atm) { g.fillStyle = '#9aa0a6'; g.fillRect(x0 + 2, fy + 20, 13, 40); g.fillStyle = '#4fc3f7'; g.fillRect(x0 + 4, fy + 24, 9, 9); }
    g.fillStyle = 'rgba(255,255,255,.85)'; fitText(g, s.sub, gw - doorW - 30, 17, 'DM Sans, Arial, sans-serif'); g.textBaseline = 'middle'; g.fillText(s.sub, gx + 14, gy + 14);
    if (s.cross) cross(g, gx + gw - doorW - 40, gy + 50, 22, '#35d046');
  }
  // Porta i reflexos
  g.fillStyle = '#16191c'; g.fillRect(dX - 3, gy, 4, gh); g.fillStyle = 'rgba(20,30,36,.65)'; g.fillRect(dX, gy, doorW, gh);
  g.fillStyle = '#b0b6bb'; g.fillRect(dX + 8, gy + gh / 2 - 12, 3, 24);
  g.fillStyle = 'rgba(255,255,255,.13)'; for (let i = 0; i < 3; i++) { const xx = gx + r() * gw; g.beginPath(); g.moveTo(xx, gy); g.lineTo(xx + 26, gy); g.lineTo(xx - 30, gy + gh); g.lineTo(xx - 52, gy + gh); g.fill(); }
  g.fillStyle = '#6f675c'; g.fillRect(fx, fy + fh - 10, fw, 10); // sòcol
  fasc();
  if (cell.damaged) {
    if (k === 'tancat') {
      shutter(g, fx, fy, fw, fh, '#8d9196', r, .55);
      g.fillStyle = '#f4f2ea'; g.fillRect(gx + 20, fy + 14, 150, 60); g.fillStyle = '#c62828'; g.font = 'bold 16px DM Sans, Arial, sans-serif'; g.fillText('TANCAT PER', gx + 30, fy + 34); g.fillText('EMERGÈNCIA', gx + 30, fy + 56);
    } else {
      // Vidre trencat
      const cx = gx + r() * (gw - doorW), cy = gy + gh * (.4 + r() * .4);
      g.fillStyle = '#0b0d10'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28, rr = 16 + r() * 34; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * .8); } g.closePath(); g.fill();
      g.strokeStyle = 'rgba(235,245,250,.75)'; g.lineWidth = 1.2; for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(cx, cy); const a = r() * 6.28; g.lineTo(cx + Math.cos(a) * (40 + r() * 120), cy + Math.sin(a) * (30 + r() * 60)); g.stroke(); }
      if (r() < .75) shutter(g, fx, fy, fw, fh, r() < .5 ? '#8d9196' : '#7a7f73', r, .3 + r() * .45);
    }
    for (let i = 0; i < 3; i++) crack(g, r, x0 + r() * W, y0 + r() * 60, 8, Math.PI * (.3 + r() * .4), 1.2);
    const dg = g.createLinearGradient(0, y0 + H - 60, 0, y0 + H); dg.addColorStop(0, 'rgba(160,140,115,0)'); dg.addColorStop(1, 'rgba(160,140,115,.55)'); g.fillStyle = dg; g.fillRect(x0, y0 + H - 60, W, 60);
  }
}
function shutter(g, x, y, w, h, col, r, frac) {
  const hh = h * frac, tilt = (r() - .5) * h * .25 * (frac < 1 ? 1 : 0);
  g.fillStyle = col; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w, y + hh - tilt); g.lineTo(x, y + hh + tilt); g.closePath(); g.fill();
  g.save(); g.clip();
  for (let b = y; b < y + h; b += 5) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x, b, w, 1); g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(x, b + 1, w, 1); }
  for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(40,30,20,.25)'; g.beginPath(); g.ellipse(x + r() * w, y + r() * hh, 10 + r() * 25, 4 + r() * 8, 0, 0, 7); g.fill(); } // cops i rovell
  g.restore();
  g.fillStyle = '#4a4d50'; g.fillRect(x, y + hh - tilt - 3, w, 3);
}
function cross(g, x, y, s, c) {
  const a = s / 3;
  g.fillStyle = '#ffffff'; g.fillRect(x - a / 2 - 2, y - s / 2 - 2, a + 4, s + 4); g.fillRect(x - s / 2 - 2, y - a / 2 - 2, s + 4, a + 4);
  g.fillStyle = c; g.fillRect(x - a / 2, y - s / 2, a, s); g.fillRect(x - s / 2, y - a / 2, s, a);
}
function burger(g, x, y) {
  g.fillStyle = '#f0a83a'; g.beginPath(); g.ellipse(x, y - 6, 16, 9, 0, Math.PI, 0); g.fill();
  g.fillStyle = '#4caf50'; g.fillRect(x - 17, y - 6, 34, 3); g.fillStyle = '#6d3b1f'; g.fillRect(x - 16, y - 3, 32, 6);
  g.fillStyle = '#f0a83a'; g.fillRect(x - 15, y + 3, 30, 6);
}

/* Senyals de trànsit (atles 512² de 4 × 4 cel·les amb transparència). */
export const SIGN = { stop: 0, yield: 1, noEntry: 2, crossing: 3, speed30: 4, noParking: 5, danger: 6, rubble: 7, detour: 8, bus: 9, pharmacy: 10, closed: 11 };
export function signAtlas() {
  const t = canvasTex(512, 512, g => {
    const C = 128, cell = (k, f) => { g.save(); g.translate((k % 4) * C + 64, Math.floor(k / 4) * C + 64); f(); g.restore(); };
    const poly = (n, rr, rot, fill, stroke, lw) => { g.beginPath(); for (let i = 0; i < n; i++) { const a = rot + i / n * Math.PI * 2; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); } };
    const circ = (rr, fill, stroke, lw) => { g.beginPath(); g.arc(0, 0, rr, 0, 7); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); } };
    const txt = (s, size, col, y = 0) => { g.fillStyle = col; g.font = `bold ${size}px DM Sans, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, 0, y); };
    const rect = (w, h, fill, stroke, lw = 6) => { g.fillStyle = fill; g.fillRect(-w / 2, -h / 2, w, h); if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.strokeRect(-w / 2 + lw / 2, -h / 2 + lw / 2, w - lw, h - lw); } };
    cell(0, () => { poly(8, 60, Math.PI / 8, '#ffffff'); poly(8, 54, Math.PI / 8, '#c62828'); txt('STOP', 34, '#fff'); });
    cell(1, () => { poly(3, 62, Math.PI / 2, '#c62828'); poly(3, 40, Math.PI / 2, '#ffffff'); });
    cell(2, () => { circ(60, '#c62828'); g.fillStyle = '#fff'; g.fillRect(-42, -10, 84, 20); });
    cell(3, () => { rect(118, 118, '#1565c0'); poly(3, 50, -Math.PI / 2, '#ffffff'); g.fillStyle = '#111'; g.beginPath(); g.arc(2, -16, 6, 0, 7); g.fill(); g.lineWidth = 6; g.strokeStyle = '#111'; g.beginPath(); g.moveTo(0, -8); g.lineTo(-4, 12); g.lineTo(-14, 26); g.moveTo(-4, 12); g.lineTo(8, 26); g.moveTo(-12, 0); g.lineTo(12, 4); g.stroke(); g.fillStyle = '#111'; for (let i = 0; i < 4; i++) g.fillRect(-30 + i * 16, 30, 10, 5); });
    cell(4, () => { circ(60, '#c62828'); circ(46, '#ffffff'); txt('30', 46, '#111', 2); });
    cell(5, () => { circ(60, '#c62828'); circ(46, '#1565c0'); g.strokeStyle = '#c62828'; g.lineWidth = 12; g.beginPath(); g.moveTo(-32, -32); g.lineTo(32, 32); g.stroke(); });
    cell(6, () => { poly(3, 62, -Math.PI / 2, '#c62828'); poly(3, 42, -Math.PI / 2, '#ffffff'); txt('!', 44, '#111', 8); });
    cell(7, () => { rect(124, 92, '#ffd600', '#111'); txt('PERILL', 26, '#111', -16); txt('ENDERROCS', 19, '#111', 16); });
    cell(8, () => { rect(124, 92, '#f57c00', '#111'); txt('DESVIAMENT', 17, '#111', -18); g.fillStyle = '#111'; g.beginPath(); g.moveTo(-34, 14); g.lineTo(20, 14); g.lineTo(20, 2); g.lineTo(42, 22); g.lineTo(20, 42); g.lineTo(20, 30); g.lineTo(-34, 30); g.fill(); });
    cell(9, () => { rect(110, 124, '#1565c0', '#ffffff', 5); txt('BUS', 40, '#fff', -26); g.fillStyle = '#fff'; g.fillRect(-36, 6, 72, 34); g.fillStyle = '#1565c0'; for (let i = 0; i < 3; i++) g.fillRect(-30 + i * 22, 12, 16, 12); g.beginPath(); g.arc(-22, 44, 7, 0, 7); g.arc(22, 44, 7, 0, 7); g.fillStyle = '#fff'; g.fill(); });
    cell(10, () => { rect(124, 124, '#0b3d2e'); cross(g, 0, 0, 96, '#35d046'); });
    cell(11, () => { rect(124, 70, '#ffffff', '#c62828', 10); txt('CARRER', 22, '#c62828', -12); txt('TALLAT', 22, '#c62828', 14); });
  }, false);
  return t;
}

/** Plaques de carrer (marbre blanc, lletra negra): atles 512² de 2 × 8 cel·les de 256 × 64. */
export function plateAtlas(names) {
  const cells = [];
  const t = canvasTex(512, 512, g => {
    names.forEach((n, k) => {
      const x = (k % 2) * 256, y = Math.floor(k / 2) * 64;
      g.fillStyle = '#efece4'; g.fillRect(x + 2, y + 2, 252, 60); g.strokeStyle = '#2b2b2b'; g.lineWidth = 3; g.strokeRect(x + 6, y + 6, 244, 52);
      fitText(g, n, 226, 30, 'Georgia, serif'); g.fillStyle = '#1a1a1a'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText(n, x + 128, y + 33);
      cells.push({ u0: (x + 3) / 512, u1: (x + 253) / 512, v1: 1 - (y + 3) / 512, v0: 1 - (y + 61) / 512 });
    });
  }, false);
  return { tex: t, cells };
}
export function smokeTex() {
  return canvasTex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(.5, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }, false);
}
