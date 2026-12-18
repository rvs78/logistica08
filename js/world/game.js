// Escena three.js: renderer, càmera en 3a persona darrere l'ambulància (V: cabina en 1a persona), entrada i bucle.
import * as THREE from 'three';
import { buildCity } from './city.js';
import { makeMaterials } from './materials.js';
import { instance } from './models.js';
import { ambulanceMesh, fitRear, Car, isBlocked } from './car.js';
import { makeCabin } from './cabin.js';
import { avatarMesh, Walker } from './avatar.js';
import { P, COLS, ROWS } from '../../data/scenario.js';

export const hasWebGL = () => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } };

export function createGame(host, { seed, quality = 'mid', pos, reduced = false, avatar = 'f', onFoot = null, assets = null, models = null }) {
  const renderer = new THREE.WebGLRenderer({ antialias: quality !== 'low', powerPreference: 'high-performance', preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, quality === 'high' ? 2 : 1.25));
  renderer.shadowMap.enabled = quality !== 'low'; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const haze = new THREE.Color('#c9bba6'); scene.background = haze; scene.fog = new THREE.Fog(haze, 220, 560);
  const camera = new THREE.PerspectiveCamera(62, 1, .1, 900); // a nivell de carrer
  scene.add(new THREE.HemisphereLight('#fff4e0', '#5b5f66', 1.4));
  const sun = new THREE.DirectionalLight('#ffe2b8', 2.2); sun.castShadow = true;
  sun.shadow.mapSize.set(quality === 'high' ? 2048 : 1024, quality === 'high' ? 2048 : 1024);
  Object.assign(sun.shadow.camera, { left: -110, right: 110, top: 110, bottom: -110, near: 10, far: 400 }); sun.shadow.bias = -.0006;
  scene.add(sun, sun.target);

  const mats = makeMaterials(assets, renderer, quality);
  if (mats.env) { scene.environment = mats.env; scene.environmentIntensity = .55; }
  const city = buildCity(scene, { seed, quality, mats, models });
  // Ambulància: model de Blender (davant = −Z al GLB) o la procedural de l'F1.
  const ambM = instance(models, 'ambulance');
  const amb = ambM ? new THREE.Group() : ambulanceMesh();
  if (ambM) {
    ambM.obj.rotation.y = Math.PI; amb.add(ambM.obj);
    const L = ['light_l', 'light_r'].map(n => ambM.obj.getObjectByName(n)).filter(Boolean);
    L.forEach(l => { l.material = l.material.clone(); });
    amb.userData.lights = L.length === 2 ? L : [];
    amb.traverse(o => { if (o.isMesh) o.castShadow = true; });
  }
  const { stops, reverse } = fitRear(amb, !!ambM);
  scene.add(amb);
  let view = 'chase', cab = null, snap = false;
  const setView = v => {
    view = v;
    const inCab = v === 'cab' && mode === 'car';
    if (inCab && !cab) { cab = makeCabin(); amb.add(cab.group); }
    if (!inCab && cab?.group.visible) snap = true;
    amb.children.forEach(c => { c.visible = c === cab?.group ? inCab : !inCab; });
  };
  const car = new Car(amb, city.colliders, pos);
  car.step(0);
  // Avatar del TES: dins l'ambulància (amagat) o a peu.
  const avI = instance(models, avatar === 'm' ? 'tes_m' : 'tes_f');
  const avm = avI ? avI.obj : avatarMesh(avatar);
  if (avI) {
    const height = new THREE.Box3().setFromObject(avm).getSize(new THREE.Vector3()).y;
    if (height > 0) avm.scale.setScalar((avatar === 'm' ? 1.81 : 1.69) / height);
    avI.play('idle');
  }
  scene.add(avm);
  // Vianants, gent que fuig, grups, agents de trànsit i trànsit civil: city.life (props.js i traffic.js).
  const walker = new Walker(avm, city.colliders, car);
  let mode = 'car';
  const setMode = (m, at) => {
    mode = m; avm.visible = m === 'foot'; setView(view);
    if (m === 'foot') {
      let p = at;
      if (!p) { // primer pel costat del conductor; si està ocupat, al voltant de l'ambulància
        for (const [a, d] of [[1, 2.8], [-1, 2.8], [1, 4.2], [-1, 4.2], [0, -4.6], [0, 5], [1, 6], [-1, 6]]) {
          const px = a ? car.x + Math.cos(car.h) * d * a : car.x + Math.sin(car.h) * d, pz = a ? car.z - Math.sin(car.h) * d * a : car.z + Math.cos(car.h) * d;
          if (!isBlocked(city.colliders, px, pz, .5)) { p = { x: px, z: pz, h: car.h }; break; }
        }
        p = p || { x: car.x + Math.cos(car.h) * 2.6, z: car.z - Math.sin(car.h) * 2.6, h: car.h };
      }
      walker.place(p.x, p.z, p.h);
    }
    car.v = car.steer = 0;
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
  const release = () => {
    for (const input of [keys, touch]) for (const k in input) input[k] = 0;
  };
  addEventListener('blur', release);
  const setTouch = (k, v) => { touch[k] = v; };

  let raf = 0, last = performance.now(), paused = false, locked = false, shake = 0, t = 0, siren = false, zoom = 1;
  const tick = [];
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), camCol = { blocks: city.colliders.blocks, circles: [] }; // la càmera només evita els edificis
  const camPos = new THREE.Vector3(car.x - Math.sin(car.h) * 12, 5, car.z - Math.cos(car.h) * 12), look = new THREE.Vector3(car.x, 1.5, car.z);
  function resize() { const w = host.clientWidth || 1, h = host.clientHeight || 1; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  const ro = new ResizeObserver(resize); ro.observe(host); resize();

  // El GPS tanca el tram immediatament. La runa no es materialitza sobre
  // el TES ni sobre el vehicle, fins i tot si es reprèn una partida aquí.
  const pendingRubble = [];
  function placeRubble() {
    for (let i = pendingRubble.length - 1; i >= 0; i--) {
      const { x, z, horizontal } = pendingRubble[i];
      if (Math.hypot(car.x - x, car.z - z) < 14 ||
          (mode === 'foot' && Math.hypot(walker.x - x, walker.z - z) < 12)) continue;
      pendingRubble.splice(i, 1);
      const pieces = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1), mats.rubble, 26);
      const rock = new THREE.Object3D();
      for (let k = 0; k < pieces.count; k++) {
        const size = 1 + Math.random() * 2.4;
        rock.scale.set(size, size * .72, size);
        rock.rotation.set(Math.random(), Math.random() * 6, 0);
        rock.position.set(x + (Math.random() - .5) * (horizontal ? 9 : 15), size * .45,
          z + (Math.random() - .5) * (horizontal ? 15 : 9));
        rock.updateMatrix(); pieces.setMatrixAt(k, rock.matrix);
      }
      pieces.castShadow = true; pieces.receiveShadow = true; scene.add(pieces);
      city.colliders.circles.push({ x, z, r: 9.5 });
    }
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.12, Math.max(0, (now - last) / 1000)); last = now;
    if (paused) return;
    t += dt;
    if (locked) {
      // Mantén el rellotge de l'operació sense renderitzar la ciutat darrere el diàleg.
      tick.forEach(f => f(dt, t));
      return;
    }
    const inp = k => keys[k] || touch[k] || 0;
    if (mode === 'car') {
      for (const k in car.input) car.input[k] = inp(k);
    } else {
      for (const k in car.input) car.input[k] = 0;
      for (const k of ['up', 'down', 'left', 'right', 'run']) walker.input[k] = inp(k);
      walker.step(dt);
      if (avI?.mixer) {
        avI.play(walker.v > 0 ? 'walk' : 'idle');
        avI.mixer.timeScale = walker.v > 0 ? Math.sign(walker.speed) * Math.min(1.9, walker.v / 1.6) : 1;
        avI.mixer.update(dt);
      }
    }
    // Als portàtils lents, passa la física en intervals petits per no saltar obstacles.
    const steps = Math.max(1, Math.ceil(dt * 30));
    for (let i = 0; i < steps; i++) {
      city.life?.update(dt / steps, car, mode === 'foot' ? walker : null);
      car.step(dt / steps);
    }
    // No actualitzem esquelets llunyans o víctimes que ja són a bord.
    const actor = mode === 'foot' ? walker : car;
    const maxDistance = quality === 'low' ? 85 : 130;
    for (const mixer of city.mixers) {
      const obj = mixer.getRoot();
      if (!obj.parent.visible || obj.userData.evacuated) continue;
      obj.getWorldPosition(tmpA);
      obj.visible = (actor.x - tmpA.x) ** 2 + (actor.z - tmpA.z) ** 2 < maxDistance ** 2;
      if (obj.visible) mixer.update(dt);
    }
    stops.color.set(car.input.brake || (car.input.down && car.v > 0) ? '#ff3929' : '#861517');
    reverse.color.set(car.v < -.14 ? '#f5fbff' : '#72797e');
    if (pendingRubble.length) placeRubble();
    tick.forEach(f => f(dt, t));
    // Càmera: 3a persona darrere (s'allunya amb la velocitat) o cabina en 1a persona; a peu, darrere el TES.
    const foot = mode === 'foot', fo = foot ? walker : car;
    const fx = Math.sin(fo.h), fz = Math.cos(fo.h), sp = foot ? 0 : Math.abs(car.v);
    if (!foot && view === 'cab') {
      camPos.set(car.x + fx * .3 + fz * .45, 1.95, car.z + fz * .3 - fx * .45);
      look.set(car.x + fx * 30 + fz * .45, .3, car.z + fz * 30 - fx * .45);
      cab.update(car, siren);
    } else {
      const portrait = camera.aspect < .85;
      let back = (foot ? 4.2 : (portrait ? 14 : 11) + sp * .28) * zoom;
      const up = (foot ? 2.45 : (portrait ? 7 : 6) + sp * .06) * zoom;
      const ahead = foot ? 3 : portrait ? 4.5 : 12;
      // La càmera no entra dins els edificis: s'acosta al vehicle si el camí fins a la posició ideal topa amb una illa.
      for (let k = 1; k <= 8; k++) { const d = back * k / 8; if (isBlocked(camCol, fo.x - fx * d, fo.z - fz * d, .9)) { back = Math.max(foot ? 2 : 4, d - 1.5); break; } }
      camPos.lerp(tmpA.set(fo.x - fx * back, up, fo.z - fz * back), snap ? 1 : 1 - Math.exp(-dt * (foot ? 9 : 6)));
      look.lerp(tmpB.set(fo.x + fx * ahead, foot ? 1.4 : 1.2, fo.z + fz * ahead), snap ? 1 : 1 - Math.exp(-dt * 12));
      snap = false;
    }
    camera.position.copy(camPos);
    if (shake > 0 && !reduced) { camera.position.x += (Math.random() - .5) * shake * .6; camera.position.y += (Math.random() - .5) * shake * .4; camera.position.z += (Math.random() - .5) * shake * .6; shake = Math.max(0, shake - dt); }
    camera.lookAt(look);
    sun.position.set(fo.x - 80, 160, fo.z - 60); sun.target.position.set(fo.x, 0, fo.z);
    city.anim.forEach(f => f(reduced ? 0 : t));
    for (const sign of city.hospital.rearSigns) sign.visible = fo.x > city.hospital.group.position.x - 33;
    // La columna de l'avís només es veu de lluny (de prop tapa la pantalla).
    for (const id in city.incidents) { const o = city.incidents[id]; if (o.beacon && !o.done) o.beacon.visible = (o.beacon.getWorldPosition(tmpB).x - camPos.x) ** 2 + (tmpB.z - camPos.z) ** 2 > 30 ** 2; }
    const [lA, lB] = amb.userData.lights || [], on = siren && (reduced || Math.sin(t * 14) > 0);
    const setL = (l, lit) => { if (!l) return; l.material.color.set(siren ? (lit ? '#4fc3ff' : '#0b2742') : '#164a78'); if (l.material.emissive) l.material.emissive.set(siren && lit ? '#2a8fff' : '#000000'); };
    setL(lA, on); setL(lB, reduced || !on);
    if (!reduced) dust.rotation.y = Math.sin(t * .05) * .01;
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(frame);

  return {
    car, walker, city, scene,
    get mode() { return mode; }, setMode,
    get pos() { return mode === 'foot' ? walker : car; },
    get t() { return t; },
    onTick(f) { tick.push(f); },
    pause(b) { paused = b; if (b) release(); },
    get paused() { return paused; },
    lock(b) { locked = b; release(); if (b) car.v = 0; },
    setSiren(b) { siren = b; },
    setTouch, setZoom(z) { zoom = z; },
    shake(s = 1.2) { shake = s; },
    showIncident(id, b) { const o = city.incidents[id]; if (o) o.grp.visible = b; },
    setIncidentDone(id) { const o = city.incidents[id]; if (o) { o.done = true; o.beacon.visible = false; o.ring.visible = false; } },
    hideFigure(id, k) { const o = city.incidents[id]; if (o?.figs[k]) { o.figs[k].userData.evacuated = true; o.figs[k].visible = false; } },
    teleport(x, z, h) { setMode('car'); car.x = x; car.z = z; if (h != null) car.h = h; car.v = 0; car.step(0); camPos.set(x - Math.sin(car.h) * 11, 4.6, z - Math.cos(car.h) * 11); look.set(x, 1.8, z); },
    get view() { return view; }, setView, toggleView() { setView(view === 'cab' ? 'chase' : 'cab'); return view; },
    walkTo(x, z) { walker.place(x, z, walker.h); },
    addRubble(x, z, horizontal) {
      pendingRubble.push({ x, z, horizontal });
      placeRubble();
    },
    snapshot() { renderer.render(scene, camera); return renderer.domElement.toDataURL('image/jpeg', .8); },
    dispose() {
      cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('blur', release); removeEventListener('keydown', kd); removeEventListener('keyup', ku);
      scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { m.map && m.map.dispose(); m.dispose(); }); });
      renderer.dispose(); renderer.domElement.remove();
    }
  };
}
