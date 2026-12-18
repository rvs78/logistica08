// Geometria procedural de l'Eixample (illes amb xamfrans i pati interior), Sagrada Família, Glòries,
// zona vermella, avisos i obstacles. Retorna els col·lisionadors per a car.js.
import * as THREE from 'three';
import { mergeGeometries } from '../../vendor/addons/utils/BufferGeometryUtils.js';
import { BLOCK, STREET, P, CHAMFER, COLS, ROWS, SAGRADA, GLORIES, HOSPITAL, RED_ZONE, INCIDENTS } from '../../data/scenario.js';
import { rng } from '../triage/start.js';
import { instance, victimModel } from './models.js';
import { canvasTex, FACADE_STYLES, facadeStyleTex, shopAtlases } from './materials.js';
import { buildProps, Batch, Kit, carGeometry, busGeometry, mat4 } from './props.js';
import { createTraffic, laneDistance } from './traffic.js';

const H = BLOCK / 2, DEPTH = 19;

/* ---------- Textures fetes amb canvas (sense fitxers; les de façana i aparadors són a materials.js) ---------- */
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
  const colliders = { blocks: [], circles: [], patients: [] };
  const anim = []; // objectes animats (fars, polsos)

  // Terra: asfalt.
  let groundMat;
  if (mats?.asphalt?.map) { groundMat = mats.asphalt; groundMat.color = new THREE.Color('#a4a6ab'); for (const k of ['map', 'normalMap', 'roughnessMap']) groundMat[k]?.repeat.set(380, 380); }
  else { const asph = asphaltTex(); asph.repeat.set(60, 60); groundMat = new THREE.MeshLambertMaterial({ map: asph }); }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), groundMat);
  ground.rotation.x = -Math.PI / 2; ground.position.set(COLS * P / 2, 0, ROWS * P / 2); ground.receiveShadow = true; scene.add(ground);

  // Façanes: Eixample modernista (amb balcons o tribunes), esquerdades, blocs dels 70 i oficines amb mur cortina.
  const plaster = mats?.plasterImg || [];
  const facadeMats = FACADE_STYLES.map((st, k) => {
    const map = facadeStyleTex(st, r, plaster[k % Math.max(1, plaster.length)]);
    map.repeat.set(.5, .5); map.offset.set(0, .3125); // rajola de 2 × 2 unitats; les plantes comencen a 4,4 m (sobre els aparadors)
    if (st.style === 'office') return mats?.pbr ? new THREE.MeshStandardMaterial({ map, roughness: .22, metalness: .55 }) : new THREE.MeshLambertMaterial({ map });
    return mats?.pbr
      ? new THREE.MeshStandardMaterial({ map, normalMap: st.style === 'block' ? null : mats.plasterNor[k % 3] || null, normalScale: new THREE.Vector2(.6, .6), roughness: .92, metalness: 0 })
      : new THREE.MeshLambertMaterial({ map });
  });
  facadeMats.forEach(m => { if (m.normalMap) m.normalMap.repeat.set(1, 1); });
  const pickStyle = damaged => { const u = r(), two = k => k + Math.floor(r() * 2); if (damaged) return two(5); if (u < .55) return Math.floor(r() * 5); if (u < .66) return two(5); if (u < .84) return two(7); return two(9); };
  // Aparadors de planta baixa (3 atles): botigues, portals d'escala, locals en lloguer i persianes abaixades.
  const shopA = shopAtlases(r);
  const shopMats = shopA.texs.map(map => mats?.pbr ? new THREE.MeshStandardMaterial({ map, roughness: .55, metalness: .05 }) : new THREE.MeshLambertMaterial({ map }));
  const shops = []; const batch = new Batch();
  const NSH = 12, cellOf = (i, dmg) => shopA.cells[i + (dmg ? NSH : 0)];
  const pickCell = (dmg, office) => {
    const u = r();
    if (u < .08) return shopA.cells[2 * NSH + 2];                         // es lloga
    if (u < .17) return shopA.cells[2 * NSH + 3 + (r() < .5 ? 0 : 1)];   // persiana abaixada
    if (dmg && u < .24) return shopA.cells[2 * NSH + 5];                 // tancat per emergència
    if (office && r() < .55) return cellOf(r() < .5 ? 9 : 10, dmg);      // banc o oficines
    return cellOf(Math.floor(r() * NSH), dmg);
  };
  const shopQuad = (x, z, ry, w, cell, inPlay) => {
    const g = new THREE.PlaneGeometry(w, 4.4), uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) ? cell.u1 : cell.u0, uv.getY(k) ? cell.v1 : cell.v0);
    batch.put('shop' + cell.atlas, g, mat4(x, 2.2, z, ry));
    shops.push({ x, z, ry, w, cell, inPlay });
  };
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
    const sw = new THREE.ShapeGeometry(octShape(H + 5, CHAMFER + 3)); sw.rotateX(-Math.PI / 2); sw.translate(cx, .12, cz); walks.push(sw);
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
    const cl = CHAMFER * Math.SQRT2, off = (2 * H - CHAMFER - DEPTH * Math.SQRT2) / 2 - .05;
    // Xamfrans: la cara exterior del bloc coincideix amb la línia del xamfrà (llargada = cl; abans el bloc anava en radial i sobresortia).
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => sides.push({ x: cx + sx * off, z: cz + sz * off, ry: sx * sz > 0 ? Math.PI / 4 : -Math.PI / 4, len: cl }));
    sides.forEach((s, k) => {
      let hgt = 17 + Math.floor(r() * 4) * 3.2;
      // Danys del terratrèmol: alguns trams més baixos i amb runa.
      const damaged = inPlay && r() < .07;
      if (damaged) hgt *= .55;
      const st = pickStyle(damaged), office = FACADE_STYLES[st].style === 'office';
      if (office && !damaged) hgt += 6.4;
      const g = boxUV(new THREE.BoxGeometry(s.len, hgt, DEPTH), s.len, hgt, DEPTH);
      g.rotateY(s.ry); g.translate(s.x, hgt / 2, s.z);
      byMat[st].push(g);
      // Aparadors a la façana exterior (8 locals per costat, 2 al xamfrà).
      {
        const dx = s.x - cx, dz = s.z - cz, n = Math.hypot(dx, dz) || 1, nx = dx / n, nz = dz / n, ry = Math.atan2(nx, nz), tx = Math.cos(ry), tz = -Math.sin(ry);
        const fx = s.x + nx * (DEPTH / 2 + .07), fz = s.z + nz * (DEPTH / 2 + .07), chamf = k >= 4;
        const units = chamf ? 2 : 8, w = chamf ? CHAMFER * Math.SQRT2 / 2 : s.len / 8, portal = chamf ? -1 : 2 + Math.floor(r() * 4);
        const dmg = damaged || (inPlay && r() < .22);
        for (let u = 0; u < units; u++) {
          const a = (u - (units - 1) / 2) * w;
          const cell = u === portal ? shopA.cells[2 * NSH + (r() < .5 ? 0 : 1)] : pickCell(dmg && r() < (damaged ? .9 : .45), office);
          shopQuad(fx + tx * a, fz + tz * a, ry, w - .02, cell, inPlay);
        }
      }
      const rf = boxUV(new THREE.BoxGeometry(s.len - .6, .6, DEPTH - .6), (s.len - .6) / 1.2, .6, (DEPTH - .6) / 1.2); rf.rotateY(s.ry); rf.translate(s.x, hgt + .3, s.z); roofs.push(rf);
      if (damaged) {
        const dx = s.x - cx, dz = s.z - cz, n = Math.hypot(dx, dz) || 1;
        let o = DEPTH / 2 + 3, sp = 5;
        if (laneDistance(s.x + dx / n * o, s.z + dz / n * o) < sp * .9 + 1.7) { o = DEPTH / 2 + 1; sp = 2.6; } // no envaeix els carrils del trànsit
        rubble.push({ x: s.x + dx / n * o, z: s.z + dz / n * o, n: 10, sp });
      }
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
  const hospital = gloriesHospital(scene, anim, mats, colliders);
  redZone(scene, colliders, anim, r, models, mixers, batch);

  // Runa (obstacles circulars). Els cotxes abandonats, contenidors i la resta de mobiliari són a props.js.
  const debrisMat = mats?.rubble?.map ? mats.rubble : new THREE.MeshLambertMaterial({ color: '#9b9186' });
  const dodeca = [.5, 1].map(s => new THREE.DodecahedronGeometry(s, 0));
  const pile = (x, z, n, spread = 4, size = 1.4, collide = true) => {
    for (let k = 0; k < n; k++) { const s = size * (.5 + r()); batch.put('rubble', dodeca[1], mat4(x + (r() - .5) * spread * 2, s * .45, z + (r() - .5) * spread * 2, r() * 6, r() * 2, 0, s, s * (.6 + r() * .4), s)); }
    if (collide) colliders.circles.push({ x, z, r: spread * .9 });
  };
  rubble.forEach(rb => pile(rb.x, rb.z, rb.n, rb.sp)); // runa davant de les façanes danyades, cap al carrer
  const crushedGeo = ['#2b4c7e', '#8b1e1e', '#d9d9d9', '#3d3d3d'].map(c => carGeometry(c, .4));
  const car = (x, z, rot, crushed = false) => {
    batch.put('vc', crushedGeo[Math.floor(r() * crushedGeo.length)], mat4(x, 0, z, rot, 0, crushed ? (r() - .5) * .2 : 0, 1, crushed ? .6 : 1, 1));
    colliders.circles.push({ x, z, r: 2.3 });
  };
  // Restes del sisme als flancs del campament, fora de les rutes d'accés.
  const ruins = new Kit(), damage = rng(seed ^ 9841);
  for (const side of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const x = HOSPITAL.x - 20 + k * 14, z = HOSPITAL.z + side * (43 + damage() * 12);
      const h = 2 + damage() * 7;
      ruins.box(12, h, .55, '#9d8b7b', x, h / 2, z, .13, side * .13);
      ruins.box(11, .45, 5, '#81776f', x, h * .37, z - side * 2, .14, side * -.39, .14);
      for (let j = 0; j < 8; j++) ruins.box(.08, h + 1.3, .08, '#6d4934', x + j - 4, h / 2, z, 0, side * .13);
      colliders.circles.push({ x, z, r: 6 });
      for (let j = 0; j < 25; j++) {
        const size = .4 + damage() * 1.5;
        batch.put('rubble', dodeca[1], mat4(x + damage() * 12 - 6, size * .4, z - side * damage() * 6, damage() * 6, damage(), 0, size, size * .7, size));
      }
    }
  }
  batch.put('vc', ruins.geo());
  // Escenari de cada avís.
  const incidents = {};
  INCIDENTS.forEach(inc => {
    const grp = new THREE.Group(); grp.position.set(inc.x, 0, inc.z); scene.add(grp);
    // La runa i els vehicles queden a una banda. A l'altra hi ha les víctimes.
    const vertical = Math.abs(inc.x / P - Math.round(inc.x / P)) < .001;
    if (vertical) grp.rotation.y = Math.PI / 2;
    if (inc.kind === 'facade' || inc.kind === 'school')
      pile(inc.x - (vertical ? 7 : 0), inc.z - (vertical ? 0 : 7), 16, 3.8);
    if (inc.kind === 'car') {
      car(inc.x - 3, inc.z - 5.4, .3, true);
      car(inc.x + 4, inc.z - 5.8, -.2, true);
      pile(inc.x, inc.z - 6, 10, 2.8);
    }
    if (inc.kind === 'metro') {
      const rail = new Kit();
      rail.box(6, .18, 3, '#222730', 0, .14, 0);
      for (const z of [-1.45, 1.45]) {
        rail.box(6, .4, .18, '#817971', 0, .32, z);
        rail.box(6, .09, .09, '#43494e', 0, 1.12, z);
        for (let x = -3; x <= 3; x += .5) rail.box(.04, .7, .04, '#34383d', x, .78, z);
      }
      for (let i = 0; i < 7; i++) rail.box(.27, .02, 2.64, '#737881', 2.8 - i * .35, .24, 0);
      rail.box(.14, 3.4, .14, '#393f44', 2.7, 1.7, 1.4);
      batch.put('vc', rail.geo(), mat4(inc.x - 4, 0, inc.z - 6));
      const metro = labelSprite('M  ·  Sagrada Família', '#fff', '#bd142a');
      metro.position.set(-1.3, 3.45, -4.6); metro.scale.multiplyScalar(.16); grp.add(metro);
      for (const x of [-6, -4, -2]) colliders.circles.push({ x: inc.x + x, z: inc.z - 6, r: 1.5 });
    }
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
        if (lying) { f.rotation.set(-Math.PI / 2, 0, (k % 2 ? .4 : -.3)); f.position.y = .27; }
        else f.rotation.y = Math.PI * .8;
      } else f = person(v.arch === 'walker' ? '#3f6fb5' : '#7a4a8c', lying, 1.6);
      const px = (k - (inc.victims.length - 1) / 2) * 4, pz = lying ? 6.7 : 5.6;
      f.position.x = px; f.position.z = pz; grp.add(f);
      const center = f.localToWorld(new THREE.Vector3(0, lying ? .85 : 0, 0));
      colliders.patients.push({ x: center.x, z: center.z, r: lying ? 1.15 : .55, figure: f });
      return f;
    });
    grp.visible = false;
    incidents[inc.id] = { grp, beacon, ring, figs };
    anim.push(t => { beacon.material.opacity = .14 + .1 * Math.sin(t * 3); ring.scale.setScalar(1 + .08 * Math.sin(t * 3)); });
  });
  // Mobiliari urbà, ambient del terratrèmol i gent.
  const vcMat = mats?.pbr ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, metalness: .05 }) : new THREE.MeshLambertMaterial({ vertexColors: true });
  const batchMats = { vc: vcMat, rubble: debrisMat };
  shopMats.forEach((m, k) => { batchMats['shop' + k] = m; });
  const crowd = buildProps(scene, { r, quality, colliders, mats, models, anim, batch, shops, batchMats, debris: pile });
  batch.build(scene, batchMats, { cast: { vc: quality !== 'low', rubble: true } });
  // Trànsit civil (cotxes i autobusos en bucles fixos).
  const traffic = createTraffic(scene, { colliders, quality, geos: { car: carGeometry('#ffffff'), bus: busGeometry() }, mat: vcMat });
  const actors = [{ x: 0, z: 0, r: 2.6 }, { x: 0, z: 0, r: .8 }];
  const life = {
    traffic, crowd,
    update(dt, car, walker = null) {
      actors[0].x = car.x; actors[0].z = car.z; actors.length = 1;
      if (walker) { actors[1] = actors[1] || { r: .8 }; actors[1].x = walker.x; actors[1].z = walker.z; actors[1].r = .8; actors.length = 2; }
      traffic.update(dt, actors); crowd.update(dt, car, walker);
    }
  };
  return { colliders, anim, incidents, hospital, mixers, life };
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
  const stone = canvasTex(512, 512, ctx => {
    const random = rng(125);
    ctx.fillStyle = '#786852'; ctx.fillRect(0, 0, 512, 512);
    for (let j = 0; j < 32; j++) for (let i = -1; i < 16; i++) {
      ctx.fillStyle = 'hsl(35, 22%, ' + (55 + random() * 12) + '%)';
      ctx.fillRect(i * 32 + j % 2 * 16, j * 16, 31, 15);
    }
  });
  stone.repeat.set(4, 3);
  const mat = new THREE.MeshLambertMaterial({ map: stone }), dark = new THREE.MeshLambertMaterial({ color: '#8c7b62' });
  const g = new THREE.Group(); g.position.set(c.x, 0, c.z);
  const nave = new THREE.Mesh(new THREE.BoxGeometry(60, 26, 34), mat); nave.position.y = 13; g.add(nave);
  const apse = new THREE.Mesh(new THREE.CylinderGeometry(18, 20, 30, 16), mat); apse.position.set(0, 15, -24); g.add(apse);
  const tower = (x, z, h, rad, m = mat) => { const t = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 10), m); t.position.set(x, h / 2, z); t.castShadow = true; g.add(t); };
  [-18, -6, 6, 18].forEach(x => { tower(x, 20, 58, 4.2); tower(x, -18, 52, 4); });
  tower(0, 0, 86, 7, dark); tower(-12, -6, 66, 5); tower(12, -6, 66, 5); tower(0, -16, 70, 5.5);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(g);
  const arches = new Kit();
  for (let i = -4; i <= 4; i++) {
    const a = i * .29;
    const px = Math.sin(a) * 19.5, pz = -24 - Math.cos(a) * 19.5;
    arches.box(1.1, 21, 2.3, '#ac987a', px, 10.5, pz, -a);
    arches.add(new THREE.ConeGeometry(1.15, 5, 6), '#988266', px, 23.5, pz);
    for (let k = 0; k < 2; k++) {
      const t = a + .09 + .1 * k;
      arches.box(1.25, 9, .8, '#42444a', Math.sin(t) * 19, 13, -24 - Math.cos(t) * 19, -t);
    }
  }
  const facade = new THREE.Mesh(arches.geo(), new THREE.MeshLambertMaterial({ vertexColors: true }));
  facade.castShadow = true; g.add(facade);
  // Plaça (arbres)
  const grove = new Kit();
  for (const [dx, dz] of [[-44, -44], [44, -44], [-44, 44], [44, 44], [-44, 0], [44, 0]]) {
    grove.cyl(.27, .48, 5.2, 8, '#6f5842', dx, 2.6, dz);
    for (const side of [-1, 1]) {
      grove.cyl(.11, .23, 3.5, 6, '#6f5842', dx + side * .9, 4.1, dz, 0, 0, -.62 * side);
      grove.add(new THREE.IcosahedronGeometry(2.85, 1), side > 0 ? '#637c4b' : '#4e6a39', dx + side * 1.65, 6.1, dz);
    }
    grove.add(new THREE.IcosahedronGeometry(3.1, 1), '#58723a', dx, 8, dz + 1);
  }
  const trees = new THREE.Mesh(grove.geo(), new THREE.MeshLambertMaterial({ vertexColors: true }));
  trees.castShadow = true; g.add(trees);
}

