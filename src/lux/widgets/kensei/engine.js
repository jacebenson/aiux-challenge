// Pure game logic for Kensei. No DOM or browser globals.
export const WAVES = [
  { name: 'Ronin Scout', hp: 50, atk: 10 },
  { name: 'Ashigaru Captain', hp: 70, atk: 14 },
  { name: 'Shadow Duelist', hp: 90, atk: 18 },
  { name: 'Shogun Boss', hp: 130, atk: 22 },
];
export const FOCUS_MAX = 100;
export const SLASH_DAMAGE = 12;
export const PARRY_DAMAGE = 26;
export const IAIJUTSU_DAMAGE = 45;
export const SLASH_COOLDOWN = 0.32;
export const PARRY_COOLDOWN = 0.16;
export const HEALTH_CAP = 100;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class KenseiEngine {
  constructor({ rng = Math.random } = {}) {
    this.rng = rng;
    this.reset();
  }

  _makeEnemy(wave) {
    const def = WAVES[wave];
    return {
      name: def.name,
      hp: def.hp,
      maxHp: def.hp,
      atk: def.atk,
      state: 'idle', // idle | telegraph | dead
      timer: this._nextAttackDelay(),
    };
  }

  _telegraphTime() {
    return Math.max(0.42, 0.85 - this.wave * 0.09);
  }

  _nextAttackDelay() {
    const base = Math.max(0.85, 1.8 - this.wave * 0.16);
    return base + this.rng() * 0.5;
  }

  reset() {
    this.status = 'ready'; // ready | running | won | lost
    this.wave = 0;
    this.pHp = 100;
    this.focus = 0;
    this.score = 0;
    this.time = 0;
    this.slashCd = 0;
    this.parryCd = 0;
    this.enemyDelay = 0;
    this.stats = { parries: 0, iaijutsu: 0, hitsTaken: 0 };
    this.events = [];
    this.enemy = this._makeEnemy(0);
  }

  start() {
    this.reset();
    this.status = 'running';
    this.enemy.timer = 1.3;
    this.events.push({ type: 'start' });
  }

  update(dt) {
    if (this.status !== 'running') return;
    const step = clamp(Number(dt) || 0, 0, 0.05);
    if (step <= 0) return;

    this.time += step;
    if (this.slashCd > 0) this.slashCd = this.slashCd <= step + 1e-9 ? 0 : this.slashCd - step;
    if (this.parryCd > 0) this.parryCd = this.parryCd <= step + 1e-9 ? 0 : this.parryCd - step;

    if (this.enemyDelay > 0) {
      this.enemyDelay -= step;
      if (this.enemyDelay <= 0) {
        this.enemyDelay = 0;
        this.enemy = this._makeEnemy(this.wave);
        this.events.push({ type: 'wave', wave: this.wave });
      }
      return;
    }

    const e = this.enemy;
    if (!e || e.state === 'dead') return;

    if (e.state === 'idle') {
      e.timer -= step;
      if (e.timer <= 0) {
        e.state = 'telegraph';
        e.timer = this._telegraphTime();
        this.events.push({ type: 'telegraph', window: e.timer });
      }
    } else if (e.state === 'telegraph') {
      e.timer -= step;
      if (e.timer <= 0) {
        e.state = 'idle';
        e.timer = this._nextAttackDelay();
        const dmg = e.atk;
        this.pHp = Math.max(0, this.pHp - dmg);
        this.stats.hitsTaken += 1;
        this.events.push({ type: 'strike', dmg, hp: this.pHp });
        if (this.pHp <= 0) {
          this.status = 'lost';
          this.events.push({ type: 'lose' });
        }
      }
    }
  }

  _damage(amount, kind) {
    const e = this.enemy;
    if (!e || e.hp <= 0) return;
    e.hp = Math.max(0, e.hp - amount);
    this.score += amount;
    this.events.push({ type: 'damage', amount, kind, hp: e.hp });
    if (e.hp > 0) return;

    e.state = 'dead';
    this.events.push({ type: 'defeat', wave: this.wave, name: e.name });
    if (this.wave < WAVES.length - 1) {
      this.wave += 1;
      this.pHp = Math.min(HEALTH_CAP, this.pHp + 20);
      this.enemyDelay = 1.5;
      this.events.push({ type: 'heal', hp: this.pHp });
    } else {
      this.status = 'won';
      const hpBonus = this.pHp * 2;
      const timeBonus = Math.max(0, Math.round((90 - this.time) * 3));
      this.score += hpBonus + timeBonus;
      this.events.push({ type: 'win', hpBonus, timeBonus, score: this.score });
    }
  }

  slash() {
    if (this.status !== 'running' || this.slashCd > 0 || this.enemyDelay > 0) return false;
    this.slashCd = SLASH_COOLDOWN;
    this.focus = Math.min(FOCUS_MAX, this.focus + 18);
    this.events.push({ type: 'slash', amount: SLASH_DAMAGE });
    this._damage(SLASH_DAMAGE, 'slash');
    return true;
  }

  parry() {
    if (this.status !== 'running' || this.parryCd > 0 || this.enemyDelay > 0) return false;
    this.parryCd = PARRY_COOLDOWN;
    const e = this.enemy;
    if (e && e.state === 'telegraph') {
      e.state = 'idle';
      e.timer = this._nextAttackDelay();
      this.focus = Math.min(FOCUS_MAX, this.focus + 42);
      this.stats.parries += 1;
      this.events.push({ type: 'parry', amount: PARRY_DAMAGE });
      this._damage(PARRY_DAMAGE, 'parry');
      return true;
    }
    this.events.push({ type: 'parryMiss' });
    return false;
  }

  iaijutsu() {
    if (this.status !== 'running' || this.focus < FOCUS_MAX || this.enemyDelay > 0) return false;
    this.focus = 0;
    this.stats.iaijutsu += 1;
    this.slashCd = Math.max(this.slashCd, 0.4);
    this.events.push({ type: 'iaijutsu', amount: IAIJUTSU_DAMAGE });
    this._damage(IAIJUTSU_DAMAGE, 'iaijutsu');
    return true;
  }

  drainEvents() {
    const out = this.events;
    this.events = [];
    return out;
  }
}
