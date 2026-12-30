import * as THREE from 'three';
import { sauna, saunaPath, groundHeight, besideIceHole, ICE_HOLE } from './layout.js';
import { shared, SAUNA_DOOR_GROUP, villageMaterial } from './lighting.js';
import { damp, clamp, lerp, smoothstep, wrapAngle } from './util.js';
import { Bather } from './bather.js';
import { Figure } from './sculpt.js';
import { stirWater, calmWater } from './iceHole.js';

const DASH_CHANCE = 0.3;
const DASH_AT_LATEST = 5;
const PACE = { out: 4.7, back: 5.6 };
const SAFE_GAP = 1.9;
const WAITS_FOR_CAR = 3.4;
const APPROACH = 4.2;
const THRESHOLD = 0.7;
const OPENS_WITHIN = 1.9;
const LEAP_SECONDS = 0.72;
const LEAP_HEIGHT = 1.05;
const UNDER_SECONDS = 1.5;
const SWIM_SECONDS = 3.4;
const CLIMB_SECONDS = 1.15;
const NECK = 1.47;
const DOOR_TINTS = [0x6b4a2c, 0x5f4126, 0x755232, 0x664629].map((hex) => new THREE.Color(hex).toArray());
const IRON = [0.12, 0.12, 0.12];
const MIST_REACH = 45;

const HOSTESS = sauna.person;
const GUEST = 'Saunaline';

const FROM_INSIDE = [
  { say: ['Viska leili, mitte häält!', 'Throw steam, not noise!'], perform: 'steam' },
  { speaker: GUEST, say: ['Õrnemalt! See on mu selg, mitte vaip!', "Gently! That's my back, not a carpet!"], perform: 'whisking' },
  { say: ['Saunas ei karjuta, ei vannuta ega tuututata!', 'No shouting, no swearing and no honking in the sauna!'], perform: 'scolding' },
  { speaker: GUEST, say: ['Sada kraadi. Varsti läheb soojaks.', "A hundred degrees. It'll be warm soon."], perform: 'steam' },
  { speaker: null, say: ['Kopsik kukkus varba peale. Saunarahu on läbi.', 'The ladle landed on a toe. So much for the sauna peace.'], perform: 'toe' },
  { say: ['Tuututa kaks korda, kui saunavorst on kaasas!', "Honk twice if you've brought the sauna sausage!"], perform: 'whisking' },
  { speaker: null, say: ['Saunalaul, kolmas salm. Neid on nelikümmend.', 'The sauna song, verse three. There are forty.'], perform: 'singing' },
  { speaker: GUEST, say: ['Kes esimesena välja läheb, toob kalja!', 'First one out fetches the kvass!'], perform: 'contest' },
];
const RUNS_OUT = [
  ['Ära vaata! Mul on ainult müts peas!', "Don't look! All I'm wearing is a hat!"],
  ['Kakskümmend kraadi külma ja mitte ühtegi sokki!', 'Twenty below and not a single sock!'],
  ['Eest ära! Järv ootab!', 'Out of the way! The lake is waiting!'],
];
const LEFT_THE_DOOR_OPEN = ['Uks kinni! Leil läheb välja!', "Shut the door! You're letting the steam out!"];
const IN_THE_WATER = [
  ['Vesi on täitsa soe!', 'The water is lovely and warm!'],
  ['Külm? Ei ole külm! Ma lihtsalt karjun niimoodi!', "Cold? It's not cold! I always scream like this!"],
  ['Ma ei tunne varbaid! Suurepärane!', "I can't feel my toes! Wonderful!"],
];
const BACK_INSIDE = [
  ['Kümme aastat nooremaks!', 'Ten years younger!'],
  ['Nohu? Mis nohu?', 'A cold? What cold?'],
  ['Ja nüüd kõik otsast peale!', 'And now all over again!'],
];
const HEARS_HORN_OUTSIDE = [
  ['Mis sa tuututad? Pole paljast meest näinud või?', 'What are you honking at? Never seen a bare man?'],
  ['Tuututa aga, mu kõrvad on juba jääs!', 'Honk away, my ears have frozen already!'],
];
const CAR_IN_THE_WAY = ['Sõida edasi! Siin seisab väga paljas inimene!', 'Drive on! There is a very bare person standing here!'];

