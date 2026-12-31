import { houses } from './layout.js';
import { PubRoom } from './pubRoom.js';
import { Venue } from './venue.js';
import { DRINKS, SECRET_DRINK, isForYoung, isStrong } from './drinks.js';
import { TALES, ASIDES, WELCOMES, BAR_LINES, ROUND_LINES, ROUND_THANKS, TOAST } from './pubTales.js';
import { CardHand } from './cardHand.js';
import { TurakasGame } from './turakasGame.js';
import { PigGame } from './pigGame.js';
import { BluffGame } from './bluffGame.js';
import { CARD_LINES, GAMES } from './cardTalk.js';
import { AGE_ANSWERS, AGE_LINES, securityQuestions } from './ageCheck.js';

const LOOKS_AROUND = 2.2;
const NAME = ['Kirikukõrts', 'The Church Pub'];
const TANKARD_COSTS = 20;
const STAKES = [10, 50];
const OTHERS_AT_TABLE = 3;
const GLASSES_IN_ROUND = 6;
const ENOUGH_FOR_ONE_EVENING = 14;
const STRONG_FROM = 7;
const WEAK_BELOW = 3;
const SIP = 0.24;
const ASIDE_EVERY = 2;
const PLAYED_BY = { turakas: TurakasGame, 'must notsu': PigGame, 'usun ei usu': BluffGame };
const LICKED_CLEAN = ['Muri vaatas su vuntse. Siis lakkus Muri need ära.', 'Muri looked at your moustache. Then Muri licked it off.'];
const VIEW_OF = { urmo: 'bar', uno: 'corner', kalju: 'guests', leida: 'guests', pastor: 'guests' };

const LOCKED = ['Kõrtsi uks on lukus. Õpetajata ei alustata, ja tema ootab kiriku juures küüti.', 'The pub is locked. Nobody starts without the pastor, and he is by the church, waiting for a lift.'];
const INVITE = ['Kõrtsi aknast paistab valgus.', 'There is light in the pub window.'];
const AT_DOOR = [['Astun sisse', 'Step inside'], ['Teine kord', 'Some other time']];

const pub = houses.find(({ type }) => type === 'pub');
const inEuros = (cents) => (cents / 100).toFixed(2);

// The Church Pub: who may come in, and what happens at the bar.
export class Pub extends Venue {
  constructor(village) {
    super(village, { house: pub, entrance: pub.doorstep, name: NAME, storedAs: 'pub', memory: { isOpen: false, visits: 0, told: 0, debt: 0, rounds: 0, tasted: [], known: [] }, atDoor: AT_DOOR, viewOf: VIEW_OF });
    if (this.memory.games && !this.memory.known.length) this.memory.known = ['turakas'];
    this.reset();
  }

  reset() {
    super.reset();
    this.drunk = 0;
    this.isSooty = false;
    this.hasStoodRound = false;
  }

  save() {
    return { drunk: this.drunk, hasStoodRound: this.hasStoodRound };
  }

  restore({ drunk = 0, hasStoodRound = false }) {
    Object.assign(this, { drunk, hasStoodRound });
  }

