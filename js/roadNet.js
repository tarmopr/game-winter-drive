import { houses, nearestOnRoad, roads } from './layout.js';
import { clamp, lerp } from './util.js';

const KEEPS_RIGHT = { main: 1.25, lane: 0.72 };
const CORNER = 6;
const PARKED_BEYOND_YARD = { kase: 3, tamme: 0, lounatalu: 2, usually: 4 };
const BACKS_OUT = 9;
const UNHURRIED = { sideways: 1.5, brakes: 1.4 };
const CANNOT_TURN_IN_WITHIN = 75;
const FASTEST = 30;
const SMOOTHED = 8;

const [mainRoad] = roads;
const travelled = roads.filter(({ kind }) => kind === 'main' || kind === 'lane');
const homes = new Map(houses.map((house) => [house.id, house]));

// Every gate, and every place where a lane begins, in the order in which they lie along each road.
function placesAlong(road) {
  const gates = houses.filter(({ gate }) => gate.road === road).map(({ id, gate }) => ({ name: id, index: nearestOnRoad(road, gate.x, gate.z).index }));
  const mouths = travelled.filter((lane) => lane !== mainRoad).flatMap((lane) => {
    const number = roads.indexOf(lane);
    const ends = [['start', 0], ['end', lane.samples.length - 1]].filter(([, i]) => nearestOnRoad(mainRoad, lane.samples[i].x, lane.samples[i].z).distance < 0.6);
    return ends.map(([end, i]) => ({ name: `${end} of ${number}`, index: road === lane ? i : road === mainRoad ? nearestOnRoad(mainRoad, lane.samples[i].x, lane.samples[i].z).index : -1 }));
  });
  return [...gates, ...mouths].filter(({ index }) => index >= 0).sort((a, b) => a.index - b.index);
}

const stretches = travelled.flatMap((road) => {
  const places = placesAlong(road);
  const count = road.samples.length;
  return places.flatMap((from, i) => {
    const isLast = i === places.length - 1;
    if (isLast && !road.closed) return [];
    const to = places[(i + 1) % places.length];
    const metres = (to.index - from.index + count) % count || count;
    return [{ road, from, to, direction: 1, metres }, { road, from: to, to: from, direction: -1, metres }];
  });
});

const anyStretch = () => true;

// The shortest way by road from one place to another, as stretches one after another.
export function wayBetween(from, to, isAllowed = anyStretch) {
  const best = new Map([[from, { metres: 0, way: [] }]]);
  const open = new Set([from]);
  while (open.size) {
    const here = [...open].reduce((a, b) => (best.get(a).metres <= best.get(b).metres ? a : b));
    if (here === to) break;
    open.delete(here);
    const { metres, way } = best.get(here);
    for (const stretch of stretches.filter((one) => one.from.name === here && isAllowed(one))) {
      const { name } = stretch.to;
      const total = metres + stretch.metres;
      if (total >= (best.get(name)?.metres ?? Infinity)) continue;
      best.set(name, { metres: total, way: [...way, stretch] });
      open.add(name);
    }
  }
  return best.get(to).way;
}

// Out at one end of the lane, the long way round the village, and home by the other end.
function roundFromLane(from, lane, direction) {
  const number = roads.indexOf(lane);
  const mouths = placesAlong(mainRoad).filter(({ name }) => name.endsWith(` of ${number}`));
  const count = mainRoad.samples.length;
  const metresTo = (one, other) => ((other.index - one.index) * direction + count) % count;
  const [out, back] = metresTo(mouths[0], mouths[1]) > metresTo(mouths[1], mouths[0]) ? mouths : mouths.toReversed();
  const byLane = ({ road }) => road === lane;
  return [...wayBetween(from, out.name, byLane), { road: mainRoad, from: out, to: back, direction, metres: metresTo(out, back) }, ...wayBetween(back.name, from, byLane)];
}

// Once all the way round the village and back to the same gate. A lane has to end on the main road at both ends for that.
export function wholeRound(from, direction) {
  const road = mainRoad;
  const { gate } = homes.get(from);
  if (gate.road !== road) return roundFromLane(from, gate.road, direction);
  const { index } = nearestOnRoad(road, gate.x, gate.z);
  const place = { name: from, index };
  return [{ road, from: place, to: place, direction, metres: road.samples.length }];
}

// Stretches of the same road in the same direction become one.
function joined(way) {
  return way.reduce((legs, { road, from, direction, metres }) => {
    const last = legs.at(-1);
    if (last?.road === road && last.direction === direction) last.metres += metres;
    else legs.push({ road, from: from.index, direction, metres });
    return legs;
  }, []);
}

