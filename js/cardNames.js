import { SUITS } from './deck.js';

const MARKS = ['♥', '♦', '♣', '♠'];
const ENGLISH_SUITS = ['hearts', 'diamonds', 'clubs', 'spades'];

// A rank as one says it: one of them, a number of them, all of them, some of them, and in English one and several.
const RANK_WORDS = {
  6: ['kuus', 'kuut', 'kuued', 'kuusi', 'six', 'sixes'],
  7: ['seitse', 'seitset', 'seitsmed', 'seitsmeid', 'seven', 'sevens'],
  8: ['kaheksa', 'kaheksat', 'kaheksad', 'kaheksaid', 'eight', 'eights'],
  9: ['üheksa', 'üheksat', 'üheksad', 'üheksaid', 'nine', 'nines'],
  10: ['kümme', 'kümmet', 'kümned', 'kümneid', 'ten', 'tens'],
  11: ['soldat', 'soldatit', 'soldatid', 'soldateid', 'jack', 'jacks'],
  12: ['emand', 'emandat', 'emandad', 'emandaid', 'queen', 'queens'],
  13: ['kuningas', 'kuningat', 'kuningad', 'kuningaid', 'king', 'kings'],
  14: ['äss', 'ässa', 'ässad', 'ässi', 'ace', 'aces'],
};
const NUMBERS = [, ['üks', 'one'], ['kaks', 'two'], ['kolm', 'three'], ['neli', 'four']];

const LETTERS = { 11: 'S', 12: 'E', 13: 'K', 14: 'Ä' };
export const letterOf = (rank) => LETTERS[rank] ?? String(rank);
export const nameOf = ({ suit, rank }) => `${letterOf(rank)}${MARKS[suit]}\uFE0E`;
export const suitName = (suit) => [SUITS[suit], ENGLISH_SUITS[suit]];
export const spoken = ({ suit, rank }) => (suit === null ? 'the black pig' : `${RANK_WORDS[rank][4]} of ${ENGLISH_SUITS[suit]}`);

export function countOf(count, rank) {
  const [one, several, , , oneEnglish, severalEnglish] = RANK_WORDS[rank];
  const [estonian, english] = NUMBERS[count];
  return count === 1 ? [`${estonian} ${one}`, `${english} ${oneEnglish}`] : [`${estonian} ${several}`, `${english} ${severalEnglish}`];
}

export const rankNamed = (rank) => [RANK_WORDS[rank][2], RANK_WORDS[rank][5]];
export const someOf = (rank) => [RANK_WORDS[rank][3], RANK_WORDS[rank][5]];
export const capital = (text) => text[0].toUpperCase() + text.slice(1);
