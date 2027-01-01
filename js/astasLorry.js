import * as THREE from 'three';
import { ASK_KAJA, ASTA, AWAKE, CAN_TAKEN, CHATTER, CRANKING, GIVES, HELLO, HUSH, KAJA_GIVES, KAJA_IS_COLD, NEEDS_WATER, NEWS, OFFER, ON_THE_WAY, POUR, POURING, STILL_EMPTY, TAKE_CAN } from './astasWords.js';
import { CarOffer } from './carOffer.js';
import { distanceToObstacle } from './colliders.js';
import { houses } from './layout.js';
import { CAN, milkCan } from './milkCan.js';
import { nearby } from './tailor.js';
import { Talk } from './talk.js';
import { TEN_LITRES, WaitingLorry } from './waitingLorry.js';

const FIND = 'hot water';
const [HOME, SAUNA] = ['lepa', 'ranna'];
const AT_WINDOW = new THREE.Vector3();
const PARKED = { right: 20.5, out: 11, turned: -0.3 };
const TALKS_WITHIN = 11;
const STOOD_FOR = 0.8;
const SAYS_MORE_AFTER = 22;
const TALKS_AGAIN_BEYOND = 28;
const HEARS_HORN_WITHIN = 24;
const LEFT_BEHIND = 60;
const SEEN_WITHIN = 26;
const LINE_STAYS = 5;
const ASKS_WITHIN = 9;
const CHEERS_AFTER = 2.9;
const STEAMS_EVERY = 0.14;
const SAYS_ON_THE_WAY_BEYOND = 70;
const KEEPS_OFF_CAR = 0.6;
const ON_RACK = { x: -0.20, y: 1.475, z: -0.05 };
// Where the eye is while she talks, and while the water goes in: seen from the lorry.
const SEEN_FROM = {
  talking: [[3.1, 1.65, 6.1], [1.4, 1.65, 6.9], [4.9, 1.65, 4.6], [-1.2, 1.7, 7.0]],
  waking: [[-2.9, 1.75, 5.9], [-3.9, 1.75, 4.6], [3.4, 1.7, 6.0], [0.4, 1.8, 7.6]],
};
// The lines stand above, the answers below.
const LOOKS = { talking: { at: [0.85, 1.20, 2.1], size: 1.55 }, waking: { at: [0.70, 1.15, 2.5], size: 1.75 } };

const quoted = ([estonian, english]) => [`${ASTA.name}: „${estonian}“`, `“${english}”`];
const [home, sauna] = [HOME, SAUNA].map((wanted) => houses.find(({ id }) => id === wanted));

function parkedAt({ right, out, turned }) {
  const { x, z, yaw, right: across, front } = home;
  return { x: x + across.x * right + front.x * out, z: z + across.z * right + front.z * out, yaw: yaw + turned };
}

const BERTH = parkedAt(PARKED);

// Asta used to wake the lorry every morning with a can of hot water. Somebody has to bring her one more.
export class AstasLorry {
  constructor(scene, village) {
    const { physics, game, sound, surprises, album, passenger, puffs } = village;
    Object.assign(this, { village, player: physics, game, sound, surprises, album, passenger, puffs });
    this.waiting = nearby(BERTH, () => new WaitingLorry(scene, village));
    this.can = nearby(BERTH, () => milkCan().build(village.car.materials.figure));
    this.talk = new Talk(village);
    this.voices = {
      asta: { ...ASTA, person: this.waiting.person },
      heino: { name: home.person, pitch: 104 },
      kaja: { name: sauna.person, pitch: 212 },
    };
    this.offer = new CarOffer(village, { id: 'kolhoosnik', lines: OFFER, quoted, says: (line) => this.say(line), berth: () => this.waiting.berth, leave: () => this.takeAway() });
    this.clock = 0;
    surprises.news.push((id) => (this.isDone ? NEWS[id] ?? null : null));
    this.reset();
  }

  get isDone() {
    return this.album.found.has(FIND);
  }

  // stage: 'asleep', 'fetching' with an empty can, 'carrying' a full one, 'waking', 'awake'.
  reset() {
    this.offer.withdraw();
    this.talk.stop();
    this.takeAway();
    Object.assign(this, { stage: 'asleep', filmed: null, shot: null, hasMet: false, told: 0, stoodFor: 0, talksAt: 0, hasHushed: false, hasCheered: false, hasToldOnTheWay: false, hasToldCrank: false, steamsAt: 0, wokeAt: null, hasOffered: false });
    this.showCan();
    if (this.isDone) return;
    this.waiting.stand(BERTH);
    this.isThere = true;
  }

