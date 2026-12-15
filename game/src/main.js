// main.js — boot and game flow for Twin Harbors: set progression, the
// clock, scoring, hints, win/lose transitions, and the render loop.
// Painting lives in paint.js, scene data in scene.js, mutations in
// differences.js, DOM in hud.js, input in input.js, sound in audio.js.

import { buildScene } from './scene.js';
import { SETS, makeDifferences, differenceAt, remainingCount } from './differences.js';
import { panelLayout, paintPanel } from './paint.js';
import { attachInput } from './input.js';
import { grabHud, updateHud, showToast, showOverlay, hideOverlay } from './hud.js';
import { makeRng } from './rng.js';
import {
  unlockAudio, playFindChime, playMissThud, playHintSparkle,
  playTick, playWinJingle, playGameOver,
} from './audio.js';

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
const hud = grabHud();

// Screenshot modes (?shot=cover|hunt|win|title&seed=N) pin a deterministic
// scene and freeze the clock so marketing shots are reproducible.
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const shotSeed = params.get('seed') || '7';

const state = {
  phase: 'title',            // title | playing | setwin | gameover | final
  setIndex: 0,
  setName: SETS[0].name,
  scene: null,
  rightElements: [],
  differences: [],
  timeLeft: SETS[0].seconds,
  timeTotal: SETS[0].seconds,
  hintsLeft: SETS[0].hints,
  score: 0,
  hits: 0,
  misses: 0,
  combo: 0,
  hint: null,                // {x, y, startedAt, fixedPhase?}
  hover: null,               // {panel, x, y}
  missMarks: [null, null],   // per panel {x, y, at}
  shake: [0, 0],             // per panel shake energy 0..1
  lastWholeSecond: Infinity,
  frozen: Boolean(shot),
  seedBase: shot ? shotSeed : String(Date.now() % 100000),
};

let crosshair = { panel: 0, x: 310, y: 280, visible: false };

/** Accuracy as a whole percent across the current run. */
function accuracy() {
  const tries = state.hits + state.misses;
  return tries === 0 ? 100 : Math.round((state.hits / tries) * 100);
}

/** Build a fresh set: new scene, new mutated twin, reset clock and hints. */
function loadSet(setIndex) {
  const set = SETS[setIndex];
  state.setIndex = setIndex;
  state.setName = set.name;
  state.scene = buildScene(`${state.seedBase}-${setIndex}`, setIndex);
  const rng = makeRng(`diffs-${state.seedBase}-${setIndex}`);
  const made = makeDifferences(state.scene, setIndex, rng);
  state.rightElements = made.rightElements;
  state.differences = made.differences;
  state.timeLeft = set.seconds;
  state.timeTotal = set.seconds;
  state.hintsLeft = set.hints;
  state.hint = null;
  state.missMarks = [null, null];
  state.shake = [0, 0];
  state.combo = 0;
  state.lastWholeSecond = Infinity;
}

function startRun() {
  unlockAudio();
  state.score = 0;
  state.hits = 0;
  state.misses = 0;
  if (!shot) state.seedBase = String(Date.now() % 100000);
  loadSet(0);
  state.phase = 'playing';
  hideOverlay(hud);
}

function toTitle() {
  loadSet(0);
  state.phase = 'title';
  showOverlay(hud, 'title', {}, overlayHandlers);
}

/** A set is cleared: bank the time bonus, then advance or finish. */
function winSet() {
  const bonus = Math.ceil(state.timeLeft) * 5;
  state.score += bonus;
  playWinJingle();
  if (state.setIndex >= SETS.length - 1) {
    state.phase = 'final';
    showOverlay(hud, 'final', {
      score: state.score, accuracy: accuracy(),
      found: SETS.reduce((sum, s) => sum + s.count, 0),
    }, overlayHandlers);
  } else {
    state.phase = 'setwin';
    showOverlay(hud, 'setwin', {
      setName: state.setName,
      nextName: SETS[state.setIndex + 1].name,
      timeLeft: state.timeLeft,
      accuracy: accuracy(),
      bonus,
      score: state.score,
      labels: state.differences.map((d) => d.label),
    }, overlayHandlers);
  }
}

