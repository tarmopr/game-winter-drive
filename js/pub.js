import * as THREE from 'three';
import { houses, groundHeight } from './layout.js';
import { PubRoom } from './pubRoom.js';
import { Talk } from './talk.js';
import { TALES, ASIDES, WELCOMES, BAR_LINES, TOAST } from './pubTales.js';
import { CardGame } from './cardGame.js';
import { CARD_LINES, REMARKS } from './cardTalk.js';
import { recall, remember } from './storage.js';

const HEARS_WITHIN = 15;
const LEFT_BEHIND = 24;
const ASKS_AFTER = 1.1;
const LOOKS_AROUND = 2.2;
const NAME = ['Kirikukõrts', 'The Church Pub'];
const PRICES = { beer: 120, kvass: 40 };
const BEERS_AT_MOST = 2;
const SOBERS_UP_IN = 70;
const SIP = 0.24;
const ASIDE_EVERY = 2;
const VIEW_OF = { urmo: 'bar', uno: 'corner', kalju: 'guests', leida: 'guests', pastor: 'guests' };

const LOCKED = ['Kõrtsi uks on lukus. Õpetajat veel ei ole, ja ilma temata ei alustata.', 'The pub is locked. The pastor is not here yet, and nobody starts without him.'];
const INVITE = ['Kõrtsi aknast paistab valgus.', 'There is light in the pub window.'];
const AT_DOOR = [['Astun sisse', 'Step inside'], ['Teine kord', 'Some other time']];

const pub = houses.find(({ type }) => type === 'pub');
const inEuros = (cents) => (cents / 100).toFixed(2);

// The Church Pub: who may come in, and what happens at the bar.
export class Pub {
  constructor(scene, village) {
    const { physics, game, sound, surprises, choice, purse } = village;
    Object.assign(this, { village, car: physics, game, sound, surprises, choice, purse });
    this.talk = new Talk(village);
    this.memory = { isOpen: false, visits: 0, told: 0, debt: 0, ...recall('pub') };
    this.door = new THREE.Vector3(pub.doorstep.x, groundHeight(pub.doorstep.x, pub.doorstep.z) + 1.9, pub.doorstep.z);
    this.startsAt = 'door';
    this.reset();
  }

  reset() {
    this.distance = Infinity;
    this.stoodFor = 0;
    this.hasAsked = false;
    this.beers = 0;
  }

  save() {
    return { beers: this.beers };
  }

  restore({ beers }) {
    this.beers = beers;
  }

  keepInMind(news) {
    Object.assign(this.memory, news);
    remember('pub', this.memory);
  }

  get attraction() {
    return this.isInviting ? this.door.clone() : null;
  }

  distanceTo({ x, z }) {
    return Math.hypot(this.car.x - x, this.car.z - z);
  }

  get isAtDoor() {
    return Math.min(this.distanceTo(pub.gate), this.distanceTo(pub.doorstep)) < HEARS_WITHIN;
  }

  get hasOtherPlans() {
    const { evenings, chauffeur, stories } = this.village;
    return chauffeur.isDriving || stories.quietStops.isResting || stories.pastor.isAboard || stories.santa.state === 'aboard' || (evenings.carriesPeople && this.game.state === 'driving');
  }

  update(dt) {
    this.distance = Math.min(this.distanceTo(pub.gate), this.distanceTo(pub.doorstep));
    if (this.distance > LEFT_BEHIND) this.hasAsked = false;
    const isStill = Math.hypot(this.car.vx, this.car.vz) < 0.5;
    if (this.isInviting && (!isStill || !this.choice.isOpen)) this.stopInviting();
    this.stoodFor = this.isAtDoor && isStill ? this.stoodFor + dt : 0;
    if (this.stoodFor < ASKS_AFTER || this.hasAsked || this.game.isTalking || this.choice.isOpen || this.game.isWrappingUp || this.hasOtherPlans) return;
    this.hasAsked = true;
    if (this.memory.isOpen) this.invite(INVITE);
    else this.game.say(...LOCKED, 6);
  }

