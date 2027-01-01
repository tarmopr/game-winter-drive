import * as THREE from 'three';
import { gableHole, isBehindHouse } from './buildings.js';
import { isClearAt } from './colliders.js';
import { groundHeight, houses } from './layout.js';
import { PisuhandModel } from './pisuhandModel.js';
import { Skyfall } from './skyfall.js';
import { soon } from './tailor.js';
import { clamp, damp, lerp } from './util.js';

const FIRST_AFTER = [75, 140];
const RESTS = { untilItDrops: [190, 330], afterwards: [420, 660] };
const LOOKS_AGAIN_IN = 4;
const TAKES_FROM = { nearest: 45, farthest: 150, ahead: 0.45, leastWay: 60 };
const STANDING_STILL = 0.8;

const FLIGHTS = {
  loaded: { speed: 8, height: 12, turns: 1.1, droop: 1.5, heat: 1, sparks: 26 },
  curious: { speed: 9, height: 4.4, turns: 2.1, droop: 1.3, heat: 1.1, sparks: 26 },
  light: { speed: 15, height: 23, turns: 1.3, droop: 0.1, heat: 0.7, sparks: 60 },
};
const LANDS_FROM = 13;
const LANDS_WITH = { droop: 0.15, aimsWithin: 2.5, nimbler: 3, aiming: 16 };
const HOLE_REACHED = 0.3;
const GLOWS_INSIDE_FOR = 6;
const COMES_OVER_WITHIN = 62;
const NOT_CURIOUS_NEAR_HOME = 55;
const OVERHEAD = { aside: 3.4, above: 6 };
const LEAVES_WITH = { onwards: 1.5, up: 2.6 };
const STAYS_CURIOUS_FOR = 22;
const SEEN_WITHIN = 75;
const LOOKS_EVERY = 0.2;
const SEEN_FOR = 1.1;
const SEEN_COMING_HOME_AGO = 1.2;
const HEARS_HORN_WITHIN = 45;
const HEARD_WITHIN = 45;
const LINE_STAYS = 5;
// Where one would stand to watch it come over the car.
const WATCHED = { from: 7.6, up: 1.3, once: 24, size: 2.6, needsRoom: 1.2, fallsFor: 3.8, ahead: 2.6, aim: { falling: 2.5, lying: 0.9 } };
const PICTURES = { inFlight: { from: 11, under: 3, height: 9.5 }, load: { from: 2.6, up: 1.5, height: 1.7 }, hole: { from: 9, under: 2.5, height: 4.6 } };
const LIGHT = new THREE.Color(46, 19, 5);
const LIGHTS_WITHIN = 90;
const SHINES_BEFORE_HOLE = 0.6;

const SEEN = ['Ise must, tuline saba taga. See ei ole lennuk.', 'Black in front, fire behind. That is no aeroplane.'];
const LOW = ['Lendab madalalt. Järelikult on koorem raske.', 'It is flying low. So the load must be heavy.'];
const GRANDMA = ['Vanaema teadis: tee nööbid lahti, siis pillab koorma maha.', 'Grandma always said: undo your buttons, and it drops what it carries.'];
const HOME_WITH_THIRD = ['Ants: „Mis tuluke? See oli korsten. Mul on neid kolm.“', 'Ants: “What light? That was a chimney. I have three of them.”'];
const HOME_WITH_NOTHING = ['Ants: „Kaks? Mis mõttes kaks?“', 'Ants: “Two? What do you mean, two?”'];
const UNDO_BUTTONS = ['Tee nööbid lahti', 'Undo your buttons'];
const HONKED_AT = ['Tuli võpatas. Teed ta ei andnud.', 'The fire jumped. It did not give way.'];

// What it has taken from whom. Everybody else has a flour bin.
const LOADS = {
  pihla: { falls: 'bun', says: ['Sirje saiad! Need olid jõuluvanale.', "Sirje's buns! They were meant for Santa."] },
  kuuse: { falls: 'sock', says: ['Leida sokid. Kõik vasaku jala omad.', "Leida's socks. All of them for the left foot."] },
  nurme: { falls: 'potato', says: ['Kalju kartulid. Ta loeb neid. Homme loeb uuesti.', "Kalju's potatoes. He counts them. Tomorrow he will count them again."] },
  jarve: { falls: 'herring', says: ['Kohati räimesadu. Malle kass teab juba.', "Scattered herring showers. Mall's cat has heard already."] },
};
const FLOUR = ['Rukkijahu. Nüüd on tee päriselt valge.', 'Rye flour. Now the road is properly white.'];

