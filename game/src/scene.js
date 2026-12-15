// scene.js — the picture as data. buildScene() returns the backdrop facts
// plus a flat list of elements (boats, lanterns, birds, stalls...). Both
// panels paint the same list; the right panel paints a mutated clone, so
// every difference is exactly one element changed, added, or removed.

import { makeRng } from './rng.js';

/** Logical size of one panel's picture; paint.js scales it to fit. */
export const SCENE_W = 620;
export const SCENE_H = 600;

/** Warm dusk palette shared by scene building and recolor mutations. */
export const PALETTE = {
  lantern: ['#ffb347', '#ff6b6b', '#ffd93d', '#6bcbef', '#ff8fab', '#95d5b2'],
  awning: ['#e4572e', '#2a9d8f', '#e9c46a', '#9b5de5', '#ef476f', '#118ab2'],
  sail: ['#f4f1de', '#e07a5f', '#81b29a', '#f2cc8f', '#a8dadc', '#e5989b'],
  hull: ['#7f4f24', '#335c67', '#9c6644', '#5e503f', '#6d597a', '#355070'],
  flag: ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#f78c6b', '#c77dff'],
  crate: ['#b08968', '#7f5539', '#a98467', '#6f4e37'],
  goods: ['#e63946', '#f4a261', '#2a9d8f', '#e9c46a', '#bc6c25', '#606c38'],
  star: ['#ffffff', '#ffe8a3', '#bde0fe', '#ffc8dd'],
  cloud: ['#f7a072', '#e88ca0', '#cdb4db', '#f4acb7', '#ffb4a2'],
  window: ['#ffd60a', '#ffb703', '#ffe8a3', '#90e0ef'],
  buoy: ['#e63946', '#f77f00', '#fcbf49', '#06d6a0'],
};

/**
 * Element factory. `diff` describes how this element may be mutated:
 * kinds it allows, the earliest set (0/1/2) subtle enough for it, and the
 * click radius a player gets for spotting it.
 */
function el(id, kind, x, y, opts = {}) {
  return {
    id, kind, x, y,
    s: opts.s ?? 1,               // scale
    color: opts.color ?? '#ffffff',
    color2: opts.color2 ?? null,  // secondary color (stripes, sails)
    flip: opts.flip ?? false,
    variant: opts.variant ?? 0,
    z: opts.z ?? 10,
    diff: opts.diff ?? null,      // null = scenery, never a difference
  };
}

const mut = (kinds, fromSet, r) => ({ kinds, fromSet, r });

/** Lantern string positions along two sagging arcs over the dock. */
function lanternArc(x0, x1, yTop, sag, count) {
  const pts = [];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    pts.push({ x: x0 + (x1 - x0) * t, y: yTop + Math.sin(t * Math.PI) * sag });
  }
  return pts;
}

/**
 * Build one harbor. `seed` drives all placement jitter; `setIndex` nudges
 * the mood (later sets are deeper into dusk, so colors read subtler).
 */
