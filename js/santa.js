import * as THREE from 'three';
import { rearDoor, seatInCar, steppingOut } from './backSeat.js';
import { mayGoIndoors } from './hallway.js';
import { groundHeight, houses, sauna } from './layout.js';
import { villageMaterial } from './lighting.js';
import { smokeSources } from './houseParts.js';
import { Villager, AT_EASE, longBeard } from './villager.js';
import { Figure, v3, ellipsoid, taperedCapsule, blend } from './sculpt.js';
import { clamp, damp, valueNoise, wrapAngle } from './util.js';
import { findRoadsides, roadsideAhead } from './roadsides.js';
import { OPENINGS, CLOSINGS, RHYMES } from './poems.js';

const APPEARS_AFTER = 2;
const HEARS_WITHIN = 11;
const LEFT_BEHIND = 17;
const PASSES_WITHIN = 9;
const WALKS = 1.7;
const GETS_OFF_WITHIN = { sauna: 30, pub: 16 };
const SACK_BEHIND = 0.42;
const SAYS_THANKS_FOR = 2.6;
const CHATS_EVERY = 17;
const BELLS_NEED = 2.2;
const BELLS_REST = 0.45;
const TRAIL_SECONDS = 2.1;
const RED = [0.42, 0.018, 0.018];
const WHITE = [0.66, 0.64, 0.60];
const SACKCLOTH = [0.27, 0.185, 0.10];
const OUTFIT = { cloth: RED, trim: WHITE, trousers: RED, mitten: [0.03, 0.028, 0.03], hat: 'santa', hatColor: RED, hatBand: WHITE, beard: [0.70, 0.68, 0.64], belly: 0.075, isFurTrimmed: true, beardShape: longBeard };
const STOUT = v3(1.15, 0.97, 1.15);

const HELLO = ['Sõidutad? Põhjapõdrad on puhkusel. Aga enne salm!', 'Give me a lift? The reindeer are on holiday. But first, a poem!'];
const PASSED_BY = ['Nojah. Mina seisan. Sina sõidad.', 'Right. I stand. You drive.'];
const DRIVEN_OFF = ['Hea küll. Mõtle riimi peale. Ma ootan.', 'Very well. Go and think of a rhyme. I can wait.'];
const VERDICTS = {
  proper: ['Pisar tuli silma. Või on see pakane. Viis pluss!', 'That brought a tear. Or it is the frost. Top marks!'],
  silly: ['Ho-ho! Selle loen ma põhjapõtradele ette. Viis!', 'Ho-ho! I shall read that one to the reindeer. Excellent!'],
  mixed: ['Kohati riimis. Kohati oli julge. Neli!', 'It rhymed in places. In places it was brave. Good!'],
  none: ['Kolmsada aastat salme, ja see oli kõige … ausam.', 'Three hundred years of poems, and that was the most … honest.'],
};
const REACTIONS = {
  proper: ['Mhmh. Ilus.', 'Mhm. Lovely.'],
  silly: ['Ho-ho-hoo!', 'Ho-ho-ho!'],
  none: ['… See ei riiminud.', '… That did not rhyme.'],
};
const ABOARD = ['Saunani, palun. Tööpäev on läbi.', 'To the sauna, please. My working day is done.'];
const CHATTER = [
  ['Siin on soojem kui saanis. Lõhnab koera järele.', 'Warmer than the sleigh. Smells of dog.'],
  ['Kõrtsi juurest tuleb süldi lõhna. Ma ainult mainin.', 'There is a smell of meat jelly from the pub. I am only mentioning it.'],
  ['Korstnad lähevad iga aastaga kitsamaks.', 'The chimneys get narrower every year.'],
  ['Ära päkapikkudele räägi, et ma hääletasin.', 'Do not tell the elves I was hitchhiking.'],
  ['Üks laps soovis sel aastal traktorit. Päris oma.', 'One child asked for a tractor this year. A real one.'],
];
const REMARKS = {
  slides: ['Saaniga saab ka nii. Aga mitte meelega.', 'You can do that with a sleigh too. Just not on purpose.'],
  hits: ['Mul on selle jaoks nimekirjas eraldi lahter.', 'I have a separate column for that in my list.'],
  honks: ['Mul on kuljused. Sinul on … see.', 'I have sleigh bells. You have … that.'],
  speeds: ['Rudolf oleks siin juba pidurdanud.', 'Rudolf would have been braking by now.'],
};
const FAREWELL = ['Aitäh! Kuljused jäävad sulle. Ust pole vaja.', 'Thank you! Keep the sleigh bells. I will not need the door.'];
const TO_THE_PUB = ['Aitäh! Täna lähen uksest. Kõrtsi korstnast tulen välja suitsulihana.', 'Thank you! Tonight I will use the door. Down that chimney I would come out as smoked ham.'];
const REGRET = ['Põhjapõder nii ei tee. Põhjapõdral on aru peas.', 'A reindeer would never. A reindeer has sense.'];
const VANISHED = ['Korstnast. Harjumuse asi.', 'Through the chimney. Force of habit.'];