const pathLengths = saunaPath.reduce((lengths, p, i) => {
  lengths.push(i ? lengths[i - 1] + Math.hypot(p.x - saunaPath[i - 1].x, p.z - saunaPath[i - 1].z) : 0);
  return lengths;
}, []);
const PATH_LENGTH = pathLengths.at(-1);

function alongPath(distance) {
  const i = clamp(pathLengths.findIndex((length) => length >= distance), 1, saunaPath.length - 1);
  const from = saunaPath[i - 1];
  const to = saunaPath[i];
  const share = clamp((distance - pathLengths[i - 1]) / (pathLengths[i] - pathLengths[i - 1] || 1), 0, 1);
  return { x: from.x + (to.x - from.x) * share, z: from.z + (to.z - from.z) * share, heading: Math.atan2(to.x - from.x, to.z - from.z) };
}

function footing(x, z) {
  const right = (x - sauna.x) * sauna.right.x + (z - sauna.z) * sauna.right.z;
  const front = (x - sauna.x) * sauna.front.x + (z - sauna.z) * sauna.front.z;
  if (Math.abs(right) < sauna.length / 2 + 0.05 && Math.abs(front) < sauna.depth / 2 + 0.05) return { y: sauna.doorway.floor, planks: true };
  const along = (x - ICE_HOLE.x) * Math.sin(ICE_HOLE.yaw) + (z - ICE_HOLE.z) * Math.cos(ICE_HOLE.yaw);
  if (along > ICE_HOLE.jettyStart && along < 0) return { y: ICE_HOLE.deck, planks: true };
  return { y: groundHeight(x, z), planks: false };
}

function doorLeaf() {
  const { width, height } = sauna.doorway;
  const figure = new Figure();
  const plank = width / DOOR_TINTS.length;
  DOOR_TINTS.forEach((tint, i) => figure.add(new THREE.BoxGeometry(0.045, height, plank - 0.008).translate(0, height / 2, plank * (i + 0.5)), tint));
  for (const y of [0.28, height - 0.28]) figure.add(new THREE.BoxGeometry(0.03, 0.12, width * 0.92).translate(-0.034, y, width / 2), DOOR_TINTS[1]);
  figure.add(new THREE.BoxGeometry(0.05, 0.16, 0.03).translate(-0.045, height * 0.5, width - 0.10), IRON);
  return figure.build(villageMaterial({ vertexColors: true, roughness: 0.9 }));
}

export class Sauna {
  constructor(scene, { game, sound, surprises, puffs, tracks }) {
    Object.assign(this, { game, sound, surprises, puffs, tracks });
    this.guest = new Bather(scene);
    this.door = doorLeaf();
    this.door.position.copy(sauna.doorway.hinge);
    scene.add(this.door);
    this.turns = { inside: 0, out: 0, water: 0, back: 0, horn: 0 };
    this.clock = 0;
    this.reset();
  }

  reset() {
    this.stage = null;
    this.quietHonks = 0;
    this.isHeldOpen = false;
    this.doorOpen = 0;
    this.peekFrom = 0;
    this.peekUntil = 0;
    this.scolded = false;
    this.steamAt = 0;
    this.guest.show(false);
    this.guest.floatingHat.visible = false;
    this.swingDoor();
  }

  // The door as whoever comes on foot finds it.
  get doorstep() {
    const { middle, floor } = sauna.doorway;
    const outward = { x: -sauna.right.x, z: -sauna.right.z };
    const inFront = (out) => ({ x: middle.x + outward.x * out, z: middle.z + outward.z * out });
    return {
      middle: { x: middle.x, z: middle.z },
      outward,
      wayFrom: () => [inFront(APPROACH), inFront(-THRESHOLD)],
      heightAt: ({ x, z }) => Math.max(footing(x, z).y, lerp(floor, groundHeight(x, z), smoothstep(0, THRESHOLD, (x - middle.x) * outward.x + (z - middle.z) * outward.z))),
      isNear: ({ x, z }) => Math.hypot(x - middle.x, z - middle.z) < OPENS_WITHIN,
      open: () => { this.isHeldOpen = true; },
      close: () => { this.isHeldOpen = false; },
    };
  }

  // What the dog in the passenger seat gets to stare at.
  get spectacle() {
    if (!this.stage || !this.guest.root.visible) return [];
    const { x, z } = this.guest.root.position;
    return [{ x, z, distance: this.carDistance, seen: this.carDistance < 40 }];
  }

