import * as THREE from 'three';
import { distanceToObstacle } from './colliders.js';
import { GARAGE_PICTURES, OWN_WAYS } from './ownWayPictures.js';
import { groundHeight, lakeDistance, nearestOnRoad, nearestRoad, rinkDistance, roads } from './layout.js';
import { busStop } from './props.js';
import { wrapAngle } from './util.js';

const [mainRoad] = roads;
const LAP = mainRoad.samples.length;
const KMH = 1 / 3.6;
const STANDS_BELOW = 0.3;
const FELT_FROM = 1.2;
const FIRST_METRES = 25;
// Where to stand for a picture of the car: how far to its left, and how far ahead of it.
const CORNERS = { front: [[3.6, 4.6], [-3.6, 4.6]], behind: [[3.6, -4.8], [-3.6, -4.8]], side: [[6.4, 1.6], [-6.4, 1.6]] };
const PICTURE = { up: 1.35, aims: 0.7, room: 1.4, inTheWay: 0.3, height: 3.7, flash: 15 };
const FLASH_FOR_DARK_PAINT = { kahlaja: 1.9, esimees: 1.9 };

const isOnRoad = ({ physics }) => physics.offroad < 0.6 && rinkDistance(physics.x, physics.z) > 0;

// Adds up what a stretch is worth, frame by frame. gains gives null when the stretch is broken, and forgives says for how many seconds that does not matter.
const unbroken = (needs, gains, { forgives = 0, breaks = () => {} } = {}) => () => {
  let [sum, brokenFor] = [0, 0];
  return (now) => {
    const gain = gains(now);
    if (gain !== null) {
      brokenFor = 0;
      sum += gain;
      return sum / needs;
    }
    brokenFor += now.dt;
    if (brokenFor <= forgives) return sum / needs;
    if (sum > 0) breaks(now, sum / needs);
    sum = 0;
    return 0;
  };
};

const HANDBRAKE_TURN = { from: 6, turned: 1.9, within: 3.5 };
const turnsRound = () => {
  let [last, turned, since] = [0, 0, null];
  return (now) => {
    const { physics: { yaw, speed }, input, dt } = now;
    const step = wrapAngle(yaw - last);
    last = yaw;
    if (since === null) {
      if (input.handbrake && speed > HANDBRAKE_TURN.from && isOnRoad(now)) [turned, since] = [0, 0];
      return 0;
    }
    turned += step;
    since += dt;
    if (since > HANDBRAKE_TURN.within || !isOnRoad(now)) since = null;
    return Math.min(1, Math.abs(turned) / HANDBRAKE_TURN.turned);
  };
};

// In radians: how far the tail has to swing out to each side, and in how many seconds the next swing has to come.
const DANCE = { steps: 3, from: 0.08, within: 2.2 };
const dances = () => {
  let [steps, side, since] = [0, 0, 0];
  return ({ physics: { rearSlip }, dt }) => {
    since += dt;
    if (since > DANCE.within) steps = side = 0;
    const now = Math.abs(rearSlip) > DANCE.from ? Math.sign(rearSlip) : 0;
    if (now && now !== side) [steps, side, since] = [steps + 1, now, 0];
    return steps / DANCE.steps;
  };
};

// The gauge says sixty a little early, and a foot takes a moment from one pedal to the other.
const FULL_STOP = { from: 56 * KMH, straight: 0.12 };
const stopsStraight = () => {
  let heading = null;
  return ({ physics, input, jolt }) => {
    const { speed, yaw } = physics;
    if (heading === null) {
      if (speed > FULL_STOP.from && input.brake > 0 && input.throttle === 0) heading = yaw;
      return 0;
    }
    const isSpoilt = input.throttle > 0 || input.brake === 0 || jolt > FELT_FROM || Math.abs(wrapAngle(yaw - heading)) > FULL_STOP.straight;
    const hasStopped = speed < STANDS_BELOW;
    if (hasStopped || isSpoilt) heading = null;
    return hasStopped && !isSpoilt ? 1 : 0;
  };
};

