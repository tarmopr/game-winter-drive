import { Turakas } from './turakas.js';
import { CARDS } from './deck.js';
import { CardGame, PLAYERS, YOU } from './cardGame.js';
import { wait } from './takingTime.js';
import { drawSuit } from './cardFaces.js';
import { nameOf, suitName } from './cardNames.js';

// Turakas at the round table: attack, defend, and do not be the last one with cards.
export class TurakasGame extends CardGame {
  shownBy = { attack: 'laysDown', add: 'laysDown', cover: 'covers', 'give in': 'givesIn', take: 'picksUp', beaten: 'clearsTable', draw: 'draws', out: 'getsOut' };
  deck = CARDS;

  newRules() {
    return new Turakas();
  }

  layTable() {
    this.bout = [];
    this.beaten = [];
  }

  // Suits together, low to high, trumps at the right.
  get handLooks() {
    const { trump } = this.rules;
    return { order: ({ suit, rank }) => (suit === trump ? 100 : suit * 20) + rank, isSpecial: ({ suit }) => suit === trump };
  }

  get isYourPart() {
    return this.hands[YOU].length > 0 || this.rules.pack.length > 0;
  }

  *deal() {
    const { rules, table, sound, hand } = this;
    const { player: first } = rules.next;
    yield* this.dealOut(rules.hands, { first, each: 0.065, left: rules.pack });
    table.showTrump(rules.trumpCard);
    sound.card();
    const [estonian, english] = suitName(rules.trump);
    hand.showChip({ says: [`trump: ${estonian}`, `trump: ${english}`], draw: (c, size) => drawSuit(c, rules.trump, size / 2, size / 2, size * 0.8) });
    const [name, nameInEnglish] = this.nameOf(first);
    hand.say([`Trumbiks on ${estonian}. ${name} ${first === YOU ? 'alustad' : 'alustab'}.`, `Trumps are ${english}. ${nameInEnglish} ${first === YOU ? 'start' : 'starts'}: the lowest trump.`]);
    yield* wait(2.2);
  }

  *turn() {
    const { rules } = this;
    this.describe();
    const card = rules.next.player === YOU ? yield* this.yourMove() : yield* this.theirMove();
    return card ? rules.play(card) : rules.pass();
  }

  describe() {
    const { attacker, defender, isTaking } = this.rules;
    const verbs = (player, [mine, theirs], [my, their]) => (player === YOU ? [mine, my] : [theirs, their]);
    if (isTaking) {
      const [does, doesEn] = verbs(defender, ['korjad üles', 'korjab üles'], ['pick up', 'picks up']);
      const [name, nameInEnglish] = this.nameOf(defender);
      this.hand.say([`${name} ${does}`, `${nameInEnglish} ${doesEn}`]);
      return;
    }
    const [attacks, attacksEn] = verbs(attacker, ['ründad', 'ründab'], ['attack', 'attacks']);
    const [defends, defendsEn] = verbs(defender, ['kaitsed', 'kaitseb'], ['defend', 'defends']);
    const [name, nameInEnglish] = this.nameOf(attacker);
    const [other, otherInEnglish] = this.namedWithin(defender);
    this.hand.say([`${name} ${attacks}, ${other} ${defends}`, `${nameInEnglish} ${attacksEn}, ${otherInEnglish} ${defendsEn}`]);
  }

  get question() {
    const { rules } = this;
    const { act } = rules.next;
    const { playable } = rules;
    if (act === 'attack') return { says: ['Sinu käik: pane üks kaart lauale', 'Your turn: lead any card'], playable };
    if (act === 'add') {
      const says = rules.isTaking ? ['Kas annad veel midagi kaasa?', 'Add a card for them to pick up?'] : ['Kas lisad sama väärtusega kaardi?', 'Add another card of the same rank?'];
      return { says, playable, pass: ['Aitab', 'Enough'] };
    }
    const { attack } = rules.uncovered;
    const [estonian, english] = suitName(attack.suit);
    const isTrump = attack.suit === rules.trump;
    const howTo = [`Löö üle: ${nameOf(attack)}. Kõrgem ${estonian}${isTrump ? '' : ' või trump'}`, `Beat the ${nameOf(attack)}: a higher ${english.slice(0, -1)}${isTrump ? '' : ', or a trump'}`];
    const says = playable.length ? howTo : [`Sul pole, millega lüüa: ${nameOf(attack)}`, `Nothing you hold beats the ${nameOf(attack)}`];
    return { says, playable, pass: ['Korjan üles', 'Pick them up'] };
  }

  *yourMove() {
    const { says, ...question } = this.question;
    this.hand.say(says);
    this.hand.ask({ ...question, onPick: (card) => this.answerWith(card), onPass: () => this.answerWith(null) });
    return yield* this.answered();
  }

  *theirMove() {
    const { rules } = this;
    const card = rules.advise();
    if (!card && rules.next.act === 'add') return null;
    yield* wait((0.55 + Math.random() * 0.75) * this.pace);
    return card;
  }

  *laysDown({ player, card, place }) {
    this.bout.push({ attack: card, cover: null });
    this.table.arrange(this.bout.slice(0, -1), this.bout.length);
    yield* this.moveToTable(player, card, place, false);
  }

  *covers({ player, card, place }) {
    const pair = this.bout[place];
    pair.cover = card;
    yield* this.moveToTable(player, card, place, true);
    if (player !== YOU && card.suit === this.rules.trump && pair.attack.suit !== this.rules.trump) this.remark('trumped', PLAYERS[player]);
  }

  *moveToTable(player, card, place, isCover) {
    const { table } = this;
    const guest = this.guests[player];
    if (guest && !guest.isBusy) {
      guest.do(table.reach(guest, table.boutPlace(place, this.bout.length, isCover).position));
      yield* wait(0.24);
    }
    this.takeFromHand(player, [card]);
    table.lay(card, place, this.bout.length, isCover);
    this.sound.card(0.24);
    if (guest) table.fan(guest, this.hands[player]);
    yield* wait(0.42 * this.pace);
  }

  *givesIn({ player }) {
    this.describe();
    if (player === YOU) this.remark('youTake', this.anyGuest());
    else this.remark('takes', PLAYERS[player]);
    yield* wait(0.25);
  }

  *picksUp({ player, cards }) {
    yield* wait(0.5 * this.pace);
    this.bout = [];
    yield* this.receive(player, cards, 0.04);
  }

  *clearsTable({ player, cards }) {
    yield* wait(0.55 * this.pace);
    this.bout = [];
    this.table.discard(cards, this.beaten.length);
    this.beaten.push(...cards);
    this.sound.slideCards();
    if (player !== YOU) this.remark('beaten', PLAYERS[player]);
    yield* wait(0.5 * this.pace);
  }

  *draws({ player, cards }) {
    yield* this.receive(player, cards, 0.09);
  }
}
