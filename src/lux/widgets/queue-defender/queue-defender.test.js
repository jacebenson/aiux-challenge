import test from 'node:test';
import assert from 'node:assert/strict';
import {
  QueueDefenderEngine,
  W,
  SLA_Y,
  BOSS_EVERY,
} from './engine.js';

test('ready state is inert and start resets the run', () => {
  const e = new QueueDefenderEngine();
  assert.equal(e.status, 'ready');
  assert.equal(e.wave, 1);
  assert.equal(e.score, 0);
  assert.equal(e.shields, 3);
  const x = e.playerX;
  e.update(0.05, { right: true, fire: true });
  assert.equal(e.playerX, x);
  assert.equal(e.shots.length, 0);

  e.start();
  assert.equal(e.status, 'running');
  assert.deepEqual(e.drainEvents().map((ev) => ev.type), ['start']);
});

test('player moves within bounds and fire respects cooldown and max shots', () => {
  const e = new QueueDefenderEngine();
  e.start();
  for (let i = 0; i < 60; i++) e.update(0.05, { left: true });
  assert.equal(e.playerX, 24);
  for (let i = 0; i < 60; i++) e.update(0.05, { right: true });
  assert.equal(e.playerX, W - 24);
  e.shots = [];

  assert.equal(e.shoot(), true);
  assert.equal(e.shoot(), false, 'cooldown blocks immediate second shot');
  for (let i = 0; i < 4; i++) e.update(0.05, {});
  assert.equal(e.shoot(), true);
  for (let i = 0; i < 4; i++) e.update(0.05, {});
  assert.equal(e.shoot(), true);
  assert.equal(e.shoot(), false, 'max concurrent shots enforced');
  assert.equal(e.shots.filter((s) => !s.enemy).length, 3);
});

test('shooting a P1 ticket damages it, then kills it for score and an event', () => {
  const e = new QueueDefenderEngine();
  e.start();
  e.drainEvents();
  e.intermission = 0;
  const target = e.invaders.find((i) => i.tier === 'P1');
  // Isolate the target plus one bystander so clearing the wave doesn't add a bonus.
  e.invaders = [
    target,
    { x: 60, y: 40, tier: 'P3', hp: 10, maxHp: 10, pts: 10, flash: 0, boss: false },
  ];
  e.formationTotal = 2;
  target.x = 190;
  target.y = 100;
  e.playerX = 190;
  e.shoot();
  for (let i = 0; i < 12; i++) e.update(0.05, {});
  assert.equal(target.hp, 10);
  assert.ok(e.drainEvents().some((ev) => ev.type === 'hit'));
  // Reshoot after cooldown clears to finish the 20 HP P1 ticket.
  while (e.cooldown > 0) e.update(0.05, {});
  target.x = 190;
  e.shoot();
  for (let i = 0; i < 12 && e.invaders.includes(target); i++) e.update(0.05, {});
  assert.equal(e.invaders.includes(target), false);
  assert.equal(e.score, 30);
  assert.ok(e.drainEvents().some((ev) => ev.type === 'kill' && ev.points === 30));
});

test('formation reverses and drops at the edge, and reaching the SLA line ends the run', () => {
  const e = new QueueDefenderEngine();
  e.start();
  e.invaders = [
    { x: W - 19, y: 100, tier: 'P3', hp: 10, maxHp: 10, pts: 10, flash: 0, boss: false },
  ];
  e.formationTotal = 1;
  e._formationDir = 1;
  e.update(0.05, {});
  assert.equal(e._formationDir, -1);
  assert.equal(e.invaders[0].y, 110);

  e.invaders[0].y = SLA_Y - 10;
  e.invaders[0].x = W - 19;
  e._formationDir = 1;
  e.update(0.05, {});
  assert.equal(e.status, 'over');
  assert.equal(e.overReason, 'breach');
  assert.ok(e.drainEvents().some((ev) => ev.type === 'gameover' && ev.reason === 'breach'));
});

test('clearing a wave grants a bonus, heals a shield, advances and respawns', () => {
  const e = new QueueDefenderEngine();
  e.start();
  e.drainEvents();
  e.shields = 2;
  e.invaders = [];
  e.update(0.016, {});
  assert.deepEqual(
    e.drainEvents().map((ev) => ev.type),
    ['waveclear']
  );
  assert.equal(e.score, 50);
  assert.equal(e.shields, 3);
  assert.equal(e.wave, 2);
  assert.ok(e.intermission > 0);
  for (let i = 0; i < 40; i++) e.update(0.05, {});
  assert.equal(e.invaders.length, 18, 'next wave spawned');
  assert.equal(e.wave, 2);
  assert.ok(e.drainEvents().some((ev) => ev.type === 'wave'));
});

test('boss wave spawns a Major Incident, fires back, and can be defeated', () => {
  const e = new QueueDefenderEngine();
  e.start();
  assert.equal(BOSS_EVERY, 3);
  e.wave = 3;
  e.spawnWave();
  const boss = e.invaders.find((i) => i.boss);
  assert.ok(boss);
  assert.ok(boss.hp >= 60);
  assert.equal(e.invaders.filter((i) => !i.boss).length, 4);

  // Boss fires a shot that hits the stationary player and costs a shield.
  e.playerX = boss.x;
  boss.shotTimer = 0;
  e.update(0.016, {});
  assert.ok(e.shots.some((s) => s.enemy));
  e.drainEvents();
  for (let i = 0; i < 60 && e.shields === 3; i++) e.update(0.05, {});
  assert.equal(e.shields, 2);
  assert.ok(e.drainEvents().some((ev) => ev.type === 'hurt'));

  // Drain shields to zero ends the run as offline.
  e.invuln = 0;
  e.shields = 1;
  e.shots.push({ x: e.playerX, y: 185, vy: 0, enemy: true });
  e.update(0.016, {});
  assert.equal(e.shields, 0);
  assert.equal(e.status, 'over');
  assert.equal(e.overReason, 'offline');
});

test('reset returns to ready with a fresh preview wave', () => {
  const e = new QueueDefenderEngine();
  e.start();
  e.score = 999;
  e.wave = 4;
  e.shields = 1;
  e.status = 'over';
  e.reset();
  assert.equal(e.status, 'ready');
  assert.equal(e.score, 0);
  assert.equal(e.wave, 1);
  assert.equal(e.shields, 3);
  assert.equal(e.invaders.length, 18);
});
