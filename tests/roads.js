// Recorre les rutes amb la física del joc i la geometria de la ciutat.
// Sense trànsit mòbil: comprovem l'espai de pas entre obstacles fixos.
import * as THREE from 'three';
import { buildCity } from '../js/world/city.js';
import { Car } from '../js/world/car.js';
import { route, buildGraph } from '../js/world/nav.js';
import { INCIDENTS, HOSPITAL, AFTERSHOCKS } from '../data/scenario.js';
import { atDock } from '../js/transport.js';

function drive(points, obstacles, returning) {
  const [[x, z], [nx, nz]] = points;
  const heading = Math.atan2(nx - x, nz - z);
  const c = new Car(new THREE.Group(), obstacles, { x, z, heading });
  const distance = ([x, z]) => Math.hypot(x - c.x, z - c.z);
  let i = 1;
  for (let frame = 0; frame < 60 * 230; frame++) {
    if (returning ? distance(points.at(-1)) < 12 : atDock(c)) return null;
    // Apunta a un punt pròxim de la ruta per recuperar el centre després de girar.
    if (i < points.length - 1 && distance(points[i]) < 6.5) i++;
    const [ax, az] = points[i - 1], [bx, bz] = points[i];
    const dx = bx - ax, dz = bz - az, length = Math.hypot(dx, dz);
    const along = ((c.x - ax) * dx + (c.z - az) * dz) / length;
    const f = Math.min(1, (Math.max(0, along) + 10) / length);
    const tx = ax + dx * f, tz = az + dz * f;
    const angle = Math.atan2(tx - c.x, tz - c.z) - c.h;
    const turn = Math.atan2(Math.sin(angle), Math.cos(angle));
    const limit = Math.abs(turn) > .12 || distance(points[i]) < 22 ? 5 : 11;
    c.input = { up: c.v < limit, brake: c.v > limit + 1, left: turn > .015, right: turn < -.015 };
    c.step(1 / 60);
    if (c.crashes || (frame > 120 && c.v < .05)) break;
  }
  return { x: Math.round(c.x), z: Math.round(c.z), near: obstacles.circles.filter(o => Math.hypot(o.x-c.x,o.z-c.z) < o.r + 4).map(o=>[Math.round(o.x),Math.round(o.z),o.r]) };
}

export function checkRoads(seed, quality) {
  const scene = new THREE.Scene();
  const { colliders } = buildCity(scene, { seed, quality });
  for (const p of colliders.patients) p.figure.parent.visible = true;
  const obstacles = { patients: colliders.patients, blocks: colliders.blocks, circles: colliders.circles.filter(c => !c.veh) };
  const failed = [];
  for (let n = 0; n <= AFTERSHOCKS.length; n++) {
    if (n) {
      const { x, z } = AFTERSHOCKS[n - 1];
      obstacles.circles.push({ x, z, r: 9.5 });
    }
    const graph = buildGraph(AFTERSHOCKS.slice(0, n).map(a => a.cut));
    for (const inc of INCIDENTS) {
      const path = route(graph, inc.x, inc.z, HOSPITAL.door.x, HOSPITAL.door.z, true);
      const back = route(graph, HOSPITAL.door.x, HOSPITAL.door.z, inc.x, inc.z);
      for (const [returning, pts] of [[false, path.pts], [true, back.pts]]) {
        const failure = drive(pts, obstacles, returning);
        if (failure) failed.push({ seed, quality, n, inc: inc.id, returning, ...failure });
      }
    }
  }
  return failed;
}
