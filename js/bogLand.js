import { clamp, lerp, smoothstep, valueNoise } from './util.js';

// A raised bog: a dome of moss that has grown a millimetre a year since the ice went, with pools in rings round its top.
export const BOG = { x: -226, z: -8, rx: 40, rz: 50, level: 5.1, dome: 1.5 };
const SCALE = (BOG.rx + BOG.rz) / 2;
const MERGES_OVER = 26;
const ENDS_BEFORE = BOG.x + BOG.rx * 1.2 + MERGES_OVER;

// Where on its ring each pool lies: degrees round the top, how far out, half its length along the ring and half its width, in metres.
const RINGS = [
  { id: 'eye', degrees: 184, out: 0.115, along: 5.2, across: 2.9 },
  { degrees: 25, out: 0.44, along: 3.7, across: 2.3 },
  { degrees: 271, out: 0.50, along: 6.4, across: 2.9 },
  { degrees: 86, out: 0.53, along: 6.2, across: 2.8 },
  { degrees: 131, out: 0.33, along: 6.0, across: 2.7 },
  { degrees: 232, out: 0.36, along: 6.5, across: 2.6 },
  { degrees: 180, out: 0.47, along: 12.5, across: 3.6 },
  { degrees: 128, out: 0.60, along: 7.5, across: 2.8 },
  { degrees: 232, out: 0.62, along: 8.5, across: 3.0 },
  { degrees: 200, out: 0.74, along: 9.5, across: 3.1 },
  { degrees: 155, out: 0.78, along: 9.5, across: 3.1 },
  { degrees: 106, out: 0.79, along: 7.5, across: 2.6 },
  { degrees: 268, out: 0.80, along: 7.0, across: 2.5 },
  { degrees: 8, out: 0.80, along: 9.0, across: 2.6 },
];
const FREEBOARD = 0.24;
const BELOW_ICE = 0.34;

const domeAt = (out) => BOG.level + BOG.dome * (1 - Math.min(1, out) ** 2);

export const POOLS = RINGS.map(({ id, degrees, out, along, across }) => {
  const turn = (degrees * Math.PI) / 180;
  return { id, turn, out, along, across, x: BOG.x + Math.cos(turn) * out * BOG.rx, z: BOG.z + Math.sin(turn) * out * BOG.rz, level: domeAt(out) - FREEBOARD };
});

const outAt = (x, z) => Math.hypot((x - BOG.x) / BOG.rx, (z - BOG.z) / BOG.rz);

export function bogDistance(x, z) {
  if (x > ENDS_BEFORE) return Infinity;
  const turn = Math.atan2((z - BOG.z) / BOG.rz, (x - BOG.x) / BOG.rx);
  return (outAt(x, z) / (1 + 0.07 * Math.sin(turn * 3 + 0.4) + 0.05 * Math.sin(turn * 5 + 1.9)) - 1) * SCALE;
}

function distanceTo(pool, x, z) {
  const [across, down] = [(x - BOG.x) / BOG.rx, (z - BOG.z) / BOG.rz];
  const turned = Math.atan2(down, across) - pool.turn;
  const along = Math.atan2(Math.sin(turned), Math.cos(turned)) * pool.out * SCALE;
  const out = (Math.hypot(across, down) - pool.out) * SCALE;
  const shore = 0.20 * valueNoise(x / 3.7 + 5, z / 3.7) + 0.07 * valueNoise(x / 1.1, z / 1.1 + 8);
  return (Math.hypot(along / pool.along, out / pool.across) + shore - 1) * pool.across;
}

// The nearest pool, and how far it is to its shore. Below zero is on the ice.
export function nearestPool(x, z) {
  let nearest = { pool: null, distance: Infinity };
  if (bogDistance(x, z) > 0) return nearest;
  for (const pool of POOLS) {
    if (Math.abs(x - pool.x) > pool.along + 6 || Math.abs(z - pool.z) > pool.along + 6) continue;
    const distance = distanceTo(pool, x, z);
    if (distance < nearest.distance) nearest = { pool, distance };
  }
  return nearest;
}

// The shape of the land under everything that lies on it.
export function withBog(x, z, natural) {
  const beyond = bogDistance(x, z);
  if (beyond > MERGES_OVER) return natural;
  return lerp(domeAt(outAt(x, z)), natural, smoothstep(-3, MERGES_OVER, beyond));
}

// Tussocks and ridges, and the hollows where the pools have frozen. rough: how far from the road, between 0 and 1.
export function withTussocks(x, z, y, rough) {
  const beyond = bogDistance(x, z);
  if (beyond > 0) return y;
  const tussock = clamp(valueNoise(x / 1.5 + 3, z / 1.5) + 0.1, 0, 1) * 0.34 + 0.07 * valueNoise(x / 0.6, z / 0.6 + 7);
  const lumpy = y + tussock * rough * smoothstep(0, -6, beyond);
  const { pool, distance } = nearestPool(x, z);
  if (distance > 2.4) return lumpy;
  const shore = lerp(pool.level + 0.13, lumpy, smoothstep(0.1, 2.4, distance));
  return lerp(pool.level - BELOW_ICE, shore, smoothstep(-0.55, 0.25, distance));
}

// A place on the ice of a pool. along and across: from -1 at one shore to 1 at the other.
export function onPool({ turn, out, along: halfLength, across: halfWidth }, along, across) {
  const at = turn + (along * halfLength) / (out * SCALE);
  const reach = out + (across * halfWidth) / SCALE;
  return { x: BOG.x + Math.cos(at) * reach * BOG.rx, z: BOG.z + Math.sin(at) * reach * BOG.rz };
}
