import { roads, nearestOnRoad, nearestRoad } from './layout.js';
import { distanceToObstacle } from './colliders.js';
import { clamp, lerp, wrapAngle } from './util.js';
import { RoadMovie } from './roadMovie.js';

const CRUISES = 8.5;
const HURRIES = 11.5;
const TURNS_AT = 3;
const KEEPS_RIGHT = 1.2;
const WAYS_ROUND = [KEEPS_RIGHT, 0.2, -0.9];
const NEEDS_ROOM = 1;
const LEAVES_SIDE_ROAD_WITHIN = 5;
const JOINS_WITHIN = 3;
const HANDS_ON = 0.3;
const GATE = 9;
const HONKS_AFTER = 5;
const GIVES_UP_AFTER = 13;
const STUCK_AFTER = 2.4;
const ANIMAL_REACH = 45;
const LETS_ANIMALS_PASS = 14;
const EXCITED_FOR = 3.5;
const NOTHING_PRESSED = { steer: 0, throttle: 0, brake: 0, handbrake: false };

const TAKES_WHEEL = ['Muri: „Lõpuks.“', 'Muri: “Finally.”'];
const GIVES_WHEEL_BACK = ['Muri andis rooli tagasi. Rool on märg.', 'Muri has given the wheel back. It is wet.'];
const DRIVES_PAST = ['Muri ei peatu. Muri arvab, et piparkoogid on Murile.', 'Muri does not stop. Muri believes the gingerbread is for Muri.'];
const SEES_ANIMAL = ['Muri nägi kedagi. Muri vajutas kõiki nuppe.', 'Muri saw somebody. Muri pressed every button.'];
const WAS_THE_PLAN = ['Muri: „Nii oligi mõeldud.“', 'Muri: “That was the plan.”'];
const SMELLS_BEER = ['Muri: „Urr. Lõhnad õlle järele.“', 'Muri: “Grr. You smell of beer.”'];
const SOBER_AGAIN = ['Värske õhk tegi oma töö. Rool on jälle sinu.', 'The fresh air has done its work. The wheel is yours again.'];
const REFUSES_EVERY = 7;
const SECONDS_PER_CENT = 6;
const HAS_HAD_ENOUGH = ['Muri: „Sõida ise.“', 'Muri: “Drive yourself.”'];

const offer = document.querySelector('#muri-drives span');
const [mainRoad] = roads;
const endOf = ({ samples }, direction) => (direction > 0 ? samples.at(-1) : samples[0]);

const meetsMainRoad = ({ x, z }) => nearestOnRoad(mainRoad, x, z).distance < JOINS_WITHIN;

// Driveways start at the gate. A lane may join the main road at both ends, and then either way will do.
function onlyWayOut(road) {
  if (road.kind === 'drive') return -1;
  const [startsThere, endsThere] = [-1, 1].map((direction) => meetsMainRoad(endOf(road, direction)));
  if (road === mainRoad || startsThere === endsThere) return null;
  return startsThere ? -1 : 1;
}
const waysOut = new Map(roads.map((road) => [road, onlyWayOut(road)]));

// Muri takes the wheel and goes for a drive along the roads. Any touch of the controls takes it back.
export class Chauffeur {
  constructor(application) {
    const { physics, game, passenger, horn, news } = application;
    Object.assign(this, { village: application, car: physics, game, passenger, horn, news });
    this.movie = new RoadMovie(application, this);
    this.isDriving = false;
    this.clock = 0;
    this.soberAt = this.soberingUpTakes = 0;
    this.refusedAt = -Infinity;
  }

  get secondsToSober() {
    return Math.max(0, this.soberAt - this.clock);
  }

  get isInCharge() {
    return this.clock < this.soberAt;
  }

  toggle() {
    if (this.isInCharge) this.refuse();
    else if (this.isDriving) this.handBack(GIVES_WHEEL_BACK);
    else this.takeWheel();
  }

  takeWheel() {
    this.isDriving = this.passenger.isDriving = true;
    this.news.count('dogDrives');
    this.heldUp = this.stuck = this.excitedUntil = 0;
    this.backing = false;
    this.hasDrivenPast = false;
    this.direction = null;
    offer.textContent = 'Take the wheel';
    this.movie.begin();
    this.game.say(...TAKES_WHEEL, 3.5);
  }

  // After a beer nobody else gets near the wheel for a while. The stronger it was, the longer.
  takeHome(strength) {
    this.takeWheel();
    this.soberingUpTakes = strength * SECONDS_PER_CENT;
    this.soberAt = this.clock + this.soberingUpTakes;
  }

  refuse() {
    if (this.clock < this.refusedAt + REFUSES_EVERY) return;
    this.refusedAt = this.clock;
    this.passenger.perform('grumble');
    this.game.say(...SMELLS_BEER, 4);
  }

  handBack(line) {
    this.soberAt = 0;
    this.isDriving = this.passenger.isDriving = false;
    offer.textContent = 'Let Muri drive';
    this.movie.end();
    if (line) this.game.say(...line, 4);
  }

  // Passes the player's controls through, unless Muri is driving.
  overrule(input, dt) {
    if (!this.isDriving) return input;
    const isTakenBack = Math.max(Math.abs(input.steer), input.throttle, input.brake, input.handbrake ? 1 : 0) > HANDS_ON;
    if (isTakenBack && !this.isInCharge) {
      this.handBack(GIVES_WHEEL_BACK);
      return input;
    }
    if (isTakenBack) this.refuse();
    const wasInCharge = this.isInCharge;
    this.clock += dt;
    if (wasInCharge && !this.isInCharge) {
      this.handBack(SOBER_AGAIN);
      return input;
    }
    this.game.pen = null;
    this.watchGates();
    this.watchAnimals();
    return { ...input, ...this.drive(dt) };
  }

