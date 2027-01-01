import * as THREE from 'three';
import { SITS, sitAtWheel, sitInBasket } from './atWheel.js';
import { DRIVER } from './driverFigure.js';
import { APART } from './horseAndSleigh.js';
import { HorseDriving } from './horseDriving.js';
import { driveHeight, houses } from './layout.js';
import { MuriAlongside } from './muriAlongside.js';
import { ADVICE, AFTER_PUB, AT_PUB, BY_HORSE, FROM_POSTMAN, GIVES_CAR_BACK, HAND_BACK, HELD_UP, IS_CAUGHT, MISTAKEN, NEIGHS, OFFER, PARCELS_ABOARD, SAW_IT_FIRST, SLACK, SWAPS, SWAPS_BACK, TAKE } from './reinsWords.js';
import { Figure, v3 } from './sculpt.js';
import { SEAT } from './sleigh.js';
import { clamp, damp, wrapAngle } from './util.js';
import { Villager } from './villager.js';

// For the camera: the view over Raudi's ears, the one from the seat of the sleigh, and how much more room the two take than a car.
const SEATED = { shape: { eyes: { x: 0, height: 2.02, front: 1.45, rear: -1.35 } }, dynamics: { clearance: 0 }, room: { back: -0.9, up: 0.05, ahead: 1.6, roof: 0 }, seats: { driver: SEAT.x, dog: SEAT.x, lift: 0.30, ahead: SEAT.z + 0.24 } };
const PUB = houses.find(({ id }) => id === 'korts').gate;
const STOPS_AT_PUB = { within: 5, brakes: 1.9, seconds: 6.5 };
const PUB_FILLS = 2.6;
// On a horse's neck, in radians.
const LOOKS = { withRein: 0.38, atMost: 1.1 };
// Now and then he snorts and shakes his head, and standing about he sniffs at the snow.
const HIS_OWN = { snorts: [26, 48], nods: 1.3, drops: 0.30, sniffsAfter: 7, sniffs: 0.85 };
const SHOWS_KALJU_FOR = 4.2;
const SEES_KALJU = { from: v3(-0.9, 1.55, 3.0), at: v3(0, 1.12, 0.1), size: 0.75 };
const MAY_HAND_BACK = { near: 14, after: 3 };
const REMARKS = { postman: 11, behind: 15, oncoming: 11 };
const HANDS = { follow: 7, flick: 5 };
const KNOWS_THE_WAY_AFTER = 120;
const [TROUBLED_AFTER, SPEAKS_FOR] = [1.4, 5.5];
const HEARS_KALJU_WITHIN = 24;
const LOOKS_INTO_BEND = 0.5;
const KALJU_SEEN_WITHIN = 45;
const CABIN_LAMP = 0.8;
const AT_WHEEL_LOOKS = { every: 5.5, turns: [0, 0.5, -0.35, 0.1, -0.6], down: 0.20 };
const PARCELS = [
  { size: [0.20, 0.15, 0.17], at: [0.10, 0.625, 0.47], turn: 0.25, paper: [0.42, 0.27, 0.13], ribbon: [0.42, 0.045, 0.035] },
  { size: [0.17, 0.12, 0.15], at: [-0.11, 0.610, 0.45], turn: -0.35, paper: [0.50, 0.46, 0.37], ribbon: [0.035, 0.085, 0.060] },
  { size: [0.15, 0.11, 0.13], at: [0.02, 0.745, 0.47], turn: 0.55, paper: [0.36, 0.22, 0.11], ribbon: [0.55, 0.36, 0.075] },
];

function parcels() {
  const figure = new Figure();
  for (const { size: [width, height, depth], at, turn, paper, ribbon } of PARCELS) {
    const box = (w, h, d, color) => figure.add(new THREE.BoxGeometry(w, h, d).rotateY(turn).translate(...at), color);
    box(width, height, depth, paper);
    box(width + 0.006, height + 0.006, 0.022, ribbon);
    box(0.022, height + 0.006, depth + 0.006, ribbon);
  }
  return figure;
}

