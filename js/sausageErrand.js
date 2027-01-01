import { Question } from './question.js';
import { LET_IT_OUT, POSTMAN, YOUR_ANSWERS, YOU_LAUGH } from './sausageWords.js';
import { clamp, lerp, smoothstep } from './util.js';

const KNOWS = 'vorstipaine';
const FINDS = { straight: 'straight face', laughed: 'caught it too' };
const NOT_SENT = { stage: 'none', answer: null, outcome: null, looksSince: null, dogSince: null, blessesAt: null, ridesOnAt: null, nearness: 0, hasCalled: false };
// What he has been given by the time he meets you, and where he carries it.
const BROUGHT = { collar: { on: 'rider', at: [0, 0.460, 0.035], turned: [0.85, 0, 0] }, rim: { on: 'bicycle', at: [0, 0.930, -0.735], turned: [-1.50, 0, 0] } };
const YOURS = { brush: { on: 'bicycle', at: [0.130, 0.930, -0.660], turned: [0, 2.60, -0.20] }, rope: { on: 'bicycle', at: [0.030, 1.095, -0.500], turned: [0.10, 1.45, 0] } };
// Where he stands beside the pot, as seen from it.
const BESIDE_POT = { x: 2.80, z: -0.20, turn: -0.90 };
const CALLS_WITHIN = 26;
const CALL_STAYS = 3;
const GONE_BEYOND = 13;
const GETS_THERE_BEYOND = 75;
// There is post to deliver, so he does not wait for you for ever.
const STAYS = { seconds: 240, unseenBeyond: 125 };
// How long he looks before he notices the dog, how long he looks at the dog, and how long all of it takes.
const STARES = { you: 5.8, dog: 4.6, inAll: 14.5 };
const LAUGHS_FOR = 2.2;
// The longer he looks, the nearer he seems, and the harder it is to keep one's shoulders still.
const SEEMS_NEARER = 0.62;
const LETS_GO_IN = { straight: 1.3, laughed: 0.45, left: 1.3 };
const SHOULDERS = { shake: 0.0035, quick: 41, comes: 1.9 };
const LAUGHTER = { shake: 0.011, quick: 31 };
const SPEAKS_OF_LOAD = new Set([...POSTMAN.asks.map((lines) => lines.at(-1)), ...YOUR_ANSWERS.filter(({ tool }) => tool).map(({ reply }) => reply)]);
const prefersStillness = matchMedia('(prefers-reduced-motion: reduce)');

export const ERRAND_FINDS = Object.values(FINDS);

// Somebody else is sent for the sausage bender, and this time it is you who knows better. Whoever can keep a straight face is not the only one.
export class SausageErrand {
  constructor(village, { tools, pot }) {
    const { game, sound, surprises, album, passenger } = village;
    Object.assign(this, { village, tools, pot, game, sound, surprises, album, passenger, clock: 0, postman: null }, NOT_SENT);
    this.question = new Question(village);
  }

  isKnown(find) {
    return this.album.found.has(find);
  }

  // Until one of the two pictures is in the album he is sent on every evening.
  get isFirst() {
    return this.isPossible && !ERRAND_FINDS.some((find) => this.isKnown(find));
  }

  get isPossible() {
    return this.isKnown(KNOWS) && !ERRAND_FINDS.every((find) => this.isKnown(find)) && !this.village.stories.postman.isInBed;
  }

  // stage: 'none', 'sent' until he has put everything on, 'asking', 'staring', 'lent' or 'atThePot'. answer: which one of yours he got. outcome: 'straight', 'laughed' or 'left'.
  begin() {
    if (!this.isPossible) return;
    this.postman = this.village.stories.postman;
    this.stage = 'sent';
  }

  end() {
    this.question.withdraw();
    this.lookAway();
    if (this.postman?.isTelling) this.postman.breakOff();
    this.postman?.send(null);
    Object.assign(this, { postman: null }, NOT_SENT);
  }

  save() {
    const { stage, answer, outcome } = this;
    return { stage, answer, outcome };
  }

  restore({ stage, answer, outcome } = NOT_SENT) {
    this.end();
    if (stage === 'none') return;
    this.postman = this.village.stories.postman;
    const asksAgain = stage === 'staring';
    Object.assign(this, asksAgain ? { stage: 'asking' } : { answer, outcome, stage });
    if (stage === 'sent') return;
    this.setOut();
    if (this.answer !== null) this.carry(YOURS, YOUR_ANSWERS[answer].tool);
    if (stage === 'atThePot') this.comeBack();
  }

  get isOut() {
    return !['none', 'atThePot'].includes(this.stage);
  }

  get isBack() {
    return this.stage === 'atThePot';
  }

  get isAsking() {
    return this.stage === 'asking' && !this.question.isOpen;
  }

  get isStaring() {
    return this.stage === 'staring';
  }

  get isLooking() {
    return this.isStaring && this.looksSince !== null;
  }

  // He stays where he is until this is settled.
  get holds() {
    return this.question.isOpen || this.isStaring || this.blessesAt !== null || (this.stage === 'asking' && this.postman.isTelling);
  }

  get isAboutLoad() {
    return this.postman.isTelling && SPEAKS_OF_LOAD.has(this.postman.saying);
  }

  get deed() {
    return this.isLooking ? { says: LET_IT_OUT, does: () => this.laugh() } : null;
  }

  carry(places, id) {
    if (!id) return;
    const { rider, bicycle } = this.postman.cyclist;
    const { on, ...how } = places[id];
    this.tools.hangOn({ rider: rider.body, bicycle: bicycle.root }[on], id, how);
  }

  setOut() {
    for (const id of Object.keys(BROUGHT)) this.carry(BROUGHT, id);
    this.postman.send(this);
  }

