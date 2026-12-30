import * as THREE from 'three';
import { JONNIPUNN } from './carJonnipunn.js';
import { distanceToObstacle } from './colliders.js';
import { groundHeight, houses } from './layout.js';
import { JaansTractor, ON_THE_POLE } from './jaansTractor.js';
import { Towing } from './towing.js';
import { fromCar } from './views.js';
import { clamp, wrapAngle } from './util.js';

const PLACE = { x: -54.5, z: 45, yaw: 0.32 };
const TALKS_WITHIN = 11;
const TALKS_AFTER = 1.4;
const ASKS_AGAIN_BEYOND = 20;
const HEARD_WITHIN = 45;
const LOOKS_UP_WITHIN = 16;
const HOOK = { behind: 0.13, height: 0.50 };
const SEES_OVER = { back: 5.6, up: 2.4 };
const BEFORE_GATE = 1.2;
const CRANKS = { every: 8, for: 1.5 };
const TURNS_OVER_FROM = 2.2;
const METRES_PER_STROKE = 1.5;
const STARTS_AFTER = 135;
const SNORES_AFTER = 9;
const PUSHES = { for: 3.5, with: 1.0, upTo: 6.5 };
const HONKS = [0.2, 0.75, 1.3];
const ASKS_TO_STOP_AFTER = 5.5;
const HANDS_OVER_AFTER = 1.2;
const RUNS_AT = { idle: 3.6, perMetre: 0.55 };
const LOOKS_AT = { talking: 1.25, asking: 0.75, givingAway: 1.35 };
const BOTH_OF_THEM = 1.5;
const GIVEN_AWAY_FROM = { at: [[6.0, 3.0], [-6.0, 3.0], [6.0, -1.5], [-6.0, -1.5], [4.4, 4.4], [-4.4, 4.4]], height: 2.3, size: 2.2, clear: 0.9 };

const jaanSays = ([estonian, english]) => [`Jaan: „${estonian}“`, `“${english}”`];

const GREETING = ['Kohe saan käima. Juba 1987. aastast.', 'Any moment now. It has been any moment now since 1987.'];
const PLANS = ['Tõmban ta käima', 'Tow him until he starts'];
const ADVISE = ['Annan head nõu', 'Give some good advice'];
const LEAVE = ['Jõudu tööle!', 'Strength to your work!'];
const REPLIES = [
  ['Küünlad vahetada? Tal ei olegi küünlaid.', 'Change the plugs? He has no plugs.'],
  ['Naabri-Ants soovitas haamrit. Nüüd on haamer ka katki.', 'Ants next door recommended a hammer. Now the hammer is broken as well.'],
  ['Rääkisin temaga ilusti. Ta ei vastanud.', 'I talked to him nicely. He did not answer.'],
];
const THANKS = ['Jõudu tarvis. Kütust ka.', 'Strength is what we need. And diesel.'];
const HOOK_TAKEN = ['Sul on juba keegi sabas. Vii ta enne koju.', 'You already have somebody in tow. Take that home first.'];
const BEHIND_CURTAIN = ['Latt vahele', 'Out comes the pole'];
const READY = ['Mina hoian rooli, sina hoiad hoogu. Köit ei võta, tal pole pidureid.', 'I will hold the wheel, you hold the speed. No rope: he has no brakes.'];
const SNORES = ['Natuke kiiremini! Nii ta ainult norskab.', 'A little faster! Like this he only snores.'];
const ON_THE_WAY = [
  { at: 40, strength: 0.6, says: ['Kuulsid? Ta ütles midagi!', 'Did you hear that? He said something!'] },
  { at: 75, strength: 0.8, says: ['Ära peatu! Muidu ta solvub!', 'Do not stop! He will take offence!'] },
  { at: 105, strength: 1.6, says: ['See oli summuti. Oli.', 'That was the silencer. Was.'], isBang: true },
];
const HONKS_BACK = ['Nüüd tuututan vastu!', 'Now I am honking back!'];
const PLEASE_STOP = ['Pea nüüd kinni! Sina oled meie mõlema pidur.', 'Pull over now! You are the brakes for both of us.'];
const GIVES_AWAY = ['Aastaid vaidlesime ja mina võitsin. Võta ta endale, meil pole enam millestki rääkida.', 'We argued for years, and I won. You have him. We have nothing left to talk about.'];
const CLIMB_ON = ['Ronin kohe peale', 'Climb on right away'];
const INTO_GARAGE = ['Las ootab garaažis', 'Let him wait in the garage'];
const BEHIND_SECOND_CURTAIN = ['Võtmeid ei ole. Vänt on.', 'There is no key. There is a crank.'];
const TAKES_YOUR_CAR = ['Sinu auto viin ise garaaži. Sellel on pidurid.', 'I will take your car to the garage myself. That one has brakes.'];
const TAKES_HIM_HOME = ['Panen ta sinu garaaži. Ta teab nüüd, kuidas käia.', 'I will put him in your garage. He knows how to run now.'];
const HONKS_FROM_HOME = ['Nüüd on mul aega vastu tuututada!', 'Now I finally have time to honk back!'];

