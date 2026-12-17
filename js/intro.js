// Motion graphic d'entrada i fons animat de la pantalla de títol (canvas 2D, sense dependències).
// Intro (≈9 s): sismograma → la trama de l'Eixample es dibuixa des de l'epicentre → ones → títol.
// Es pot saltar (tecla, clic o botó) i, amb «reduir moviment», no es reprodueix.
const Y = '#f2e800', OR = '#ff6a13', BLUE = '#2f7bff';
const MQ = matchMedia('(prefers-reduced-motion: reduce)');
export const reducedMotion = () => MQ.matches || document.documentElement.classList.contains('no-motion');

/** Trama de l'Eixample (illes amb xamfrans) girada 45°, com al plànol real. */
function makeGrid(w, h) {
  const cell = Math.max(46, Math.min(w, h) / 11), blocks = [];
  const cx = w * .58, cy = h * .52, n = Math.ceil(Math.hypot(w, h) / cell) + 2;
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    const lx = i * cell, ly = j * cell, a = Math.PI / 4;
    const x = cx + lx * Math.cos(a) - ly * Math.sin(a), y = cy + lx * Math.sin(a) + ly * Math.cos(a);
    if (x < -cell || x > w + cell || y < -cell || y > h + cell) continue;
    blocks.push({ x, y, d: Math.hypot(x - cx, y - cy), seed: (i * 73856093 ^ j * 19349663) >>> 0 });
  }
  return { cell, blocks, cx, cy, beacons: [[-2, -1], [1, 2], [-1, 3], [2, -2], [-3, 1]].map(([i, j]) => { const a = Math.PI / 4, lx = (i + .5) * cell, ly = (j + .5) * cell; return { x: cx + lx * Math.cos(a) - ly * Math.sin(a), y: cy + lx * Math.sin(a) + ly * Math.cos(a), ph: Math.random() * 6 }; }) };
}
function drawBlock(g, b, s, alpha, damaged) {
  const h = s * .36, c = s * .1;
  g.save(); g.translate(b.x, b.y); g.rotate(Math.PI / 4);
  g.beginPath(); g.moveTo(-h + c, -h); g.lineTo(h - c, -h); g.lineTo(h, -h + c); g.lineTo(h, h - c); g.lineTo(h - c, h); g.lineTo(-h + c, h); g.lineTo(-h, h - c); g.lineTo(-h, -h + c); g.closePath();
  g.fillStyle = damaged ? `rgba(255,106,19,${alpha * .22})` : `rgba(52,68,98,${alpha * .75})`; g.fill();
  g.strokeStyle = damaged ? `rgba(255,106,19,${alpha * .85})` : `rgba(150,175,220,${alpha * .45})`; g.lineWidth = 1; g.stroke();
  g.restore();
}