const HOME = houses.find(({ id }) => id === 'poldu');
const VICTIMS = houses.filter(({ type, id }) => (type === 'farm' || type === 'cottage') && id !== HOME.id);
const between = ([from, to]) => lerp(from, to, Math.random());
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// The one who brings things home by night. Ants has three of everything, and this is where the third one comes from.
export class Pisuhand {
  constructor(scene, village) {
    const { physics, game, sound, surprises, passenger, sparks, puffs, limelight, camera, mode } = village;
    Object.assign(this, { village, car: physics, game, sound, surprises, passenger, sparks, puffs, limelight, camera, mode });
    this.model = new PisuhandModel(scene);
    this.skyfall = soon(() => new Skyfall(scene, { car: physics, model: village.car, sound }));
    this.position = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.watchedFrom = new THREE.Vector3();
    this.reset();
  }

  reset() {
    this.clock = 0;
    this.comesIn = between(FIRST_AFTER);
    this.skyfall.clear();
    this.goHome();
  }

  save() {
    return {};
  }

  restore() {}

  goHome() {
    this.flight = null;
    this.showsFor = 0;
    this.model.vanish();
  }

  // Sets out from the house of whoever will be missing something.
  setOut(victim) {
    const from = gableHole(victim, this.sideTowards(victim, HOME));
    this.position.copy(from.place);
    this.velocity.copy(from.outwards).multiplyScalar(4).setY(2.5);
    this.victim = victim.id;
    this.door = gableHole(HOME, this.sideTowards(HOME, victim));
    Object.assign(this, { flight: 'loaded', isLanding: false, seenFor: 0, waited: 0, hasSaidLow: false, hasSaidHow: false, isUndone: false, lastSeen: -Infinity, looksAt: 0, isInView: false, flinch: 0, due: 0, fluttersAt: 0 });
    this.model.appear(this.position);
  }

  sideTowards(house, to) {
    return Math.sign((to.x - house.x) * house.right.x + (to.z - house.z) * house.right.z) || 1;
  }

  // Somewhere ahead of the car, so that it rises where the driver is looking.
  chooseVictim() {
    const { x, z, yaw } = this.car;
    const { nearest, farthest, ahead, leastWay } = TAKES_FROM;
    const suitable = VICTIMS.filter((house) => {
      const distance = flat(house, this.car);
      const facing = ((house.x - x) * Math.sin(yaw) + (house.z - z) * Math.cos(yaw)) / distance;
      return distance > nearest && distance < farthest && facing > ahead && flat(house, HOME) > leastWay;
    });
    return suitable[Math.floor(Math.random() * suitable.length)];
  }

  get mayCome() {
    const { game, mode } = this;
    return mode.brings('pisuhand') && game.state === 'driving' && !game.race && !game.isRoadTaken;
  }

  get distance() {
    return flat(this.position, this.car);
  }

  get isStill() {
    return Math.hypot(this.car.vx, this.car.vz) < STANDING_STILL;
  }

  get isOut() {
    return Boolean(this.flight) && this.flight !== 'inside';
  }

  get spectacle() {
    if (!this.isOut || this.distance > SEEN_WITHIN) return [];
    const { x, z } = this.position;
    return [{ x, z, distance: this.distance, height: this.position.y - groundHeight(x, z), seen: true }];
  }

  get attraction() {
    const { y, yaw } = this.car;
    const [x, z] = [this.car.x + Math.sin(yaw) * WATCHED.ahead, this.car.z + Math.cos(yaw) * WATCHED.ahead];
    if (this.showsFor > 0) return Object.assign(new THREE.Vector3(x, y + (this.showsFor > WATCHED.fallsFor - 1.1 ? WATCHED.aim.falling : WATCHED.aim.lying), z), { size: WATCHED.size, viewpoint: this.watchedFrom });
    if (this.flight !== 'curious' || this.distance > WATCHED.once) return null;
    return Object.assign(new THREE.Vector3(x, y + 1, z).lerp(this.position, 0.5), { size: WATCHED.size, viewpoint: this.watchedFrom });
  }