const LINE_94 = { stopsWithin: 11, goesRound: 0.9, longestStep: 30 };
const runsLine94 = () => {
  let [travelled, last] = [null, 0];
  return ({ physics }) => {
    const { index } = nearestOnRoad(mainRoad, physics.x, physics.z);
    const isAtStop = Math.abs(physics.speed) < STANDS_BELOW && Math.hypot(physics.x - busStop.queue.x, physics.z - busStop.queue.z) < LINE_94.stopsWithin;
    if (travelled !== null) {
      const step = ((index - last + LAP * 1.5) % LAP) - LAP / 2;
      if (Math.abs(step) < LINE_94.longestStep) travelled += step;
    }
    last = index;
    const isRound = travelled !== null && Math.abs(travelled) > LAP * LINE_94.goesRound;
    if (isAtStop && isRound) return 1;
    if (isAtStop) travelled = 0;
    return Math.min(0.99, Math.abs(travelled ?? 0) / LAP);
  };
};

const BALE = { near: 4.2, moving: 0.25 };
const pushesBale = unbroken(7, ({ physics, village, dt }) => {
  const bale = village.stories.looseThings.things.find(({ home, solid, isMoving }) => home.kind === 'bale' && isMoving && Math.hypot(solid.x - physics.x, solid.z - physics.z) < BALE.near);
  const pace = bale ? Math.hypot(bale.vx, bale.vz) : 0;
  return pace > BALE.moving ? pace * dt : null;
}, { forgives: 4 });

// In radians: how far the body leans before the accordion wakes up. Pulling away only presses it into its seat, and a key knows only full gas.
const ACCORDION_SLEEPS = { nod: 0.030, roll: 0.055 };
const wakesAccordion = ({ physics, jolt }) => jolt > FELT_FROM || physics.bodyPitch > ACCORDION_SLEEPS.nod || Math.abs(physics.bodyRoll) > ACCORDION_SLEEPS.roll;
const ACCORDION_COMPLAINS_FROM = 0.15;

const FAR = 22;
const isFarFromRoads = ({ x, z }) => {
  const { distance, road } = nearestRoad(x, z, ['main', 'lane', 'drive', 'ice', 'track']);
  return distance - road.halfWidth > FAR && lakeDistance(x, z) > 4;
};

// In radians: how high the third wheel hangs before it counts as flying.
const FLIES_FROM = 0.07;

// Radians from which anybody would call it two wheels, and seconds. It counts on the way down again, not on the way over.
const ON_TWO = { from: 0.025, lasts: 0.9 };
const restsOneWheel = () => {
  let hangs = 0;
  return ({ physics: { tipping: { angle, rate, isDown } }, dt }) => {
    hangs = angle > ON_TWO.from && !isDown ? hangs + dt : 0;
    const isComingBack = hangs > ON_TWO.lasts && rate < 0;
    return isComingBack ? 1 : Math.min(0.99, hangs / ON_TWO.lasts);
  };
};

const isPushedAlong = ({ input }) => input.throttle > 0 || input.brake > 0 || input.handbrake;

// How each car shows what it is good at. Every one of them gives a function that is asked in each frame how much of it is done, from 0 to 1.
const MEASURES = {
  punane: turnsRound,
  mossu: unbroken(140, (now) => (!isPushedAlong(now) && now.physics.speed > 1.4 && isOnRoad(now) ? now.metres : null)),
  sapakas: unbroken(50, (now) => (now.physics.speed < -1 && isOnRoad(now) ? now.metres : null), { forgives: 1 }),
  taatsun: dances,
  sirje: stopsStraight,
  simman: unbroken(300, (now) => (wakesAccordion(now) ? null : isOnRoad(now) ? now.metres : 0), { breaks: ({ village }, share) => { if (share > ACCORDION_COMPLAINS_FROM) village.sound.accordionSighs(); } }),
  metsis: unbroken(1.6, ({ physics, dt }) => (Math.abs(physics.speed) < STANDS_BELOW && isFarFromRoads(physics) ? dt : null)),
  kärt: unbroken(30, (now) => (now.physics.speed > 45 * KMH && now.input.brake === 0 && isOnRoad(now) ? now.dt : null), { forgives: 0.4 }),
  mull: unbroken(30, (now) => (now.input.throttle > 0.95 && now.input.brake === 0 && now.physics.speed > 2 && isOnRoad(now) ? now.dt : null), { forgives: 0.4 }),
  esimees: unbroken(35, (now) => (now.physics.speed > 1.2 && now.physics.speed < 22 * KMH && isOnRoad(now) ? now.dt : null), { forgives: 1 }),
  viuh: () => ({ physics }) => Math.min(1, physics.speed / (85 * KMH)),
  kahlaja: unbroken(150, (now) => (now.physics.offroad > 0.9 && now.physics.speed > 2 ? now.metres : null), { forgives: 0.8 }),
  paasik: runsLine94,
  jonnipunn: pushesBale,
  eilne: () => ({ village }) => (village.stories.backIn1987.isPlaying ? 1 : 0),
  kolmas: restsOneWheel,
  'külgkorv': unbroken(2.2, ({ physics, dt }) => (physics.lift > FLIES_FROM && physics.speed > 2 ? dt : null), { forgives: 0.5 }),
};

