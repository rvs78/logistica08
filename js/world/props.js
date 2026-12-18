// Mobiliari urbà i ambient del terratrèmol: arbres, fanals, semàfors, senyals, plaques de carrer, contenidors,
// runa, maons, vidres, cotxes bolcats, tanques, parades d'autobús, columnes de fum i vida (gent que fuig, grups
// i agents de trànsit). Tot el que és estàtic es fusiona en poques malles (vegeu Batch) per estalviar crides de dibuix.
import * as THREE from 'three';
import { mergeGeometries } from '../../vendor/addons/utils/BufferGeometryUtils.js';
import { P, COLS, ROWS, BLOCK, CHAMFER, SAGRADA, GLORIES, HOSPITAL, RED_ZONE, INCIDENTS, AFTERSHOCKS, VSTREETS, HSTREETS, BOUNDS } from '../../data/scenario.js';
import { signAtlas, plateAtlas, smokeTex, SIGN } from './materials.js';
import { instance } from './models.js';
import { LOOPS, lanePaths, laneDistance } from './traffic.js';

const H = BLOCK / 2;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
/** Matriu de col·locació: primer balanceig (rz), després inclinació (rx) i finalment gir (ry). */
export function mat4(x, y, z, ry = 0, rx = 0, rz = 0, sx = 1, sy = sx, sz = sx) { _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e); return _m.clone().compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz)); }
const KEEP = ['position', 'normal', 'uv', 'color'];
function clean(geo) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  for (const k of Object.keys(g.attributes)) if (!KEEP.includes(k)) g.deleteAttribute(k);
  return g;
}
function paint(g, col) {
  _c.set(col); const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
/** Peces amb color de vèrtex fusionades en una sola geometria (prefabricat). */
export class Kit {
  constructor() { this.parts = []; }
  add(geo, col, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) { const g = paint(clean(geo), col); g.applyMatrix4(mat4(x, y, z, ry, rx, rz)); this.parts.push(g); return this; }
  box(w, h, d, col, x, y, z, ry, rx, rz) { return this.add(new THREE.BoxGeometry(w, h, d), col, x, y, z, ry, rx, rz); }
  cyl(rt, rb, h, seg, col, x, y, z, ry, rx, rz) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), col, x, y, z, ry, rx, rz); }
  geo() { return mergeGeometries(this.parts); }
}
/** Acumula geometries per material i les fusiona al final (una crida de dibuix per material). */
export class Batch {
  constructor() { this.g = new Map(); }
  put(key, geo, m) { const g = clean(geo.clone()); if (m) g.applyMatrix4(m); (this.g.get(key) || this.g.set(key, []).get(key)).push(g); }
  build(scene, mats, { cast = {}, receive = true } = {}) {
    const out = {};
    for (const [k, list] of this.g) {
      if (!list.length || !mats[k]) continue;
      const hasColor = list.some(g => g.attributes.color);
      list.forEach(g => { if (hasColor && !g.attributes.color) paint(g, '#ffffff'); if (!hasColor && g.attributes.color) g.deleteAttribute('color'); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); });
      // Els objectes més nombrosos s'agrupen per sectors. Three.js pot descartar
      // sectors sencers fora de càmera, també al pas de les ombres.
      const sectors = new Map();
      for (const part of list) {
        const pos = part.attributes.position;
        const id = (k === 'vc' || k === 'rubble')
          ? Math.floor(pos.getX(0) / (P * 2)) + ',' + Math.floor(pos.getZ(0) / (P * 2)) : 'all';
        if (!sectors.has(id)) sectors.set(id, []);
        sectors.get(id).push(part);
      }
      const group = new THREE.Group(); group.name = 'city:' + k;
      for (const pieces of sectors.values()) {
        const mesh = new THREE.Mesh(mergeGeometries(pieces), mats[k]);
        mesh.castShadow = !!cast[k]; mesh.receiveShadow = receive; group.add(mesh);
      }
      scene.add(group); out[k] = group;
    }
    return out;
  }
}

