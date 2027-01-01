import { Doorway } from './doorway.js';
import { Forge } from './forge.js';
import { inTurn } from './inTurn.js';
import { KALJU } from './kaljuWords.js';
import { houses } from './layout.js';
import { ASKS, CALLS, COMES_IN, FITTING, GOODBYE, INVITE, KEEPS_SHOE, MADE, MADE_AGAIN, NEW_SHOE_WAITS, RIDDLES, WELCOMES } from './smithyWords.js';
import { SmithyRoom } from './smithyRoom.js';
import { clamp } from './util.js';
import { Venue } from './venue.js';

const NAME = ['Sepikoda', 'The smithy'];
const AT_DOOR = [['Astun sisse', 'Step inside'], ['Teine kord', 'Some other time']];
const LOOKS_AROUND = 2.2;
const [HORSE_ARRIVES_AFTER, SMOKES_FOR, FOOT_DOWN_AFTER, LOOKS_AT_WORK] = [1.1, 1.0, 0.7, 2.4];
const FOOT_UP_AFTER = 1.3;
const SHOWS_OFF = 1.2;
const STILL_LOST_EVERY = 3;
const THINGS_TO_MAKE = Object.keys(MADE);
const BURNT_IRON = 'art';
// How the work sounds from the road: a few strokes, and then a long while nothing.
const HEARD = { within: 55, strokes: 4, every: 0.62, rests: [9, 22], loudness: 0.16 };

const house = houses.find(({ type }) => type === 'smithy');

// The village smithy: Hilja, her fire, and what one can do there with one's own hands.
export class Smithy extends Venue {
  constructor(village) {
    super(village, { house, entrance: house.doorstep, name: NAME, storedAs: 'smithy', atDoor: AT_DOOR, viewOf: { hilja: 'hilja', kalju: 'stall' }, memory: { visits: 0, made: [], riddles: 0, forged: 0 } });
    this.doorstep = new Doorway(house);
    this.forge = new Forge(this);
    this.reset();
  }

  reset() {
    super.reset();
    Object.assign(this, { clock: 0, ringsAt: 0, strokes: 0, isRaudiWaiting: false });
  }

  save() {
    return {};
  }

  restore() {}

  get shoe() {
    return this.village.stories.lostShoe.whereabouts;
  }

  update(dt) {
    super.update(dt);
    this.clock += dt;
    this.ringOut();
  }

  ringOut() {
    if (this.clock < this.ringsAt || this.distance > HEARD.within || this.isInviting) return;
    this.sound.anvilRings(HEARD.loudness * clamp(1 - this.distance / HEARD.within, 0, 1));
    this.strokes = (this.strokes + 1) % HEARD.strokes;
    const [least, most] = HEARD.rests;
    this.ringsAt = this.clock + (this.strokes ? HEARD.every : least + Math.random() * (most - least));
  }

  standsAtDoor() {
    this.invite(INVITE);
  }

  openDoor(pause) {
    return SmithyRoom.build(this.village, pause);
  }

  arrive(room) {
    this.company = room.company;
    this.company.settleDown();
    const { visits, made } = this.memory;
    room.show(made);
    this.keepInMind({ visits: visits + 1 });
    this.viewOf.hilja = 'hilja';
    this.after(LOOKS_AROUND, () => {
      this.surprises.found.add('sepikoda');
      this.tell(this.welcome(visits), () => this.atHearth());
    });
  }

  welcome(visits) {
    const lines = visits ? [inTurn(WELCOMES.again, visits - 1)] : WELCOMES.first;
    return [...lines, ...this.newsOfShoe(visits)];
  }

  // The whole story once, and after that a word of it now and then.
  newsOfShoe(visits) {
    if (this.shoe === 'found') return [WELCOMES.seesShoe];
    if (this.shoe === 'shod') return [];
    if (!visits) return WELCOMES.hearsGap;
    return visits % STILL_LOST_EVERY ? [] : [inTurn(WELCOMES.stillLost, visits / STILL_LOST_EVERY)];
  }

  voiceOf(by) {
    return by === 'kalju' ? KALJU : super.voiceOf(by);
  }

  // From one place to the next without the walk in between, because Hilja changes places too.
  moveTo(view) {
    this.viewOf.hilja = view;
    this.village.indoors.showView(view);
  }

  walkTo(view) {
    this.viewOf.hilja = view;
    this.village.indoors.lookAt(view);
  }

  // Says what is to be heard or asked, and nobody's voice with it.
  caption(words) {
    this.game.messageUntil = 0;
    if (words) this.game.say(...words, 600);
  }

