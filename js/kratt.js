import * as THREE from 'three';
import { roads, houses, obstacles, nearestRoad, groundHeight, driveHeight } from './layout.js';
import { KrattModel, LostTool } from './krattModel.js';
import { distanceToObstacle } from './colliders.js';
import { clamp, damp, smoothstep, wrapAngle } from './util.js';

const HIDING_PLACES = { rake: 128, bucket: 386, whisk: 762 };
const TOOL_CLEARANCE = 1.8;
const NOTICED_WITHIN = 26;
const MURI_POINTS_FOR = 3.5;
const FETCHED_WITHIN = 7.5;
const FETCH_SECONDS = 0.9;
const STANDING_STILL = 0.8;
const CROSSROADS_REACH = 10;
const LEFT_CROSSROADS = 40;
const FOUND = {
  rake: ['Reha! Muri arvas, et see on pulk.', 'A rake! Muri thought it was a stick.'],
  bucket: ['Ämber! Peaaegu ilma auguta.', 'A bucket! Hardly any holes in it.'],
  whisk: ['Saunaviht! Lõhnab nagu laupäev.', 'A sauna whisk! It smells of Saturday.'],
};
const GLINT = ['Hanges midagi helgib.', 'Something glints in the snowbank.'];
const COLLECTED = [
  null,
  ['Vanaema teadis: rehast, ämbrist ja vihast saab krati.', 'Grandma always said: a rake, a bucket and a whisk make a kratt.'],
  ['Veel üks asi, ja kratt oleks koos …', 'One more thing, and there would be a kratt …'],
  ['Nüüd on vaja veel ristteed. Peatu seal.', 'Now all you need is a crossroads. Stop at one.'],
];
const BLOOD = ['Kolm tilka verd … vaarikamoos käib ka.', 'Three drops of blood … raspberry jam will do.'];
const WORK = [
  ['Tööd! Anna tööd!', 'Work! Give me work!'],
  ['Mis nüüd? Mis nüüd? MIS NÜÜD?', 'What now? What now? WHAT NOW?'],
  ['Ma lugesin su naastud üle. Üks on puudu.', 'I have counted the studs in your tyres. One is missing.'],
  ['Kas ma võin midagi varastada? Midagi väikest?', 'May I steal something? Something small?'],
];
const ADVICE = ['Vanaema nipp: anna kratile ristteel võimatu töö.', "Grandma's trick: at a crossroads, give a kratt an impossible job."];
const IMPOSSIBLE = ['Sina: „Loe lumehelbed kokku!“', 'You: “Count the snowflakes!”'];
const ACCEPTS = ['Lihtne! Üks … kaks … ära liigu … kolm …', 'Easy! One … two … hold still … three …'];
const COUNTING = [
  ['Kolmsada neli … kolmsada viis …', 'Three hundred and four … three hundred and five …'],
  ['Kaheksasada … see oli juba. Kaheksasada …', 'Eight hundred … had that one. Eight hundred …'],
  ['Tuhat üks. Aitäh, et küsisid.', 'One thousand and one. Thank you for asking.'],
];
const LOST_COUNT = [
  ['Üheksakümmend ühek… OI. Üks … kaks …', 'Ninety-ni… OH. One … two …'],
  ['Sa tegid seda meelega! Üks …', 'You did that on purpose! One …'],
];
const PRANKS = {
  steal: ['Kratt tõi kingituse! Need on … sinu enda piparkoogid.', 'The kratt brings you a present! It is … your own gingerbread.'],
  snowman: ['Kratt tõstis lumememme ümber. Lumememm ei olnud nõus.', 'The kratt has moved the snowman. The snowman did not agree to this.'],
  lights: ['Kratt proovis küla kõik lülitid järele.', 'The kratt has tried every light switch in the village.'],
};
const PRANK_ORDER = Object.keys(PRANKS);
const PRANK_AFTER = 6;
const PRANK_SECONDS = { steal: 5, snowman: 5.5, lights: 4 };
const NAGS_EVERY = 38;
const LOOKS_BACK_EVERY = 7;
const LOOKS_BACK_FOR = 2.4;
const COUNTS_EVERY = 10;
const HEARD_WITHIN = 30;

