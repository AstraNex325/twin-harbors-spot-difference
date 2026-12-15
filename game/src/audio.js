// audio.js — every sound is a WebAudio oscillator; no audio assets at all.
// The context is created lazily on the first user gesture so browsers do
// not block it, and every call is a safe no-op before that.

let ctx = null;
let master = null;

/** Create/resume the shared AudioContext. Call from any user gesture. */
export function unlockAudio() {
  if (typeof window === 'undefined') return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  if (!ctx) {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
}

/** One enveloped oscillator note. */
function tone(freq, { type = 'sine', at = 0, dur = 0.18, gain = 0.22, slideTo = null } = {}) {
  if (!ctx || !master) return;
  const t0 = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(env).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

/** Bright two-note chime when a difference is found; pitch climbs with combo. */
export function playFindChime(combo = 0) {
  const base = 660 * Math.pow(2, Math.min(combo, 8) / 12);
  tone(base, { type: 'triangle', dur: 0.16, gain: 0.26 });
  tone(base * 1.5, { type: 'triangle', at: 0.07, dur: 0.22, gain: 0.24 });
  tone(base * 2, { type: 'sine', at: 0.14, dur: 0.3, gain: 0.14 });
}

/** Dull low thud for a wrong tap. */
export function playMissThud() {
  tone(140, { type: 'sine', dur: 0.22, gain: 0.34, slideTo: 62 });
  tone(72, { type: 'triangle', dur: 0.26, gain: 0.2, slideTo: 48 });
}

/** Sparkly hint shimmer. */
export function playHintSparkle() {
  [1320, 1760, 2217].forEach((f, i) =>
    tone(f, { type: 'sine', at: i * 0.06, dur: 0.24, gain: 0.1 }));
}

/** Short clock tick for the final ten seconds. */
export function playTick() {
  tone(1180, { type: 'square', dur: 0.045, gain: 0.05 });
}

/** Little major arpeggio when a set is cleared. */
export function playWinJingle() {
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
    tone(f, { type: 'triangle', at: i * 0.11, dur: 0.34, gain: 0.22 }));
  tone(1318.5, { type: 'sine', at: 0.46, dur: 0.5, gain: 0.16 });
}

/** Descending two notes when the clock runs out. */
export function playGameOver() {
  tone(392, { type: 'triangle', dur: 0.3, gain: 0.2 });
  tone(311, { type: 'triangle', at: 0.22, dur: 0.45, gain: 0.2 });
}
