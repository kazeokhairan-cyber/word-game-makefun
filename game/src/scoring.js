// Scoring: letter values times a length bonus times the chain multiplier.
// Quick chains pay more, so fast play beats slow play.
import { LETTER_VALUES } from './words.js';

export function letterPoints(letter) {
  return LETTER_VALUES[letter] ?? 1;
}

export function lengthBonus(word) {
  if (word.length <= 3) return 1;
  if (word.length === 4) return 1.5;
  if (word.length === 5) return 2;
  return 2.5;
}

export function wordPoints(word, chain) {
  let sum = 0;
  for (const letter of word.toUpperCase()) sum += letterPoints(letter);
  return Math.round(sum * lengthBonus(word) * Math.min(chain, 5));
}
