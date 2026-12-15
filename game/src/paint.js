// paint.js — all canvas drawing. One panel is painted from an element
// list over a shared backdrop; markers, crosshair, hint pulse, and hover
// ring are drawn on top. No images: every shape is paths and gradients.

import { SCENE_W, SCENE_H } from './scene.js';

/**
 * Panel geometry for a canvas of cssW x cssH: two panels, a label strip
 * above each, and the scale that fits the 620x560 scene inside a panel.
 */
export function panelLayout(cssW, cssH) {
  const pad = 10, gap = 22, labelH = 26;
  const panelW = (cssW - pad * 2 - gap) / 2;
  const panelH = cssH - labelH - pad;
  const scale = Math.min(panelW / SCENE_W, panelH / SCENE_H);
  const drawW = SCENE_W * scale, drawH = SCENE_H * scale;
  const mk = (x) => ({
    x: x + (panelW - drawW) / 2,
    y: labelH + (panelH - drawH) / 2,
    w: drawW, h: drawH, scale,
    frameX: x, frameY: labelH, frameW: panelW, frameH: panelH,
  });
  return [mk(pad), mk(pad + panelW + gap)];
}

/** Scene point -> canvas point inside a panel. */
export function sceneToCanvas(panel, x, y) {
  return { x: panel.x + x * panel.scale, y: panel.y + y * panel.scale };
}

/** Canvas point -> scene point, or null when outside both panels. */
export function canvasToScene(panels, cx, cy) {
  for (let i = 0; i < panels.length; i++) {
    const p = panels[i];
    if (cx >= p.x && cx <= p.x + p.w && cy >= p.y && cy <= p.y + p.h) {
      return { panel: i, x: (cx - p.x) / p.scale, y: (cy - p.y) / p.scale };
    }
  }
  return null;
}

// --- small drawing helpers --------------------------------------------------

function circle(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}

function poly(ctx, pts, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}

function roundedRect(ctx, x, y, w, h, r, fill) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}

/** Soft radial glow centered on a point (lanterns, lamp, moon). */
function glow(ctx, x, y, r, color, alpha = 0.35) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

// --- backdrop: sky, hills, water, dock (identical on both panels) ----------

