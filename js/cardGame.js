import { Turakas } from './turakas.js';
import { CardHand, nameOf, suitName } from './cardHand.js';
import { REMARKS } from './cardTalk.js';

const YOU = 0;
const PLAYERS = [null, 'kalju', 'pastor', 'leida'];
const REMARK_EVERY = 11;
const REMARK_CHANCE = 0.6;
const PATIENCE = 16;
const WITHOUT_YOU = 0.4;
const SIP = 0.24;
const LEAST_TO_CHEER = 0.05;
const SHOWN_BY = { attack: 'laysDown', add: 'laysDown', cover: 'covers', 'give in': 'givesIn', take: 'picksUp', beaten: 'clearsTable', draw: 'draws', out: 'getsOut' };

function* wait(seconds) {
  for (let left = seconds; left > 0;) left -= yield;
}

// One evening of Turakas at the round table: asks whoever is next, and shows what came of it.
export class CardGame {
  constructor({ village, company, cardTable, talk }, { onEnd, onLeave }) {
    Object.assign(this, { village, company, table: cardTable, talk, onEnd });
    this.sound = village.sound;
    this.guests = PLAYERS.map((id) => company.guests[id]);
    this.hand = new CardHand(cardTable.sheet, {
      onPlay: (card) => (this.answer = { card }),
      onPass: () => (this.answer = { card: null }),
      onLeave,
      onCheers: () => this.cheer(),
    });
    this.tasks = [];
    this.isOn = false;
  }

  start(rules = new Turakas()) {
    this.rules = rules;
    this.isOn = true;
    this.hands = PLAYERS.map(() => []);
    this.bout = [];
    this.beaten = [];
    this.quietUntil = this.village.game.clock + REMARK_EVERY;
    this.company.attention = this.table.spot(0, 0);
    this.company.bringYourGlass(this.table.spot(-0.27, 0.41));
    this.village.indoors.lookAt('cards');
    this.hand.open(rules.trump);
    this.tasks = [this.play()];
  }

  stop() {
    if (!this.isOn) return;
    this.isOn = false;
    this.tasks = [];
    this.talk.stop();
    this.hand.close();
    this.company.attention = null;
    this.company.listenTo(null);
    for (const guest of this.guests) if (guest) this.table.letGo(guest);
    this.table.gather(this.everyCard);
  }

  get everyCard() {
    return [...this.rules.pack, ...this.hands.flat(), ...this.bout.flatMap(({ attack, cover }) => (cover ? [attack, cover] : [attack])), ...this.beaten];
  }

  update(dt) {
    this.table.update(dt);
    this.tasks = this.tasks.filter((task) => !task.next(dt).done);
    if (this.isOn) this.hand.canCheer(this.canCheer);
  }

  press(code) {
    return this.isOn && this.hand.press(code);
  }

  get pace() {
    return this.hands[YOU].length || this.rules.pack.length ? 1 : WITHOUT_YOU;
  }

  *play() {
    const { rules, hand } = this;
    yield* this.deal();
    while (!rules.isOver) {
      this.describe();
      const card = rules.next.player === YOU ? yield* this.yourMove() : yield* this.theirMove();
      const events = card ? rules.play(card) : rules.pass();
      for (const event of events) if (SHOWN_BY[event.what]) yield* this[SHOWN_BY[event.what]](event);
    }
    hand.say(['', '']);
    yield* wait(0.7);
    const { loser } = rules;
    this.stop();
    this.onEnd({ isDraw: loser === null, isYou: loser === YOU, loser: PLAYERS[loser] });
  }

  // One card each, six times round, as a dealer does it.
  *deal() {
    const { rules, table, sound, hand } = this;
    const first = rules.next.player;
    const rounds = Array.from({ length: 6 }, (_, round) => rules.hands.map((cards) => cards[round]));
    hand.say(['Jagatakse kaarte', 'Dealing the cards']);
    table.gather([...rules.pack, ...rounds.flat().reverse()], { isAtOnce: true });
    sound.riffle();
    for (const guest of this.guests) if (guest) table.holdCards(guest);
    yield* wait(1.1);
    for (const round of rounds) for (const [player, card] of round.entries()) {
      this.hands[player].push(card);
      if (player === YOU) table.toYou([card]);
      else table.fan(this.guests[player], this.hands[player], { from: this.hands[player].length - 1 });
      sound.card();
      yield* wait(0.065);
    }
    yield* wait(0.35);
    hand.hold(this.hands[YOU]);
    table.showTrump(rules.trumpCard);
    sound.card();
    const [estonian, english] = suitName(rules.trump);
    hand.say([`Trumbiks on ${estonian}. ${this.nameOf(first)} ${first === YOU ? 'alustad' : 'alustab'}.`, `Trumps are ${english}. ${first === YOU ? 'You start' : `${this.nameOf(first, 1)} starts`}: the lowest trump.`]);
    yield* wait(2.2);
  }