// The player drives the horse for once, and Kalju minds the car. Where the player is, is where the sleigh is: the physics of the car rests and is only told the place.
export class AtTheReins {
  constructor(village) {
    const { physics, game, sound, surprises, stories } = village;
    Object.assign(this, { village, physics, game, sound, surprises, ride: stories.kaljusRide });
    const { wool, sleigh } = this.ride.rig;
    this.rider = new Villager(wool, { ...DRIVER, isSeated: true });
    this.parcels = parcels().build(wool);
    this.parcels.visible = false;
    sleigh.root.add(this.parcels);
    this.driving = new HorseDriving(physics.grid);
    this.seen = Object.assign(new THREE.Vector3(), { size: 1, viewpoint: null });
    this.viewpoint = new THREE.Vector3();
    this.carBody = { box: true, kind: 'house', pace: 0 };
    this.controls = { steer: 0, throttle: 0, brake: 0 };
    this.atWheel = { ...SITS, arms: [] };
    this.parked = null;
    this.reset();
  }

  reset() {
    this.comeBack();
    this.told = new Set();
    this.givenBack = this.broughtByHorse = 0;
    this.clock = this.loose = this.troubledFor = this.stoodFor = this.nodsUntil = 0;
    this.snortsAt = HIS_OWN.snorts[0];
    this.hasStoppedAtPub = false;
  }

  save() {
    return { told: [...this.told], hasStoppedAtPub: this.hasStoppedAtPub };
  }

  restore({ told, hasStoppedAtPub }) {
    Object.assign(this, { told: new Set(told), hasStoppedAtPub });
  }

  get isHeld() {
    return this.parked !== null;
  }

  // Raudi is shod, Kalju has stopped beside the car, and nobody else wants anything of the driver or of the road.
  get couldTake() {
    const { ride, game, village: { stories, trailer } } = this;
    return !this.isHeld && ride.isBesideCar && !ride.spirit && stories.lostShoe.whereabouts === 'shod' && this.village.isAtTheWheel && !this.village.isCarFull
      && !game.isRoadTaken && !game.isWrappingUp && !trailer.isHitched && !stories.errands.isBusy && !stories.tractor.isOut && !stories.borrowedBus.isOut
      && !stories.calendar.festivities.some(({ isBusy }) => isBusy) && !stories.moose.isHere && !stories.shopVan.isHere && !stories.quietStops.isResting && !stories.sparkler.isInHand;
  }

  get mayTake() {
    return this.couldTake && !this.village.indoors.isMoving;
  }

  get hasParcels() {
    return this.game.delivers && this.game.remaining > 0;
  }

  // What Kalju says about it, once, while he stands beside the car.
  nextOffer() {
    if (!this.mayTake || this.told.has('offer')) return [];
    this.told.add('offer');
    return OFFER;
  }

  get deed() {
    if (this.isHeld) return this.mayHandBack ? { says: HAND_BACK, does: () => this.handBack() } : null;
    return this.mayTake && this.told.has('offer') ? { says: TAKE, does: () => this.swap() } : null;
  }

  // Beside the car at once. Elsewhere only for whoever goes on standing there.
  get mayHandBack() {
    const { driving } = this;
    if (!driving.isStanding || driving.isRefusing || this.village.indoors.isMoving) return false;
    return this.stoodFor > MAY_HAND_BACK.after || (this.awayFromCar < MAY_HAND_BACK.near && this.clock > SHOWS_KALJU_FOR);
  }

  get awayFromCar() {
    const { physics, parked } = this;
    return Math.hypot(physics.x - parked.x, physics.z - parked.z);
  }

  swap() {
    this.ride.waitForSwap();
    this.village.indoors.behindCurtain(SWAPS, () => this.take());
  }

  handBack() {
    this.village.indoors.behindCurtain(SWAPS_BACK, () => {
      if (!this.isHeld) return;
      const { hasStoppedAtPub } = this;
      this.comeBack();
      const isNews = hasStoppedAtPub && !this.told.has('after pub');
      if (isNews) this.told.add('after pub');
      this.ride.greetAgain([isNews ? AFTER_PUB : GIVES_CAR_BACK[this.givenBack++ % GIVES_CAR_BACK.length]]);
    });
  }

