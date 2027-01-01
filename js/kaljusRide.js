import * as THREE from 'three';
import { distanceToObstacle } from './colliders.js';
import { HorseAndSleigh, APART, drawBehind } from './horseAndSleigh.js';
import { driveHeight, houses } from './layout.js';
import { ANSWERS_HORN, BUMPED, CHATS, FOR_KALJU, GOES_ON, HELLO, KALJU, NOTE, OF_THE_SHOE, REFUSES, SPIRIT_IS_BORED, STILL_REFUSES, TIPS_HAT, TOO_FAST, TREATS } from './kaljuWords.js';
import { closedRound } from './roadNet.js';
import { SlowTraveller } from './slowTraveller.js';
import { SnowDevil } from './snowDevil.js';
import { flickerOf } from './stormLantern.js';
import { recall, remember } from './storage.js';
import { Talk } from './talk.js';
import { clamp } from './util.js';

// Round the main road against the postman, so that the two meet and never catch up with each other.
const ROUND = closedRound(['oja', 'kuuse', 'lounatalu', 'metsa'], { main: 1.95, lane: 1.2 });
const HOME = 'nurme';
const TAKEN = { ...TREATS.loves, ...FOR_KALJU };
const MANNER = { waysRound: [0, -1.2, -2.2, -3.2, -4.0], sees: [-4, 15], needsRoom: 0.95, veers: 0.28, minds: 4, stopsBeyond: 0.9, sitsBehind: 2.9, stopsGently: 0.8, noticesWithin: 26, hearsHornWithin: 34 };
const [TROTS, WALKS, GAINS, BRAKES] = [3.4, 1.5, 0.8, 1.5];
const SETS_OFF_AHEAD = 22;
const NEWS_TOLD = 'news-of-the-shoe';
const THUDS = ['frontRight', 'hindLeft'];
const WALKS_UP = { from: 0.055, until: 0.040, ahead: 4 };

const DRAWN_WITHIN = 130;
const [SHINES_WITHIN, HEARD_WITHIN] = [70, 60];
const TALKS_WITHIN = 8.5;
const HEARD_FROM = { beside: 16, calling: 42, shouting: 90 };
const LEAVES_UNSEEN_BEYOND = 140;
const HAILED_FOR = 12;
const WAITS_WITH_YOU = 14;
const HAS_MORE_TO_SAY = 9;
const SAYS_AT_MOST = 2;
const TALKS_AGAIN_AFTER = 80;
const SWAPS_WITHIN = 4;

const TOUCHES_WITHIN = 2.4;
const PASSES = { within: 5.5, politely: 9.5, tooFast: 15, greetsFor: 2.6, again: 20 };
// As metres from the middle of the horse. Whoever stands there is only seen by the horse, and by the snow.
const SPIRIT = { ahead: 5.2, reminds: 17, isBoredAfter: 95, givesUpBeyond: 75, comesBack: 0.4, gathersFor: 2.5, goesFor: 3.8, goesOff: { aside: 11, along: 5, trails: 0.10 } };
const KICKS = { every: 0.07, size: 0.35, growth: 0.7, life: 1.5, alpha: 0.20 };
// Where a track across the road makes a cross with the ruts, and how steep it has to be.
const CROSS = { from: 1.9, to: 13, line: -1.25, steep: Math.sin(0.61) };

const LANTERN = { lightsRoad: 1.1, color: new THREE.Color(2.7, 1.85, 1.0), strength: 2.1, glow: 0.12, out: 0.55 };
const RUNNER_SLOTS = [10, 11];
const [NECK_TURNS, HORSE_LOOKS] = [1.2, 0.9];
const [FACE_FILLS, KEEPS_OFF_CAR] = [0.42, 0.45];
const CAR = { hx: 0.80, hz: 1.88 };
const SEEN_FROM = [[1.55, 1.62, 1.35], [0.95, 1.66, 1.75], [-1.55, 1.62, 1.35], [-1.9, 1.7, 0.4]].map((at) => new THREE.Vector3(...at));
const HAUNTED = { from: [[-2.9, 1.95, -1.5], [2.9, 1.95, -1.5], [-3.4, 2.1, 0.6], [3.4, 2.1, 0.6]].map((at) => new THREE.Vector3(...at)), to: new THREE.Vector3(0, 1.15, 3.2), size: 1.35 };
const [HORSE_BODY, SLEIGH_BODY] = [{ hx: 0.40, hz: 1.30 }, { hx: 0.56, hz: 1.15 }];

