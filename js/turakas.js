export const SUITS = ['ärtu', 'ruutu', 'risti', 'pada'];
export const RANKS = [6, 7, 8, 9, 10, 11, 12, 13, 14];
const HAND = 6;
const ATTACKS_AT_MOST = 6;
const HOLDS_BACK_FROM = 12;
const PACK_IS_LARGE = 8;
const TOO_DEAR = 11;

const shuffled = (cards, random) => {
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
};

// The card game Turakas, known elsewhere as Durak: no winners, only one who is left holding cards.
// Players sit clockwise. `next` says who is to do what; `play` and `pass` answer it and return what happened.
export class Turakas {
  constructor({ players = 4, random = Math.random } = {}) {
    this.random = random;
    this.pack = shuffled(SUITS.flatMap((_, suit) => RANKS.map((rank) => ({ suit, rank }))), random);
    this.hands = Array.from({ length: players }, () => this.pack.splice(0, HAND));
    this.trumpCard = this.pack[0];
    this.trump = this.trumpCard.suit;
    this.loser = null;
    this.isOver = false;
    this.events = [];
    this.beginBout(this.holderOfLowestTrump());
  }

  holderOfLowestTrump() {
    const lowest = this.hands.map((hand) => Math.min(...hand.filter(({ suit }) => suit === this.trump).map(({ rank }) => rank), Infinity));
    const best = Math.min(...lowest);
    return best < Infinity ? lowest.indexOf(best) : 0;
  }

  isIn(player) {
    return this.hands[player].length > 0;
  }

  after(player) {
    for (let step = 1; step <= this.hands.length; step++) {
      const other = (player + step) % this.hands.length;
      if (this.isIn(other)) return other;
    }
    return player;
  }

  beginBout(attacker) {
    this.table = [];
    this.attacker = attacker;
    this.defender = this.after(attacker);
    this.limit = Math.min(ATTACKS_AT_MOST, this.hands[this.defender].length);
    this.isTaking = false;
    this.next = { player: attacker, act: 'attack' };
  }

  get uncovered() {
    return this.table.find(({ cover }) => !cover);
  }

  beats(card, other) {
    return card.suit === other.suit ? card.rank > other.rank : card.suit === this.trump;
  }

  get playable() {
    const { player, act } = this.next;
    const hand = this.hands[player];
    if (act === 'attack') return [...hand];
    if (act === 'defend') return hand.filter((card) => this.beats(card, this.uncovered.attack));
    const ranks = new Set(this.table.flatMap(({ attack, cover }) => [attack.rank, cover?.rank]));
    return hand.filter(({ rank }) => ranks.has(rank));
  }

  tell(event) {
    this.events.push(event);
  }

  play(card) {
    const { player, act } = this.next;
    if (!this.playable.includes(card)) throw new Error('That card cannot be played now');
    this.hands[player].splice(this.hands[player].indexOf(card), 1);
    if (act === 'defend') {
      const pair = this.uncovered;
      pair.cover = card;
      this.tell({ what: 'cover', player, card, place: this.table.indexOf(pair) });
      this.askForMore();
    } else {
      this.table.push({ attack: card, cover: null, by: player });
      this.tell({ what: act, player, card, place: this.table.length - 1 });
      if (this.isTaking) this.askNext();
      else this.next = { player: this.defender, act: 'defend' };
    }
    return this.happened();
  }

  // The defender gives in, or an attacker has nothing to add.
  pass() {
    const { player, act } = this.next;
    if (act === 'attack') throw new Error('The attacker has to lead');
    if (act === 'defend') {
      this.isTaking = true;
      this.tell({ what: 'give in', player });
      this.askForMore();
    } else {
      this.asked.shift();
      this.askNext();
    }
    return this.happened();
  }

  happened() {
    return this.events.splice(0);
  }

  // The one who led may add first, then the others clockwise.
  askForMore() {
    this.asked = [];
    for (let player = this.attacker, i = 0; i < this.hands.length; i++, player = (player + 1) % this.hands.length) if (player !== this.defender) this.asked.push(player);
    this.askNext();
  }

  askNext() {
    while (this.asked.length) {
      this.next = { player: this.asked[0], act: 'add' };
      if (this.table.length < this.limit && this.playable.length) return;
      this.asked.shift();
    }
    this.endBout();
  }

  endBout() {
    const { attacker, defender, isTaking } = this;
    const cards = this.table.flatMap(({ attack, cover }) => (cover ? [attack, cover] : [attack]));
    if (isTaking) this.hands[defender].push(...cards);
    this.tell({ what: isTaking ? 'take' : 'beaten', player: defender, cards });
    this.table = [];

    const wasIn = this.hands.map((_, player) => player === attacker || player === defender || this.isIn(player));
    for (let i = 0, player = attacker; i < this.hands.length; i++, player = (player + 1) % this.hands.length) if (player !== defender) this.refill(player);
    this.refill(defender);
    this.hands.forEach((hand, player) => wasIn[player] && !hand.length && this.tell({ what: 'out', player }));

    const left = this.hands.flatMap((hand, player) => (hand.length ? [player] : []));
    if (left.length < 2) {
      this.isOver = true;
      this.loser = left[0] ?? null;
      this.next = null;
      this.tell({ what: 'over', player: this.loser });
      return;
    }
    this.beginBout(isTaking || !this.isIn(defender) ? this.after(defender) : defender);
  }

  refill(player) {
    if (!this.pack.length) return;
    const cards = [];
    while (this.pack.length && this.hands[player].length < HAND) {
      const card = this.pack.pop();
      this.hands[player].push(card);
      cards.push(card);
    }
    if (cards.length) this.tell({ what: 'draw', player, cards });
  }

  worth({ suit, rank }) {
    return rank + (suit === this.trump ? 20 : 0);
  }

  // What a villager would do: spend little, and keep the trumps for later. Null means pass.
  advise() {
    const { act, player } = this.next;
    const cards = this.playable.sort((a, b) => this.worth(a) - this.worth(b));
    const [cheapest] = cards;
    if (act === 'attack') {
      const hand = this.hands[player];
      const isPaired = (card) => hand.some((other) => other !== card && other.rank === card.rank && other.suit !== this.trump);
      return cards.find((card) => card.suit !== this.trump && card.rank < TOO_DEAR && isPaired(card)) ?? cheapest;
    }
    if (!cheapest) return null;
    const isTrump = cheapest.suit === this.trump;
    if (act === 'defend') {
      const isTooDear = isTrump && cheapest.rank >= TOO_DEAR && this.pack.length > PACK_IS_LARGE && this.table.length < 3;
      return isTooDear ? null : cheapest;
    }
    if (isTrump && (this.pack.length || this.isTaking)) return null;
    return cheapest.rank >= HOLDS_BACK_FROM && this.pack.length > PACK_IS_LARGE ? null : cheapest;
  }
}