const tamme = houses.find(({ id }) => id === 'tamme');

// Jaan has said for years that he will get the tractor started. All it takes is somebody to pull.
export class TractorChore {
  constructor(scene, village) {
    const { physics, game, sound, surprises, choice, album } = village;
    Object.assign(this, { village, car: physics, game, sound, surprises, choice, album });
    this.tractor = new JaansTractor(scene, village);
    this.reset();
    village.car.whenChanged(() => this.isOut && this.hitch());
  }

  reset() {
    if (this.isOut) this.unhitch();
    if (this.isAsking) this.stopAsking();
    this.clock = this.stoodFor = this.advised = this.talksUntil = 0;
    this.handsOverAt = null;
    this.askedFrom = null;
    this.hasHonkedFromHome = false;
    this.waitAtHome();
  }

  save() {
    return null;
  }

  waitAtHome() {
    this.state = this.album.found.has('tractor') ? 'gone' : 'waiting';
    if (this.state === 'gone') this.tractor.hide();
    else this.tractor.parkAt(PLACE);
  }

  get isOut() {
    return ['towed', 'running'].includes(this.state);
  }

  get distance() {
    const { x, z } = this.tractor.root.position;
    return Math.hypot(this.car.x - x, this.car.z - z);
  }

  get isCarStill() {
    return Math.hypot(this.car.vx, this.car.vz) < 0.5;
  }

  // On the evening of the choir he sings bass somewhere else.
  get isJaanAway() {
    return this.village.evenings.aboard.includes('tamme');
  }

  get attraction() {
    const isTalking = this.isOut ? this.handsOverAt : this.state === 'waiting' && (this.isAsking || this.clock < this.talksUntil);
    if (!isTalking || !this.isCarStill) return null;
    const { root } = this.tractor;
    const middle = (height) => root.localToWorld(new THREE.Vector3(0, height, 0.2));
    if (this.isOut) return Object.assign(middle(LOOKS_AT.givingAway), { size: GIVEN_AWAY_FROM.size, viewpoint: this.givenAwayFrom });
    return Object.assign(middle(this.choice.isOpen ? LOOKS_AT.asking : LOOKS_AT.talking), { size: BOTH_OF_THEM });
  }

  get spectacle() {
    if (this.state === 'gone') return [];
    const { x, z } = this.tractor.root.position;
    const { distance } = this;
    return [{ x, z, distance, seen: distance < 18, isHushed: true }];
  }

  get mayAsk() {
    const { chauffeur, stroll, game, choice } = this.village;
    return !this.isJaanAway && !game.isTalking && !choice.isOpen && !game.isWrappingUp && !chauffeur.isDriving && !stroll.isGoing;
  }

