// LETTERFALL: trace words on a 5x5 board of falling letters.
// Every word you spell clears its tiles; the letters above cascade down
// and fresh letters drop in. 90 seconds a round. Longer words and quick
// chains pay more.
export const BOARD_SIZE = 5;
export const ROUND_SECONDS = 90;
export const MIN_WORD = 3;
export const MAX_WORD = 8;
/** Seconds between accepted words before the chain multiplier resets. */
export const CHAIN_WINDOW_SECONDS = 8;
export const BEST_KEY = 'letterfall-best';