function paintBackdrop(ctx, backdrop, t) {
  const dusk = backdrop.dusk;
  const sky = ctx.createLinearGradient(0, 0, 0, 330);
  sky.addColorStop(0, ['#2b2d5c', '#23234d', '#1b1b3a'][dusk]);
  sky.addColorStop(0.45, ['#7b4b94', '#6a3f83', '#59336e'][dusk]);
  sky.addColorStop(0.78, '#e76f51');
  sky.addColorStop(1, '#f4a261');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, SCENE_W, 332);

  // Distant headland silhouette.
  ctx.beginPath();
  ctx.moveTo(0, 332);
  for (const p of backdrop.hillLine) ctx.lineTo(p.x, p.y);
  ctx.lineTo(SCENE_W, 332);
  ctx.closePath();
  ctx.fillStyle = '#3d348b';
  ctx.fill();
  ctx.fillStyle = 'rgba(20,16,48,0.55)';
  ctx.fillRect(0, 314, SCENE_W, 18);

  // Water with a warm reflection path under the sun.
  const water = ctx.createLinearGradient(0, 330, 0, 526);
  water.addColorStop(0, '#e76f51');
  water.addColorStop(0.18, '#9d4edd');
  water.addColorStop(0.55, '#3a506b');
  water.addColorStop(1, '#1c2541');
  ctx.fillStyle = water;
  ctx.fillRect(0, 330, SCENE_W, 196);
  ctx.save();
  ctx.globalAlpha = 0.5;
  const sunPath = ctx.createLinearGradient(150, 330, 260, 330);
  sunPath.addColorStop(0, 'rgba(255,183,3,0)');
  sunPath.addColorStop(0.5, 'rgba(255,183,3,0.55)');
  sunPath.addColorStop(1, 'rgba(255,183,3,0)');
  ctx.fillStyle = sunPath;
  ctx.fillRect(150, 330, 110, 190);
  ctx.restore();
  // Glittering wavelets, drifting slowly with time.
  ctx.strokeStyle = '#ffe8a3';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  for (let i = 0; i < backdrop.glitter.length; i++) {
    const g = backdrop.glitter[i];
    const drift = Math.sin(t * 0.9 + i * 1.7) * 3;
    ctx.globalAlpha = g.a * (0.75 + 0.25 * Math.sin(t * 1.6 + i));
    ctx.beginPath();
    ctx.moveTo(g.x + drift, g.y);
    ctx.lineTo(g.x + drift + g.w, g.y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Foreground dock boards.
  const dock = ctx.createLinearGradient(0, 520, 0, SCENE_H);
  dock.addColorStop(0, '#5c4033');
  dock.addColorStop(1, '#33241c');
  ctx.fillStyle = dock;
  ctx.fillRect(0, 520, SCENE_W, SCENE_H - 520);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  for (const x of backdrop.dockPlanks) {
    ctx.beginPath(); ctx.moveTo(x, 522); ctx.lineTo(x - 6, SCENE_H); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,183,3,0.16)';
  ctx.fillRect(0, 520, SCENE_W, 4);

  // Lantern strings (the wire; lanterns themselves are elements).
  ctx.strokeStyle = 'rgba(20,16,40,0.8)';
  ctx.lineWidth = 2;
  for (const [x0, x1] of [[28, 310], [310, 592]]) {
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const u = i / 24;
      const x = x0 + (x1 - x0) * u;
      const y = 428 + Math.sin(u * Math.PI) * 34;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Bunting wire.
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const u = i / 24;
    const x = 196 + u * 228;
    const y = 484 + Math.sin(u * Math.PI) * 16;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

// --- element painters (one per kind, drawn around local origin) ------------

const PAINTERS = {
  star(ctx, e, t) {
    const tw = 0.75 + 0.25 * Math.sin(t * 2 + e.x);
    ctx.globalAlpha = tw;
    circle(ctx, 0, 0, 2.1 * e.s, e.color);
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 1;
    const r = 4.6 * e.s;
    ctx.beginPath();
    ctx.moveTo(-r, 0); ctx.lineTo(r, 0);
    ctx.moveTo(0, -r); ctx.lineTo(0, r);
    ctx.stroke();
    ctx.globalAlpha = 1;
  },
  moon(ctx, e) {
    glow(ctx, 0, 0, 52 * e.s, '#f6e7c1', 0.3);
    // True crescent path (two quadratic curves), horns pointing right.
    const s = e.s;
    ctx.beginPath();
    ctx.moveTo(10 * s, -20 * s);
    ctx.quadraticCurveTo(-24 * s, 0, 10 * s, 20 * s);
    ctx.quadraticCurveTo(-5 * s, 0, 10 * s, -20 * s);
    ctx.closePath();
    ctx.fillStyle = e.color;
    ctx.fill();
    circle(ctx, -8 * s, 6 * s, 3 * s, 'rgba(180,160,110,0.5)');
    circle(ctx, -12 * s, -5 * s, 2.2 * s, 'rgba(180,160,110,0.45)');
  },
  sun(ctx, e) {
    glow(ctx, 0, 0, 96 * e.s, '#ffb703', 0.5);
    circle(ctx, 0, 0, 34 * e.s, e.color);
    circle(ctx, 0, 0, 27 * e.s, '#ffd60a');
  },
  cloud(ctx, e) {
    ctx.fillStyle = e.color;
    ctx.globalAlpha = 0.88;
    const s = e.s * (e.flip ? -1 : 1);
    for (const [dx, dy, r] of [[-34, 6, 20], [-12, -6, 27], [16, -3, 24], [38, 7, 17], [2, 10, 22]]) {
      circle(ctx, dx * s, dy * e.s, r * e.s, e.color);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.ellipse(-6 * s, -12 * e.s, 30 * e.s, 9 * e.s, 0, 0, Math.PI * 2);
    ctx.fill();
  },
  bird(ctx, e, t) {
    // Classic gull silhouette: two arcs meeting at the body, tips rising
    // and falling with the flap.
    const flap = Math.sin(t * 6 + e.x * 0.2) * 3.5;
    const s = e.s;
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 2.8 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-14 * s, (2 - flap) * s);
    ctx.quadraticCurveTo(-7 * s, (-7 - flap) * s, 0, -1 * s);
    ctx.quadraticCurveTo(7 * s, (-7 - flap) * s, 14 * s, (2 - flap) * s);
    ctx.stroke();
    circle(ctx, 0, 0, 2.4 * s, e.color);
  },
  pine(ctx, e) {
    ctx.fillStyle = '#2d1e12';
    ctx.fillRect(-2.4 * e.s, -8 * e.s, 4.8 * e.s, 10 * e.s);
    for (let i = 0; i < 3; i++) {
      const w = (21 - i * 5) * e.s, y = (-8 - i * 15) * e.s;
      poly(ctx, [[-w, y], [w, y], [0, y - 24 * e.s]], e.color);
    }
  },
  cottage(ctx, e) {
    const s = e.s;
    ctx.fillStyle = e.color;
    ctx.fillRect(-26 * s, -34 * s, 52 * s, 36 * s);
    poly(ctx, [[-32 * s, -34 * s], [32 * s, -34 * s], [0, -56 * s]], e.color2);
    ctx.fillStyle = '#241a12';
    ctx.fillRect(-6 * s, -18 * s, 12 * s, 20 * s);
  },
  window(ctx, e) {
    glow(ctx, 0, 0, 17 * e.s, e.color, 0.4);
    roundedRect(ctx, -6 * e.s, -7 * e.s, 12 * e.s, 14 * e.s, 2, e.color);
    ctx.strokeStyle = 'rgba(36,26,18,0.8)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -7 * e.s); ctx.lineTo(0, 7 * e.s);
    ctx.moveTo(-6 * e.s, 0); ctx.lineTo(6 * e.s, 0);
    ctx.stroke();
  },
  lighthouse(ctx, e) {
    const dir = e.flip ? -1 : 1;
    // Rocky point and tapered striped tower.
    poly(ctx, [[-46, 4], [46, 4], [30, -14], [-30, -14]], '#2b2d42');
    for (let i = 0; i < 5; i++) {
      const y0 = -14 - i * 26, w0 = 21 - i * 2.2, w1 = 21 - (i + 1) * 2.2;
      poly(ctx, [[-w0, y0], [w0, y0], [w1, y0 - 26], [-w1, y0 - 26]],
        i % 2 === 0 ? e.color : e.color2);
    }
    ctx.fillStyle = '#22223b';
    ctx.fillRect(-15, -152, 30, 10);
    poly(ctx, [[-13, -166], [13, -166], [0, -184]], '#22223b');
    // Keeper's door and a small window.
    roundedRect(ctx, -5 * dir - 5, -40, 10, 24, 4, '#22223b');
    circle(ctx, 0, -96, 4.5, '#ffd60a');
  },
  lamp(ctx, e, t) {
    const flicker = 0.85 + 0.15 * Math.sin(t * 3.1);
    glow(ctx, 0, 0, 62 * e.s * flicker, e.color, 0.55);
    // Rotating beam sweeping the water.
    ctx.save();
    ctx.globalAlpha = 0.13;
    ctx.fillStyle = e.color;
    const ang = 2.55 + Math.sin(t * 0.35) * 0.22;
    poly(ctx, [[0, 0],
      [Math.cos(ang - 0.09) * 330, Math.sin(ang - 0.09) * 330],
      [Math.cos(ang + 0.09) * 330, Math.sin(ang + 0.09) * 330]], e.color);
    ctx.restore();
    roundedRect(ctx, -8 * e.s, -9 * e.s, 16 * e.s, 18 * e.s, 3, e.color);
    ctx.strokeStyle = '#22223b';
    ctx.lineWidth = 2;
    ctx.strokeRect(-8 * e.s, -9 * e.s, 16 * e.s, 18 * e.s);
  },
  flag(ctx, e, t) {
    const dir = e.flip ? -1 : 1;
    const wave = Math.sin(t * 5 + e.x) * 2;
    ctx.strokeStyle = '#22223b';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 14); ctx.lineTo(0, -14); ctx.stroke();
    poly(ctx, [[0, -14], [24 * dir, -9 + wave], [0, -3]], e.color);
  },
  boat(ctx, e, t) {
    const s = e.s, dir = e.flip ? -1 : 1;
    const bob = Math.sin(t * 1.4 + e.x * 0.05) * 1.6;
    ctx.translate(0, bob);
    // Reflection smudge.
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = e.color2;
    ctx.beginPath();
    ctx.ellipse(0, 16 * s, 34 * s, 5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    // Mast and sails.
    ctx.strokeStyle = '#3d2b1f';
    ctx.lineWidth = 3 * s;
    ctx.beginPath(); ctx.moveTo(0, 2 * s); ctx.lineTo(0, -58 * s); ctx.stroke();
    poly(ctx, [[2 * dir * s, -56 * s], [2 * dir * s, -6 * s], [34 * dir * s, -6 * s]], e.color2);
    poly(ctx, [[-2 * dir * s, -50 * s], [-2 * dir * s, -6 * s], [-24 * dir * s, -6 * s]],
      'rgba(244,241,222,0.92)');
    poly(ctx, [[0, -58 * s], [13 * dir * s, -54 * s], [0, -50 * s]], '#ef476f');
    // Hull with a painted stripe and portholes.
    poly(ctx, [[-40 * s, 0], [40 * s, 0], [29 * s, 15 * s], [-29 * s, 15 * s]], e.color);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(-38 * s, 1.5 * s, 76 * s, 3 * s);
    for (const dx of [-20, 0, 20]) circle(ctx, dx * s, 9 * s, 2.6 * s, '#ffd60a');
  },
  buoy(ctx, e, t) {
    const bob = Math.sin(t * 2 + e.x * 0.1) * 2;
    ctx.translate(0, bob);
    poly(ctx, [[-11 * e.s, 8 * e.s], [11 * e.s, 8 * e.s], [6 * e.s, -12 * e.s], [-6 * e.s, -12 * e.s]], e.color);
    ctx.fillStyle = '#f1faee';
    ctx.fillRect(-8.6 * e.s, -3 * e.s, 17.2 * e.s, 5 * e.s);
    circle(ctx, 0, -16 * e.s, 3.6 * e.s, '#ffe66d');
    ctx.globalAlpha = 0.3;
    ctx.strokeStyle = '#caf0f8';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(0, 11 * e.s, 17 * e.s, 3.6 * e.s, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
  },
  fish(ctx, e) {
    const dir = e.flip ? -1 : 1;
    ctx.save();
    ctx.scale(dir, 1);
    ctx.rotate(-0.5);
    ctx.fillStyle = e.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, 17 * e.s, 7 * e.s, 0, 0, Math.PI * 2);
    ctx.fill();
    poly(ctx, [[-15 * e.s, 0], [-26 * e.s, -9 * e.s], [-26 * e.s, 9 * e.s]], e.color);
    circle(ctx, 9 * e.s, -2 * e.s, 2 * e.s, '#14213d');
    ctx.restore();
    ctx.strokeStyle = 'rgba(202,240,248,0.7)';
    ctx.lineWidth = 1.8;
    for (const dx of [-16, 0, 16]) {
      ctx.beginPath(); ctx.arc(dx * e.s, 13 * e.s, 7 * e.s, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    }
  },
  stall(ctx, e) {
    const s = e.s;
    // Interior back wall: deep plum with a warm glow and jar silhouettes,
    // so the stall reads as a lit booth rather than a frame over water.
    const inner = ctx.createLinearGradient(0, -118 * s, 0, -50 * s);
    inner.addColorStop(0, '#4a2c5a');
    inner.addColorStop(1, '#7a3b4f');
    ctx.fillStyle = inner;
    ctx.fillRect(-76 * s, -118 * s, 152 * s, 68 * s);
    ctx.fillStyle = 'rgba(255,183,3,0.28)';
    ctx.fillRect(-76 * s, -118 * s, 152 * s, 10 * s);
    ctx.fillStyle = 'rgba(30,16,40,0.75)';
    for (const dx of [-58, -34, 30, 54]) {
      roundedRect(ctx, dx * s, -96 * s, 13 * s, 20 * s, 4 * s, 'rgba(30,16,40,0.75)');
    }
    ctx.fillRect(-70 * s, -76 * s, 140 * s, 4 * s);
    // Counter with plank lines and a pale worktop.
    ctx.fillStyle = '#6f4e37';
    ctx.fillRect(-78 * s, -52 * s, 156 * s, 52 * s);
    ctx.strokeStyle = 'rgba(40,24,12,0.5)';
    ctx.lineWidth = 2;
    for (let i = 1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo((-78 + i * 26) * s, -50 * s);
      ctx.lineTo((-78 + i * 26) * s, 0);
      ctx.stroke();
    }
    ctx.fillStyle = '#a98467';
    ctx.fillRect(-82 * s, -58 * s, 164 * s, 8 * s);
    // Side posts up to the awning.
    ctx.fillStyle = '#4a3728';
    ctx.fillRect(-82 * s, -122 * s, 8 * s, 122 * s);
    ctx.fillRect(74 * s, -122 * s, 8 * s, 122 * s);
    // Sloped striped awning: stripes run down the slope, small scallops
    // along the front edge; flip swaps the stripe phase.
    const stripes = 8, w = 184 * s, x0 = -92 * s;
    const yTop = -148 * s, yEdge = -116 * s;
    for (let i = 0; i < stripes; i++) {
      const sx = x0 + (w / stripes) * i;
      const col = (i + (e.flip ? 1 : 0)) % 2 === 0 ? e.color : e.color2;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(sx + 7 * s, yTop);
      ctx.lineTo(sx + w / stripes + 7 * s, yTop);
      ctx.lineTo(sx + w / stripes, yEdge);
      ctx.lineTo(sx, yEdge);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.arc(sx + w / stripes / 2, yEdge, (w / stripes / 2) * 0.96, 0, Math.PI);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.20)';
    ctx.fillRect(x0 + 7 * s, yTop, w, 4 * s);
  },
  goods(ctx, e) {
    const s = e.s;
    // Three heaped piles of market produce in baskets.
    [-46, 0, 46].forEach((dx, pile) => {
      ctx.fillStyle = '#7f5539';
      poly(ctx, [[(dx - 24) * s, 6 * s], [(dx + 24) * s, 6 * s], [(dx + 17) * s, -12 * s], [(dx - 17) * s, -12 * s]], '#7f5539');
      const col = pile === 1 ? e.color2 : e.color;
      const rows = [[-13, -14], [0, -16], [13, -14], [-7, -24], [7, -24], [0, -32]];
      for (const [ox, oy] of rows) {
        circle(ctx, (dx + ox) * s, oy * s, 8.4 * s, col);
        circle(ctx, (dx + ox - 2.5) * s, (oy - 2.5) * s, 2.6 * s, 'rgba(255,255,255,0.4)');
      }
    });
  },
  sign(ctx, e) {
    const dir = e.flip ? -1 : 1;
    ctx.strokeStyle = '#4a3728';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-14, -16); ctx.lineTo(-14, -26); ctx.moveTo(14, -16); ctx.lineTo(14, -26); ctx.stroke();
    roundedRect(ctx, -24, -16, 48, 32, 5, '#3d2b1f');
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 2;
    ctx.strokeRect(-21, -13, 42, 26);
    ctx.save();
    ctx.scale(dir, 1);
    if (e.variant === 0) {
      // Little fish emblem.
      ctx.fillStyle = e.color;
      ctx.beginPath(); ctx.ellipse(-2, 0, 12, 5.5, 0, 0, Math.PI * 2); ctx.fill();
      poly(ctx, [[-12, 0], [-19, -6], [-19, 6]], e.color);
      circle(ctx, 5, -1.5, 1.7, '#3d2b1f');
    } else {
      // Star emblem.
      ctx.fillStyle = e.color;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 11 : 4.6;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const px = Math.cos(a) * r, py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  },
  lantern(ctx, e, t) {
    const sway = Math.sin(t * 1.8 + e.x * 0.06) * 1.6;
    ctx.translate(sway, 0);
    ctx.strokeStyle = 'rgba(20,16,40,0.85)';
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(0, -13 * e.s); ctx.lineTo(0, -7 * e.s); ctx.stroke();
    glow(ctx, 0, 2 * e.s, 30 * e.s, e.color, 0.42);
    ctx.fillStyle = e.color;
    ctx.beginPath();
    ctx.ellipse(0, 2 * e.s, 9.5 * e.s, 11.5 * e.s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,40,10,0.55)';
    ctx.lineWidth = 1.2;
    for (const f of [-0.55, 0, 0.55]) {
      ctx.beginPath();
      ctx.ellipse(f * 9.5 * e.s, 2 * e.s, 4.4 * e.s, 11 * e.s, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#5c4033';
    ctx.fillRect(-5 * e.s, -10.5 * e.s, 10 * e.s, 3.4 * e.s);
    ctx.fillRect(-5 * e.s, 12 * e.s, 10 * e.s, 3.4 * e.s);
    circle(ctx, 0, 2 * e.s, 3.4 * e.s, 'rgba(255,246,200,0.95)');
  },
  bunting(ctx, e) {
    const dir = e.flip ? 1 : -1;
    poly(ctx, [[-10, -8], [10, -8], [3 * dir, 13]], e.color);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    poly(ctx, [[-10, -8], [0, -8], [3 * dir, 13]], 'rgba(255,255,255,0.25)');
  },
  crate(ctx, e) {
    const s = e.s, w = 42 * s, h = 34 * s;
    ctx.fillStyle = e.color;
    ctx.fillRect(-w / 2, -h, w, h);
    ctx.strokeStyle = 'rgba(40,24,12,0.65)';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(-w / 2, -h, w, h);
    ctx.beginPath();
    ctx.moveTo(-w / 2, -h); ctx.lineTo(w / 2, 0);
    ctx.moveTo(w / 2, -h); ctx.lineTo(-w / 2, 0);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    ctx.fillRect(-w / 2, -h, w, 5 * s);
  },
  barrel(ctx, e) {
    const s = e.s;
    ctx.fillStyle = e.color;
    ctx.beginPath();
    ctx.moveTo(-15 * s, 0);
    ctx.quadraticCurveTo(-20 * s, -22 * s, -13 * s, -42 * s);
    ctx.lineTo(13 * s, -42 * s);
    ctx.quadraticCurveTo(20 * s, -22 * s, 15 * s, 0);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(30,20,14,0.8)';
    ctx.lineWidth = 3 * s;
    for (const y of [-8, -21, -34]) {
      ctx.beginPath();
      ctx.moveTo(-17.5 * s, y * s);
      ctx.quadraticCurveTo(0, (y - 3) * s, 17.5 * s, y * s);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.ellipse(0, -42 * s, 13 * s, 3.6 * s, 0, 0, Math.PI * 2); ctx.fill();
  },
  post(ctx, e) {
    // Tall mooring post; its cap meets the lantern strings overhead.
    ctx.fillStyle = e.color;
    ctx.fillRect(-5 * e.s, -104 * e.s, 10 * e.s, 134 * e.s);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(-5 * e.s, -104 * e.s, 3 * e.s, 134 * e.s);
    circle(ctx, 0, -104 * e.s, 7 * e.s, '#6f4e37');
    ctx.strokeStyle = 'rgba(20,16,40,0.7)';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-6 * e.s, -88 * e.s); ctx.lineTo(6 * e.s, -88 * e.s); ctx.stroke();
  },
  cat(ctx, e, t) {
    const dir = e.flip ? -1 : 1;
    const tail = Math.sin(t * 2.2) * 4;
    ctx.save();
    ctx.scale(dir, 1);
    ctx.fillStyle = e.color;
    // Sitting silhouette: haunch, chest, head, ears, curled tail.
    ctx.beginPath(); ctx.ellipse(-3, -12, 15, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(6, -24, 10, 15, -0.25, 0, Math.PI * 2); ctx.fill();
    circle(ctx, 11, -40, 9.5, e.color);
    poly(ctx, [[4, -47], [6, -58], [11, -49]], e.color);
    poly(ctx, [[13, -49], [19, -57], [20, -46]], e.color);
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-15, -6);
    ctx.quadraticCurveTo(-30, -4, -28 + tail, -20);
    ctx.stroke();
    ctx.fillRect(8, -16, 5, 16);
    // Tabby stripes and dark eyes on the ginger coat.
    ctx.strokeStyle = 'rgba(120,55,20,0.65)';
    ctx.lineWidth = 2.4;
    for (const dx of [-10, -3, 4]) {
      ctx.beginPath();
      ctx.moveTo(dx, -24);
      ctx.quadraticCurveTo(dx + 2, -15, dx, -6);
      ctx.stroke();
    }
    circle(ctx, 13.5, -41, 1.7, '#241a12');
    circle(ctx, 18, -41, 1.7, '#241a12');
    ctx.restore();
  },
  gull(ctx, e) {
    const dir = e.flip ? -1 : 1;
    ctx.save();
    ctx.scale(dir, 1);
    ctx.fillStyle = e.color;
    ctx.beginPath(); ctx.ellipse(0, -9, 15, 8.5, -0.15, 0, Math.PI * 2); ctx.fill();
    circle(ctx, 13, -17, 6.5, e.color);
    poly(ctx, [[18, -18], [29, -15], [18, -13]], '#f77f00');
    circle(ctx, 15, -18.5, 1.6, '#14213d');
    ctx.fillStyle = 'rgba(120,140,170,0.55)';
    ctx.beginPath(); ctx.ellipse(-3, -11, 11, 5.5, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f77f00';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-2, -2); ctx.lineTo(-2, 6);
    ctx.moveTo(5, -2); ctx.lineTo(5, 6);
    ctx.stroke();
    ctx.restore();
  },
};

/** Paint one element at its scene position. */
function paintElement(ctx, e, t) {
  const painter = PAINTERS[e.kind];
  if (!painter || e.hidden) return;
  ctx.save();
  ctx.translate(e.x, e.y);
  painter(ctx, e, t);
  ctx.restore();
}

// --- overlays drawn inside a panel -------------------------------------------

/** Ring marker for a found difference: amber double ring + center dot. */
function paintFoundMarker(ctx, d, t) {
  const r = Math.max(17, Math.min(38, d.r * 0.62));
  const pulse = 1 + Math.sin(t * 2.4 + d.x * 0.05) * 0.03;
  // Keep the whole ring inside the picture even for bottom-row finds.
  const cx = Math.max(r + 3, Math.min(SCENE_W - r - 3, d.x));
  const cy = Math.max(r + 3, Math.min(SCENE_H - r - 3, d.y));
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(pulse, pulse);
  ctx.strokeStyle = 'rgba(20,16,40,0.55)';
  ctx.lineWidth = 6.5;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#ffd60a';
  ctx.lineWidth = 3.6;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(0, 0, r - 4.5, 0, Math.PI * 2); ctx.stroke();
  circle(ctx, 0, 0, 3.2, '#ffd60a');
  ctx.restore();
}

/** Soft expanding circle that a hint leaves around a hiding difference. */
function paintHintPulse(ctx, hint, t) {
  const phase = hint.fixedPhase ?? ((t - hint.startedAt) % 1.4) / 1.4;
  for (const lag of [0, 0.45]) {
    const p = (phase + lag) % 1;
    ctx.save();
    ctx.globalAlpha = 0.75 * (1 - p);
    ctx.strokeStyle = '#7bf1a8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(hint.x, hint.y, 16 + p * 52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  circle(ctx, hint.x, hint.y, 4, 'rgba(123,241,168,0.9)');
}

/** Keyboard crosshair with corner brackets. */
function paintCrosshair(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = 'rgba(20,16,40,0.6)';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  for (const [dx, dy] of [[0, -30], [0, 30], [-30, 0], [30, 0]]) {
    ctx.moveTo(dx * 0.72, dy * 0.72);
    ctx.lineTo(dx, dy);
  }
  ctx.stroke();
  circle(ctx, 0, 0, 2.6, '#ffd60a');
  ctx.restore();
}

/** Subtle magnifier ring following the mouse. */
function paintHoverRing(ctx, x, y) {
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.8;
  ctx.setLineDash([5, 5]);
  ctx.beginPath(); ctx.arc(x, y, 24, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

/** Brief red X where a wrong tap landed. */
function paintMissMark(ctx, mark, t) {
  const age = t - mark.at;
  if (age > 0.7) return;
  ctx.save();
  ctx.globalAlpha = 1 - age / 0.7;
  ctx.translate(mark.x, mark.y);
  ctx.strokeStyle = '#ff5964';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-11, -11); ctx.lineTo(11, 11);
  ctx.moveTo(11, -11); ctx.lineTo(-11, 11);
  ctx.stroke();
  ctx.restore();
}

/**
 * Paint a whole panel: frame, label, clipped scene, then game overlays.
 * opts: { label, differences, showMarkers, crosshair, hint, hover,
 *         missMark, shakeX, shakeY, focused, t }
 */
export function paintPanel(ctx, panel, scene, elements, opts) {
  const { t } = opts;
  // Frame + label chip.
  ctx.save();
  roundedRect(ctx, panel.frameX - 3, panel.frameY - 3, panel.frameW + 6, panel.frameH + 6, 14,
    opts.focused ? '#ffd60a' : 'rgba(255,255,255,0.22)');
  roundedRect(ctx, panel.frameX, panel.frameY, panel.frameW, panel.frameH, 12, '#191433');
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = opts.focused ? '#ffd60a' : 'rgba(255,255,255,0.75)';
  ctx.fillText(opts.label, panel.frameX + panel.frameW / 2, panel.frameY - 8);

  ctx.beginPath();
  ctx.roundRect(panel.x, panel.y, panel.w, panel.h, 10);
  ctx.clip();
  ctx.translate(panel.x + (opts.shakeX || 0), panel.y + (opts.shakeY || 0));
  ctx.scale(panel.scale, panel.scale);

  paintBackdrop(ctx, scene.backdrop, t);
  const sorted = [...elements].sort((a, b) => a.z - b.z);
  for (const e of sorted) paintElement(ctx, e, t);

  if (opts.hint) paintHintPulse(ctx, opts.hint, t);
  if (opts.showMarkers) {
    for (const d of opts.differences) if (d.found) paintFoundMarker(ctx, d, t);
  }
  if (opts.missMark) paintMissMark(ctx, opts.missMark, t);
  if (opts.hover) paintHoverRing(ctx, opts.hover.x, opts.hover.y);
  if (opts.crosshair) paintCrosshair(ctx, opts.crosshair.x, opts.crosshair.y);
  ctx.restore();
}
