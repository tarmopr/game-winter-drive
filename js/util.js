export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const damp = (current, target, rate, dt) => lerp(current, target, 1 - Math.exp(-rate * dt));

// A smooth line through a handful of points, each of them [where, how much].
export function smoothLine(points, z) {
  const i = clamp(points.findIndex(([at]) => at > z) - 1, 0, points.length - 2);
  const last = z >= points.at(-1)[0] ? points.length - 2 : i;
  const [[z0, v0], [z1, v1]] = [points[last], points[last + 1]];
  const slope = (k) => {
    const [before, after] = [points[Math.max(0, k - 1)], points[Math.min(points.length - 1, k + 1)]];
    return (after[1] - before[1]) / (after[0] - before[0]);
  };
  const t = clamp((z - z0) / (z1 - z0), 0, 1);
  const length = z1 - z0;
  return (2 * t ** 3 - 3 * t ** 2 + 1) * v0 + (t ** 3 - 2 * t ** 2 + t) * length * slope(last) + (3 * t ** 2 - 2 * t ** 3) * v1 + (t ** 3 - t ** 2) * length * slope(last + 1);
}

export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export const shuffled = (items) => items.map((item) => ({ item, order: Math.random() })).sort((a, b) => a.order - b.order).map(({ item }) => item);

export function makeRandom(seed) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (lo, hi) => lo + (hi - lo) * next();
  next.pick = (list) => list[Math.floor(next() * list.length)];
  next.sign = () => (next() < 0.5 ? -1 : 1);
  return next;
}

function latticeHash(ix, iy) {
  let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function valueNoise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = latticeHash(ix, iy);
  const b = latticeHash(ix + 1, iy);
  const c = latticeHash(ix, iy + 1);
  const d = latticeHash(ix + 1, iy + 1);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uy) * 2 - 1;
}

export function fbm(x, y, octaves = 4) {
  let sum = 0;
  let amplitude = 0.5;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise(x, y) * amplitude;
    const rx = x * 1.6 + y * 1.2 + 17.3;
    y = -x * 1.2 + y * 1.6 + 9.1;
    x = rx;
    amplitude *= 0.5;
  }
  return sum;
}