  // From the far side of the car, so that it comes towards whoever watches.
  chooseWhereToWatch() {
    const { x, z } = this.car;
    const away = Math.atan2(x - this.position.x, z - this.position.z);
    const placeAt = (turn) => this.watchedFrom.set(x + Math.sin(away + turn) * WATCHED.from, 0, z + Math.cos(away + turn) * WATCHED.from);
    const isFree = (turn) => {
      const place = placeAt(turn);
      return [1, 0.7, 0.45].every((share) => isClearAt(x + (place.x - x) * share, z + (place.z - z) * share, WATCHED.needsRoom));
    };
    placeAt([0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4].find(isFree) ?? 0.5);
    this.watchedFrom.y = groundHeight(this.watchedFrom.x, this.watchedFrom.z) + WATCHED.up;
  }

  // For the album.
  placeOf(find) {
    if (find === 'pisuhänd' && this.flight) return this.fromTheSide();
    if (find === 'dropped load') return this.ofTheLoad() ?? (this.flight && this.fromTheSide());
    if (find !== 'third of everything' && find !== 'only two') return null;
    const { place, outwards } = this.door;
    const { from, under, height } = PICTURES.hole;
    return Object.assign(place.clone(), { viewpoint: place.clone().addScaledVector(outwards, from).setY(place.y - under), height });
  }

  fromTheSide() {
    const { from, under, height } = PICTURES.inFlight;
    const middle = this.model.middle;
    const along = Math.atan2(this.velocity.x, this.velocity.z);
    const viewpoint = new THREE.Vector3(middle.x + Math.cos(along) * from, middle.y - under, middle.z - Math.sin(along) * from);
    viewpoint.y = Math.max(viewpoint.y, groundHeight(viewpoint.x, viewpoint.z) + 1.5);
    return Object.assign(middle, { viewpoint, height });
  }

  ofTheLoad() {
    const { middle } = this.skyfall;
    if (!middle) return null;
    const { from, up, height } = PICTURES.load;
    const towards = this.watchedFrom.clone().sub(middle).setY(0).normalize();
    return Object.assign(middle, { viewpoint: middle.clone().addScaledVector(towards, from).setY(middle.y + up), height });
  }

  update(dt) {
    this.clock += dt;
    this.showsFor -= dt;
    this.skyfall.update(dt);
    if (!this.flight) {
      this.wait(dt);
      return;
    }
    this[this.flight](dt);
    if (!this.isOut) return;
    this.burn(dt);
    this.beNoticed(dt);
  }

  wait(dt) {
    this.comesIn -= dt;
    if (this.comesIn > 0) return;
    const victim = this.mayCome && this.chooseVictim();
    if (victim) this.setOut(victim);
    else this.comesIn = LOOKS_AGAIN_IN;
  }

  loaded(dt) {
    this.flyHome(dt);
    if (!this.flight || !this.isStill || this.waited > STAYS_CURIOUS_FOR || this.distance > COMES_OVER_WITHIN || flat(this.car, HOME) < NOT_CURIOUS_NEAR_HOME || this.village.attraction || this.isDriverBusy) return;
    this.chooseWhereToWatch();
    this.flight = 'curious';
  }

  get isDriverBusy() {
    const { game, choice, stroll, indoors, stories } = this.village;
    return Boolean(game.race) || choice.isOpen || stroll.isGoing || stories.reins.isHeld || Boolean(indoors.room) || stories.quietStops.isResting;
  }

  light(dt) {
    this.flyHome(dt);
  }