  invite(line, by = null) {
    this.hasAsked = true;
    this.isInviting = true;
    this.game.say(by ? `${by}: „${line[0]}“` : line[0], by ? `“${line[1]}”` : line[1], 90);
    this.choice.ask(AT_DOOR, (index) => {
      this.isInviting = false;
      this.game.messageUntil = 0;
      if (index === 0) this.goIn();
    });
  }

  stopInviting() {
    this.isInviting = false;
    this.choice.close();
    this.game.messageUntil = 0;
  }

  goIn() {
    this.village.indoors.enter(this, async (pause) => (this.room ??= await PubRoom.build(this.village, pause)), NAME);
  }

  arrive(room) {
    this.company = room.company;
    this.company.setAbsent('pastor', false);
    this.cards ??= new CardGame({ village: this.village, company: room.company, cardTable: room.cardTable, talk: this.talk }, { onEnd: (result) => this.afterCards(result), onLeave: () => this.leaveCards() });
    this.isTreated = false;
    this.village.stories.pastor.isInside();
    const isFirst = this.memory.visits === 0;
    this.keepInMind({ visits: this.memory.visits + 1 });
    this.talesTonight = 0;
    this.surprises.found.add('urmo');
    const welcome = isFirst ? WELCOMES.first : [WELCOMES.again[(this.memory.visits - 1) % WELCOMES.again.length]];
    this.after(LOOKS_AROUND, () => this.tell(welcome.map((says) => ({ by: 'urmo', says })), () => this.atBar()));
    this.sound.creak();
  }

  leave() {
    this.cards.stop();
    this.talk.stop();
    this.choice.close();
    this.game.messageUntil = 0;
    this.later = null;
    this.hasAsked = true;
    if (!this.beers) return;
    this.village.chauffeur.takeHome(SOBERS_UP_IN * this.beers);
    this.beers = 0;
  }

  after(seconds, then) {
    this.later = { at: this.game.clock + seconds, then };
  }

  press(code) {
    return this.cards.press(code);
  }

  hurry() {
    if (this.talk.isGoing) this.talk.hurry();
  }

  tell(lines, onEnd) {
    this.talk.tell(lines.map(({ by, says, does }) => ({ by: this.company.guests[by], says, does: () => this.lookAt(by, does) })), () => {
      this.company.listenTo(null);
      onEnd();
    });
  }

  lookAt(by, does) {
    this.company.listenTo(by);
    this.village.indoors.lookAt(VIEW_OF[by]);
    does?.();
  }

  say(by, says, then = () => this.atBar()) {
    this.tell([{ by, says }], then);
  }

  // The questions at the bar. Everything ends up here again.
  atBar() {
    this.village.indoors.lookAt('bar');
    const answers = [
      { text: ['Räägi midagi', 'Tell me a story'], does: () => this.tellTale() },
      { text: ['Midagi juua', 'Something to drink'], does: () => this.atTaps() },
      { text: ['Kaardilauda', 'Join the card table'], does: () => this.joinCards() },
      { text: ['Lähen edasi', 'Back to the road'], does: () => this.sayGoodbye() },
    ];
    this.ask(answers);
  }

  ask(answers) {
    this.choice.ask(answers.map(({ text }) => text), (index) => answers[index].does());
  }

  atTaps() {
    const isFree = this.isFirstBeerFree;
    this.ask([
      { text: isFree ? ['Õlu, maja poolt', 'A beer, on the house'] : [`Õlu, ${inEuros(PRICES.beer)}`, `A beer, ${inEuros(PRICES.beer)} €`], does: () => this.orderBeer(isFree ? 0 : PRICES.beer) },
      { text: [`Kali, ${inEuros(PRICES.kvass)}`, `Kvass, ${inEuros(PRICES.kvass)} € (bread drink, fine for drivers)`], does: () => this.order('kvass', PRICES.kvass, BAR_LINES.kvass) },
      { text: ['Praegu mitte', 'Nothing just now'], does: () => this.atBar() },
    ]);
  }

  get isFirstBeerFree() {
    return !this.memory.hadFreeBeer;
  }

  orderBeer(cents) {
    if (this.beers >= BEERS_AT_MOST) {
      this.say('urmo', BAR_LINES.enoughBeer);
      return;
    }
    this.order('beer', cents, this.beers ? BAR_LINES.secondBeer : BAR_LINES.beer);
  }

