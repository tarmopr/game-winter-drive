import { houses } from './layout.js';
import { PubRoom } from './pubRoom.js';
import { Venue } from './venue.js';
import { TALES, ASIDES, WELCOMES, BAR_LINES, TOAST } from './pubTales.js';
import { CardGame } from './cardGame.js';
import { CARD_LINES, REMARKS } from './cardTalk.js';
import { AGE_ANSWERS, AGE_LINES, securityQuestions } from './ageCheck.js';

const LOOKS_AROUND = 2.2;
const NAME = ['Kirikukõrts', 'The Church Pub'];
const PRICES = { beer: 120, toGo: 150, kvass: 40, kvassToGo: 60 };
const STAKES = [10, 50];
const OTHERS_AT_TABLE = 3;
const BEERS_AT_MOST = 2;
const SIP = 0.24;
const ASIDE_EVERY = 2;
const VIEW_OF = { urmo: 'bar', uno: 'corner', kalju: 'guests', leida: 'guests', pastor: 'guests' };

const LOCKED = ['Kõrtsi uks on lukus. Õpetajata ei alustata, ja tema ootab kiriku juures küüti.', 'The pub is locked. Nobody starts without the pastor, and he is by the church, waiting for a lift.'];
const INVITE = ['Kõrtsi aknast paistab valgus.', 'There is light in the pub window.'];
const AT_DOOR = [['Astun sisse', 'Step inside'], ['Teine kord', 'Some other time']];

const pub = houses.find(({ type }) => type === 'pub');
const inEuros = (cents) => (cents / 100).toFixed(2);

// The Church Pub: who may come in, and what happens at the bar.
export class Pub extends Venue {
  constructor(village) {
    super(village, { house: pub, entrance: pub.doorstep, name: NAME, storedAs: 'pub', memory: { isOpen: false, visits: 0, told: 0, debt: 0 }, atDoor: AT_DOOR, viewOf: VIEW_OF });
    this.reset();
  }

  reset() {
    super.reset();
    this.beers = 0;
  }

  save() {
    return { beers: this.beers };
  }

  restore({ beers }) {
    this.beers = beers;
  }

  standsAtDoor() {
    if (this.memory.isOpen) this.invite(INVITE);
    else this.game.say(...LOCKED, 6);
  }

  get doorstep() {
    return this.village.stories.pastor.pubDoor;
  }

  openDoor(pause) {
    return PubRoom.build(this.village, pause);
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
    const welcome = isFirst ? WELCOMES.first : this.village.stories.santa.isAtPub ? WELCOMES.afterSanta : [WELCOMES.again[(this.memory.visits - 1) % WELCOMES.again.length]];
    this.after(LOOKS_AROUND, () => this.tell(welcome.map((says) => ({ by: 'urmo', says })), () => (this.memory.age ? this.atBar() : this.askAge())));
    this.sound.creak();
  }

  leave() {
    this.cards.stop();
    super.leave();
    if (!this.beers) return;
    this.village.chauffeur.takeHome(this.beers);
    this.beers = 0;
  }

  press(code) {
    return this.cards.press(code);
  }

  get isGrown() {
    return this.memory.age === 'grown';
  }

  askAge() {
    this.pose('urmo', AGE_LINES.asks, [
      { text: AGE_ANSWERS.yes, does: () => this.proveAge() },
      { text: AGE_ANSWERS.notYet, does: () => this.noteAge('young', AGE_LINES.honest) },
    ]);
  }

  proveAge() {
    this.tell([{ by: 'urmo', says: AGE_LINES.doubts }], () => this.askSecurityQuestions(securityQuestions()));
  }

  askSecurityQuestions([question, ...rest]) {
    if (!question) {
      this.noteAge('grown', AGE_LINES.grown);
      return;
    }
    this.pose('urmo', question.asks, question.answers.map(({ text, isRight }) => ({ text, does: () => (isRight ? this.askSecurityQuestions(rest) : this.noteAge('young', AGE_LINES.wrong)) })));
  }