/* ---------- Prefabricats ---------- */
export function carGeometry(body = '#ffffff', dusty = 0) {
  const k = new Kit(), c = new THREE.Color(body).lerp(new THREE.Color('#b8ab98'), dusty), glass = '#1f262d';
  k.box(1.8, .62, 4.2, c, 0, .62, 0).box(1.62, .58, 2.2, c, 0, 1.2, -.25);
  k.box(1.66, .4, 2.0, glass, 0, 1.22, -.25).box(1.5, .42, 2.26, glass, 0, 1.2, -.25);
  k.box(1.84, .18, .2, '#2a2a2a', 0, .42, 2.1).box(1.84, .18, .2, '#2a2a2a', 0, .42, -2.1);
  for (const s of [-1, 1]) { k.box(.36, .14, .06, '#f2f0e0', s * .6, .74, 2.11).box(.36, .14, .06, '#9e1b1b', s * .6, .74, -2.11); }
  for (const x of [-.86, .86]) for (const z of [-1.35, 1.35]) k.cyl(.34, .34, .24, 10, '#141414', x, .34, z, 0, 0, Math.PI / 2);
  return k.geo();
}
export function busGeometry() {
  const k = new Kit();
  k.box(2.55, 1.15, 12, '#d8392b', 0, .95, 0).box(2.57, 1.0, 11.6, '#1d252c', 0, 2.05, 0).box(2.55, .5, 12, '#ececec', 0, 2.8, 0);
  k.box(2.3, 1.45, .06, '#1d252c', 0, 1.85, 6.0).box(1.8, .28, .05, '#ff9800', 0, 2.78, 6.02).box(2.2, .4, .06, '#2a2a2a', 0, .45, 6.0);
  for (const z of [3.6, -.8]) k.box(.05, 2.1, 1.2, '#2a3036', -1.29, 1.45, z);
  for (const s of [-1, 1]) k.box(.4, .16, .06, '#f2f0e0', s * .85, .8, 6.03);
  for (const x of [-1.1, 1.1]) for (const z of [-4.2, 4.2]) k.cyl(.48, .48, .3, 12, '#141414', x, .48, z, 0, 0, Math.PI / 2);
  return k.geo();
}
const TREE_COLS = ['#55703f', '#4d6a38', '#647d45', '#5d6e3a'];
function treeGeo(v) {
  const k = new Kit();
  k.cyl(.12, .2, 5.2, 6, '#6b5a48', 0, 2.6, 0).cyl(.07, .1, 1.6, 5, '#6b5a48', .5, 5.3, .2, 0, 0, -.5);
  k.add(new THREE.IcosahedronGeometry(1.9, 1), TREE_COLS[v % 4], 0, 6.6, 0, v);
  k.add(new THREE.IcosahedronGeometry(1.3, 0), TREE_COLS[(v + 1) % 4], .9, 7.4, .4, v * 2);
  k.add(new THREE.IcosahedronGeometry(1.2, 0), TREE_COLS[(v + 2) % 4], -1, 6.9, -.6, v * 3);
  return k.geo();
}
function lampGeo() { // fanal: pal, braç cap a la calçada (−Z local) i lluminària (apagada: no hi ha llum)
  return new Kit().cyl(.07, .11, 7.4, 6, '#3c3f42', 0, 3.7, 0).box(.08, .08, 1.7, '#3c3f42', 0, 7.3, -.8).box(.34, .16, .62, '#55595e', 0, 7.22, -1.6).box(.3, .03, .5, '#c8cbc2', 0, 7.13, -1.6).geo();
}
function trafficLightGeo() { // semàfor: el davant mira a +Z local
  const k = new Kit().cyl(.07, .07, 3.3, 6, '#2f3a33', 0, 1.65, 0).box(.34, .98, .26, '#1e2420', 0, 3.75, 0);
  k.box(.2, .2, .04, '#3a1010', 0, 4.06, .14).box(.2, .2, .04, '#0e2a14', 0, 3.42, .14);
  for (const y of [4.06, 3.74, 3.42]) k.box(.28, .04, .12, '#1e2420', 0, y + .13, .17);
  return k.geo();
}
function signPostGeo() { return new Kit().cyl(.04, .04, 2.6, 6, '#8d9296', 0, 1.3, 0).box(.62, .62, .02, '#8d9296', 0, 2.35, -.03).geo(); }
function coneGeo() { return new Kit().box(.42, .04, .42, '#222222', 0, .02, 0).cyl(.03, .17, .7, 8, '#ff6d00', 0, .37, 0).cyl(.1, .13, .14, 8, '#f4f4f4', 0, .42, 0).geo(); }
function fenceGeo() { // tanca metàl·lica de 2,4 m amb franges vermelles i blanques (precinte)
  const k = new Kit();
  for (const x of [-1.15, 1.15]) { k.box(.05, 1.05, .05, '#d5d7d9', x, .55, 0).box(.5, .07, .26, '#3a3a3a', x, .04, 0); }
  for (let s = 0; s < 6; s++) k.box(.38, .22, .03, s % 2 ? '#e8e8e8' : '#c62828', -.95 + s * .38, .95, 0);
  k.box(2.3, .03, .02, '#d5d7d9', 0, .3, 0).box(2.3, .03, .02, '#d5d7d9', 0, .62, 0);
  return k.geo();
}
const BIN_T = [['#5d6166', '#3a3d40'], ['#e2b21c', '#b98f0e'], ['#1f5fa8', '#16467d'], ['#6b4a2b', '#4a321d']];
function containerGeo(t) {
  if (t === 4) return new Kit().cyl(.75, .8, 1.3, 10, '#2f7a3c', 0, .65, 0).add(new THREE.SphereGeometry(.75, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), '#2f7a3c', 0, 1.3, 0).geo(); // iglú de vidre
  const [c, l] = BIN_T[t];
  return new Kit().box(1.6, 1.35, 1.25, c, 0, .78, 0).box(1.66, .12, 1.32, l, 0, 1.5, 0).box(1.4, .06, .06, '#2a2a2a', 0, 1.2, .66).box(.1, .1, .1, '#111', -.7, .08, -.5).box(.1, .1, .1, '#111', .7, .08, -.5).geo();
}
function shelterGeo() { // parada d'autobús: davant (obert) a +Z local
  const k = new Kit();
  for (const x of [-1.9, 1.9]) for (const z of [-.6, .5]) k.box(.08, 2.4, .08, '#5f666d', x, 1.2, z);
  k.box(4.2, .1, 1.5, '#5f666d', 0, 2.45, 0).box(3.4, .08, .4, '#6d5a3f', 0, .48, -.35).box(3.4, .45, .06, '#6d5a3f', 0, .78, -.56);
  return k.geo();
}
function bagGeo() { return new Kit().add(new THREE.IcosahedronGeometry(.32, 0), '#1c1c1c', 0, .25, 0).geo(); }
function brickGeo() { return new Kit().box(.24, .08, .12, '#9a4b32').geo(); }

