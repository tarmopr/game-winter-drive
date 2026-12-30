import { groundHeight, houses, nearestOnRoad, roads } from './layout.js';
import { distanceToObstacle } from './colliders.js';
import { busStop } from './props.js';
import { onMainRoad, poseAt, LANE_OFF_CENTRE } from './traffic.js';
import { wrapAngle } from './util.js';

const [mainRoad] = roads;
const LOOKS_WITHIN = 170;
const STANDS_BEFORE_LINE = 4.5;
const POSTS_BEYOND_EDGE = 1.15;
const STRAIGHT = { before: 14, after: 26, within: 0.32 };
const ROOM = { post: 0.7, car: 1.3, gate: 11, busStop: 20 };
const CAR_REACHES = [-2.5, 0, 2.5];
const SEARCHED = { back: 8, ahead: 30 };

export const LAP = mainRoad.samples.length;

const besideRoad = [...houses.map(({ gate }) => gate), ...roads.filter(({ kind }) => kind !== 'main').flatMap(({ samples }) => [samples[0], samples.at(-1)])];
const isFarFrom = ({ x, z }, places, metres) => places.every((place) => Math.hypot(place.x - x, place.z - z) > metres);

// One lap of the main road in one direction, from a line across a straight and empty piece of it back to the same line.
export class RaceCourse {
  constructor(grid, near, direction) {
    this.direction = direction;
    const from = nearestOnRoad(mainRoad, near.x, near.z).index;
    const candidates = Array.from({ length: LOOKS_WITHIN }, (_, i) => [from + i * direction, from - i * direction]).flat();
    this.line = candidates.find((index) => this.isGoodFor(index, grid)) ?? from;
  }

  isGoodFor(index, grid) {
    const heading = (metres) => poseAt(index + metres * this.direction, this.direction, 0).yaw;
    const isStraight = Math.abs(wrapAngle(heading(STRAIGHT.after) - heading(-STRAIGHT.before))) < STRAIGHT.within;
    const isFree = ({ x, z }, room) => grid.near(x, z).every((one) => one.kind === 'brush' || distanceToObstacle(one, x, z) > room);
    const middle = onMainRoad(index);
    return isStraight && isFarFrom(middle, besideRoad, ROOM.gate) && isFarFrom(onMainRoad(index - STANDS_BEFORE_LINE * this.direction), besideRoad, ROOM.gate) && isFarFrom(middle, [busStop.queue], ROOM.busStop)
      && this.postsAt(index).every((post) => isFree(post, ROOM.post))
      && [-1, 1].every((side) => CAR_REACHES.every((metres) => isFree(poseAt(index + (metres - STANDS_BEFORE_LINE) * this.direction, this.direction, side * LANE_OFF_CENTRE), ROOM.car)));
  }

  postsAt(index) {
    return [-1, 1].map((side) => {
      const { x, z, yaw } = poseAt(index, this.direction, side * (mainRoad.halfWidth + POSTS_BEYOND_EDGE));
      return { x, y: groundHeight(x, z), z, yaw };
    });
  }

  get posts() {
    return this.postsAt(this.line);
  }

  // The metre of the road where the two line up.
  get startsFrom() {
    return this.line - Math.round(STANDS_BEFORE_LINE) * this.direction;
  }

  // Beside whoever keeps to the right.
  get startBeside() {
    return poseAt(this.startsFrom, this.direction, -LANE_OFF_CENTRE);
  }
}

// How far round somebody has come, in metres from the line, and how far off the road they are.
export class Lap {
  constructor(course) {
    Object.assign(this, { course, metres: 0, off: 0, step: -Math.round(STANDS_BEFORE_LINE) });
  }

  follow({ x, z }) {
    const { course: { line, direction } } = this;
    let best = { away: Infinity };
    for (let step = this.step - SEARCHED.back; step <= this.step + SEARCHED.ahead; step++) {
      const at = onMainRoad(line + step * direction);
      const away = Math.hypot(at.x - x, at.z - z);
      if (away < best.away) best = { away, step, at };
    }
    this.step = best.step;
    this.off = best.away;
    this.metres = best.step + ((x - best.at.x) * best.at.tx + (z - best.at.z) * best.at.tz) * direction;
  }

  get isDone() {
    return this.metres >= LAP;
  }
}