const home = houses.find(({ id }) => id === HOME);

// Kalju and his horse Raudi, once round the village and round again. Sometimes Raudi sees somebody on the road whom nobody else can see.
export class KaljusRide extends SlowTraveller {
  constructor(scene, village) {
    super(village, ROUND, MANNER);
    this.rig = new HorseAndSleigh();
    this.root = this.rig.root;
    this.talk = new Talk(village);
    this.voice = { ...KALJU, person: this.rig.driver };
    this.bodies.push(...[HORSE_BODY, SLEIGH_BODY].map((size) => ({ box: true, x: 0, z: 0, yaw: 0, ...size, kind: 'soft', pace: 0, isOvertaken: true })));
    this.glow = { position: new THREE.Vector3(0, -99, 0), color: new THREE.Color(0, 0, 0) };
    village.post.lamps.push(this.glow);
    village.surprises.notes.push((id) => (id === HOME && this.isOut && !this.isAwaitedAtHome ? [`Silt uksel: „${NOTE[0]}“`, `A note on the door: “${NOTE[1]}”`] : null));
    this.devil = new SnowDevil(scene);
    this.lamp = { position: this.glow.position, color: new THREE.Color(), distance: 0 };
    this.eye = new THREE.Vector3();
    this.between = new THREE.Vector3();
    this.foot = new THREE.Vector3();
    this.tail = new THREE.Vector3();
    this.kicksIn = 0;
    this.where = { horse: null, sleigh: null, speed: 0, rolled: 0 };
    scene.add(this.root);
    this.reset();
  }

  reset() {
    this.talk.stop();
    this.startAnywhere();
    this.told = { hello: 0, chats: 0, horns: 0, fast: 0, reminders: 0 };
    this.saidHere = this.greetsUntil = this.greetsAgainAt = this.startledUntil = this.nodsUntil = this.breaths = 0;
    this.forgetSpirit();
    this.hasMadeWay = false;
    this.side = 0;
    this.isWalking = false;
    this.isLent = false;
    this.isOut = !this.isAwaitedAtHome;
    this.place();
  }

  save() {
    const { metres, told, hasMadeWay, isOut } = this;
    return { metres, told, hasMadeWay, isOut };
  }

  restore({ metres, told, hasMadeWay, isOut }) {
    Object.assign(this, { metres, told, hasMadeWay, isOut });
    this.place();
  }

  // With somebody at his door, with a race on his road or with sausages in the pot, he puts the horse away.
  get isAwaitedAtHome() {
    const { traffic, races, sausages } = this.village.stories;
    return Boolean(races.race) || traffic.isNeededAt(HOME) || traffic.isVisited(HOME) || sausages.out.includes(HOME);
  }

  // Nobody would notice if he were somewhere else.
  get isUnseen() {
    return !this.isLent && (!this.isOut || this.distance > LEAVES_UNSEEN_BEYOND);
  }

  place() {
    this.spot = this.spotAt(this.metres, this.aside);
    this.behind = this.spotAt(this.metres - APART, this.aside);
    RUNNER_SLOTS.forEach((slot) => this.village.tracks.stampWheel(slot, this.behind.x, this.behind.z, 0, 0));
  }

  update(dt) {
    this.clock += dt;
    this.talk.update();
    if (this.isLent) return;
    this.bodies.forEach((body) => this.grid.remove(body));
    this.comeAndGo();
    if (!this.isOut) {
      this.hide();
      return;
    }
    this.watchCar(dt);
    const rolled = this.ride(dt);
    if (this.isTelling && this.distance > this.heardFrom) this.breakOff();
    this.root.visible = this.distance < DRAWN_WITHIN;
    if (!this.root.visible) {
      this.hide();
      return;
    }
    this.converse();
    this.greetPassing();
    this.haunt();
    this.show(dt, rolled);
    this.block();
  }

