import { obstacles } from './layout.js';
import { Shattering } from './shattering.js';
import { STRENGTHS } from './strengths.js';

// What a car can bring down. Each knows how it comes down, what it stood in the way with, how much it takes, and whose it was.
export const breakables = [];

export function addBreakable({ kind, house = null, strength = STRENGTHS[kind], solids, body }) {
  const piece = { kind, house, strength, solids, body, isBroken: false };
  for (const solid of solids) solid.breaks = piece;
  breakables.push(piece);
  return piece;
}

// backedBy: the wall behind it, as a point and the way it faces.
export function breakable(kit, { kind, house, signs = [], backedBy }, build) {
  const from = obstacles.length;
  const bits = kit.asPiece(build);
  return addBreakable({ kind, house, solids: obstacles.slice(from), body: new Shattering(bits, signs, { kind, backedBy }) });
}

export function solidBox(kit, x, z, halfX, halfZ, kind = 'house') {
  const centre = kit.toWorld(x, 0, z);
  const along = kit.directionToWorld(1, 0, 0);
  obstacles.push({ box: true, x: centre.x, z: centre.z, yaw: Math.atan2(-along.z, along.x), hx: halfX, hz: halfZ, kind });
}

export function solidPost(kit, x, z, radius, kind = 'pole') {
  const centre = kit.toWorld(x, 0, z);
  obstacles.push({ x: centre.x, z: centre.z, r: radius, kind });
}

export function distanceToObstacle(o, x, z) {
  if (!o.box) return Math.hypot(x - o.x, z - o.z) - o.r;
  const cos = Math.cos(o.yaw);
  const sin = Math.sin(o.yaw);
  const outX = Math.abs((x - o.x) * cos - (z - o.z) * sin) - o.hx;
  const outZ = Math.abs((x - o.x) * sin + (z - o.z) * cos) - o.hz;
  return Math.hypot(Math.max(outX, 0), Math.max(outZ, 0)) + Math.min(Math.max(outX, outZ), 0);
}

// Room for whoever holds the camera, and nothing in the first half of the way to what it looks at.
export function isClearView(grid, from, to, { room, inTheWay }) {
  const roomAt = (share) => {
    const [atX, atZ] = [from.x + (to.x - from.x) * share, from.z + (to.z - from.z) * share];
    return Math.min(...grid.near(atX, atZ).map((one) => distanceToObstacle(one, atX, atZ)));
  };
  return roomAt(0) > room && [0.2, 0.35, 0.5].every((share) => roomAt(share) > inTheWay);
}

const reachOf = (o) => (o.box ? o.hx + o.hz : o.r);

// Most things are too far away to be worth measuring.
const isApart = (o, x, z, room) => Math.abs(o.x - x) > room + reachOf(o) || Math.abs(o.z - z) > room + reachOf(o) || distanceToObstacle(o, x, z) > room;

// Whether nothing stands within room of a place.
export const isClearAt = (x, z, room, among = obstacles) => among.every((o) => isApart(o, x, z, room));

export const isClearButForBrush = (x, z, room) => obstacles.every((o) => o.kind === 'brush' || isApart(o, x, z, room));