  // Whoever stands still under its way is worth a look.
  curious(dt) {
    this.waited += dt;
    if (!this.isStill || this.waited > STAYS_CURIOUS_FOR || this.isDriverBusy) {
      this.flight = 'loaded';
      return;
    }
    const { x, z, yaw } = this.car;
    const over = target.set(x + Math.sin(yaw) * 3, 0, z + Math.cos(yaw) * 3);
    this.steer(over.setY(groundHeight(over.x, over.z) + FLIGHTS.curious.height), dt);
    const isOverhead = flat(this.position, over) < OVERHEAD.aside && this.position.y - groundHeight(over.x, over.z) < OVERHEAD.above;
    if (this.isUndone && isOverhead) this.drop();
    else if (!this.isUndone && !this.hasSaidHow && !this.game.isTalking && this.surprises.found.has('pisuhänd') && !this.surprises.found.has('dropped load')) {
      this.hasSaidHow = true;
      this.game.say(...GRANDMA, 4);
    }
  }

  get deed() {
    if (this.flight !== 'curious' || this.isUndone) return null;
    return { says: UNDO_BUTTONS, does: () => this.undoButtons() };
  }

  undoButtons() {
    this.isUndone = true;
    this.sound.buttonComesOff();
  }

  drop() {
    const { falls, says } = LOADS[this.victim] ?? { says: FLOUR };
    this.skyfall.clear();
    if (falls) this.skyfall.letGo(falls, this.position, falling.copy(this.velocity).multiplyScalar(0.35));
    else this.spillFlour();
    this.surprises.found.add('dropped load');
    this.game.say(...says, LINE_STAYS);
    this.passenger.perform('joy');
    this.flight = 'light';
    this.showsFor = WATCHED.fallsFor;
    this.velocity.multiplyScalar(LEAVES_WITH.onwards);
    this.velocity.y += LEAVES_WITH.up;
    this.sound.whoosh();
  }

  spillFlour() {
    for (let i = 0; i < 46; i++) {
      const drift = { x: this.velocity.x * 0.3 + Math.random() * 2.4 - 1.2, y: -3 - Math.random() * 6, z: this.velocity.z * 0.3 + Math.random() * 2.4 - 1.2 };
      this.puffs.emit(this.position, drift, { size: 0.3, growth: 0.5 + Math.random() * 0.5, life: 2 + Math.random() * 2.2, alpha: 0.5, gravity: 3 });
    }
  }

  flyHome(dt) {
    const { place, outwards } = this.door;
    const isNear = flat(this.position, place) < LANDS_FROM + 4;
    this.isLanding ||= isNear;
    if (this.isLanding) target.copy(place);
    else target.copy(place).addScaledVector(outwards, LANDS_FROM).setY(groundHeight(this.position.x, this.position.z) + FLIGHTS[this.flight].height);
    this.steer(target, dt);
    if (this.position.distanceTo(place) < HOLE_REACHED) this.arrive();
  }

  steer(to, dt) {
    const { speed, turns } = FLIGHTS[this.flight];
    wanted.subVectors(to, this.position);
    const left = wanted.length();
    wanted.multiplyScalar((speed * clamp(left / 5, 0.35, 1)) / Math.max(left, 0.01));
    const isAiming = this.isLanding && left < LANDS_WITH.aimsWithin;
    const nimble = isAiming ? LANDS_WITH.aiming : this.isLanding ? turns * LANDS_WITH.nimbler : turns;
    for (const axis of ['x', 'y', 'z']) this.velocity[axis] = damp(this.velocity[axis], wanted[axis], nimble, dt);
    this.position.addScaledVector(this.velocity, dt);
    this.position.y += Math.sin(this.clock * 2.3) * 0.5 * dt;
  }

  arrive() {
    const isWatched = this.clock - this.lastSeen < SEEN_COMING_HOME_AGO;
    const { place, outwards } = this.door;
    for (let i = 0; i < 40; i++) {
      this.sparks.emit(place, { x: outwards.x * Math.random() * 3 + Math.random() - 0.5, y: Math.random() * 2, z: outwards.z * Math.random() * 3 + Math.random() - 0.5 }, { size: 0.05, life: 0.4 + Math.random() * 0.7 });
    }
    if (isWatched) {
      const isEmpty = this.flight === 'light';
      this.surprises.found.add(isEmpty ? 'only two' : 'third of everything');
      if (!this.game.isTalking) this.game.say(...(isEmpty ? HOME_WITH_NOTHING : HOME_WITH_THIRD), LINE_STAYS);
    }
    this.comesIn = between(this.surprises.found.has('dropped load') ? RESTS.afterwards : RESTS.untilItDrops);
    this.flight = 'inside';
    this.settles = GLOWS_INSIDE_FOR;
    this.position.copy(place);
  }