const said = ([estonian, english]) => [`Jõuluvana: „${estonian}“`, `“${english}”`];
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const pub = houses.find(({ type }) => type === 'pub');
const fromSauna = ({ x, z }) => Math.hypot(x - sauna.x, z - sauna.z);

function sackFigure() {
  const bag = blend(0.10, ellipsoid(0, 0.24, 0, 0.25, 0.25, 0.22), ellipsoid(0.07, 0.17, 0.04, 0.20, 0.18, 0.20), taperedCapsule(v3(0, 0.40, 0), v3(0.02, 0.54, -0.01), 0.10, 0.045));
  const lumps = (p) => valueNoise(p.x * 9 + 20, p.y * 9 + p.z * 9 + 20) * 0.035;
  const weave = (p) => SACKCLOTH.map((c) => c * (0.8 + 0.4 * valueNoise(p.x * 60 + 30, p.y * 60 + p.z * 60 + 30)));
  return new Figure()
    .sculpt(v3(0, 0.26, 0), (p) => Math.max(bag(p) - lumps(p), -p.y), weave, { across: 52, down: 48, reach: 0.6 })
    .sculpt(v3(0.025, 0.60, -0.01), (p) => ellipsoid(0.025, 0.60, -0.01, 0.085, 0.050, 0.075)(p) + Math.sin(Math.atan2(p.x - 0.025, p.z) * 9) * 0.010, weave, { across: 40, down: 18 })
    .add(new THREE.TorusGeometry(0.052, 0.014, 8, 24).rotateX(Math.PI / 2).translate(0.022, 0.545, -0.01), WHITE);
}

export class Santa {
  constructor(scene, application) {
    const { physics, game, sound, surprises, passenger, sparks, choice, chase, car, errands, lights } = application;
    this.village = application;
    Object.assign(this, { car: physics, game, sound, surprises, passenger, sparks, choice, chase, errands });
    const wool = villageMaterial({ vertexColors: true, roughness: 0.94 }, { wrap: 0.3, ambient: 1.2 });
    this.person = new Villager(wool, OUTFIT);
    mayGoIndoors(this.person.root);
    this.person.root.scale.copy(STOUT);
    this.sack = sackFigure().build(wool);
    this.seated = seatInCar(car, OUTFIT);
    this.sackAboard = sackFigure().build(car.materials.figure);
    this.sackAboard.position.set(0.03, 1.478, -0.50);
    this.sackAboard.scale.setScalar(0.62);
    car.rack.add(this.sackAboard);
    const burden = new THREE.Group().add(this.sack);
    mayGoIndoors(burden);
    scene.add(this.person.root, burden);
    this.roadsides = findRoadsides(lights.streetLamps);
    this.chimney = smokeSources.reduce((best, top) => (fromSauna(top) < fromSauna(best) ? top : best));
    this.body = { x: 0, z: 0, r: 0.45, kind: 'soft' };
    this.reset();
  }

  reset() {
    this.state = 'away';
    this.distance = Infinity;
    this.clock = 0;
    this.hasBells = false;
    this.bellsAt = 0;
    this.remarked = new Set();
    this.chats = 0;
    this.choice.close();
    this.show({});
  }