function loseSet() {
  state.phase = 'gameover';
  playGameOver();
  showOverlay(hud, 'gameover', {
    setName: state.setName,
    remaining: remainingCount(state.differences),
    found: state.differences.length - remainingCount(state.differences),
    total: state.differences.length,
    accuracy: accuracy(),
    score: state.score,
  }, overlayHandlers);
}

/** Mark a spot on a panel: ring + chime on a hit, penalty + shake on a miss. */
function markSpot(panel, x, y) {
  if (state.phase !== 'playing') return;
  unlockAudio();
  const hit = differenceAt(state.differences, x, y);
  if (hit) {
    hit.found = true;
    state.hits += 1;
    state.combo += 1;
    const gained = 100 + (state.combo - 1) * 20;
    state.score += gained;
    if (state.hint && Math.hypot(state.hint.x - hit.x, state.hint.y - hit.y) < 60) {
      state.hint = null;
    }
    playFindChime(state.combo);
    showToast(hud, `+${gained} · ${remainingCount(state.differences)} to go`, 'good');
    if (remainingCount(state.differences) === 0) winSet();
  } else {
    state.misses += 1;
    state.combo = 0;
    state.score = Math.max(0, state.score - 25);
    state.timeLeft = Math.max(0, state.timeLeft - 5);
    state.missMarks[panel] = { x, y, at: performance.now() / 1000 };
    state.shake[panel] = 1;
    playMissThud();
    showToast(hud, 'Not there · −5s', 'bad');
    if (state.timeLeft <= 0) loseSet();
  }
  updateHud(hud, state);
}

/** Spend a hint: pulse a soft circle near one still-hiding difference. */
function useHint() {
  if (state.phase !== 'playing' || state.hintsLeft <= 0) return;
  unlockAudio();
  const hiding = state.differences.filter((d) => !d.found);
  if (!hiding.length) return;
  const target = hiding[Math.floor(Math.random() * hiding.length)];
  state.hintsLeft -= 1;
  state.timeLeft = Math.max(0, state.timeLeft - 3);
  state.hint = { x: target.x, y: target.y, startedAt: performance.now() / 1000 };
  playHintSparkle();
  showToast(hud, 'Hint · −3s', '');
  if (state.timeLeft <= 0) loseSet();
  updateHud(hud, state);
}

const overlayHandlers = {
  onStart: startRun,
  onNext: () => {
    unlockAudio();
    loadSet(state.setIndex + 1);
    state.phase = 'playing';
    hideOverlay(hud);
  },
  onRetry: () => {
    unlockAudio();
    loadSet(state.setIndex);
    state.phase = 'playing';
    hideOverlay(hud);
  },
  onTitle: toTitle,
};

hud.hintBtn.addEventListener('click', useHint);
hud.restartBtn.addEventListener('click', () => {
  unlockAudio();
  if (state.phase === 'title') startRun();
  else toTitle();
});
document.addEventListener('visibilitychange', () => {
  // The rAF clock below already stalls while hidden; nothing else needed.
});

/** Size the canvas backing store to its CSS box (capped DPR for speed). */
function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  return { w: rect.width, h: rect.height, dpr };
}
let view = fitCanvas();
window.addEventListener('resize', () => { view = fitCanvas(); });

crosshair = attachInput(canvas, {
  onMark: markSpot,
  onHover: (panel, x, y) => {
    state.hover = panel < 0 ? null : { panel, x, y };
  },
  onCrosshair: () => {},
  isPlaying: () => state.phase === 'playing',
});

/**
 * Choose which differences a screenshot shows as already found: spread
 * across the picture, avoiding the very bottom row so rings never clip.
 */
function pickShownFound(count) {
  const sorted = [...state.differences].sort((a, b) => {
    const bottomA = a.y > 535 ? 1 : 0;
    const bottomB = b.y > 535 ? 1 : 0;
    return bottomA - bottomB || a.x - b.x;
  });
  const preferred = sorted.filter((d) => d.y <= 535);
  const pool = preferred.length >= count ? preferred : sorted;
  const picks = [];
  for (let i = 0; i < count; i++) {
    picks.push(pool[Math.floor((i * pool.length) / count)]);
  }
  return [...new Set(picks)];
}