/* ---------- Carrers jugables (trams de vorera rectes) ---------- */
function segments() {
  const out = [];
  for (let i = 0; i <= COLS; i++) for (let j = 0; j < ROWS; j++) for (const side of [-1, 1]) {
    if (i === COLS && side > 0) continue; // a l'est de Cartagena hi ha l'esplanada de les Glòries
    out.push({ axis: 'v', line: i, seg: j, side, a: j * P + 27, b: (j + 1) * P - 27, at: (t, o) => [i * P + side * o, t], ry: side > 0 ? Math.PI / 2 : -Math.PI / 2 });
  }
  for (let j = 0; j <= ROWS; j++) for (let i = 0; i < COLS; i++) for (const side of [-1, 1]) {
    out.push({ axis: 'h', line: j, seg: i, side, a: i * P + 27, b: (i + 1) * P - 27, at: (t, o) => [t, j * P + side * o], ry: side > 0 ? 0 : Math.PI });
  }
  return out; // ry: gir perquè el −Z local miri cap a la calçada
}
const nearInc = (x, z, d) => INCIDENTS.some(i => Math.hypot(i.x - x, i.z - z) < d) || AFTERSHOCKS.some(a => Math.hypot(a.x - x, a.z - z) < d * .7);
const inRed = (x, z, m = 6) => x > RED_ZONE.x0 - m - 10 && x < RED_ZONE.x1 + m + 10 && z > RED_ZONE.z0 - m && z < RED_ZONE.z1 + m;
const blockExists = (bi, bj) => !(bi === SAGRADA.col && bj === SAGRADA.row) && !(bi >= COLS && bj >= -1 && bj <= ROWS);

/**
 * Vesteix la ciutat. ctx: { r, quality, colliders, mats, models, anim, batch, debris(x,z,n,spread,size,collide), shops }
 * Retorna { update(dt, car, walker) } per a la gent animada.
 */
