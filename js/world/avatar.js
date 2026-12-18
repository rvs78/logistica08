// Avatar jugable del TES (noi o noia) amb l'uniforme del SEM i moviment a peu.
import * as THREE from 'three';
import { UNIFORM, AVATARS } from '../../data/scenario.js';
import { isBlocked } from './car.js';

function backLabel(text) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = UNIFORM.jacket; g.fillRect(0, 0, 128, 64); g.fillStyle = '#123d22'; g.font = 'bold 40px DM Sans, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 64, 34);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Figura low-poly mirant cap a +z. Peces: cames (pantaló), jaqueta d'alta visibilitat amb bandes reflectants, cap i cabells. */
export function avatarMesh(kind = 'f') {
  const A = AVATARS[kind] || AVATARS.f, U = UNIFORM;
  const M = c => new THREE.MeshLambertMaterial({ color: c });
  const g = new THREE.Group();
  const legs = [];
  for (const sx of [-.13, .13]) {
    const leg = new THREE.Group(); leg.position.set(sx, .9, 0);
    const l = new THREE.Mesh(new THREE.BoxGeometry(.2, .82, .22), M(U.trousers)); l.position.y = -.41;
    const band = new THREE.Mesh(new THREE.BoxGeometry(.21, .05, .23), M(U.reflect)); band.position.y = -.6;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(.21, .12, .32), M(U.boots)); boot.position.set(0, -.84, .04);
    leg.add(l, band, boot); g.add(leg); legs.push(leg);
  }
  const torso = new THREE.Mesh(new THREE.BoxGeometry(kind === 'f' ? .46 : .52, .66, .28), M(U.jacket)); torso.position.y = 1.24;
  const shoulders = new THREE.Mesh(new THREE.BoxGeometry(kind === 'f' ? .48 : .54, .14, .3), M(U.shoulders)); shoulders.position.y = 1.52;
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(kind === 'f' ? .47 : .53, .05, .29), M(U.reflect)); b1.position.y = 1.08;
  const b2 = b1.clone(); b2.position.y = 1.2;
  const lbl = new THREE.Mesh(new THREE.PlaneGeometry(.36, .18), new THREE.MeshBasicMaterial({ map: backLabel(U.label) })); lbl.position.set(0, 1.36, -.145); lbl.rotation.y = Math.PI;
  g.add(torso, shoulders, b1, b2, lbl);
  const arms = [];
  for (const sx of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(sx * (kind === 'f' ? .3 : .33), 1.5, 0);
    const a = new THREE.Mesh(new THREE.BoxGeometry(.14, .6, .16), M(U.jacket)); a.position.y = -.3;
    const ab = new THREE.Mesh(new THREE.BoxGeometry(.15, .05, .17), M(U.reflect)); ab.position.y = -.38;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(.11, .12, .12), M(A.skin)); hand.position.y = -.66;
    arm.add(a, ab, hand); g.add(arm); arms.push(arm);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(.15, 12, 10), M(A.skin)); head.position.y = 1.74;
  const hair = new THREE.Mesh(new THREE.SphereGeometry(.16, 12, 10, 0, Math.PI * 2, 0, Math.PI * .55), M(A.hair)); hair.position.y = 1.76; hair.rotation.x = -.25;
  g.add(head, hair);
  if (A.ponytail) { const pt = new THREE.Mesh(new THREE.CapsuleGeometry(.06, .2, 4, 8), M(A.hair)); pt.position.set(0, 1.66, -.17); pt.rotation.x = .5; g.add(pt); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.scale.setScalar(.96);
  g.userData = { legs, arms };
  return g;
}

export class Walker {
  constructor(mesh, colliders, vehicle = null) { this.vehicle = vehicle; this.mesh = mesh; this.col = colliders; this.x = 0; this.z = 0; this.h = 0; this.v = 0; this.r = .45; this.speed = this.phase = 0; this.input = {}; }
  place(x, z, h) { this.x = x; this.z = z; this.h = h; this.v = this.speed = 0; this.mesh.position.set(x, 0, z); this.mesh.rotation.y = h; }
  blocked(x, z) {
    if (this.vehicle?.overlaps(x, z, this.r) && !this.vehicle.overlaps(this.x, this.z, this.r)) return true;
    return isBlocked(this.col, x, z, this.r);
  }
  step(dt) {
    const I = this.input;
    // A peu, controls relatius al TES (la càmera va darrere): A/D giren, W endavant, S enrere.
    this.h += ((I.left ? 1 : 0) - (I.right ? 1 : 0)) * 2.6 * dt;
    const fwd = Number(!!I.up) - Number(!!I.down);
    const target = fwd < 0 ? -1.25 : fwd * (I.run ? 4.7 : 1.9);
    this.speed += Math.sign(target - this.speed) * Math.min(Math.abs(target - this.speed), 12 * dt);
    const dx = Math.sin(this.h) * this.speed * dt, dz = Math.cos(this.h) * this.speed * dt;
    const x = this.x, z = this.z;
    if (!this.blocked(x + dx, z)) this.x += dx;
    if (!this.blocked(this.x, z + dz)) this.z += dz;
    const distance = Math.hypot(this.x - x, this.z - z);
    this.v = dt ? distance / dt : 0;
    if (!distance) this.speed = 0;
    this.phase += distance * 4 * Math.sign(this.speed);
    const sw = Math.sin(this.phase) * Math.min(.6, this.v * .3);
    const { legs, arms } = this.mesh.userData;
    if (legs && arms) { legs[0].rotation.x = sw; legs[1].rotation.x = -sw; arms[0].rotation.x = -sw * .8; arms[1].rotation.x = sw * .8; }
    this.mesh.position.set(this.x, 0, this.z); this.mesh.rotation.y = this.h;
  }
  get kmh() { return Math.round(this.v * 3.6); }
}
