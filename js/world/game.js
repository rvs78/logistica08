// Escena three.js: renderer, càmera zenital 3/4 que segueix l'ambulància, entrada i bucle.
import * as THREE from 'three';
import { buildCity } from './city.js';
import { ambulanceMesh, Car } from './car.js';
import { HOSPITAL, P, COLS, ROWS } from '../../data/scenario.js';

export const hasWebGL = () => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } };

export function createGame(host, { seed, quality = 'mid', pos, reduced = false }) {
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

  const city = buildCity(scene, { seed, quality });
  // Tendes de l'hospital: obstacles.
  for (const [dx, dz] of [[-20, -18], [-20, 0], [-20, 18], [12, -24], [12, -8], [12, 8], [12, 24]]) city.colliders.circles.push({ x: HOSPITAL.x + dx, z: HOSPITAL.z + dz, r: 9 });
  const amb = ambulanceMesh(); scene.add(amb);
  const car = new Car(amb, city.colliders, pos);
  car.step(0);

  // Pols (partícules) per l'ambient.
  const dustN = quality === 'low' ? 200 : 600, dp = new Float32Array(dustN * 3);
  for (let k = 0; k < dustN; k++) { dp[k * 3] = Math.random() * COLS * P; dp[k * 3 + 1] = Math.random() * 40; dp[k * 3 + 2] = Math.random() * ROWS * P; }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: '#d8ccb8', size: 1.4, transparent: true, opacity: .45, depthWrite: false })); scene.add(dust);

  /* ---------- Entrada ---------- */
  const keys = {};
  const map = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'brake' };
  const kd = e => { if (e.target.closest('input, textarea, select, .modal, .box')) return; const k = map[e.code]; if (k) { keys[k] = 1; e.preventDefault(); } };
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
      for (const k of ['up', 'down', 'left', 'right', 'brake']) car.input[k] = locked ? (k === 'brake' ? 1 : 0) : (keys[k] || touch[k] || 0);
      car.step(dt);
      tick.forEach(f => f(dt, t));
    } else { for (const k in car.input) car.input[k] = 0; }
    // Càmera: zenital 3/4, orientació fixa (nord amunt), s'allunya amb la velocitat i mira endavant.
    const sp = Math.abs(car.v), ahead = Math.min(18, sp * 1.1);
    const tx = car.x + Math.sin(car.h) * ahead * Math.sign(car.v || 1), tz = car.z + Math.cos(car.h) * ahead * Math.sign(car.v || 1);
    const height = (112 + sp * 2.2) * zoom;
    camPos.lerp(new THREE.Vector3(tx, height, tz + height * .2), .08);
    look.lerp(new THREE.Vector3(tx, 0, tz), .1);
    camera.position.copy(camPos);
    if (shake > 0 && !reduced) { camera.position.x += (Math.random() - .5) * shake * 3; camera.position.z += (Math.random() - .5) * shake * 3; shake = Math.max(0, shake - dt); }
    camera.lookAt(look);
    sun.position.set(car.x - 80, 160, car.z - 60); sun.target.position.set(car.x, 0, car.z);
    city.anim.forEach(f => f(t));
    const [lA, lB] = amb.userData.lights, on = siren && Math.sin(t * 14) > 0;
    lA.material.color.set(siren ? (on ? '#4fc3ff' : '#0b2742') : '#164a78'); lB.material.color.set(siren ? (on ? '#0b2742' : '#4fc3ff') : '#164a78');
    dust.rotation.y = Math.sin(t * .05) * .01;
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(frame);

  return {
    car, city, scene,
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
    teleport(x, z, h) { car.x = x; car.z = z; if (h != null) car.h = h; car.v = 0; car.step(0); camPos.set(x, 112, z + 22); look.set(x, 0, z); },
    snapshot() { renderer.render(scene, camera); return renderer.domElement.toDataURL('image/jpeg', .8); },
    dispose() {
      cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('keydown', kd); removeEventListener('keyup', ku);
      scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { m.map && m.map.dispose(); m.dispose(); }); });
      renderer.dispose(); renderer.domElement.remove();
    }
  };
}
