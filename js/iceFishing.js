import * as THREE from 'three';
import { AnglersCamp } from './anglersCamp.js';
import { KAHLAJA } from './carKahlaja.js';
import { distanceToObstacle } from './colliders.js';
import { houses } from './layout.js';
import { Talk } from './talk.js';

const HOME = 'jarve';
const SPOT = { x: 99, z: 37.5, yaw: Math.PI - 0.15 };
const COMES_UNSEEN_BEYOND = 125;
const LEAVES_HOME_BEYOND = 45;
const TALKS_WITHIN = 13;
const STOOD_FOR = 0.8;
const SAYS_MORE_AFTER = 26;
const TALKS_AGAIN_BEYOND = 30;
const HEARS_HORN_WITHIN = 32;
const PACKS_UP_BEYOND = 60;
const PITCH = 202;
const LINE_STAYS = 5;
// When things happen after the sausage has gone under the ice, in seconds.
const BITES = { nibbles: [[1.6, 2.1], [3.0, 3.6]], pulls: 4.6, splashes: 5.5, tires: 9.5 };
const LOOKS = { waiting: { x: -0.10, y: 0.92, z: 0.45, size: 1.10 }, asking: { x: -0.10, y: 0.76, z: 0.45, size: 1.20 }, caught: { x: -0.05, y: 0.86, z: 0.55, size: 1.15 } };
const SEEN_FROM = [[-0.75, 1.25, 3.4], [1.3, 1.30, 3.3], [-2.4, 1.35, 2.6], [0.4, 1.9, 4.2]].map((at) => new THREE.Vector3(...at));
const KEEPS_OFF_CAR = 0.5;

const NOTE = ['Läksime järvele. Kass juhatab, mina hoian õnge.', 'Gone to the lake. The cat is in charge, I hold the rod.'];
const HELLO = ['Kass tahab lutsu. Luts tahab vorsti. Mul on ainult leib.', 'The cat wants a burbot. The burbot wants sausage. All I have is bread.'];
const WAITS = [
  ['Luts käib öösel. Kass ka. Ainult mina olen päevane inimene.', 'Burbot are up at night. So is the cat. I am the only day person here.'],
  ['Kolm tundi. Kass ei ole veel silma pilgutanud.', 'Three hours. The cat has not blinked yet.'],
  ['Leiba tahtis part. Aga part läks lõunasse.', 'It was the duck who wanted bread. But the duck has gone south.'],
];
const TAKES = {
  to: ['Mallele', 'For Mall'], thanks: ['Kass nuusutas. Luts ei nuusutanud.', 'The cat had a sniff. The burbot did not.'],
  loves: { sausage: ['Vorst! Nüüd kõik vait. Sina ka, kass.', 'Sausage! Now everybody be quiet. You too, cat.'] },
};
const GIVE_SAUSAGE = ['Vorst Mallele', 'A sausage for Mall'];
const CAUGHT = [
  ['Luts! Kass, vaata! … Kass vaatas. Kass on rahul.', 'A burbot! Cat, look! … The cat has looked. The cat is pleased.'],
  ['Võta Kahlaja. Kes toob vorsti, on meeskond.', 'Take the Wader. Whoever brings the sausage is crew.'],
];
const CLIMB_ABOARD = ['Astun pardale', 'Climb aboard'];
const INTO_GARAGE = ['Las ootab garaažis', 'Let it wait in the garage'];
const BEHIND_CURTAIN = ['Ankur sisse', 'Anchor aweigh'];
const TAKES_YOUR_CAR = ['Sinu auto viin ise garaaži. Ettevaatlikult: see ju ei uju.', 'I will take your car to the garage. Carefully: that one does not float.'];
const TAKES_BOAT = ['Viime Kahlaja ise sinu garaaži. Kass tüürib.', 'We will take the Wader to your garage. The cat steers.'];
const HUSH = ['Tss! Luts arvab, et hommik käes.', 'Shh! The burbot will think it is morning.'];
const NEWS = ['Kass sõi lutsu ära. Nüüd tahab ta tuunikala.', 'The cat has finished the burbot. Now he wants tuna.'];

const quoted = ([estonian, english]) => [`Mall: „${estonian}“`, `“${english}”`];
const home = houses.find(({ id }) => id === HOME);