  save() {
    const state = { enteringPub: 'atPub', unwell: 'aboard' }[this.state] ?? this.state;
    return { state: ['aboard', 'done', 'atPub'].includes(state) ? state : 'away', hasBells: this.hasBells };
  }

  restore({ state, hasBells }) {
    this.state = state;
    this.hasBells = hasBells;
    this.show({ inCar: state === 'aboard' });
    this.chatAt = this.clock + CHATS_EVERY;
  }

  show({ onRoad = false, inCar = false }) {
    this.person.root.visible = onRoad;
    this.sack.visible = onRoad;
    this.seated.root.visible = this.sackAboard.visible = inCar;
    this.car.hasRoofGuest = inCar;
    this.car.grid.remove(this.body);
    if (onRoad) this.car.grid.add(this.body);
  }

  get isAboard() {
    return this.state === 'aboard';
  }

  get isUnwell() {
    return this.state === 'unwell';
  }

  get patient() {
    return this.person;
  }

  get voice() {
    return { name: 'Jõuluvana', pitch: 88 };
  }

  get regret() {
    return REGRET;
  }

  // The sack keeps his place.
  feelSick() {
    this.state = 'unwell';
    this.show({ inCar: true });
    this.seated.root.visible = false;
    this.person.root.visible = true;
  }

  stand(x, z, heading) {
    this.person.placeAt(x, groundHeight(x, z), z, heading);
  }

  feelBetter() {
    this.state = 'aboard';
    this.show({ inCar: true });
    this.chatAt = this.clock + CHATS_EVERY;
  }

  unwell() {}

  get isAtPub() {
    return this.state === 'atPub';
  }

  get isOnRoad() {
    return this.person.root.visible;
  }

  isWithin(reach, x, z) {
    const { position } = this.person.root;
    return this.isOnRoad && Math.hypot(position.x - x, position.z - z) < reach;
  }

  get attraction() {
    if (this.state === 'vanishing') return this.trail.at.clone();
    if (!this.isOnRoad || this.isUnwell || this.distance > HEARS_WITHIN + 3) return null;
    const { x, y, z } = this.person.root.position;
    return new THREE.Vector3(x, y + (this.choice.isOpen ? 0.65 : 1.3), z);
  }

  get spectacle() {
    if (!this.isOnRoad || this.isUnwell) return [];
    const { x, z } = this.person.root.position;
    return [{ x, z, distance: this.distance, seen: this.distance < 32, isHushed: this.distance < HEARS_WITHIN }];
  }

  get isCarStill() {
    return Math.hypot(this.car.vx, this.car.vz) < 0.6;
  }

  update(dt) {
    this.clock += dt;
    this.ringBells(dt);
    this.sackAboard.visible = ['aboard', 'unwell'].includes(this.state) && this.errands.current?.kind !== 'ladder';
    if (this.isOnRoad) {
      const { x, z } = this.person.root.position;
      this.distance = Math.hypot(x - this.car.x, z - this.car.z);
    }
    this[this.state](dt);
  }

  say(lines, seconds = 4.5) {
    this.sound.mumble(5, 88);
    this.game.say(...said(lines), seconds);
  }

  away() {
    const { game } = this;
    if (game.state !== 'driving' || game.progress < APPEARS_AFTER || !this.village.mode.brings('santa') || this.village.evenings.carriesPeople) return;
    const spot = roadsideAhead(this.roadsides, this.village, this);
    if (spot) this.standAt(spot);
  }

  standAt(spot) {
    const { x, z, out } = spot;
    this.spot = spot;
    this.heading = Math.atan2(-out.x, -out.z);
    this.person.placeAt(x, groundHeight(x, z), z, this.heading);
    const sackAt = { x: x + out.x * 0.35 - out.z * 0.62, z: z + out.z * 0.35 + out.x * 0.62 };
    this.sack.position.set(sackAt.x, groundHeight(sackAt.x, sackAt.z) - 0.02, sackAt.z);
    Object.assign(this.body, { x, z });
    this.state = 'waiting';
    this.hasWaved = false;
    this.isApproved = false;
    this.show({ onRoad: true });
  }