/** Fons animat del títol: trama, balises que palpiten, ones ocasionals i pols. Retorna {stop}. */
export function mapBackdrop(canvas) {
  const g = canvas.getContext('2d'); let W = 0, H = 0, grid = null, raf = 0, t0 = performance.now();
  const dust = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), s: .3 + Math.random() * 1.2, v: .002 + Math.random() * .006 }));
  const size = () => { const r = devicePixelRatio > 1 ? 1.5 : 1; W = canvas.width = Math.max(1, canvas.clientWidth * r); H = canvas.height = Math.max(1, canvas.clientHeight * r); grid = makeGrid(W, H); if (reducedMotion()) draw(0); };
  const draw = now => {
    const t = Math.max(0, (now - t0) / 1000), still = reducedMotion();
    g.fillStyle = '#0a0e15'; g.fillRect(0, 0, W, H);
    const drift = still ? 0 : Math.sin(t * .05) * 14;
    g.save(); g.translate(drift, drift * .4);
    grid.blocks.forEach(b => drawBlock(g, b, grid.cell, Math.max(.15, 1 - b.d / (Math.max(W, H) * .75)), b.seed % 17 === 0));
    // Ona des de l'epicentre cada 7 s
    if (!still) { const k = (t % 7) / 7; g.strokeStyle = `rgba(242,232,0,${.35 * (1 - k)})`; g.lineWidth = 2; g.beginPath(); g.arc(grid.cx, grid.cy, k * Math.max(W, H) * .7, 0, 7); g.stroke(); }
    grid.beacons.forEach(b => { const p = still ? .5 : (Math.sin(t * 2.4 + b.ph) + 1) / 2; g.fillStyle = `rgba(255,106,19,${.25 + .35 * p})`; g.beginPath(); g.arc(b.x, b.y, 10 + p * 10, 0, 7); g.fill(); g.fillStyle = OR; g.beginPath(); g.arc(b.x, b.y, 4, 0, 7); g.fill(); });
    g.fillStyle = Y; g.beginPath(); g.arc(grid.cx, grid.cy, 5, 0, 7); g.fill();
    g.restore();
    dust.forEach(d => { if (!still) { d.y -= d.v * .2; d.x += d.v * .3; if (d.y < 0) d.y = 1; if (d.x > 1) d.x = 0; } g.fillStyle = 'rgba(220,210,190,.18)'; g.fillRect(d.x * W, d.y * H, d.s * 2, d.s * 2); });
    // Vinyeta
    const v = g.createRadialGradient(W * .5, H * .5, Math.min(W, H) * .25, W * .5, H * .5, Math.max(W, H) * .75); v.addColorStop(0, 'rgba(10,14,21,0)'); v.addColorStop(1, 'rgba(5,7,11,.8)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
  };
  // Amb «reduir moviment» es dibuixa un sol fotograma (i en canviar la mida); si no, bucle d'animació.
  const loop = now => { draw(now); raf = requestAnimationFrame(loop); };
  const start = () => { cancelAnimationFrame(raf); if (reducedMotion()) draw(0); else raf = requestAnimationFrame(loop); };
  const ro = new ResizeObserver(size); ro.observe(canvas); size(); draw(performance.now());
  start(); MQ.addEventListener('change', start); addEventListener('rbcn-motion', start);
  return { stop() { cancelAnimationFrame(raf); ro.disconnect(); MQ.removeEventListener('change', start); removeEventListener('rbcn-motion', start); } };
}