/** Pre-stage deterministic states for the four marketing screenshots. */
function stageShotMode() {
  if (shot === 'title') {
    loadSet(0);
    state.phase = 'title';
    showOverlay(hud, 'title', {}, overlayHandlers);
    return;
  }
  if (shot === 'cover') {
    loadSet(0);
    state.phase = 'playing';
    pickShownFound(4).forEach((d) => { d.found = true; });
    state.hits = 4;
    state.score = 460;
    state.timeLeft = state.timeTotal * 0.62;
  } else if (shot === 'hunt') {
    loadSet(2);
    state.phase = 'playing';
    pickShownFound(3).forEach((d) => { d.found = true; });
    state.hits = 3;
    state.misses = 1;
    state.score = 1180;
    state.hintsLeft = 1;
    state.timeLeft = state.timeTotal * 0.44;
    const target = state.differences.find((d) => !d.found);
    state.hint = { x: target.x, y: target.y, startedAt: 0, fixedPhase: 0.35 };
    crosshair.panel = 1;
    crosshair.x = Math.max(30, target.x - 74);
    crosshair.y = Math.min(530, target.y + 58);
    crosshair.visible = true;
  } else if (shot === 'win') {
    loadSet(0);
    state.differences.forEach((d) => { d.found = true; });
    state.hits = state.differences.length;
    state.misses = 1;
    state.score = 1240;
    state.timeLeft = 74;
    state.phase = 'setwin';
    showOverlay(hud, 'setwin', {
      setName: state.setName,
      nextName: SETS[1].name,
      timeLeft: state.timeLeft,
      accuracy: accuracy(),
      bonus: 370,
      score: state.score,
      labels: state.differences.map((d) => d.label),
    }, overlayHandlers);
  }
  updateHud(hud, state);
}

if (shot) stageShotMode();
else toTitle();
updateHud(hud, state);

/** One frame: advance the clock, decay shakes, paint both harbors. */
let lastStamp = performance.now();
function frame(stamp) {
  const dt = Math.min(0.1, (stamp - lastStamp) / 1000);
  lastStamp = stamp;
  const t = state.frozen ? 2.4 : stamp / 1000;

  if (state.phase === 'playing' && !state.frozen) {
    state.timeLeft -= dt;
    const whole = Math.ceil(state.timeLeft);
    if (whole <= 10 && whole >= 1 && whole !== state.lastWholeSecond) playTick();
    state.lastWholeSecond = whole;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      loseSet();
    }
    updateHud(hud, state);
  }
  // Hint pulse expires after a few seconds of play.
  if (state.hint && !state.frozen && stamp / 1000 - state.hint.startedAt > 4) {
    state.hint = null;
  }
  state.shake = state.shake.map((s) => Math.max(0, s - dt * 3.2));

  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.clearRect(0, 0, view.w, view.h);
  const panels = panelLayout(view.w, view.h);
  const labels = ['LEFT HARBOR', 'RIGHT HARBOR'];
  for (let i = 0; i < 2; i++) {
    const shakeAmp = state.shake[i] * 5;
    paintPanel(ctx, panels[i], state.scene,
      i === 0 ? state.scene.elements : state.rightElements, {
        t,
        label: labels[i],
        differences: state.differences,
        showMarkers: state.phase !== 'title',
        focused: state.phase === 'playing' && crosshair.visible && crosshair.panel === i,
        crosshair: crosshair.visible && crosshair.panel === i && state.phase === 'playing'
          ? { x: crosshair.x, y: crosshair.y } : null,
        hint: state.hint,
        hover: state.hover && state.hover.panel === i && state.phase === 'playing'
          ? state.hover : null,
        missMark: state.missMarks[i],
        shakeX: shakeAmp ? (Math.random() - 0.5) * 2 * shakeAmp : 0,
        shakeY: shakeAmp ? (Math.random() - 0.5) * 2 * shakeAmp : 0,
      });
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