class Polyline {
  constructor(points) {
    this.points = points;
    this.at = [0];
    for (let i = 1; i < points.length; i++) this.at.push(this.at[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z));
    this.length = this.at.at(-1);
  }

  indexAt(metres) {
    const { at } = this;
    let [low, high] = [0, at.length - 2];
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (at[middle] <= metres) low = middle;
      else high = middle - 1;
    }
    return low;
  }

  shareAt(metres, i) {
    return clamp((metres - this.at[i]) / Math.max(1e-6, this.at[i + 1] - this.at[i]), 0, 1);
  }

  pointAt(metres) {
    const i = this.indexAt(metres);
    const [a, b, share] = [this.points[i], this.points[i + 1], this.shareAt(metres, i)];
    return { x: lerp(a.x, b.x, share), z: lerp(a.z, b.z, share) };
  }
}

// A line along the right-hand side of the road, metre by metre: the middle of the lane, unless keepsRight says otherwise.
function laneOf({ road, from, direction, metres }, keepsRight = KEEPS_RIGHT) {
  const { samples, closed } = road;
  const count = samples.length;
  const at = (i) => samples[closed ? ((i % count) + count) % count : clamp(i, 0, count - 1)];
  const aside = keepsRight[road.kind];
  return Array.from({ length: metres + 1 }, (_, k) => {
    const i = from + k * direction;
    const [before, after] = [at(i - direction), at(i + direction)];
    const length = Math.hypot(after.x - before.x, after.z - before.z) || 1;
    return { x: at(i).x - ((after.z - before.z) / length) * aside, z: at(i).z + ((after.x - before.x) / length) * aside };
  });
}

// A bend from the end of one line to the start of the next, round the corner where the two would meet.
function bend(a, b) {
  const [p, q] = [a.at(-1), b[0]];
  const [before, after] = [a.at(-2), b[1]];
  const [ux, uz, vx, vz] = [p.x - before.x, p.z - before.z, after.x - q.x, after.z - q.z];
  const cross = ux * vz - uz * vx;
  const reach = Math.hypot(q.x - p.x, q.z - p.z);
  const along = Math.abs(cross) < 1e-3 ? 0 : ((q.x - p.x) * vz - (q.z - p.z) * vx) / cross;
  const unit = Math.hypot(ux, uz) || 1;
  const metres = along * unit > 0 && along * unit < reach ? along * unit : reach / 2;
  const corner = { x: p.x + (ux / unit) * metres, z: p.z + (uz / unit) * metres };
  const steps = Math.max(2, Math.round(reach));
  return Array.from({ length: steps - 1 }, (_, i) => {
    const t = (i + 1) / steps;
    const [k0, k1, k2] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
    return { x: k0 * p.x + k1 * corner.x + k2 * q.x, z: k0 * p.z + k1 * corner.z + k2 * q.z };
  });
}

// Points at about a metre from each other, so that every part of a line counts the same when it is smoothed.
function evenly(points) {
  const line = new Polyline(points);
  const count = Math.round(line.length);
  return Array.from({ length: count + 1 }, (_, i) => line.pointAt((i / count) * line.length));
}

// Nobody turns a wheel all at once.
function smoothed(points) {
  let line = evenly(points);
  for (let i = 0; i < SMOOTHED; i++) line = line.map((p, k) => (k < 1 || k > line.length - 2 ? p : { x: (line[k - 1].x + 2 * p.x + line[k + 1].x) / 4, z: (line[k - 1].z + 2 * p.z + line[k + 1].z) / 4 }));
  return line;
}

const connected = (lines) => smoothed(lines.reduce((whole, line) => (whole.length ? [...whole, ...bend(whole, line), ...line] : line), []));

// From the gate into the yard, to where a guest parks.
function drivewayOf({ id, gate, yard }) {
  const beyond = PARKED_BEYOND_YARD[id] ?? PARKED_BEYOND_YARD.usually;
  const length = Math.hypot(yard.x - gate.x, yard.z - gate.z);
  const [tx, tz] = [(yard.x - gate.x) / length, (yard.z - gate.z) / length];
  const count = Math.round(length + beyond);
  return Array.from({ length: count + 1 }, (_, i) => ({ x: gate.x + tx * i, z: gate.z + tz * i }));
}

// A line to drive along, with the speed at which each metre of it can be taken by somebody who takes bends and brakes so hard, in m/s².
export class Track extends Polyline {
  constructor(points, manner = UNHURRIED) {
    super(points);
    this.fastest = this.speeds(manner);
  }

