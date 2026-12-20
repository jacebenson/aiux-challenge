let ctx = null;
let muted = false;

function getCtx() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) ctx = new AudioCtx();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

export function setMuted(val) {
  muted = Boolean(val);
}

export function isMuted() {
  return muted;
}

export function playSfx(type = 'blip') {
  if (muted) return;
  const c = getCtx();
  if (!c) return;
  const now = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.connect(gain);
  gain.connect(c.destination);

  const presets = {
    blip: { wave: 'square', f1: 440, f2: 660, dur: 0.08, vol: 0.08 },
    score: { wave: 'triangle', f1: 523, f2: 1046, dur: 0.14, vol: 0.1 },
    shoot: { wave: 'sawtooth', f1: 880, f2: 220, dur: 0.09, vol: 0.07 },
    hit: { wave: 'square', f1: 220, f2: 90, dur: 0.12, vol: 0.1 },
    gameover: { wave: 'sawtooth', f1: 300, f2: 80, dur: 0.35, vol: 0.12 },
    win: { wave: 'triangle', f1: 523, f2: 1318, dur: 0.28, vol: 0.12 },
  };
  const p = presets[type] || presets.blip;
  osc.type = p.wave;
  osc.frequency.setValueAtTime(p.f1, now);
  osc.frequency.exponentialRampToValueAtTime(p.f2, now + p.dur);
  gain.gain.setValueAtTime(p.vol, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + p.dur);
  osc.start(now);
  osc.stop(now + p.dur);
}
