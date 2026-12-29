import { obstacles } from './layout.js';

// What the car can knock down. Each has the bits it falls into, what it stood in the way with, and whose it was.
export const breakables = [];

export function breakable(kit, { kind, house = null, signs = [] }, build) {
  const from = obstacles.length;
  const bits = kit.asPiece(build);
  const solids = obstacles.slice(from);
  const piece = { kind, house, bits, solids, signs, isBroken: false };
  for (const solid of solids) solid.breaks = piece;
  breakables.push(piece);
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
