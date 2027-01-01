import * as THREE from 'three';
import { contact } from './carPhysics.js';
import { groundHeight } from './layout.js';
import { clamp, lerp } from './util.js';

const WIDE = { out: 4.7, looksAhead: 0.30, fov: 40 };
const UPRIGHT = { out: 5.6, looksAhead: 0.10, fov: 60 };
// The captions need the upper quarter of the picture.
const UP = { eye: 1.55, aim: 1.55 };
const AHEAD = 0.55;
// How much nearer or farther the camera may stand, and how many metres more to one side. What comes first is taken unless something is in the way.
const DISTANCES = [1, 0.84, 1.18, 0.70, 0.56];
const ASIDE = [0, 1.2, -1.2, 2.4, -2.4, 3.6];
const LATER_IS_WORSE = 0.3;
// One can look over a fence, but not past a pole in front of the lens.
const SPOILS = { fence: 0.25, brush: 0.5, pole: 2 };
const STEP = 0.4;
const KEEPS_CLEAR = 0.32;
// What is beside the one who is filmed is part of the picture.
const LOOKS_PAST = 0.75;
// Everybody has to be in the picture with both arms stretched out, and the window with its frame.
const ROOM_FOR = { person: 0.84, window: 0.45 };
const EDGE = 0.84;
const STEPS_BACK = { by: 0.35, atMost: 8 };
const CLOSE_UP = { out: 2.15, outUpright: 3.9, eye: 1.50, aim: 1.66 };

// Films somebody on foot in front of a house, like a play: from out in the yard, where no tree and no fence is in the way.
export class YardView {
  constructor(village) {
    this.village = village;
    this.eye = new THREE.Vector3();
    this.aim = new THREE.Vector3();
    this.seen = new THREE.Vector3();
    this.stand = { x: 0, z: 0 };
    this.target = { x: 0, z: 0 };
  }

  get isUpright() {
    const { x, y } = this.village.viewport;
    return x < y;
  }

  get lens() {
    return this.isUpright ? UPRIGHT : WIDE;
  }

  get fov() {
    return this.lens.fov;
  }

  // How far to either side of the middle one sees, as an angle.
  get halfAngle() {
    const { x, y } = this.village.viewport;
    return Math.atan(Math.tan(THREE.MathUtils.degToRad(this.fov / 2)) * (x / y) * EDGE);
  }

  // moments: who stands where on the way to the door, and out of which window somebody looks just then.
  settle(doorway, moments) {
    this.doorway = doorway;
    let least = Infinity;
    let best = null;
    DISTANCES.forEach((distance, i) => ASIDE.forEach((aside, j) => {
      this.standsBack = [distance, aside];
      const spoils = (i + j) * LATER_IS_WORSE + moments.reduce((sum, { people, window }) => sum + this.hides(people, window), 0);
      if (spoils >= least) return;
      least = spoils;
      best = this.standsBack;
    }));
    this.standsBack = best;
    this.cutTo(moments[0].people, moments[0].window);
  }

  hides(people, window) {
    this.plan(people, window);
    return people.reduce((sum, place) => sum + this.hidden(place, this.stand), 0);
  }

  hidden(place, from) {
    const length = Math.hypot(place.x - from.x, place.z - from.z) * LOOKS_PAST;
    let hidden = 0;
    for (let along = 0; along < length; along += STEP) {
      const share = (along / length) * LOOKS_PAST;
      const [x, z] = [lerp(from.x, place.x, share), lerp(from.z, place.z, share)];
      const inTheWay = this.village.physics.grid.near(x, z).filter((solid) => contact(solid, x, z, KEEPS_CLEAR + (solid.branches ?? 0)));
      hidden += Math.max(0, ...inTheWay.map(({ kind }) => SPOILS[kind] ?? 1));
    }
    return hidden;
  }

  // Steps back until everybody and the window are in the picture, and looks a little ahead to the door where there is room for it.
  plan(people, window) {
    const { doorway, doorway: { house: { entrance } }, halfAngle, standsBack: [distance, aside], lens: { out, looksAhead } } = this;
    const [one, other] = people.map((place) => doorway.toHouse(place));
    const middle = (one.across + other.across) / 2;
    const nearest = Math.max(one.out, other.out, entrance.to);
    const across = lerp(middle, entrance.across, AHEAD) + aside;
    let least, most;
    let from = nearest + out * distance;
    const sees = (at, up, room) => {
      least = Math.min(least, Math.atan2(at - room - across, from - up));
      most = Math.max(most, Math.atan2(at + room - across, from - up));
    };
    for (const farthest = from + STEPS_BACK.atMost; ; from += STEPS_BACK.by) {
      [least, most] = [Infinity, -Infinity];
      for (const person of [one, other]) sees(person.across, person.out, ROOM_FOR.person);
      sees(window.across, window.out, ROOM_FOR.window);
      if (most - least < halfAngle * 2 || from >= farthest) break;
    }
    const ahead = Math.atan2(lerp(middle, entrance.across, looksAhead) - across, from - nearest);
    const turned = most - least < halfAngle * 2 ? clamp(ahead, most - halfAngle, least + halfAngle) : (least + most) / 2;
    Object.assign(this.stand, doorway.toWorld(across, from));
    Object.assign(this.target, doorway.toWorld(across + Math.tan(turned) * (from - nearest), nearest));
    Object.assign(this.seen, { x: (people[0].x + people[1].x) / 2, z: (people[0].z + people[1].z) / 2 });
    this.seen.y = groundHeight(this.seen.x, this.seen.z) + 0.9;
  }

  follow(people, window, dt) {
    this.plan(people, window);
    this.ease(1 - Math.exp(-3.2 * dt));
  }

  cutTo(people, window) {
    this.plan(people, window);
    this.ease(1);
  }

  ease(share) {
    const { stand, target } = this;
    for (const axis of ['x', 'z']) {
      this.eye[axis] = lerp(this.eye[axis], stand[axis], share);
      this.aim[axis] = lerp(this.aim[axis], target[axis], share);
    }
    this.eye.y = lerp(this.eye.y, groundHeight(stand.x, stand.z) + UP.eye, share);
    this.aim.y = lerp(this.aim.y, groundHeight(target.x, target.z) + UP.aim, share);
  }

  // So near that one sees the soot on a nose. heading: where whoever is filmed looks.
  closeUp(middle, heading) {
    const out = this.isUpright ? CLOSE_UP.outUpright : CLOSE_UP.out;
    this.eye.set(middle.x + Math.sin(heading) * out, 0, middle.z + Math.cos(heading) * out);
    this.eye.y = groundHeight(this.eye.x, this.eye.z) + CLOSE_UP.eye;
    this.aim.set(middle.x, middle.y + CLOSE_UP.aim, middle.z);
  }
}
