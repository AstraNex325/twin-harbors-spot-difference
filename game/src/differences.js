// differences.js — turning one harbor into its near-twin. Picks fair,
// well-spread elements to mutate, applies one change to each on the right
// panel only, and answers "did that tap land on a difference?".

import { PALETTE, cloneElements } from './scene.js';

/** The three sets: more differences, subtler ones, a little more time. */
export const SETS = [
  { name: 'Set 1 · First Light', count: 7, seconds: 150, hints: 3, subtlety: 0 },
  { name: 'Set 2 · Lantern Hour', count: 10, seconds: 170, hints: 3, subtlety: 1 },
  { name: 'Set 3 · Deep Dusk', count: 12, seconds: 190, hints: 2, subtlety: 2 },
];

/** Which palette a recolor draws from, per element kind. */
const RECOLOR_POOL = {
  lantern: PALETTE.lantern, stall: PALETTE.awning, boat: PALETTE.sail,
  flag: PALETTE.flag, bunting: PALETTE.flag, crate: PALETTE.crate,
  goods: PALETTE.goods, star: PALETTE.star, cloud: PALETTE.cloud,
  window: PALETTE.window, buoy: PALETTE.buoy, sign: PALETTE.flag,
  moon: ['#f6e7c1', '#ffd6a5', '#caf0f8', '#ffc8dd'],
  sun: ['#ffb703', '#fb8500', '#ff6b6b', '#ffd60a'],
  lamp: ['#ffe66d', '#90e0ef', '#ff8fab', '#b9fbc0'],
  lighthouse: ['#e63946', '#118ab2', '#2a9d8f', '#9b5de5'],
  barrel: ['#9c6644', '#7f5539', '#5e503f', '#355070'],
  gull: ['#f1faee', '#ffd6a5', '#caf0f8'],
};

/** Human-readable names so the win screen can list what was hiding. */
const KIND_LABEL = {
  moon: 'the moon', sun: 'the setting sun', star: 'a star', cloud: 'a cloud',
  bird: 'a bird', pine: 'a pine tree', window: 'a cottage window',
  lighthouse: 'the lighthouse stripes', lamp: 'the lighthouse lamp',
  flag: 'the lighthouse flag', boat: 'a boat', buoy: 'a buoy', fish: 'the jumping fish',
  stall: 'a market awning', goods: 'the market goods', sign: 'a stall sign',
  lantern: 'a lantern', bunting: 'a bunting flag', crate: 'a crate',
  barrel: 'a barrel', post: 'a dock post', cat: 'the dock cat', gull: 'the gull',
};

const CHANGE_VERB = {
  missing: 'vanished', added: 'appeared', recolor: 'changed color',
  move: 'shifted', resize: 'changed size', flip: 'flipped',
};

/** Pick a replacement color that is visibly different from the current one. */
function differentColor(rng, pool, current) {
  const options = pool.filter((c) => c !== current);
  return options.length ? rng.pick(options) : current;
}

/**
 * Apply one mutation to `target` (the right-panel clone of an element).
 * Returns the spot a player must tap, in scene coordinates.
 */
function applyMutation(rng, target, kind, subtlety) {
  const spot = { x: target.x, y: target.y };
  switch (kind) {
    case 'missing':
      target.hidden = true;
      break;
    case 'recolor': {
      const pool = RECOLOR_POOL[target.kind] || PALETTE.flag;
      // Boats and goods carry their changeable color in color2.
      if (target.kind === 'boat' || target.kind === 'goods') {
        target.color2 = differentColor(rng, pool, target.color2);
      } else {
        target.color = differentColor(rng, pool, target.color);
      }
      break;
    }
    case 'move': {
      const dist = [30, 22, 15][subtlety];
      const ang = rng.range(0, Math.PI * 2);
      target.x += Math.cos(ang) * dist;
      target.y += Math.sin(ang) * dist * 0.6;
      spot.x = (spot.x + target.x) / 2;
      spot.y = (spot.y + target.y) / 2;
      break;
    }
    case 'resize': {
      const grow = rng.chance(0.5);
      const f = [1.45, 1.32, 1.22][subtlety];
      target.s *= grow ? f : 1 / f;
      break;
    }
    case 'flip':
      target.flip = !target.flip;
      if (target.kind === 'sign') target.variant = target.variant ? 0 : 1;
      break;
    default:
      break;
  }
  return spot;
}