  save() {
    return { hasMet: this.hasMet, stage: this.stage };
  }

  // Whoever stopped in the middle of it brings the full can once more.
  restore({ hasMet, stage }) {
    if (this.isDone) return;
    Object.assign(this, { hasMet, stage: ['waking', 'awake'].includes(stage) ? 'carrying' : stage });
    this.showCan();
  }

  takeAway() {
    if (this.isThere) this.waiting.leave();
    this.isThere = false;
  }

  // Rides where everything rides that somebody has to have tonight.
  showCan() {
    const isAboard = ['fetching', 'carrying'].includes(this.stage);
    if (isAboard && !this.can.parent) {
      this.can.scale.setScalar(TEN_LITRES);
      this.can.position.set(ON_RACK.x, ON_RACK.y, ON_RACK.z);
      this.village.car.rack.add(this.can);
    }
    this.can.visible = isAboard;
  }

  get distance() {
    return Math.hypot(this.player.x - BERTH.x, this.player.z - BERTH.z);
  }

  get isCarStill() {
    return Math.hypot(this.player.vx, this.player.vz) < 0.5;
  }

  get isAtHand() {
    return this.isThere && this.distance < TALKS_WITHIN && this.isCarStill;
  }

  get isAtKajas() {
    const { player: { x, z }, surprises } = this;
    return Math.hypot(x - sauna.yard.x, z - sauna.yard.z) < ASKS_WITHIN && !surprises.noteOnDoorOf(sauna) && this.isCarStill;
  }

  get isSaunaCold() {
    const { game } = this;
    return Boolean(game.delivers && game.evening.chimneysAreCold && game.expects(SAUNA));
  }

  get maySpeak() {
    const { game, choice, isAtTheWheel } = this.village;
    return ['driving', 'finished'].includes(game.state) && !game.isWrappingUp && !game.isTalking && !choice.isOpen && isAtTheWheel && !game.race;
  }

  update(dt) {
    this.clock += dt;
    this.talk.update();
    if (this.stage === 'carrying') this.carry();
    if (!this.isThere) return;
    const { distance } = this;
    if (distance > TALKS_AGAIN_BEYOND) Object.assign(this, { talksAt: 0, hasHushed: false });
    this.film();
    this.waiting.live(dt, { distance, listener: this.isAtHand && (this.talk.isGoing || this.offer.isOpen) ? this.shot?.viewpoint ?? null : null });
    this.stoodFor = this.isAtHand ? this.stoodFor + dt : 0;
    if (this.stage === 'waking') this.wake();
    else if (this.stage === 'awake') this.partWithIt(distance);
    else this.greet();
  }

  greet() {
    if (this.stoodFor < STOOD_FOR || this.clock < this.talksAt || !this.maySpeak || this.talk.isGoing || this.stage === 'carrying') return;
    this.talksAt = this.clock + SAYS_MORE_AFTER;
    const isNew = !this.hasMet;
    this.hasMet = true;
    if (isNew) this.tell([...HELLO, NEEDS_WATER]);
    else if (this.stage === 'fetching') this.tell([this.told++ % 2 ? this.nextLine() : STILL_EMPTY]);
    else this.tell([this.told++ % 2 ? NEEDS_WATER : this.nextLine()]);
  }

  nextLine() {
    return CHATTER[Math.floor(this.told / 2) % CHATTER.length];
  }

  get deed() {
    if (!this.maySpeak && !this.talk.isGoing) return null;
    if (this.stage === 'fetching' && this.isAtKajas) return { says: ASK_KAJA, does: () => this.askKaja() };
    if (!this.isAtHand || this.stoodFor < STOOD_FOR || !this.hasMet) return null;
    if (this.stage === 'asleep') return { says: TAKE_CAN, does: () => this.takeCan() };
    return this.stage === 'carrying' ? { says: POUR, does: () => this.pour() } : null;
  }

  takeCan() {
    this.stage = 'fetching';
    this.showCan();
    this.sound.clank();
    this.talksAt = this.clock + SAYS_MORE_AFTER;
    this.tell([CAN_TAKEN]);
  }

  askKaja() {
    const { kaja } = this.voices;
    if (this.isSaunaCold) {
      this.talk.tell([{ by: kaja, says: KAJA_IS_COLD }]);
      return;
    }
    this.stage = 'carrying';
    this.sound.slosh();
    this.sound.waterOnStones(0.5);
    this.talk.tell(KAJA_GIVES.map((says) => ({ by: kaja, says })));
  }