  hide() {
    this.root.visible = false;
    this.glow.color.setScalar(0);
    this.forgetSpirit();
    if (this.isTelling) this.breakOff();
  }

  comeAndGo() {
    const isWanted = !this.isAwaitedAtHome;
    if (isWanted === this.isOut) return;
    if (this.isOut) {
      if (this.isUnseen || this.game.state === 'title' || this.village.stories.races.race) this.isOut = false;
      return;
    }
    if (Math.hypot(this.player.x - home.yard.x, this.player.z - home.yard.z) < DRAWN_WITHIN / 2) return;
    this.rideOnUnseen();
    this.isOut = true;
  }

  // At a trot, uphill at a walk. The sleigh is drawn after the horse and cuts every corner a little.
  ride(dt) {
    const slope = this.slopeAhead;
    this.isWalking = slope > (this.isWalking ? WALKS_UP.until : WALKS_UP.from) || Math.abs(this.aside) > 0.4;
    const { way, isFree } = this.wayRound();
    const wanted = this.spirit || !isFree ? 0 : Math.min(this.isWalking ? WALKS : TROTS, this.fastestToCompany);
    this.speed = clamp(wanted, this.speed - BRAKES * dt, this.speed + GAINS * dt);
    const rolled = this.speed * dt;
    this.metres = (this.metres + rolled) % ROUND.length;
    const before = this.aside;
    this.veerTo(way, rolled);
    const at = this.spotAt(this.metres, this.aside);
    this.spot = { ...at, heading: at.heading - (rolled > 1e-4 ? Math.atan2(this.aside - before, rolled) : 0) };
    drawBehind(this.spot, this.behind);
    return rolled;
  }

  // Somebody else holds the reins from now on, and says where horse and sleigh are. Kalju himself is somewhere else.
  lend() {
    this.isLent = true;
    Object.assign(this.rig.horse.wanted, { turn: 0, drop: 0, alarm: 0 });
  }

  follow(dt, { horse, sleigh, speed, rolled }) {
    Object.assign(this.spot, horse);
    Object.assign(this.behind, sleigh);
    this.speed = speed;
    this.bodies.forEach((body) => this.grid.remove(body));
    this.draw(dt, rolled);
    this.block();
  }

  // And goes on with his round where he left it, or a little further on if somebody stands there by now.
  takeBack() {
    this.bodies.forEach((body) => this.grid.remove(body));
    Object.assign(this, { isLent: false, speed: 0 });
    Object.assign(this.rig.horse.wanted, { turn: 0, drop: 0 });
    for (let tried = 0; tried < ROUND.length && !this.isFreeAlong(this.aside); tried++) this.metres = (this.metres + 1) % ROUND.length;
    this.place();
    this.block();
  }

  waitForSwap() {
    this.leavesAt = this.talksAgainAt = this.clock + SWAPS_WITHIN;
  }

  // A word when they meet again beside the car.
  greetAgain(lines) {
    this.stoodFor = MANNER.stopsBeyond;
    this.leavesAt = this.clock + WAITS_WITH_YOU;
    this.talksAgainAt = this.clock + TALKS_AGAIN_AFTER;
    this.tell(lines);
  }

  get slopeAhead() {
    const [here, there] = [this.spotAt(this.metres - 1, 0), this.spotAt(this.metres + WALKS_UP.ahead, 0)];
    return (driveHeight(there.x, there.z) - driveHeight(here.x, here.z)) / (WALKS_UP.ahead + 1);
  }

  block() {
    [this.spot, this.behind].forEach(({ x, z, heading }, i) => Object.assign(this.bodies[i], { x, z, yaw: heading, pace: this.speed }));
    this.bodies.forEach((body) => this.grid.add(body));
  }

  get isBesideCar() {
    return this.isStopped && this.isCarWaiting && Math.hypot(this.player.x - this.behind.x, this.player.z - this.behind.z) < TALKS_WITHIN;
  }

