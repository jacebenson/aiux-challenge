// Pure game logic for Queue Defender. No DOM or browser globals.
export const W = 380;
export const H = 210;
export const SLA_Y = 174;
export const PLAYER_Y = 192;
export const SHOT_SPEED = 340;
export const SHOT_COOLDOWN = 0.2;
export const MAX_PLAYER_SHOTS = 3;
export const SHOT_DAMAGE = 10;
export const BOSS_EVERY = 3;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const ROWS = [
  { tier: 'P1', color: '#ef4444', hp: 20, pts: 30 },
  { tier: 'P2', color: '#f97316', hp: 10, pts: 20 },
  { tier: 'P3', color: '#eab308', hp: 10, pts: 10 },
];

export class QueueDefenderEngine {
  constructor() {
    this.reset();
  }

  reset() {
    this.status = 'ready'; // ready | running | over
    this.overReason = '';
    this.score = 0;
    this.wave = 1;
    this.shields = 3;
    this.time = 0;
    this.playerX = W / 2;
    this.playerDir = 1;
    this.shots = [];
    this.invaders = [];
    this.cooldown = 0;
    this.invuln = 0;
    this.intermission = 0;
    this.spawned = false;
    this.formationTotal = 0;
    this.events = [];
    this.shotCount = 0;
    this.spawnWave();
  }

  start() {
    this.reset();
    this.status = 'running';
    this.events.push({ type: 'start' });
  }