  // away: how far the car is from the pot.
  update(dt, away) {
    this.clock += dt;
    if (this.stage === 'none') return;
    if (this.isBack) {
      if (away > STAYS.unseenBeyond && this.clock > this.ridesOnAt) this.end();
      return;
    }
    this.nearness = this.isLooking ? this.sureness : Math.max(0, this.nearness - dt / LETS_GO_IN[this.outcome ?? 'left']);
    const isUnseen = !this.postman.root.visible;
    if (this.stage === 'sent' && isUnseen) {
      this.stage = 'asking';
      this.setOut();
    }
    if (this.stage === 'asking') this.seekAnswer();
    if (this.isStaring) this.stare();
    if (this.blessesAt !== null && this.clock > this.blessesAt) this.bless();
    if (this.stage === 'lent' && isUnseen && away > GETS_THERE_BEYOND) this.comeBack();
  }

  get isLeftAlone() {
    return this.postman.distance > GONE_BEYOND || this.postman.isDown;
  }

  seekAnswer() {
    if (this.question.isOpen) {
      if (this.isLeftAlone) this.question.withdraw();
      else this.question.insist();
      return;
    }
    if (this.hasCalled || this.postman.distance > CALLS_WITHIN || this.postman.isStopped || !this.postman.maySpeak) return;
    this.hasCalled = true;
    this.sound.bicycleBell(0.9);
    this.game.say(...this.postman.quoted(POSTMAN.calls), CALL_STAYS);
  }

  ask(introduction) {
    this.hasCalled = true;
    const lines = POSTMAN.asks[this.isFirst ? 0 : 1];
    this.postman.tell([...introduction, ...lines], () => {
      this.question.ask(this.postman.quoted(lines.at(-1)), YOUR_ANSWERS.map(({ says }) => says), (index) => this.take(index));
    });
  }

  take(index) {
    const { tool, reply, wonders } = YOUR_ANSWERS[index];
    Object.assign(this, { stage: 'staring', answer: index, looksSince: null, dogSince: null });
    this.carry(YOURS, tool);
    if (tool) this.sound.thump(0.5);
    this.postman.tell([reply, wonders], () => {
      this.looksSince = this.clock;
      this.game.say(...POSTMAN.looksAtYou, STARES.you);
    });
  }

  stare() {
    if (this.isLeftAlone) {
      this.settle('left');
      return;
    }
    if (this.looksSince === null || this.postman.talk.isGoing) return;
    if (this.dogSince !== null && this.clock > this.dogSince + STARES.dog) this.believe();
    else if (this.dogSince === null && this.clock > this.looksSince + STARES.you) this.noticeDog();
  }

  noticeDog() {
    this.postman.tell([POSTMAN.noticesDog], () => {
      this.dogSince = this.clock;
      this.game.say(...POSTMAN.dogLooksAway, STARES.dog);
    });
  }

  get sureness() {
    return clamp((this.clock - this.looksSince) / STARES.inAll, 0, 1);
  }

  comeCloser(view) {
    view.size *= lerp(1, SEEMS_NEARER, smoothstep(0, 1, this.nearness));
    view.sways = prefersStillness.matches ? 0 : this.trembling;
  }

  // Held back it comes in waves. Let out it takes a while to die down.
  get trembling() {
    if (this.blessesAt !== null) return LAUGHTER.shake * Math.max(0, (this.blessesAt - this.clock) / LAUGHS_FOR) * Math.sin(this.clock * LAUGHTER.quick);
    if (!this.isLooking) return 0;
    const { shake, quick, comes } = SHOULDERS;
    return shake * this.nearness * Math.max(0, Math.sin(this.clock * comes)) * Math.sin(this.clock * quick);
  }

  // Whatever was said about the look goes with it.
  lookAway() {
    if (this.isLooking) this.game.messageUntil = 0;
  }

  settle(outcome) {
    this.lookAway();
    this.stage = 'lent';
    this.outcome = outcome;
    if (FINDS[outcome]) this.surprises.found.add(FINDS[outcome]);
  }

  believe() {
    this.settle('straight');
    this.passenger.perform('perk');
    this.postman.tell([YOUR_ANSWERS[this.answer].believes], () => this.postman.goOn());
  }

  laugh() {
    const { postman } = this;
    this.settle('laughed');
    this.sound.burstOutLaughing();
    this.passenger.perform('joy');
    postman.talk.stop();
    this.game.say(...YOU_LAUGH, LAUGHS_FOR);
    this.blessesAt = this.clock + LAUGHS_FOR;
  }

  bless() {
    const { postman } = this;
    this.blessesAt = null;
    if (!this.isLeftAlone) postman.tell([POSTMAN.blesses[postman.isWell ? 'well' : 'ill']], () => postman.goOn());
  }

  // A horn is a way of laughing, too, and need not wait until he has finished.
  hearHorn() {
    if (!this.isStaring) return false;
    this.laugh();
    return true;
  }

  comeBack() {
    this.stage = 'atThePot';
    this.ridesOnAt = this.clock + STAYS.seconds;
    this.postman.waitAt(this.pot.placeBeside(BESIDE_POT), this.pot);
  }

  takeRing() {
    this.postman.cyclist.holdUp(this.pot.fire.oneMore);
  }

  // What he has to say beside the pot, now that it does not matter any more.
  get confession() {
    return [POSTMAN.atThePot[this.outcome], POSTMAN.everyYear].map((says) => ({ by: this.postman.voice, says: this.postman.asSaid(says) }));
  }

  isSpeaking({ speaker }) {
    return speaker !== null && speaker === this.postman?.voice;
  }

  placeOf(find) {
    if (!this.postman || !ERRAND_FINDS.includes(find)) return null;
    return find === FINDS.laughed ? this.postman.withLoad : this.postman.portrait;
  }
}