  waiting(dt) {
    if (this.distance > 90) return;
    this.faceCar(dt);
    this.person.wanted = this.thumbOut();
    this.person.update(dt);
    const isBusy = this.game.isTalking;
    if (this.distance < HEARS_WITHIN && this.isCarStill && !isBusy && !this.village.isCarFull && !this.game.isByHorse) {
      if (this.isApproved) this.state = 'boarding';
      else this.askForPoem();
      return;
    }
    const isIgnored = this.distance < PASSES_WITHIN && this.car.speed > 7 && !this.hasWaved && !isBusy;
    if (!isIgnored) return;
    this.hasWaved = true;
    this.say(PASSED_BY, 4);
  }

  faceCar(dt) {
    const { x, z } = this.person.root.position;
    const toCar = Math.atan2(this.car.x - x, this.car.z - z);
    this.heading += wrapAngle(toCar - this.heading) * (1 - Math.exp(-2.5 * dt));
    this.person.root.rotation.y = this.heading;
  }

  thumbOut() {
    const { out } = this.spot;
    const roadIsOnLeft = -out.x * Math.cos(this.heading) + out.z * Math.sin(this.heading) > 0;
    const wave = 0.12 * Math.sin(this.clock * 2.4);
    const asking = { forward: 0.35, out: 1.15 + wave, bend: 0.35 };
    const resting = AT_EASE.arms[0];
    return { ...AT_EASE, tilt: 0.04 * Math.sin(this.clock * 0.8), arms: roadIsOnLeft ? [asking, resting] : [resting, asking] };
  }

  askForPoem() {
    this.state = 'listening';
    this.verses = [pick(OPENINGS), pick(CLOSINGS)];
    this.picked = [];
    this.nextLineAt = this.clock + 4.6;
    this.gesture = 'none';
    this.say(HELLO, 4.6);
    this.passenger.perform('perk');
  }

  listening(dt) {
    this.faceCar(dt);
    this.person.wanted = this.listeningPose();
    this.person.update(dt);
    if (this.distance > LEFT_BEHIND || !this.isCarStill) {
      this.choice.close();
      this.state = 'waiting';
      this.say(DRIVEN_OFF);
      return;
    }
    if (this.clock < this.nextLineAt || this.choice.isOpen) return;
    const verse = this.verses[this.picked.length];
    if (verse) this.offerRhymes(verse);
    else this.judge();
  }

  listeningPose() {
    const onBelly = { forward: 0.42, out: 0.12, bend: 1.45 };
    const laugh = this.gesture === 'silly' ? Math.sin(this.clock * 17) : 0;
    const poses = {
      proper: { nod: 0.10 + 0.08 * Math.sin(this.clock * 3), tilt: 0.10 },
      silly: { lean: -0.13 + 0.03 * laugh, nod: -0.12 },
      none: { nod: 0.06, tilt: -0.10 },
    };
    return { ...AT_EASE, ...poses[this.gesture], arms: [onBelly, onBelly] };
  }

  offerRhymes({ line, ...rhymes }) {
    const [estonian, english] = line;
    this.gesture = 'none';
    this.game.say(`„${estonian}`, `“${english}`, 90);
    const kinds = RHYMES.map((kind) => ({ kind, order: Math.random() })).sort((a, b) => a.order - b.order).map(({ kind }) => kind);
    this.choice.ask(kinds.map((kind) => rhymes[kind]), (index) => {
      const kind = kinds[index];
      this.picked.push(kind);
      this.gesture = kind;
      this.nextLineAt = this.clock + 2.6;
      if (kind === 'silly') this.sound.santaLaughs();
      this.say(REACTIONS[kind], 2.6);
    });
  }

  judge() {
    const [first, second] = this.picked;
    this.isApproved = true;
    this.gesture = first === second ? first : 'silly';
    this.say(VERDICTS[first === second ? first : 'mixed'], 4.4);
    this.surprises.found.add('santa');
    this.state = 'boarding';
    this.boardsAt = this.clock + 4.4;
  }

  boarding(dt) {
    if (this.clock < (this.boardsAt ?? 0)) {
      this.person.wanted = this.listeningPose();
      this.person.update(dt);
      return;
    }
    if (!this.isCarStill || this.distance > LEFT_BEHIND) {
      this.state = 'waiting';
      return;
    }
    const door = rearDoor(this.car, this.person.root.position);
    if (this.walkTowards(door, dt) < 0.25) this.climbIn();
  }

