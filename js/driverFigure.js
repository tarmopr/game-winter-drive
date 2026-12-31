import * as THREE from 'three';
import { valueNoise } from './util.js';
import { Figure, v3, ellipsoid, taperedCapsule, blend, mix3, step01 } from './sculpt.js';

const BEARD = [0.52, 0.49, 0.45];
export const KNIT = [0.58, 0.51, 0.40];
export const PATTERN = [0.36, 0.035, 0.03];
const COAT = [0.050, 0.085, 0.10];
export const TROUSERS = [0.045, 0.043, 0.048];
export const BOOT = [0.110, 0.060, 0.032];
export const SOLE = [0.018, 0.016, 0.015];

export function knittedHat(figure) {
  const ribs = (p, count, depth) => Math.cos(Math.atan2(p.x, p.z + 0.008) * count) * depth;
  const crown = ellipsoid(0, 0.040, -0.008, 0.089, 0.094, 0.103);
  figure.sculpt(v3(0, 0.055, -0.008), (p) => Math.max(crown(p) - ribs(p, 22, 0.0022), 0.036 - p.y), (p) => {
    const band = step01(0.074, 0.076, p.y) * step01(0.102, 0.100, p.y);
    const zigzag = Math.abs(((Math.atan2(p.x, p.z + 0.008) * 9) / Math.PI % 2 + 2) % 2 - 1) * 0.018 + 0.079;
    return mix3(KNIT, PATTERN, band * (Math.abs(p.y - zigzag) < 0.006 ? 1 : 0.0) + step01(0.103, 0.104, p.y) * step01(0.109, 0.108, p.y));
  }, { across: 176, down: 60, finerBy: 1 });
  const cuff = (p) => Math.hypot(Math.max(0, Math.abs(p.y - 0.044) - 0.016), Math.max(0, Math.hypot(p.x, (p.z + 0.008) * 0.86) - 0.089)) - 0.008;
  figure.sculpt(v3(0, 0.044, -0.008), (p) => cuff(p) - ribs(p, 30, 0.0022), KNIT, { across: 180, down: 26 });
  figure.sculpt(v3(0, 0.150, -0.010), (p) => ellipsoid(0, 0.150, -0.010, 0.030, 0.027, 0.030)(p) - valueNoise(p.x * 190 + 9, p.y * 190 + p.z * 230 + 30) * 0.010, PATTERN, { across: 40, down: 26 });
  return figure;
}

// What the driver wears when seen on foot.
export const DRIVER = { cloth: COAT, trim: PATTERN, scarf: [PATTERN, KNIT], trousers: TROUSERS, mitten: PATTERN, hat: 'knitted', beard: BEARD, length: 0.10 };

const quilting = (p) => Math.abs(Math.sin(p.y * 78)) * 0.006;

// The coat without its sleeves, and the scarf.
export function driverTorso() {
  const figure = new Figure();
  const torso = blend(0.06,
    ellipsoid(0, 0.86, -0.075, 0.180, 0.170, 0.105),
    ellipsoid(0.145, 0.945, -0.070, 0.070, 0.055, 0.070),
    ellipsoid(-0.145, 0.945, -0.070, 0.070, 0.055, 0.070));
  figure.sculpt(v3(0, 0.88, -0.072), (p) => torso(p) - quilting(p), COAT, { across: 60, down: 60 });
  const scarfColor = (p) => (Math.sin(Math.atan2(p.x, p.z + 0.06) * 14 + p.y * 60) > 0.55 ? KNIT : PATTERN);
  const wrap = (radius, tube, y, tilt) => figure.add(new THREE.TorusGeometry(radius, tube, 12, 60).rotateX(Math.PI / 2 + tilt).translate(0, y, -0.052), scarfColor);
  wrap(0.074, 0.027, 1.004, 0.12);
  wrap(0.066, 0.024, 1.034, -0.10);
  figure.sculpt(v3(0.060, 0.93, 0.030), blend(0.01, taperedCapsule(v3(0.045, 0.99, 0.020), v3(0.062, 0.86, 0.042), 0.022, 0.026)), scarfColor, { across: 16, down: 24 });
  return figure;
}

export function driverBody() {
  const figure = driverTorso();
  for (const s of [-1, 1]) {
    const elbow = v3(s * 0.225, 0.885, 0.08);
    const wrist = v3(s * 0.145, 0.955, 0.245);
    figure.sculpt(v3(s * 0.205, 0.915, 0.0), (p) => taperedCapsule(v3(s * 0.185, 0.945, -0.06), elbow, 0.052, 0.045)(p) - quilting(p), COAT, { across: 22, down: 26 });
    figure.sculpt(elbow.clone().lerp(wrist, 0.5), taperedCapsule(elbow, wrist, 0.044, 0.033), COAT, { across: 20, down: 24 });
    const mitten = blend(0.015, ellipsoid(s * 0.132, 0.972, 0.272, 0.028, 0.036, 0.030), ellipsoid(s * 0.112, 0.985, 0.258, 0.013, 0.020, 0.013));
    figure.sculpt(v3(s * 0.132, 0.972, 0.272), mitten, PATTERN, { across: 24, down: 18 });
  }
  return figure;
}

// Sitting on a cushion, with both boots on the floor by the pedals.
export function driverLegs() {
  const figure = new Figure();
  const seat = blend(0.05, ellipsoid(0, 0.695, -0.085, 0.165, 0.090, 0.115), ellipsoid(0, 0.660, -0.040, 0.150, 0.070, 0.110));
  figure.sculpt(v3(0, 0.69, -0.07), seat, COAT, { across: 36, down: 26 });
  for (const s of [-1, 1]) {
    const [hip, knee, ankle] = [v3(s * 0.085, 0.665, -0.05), v3(s * 0.125, 0.655, 0.340), v3(s * 0.120, 0.265, 0.385)];
    figure.sculpt(hip.clone().lerp(knee, 0.5), taperedCapsule(hip, knee, 0.082, 0.063), TROUSERS, { across: 24, down: 24, reach: 0.4 });
    figure.sculpt(knee.clone().lerp(ankle, 0.45), taperedCapsule(knee, ankle, 0.063, 0.048), TROUSERS, { across: 20, down: 26, reach: 0.4 });
    const boot = blend(0.03, taperedCapsule(ankle.clone().setY(0.34), ankle, 0.060, 0.056), ellipsoid(ankle.x, 0.195, ankle.z + 0.075, 0.050, 0.045, 0.115));
    figure.sculpt(v3(ankle.x, 0.235, ankle.z + 0.03), (p) => Math.max(boot(p), 0.152 - p.y), (p) => (p.y < 0.172 ? SOLE : BOOT), { across: 28, down: 26, reach: 0.4 });
  }
  return figure;
}