  spawnWave() {
    this.invaders = [];
    this.shots = [];
    this.spawned = true;
    if (this.wave % BOSS_EVERY === 0) {
      const hp = 60 + ((this.wave / BOSS_EVERY - 1) | 0) * 30;
      this.invaders.push({
        boss: true,
        x: W / 2,
        y: 58,
        w: 104,
        h: 44,
        hp,
        maxHp: hp,
        dir: 1,
        speed: 30 + this.wave * 3,
        shotTimer: 0.9,
        pts: 150,
        tier: 'P1',
        flash: 0,
      });
      for (const x of [45, 140, 240, 335]) {
        this.invaders.push({ x, y: 22, ...ROWS[2], maxHp: ROWS[2].hp, flash: 0, boss: false });
      }
    } else {
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 6; c++) {
          const row = ROWS[r];
          this.invaders.push({
            x: 45 + c * 52,
            y: 24 + r * 26,
            ...row,
            maxHp: row.hp,
            flash: 0,
            boss: false,
          });
        }
      }
    }
    this.formationTotal = this.invaders.filter((i) => !i.boss).length;
    this.intermission = 0;
  }

  shoot() {
    if (this.status !== 'running' || this.cooldown > 0) return false;
    const live = this.shots.filter((s) => !s.enemy).length;
    if (live >= MAX_PLAYER_SHOTS) return false;
    this.shots.push({ x: this.playerX, y: SLA_Y + 4, vy: -SHOT_SPEED, enemy: false });
    this.cooldown = SHOT_COOLDOWN;
    this.shotCount += 1;
    this.events.push({ type: 'shoot' });
    return true;
  }

  _gameOver(reason) {
    this.status = 'over';
    this.overReason = reason;
    this.events.push({ type: 'gameover', reason });
  }

  update(dt, input = {}) {
    if (this.status !== 'running') return;
    const step = clamp(Number(dt) || 0, 0, 0.05);
    if (step <= 0) return;

    this.time += step;
    if (this.cooldown > 0) this.cooldown = this.cooldown <= step + 1e-9 ? 0 : this.cooldown - step;
    if (this.invuln > 0) this.invuln = Math.max(0, this.invuln - step);

    const left = Boolean(input.left || input.arrowleft || input.a);
    const right = Boolean(input.right || input.arrowright || input.d);
    const dir = (right ? 1 : 0) - (left ? 1 : 0);
    if (dir !== 0) {
      this.playerX = clamp(this.playerX + dir * 165 * step, 24, W - 24);
      this.playerDir = dir;
    }
    if (input.fire) this.shoot();

    if (this.intermission > 0) {
      this.intermission -= step;
      if (this.intermission <= 0) {
        this.intermission = 0;
        this.spawnWave();
        this.events.push({ type: 'wave', wave: this.wave });
      }
    }

    // Move projectiles.
    for (const s of this.shots) {
      s.y += s.vy * step;
    }

    // Player shots vs invaders.
    for (const s of this.shots) {
      if (s.enemy || s.dead) continue;
      for (let i = 0; i < this.invaders.length; i++) {
        const inv = this.invaders[i];
        const hit = inv.boss
          ? Math.abs(s.x - inv.x) < inv.w / 2 && Math.abs(s.y - inv.y) < inv.h / 2
          : Math.abs(s.x - inv.x) < 17 && Math.abs(s.y - inv.y) < 13;
        if (!hit) continue;
        inv.hp -= SHOT_DAMAGE;
        inv.flash = 0.14;
        s.dead = true;
        if (inv.hp <= 0) {
          this.invaders.splice(i, 1);
          this.score += inv.pts;
          this.events.push({
            type: 'kill',
            x: inv.x,
            y: inv.y,
            tier: inv.tier,
            boss: Boolean(inv.boss),
            points: inv.pts,
          });
        } else {
          this.events.push({ type: 'hit', x: s.x, y: s.y, boss: Boolean(inv.boss) });
        }
        break;
      }
    }

    // Boss attacks.
    const boss = this.invaders.find((i) => i.boss);
    if (boss) {
      boss.shotTimer -= step;
      if (boss.shotTimer <= 0) {
        boss.shotTimer = Math.max(0.65, 1.15 - this.wave * 0.025);
        const spread = (this.shotCount % 2 ? 1 : -1) * 10;
        this.shots.push({
          x: clamp(boss.x + spread, 16, W - 16),
          y: boss.y + boss.h / 2,
          vy: 128 + this.wave * 4,
          enemy: true,
        });
        this.events.push({ type: 'bossShoot', x: boss.x });
      }
    }

    // Boss shots vs #Otto.
    for (const s of this.shots) {
      if (!s.enemy || s.dead) continue;
      if (this.invuln <= 0 && s.y >= 180 && Math.abs(s.x - this.playerX) < 18) {
        s.dead = true;
        this.invuln = 1.2;
        this.shields -= 1;
        this.events.push({ type: 'hurt', shields: this.shields });
        if (this.shields <= 0) {
          this._gameOver('offline');
          return;
        }
      }
    }
    this.shots = this.shots.filter((s) => !s.dead && s.y > -10 && s.y < H + 10);

    // Formation movement (regular tickets).
    const regular = this.invaders.filter((i) => !i.boss);
    if (regular.length && this.intermission <= 0) {
      const aliveRatio = regular.length / Math.max(1, this.formationTotal);
      const speed = (24 + this.wave * 4) * (1 + (1 - aliveRatio) * 1.15);
      const dx = this._formationDir || 1;
      let hitEdge = false;
      for (const i of regular) {
        if (i.x + dx * speed * step < 18 || i.x + dx * speed * step > W - 18) hitEdge = true;
      }
      this._formationDir = dx;
      if (hitEdge) {
        this._formationDir = -dx;
        for (const i of regular) i.y += 10;
      } else {
        for (const i of regular) i.x += dx * speed * step;
      }
    }

    // Boss horizontal drift.
    if (boss) {
      boss.x += boss.dir * boss.speed * step;
      if (boss.x < 62) {
        boss.x = 62;
        boss.dir = 1;
      } else if (boss.x > W - 62) {
        boss.x = W - 62;
        boss.dir = -1;
      }
    }

    for (const inv of this.invaders) {
      if (inv.flash > 0) inv.flash = Math.max(0, inv.flash - step);
    }

    // Ticket breach.
    if (regular.some((i) => i.y + 9 >= SLA_Y)) {
      this._gameOver('breach');
      return;
    }

    // Wave cleared.
    if (this.spawned && this.invaders.length === 0 && this.intermission <= 0) {
      this.spawned = false;
      const bonus = 50 * this.wave;
      this.score += bonus;
      this.shields = Math.min(3, this.shields + 1);
      this.events.push({ type: 'waveclear', wave: this.wave, bonus });
      this.wave += 1;
      this.intermission = 1.25;
      this.shots = [];
    }
  }

  drainEvents() {
    const out = this.events;
    this.events = [];
    return out;
  }
}
