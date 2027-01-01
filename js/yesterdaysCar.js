import * as THREE from 'three';
import { CarOffer } from './carOffer.js';
import { distanceToObstacle } from './colliders.js';
import { HOSTS } from './hosts.js';
import { groundHeight, houses } from './layout.js';
import { nearby } from './tailor.js';
import { Talk } from './talk.js';
import { WaitingCar } from './waitingCar.js';

const FIND = 'yesterday';
const [LETTER, REPLY] = ['letter from 1987', 'answer'];
const HOME = 'vana';
const AT_WINDOW = new THREE.Vector3();
const PARKED = { right: 15.8, out: 4, turned: -0.45 };
const TALKS_WITHIN = 9.5;
const STOOD_FOR = 0.8;
const SAYS_MORE_AFTER = 22;
const TALKS_AGAIN_BEYOND = 26;
const HEARS_HORN_WITHIN = 24;
const LEFT_BEHIND = 60;
const SEEN_WITHIN = 24;
const LINE_STAYS = 5;
const TUG_TELLS_AFTER = 0.55;
const ADMIRES_FOR = 2.6;
const LOOKS_FIRST_FOR = 1.1;
const KEEPS_OFF_CAR = 0.5;
const SEEN_FROM = [[-4.9, 1.60, 3.0], [-3.9, 1.60, 4.6], [-5.6, 1.65, 1.4], [-2.2, 1.65, 5.6]].map((at) => new THREE.Vector3(...at));
// The lines stand above, the answers below.
const LOOKS = { talking: { x: -1.25, y: 1.25, z: 1.2, size: 0.92 }, pulling: { x: -0.95, y: 1.25, z: 0.1, size: 0.88 }, open: { x: -0.95, y: 1.38, z: -0.1, size: 1.5 } };

const HELLO = [
  ['Ära puutu! See pole minu oma. Üks mees jättis siia ja ütles, et on eile tagasi.', 'Do not touch! It is not mine. A man left it here and said he would be back yesterday.'],
  ['See oli aastal 1987. Ma pühin ta igal õhtul puhtaks, siis on viisakas vastu võtta.', 'That was in 1987. I sweep it every evening, so that it is decent when he comes.'],
];
const WAITS_FOR_LETTER = ['Ma ootan üldse palju. Teda, kevadet ja üht kirja.', 'I do a lot of waiting. For him, for spring and for a letter.'];
const LETTER_CAME = ['Kiri tuli kohale! Nüüd ootab Uno vastust. Olgu, tema kord.', 'The letter came! Now Uno is waiting for the answer. Well, it is his turn.'];
const WAITS = [
  ['Ta küsis, mis aasta praegu on. Ma ütlesin. Tema ütles: „Juba?“', 'He asked what year it was. I told him. He said: “Already?”'],
  ['Uksed käivad üles. Ta tegi need kolm korda lahti ja kinni. Keegi ei plaksutanud.', 'The doors go up. He opened and shut them three times. Nobody clapped.'],
  ['Hoian talle kohvi soojas. Esimesed kümme aastat oli see veel kohvi.', 'I am keeping his coffee warm. For the first ten years it was still coffee.'],
  ['Üks kana on ka kadunud. Eilsest saati.', 'One of my hens is missing too. Since yesterday.'],
];
const GIVES = [
  ['Ma ütlesin Unole jah. Kaht meest ma korraga ei oota.', 'I have said yes to Uno. I do not wait for two men at once.'],
  ['Võta see masin endale. Ainult uksed on kinni külmunud.', 'You take the machine. Only, the doors are frozen shut.'],
];
const PULL = ['Tõmba ust', 'Pull the door'];
const TUGS = [
  { sounds: ({ sound }) => sound.creak(), says: ['Tõmbame koos! Nagu naerist.', 'Pull together! Like the turnip in the story.'] },
  { sounds: ({ sound }) => sound.crack(0.5), says: ['Koer ka! Ilma koerata ei tulnud ka naeris välja.', 'The dog too! Without the dog they never got the turnip out either.'] },
];
const HEN_FOUND = ['Näe! Ja me otsisime teda eilsest saati.', 'There she is! We have been looking for her since yesterday.'];
const OFFER = {
  takeIt: ['Sõida ettevaatlikult. Kui teda näed, ütle, et ma enam ei oota.', 'Drive carefully. If you meet him, tell him I have stopped waiting.'],
  climbAboard: ['Poen ukse alla', 'Duck under the door'],
  behindCurtain: ['Muri otsib käepidet', 'Muri is looking for the handle'],
  takesYourCar: ['Sinu auto viib garaaži Uno. Tema kiri oli kaua teel, autoga läheb kiiremini.', 'Uno will take your car to the garage. His letter took a while. By car he is quicker.'],
  bringsIt: ['Uno viib ta sulle garaaži. Eile juba viis.', 'Uno will take it to your garage. He already did, yesterday.'],
};
const HUSH = ['Ära tuututa! Ma juba mõtlesin, et see on tema.', 'Do not honk! For a moment I thought it was him.'];
const OUT_HERE = ['Mind ei ole kodus! Ma olen siin, auto juures.', 'I am not at home! I am over here, by the car.'];
const NEWS = {
  vana: ['Õhtuti ei ole enam midagi pühkida. Pühkisin siis kassi.', 'There is nothing left to sweep in the evenings. So I swept the cat.'],
  metsa: ['… Nüüd on seal, kuhu parkida.', '… Now there is somewhere to park.'],
};

