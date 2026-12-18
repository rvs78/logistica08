// Trànsit civil: uns quants cotxes i autobusos que circulen lentament per bucles fixos de carrers oberts.
// S'aturen si tenen l'ambulància (o el TES a peu), un altre vehicle o un obstacle al davant.
// Són col·lisionadors circulars mòbils (dins colliders.circles, marcats amb veh) perquè l'ambulància no els travessi.
import * as THREE from 'three';
import { P } from '../../data/scenario.js';

// Bucles (cruïlles i,j; carrer i a x = i·P, carrer j a z = j·P). Triats lluny de la zona vermella, dels avisos
// i dels trams que tallen les rèpliques. Cada vehicle circula pel carril de la dreta (a 2,6 m de l'eix).
export const LOOPS = [
  { nodes: [[0, 2], [2, 2], [2, 3], [0, 3]], cars: 2 },                 // Sicília · Mallorca · Marina · València
  { nodes: [[5, 3], [6, 3], [6, 5], [5, 5]], cars: 1 },                 // Castillejos · València · Cartagena · Consell de Cent
  { nodes: [[4, 0], [6, 0], [6, 1], [4, 1]], cars: 2 },                 // Padilla · Rosselló · Cartagena · Provença
  { nodes: [[2, 4], [5, 4], [5, 5], [2, 5]], cars: 1, bus: 1, stops: [.18, .62] }, // Marina · Aragó · Castillejos · Consell de Cent
  { nodes: [[0, 0], [1, 0], [1, 1], [0, 1]], cars: 1 },                 // Sicília · Rosselló · Sardenya · Provença
  { nodes: [[2, 0], [3, 0], [3, 1], [2, 1]], cars: 1, bus: 1, stops: [.35] } // Marina · Rosselló · Lepant · Provença
];
const LANE = 2.6, CUT = 8;

/** Polilínia del carril (mostrejada cada metre): {x:[], z:[], h:[], L}. */
export function lanePath(nodes) {
  const n = nodes.length, pts = nodes.map(([i, j]) => [i * P, j * P]), raw = [];
  for (let k = 0; k < n; k++) {
    const A = pts[(k - 1 + n) % n], B = pts[k], C = pts[(k + 1) % n];
    const l1 = Math.hypot(B[0] - A[0], B[1] - A[1]), l2 = Math.hypot(C[0] - B[0], C[1] - B[1]);
    const d1 = [(B[0] - A[0]) / l1, (B[1] - A[1]) / l1], d2 = [(C[0] - B[0]) / l2, (C[1] - B[1]) / l2];
    const n1 = [-d1[1], d1[0]], n2 = [-d2[1], d2[0]]; // dreta del sentit de marxa (x est, z sud)
    if (Math.abs(d1[0] * d2[0] + d1[1] * d2[1]) > .99) { raw.push([B[0] + n1[0] * LANE, B[1] + n1[1] * LANE]); continue; }
    const c = [B[0] + (n1[0] + n2[0]) * LANE, B[1] + (n1[1] + n2[1]) * LANE];
    const s = [c[0] - d1[0] * CUT, c[1] - d1[1] * CUT], e = [c[0] + d2[0] * CUT, c[1] + d2[1] * CUT];
    for (let q = 0; q <= 8; q++) { const t = q / 8, a = (1 - t) ** 2, b = 2 * (1 - t) * t, d = t * t; raw.push([a * s[0] + b * c[0] + d * e[0], a * s[1] + b * c[1] + d * e[1]]); }
  }
  // Remostreig a 1 m
  const x = [], z = [], h = [];
  let acc = 0;
  for (let k = 0; k < raw.length; k++) {
    const A = raw[k], B = raw[(k + 1) % raw.length], l = Math.hypot(B[0] - A[0], B[1] - A[1]);
    if (l < 1e-6) continue;
    const hh = Math.atan2(B[0] - A[0], B[1] - A[1]);
    for (let d = acc; d < l; d += 1) { x.push(A[0] + (B[0] - A[0]) * d / l); z.push(A[1] + (B[1] - A[1]) * d / l); h.push(hh); }
    acc = (acc - l) % 1; if (acc < 0) acc += 1;
  }
  return { x, z, h, L: x.length };
}
let PATHS = null;
export const lanePaths = () => (PATHS ||= LOOPS.map(l => lanePath(l.nodes)));
/** Distància mínima d'un punt a qualsevol carril de trànsit (per no posar obstacles al seu pas). */
export function laneDistance(x, z) {
  let best = Infinity;
  for (const p of lanePaths()) for (let k = 0; k < p.L; k += 2) { const d = (p.x[k] - x) ** 2 + (p.z[k] - z) ** 2; if (d < best) best = d; }
  return Math.sqrt(best);
}

/**
 * Crea els vehicles. geos: {car, bus} (geometries amb colors de vèrtex, davant = +Z).
 * Retorna { update(dt, actors) } on actors = [{x, z, r}] (ambulància, TES a peu…).
 */
