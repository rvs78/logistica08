// Ambulància SVB: model, conducció arcade i col·lisions contra les illes (octàgons) i els obstacles (cercles).
import * as THREE from 'three';
import { BOUNDS } from '../../data/scenario.js';

export function ambulanceMesh() {
  const g = new THREE.Group();
  // Carrosseria groga amb quadres vermells (referència del professor, 17-12-2026).
  const base = new THREE.MeshLambertMaterial({ color: '#e6e10a' }), green = new THREE.MeshLambertMaterial({ color: '#d81e1e' });
  const white = new THREE.MeshLambertMaterial({ color: '#f4f4f1' }), glass = new THREE.MeshLambertMaterial({ color: '#27313d' });
  const box = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.5, 4.1), base); box.position.set(0, 1.65, -.6);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.7, 1.7), base); cab.position.set(0, 1.25, 2.2);
  const wind = new THREE.Mesh(new THREE.BoxGeometry(2.0, .8, .1), glass); wind.position.set(0, 1.7, 3.06);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.32, .06, 4.12), white); roof.position.set(0, 2.93, -.6);
  g.add(box, cab, wind, roof);
  // Escaquer (battenburg) verd i groc als laterals.
  for (let k = 0; k < 6; k++) for (const sx of [-1.16, 1.16]) {
    const sq = new THREE.Mesh(new THREE.BoxGeometry(.04, .45, .68), k % 2 ? green : base); sq.position.set(sx, 1.25, -2.4 + k * .7); g.add(sq);
    const sq2 = new THREE.Mesh(new THREE.BoxGeometry(.04, .45, .68), k % 2 ? base : green); sq2.position.set(sx, 1.7, -2.4 + k * .7); g.add(sq2);
  }
  const crossM = new THREE.MeshBasicMaterial({ color: '#1f7a3a' });
  const c1 = new THREE.Mesh(new THREE.BoxGeometry(1.2, .05, .4), crossM), c2 = new THREE.Mesh(new THREE.BoxGeometry(.4, .05, 1.2), crossM);
  c1.position.set(0, 2.97, -.8); c2.position.set(0, 2.97, -.8); g.add(c1, c2);
  const wheelM = new THREE.MeshLambertMaterial({ color: '#1b1b1b' });
  for (const [x, z] of [[-1.05, 2], [1.05, 2], [-1.05, -1.8], [1.05, -1.8]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, .3, 12), wheelM); w.rotation.z = Math.PI / 2; w.position.set(x, .42, z); g.add(w); }
  // Pont de llums blaves.
  const lA = new THREE.Mesh(new THREE.BoxGeometry(.8, .25, .35), new THREE.MeshBasicMaterial({ color: '#1e88e5' }));
  const lB = lA.clone(); lB.material = lA.material.clone();
  lA.position.set(-.5, 2.25, 2.6); lB.position.set(.5, 2.25, 2.6); g.add(lA, lB);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.userData.lights = [lA, lB];
  return g;
}

/** Col·lisió d'un cercle de radi r amb les illes (octàgons), els obstacles (cercles) i els límits. */
export function isBlocked(col, x, z, r) {
  if (x < BOUNDS.x0 || x > BOUNDS.x1 || z < BOUNDS.z0 || z > BOUNDS.z1) return true;
  for (const b of col.blocks) {
    const dx = Math.abs(x - b.x), dz = Math.abs(z - b.z);
    if (dx > b.h + r || dz > b.h + r) continue;
    if (dx + dz <= 2 * b.h - b.c + r * 1.2) return true;
  }
  for (const c of col.circles) { if ((x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + r * .7) ** 2) return true; }
  return false;
}

export class Car {
  constructor(mesh, colliders, pos) {
    this.mesh = mesh; this.col = colliders;
    this.x = pos.x; this.z = pos.z; this.h = pos.heading; this.v = 0; this.r = 2.6;
    this.input = { up: 0, down: 0, left: 0, right: 0, brake: 0 };
    this.crashes = 0; this._cool = 0; this.onCrash = null;
  }
  /** Tres cercles al llarg de la carrosseria (morro, centre i cua), amb l'orientació actual. */
  blocked(x, z, h = this.h) {
    const fx = Math.sin(h) * 1.75, fz = Math.cos(h) * 1.75, r = 1.55;
    return isBlocked(this.col, x, z, r) || isBlocked(this.col, x + fx, z + fz, r) || isBlocked(this.col, x - fx, z - fz, r);
  }
  step(dt) {
    const I = this.input, MAX = 19, REV = -6;
    const acc = I.up ? 10 : 0, rev = I.down ? (this.v > .5 ? 22 : 7) : 0;
    this.v += (acc - rev) * dt;
    if (I.brake) this.v -= Math.sign(this.v) * Math.min(Math.abs(this.v), 26 * dt);
    if (!I.up && !I.down) this.v -= Math.sign(this.v) * Math.min(Math.abs(this.v), 4 * dt); // fregament
    this.v = Math.max(REV, Math.min(MAX, this.v));
    const steer = (I.left ? 1 : 0) - (I.right ? 1 : 0);
    const grip = Math.min(1, Math.abs(this.v) / 5) * (1 - Math.min(.45, Math.abs(this.v) / 50));
    const h0 = this.h; this.h += steer * 2.1 * grip * Math.sign(this.v || 1) * dt;
    if (this.h !== h0 && this.blocked(this.x, this.z) && !this.blocked(this.x, this.z, h0)) this.h = h0; // el morro no travessa parets en girar
    const nx = this.x + Math.sin(this.h) * this.v * dt, nz = this.z + Math.cos(this.h) * this.v * dt;
    this._cool -= dt;
    if (!this.blocked(nx, nz)) { this.x = nx; this.z = nz; }
    else {
      // Xoc frontal (abans de lliscar): compta si es va de pressa.
      if (Math.abs(this.v) > 7 && this._cool <= 0) { this.crashes++; this._cool = 1.2; this.onCrash && this.onCrash(); }
      const keep = Math.pow(.2, dt);                                          // fregament independent dels fps
      if (!this.blocked(nx, this.z)) { this.x = nx; this.v *= keep; }        // llisca al llarg de la paret
      else if (!this.blocked(this.x, nz)) { this.z = nz; this.v *= keep; }
      else this.v *= -.25;
    }
    this.mesh.position.set(this.x, 0, this.z); this.mesh.rotation.y = this.h;
  }
  get kmh() { return Math.round(Math.abs(this.v) * 3.6); }
}