  take() {
    if (!this.couldTake) return;
    const { village, physics, ride, game, driving, rider } = this;
    const { car, chase, passenger, headlights, highBeam, stroll } = village;
    const { x, z, yaw } = physics;
    ride.breakOff();
    this.parked = { x, z, yaw, headlights, highBeam };
    game.isByHorse = true;
    this.park();

    const { rig } = ride;
    rig.handReinsTo(rider);
    car.occupants.cab.visible = false;
    rig.owner.litAs(car.materials.figure);
    const { seats } = car.car;
    this.atWheel.arms = seats.basket ? sitInBasket(rig.owner, car.body, seats.basket) : sitAtWheel(rig.owner, car.body, seats, car.wheelSeenFromStreet);
    car.lightCabin(CABIN_LAMP);
    village.headlights = village.highBeam = false;
    car.setLamps({ low: false, high: false, brake: false, reversing: false });
    passenger.settle();
    this.sound.stopEngine();
    document.body.classList.add('at-reins');
    this.clock = this.stoodFor = 0;
    this.snortsAt = HIS_OWN.snorts[0];

    ride.lend();
    driving.startFrom(ride.spot, ride.behind, ride.bodies);
    this.muri ??= new MuriAlongside({ stroll, tracks: village.tracks, physics });
    this.muri.start(driving.sleigh, ride.bodies);
    this.parcels.visible = this.hasParcels;
    chase.sitIn(SEATED, rig.sleigh.root);
    this.arrive();

    this.surprises.found.add('at the reins');
    ride.tell(this.told.has('advice') ? [] : [...ADVICE, ...(this.parcels.visible ? [PARCELS_ABOARD] : [])]);
    this.told.add('advice');
  }

  // So that the others go round the car, and the horse as well.
  park() {
    const { physics, carBody, parked: { x, z, yaw } } = this;
    const { size, offCentre } = physics.dynamics.stance;
    Object.assign(carBody, size, { x: x + Math.cos(yaw) * offCentre, z: z - Math.sin(yaw) * offCentre, yaw });
    physics.grid.add(carBody);
  }

  // The player is where the sleigh is, from one moment to the next.
  arrive() {
    const { physics, village, ride, driving: { sleigh } } = this;
    physics.placeAt(sleigh.x, sleigh.z, sleigh.heading);
    ride.follow(0, this.driving);
    village.pose = { ...physics.snapshot(), orientation: ride.rig.sleigh.root.quaternion };
    village.chase.snap(physics, village.pose);
  }

  // Everybody is back where they belong, without a word.
  comeBack() {
    if (!this.isHeld) return;
    const { village, physics, ride, game, parked } = this;
    const { car, chase, passenger } = village;
    physics.grid.remove(this.carBody);
    this.parked = null;
    game.isByHorse = false;
    car.lightCabin(0);
    ride.rig.owner.litAs(ride.rig.wool);
    ride.rig.handReinsTo(ride.rig.owner);
    this.muri.stop();
    this.parcels.visible = false;
    car.occupants.cab.visible = true;
    Object.assign(village, { headlights: parked.headlights, highBeam: parked.highBeam });
    passenger.settle();
    chase.sitIn(car.car, car.body);
    village.placeCar(parked.x, parked.z, parked.yaw);
    ride.takeBack();
    this.sound.startEngine();
    document.body.classList.remove('at-reins');
  }