  // Returns how far there is still to go.
  walkTowards(goal, dt) {
    const { x, z } = this.person.root.position;
    const left = Math.hypot(goal.x - x, goal.z - z);
    const step = Math.min(left, WALKS * dt);
    this.heading += wrapAngle(Math.atan2(goal.x - x, goal.z - z) - this.heading) * (1 - Math.exp(-5 * dt));
    this.person.wanted = AT_EASE;
    const nx = x + ((goal.x - x) / (left || 1)) * step;
    const nz = z + ((goal.z - z) / (left || 1)) * step;
    this.person.placeAt(nx, groundHeight(nx, nz), nz, this.heading);
    this.person.update(dt, WALKS);
    this.sack.position.lerp(new THREE.Vector3(nx - Math.sin(this.heading) * SACK_BEHIND, groundHeight(nx, nz) + 0.62, nz - Math.cos(this.heading) * SACK_BEHIND), 1 - Math.exp(-7 * dt));
    Object.assign(this.body, { x: nx, z: nz });
    return left - step;
  }

  climbIn() {
    this.state = 'aboard';
    this.show({ inCar: true });
    this.sound.thump(2.4);
    this.sound.santaLaughs(0.3);
    this.chase.shake = 0.35;
    this.say(ABOARD, 5);
    this.chatAt = this.clock + CHATS_EVERY;
  }

  aboard(dt) {
    const { car, seated } = this;
    seated.wanted = { ...seated.ride, nod: 0.05, turn: 0.35 * Math.sin(this.clock * 0.37), tilt: clamp(-(car.yawRate ?? 0) * 0.10, -0.2, 0.2), arms: [{ forward: 0.5, out: 0.05, bend: 1.2 }, { forward: 0.5, out: 0.05, bend: 1.2 }] };
    seated.update(dt);
    if (this.game.isTalking) return;
    if (this.isCarStill && Math.hypot(car.x - sauna.x, car.z - sauna.z) < GETS_OFF_WITHIN.sauna) {
      this.getOffAtSauna();
      return;
    }
    if (this.isCarStill && Math.min(...[pub.gate, pub.doorstep].map(({ x, z }) => Math.hypot(car.x - x, car.z - z))) < GETS_OFF_WITHIN.pub) {
      this.getOffAtPub();
      return;
    }
    if (car.slip > 0.75 && car.speed > 5) this.remark('slides');
    else if (car.speed > 18.5) this.remark('speeds');
    else if (this.clock > this.chatAt && this.chats < CHATTER.length) {
      this.chatAt = this.clock + CHATS_EVERY;
      this.say(CHATTER[this.chats++]);
    }
  }

  remark(kind) {
    if (this.state !== 'aboard' || this.remarked.has(kind) || this.game.isTalking) return false;
    this.remarked.add(kind);
    this.chatAt = this.clock + CHATS_EVERY;
    this.say(REMARKS[kind]);
    return true;
  }

  hit(impact) {
    if (impact > 2) this.remark('hits');
  }

  hearHorn() {
    if (this.hasBells) this.sound.sleighBells(1.3);
    return this.remark('honks');
  }

  getOffAtSauna() {
    this.state = 'thanking';
    const { x, z, yaw } = this.car;
    const side = Math.sign((sauna.x - x) * Math.cos(yaw) - (sauna.z - z) * Math.sin(yaw)) || 1;
    const at = { x: x + Math.cos(yaw) * side * 1.7 + Math.sin(yaw) * 6.4, z: z - Math.sin(yaw) * side * 1.7 + Math.cos(yaw) * 6.4 };
    this.stepOut(at, { x: at.x + Math.cos(yaw) * side * 0.6, z: at.z - Math.sin(yaw) * side * 0.6 });
    this.surprises.found.add('santa in the sauna');
    this.say(FAREWELL, 4.6);
    this.vanishesAt = this.clock + 4.4;
  }