  nameOf(player, language = 0) {
    return player === YOU ? ['Sina', 'You'][language] : language ? { pastor: 'The pastor' }[PLAYERS[player]] ?? this.guests[player].name : this.guests[player].name;
  }

  describe() {
    const { attacker, defender, isTaking } = this.rules;
    const verbs = (player, [mine, theirs], [my, their]) => (player === YOU ? [mine, my] : [theirs, their]);
    if (isTaking) {
      const [does, doesEn] = verbs(defender, ['korjad üles', 'korjab üles'], ['pick up', 'picks up']);
      this.hand.say([`${this.nameOf(defender)} ${does}`, `${this.nameOf(defender, 1)} ${doesEn}`]);
      return;
    }
    const [attacks, attacksEn] = verbs(attacker, ['ründad', 'ründab'], ['attack', 'attacks']);
    const [defends, defendsEn] = verbs(defender, ['kaitsed', 'kaitseb'], ['defend', 'defends']);
    const lowered = (name) => (name === 'The pastor' ? 'the pastor' : name.replace(/^You$/, 'you'));
    this.hand.say([`${this.nameOf(attacker)} ${attacks}, ${this.nameOf(defender).replace('Sina', 'sina')} ${defends}`, `${this.nameOf(attacker, 1)} ${attacksEn}, ${lowered(this.nameOf(defender, 1))} ${defendsEn}`]);
  }

  get question() {
    const { rules } = this;
    const { act } = rules.next;
    const { playable } = rules;
    if (act === 'attack') return { says: ['Sinu käik: pane üks kaart lauda', 'Your turn: lead any card'], playable, pass: null };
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
    this.answer = null;
    this.hand.say(says);
    this.hand.ask(question);
    for (let thought = 0, isReminded = false; !this.answer;) {
      thought += yield;
      if (thought < PATIENCE || isReminded) continue;
      isReminded = true;
      const all = Object.keys(REMARKS.slow);
      this.remark('slow', all[Math.floor(Math.random() * all.length)], { isSure: true });
    }
    return this.answer.card;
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
    const held = this.hands[player];
    held.splice(held.indexOf(card), 1);
    const to = table.boutPlace(place, this.bout.length, isCover).position;
    if (guest && !guest.isBusy) {
      guest.do(table.reach(guest, to));
      yield* wait(0.24);
    }
    if (!guest) this.hand.hold(held);
    table.lay(card, place, this.bout.length, isCover);
    this.sound.card(0.24);
    if (guest) table.fan(guest, held);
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

  *receive(player, cards, eachAfter) {
    const guest = this.guests[player];
    const held = this.hands[player];
    held.push(...cards);
    if (guest) this.table.fan(guest, held, { eachAfter, from: held.length - cards.length });
    else this.table.toYou(cards, eachAfter);
    cards.forEach((_, i) => this.sound.card(i * eachAfter));
    yield* wait(cards.length * eachAfter + (guest ? 0.15 : 0.35) * this.pace);
    if (!guest) this.hand.hold(held);
  }

  *getsOut({ player }) {
    if (player === YOU) this.remark('youAreOut', this.anyGuest(), { isSure: true });
    else this.remark('out', PLAYERS[player], { isSure: true });
    if (this.guests[player]) this.table.letGo(this.guests[player]);
    yield* wait(0.5);
  }

  anyGuest() {
    return PLAYERS[1 + Math.floor(Math.random() * (PLAYERS.length - 1))];
  }

  // Said over the game, now and then, without holding it up.
  remark(kind, by, { isSure = false } = {}) {
    const { clock } = this.village.game;
    if (this.talk.isGoing || (!isSure && (clock < this.quietUntil || Math.random() > REMARK_CHANCE))) return;
    this.quietUntil = clock + REMARK_EVERY;
    this.company.listenTo(by);
    this.talk.tell([{ by: this.company.guests[by], says: REMARKS[kind][by] }], () => this.company.listenTo(null));
  }

  get canCheer() {
    const { yours, yourTask } = this.company;
    return Boolean(yours) && !yourTask && yours.level > LEAST_TO_CHEER && this.tasks.length < 2;
  }

  cheer() {
    if (this.canCheer) this.tasks.push(this.raiseGlasses());
  }

  *raiseGlasses() {
    this.company.toast();
    yield* wait(1.5);
    this.company.drink(SIP, () => this.sound.swallow());
    yield* wait(3.4);
  }
}