export function buildProps(scene, ctx) {
  const { r, quality, colliders, mats, models, anim, batch, debris, shops, batchMats: bm } = ctx;
  const lo = quality === 'low', hi = quality === 'high', pbr = !!mats?.pbr, DS = THREE.DoubleSide;
  bm.sign = new THREE.MeshLambertMaterial({ map: signAtlas(), alphaTest: .5, side: DS });
  bm.glass = pbr ? new THREE.MeshStandardMaterial({ color: '#dbeef7', metalness: .9, roughness: .08, side: DS }) : new THREE.MeshBasicMaterial({ color: '#cfe3ec', side: DS });
  bm.glass2 = new THREE.MeshLambertMaterial({ color: '#a9c4cf', transparent: true, opacity: .35, side: DS, depthWrite: false });
  bm.amber = new THREE.MeshBasicMaterial({ color: '#ffb300' });   // semàfors en ambre intermitent (bateria)
  bm.police = new THREE.MeshBasicMaterial({ color: '#1e88e5' });  // pont de llums dels cotxes patrulla
  anim.push(t => { bm.amber.color.set(Math.sin(t * 4.5) > 0 ? '#ffb300' : '#3a2a08'); bm.police.color.set(Math.sin(t * 13) > 0 ? '#2196f3' : (Math.sin(t * 13 + 1.5) > 0 ? '#e53935' : '#0d2a4a')); });
  const segs = segments();
  const pre = {
    tree: [0, 1, 2, 3].map(treeGeo), lamp: lampGeo(), light: trafficLightGeo(), post: signPostGeo(), cone: coneGeo(), fence: fenceGeo(),
    bins: [0, 1, 2, 3, 4].map(containerGeo), shelter: shelterGeo(), bag: bagGeo(), brick: brickGeo()
  };
  const signPlane = new THREE.PlaneGeometry(.62, .62);
  const atlasUV = (geo, cell, n = 4) => { const g = geo.clone(), uv = g.attributes.uv, u0 = (cell % n) / n, v0 = 1 - (Math.floor(cell / n) + 1) / n; for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) / n, v0 + uv.getY(i) / n); return g; };
  const signGeos = Object.values(SIGN).map(c => atlasUV(signPlane, c));
  const vc = (geo, m) => batch.put('vc', geo, m);
  const sign = (cell, x, y, z, ry, rx = 0, rz = 0) => { batch.put('sign', signGeos[cell], mat4(x, y, z, ry, rx, rz)); };
  const circle = (x, z, rad) => colliders.circles.push({ x, z, r: rad });

  /* --- Voreres: arbres, fanals, runa de façana, maons i tanques --- */
  for (const s of segs) {
    for (let t = s.a + 3, k = 0; t <= s.b - 3; t += 9, k++) {
      const [x, z] = s.at(t, 7.9);
      if (inRed(x, z) || nearInc(x, z, 14)) continue;
      if ((k % 4 === 0 && (!lo || k % 8 === 0)) || (hi && k % 2 === 0)) { const v = Math.floor(r() * 4), tilt = r() < .06 ? .35 : 0; vc(pre.tree[v], mat4(x, 0, z, r() * 6, tilt, 0, .85 + r() * .3)); }
      else if (k % 4 === 1 && (s.side > 0) === ((s.seg + s.line) % 2 === 0)) { const [lx, lz] = s.at(t, 7.5), bent = r() < .15; vc(pre.lamp, mat4(lx, 0, lz, s.ry, bent ? .25 + r() * .25 : 0, bent ? (r() - .5) * .4 : 0)); }
    }
    // Runa i maons caiguts al peu de les façanes (no tallen el pas de la calçada)
    const nPiles = lo ? 1 : hi ? 4 : 3;
    for (let n = 0; n < nPiles; n++) {
      if (r() < .45) continue;
      const t = s.a + r() * (s.b - s.a), [x, z] = s.at(t, 9);
      if (inRed(x, z) || nearInc(x, z, 12)) continue;
      debris(x, z, 4 + Math.floor(r() * 5), 1.3, .55, false);
      for (let b = 0; b < 8; b++) { const [bx, bz] = s.at(t + (r() - .5) * 5, 6.2 + r() * 3.6); vc(pre.brick, mat4(bx, .05, bz, r() * 6, (r() - .5) * .3, 0)); }
      if (r() < .4) { // tanca i rètol de perill
        for (let f = -1; f <= 1; f++) { const [fx, fz] = s.at(t + f * 2.4, 7.6); vc(pre.fence, mat4(fx, 0, fz, s.axis === 'v' ? Math.PI / 2 : 0)); }
        const [sx, sz] = s.at(t + 4.2, 7.6); vc(pre.post, mat4(sx, 0, sz, s.ry + Math.PI)); sign(SIGN.rubble, sx, 2.35, sz, s.ry + Math.PI);
      }
    }
  }

  /* --- Cruïlles: semàfors (molts apagats; alguns en ambre intermitent), senyals i plaques --- */
  const plateNames = [...VSTREETS.map(n => street(n)), ...HSTREETS.map(n => street(n))];
  const plates = plateAtlas(plateNames); bm.plate = new THREE.MeshLambertMaterial({ map: plates.tex });
  const plateGeo = new THREE.PlaneGeometry(2.3, .58);
  const amberGeo = new THREE.BoxGeometry(.2, .2, .04);
  for (let i = 0; i <= COLS; i++) for (let j = 0; j <= ROWS; j++) {
    const nx = i * P, nz = j * P;
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const bi = sx > 0 ? i : i - 1, bj = sz > 0 ? j : j - 1;
      if (!blockExists(bi, bj) && !(bi === SAGRADA.col && bj === SAGRADA.row)) continue;
      // Semàfor a la cantonada de la vorera, mirant el trànsit que arriba pel carrer mar-muntanya.
      const lx = nx + sx * 7.6, lz = nz + sz * 22;
      if (!inRed(lx, lz) && !nearInc(lx, lz, 10)) {
        const bend = r() < .18, ry = sz > 0 ? 0 : Math.PI, m = mat4(lx, 0, lz, ry, bend ? (r() - .5) * .6 : 0, bend ? (r() - .5) * .5 : 0);
        vc(pre.light, m); circle(lx, lz, .3);
        if (r() < .5) batch.put('amber', amberGeo, m.clone().multiply(mat4(0, 3.74, .14)));
        if (r() < .4) { const px = nx + sx * 22, pz = nz + sz * 7.6, sry = sx > 0 ? Math.PI / 2 : -Math.PI / 2; vc(pre.post, mat4(px, 0, pz, sry)); sign([SIGN.crossing, SIGN.crossing, SIGN.speed30, SIGN.noParking, SIGN.yield, SIGN.stop, SIGN.danger][Math.floor(r() * 7)], px + Math.sin(sry) * .0, 2.35, pz, sry); }
      }
      // Plaques de carrer al xamfrà (marbre: nom del carrer mar-muntanya i del Llobregat-Besòs).
      if (!blockExists(bi, bj)) continue;
      const cx = (bi + .5) * P, cz = (bj + .5) * P, dx = -sx / Math.SQRT2, dz = -sz / Math.SQRT2, d = (2 * H - CHAMFER) / Math.SQRT2 + .14;
      const px = cx + dx * d, pz = cz + dz * d, ry = Math.atan2(dx, dz), tx = Math.cos(ry), tz = -Math.sin(ry);
      [[VSTREETS[i], -1.3], [HSTREETS[j], 1.3]].forEach(([n, o], q) => {
        const cell = plates.cells[q === 0 ? i : VSTREETS.length + j]; if (!cell || !n) return;
        const g = plateGeo.clone(), uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) ? cell.u1 : cell.u0, uv.getY(k) ? cell.v1 : cell.v0);
        batch.put('plate', g, mat4(px + tx * o, 5.2, pz + tz * o, ry));
      });
    }
  }

  /* --- Façanes de botigues: tendals, creus de farmàcia i vidres trencats a terra --- */
  const awn = new Kit().box(1, .06, 1.5, '#ffffff', 0, 0, .75).box(1, .32, .04, '#ffffff', 0, -.16, 1.5).geo();
  const shard = new THREE.BufferGeometry(); shard.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, .18, 0, .05, .05, 0, .2], 3)); shard.computeVertexNormals();
  shard.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  for (const sq of shops) {
    if (!sq.inPlay || nearInc(sq.x, sq.z, 10) || inRed(sq.x, sq.z, 2)) continue;
    const nx = Math.sin(sq.ry), nz = Math.cos(sq.ry), tx = Math.cos(sq.ry), tz = -Math.sin(sq.ry);
    const s = sq.cell.shop;
    if (s?.awn && r() < .45) {
      const g = paint(awn.clone(), s.awn), torn = sq.cell.damaged && r() < .6;
      g.applyMatrix4(mat4(0, 0, 0, 0, torn ? .9 : .32, torn ? (r() - .5) * .4 : 0, sq.w - 1.4, 1, 1));
      batch.put('vc', g, mat4(sq.x, 3.85, sq.z, sq.ry));
    }
    if (s?.id === 'farmacia') for (const f of [0, Math.PI]) sign(SIGN.pharmacy, sq.x + tx * (sq.w / 2 - .6) + nx * .75, 4.6, sq.z + tz * (sq.w / 2 - .6) + nz * .75, sq.ry + Math.PI / 2 + f);
    if (sq.cell.damaged && !lo) for (let k = 0; k < 12; k++) {
      const a = (r() - .5) * sq.w, o = .2 + r() * 3.2;
      batch.put('glass', shard, mat4(sq.x + tx * a + nx * o, .14 + r() * .02, sq.z + tz * a + nz * o, r() * 6, 0, 0, .6 + r() * 1.2));
    }
  }

  /* --- Calçada: cotxes abandonats, contenidors (alguns bolcats), runa, cotxes bolcats; mai als carrils del trànsit --- */
  const road = new Map(); // tram → [{t, side, len}]
  const clear = (x, z, rad) => laneDistance(x, z) > rad + 1.7 && !nearInc(x, z, 22) && !inRed(x, z, 8) && x > BOUNDS.x0 + 3 && z > BOUNDS.z0 + 3 && z < BOUNDS.z1 - 3;
  const tryRoad = (s, t, off, len, rad) => {
    const key = s.axis + s.line + ':' + s.seg, list = road.get(key) || [];
    for (const o of list) { if (Math.abs(o.t - t) < (o.len + len) / 2 + (o.side === s.side ? 2 : 16)) return null; }
    const [x, z] = s.at(t, off); if (!clear(x, z, rad)) return null;
    list.push({ t, side: s.side, len }); road.set(key, list); return [x, z];
  };
  const carPal = ['#2b4c7e', '#8b1e1e', '#d9d9d9', '#3d3d3d', '#5e7f3a', '#c9a227', '#6f747a', '#f0f0ec'];
  const carGeos = carPal.map(c => carGeometry(c, .35));
  const nAb = lo ? 16 : hi ? 34 : 28, nBins = lo ? 10 : hi ? 30 : 22, nRub = lo ? 5 : 10, nOver = lo ? 3 : 7;
  const pick = () => segs[Math.floor(r() * segs.length)];
  let guard = 0;
  for (let n = 0; n < nAb && guard++ < 400;) { // aparcats arran de vorera, alguns de través
    const s = pick(), t = s.a + 4 + r() * (s.b - s.a - 8), skew = r() < .25 ? (r() - .5) * .9 : (r() - .5) * .1;
    const p = tryRoad(s, t, 4.8, 4.6, 2.3); if (!p) continue;
    vc(carGeos[Math.floor(r() * carGeos.length)], mat4(p[0], 0, p[1], (s.axis === 'v' ? 0 : Math.PI / 2) + (r() < .5 ? Math.PI : 0) + skew));
    circle(p[0], p[1], 2.3); n++;
  }
  guard = 0;
  for (let n = 0; n < nBins && guard++ < 400;) { // illa de contenidors de recollida selectiva
    const s = pick(), t = s.a + 6 + r() * (s.b - s.a - 12);
    const p = tryRoad(s, t, 4.3, 9.4, 1.6); if (!p) continue;
    const along = s.axis === 'v' ? 0 : Math.PI / 2, fall = r() < .35 ? Math.floor(r() * 4) : -1;
    for (let k = 0; k < 5; k++) {
      const [x, z] = s.at(t - 3.8 + k * 1.9, 4.3), ry = s.ry;
      if (k === fall) { // bolcat cap a la calçada, amb bosses escampades
        vc(pre.bins[k % 5], mat4(x, .66, z, ry, -Math.PI / 2, 0));
        for (let b = 0; b < 5; b++) { const [bx, bz] = s.at(t - 3.8 + k * 1.9 + (r() - .5) * 3, 1.4 + r() * 2.2); vc(pre.bag, mat4(bx, 0, bz, r() * 6, 0, 0, .7 + r() * .5)); }
      } else vc(pre.bins[k % 5], mat4(x, 0, z, ry + (r() - .5) * .25));
    }
    for (const o of [-2.8, 0, 2.8]) { const [cx, cz] = s.at(t + o, 4.3); circle(cx, cz, 1.6); }
    n++;
  }
  guard = 0;
  for (let n = 0; n < nRub && guard++ < 300;) { // runa a la calçada, amb cons
    const s = pick(), t = s.a + 8 + r() * (s.b - s.a - 16);
    const p = tryRoad(s, t, 4.7, 7, 2.6); if (!p) continue;
    debris(p[0], p[1], 9, 2.1, 1.0, true);
    for (const o of [-4.5, -3, 3, 4.5]) { const [cx, cz] = s.at(t + o, 2.2 + Math.abs(o) * .2); vc(pre.cone, mat4(cx, 0, cz, r() * 3, r() < .2 ? Math.PI / 2 : 0, 0)); }
    n++;
  }
  guard = 0;
  for (let n = 0; n < nOver && guard++ < 300;) { // cotxes bolcats o aixafats per la runa
    const s = pick(), t = s.a + 5 + r() * (s.b - s.a - 10);
    const p = tryRoad(s, t, 4.9, 5, 2.4); if (!p) continue;
    const g = carGeos[Math.floor(r() * carGeos.length)], ry = (s.axis === 'v' ? 0 : Math.PI / 2) + (r() - .5) * .8, kind = n % 3;
    if (kind === 0) vc(g, mat4(p[0], 1.5, p[1], ry, 0, Math.PI));                                         // de cap per avall
    else if (kind === 1) vc(g, mat4(p[0], .9, p[1], ry, 0, Math.PI / 2 * (r() < .5 ? 1 : -1)));             // de costat
    else { vc(g, mat4(p[0], 0, p[1], ry, 0, 0, 1, .55, 1)); debris(p[0], p[1], 6, 1.6, 1.0, false); }       // aixafat
    circle(p[0], p[1], 2.4); n++;
  }

  /* --- Parades d'autobús (al costat dret del carril dels bucles amb bus) --- */
  lanePaths().forEach((path, li) => (LOOPS[li].stops || []).forEach(f => {
    const k = Math.floor(f * path.L), h = path.h[k], rx = -Math.cos(h), rz = Math.sin(h);
    const x = path.x[k] + rx * 5.3, z = path.z[k] + rz * 5.3, ry = h + Math.PI / 2;
    vc(pre.shelter, mat4(x, 0, z, ry)); batch.put('glass2', new THREE.PlaneGeometry(3.6, 1.7), mat4(x - Math.sin(ry) * .55, 1.45, z - Math.cos(ry) * .55, ry));
    const px = x + Math.cos(ry) * 2.8, pz = z - Math.sin(ry) * 2.8; vc(pre.post, mat4(px, 0, pz, ry)); sign(SIGN.bus, px, 2.35, pz, ry);
  }));

  /* --- Columnes de fum --- */
  const plumes = [[3.5 * P, P - 40], [.5 * P, 4.5 * P], [4.5 * P + 30, 3.5 * P]].slice(0, lo ? 1 : 3);
  const NP = 70, pp = new Float32Array(plumes.length * NP * 3), seeds = [];
  for (let k = 0; k < plumes.length * NP; k++) seeds.push([r(), r(), r()]);
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const smoke = new THREE.Points(pg, new THREE.PointsMaterial({ map: smokeTex(), color: '#4f4b47', size: 22, transparent: true, opacity: .55, depthWrite: false, fog: true }));
  smoke.name = 'city:smoke'; smoke.frustumCulled = false; scene.add(smoke);
  anim.push(t => {
    for (let k = 0; k < plumes.length * NP; k++) {
      const [cx, cz] = plumes[Math.floor(k / NP)], [a, b, c] = seeds[k], age = (t * .05 + a) % 1, sp = 6 + age * 26;
      pp[k * 3] = cx + (b - .5) * sp + age * 30; pp[k * 3 + 1] = 4 + age * 90; pp[k * 3 + 2] = cz + (c - .5) * sp + age * 12;
    }
    pg.attributes.position.needsUpdate = true;
  });

  /* --- Gent: corredors (pànic), grups aturats i agents de trànsit --- */
  return buildLife(scene, { r, quality, colliders, models, batch, pre, circle });
}

