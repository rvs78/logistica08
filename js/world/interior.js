// Interior de l'ambulància SVB (compartiment assistencial) en 3D: llitera amb la víctima, armariets,
// monitor amb ECG animat, oxigen, DEA, seient del TES i llums. Escena pròpia que s'allibera en tancar.
import * as THREE from 'three';
import { instance, victimModel } from './models.js';
import { reducedMotion } from '../intro.js';

const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

export function createInterior(canvas, { models = null, hospital = false } = {}) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); } catch { return null; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .9;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#0d1118');
  const cam = new THREE.PerspectiveCamera(58, 1, .05, 30);
  const W = hospital ? 3.6 : 2, H = hospital ? 2.65 : 2, L = 3.8; // amplada (x), alçada (y), llargada (z: −z cap a la cabina)
  // Llum: plafons del sostre + reforç blau de les llums d'emergència.
  scene.add(new THREE.HemisphereLight('#f4f7ff', '#3a3f48', .75));
  const key = new THREE.PointLight('#fff6ea', 5, 6, 1.6); key.position.set(0, H - .15, .2); scene.add(key);
  const key2 = new THREE.PointLight('#fff6ea', 3, 5, 1.6); key2.position.set(0, H - .15, -1.3); scene.add(key2);
  const blue = new THREE.PointLight('#2f7bff', 0, 4, 2); blue.position.set(0, H - .2, 1.6); scene.add(blue);

  const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .7, metalness: 0, ...o });
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); scene.add(m); return m; };
  // Caixa de l'habitacle (cares interiors).
  const shell = new THREE.Mesh(new THREE.BoxGeometry(W, H, L), [M('#e9edf1'), M('#e9edf1'), M('#f4f6f8'), M('#3b4048', { roughness: .95 }), M('#e9edf1'), M('#dfe4ea')]);
  shell.material.forEach(m => { m.side = THREE.BackSide; }); shell.position.set(0, H / 2, 0); scene.add(shell);
  if (hospital) {
    // Divisòries de lona, costures i sòcol rentable del box de campanya.
    const cloth = tex(1024, 512, (ctx, w, h) => {
      for (let x = 0; x < w; x++) {
        const light = 78 + 5 * Math.cos(x * .085) + 1.8 * Math.cos(x * .21);
        ctx.fillStyle = 'hsl(47, 21%, ' + light + '%)';
        ctx.fillRect(x, 0, 1, h);
      }
      ctx.fillStyle = '#345661'; ctx.fillRect(0, 344, w, 168);
      ctx.fillStyle = '#e3b52d'; ctx.fillRect(0, 351, w, 5);
      for (let x = 0; x < w; x += 256) {
        ctx.fillStyle = '#51656a'; ctx.fillRect(x, 0, 9, h);
        ctx.fillStyle = '#adb9b8'; ctx.fillRect(x + 2, 0, 3, h);
      }
    });
    for (const i of [0, 1, 4, 5]) shell.material[i].map = cloth;
    const sign = tex(768, 160, (ctx, w, h) => {
      ctx.fillStyle = '#123b4e'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 68px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('PMA  /  GLÒRIES', w / 2, 102);
    });
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.34, .28), new THREE.MeshBasicMaterial({ map: sign }));
    plate.position.set(-W / 2 + .03, 1.48, -.6); plate.rotation.y = Math.PI / 2; scene.add(plate);
  }
  // Terra antilliscant amb franja groga
  box(W - .02, .01, L - .02, M('#2c3138', { roughness: 1 }), 0, .005, 0);
  if (!hospital) box(.08, .012, L - .1, M('#f2e800'), .2, .012, 0);
  // Plafons de llum al sostre
  const lamp = M('#ffffff', { emissive: '#fff8ec', emissiveIntensity: 1.6 });
  box(.5, .03, .9, lamp, 0, H - .02, .3); box(.5, .03, .9, lamp, 0, H - .02, -1.2);
  // Llitera (costat esquerre)
  const sx = -.38;
  box(.62, .08, 2.0, M('#9aa3ad', { metalness: .6, roughness: .35 }), sx, .62, -.2);
  box(.58, .12, 1.95, M('#ff6a13', { roughness: .8 }), sx, .72, -.2);
  box(.58, .02, 1.6, M('#f7f8f9', { roughness: .9 }), sx, .79, -.05);            // llençol
  box(.5, .12, .36, M('#ffffff', { roughness: .9 }), sx, .84, .66);               // coixí (al cap)
  for (const dz of [-.9, .7]) box(.05, .55, .05, M('#9aa3ad', { metalness: .6, roughness: .35 }), sx, .32, -.2 + dz);
  box(.03, .05, 1.6, M('#c7ccd2', { metalness: .5, roughness: .4 }), sx - .32, .86, -.2); // barana (costat de la paret)
  // Armariets (paret dreta) amb etiquetes de color
  const cabM = M('#d3d9e0'), cabTex = tex(256, 256, (g, w, h) => {
    g.fillStyle = '#d3d9e0'; g.fillRect(0, 0, w, h); g.strokeStyle = '#9aa3ad'; g.lineWidth = 4;
    const cols = ['#e53935', '#2f7bff', '#2e9d4f', '#f2c200'];
    for (let i = 0; i < 4; i++) { g.strokeRect(6, 6 + i * 62, w - 12, 56); g.fillStyle = cols[i]; g.fillRect(18, 22 + i * 62, 60, 22); g.fillStyle = '#6b7480'; g.fillRect(w / 2 - 30, 52 + i * 62, 60, 5); }
  });
  box(.4, 1.0, 1.8, [cabM, new THREE.MeshStandardMaterial({ map: cabTex, roughness: .6 }), cabM, cabM, cabM, cabM], W / 2 - .2, 1.35, -.6); // cara −x: la que es veu
  box(.42, .06, 1.9, M('#b9c0c8'), W / 2 - .21, .82, -.6); // taulell
  // Monitor amb ECG animat (paret del fons, cap a la cabina)
  const ecgC = document.createElement('canvas'); ecgC.width = 256; ecgC.height = 160; const ecgT = new THREE.CanvasTexture(ecgC); ecgT.colorSpace = THREE.SRGBColorSpace;
  box(.56, .42, .1, M('#1d2128', { roughness: .5 }), -.2, 1.45, -L / 2 + .07);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(.5, .34), new THREE.MeshBasicMaterial({ map: ecgT })); screen.position.set(-.2, 1.45, -L / 2 + .125); scene.add(screen);
  // Ampolla d'oxigen i DEA
  const o2 = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, .75, 20), M('#f4f6f8', { roughness: .4 })); o2.position.set(.62, .42, -L / 2 + .25); scene.add(o2);
  box(.19, .06, .19, M('#2e9d4f'), .62, .82, -L / 2 + .25);
  const deaT = tex(128, 128, (g, w, h) => { g.fillStyle = '#2e9d4f'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.fillText('DEA', w / 2, 46); g.fillStyle = '#e53935'; g.beginPath(); g.moveTo(64, 110); g.bezierCurveTo(20, 80, 34, 52, 64, 72); g.bezierCurveTo(94, 52, 108, 80, 64, 110); g.fill(); g.strokeStyle = '#ffeb3b'; g.lineWidth = 6; g.beginPath(); g.moveTo(66, 70); g.lineTo(56, 88); g.lineTo(70, 88); g.lineTo(60, 104); g.stroke(); });
  box(.3, .3, .14, [M('#2e9d4f'), M('#2e9d4f'), M('#2e9d4f'), M('#2e9d4f'), new THREE.MeshStandardMaterial({ map: deaT }), M('#2e9d4f')], .55, 1.55, -L / 2 + .09);
  // Seient del TES i portes del darrere amb finestres
  box(.5, .1, .5, M('#2f4a7a'), .6, .5, 1.1); box(.5, .6, .08, M('#2f4a7a'), .6, .85, 1.36);
  const winM = new THREE.MeshBasicMaterial({ color: '#c9bba6' });
  for (const x of [-.45, .45]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(.55, .45), winM); w.position.set(x, 1.45, L / 2 - .01); w.rotation.y = Math.PI; scene.add(w); }
  box(.04, 1.9, .04, M('#9aa3ad'), 0, .95, L / 2 - .03);
  // Bossa de material a terra i sèrum penjat
  box(.45, .28, .3, M('#e65100'), .45, .14, .5);
  const iv = new THREE.Mesh(new THREE.BoxGeometry(.12, .2, .04), new THREE.MeshStandardMaterial({ color: '#dff3ff', transparent: true, opacity: .7 })); iv.position.set(sx - .28, 1.7, -.8); scene.add(iv);
  const metal = M('#8c959b', { metalness: .4, roughness: .47 });
  box(.022, 1.3, .022, metal, sx - .38, 1.24, -.8);
  box(.13, .02, .02, metal, sx - .33, 1.85, -.8);
  box(.01, .08, .01, metal, sx - .28, 1.82, -.8);

  let vict = null, mixer = null, gauze = null, raf = 0, t = 0, last = performance.now(), stopped = false;
  const vital = { hr: 80, rr: 16, flat: false };
  function drawECG() {
    const g = ecgC.getContext('2d'), w = ecgC.width, h = ecgC.height;
    g.fillStyle = '#05080c'; g.fillRect(0, 0, w, h);
    g.strokeStyle = vital.flat ? '#ff5a4f' : '#36e07d'; g.lineWidth = 3; g.beginPath();
    const per = vital.flat ? 1e9 : 60 / Math.max(30, vital.hr), off = t;
    for (let x = 0; x < w; x++) {
      const ph = ((x / w) * 3 + off) % per / per; let y = h * .45;
      if (!vital.flat) { if (ph > .1 && ph < .13) y -= 8; if (ph > .2 && ph < .22) y += 10; if (ph > .22 && ph < .25) y -= 46; if (ph > .25 && ph < .28) y += 18; if (ph > .45 && ph < .55) y -= 10 * Math.sin((ph - .45) / .1 * Math.PI); }
      x ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke();
    g.fillStyle = vital.flat ? '#ff5a4f' : '#36e07d'; g.font = 'bold 28px sans-serif'; g.fillText(vital.flat ? '---' : String(vital.hr), 8, h - 14);
    g.fillStyle = '#8fd3ff'; g.font = 'bold 18px sans-serif'; g.fillText('FC', 8, h - 44);
    ecgT.needsUpdate = true;
  }
  const size = () => { const w = canvas.clientWidth || 400, h = canvas.clientHeight || 300; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  const ro = new ResizeObserver(size); ro.observe(canvas); size();
  cam.position.set(hospital ? .95 : .55, hospital ? 1.64 : 1.5, 1.15); const look = new THREE.Vector3(sx, .9, -.24); cam.lookAt(look);
  const frame = () => {
    if (stopped) return; raf = requestAnimationFrame(frame);
    const now = performance.now(), dt = Math.min(.1, (now - last) / 1000); last = now; t += dt;
    const still = reducedMotion();
    // Respiració local al tòrax, amb el cap i la llitera estables.
    if (vict?.chest) {
      const cycle = !still && vital.rr && !vital.flat ? Math.sin(t * Math.PI * 2 * vital.rr / 60) : 0;
      vict.chest.scale.set(1 + .014 * cycle, 1, 1 + .045 * cycle);
    }
    blue.intensity = hospital ? 0 : still ? 1.2 : (Math.sin(t * 9) > 0 ? 3 : .4);
    if (!hospital && !still) { cam.position.y = 1.5 + Math.sin(t * 1.7) * .006; cam.lookAt(look); }
    drawECG(); renderer.render(scene, cam);
  };
  frame();
  return {
    /** Col·loca la víctima a la llitera, estirada de panxa enlaire. */
    setVictim(v, vit = v.vit) {
      if (vict) { scene.remove(vict); vict = null; }
      if (gauze) { scene.remove(gauze); gauze = null; }
      vital.hr = vit.hr || 0; vital.rr = vit.breathes ? vit.rr : 0; vital.flat = !vit.hr;
      const I = instance(models, victimModel(v));
      if (!I) return false;
      const o = I.obj; if (I.actions.idle) { I.play('idle', 0); I.mixer.update(.4); }
      const g = new THREE.Group(); g.add(o);
      const b = new THREE.Box3().setFromObject(o), hgt = b.getSize(new THREE.Vector3()).y || 1.6, s = 1.62 / hgt;
      o.scale.setScalar(s); o.position.y = -b.min.y * s;
      g.rotation.x = -Math.PI / 2; g.rotation.z = Math.PI; // estirada, amb el cap cap a la cabina
      g.position.set(sx, .9, -1.05);
      const holder = new THREE.Group(); holder.add(g); holder.chest = o.getObjectByName('spine_03'); scene.add(holder); vict = holder;
      // Braços estirats al llarg del cos (la postura de repòs els deixa enlaire quan la víctima jau).
      holder.updateMatrixWorld(true);
      const wq = new THREE.Quaternion(); o.getWorldQuaternion(wq);
      const down = new THREE.Vector3(0, -1, 0).applyQuaternion(wq);
      for (const [n, sgn] of [['upperarm_l', 1], ['upperarm_r', -1]]) {
        const bone = o.getObjectByName(n); if (!bone?.parent) continue;
        const out = new THREE.Vector3(sgn, 0, 0).applyQuaternion(wq);
        const d = down.clone().multiplyScalar(1).add(out.multiplyScalar(.18)).normalize();
        const pq = new THREE.Quaternion(); bone.parent.getWorldQuaternion(pq);
        const want = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
        bone.quaternion.copy(pq.invert().multiply(want));
        const low = o.getObjectByName(n.replace('upper', 'lower')); if (low) low.quaternion.identity();
      }
      holder.updateMatrixWorld(true);
      return true;
    },
    /** Efecte visible d'una maniobra. */
    act(kind) {
      if (kind === 'bleed' && !gauze) { gauze = new THREE.Mesh(new THREE.BoxGeometry(.28, .04, .22), M('#ffffff', { roughness: 1 })); gauze.position.set(sx, 1.02, -.25); scene.add(gauze); }
      if (kind === 'airway' && vict) vict.rotation.x = -.04;
      if (kind === 'pls' && vict) { vict.rotation.z = .35; vict.position.x = .05; }
    },
    setVitals(vit) { vital.hr = vit.hr || 0; vital.rr = vit.breathes ? vit.rr : 0; vital.flat = !vit.hr; },
    dispose() {
      stopped = true; cancelAnimationFrame(raf); ro.disconnect();
      if (vict) scene.remove(vict); // el model de la víctima comparteix geometria i materials amb el joc: no s'allibera
      scene.traverse(o => { o.geometry?.dispose(); [].concat(o.material || []).forEach(m => { m.map?.dispose(); m.dispose(); }); });
      ecgT.dispose(); renderer.dispose(); renderer.forceContextLoss();
    }
  };
}