  // It takes a moment to go out.
  inside(dt) {
    this.settles -= dt;
    if (this.settles <= 0) {
      this.goHome();
      return;
    }
    const heat = (this.settles / GLOWS_INSIDE_FOR) ** 1.5 * (0.7 + 0.3 * Math.sin(this.clock * 13));
    this.droop = damp(this.droop, 0, 4, dt);
    this.model.glowInside(this.door, { droop: this.droop, heat });
    this.shine(before.copy(this.position).addScaledVector(this.door.outwards, SHINES_BEFORE_HOLE), heat);
  }

  shine(position, heat) {
    const { distance } = this;
    if (distance < LIGHTS_WITHIN) this.limelight.askForLamp(this, { position, color: shine.copy(LIGHT).multiplyScalar(heat), distance });
  }

  burn(dt) {
    const { droop, heat, sparks } = FLIGHTS[this.flight];
    const flicker = 0.5 + 0.3 * Math.sin(this.clock * 17) + 0.2 * Math.sin(this.clock * 41);
    this.flinch = damp(this.flinch, 0, 2.5, dt);
    this.droop = damp(this.droop ?? droop, this.isLanding ? LANDS_WITH.droop : droop, 2, dt);
    this.model.pose(this.position, { droop: this.droop, heat: heat * (1 + this.flinch), flicker });
    for (this.due += sparks * dt; this.due >= 1; this.due--) {
      drift.copy(this.velocity).multiplyScalar(0.35).add(scatter.randomDirection().multiplyScalar(0.8));
      this.sparks.emit(this.position, drift, { size: 0.045, life: 0.5 + Math.random() * 1.1 });
    }
    const { distance } = this;
    this.shine(this.position, heat * (0.8 + 0.3 * flicker));
    if (distance > HEARD_WITHIN || this.clock < this.fluttersAt) return;
    this.fluttersAt = this.clock + 0.09 + Math.random() * 0.09;
    const nearness = (1 - distance / HEARD_WITHIN) ** 1.5;
    this.sound.fireFlutters(nearness);
    if (Math.random() < 0.3 * nearness) this.sound.crackle();
  }

  // Close enough to tell the black from the fire, in the picture, and not behind a house.
  get isInPicture() {
    if (this.distance > SEEN_WITHIN) return false;
    const { x, y, z } = seenAt.copy(this.position).project(this.camera);
    return z < 1 && Math.abs(x) < 0.92 && Math.abs(y) < 0.92 && !isBehindHouse(this.camera.position, this.position);
  }

  beNoticed(dt) {
    if (this.clock > this.looksAt) {
      this.looksAt = this.clock + LOOKS_EVERY;
      this.isInView = this.isInPicture;
    }
    if (!this.isInView) return;
    this.seenFor += dt;
    this.lastSeen = this.clock;
    if (this.seenFor < SEEN_FOR || this.game.isTalking || this.flight === 'light') return;
    if (!this.surprises.found.has('pisuhänd')) {
      this.surprises.found.add('pisuhänd');
      this.game.say(...SEEN, LINE_STAYS);
      this.passenger.perform('perk');
      return;
    }
    if (this.flight !== 'loaded' || this.hasSaidLow || this.surprises.found.has('dropped load')) return;
    this.hasSaidLow = true;
    this.game.say(...LOW, LINE_STAYS);
  }

  hearHorn() {
    if (!this.isOut || this.distance > HEARS_HORN_WITHIN) return false;
    this.velocity.y += 5;
    this.flinch = 1.2;
    if (this.game.isTalking) return false;
    this.game.say(...HONKED_AT, 4);
    return true;
  }
}

const target = new THREE.Vector3();
const before = new THREE.Vector3();
const falling = new THREE.Vector3();
const wanted = new THREE.Vector3();
const drift = new THREE.Vector3();
const scatter = new THREE.Vector3();
const seenAt = new THREE.Vector3();
const shine = new THREE.Color();