function street(n) {
  if (!n) return '';
  const art = { 'Consell de Cent': 'del ', 'Rosselló': 'del ', 'Castillejos': 'dels ', 'Marina': 'de la ' }[n] || (/^[AEIOUÀÈÉÍÒÓÚH]/i.test(n) ? "d'" : 'de ');
  return `C. ${art}${n}`;
}

/* ---------- Vida ---------- */
function ringPath(bi, bj) { // vorera al voltant d'una illa (a 6,3 m de l'eix del carrer)
  const cx = (bi + .5) * P, cz = (bj + .5) * P, a = H + 10 - 6.3 + 0, c = 16.2, pts = [];
  [[-a + c, -a], [a - c, -a], [a, -a + c], [a, a - c], [a - c, a], [-a + c, a], [-a, a - c], [-a, -a + c]].forEach(([x, z]) => pts.push([cx + x, cz + z]));
  const x = [], z = [];
  for (let k = 0; k < 8; k++) { const A = pts[k], B = pts[(k + 1) % 8], l = Math.hypot(B[0] - A[0], B[1] - A[1]); for (let d = 0; d < l; d += 1) { x.push(A[0] + (B[0] - A[0]) * d / l); z.push(A[1] + (B[1] - A[1]) * d / l); } }
  return { x, z, L: x.length, cx, cz };
}
function buildLife(scene, { r, quality, colliders, models, batch, pre, circle }) {
  const lo = quality === 'low', hi = quality === 'high';
  const people = [], FAR2 = 85 ** 2;
  if (!models) return { update() {} };
  const RUN = ['v_m_young', 'v_f_young', 'v_m', 'v_f', 'v_m_young', 'v_f'], STILL = ['v_f', 'v_m', 'v_f_old', 'v_m_old', 'v_f_young', 'v_m_young'];
  // Illes on es pot córrer: jugables, sense la Sagrada Família ni avisos o zona vermella a tocar.
  const rings = [];
  for (let bi = 0; bi < COLS; bi++) for (let bj = 0; bj < ROWS; bj++) {
    if (bi === SAGRADA.col && bj === SAGRADA.row) continue;
    const ring = ringPath(bi, bj);
    let ok = true;
    for (let k = 0; k < ring.L && ok; k += 4) { const x = ring.x[k], z = ring.z[k]; if (nearInc(x, z, 16) || inRed(x, z, 3)) ok = false; }
    if (ok) rings.push(ring);
  }
  const blockedAt = (x, z) => { for (const c of colliders.circles) if (!c.veh && !c.soft && (c.x - x) ** 2 + (c.z - z) ** 2 < (c.r + .2) ** 2) return true; return false; };
  const sample = (ring, s) => { s = ((s % ring.L) + ring.L) % ring.L; const i = Math.floor(s), f = s - i, j = (i + 1) % ring.L; return [ring.x[i] + (ring.x[j] - ring.x[i]) * f, ring.z[i] + (ring.z[j] - ring.z[i]) * f]; };
  const nRun = lo ? 4 : hi ? 14 : 9;
  // Ombres només del cos i la roba (estalvia crides de dibuix al pas d'ombres).
  // Figurants: només el cos i la roba fan ombra; les celles i les pestanyes (2 draw calls per persona) no es veuen de lluny i s'amaguen.
  const shadowLite = m => { m.obj.traverse(x => { if (x.isMesh) { x.castShadow = !lo && /body|suit|uniform/i.test([].concat(x.material)[0]?.name || ''); if (/brow|lash/i.test(x.name + ([].concat(x.material)[0]?.name || ''))) x.visible = false; } }); return m; };
  for (let k = 0; k < nRun && rings.length; k++) {
    const m = instance(models, RUN[k % RUN.length]); if (!m) break; shadowLite(m);
    m.obj.rotation.order = 'YXZ'; m.play('walk'); scene.add(m.obj);
    const ring = rings[Math.floor(r() * rings.length)];
    people.push({ kind: 'run', m, ring, s: r() * ring.L, dir: r() < .5 ? 1 : -1, sp: 3.1 + r() * 1.4, lean: .12 + r() * .06 });
  }
  // Grups de veïns aturats als xamfrans (mirant-se entre ells o cap als edificis).
  const nGroups = lo ? 2 : hi ? 7 : 5;
  for (let g = 0, guard = 0; g < nGroups && guard++ < 60; ) {
    const bi = Math.floor(r() * COLS), bj = Math.floor(r() * ROWS), sx = r() < .5 ? -1 : 1, sz = r() < .5 ? -1 : 1;
    if (bi === SAGRADA.col && bj === SAGRADA.row) continue;
    const cx = (bi + .5) * P + sx * 50.6, cz = (bj + .5) * P + sz * 50.6;
    if (nearInc(cx, cz, 18) || inRed(cx, cz, 4) || blockedAt(cx, cz)) continue;
    const n = 2 + Math.floor(r() * 3);
    for (let k = 0; k < n; k++) {
      const m = instance(models, STILL[(g * 3 + k) % STILL.length]); if (!m) break; shadowLite(m);
      const a = k / n * Math.PI * 2 + r() * .4, x = cx + Math.cos(a) * .95, z = cz + Math.sin(a) * .95;
      m.obj.position.set(x, 0, z); m.obj.rotation.y = Math.atan2(cx - x, cz - z) + (r() - .5) * .5; m.play('idle');
      m.mixer.update(r() * 2); scene.add(m.obj);
      people.push({ kind: 'still', m, x, z });
    }
    colliders.circles.push({ x: cx, z: cz, r: 1.4, soft: true }); g++;
  }
  // Agents de trànsit dirigint la circulació a cruïlles dels bucles de trànsit, amb cotxe patrulla i cons.
  const police = [[2, 3, 1, -1], [5, 4, -1, -1], [5, 1, 1, 1], [1, 2, -1, 1]].slice(0, lo ? 2 : hi ? 4 : 3);
  const patrol = carGeometry('#f4f4f4');
  const band = new Kit().box(1.84, .16, 4.22, '#1f4e9c', 0, .72, 0).box(1.66, .08, 2.0, '#1f4e9c', 0, 1.3, -.25).box(1.1, .1, .3, '#222', 0, 1.53, -.1).geo();
  const bar = new Kit().box(.46, .12, .26, '#ffffff', -.28, 1.62, -.1).box(.46, .12, .26, '#ffffff', .28, 1.62, -.1).geo();
  for (const [i, j, sx, sz] of police) {
    const nx = i * P, nz = j * P, px = nx + sx * 6.8, pz = nz + sz * 6.8;
    const g = models.guardia ? instance(models, 'guardia') : instance(models, 'v_m'); if (!g) break;
    dressOfficer(g, !models.guardia);
    g.obj.position.set(px, 0, pz); g.play('idle'); scene.add(g.obj);
    const base = Math.atan2(nx - px, nz - pz);
    people.push({ kind: 'cop', m: g, x: px, z: pz, base, ph: r() * 6, arm: g.obj.getObjectByName('upperarm_r'), fore: g.obj.getObjectByName('lowerarm_r') });
    circle(px, pz, .6);
    for (let k = 0; k < 4; k++) { const a = base + Math.PI + (k - 1.5) * .7; batch.put('vc', pre.cone, mat4(px + Math.sin(a) * 1.9, 0, pz + Math.cos(a) * 1.9, 0)); }
    const cx = nx + sx * 10.5, cz = nz + sz * 14.5, m = mat4(cx, 0, cz, sz > 0 ? 0 : Math.PI);
    batch.put('vc', patrol, m); batch.put('vc', band, m); batch.put('police', bar, m); circle(cx, cz, 2.4);
  }
  const lean = new THREE.Quaternion(), axis = new THREE.Vector3();
  return {
    people,
    update(dt, car, walker) {
      const px = walker ? walker.x : car.x, pz = walker ? walker.z : car.z;
      for (const p of people) {
        const o = p.m.obj;
        if (p.kind === 'run') {
          const ahead = sample(p.ring, p.s + p.dir * 1.2);
          const near = (car.x - ahead[0]) ** 2 + (car.z - ahead[1]) ** 2 < 9 || (walker && (walker.x - ahead[0]) ** 2 + (walker.z - ahead[1]) ** 2 < 1.2);
          if (near || blockedAt(ahead[0], ahead[1])) p.dir *= -1;
          p.s = (p.s + p.dir * p.sp * dt + p.ring.L) % p.ring.L;
          const [x, z] = sample(p.ring, p.s), [x2, z2] = sample(p.ring, p.s + p.dir);
          o.position.set(x, 0, z); o.rotation.set(p.lean, Math.atan2(x2 - x, z2 - z), 0);
          const d2 = (x - px) ** 2 + (z - pz) ** 2;
          if (d2 > 160 ** 2 && rings.length) { // reapareix a prop del jugador (fora de la vista immediata)
            const cand = rings.filter(g => { const d = Math.hypot(g.cx - px, g.cz - pz); return d > 60 && d < 210; });
            if (cand.length) { const g = cand[Math.floor(Math.random() * cand.length)]; p.ring = g; p.s = Math.random() * g.L; }
          }
          o.visible = d2 < FAR2;
          if (o.visible) { p.m.mixer.timeScale = p.sp / 1.45; if (d2 < 55 ** 2 || (p.tick = (p.tick || 0) + 1) % 3 === 0) p.m.mixer.update(d2 < 55 ** 2 ? dt : dt * 3); } // lluny, l'animació s'actualitza 1 de cada 3 fotogrames
        } else {
          const d2 = (p.x - px) ** 2 + (p.z - pz) ** 2; o.visible = d2 < FAR2;
          if (!o.visible) continue;
          if (p.kind === 'cop') {
            p.ph += dt;
            const turn = Math.floor(p.ph / 5) % 2 ? Math.PI / 2 : 0; // cada 5 s es gira cap a l'altre carrer
            o.rotation.y += ((p.base + turn - .78) - o.rotation.y) * Math.min(1, dt * 3);
            p.m.mixer.update(dt);
            if (p.arm) { axis.set(1, 0, 0); lean.setFromAxisAngle(axis, ARM.lift); p.arm.quaternion.multiply(lean); axis.set(0, 0, 1); lean.setFromAxisAngle(axis, ARM.swing * Math.sin(p.ph * 3.2)); p.arm.quaternion.multiply(lean); }
            if (p.fore) { axis.set(1, 0, 0); lean.setFromAxisAngle(axis, ARM.fore * (.6 + .4 * Math.sin(p.ph * 3.2))); p.fore.quaternion.multiply(lean); }
          } else p.m.mixer.update(dt);
        }
      }
    }
  };
}
// Gest de dirigir el trànsit (rotacions locals del braç dret, afinades al model MPFB).
export const ARM = { lift: -1.2, swing: .5, fore: .7 };

