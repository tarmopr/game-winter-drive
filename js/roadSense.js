import { nearestOnRoad, nearestRoad, roads } from './layout.js';
import { clamp } from './util.js';

const KINDS = ['main', 'lane', 'ice', 'drive', 'track'];
const LEAVES_SIDE_ROAD_WITHIN = 5;
const JOINS_WITHIN = 3;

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

// For whoever always wants to get back to the main road.
export const waysOut = new Map(roads.map((road) => [road, onlyWayOut(road)]));
// For whoever goes on the way they face.
export const anyWay = new Map();

// Which road somebody is on, and which way along it they are going.
export class RoadSense {
  constructor(onlyWays) {
    this.onlyWays = onlyWays;
    this.forget();
  }

  forget() {
    this.road = this.direction = null;
    this.index = 0;
  }

  look(x, z, yaw) {
    let hit = nearestRoad(x, z, KINDS);
    if (hit.road !== mainRoad) {
      const wayOut = this.onlyWays.get(hit.road) ?? this.direction ?? 1;
      const end = endOf(hit.road, wayOut);
      if (Math.hypot(end.x - x, end.z - z) < LEAVES_SIDE_ROAD_WITHIN) hit = nearestRoad(x, z, hit.road.kind === 'drive' ? ['main', 'lane'] : ['main']);
    }
    const isNewRoad = this.road !== hit.road;
    this.road = hit.road;
    this.index = hit.index;
    const along = Math.sin(yaw) * hit.tx + Math.cos(yaw) * hit.tz;
    const facing = along < 0 ? -1 : 1;
    const keepsGoing = this.direction && !isNewRoad && along * this.direction > -0.5;
    this.direction = this.onlyWays.get(this.road) ?? (keepsGoing ? this.direction : facing);
    return hit;
  }

  // across: to the right of the middle of the road.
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
}
