export const SUITS = ['ärtu', 'ruutu', 'risti', 'pada'];
export const RANKS = [6, 7, 8, 9, 10, 11, 12, 13, 14];
export const CARDS = SUITS.flatMap((_, suit) => RANKS.map((rank) => ({ suit, rank })));

// The one card without a partner.
export const PIG = { suit: null, rank: null };

export function shuffled(cards, random) {
  const pack = [...cards];
  for (let i = pack.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pack[i], pack[j]] = [pack[j], pack[i]];
  }
  return pack;
}
