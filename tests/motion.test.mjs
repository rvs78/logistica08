import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// Mateix import map que index.html, sense instal·lar cap dependència (Node 22.15+).
registerHooks({ resolve(name, context, next) {
  return name === 'three' ? { shortCircuit: true, url: new URL('../vendor/three.module.js', import.meta.url).href } : next(name, context);
} });
const { Car } = await import('../js/world/car.js');
const { Walker } = await import('../js/world/avatar.js');
const { Group, BoxGeometry, MeshBasicMaterial } = await import('three');
const spawn = (circles = []) => new Car(new Group(), { circles, blocks: [] }, { x: 100, z: 100, heading: 0 });
const advance = (actor, seconds, fps = 60) => {
  for (let i = 0; i < seconds * fps; i++) actor.step(1 / fps);
};
for (const fps of [20, 60, 120]) {
  const car = spawn();
  car.input.up = 1;
  advance(car, 6, fps);
  assert.equal(car.v, 19);
  const z = car.z;
  car.input.brake = 1;
  advance(car, 2, fps);
  assert.equal(car.v, 0);
  assert(Math.abs(car.z - z - 18) < .6);
  car.input = { down: 1, left: 1 };
  advance(car, 1, fps);
  assert(car.h < 0 && car.v < 0);
  const crash = spawn([{ x: 100, z: 120, r: 2 }]);
  crash.input.up = 1;
  advance(crash, 4, fps);
  assert.equal(crash.crashes, 1);
  assert(crash.z < 116 && crash.v < 1);
  const person = new Walker(new Group(), { circles: [{ x: 100, z: 105, r: 1 }], blocks: [] });
  person.place(100, 100, 0);
  person.input.up = 1;
  advance(person, 4, fps);
  assert(person.z > 103 && person.z < 104);
  assert.equal(person.v, 0);
}
console.log('motion.test: fre, marxa enrere, xoc i pas del TES a 20, 60 i 120 fps OK');

const parked = spawn();
const walker = new Walker(new Group(), parked.col, parked);
walker.place(104, 100, -Math.PI / 2);
walker.input.up = 1;
advance(walker, 4);
assert(walker.x > 101.5 && walker.v === 0);
const figure = { visible: true, parent: { visible: true } };
parked.col.patients = [{ x: 100, z: 110, r: 1, figure }];
parked.input.up = 1;
advance(parked, 3);
assert(parked.z < 107);
figure.visible = false;
advance(parked, 2);
assert(parked.z > 110);
console.log('motion.test: el TES evita el vehicle i el vehicle evita les víctimes actives OK');

// El cotxe i l'autobús frenen davant de l'ambulància i tornen a circular quan el pas queda lliure.
const { createTraffic } = await import('../js/world/traffic.js');
for (const quality of ['low', 'mid', 'high']) {
  for (const bus of [false, true]) {
    const colliders = { circles: [], blocks: [] };
    const traffic = createTraffic(new Group(), {
      quality, colliders, geos: { car: new BoxGeometry(), bus: new BoxGeometry() }, mat: new MeshBasicMaterial()
    });
    const lead = traffic.vehicles.find(v => v.bus === bus);
    const p = lead.path, k = Math.round(lead.s + 42) % p.L;
    const amb = new Car(new Group(), colliders, { x: p.x[k], z: p.z[k], heading: p.h[k] });
    let peak = 0;
    for (let i = 0; i < 450; i++) {
      traffic.update(1 / 30, [amb]);
      peak = Math.max(peak, lead.v);
      assert(!amb.blocked(amb.x, amb.z));
    }
    assert(peak > 4 && lead.v === 0);
    for (let i = 0; i < 120; i++) traffic.update(1 / 30);
    assert(lead.v > 4);
  }
}
console.log("motion.test: el trànsit s'atura i reprèn la marxa en les tres qualitats gràfiques OK");
