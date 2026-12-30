import { CARDS, PIG, shuffled } from './deck.js';

// The card game Must notsu, a cousin of Must Peeter: pairs are laid down, and whoever keeps the pig has lost.
// Players sit clockwise, and each draws from the one before. `next` says who draws from whom; `draw` returns what happened.
export class BlackPig {
  constructor({ players = 4, random = Math.random } = {}) {
    this.random = random;
    this.hands = Array.from({ length: players }, () => []);
    const first = Math.floor(random() * players);
    shuffled([...CARDS, PIG], random).forEach((card, i) => this.hands[(first + i) % players].push(card));
    this.dealt = this.hands.map((hand) => [...hand]);
    this.loser = null;
    this.isOver = false;
    this.events = [];
    this.hands.forEach((_, player) => this.layPairs(player));
    this.pairedAtOnce = this.happened();
    this.next = this.turnOf(this.isIn(first) ? first : this.neighbour(first, 1));
  }

  isIn(player) {
    return this.hands[player].length > 0;
  }

  neighbour(player, step) {
    const { length } = this.hands;
    let other = (player + step + length) % length;
    while (!this.isIn(other) && other !== player) other = (other + step + length) % length;
    return other;
  }

  turnOf(player) {
    return { player, from: this.neighbour(player, -1) };
  }

  happened() {
    return this.events.splice(0);
  }

  layPairs(player) {
    const waiting = new Map();
    for (const card of [...this.hands[player]]) {
      const partner = card === PIG ? null : waiting.get(card.rank);
      if (!partner) {
        waiting.set(card.rank, card);
        continue;
      }
      waiting.delete(card.rank);
      this.hands[player] = this.hands[player].filter((held) => held !== card && held !== partner);
      this.events.push({ what: 'pair', player, cards: [partner, card] });
    }
  }

  draw(card) {
    const { player, from } = this.next;
    const giver = this.hands[from];
    if (!giver.includes(card)) throw new Error('That card is not on offer');
    giver.splice(giver.indexOf(card), 1);
    this.hands[player].push(card);
    this.events.push({ what: 'drawn', player, from, card });
    this.layPairs(player);
    for (const one of [player, from]) if (!this.isIn(one)) this.events.push({ what: 'out', player: one });

    const left = this.hands.flatMap((hand, i) => (hand.length ? [i] : []));
    if (left.length < 2) {
      this.isOver = true;
      [this.loser] = left;
      this.next = null;
    } else this.next = this.turnOf(this.neighbour(player, 1));
    return this.happened();
  }

  // Which card a villager takes. One that is pushed up is a gift to whoever trusts, and a trap to everybody else.
  advise(raised = null, trust = 0) {
    const hand = this.hands[this.next.from];
    if (raised && this.random() < trust) return raised;
    const others = hand.filter((card) => card !== raised);
    const choice = others.length ? others : hand;
    return choice[Math.floor(this.random() * choice.length)];
  }
}