  noteAge(age, says) {
    this.keepInMind({ age });
    this.tell([says, ...(this.isFirstDrinkFree ? [BAR_LINES.firstOnHouse] : [])].map((line) => ({ by: 'urmo', says: line })), () => this.atBar());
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

  atTaps() {
    const notNow = { text: ['Praegu mitte', 'Nothing just now'], does: () => this.atBar() };
    this.ask([...(this.isGrown ? this.drinksForGrownUps : this.drinksForTheYoung), notNow]);
  }

  get drinksForGrownUps() {
    const isFree = this.isFirstDrinkFree;
    return [
      { text: isFree ? ['Õlu, maja poolt', 'A beer, on the house'] : [`Õlu, ${inEuros(PRICES.beer)}`, `A beer, ${inEuros(PRICES.beer)} €`], does: () => this.orderBeer(isFree ? 0 : PRICES.beer) },
      { text: [`Kali, ${inEuros(PRICES.kvass)}`, `Kvass, ${inEuros(PRICES.kvass)} € (bread drink, fine for drivers)`], does: () => this.order('kvass', PRICES.kvass, BAR_LINES.kvass) },
      { text: [`Õlu kaasa, ${inEuros(PRICES.toGo)}`, `A beer to go, ${inEuros(PRICES.toGo)} € (to share, not to drive on)`], does: () => this.orderToGo('beer', PRICES.toGo, BAR_LINES.toGo) },
    ];
  }

  get drinksForTheYoung() {
    const isFree = this.isFirstDrinkFree;
    return [
      { text: isFree ? ['Kali, maja poolt', 'A kvass, on the house'] : [`Kali, ${inEuros(PRICES.kvass)}`, `Kvass, ${inEuros(PRICES.kvass)} € (a sweet bread drink)`], does: () => this.order('kvass', isFree ? 0 : PRICES.kvass, BAR_LINES.kvass) },
      { text: [`Kali kaasa, ${inEuros(PRICES.kvassToGo)}`, `Kvass to go, ${inEuros(PRICES.kvassToGo)} € (to share)`], does: () => this.orderToGo('kvass', PRICES.kvassToGo, BAR_LINES.kvassToGo) },
      { text: AGE_ANSWERS.afterAll, does: () => this.proveAge() },
    ];
  }

  get isFirstDrinkFree() {
    return !this.memory.hadFreeBeer;
  }

  orderBeer(cents) {
    if (this.beers >= BEERS_AT_MOST) {
      this.say('urmo', BAR_LINES.enoughBeer);
      return;
    }
    this.order('beer', cents, this.beers ? BAR_LINES.secondBeer : BAR_LINES.beer);
  }

  // The tankard is on loan, and one at a time.
  orderToGo(drink, cents, line) {
    if (this.purse.hasTankard) {
      this.say('urmo', BAR_LINES.oneTankard);
      return;
    }
    const isPaid = this.purse.pay(cents);
    if (!isPaid && !this.canOwe(cents)) return;
    this.purse.addTankard(drink);
    this.sound.glass();
    this.tell([...(isPaid ? [] : [BAR_LINES.onTheWall]), line, BAR_LINES.whereToGo].map((says) => ({ by: 'urmo', says })), () => this.atBar());
  }

  // One debt fits on the wall.
  canOwe(cents) {
    if (this.memory.debt) {
      this.say('urmo', BAR_LINES.tooPoor);
      return false;
    }
    this.keepInMind({ debt: cents });
    return true;
  }

  order(kind, cents, line) {
    const isPaid = this.purse.pay(cents);
    if (!isPaid && !this.canOwe(cents)) return;
    if (kind === 'beer') this.beers++;
    if (!cents) this.keepInMind({ hadFreeBeer: true });
    this.say('urmo', isPaid ? line : BAR_LINES.onTheWall, () => {
      this.village.indoors.lookAt('taps');
      this.company.serve(kind, () => this.raiseGlasses());
    });
  }

  raiseGlasses() {
    this.village.indoors.lookAt('toast');
    this.company.listenTo('pastor');
    this.talk.tell([{ by: this.company.guests.pastor, says: TOAST.says }]);
    this.after(0.9, () => {
      this.company.toast();
      this.after(1.5, () => {
        this.company.drink(SIP, () => this.sound.swallow());
        this.surprises.found.add('beer');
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
      this.startCards();
      return;
    }
    this.village.indoors.lookAt('table');
    this.tell([{ by: 'kalju', says: CARD_LINES.invitation }], () => this.ask([
      { text: ['Oskan küll', 'I know the game'], does: () => this.startCards() },
      { text: ['Õpetage mind', 'Teach me'], does: () => this.tell(CARD_LINES.teach, () => this.startCards()) },
      { text: ['Teine kord', 'Some other time'], does: () => this.atBar() },
    ]));
  }

  // Only grown-ups play for money, and only for what they have on them.
  startCards() {
    this.stake = 0;
    const affordable = this.isGrown ? STAKES.filter((cents) => this.purse.cents >= cents * OTHERS_AT_TABLE) : [];
    if (!affordable.length) {
      this.cards.start();
      return;
    }
    this.pose('kalju', CARD_LINES.stakes, [
      { text: ['Niisama', 'Just for fun'], does: () => this.cards.start() },
      ...affordable.map((cents) => ({ text: [`Panus ${inEuros(cents)}`, `For ${inEuros(cents)} €`], does: () => this.playFor(cents) })),
    ]);
  }

  playFor(cents) {
    this.stake = cents;
    this.tell([CARD_LINES.collection], () => this.cards.start());
  }

  // The turakas pays each of the others.
  settleStake({ isYou, isDraw }) {
    if (!this.stake || isDraw) return;
    if (isYou) this.purse.pay(this.stake * OTHERS_AT_TABLE);
    else this.purse.earn(this.stake, 'at cards');
  }

  leaveCards() {
    this.cards.stop();
    this.company.backToBar();
    this.settleStake({ isYou: true });
    this.tell([this.stake ? CARD_LINES.walksOut : CARD_LINES.leaving], () => this.atBar());
  }

  afterCards(result) {
    const { isYou, isDraw, loser } = result;
    this.settleStake(result);
    this.keepInMind({ games: (this.memory.games ?? 0) + 1 });
    this.surprises.found.add('turakas');
    const playAgain = () => this.ask([
      { text: ['Üks veel', 'One more game'], does: () => this.startCards() },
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
    super.updateIndoors();
    this.cards.update(dt);
  }
}