  order(kind, cents, line) {
    if (!this.purse.pay(cents)) {
      if (this.memory.debt) {
        this.say('urmo', BAR_LINES.tooPoor);
        return;
      }
      this.keepInMind({ debt: cents });
      line = BAR_LINES.onTheWall;
    }
    if (kind === 'beer') {
      this.beers++;
      this.keepInMind({ hadFreeBeer: true });
    }
    this.say('urmo', line, () => {
      this.village.indoors.lookAt('taps');
      this.company.serve(kind, () => this.raiseGlasses(kind));
    });
  }

  raiseGlasses(kind) {
    this.village.indoors.lookAt('toast');
    this.company.listenTo('pastor');
    this.talk.tell([{ by: this.company.guests.pastor, says: TOAST.says }]);
    this.after(0.9, () => {
      this.company.toast();
      this.after(1.5, () => {
        this.company.drink(SIP, () => this.sound.swallow());
        if (kind === 'beer') this.surprises.found.add('beer');
        this.after(4.2, () => {
          this.talk.stop();
          this.company.listenTo(null);
          this.settleDebt(() => this.atBar());
        });
      });
    });
  }

  settleDebt(then) {
    const { debt } = this.memory;
    if (!debt || !this.purse.pay(debt)) {
      then();
      return;
    }
    this.keepInMind({ debt: 0 });
    this.say('urmo', BAR_LINES.debtPaid, then);
  }

  // A new story each time, and one of the regulars has an opinion on every other.
  tellTale(then = () => this.atBar()) {
    const { told } = this.memory;
    this.keepInMind({ told: told + 1 });
    this.talesTonight++;
    const lines = TALES[told % TALES.length].map((says) => ({ by: 'urmo', says }));
    lines[0].does = () => this.company.drink(SIP, () => this.sound.swallow());
    if (this.talesTonight % ASIDE_EVERY === 1) lines.push(ASIDES[told % ASIDES.length]);
    this.tell(lines, then);
  }

  joinCards() {
    if (this.memory.games) {
      this.cards.start();
      return;
    }
    this.village.indoors.lookAt('table');
    this.tell([{ by: 'kalju', says: CARD_LINES.invitation }], () => this.ask([
      { text: ['Oskan küll', 'I know the game'], does: () => this.cards.start() },
      { text: ['Õpetage mind', 'Teach me'], does: () => this.tell(CARD_LINES.teach, () => this.cards.start()) },
      { text: ['Teine kord', 'Some other time'], does: () => this.atBar() },
    ]));
  }

  leaveCards() {
    this.cards.stop();
    this.company.backToBar();
    this.tell([CARD_LINES.leaving], () => this.atBar());
  }

  afterCards({ isYou, isDraw, loser }) {
    this.keepInMind({ games: (this.memory.games ?? 0) + 1 });
    this.surprises.found.add('turakas');
    const playAgain = () => this.ask([
      { text: ['Üks veel', 'One more game'], does: () => this.cards.start() },
      { text: ['Tagasi leti äärde', 'Back to the bar'], does: () => this.backToBar() },
    ]);
    if (isYou) this.tell(CARD_LINES.youLose, () => this.tellTale(playAgain));
    else if (isDraw) this.tell([CARD_LINES.draw], playAgain);
    else this.tell([{ by: loser, says: REMARKS.loses[loser] }, ...this.treat()], playAgain);
  }

  // Whoever loses first pays for a kohuke, once an evening.
  treat() {
    if (this.isTreated) return [];
    this.isTreated = true;
    return [{ ...CARD_LINES.treat, does: () => this.purse.addKohuke() }];
  }

  backToBar() {
    this.company.backToBar();
    this.atBar();
  }

  sayGoodbye() {
    this.say('urmo', this.beers ? BAR_LINES.goodbyeToMuri : BAR_LINES.goodbye, () => this.village.indoors.leave());
  }

  updateIndoors(dt) {
    this.talk.update();
    this.cards.update(dt);
    if (!this.later || this.game.clock < this.later.at) return;
    const { then } = this.later;
    this.later = null;
    then();
  }
}
