import { BlackPig } from './blackPig.js';
import { CARDS, PIG, shuffled } from './deck.js';
import { CardGame, PLAYERS, YOU } from './cardGame.js';
import { wait } from './takingTime.js';
import { TELLS } from './cardTells.js';

const GIVES_TIME = 5;
const AFTER_PUSHING = 1.6;
const FROM = [['sinult', 'you'], ['Kaljult', 'Kalju'], ['õpetajalt', 'the pastor'], ['Leidalt', 'Leida']];
const LEFT_WITH = ['sulle', 'Kaljule', 'õpetajale', 'Leidale'];

// How often somebody gives themselves away when you touch the pig, and when you touch any other card; and how readily they take a card you push at them.
const FACES = {
  kalju: { pig: 0, other: 0, trust: 0.12, calm: ['Kalju nägu ei ütle midagi. Nagu alati', "Kalju's face says nothing. As always"] },
  pastor: { pig: 0.7, other: 0.2, trust: 0.8, calm: ['Õpetaja naeratab lahkelt', 'The pastor smiles kindly'] },
  leida: { pig: 0.75, other: 0.2, trust: 0.5, calm: ['Leida vaatab sulle rahulikult otsa', 'Leida looks at you calmly'] },
};

// Must notsu at the round table: take a card by its back, lay down the pairs, and get rid of the pig.
export class PigGame extends CardGame {
  shownBy = { drawn: 'changesHands', pair: 'laysPair', out: 'getsOut' };
  deck = [...CARDS, PIG];

  newRules() {
    return new BlackPig();
  }

  layTable() {
    this.pairs = [];
  }

  get handLooks() {
    return { order: ({ rank }) => rank ?? Infinity };
  }

  get isYourPart() {
    return this.hands[YOU].length > 0;
  }

  *deal() {
    const { rules, hand } = this;
    yield* this.dealOut(rules.dealt, { first: rules.next.player, each: 0.05 });
    hand.say(['Paarid lähevad lauale. Notsul paarilist ei ole', 'Pairs go down on the table. The pig has no partner']);
    yield* wait(1.3);
    yield* this.show(rules.pairedAtOnce);
    yield* wait(0.5);
  }

  *turn() {
    const { player, from } = this.rules.next;
    const card = player === YOU ? yield* this.youTake(from) : yield* this.theyTake(player, from);
    return this.rules.draw(card);
  }

  // The first tap touches a card, and its owner has a face. The second one takes it.
  *youTake(from) {
    const { hand, rules, guests, table } = this;
    const offer = this.hands[from] = shuffled(this.hands[from], Math.random);
    const seen = new Map();
    let touched = null;
    const touch = (card) => {
      touched = card;
      if (!seen.has(card)) seen.set(card, this.faceOf(from, card));
      hand.say(seen.get(card));
      hand.chosen = hand.offered.cards.indexOf(card);
      hand.mark();
      hand.suggest([{ says: ['Võtan selle', 'I will take this one'], does: () => this.answerWith(card) }]);
      table.fan(guests[from], this.hands[from], { raised: card });
    };
    hand.offer(offer);
    hand.say([`Võta ${FROM[from][0]} üks kaart`, `Take a card from ${FROM[from][1]}`]);
    hand.ask({ row: hand.offered, playable: offer, onPick: (card) => (card === touched ? this.answerWith(card) : touch(card)), onTouch: touch });
    hand.suggest([], ['Puuduta kaarti ja vaata omanikule otsa', 'Touch a card and look at its owner']);
    this.watch(PLAYERS[from]);
    this.village.indoors.lookAt(`cards of ${PLAYERS[from]}`);
    const card = yield* this.answered();
    this.watch(null);
    guests[from].gaze = null;
    hand.turnOver(card);
    this.sound.card();
    hand.say(this.whatYouGot(card, rules.hands[YOU]));
    yield* wait(card === PIG ? 1.5 : 1.0);
    hand.offer([]);
    this.village.indoors.lookAt('cards');
    return card;
  }