  get deed() {
    const isOffered = this.state === 'waiting' && this.askedFrom && this.distance < TALKS_WITHIN && this.isCarStill && this.mayAsk;
    return isOffered && !this.village.trailer.isHitched ? { says: PLANS, does: () => this.fetchPole() } : null;
  }

  say(line, seconds = 5) {
    this.talksUntil = this.clock + seconds;
    this.sound.mumble(3 + Math.round(line[0].length / 10), 112);
    this.game.say(...jaanSays(line), seconds);
  }

  update(dt) {
    this.clock += dt;
    this[this.state](dt);
  }

  gone() {}

  waiting(dt) {
    const { distance } = this;
    if (this.askedFrom && Math.hypot(this.car.x - this.askedFrom.x, this.car.z - this.askedFrom.z) > ASKS_AGAIN_BEYOND) this.askedFrom = null;
    const isNear = distance < TALKS_WITHIN && this.isCarStill;
    this.stoodFor = isNear ? this.stoodFor + dt : 0;
    if (this.isAsking && !isNear) this.stopAsking();
    if (this.stoodFor > TALKS_AFTER && !this.askedFrom && this.mayAsk) this.greet();
    this.tryCrank(dt, distance);
    this.tractor.jaan.root.visible = !this.isJaanAway;
  }

  // Now and then he turns it over. It coughs once, and that is that.
  tryCrank(dt, distance) {
    const { tractor } = this;
    const since = this.clock % CRANKS.every;
    const isListening = this.clock < this.talksUntil || this.isAsking;
    const isCranking = since < CRANKS.for && !isListening && !this.isJaanAway;
    if (isCranking && since + dt >= CRANKS.for) {
      tractor.stroke(0.5);
      if (distance < HEARD_WITHIN) this.sound.oneStroke(0.55 * (1 - distance / HEARD_WITHIN));
    }
    if (isListening) tractor.straighten(dt, this.towardsCar);
    else tractor.tinker(dt, isCranking, distance < LOOKS_UP_WITHIN && since > 3 && since < 6 ? this.towardsCar : undefined);
    tractor.live(dt, isCranking ? 0.18 + 0.12 * Math.sin(this.clock * 21) : 0.05, distance);
  }

  // How far Jaan turns his head to see the driver.
  get towardsCar() {
    const { root, jaan } = this.tractor;
    const head = jaan.head.getWorldPosition(new THREE.Vector3());
    return clamp(wrapAngle(Math.atan2(this.car.x - head.x, this.car.z - head.z) - root.rotation.y - jaan.root.rotation.y), -1.2, 1.2);
  }

  greet() {
    this.askedFrom = { x: this.car.x, z: this.car.z };
    if (this.village.trailer.isHitched) {
      this.say(HOOK_TAKEN);
      return;
    }
    this.isAsking = true;
    this.say(GREETING, 60);
    this.choice.ask([PLANS, ADVISE, LEAVE], (index) => {
      this.isAsking = false;
      this.game.messageUntil = 0;
      [() => this.fetchPole(), () => this.advise(), () => this.say(THANKS, 4)][index]();
    });
  }

  stopAsking() {
    this.isAsking = false;
    this.talksUntil = 0;
    this.choice.close();
    this.game.messageUntil = 0;
  }

  advise() {
    this.say(REPLIES[this.advised++ % REPLIES.length]);
  }

  fetchPole() {
    this.village.indoors.behindCurtain(BEHIND_CURTAIN, () => this.setOff());
  }

  // The car stands before the gate with the pole on its hook, and the tractor behind it.
  setOff() {
    const { gate, yard } = tamme;
    const yaw = Math.atan2(gate.x - yard.x, gate.z - yard.z);
    const back = this.car.dynamics.stance.reach.front + BEFORE_GATE;
    this.tractor.getReady();
    this.state = 'towed';
    Object.assign(this, { pulled: 0, snoredFor: 0, sinceStroke: 0, handsOverAt: null, told: 0 });
    this.village.placeCar(gate.x - Math.sin(yaw) * back, gate.z - Math.cos(yaw) * back, yaw);
    this.hitch();
    this.say(READY, 7);
  }

