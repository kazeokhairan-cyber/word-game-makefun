// The board: a 5x5 grid of letter tiles. Spelling a word clears its tiles;
// the letters above cascade down and fresh letters drop in from the top.
import { BOARD_SIZE } from './config.js';
import { LETTER_BAG, WORDS } from './words.js';

/** Draw one letter from the weighted bag. */
export function drawLetter(random) {
  return LETTER_BAG[Math.floor(random() * LETTER_BAG.length)];
}

export function createBoard(random) {
  let tiles;
  // Re-deal until the board holds at least one spellable word, so every
  // round starts playable.
  do {
    tiles = [];
    for (let row = 0; row < BOARD_SIZE; row += 1) {
      for (let col = 0; col < BOARD_SIZE; col += 1) {
        tiles.push({ row, col, letter: drawLetter(random), id: row * BOARD_SIZE + col, fresh: false });
      }
    }
  } while (!hasSpellableWord(tiles));
  return { tiles, nextId: BOARD_SIZE * BOARD_SIZE };
}

export function tileAt(board, row, col) {
  return board.tiles.find((t) => t.row === row && t.col === col) ?? null;
}

/** Tiles touching (row, col), diagonals included. */
export function neighbours(board, row, col) {
  const found = [];
  for (let r = row - 1; r <= row + 1; r += 1) {
    for (let c = col - 1; c <= col + 1; c += 1) {
      if (r === row && c === col) continue;
      const tile = tileAt(board, r, c);
      if (tile) found.push(tile);
    }
  }
  return found;
}

/**
 * Remove the tiles of a spelled word, cascade the letters above down and
 * drop fresh letters in at the top. Returns the fresh tiles, for animation.
 */
export function clearTiles(board, random, tilesToClear) {
  const gone = new Set(tilesToClear.map((t) => t.id));
  const fresh = [];
  for (let col = 0; col < BOARD_SIZE; col += 1) {
    const kept = [];
    for (let row = BOARD_SIZE - 1; row >= 0; row -= 1) {
      const tile = tileAt(board, row, col);
      if (tile && !gone.has(tile.id)) kept.push(tile);
    }
    let row = BOARD_SIZE - 1;
    for (const tile of kept) {
      tile.row = row;
      row -= 1;
    }
    while (row >= 0) {
      const tile = { row, col, letter: drawLetter(random), id: board.nextId, fresh: true };
      board.nextId += 1;
      board.tiles.push(tile);
      fresh.push(tile);
      row -= 1;
    }
  }
  board.tiles = board.tiles.filter((t) => !gone.has(t.id));
  return fresh;
}

/** Depth-first search for any dictionary word the board can spell. */
export function hasSpellableWord(tiles) {
  const byId = new Map(tiles.map((t) => [t.id, t]));
  const word = [];
  const used = new Set();
  const prefixes = new Set();
  for (const w of WORDS) {
    for (let i = 1; i < w.length; i += 1) prefixes.add(w.slice(0, i));
  }
  function walk(tile) {
    word.push(tile.letter.toLowerCase());
    used.add(tile.id);
    const spelled = word.join('');
    if (spelled.length >= 3 && WORDS.has(spelled)) return true;
    if (spelled.length < 8 && prefixes.has(spelled)) {
      for (let r = tile.row - 1; r <= tile.row + 1; r += 1) {
        for (let c = tile.col - 1; c <= tile.col + 1; c += 1) {
          const next = tiles.find((t) => t.row === r && t.col === c);
          if (next && !used.has(next.id) && walk(next)) return true;
        }
      }
    }
    word.pop();
    used.delete(tile.id);
    return false;
  }
  for (const tile of tiles) {
    if (walk(tile)) return true;
  }
  return false;
}

/** Every dictionary word this board can spell, longest first (for the autopilot). */
export function findWordsOnBoard(tiles) {
  const found = new Set();
  const prefixes = new Set();
  for (const w of WORDS) {
    for (let i = 1; i < w.length; i += 1) prefixes.add(w.slice(0, i));
  }
  const word = [];
  const used = new Set();
  function walk(tile) {
    word.push(tile.letter.toLowerCase());
    used.add(tile.id);
    const spelled = word.join('');
    if (spelled.length >= 3 && WORDS.has(spelled)) found.add(spelled);
    if (spelled.length < 8 && prefixes.has(spelled)) {
      for (let r = tile.row - 1; r <= tile.row + 1; r += 1) {
        for (let c = tile.col - 1; c <= tile.col + 1; c += 1) {
          const next = tiles.find((t) => t.row === r && t.col === c);
          if (next && !used.has(next.id)) walk(next);
        }
      }
    }
    word.pop();
    used.delete(tile.id);
  }
  for (const tile of tiles) walk(tile);
  return [...found].sort((a, b) => b.length - a.length || a.localeCompare(b));
}

/** The tile path spelling `word` on this board, or null when it cannot be spelled. */
export function pathForWord(tiles, word) {
  const letters = word.toUpperCase().split('');
  const used = new Set();
  const path = [];
  function walk(tile, index) {
    if (tile.letter !== letters[index]) return false;
    used.add(tile.id);
    path.push(tile);
    if (index === letters.length - 1) return true;
    for (let r = tile.row - 1; r <= tile.row + 1; r += 1) {
      for (let c = tile.col - 1; c <= tile.col + 1; c += 1) {
        const next = tiles.find((t) => t.row === r && t.col === c);
        if (next && !used.has(next.id) && walk(next, index + 1)) return true;
      }
    }
    used.delete(tile.id);
    path.pop();
    return false;
  }
  for (const tile of tiles) {
    if (walk(tile, 0)) return path;
  }
  return null;
}
