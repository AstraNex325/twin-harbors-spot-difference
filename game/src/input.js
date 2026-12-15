// input.js — pointer and keyboard play. Clicks/taps on either panel mark
// a spot; arrow keys drive a crosshair on the focused panel, Tab swaps
// panels, Enter/Space marks. Handlers are supplied by main.js.

import { canvasToScene, panelLayout } from './paint.js';
import { SCENE_W, SCENE_H } from './scene.js';

/**
 * Wire canvas input. handlers: {
 *   onMark(panel, x, y),        // a tap or Enter at scene coords
 *   onHover(panel, x, y|null),  // mouse position for the magnifier ring
 *   onCrosshair(state),         // keyboard crosshair moved/changed panel
 *   isPlaying() -> bool,
 * }
 * Returns the crosshair state object main.js reads while painting.
 */
export function attachInput(canvas, handlers) {
  const crosshair = { panel: 0, x: SCENE_W / 2, y: SCENE_H / 2, visible: false };

  const toScene = (event) => {
    const rect = canvas.getBoundingClientRect();
    const cx = event.clientX - rect.left;
    const cy = event.clientY - rect.top;
    return canvasToScene(panelLayout(rect.width, rect.height), cx, cy);
  };

  canvas.addEventListener('pointerdown', (event) => {
    const hit = toScene(event);
    if (!hit) return;
    crosshair.panel = hit.panel;
    crosshair.x = hit.x;
    crosshair.y = hit.y;
    handlers.onMark(hit.panel, hit.x, hit.y);
  });

  canvas.addEventListener('pointermove', (event) => {
    const hit = toScene(event);
    if (hit) handlers.onHover(hit.panel, hit.x, hit.y);
    else handlers.onHover(-1, 0, 0);
  });
  canvas.addEventListener('pointerleave', () => handlers.onHover(-1, 0, 0));

  window.addEventListener('keydown', (event) => {
    if (!handlers.isPlaying()) return;
    const step = event.shiftKey ? 4 : 15;
    let used = true;
    switch (event.key) {
      case 'ArrowLeft': crosshair.x -= step; break;
      case 'ArrowRight': crosshair.x += step; break;
      case 'ArrowUp': crosshair.y -= step; break;
      case 'ArrowDown': crosshair.y += step; break;
      case 'Tab': crosshair.panel = crosshair.panel === 0 ? 1 : 0; break;
      case 'Enter':
      case ' ':
        crosshair.visible = true;
        handlers.onCrosshair(crosshair);
        handlers.onMark(crosshair.panel, crosshair.x, crosshair.y);
        event.preventDefault();
        return;
      default:
        used = false;
    }
    if (!used) return;
    event.preventDefault();
    crosshair.x = Math.max(8, Math.min(SCENE_W - 8, crosshair.x));
    crosshair.y = Math.max(8, Math.min(SCENE_H - 8, crosshair.y));
    crosshair.visible = true;
    handlers.onCrosshair(crosshair);
  });

  return crosshair;
}
