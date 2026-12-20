// Pure game simulation for INSTANCE//DOWN. No DOM or audio dependencies so the
// same rules run in the browser widget and in node:test.

export const WORLD_W = 480;
export const WORLD_H = 320;
export const MAX_ENEMIES = 140;
export const MAX_PARTICLES = 320;
export const MAX_FLOATERS = 40;

const ENEMY_TYPES = {
  p1: { hp: 20, speed: 34, radius: 10, damage: 8, xp: 2, score: 25, color: '#f43f5e' },
  breach: { hp: 14, speed: 68, radius: 8, damage: 6, xp: 2, score: 35, color: '#fb923c' },
  major: { hp: 95, speed: 22, radius: 17, damage: 18, xp: 8, score: 120, color: '#dc2626' },
};

export function xpForLevel(level) {
  return Math.round(10 * Math.pow(Math.max(1, level), 1.15));
}

export function weaponStats(level) {
  const lv = Math.max(1, level);
  const shots = Math.min(5, 1 + Math.floor((lv - 1) / 3));
  return {
    interval: Math.max(0.16, 0.46 - (lv - 1) * 0.03),
    damage: 20 + (lv - 1) * 6,
    shots,
    spread: shots > 1 ? 0.13 : 0,
    speed: 300,
    radius: 3.2,
    life: 1.4,
  };
}