  // Either way the sleigh bells stay with the car.
  stepOut(at, sackAt) {
    this.show({ onRoad: true });
    this.heading = Math.atan2(this.car.x - at.x, this.car.z - at.z);
    this.person.placeAt(at.x, groundHeight(at.x, at.z), at.z, this.heading);
    this.sack.position.set(sackAt.x, groundHeight(sackAt.x, sackAt.z), sackAt.z);
    Object.assign(this.body, at);
    this.sound.thump(1.8);
    this.sound.sleighBells(1.2);
    this.hasBells = true;
  }

  getOffAtPub() {
    this.state = 'enteringPub';
    const at = steppingOut(this.car, pub.doorstep);
    this.stepOut(at, { x: at.x + SACK_BEHIND, z: at.z + SACK_BEHIND });
    this.pubDoor = this.village.stories.pastor.pubDoor;
    this.way = this.pubDoor.wayFrom(at);
    this.leavesAt = this.clock + SAYS_THANKS_FOR;
    this.surprises.found.add('santa at the pub');
    this.sound.santaLaughs(0.4);
    this.say(TO_THE_PUB, 5.5);
  }

  // Urmo has known him for years. For Santa the door is never locked.
  enteringPub(dt) {
    if (this.clock < this.leavesAt) {
      this.wave(dt);
      return;
    }
    const { pubDoor, person: { root: { position } }, way } = this;
    if (this.walkTowards(way[0], dt) < 0.15) way.shift();
    if (pubDoor.letIn(position)) this.sound.creak();
    this.sack.position.y = position.y + 0.62;
    if (way.length) return;
    pubDoor.close();
    this.show({});
    this.state = 'atPub';
  }

  atPub() {}

  wave(dt) {
    const wave = Math.sin(this.clock * 7);
    this.person.wanted = { ...AT_EASE, nod: 0.05, arms: [AT_EASE.arms[0], { forward: 0.2, out: 2.3 + 0.18 * wave, bend: 0.5 + 0.2 * wave }] };
    this.person.update(dt);
  }

  thanking(dt) {
    this.wave(dt);
    if (this.clock < this.vanishesAt) return;
    const from = this.person.root.position.clone().add(v3(0, 0.9, 0));
    this.trail = { from, at: from.clone(), clock: 0 };
    this.show({});
    this.state = 'vanishing';
    this.sound.whoosh();
    this.sound.santaLaughs(0.2);
    for (let i = 0; i < 40; i++) this.sparkle(from, 1.5);
  }

  vanishing(dt) {
    const { trail } = this;
    trail.clock += dt;
    const t = clamp(trail.clock / TRAIL_SECONDS, 0, 1);
    const ease = t * t * (3 - 2 * t);
    trail.at.lerpVectors(trail.from, this.chimney, ease);
    trail.at.y += Math.sin(t * Math.PI) * 5;
    if (t < 1) {
      this.sparkle(trail.at, 0.35);
      this.sparkle(trail.at, 0.35);
      return;
    }
    if (trail.isDown) {
      if (trail.clock > TRAIL_SECONDS + 1.6) this.state = 'done';
      return;
    }
    trail.isDown = true;
    this.sound.thump(1.5);
    for (let i = 0; i < 26; i++) this.sparkle(this.chimney, 1.1);
    this.game.say(...VANISHED, 4);
  }

  sparkle(at, spread) {
    const random = () => (Math.random() - 0.5) * 2 * spread;
    this.sparks.emit({ x: at.x, y: at.y, z: at.z }, { x: random(), y: random() + 0.4 * spread, z: random() }, { size: 0.03 + Math.random() * 0.05, life: 0.5 + Math.random() * 0.9 });
  }

  done() {}

  // Hung under the bumper, so they answer to every jolt.
  ringBells(dt) {
    const { vx, vz } = this.car;
    const before = this.lastVelocity ?? { vx, vz };
    this.lastVelocity = { vx, vz };
    if (!this.hasBells || dt <= 0) return;
    this.jolt = damp(this.jolt ?? 0, Math.hypot(vx - before.vx, vz - before.vz) / dt, 8, dt);
    if (this.jolt < BELLS_NEED || this.clock < this.bellsAt) return;
    this.bellsAt = this.clock + BELLS_REST + Math.random() * 0.2;
    this.sound.sleighBells(clamp(this.jolt / 7, 0.25, 0.8));
  }
}