  update(dt) {
    super.update(dt);
    if (!this.isSooty || this.game.isTalking || this.choice.isOpen) return;
    this.isSooty = false;
    this.game.say(...LICKED_CLEAN, 6);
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
    this.company.washFaces();
    this.table = room.cardTable;
    room.showPlate(this.memory.rounds);
    this.games ??= this.layOutGames();
    this.cards = this.games.turakas;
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

  layOutGames() {
    const { village, company, table, talk } = this;
    const seats = { village, company, table, hand: new CardHand(table.sheet), talk };
    return Object.fromEntries(Object.entries(PLAYED_BY).map(([id, Game]) => [id, new Game(seats, {
      remarks: GAMES[id].remarks,
      onEnd: (result) => this.afterCards(id, result),
      onLeave: () => this.leaveCards(),
    })]));
  }

  leave() {
    this.cards.stop();
    if (this.village.drinksMenu.isOpen) this.village.drinksMenu.putAway();
    super.leave();
    // Kalju sat at the card table a moment ago.
    this.village.stories.kaljusRide.rideOnUnseen();
    if (!this.drunk) return;
    this.village.chauffeur.takeHome(this.drunk);
    this.drunk = 0;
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
    this.tell([says, ...(this.memory.hadFreeBeer ? [] : [BAR_LINES.firstOnHouse])].map((line) => ({ by: 'urmo', says: line })), () => this.atBar());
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
    if (this.isGrown) {
      this.openMenu();
      return;
    }
    this.ask([
      { text: ['Joogikaart', 'The drinks menu (the part without beer)'], does: () => this.openMenu() },
      { text: AGE_ANSWERS.afterAll, does: () => this.proveAge() },
      { text: ['Praegu mitte', 'Nothing just now'], does: () => this.atBar() },
    ]);
  }

  get menu() {
    const listed = this.isGrown ? DRINKS : DRINKS.filter(isForYoung);
    return this.hasTasted(listed) ? [...listed, SECRET_DRINK] : listed;
  }

  hasTasted(drinks) {
    return drinks.every(({ id }) => this.memory.tasted.includes(id));
  }

  openMenu() {
    this.village.drinksMenu.open({
      drinks: this.menu,
      tasted: this.memory.tasted,
      cents: this.purse.cents,
      glass: { priceOf: (drink) => this.priceOf(drink), does: (drink) => this.order(drink) },
      round: { priceOf: ({ cents }) => cents * GLASSES_IN_ROUND, does: (drink) => this.orderRound(drink) },
      tankard: { priceOf: ({ cents }) => cents + TANKARD_COSTS, does: (drink) => this.orderToGo(drink) },
      onClose: () => this.atBar(),
    });
  }

  priceOf({ cents }) {
    return this.memory.hadFreeBeer ? cents : 0;
  }

  // The tankard is on loan, and one at a time.
  orderToGo(drink) {
    if (this.purse.hasTankard) {
      this.say('urmo', BAR_LINES.oneTankard);
      return;
    }
    const cents = drink.cents + TANKARD_COSTS;
    const isPaid = this.purse.pay(cents);
    if (!isPaid && !this.canOwe(cents)) return;
    this.purse.addTankard(drink.id);
    this.sound.glass();
    this.tell([...(isPaid ? [] : [BAR_LINES.onTheWall]), BAR_LINES.toGo, BAR_LINES.whereToGo].map((says) => ({ by: 'urmo', says })), () => this.atBar());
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

  isTooMuch(drink) {
    return isStrong(drink) && this.drunk + drink.strength > ENOUGH_FOR_ONE_EVENING;
  }

  // The same for everybody, once an evening, and never on the wall.
  orderRound(drink) {
    if (this.hasStoodRound || this.isTooMuch(drink)) {
      this.say('urmo', this.hasStoodRound ? ROUND_LINES.oneAnEvening : BAR_LINES.enough);
      return;
    }
    if (!this.purse.pay(drink.cents * GLASSES_IN_ROUND)) {
      this.say('urmo', ROUND_LINES.tooPoor);
      return;
    }
    this.hasStoodRound = true;
    this.drunk += drink.strength;
    this.keepInMind({ rounds: this.memory.rounds + 1 });
    this.tell([{ by: 'urmo', says: ROUND_LINES.bell, does: () => this.ringBell() }], () => {
      this.village.indoors.lookAt('taps');
      this.company.serve(drink, () => {
        this.company.refill(drink);
        this.raiseGlasses(drink, () => this.takeThanks(drink));
      });
    });
  }

  ringBell() {
    this.village.indoors.lookAt('bell');
    this.company.ring();
  }

  takeThanks(drink) {
    const { rounds } = this.memory;
    this.tell(ROUND_THANKS[(rounds - 1) % ROUND_THANKS.length], () => {
      this.village.indoors.lookAt('plate');
      this.after(0.9, () => {
        this.room.showPlate(rounds);
        this.sound.scratch();
        this.surprises.found.add('round');
        this.after(2.4, () => this.say('urmo', rounds === 1 ? ROUND_LINES.firstMark : ROUND_LINES.marks[rounds % ROUND_LINES.marks.length], () => this.settleDebt(() => this.taste(drink))));
      });
    });
  }

  order(drink) {
    if (this.isTooMuch(drink)) {
      this.say('urmo', BAR_LINES.enough);
      return;
    }
    const cents = this.priceOf(drink);
    const isPaid = this.purse.pay(cents);
    if (!isPaid && !this.canOwe(cents)) return;
    const line = this.remarkOn(drink);
    this.drunk += drink.strength;
    if (!cents) this.keepInMind({ hadFreeBeer: true });
    this.say('urmo', isPaid ? line : BAR_LINES.onTheWall, () => {
      this.village.indoors.lookAt('taps');
      this.company.serve(drink, () => this.raiseGlasses(drink));
    });
  }

  remarkOn(drink) {
    if (drink === SECRET_DRINK) return BAR_LINES.secret;
    if (!isStrong(drink)) return BAR_LINES.sober;
    if (this.drunk) return BAR_LINES.another;
    if (drink.strength < WEAK_BELOW) return BAR_LINES.weak;
    return drink.strength < STRONG_FROM ? BAR_LINES.usual : BAR_LINES.strong;
  }

  raiseGlasses(drink, then = () => this.settleDebt(() => this.taste(drink))) {
    this.village.indoors.lookAt('toast');
    this.company.listenTo('pastor');
    this.talk.tell([{ by: this.company.guests.pastor, says: TOAST.says }]);
    this.after(0.9, () => {
      this.company.toast();
      this.after(1.5, () => {
        this.company.drink(SIP, () => this.sound.swallow());
        this.surprises.found.add(drink === SECRET_DRINK ? 'koera karv' : 'beer');
        this.after(4.2, () => {
          this.talk.stop();
          this.company.listenTo(null);
          then();
        });
      });
    });
  }

  // Whoever has been through the whole menu is told what else there is.
  taste({ id }) {
    const { tasted } = this.memory;
    if (tasted.includes(id)) {
      this.atBar();
      return;
    }
    const before = this.menu.length;
    this.keepInMind({ tasted: [...tasted, id] });
    if (this.menu.length > before) this.say('urmo', BAR_LINES.underTheBar);
    else this.atBar();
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
    this.village.indoors.lookAt('table');
    this.chooseGame(CARD_LINES.invitation, () => this.atBar());
  }

  chooseGame(says, notNow) {
    this.pose('kalju', says, [
      ...Object.entries(GAMES).map(([id, { name }]) => ({ text: name, does: () => this.sitDownTo(id, notNow) })),
      { text: ['Teine kord', 'Some other time'], does: notNow },
    ]);
  }

  // Whoever has not played it before is asked, and can be taught.
  sitDownTo(id, notNow) {
    const { asks, teach } = GAMES[id];
    this.cards = this.games[id];
    if (this.memory.known.includes(id)) {
      this.startCards();
      return;
    }
    this.pose('kalju', asks, [
      { text: ['Oskan küll', 'I know the game'], does: () => this.startCards() },
      { text: ['Õpetage mind', 'Teach me'], does: () => this.tell(teach, () => this.startCards()) },
      { text: ['Teine kord', 'Some other time'], does: notNow },
    ]);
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

  // Whoever is left over pays each of the others.
  settleStake({ isYou, isDraw }) {
    if (!this.stake || isDraw) return;
    if (isYou) this.purse.pay(this.stake * OTHERS_AT_TABLE);
    else this.purse.earn(this.stake, 'at cards');
  }

  leaveCards() {
    if (!this.cards.isOn) return;
    this.cards.stop();
    this.company.backToBar();
    this.settleStake({ isYou: true });
    this.tell([this.stake ? CARD_LINES.walksOut : CARD_LINES.leaving], () => this.atBar());
  }

  afterCards(id, result) {
    const { isYou, isDraw, loser } = result;
    const { loses, youLose } = GAMES[id];
    this.settleStake(result);
    this.keepInMind({ known: [...new Set([...this.memory.known, id])] });
    this.surprises.found.add(id);
    if (id === 'must notsu') this.smearSoot(result);
    const playAgain = () => this.askForMore();
    if (isDraw) this.tell([CARD_LINES.draw], playAgain);
    else if (!isYou) this.tell([{ by: loser, says: loses[loser] }, ...this.treat()], playAgain);
    else this.tell(youLose, () => (id === 'turakas' ? this.tellTale(playAgain) : playAgain()));
  }

  smearSoot({ isYou, loser }) {
    if (isYou) this.isSooty = true;
    else this.company.blacken(loser);
  }

  askForMore() {
    this.ask([
      { text: ['Üks veel', 'One more game'], does: () => this.startCards() },
      { text: ['Teine mäng', 'Another game'], does: () => this.chooseGame(CARD_LINES.another, () => this.backToBar()) },
      { text: ['Tagasi leti äärde', 'Back to the bar'], does: () => this.backToBar() },
    ]);
  }

  // Whoever loses first pays for a kohuke, once an evening.
  treat() {
    if (this.isTreated) return [];
    this.isTreated = true;
    return [{ ...CARD_LINES.treat, does: () => this.purse.add('kohuke') }];
  }

  backToBar() {
    this.company.backToBar();
    this.atBar();
  }

  sayGoodbye() {
    this.say('urmo', this.drunk ? BAR_LINES.goodbyeToMuri : BAR_LINES.goodbye, () => this.village.indoors.leave());
  }

  updateIndoors(dt) {
    super.updateIndoors();
    this.cards.update(dt);
    this.table.update(dt);
  }
}