export function spawnInterval(time, level) {
  return Math.max(0.22, 1.15 - time * 0.011 - (Math.max(1, level) - 1) * 0.035);
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export class InstanceDownEngine {
  constructor({ rng = Math.random, width = WORLD_W, height = WORLD_H } = {}) {
    this.rng = rng;
    this.width = width;
    this.height = height;
    this.reset();
  }

  reset() {
    this.status = 'idle';
    this.time = 0;
    this.score = 0;
    this.kills = 0;
    this.level = 1;
    this.xp = 0;
    this.xpToNext = xpForLevel(1);
    this.maxHp = 100;
    this.hp = this.maxHp;
    this.player = {
      x: this.width / 2,
      y: this.height / 2,
      radius: 11,
      speed: 150,
      invuln: 0,
    };
    this.enemies = [];
    this.shots = [];
    this.gems = [];
    this.particles = [];
    this.floaters = [];
    this.events = [];
    this.spawnTimer = 0.35;
    this.fireTimer = 0.15;
    this.nextId = 1;
    this.elapsed = 0;
  }

  start() {
    this.reset();
    this.status = 'running';
    this._emit('start');
  }

  pause() {
    if (this.status === 'running') {
      this.status = 'paused';
      this._emit('pause');
    }
  }

  resume() {
    if (this.status === 'paused') {
      this.status = 'running';
      this._emit('resume');
    }
  }

  togglePause() {
    if (this.status === 'running') this.pause();
    else if (this.status === 'paused') this.resume();
  }

  drainEvents() {
    const events = this.events;
    this.events = [];
    return events;
  }

  _emit(type, data = {}) {
    if (this.events.length > 200) this.events.splice(0, this.events.length - 200);
    this.events.push({ type, ...data });
  }

  snapshot() {
    return {
      status: this.status,
      time: this.time,
      hp: this.hp,
      maxHp: this.maxHp,
      level: this.level,
      xp: this.xp,
      xpToNext: this.xpToNext,
      score: this.score,
      kills: this.kills,
      enemyCount: this.enemies.length,
      playerX: this.player.x,
      playerY: this.player.y,
    };
  }

  spawnEnemy(type = 'p1', x, y, opts = {}) {
    const base = ENEMY_TYPES[type] || ENEMY_TYPES.p1;
    const timeScale = 1 + this.time * 0.008 + (this.level - 1) * 0.05;
    const speedScale = 1 + Math.min(0.65, this.time * 0.0025 + (this.level - 1) * 0.012);
    const hp = Math.max(1, Math.round(opts.hp ?? base.hp * timeScale));
    const enemy = {
      id: this.nextId++,
      type: ENEMY_TYPES[type] ? type : 'p1',
      x,
      y,
      hp,
      maxHp: hp,
      radius: opts.radius ?? base.radius,
      speed: (opts.speed ?? base.speed) * speedScale,
      damage: opts.damage ?? base.damage,
      xp: opts.xp ?? base.xp,
      score: opts.score ?? base.score,
      hitFlash: 0,
      wobble: this.rng() * Math.PI * 2,
    };
    this.enemies.push(enemy);
    return enemy;
  }

  _spawnWave() {
    if (this.enemies.length >= MAX_ENEMIES) return;
    const waveCount = Math.min(5, 1 + Math.floor(this.time / 22) + Math.floor((this.level - 1) / 3));
    for (let i = 0; i < waveCount && this.enemies.length < MAX_ENEMIES; i++) {
      const r = this.rng();
      let type = 'p1';
      if (this.time >= 45 && r < 0.1 + Math.min(0.08, (this.level - 5) * 0.01)) type = 'major';
      else if (this.time >= 18 && r < 0.42) type = 'breach';

      const side = Math.floor(this.rng() * 4);
      const margin = 26;
      let x;
      let y;
      if (side === 0) {
        x = -margin;
        y = this.rng() * this.height;
      } else if (side === 1) {
        x = this.width + margin;
        y = this.rng() * this.height;
      } else if (side === 2) {
        x = this.rng() * this.width;
        y = -margin;
      } else {
        x = this.rng() * this.width;
        y = this.height + margin;
      }
      this.spawnEnemy(type, x, y);
    }
  }

  _fire() {
    if (!this.enemies.length) return;
    let target = null;
    let best = Infinity;
    for (const e of this.enemies) {
      const d = (e.x - this.player.x) ** 2 + (e.y - this.player.y) ** 2;
      if (d < best) {
        best = d;
        target = e;
      }
    }
    if (!target) return;
    const stats = weaponStats(this.level);
    const baseAngle = Math.atan2(target.y - this.player.y, target.x - this.player.x);
    for (let i = 0; i < stats.shots; i++) {
      const offset = stats.shots === 1 ? 0 : (i - (stats.shots - 1) / 2) * stats.spread;
      const angle = baseAngle + offset;
      this.shots.push({
        x: this.player.x,
        y: this.player.y,
        vx: Math.cos(angle) * stats.speed,
        vy: Math.sin(angle) * stats.speed,
        radius: stats.radius,
        damage: stats.damage,
        life: stats.life,
      });
    }
    this._emit('shoot', { shots: stats.shots });
  }

  addParticles(x, y, color, count = 6, speed = 70) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
      const angle = this.rng() * Math.PI * 2;
      const v = speed * (0.35 + this.rng() * 0.85);
      const life = 0.25 + this.rng() * 0.35;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v,
        life,
        maxLife: life,
        color,
        size: 1.5 + this.rng() * 2.5,
      });
    }
  }

  addFloater(x, y, text, color = '#fef08a') {
    if (this.floaters.length >= MAX_FLOATERS) this.floaters.shift();
    this.floaters.push({ x, y, text, color, life: 0.85, maxLife: 0.85 });
  }

  _dropGems(x, y, enemy) {
    if (enemy.type === 'major') {
      const count = 4;
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + this.rng() * 0.5;
        this.gems.push({
          x: x + Math.cos(a) * 12,
          y: y + Math.sin(a) * 12,
          value: Math.max(1, Math.ceil(enemy.xp / count)),
          age: 0,
        });
      }
    } else {
      this.gems.push({ x, y, value: Math.max(1, enemy.xp), age: 0 });
    }
  }

  _killEnemy(enemy) {
    this.score += enemy.score;
    this.kills += 1;
    this._dropGems(enemy.x, enemy.y, enemy);
    this.addParticles(enemy.x, enemy.y, ENEMY_TYPES[enemy.type]?.color || '#f43f5e', 10, 95);
    this.addFloater(enemy.x, enemy.y - 8, `+${enemy.score}`, '#fde047');
    this._emit('kill', { score: enemy.score, x: enemy.x, y: enemy.y, enemyType: enemy.type });
  }

  _gainXp(amount, x, y) {
    this.xp += amount;
    let leveled = false;
    while (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level += 1;
      this.xpToNext = xpForLevel(this.level);
      this.hp = Math.min(this.maxHp, this.hp + 12);
      this.score += 50 * this.level;
      leveled = true;
      this.addParticles(this.player.x, this.player.y, '#22d3ee', 16, 120);
      this.addFloater(this.player.x, this.player.y - 20, 'LEVEL UP!', '#67e8f9');
    }
    if (leveled) this._emit('levelup', { level: this.level });
    this.addFloater(x, y, `+${amount} XP`, '#5eead4');
  }

  update(dt, input = {}) {
    if (this.status !== 'running') return;
    if (!Number.isFinite(dt)) return;
    dt = Math.max(0, Math.min(0.05, dt));
    this.elapsed += dt;
    this.time += dt;

    const p = this.player;
    const down = (...names) => names.some((n) => input[n]);
    let dx = 0;
    let dy = 0;
    if (down('arrowleft', 'a', 'left')) dx -= 1;
    if (down('arrowright', 'd', 'right')) dx += 1;
    if (down('arrowup', 'w', 'up')) dy -= 1;
    if (down('arrowdown', 's', 'down')) dy += 1;
    if (dx || dy) {
      const len = Math.hypot(dx, dy) || 1;
      p.x += (dx / len) * p.speed * dt;
      p.y += (dy / len) * p.speed * dt;
    }
    p.x = Math.max(p.radius, Math.min(this.width - p.radius, p.x));
    p.y = Math.max(p.radius, Math.min(this.height - p.radius, p.y));
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);

    // Auto-fire at the closest ticket.
    this.fireTimer = Math.max(0, this.fireTimer - dt);
    if (this.fireTimer <= 0 && this.enemies.length) {
      this._fire();
      this.fireTimer = weaponStats(this.level).interval;
    }

    // Spawn waves.
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this._spawnWave();
      this.spawnTimer = spawnInterval(this.time, this.level);
    }

    // Move enemies and resolve contact damage.
    for (const e of this.enemies) {
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      const d = dist(e.x, e.y, p.x, p.y) || 1;
      e.x += ((p.x - e.x) / d) * e.speed * dt;
      e.y += ((p.y - e.y) / d) * e.speed * dt;
      if (d < e.radius + p.radius) {
        if (p.invuln <= 0) {
          this.hp = Math.max(0, this.hp - e.damage);
          p.invuln = 0.6;
          this.addParticles(p.x, p.y, '#f43f5e', 10, 90);
          this.addFloater(p.x, p.y - 16, `-${e.damage} HP`, '#fda4af');
          this._emit('hurt', { damage: e.damage, hp: this.hp });
          if (this.hp <= 0) {
            this.status = 'over';
            this.addParticles(p.x, p.y, '#38bdf8', 24, 140);
            this._emit('gameover', {
              score: this.score,
              level: this.level,
              time: this.time,
              kills: this.kills,
            });
            return;
          }
        }
        // Push the ticket out of the admin so it does not stick.
        const push = e.radius + p.radius + 1;
        e.x = p.x + ((e.x - p.x) / d) * push;
        e.y = p.y + ((e.y - p.y) / d) * push;
      }
    }

    // Move shots.
    for (const s of this.shots) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
    }

    // Shot collisions.
    const deadEnemies = new Set();
    for (const s of this.shots) {
      if (s.dead) continue;
      for (const e of this.enemies) {
        if (deadEnemies.has(e.id)) continue;
        if (dist(s.x, s.y, e.x, e.y) <= s.radius + e.radius) {
          e.hp -= s.damage;
          e.hitFlash = 0.12;
          s.dead = true;
          this.addParticles(s.x, s.y, '#fef08a', 4, 55);
          this._emit('hit', { enemyType: e.type, hp: e.hp });
          if (e.hp <= 0) {
            deadEnemies.add(e.id);
            this._killEnemy(e);
          }
          break;
        }
      }
    }
    if (deadEnemies.size) {
      this.enemies = this.enemies.filter((e) => !deadEnemies.has(e.id));
    }
    this.shots = this.shots.filter(
      (s) =>
        !s.dead &&
        s.life > 0 &&
        s.x > -12 &&
        s.x < this.width + 12 &&
        s.y > -12 &&
        s.y < this.height + 12
    );

    // XP gems drift toward the admin and level them up.
    const magnet = 48 + this.level * 4;
    const remainingGems = [];
    for (const g of this.gems) {
      g.age += dt;
      const d = dist(g.x, g.y, p.x, p.y) || 1;
      if (d < magnet) {
        const step = Math.min(d, (150 + (magnet - d) * 2.5) * dt);
        g.x += ((p.x - g.x) / d) * step;
        g.y += ((p.y - g.y) / d) * step;
      }
      if (dist(g.x, g.y, p.x, p.y) <= p.radius + 7) {
        this._emit('pickup', { value: g.value });
        this._gainXp(g.value, p.x, p.y - 12);
      } else {
        remainingGems.push(g);
      }
    }
    this.gems = remainingGems;

    // Effects.
    for (const pt of this.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 1 - 2.4 * dt;
      pt.vy *= 1 - 2.4 * dt;
      pt.life -= dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);
    for (const f of this.floaters) {
      f.y -= 26 * dt;
      f.life -= dt;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
  }
}