  watchGates() {
    const { target } = this.game;
    if (this.hasDrivenPast || this.game.isTalking || !target || target.distance > GATE) return;
    this.hasDrivenPast = true;
    this.game.say(...DRIVES_PAST, 5.5);
  }

  watchAnimals() {
    const animal = this.village.wildlife.active.find(({ seen, distance }) => seen && distance < ANIMAL_REACH);
    if (!animal) this.seenAnimal = null;
    if (!animal || animal === this.seenAnimal) return;
    this.seenAnimal = animal;
    this.excitedUntil = this.clock + EXCITED_FOR;
    this.horn.press(this.car);
    if (!this.game.isTalking) this.game.say(...SEES_ANIMAL, 4.5);
  }

  // The road under the car, and which way along it to go.
  chooseRoad() {
    const { x, z, yaw } = this.car;
    let hit = nearestRoad(x, z, ['main', 'lane', 'ice', 'drive', 'track']);
    if (hit.road !== mainRoad) {
      const wayOut = waysOut.get(hit.road) ?? this.direction ?? 1;
      const end = endOf(hit.road, wayOut);
      if (Math.hypot(end.x - x, end.z - z) < LEAVES_SIDE_ROAD_WITHIN) hit = nearestRoad(x, z, hit.road.kind === 'drive' ? ['main', 'lane'] : ['main']);
    }
    const isNewRoad = this.road !== hit.road;
    this.road = hit.road;
    this.index = hit.index;
    const along = Math.sin(yaw) * hit.tx + Math.cos(yaw) * hit.tz;
    const facing = along < 0 ? -1 : 1;
    const keepsGoing = this.direction && !isNewRoad && along * this.direction > -0.5;
    this.direction = waysOut.get(this.road) ?? (keepsGoing ? this.direction : facing);
  }

  ahead(metres, across) {
    const { samples, closed } = this.road;
    const at = (index) => samples[closed ? ((index % samples.length) + samples.length) % samples.length : clamp(index, 0, samples.length - 1)];
    const index = this.index + this.direction * Math.round(metres);
    const here = at(index);
    const from = at(index - this.direction * 2);
    const to = at(index + this.direction * 2);
    const length = Math.hypot(to.x - from.x, to.z - from.z) || 1;
    const tx = (to.x - from.x) / length;
    const tz = (to.z - from.z) / length;
    return { x: here.x - tz * across, z: here.z + tx * across, tx, tz };
  }

  isClear(across, reach) {
    for (let metres = 3; metres < reach; metres++) {
      const { x, z } = this.ahead(metres, across);
      if (this.car.grid.near(x, z).some((o) => o.kind !== 'brush' && distanceToObstacle(o, x, z) < NEEDS_ROOM)) return false;
    }
    return true;
  }

  isAnimalInTheWay() {
    const { x, z, yaw } = this.car;
    return this.village.wildlife.active.some((animal) => animal.distance < LETS_ANIMALS_PASS && Math.abs(wrapAngle(Math.atan2(animal.x - x, animal.z - z) - yaw)) < 0.5);
  }

  drive(dt) {
    const { car } = this;
    const speed = Math.hypot(car.vx, car.vz);
    this.chooseRoad();
    const lane = this.road === mainRoad ? WAYS_ROUND : [0];
    const across = lane.find((way) => this.isClear(way, 5 + speed * 1.3));
    if (across === undefined || this.isAnimalInTheWay()) return this.waitBehind(dt, speed);

    this.heldUp = 0;
    const goal = this.ahead(4 + speed * 0.7, across);
    const turn = wrapAngle(Math.atan2(goal.x - car.x, goal.z - car.z) - car.yaw);
    this.backing = Math.abs(turn) > (this.backing ? 1.1 : 2);
    this.stuck = speed < 0.4 ? this.stuck + dt : 0;
    if (this.stuck > STUCK_AFTER) this.startAgain();
    if (this.backing) return { ...NOTHING_PRESSED, steer: clamp(-wrapAngle(turn - Math.PI) * 2, -1, 1), brake: car.speed > -2.5 ? 0.6 : 0 };

    const eager = this.clock < this.excitedUntil ? HURRIES : CRUISES;
    const wanted = lerp(eager, TURNS_AT, clamp((Math.abs(turn) - 0.12) / 0.6, 0, 1));
    return { ...NOTHING_PRESSED, steer: clamp(turn * 2.6, -1, 1), throttle: speed < wanted ? 0.7 : 0, brake: speed > wanted + 2 && car.speed > 0 ? 0.5 : 0 };
  }

  waitBehind(dt, speed) {
    const before = this.heldUp;
    this.heldUp += dt;
    this.stuck = 0;
    if (before < HONKS_AFTER && this.heldUp >= HONKS_AFTER) this.horn.press(this.car);
    if (this.heldUp > GIVES_UP_AFTER && this.isInCharge) this.startAgain();
    else if (this.heldUp > GIVES_UP_AFTER) this.handBack(HAS_HAD_ENOUGH);
    return { ...NOTHING_PRESSED, handbrake: speed < 0.5, brake: speed > 0.5 && this.car.speed > 0 ? 0.8 : 0 };
  }

  startAgain() {
    this.stuck = this.heldUp = 0;
    this.village.rescue();
    if (!this.game.isTalking) this.game.say(...WAS_THE_PLAN, 4);
  }
}
