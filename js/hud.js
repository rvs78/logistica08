// Minimapa (canvas 2D) i registre de la ràdio.
import { P, COLS, ROWS, BLOCK, CHAMFER, GLORIES, HOSPITAL, RED_ZONE, VSTREETS, HSTREETS, SAGRADA } from '../data/scenario.js';
import { esc } from './ui.js';

const PAD = 14;
const W0 = GLORIES.x1 + PAD, Z0 = ROWS * P + 20;
export function minimap(canvas) {
  const g = canvas.getContext('2d');
  const base = document.createElement('canvas');
  let sc = 1;
  function sizeIt() {
    const w = canvas.clientWidth || 260, h = canvas.clientHeight || 200, dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = w * dpr; canvas.height = h * dpr; base.width = canvas.width; base.height = canvas.height;
    sc = Math.min(canvas.width / (W0 + 2 * PAD), canvas.height / (Z0 + 2 * PAD));
    drawBase();
  }
  const X = x => (x + PAD + 12) * sc, Z = z => (z + PAD + 12) * sc;
  function drawBase() {
    const b = base.getContext('2d');
    b.fillStyle = '#2a2f3a'; b.fillRect(0, 0, base.width, base.height);
    for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) {
      const cx = (i + .5) * P, cz = (j + .5) * P, h = BLOCK / 2, c = CHAMFER;
      b.fillStyle = i === SAGRADA.col && j === SAGRADA.row ? '#8c7b62' : '#59606e';
      b.beginPath();
      [[-h + c, -h], [h - c, -h], [h, -h + c], [h, h - c], [h - c, h], [-h + c, h], [-h, h - c], [-h, -h + c]].forEach(([dx, dz], k) => k ? b.lineTo(X(cx + dx), Z(cz + dz)) : b.moveTo(X(cx + dx), Z(cz + dz)));
      b.closePath(); b.fill();
    }
    b.fillStyle = '#3d4f3f'; b.fillRect(X(GLORIES.x0), Z(GLORIES.z0), (GLORIES.x1 - GLORIES.x0) * sc, (GLORIES.z1 - GLORIES.z0) * sc);
    // Zona vermella ratllada
    b.save(); b.beginPath(); b.rect(X(RED_ZONE.x0), Z(RED_ZONE.z0 - 4), (RED_ZONE.x1 - RED_ZONE.x0) * sc, (RED_ZONE.z1 - RED_ZONE.z0 + 8) * sc); b.clip();
    b.strokeStyle = '#e53935'; b.lineWidth = 2 * sc * 3; for (let k = -40; k < 200; k += 8) { b.beginPath(); b.moveTo(X(RED_ZONE.x0 + k * 1), Z(RED_ZONE.z0 - 10)); b.lineTo(X(RED_ZONE.x0 + k + 30), Z(RED_ZONE.z1 + 10)); b.stroke(); }
    b.restore();
    // Noms de carrer
    b.fillStyle = 'rgba(255,255,255,.55)'; b.font = `${Math.max(8, 9 * sc * 3.2)}px DM Sans, sans-serif`; b.textAlign = 'center';
    VSTREETS.forEach((n, i) => { if (i % 2 === 0) return; b.save(); b.translate(X(i * P), Z(-8)); b.fillText(n, 0, 0); b.restore(); }); // una de cada dues, perquè no se solapin
    b.textAlign = 'left';
    HSTREETS.forEach((n, j) => { if (j % 1 === 0) b.fillText(n, X(-10) + 2, Z(j * P) - 2); });
    // Hospital
    b.fillStyle = '#2e7d32'; b.beginPath(); b.arc(X(HOSPITAL.x), Z(HOSPITAL.z), 9 * sc * 3, 0, 7); b.fill();
    b.fillStyle = '#fff'; b.fillRect(X(HOSPITAL.x) - 2 * sc * 3, Z(HOSPITAL.z) - 6 * sc * 3, 4 * sc * 3, 12 * sc * 3); b.fillRect(X(HOSPITAL.x) - 6 * sc * 3, Z(HOSPITAL.z) - 2 * sc * 3, 12 * sc * 3, 4 * sc * 3);
  }
  const ro = new ResizeObserver(sizeIt); ro.observe(canvas); sizeIt();
  return {
    draw({ car, foot, incidents, route, t }) {
      g.drawImage(base, 0, 0);
      if (route && route.length > 1) {
        g.strokeStyle = '#4fc3ff'; g.lineWidth = Math.max(2.5, 3 * sc * 3); g.lineJoin = 'round'; g.setLineDash([]);
        g.beginPath(); route.forEach(([x, z], k) => k ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))); g.stroke();
      }
      incidents.forEach(i => {
        const pulse = 1 + .25 * Math.sin(t * 5);
        g.fillStyle = i.urgent ? '#ff5252' : '#ff9a3d'; g.strokeStyle = '#fff'; g.lineWidth = 1.5;
        g.beginPath(); g.arc(X(i.x), Z(i.z), 8 * sc * 3 * (i.sel ? pulse : 1), 0, 7); g.fill(); g.stroke();
        g.fillStyle = '#fff'; g.font = `bold ${Math.max(9, 10 * sc * 3)}px DM Sans`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i.n), X(i.x), Z(i.z) + .5);
      });
      if (foot) { g.fillStyle = '#d7f000'; g.strokeStyle = '#111'; g.lineWidth = 2; g.beginPath(); g.arc(X(foot.x), Z(foot.z), Math.max(4, 4.5 * sc * 3), 0, 7); g.fill(); g.stroke(); }
      g.save(); g.translate(X(car.x), Z(car.z)); g.rotate(-car.h + Math.PI);
      const s = Math.max(5, 7 * sc * 3); g.fillStyle = '#f2d21b'; g.strokeStyle = '#111'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(0, -s * 1.3); g.lineTo(s, s); g.lineTo(0, s * .5); g.lineTo(-s, s); g.closePath(); g.fill(); g.stroke(); g.restore();
    },
    dispose() { ro.disconnect(); }
  };
}

const WHO = { CECAT: 'cecat', CECOS: 'cecos', 'PMA Glòries': 'pma', SEM: 'cecos', 'Company/a': 'mate', Companya: 'mate', Víctima: 'vict', Tu: 'me' };
export function radioLine(host, clock, who, text) {
  const li = document.createElement('li');
  li.className = `rl ${WHO[who] || ''}`;
  li.innerHTML = `<time>${clock}</time><b>${esc(who)}</b><span>${esc(text)}</span>`;
  host.prepend(li);
  while (host.children.length > 40) host.lastChild.remove();
  return li;
}