export function buildScene(seed, setIndex = 0) {
  const rng = makeRng(`harbor-${seed}-${setIndex}`);
  const elements = [];
  let n = 0;
  const add = (kind, x, y, opts) => {
    const e = el(`${kind}-${n++}`, kind, x, y, opts);
    elements.push(e);
    return e;
  };

  // --- sky furniture -------------------------------------------------------
  add('moon', 548, 66, {
    s: 1, color: '#f6e7c1', z: 2,
    diff: mut(['resize', 'recolor'], 0, 40),
  });
  add('sun', 205, 258, {
    s: 1, color: '#ffb703', z: 2,
    diff: mut(['resize', 'recolor'], 1, 52),
  });
  for (let i = 0; i < 36; i++) {
    add('star', rng.range(12, 608), rng.range(10, 175), {
      s: rng.range(0.7, 1.7), color: rng.pick(PALETTE.star), z: 1,
      diff: mut(['missing', 'recolor', 'resize'], 2, 20),
    });
  }
  const cloudSpots = [[110, 88, 1.15], [300, 58, 0.9], [430, 112, 1.3], [70, 168, 0.8], [520, 168, 0.95], [255, 140, 0.7]];
  for (const [x, y, s] of cloudSpots) {
    add('cloud', x + rng.range(-14, 14), y + rng.range(-8, 8), {
      s, color: rng.pick(PALETTE.cloud), z: 3, flip: rng.chance(0.5),
      diff: mut(['move', 'recolor', 'missing'], 0, 52),
    });
  }
  // A loose skein of birds crossing the upper middle.
  for (let i = 0; i < 8; i++) {
    add('bird', 250 + i * 26 + rng.range(-7, 7), 96 + Math.abs(i - 3.5) * 11 + rng.range(-5, 5), {
      s: rng.range(0.8, 1.25), color: '#2b2d42', z: 4, variant: rng.int(0, 2),
      diff: mut(['missing', 'move', 'resize'], 0, 26),
    });
  }
  add('bird', 128, 205, { s: 1.1, color: '#2b2d42', z: 4, diff: mut(['missing', 'move'], 0, 26) });
  add('bird', 478, 208, { s: 0.95, color: '#2b2d42', z: 4, diff: mut(['missing', 'move'], 1, 26) });

  // --- far shore: pines, cottages, lighthouse ------------------------------
  for (let i = 0; i < 9; i++) {
    add('pine', 26 + i * 34 + rng.range(-6, 6), 296 + rng.range(-4, 5), {
      s: rng.range(0.75, 1.3), color: '#1d3557', z: 5,
      diff: mut(['missing', 'resize'], 1, 26),
    });
  }
  const cottages = [[58, 306, 1], [128, 312, 0.85], [196, 308, 0.95]];
  for (const [x, y, s] of cottages) {
    add('cottage', x, y, { s, color: rng.pick(['#6d597a', '#355070', '#7f4f24']), color2: '#3d405b', z: 6 });
    for (let w = 0; w < 2; w++) {
      add('window', x - 13 * s + w * 26 * s, y - 16 * s, {
        s, color: rng.pick(PALETTE.window), z: 7,
        diff: mut(['recolor', 'missing'], 1, 20),
      });
    }
  }
  add('lighthouse', 552, 322, {
    s: 1, color: '#e63946', color2: '#f1faee', z: 6,
    diff: mut(['recolor', 'flip'], 0, 44),
  });
  add('lamp', 552, 168, {
    s: 1, color: '#ffe66d', z: 7,
    diff: mut(['missing', 'recolor', 'resize'], 0, 30),
  });
  add('flag', 552, 138, {
    s: 1, color: rng.pick(PALETTE.flag), z: 7,
    diff: mut(['recolor', 'flip', 'missing'], 0, 24),
  });

  // --- water: boats, buoys, a jumping fish ---------------------------------
  const boats = [
    [118, 410, 1.05], [268, 442, 0.8], [392, 404, 1.2], [492, 450, 0.72], [330, 372, 0.55],
  ];
  boats.forEach(([x, y, s], i) => {
    add('boat', x + rng.range(-8, 8), y, {
      s, color: PALETTE.hull[i % PALETTE.hull.length],
      color2: PALETTE.sail[(i * 2 + rng.int(0, 2)) % PALETTE.sail.length],
      flip: rng.chance(0.5), z: 12,
      diff: mut(i === 4 ? ['missing', 'recolor', 'move'] : ['recolor', 'flip', 'move', 'resize'], 0, 48 * s + 14),
    });
  });
  for (const [x, y] of [[196, 472], [452, 426], [88, 466]]) {
    add('buoy', x, y, {
      s: rng.range(0.85, 1.1), color: rng.pick(PALETTE.buoy), z: 13,
      diff: mut(['missing', 'recolor', 'move'], 0, 28),
    });
  }
  add('fish', 352, 476, { s: 1, color: '#90e0ef', z: 13, diff: mut(['missing', 'flip', 'move'], 1, 28) });

  // --- foreground dock: stalls, lanterns, crates, cat ----------------------
  add('stall', 104, 600, {
    s: 1.05, color: PALETTE.awning[rng.int(0, 5)], color2: '#f4f1de', z: 20, variant: 0,
    diff: mut(['recolor', 'flip'], 0, 62),
  });
  add('stall', 516, 600, {
    s: 1.05, color: PALETTE.awning[rng.int(0, 5)], color2: '#f4f1de', z: 20, variant: 1,
    diff: mut(['recolor', 'flip'], 0, 62),
  });
  add('goods', 104, 556, {
    s: 1.1, color: rng.pick(PALETTE.goods), color2: rng.pick(PALETTE.goods), z: 21,
    diff: mut(['recolor', 'missing'], 1, 40),
  });
  add('goods', 516, 556, {
    s: 1.1, color: rng.pick(PALETTE.goods), color2: rng.pick(PALETTE.goods), z: 21,
    diff: mut(['recolor', 'missing'], 1, 40),
  });
  add('sign', 104, 494, {
    s: 1, color: '#ffd166', variant: 0, z: 22,
    diff: mut(['flip', 'recolor', 'missing'], 0, 30),
  });
  add('sign', 516, 494, {
    s: 1, color: '#06d6a0', variant: 1, z: 22,
    diff: mut(['flip', 'recolor', 'missing'], 0, 30),
  });

  // Two sagging lantern strings meeting at the center post.
  const stringPts = [
    ...lanternArc(28, 310, 428, 34, 7),
    ...lanternArc(310, 592, 428, 34, 7).slice(1),
  ];
  stringPts.forEach((p, i) => {
    add('lantern', p.x, p.y + 13, {
      s: rng.range(0.85, 1.1), color: PALETTE.lantern[i % PALETTE.lantern.length], z: 24,
      diff: mut(['recolor', 'missing', 'resize'], i % 3 === 0 ? 0 : 1, 26),
    });
  });
  // Bunting under the left string, small triangles in a row.
  for (let i = 0; i < 8; i++) {
    const t = i / 7;
    add('bunting', 210 + t * 200, 492 + Math.sin(t * Math.PI) * 16, {
      s: 1, color: PALETTE.flag[i % PALETTE.flag.length], z: 23, flip: i % 2 === 0,
      diff: mut(['recolor', 'flip', 'missing'], 2, 22),
    });
  }

  const crateSpots = [[252, 574, 1], [252, 540, 0.85], [292, 578, 0.9], [368, 576, 1], [404, 580, 0.8]];
  for (const [x, y, s] of crateSpots) {
    add('crate', x, y, {
      s, color: rng.pick(PALETTE.crate), z: 22,
      diff: mut(['move', 'missing', 'recolor'], 0, 34),
    });
  }
  for (const [x, y] of [[330, 580], [216, 582], [442, 582]]) {
    add('barrel', x, y, {
      s: rng.range(0.85, 1.05), color: rng.pick(['#9c6644', '#7f5539', '#6f4e37']), z: 22,
      diff: mut(['resize', 'recolor', 'missing'], 1, 30),
    });
  }
  for (const x of [168, 310, 452]) {
    add('post', x, 526, { s: 1, color: '#4a3728', z: 18, diff: mut(['missing', 'resize'], 1, 26) });
  }
  add('cat', 252, 508, {
    s: 1, color: '#c96f3f', z: 25,
    diff: mut(['missing', 'flip', 'move'], 0, 30),
  });
  add('gull', 404, 546, {
    s: 1, color: '#f1faee', z: 25,
    diff: mut(['missing', 'flip', 'recolor'], 1, 28),
  });

  // Backdrop facts: hill silhouette + water glitter, identical per panel.
  const hillLine = [];
  for (let x = 0; x <= SCENE_W; x += 31) {
    hillLine.push({ x, y: 292 - Math.sin(x / 95) * 17 - rng.range(0, 9) });
  }
  const glitter = [];
  for (let i = 0; i < 90; i++) {
    glitter.push({
      x: rng.range(8, 612), y: rng.range(338, 508),
      w: rng.range(6, 26), a: rng.range(0.16, 0.55),
    });
  }
  const dockPlanks = [];
  for (let x = 0; x < SCENE_W; x += 44) dockPlanks.push(x + rng.range(-3, 3));

  return {
    seed, setIndex, elements,
    backdrop: { hillLine, glitter, dockPlanks, dusk: setIndex },
  };
}

/** Deep-enough clone of an element list for the mutated right panel. */
export function cloneElements(elements) {
  return elements.map((e) => ({ ...e, diff: e.diff ? { ...e.diff } : null }));
}