function gloriesHospital(scene, anim, mats, colliders) {
  const g = new THREE.Group(); g.position.set(HOSPITAL.x, 0, HOSPITAL.z); scene.add(g);
  const width = GLORIES.x1 - GLORIES.x0, depth = GLORIES.z1 - GLORIES.z0;
  const pavement = mats?.asphalt?.clone() || new THREE.MeshLambertMaterial();
  pavement.color.set('#cdc2ae');
  const geo = new THREE.PlaneGeometry(width, depth), uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * width / 3000, uv.getY(i) * depth / 3000);
  const pav = new THREE.Mesh(geo, pavement);
  pav.rotation.x = -Math.PI / 2; pav.position.set((GLORIES.x0 + GLORIES.x1) / 2 - HOSPITAL.x, .025, 0); pav.receiveShadow = true; g.add(pav);
  const tentMat = new THREE.MeshLambertMaterial({ map: canvasTex(512, 128, ctx => {
    ctx.fillStyle = '#edece4'; ctx.fillRect(0, 0, 512, 128);
    for (let i = 0; i < 512; i += 4) {
      ctx.fillStyle = 'rgba(80,74,63,' + (.035 + .035 * Math.sin(i * 1.7)) + ')';
      ctx.fillRect(i, 0, 4, 128);
    }
    ctx.fillStyle = '#9b9e98';
    for (let i = 0; i < 512; i += 64) ctx.fillRect(i, 0, 2, 128);
  }) });
  const detail = new Kit(), rearSigns = [];
  const tent = (x, z, w, d, label) => {
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, 3.2, d), tentMat); base.position.set(x, 1.6, z);
    // Teulada a dues aigües: prisma triangular amb l'eix al llarg de la tenda i el carener amunt.
    const r = d / 2, rg = new THREE.CylinderGeometry(r, r, w, 3, 1); rg.rotateX(-Math.PI / 2); rg.rotateY(Math.PI / 2); rg.scale(1, .6, d / (r * Math.sqrt(3)));
    const roof = new THREE.Mesh(rg, tentMat); roof.position.set(x, 3.2 + r * .3, z);
    base.castShadow = roof.castShadow = true; g.add(base, roof);
    const front = x - w / 2;
    detail.box(w + .08, .5, d + .08, '#354753', x, .32, z);
    detail.box(.15, 2.7, 3.4, '#24323a', front - .06, 1.36, z);
    for (const side of [-1, 1]) {
      detail.box(.35, 2.8, .26, '#b9bcae', front - .16, 1.4, z + side * 1.8);
      detail.box(.12, 1, 1.65, '#63777e', front - .07, 1.75, z + side * 3.4);
      detail.box(w + .1, .16, .16, '#566368', x, 3.19, z + side * d / 2);
    }
    detail.box(1.9, .16, 4.2, '#42667a', front - .85, 2.85, z);
    if (label) {
      const sign = labelSprite(label, '#fff', '#163b54');
      sign.position.set(front - .25, 4.15, z); sign.scale.multiplyScalar(.44); g.add(sign);
      if (x > 0) rearSigns.push(sign);
    }
    // Mateixa petjada que la tenda, sense bloquejar els passadissos.
    for (let u = -w / 2 + 4; u <= w / 2 - 3; u += 4)
      colliders.circles.push({ x: HOSPITAL.x + x + u, z: HOSPITAL.z + z, r: 5.1 });
  };
  tent(-20, -18, 24, 10, 'PMA'); tent(-20, 0, 24, 10, 'TRIATGE START'); tent(-20, 18, 24, 10, 'PME');
  tent(12, -24, 22, 10, 'VERMELL'); tent(12, -8, 22, 10, 'GROC'); tent(12, 8, 22, 10, 'VERD'); tent(12, 24, 22, 10);
  // Carril de recepció i balises reflectants a la vora de l'anell.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) detail.box(3, .025, .24, '#eee9d9', -86 + i * 5, .065, side * 3.2);
    for (let i = 0; i < 5; i++) {
      const x = -63 + i * 6, z = side * 4.5;
      detail.box(.62, .09, .62, '#27292a', x, .075, z);
      detail.cyl(.06, .26, .85, 8, '#f76421', x, .54, z);
      detail.cyl(.13, .17, .16, 8, '#fff', x, .6, z);
    }
    detail.box(4, .03, .52, '#fff', -55, .08, side * 1.16, side * .61);
  }
  const fittings = new THREE.Mesh(detail.geo(), new THREE.MeshLambertMaterial({ vertexColors: true }));
  fittings.castShadow = true; fittings.receiveShadow = true; g.add(fittings);
  const heli = new THREE.Mesh(new THREE.RingGeometry(9, 10.5, 40), new THREE.MeshBasicMaterial({ color: '#f4d03f', side: THREE.DoubleSide }));
  heli.rotation.x = -Math.PI / 2; heli.position.set(52, .12, -60); g.add(heli);
  const hs = labelSprite('H', '#f4d03f', 'rgba(0,0,0,0)'); hs.position.set(52, 1, -60); hs.scale.set(10, 5, 1); g.add(hs);
  // Zona de descàrrega (anell verd)
  const dock = new THREE.Mesh(new THREE.RingGeometry(HOSPITAL.r - 2, HOSPITAL.r, 48), new THREE.MeshBasicMaterial({ color: '#2e7d32', transparent: true, opacity: .85, side: THREE.DoubleSide }));
  dock.rotation.x = -Math.PI / 2; dock.position.set(HOSPITAL.door.x - HOSPITAL.x, .2, HOSPITAL.door.z - HOSPITAL.z); g.add(dock);
  anim.push(t => { dock.material.opacity = .45 + .4 * Math.abs(Math.sin(t * 2)); });
  const sign = labelSprite('HOSPITAL DE CAMPANYA · GLÒRIES', '#ffffff', '#1E2742'); sign.position.set(-31, 8.3, 0); sign.scale.set(22, 1.9, 1); g.add(sign);
  // Torre Glòries (fita)
  const tg = new THREE.Mesh(new THREE.CapsuleGeometry(14, 90, 6, 20), new THREE.MeshLambertMaterial({ color: '#4d6fa8' }));
  tg.position.set(GLORIES.x1 + 90 - HOSPITAL.x, 59, P * 1.5 - HOSPITAL.z); tg.castShadow = true; g.add(tg);
  return { group: g, dock, rearSigns };
}

function redZone(scene, colliders, anim, r, models, mixers, batch) {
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
    if (m) { m.play('idle'); m.mixer && mixers.push(m.mixer); b.rotation.y = k * 1.3; }
    b.position.set(cx - 10 + k * 6, 0, cz - 3 + (k % 2) * 4); scene.add(b);
  }
  const dd = new THREE.DodecahedronGeometry(1, 0);
  for (let k = 0; k < 40; k++) { const s = 1 + r() * 2.2; batch.put('rubble', dd, mat4(cx + 8 + (r() - .5) * 40, s * .4, z.z0 - 2 + r() * 10, r() * 6, 0, 0, s)); }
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
