// The renderer: builds the page's DOM once and repaints the board, the HUD
// and the word list from the game state. Screens: title, play, game over.
import { BOARD_SIZE } from './config.js';
import { letterPoints } from './scoring.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

export function createRenderer(root, callbacks) {
  root.innerHTML = `
    <header class="hud">
      <div class="brand">LETTERFALL</div>
      <div class="hud-stats">
        <div class="stat"><span class="label">SCORE</span><span class="value" id="score">0</span></div>
        <div class="stat"><span class="label">BEST</span><span class="value" id="best">0</span></div>
        <div class="stat"><span class="label">TIME</span><span class="value" id="time">1:30</span></div>
        <div class="stat"><span class="label">WORDS</span><span class="value" id="count">0</span></div>
      </div>
    </header>
    <div class="timer-bar"><div class="timer-fill" id="timer-fill"></div></div>
    <main class="layout">
      <section class="board-wrap">
        <div class="board" id="board" aria-label="Letter board"></div>
        <div class="word-bar">
          <div class="current-word" id="current-word"><span class="placeholder">Trace letters to spell a word…</span></div>
          <button class="btn btn-submit" id="btn-submit">SPELL IT ⏎</button>
          <button class="btn btn-clear" id="btn-clear">CLEAR ✕</button>
        </div>
        <div class="message" id="message" role="status"></div>
      </section>
      <aside class="side">
        <div class="panel chain-panel">
          <div class="chain-label">CHAIN <span id="chain">×1</span></div>
          <div class="chain-note" id="chain-note">Spell fast to raise your chain — each word within 8s adds ×1, up to ×5.</div>
        </div>
        <div class="panel">
          <h2>WORDS FOUND</h2>
          <ol class="found" id="found"></ol>
          <div class="found-empty" id="found-empty">No words yet — your first word starts the chain.</div>
        </div>
        <div class="panel twist">
          <h2>THE TWIST</h2>
          <p>Every word you spell <b>clears its tiles</b>. The letters above <b>cascade down</b> and fresh letters drop in — long words open big gaps, and big gaps rain new chances. Chain words fast for up to ×5 points.</p>
        </div>
      </aside>
    </main>
    <div class="overlay" id="overlay-title">
      <div class="card">
        <h1>LETTERFALL</h1>
        <p class="tagline">Words that drop. Points that climb.</p>
        <h2>HOW TO PLAY</h2>
        <ul>
          <li><b>Trace</b> a word: drag across touching letters — sideways, up, down or diagonal.</li>
          <li>Words need <b>3+ letters</b> and must be real English words. Release (or press SPELL IT) to play it.</li>
          <li><b>The cascade:</b> spelled letters vanish, the letters above fall down, fresh letters drop in.</li>
          <li><b>Score:</b> letter values × length bonus × chain. Spell again within 8 seconds to grow the chain up to ×5.</li>
          <li>You have <b>90 seconds</b>. Find as many words as you can — the best word wins bragging rights.</li>
        </ul>
        <p class="controls">Mouse: drag to trace · <b>Enter</b> spell · <b>Esc</b> clear · <b>P</b> pause</p>
        <button class="btn btn-big" id="btn-start">▶ &nbsp;START PLAYING</button>
      </div>
    </div>
    <div class="overlay hidden" id="overlay-over">
      <div class="card">
        <h1>TIME'S UP!</h1>
        <p class="tagline" id="over-summary"></p>
        <div class="over-stats">
          <div class="stat"><span class="label">SCORE</span><span class="value" id="over-score">0</span></div>
          <div class="stat"><span class="label">WORDS</span><span class="value" id="over-count">0</span></div>
          <div class="stat"><span class="label">BEST WORD</span><span class="value" id="over-best-word">—</span></div>
        </div>
        <h2>YOUR WORDS</h2>
        <ol class="found over-found" id="over-found"></ol>
        <button class="btn btn-big" id="btn-again">↻ &nbsp;PLAY AGAIN</button>
      </div>
    </div>
    <div class="overlay hidden" id="overlay-pause">
      <div class="card"><h1>PAUSED</h1><p class="tagline">Take a breath — the letters wait.</p>
      <button class="btn btn-big" id="btn-resume">▶ &nbsp;RESUME</button></div>
    </div>`;

  const boardEl = root.querySelector('#board');
  const tiles = new Map();
  for (let row = 0; row < BOARD_SIZE; row += 1) {
    for (let col = 0; col < BOARD_SIZE; col += 1) {
      const tile = document.createElement('div');
      tile.className = 'tile';
      tile.dataset.row = String(row);
      tile.dataset.col = String(col);
      boardEl.appendChild(tile);
      tiles.set(`${row},${col}`, tile);
    }
  }

  const els = {
    score: root.querySelector('#score'),
    best: root.querySelector('#best'),
    time: root.querySelector('#time'),
    count: root.querySelector('#count'),
    timerFill: root.querySelector('#timer-fill'),
    currentWord: root.querySelector('#current-word'),
    message: root.querySelector('#message'),
    chain: root.querySelector('#chain'),
    found: root.querySelector('#found'),
    foundEmpty: root.querySelector('#found-empty'),
    overlayTitle: root.querySelector('#overlay-title'),
    overlayOver: root.querySelector('#overlay-over'),
    overlayPause: root.querySelector('#overlay-pause'),
    overSummary: root.querySelector('#over-summary'),
    overScore: root.querySelector('#over-score'),
    overCount: root.querySelector('#over-count'),
    overBestWord: root.querySelector('#over-best-word'),
    overFound: root.querySelector('#over-found'),
  };

  root.querySelector('#btn-start').addEventListener('click', () => callbacks.onStart());
  root.querySelector('#btn-again').addEventListener('click', () => callbacks.onStart());
  root.querySelector('#btn-resume').addEventListener('click', () => callbacks.onResume());
  root.querySelector('#btn-submit').addEventListener('click', () => callbacks.onSubmit());
  root.querySelector('#btn-clear').addEventListener('click', () => callbacks.onClear());

  function paintBoard(state) {
    for (const tile of state.board.tiles) {
      const el = tiles.get(`${tile.row},${tile.col}`);
      if (!el) continue;
      el.textContent = tile.letter;
      el.dataset.letter = tile.letter;
      const value = letterPoints(tile.letter);
      el.setAttribute('data-value', String(value));
      el.classList.toggle('fresh', !!tile.fresh);
      el.classList.toggle('selected', state.selection.some((s) => s.id === tile.id));
    }
    // Highlight the traced path in order.
    state.selection.forEach((tile, index) => {
      const el = tiles.get(`${tile.row},${tile.col}`);
      if (el) el.style.setProperty('--order', `"${index + 1}"`);
    });
  }

  function paintHud(state) {
    els.score.textContent = String(state.score);
    els.best.textContent = String(state.best);
    const seconds = Math.max(0, Math.ceil(state.timeLeft));
    els.time.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    els.count.textContent = String(state.found.length);
    els.timerFill.style.width = `${(state.timeLeft / 90) * 100}%`;
    els.chain.textContent = `×${Math.min(state.chain, 5)}`;
    const word = state.selection.map((t) => t.letter).join('');
    els.currentWord.innerHTML = word
      ? `<span class="word">${word}</span><span class="word-points">${word.length >= 3 ? '— press SPELL IT or release' : `— ${3 - word.length} more letter${3 - word.length === 1 ? '' : 's'} needed`}</span>`
      : '<span class="placeholder">Trace letters to spell a word…</span>';
    els.message.textContent = state.message;
    els.message.classList.toggle('show', !!state.message);
  }

  function paintFound(state) {
    els.found.innerHTML = '';
    els.foundEmpty.style.display = state.found.length ? 'none' : '';
    for (const entry of [...state.found].reverse()) {
      const li = document.createElement('li');
      li.innerHTML = `<span class="found-word">${entry.word}</span><span class="found-points">+${entry.points}</span>`;
      els.found.appendChild(li);
    }
  }

  function show(screen) {
    els.overlayTitle.classList.toggle('hidden', screen !== SCREEN_TITLE);
    els.overlayOver.classList.toggle('hidden', screen !== SCREEN_OVER);
    els.overlayPause.classList.toggle('hidden', screen !== 'paused');
    root.classList.toggle('playing', screen === SCREEN_PLAY);
  }

  function paintOver(state) {
    els.overSummary.textContent = state.score >= state.best && state.score > 0
      ? `New best score! ${state.found.length} words in 90 seconds.`
      : `${state.found.length} words in 90 seconds — can you beat ${state.best}?`;
    els.overScore.textContent = String(state.score);
    els.overCount.textContent = String(state.found.length);
    els.overBestWord.textContent = state.bestWord ? `${state.bestWord.word} (+${state.bestWord.points})` : '—';
    els.overFound.innerHTML = '';
    for (const entry of [...state.found].sort((a, b) => b.points - a.points)) {
      const li = document.createElement('li');
      li.innerHTML = `<span class="found-word">${entry.word}</span><span class="found-points">+${entry.points}</span>`;
      els.overFound.appendChild(li);
    }
  }

  return {
    boardEl,
    draw(state) {
      paintBoard(state);
      paintHud(state);
      paintFound(state);
      if (state.screen === SCREEN_OVER) paintOver(state);
      show(state.screen);
    },
  };
}