  // Nobody is told to the end what they are too far away to hear.
  tell(lines, onEnd, heardFrom = HEARD_FROM.beside) {
    this.heardFrom = heardFrom;
    this.talk.tell(lines.map((says) => ({ by: this.voice, says })), onEnd);
  }

  // One of a few, a different one every time.
  another(lines, counter) {
    return lines[this.told[counter]++ % lines.length];
  }

  converse() {
    if (this.spirit || !this.isBesideCar || !this.maySpeak || this.clock < this.talksAgainAt) return;
    this.village.surprises.found.add('one horsepower');
    if (this.clock > this.leavesAt) this.saidHere = 0;
    this.saidHere++;
    const isFirst = !this.told.hello;
    if (isFirst) this.told.hello = 1;
    const offer = isFirst ? [] : this.village.stories.reins.nextOffer();
    const news = isFirst ? HELLO : [...this.ofTheShoe(), ...offer];
    this.tell(news.length ? news : [this.another(CHATS, 'chats')], () => {
      const isDone = this.saidHere >= SAYS_AT_MOST;
      this.leavesAt = this.clock + (isDone ? 1 : WAITS_WITH_YOU);
      this.talksAgainAt = this.clock + (isDone ? TALKS_AGAIN_AFTER : HAS_MORE_TO_SAY);
      if (isDone && !offer.length && this.mayRefuse) this.refuse();
    });
  }

  get shoe() {
    return this.village.stories.lostShoe.whereabouts;
  }

  // News first, and only once: tomorrow it is no news either.
  ofTheShoe() {
    const { shoe } = this;
    if (recall(NEWS_TOLD) === shoe) return [];
    remember(NEWS_TOLD, shoe);
    return OF_THE_SHOE[shoe] ? [OF_THE_SHOE[shoe]] : [];
  }

  // Until there has been a cross. In later evenings now and then.
  get mayRefuse() {
    return !this.hasMadeWay && (!this.village.surprises.found.has('cross on the road') || Math.random() < SPIRIT.comesBack);
  }

  refuse() {
    this.spirit = { since: this.clock, remindsAt: this.clock + SPIRIT.reminds, leavesAt: Infinity };
    this.sound.snort(1);
    this.tell(REFUSES, () => { if (this.spirit) this.spirit.remindsAt = this.clock + SPIRIT.reminds; });
  }

  forgetSpirit() {
    this.spirit = null;
    this.devil.vanish();
  }

  haunt() {
    const { spirit } = this;
    if (!spirit) return;
    if (this.clock > spirit.leavesAt) {
      spirit.afterwards();
      return;
    }
    if (spirit.leavesAt < Infinity) return;
    if (this.distance > SPIRIT.givesUpBeyond) {
      this.forgetSpirit();
      return;
    }
    if (this.isCrossed()) {
      this.sendSpiritOff(() => this.goOn());
      return;
    }
    if (this.clock - spirit.since > SPIRIT.isBoredAfter && !this.isTelling) {
      this.sendSpiritOff(() => this.goOnUncrossed());
      return;
    }
    if (this.clock < spirit.remindsAt || this.told.reminders >= STILL_REFUSES.length || this.distance > HEARD_FROM.calling || !this.maySpeak) return;
    this.tell([this.another(STILL_REFUSES, 'reminders')], undefined, HEARD_FROM.calling);
    spirit.remindsAt = this.clock + SPIRIT.reminds;
  }

  sendSpiritOff(afterwards) {
    Object.assign(this.spirit, { leavesAt: this.clock + SPIRIT.goesFor, afterwards });
    if (this.isTelling) this.breakOff();
    this.sound.whoosh();
    this.sound.whisper(0.15);
  }

  // Nobody may be held up for a whole evening, least of all the bus behind him.
  goOnUncrossed() {
    this.forgetSpirit();
    this.leavesAt = this.clock + 1;
    this.talksAgainAt = this.clock + TALKS_AGAIN_AFTER;
    if (this.distance < HEARD_FROM.calling && this.maySpeak) this.tell([SPIRIT_IS_BORED], undefined, HEARD_FROM.calling);
  }