const quoted = ([estonian, english]) => [`Õie: „${estonian}“`, `“${english}”`];
const home = houses.find(({ id }) => id === HOME);

function parkedAt({ right, out, turned }) {
  const { x, z, yaw, right: across, front } = home;
  return { x: x + across.x * right + front.x * out, z: z + across.z * right + front.z * out, yaw: yaw + turned };
}

const BERTH = parkedAt(PARKED);

// Õie waits for somebody who left his car with her in 1987. Once she has stopped waiting, one only has to get the door open.
export class YesterdaysCar {
  constructor(scene, village) {
    const { physics, game, sound, surprises, album, passenger } = village;
    Object.assign(this, { village, player: physics, game, sound, surprises, album, passenger });
    this.waiting = nearby(BERTH, () => new WaitingCar(scene, village));
    this.talk = new Talk(village);
    this.voice = { name: HOSTS.vana.name, pitch: HOSTS.vana.pitch, person: this.waiting.person };
    this.offer = new CarOffer(village, { id: 'eilne', lines: OFFER, quoted, says: (line) => this.say(line), berth: () => this.waiting.berth, leave: () => this.takeAway() });
    this.clock = 0;
    surprises.news.unshift((id) => this.newsAt(id));
    this.reset();
  }

  get isDone() {
    return this.album.found.has(FIND);
  }

  newsAt(id) {
    if (id === HOME && this.isThere && !this.waiting.isKeeperIn) return OUT_HERE;
    return this.isDone ? NEWS[id] ?? null : null;
  }

  get isOpen() {
    return this.openedAt !== null;
  }

  get isFree() {
    return this.album.found.has(REPLY);
  }

  reset() {
    this.offer.withdraw();
    this.talk.stop();
    this.takeAway();
    Object.assign(this, { hasMet: false, isGiven: false, told: 0, tugs: 0, tuggedAt: null, openedAt: null, hasOffered: false, stoodFor: 0, talksAt: 0, hasHushed: false });
    if (this.isDone) return;
    this.waiting.stand(BERTH);
    this.isThere = true;
  }

  save() {
    return { hasMet: this.hasMet };
  }

  restore({ hasMet }) {
    this.hasMet = hasMet;
  }

  takeAway() {
    if (this.isThere) this.waiting.leave();
    this.isThere = false;
  }

  get distance() {
    return Math.hypot(this.player.x - BERTH.x, this.player.z - BERTH.z);
  }

  get isCarStill() {
    return Math.hypot(this.player.vx, this.player.vz) < 0.5;
  }

  get isBeside() {
    return this.distance < TALKS_WITHIN && this.isCarStill;
  }

  get isAtHand() {
    return this.isThere && !this.waiting.isKeeperIn && this.isBeside;
  }

  get maySpeak() {
    const { game, choice, chauffeur, stroll } = this.village;
    return ['driving', 'finished'].includes(game.state) && !game.isWrappingUp && !game.isTalking && !choice.isOpen && !chauffeur.isDriving && !stroll.isGoing && !game.race;
  }

  update(dt) {
    this.clock += dt;
    this.talk.update();
    if (!this.isThere) return;
    const { distance } = this;
    if (distance > TALKS_AGAIN_BEYOND) Object.assign(this, { talksAt: 0, hasHushed: false });
    this.openToVisitors(distance);
    this.waiting.live(dt, { distance, listener: this.isAtHand && (this.talk.isGoing || this.offer.isOpen) ? this.viewpoint : null });
    this.stoodFor = this.isAtHand ? this.stoodFor + dt : 0;
    if (this.isOpen) this.partWithIt(distance);
    else this.greet();
    if (this.tuggedAt !== null && this.clock > this.tuggedAt + TUG_TELLS_AFTER) this.endTug();
  }

