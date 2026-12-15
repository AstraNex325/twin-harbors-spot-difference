// hud.js — the DOM heads-up display: big remaining counter, found tally,
// draining timer bar, score, hint button, and the overlay cards for
// title / set-complete / time-up / final results.

const $ = (id) => document.getElementById(id);

/** Cache the HUD nodes once. */
export function grabHud() {
  return {
    remaining: $('hud-remaining'),
    found: $('hud-found'),
    level: $('hud-level'),
    score: $('hud-score'),
    timerBar: $('timer-bar-fill'),
    timerText: $('hud-timer'),
    hintBtn: $('hint-btn'),
    restartBtn: $('restart-btn'),
    overlay: $('overlay'),
    overlayCard: $('overlay-card'),
    toast: $('toast'),
  };
}

/**
 * Refresh every HUD readout from game state. The timer bar shifts from
 * teal to amber to red as time drains, and pulses under ten seconds.
 */
export function updateHud(hud, state) {
  const remaining = state.differences.filter((d) => !d.found).length;
  hud.remaining.textContent = String(remaining);
  hud.remaining.parentElement.classList.toggle('urgent', remaining <= 2 && state.phase === 'playing');
  hud.found.textContent = `${state.differences.length - remaining} / ${state.differences.length} found`;
  hud.level.textContent = state.setName;
  hud.score.textContent = `Score ${state.score}`;
  const frac = Math.max(0, Math.min(1, state.timeLeft / state.timeTotal));
  hud.timerBar.style.width = `${frac * 100}%`;
  hud.timerBar.style.background =
    frac > 0.45 ? 'linear-gradient(90deg,#06d6a0,#7bf1a8)'
    : frac > 0.2 ? 'linear-gradient(90deg,#ffb703,#ffd60a)'
    : 'linear-gradient(90deg,#ef476f,#ff5964)';
  const secs = Math.max(0, Math.ceil(state.timeLeft));
  hud.timerText.textContent = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  hud.timerText.classList.toggle('urgent', state.timeLeft <= 10 && state.phase === 'playing');
  hud.hintBtn.textContent = `Hint (${state.hintsLeft}) · −3s`;
  hud.hintBtn.disabled = state.hintsLeft <= 0 || state.phase !== 'playing';
}

/** Small floating message ("−5s", "+100", "Nice!") that fades itself out. */
export function showToast(hud, text, kind = '') {
  hud.toast.textContent = text;
  hud.toast.className = `show ${kind}`;
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => { hud.toast.className = ''; }, 1100);
}

function statRow(label, value) {
  return `<div class="stat"><span>${label}</span><strong>${value}</strong></div>`;
}

/**
 * Show an overlay card. `kind` is title | setwin | gameover | final.
 * Buttons call back into main via the handlers object.
 */
export function showOverlay(hud, kind, data, handlers) {
  const card = hud.overlayCard;
  if (kind === 'title') {
    card.innerHTML = `
      <div class="kicker">A SPOT-THE-DIFFERENCE HARBOR</div>
      <h1>Twin Harbors</h1>
      <p class="lede">Two dusk harbors, almost twins. Tap every place the
      right-hand harbor disagrees with the left — a lantern recolored, a
      bird gone, a boat that flipped its sail.</p>
      <div class="rules">
        <div><strong>Tap</strong> either picture to mark a difference</div>
        <div><strong>Wrong tap</strong> costs 5 seconds</div>
        <div><strong>Hint</strong> pulses near one hiding spot, costs 3 seconds</div>
        <div><strong>Keys</strong> arrows move, Tab switches harbor, Enter marks</div>
      </div>
      <button class="primary" id="ov-start">Start Set 1 · 7 differences</button>
      <p class="fine">Three sets: 7, then 10, then 12 ever-subtler changes.</p>`;
    $('ov-start').addEventListener('click', handlers.onStart);
  } else if (kind === 'setwin') {
    card.innerHTML = `
      <div class="kicker">${data.setName.toUpperCase()} COMPLETE</div>
      <h1>Harbor matched!</h1>
      <div class="stats">
        ${statRow('Time to spare', `${Math.ceil(data.timeLeft)}s`)}
        ${statRow('Accuracy', `${data.accuracy}%`)}
        ${statRow('Time bonus', `+${data.bonus}`)}
        ${statRow('Score', data.score)}
      </div>
      <p class="fine">Hiding this time: ${data.labels.join(' · ')}</p>
      <button class="primary" id="ov-next">Next: ${data.nextName}</button>`;
    $('ov-next').addEventListener('click', handlers.onNext);
  } else if (kind === 'gameover') {
    card.innerHTML = `
      <div class="kicker">THE LANTERNS WENT OUT</div>
      <h1>Time's up</h1>
      <p class="lede">${data.remaining} difference${data.remaining === 1 ? '' : 's'}
      still hiding in ${data.setName}.</p>
      <div class="stats">
        ${statRow('Found', `${data.found} / ${data.total}`)}
        ${statRow('Accuracy', `${data.accuracy}%`)}
        ${statRow('Score', data.score)}
      </div>
      <button class="primary" id="ov-retry">Retry this set</button>
      <button class="ghost" id="ov-restart">Back to title</button>`;
    $('ov-retry').addEventListener('click', handlers.onRetry);
    $('ov-restart').addEventListener('click', handlers.onTitle);
  } else if (kind === 'final') {
    card.innerHTML = `
      <div class="kicker">ALL THREE SETS CLEAR</div>
      <h1>Harbor master!</h1>
      <p class="lede">Every lantern, bird, and boat accounted for across
      both twins, three dusks in a row.</p>
      <div class="stats">
        ${statRow('Final score', data.score)}
        ${statRow('Overall accuracy', `${data.accuracy}%`)}
        ${statRow('Differences found', data.found)}
      </div>
      <button class="primary" id="ov-again">Play again</button>`;
    $('ov-again').addEventListener('click', handlers.onTitle);
  }
  hud.overlay.classList.add('visible');
}

/** Hide the overlay card (gameplay). */
export function hideOverlay(hud) {
  hud.overlay.classList.remove('visible');
}