  // The car as seen from the horse: how far ahead and how far to the right of it.
  get carFromHorse() {
    const { x, z, heading } = this.spot;
    const [dx, dz] = [this.player.x - x, this.player.z - z];
    return { ahead: dx * Math.sin(heading) + dz * Math.cos(heading), right: dz * Math.sin(heading) - dx * Math.cos(heading) };
  }

  // Whether the car has just come over the ruts in front of the horse, across the road rather than along it.
  isCrossed() {
    const { ahead, right } = this.carFromHorse;
    const { vx, vz } = this.player;
    const side = Math.sign(right - CROSS.line);
    const isOver = this.side && side !== this.side;
    this.side = side;
    if (!isOver || ahead < CROSS.from || ahead > CROSS.to) return false;
    const { heading } = this.spot;
    return Math.abs(vz * Math.sin(heading) - vx * Math.cos(heading)) > CROSS.steep * Math.hypot(vx, vz);
  }

  goOn() {
    this.forgetSpirit();
    this.hasMadeWay = true;
    this.village.surprises.found.add('cross on the road');
    this.sound.neigh(1);
    this.sound.sweetLands();
    this.village.passenger.perform('joy');
    this.leavesAt = this.clock + WAITS_WITH_YOU;
    this.tell(GOES_ON, () => { this.leavesAt = this.clock + 1; });
  }

  // Whoever goes past slowly gets a greeting, and whoever does not gets a word.
  greetPassing() {
    const { player } = this;
    const speed = Math.hypot(player.vx, player.vz);
    const { ahead, right } = this.carFromHorse;
    const isAlongside = Math.abs(ahead + APART) < 2 && Math.abs(right) < PASSES.within;
    if (!isAlongside || this.isStopped || this.clock < this.greetsAgainAt || !this.hasTime || speed < 1) return;
    this.greetsAgainAt = this.clock + PASSES.again;
    if (speed > PASSES.tooFast) {
      this.startledUntil = this.clock + 2.5;
      this.sound.snort(1);
      if (this.maySpeak && this.told.fast < TOO_FAST.length) this.tell([this.another(TOO_FAST, 'fast')], undefined, HEARD_FROM.shouting);
      return;
    }
    if (speed > PASSES.politely) return;
    this.greetsUntil = this.clock + PASSES.greetsFor;
    this.village.surprises.found.add('tipped hat');
    if (this.maySpeak) this.game.say(...TIPS_HAT, 3.2);
  }

  hit() {
    const { x, z } = this.player;
    if (this.isLent || !this.isOut || !this.root.visible || this.bodies.every((body) => distanceToObstacle(body, x, z) > TOUCHES_WITHIN)) return;
    this.startledUntil = this.clock + 3;
    this.sound.snort(1);
    if (this.maySpeak) this.tell([BUMPED], undefined, HEARD_FROM.calling);
  }

  hearHorn() {
    if (this.isLent || !this.isOut || !this.root.visible || this.distance > MANNER.hearsHornWithin) return false;
    this.sound.neigh(clamp(1.2 - this.distance / 45, 0.2, 1));
    if (this.spirit) return true;
    this.hailedUntil = this.clock + HAILED_FOR;
    this.leavesAt = 0;
    if (this.maySpeak) {
      this.talksAgainAt = Math.min(this.talksAgainAt, this.clock + 5);
      this.tell([this.another(ANSWERS_HORN, 'horns')], undefined, HEARD_FROM.calling);
    }
    return true;
  }

  // What Raudi would take out of the boot.
  get taker() {
    if (this.isLent || !this.isOut || !this.root.visible || !this.isStopped || this.distance > TALKS_WITHIN) return null;
    return { ...TREATS, id: 'raudi', pitch: KALJU.pitch, loves: TAKEN, takesOnly: Object.keys(TAKEN), voice: ([estonian, english]) => [`Kalju: „${estonian}“`, `“${english}”`], receives: (id) => this.receive(id) };
  }

