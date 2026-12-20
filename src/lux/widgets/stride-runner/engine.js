// Pure game logic for Stride-Runner. No DOM or browser globals.
export const FLOORS = [170, 120, 70]; // bottom -> top (feet y)
export const LADDERS = [80, 280];
export const TIME_LIMIT = 60;
export const FALL_SPEED = 220;
export const MOVE_SPEED = 140;
export const CLIMB_SPEED = 95;
export const GEM_LAYOUT = [
  { x: 180, f: 0 },
  { x: 330, f: 0 },
  { x: 150, f: 1 },
  { x: 320, f: 1 },
  { x: 120, f: 2 },
  { x: 240, f: 2 },
];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class StrideRunnerEngine {
  constructor() {
    this.reset();
  }

  reset() {
    this.status = 'ready'; // ready | running | won | lost
    this.x = 30;
    this.y = 170;
    this.floor = 0;
    this.dir = 1;
    this.time = 0;
    this.remaining = TIME_LIMIT;
    this.gems = GEM_LAYOUT.map((g, id) => ({ ...g, id, got: false }));
    this.collected = 0;
    this.score = 0;
    this.timeBonus = 0;
    this.events = [];
    this.walk = 0;
    this.climbing = false;
    this.moving = false;
  }

  start() {
    this.reset();
    this.status = 'running';
    this.events.push({ type: 'start' });
  }

  update(dt, input = {}) {
    if (this.status !== 'running') return;
    const step = clamp(Number(dt) || 0, 0, 0.05);
    if (step <= 0) return;

    this.time += step;
    this.remaining = Math.max(0, TIME_LIMIT - this.time);

    const left = Boolean(input.left || input.arrowleft || input.a);
    const right = Boolean(input.right || input.arrowright || input.d);
    const up = Boolean(input.up || input.arrowup || input.w);
    const down = Boolean(input.down || input.arrowdown || input.s);

    const onLadder = LADDERS.some((lx) => Math.abs(this.x - lx) <= 14);
    const mx = (right ? 1 : 0) - (left ? 1 : 0);
    const my = (down ? 1 : 0) - (up ? 1 : 0);

    this.moving = false;
    if (mx !== 0) {
      this.x = clamp(this.x + mx * MOVE_SPEED * step, 18, 362);
      this.dir = mx;
      this.walk += step * 10;
      this.moving = true;
    }

    if (onLadder && my !== 0) {
      this.y = clamp(this.y + my * CLIMB_SPEED * step, FLOORS[FLOORS.length - 1], FLOORS[0]);
      this.climbing = true;
      this.moving = true;
      this.walk += step * 10;
    } else if (onLadder) {
      this.climbing = true;
    } else {
      this.climbing = false;
      // Stepped off a ladder mid-climb: fall to the next girder below.
      const onFloor = FLOORS.some((fy) => Math.abs(this.y - fy) < 0.5);
      if (!onFloor) {
        this.y = Math.min(FLOORS[0], this.y + FALL_SPEED * step);
        const below = FLOORS.filter((fy) => fy >= this.y - 0.01).sort((a, b) => a - b)[0];
        if (below !== undefined) this.y = below;
      }
    }

    const near = FLOORS.find((fy) => Math.abs(this.y - fy) < 1.5);
    if (near !== undefined) this.y = near;
    this.floor = FLOORS.findIndex((fy) => Math.abs(this.y - fy) < 6);

    if (this.floor >= 0) {
      for (const g of this.gems) {
        if (!g.got && g.f === this.floor && Math.abs(g.x - this.x) < 16) {
          g.got = true;
          this.collected += 1;
          this.score += 100;
          this.events.push({ type: 'gem', id: g.id, x: g.x, y: FLOORS[g.f], floor: g.f });
        }
      }
    }

    if (this.collected === this.gems.length) {
      this.timeBonus = Math.round(this.remaining * 10);
      this.score += this.timeBonus;
      this.status = 'won';
      this.events.push({ type: 'win', bonus: this.timeBonus });
    } else if (this.remaining <= 0) {
      this.status = 'lost';
      this.events.push({ type: 'lose' });
    }
  }

  drainEvents() {
    const out = this.events;
    this.events = [];
    return out;
  }
}
