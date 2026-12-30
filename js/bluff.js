import { CARDS, shuffled } from './deck.js';

export const AT_MOST = 4;
const HAND = 9;
const OF_A_KIND = 4;

// The card game Usun, ei usu: cards go down on their faces with a claim, and the next one adds to it or does not believe it.
// Whoever is wrong picks up the pile. It ends when somebody gets rid of everything, and most cards lose.
export class Bluff {
  constructor({ players = 4, random = Math.random } = {}) {
    this.random = random;
    const pack = shuffled(CARDS, random);
    this.hands = Array.from({ length: players }, () => pack.splice(0, HAND));
    this.dealt = this.hands.map((hand) => [...hand]);
    this.pile = [];
    this.claim = null;
    this.last = null;
    this.loser = null;
    this.isOver = false;
    this.events = [];
    this.hands.forEach((_, player) => this.layFours(player));
    this.asideAtOnce = this.happened();
    this.next = Math.floor(random() * players);
  }

  after(player) {
    return (player + 1) % this.hands.length;
  }

  happened() {
    return this.events.splice(0);
  }

  // Somebody has laid down their last cards. They can only be believed or not.
  get isLastWord() {
    return this.last !== null && !this.hands[this.last.player].length;
  }

  lay(cards, claim = this.claim) {
    const player = this.next;
    if (this.isLastWord || !cards.length || cards.length > AT_MOST || cards.some((card) => !this.hands[player].includes(card)) || (this.claim && claim !== this.claim)) throw new Error('Those cards cannot be laid down now');
    this.hands[player] = this.hands[player].filter((card) => !cards.includes(card));
    this.pile.push(...cards);
    this.claim = claim;
    this.last = { player, cards: [...cards], isLie: cards.some(({ rank }) => rank !== claim) };
    this.events.push({ what: 'laid', player, cards, claim });
    this.next = this.after(player);
    return this.happened();
  }

  doubt() {
    const { last, next: doubter, claim } = this;
    const taker = last.isLie ? last.player : doubter;
    this.events.push({ what: 'doubted', player: doubter, against: last.player, cards: last.cards, claim, isLie: last.isLie });
    this.hands[taker].push(...this.pile);
    this.events.push({ what: 'taken', player: taker, cards: this.pile });
    this.layFours(taker);
    Object.assign(this, { pile: [], claim: null, last: null });
    this.next = taker === doubter ? last.player : doubter;
    this.endIfSomebodyIsOut();
    return this.happened();
  }

  believe() {
    this.endIfSomebodyIsOut();
    return this.happened();
  }

  layFours(player) {
    const hand = this.hands[player];
    for (const rank of new Set(hand.map((card) => card.rank))) {
      const four = hand.filter((card) => card.rank === rank);
      if (four.length < OF_A_KIND) continue;
      this.hands[player] = this.hands[player].filter((card) => card.rank !== rank);
      this.events.push({ what: 'four', player, cards: four });
    }
  }

  endIfSomebodyIsOut() {
    const counts = this.hands.map(({ length }) => length);
    if (Math.min(...counts) > 0) return;
    const most = Math.max(...counts);
    this.isOver = true;
    this.next = null;
    this.loser = counts.indexOf(most) === counts.lastIndexOf(most) ? counts.indexOf(most) : null;
  }

  howMany(player, rank) {
    return this.hands[player].filter((card) => card.rank === rank).length;
  }

  // What a villager does: { cards, claim } to lay down, or null for not believing it. `doubts` and `lies` say what they are like.
  advise({ doubts, lies }) {
    const player = this.next;
    const hand = this.hands[player];
    const { last, claim, random } = this;
    if (last && random() < this.suspicion(player, doubts)) return null;
    if (this.isLastWord) return { cards: [] };

    const byRank = Map.groupBy(hand, ({ rank }) => rank);
    const [fewest, most] = [(a, b) => a.length - b.length, (a, b) => b.length - a.length];
    const named = claim ?? [...byRank.values()].sort(most)[0][0].rank;
    const honest = byRank.get(named) ?? [];
    const others = [...byRank.values()].filter(([{ rank }]) => rank !== named).sort(fewest).flat();
    if (!honest.length) return { cards: others.slice(0, random() < lies ? 2 : 1), claim: named };
    const smuggled = honest.length < AT_MOST - 1 && random() < lies ? others.slice(0, 1) : [];
    return { cards: [...honest, ...smuggled], claim: named };
  }

  suspicion(player, doubts) {
    const { last, claim, pile } = this;
    const mine = this.howMany(player, claim);
    if (mine + last.cards.length > OF_A_KIND) return 0.96;
    if (this.isLastWord) return 0.80;
    const claimedTooMany = mine + pile.length > OF_A_KIND ? 0.30 : 0;
    const wouldHaveToLie = mine ? 0 : 0.12;
    return Math.min(0.9, doubts + claimedTooMany + wouldHaveToLie + 0.08 * (last.cards.length - 1));
  }
}