  receive(id) {
    this.leavesAt = this.clock + WAITS_WITH_YOU;
    if (!TREATS.loves[id]) return;
    this.nodsUntil = this.clock + 2.5;
    this.sound.bite();
    this.village.surprises.found.add('treat for raudi');
  }

  show(dt, rolled) {
    const { rig, behind } = this;
    const isStartled = this.clock < this.startledUntil;
    const looksAtCar = this.isTelling || this.clock < this.greetsUntil || this.isBesideCar;
    rig.manner.greets = this.clock < this.greetsUntil ? 1 : 0;
    rig.manner.turn = looksAtCar ? this.bearingTo(this.isShown ? this.viewpoint : this.player, NECK_TURNS, behind) : 0;
    rig.manner.nod = looksAtCar ? 0.02 : 0.06;
    Object.assign(rig.horse.wanted, {
      turn: this.spirit || !looksAtCar ? 0 : this.bearingTo(this.player, HORSE_LOOKS) * 0.8,
      drop: this.clock < this.nodsUntil || this.clock < this.greetsUntil ? 0.35 : 0,
      alarm: this.spirit || isStartled ? 1 : 0,
    });
    this.draw(dt, rolled);
    this.whirl(dt);
  }

  draw(dt, rolled) {
    const { rig, spot, behind } = this;
    const landed = rig.update(dt, Object.assign(this.where, { horse: spot, sleigh: behind, speed: this.speed, rolled }));
    this.leaveTracks(landed);
    this.sing(landed);
    this.steam();
    this.shine();
  }

  leaveTracks(landed) {
    const { tracks } = this.village;
    const { x, z, heading } = this.behind;
    RUNNER_SLOTS.forEach((slot, i) => {
      const side = i ? -0.315 : 0.315;
      tracks.stampWheel(slot, x + Math.cos(heading) * side - Math.sin(heading) * 0.5, z - Math.sin(heading) * side - Math.cos(heading) * 0.5, 0.045, 0.6);
    });
    for (const { side, x: aside, z: along } of landed) {
      const { spot } = this;
      const [sin, cos] = [Math.sin(spot.heading), Math.cos(spot.heading)];
      tracks.stampPrint(spot.x + sin * (along + 0.4) + cos * side * aside, spot.z + cos * (along + 0.4) - sin * side * aside, spot.heading, 0.13, 0.12);
    }
  }

  // From the smithy he goes on with his round, a little ahead of whoever comes out after him.
  leaveFrom(gate) {
    if (!this.isOut) return;
    this.metres = (this.metresNearest(gate) + SETS_OFF_AHEAD) % ROUND.length;
    this.speed = WALKS;
    this.aside = 0;
    this.forgetSpirit();
    this.place();
  }

  metresNearest({ x, z }) {
    let nearest = { metres: 0, distance: Infinity };
    for (let metres = 0; metres < ROUND.length; metres += 1) {
      const at = this.spotAt(metres, 0);
      const distance = Math.hypot(at.x - x, at.z - z);
      if (distance < nearest.distance) nearest = { metres, distance };
    }
    return nearest.metres;
  }

  // The bell under the bow goes with every other hoof, and the hooves themselves are heard from near by. A hoof without its shoe has no ring to it, and drowns the one that lands with it.
  sing(landed) {
    const nearness = clamp(1 - this.distance / HEARD_WITHIN, 0, 1) ** 1.5;
    if (nearness < 0.01) return;
    for (const { name } of landed) {
      this.sound.hoofInSnow(nearness);
      if (this.shoe === 'shod' || !THUDS.includes(name)) this.sound.hoofRings(nearness);
      if (name.startsWith('hind')) this.sound.bowBell(nearness);
    }
  }

  steam() {
    const breath = Math.floor(this.clock / (this.speed > 2 ? 1.1 : 2.6));
    if (breath === this.breaths || this.distance > 40) return;
    this.breaths = breath;
    const nose = this.rig.nose;
    const { heading } = this.spot;
    for (let i = 0; i < 4; i++) this.village.puffs.emit({ x: nose.x, y: nose.y, z: nose.z }, { x: Math.sin(heading) * (this.speed + 0.7) + (Math.random() - 0.5) * 0.3, y: 0.05 + Math.random() * 0.2, z: Math.cos(heading) * (this.speed + 0.7) + (Math.random() - 0.5) * 0.3 }, { size: 0.10, growth: 0.5, life: 1.1, alpha: 0.13 });
  }