/** Gorra (i armilla si no hi ha model propi d'agent) enganxades als ossos del model. */
function dressOfficer(m, vest) {
  const o = m.obj; o.updateMatrixWorld(true);
  const attach = (boneName, mesh, wx, wy, wz) => {
    const bone = o.getObjectByName(boneName); if (!bone) return;
    const inv = bone.matrixWorld.clone().invert(), w = new THREE.Matrix4().makeTranslation(wx, wy, wz);
    const loc = inv.multiply(w); loc.decompose(mesh.position, mesh.quaternion, mesh.scale); bone.add(mesh);
  };
  const head = o.getObjectByName('head'); const hp = new THREE.Vector3(); head?.getWorldPosition(hp);
  const navy = new THREE.MeshLambertMaterial({ color: '#1a2540' });
  const cap = new THREE.Group();
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(.118, .108, .085, 14), navy); crown.position.y = .02; cap.add(crown);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(.111, .111, .03, 14), new THREE.MeshLambertMaterial({ color: '#dfe3e6' })); band.position.y = -.008; cap.add(band);
  const visor = new THREE.Mesh(new THREE.CylinderGeometry(.11, .11, .012, 14, 1, false, -Math.PI / 2, Math.PI), new THREE.MeshLambertMaterial({ color: '#0d0d0d' })); visor.position.set(0, -.02, .06); cap.add(visor);
  cap.traverse(x => { if (x.isMesh) x.castShadow = true; });
  attach('head', cap, hp.x, hp.y + CAP.y, hp.z + CAP.z);
  if (vest) {
    const sp = o.getObjectByName('spine_03'), p = new THREE.Vector3(); sp?.getWorldPosition(p);
    const v = new THREE.Mesh(new THREE.BoxGeometry(.4, .46, .27), new THREE.MeshLambertMaterial({ color: '#d9f20a' }));
    attach('spine_03', v, p.x, p.y - .05, p.z);
  }
}
export const CAP = { y: .095, z: .015 };