  // Steam all the way, and a word about it once one is under way.
  carry() {
    const isUnderWay = Math.hypot(this.player.x - sauna.x, this.player.z - sauna.z) > SAYS_ON_THE_WAY_BEYOND;
    if (!this.hasToldOnTheWay && isUnderWay && this.maySpeak && !this.talk.isGoing) {
      this.hasToldOnTheWay = true;
      this.passenger.bark();
      this.game.say(...ON_THE_WAY, LINE_STAYS);
    }
    if (this.clock < this.steamsAt) return;
    this.steamsAt = this.clock + STEAMS_EVERY;
    const from = this.can.localToWorld(AT_WINDOW.set(0, CAN.height, 0));
    this.puffs.emit(from, { x: this.player.vx * 0.55, y: 0.6, z: this.player.vz * 0.55 }, { size: 0.10, growth: 0.6, life: 1.3, alpha: 0.40, gravity: -0.1 });
  }

  pour() {
    this.talk.stop();
    this.stage = 'waking';
    this.showCan();
    this.waiting.takeCan();
    this.tell([POURING]);
  }

  wake() {
    const { waiting } = this;
    if (waiting.isCranking && !this.hasToldCrank) {
      this.hasToldCrank = true;
      this.tell([CRANKING]);
    }
    if (!waiting.isRunning) return;
    Object.assign(this, { stage: 'awake', wokeAt: this.clock });
    this.offer.holdBackNews();
    this.talk.tell([...AWAKE.map(({ by, says }) => ({ by: this.voices[by], says })), { by: this.voices.asta, says: GIVES }]);
  }

  partWithIt(distance) {
    if (!this.hasCheered && (this.clock > this.wokeAt + CHEERS_AFTER || !this.isAtHand)) this.cheer();
    if (this.hasCheered && !this.hasOffered && !this.talk.isGoing) {
      this.hasOffered = true;
      if (this.isAtHand) this.offer.make();
      else this.offer.sendToGarage();
    }
    if (this.offer.isOpen && !this.isCarStill) this.offer.driveOff();
    const isInUse = this.village.car.car.id === this.offer.id;
    if (isInUse || (this.hasOffered && !this.offer.isOpen && !this.talk.isGoing && distance > LEFT_BEHIND)) this.takeAway();
  }

  // By then she has turned round and thrown up her arms.
  cheer() {
    this.hasCheered = true;
    this.passenger.perform('joy');
    this.surprises.found.add(FIND);
  }

  tell(lines, onEnd) {
    this.talk.tell(lines.map((says) => ({ by: this.voices.asta, says })), onEnd);
  }

  say(line) {
    this.sound.mumble(3 + Math.round(line[0].length / 10), this.voices.asta.pitch);
    this.game.say(...quoted(line), LINE_STAYS);
  }

  hearHorn() {
    if (!this.isThere || ['waking', 'awake'].includes(this.stage) || this.hasHushed || !this.maySpeak || this.distance > HEARS_HORN_WITHIN) return false;
    this.hasHushed = true;
    this.say(HUSH);
    return true;
  }

  get view() {
    return ['waking', 'awake'].includes(this.stage) ? 'waking' : 'talking';
  }

  get isWatched() {
    return this.isAtHand && (this.talk.isGoing || this.offer.isOpen || this.stage === 'waking' || (this.stage === 'awake' && !this.hasOffered));
  }

  // Looked for once at the beginning of each view.
  film() {
    const view = this.isWatched ? this.view : null;
    if (view === this.filmed) return;
    this.filmed = view;
    this.shot = view && this.shotOf(view);
  }

  // From behind the own car nobody would see anything.
  shotOf(view) {
    const { x, z, yaw } = this.player;
    const car = { box: true, x, z, yaw, hx: 0.95, hz: 2.0 };
    const onLorry = (at) => this.waiting.root.localToWorld(new THREE.Vector3(...at));
    const places = SEEN_FROM[view].map(onLorry);
    const viewpoint = places.find((at) => distanceToObstacle(car, at.x, at.z) > KEEPS_OFF_CAR) ?? places.at(-1);
    const { at, size } = LOOKS[view];
    return Object.assign(onLorry(at), { size, viewpoint });
  }

  get attraction() {
    return this.isWatched ? this.shot : null;
  }

  get spectacle() {
    if (!this.isThere) return [];
    const { distance } = this;
    return [{ x: BERTH.x, z: BERTH.z, distance, seen: distance < SEEN_WITHIN, isHushed: this.talk.isGoing }];
  }
}