const ASSEMBLY = { rake: [0, 1.0], arms: [1.0, 1.9], bucket: [1.9, 2.8], drops: [3.6, 4.5, 5.4], dropSeconds: 0.55, wakes: 6.2, speaks: 6.9, done: 9 };
const BESIDE_CAR = { aside: 2.7, up: 1.5, ahead: 1.6 };
const FIRE = { colour: [9, 2.6, 0.5], reach: 0.5 };

export const KRATT_SURPRISES = ['kratt', 'counting', 'lost count'].length;

const [mainRoad] = roads;
const crossroads = roads.filter(({ kind }) => kind === 'lane').flatMap(({ samples }) => [samples[0], samples.at(-1)]).filter(({ x, z }) => nearestRoad(x, z, ['main']).distance < 3);
const progress = ([from, to], clock) => clamp((clock - from) / (to - from), 0, 1);

function snowbankAt(index) {
  for (let i = index; ; i += 2) {
    const { x, z, tx, tz } = nearestRoad(mainRoad.samples[i].x, mainRoad.samples[i].z, ['main']);
    const out = mainRoad.halfWidth + 1.5;
    const spot = { x: x - tz * out, z: z + tx * out, yaw: Math.atan2(-tx, -tz) };
    if (obstacles.every((obstacle) => distanceToObstacle(obstacle, spot.x, spot.z) > TOOL_CLEARANCE)) return spot;
  }
}

export class Kratt {
  constructor(scene, { physics, game, sound, surprises, passenger, sparks, snowman, post }) {
    Object.assign(this, { car: physics, game, sound, surprises, passenger, sparks, snowman });
    this.model = new KrattModel(scene);
    this.tools = Object.entries(HIDING_PLACES).map(([name, index]) => ({ name, spot: snowbankAt(index), lost: new LostTool(scene, name) }));
    this.position = new THREE.Vector3();
    this.fire = { position: this.position.clone(), color: new THREE.Color(0, 0, 0) };
    post.lamps.push(this.fire);
    this.clock = 0;
    this.reset();
  }

  reset() {
    this.state = 'lost';
    this.fetched = [];
    this.pranks = 0;
    this.prank = null;
    this.nextPrankAt = Infinity;
    this.advises = false;
    this.noticed = false;
    this.pointedAt = {};
    this.next = null;
    this.lines = {};
    this.model.root.visible = false;
    this.snowman.goHome(this.car.grid);
    this.layOutTools();
  }

  layOutTools() {
    for (const { name, spot, lost } of this.tools) {
      lost.root.visible = !this.fetched.includes(name);
      lost.root.position.set(spot.x, groundHeight(spot.x, spot.z) - 0.05, spot.z);
      lost.root.rotation.y = spot.yaw;
    }
  }

  save() {
    const { fetched, pranks, state } = this;
    return { fetched, pranks, state: state === 'assembling' ? 'lost' : state, x: this.position.x, z: this.position.z, snowman: this.snowman.save() };
  }

  restore({ fetched, pranks, state, x, z, snowman }) {
    Object.assign(this, { fetched, pranks, state });
    this.layOutTools();
    this.snowman.moveTo(this.car.grid, snowman);
    if (state === 'lost') return;
    this.model.root.visible = true;
    this.nagAt = this.clock + NAGS_EVERY;
    this.bornAt = this.car;
    if (state === 'counting') this.sitDown({ x, z });
    else this.flyTo(this.besideCar(), 1);
  }

  get attraction() {
    if (this.state === 'assembling' || this.state === 'counting' || this.prank?.name === 'steal') {
      return Math.hypot(this.position.x - this.car.x, this.position.z - this.car.z) < HEARD_WITHIN ? this.position.clone().setY(this.position.y + 1.75) : null;
    }
    if (this.prank?.name !== 'snowman') return null;
    const { x, z } = this.prank.place;
    return new THREE.Vector3(x, groundHeight(x, z) + 1.2, z);
  }

