// LETTERFALL boot: state machine (title -> play -> over), the 90-second
// clock, word submission and the cascade. ?seed=N fixes the board;
// ?shot=start|play|end stages that scene for a screenshot instead of play.
import { BEST_KEY, CHAIN_WINDOW_SECONDS, MIN_WORD, ROUND_SECONDS } from './config.js';
import { createRandom } from './random.js';
import { clearTiles, createBoard, neighbours, pathForWord, tileAt } from './board.js';
import { WORDS } from './words.js';
import { wordPoints } from './scoring.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const random = createRandom(seed);

const root = document.getElementById('app');
const state = {
  screen: SCREEN_TITLE,
  board: createBoard(random),
  score: 0,
  best: readBest(),
  timeLeft: ROUND_SECONDS,
  chain: 1,
  lastWordAt: 0,
  found: [],
  bestWord: null,
  selection: [],
  message: '',
  paused: false,
};
let elapsed = 0;
let lastTick = 0;
let messageTimer = 0;

const renderer = createRenderer(root, {
  onStart: () => startRound(),
  onResume: () => resume(),
  onSubmit: () => submitWord(),
  onClear: () => clearSelection(),
});

createInput(renderer.boardEl, {
  onPick: (pos) => pickTile(pos),
  onRelease: () => submitWord(),
  onCancel: () => clearSelection(),
  onSubmit: () => submitWord(),
  onClear: () => clearSelection(),
  onPause: () => togglePause(),
});

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

function startRound() {
  state.board = createBoard(random);
  state.score = 0;
  state.timeLeft = ROUND_SECONDS;
  state.chain = 1;
  state.lastWordAt = 0;
  state.found = [];
  state.bestWord = null;
  state.selection = [];
  state.message = '';
  state.screen = SCREEN_PLAY;
  state.paused = false;
  elapsed = 0;
  lastTick = performance.now();
  renderer.draw(state);
}

function resume() {
  state.paused = false;
  state.screen = SCREEN_PLAY;
  lastTick = performance.now();
  renderer.draw(state);
}

function togglePause() {
  if (state.screen !== SCREEN_PLAY || state.paused) return;
  state.paused = true;
  state.screen = 'paused';
  renderer.draw(state);
}

function pickTile(pos) {
  if (state.screen !== SCREEN_PLAY || state.paused) return;
  const tile = tileAt(state.board, pos.row, pos.col);
  if (!tile) return;
  const last = state.selection[state.selection.length - 1];
  if (last && last.id === tile.id) {
    // Backtrack: tapping the last tile again unselects it.
    state.selection.pop();
  } else if (!state.selection.some((t) => t.id === tile.id)) {
    if (!last || neighbours(state.board, last.row, last.col).some((t) => t.id === tile.id)) {
      state.selection.push(tile);
    }
  }
  state.message = '';
  renderer.draw(state);
}

function clearSelection() {
  state.selection = [];
  renderer.draw(state);
}

function flash(message) {
  state.message = message;
  messageTimer = 1.6;
  renderer.draw(state);
}

function submitWord() {
  if (state.screen !== SCREEN_PLAY || state.paused) return;
  const word = state.selection.map((t) => t.letter).join('').toLowerCase();
  if (word.length < MIN_WORD) {
    clearSelection();
    return;
  }
  if (state.found.some((f) => f.word === word)) {
    flash(`“${word.toUpperCase()}” already found — try another!`);
    clearSelection();
    return;
  }
  if (!WORDS.has(word)) {
    flash(`“${word.toUpperCase()}” is not in the word list.`);
    clearSelection();
    return;
  }
  const now = elapsed;
  state.chain = now - state.lastWordAt <= CHAIN_WINDOW_SECONDS ? state.chain + 1 : 1;
  state.lastWordAt = now;
  const points = wordPoints(word, state.chain);
  state.score += points;
  if (state.score > state.best) {
    state.best = state.score;
    saveBest(state.best);
  }
  const entry = { word: word.toUpperCase(), points };
  state.found.push(entry);
  if (!state.bestWord || points > state.bestWord.points) state.bestWord = entry;
  flash(`+${points} — “${entry.word}”${state.chain > 1 ? ` · chain ×${Math.min(state.chain, 5)}!` : ''}`);
  const spelled = [...state.selection];
  state.selection = [];
  const fresh = clearTiles(state.board, random, spelled);
  setTimeout(() => {
    for (const tile of fresh) tile.fresh = false;
    renderer.draw(state);
  }, 450);
  renderer.draw(state);
}

function endRound() {
  state.screen = SCREEN_OVER;
  state.selection = [];
  renderer.draw(state);
}

function tick(now) {
  if (state.screen === SCREEN_PLAY && !state.paused) {
    const delta = Math.min((now - lastTick) / 1000, 0.25);
    elapsed += delta;
    state.timeLeft = Math.max(0, ROUND_SECONDS - elapsed);
    if (messageTimer > 0) {
      messageTimer -= delta;
      if (messageTimer <= 0) {
        state.message = '';
      }
    }
    if (state.timeLeft <= 0) endRound();
    else renderer.draw(state);
  }
  lastTick = now;
  requestAnimationFrame(tick);
}

if (shot) {
  // Screenshot mode: stage the scene, paint it, and signal readiness.
  const scene = stageShot(shot, state, random);
  Object.assign(state, scene);
  renderer.draw(state);
  requestAnimationFrame(() => {
    renderer.draw(state);
    window.__shotReady = true;
  });
} else {
  renderer.draw(state);
  requestAnimationFrame(tick);
}
