// Sound for Emberfall Tactics.
// One job: tiny synthesized effects through WebAudio — no sound files, no
// network. The context is created on the first player gesture, so the
// browser's autoplay rules never block it.

let ctx = null;
let muted = false;

function ensureContext() {
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, gain, when = 0) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  const t0 = ac.currentTime + when;
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp);
  amp.connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export const sfx = {
  unlock() {
    ensureContext();
  },
  select() {
    tone(660, 0.07, 'sine', 0.12);
  },
  move() {
    tone(330, 0.09, 'triangle', 0.14);
    tone(440, 0.08, 'triangle', 0.1, 0.06);
  },
  hit() {
    tone(180, 0.16, 'sawtooth', 0.16);
    tone(90, 0.2, 'square', 0.1, 0.02);
  },
  miss() {
    tone(220, 0.12, 'sine', 0.1);
    tone(160, 0.18, 'sine', 0.08, 0.09);
  },
  kill() {
    tone(520, 0.1, 'triangle', 0.14);
    tone(780, 0.14, 'triangle', 0.14, 0.09);
  },
  victory() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.14, i * 0.11));
  },
  defeat() {
    [392, 330, 262, 196].forEach((f, i) => tone(f, 0.25, 'sine', 0.12, i * 0.13));
  },
  turn() {
    tone(440, 0.06, 'sine', 0.08);
  },
};

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}