  get spectacle() {
    if (this.state !== 'lost') return [];
    return this.tools
      .filter(({ name, lost }) => !this.fetched.includes(name) && !lost.flight && !(this.pointedAt[name] > MURI_POINTS_FOR))
      .map(({ spot }) => ({ x: spot.x, z: spot.z, distance: Math.hypot(spot.x - this.car.x, spot.z - this.car.z), seen: true }))
      .filter(({ distance }) => distance < NOTICED_WITHIN);
  }

  update(dt, headlights) {
    this.clock += dt;
    this.fire.color.setRGB(0, 0, 0);
    this.speed = Math.hypot(this.car.vx, this.car.vz);
    this[{ lost: 'lookForTools', assembling: 'assemble', serving: 'serve', counting: 'count' }[this.state]](dt, headlights);
  }

  delivered() {
    if (this.state === 'serving') this.nextPrankAt = this.clock + PRANK_AFTER;
  }

  hearHorn() {
    const isNear = this.state === 'counting' && Math.hypot(this.position.x - this.car.x, this.position.z - this.car.z) < HEARD_WITHIN;
    if (!isNear) return false;
    this.surprises.found.add('lost count');
    this.startledUntil = this.clock + 1.2;
    this.countAt = this.clock + COUNTS_EVERY;
    this.speak(this.nextLine('lost', LOST_COUNT));
    return true;
  }

  lookForTools(dt, headlights) {
    for (const tool of this.tools) {
      if (this.fetched.includes(tool.name) && !tool.lost.flight) continue;
      this.watchTool(dt, tool, headlights);
    }
    if (this.next && this.clock > this.next.at && !this.game.isTalking) {
      this.game.say(...this.next.line, 5);
      this.next = null;
    }
    const isReady = !this.next && this.fetched.length === this.tools.length && !this.game.isTalking && this.speed < STANDING_STILL;
    if (isReady && this.nearestCrossroads().distance < CROSSROADS_REACH) this.beginAssembly();
  }

  watchTool(dt, { name, spot, lost }, headlights) {
    if (lost.flight) {
      this.flyIntoCar(dt, lost);
      return;
    }
    const dx = spot.x - this.car.x;
    const dz = spot.z - this.car.z;
    const distance = Math.hypot(dx, dz);
    if (distance > 120) return;
    const inBeam = (dx * Math.sin(this.car.yaw) + dz * Math.cos(this.car.yaw)) / Math.max(distance, 0.1);
    lost.glint(headlights ? smoothstep(0.80, 0.97, inBeam) * (1 - smoothstep(45, 100, distance)) : 0, distance, this.clock);
    if (distance < NOTICED_WITHIN) this.pointedAt[name] = (this.pointedAt[name] ?? 0) + dt;
    if (distance < NOTICED_WITHIN && !this.noticed && !this.fetched.length && !this.game.isTalking) {
      this.noticed = true;
      this.game.say(...GLINT, 3.5);
    }
    if (distance > FETCHED_WITHIN || this.speed > STANDING_STILL || this.game.isTalking) return;
    lost.flight = { clock: 0, from: lost.root.position.clone() };
    this.fetched.push(name);
    this.passenger.perform('joy');
    this.game.say(...FOUND[name], 4);
    this.next = { at: this.clock + 4.3, line: COLLECTED[this.fetched.length] };
  }

  flyIntoCar(dt, lost) {
    const { flight, root } = lost;
    flight.clock += dt;
    const t = Math.min(1, flight.clock / FETCH_SECONDS);
    const { x, y, z, yaw } = this.car;
    root.position.lerpVectors(flight.from, new THREE.Vector3(x - Math.cos(yaw) * 0.8, y + 0.6, z + Math.sin(yaw) * 0.8), t);
    root.position.y += Math.sin(t * Math.PI) * 1.6;
    root.rotation.set(t * 5, root.rotation.y, t * 3);
    if (t < 1) return;
    lost.flight = null;
    root.visible = false;
    root.rotation.set(0, root.rotation.y, 0);
    this.sound.clank();
  }

