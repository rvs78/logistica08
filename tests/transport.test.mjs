import assert from 'node:assert/strict';
import { buildVictims, startRef, deteriorate } from '../js/triage/start.js';
import { transferReason, canUnload, atDock } from '../js/transport.js';
import { buildGraph, route, nextTurn } from '../js/world/nav.js';
import { HOSPITAL, INCIDENTS, AFTERSHOCKS, RED_ZONE, P, COLS } from '../data/scenario.js';

const dock = HOSPITAL.door;
assert.equal(transferReason([]), null);
for (let seed = 0; seed < 100; seed++) {
  const cases = buildVictims(seed);
  const stable = cases.filter(v => startRef(v.vit).color === 'yellow');
  assert.equal(transferReason(stable.slice(0, 1)), null);
  assert.equal(transferReason(stable.slice(0, 2)), 'full');
  for (const v of cases.filter(v => startRef(v.vit).color === 'red')) {
    assert.equal(transferReason([v]), 'urgent');
    assert.equal(transferReason([{ ...v, vit: deteriorate(v), lost: true }]), 'urgent');
  }
}
assert(atDock({ ...dock, x: dock.x + HOSPITAL.r }));
assert(!atDock(HOSPITAL));
assert(canUnload({ ...dock, v: 0 }, 'car', [{}]));
assert(!canUnload({ ...dock, v: 0 }, 'foot', [{}]));
assert(!canUnload({ ...dock, v: 0 }, 'car', []));
for (const v of [-1, 1]) assert(!canUnload({ ...dock, v }, 'car', [{}]));

for (let n = 0; n <= AFTERSHOCKS.length; n++) {
  const cuts = AFTERSHOCKS.slice(0, n).map(a => a.cut);
  const G = buildGraph(cuts);
  for (const { x, z } of INCIDENTS) {
    for (const path of [route(G, x, z, dock.x, dock.z, true), route(G, dock.x, dock.z, x, z)]) {
      let total = 0;
      for (let i = 1; i < path.pts.length; i++) {
        const [ax, az] = path.pts[i - 1], [bx, bz] = path.pts[i];
        total += Math.hypot(ax - bx, az - bz);
        for (const [[c, r], [u, v]] of [RED_ZONE.edge, ...cuts]) {
          const mx = (c + u) * P / 2, mz = (r + v) * P / 2;
          const t = Math.max(0, Math.min(1, ((mx - ax) * (bx - ax) + (mz - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
          assert(Math.hypot(ax + t * (bx - ax) - mx, az + t * (bz - az) - mz) > 10);
        }
      }
      assert(Math.abs(path.d - total) < .001);
    }
  }
  for (const [[c, r], [u, v]] of [RED_ZONE.edge, ...cuts]) {
    const x = (c * .8 + u * .2) * P, z = (r * .8 + v * .2) * P;
    const path = route(G, x, z, u * P, v * P);
    assert.deepEqual(path.pts[1], [c * P, r * P]);
    assert(path.d > 2 * P);
  }
  assert.equal(route(G, COLS * P + 24, dock.z, dock.x, dock.z, true).d, 28);
  assert.equal(route(G, 40, P, 60, P).d, 20);
}
console.log('transport.test: prioritats, capacitat, descàrrega i rutes abans i després de les rèpliques OK');

assert.deepEqual(nextTurn([[0, 0], [50, 0], [50, 40]], Math.PI / 2), { turn: 'right', distance: 50 });
assert.deepEqual(nextTurn([[0, 0], [0, 50], [40, 50]], 0), { turn: 'left', distance: 50 });
assert.deepEqual(nextTurn([[0, 0], [2, 0], [2, -40]], 0), { turn: 'back', distance: 0 });
assert.deepEqual(nextTurn([[0, 0], [0, -50], [0, -100]], -Math.PI), { turn: 'ahead', distance: 100 });
assert.equal(nextTurn([[0, 0]], 0), null);