  // In place of the car's own physics.
  drive(dt, { steer, throttle, brake, handbrake }) {
    const { driving, controls, ride, physics, village: { pose, chase } } = this;
    Object.assign(controls, { steer, throttle, brake: handbrake ? 1 : brake });
    driving.step(controls, dt);

    const { sleigh, speed, turning } = driving;
    physics.x = sleigh.x;
    physics.z = sleigh.z;
    physics.y = driveHeight(sleigh.x, sleigh.z);
    physics.yaw = sleigh.heading;
    physics.vx = Math.sin(sleigh.heading) * speed;
    physics.vz = Math.cos(sleigh.heading) * speed;
    physics.speed = speed;
    physics.yawRate = turning;

    const rein = clamp(steer, -1, 1);
    this.holdReins(dt, rein, controls);
    this.haveRaudiLook(rein);
    ride.follow(dt, driving);
    this.rider.head.visible = !chase.isInSeat;
    pose.x = sleigh.x;
    pose.y = ride.rig.sleigh.root.position.y;
    pose.z = sleigh.z;
    this.muri.update(dt, sleigh, speed);
    this.parcels.visible = this.hasParcels;
  }

  holdReins(dt, rein, { throttle, brake }) {
    const { manner } = this.ride.rig;
    if (throttle && !this.wasUrged) manner.urges = 1;
    this.wasUrged = throttle > 0;
    manner.greets = 0;
    manner.nod = 0.05;
    manner.turn = damp(manner.turn, rein * LOOKS_INTO_BEND, 4, dt);
    manner.rein = damp(manner.rein, rein, HANDS.follow, dt);
    manner.holds = damp(manner.holds, brake ? 1 : 0, HANDS.follow, dt);
    manner.urges = damp(manner.urges, 0, HANDS.flick, dt);
    manner.reaches = 1;
  }

  haveRaudiLook(rein) {
    const { driving: { horse, isRefusing }, clock, ride: { rig: { horse: { wanted } } } } = this;
    const toPub = wrapAngle(Math.atan2(PUB.x - horse.x, PUB.z - horse.z) - horse.heading);
    wanted.turn = isRefusing ? clamp(toPub, -LOOKS.atMost, LOOKS.atMost) : rein * LOOKS.withRein;
    wanted.drop = clock < this.nodsUntil ? HIS_OWN.drops : this.stoodFor > HIS_OWN.sniffsAfter ? HIS_OWN.sniffs : 0;
  }

  // First Kalju at the wheel, and later the door that Raudi knows so well.
  get attraction() {
    if (!this.isHeld) return null;
    const { driving, seen, viewpoint, village: { car, stories } } = this;
    if (this.clock < SHOWS_KALJU_FOR && !driving.wanted) {
      car.body.localToWorld(seen.copy(SEES_KALJU.at));
      return Object.assign(seen, { size: SEES_KALJU.size, viewpoint: car.body.localToWorld(viewpoint.copy(SEES_KALJU.from)) });
    }
    if (driving.isRefusing && driving.speed < 0.3) return Object.assign(seen.copy(stories.pub.door), { size: PUB_FILLS, viewpoint: null });
    return null;
  }

  update(dt) {
    if (!this.isHeld) return;
    this.clock += dt;
    this.stoodFor = this.driving.isStanding ? this.stoodFor + dt : 0;
    this.snort();
    this.hearRemarks();
    this.slackenReins();
    this.stopAtPub();
    this.noticeTrouble(dt);
    this.keepAnEyeOnKalju(dt);
  }

  slackenReins() {
    const { driving } = this;
    if (!driving.leadsHimself) {
      if (driving.wanted) this.loose = 0;
      return;
    }
    this.loose += driving.rolled;
    if (this.loose < KNOWS_THE_WAY_AFTER) return;
    this.surprises.found.add('loose reins');
    this.sayOnce('slack', SLACK);
  }

  stopAtPub() {
    const { driving, sound } = this;
    const { x, z, heading } = driving.horse;
    if (this.hasStoppedAtPub || driving.isStanding) return;
    const [dx, dz] = [PUB.x - x, PUB.z - z];
    const isAhead = dx * Math.sin(heading) + dz * Math.cos(heading) > 0;
    const needs = driving.speed ** 2 / (2 * STOPS_AT_PUB.brakes);
    if (!isAhead || Math.hypot(dx, dz) > STOPS_AT_PUB.within + needs) return;
    this.hasStoppedAtPub = true;
    driving.refuseFor(STOPS_AT_PUB.seconds);
    sound.snort(1);
    this.surprises.found.add('usual stop');
    this.game.say(...AT_PUB, SPEAKS_FOR);
  }