  nearestCrossroads() {
    return crossroads.map(({ x, z }) => ({ x, z, distance: Math.hypot(x - this.car.x, z - this.car.z) })).reduce((a, b) => (b.distance < a.distance ? b : a));
  }

  beginAssembly() {
    const { x, z, yaw } = this.car;
    this.state = 'assembling';
    this.stage = 0;
    this.assembly = 0;
    const spot = { x: x + Math.sin(yaw) * 6.6 + Math.cos(yaw) * 1.5, z: z + Math.cos(yaw) * 6.6 - Math.sin(yaw) * 1.5 };
    this.position.set(spot.x, driveHeight(spot.x, spot.z), spot.z);
    this.heading = Math.atan2(x - spot.x, z - spot.z);
    this.model.root.visible = true;
    this.game.say(...BLOOD, 5.4);
  }

  assemble(dt) {
    const before = this.assembly;
    this.assembly += dt;
    const now = this.assembly;
    const reaches = (moment) => before < moment && now >= moment;
    for (const [, landed] of [ASSEMBLY.rake, ASSEMBLY.arms, ASSEMBLY.bucket]) if (reaches(landed)) this.sound.clank();
    for (const at of ASSEMBLY.drops) if (reaches(at + ASSEMBLY.dropSeconds)) this.sound.drip();
    const drop = ASSEMBLY.drops.find((at) => now >= at && now < at + ASSEMBLY.dropSeconds);
    const awake = smoothstep(ASSEMBLY.wakes, ASSEMBLY.wakes + 0.4, now);
    this.model.pose({ rake: progress(ASSEMBLY.rake, now), arms: progress(ASSEMBLY.arms, now), bucket: progress(ASSEMBLY.bucket, now), dripping: drop === undefined ? null : (now - drop) / ASSEMBLY.dropSeconds, glow: awake, clock: this.clock, excited: awake });
    this.standAt(this.position, this.heading, 0);
    if (reaches(ASSEMBLY.wakes)) this.burstIntoSparks(34);
    if (reaches(ASSEMBLY.speaks)) {
      this.surprises.found.add('kratt');
      this.speak(this.nextLine('work', WORK));
      this.passenger.perform('startle');
    }
    if (now < ASSEMBLY.done) return;
    this.state = 'serving';
    this.nagAt = this.clock + NAGS_EVERY;
    this.bornAt = { x: this.car.x, z: this.car.z };
    this.nextPrankAt = this.clock + PRANK_AFTER * 2;
  }

  serve(dt) {
    if (this.prank) this.playPrank(dt);
    else {
      this.flyTo(this.besideCar(), dt);
      if (this.clock > this.nextPrankAt && !this.game.isTalking && this.pranks < PRANK_ORDER.length) this.beginPrank();
    }
    const isSpeaking = this.clock < (this.speakingUntil ?? 0);
    const glancesBack = isSpeaking || this.clock % LOOKS_BACK_EVERY < LOOKS_BACK_FOR;
    this.lookingBack = damp(this.lookingBack ?? 0, this.speed > 2 && glancesBack ? 1 : 0, 9, dt);
    this.model.pose({ clock: this.clock, lookingBack: this.lookingBack, excited: isSpeaking ? 1 : 0.15, carrying: this.prank?.name === 'steal' && this.prank.clock > 1.3 && this.prank.clock < 4.2 });
    if (this.game.isTalking) return;

    const place = this.nearestCrossroads();
    if (this.bornAt && Math.hypot(place.x - this.bornAt.x, place.z - this.bornAt.z) + place.distance > LEFT_CROSSROADS) this.bornAt = null;
    if (!this.bornAt && !this.prank && this.pranks && this.speed < STANDING_STILL && place.distance < CROSSROADS_REACH) {
      this.giveImpossibleJob();
      return;
    }
    if (this.advises) {
      this.advises = false;
      this.game.say(...ADVICE, 5);
    } else if (this.clock > this.nagAt) {
      this.nagAt = this.clock + NAGS_EVERY;
      this.speak(this.nextLine('work', WORK));
    }
  }

