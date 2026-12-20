import test from 'node:test';
import assert from 'node:assert/strict';
import { InstanceDownEngine, weaponStats, xpForLevel, spawnInterval, WORLD_W, WORLD_H } from '../src/lux/widgets/instance-down/engine.js';
import { playSfx, setMuted, isMuted } from '../src/lux/components/sfx.js';

function seeded(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test('start resets state and movement is normalized, bounded, and emits start', () => {
  const e = new InstanceDownEngine({ rng: seeded(7) });
  assert.equal(e.status, 'idle');
  assert.equal(e.hp, 100);
  assert.equal(e.level, 1);
  e.start();
  assert.equal(e.status, 'running');
  assert.deepEqual(e.drainEvents().map((ev) => ev.type), ['start']);

  e.spawnTimer = 999;
  e.update(0.04, { arrowleft: true, arrowup: true });
  assert.ok(e.player.x < WORLD_W / 2);
  assert.ok(e.player.y < WORLD_H / 2);
  // Diagonal movement must not be faster than cardinal speed.
  const moved = Math.hypot(e.player.x - WORLD_W / 2, e.player.y - WORLD_H / 2);
  assert.ok(moved <= 150 * 0.04 + 0.01, `diagonal moved ${moved}`);

  for (let i = 0; i < 200; i++) e.update(0.04, { a: true, w: true });
  assert.equal(e.player.x, e.player.radius);
  assert.equal(e.player.y, e.player.radius);

  // Invalid and oversized dt are ignored/clamped rather than corrupting state.
  const before = e.time;
  e.update(NaN, {});
  assert.equal(e.time, before);
  e.update(10, {});
  assert.ok(e.time - before <= 0.05 + 1e-9);
});

test('auto-fire targets the closest P1 ticket, kills it, drops XP, and scores', () => {
  const e = new InstanceDownEngine({ rng: seeded(3) });
  e.start();
  e.spawnTimer = 999;
  const enemy = e.spawnEnemy('p1', 302, 160, { hp: 20, speed: 0 });
  let killed = false;
  for (let i = 0; i < 30; i++) {
    e.update(0.05, {});
    const events = e.drainEvents();
    if (events.some((ev) => ev.type === 'kill')) killed = true;
    if (killed) break;
  }
  assert.equal(killed, true);
  assert.equal(enemy.hp <= 0 || !e.enemies.includes(enemy), true);
  assert.equal(e.kills, 1);
  assert.equal(e.score, 25);
  assert.equal(e.gems.length, 1);
  assert.equal(e.gems[0].value, 2);
});

test('collecting XP gems levels up, heals, upgrades weapons, and emits levelup', () => {
  const e = new InstanceDownEngine({ rng: seeded(5) });
  e.start();
  e.spawnTimer = 999;
  e.hp = 60;
  e.gems.push({ x: e.player.x, y: e.player.y, value: 10, age: 0 });
  e.update(0.016, {});
  const events = e.drainEvents();
  assert.equal(e.level, 2);
  assert.equal(e.xp, 0);
  assert.equal(e.xpToNext, xpForLevel(2));
  assert.equal(e.hp, 72);
  assert.ok(events.some((ev) => ev.type === 'levelup' && ev.level === 2));

  const before = weaponStats(e.level);
  // Enough XP to climb several levels and unlock multishot.
  e.gems.push({ x: e.player.x, y: e.player.y, value: 120, age: 0 });
  e.update(0.016, {});
  assert.ok(e.level >= 4, `expected level >= 4, got ${e.level}`);
  const after = weaponStats(e.level);
  assert.ok(after.shots >= 2);
  assert.ok(after.interval < before.interval);
  assert.ok(after.damage > before.damage);
  assert.ok(e.drainEvents().some((ev) => ev.type === 'levelup'));
});

test('contact damage respects invulnerability frames and ends the run at 0 HP', () => {
  const e = new InstanceDownEngine({ rng: seeded(11) });
  e.start();
  e.spawnTimer = 999;
  e.spawnEnemy('p1', e.player.x, e.player.y, { speed: 0, hp: 9999 });
  e.update(0.016, {});
  assert.equal(e.hp, 92);
  assert.ok(e.player.invuln > 0);
  assert.ok(e.drainEvents().some((ev) => ev.type === 'hurt' && ev.damage === 8));

  e.update(0.016, {});
  assert.equal(e.hp, 92, 'second hit inside i-frames must not damage');

  // Wait out i-frames; overlapping ticket (pushed to same point) damages again.
  for (let i = 0; i < 20; i++) e.update(0.05, {});
  assert.ok(e.hp < 92, 'damage should resume after i-frames expire');

  e.hp = 4;
  e.player.invuln = 0;
  e.enemies = [e.spawnEnemy('p1', e.player.x, e.player.y, { speed: 0, hp: 9999 })];
  e.update(0.016, {});
  assert.equal(e.hp, 0);
  assert.equal(e.status, 'over');
  const events = e.drainEvents();
  assert.ok(events.some((ev) => ev.type === 'gameover'));
  const frozen = e.time;
  e.update(0.05, {});
  assert.equal(e.time, frozen, 'game over must stop the simulation');
});

test('pause halts updates and restart resets progression', () => {
  const e = new InstanceDownEngine({ rng: seeded(13) });
  e.start();
  e.spawnTimer = 999;
  e.score = 175;
  e.level = 5;
  e.time = 42;
  e.pause();
  assert.equal(e.status, 'paused');
  const t = e.time;
  e.update(0.05, { arrowright: true });
  assert.equal(e.time, t);
  e.resume();
  assert.equal(e.status, 'running');
  e.togglePause();
  assert.equal(e.status, 'paused');
  e.start();
  assert.equal(e.status, 'running');
  assert.equal(e.score, 0);
  assert.equal(e.level, 1);
  assert.equal(e.hp, 100);
  assert.equal(e.time, 0);
  assert.deepEqual(e.enemies, []);
  assert.equal(e.drainEvents().some((ev) => ev.type === 'start'), true);
});

test('spawner ramps difficulty and unlocks breach and major tickets over time', () => {
  assert.ok(spawnInterval(0, 1) > spawnInterval(30, 3));
  assert.ok(spawnInterval(30, 3) > spawnInterval(120, 12));
  assert.equal(spawnInterval(999, 99), 0.22);

  const early = new InstanceDownEngine({ rng: seeded(2) });
  early.start();
  for (let i = 0; i < 8; i++) early.update(0.05, {});
  assert.ok(early.enemies.length >= 1);
  assert.ok(early.enemies.every((en) => en.type === 'p1'));

  const breach = new InstanceDownEngine({ rng: () => 0.3 });
  breach.start();
  breach.time = 20;
  breach.spawnTimer = 0;
  breach.update(0.016, {});
  assert.ok(breach.enemies.some((en) => en.type === 'breach'));
  assert.ok(breach.enemies.every((en) => en.x <= 0 || en.x >= WORLD_W || en.y <= 0 || en.y >= WORLD_H));

  const major = new InstanceDownEngine({ rng: () => 0.05 });
  major.start();
  major.time = 50;
  major.spawnTimer = 0;
  major.update(0.016, {});
  assert.ok(major.enemies.some((en) => en.type === 'major'));
  assert.ok(major.enemies.length >= 2, 'later waves spawn multiple tickets');
});

test('shared Web Audio playSfx respects mute toggles', () => {
  const created = [];
  class FakeOsc {
    constructor() {
      this.type = '';
      this.frequency = {
        setValueAtTime() {},
        exponentialRampToValueAtTime() {},
      };
      created.push(this);
    }
    connect() {}
    start() {}
    stop() {}
  }
  class FakeGain {
    constructor() {
      this.gain = { setValueAtTime() {}, exponentialRampToValueAtTime() {} };
    }
    connect() {}
  }
  class FakeAudioContext {
    constructor() {
      this.state = 'running';
      this.currentTime = 0;
      this.destination = {};
    }
    createOscillator() { return new FakeOsc(); }
    createGain() { return new FakeGain(); }
    resume() { return Promise.resolve(); }
  }
  const previousWindow = globalThis.window;
  globalThis.window = { AudioContext: FakeAudioContext };
  try {
    setMuted(false);
    assert.equal(isMuted(), false);
    playSfx('shoot');
    assert.equal(created.length, 1);
    assert.equal(created[0].type, 'sawtooth');

    setMuted(true);
    assert.equal(isMuted(), true);
    playSfx('shoot');
    assert.equal(created.length, 1, 'muted playSfx must not create a new oscillator');

    setMuted(false);
    playSfx('gameover');
    assert.equal(created.length, 2);
    assert.equal(created[1].type, 'sawtooth');
  } finally {
    setMuted(false);
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  }
});
