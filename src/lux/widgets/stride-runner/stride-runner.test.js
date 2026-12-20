import test from 'node:test';
import assert from 'node:assert/strict';
import {
  StrideRunnerEngine,
  FLOORS,
  LADDERS,
  TIME_LIMIT,
  GEM_LAYOUT,
} from './engine.js';

test('ready state does not tick and start resets the run', () => {
  const e = new StrideRunnerEngine();
  assert.equal(e.status, 'ready');
  assert.equal(e.remaining, TIME_LIMIT);
  e.update(0.05, { right: true });
  assert.equal(e.time, 0);
  assert.equal(e.x, 30);

  e.start();
  assert.equal(e.status, 'running');
  assert.deepEqual(e.drainEvents().map((ev) => ev.type), ['start']);
  e.update(0.1, { right: true });
  assert.ok(e.x > 30);
  assert.ok(e.time > 0);
  assert.ok(e.remaining < TIME_LIMIT);
});

test('horizontal movement is bounded and vertical climbing requires a ladder', () => {
  const e = new StrideRunnerEngine();
  e.start();
  e.x = 150;
  e.y = FLOORS[0];
  e.update(0.05, { up: true });
  assert.equal(e.y, FLOORS[0], 'cannot climb away from a ladder');

  e.x = LADDERS[0];
  e.y = FLOORS[0];
  for (let i = 0; i < 80; i++) e.update(0.05, { up: true });
  assert.equal(e.y, FLOORS[FLOORS.length - 1], 'climbs to the top girder');

  e.x = 0;
  e.update(0.05, { left: true });
  assert.equal(e.x, 18);
  e.x = 999;
  e.update(0.05, { right: true });
  assert.equal(e.x, 362);
  assert.equal(e.dir, 1);
});

test('stepping off a ladder mid-climb falls to the girder below', () => {
  const e = new StrideRunnerEngine();
  e.start();
  e.x = LADDERS[0];
  e.y = FLOORS[0];
  for (let i = 0; i < 18; i++) e.update(0.05, { up: true });
  assert.ok(e.y < FLOORS[1] && e.y > FLOORS[2]);
  e.x = LADDERS[0] + 40;
  e.update(0.05, {});
  assert.equal(e.y, FLOORS[1], 'falls to the next floor below');
});

test('collecting all six gems wins and awards a time bonus', () => {
  const e = new StrideRunnerEngine();
  e.start();
  e.drainEvents();
  assert.equal(e.gems.length, GEM_LAYOUT.length);
  const first = e.gems[0];
  e.x = first.x;
  e.y = FLOORS[first.f];
  e.update(0.016, {});
  assert.equal(e.gems[0].got, true);
  assert.equal(e.collected, 1);
  assert.equal(e.score, 100);
  assert.equal(e.drainEvents()[0].type, 'gem');

  // Collect the remaining gems directly to reach the win state.
  for (let i = 1; i < e.gems.length; i++) {
    const g = e.gems[i];
    e.x = g.x;
    e.y = FLOORS[g.f];
    e.update(0.016, {});
  }
  assert.equal(e.status, 'won');
  assert.equal(e.collected, 6);
  const win = e.drainEvents().find((ev) => ev.type === 'win');
  assert.ok(win);
  assert.ok(win.bonus > 0);
  assert.equal(e.score, 600 + win.bonus);
  const frozen = e.time;
  e.update(0.05, { right: true });
  assert.equal(e.time, frozen, 'timer stops after winning');
});

test('running out of time ends the run and reset restores ready state', () => {
  const e = new StrideRunnerEngine();
  e.start();
  for (let i = 0; i < 1400; i++) e.update(0.05, {});
  assert.equal(e.status, 'lost');
  assert.equal(e.remaining, 0);
  assert.ok(e.drainEvents().some((ev) => ev.type === 'lose'));

  e.reset();
  assert.equal(e.status, 'ready');
  assert.equal(e.collected, 0);
  assert.equal(e.score, 0);
  assert.equal(e.remaining, TIME_LIMIT);
  assert.ok(e.gems.every((g) => !g.got));
});