  // Once there is a cross in front of it, it goes off over the bank and the field, and the snow goes with it.
  whirl(dt) {
    const { spirit, clock } = this;
    if (!spirit) return;
    const gone = spirit.leavesAt < Infinity ? clamp(1 - (spirit.leavesAt - clock) / SPIRIT.goesFor, 0, 1) : 0;
    const { x, z, heading } = this.spotAt(this.metres + SPIRIT.ahead, this.aside);
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
    const { aside, along, trails } = SPIRIT.goesOff;
    const [dx, dz] = [sin * along - cos * aside, cos * along + sin * aside];
    const far = gone ** 1.5;
    const { foot, tail } = this;
    foot.set(x + dx * far, 0, z + dz * far);
    foot.y = driveHeight(foot.x, foot.z);
    tail.set(dx, 0, dz).multiplyScalar(trails * Math.min(1, gone * 3));
    this.devil.stand(foot, heading + Math.PI, clamp((clock - spirit.since) / SPIRIT.gathersFor, 0, 1), tail, gone);
    if (gone > 0 && gone < 0.8) this.kickUpSnow(dt);
  }

  kickUpSnow(dt) {
    this.kicksIn = this.kicksIn - dt;
    if (this.kicksIn > 0) return;
    this.kicksIn = KICKS.every;
    const { x, y, z } = this.foot;
    this.village.puffs.emit({ x: x + (Math.random() - 0.5) * 0.6, y: y + 0.12, z: z + (Math.random() - 0.5) * 0.6 }, { x: 0, y: 0.35, z: 0 }, KICKS);
  }

  shine() {
    const { glow, lamp, behind } = this;
    glow.position.copy(this.rig.sleigh.flameAt);
    const ahead = this.isLent ? LANTERN.lightsRoad : 0;
    glow.position.x += Math.cos(behind.heading) * LANTERN.out + Math.sin(behind.heading) * ahead;
    glow.position.z += Math.cos(behind.heading) * ahead - Math.sin(behind.heading) * LANTERN.out;
    lamp.color.copy(LANTERN.color).multiplyScalar(LANTERN.strength * flickerOf(this.clock));
    glow.color.copy(lamp.color).multiplyScalar(LANTERN.glow);
    lamp.distance = this.distance;
    if (lamp.distance < SHINES_WITHIN) this.village.limelight.askForLamp(this, lamp);
  }

  get isShown() {
    return this.isTelling && this.isStopped && this.isBesideCar;
  }

  // The first place with no car in front of it.
  clearPlace(places, root) {
    const { x, z, yaw } = this.player;
    const car = { box: true, x, z, yaw, ...CAR };
    const isClear = (at) => { root.localToWorld(this.eye.copy(at)); return distanceToObstacle(car, this.eye.x, this.eye.z) > KEEPS_OFF_CAR; };
    places.some(isClear);
    return this.eye;
  }

  get viewpoint() {
    return this.spirit ? this.clearPlace(HAUNTED.from, this.rig.horse.root) : this.clearPlace(SEEN_FROM, this.rig.sleigh.root);
  }

  // His face, or past the horse at what it sees.
  get attraction() {
    if (this.isLent || !this.isShown) return null;
    const { rig, spirit, viewpoint } = this;
    if (spirit) return Object.assign(rig.horse.root.localToWorld(this.between.copy(HAUNTED.to)), { size: HAUNTED.size, viewpoint });
    return Object.assign(rig.face, { size: FACE_FILLS, viewpoint });
  }

  get spectacle() {
    if (this.isLent || !this.isOut || !this.root.visible) return [];
    const { x, z } = this.behind;
    return [{ x, z, distance: this.distance, seen: this.distance < 40, isHushed: this.talk.isGoing, letsPass: true, heading: this.spot.heading }];
  }
}