  hitch() {
    const { village, car } = this;
    this.hookAt = village.car.car.shape.tail - HOOK.behind;
    this.towing = new Towing(car, { ...ON_THE_POLE, hookAt: this.hookAt });
    car.hitch(this.towing);
    village.chase.tow(SEES_OVER);
    village.pose = car.snapshot();
    this.tractor.ball = null;
    this.trail(0);
  }

  unhitch() {
    if (this.car.towing === this.towing) {
      this.car.hitch(null);
      this.village.chase.tow({ back: 0, up: 0 });
    }
    this.towing = null;
    this.tractor.putOut();
  }

  trail(dt) {
    const { pose } = this.village;
    return this.tractor.trail(dt, fromCar(pose, 0, HOOK.height, this.hookAt), pose.towedYaw);
  }

  // Somebody else's cart has taken the hook, so he rolls home again.
  get hasLostHook() {
    return this.car.towing !== this.towing;
  }

  // Once he has been promised, there is only one place to take him.
  goHome() {
    if (this.isAsking) this.stopAsking();
    this.handOver();
    if (this.state === 'gone') this.say(TAKES_HIM_HOME);
  }

  towed(dt) {
    if (this.hasLostHook) {
      this.goHome();
      return;
    }
    const { tractor } = this;
    const rolled = this.trail(dt);
    const pace = Math.abs(tractor.speed);
    const isTurningOver = pace > TURNS_OVER_FROM;
    if (isTurningOver) this.turnOver(Math.abs(rolled));
    this.snoredFor = !isTurningOver && pace > 0.5 ? this.snoredFor + dt : 0;
    if (this.snoredFor > SNORES_AFTER && !this.game.isTalking) {
      this.snoredFor = 0;
      this.say(SNORES, 4.5);
    }
    tractor.drive(dt, false);
    tractor.live(dt, isTurningOver ? 0.10 + 0.25 * Math.min(1, this.pulled / STARTS_AFTER) * (0.6 + 0.4 * Math.sin(this.clock * 17)) : 0.05, this.distance);
  }

  turnOver(metres) {
    const { tractor, sound } = this;
    this.pulled += metres;
    this.sinceStroke += metres;
    if (this.sinceStroke > METRES_PER_STROKE) {
      this.sinceStroke = 0;
      tractor.stroke(0.25);
      sound.oneStroke(0.16);
    }
    const next = ON_THE_WAY[this.told];
    if (next && this.pulled > next.at) {
      this.told++;
      tractor.stroke(next.strength);
      sound.oneStroke(next.strength);
      if (next.isBang) this.bang();
      this.say(next.says, 4.2);
    }
    if (this.pulled > STARTS_AFTER) this.start();
  }

  bang() {
    const { sound, village } = this;
    sound.crack(0.9);
    village.chase.shake = 0.35;
    village.passenger.perform('perk');
    for (let i = 0; i < 5; i++) this.tractor.stroke(1 + i * 0.12);
  }

  start() {
    this.state = 'running';
    this.startedAt = this.clock;
    this.stoodFor = 0;
    this.hasAskedToStop = false;
    for (const delay of HONKS) this.sound.horn({ delay, strength: 0.7, lower: 1.5 });
    this.village.passenger.perform('joy');
    this.say(HONKS_BACK, 4);
  }

