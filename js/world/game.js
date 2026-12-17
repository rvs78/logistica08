// Escena three.js: renderer, càmera zenital 3/4 que segueix l'ambulància, entrada i bucle.
import * as THREE from 'three';
import { buildCity } from './city.js';
import { makeMaterials } from './materials.js';
import { instance } from './models.js';
import { ambulanceMesh, Car } from './car.js';
import { avatarMesh, Walker } from './avatar.js';
import { HOSPITAL, P, COLS, ROWS } from '../../data/scenario.js';

export const hasWebGL = () => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } };

export function createGame(host, { seed, quality = 'mid', pos, reduced = false, avatar = 'f', onFoot = null, assets = null, models = null }) {
  const renderer = new THREE.WebGLRenderer({ antialias: quality !== 'low', powerPreference: 'high-performance', preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, quality === 'high' ? 2 : 1.25));
  renderer.shadowMap.enabled = quality !== 'low'; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const haze = new THREE.Color('#c9bba6'); scene.background = haze; scene.fog = new THREE.Fog(haze, 220, 560);
  const camera = new THREE.PerspectiveCamera(32, 1, 1, 1400); // FOV estret: vista gairebé zenital, poca distorsió dels terrats
  scene.add(new THREE.HemisphereLight('#fff4e0', '#5b5f66', 1.4));
  const sun = new THREE.DirectionalLight('#ffe2b8', 2.2); sun.castShadow = true;
  sun.shadow.mapSize.set(quality === 'high' ? 2048 : 1024, quality === 'high' ? 2048 : 1024);
  Object.assign(sun.shadow.camera, { left: -110, right: 110, top: 110, bottom: -110, near: 10, far: 400 }); sun.shadow.bias = -.0006;
  scene.add(sun, sun.target);

  const mats = makeMaterials(assets, renderer, quality);
  if (mats.env) { scene.environment = mats.env; scene.environmentIntensity = .55; }
  const city = buildCity(scene, { seed, quality, mats, models });
  // Tendes de l'hospital: obstacles.
  for (const [dx, dz] of [[-20, -18], [-20, 0], [-20, 18], [12, -24], [12, -8], [12, 8], [12, 24]]) city.colliders.circles.push({ x: HOSPITAL.x + dx, z: HOSPITAL.z + dz, r: 9 });
  // Ambulància: model de Blender (davant = −Z al GLB) o la procedural de l'F1.
  let amb = ambulanceMesh();
  const ambM = instance(models, 'ambulance');
  if (ambM) {
    amb = new THREE.Group(); ambM.obj.rotation.y = Math.PI; amb.add(ambM.obj);
    const L = ['light_l', 'light_r'].map(n => ambM.obj.getObjectByName(n)).filter(Boolean);
    L.forEach(l => { l.material = l.material.clone(); });
    amb.userData.lights = L.length === 2 ? L : [];
    amb.traverse(o => { if (o.isMesh) o.castShadow = true; });
  }
  scene.add(amb);
  const car = new Car(amb, city.colliders, pos);
  car.step(0);
  // Avatar del TES: dins l'ambulància (amagat) o a peu.
  const avI = instance(models, avatar === 'm' ? 'tes_m' : 'tes_f');
  const avm = avI ? avI.obj : avatarMesh(avatar); if (avI) { avm.scale.setScalar(1.35); avI.play('idle'); }
  scene.add(avm);
  // Vianants que caminen per les voreres (només decoració, sense col·lisió).
  const peds = [];
  if (models) {
    const kinds = ['v_f', 'v_m', 'v_f_old', 'v_m_young', 'v_f_young', 'v_m_old'];
    for (let k = 0; k < 10; k++) {
      const m = instance(models, kinds[k % kinds.length]); if (!m) break;
      const i = (k * 3) % (COLS + 1), j = (k * 2) % ROWS, side = k % 2 ? 12.5 : -12.5;
      const a = j * P + 18, b = (j + 1) * P - 18;
      m.play('walk'); scene.add(m.obj);
      peds.push({ m, x: i * P + side, a, b, z: a + Math.random() * (b - a), dir: k % 3 ? 1 : -1, sp: 1.1 + Math.random() * .4 });
    }
  }
  const walker = new Walker(avm, city.colliders);
  let mode = 'car';
  const setMode = (m, at) => {
    mode = m; avm.visible = m === 'foot';
    if (m === 'foot') { const p = at || { x: car.x + Math.cos(car.h) * 2.6, z: car.z - Math.sin(car.h) * 2.6, h: car.h }; walker.place(p.x, p.z, p.h); }
    car.v = 0;
  };
  setMode(onFoot ? 'foot' : 'car', onFoot);

  // Pols (partícules) per l'ambient.
  const dustN = quality === 'low' ? 200 : 600, dp = new Float32Array(dustN * 3);
  for (let k = 0; k < dustN; k++) { dp[k * 3] = Math.random() * COLS * P; dp[k * 3 + 1] = Math.random() * 40; dp[k * 3 + 2] = Math.random() * ROWS * P; }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: '#d8ccb8', size: 1.4, transparent: true, opacity: .45, depthWrite: false })); scene.add(dust);

  /* ---------- Entrada ---------- */
  const keys = {};
  const map = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'brake', ShiftLeft: 'run', ShiftRight: 'run' };
  const kd = e => { if (e.target.closest?.('input, textarea, select, .modal, .box')) return; const k = map[e.code]; if (k) { keys[k] = 1; e.preventDefault(); } };
  const ku = e => { const k = map[e.code]; if (k) keys[k] = 0; };
  addEventListener('keydown', kd); addEventListener('keyup', ku);
  const touch = {};
  const setTouch = (k, v) => { touch[k] = v; };

  let raf = 0, last = performance.now(), paused = false, locked = false, shake = 0, t = 0, siren = false, zoom = 1;
  const tick = [];
  const camPos = new THREE.Vector3(car.x, 112, car.z + 22), look = new THREE.Vector3(car.x, 0, car.z);
  function resize() { const w = host.clientWidth || 1, h = host.clientHeight || 1; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  const ro = new ResizeObserver(resize); ro.observe(host); resize();

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!paused) {
      t += dt;
      const inp = k => locked ? 0 : (keys[k] || touch[k] || 0);
      if (mode === 'car') { for (const k of ['up', 'down', 'left', 'right', 'brake']) car.input[k] = locked ? (k === 'brake' ? 1 : 0) : inp(k); }
      else { for (const k in car.input) car.input[k] = 0; car.input.brake = 1; for (const k of ['up', 'down', 'left', 'right', 'run']) walker.input[k] = inp(k); walker.step(dt); }
      if (avI && mode === 'foot') { avI.play(walker.v > 0 ? 'walk' : 'idle'); avI.mixer.timeScale = walker.v > 0 ? walker.v / 1.6 : 1; avI.mixer.update(dt); }
      peds.forEach(p => { p.z += p.dir * p.sp * dt; if (p.z > p.b || p.z < p.a) { p.dir *= -1; p.z = Math.max(p.a, Math.min(p.b, p.z)); } p.m.obj.position.set(p.x, 0, p.z); p.m.obj.rotation.y = p.dir > 0 ? 0 : Math.PI; p.m.mixer.update(dt); });
      city.mixers.forEach(mx => mx.update(dt));
      car.step(dt);
      tick.forEach(f => f(dt, t));
    } else { for (const k in car.input) car.input[k] = 0; }
    // Càmera: zenital 3/4, orientació fixa (nord amunt), s'allunya amb la velocitat i mira endavant.
    const foot = mode === 'foot', fo = foot ? walker : car;
    const sp = foot ? 0 : Math.abs(car.v), ahead = Math.min(18, sp * 1.1);
    const tx = fo.x + Math.sin(fo.h) * ahead * Math.sign(car.v || 1), tz = fo.z + Math.cos(fo.h) * ahead * Math.sign(car.v || 1);
    const height = (foot ? 24 : 112 + sp * 2.2) * zoom;
    camPos.lerp(new THREE.Vector3(tx, height, tz + height * .2), .08);
    look.lerp(new THREE.Vector3(tx, 0, tz), .1);
    camera.position.copy(camPos);
    if (shake > 0 && !reduced) { camera.position.x += (Math.random() - .5) * shake * 3; camera.position.z += (Math.random() - .5) * shake * 3; shake = Math.max(0, shake - dt); }
    camera.lookAt(look);
    sun.position.set(fo.x - 80, 160, fo.z - 60); sun.target.position.set(fo.x, 0, fo.z);
    city.anim.forEach(f => f(t));
    const [lA, lB] = amb.userData.lights || [], on = siren && Math.sin(t * 14) > 0;
    const setL = (l, lit) => { if (!l) return; l.material.color.set(siren ? (lit ? '#4fc3ff' : '#0b2742') : '#164a78'); if (l.material.emissive) l.material.emissive.set(siren && lit ? '#2a8fff' : '#000000'); };
    setL(lA, on); setL(lB, !on);
    dust.rotation.y = Math.sin(t * .05) * .01;
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(frame);

  return {
    car, walker, city, scene,
    get mode() { return mode; }, setMode,
    get pos() { return mode === 'foot' ? walker : car; },
    get t() { return t; },
    onTick(f) { tick.push(f); },
    pause(b) { paused = b; if (b) Object.keys(keys).forEach(k => keys[k] = 0); },
    get paused() { return paused; },
    lock(b) { locked = b; if (b) Object.keys(keys).forEach(k => keys[k] = 0); },
    setSiren(b) { siren = b; },
    setTouch, setZoom(z) { zoom = z; },
    shake(s = 1.2) { shake = s; },
    showIncident(id, b) { const o = city.incidents[id]; if (o) o.grp.visible = b; },
    setIncidentDone(id) { const o = city.incidents[id]; if (o) { o.beacon.visible = false; o.ring.visible = false; } },
    hideFigure(id, k) { const o = city.incidents[id]; if (o && o.figs[k]) o.figs[k].visible = false; },
    teleport(x, z, h) { setMode('car'); car.x = x; car.z = z; if (h != null) car.h = h; car.v = 0; car.step(0); camPos.set(x, 112, z + 22); look.set(x, 0, z); },
    walkTo(x, z) { walker.place(x, z, walker.h); },
    /** Rèplica: runa que talla un tram de carrer (col·lisió + malla). */
    addRubble(x, z, horizontal) {
      const mat = new THREE.MeshLambertMaterial({ color: '#8f8579' });
      for (let k = 0; k < 26; k++) { const sz = 1 + Math.random() * 2.4; const d = new THREE.Mesh(new THREE.DodecahedronGeometry(sz, 0), mat); d.position.set(x + (horizontal ? (Math.random() - .5) * 16 : (Math.random() - .5) * 10), sz * .45, z + (horizontal ? (Math.random() - .5) * 10 : (Math.random() - .5) * 16)); d.castShadow = true; scene.add(d); }
      city.colliders.circles.push({ x, z, r: 9.5 });
    },
    snapshot() { renderer.render(scene, camera); return renderer.domElement.toDataURL('image/jpeg', .8); },
    dispose() {
      cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('keydown', kd); removeEventListener('keyup', ku);
      scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { m.map && m.map.dispose(); m.dispose(); }); });
      renderer.dispose(); renderer.domElement.remove();
    }
  };
}