  // Where a driver standing still would be looking.
  get attraction() {
    if (!this.stage) return null;
    if (!this.guest.root.visible) return new THREE.Vector3(ICE_HOLE.x, ICE_HOLE.water + 0.4, ICE_HOLE.z);
    const { x, y, z } = this.guest.root.position;
    return new THREE.Vector3(x, Math.max(y + 0.95, ICE_HOLE.water + 0.4), z);
  }

  answer() {
    if (this.stage) {
      this.say(GUEST, this.next('horn', HEARS_HORN_OUTSIDE));
      return;
    }
    const dash = this.quietHonks > 0 && (this.quietHonks >= DASH_AT_LATEST - 1 || Math.random() < DASH_CHANCE);
    if (dash) this.startDash();
    else this.carryOnInside();
  }

  carryOnInside() {
    this.quietHonks++;
    const { speaker = HOSTESS, say, perform } = this.next('inside', FROM_INSIDE);
    this.say(speaker, say);
    this[perform]();
  }

  steam() {
    this.sound.waterOnStones();
    this.peek(0.35);
  }

  whisking() {
    for (let i = 0; i < 9; i++) this.sound.whisk(0.1 + i * 0.27 + (i % 3) * 0.03);
    this.sound.sigh(2.7);
  }

  scolding() {
    this.sound.ladle(0.05);
    this.sound.ladle(0.55);
    this.sound.waterOnStones(1.2);
    this.peek(1.3);
  }

  toe() {
    this.sound.ladle(0.05);
    this.sound.yell(0.45);
  }

  singing() {
    this.sound.humTune(0.1);
  }

  contest() {
    this.sound.waterOnStones();
    this.sound.waterOnStones(1.1);
    this.sound.sigh(2.4);
    this.peek(1.2);
  }

  peek(delay) {
    this.peekFrom = this.clock + delay;
    this.peekUntil = this.peekFrom + 1.6;
  }

  startDash() {
    this.quietHonks = 0;
    this.surprises.found.add('sauna');
    this.sound.creak();
    this.surprises.letSteamOut(sauna);
    this.enter('out');
    this.travelled = 0;
    this.speed = 0;
    this.offset = { x: 0, z: 0 };
    this.complained = false;
    this.heading = alongPath(0).heading;
    this.footY = sauna.doorway.floor;
    this.say(GUEST, this.next('out', RUNS_OUT));
    this.sound.yell(0.5);
  }

  enter(stage) {
    this.stage = stage;
    this.stageClock = 0;
  }

  update(dt, car) {
    this.clock += dt;
    calmWater(dt);
    this.carDistance = Math.hypot(car.x - ICE_HOLE.x, car.z - ICE_HOLE.z);
    this.moveDoor(dt);
    if (this.carDistance < MIST_REACH) this.breatheMist(dt);
    if (!this.stage) return;
    this.stageClock += dt;
    this[this.stage](dt, car);
  }

  out(dt, car) {
    this.guest.show(this.stageClock > 0.3);
    if (this.stageClock < 0.3) return;
    this.runAlong(dt, car, PACE.out, 1);
    if (this.stageClock > 2.6 && !this.scolded) {
      this.scolded = true;
      this.say(HOSTESS, LEFT_THE_DOOR_OPEN);
    }
    if (this.travelled < PATH_LENGTH) return;
    this.scolded = false;
    this.leapFrom = this.guest.root.position.clone();
    this.sound.yell();
    this.enter('leap');
  }

  leap() {
    const share = Math.min(1, this.stageClock / LEAP_SECONDS);
    const surface = ICE_HOLE.water - 0.75;
    const { x, y, z } = this.leapFrom;
    this.guest.placeAt(x + (ICE_HOLE.x - x) * share, y + (surface - y) * share + LEAP_HEIGHT * 4 * share * (1 - share), z + (ICE_HOLE.z - z) * share, this.heading);
    this.guest.curl(share);
    if (share < 1) return;
    this.splash();
    this.guest.show(false);
    this.enter('under');
  }

  under() {
    this.guest.leaveHatAfloat(ICE_HOLE.x, ICE_HOLE.water, ICE_HOLE.z, this.stageClock);
    if (this.stageClock < UNDER_SECONDS) return;
    this.guest.floatingHat.visible = false;
    this.guest.show(true);
    this.guest.hat.position.y = 0.09;
    this.sound.gasp();
    stirWater(0.6);
    this.say(GUEST, this.next('water', IN_THE_WATER));
    this.enter('swim');
  }