  faceOf(owner, card) {
    const id = PLAYERS[owner];
    const { pig, other, calm } = FACES[id];
    if (Math.random() > (card === PIG ? pig : other)) return calm;
    const guest = this.guests[owner];
    guest.doNext(TELLS[id].act(guest, this.sound));
    const [name, nameInEnglish] = this.nameOf(owner);
    return [`${name} ${TELLS[id].says[0]}`, `${nameInEnglish} ${TELLS[id].says[1]}`];
  }

  whatYouGot(card, held) {
    if (card === PIG) return ['Must notsu. Tee nägu, nagu poleks midagi', 'The Black Pig. Look as if nothing has happened'];
    return held.some(({ rank }) => rank === card.rank) ? ['Paar!', 'A pair!'] : ['Paarilist ei ole. Jääb sulle', 'No partner for it. It stays with you'];
  }

  *theyTake(player, from) {
    const [name, nameInEnglish] = this.nameOf(player);
    this.hand.say([`${name} võtab ${FROM[from][0]} kaardi`, `${nameInEnglish} takes a card from ${FROM[from][1]}`]);
    const raised = from === YOU && this.hands[YOU].length > 1 ? yield* this.lure(nameInEnglish) : null;
    const card = this.rules.advise(raised, FACES[PLAYERS[player]].trust);
    if (from !== YOU) yield* wait((0.5 + Math.random() * 0.5) * this.pace);
    else {
      this.hand.settle();
      this.hand.raise([card]);
      yield* wait(0.45);
    }
    const guest = this.guests[player];
    if (guest && !guest.isBusy) {
      guest.do(this.table.reachOver(guest, from === YOU ? this.table.spot(0, 0.5) : this.table.fanTop(this.guests[from])));
      yield* wait(0.5 * this.pace);
    }
    return card;
  }

  // Before somebody takes a card from you, one of them can be pushed up a little. The first time they wait until you have made up your mind.
  *lure(nameInEnglish) {
    const { hand } = this;
    let raised = null;
    let left = this.hasBeenAsked ? GIVES_TIME : Infinity;
    this.hasBeenAsked = true;
    hand.ask({
      playable: this.hands[YOU],
      onPick: (card) => {
        raised = card === raised ? null : card;
        left = raised ? AFTER_PUSHING : GIVES_TIME;
        hand.raise(raised ? [raised] : []);
      },
      onEnter: () => hand.answer(0),
    });
    hand.suggest([{ says: ['Las võtab', `Let ${nameInEnglish.replace('The', 'the')} choose`], does: () => { left = 0; } }], ['Kergita üht kaarti. Äkki usub', 'Push one card up. It might be believed']);
    while (left > 0) {
      const dt = yield;
      left -= dt;
    }
    return raised;
  }

  *changesHands({ player, from, card }) {
    this.takeFromHand(from, [card]);
    if (this.guests[from]) this.table.fan(this.guests[from], this.hands[from]);
    if (player !== YOU) {
      yield* this.receive(player, [card], 0);
      if (from === YOU && card === PIG) this.remark('gotPig', PLAYERS[player], { isSure: true });
    } else {
      this.hands[YOU].push(card);
      this.table.toYou([card]);
      this.hand.hold(this.hands[YOU]);
      if (card === PIG) this.remark('youGotPig', PLAYERS[from], { isSure: true });
    }
    yield* wait(0.35 * this.pace);
  }

  *laysPair({ player, cards }) {
    this.takeFromHand(player, cards);
    this.table.throwPair(cards, this.pairs.length);
    this.pairs.push(...cards);
    if (this.guests[player]) this.table.fan(this.guests[player], this.hands[player]);
    this.sound.card(0.2);
    this.sound.card(0.27);
    yield* wait(0.34 * this.pace);
  }

  *finish() {
    const { loser } = this.rules;
    this.takeFromHand(loser, [PIG]);
    this.pairs.push(PIG);
    this.table.reveal([PIG], this.pairs.length);
    const [, nameInEnglish] = this.nameOf(loser);
    this.hand.say([`Must notsu jäi ${LEFT_WITH[loser]}!`, `${nameInEnglish} ${loser === YOU ? 'are' : 'is'} left with the Black Pig!`]);
    yield* wait(0.45);
    this.sound.oink();
    yield* wait(2.0);
  }
}