  besideCar() {
    const { x, y, z, yaw } = this.car;
    const { aside, up, ahead } = BESIDE_CAR;
    const wander = Math.sin(this.clock * 0.7) * 0.5;
    return new THREE.Vector3(
      x + Math.cos(yaw) * (aside + wander) + Math.sin(yaw) * ahead,
      y + up + 0.22 * Math.sin(this.clock * 2.3),
      z - Math.sin(yaw) * (aside + wander) + Math.cos(yaw) * ahead);
  }

  flyTo(goal, dt) {
    if (dt >= 1) this.position.copy(goal);
    this.position.x += this.car.vx * dt * 0.92;
    this.position.z += this.car.vz * dt * 0.92;
    this.position.lerp(goal, 1 - Math.exp(-3.4 * dt));
    this.position.y = Math.max(this.position.y, groundHeight(this.position.x, this.position.z) + 0.2);
    const facing = this.speed > 2 ? this.car.yaw : this.car.yaw - Math.PI * 0.86;
    this.heading += clamp(wrapAngle(facing - this.heading), -4 * dt, 4 * dt);
    this.standAt(this.position, this.heading, clamp(this.speed / 16, 0, 0.75));
    this.trailFire(dt);
  }

  standAt({ x, y, z }, heading, lean) {
    this.model.root.position.set(x, y, z);
    this.model.root.rotation.set(lean, heading, 0, 'YXZ');
  }

  trailFire(dt) {
    const { x, y, z } = this.position;
    this.fire.position.set(x, y + FIRE.reach, z);
    const flicker = 0.75 + 0.25 * Math.sin(this.clock * 23) * Math.sin(this.clock * 7.1);
    this.fire.color.setRGB(...FIRE.colour.map((c) => c * flicker));
    this.sparksDue = (this.sparksDue ?? 0) + dt * (38 + this.speed * 5);
    while (this.sparksDue > 1) {
      this.sparksDue--;
      const spread = () => (Math.random() - 0.5) * 0.5;
      this.sparks.emit({ x: x + spread() * 0.6, y: y + 0.15 + Math.random() * 0.25, z: z + spread() * 0.6 }, { x: this.car.vx * 0.35 + spread(), y: -0.5 + spread(), z: this.car.vz * 0.35 + spread() }, { size: 0.05 + Math.random() * 0.09, life: 0.35 + Math.random() * 0.5 });
    }
  }

  burstIntoSparks(count) {
    const { x, y, z } = this.position;
    for (let i = 0; i < count; i++) {
      const turn = i * 2.4;
      const rise = 0.5 + Math.random() * 2.6;
      this.sparks.emit({ x, y: y + 1.1, z }, { x: Math.cos(turn) * 2.2 * Math.random(), y: rise, z: Math.sin(turn) * 2.2 * Math.random() }, { size: 0.06 + Math.random() * 0.1, life: 0.5 + Math.random() * 0.8 });
    }
    this.sound.whoosh();
  }

  beginPrank() {
    const name = PRANK_ORDER[this.pranks];
    this.nextPrankAt = Infinity;
    this.prank = { name, clock: 0 };
    if (name === 'snowman') this.prank.place = this.placeAhead(20);
    if (name === 'lights') this.tryEverySwitch();
    this.pranks++;
    this.nagAt = this.clock + NAGS_EVERY;
    this.game.say(...PRANKS[name], PRANK_SECONDS[name] + 0.5);
  }

  tryEverySwitch() {
    for (const house of houses) this.surprises.blinkPorch(house);
    for (const delay of [0, 0.24, 0.48, 0.72, 0.96, 1.2]) this.sound.relay(delay);
  }

  placeAhead(distance) {
    const { x, z, yaw } = this.car;
    const { x: rx, z: rz, tx, tz, road } = nearestRoad(x + Math.sin(yaw) * distance, z + Math.cos(yaw) * distance);
    const along = Math.sign(tx * Math.sin(yaw) + tz * Math.cos(yaw)) || 1;
    const out = (road.halfWidth - 0.2) * along;
    const place = { x: rx + tz * out, z: rz - tx * out };
    return { ...place, yaw: Math.atan2(x - place.x, z - place.z) };
  }