  swim(dt, car) {
    const facingCar = Math.atan2(car.x - ICE_HOLE.x, car.z - ICE_HOLE.z);
    const [ladderX, ladderZ] = besideIceHole(0, -ICE_HOLE.halfLength + 0.36);
    const toLadder = clamp((this.stageClock - SWIM_SECONDS + 0.9) / 0.9, 0, 1);
    const rising = 1 - Math.exp(-this.stageClock * 6);
    const bob = 0.035 * Math.sin(this.stageClock * 4.2);
    this.heading = facingCar + wrapAngle(ICE_HOLE.yaw + Math.PI - facingCar) * toLadder;
    this.guest.placeAt(ICE_HOLE.x + (ladderX - ICE_HOLE.x) * toLadder, ICE_HOLE.water - NECK - 0.35 * (1 - rising) + bob, ICE_HOLE.z + (ladderZ - ICE_HOLE.z) * toLadder, this.heading);
    this.guest.tread(dt);
    if (this.stageClock < SWIM_SECONDS) return;
    this.climbFrom = this.guest.root.position.clone();
    this.enter('climb');
  }

  climb() {
    const share = Math.min(1, this.stageClock / CLIMB_SECONDS);
    const up = Math.min(1, share / 0.75);
    const across = clamp((share - 0.55) / 0.45, 0, 1);
    const top = alongPath(PATH_LENGTH);
    const { x, y, z } = this.climbFrom;
    this.guest.placeAt(x + (top.x - x) * across, y + (ICE_HOLE.deck - y) * up, z + (top.z - z) * across, this.heading);
    this.guest.climb(share);
    this.drip(3);
    if (share < 1) return;
    this.footY = ICE_HOLE.deck;
    this.speed = 0;
    this.enter('back');
  }

  back(dt, car) {
    this.runAlong(dt, car, PACE.back, -1);
    if (this.travelled > 0) return;
    this.guest.show(false);
    this.sound.slam();
    this.doorOpen = Math.min(this.doorOpen, 0.25);
    this.stage = null;
    this.say(GUEST, this.next('back', BACK_INSIDE));
  }

  runAlong(dt, car, pace, direction) {
    const ahead = alongPath(this.travelled + direction * 1.2);
    const blocked = this.gapToCar(car, ahead.x, ahead.z).gap < SAFE_GAP || (Math.hypot(car.vx, car.vz) > 1.5 && this.gapToCar(car, ahead.x, ahead.z).gap < WAITS_FOR_CAR);
    if (blocked && !this.complained) {
      this.complained = true;
      this.say(GUEST, CAR_IN_THE_WAY);
    }
    this.speed = damp(this.speed, blocked ? 0 : pace, blocked ? 9 : 4, dt);
    this.travelled = clamp(this.travelled + direction * this.speed * dt, 0, PATH_LENGTH);
    const place = alongPath(this.travelled);
    this.stepAside(dt, car, place);
    const x = place.x + this.offset.x;
    const z = place.z + this.offset.z;
    const wanted = direction > 0 ? place.heading : place.heading + Math.PI;
    this.heading += clamp(wrapAngle(wanted - this.heading), -9 * dt, 9 * dt);
    const { y, planks } = footing(x, z);
    this.footY = damp(this.footY, y, 14, dt);
    this.guest.placeAt(x, this.footY, z, this.heading);
    if (!this.guest.run(dt, this.speed)) return;
    this.sound.bareFoot(planks);
    if (!planks && this.speed > 0.5) this.leaveFootprint(x, z);
    this.steamOff(x, z);
  }

  gapToCar(car, x, z) {
    const sin = Math.sin(car.yaw);
    const cos = Math.cos(car.yaw);
    const along = clamp((x - car.x) * sin + (z - car.z) * cos, -1.6, 1.6);
    const dx = x - car.x - sin * along;
    const dz = z - car.z - cos * along;
    return { dx, dz, gap: Math.hypot(dx, dz) || 0.01 };
  }

  stepAside(dt, car, place) {
    this.offset.x = damp(this.offset.x, 0, 2.5, dt);
    this.offset.z = damp(this.offset.z, 0, 2.5, dt);
    const { dx, dz, gap } = this.gapToCar(car, place.x + this.offset.x, place.z + this.offset.z);
    if (gap >= SAFE_GAP) return;
    this.offset.x += (dx / gap) * (SAFE_GAP - gap);
    this.offset.z += (dz / gap) * (SAFE_GAP - gap);
  }