  speeds({ sideways, brakes }) {
    const { points, at } = this;
    const reach = 3;
    const fastest = points.map((p, i) => {
      const [a, b] = [points[Math.max(0, i - reach)], points[Math.min(points.length - 1, i + reach)]];
      const [ux, uz, vx, vz] = [p.x - a.x, p.z - a.z, b.x - p.x, b.z - p.z];
      const turn = Math.abs(Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz));
      const run = (Math.hypot(ux, uz) + Math.hypot(vx, vz)) / 2;
      return turn < 1e-3 || run < 1e-3 ? FASTEST : Math.min(FASTEST, Math.sqrt((sideways * run) / turn));
    });
    fastest[fastest.length - 1] = 0;
    for (let i = fastest.length - 2; i >= 0; i--) fastest[i] = Math.min(fastest[i], Math.sqrt(fastest[i + 1] ** 2 + 2 * brakes * (at[i + 1] - at[i])));
    return fastest;
  }

  // Where one is after so many metres, which way that points, and how fast one may be there.
  pose(metres) {
    const i = this.indexAt(clamp(metres, 0, this.length));
    const [a, b] = [this.points[i], this.points[i + 1]];
    const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { ...this.pointAt(metres), tx: (b.x - a.x) / length, tz: (b.z - a.z) / length, fastest: lerp(this.fastest[i], this.fastest[i + 1], this.shareAt(metres, i)) };
  }
}

// Backwards out of the yard and round the corner, until the car stands in its lane and can drive off forwards.
export function trackOutOf(id, way) {
  const [first] = joined(way);
  const { index } = nearestOnRoad(first.road, homes.get(id).gate.x, homes.get(id).gate.z);
  const lane = laneOf({ ...first, from: index - first.direction * BACKS_OUT, metres: BACKS_OUT }).reverse();
  const driveway = drivewayOf(homes.get(id)).reverse();
  return new Track(connected([driveway.slice(0, -CORNER), lane.slice(CORNER - 1)]));
}

// By road, and to the end of the driveway if somebody lives there. from: where the car stands now, as a point and the way it faces.
export function trackAlong(way, to, from) {
  const legs = joined(way);
  const lines = legs.map((leg) => laneOf(leg));
  const start = lines[0];
  const passed = start.findIndex((p) => (p.x - from.x) * from.tx + (p.z - from.z) * from.tz > 2.5);
  lines[0] = [{ x: from.x, z: from.z }, { x: from.x + from.tx, z: from.z + from.tz }];
  lines.splice(1, 0, start.slice(Math.max(0, passed)));
  for (let i = 1; i < lines.length - 1; i++) lines[i] = lines[i].slice(0, -CORNER);
  for (let i = 2; i < lines.length; i++) lines[i] = lines[i].slice(CORNER);
  const last = lines.pop();
  return new Track(connected([...lines, last.slice(0, -CORNER), drivewayOf(homes.get(to)).slice(CORNER)]));
}

// On from somewhere along the main road to a house, by somebody who comes too fast to turn in at once and does not turn round.
export function trackOnwards(from, direction, to) {
  const { index } = nearestOnRoad(mainRoad, from.x, from.z);
  const count = mainRoad.samples.length;
  const metresTo = (place) => ((((place.index - index) * direction - CANNOT_TURN_IN_WITHIN) % count) + count) % count + CANNOT_TURN_IN_WITHIN;
  const next = placesAlong(mainRoad).reduce((best, place) => (metresTo(place) < metresTo(best) ? place : best));
  const there = { road: mainRoad, from: { index }, to: next, direction, metres: metresTo(next) };
  return trackAlong([there, ...wayBetween(next.name, to, (one) => one.road !== mainRoad || one.direction === direction)], to, from);
}

// Along the right-hand lane of the main road from one metre of it, as far and as fast as asked for.
export const trackRound = (from, direction, metres, manner) => new Track(smoothed(laneOf({ road: mainRoad, from, direction, metres })), manner);

// From place to place and back to the first, over and over. The first place has to lie on a road that is driven straight past it.
export function closedRound(places, keepsRight) {
  const way = places.flatMap((from, i) => wayBetween(from, places[(i + 1) % places.length]));
  const legs = joined(way);
  const lines = legs.map((leg) => laneOf(leg, keepsRight));
  return new Track(connected(lines.map((line, i) => line.slice(i ? CORNER : 0, i < lines.length - 1 ? -CORNER : undefined))));
}

export const lengthOf = (way) => way.reduce((sum, { metres }) => sum + metres, 0);
export const parkedAt = (id) => {
  const line = drivewayOf(homes.get(id));
  const [a, b] = line.slice(-2);
  return { x: b.x, z: b.z, tx: b.x - a.x, tz: b.z - a.z };
};