  playPrank(dt) {
    const { prank } = this;
    prank.clock += dt;
    if (prank.name === 'steal') this.stealGingerbread(dt, prank);
    else if (prank.name === 'snowman') this.moveSnowman(dt, prank);
    else this.flyTo(this.besideCar(), dt);
    if (prank.clock < PRANK_SECONDS[prank.name]) return;
    this.prank = null;
    this.advises = this.pranks !== 2;
  }

  stealGingerbread(dt, { clock }) {
    const { x, y, z, yaw } = this.car;
    const goal = clock < 1.6 ? new THREE.Vector3(x, y + 1.7, z) : clock < 3 ? this.besideCar() : new THREE.Vector3(x + Math.cos(yaw) * 1.5 + Math.sin(yaw) * 0.6, y + 0.5, z - Math.sin(yaw) * 1.5 + Math.cos(yaw) * 0.6);
    this.flyTo(goal, dt);
  }

  moveSnowman(dt, prank) {
    const { place, clock } = prank;
    const landing = 2.6;
    if (clock < landing) {
      const height = 7 * (1 - (clock / landing) ** 2);
      this.snowman.stand(place, height);
      this.flyTo(new THREE.Vector3(place.x, groundHeight(place.x, place.z) + height + 1.9, place.z), dt * 1.6);
      return;
    }
    if (!prank.landed) {
      prank.landed = true;
      this.snowman.moveTo(this.car.grid, place);
      this.sound.thump(2);
    }
    this.flyTo(this.besideCar(), dt);
  }

  giveImpossibleJob() {
    const { x, z, yaw } = this.car;
    this.state = 'counting';
    this.surprises.found.add('counting');
    this.game.say(...IMPOSSIBLE, 2.8);
    this.replyAt = this.clock + 3;
    this.countAt = this.clock + COUNTS_EVERY + 4;
    const { x: rx, z: rz, tx, tz, road } = nearestRoad(x + Math.sin(yaw) * 6, z + Math.cos(yaw) * 6);
    const side = Math.sign((this.position.x - rx) * tz - (this.position.z - rz) * tx) || 1;
    this.sitDown({ x: rx + tz * side * (road.halfWidth + 0.7), z: rz - tx * side * (road.halfWidth + 0.7) });
  }

  sitDown(seat) {
    this.seat = seat;
    this.countAt ??= this.clock + COUNTS_EVERY;
    if (this.position.lengthSq() < 1) this.position.set(seat.x, groundHeight(seat.x, seat.z), seat.z);
  }

  count(dt) {
    const { x, z } = this.seat;
    const y = groundHeight(x, z) - 0.03;
    this.position.set(damp(this.position.x, x, 2.5, dt), damp(this.position.y, y, 2.5, dt), damp(this.position.z, z, 2.5, dt));
    const distance = Math.hypot(this.car.x - x, this.car.z - z);
    const landed = Math.abs(this.position.y - y) < 0.1;
    if (!landed) this.trailFire(dt);
    this.heading = Math.atan2(this.car.x - x, this.car.z - z);
    this.standAt(this.position, this.heading, 0);
    this.model.pose({ clock: this.clock * (landed ? 1.6 : 1), sitting: 1, excited: this.clock < (this.startledUntil ?? 0) ? 1 : 0.1 });
    if (this.replyAt && this.clock > this.replyAt) {
      this.replyAt = null;
      this.speak(ACCEPTS);
    }
    if (this.clock < this.countAt || distance > HEARD_WITHIN || this.game.isTalking) return;
    this.countAt = this.clock + COUNTS_EVERY;
    this.speak(this.nextLine('counting', COUNTING));
  }

  nextLine(key, lines) {
    this.lines[key] = (this.lines[key] ?? -1) + 1;
    return lines[this.lines[key] % lines.length];
  }

  speak([estonian, english]) {
    this.speakingUntil = this.clock + 2.2;
    this.sound.rattle();
    this.game.say(`Kratt: „${estonian}“`, english, 4.5);
  }
}