  // He runs, he pushes, and there is nothing to stop him with but the car in front.
  running(dt) {
    if (this.hasLostHook) {
      this.goHome();
      return;
    }
    const { tractor, car } = this;
    const since = this.clock - this.startedAt;
    this.trail(dt);
    this.beat(dt);
    if (since < PUSHES.for) this.push(dt);
    tractor.drive(dt, since < HONKS.at(-1) + 1.5 || Boolean(this.handsOverAt));
    tractor.live(dt, 0.9 + 0.1 * tractor.kick, this.distance);
    if (since > ASKS_TO_STOP_AFTER && !this.hasAskedToStop && !this.isCarStill && !this.game.isTalking) {
      this.hasAskedToStop = true;
      this.say(PLEASE_STOP);
    }
    this.stoodFor = this.isCarStill ? this.stoodFor + dt : 0;
    if (car.speed > 1.5 && this.isAsking) this.stopAsking();
    if (car.speed > 1.5) this.handsOverAt = null;
    if (this.stoodFor > HANDS_OVER_AFTER && !this.handsOverAt && since > 4 && !this.game.isTalking && !this.choice.isOpen && !this.village.chauffeur.isDriving) this.offer();
  }

  push(dt) {
    const { car } = this;
    const { throttle, brake } = this.village.input;
    if (brake || car.handbrake || car.speed > PUSHES.upTo || (!throttle && car.speed < 0.5)) return;
    car.vx += Math.sin(car.yaw) * PUSHES.with * dt;
    car.vz += Math.cos(car.yaw) * PUSHES.with * dt;
  }

  beat(dt) {
    const { tractor } = this;
    this.sinceStroke += dt * (RUNS_AT.idle + RUNS_AT.perMetre * Math.abs(tractor.speed));
    if (this.sinceStroke < 1) return;
    this.sinceStroke -= 1;
    tractor.stroke(0.42);
    this.sound.oneStroke(0.34);
  }

  // From whichever side of the road no tree and no fence is in the way.
  viewpoint() {
    const { root } = this.tractor;
    const { at, height, clear } = GIVEN_AWAY_FROM;
    const places = at.map(([x, z]) => root.localToWorld(new THREE.Vector3(x, 0, z)));
    const isFree = (from) => [0, 0.2, 0.4, 0.6].every((share) => {
      const [x, z] = [from.x + (root.position.x - from.x) * share, from.z + (root.position.z - from.z) * share];
      return this.car.grid.near(x, z).every((o) => o.kind === 'brush' || distanceToObstacle(o, x, z) > clear);
    });
    const place = places.find(isFree) ?? places[0];
    return place.setY(Math.max(root.position.y, groundHeight(place.x, place.z)) + height);
  }

  offer() {
    this.handsOverAt = this.clock;
    this.givenAwayFrom = this.viewpoint();
    this.isAsking = true;
    this.surprises.found.add('tractor');
    this.say(GIVES_AWAY, 60);
    this.choice.ask([CLIMB_ON, INTO_GARAGE], (index) => {
      this.isAsking = false;
      this.game.messageUntil = 0;
      this.village.indoors.behindCurtain(BEHIND_SECOND_CURTAIN, [() => this.climbOn(), () => this.sendToGarage()][index]);
    });
  }

  handOver() {
    this.unhitch();
    this.handsOverAt = null;
    this.waitAtHome();
  }

  climbOn() {
    const { village } = this;
    const { x, z } = this.tractor.root.position;
    const { heading } = this.tractor;
    this.handOver();
    village.garage.handOver(JONNIPUNN);
    village.car.change(JONNIPUNN);
    village.placeCar(x, z, heading);
    this.say(TAKES_YOUR_CAR);
  }

  sendToGarage() {
    this.handOver();
    this.say(TAKES_HIM_HOME);
  }

  hearHorn() {
    if (this.state === 'running') {
      for (const delay of HONKS) this.sound.horn({ delay: delay + 0.4, strength: 0.7, lower: 1.5 });
      return true;
    }
    if (this.state !== 'gone' || this.isJaanAway || this.hasHonkedFromHome || Math.hypot(this.car.x - tamme.x, this.car.z - tamme.z) > TALKS_WITHIN * 2) return false;
    this.hasHonkedFromHome = true;
    this.sound.horn({ delay: 0.7, strength: 0.8, lower: 1.5, far: true });
    this.say(HONKS_FROM_HOME);
    return true;
  }
}
