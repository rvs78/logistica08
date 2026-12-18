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
  // Escaquer (battenburg) vermell i groc als laterals.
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

// Acabats de la vista de conducció, comuns al model GLB i al de reserva.
// Les dues portes comparteixen una sola textura i una sola crida de dibuix.
export function fitRear(amb, glb) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 640;
  const c = canvas.getContext('2d');
  const rect = (x, y, w, h, color) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
  const label = (str, x, y, size, color) => {
    c.font = '900 ' + size + 'px Arial, sans-serif'; c.fillStyle = color;
    c.textAlign = 'center'; c.fillText(str, x, y);
  };
  const black = '#171d22', yellow = '#e6e10a';
  rect(0, 0, 512, 640, yellow);
  label('AMBULÀNCIA', 256, 65, 60, black);
  const glass = c.createLinearGradient(0, 110, 0, 324);
  glass.addColorStop(0, '#446078'); glass.addColorStop(.52, '#223747'); glass.addColorStop(1, '#101e2b');
  for (const x of [0, 256]) {
    rect(x + 16, 95, 224, 240, black);
    rect(x + 24, 103, 208, 221, glass);
    rect(x + 24, 103, 208, 5, '#8296a3');
    rect(x + 84, 363, 88, 19, black);
    rect(x + 91, 365, 74, 4, '#69747a');
  }
  c.save(); c.translate(128, 214);
  for (let k = 0; k < 3; k++) { rect(-22, -80, 44, 160, '#f3f8ff'); c.rotate(Math.PI / 3); }
  for (let k = 0; k < 3; k++) { rect(-16, -74, 32, 148, '#2274d5'); c.rotate(Math.PI / 3); }
  c.restore();
  label('112', 384, 245, 97, '#fff');
  label('SVB', 128, 462, 54, black); label('0512', 384, 462, 54, black);
  for (let j = 0; j < 3; j++) for (let k = j % 2; k < 6; k += 2) {
    rect(k * 512 / 6, 490 + j * 50, 512 / 6, 50, '#d81e1e');
  }
  rect(0, 78, 512, 5, '#564f13');
  for (const x of [0, 253, 506]) rect(x, 80, 6, 560, '#564f13');
  for (const x of [0, 486]) for (const y of [146, 403]) rect(x, y, 26, 19, black);
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace;
  const doors = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 2.02), new THREE.MeshStandardMaterial({ map, roughness: .36 }));
  doors.rotation.y = Math.PI; doors.position.set(0, 1.66, glb ? -2.884 : -2.66); amb.add(doors);
  const stops = new THREE.MeshBasicMaterial({ color: '#861517' });
  const reverse = new THREE.MeshBasicMaterial({ color: '#72797e' });
  for (const side of [-1, 1]) {
    for (const [material, y, height] of [[stops, 1.29, .45], [reverse, .96, .14]]) {
      const light = new THREE.Mesh(new THREE.BoxGeometry(.16, height, .04), material);
      light.position.set(side * .9, y, glb ? -2.9 : -2.67); amb.add(light);
    }
  }
  return { stops, reverse };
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
    this.steer = 0; this.crashes = 0; this._cool = 0; this.onCrash = null;
  }
  /** Distància al segment central del vehicle, amb extrems arrodonits. */
  overlaps(px, pz, radius, x = this.x, z = this.z, h = this.h) {
    const dx = px - x, dz = pz - z, sx = Math.sin(h), sz = Math.cos(h);
    const along = Math.max(-1.85, Math.min(1.85, dx * sx + dz * sz));
    return (dx - along * sx) ** 2 + (dz - along * sz) ** 2 < (1.17 + radius) ** 2;
  }
  /** Tres cercles al llarg de la carrosseria (morro, centre i cua), amb l'orientació actual. */
  blocked(x, z, h = this.h) {
    // Si l'avís s'activa quan hi som a sobre, encara hem de poder sortir-ne.
    for (const p of this.col.patients || []) {
      if (p.figure.visible && p.figure.parent.visible &&
          this.overlaps(p.x, p.z, p.r, x, z, h) && !this.overlaps(p.x, p.z, p.r)) return true;
    }
    const fx = Math.sin(h) * 1.75, fz = Math.cos(h) * 1.75, r = 1.55;
    return isBlocked(this.col, x, z, r) || isBlocked(this.col, x + fx, z + fz, r) || isBlocked(this.col, x - fx, z - fz, r);
  }
  step(dt) {
    const I = this.input;
    const drive = Number(!!I.up) - Number(!!I.down);
    const opposing = drive * this.v < 0;
    if (I.brake || opposing || !drive) {
      // El fre sempre té prioritat. En invertir la marxa, primer ens aturem.
      const decel = I.brake ? 10 : opposing ? 8 : 1.65 + .007 * this.v ** 2;
      this.v -= Math.sign(this.v) * Math.min(Math.abs(this.v), decel * dt);
    } else {
      this.v += drive * (drive > 0 ? 5.2 - .13 * this.v : 3.5) * dt;
      this.v = Math.max(-5, Math.min(19, this.v));
    }
    const turn = Number(!!I.left) - Number(!!I.right);
    // Model de bicicleta, batalla de 3,6 m i menys angle a velocitat alta.
    this.steer += (turn - this.steer) * (1 - Math.exp(-dt * (turn ? 6 : 10)));
    const angle = this.steer * .64 / (1 + .014 * this.v ** 2);
    const h0 = this.h;
    this.h += this.v * Math.tan(angle) / 3.6 * dt;
    if (this.h !== h0 && this.blocked(this.x, this.z) && !this.blocked(this.x, this.z, h0)) this.h = h0; // el morro no travessa parets en girar
    const nx = this.x + Math.sin(this.h) * this.v * dt, nz = this.z + Math.cos(this.h) * this.v * dt;
    this._cool -= dt;
    if (!this.blocked(nx, nz)) { this.x = nx; this.z = nz; }
    else {
      // Només penalitzem la component de velocitat perduda contra l'obstacle.
      const dx = nx - this.x, dz = nz - this.z;
      const slideX = Math.abs(dx) > 1e-6 && !this.blocked(nx, this.z);
      const slideZ = Math.abs(dz) > 1e-6 && !this.blocked(this.x, nz);
      const alongX = slideX && (!slideZ || Math.abs(dx) > Math.abs(dz));
      const retained = alongX ? Math.abs(Math.sin(this.h)) : slideZ ? Math.abs(Math.cos(this.h)) : 0;
      const impact = Math.abs(this.v) * Math.sqrt(1 - retained ** 2);
      if (impact > 7 && this._cool <= 0) { this.crashes++; this._cool = 1.2; this.onCrash?.(); }
      if (alongX) this.x = nx;
      else if (slideZ) this.z = nz;
      this.v *= retained * Math.exp(-2 * dt);
    }
    this.mesh.position.set(this.x, 0, this.z); this.mesh.rotation.y = this.h;
  }
  get kmh() { return Math.round(Math.abs(this.v) * 3.6); }
}