  leaveFootprint(x, z) {
    const side = Math.floor(this.guest.phase * 2) % 2 ? 0.09 : -0.09;
    this.tracks.stampPrint(x + Math.cos(this.heading) * side, z - Math.sin(this.heading) * side, this.heading, 0.24, 0.085);
  }

  steamOff(x, z) {
    for (let i = 0; i < 2; i++) {
      this.puffs.emit({ x: x + (Math.random() - 0.5) * 0.3, y: this.footY + 0.9 + Math.random() * 0.7, z: z + (Math.random() - 0.5) * 0.3 }, { x: (Math.random() - 0.5) * 0.3, y: 0.5, z: (Math.random() - 0.5) * 0.3 }, { size: 0.16, growth: 0.5, life: 1.3, alpha: 0.13, gravity: -0.3 });
    }
  }

  splash() {
    this.sound.plunge();
    stirWater(1.6);
    for (let i = 0; i < 80; i++) {
      const turn = Math.random() * Math.PI * 2;
      const out = 0.4 + Math.random() * 2.1;
      this.puffs.emit(
        { x: ICE_HOLE.x + Math.cos(turn) * 0.35, y: ICE_HOLE.water + 0.05, z: ICE_HOLE.z + Math.sin(turn) * 0.35 },
        { x: Math.cos(turn) * out, y: 2.2 + Math.random() * 3.6 * (1.2 - out / 2.6), z: Math.sin(turn) * out },
        { size: 0.05 + Math.random() * 0.11, growth: 0.22, life: 0.7 + Math.random() * 0.5, alpha: 0.55, gravity: 9 });
    }
  }

  drip(count) {
    const { x, y, z } = this.guest.root.position;
    for (let i = 0; i < count; i++) {
      this.puffs.emit({ x: x + (Math.random() - 0.5) * 0.35, y: Math.max(ICE_HOLE.water, y + 0.3) + Math.random() * 0.9, z: z + (Math.random() - 0.5) * 0.35 }, { x: 0, y: -0.4, z: 0 }, { size: 0.035, growth: 0.02, life: 0.45, alpha: 0.5, gravity: 7 });
    }
  }

  breatheMist(dt) {
    this.steamAt -= dt;
    if (this.steamAt > 0) return;
    this.steamAt = 0.55;
    const [x, z] = besideIceHole((Math.random() - 0.5) * ICE_HOLE.halfWidth * 1.6, (Math.random() - 0.5) * ICE_HOLE.halfLength * 1.6);
    this.puffs.emit({ x, y: ICE_HOLE.water + 0.05, z }, { x: 0.08, y: 0.10, z: 0.05 }, { size: 0.35, growth: 0.28, life: 2.6, alpha: 0.07, gravity: -0.03 });
    if (this.doorOpen < 0.3) return;
    const { x: doorX, y, z: doorZ } = sauna.doorway.middle;
    for (let i = 0; i < 3; i++) this.puffs.emit({ x: doorX, y: y + 1.2 + Math.random() * 0.6, z: doorZ }, { x: -sauna.right.x * 0.7, y: 0.5, z: -sauna.right.z * 0.7 }, { size: 0.3, growth: 0.7, life: 2, alpha: 0.12, gravity: -0.4 });
  }

  moveDoor(dt) {
    const peeking = this.clock > this.peekFrom && this.clock < this.peekUntil;
    if (peeking && !this.peeking) {
      this.sound.creak();
      this.surprises.letSteamOut(sauna);
    }
    this.peeking = peeking;
    const wish = this.stage || this.isHeldOpen ? 1 : peeking ? 0.32 : 0;
    const moved = damp(this.doorOpen, wish, this.stage ? 9 : 6, dt);
    if (Math.abs(moved - this.doorOpen) < 1e-5) return;
    this.doorOpen = moved < 0.004 && !wish ? 0 : moved;
    this.swingDoor();
  }

  swingDoor() {
    this.door.rotation.y = sauna.yaw - this.doorOpen * 1.85;
    shared.uGroupLevel.value[SAUNA_DOOR_GROUP] = Math.min(1, this.doorOpen * 1.6);
  }

  next(kind, lines) {
    return lines[this.turns[kind]++ % lines.length];
  }

  say(speaker, [estonian, english]) {
    this.game.say(speaker ? `${speaker}: „${estonian}“` : estonian, english, 4.5);
  }
}
