import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KenseiEngine,
  WAVES,
  FOCUS_MAX,
  SLASH_DAMAGE,
  PARRY_DAMAGE,
  IAIJUTSU_DAMAGE,
} from './engine.js';

const fixedRng = () => 0;

test('ready state is inert; start begins wave 1 with full HP and clear events', () => {
  const e = new KenseiEngine({ rng: fixedRng });
  assert.equal(e.status, 'ready');
  e.update(1);
  assert.equal(e.time, 0);
  assert.equal(e.pHp, 100);

  e.start();
  assert.equal(e.status, 'running');
  assert.equal(e.wave, 0);
  assert.equal(e.enemy.name, WAVES[0].name);
  assert.deepEqual(e.drainEvents().map((ev) => ev.type), ['start']);
});

test('enemy telegraphs and strikes for its attack damage when not parried', () => {
  const e = new KenseiEngine({ rng: fixedRng });
  e.start();
  e.enemy.timer = 0;
  e.update(0.016);
  assert.equal(e.enemy.state, 'telegraph');
  assert.ok(e.drainEvents().some((ev) => ev.type === 'telegraph'));

  // Telegraph window elapses -> strike lands.
  for (let i = 0; i < 40 && e.pHp === 100; i++) e.update(0.05);
  assert.equal(e.pHp, 100 - WAVES[0].atk);
  assert.equal(e.enemy.state, 'idle');
  assert.ok(e.drainEvents().some((ev) => ev.type === 'strike' && ev.dmg === WAVES[0].atk));
});

test('parry during telegraph negates the strike, counters, and builds focus', () => {
  const e = new KenseiEngine({ rng: fixedRng });
  e.start();
  e.enemy.timer = 0;
  e.update(0.016);
  assert.equal(e.enemy.state, 'telegraph');
  const hpBefore = e.enemy.hp;
  assert.equal(e.parry(), true);
  assert.equal(e.enemy.hp, hpBefore - PARRY_DAMAGE);
  assert.equal(e.enemy.state, 'idle');
  assert.equal(e.focus, 42);
  assert.equal(e.stats.parries, 1);
  assert.equal(e.pHp, 100);
  assert.ok(e.drainEvents().some((ev) => ev.type === 'parry'));

  // Early parry does nothing and is cooldown-gated.
  assert.equal(e.parry(), false, 'parry cooldown blocks immediate reuse');
  e.parryCd = 0;
  assert.equal(e.parry(), false, 'parry outside telegraph is a miss');
  assert.ok(e.drainEvents().some((ev) => ev.type === 'parryMiss'));

  // Still no damage from the cancelled strike.
  for (let i = 0; i < 10; i++) e.update(0.02);
  assert.equal(e.pHp, 100);
});

test('slash respects cooldown, damages, and builds focus', () => {
  const e = new KenseiEngine({ rng: fixedRng });
  e.start();
  const hp0 = e.enemy.hp;
  assert.equal(e.slash(), true);
  assert.equal(e.enemy.hp, hp0 - SLASH_DAMAGE);
  assert.equal(e.focus, 18);
  assert.equal(e.slash(), false, 'cooldown blocks immediate re-slash');
  for (let i = 0; i < 7; i++) e.update(0.05);
  assert.equal(e.slash(), true);
  assert.equal(e.enemy.hp, hp0 - SLASH_DAMAGE * 2);
  assert.equal(e.focus, 36);
  assert.equal(e.score, SLASH_DAMAGE * 2);
});

test('defeating a wave advances, heals 20, and introduces the next enemy after a pause', () => {
  const e = new KenseiEngine({ rng: fixedRng });
  e.start();
  e.pHp = 70;
  e.enemy.hp = 5;
  e.slash();
  assert.equal(e.wave, 1);
  assert.equal(e.pHp, 90);
  assert.equal(e.enemy.state, 'dead');
  assert.ok(e.enemyDelay > 0);
  e.drainEvents();
  assert.equal(e.slash(), false, 'no actions mid-intermission');
  for (let i = 0; i < 40; i++) e.update(0.05);
  assert.equal(e.enemy.name, WAVES[1].name);
  assert.equal(e.enemy.hp, WAVES[1].hp);
  assert.ok(e.drainEvents().some((ev) => ev.type === 'wave' && ev.wave === 1));
});

test('iaijutsu requires full focus, deals heavy damage, and resets focus', () => {
  const e = new KenseiEngine({ rng: fixedRng });
  e.start();
  assert.equal(e.iaijutsu(), false);
  e.focus = FOCUS_MAX;
  const hp0 = e.enemy.hp;
  assert.equal(e.iaijutsu(), true);
  assert.equal(e.focus, 0);
  assert.equal(e.enemy.hp, hp0 - IAIJUTSU_DAMAGE);
  assert.equal(e.stats.iaijutsu, 1);
  assert.ok(e.drainEvents().some((ev) => ev.type === 'iaijutsu'));
});

test('defeating all four waves wins with score bonuses and freezes the sim', () => {
  const e = new KenseiEngine({ rng: fixedRng });
  e.start();
  for (let w = 0; w < WAVES.length; w++) {
    // Skip any intermission pause from the previous kill.
    if (e.enemyDelay > 0) {
      for (let i = 0; i < 40; i++) e.update(0.05);
      e.drainEvents();
    }
    e.enemy.hp = 1;
    e.focus = FOCUS_MAX;
    e.slashCd = 0;
    assert.equal(e.iaijutsu(), true);
  }
  assert.equal(e.status, 'won');
  const events = e.drainEvents();
  const win = events.find((ev) => ev.type === 'win');
  assert.ok(win);
  assert.ok(win.hpBonus >= 0 && win.timeBonus >= 0);
  const frozen = e.time;
  e.update(0.05);
  assert.equal(e.time, frozen);
  assert.equal(e.slash(), false);
});

test('taking lethal damage loses the duel and reset restores ready state', () => {
  const e = new KenseiEngine({ rng: fixedRng });
  e.start();
  e.pHp = 5;
  e.enemy.timer = 0;
  e.update(0.016); // telegraph
  for (let i = 0; i < 40 && e.status === 'running'; i++) e.update(0.05);
  assert.equal(e.status, 'lost');
  assert.equal(e.pHp, 0);
  assert.ok(e.drainEvents().some((ev) => ev.type === 'lose'));

  e.reset();
  assert.equal(e.status, 'ready');
  assert.equal(e.pHp, 100);
  assert.equal(e.wave, 0);
  assert.equal(e.focus, 0);
  assert.equal(e.score, 0);
  assert.equal(e.time, 0);
});