// Mall's cat has asked for fish all winter. So she sits on the lake at night, with a boat on four wheels and nothing on the hook that a burbot would want.
export class IceFishing {
  constructor(scene, village) {
    const { physics, game, sound, surprises, choice, album, purse } = village;
    Object.assign(this, { village, player: physics, game, sound, surprises, choice, album, purse });
    this.camp = new AnglersCamp(scene, village);
    this.talk = new Talk(village);
    this.voice = { name: 'Mall', pitch: PITCH, person: this.camp.mall };
    this.clock = 0;
    this.state = 'home';
    surprises.notes.push((id) => (id === HOME && this.isOut ? [`Silt uksel: „${NOTE[0]}“`, `A note on the door: “${NOTE[1]}”`] : null));
    surprises.news.push((id) => (id === HOME && this.hasEaten ? NEWS : null));
    this.reset();
  }

  reset() {
    if (this.isAsking) this.stopAsking();
    this.goHome();
    this.hasEaten = this.album.found.has('burbot');
    Object.assign(this, { stoodFor: 0, told: 0, talksAt: 0, hasMet: false, bitesSince: null, hasSplashed: false });
  }

  save() {
    return null;
  }

  get isOut() {
    return this.state !== 'home';
  }

  // Where the cat of the house is, when it is not in the house.
  catOf({ id }) {
    return id === HOME && this.isOut ? SPOT : null;
  }

  get distance() {
    return Math.hypot(this.player.x - SPOT.x, this.player.z - SPOT.z);
  }

  get isCarStill() {
    return Math.hypot(this.player.vx, this.player.vz) < 0.5;
  }

  get isNear() {
    return this.distance < TALKS_WITHIN && this.isCarStill;
  }

  get maySpeak() {
    const { game, choice, chauffeur, stroll } = this.village;
    return ['driving', 'finished'].includes(game.state) && !game.isWrappingUp && !game.isTalking && !choice.isOpen && !chauffeur.isDriving && !stroll.isGoing;
  }

  // Not while a parcel, an errand or a guest is on the way to her, and never before somebody's eyes.
  get maySetOut() {
    const { traffic } = this.village.stories;
    const awayFromHome = Math.hypot(this.player.x - home.yard.x, this.player.z - home.yard.z);
    return !this.album.found.has('burbot') && this.distance > COMES_UNSEEN_BEYOND && awayFromHome > LEAVES_HOME_BEYOND && !traffic.isNeededAt(HOME) && !traffic.isVisited(HOME);
  }

  update(dt) {
    this.clock += dt;
    this.talk.update();
    if (!this.isOut) {
      if (this.maySetOut) this.setOut();
      return;
    }
    this[this.state]();
    if (this.isOut) this.show(dt);
  }

  setOut() {
    this.state = 'waiting';
    this.camp.pitchAt(SPOT);
  }

  goHome() {
    this.talk.stop();
    this.state = 'home';
    this.camp.strike();
  }

  show(dt) {
    const since = this.bitesSince === null ? -1 : this.clock - this.bitesSince;
    const isNibbling = BITES.nibbles.some(([from, to]) => since > from && since < to);
    const isPulling = since > BITES.pulls;
    const listener = this.talk.isGoing || this.isAsking || (this.isNear && this.state === 'waiting') ? this.isShown ? this.viewpoint : new THREE.Vector3(this.player.x, 1.4, this.player.z) : null;
    this.stoodFor = this.isNear ? this.stoodFor + dt : 0;
    this.camp.live(dt, { distance: this.distance, raises: isPulling ? 1 : 0, tugs: isPulling ? (since < BITES.tires ? 1 : 0.25) : isNibbling ? 0.8 : 0, listener });
  }

  waiting() {
    if (this.distance > TALKS_AGAIN_BEYOND) this.talksAt = 0;
    if (this.stoodFor < STOOD_FOR || this.clock < this.talksAt || !this.maySpeak || this.talk.isGoing) return;
    this.talksAt = this.clock + SAYS_MORE_AFTER;
    this.tell([this.hasMet ? WAITS[this.told++ % WAITS.length] : HELLO]);
    this.hasMet = true;
  }

  tell(lines, onEnd) {
    this.talk.tell(lines.map((says) => ({ by: this.voice, says })), onEnd);
  }

