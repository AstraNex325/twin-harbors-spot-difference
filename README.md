# Twin Harbors
[![make.fun](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/AstraNex325/twin-harbors-spot-difference/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/AstraNex325/twin-harbors-spot-difference/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)

Entered in [Best spot the difference game](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400) on make.fun.

A spot-the-difference game set in a dusk harbor market. Two panels show
nearly identical harbors — striped market awnings, sagging lantern strings,
sailboats on glittering water, a lighthouse sweeping its beam, a cat asleep
on the crates. The right-hand harbor has been quietly tampered with: a
lantern changed color, a bird vanished from the skein, a boat flipped its
sail, something new appeared where nothing was. Find every disagreement
before the lanterns go out.

Everything is drawn procedurally on canvas — sky, water, stalls, boats, and
birds are paths and gradients, sounds are WebAudio oscillators. There are
no image, font, or audio assets and no network requests; the whole game is
static files.

## How to play

- **Tap or click** either harbor at a spot where the twins disagree. A
  correct mark rings the difference on **both** panels, chimes, and counts
  down the big "left to find" counter.
- **Wrong taps** cost 5 seconds, thud, and shake the panel.
- **Hints** (limited per set) pulse a soft green circle near one hiding
  difference and cost 3 seconds.
- **Keyboard**: arrow keys move the crosshair, Tab switches harbor,
  Enter or Space marks the spot. Shift slows the crosshair for fine aim.
- A dashed magnifier ring follows the mouse while you hunt.

## The three sets

| Set | Name | Differences | Clock | Hints |
| --- | --- | --- | --- | --- |
| 1 | First Light | 7 | 2:30 | 3 |
| 2 | Lantern Hour | 10 | 2:50 | 3 |
| 3 | Deep Dusk | 12 | 3:10 | 2 |

Later sets hide subtler changes — smaller shifts, quieter recolors, tiny
stars and bunting flags join the suspect list. Difference kinds include
objects vanishing, appearing, changing color, shifting position, resizing,
and flipping their pattern. Finds score 100 plus a combo bonus for streaks;
clearing a set banks 5 points per second to spare. The win screen names
everything that was hiding, so you can see what fooled you.

Scenes are generated from a seed, so every run deals a fresh harbor.
Deterministic screenshot stagings are available through query parameters,
for example `index.html?shot=cover&seed=7` (also `hunt`, `win`, `title`).

## Source layout

- `game/index.html` — shell, HUD, overlay cards, styles
- `game/src/main.js` — boot, set flow, clock, scoring, render loop
- `game/src/scene.js` — the harbor picture as data (element list + backdrop)
- `game/src/paint.js` — canvas painting of both panels and game overlays
- `game/src/differences.js` — mutation kinds, fair picking, hit testing
- `game/src/input.js` — pointer taps and the keyboard crosshair
- `game/src/hud.js` — counter, timer bar, toasts, overlay screens
- `game/src/audio.js` — oscillator chimes, thuds, and jingles
- `game/src/rng.js` — seeded randomness

## Running it

Serve the `game/` folder with any static file server and open
`index.html`. The submission entry point `main.ts` (Node 22+, standard
library only) copies `game/` and `screenshots/` to `MAKEFUN_OUTPUT_DIR`
(default `/output`) and writes `dossier.json` beside them.

MIT licensed — see `LICENSE`.
