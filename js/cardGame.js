import { SHARED_REMARKS } from './cardTalk.js';

export const YOU = 0;
export const PLAYERS = [null, 'kalju', 'pastor', 'leida'];
const REMARK_EVERY = 11;
const REMARK_CHANCE = 0.6;
const PATIENCE = 16;
const WITHOUT_YOU = 0.4;
const SIP = 0.24;
const LEAST_TO_CHEER = 0.05;

export function* wait(seconds) {
  for (let left = seconds; left > 0;) left -= yield;
}

// An evening at the round table, whatever is played there: deals, asks whoever is next, and shows what came of it.
// A game says how: deck, newRules(), handLooks, isYourPart, turn(), and a method for each thing that can happen in it.
export class CardGame {
  constructor({ village, company, table, hand, talk }, { remarks, onEnd, onLeave }) {
    Object.assign(this, { village, company, table, hand, talk, onEnd, onLeave });
    this.sound = village.sound;
    this.remarks = { ...SHARED_REMARKS, ...remarks };
    this.guests = PLAYERS.map((id) => company.guests[id]);
    this.tasks = [];
    this.isOn = false;
    this.isToasting = false;
    this.watched = null;
  }

  start(rules = this.newRules()) {
    this.rules = rules;
    this.isOn = true;
    this.hands = PLAYERS.map(() => []);
    this.layTable();
    this.quietUntil = this.village.game.clock + REMARK_EVERY;
    this.company.attention = this.table.spot(0, 0);
    this.company.bringYourGlass(this.table.spot(-0.27, 0.41));
    this.village.indoors.lookAt('cards');
    this.hand.open({ ...this.handLooks, onLeave: this.onLeave, onCheers: () => this.cheer() });
    this.tasks = [this.play()];
  }

  stop() {
    if (!this.isOn) return;
    this.isOn = this.isToasting = false;
    this.watched = null;
    this.tasks = [];
    this.talk.stop();
    this.hand.close();
    this.company.attention = null;
    this.company.listenTo(null);
    for (const guest of this.guests) if (guest) {
      guest.gaze = null;
      guest.person.expression.isTalking = false;
      this.table.letGo(guest);
    }
    this.table.gather(this.deck);
  }

  update(dt) {
    const going = this.tasks;
    this.tasks = [];
    const left = going.filter((task) => !task.next(dt).done);
    if (!this.isOn) return;
    this.tasks = [...left, ...this.tasks];
    this.hand.canCheer(this.canCheer);
  }

  press(code) {
    return this.isOn && this.hand.press(code);
  }

  get pace() {
    return this.isYourPart ? 1 : WITHOUT_YOU;
  }

  *play() {
    const { rules } = this;
    yield* this.deal();
    while (!rules.isOver) yield* this.show(yield* this.turn());
    this.hand.say(['', '']);
    yield* this.finish();
    const { loser } = rules;
    this.stop();
    this.onEnd({ isDraw: loser === null, isYou: loser === YOU, loser: PLAYERS[loser] });
  }

  *finish() {
    yield* wait(0.7);
  }

  *show(events) {
    for (const event of events) yield* this[this.shownBy[event.what]](event);
  }

  // One card each, round and round, as a dealer does it. What is left of the pack stays on the table.
  *dealOut(hands, { first, each, left = [] }) {
    const { table, sound, hand } = this;
    const rounds = Math.max(...hands.map(({ length }) => length));
    const sequence = [];
    for (let i = 0; i < rounds * hands.length; i++) {
      const player = (first + i) % hands.length;
      const card = hands[player][Math.floor(i / hands.length)];
      if (card) sequence.push({ player, card });
    }
    hand.say(['Jagatakse kaarte', 'Dealing the cards']);
    table.gather([...left, ...sequence.map(({ card }) => card).reverse()], { isAtOnce: true });
    sound.riffle();
    for (const guest of this.guests) if (guest) table.holdCards(guest);
    yield* wait(1.1);
    for (const { player, card } of sequence) {
      this.hands[player].push(card);
      if (player === YOU) table.toYou([card]);
      else table.fan(this.guests[player], this.hands[player], { from: this.hands[player].length - 1 });
      sound.card();
      yield* wait(each);
    }
    yield* wait(0.35);
    hand.hold(this.hands[YOU]);
  }

  nameOf(player) {
    if (player === YOU) return ['Sina', 'You'];
    const { name } = this.guests[player];
    return [name, PLAYERS[player] === 'pastor' ? 'The pastor' : name];
  }

  // Inside a sentence.
  namedWithin(player) {
    const [estonian, english] = this.nameOf(player);
    return player === YOU ? ['sina', 'you'] : [estonian, english.replace('The', 'the')];
  }

  // Waits until you have done something. Somebody comments when it takes long.
  *answered() {
    this.given = undefined;
    for (let thought = 0, isReminded = false; this.given === undefined;) {
      thought += yield;
      if (thought < PATIENCE || isReminded) continue;
      isReminded = true;
      const all = Object.keys(this.remarks.slow);
      this.remark('slow', all[Math.floor(Math.random() * all.length)], { isSure: true });
    }
    return this.given;
  }

  answerWith(given) {
    this.given = given;
    this.hand.settle();
  }

  takeFromHand(player, cards) {
    this.hands[player] = this.hands[player].filter((card) => !cards.includes(card));
    if (player === YOU) this.hand.hold(this.hands[YOU]);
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
    this.talk.tell([{ by: this.company.guests[by], says: this.remarks[kind][by] }], () => this.company.listenTo(this.watched));
  }

  // Whose face matters now. A remark takes the eyes off it only for as long as it lasts.
  watch(id) {
    this.watched = id;
    this.company.listenTo(id);
  }

  get canCheer() {
    const { yours, yourTask } = this.company;
    return Boolean(yours) && !yourTask && yours.level > LEAST_TO_CHEER && !this.isToasting;
  }

  cheer() {
    if (!this.canCheer) return;
    this.isToasting = true;
    this.tasks.push(this.raiseGlasses());
  }

  *raiseGlasses() {
    this.company.toast();
    yield* wait(1.5);
    this.company.drink(SIP, () => this.sound.swallow());
    yield* wait(3.4);
    this.isToasting = false;
  }
}