  // Whether something out of the boot could be handed to her.
  get taker() {
    if (this.state !== 'waiting' || !this.isNear) return null;
    return { ...TAKES, id: 'mall on the lake', pitch: PITCH, voice: quoted, receives: (id) => id === 'sausage' && this.bait() };
  }

  get deed() {
    return this.hasMet && this.taker && this.maySpeak && this.purse.count('sausage') ? { says: GIVE_SAUSAGE, does: () => this.village.stories.gifts.give('sausage', this.taker) } : null;
  }

  bait() {
    this.talk.stop();
    Object.assign(this, { state: 'biting', bitesSince: this.clock, hasSplashed: false });
  }

  biting() {
    const since = this.clock - this.bitesSince;
    if (since > BITES.splashes && !this.hasSplashed) this.splash();
    if (since < BITES.tires - 2 || !this.maySpeak) return;
    this.state = 'caught';
    this.surprises.found.add('burbot');
    this.village.passenger.perform('joy');
    this.tell(CAUGHT, () => this.offer());
  }

  splash() {
    this.hasSplashed = true;
    this.sound.plunge();
    const { x, y, z } = this.camp.holeAt;
    for (let i = 0; i < 9; i++) this.village.puffs.emit({ x, y: y + 0.05, z }, { x: Math.cos(i * 0.7) * 0.5, y: 1.1 + Math.random() * 0.8, z: Math.sin(i * 0.7) * 0.5 }, { size: 0.06, growth: 0.25, life: 0.7, alpha: 0.34, gravity: 3.2 });
  }

  // With somebody else's cart on the hook, the boat can only go to the garage.
  offer() {
    if (this.village.trailer.isHitched || !this.isNear) {
      this.sendToGarage();
      return;
    }
    this.isAsking = true;
    this.game.say(...quoted(CAUGHT.at(-1)), 60);
    this.choice.ask([CLIMB_ABOARD, INTO_GARAGE], (index) => {
      this.isAsking = false;
      this.game.messageUntil = 0;
      if (index === 0) this.village.indoors.behindCurtain(BEHIND_CURTAIN, () => this.climbAboard());
      else this.sendToGarage();
    });
  }

  stopAsking() {
    this.isAsking = false;
    this.choice.close();
    this.game.messageUntil = 0;
  }

  caught() {
    if (this.isAsking && !this.isCarStill) {
      this.stopAsking();
      this.sendToGarage();
    }
    if (!this.isAsking && !this.talk.isGoing && this.distance > PACKS_UP_BEYOND) this.goHome();
  }

  climbAboard() {
    const { village } = this;
    const { x, z, yaw } = this.camp.berth;
    this.goHome();
    village.garage.handOver(KAHLAJA);
    village.car.change(KAHLAJA);
    village.placeCar(x, z, yaw);
    this.say(TAKES_YOUR_CAR);
  }

  sendToGarage() {
    this.say(TAKES_BOAT);
  }

  say(line) {
    this.sound.mumble(3 + Math.round(line[0].length / 10), PITCH);
    this.game.say(...quoted(line), LINE_STAYS);
  }

  hearHorn() {
    if (!this.isOut || this.distance > HEARS_HORN_WITHIN || !this.maySpeak) return false;
    this.talk.stop();
    this.say(HUSH);
    return true;
  }

  // While she talks, and while something moves under the ice.
  get isShown() {
    return this.isOut && this.isNear && (this.talk.isGoing || this.isAsking || this.state === 'biting');
  }

  get viewpoint() {
    const { x, z, yaw } = this.player;
    const car = { box: true, x, z, yaw, hx: 0.95, hz: 2.0 };
    const places = SEEN_FROM.map((at) => this.camp.root.localToWorld(at.clone()));
    return places.find((at) => distanceToObstacle(car, at.x, at.z) > KEEPS_OFF_CAR) ?? places.at(-1);
  }

  get attraction() {
    if (!this.isShown) return null;
    const { x, y, z, size } = LOOKS[this.choice.isOpen ? 'asking' : this.state === 'waiting' ? 'waiting' : 'caught'];
    return Object.assign(this.camp.root.localToWorld(new THREE.Vector3(x, y, z)), { size, viewpoint: this.viewpoint });
  }

  get spectacle() {
    if (!this.isOut) return [];
    const { x, z } = SPOT;
    const { distance } = this;
    return [{ x, z, distance, seen: distance < 34, isHushed: this.talk.isGoing || this.state === 'biting' }];
  }
}
