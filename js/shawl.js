import { Figure, v3, ellipsoid, taperedCapsule, blend, mix3, step01 } from './sculpt.js';

const stripe = (at) => step01(0.62, 0.86, Math.sin(at * 78)) * 0.55;
const checked = ([light, dark]) => (p) => mix3(light, dark, Math.max(stripe(p.x + 0.4 * p.z), stripe(p.y * 1.1)));

// Checked and as large as a blanket, as it was worn over the coat in grandmother's day. colours: the cloth and its checks.
export function bigShawl(colours) {
  const drape = blend(0.08, ...[-1, 1].map((s) => taperedCapsule(v3(s * 0.045, 0.565, -0.004), v3(s * 0.185, 0.490, -0.004), 0.080, 0.088)), ellipsoid(0, 0.440, 0.010, 0.190, 0.140, 0.160));
  const hem = (p) => 0.345 - 0.32 * Math.max(0, 0.16 - Math.abs(p.x)) + 0.008 * Math.sin(Math.atan2(p.x, p.z) * 16);
  const folds = (p) => 0.006 * Math.sin(Math.atan2(p.x, p.z) * 11) * step01(0.56, 0.42, p.y);
  return new Figure().sculpt(v3(0, 0.490, 0), (p) => Math.max(drape(p) - folds(p), hem(p) - p.y), checked(colours), { across: 150, down: 80, reach: 0.4 });
}

// What hangs down over an arm and goes wherever the arm goes.
export function shawlEnd(side, colours) {
  const over = taperedCapsule(v3(-side * 0.012, 0.004, 0), v3(side * 0.010, -0.170, 0.004), 0.087, 0.084);
  const around = (p) => Math.atan2(p.x * side, p.z);
  const hem = (p) => -0.165 - 0.050 * Math.cos(around(p) - 2.0);
  const fringe = (p) => 0.016 * Math.abs(Math.sin(around(p) * 14));
  const cloth = checked(colours);
  const colour = (p) => (p.y < hem(p) + 0.018 ? colours[1] : cloth(p));
  return new Figure().sculpt(v3(0, -0.08, 0), (p) => Math.max(over(p) - 0.005 * Math.sin(around(p) * 6) * step01(-0.02, -0.14, p.y), hem(p) - fringe(p) - p.y), colour, { across: 90, down: 60, reach: 0.4 });
}