/** Extra elements that can appear on the right panel only ("added"). */
function addedElement(rng, setIndex) {
  const templates = [
    () => ({ kind: 'bird', x: rng.range(60, 560), y: rng.range(60, 210), s: rng.range(0.85, 1.2), color: '#2b2d42', z: 4 }),
    () => ({ kind: 'lantern', x: rng.range(60, 560), y: rng.range(415, 445), s: 1, color: rng.pick(PALETTE.lantern), z: 24 }),
    () => ({ kind: 'buoy', x: rng.range(60, 560), y: rng.range(400, 455), s: 1, color: rng.pick(PALETTE.buoy), z: 13 }),
    () => ({ kind: 'star', x: rng.range(30, 590), y: rng.range(18, 150), s: 1.5, color: '#ffe8a3', z: 1 }),
    () => ({ kind: 'fish', x: rng.range(120, 500), y: rng.range(430, 462), s: 1, color: '#90e0ef', z: 13 }),
  ];
  const pool = setIndex === 0 ? templates.slice(0, 3) : templates;
  const e = rng.pick(pool)();
  return { id: `added-${Math.floor(rng.next() * 1e9)}`, color2: null, flip: false, variant: 0, diff: null, ...e };
}

/**
 * Build the right panel for a set: clone the elements, choose `count`
 * well-spread differences (mixing change kinds), mutate, and return
 * { rightElements, differences } where each difference knows its tap
 * spot, radius, label, and found flag.
 */
export function makeDifferences(scene, setIndex, rng) {
  const set = SETS[setIndex];
  const right = cloneElements(scene.elements);
  const byId = new Map(right.map((e) => [e.id, e]));

  const candidates = scene.elements.filter(
    (e) => e.diff && e.diff.fromSet <= setIndex,
  );
  rng.shuffle(candidates);
  // Bigger, clearer elements first in early sets; small ones join later.
  candidates.sort((a, b) => (setIndex === 0 ? b.diff.r - a.diff.r : 0));

  const differences = [];
  const usedKinds = new Map();
  const minGap = setIndex === 2 ? 54 : 66;
  const farEnough = (x, y) =>
    differences.every((d) => Math.hypot(d.x - x, d.y - y) >= minGap);

  const record = (element, kind, spot, r) => {
    differences.push({
      id: `diff-${differences.length}`,
      elementId: element.id,
      kind,
      x: spot.x, y: spot.y, r,
      found: false,
      label: `${KIND_LABEL[element.kind] || 'something'} ${CHANGE_VERB[kind] || 'changed'}`,
    });
    usedKinds.set(kind, (usedKinds.get(kind) || 0) + 1);
  };

  // One "added" surprise per set keeps players scanning for new arrivals.
  for (let tries = 0; tries < 24 && differences.length < 1; tries++) {
    const extra = addedElement(rng, setIndex);
    if (!farEnough(extra.x, extra.y)) continue;
    right.push(extra);
    record(extra, 'added', { x: extra.x, y: extra.y }, 30);
  }

  for (const cand of candidates) {
    if (differences.length >= set.count) break;
    if (!farEnough(cand.x, cand.y)) continue;
    // Prefer a change kind we have not used much yet, for variety.
    const kinds = [...cand.diff.kinds].sort(
      (a, b) => (usedKinds.get(a) || 0) - (usedKinds.get(b) || 0),
    );
    const kind = kinds[0];
    const target = byId.get(cand.id);
    const spot = applyMutation(rng, target, kind, set.subtlety);
    record(cand, kind, spot, Math.max(24, cand.diff.r));
  }

  // Fallback: relax spacing rather than ship a short set.
  for (const cand of candidates) {
    if (differences.length >= set.count) break;
    if (differences.some((d) => d.elementId === cand.id)) continue;
    const kind = rng.pick(cand.diff.kinds);
    const spot = applyMutation(rng, byId.get(cand.id), kind, set.subtlety);
    record(cand, kind, spot, Math.max(24, cand.diff.r));
  }

  return { rightElements: right, differences };
}

/**
 * Hit-test a tap (scene coordinates) against unfound differences.
 * Returns the nearest difference inside its radius, or null for a miss.
 */
export function differenceAt(differences, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const d of differences) {
    if (d.found) continue;
    const dist = Math.hypot(d.x - x, d.y - y);
    if (dist <= d.r && dist < bestDist) {
      best = d;
      bestDist = dist;
    }
  }
  return best;
}

/** How many differences are still hiding. */
export function remainingCount(differences) {
  return differences.filter((d) => !d.found).length;
}
