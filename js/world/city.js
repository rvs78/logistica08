// Geometria procedural de l'Eixample (illes amb xamfrans i pati interior), Sagrada Família, Glòries,
// zona vermella, avisos i obstacles. Retorna els col·lisionadors per a car.js.
import * as THREE from 'three';
import { mergeGeometries } from '../../vendor/addons/utils/BufferGeometryUtils.js';
import { BLOCK, STREET, P, CHAMFER, COLS, ROWS, SAGRADA, GLORIES, HOSPITAL, RED_ZONE, INCIDENTS } from '../../data/scenario.js';
import { rng } from '../triage/start.js';
import { instance, victimModel } from './models.js';

const H = BLOCK / 2, DEPTH = 19;

/* ---------- Textures fetes amb canvas (sense fitxers) ---------- */
function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
// Una «unitat» de façana: 4 obertures × 1 planta (12 m × 3,2 m).
function facadeTex(base, r, plaster) {
  return canvasTex(512, 144, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    if (plaster) { g.globalCompositeOperation = 'multiply'; g.globalAlpha = .9; const sx = r() * (plaster.width - 340); g.drawImage(plaster, sx, 0, 340, 96, 0, 0, w, h); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    else for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(0,0,0,${r() * .05})`; g.fillRect(r() * w, r() * h, 2, 2); }
    g.save(); g.scale(2, 2); w /= 2; h /= 2;
    g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, h - 6, w, 3); // imposta
    for (let k = 0; k < 4; k++) {
      const x = 14 + k * 64, open = r() < .25;
      g.fillStyle = '#2a2f38'; g.fillRect(x, 14, 34, 46);                // obertura
      g.fillStyle = open ? '#4b5260' : (r() < .5 ? '#6f8a6a' : '#8a6f52'); // persiana
      g.fillRect(x + 2, 16, 30, open ? 14 : 42);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x - 4, 58, 42, 4);       // balcó
      g.fillStyle = '#3b3b3b'; for (let b = 0; b < 8; b++) g.fillRect(x - 3 + b * 5.3, 50, 1.4, 8);
      g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x - 2, 11, 38, 2); // llinda
    }
    g.restore();
  });
}
function asphaltTex() {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#3a3d42'; g.fillRect(0, 0, w, h);
    const r = rng(7);
    for (let i = 0; i < 9000; i++) { const v = 40 + r() * 40; g.fillStyle = `rgb(${v},${v + 2},${v + 6})`; g.fillRect(r() * w, r() * h, 1.6, 1.6); }
    g.strokeStyle = 'rgba(15,15,18,.75)'; g.lineWidth = 1.4;
    for (let i = 0; i < 16; i++) { g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y); for (let k = 0; k < 7; k++) { x += (r() - .5) * 60; y += (r() - .5) * 60; g.lineTo(x, y); } g.stroke(); }
  });
}
function tapeTex() {
  return canvasTex(64, 8, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#d32f2f'; g.fillRect(i * 8, 0, 8, h); } });
}

/* ---------- Utilitats ---------- */
// Escala les UV d'una BoxGeometry perquè la façana es repeteixi per metres (12 m × 3,2 m).
function boxUV(geo, sx, sy, sz) {
  const uv = geo.attributes.uv;
  const dims = [[sz, sy], [sz, sy], [sx, sz], [sx, sz], [sx, sy], [sx, sy]]; // px nx py ny pz nz
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / 12, uv.getY(i) * dims[f][1] / 3.2);
  }
  return geo;
}
function octShape(half, ch) {
  const s = new THREE.Shape(), a = half, c = ch;
  s.moveTo(-a + c, -a); s.lineTo(a - c, -a); s.lineTo(a, -a + c); s.lineTo(a, a - c); s.lineTo(a - c, a); s.lineTo(-a + c, a); s.lineTo(-a, a - c); s.lineTo(-a, -a + c); s.closePath();
  return s;
}
export const blockCenter = (i, j) => ({ x: (i + .5) * P, z: (j + .5) * P });

/* ---------- Ciutat ---------- */
export function buildCity(scene, { seed = 1, quality = 'mid', mats = null, models = null } = {}) {
  const mixers = []; // animacions dels personatges
  const r = rng(seed);
  const colliders = { blocks: [], circles: [] };
  const anim = []; // objectes animats (fars, polsos)

  // Terra: asfalt.
  let groundMat;
  if (mats?.asphalt?.map) { groundMat = mats.asphalt; groundMat.color = new THREE.Color('#a4a6ab'); for (const k of ['map', 'normalMap', 'roughnessMap']) groundMat[k]?.repeat.set(380, 380); }
  else { const asph = asphaltTex(); asph.repeat.set(60, 60); groundMat = new THREE.MeshLambertMaterial({ map: asph }); }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), groundMat);
  ground.rotation.x = -Math.PI / 2; ground.position.set(COLS * P / 2, 0, ROWS * P / 2); ground.receiveShadow = true; scene.add(ground);

  const palettes = ['#c9b79c', '#d6c3a5', '#bfa98a', '#cdb99a', '#b8a284', '#d9c9ae', '#c4ab8c'];
  const plaster = mats?.plasterImg || [];
  const facadeMats = palettes.map((c, k) => mats?.pbr
    ? new THREE.MeshStandardMaterial({ map: facadeTex(c, r, plaster[k % plaster.length]), normalMap: mats.plasterNor[k % 3] || null, normalScale: new THREE.Vector2(.6, .6), roughness: .92, metalness: 0 })
    : new THREE.MeshLambertMaterial({ map: facadeTex(c, r, plaster[k % plaster.length]) }));
  facadeMats.forEach(m => { if (m.normalMap) m.normalMap.repeat.set(1, 1); });
  const roofMat = mats?.roof?.map ? mats.roof : new THREE.MeshLambertMaterial({ color: '#a2604a' }); // terrats de rajola
  let walkMat = new THREE.MeshLambertMaterial({ color: '#a9a69f' });
  if (mats?.paving?.map) { walkMat = mats.paving; walkMat.color = new THREE.Color('#d8d4cc'); for (const k of ['map', 'normalMap', 'roughnessMap']) walkMat[k]?.repeat.set(1 / 2.2, 1 / 2.2); }
  const yardMat = new THREE.MeshLambertMaterial({ color: '#7d8a6a' });
  const byMat = facadeMats.map(() => []); const roofs = [], walks = [], yards = [];
  const rubble = [];

  // Totes les illes: les jugables (0..COLS-1 × 0..ROWS-1) i un anell exterior decoratiu.
  for (let i = -3; i < COLS + 4; i++) for (let j = -3; j < ROWS + 3; j++) {
    const { x: cx, z: cz } = blockCenter(i, j);
    if (cx > GLORIES.x0 - 1 && cx < GLORIES.x1 + H && j >= -1 && j <= ROWS) continue; // esplanada de les Glòries
    // Vorera
    const sw = new THREE.ShapeGeometry(octShape(H + 5, CHAMFER + 3)); sw.rotateX(Math.PI / 2); sw.translate(cx, .12, cz); walks.push(sw);
    const inPlay = i >= 0 && i < COLS && j >= 0 && j < ROWS;
    colliders.blocks.push({ x: cx, z: cz, h: H + 1, c: CHAMFER + 1 });
    if (i === SAGRADA.col && j === SAGRADA.row) continue;
    const yd = new THREE.PlaneGeometry(BLOCK - 2 * DEPTH, BLOCK - 2 * DEPTH); yd.rotateX(-Math.PI / 2); yd.translate(cx, .2, cz); yards.push(yd);
    // 4 costats + 4 xamfrans, amb alçades diferents.
    const L = BLOCK - 2 * CHAMFER;
    const sides = [
      { x: cx, z: cz - H + DEPTH / 2, ry: 0, len: L }, { x: cx, z: cz + H - DEPTH / 2, ry: 0, len: L },
      { x: cx - H + DEPTH / 2, z: cz, ry: Math.PI / 2, len: L }, { x: cx + H - DEPTH / 2, z: cz, ry: Math.PI / 2, len: L }
    ];
    const cl = CHAMFER * Math.SQRT2, off = H - CHAMFER / 2 - DEPTH * .35;
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => sides.push({ x: cx + sx * off, z: cz + sz * off, ry: sx * sz > 0 ? -Math.PI / 4 : Math.PI / 4, len: cl + DEPTH * .9 }));
    sides.forEach((s, k) => {
      let hgt = 17 + Math.floor(r() * 4) * 3.2;
      // Danys del terratrèmol: alguns trams més baixos i amb runa.
      const damaged = inPlay && r() < .07;
      if (damaged) hgt *= .55;
      const g = boxUV(new THREE.BoxGeometry(s.len, hgt, DEPTH), s.len, hgt, DEPTH);
      g.rotateY(s.ry); g.translate(s.x, hgt / 2, s.z);
      byMat[Math.floor(r() * facadeMats.length)].push(g);
      const rf = boxUV(new THREE.BoxGeometry(s.len - .6, .6, DEPTH - .6), (s.len - .6) / 1.2, .6, (DEPTH - .6) / 1.2); rf.rotateY(s.ry); rf.translate(s.x, hgt + .3, s.z); roofs.push(rf);
      if (damaged) { const dx = s.x - cx, dz = s.z - cz, n = Math.hypot(dx, dz) || 1, o = DEPTH / 2 + 3; rubble.push({ x: s.x + dx / n * o, z: s.z + dz / n * o, n: 10 }); }
    });
  }
  const add = (geos, mat, cast = true) => { if (!geos.length) return null; const m = new THREE.Mesh(mergeGeometries(geos), mat); m.castShadow = cast; m.receiveShadow = true; scene.add(m); return m; };
  facadeMats.forEach((m, k) => add(byMat[k], m));
  add(roofs, roofMat); add(walks, walkMat, false); add(yards, yardMat, false);

  // Passos de vianants a les cruïlles (instanciats).
  const zebra = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .05, 4), new THREE.MeshLambertMaterial({ color: '#e7e5df' }), (COLS + 1) * (ROWS + 1) * 4 * 5);
  let zi = 0; const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i <= COLS; i++) for (let j = 0; j <= ROWS; j++) {
    const x = i * P, z = j * P;
    for (const [dx, dz, rot] of [[0, -16, 0], [0, 16, 0], [-16, 0, 1], [16, 0, 1]]) for (let k = -2; k <= 2; k++) {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot ? 0 : Math.PI / 2);
      m4.compose(new THREE.Vector3(x + dx + (rot ? 0 : k * 1.9), .13, z + dz + (rot ? k * 1.9 : 0)), q, sc); zebra.setMatrixAt(zi++, m4);
    }
  }
  zebra.count = zi; scene.add(zebra);

  sagradaFamilia(scene, blockCenter(SAGRADA.col, SAGRADA.row));
  const hospital = gloriesHospital(scene, anim);
  redZone(scene, colliders, anim, r, models, mixers);

  // Runa i cotxes abandonats (obstacles circulars).
  const debrisGeo = [], debrisMat = mats?.rubble?.map ? mats.rubble : new THREE.MeshLambertMaterial({ color: '#9b9186' });
  const pile = (x, z, n, spread = 4, size = 1.4) => {
    for (let k = 0; k < n; k++) { const s = size * (.5 + r()); const g = new THREE.DodecahedronGeometry(s, 0); g.rotateY(r() * 3); g.translate(x + (r() - .5) * spread * 2, s * .5, z + (r() - .5) * spread * 2); debrisGeo.push(g); }
    colliders.circles.push({ x, z, r: spread * .9 });
  };
  rubble.forEach(rb => pile(rb.x, rb.z, rb.n, 5)); // runa davant de les façanes danyades, cap al carrer
  const carCols = ['#2b4c7e', '#8b1e1e', '#d9d9d9', '#3d3d3d', '#5e7f3a', '#c9a227'];
  const carsGeo = carCols.map(() => []);
  const car = (x, z, rot, crushed = false) => {
    const g = new THREE.BoxGeometry(1.9, crushed ? .9 : 1.45, 4.3); g.rotateY(rot); g.translate(x, crushed ? .45 : .72, z);
    carsGeo[Math.floor(r() * carCols.length)].push(g); colliders.circles.push({ x, z, r: 2.3 });
  };
  // Cotxes abandonats a la calçada (pocs, perquè es pugui circular).
  for (let n = 0; n < 26; n++) {
    const vert = r() < .5, line = Math.floor(r() * (vert ? COLS + 1 : ROWS + 1)), along = (Math.floor(r() * (vert ? ROWS : COLS)) + .25 + r() * .5) * P;
    const side = r() < .5 ? -3 : 3;
    if (vert) car(line * P + side, along, r() * .3 - .15); else car(along, line * P + side, Math.PI / 2 + r() * .3 - .15);
  }
  // Escenari de cada avís.
  const incidents = {};
  INCIDENTS.forEach(inc => {
    const grp = new THREE.Group(); grp.position.set(inc.x, 0, inc.z); scene.add(grp);
    if (inc.kind === 'facade' || inc.kind === 'school') pile(inc.x + (inc.kind === 'school' ? 7 : 0), inc.z + (inc.kind === 'school' ? 0 : 7), 16, 4.5);
    if (inc.kind === 'car') { car(inc.x - 3, inc.z + 3, .3, true); car(inc.x + 4, inc.z + 3.5, -.2, true); pile(inc.x, inc.z + 5, 10, 3); }
    if (inc.kind === 'metro') { const ent = new THREE.Mesh(new THREE.BoxGeometry(6, 2.6, 3), new THREE.MeshLambertMaterial({ color: '#b71c1c' })); ent.position.set(-4, 1.3, -6); grp.add(ent); }
    // Balisa de l'avís (cilindre translúcid que palpita).
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 60, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#ff8a3d', transparent: true, opacity: .22, side: THREE.DoubleSide, depthWrite: false }));
    beacon.position.y = 30; grp.add(beacon);
    const ring = new THREE.Mesh(new THREE.RingGeometry(8, 9.2, 40), new THREE.MeshBasicMaterial({ color: '#ff8a3d', transparent: true, opacity: .9, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = .25; grp.add(ring);
    // Víctimes: models humans (MPFB) estirats a terra o drets si caminen; si no n'hi ha, figures neutres.
    const figs = inc.victims.map((v, k) => {
      const lying = v.arch !== 'walker', m = instance(models, victimModel(v));
      let f;
      if (m) {
        f = m.obj; m.play('idle'); m.mixer && mixers.push(m.mixer);
        if (lying) { f.rotation.set(-Math.PI / 2, 0, (k % 2 ? .4 : -.3)); f.position.y = .18; }
        else f.rotation.y = Math.PI * .8;
      } else f = person(v.arch === 'walker' ? '#3f6fb5' : '#7a4a8c', lying, 1.6);
      const px = -5 + k * 4, pz = 4 + (k % 2) * 2;
      f.position.x = px; f.position.z = pz; grp.add(f); return f;
    });
    grp.visible = false;
    incidents[inc.id] = { grp, beacon, ring, figs };
    anim.push(t => { beacon.material.opacity = .14 + .1 * Math.sin(t * 3); ring.scale.setScalar(1 + .08 * Math.sin(t * 3)); });
  });
  if (debrisGeo.length) add(debrisGeo, debrisMat);
  carsGeo.forEach((g, k) => add(g, new THREE.MeshLambertMaterial({ color: carCols[k] })));
  return { colliders, anim, incidents, hospital, mixers };
}

/* ---------- Figures ---------- */
export function person(color, lying = false, scale = 1) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(.32 * scale, 1.1 * scale, 4, 8), new THREE.MeshLambertMaterial({ color }));
  const head = new THREE.Mesh(new THREE.SphereGeometry(.24 * scale, 10, 8), new THREE.MeshLambertMaterial({ color: '#d8b08c' }));
  body.position.y = .87 * scale; head.position.y = 1.72 * scale;
  g.add(body, head); body.castShadow = head.castShadow = true;
  if (lying) { g.rotation.z = Math.PI / 2; g.position.y = .3; }
  return g;
}

function sagradaFamilia(scene, c) {
  const mat = new THREE.MeshLambertMaterial({ color: '#b9a687' }), dark = new THREE.MeshLambertMaterial({ color: '#8c7b62' });
  const g = new THREE.Group(); g.position.set(c.x, 0, c.z);
  const nave = new THREE.Mesh(new THREE.BoxGeometry(60, 26, 34), mat); nave.position.y = 13; g.add(nave);
  const apse = new THREE.Mesh(new THREE.CylinderGeometry(18, 20, 30, 16), mat); apse.position.set(0, 15, -24); g.add(apse);
  const tower = (x, z, h, rad, m = mat) => { const t = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 10), m); t.position.set(x, h / 2, z); t.castShadow = true; g.add(t); };
  [-18, -6, 6, 18].forEach(x => { tower(x, 20, 58, 4.2); tower(x, -18, 52, 4); });
  tower(0, 0, 86, 7, dark); tower(-12, -6, 66, 5); tower(12, -6, 66, 5); tower(0, -16, 70, 5.5);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(g);
  // Plaça (arbres)
  const treeMat = new THREE.MeshLambertMaterial({ color: '#4f6b3a' });
  for (const [dx, dz] of [[-44, -44], [44, -44], [-44, 44], [44, 44], [-44, 0], [44, 0]]) { const t = new THREE.Mesh(new THREE.SphereGeometry(5, 8, 6), treeMat); t.position.set(c.x + dx, 6, c.z + dz); t.castShadow = true; scene.add(t); }
}

function gloriesHospital(scene, anim) {
  const g = new THREE.Group(); g.position.set(HOSPITAL.x, 0, HOSPITAL.z); scene.add(g);
  const pav = new THREE.Mesh(new THREE.PlaneGeometry(GLORIES.x1 - GLORIES.x0, GLORIES.z1 - GLORIES.z0), new THREE.MeshLambertMaterial({ color: '#8d8a82' }));
  pav.rotation.x = -Math.PI / 2; pav.position.set((GLORIES.x0 + GLORIES.x1) / 2 - HOSPITAL.x, .08, (GLORIES.z0 + GLORIES.z1) / 2 - HOSPITAL.z); pav.receiveShadow = true; g.add(pav);
  const tentMat = new THREE.MeshLambertMaterial({ color: '#f1f1ee' });
  const tent = (x, z, w, d, label) => {
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, 3.2, d), tentMat); base.position.set(x, 1.6, z);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(d / 2, d / 2, w, 3, 1), tentMat); roof.rotation.z = Math.PI / 2; roof.rotation.x = Math.PI; roof.position.set(x, 3.2 + d * .22, z); roof.scale.y = 1;
    base.castShadow = roof.castShadow = true; g.add(base, roof);
    if (label) { const s = labelSprite(label); s.position.set(x, 9, z); g.add(s); }
  };
  tent(-20, -18, 24, 10, 'TRIATGE'); tent(-20, 0, 24, 10); tent(-20, 18, 24, 10);
  tent(12, -24, 22, 10, 'VERMELL'); tent(12, -8, 22, 10, 'GROC'); tent(12, 8, 22, 10, 'VERD'); tent(12, 24, 22, 10);
  // Creu i heliport
  const cross = new THREE.Group();
  const cm = new THREE.MeshBasicMaterial({ color: '#c62828' });
  const a = new THREE.Mesh(new THREE.BoxGeometry(10, .1, 3), cm), b = new THREE.Mesh(new THREE.BoxGeometry(3, .1, 10), cm);
  cross.add(a, b); cross.position.set(-20, 5.4, -18); g.add(cross);
  const heli = new THREE.Mesh(new THREE.RingGeometry(9, 10.5, 40), new THREE.MeshBasicMaterial({ color: '#f4d03f', side: THREE.DoubleSide }));
  heli.rotation.x = -Math.PI / 2; heli.position.set(52, .12, -60); g.add(heli);
  const hs = labelSprite('H', '#f4d03f', 'rgba(0,0,0,0)'); hs.position.set(52, 1, -60); hs.scale.set(10, 5, 1); g.add(hs);
  // Zona de descàrrega (anell verd)
  const dock = new THREE.Mesh(new THREE.RingGeometry(HOSPITAL.r - 2, HOSPITAL.r, 48), new THREE.MeshBasicMaterial({ color: '#2e7d32', transparent: true, opacity: .85, side: THREE.DoubleSide }));
  dock.rotation.x = -Math.PI / 2; dock.position.set(HOSPITAL.door.x - HOSPITAL.x, .2, HOSPITAL.door.z - HOSPITAL.z); g.add(dock);
  anim.push(t => { dock.material.opacity = .45 + .4 * Math.abs(Math.sin(t * 2)); });
  const sign = labelSprite('HOSPITAL DE CAMPANYA · GLÒRIES', '#ffffff', '#1E2742'); sign.position.set(HOSPITAL.door.x - HOSPITAL.x + 20, 14, HOSPITAL.door.z - HOSPITAL.z - 40); sign.scale.set(26, 3.3, 1); g.add(sign);
  // Torre Glòries (fita)
  const tg = new THREE.Mesh(new THREE.CapsuleGeometry(14, 90, 6, 20), new THREE.MeshLambertMaterial({ color: '#4d6fa8' }));
  tg.position.set(GLORIES.x1 + 90 - HOSPITAL.x, 59, P * 1.5 - HOSPITAL.z); tg.castShadow = true; g.add(tg);
  return { group: g, dock };
}

function redZone(scene, colliders, anim, r, models, mixers) {
  const z = RED_ZONE, tapeM = new THREE.MeshBasicMaterial({ map: tapeTex() });
  tapeM.map.repeat.set(4, 1);
  for (const x of [z.x0 - 2, z.x1 + 2]) {
    const tp = new THREE.Mesh(new THREE.BoxGeometry(.15, .12, z.z1 - z.z0), tapeM); tp.position.set(x, 1, (z.z0 + z.z1) / 2); scene.add(tp);
    for (const zz of [z.z0, (z.z0 + z.z1) / 2, z.z1]) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 1.1), new THREE.MeshLambertMaterial({ color: '#eee' })); pole.position.set(x, .55, zz); scene.add(pole); }
  }
  // Camió de Bombers, Bombers i runa del bloc esfondrat.
  const cx = (z.x0 + z.x1) / 2, cz = (z.z0 + z.z1) / 2;
  const truck = new THREE.Mesh(new THREE.BoxGeometry(9, 3.2, 2.6), new THREE.MeshLambertMaterial({ color: '#c62828' })); truck.position.set(cx - 30, 1.6, cz + 2); truck.castShadow = true; scene.add(truck);
  colliders.circles.push({ x: cx - 30, z: cz + 2, r: 4.6 });
  for (let k = 0; k < 5; k++) {
    const m = instance(models, 'bomber'); const b = m ? m.obj : person('#2b2b2b', false);
    if (m) { m.play(k % 2 ? 'walk' : 'idle'); m.mixer && mixers.push(m.mixer); b.rotation.y = k * 1.3; }
    b.position.set(cx - 10 + k * 6, 0, cz - 3 + (k % 2) * 4); scene.add(b);
  }
  const mat = new THREE.MeshLambertMaterial({ color: '#8f8579' });
  for (let k = 0; k < 40; k++) { const s = 1 + r() * 2.2; const d = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), mat); d.position.set(cx + 8 + (r() - .5) * 40, s * .4, z.z0 - 2 + r() * 10); d.castShadow = true; scene.add(d); }
  const lbl = labelSprite('ZONA VERMELLA · NOMÉS RESCAT', '#ffffff', '#c62828'); lbl.position.set(cx, 8, cz); lbl.scale.set(36, 4.5, 1); scene.add(lbl);
  // Llums dels Bombers
  const light = new THREE.Mesh(new THREE.BoxGeometry(2, .4, .5), new THREE.MeshBasicMaterial({ color: '#1e88e5' })); light.position.set(cx - 30, 3.5, cz + 2); scene.add(light);
  anim.push(t => { light.material.color.set(Math.sin(t * 12) > 0 ? '#1e88e5' : '#0d2a4a'); });
}

export function labelSprite(text, fg = '#ffffff', bg = 'rgba(30,39,66,.92)') {
  const c = document.createElement('canvas'), g = c.getContext('2d'); g.font = 'bold 44px DM Sans, sans-serif';
  const w = Math.ceil(g.measureText(text).width) + 40; c.width = w; c.height = 64;
  g.fillStyle = bg; g.fillRect(0, 0, w, 64); g.font = 'bold 44px DM Sans, sans-serif'; g.fillStyle = fg; g.textBaseline = 'middle'; g.fillText(text, 20, 34);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: true })); s.scale.set(w / 64 * 4, 4, 1);
  return s;
}