export function createTraffic(scene, { colliders, quality = 'mid', geos, mat }) {
  const paths = lanePaths();
  const nCarsMul = quality === 'low' ? .5 : quality === 'high' ? 1.5 : 1;
  const specs = [];
  LOOPS.forEach((l, li) => {
    const nc = Math.max(quality === 'low' ? 0 : 1, Math.round(l.cars * nCarsMul));
    for (let k = 0; k < nc; k++) specs.push({ li, kind: 'car' });
    if (l.bus && (quality !== 'low' || li === 3)) specs.push({ li, kind: 'bus' });
  });
  const cars = specs.filter(s => s.kind === 'car'), buses = specs.filter(s => s.kind === 'bus');
  const carMesh = new THREE.InstancedMesh(geos.car, mat, Math.max(1, cars.length));
  const busMesh = new THREE.InstancedMesh(geos.bus, mat, Math.max(1, buses.length));
  carMesh.count = cars.length; busMesh.count = buses.length;
  for (const m of [carMesh, busMesh]) { m.name = 'city:traffic'; m.frustumCulled = false; m.castShadow = quality !== 'low'; m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); }
  const PAL = ['#2b4c7e', '#8b1e1e', '#e4e4e4', '#3d3d3d', '#5e7f3a', '#c9a227', '#7a7f86', '#0f5257', '#6b2d5c'];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0), pos = new THREE.Vector3();
  const vehicles = [];
  const perLoop = paths.map(() => 0), loopCount = paths.map((_, li) => specs.filter(s => s.li === li).length);
  specs.forEach((s, k) => {
    const p = paths[s.li], bus = s.kind === 'bus';
    const idx = bus ? buses.indexOf(s) : cars.indexOf(s);
    const sPos = (perLoop[s.li]++ / loopCount[s.li]) * p.L + 7;
    const half = bus ? 6 : 2.2;
    const circles = bus ? [-4.6, -1.6, 1.6, 4.6].map(o => ({ x: 0, z: 0, r: 1.8, o, veh: true })) : [-1.3, 1.3].map(o => ({ x: 0, z: 0, r: 1.6, o, veh: true }));
    circles.forEach(c => colliders.circles.push(c));
    const v = { k, path: p, li: s.li, bus, idx, s: sPos, v: 0, vmax: bus ? 5.2 : 6.5 + (k % 3) * .8, half, circles, x: 0, z: 0, h: 0, wait: 0, stops: (LOOPS[s.li].stops || []).map(f => f * p.L), lastStop: -1, blockedBy: null };
    if (!bus) carMesh.setColorAt(idx, new THREE.Color(PAL[k % PAL.length]));
    vehicles.push(v); place(v, 0);
  });
  if (carMesh.instanceColor) carMesh.instanceColor.needsUpdate = true;
  function sample(p, s) {
    s = ((s % p.L) + p.L) % p.L; const i = Math.floor(s), f = s - i, j = (i + 1) % p.L;
    return [p.x[i] + (p.x[j] - p.x[i]) * f, p.z[i] + (p.z[j] - p.z[i]) * f, i];
  }
  function place(v, dt) {
    const [x, z] = sample(v.path, v.s), [xf, zf] = sample(v.path, v.s + v.half * .8), [xb, zb] = sample(v.path, v.s - v.half * .8);
    const h = Math.atan2(xf - xb, zf - zb);
    v.x = x; v.z = z; v.h = h;
    const sx = Math.sin(h), cz = Math.cos(h);
    v.circles.forEach(c => { c.x = x + sx * c.o; c.z = z + cz * c.o; });
    q.setFromAxisAngle(up, h); pos.set(x, 0, z); m4.compose(pos, q, one);
    (v.bus ? busMesh : carMesh).setMatrixAt(v.idx, m4);
  }
  // Hi ha alguna cosa al davant? Retorna la distància (m) al primer bloqueig o Infinity.
  function ahead(v, actors) {
    const look = v.half + 4 + v.v * 1.4 + (v.bus ? 3 : 0);
    v.blockedBy = null;
    for (let d = v.half * .6; d <= look; d += 1.5) {
      const [x, z] = sample(v.path, v.s + d);
      for (const a of actors) if ((a.x - x) ** 2 + (a.z - z) ** 2 < (a.r + 1.6) ** 2) return d;
      for (const c of colliders.circles) {
        if (c.veh && v.circles.includes(c)) continue;
        if ((c.x - x) ** 2 + (c.z - z) ** 2 < (c.r + 1.3) ** 2) {
          if (c.veh) { const o = vehicles.find(w => w.circles.includes(c)); if (o && o.blockedBy === v && o.k > v.k) continue; v.blockedBy = o; }
          return d;
        }
      }
    }
    return Infinity;
  }
  let acc = 0;
  return {
    vehicles,
    update(dt, actors = []) {
      acc += dt;
      for (const v of vehicles) {
        if (v.wait > 0) { v.wait -= dt; v.v = 0; continue; }
        const d = ahead(v, actors);
        const target = d === Infinity ? v.vmax : Math.max(0, Math.min(v.vmax, (d - v.half - 1.5) * .8));
        v.v += Math.sign(target - v.v) * Math.min(Math.abs(target - v.v), (target < v.v ? 9 : 2.2) * dt);
        const s0 = v.s; v.s = (v.s + v.v * dt) % v.path.L;
        for (const st of v.stops) if (v.bus && ((s0 < st && v.s >= st) || (s0 > v.s && st >= s0))) { v.wait = 5; v.v = 0; }
        place(v, dt);
      }
      carMesh.instanceMatrix.needsUpdate = true; busMesh.instanceMatrix.needsUpdate = true;
    }
  };
}