  snort() {
    if (this.clock < this.snortsAt || this.driving.isRefusing) return;
    const [least, most] = HIS_OWN.snorts;
    this.snortsAt = this.clock + least + Math.random() * (most - least);
    this.nodsUntil = this.clock + HIS_OWN.nods;
    this.sound.snort(0.7);
  }

  // What the others on the road make of it, each of it once.
  hearRemarks() {
    const { game, physics, village: { stories: { postman, traffic } } } = this;
    if (game.isTalking || this.driving.isRefusing) return;
    if (!this.told.has('postman') && postman.root.visible && postman.distance < REMARKS.postman) {
      this.told.add('postman');
      traffic.say(postman.voice, FROM_POSTMAN, SPEAKS_FOR);
      return;
    }
    for (const { who, traveller, isDriving, distance } of traffic.neighbours) {
      if (!isDriving || distance > REMARKS.behind) continue;
      const { x, z, yaw } = traveller.body;
      const isBehind = (x - physics.x) * Math.sin(physics.yaw) + (z - physics.z) * Math.cos(physics.yaw) < 0;
      const isSameWay = Math.cos(yaw - physics.yaw) > 0.5;
      const isOncoming = Math.cos(yaw - physics.yaw) < -0.5 && !isBehind && distance < REMARKS.oncoming;
      const [moment, line] = isBehind && isSameWay && traveller.isHeldUp ? ['held up', HELD_UP] : isOncoming ? ['mistaken', MISTAKEN] : [];
      if (!moment || this.told.has(moment)) continue;
      this.told.add(moment);
      traffic.say(who, line, SPEAKS_FOR);
      return;
    }
  }

  // He does not run into anything, but the sleigh may catch on something, or there is no way through.
  noticeTrouble(dt) {
    const { driving } = this;
    const isStuck = driving.wanted > 0 && driving.speed < 0.2 && !driving.isRefusing;
    this.troubledFor = isStuck ? this.troubledFor + dt : 0;
    if (this.troubledFor < TROUBLED_AFTER) return;
    if (driving.isCaught) this.sayOnce('caught', IS_CAUGHT);
    else this.sayOnce('no way', SAW_IT_FIRST);
  }

  sayOnce(moment, line) {
    if (this.told.has(moment) || this.game.isTalking) return;
    this.told.add(moment);
    this.game.say(...line, SPEAKS_FOR);
  }

  // He looks for the thing that says whoa.
  keepAnEyeOnKalju(dt) {
    const { ride, atWheel, clock, awayFromCar: away } = this;
    if (ride.isTelling && away > HEARS_KALJU_WITHIN) ride.breakOff();
    if (away > KALJU_SEEN_WITHIN) return;
    const { owner } = ride.rig;
    const { turns, every, down } = AT_WHEEL_LOOKS;
    const moment = Math.floor(clock / every) % turns.length;
    atWheel.turn = turns[moment];
    atWheel.nod = turns[moment] ? 0 : down;
    owner.wanted = atWheel;
    owner.update(dt);
  }

  neigh() {
    this.sound.neigh(1);
    this.sayOnce('neighs', NEIGHS);
  }

  // What the first neighbours to get a parcel out of the sleigh say about it.
  get thanks() {
    return this.isHeld ? BY_HORSE[this.broughtByHorse++] ?? null : null;
  }

  delivered() {
    if (!this.isHeld) return;
    this.surprises.found.add('parcel by horse');
    this.sound.snort(0.6);
  }

  // What the driver of a car does with R.
  backToRoad() {
    const { physics, driving, ride } = this;
    physics.rescue();
    const { x, z, yaw } = physics;
    driving.startFrom({ x: x + Math.sin(yaw) * APART, z: z + Math.cos(yaw) * APART, heading: yaw }, { x, z, heading: yaw }, ride.bodies);
    this.arrive();
  }
}