  // Whoever comes to see her is let in at the door, so she cannot be out here. Nobody sees her go or come back.
  openToVisitors(distance) {
    const { traffic } = this.village.stories;
    if (distance > LEFT_BEHIND) this.waiting.isKeeperIn = traffic.isVisited(HOME);
    else if (traffic.hosts.isAtDoor(HOME)) this.waiting.isKeeperIn = true;
  }

  greet() {
    if (this.stoodFor < STOOD_FOR || this.clock < this.talksAt || this.isGiven || !this.maySpeak || this.talk.isGoing) return;
    this.talksAt = this.clock + SAYS_MORE_AFTER;
    const hello = this.hasMet ? [] : HELLO;
    this.hasMet = true;
    if (!this.isFree) this.tell(hello.length ? hello : [this.nextLine()]);
    else {
      this.isGiven = true;
      this.tell([...hello, ...GIVES], () => this.waiting.comeToDoor());
    }
  }

  nextLine() {
    const lines = [this.album.found.has(LETTER) ? LETTER_CAME : WAITS_FOR_LETTER, ...WAITS];
    return lines[this.told++ % lines.length];
  }

  get deed() {
    const mayPull = this.isAtHand && !this.isOpen && this.waiting.isAtDoor && this.tuggedAt === null;
    return mayPull && (this.maySpeak || this.talk.isGoing) ? { says: PULL, does: () => this.pull() } : null;
  }

  pull() {
    this.talk.stop();
    this.tuggedAt = this.clock;
    this.waiting.tug();
  }

  endTug() {
    this.tuggedAt = null;
    const tug = TUGS[this.tugs++];
    if (!tug) {
      this.open();
      return;
    }
    tug.sounds(this);
    this.tell([tug.says]);
  }

  open() {
    this.passenger.bark();
    this.sound.crack(0.8);
    this.sound.whoosh();
    this.sound.squawk(0.25);
    this.waiting.flyOpen();
    this.game.messageUntil = 0;
    this.openedAt = this.clock;
    this.offer.holdBackNews();
  }

  partWithIt(distance) {
    if (!this.surprises.found.has(FIND) && this.clock > this.openedAt + LOOKS_FIRST_FOR) this.surprises.found.add(FIND);
    if (this.offer.isOpen && !this.isCarStill) this.offer.driveOff();
    if (!this.hasOffered && this.clock > this.openedAt + ADMIRES_FOR) {
      this.hasOffered = true;
      this.sound.cluck();
      this.tell([HEN_FOUND], () => (this.isBeside ? this.offer.make() : this.offer.sendToGarage()));
    }
    const isInUse = this.village.car.car.id === this.offer.id;
    if (isInUse || (!this.offer.isOpen && !this.talk.isGoing && distance > LEFT_BEHIND)) this.takeAway();
  }

  tell(lines, onEnd) {
    this.talk.tell(lines.map((says) => ({ by: this.voice, says })), onEnd);
  }

  say(line) {
    this.sound.mumble(3 + Math.round(line[0].length / 10), this.voice.pitch);
    this.game.say(...quoted(line), LINE_STAYS);
  }

  hearHorn() {
    if (!this.isThere || this.isOpen || this.waiting.isKeeperIn || this.hasHushed || !this.maySpeak || this.distance > HEARS_HORN_WITHIN) return false;
    this.hasHushed = true;
    this.say(HUSH);
    return true;
  }

  get isWatched() {
    return this.isAtHand && (this.talk.isGoing || this.offer.isOpen || this.tuggedAt !== null || (this.isGiven && !this.isOpen) || (this.isOpen && !this.hasOffered));
  }

  // From behind the own car nobody would see anything.
  get viewpoint() {
    const { x, z, yaw } = this.player;
    if (!this.isWatched) return AT_WINDOW.set(x, groundHeight(x, z) + 1.4, z);
    const car = { box: true, x, z, yaw, hx: 0.95, hz: 2.0 };
    const places = SEEN_FROM.map((at) => this.waiting.root.localToWorld(at.clone()));
    return places.find((at) => distanceToObstacle(car, at.x, at.z) > KEEPS_OFF_CAR) ?? places.at(-1);
  }

  get attraction() {
    if (!this.isWatched) return null;
    const { x, y, z, size } = this.isOpen ? LOOKS.open : this.isGiven ? LOOKS.pulling : LOOKS.talking;
    return Object.assign(this.waiting.root.localToWorld(new THREE.Vector3(x, y, z)), { size, viewpoint: this.viewpoint });
  }

  get spectacle() {
    if (!this.isThere) return [];
    const { distance } = this;
    return [{ x: BERTH.x, z: BERTH.z, distance, seen: distance < SEEN_WITHIN, isHushed: this.talk.isGoing }];
  }
}