  // Everything ends up here again.
  atHearth() {
    const answers = [
      { text: ['Sepistame midagi', 'Forge something'], does: () => this.forgeSomething() },
      { text: ['Mõistata mulle', 'Ask me a riddle'], does: () => this.askRiddle() },
      { text: ['Lähen edasi', 'Back to the road'], does: () => this.sayGoodbye() },
    ];
    if (this.shoe === 'found') answers.unshift({ text: ['Raudi hobuseraud', 'Raudi’s horseshoe'], does: () => this.callKalju() });
    this.pose('hilja', ASKS, answers);
  }

  backToHearth() {
    this.company.settleDown();
    this.moveTo('hilja');
  }

  breakOff() {
    const { from, hasBurnt } = this.forge;
    this.backToHearth();
    if (from === 'shoe') this.tell([hasBurnt ? NEW_SHOE_WAITS : KEEPS_SHOE], () => this.atHearth());
    else this.atHearth();
  }

  callKalju() {
    const { company } = this;
    this.moveTo('anvil');
    this.tell(CALLS, () => company.call(() => this.after(HORSE_ARRIVES_AFTER, () => {
      company.bringHorse();
      this.village.indoors.showView('stall');
      this.sound.snort(0.8);
      this.tell(COMES_IN, () => this.forge.begin({ from: 'shoe', into: 'shoe', onBurnt: () => this.hangUpBurnt(), onDone: () => this.fit() }));
    })));
  }

  // Foot up, hot iron on, six nails, and foot down again.
  fit() {
    const { company } = this;
    company.liftFoot();
    this.moveTo('hoof');
    this.after(FOOT_UP_AFTER, () => this.tell([FITTING.up], () => {
      this.walkTo('sole');
      company.fit();
      this.after(SMOKES_FOR, () => this.tell([FITTING.smoke], () => {
        this.tell([FITTING.nails], () => {});
        company.nail(() => this.after(FOOT_DOWN_AFTER, () => this.setFootDown()));
      }));
    }));
  }

  setFootDown() {
    this.talk.stop();
    this.company.setFootDown();
    this.walkTo('hoof');
    this.after(FOOT_DOWN_AFTER, () => {
      this.sound.hoofRings(1.6);
      this.company.admire();
      this.village.indoors.showView('stall');
      this.surprises.found.add('raudi shod');
      this.isRaudiWaiting = true;
      this.tell([FITTING.down, FITTING.paid], () => {
        this.backToHearth();
        this.atHearth();
      });
    });
  }

  // One after another, and from the beginning when everything is there.
  forgeSomething() {
    const made = this.memory.made.filter((shape) => shape !== BURNT_IRON);
    const into = THINGS_TO_MAKE.find((shape) => !made.includes(shape)) ?? inTurn(THINGS_TO_MAKE, this.memory.forged);
    this.forge.begin({ from: 'bar', into, onBurnt: () => this.hangUpBurnt(), onDone: () => this.showWork(into, !made.includes(into)) });
  }

  showWork(shape, isNew) {
    this.company.quench();
    this.hangUp(shape);
    this.after(LOOKS_AT_WORK, () => {
      this.moveTo('works');
      this.after(SHOWS_OFF, () => this.tell(isNew ? MADE[shape] : [inTurn(MADE_AGAIN, this.memory.forged)], () => {
        this.backToHearth();
        this.atHearth();
      }));
    });
  }

  hangUp(shape) {
    if (this.memory.made.includes(shape)) return;
    this.keepInMind({ made: [...this.memory.made, shape] });
    this.room.show(this.memory.made);
  }

  hangUpBurnt() {
    this.surprises.found.add('white heat');
    this.hangUp(BURNT_IRON);
  }

  askRiddle() {
    const { riddles } = this.memory;
    const { asks, answers } = inTurn(RIDDLES, riddles);
    this.keepInMind({ riddles: riddles + 1 });
    this.pose('hilja', asks, answers.map(({ text, reply }) => ({ text, does: () => this.tell([reply], () => this.atHearth()) })));
  }

  sayGoodbye() {
    this.tell([inTurn(GOODBYE, this.memory.visits)], () => this.village.indoors.leave());
  }

  // Kalju has waited, and sets off as you come out.
  leave() {
    if (this.isRaudiWaiting) this.village.stories.kaljusRide.leaveFrom(house.gate);
    this.isRaudiWaiting = false;
    this.company.settleDown();
    super.leave();
  }
}