/** Motion graphic d'entrada. Es resol quan acaba o quan es salta. */
export function playIntro(root = document.body) {
  return new Promise(resolve => {
    if (reducedMotion()) return resolve('reduced');
    const el = document.createElement('div');
    el.className = 'intro-mg'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Introducció animada');
    el.innerHTML = `<canvas aria-hidden="true"></canvas>
      <div class="intro-title" aria-hidden="true"><p class="i-kicker">06:42 · Terratrèmol M6,1 · SISMICAT activat</p><h1><span>Rèplica</span><span class="bcn">BCN</span></h1><p class="i-band"></p><p class="i-sub">Hora + 6 · entres de torn a la unitat SVB Glòries 1</p></div>
      <button class="i-skip">Salta la intro <kbd>Esc</kbd></button>
      <p class="sr-only" aria-live="polite"></p>`;
    root.appendChild(el);
    const app = document.getElementById('app'); app && (app.inert = true); // el contingut de darrere no rep el focus
    const cv = el.querySelector('canvas'), g = cv.getContext('2d');
    const r = devicePixelRatio > 1 ? 1.5 : 1; let W = cv.width = innerWidth * r, H = cv.height = innerHeight * r;
    const grid = makeGrid(W, H), T = 9.2; let raf = 0, done = false; const t0 = performance.now();
    const ease = x => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
    const finish = why => { if (done) return; done = true; cancelAnimationFrame(raf); removeEventListener('keydown', key); el.classList.add('out'); const app = document.getElementById('app'); app && (app.inert = false); setTimeout(() => { el.remove(); resolve(why); }, 650); };
    const key = e => { if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Shift' || /^F\d+$/.test(e.key)) return; if (e.key === 'Tab') { e.preventDefault(); el.querySelector('.i-skip').focus(); return; } e.preventDefault(); finish('skip'); };
    addEventListener('keydown', key); el.addEventListener('click', () => finish('skip'));
    const frame = now => {
      const t = Math.max(0, (now - t0) / 1000);
      g.fillStyle = '#05070b'; g.fillRect(0, 0, W, H);
      // 1 · Sismograma (0–3 s)
      if (t < 3.4) {
        const k = ease(t / 1.4), quake = t > 1.1 ? Math.sin(Math.min(1, (t - 1.1) / 1.2) * Math.PI) : 0, fade = t > 2.8 ? 1 - (t - 2.8) / .6 : 1;
        g.strokeStyle = `rgba(242,232,0,${fade})`; g.lineWidth = 2.2 * r; g.beginPath();
        for (let x = 0; x <= W * k; x += 2) {
          const u = x / W, env = Math.exp(-Math.pow((u - .58) / .13, 2)) * quake;           // paquet d'ones del sisme
          const hsh = Math.sin(x * 12.9898 + Math.floor(t * 24) * 78.233) * 43758.5453, rnd = (hsh - Math.floor(hsh)) * 2 - 1;
          const n = rnd * (1.5 + env * H * .2) + Math.sin(x * .09) * env * H * .05;
          x ? g.lineTo(x, H / 2 + n) : g.moveTo(x, H / 2 + n);
        }
        g.stroke();
        el.style.transform = quake > .2 ? `translate(${(Math.random() - .5) * 10 * quake}px, ${(Math.random() - .5) * 10 * quake}px)` : '';
      } else el.style.transform = '';
      // 2 · Trama de l'Eixample des de l'epicentre (2.6–6 s) + ones
      if (t > 2.6) {
        const front = (t - 2.6) * Math.max(W, H) * .32;
        grid.blocks.forEach(b => { if (b.d < front) drawBlock(g, b, grid.cell, Math.min(1, (front - b.d) / 160) * Math.max(.2, 1 - b.d / (Math.max(W, H) * .8)), b.seed % 17 === 0); });
        for (let k = 0; k < 3; k++) { const p = ((t - 2.6) - k * .7) / 2.6; if (p > 0 && p < 1) { g.strokeStyle = `rgba(${k ? '255,106,19' : '242,232,0'},${.6 * (1 - p)})`; g.lineWidth = 2 * r; g.beginPath(); g.arc(grid.cx, grid.cy, ease(p) * Math.max(W, H) * .6, 0, 7); g.stroke(); } }
        g.fillStyle = Y; g.beginPath(); g.arc(grid.cx, grid.cy, 5 * r, 0, 7); g.fill();
        if (t > 4.2) grid.beacons.forEach((b, i) => { const p = Math.min(1, (t - 4.2 - i * .18) / .4); if (p > 0) { g.fillStyle = `rgba(255,106,19,${.3 * p})`; g.beginPath(); g.arc(b.x, b.y, 16 * p * r, 0, 7); g.fill(); g.fillStyle = OR; g.beginPath(); g.arc(b.x, b.y, 4 * r, 0, 7); g.fill(); } });
        const v = g.createRadialGradient(W * .5, H * .5, Math.min(W, H) * .2, W * .5, H * .5, Math.max(W, H) * .72); v.addColorStop(0, 'rgba(5,7,11,0)'); v.addColorStop(1, 'rgba(5,7,11,.95)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
      }
      // 3 · Títol (5.2 s): classes CSS fan la revelació
      if (t > 5.0) el.classList.add('show-title');
      if (t > 6.6) el.classList.add('show-sub');
      if (t >= T) return finish('end');
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    el.querySelector('.i-skip').focus({ preventScroll: true });
    setTimeout(() => { const lr = el.querySelector('[aria-live]'); if (lr) lr.textContent = 'Introducció animada: terratrèmol a Barcelona. Prem qualsevol tecla o el botó per saltar-la.'; }, 300);
  });
}
