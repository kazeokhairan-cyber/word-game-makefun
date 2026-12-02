// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh board: the autopilot finds real words on the
// board, spells them, and lets the cascade refill the tiles, so every frame
// is what a short game really looks like and the same seed always gives the
// same frame.
import { ROUND_SECONDS } from './config.js';
import { clearTiles, createBoard, findWordsOnBoard, pathForWord } from './board.js';
import { wordPoints } from './scoring.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Spell `word` on the state for real: score it, clear its tiles, cascade. */
function playWord(state, random, word) {
  const path = pathForWord(state.board.tiles, word);
  if (!path) return false;
  state.chain = state.found.length === 0 ? 1 : state.chain + 1;
  const points = wordPoints(word, state.chain);
  state.score += points;
  const entry = { word: word.toUpperCase(), points };
  state.found.push(entry);
  if (!state.bestWord || points > state.bestWord.points) state.bestWord = entry;
  clearTiles(state.board, random, path);
  return true;
}

/** Play up to `count` words the board offers, longest first. */
function playSome(state, random, count) {
  for (let i = 0; i < count; i += 1) {
    const options = findWordsOnBoard(state.board.tiles).filter((w) => w.length >= 4);
    if (options.length === 0) break;
    if (!playWord(state, random, options[0])) break;
  }
}

export function stageShot(name, state, random) {
  state.board = createBoard(random);
  state.score = 0;
  state.chain = 1;
  state.found = [];
  state.bestWord = null;
  state.selection = [];
  state.message = '';
  state.best = Math.max(state.best, 0);

  if (name !== 'play' && name !== 'end') {
    return { screen: SCREEN_TITLE, timeLeft: ROUND_SECONDS };
  }

  if (name === 'play') {
    playSome(state, random, 3);
    // Leave a word mid-trace so the shot shows the game in progress.
    const options = findWordsOnBoard(state.board.tiles).filter((w) => w.length >= 4);
    if (options.length > 0) {
      const path = pathForWord(state.board.tiles, options[0]);
      if (path) state.selection = path.slice(0, 4);
    }
    state.message = state.found.length > 0 ? `+${state.found[state.found.length - 1].points} — “${state.found[state.found.length - 1].word}” · chain ×${Math.min(state.chain, 5)}!` : '';
    return { screen: SCREEN_PLAY, timeLeft: 58 };
  }

  // end: a few words, then the clock runs out (5 fit the results card).
  playSome(state, random, 5);
  state.best = Math.max(state.best, state.score);
  return { screen: SCREEN_OVER, timeLeft: 0 };
}