export const OWN_WAY_OF = new Map(Object.entries(OWN_WAYS).map(([find, { car }]) => [car, find]));

// One thing for each car that it does better than all the others, or at least with more conviction.
export class OwnWays {
  constructor(village) {
    Object.assign(this, { village, jolt: 0 });
    this.begin();
  }

  begin() {
    this.car = this.village.car.car;
    this.share = 0;
    this.driven = 0;
    this.measure = MEASURES[this.car.id]();
  }

  get find() {
    return OWN_WAY_OF.get(this.car.id);
  }

  reset() {
    this.begin();
  }

  save() {
    return {};
  }

  restore() {}

  hit(impact) {
    this.jolt = Math.max(this.jolt, impact);
  }

  // Whether it is the player who drives, and for no other reason than to drive.
  get isOwnDrive() {
    const { game, isAtTheWheel } = this.village;
    return !game.race && isAtTheWheel && !game.isWrappingUp;
  }

  update(dt) {
    const { village, jolt } = this;
    this.jolt = 0;
    if (village.car.car !== this.car) this.begin();
    if (!this.isOwnDrive) return;

    const { physics, input } = village;
    const metres = Math.abs(physics.speed) * dt;
    this.driven += metres;
    if (this.driven > FIRST_METRES) this.takeFirstPicture();
    if (village.surprises.found.has(this.find)) return;
    this.share = this.measure({ village, physics, input, jolt, metres, dt });
    if (this.share >= 1) this.succeed();
  }

  // The picture of the car itself, on its first drive.
  takeFirstPicture() {
    const { found } = this.village.surprises;
    const find = GARAGE_PICTURES[this.car.id]?.find;
    if (find && !found.has(find)) found.add(find);
  }

  // Each round has its finds, but only the first time in the album is news.
  succeed() {
    const { album, surprises, sound, passenger } = this.village;
    const isNews = !album.found.has(this.find);
    surprises.found.add(this.find);
    if (!isNews) return;
    sound.chime();
    passenger.perform('joy');
  }

  // For the album: the whole car from a corner where nothing stands in the way.
  placeOf(find) {
    if (!(find in OWN_WAYS) && !Object.values(GARAGE_PICTURES).some((picture) => picture.find === find)) return null;
    const { physics } = this.village;
    const [sin, cos] = [Math.sin(physics.yaw), Math.cos(physics.yaw)];
    const reach = Math.max(1, physics.dynamics.wheelbase / 2.4);
    const { seenFrom = 'front', ahead = 0, height = PICTURE.height * reach } = OWN_WAYS[find] ?? {};
    const beside = (left, forward) => ({ x: physics.x + cos * left + sin * forward, z: physics.z + cos * forward - sin * left });
    const corners = [...CORNERS[seenFrom], ...CORNERS.front, ...CORNERS.behind].map(([left, forward]) => {
      const { x, z } = beside(left * reach, forward * reach);
      return new THREE.Vector3(x, Math.max(groundHeight(x, z), physics.y) + PICTURE.up, z);
    });
    const viewpoint = corners.find((corner) => this.isClear(corner));
    if (!viewpoint) return null;
    const { x, z } = beside(0, ahead);
    const flash = PICTURE.flash * reach ** 2 * (FLASH_FOR_DARK_PAINT[this.car.id] ?? 1);
    return Object.assign(new THREE.Vector3(x, physics.y + PICTURE.aims * reach, z), { viewpoint, height, flash });
  }

  // Room for whoever holds the camera, and nothing in the first half of the way to the car.
  isClear({ x, z }) {
    const { physics } = this.village;
    const roomAt = (share) => {
      const [atX, atZ] = [x + (physics.x - x) * share, z + (physics.z - z) * share];
      return Math.min(...physics.grid.near(atX, atZ).map((one) => distanceToObstacle(one, atX, atZ)));
    };
    return roomAt(0) > PICTURE.room && [0.2, 0.35, 0.5].every((share) => roomAt(share) > PICTURE.inTheWay);
  }
}
