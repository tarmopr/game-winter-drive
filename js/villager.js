import * as THREE from 'three';
import { valueNoise, clamp, damp, lerp, wrapAngle } from './util.js';
import { shavenFace, beardedFace } from './occupants.js';
import { knittedHat } from './driverFigure.js';
import { portrait, Expression } from './portraits.js';
import { Figure, v3, ellipsoid, taperedCapsule, blend, mix3, step01 } from './sculpt.js';

export const SKIN = [0.52, 0.29, 0.20];
const GREY_HAIR = [0.40, 0.38, 0.35];
const CORNER = { width: 0.066, top: -0.050, length: 0.112 };
const CREASE = [0.03, 0.02, 0.03];
const BAND_WIDTH = 0.010;
const RUBBER = [0.020, 0.019, 0.020];
const HIP_HEIGHT = 0.90;
const HEAD_AT = v3(0, 0.735, 0.012);
const BARE_HEAD_AT = v3(0, 0.722, 0.016);
const LARGER_HEAD = 1.12;
const SHOULDER = v3(0.205, 0.500, -0.005);
const THIGH = 0.42;
const SHIN = 0.42;
const TO_SOLE = SHIN + 0.05;
const UPPER_ARM = 0.27;
const FOREARM = 0.25;
const TO_PALM = FOREARM + 0.055;
const STRIDE = 1.1;
const REACH = v3(0, 0, 0);

export const AT_EASE = { sit: 0, lean: 0, nod: 0, turn: 0, tilt: 0, knees: 0, apart: 0, arms: [{ forward: 0.06, out: 0.10, bend: 0.22 }, { forward: 0.06, out: 0.10, bend: 0.22 }] };

const ball = ({ x, y, z }, radius) => ellipsoid(x, y, z, radius, radius, radius);

// Where one touches a coat from outside. turn: from the front, round to the left.
function onSurface(shape, turn, y) {
  const ray = v3(Math.sin(turn), 0, Math.cos(turn));
  let out = 0.5;
  for (let i = 0; i < 24; i++) out -= shape(v3(ray.x * out, y, ray.z * out)) * 0.8;
  return ray.multiplyScalar(out).setY(y);
}

export function coat({ cloth, trim, belly = 0, length = 0.34, isStriped = false, isFurTrimmed = false, isShaggy = false, collar = null, buttons = null }) {
  const flat = 1.28;
  const body = blend(0.09,
    ellipsoid(0, 0.40, 0, 0.205, 0.180, 0.170),
    ellipsoid(0, 0.18, 0.02 * flat, 0.190 + belly * 0.55, 0.20, 0.175 + belly),
    taperedCapsule(v3(0, 0.20, 0), v3(0, -length, 0), 0.185 + belly * 0.4, 0.232 + belly * 0.2),
    ellipsoid(0.175, 0.500, 0, 0.074, 0.062, 0.085),
    ellipsoid(-0.175, 0.500, 0, 0.074, 0.062, 0.085),
    taperedCapsule(v3(0, 0.52, 0), v3(0, 0.620, 0.01), 0.085, 0.070));
  const shag = (p) => valueNoise(p.x * 48 + 40, p.y * 26 + p.z * 48 + 40) * 0.030;
  const folds = (p) => isShaggy ? shag(p) : 0.004 * Math.sin(Math.atan2(p.x, p.z) * 9) * step01(0.05, -length, p.y);
  const shape = (p) => Math.max(body(v3(p.x, p.y, p.z * flat)) / flat - folds(p), -length - p.y);
  const isTrim = (p) => !isFurTrimmed && (p.y < -length + 0.075 || (Math.abs(p.x) < 0.030 && p.z > 0.05 && p.y < 0.52));
  const stripes = (p) => (Math.sin(p.y * 62) > 0.55 ? trim : cloth);
  const figure = new Figure().sculpt(v3(0, 0.12, 0), shape, (p) => (isStriped ? stripes(p) : isTrim(p) ? trim : cloth), isShaggy ? { across: 120, down: 120, reach: 0.9 } : { across: 56, down: 60, reach: 0.9 });
  if (collar) turnUpCollar(figure, shape, collar);
  if (buttons) for (const y of [0.42, 0.29, 0.16, 0.03]) for (const turn of [-0.36, 0.36]) figure.sculpt(onSurface(shape, turn, y), ball(onSurface(shape, turn, y), 0.0125), buttons, { across: 10, down: 8, reach: 0.03 });
  return isFurTrimmed ? trimWithFur(figure, shape, trim, length) : figure;
}

// Whoever has no scarf keeps the wind out some other way: high at the nape, open under the chin.
function turnUpCollar(figure, shape, colour) {
  const belowFoot = (p) => Math.max(0, 0.565 - 0.32 * p.z - p.y);
  const flare = (p) => 0.013 + 0.10 * Math.max(0, p.y - 0.57) - 0.9 * belowFoot(p);
  const rim = (p) => p.y - 0.640 + 0.20 * p.z;
  const opening = (p) => (p.z > 0 ? 0.010 + 0.55 * Math.max(0, p.y - 0.535) - Math.abs(p.x) : -1);
  figure.sculpt(v3(0, 0.590, -0.010), (p) => Math.max(shape(p) - flare(p), rim(p), opening(p)), colour, { across: 56, down: 30, reach: 0.3 });
}

// Fur runs round the hem and up the front, and a belt holds the belly.
function trimWithFur(figure, shape, fur, length) {
  const fluff = (p) => valueNoise(p.x * 75 + 40, p.y * 75 + p.z * 75 + 40) * 0.016;
  const surfaceAt = (turn, y) => onSurface(shape, turn, y);
  const beads = 26;
  if (length > 0) {
    const hem = Array.from({ length: beads }, (_, i) => surfaceAt((i / beads) * Math.PI * 2, -length + 0.03));
    hem.forEach((at, i) => {
      const next = hem[(i + 1) % beads];
      const roll = taperedCapsule(at, next, 0.034, 0.034);
      figure.sculpt(at.clone().lerp(next, 0.5), (p) => roll(p) - fluff(p), fur, { across: 14, down: 12, reach: 0.12 });
    });
  }
  const front = Array.from({ length: 14 }, (_, i) => surfaceAt(0, lerp(-length + 0.04, 0.54, i / 13)));
  front.slice(1).forEach((at, i) => {
    const roll = taperedCapsule(front[i], at, 0.030, 0.030);
    figure.sculpt(at.clone().lerp(front[i], 0.5), (p) => roll(p) - fluff(p), fur, { across: 16, down: 14, reach: 0.12 });
  });
  const waist = 0.17;
  const strap = (p) => Math.max(shape(p) - 0.011, Math.abs(p.y - waist) - 0.026);
  figure.sculpt(v3(0, waist, 0), strap, [0.012, 0.011, 0.011], { across: 60, down: 40, reach: 0.5, finerBy: 1 });
  const buckle = surfaceAt(0, waist);
  return figure.add(new THREE.TorusGeometry(0.036, 0.008, 6, 4).rotateZ(Math.PI / 4).translate(0, waist, buckle.z + 0.036), [0.70, 0.48, 0.12]);
}

const cornerWidthAt = (down) => CORNER.width * (1 - down ** 1.5) ** 0.85;

function isCornerHem({ x, y }) {
  const down = clamp((CORNER.top - y) / CORNER.length, 0, 1);
  return down > 0.92 || Math.abs(x) > 0.9 * cornerWidthAt(down);
}

// The corner of a kerchief that hangs down the neck.
function hangingCorner() {
  const sheet = new THREE.PlaneGeometry(2, 1, 14, 11);
  const { position } = sheet.attributes;
  for (let i = 0; i < position.count; i++) {
    const [across, down] = [position.getX(i), 0.5 - position.getY(i)];
    const fold = 0.0035 * Math.cos(across * 6) * down;
    position.setXYZ(i, -across * cornerWidthAt(down), CORNER.top - CORNER.length * down, -0.100 - 0.030 * down + 0.020 * across ** 2 - fold);
  }
  sheet.computeVertexNormals();
  return sheet;
}

export const HATS = {
  none: (figure) => figure,
  knitted: knittedHat,
  beanie: (figure, { hat, hatBand }) => {
    const ribs = (p) => Math.cos(Math.atan2(p.x, p.z) * 24) * 0.0025;
    const dome = ellipsoid(0, 0.040, -0.008, 0.088, 0.100, 0.102);
    return figure
      .sculpt(v3(0, 0.055, -0.008), (p) => Math.max(dome(p) - ribs(p), 0.030 - p.y), (p) => (p.y < 0.062 ? hatBand : hat), { across: 120, down: 50 })
      .sculpt(v3(0, 0.150, -0.010), (p) => ellipsoid(0, 0.150, -0.010, 0.028, 0.025, 0.028)(p) - valueNoise(p.x * 190 + 9, p.y * 190 + p.z * 230 + 30) * 0.010, hatBand, { across: 34, down: 22 });
  },
  ushanka: (figure, { hat, hatBand }) => {
    const fur = (p) => valueNoise(p.x * 150 + 40, p.y * 130 + p.z * 140 + 40) * 0.008;
    const crown = ellipsoid(0, 0.065, -0.008, 0.088, 0.070, 0.100);
    figure.sculpt(v3(0, 0.070, -0.008), (p) => Math.max(crown(p), 0.030 - p.y), hat, { across: 50, down: 34 });
    const brim = (p) => Math.hypot(Math.max(0, Math.abs(p.y - 0.062) - 0.022), Math.hypot(p.x, (p.z + 0.008) * 0.87) - 0.090) - 0.015;
    figure.sculpt(v3(0, 0.062, -0.008), (p) => brim(p) - fur(p), hatBand, { across: 110, down: 32 });
    for (const s of [-1, 1]) {
      const flap = blend(0.02, ellipsoid(s * 0.083, 0.005, -0.020, 0.020, 0.052, 0.052), ellipsoid(s * 0.081, -0.048, -0.014, 0.016, 0.030, 0.036));
      figure.sculpt(v3(s * 0.082, -0.010, -0.018), (p) => flap(p) - fur(p), hatBand, { across: 30, down: 30 });
    }
    const neckFlap = blend(0.02, ellipsoid(0, 0.020, -0.080, 0.086, 0.036, 0.033), ellipsoid(0, -0.024, -0.076, 0.080, 0.032, 0.033));
    return figure.sculpt(v3(0, 0, -0.080), (p) => neckFlap(p) - fur(p), hatBand, { across: 40, down: 24 });
  },
  kerchief: (figure, { hat, hatBand, hair, scarf }) => {
    const cloth = blend(0.035,
      ellipsoid(0, 0.012, -0.012, 0.087, 0.106, 0.102),
      ellipsoid(0, -0.075, -0.052, 0.070, 0.055, 0.046),
      ellipsoid(0, -0.092, 0.018, 0.050, 0.026, 0.050),
      ...[-1, 1].map((s) => ellipsoid(s * 0.071, -0.002, -0.012, 0.021, 0.042, 0.040)));
    const gathersUnderChin = (p) => 0.0035 * Math.sin(Math.atan2(p.x, p.y + 0.105) * 15) * step01(0.13, 0.02, Math.hypot(p.x, p.y + 0.105)) * step01(-0.10, 0.02, p.z);
    const fold = (p) => Math.cos(Math.atan2(p.x, -p.z - 0.05 - 0.3 * p.y) * 9 + 14 * p.y) * step01(0.10, 0.02, p.y) * step01(0.05, -0.02, p.z);
    const creases = (p) => 0.0022 * fold(p);
    const face = ellipsoid(0, -0.022, 0.115, 0.074, 0.094, 0.112);
    const fringe = ellipsoid(0, 0.052, 0.022, 0.068, 0.034, 0.072);
    figure.sculpt(v3(0, 0.052, 0.022), (p) => fringe(p) + 0.002 * Math.sin(p.x * 420), hair, { across: 60, down: 24 });
    const roundTheFace = (p) => Math.abs(face(p) - 0.034);
    const roundTheCorner = (p) => (face(p) > 0.034 ? 0.75 * Math.abs(p.y + 0.050 - 0.9 * Math.abs(p.x)) : Infinity);
    const band = (p) => step01(1.4, 0.6, Math.min(roundTheFace(p), roundTheCorner(p)) / BAND_WIDTH);
    const printed = (p) => mix3(mix3(hat, CREASE, 0.16 * step01(-0.1, -1, fold(p))), hatBand, 0.8 * band(p));
    figure.sculpt(v3(0, -0.01, -0.03), (p) => Math.max(cloth(p) - gathersUnderChin(p) - creases(p), -face(p)), (p) => (face(p) < 0.0075 && p.z > 0.01 ? hatBand : printed(p)), { across: 84, down: 64 });
    if (!scarf) figure.add(hangingCorner(), (p) => (isCornerHem(p) ? hatBand : hat));
    const knot = v3(0, -0.119, 0.056);
    for (const s of [-1, 1]) figure.sculpt(knot.clone().add(v3(s * 0.016, -0.018, 0.006)), taperedCapsule(knot, knot.clone().add(v3(s * 0.034, -0.046, 0.014)), 0.007, 0.014), hat, { across: 10, down: 10, reach: 0.12 });
    return figure.sculpt(knot, ellipsoid(knot.x, knot.y, knot.z, 0.017, 0.013, 0.013), hat, { across: 12, down: 8, reach: 0.08 });
  },
  // Knotted at the nape, out of the way of whatever the hands are doing.
  headscarf: (figure, { hat, hatBand, hair }) => {
    const nape = v3(0, -0.062, -0.094);
    const skull = blend(0.03, ellipsoid(0, 0.022, -0.014, 0.085, 0.096, 0.099), ellipsoid(0, -0.040, -0.062, 0.058, 0.046, 0.048));
    const edge = (p) => p.y - 0.052 - 0.62 * p.z;
    const pulled = (p) => 0.0030 * Math.sin(Math.atan2(p.x, p.y - nape.y) * 13) * step01(0.15, 0.03, Math.hypot(p.x, p.y - nape.y)) * step01(0.0, -0.05, p.z);
    const fringe = blend(0.012, ellipsoid(0, 0.046, 0.016, 0.071, 0.040, 0.072), ...[-1, 1].map((s) => ellipsoid(s * 0.071, -0.006, 0.004, 0.011, 0.040, 0.022)));
    figure.sculpt(v3(0, 0.030, 0.014), (p) => fringe(p) + 0.0018 * Math.sin(p.x * 400), hair, { across: 64, down: 40 });
    const dotted = (p) => {
      const [u, w] = [Math.atan2(p.x, p.z) * 5.2, (p.y + 0.4) * 44].map((at) => at - Math.floor(at) - 0.5);
      return Math.hypot(u, w) < 0.17 ? 0.85 : 0;
    };
    figure.sculpt(v3(0, 0.01, -0.02), (p) => Math.max(skull(p) - pulled(p), -edge(p) - 0.028), (p) => mix3(hat, hatBand, Math.max(dotted(p), 0.9 * step01(-0.016, -0.022, edge(p)))), { across: 90, down: 70 });
    for (const s of [-1, 1]) figure.sculpt(nape.clone().add(v3(s * 0.020, -0.020, -0.010)), taperedCapsule(nape, nape.clone().add(v3(s * 0.036, -0.060, -0.012)), 0.007, 0.015), hat, { across: 10, down: 12, reach: 0.12 });
    return figure.sculpt(nape, ellipsoid(nape.x, nape.y, nape.z, 0.018, 0.014, 0.014), hat, { across: 12, down: 8, reach: 0.08 });
  },
  santa: (figure, { hat, hatBand }) => {
    const cone = blend(0.05, taperedCapsule(v3(0, 0.045, -0.006), v3(0, 0.140, -0.030), 0.088, 0.055), taperedCapsule(v3(0, 0.140, -0.030), v3(0.045, 0.190, -0.105), 0.052, 0.030), taperedCapsule(v3(0.045, 0.190, -0.105), v3(0.105, 0.110, -0.165), 0.029, 0.017));
    const fluff = (p) => valueNoise(p.x * 160 + 40, p.y * 160 + p.z * 140 + 40) * 0.009;
    const cuff = (p) => Math.hypot(Math.max(0, Math.abs(p.y - 0.046) - 0.013), Math.hypot(p.x, (p.z + 0.008) * 0.87) - 0.090) - 0.016;
    return figure
      .sculpt(v3(0.004, 0.110, -0.030), (p) => Math.max(cone(p), 0.034 - p.y), hat, { across: 60, down: 60 })
      .sculpt(v3(0, 0.046, -0.008), (p) => cuff(p) - fluff(p), hatBand, { across: 120, down: 30 })
      .sculpt(v3(0.110, 0.085, -0.172), (p) => ellipsoid(0.110, 0.085, -0.172, 0.032, 0.032, 0.032)(p) - fluff(p), hatBand, { across: 34, down: 24 });
  },
};

// A border as wide as the net is fine, so that it shows no steps.
const mixed = (from, to, inside) => from.map((value, i) => lerp(value, to[i], clamp(inside / 0.0035 + 0.5, 0, 1)));

// An open one of the seventies with goggles on it. The children were allowed to add the spots.
const STICKERS = [[0.55, 0.075, [0.75, 0.52, 0.06]], [0.95, 0.020, [0.10, 0.34, 0.16]], [1.45, 0.070, [0.08, 0.22, 0.50]], [-0.60, 0.030, [0.50, 0.10, 0.34]], [-1.10, 0.080, [0.62, 0.26, 0.05]], [-1.75, 0.030, [0.08, 0.30, 0.42]], [2.50, 0.050, [0.75, 0.52, 0.06]]];
HATS.helmet = (figure, { hat, hatBand, hair }) => {
  const RUBBER = [0.014, 0.014, 0.016];
  const shell = ellipsoid(0, 0.030, -0.014, 0.104, 0.118, 0.120);
  const opening = ellipsoid(0, -0.048, 0.125, 0.080, 0.112, 0.120);
  const strapAt = (p) => Math.abs(p.y - 0.062 - 0.22 * p.z);
  const sticker = (p) => STICKERS.find(([turn, y]) => Math.hypot(0.105 * (Math.atan2(p.x, p.z) - turn), p.y - y) < 0.0125);
  const painted = (p) => {
    const shellColour = mixed(sticker(p)?.[2] ?? hat, hatBand, 0.015 - Math.abs(p.x));
    return mixed(shellColour, RUBBER, Math.max(0.007 - opening(p), -0.048 - p.y, 0.0085 - strapAt(p)));
  };
  figure.sculpt(v3(0, -0.075, -0.075), ellipsoid(0, -0.075, -0.075, 0.062, 0.050, 0.030), hair, { across: 24, down: 18 });
  figure.sculpt(v3(0, 0.030, -0.030), (p) => Math.max(shell(p), -0.054 - p.y, -opening(p)), painted, { across: 110, down: 84 });
  for (const s of [-1, 1]) {
    const eye = v3(s * 0.034, 0.090, 0.094);
    const cup = ellipsoid(eye.x, eye.y, eye.z, 0.036, 0.026, 0.020);
    figure.sculpt(eye, cup, (p) => (Math.hypot((p.x - eye.x) / 0.027, (p.y - eye.y) / 0.018) < 1 && p.z > eye.z ? [0.42, 0.24, 0.05] : RUBBER), { across: 30, down: 22, reach: 0.12 });
    const buckle = v3(s * 0.082, -0.050, 0.012);
    figure.sculpt(buckle.clone().lerp(v3(0, -0.112, 0.050), 0.5), taperedCapsule(buckle, v3(0, -0.112, 0.050), 0.006, 0.006), RUBBER, { across: 10, down: 14, reach: 0.12 });
  }
  return figure;
};

// Tall grey felt with a coloured brim, against the heat.
HATS.felt = (figure, { hat, hatBand }) => {
  const crown = blend(0.03, taperedCapsule(v3(0, 0.080, -0.010), v3(0.010, 0.175, -0.030), 0.090, 0.050), ellipsoid(0, 0.056, -0.010, 0.124, 0.016, 0.130));
  const wool = (p) => valueNoise(p.x * 60 + 9, p.y * 60 + p.z * 50 + 9) * 0.0025;
  return figure.sculpt(v3(0, 0.100, -0.012), (p) => Math.max(crown(p), 0.044 - p.y) - wool(p), (p) => (Math.hypot(p.x, p.z + 0.010) > 0.116 ? hatBand : hat), { across: 60, down: 48 });
};

export function longBeard(figure, colour) {
  const flow = blend(0.05, ellipsoid(0, -0.080, 0.046, 0.088, 0.062, 0.054), ellipsoid(0, -0.160, 0.078, 0.112, 0.086, 0.050), taperedCapsule(v3(0, -0.18, 0.092), v3(0, -0.305, 0.122), 0.084, 0.024));
  // Any deeper between the strands, and the beard gets dark pits.
  const strands = (p) => Math.max(-0.3, valueNoise(p.x * 95 + 40, p.y * 22 + p.z * 40 + 40)) * 0.016;
  return figure.sculpt(v3(0, -0.145, 0.072), (p) => flow(p) - strands(p), colour, { across: 64, down: 44 });
}

export const sleeve = (length, from, to, colour) => new Figure().sculpt(v3(0, -length / 2, 0), taperedCapsule(v3(0, 0, 0), v3(0, -length, 0), from, to), colour, { across: 20, down: 28, reach: 0.4 });

function mittenOf(figure, side, colour) {
  const shape = blend(0.015, ellipsoid(0, -FOREARM - 0.045, 0, 0.036, 0.058, 0.044), ellipsoid(-side * 0.026, -FOREARM - 0.028, 0.026, 0.015, 0.028, 0.016));
  return figure.sculpt(v3(0, -FOREARM - 0.040, 0.004), shape, colour, { across: 26, down: 20 });
}

function wellington() {
  const boot = blend(0.03, taperedCapsule(v3(0, -0.10, 0), v3(0, -SHIN + 0.02, 0), 0.075, 0.062), ellipsoid(0, -SHIN - 0.005, 0.060, 0.058, 0.052, 0.120));
  return new Figure().sculpt(v3(0, -0.30, 0.012), (p) => Math.max(boot(p), -SHIN - 0.052 - p.y), RUBBER, { across: 24, down: 28, reach: 0.5 });
}

const palmOf = (figure, colour) => figure.sculpt(v3(0, -FOREARM - 0.040, 0), blend(0.012, taperedCapsule(v3(0, -FOREARM + 0.01, 0), v3(0, -FOREARM - 0.02, 0), 0.027, 0.026), ellipsoid(0, -FOREARM - 0.052, 0.002, 0.017, 0.040, 0.036)), colour, { across: 28, down: 24 });

// Fingers curl towards the front, ready to hold cards or a glass.
export function bareHand(figure, side, colour) {
  palmOf(figure, colour);
  for (const [i, along] of [-0.027, -0.009, 0.009, 0.026].entries()) {
    const reach = [0.030, 0.038, 0.040, 0.034][i];
    const knuckle = v3(0, -FOREARM - 0.084, along);
    const bend = v3(-side * 0.012, -FOREARM - 0.090 - reach * 0.75, along * 0.95);
    const tip = bend.clone().add(v3(-side * 0.021, -0.008, 0));
    const finger = blend(0.004, taperedCapsule(knuckle, bend, 0.0092, 0.0084), taperedCapsule(bend, tip, 0.0084, 0.0072));
    figure.sculpt(bend, finger, colour, { across: 14, down: 16, reach: 0.12 });
  }
  const thumb = taperedCapsule(v3(-side * 0.012, -FOREARM - 0.030, 0.028), v3(-side * 0.026, -FOREARM - 0.082, 0.050), 0.0115, 0.0088);
  return figure.sculpt(v3(-side * 0.019, -FOREARM - 0.056, 0.039), thumb, colour, { across: 14, down: 16, reach: 0.12 });
}

// Closed round a handle that runs from back to front, just inside the palm.
export const GRIPS_AT = { aside: 0.027, up: 0.030 };

export function grippingHand(figure, side, colour) {
  palmOf(figure, colour);
  for (const along of [-0.027, -0.009, 0.009, 0.026]) {
    const knuckle = v3(-side * 0.004, -FOREARM - 0.084, along);
    const bend = v3(-side * 0.036, -FOREARM - 0.094, along * 0.95);
    const tip = v3(-side * 0.050, -FOREARM - 0.066, along * 0.9);
    figure.sculpt(bend, blend(0.004, taperedCapsule(knuckle, bend, 0.0100, 0.0092), taperedCapsule(bend, tip, 0.0092, 0.0080)), colour, { across: 14, down: 16, reach: 0.12 });
  }
  const thumb = blend(0.004, taperedCapsule(v3(-side * 0.008, -FOREARM - 0.030, 0.026), v3(-side * 0.036, -FOREARM - 0.040, 0.040), 0.0115, 0.0100), taperedCapsule(v3(-side * 0.036, -FOREARM - 0.040, 0.040), v3(-side * 0.050, -FOREARM - 0.062, 0.030), 0.0100, 0.0084));
  return figure.sculpt(v3(-side * 0.030, -FOREARM - 0.042, 0.036), thumb, colour, { across: 16, down: 16, reach: 0.12 });
}

export class Villager {
  constructor(material, { cloth, trim = cloth, scarf = null, trousers = [0.035, 0.036, 0.042], mitten = trim, hat = 'beanie', hatColor = [0.1, 0.1, 0.1], hatBand = hatColor, beard = null, beardShape = null, hair = GREY_HAIR, belly = 0, length, isStriped = false, isFurTrimmed = false, isShaggy = false, isSeated = false, buttons = null, looks = null, wear = coat, hand = mittenOf, sleeveShape = sleeve, shin = wellington }) {
    this.material = material;
    this.root = new THREE.Group();
    this.body = this.joint(this.root, v3(0, HIP_HEIGHT, 0), () => this.dress(wear({ cloth, trim, belly, length, isStriped, isFurTrimmed, isShaggy, buttons, collar: scarf ? null : trim }), scarf));
    const face = () => looks ? portrait(new Figure(), looks) : beard ? beardedFace(new Figure(), SKIN, beard) : shavenFace(new Figure(), SKIN, hair);
    const bearded = () => (beardShape ? beardShape(face(), beard) : face());
    this.head = this.joint(this.body, looks ? BARE_HEAD_AT : HEAD_AT, () => HATS[hat](bearded(), { hat: hatColor, hatBand, hair, scarf }));
    [this.face] = this.head.children;
    if (looks) {
      this.expression = new Expression(this.head, material, looks);
      this.head.scale.setScalar(LARGER_HEAD);
    }
    this.arms = [1, -1].map((side) => {
      const shoulder = this.joint(this.body, SHOULDER.clone().setX(side * SHOULDER.x), () => sleeveShape(UPPER_ARM, 0.070, 0.058, cloth));
      const forearm = () => sleeveShape(FOREARM, 0.057, looks ? 0.040 : 0.050, (p) => (p.y < -FOREARM + (looks ? 0.006 : 0.035) ? trim : cloth));
      const elbow = this.joint(shoulder, v3(0, -UPPER_ARM, 0), () => hand(forearm(), side, mitten));
      elbow.rotation.order = 'YXZ';
      return { side, shoulder, elbow, now: { ...AT_EASE.arms[0] } };
    });
    Object.assign(this, { trousers, shin, legs: [] });
    if (!isSeated) this.layOutLegs();
    this.wanted = AT_EASE;
    this.now = { ...AT_EASE };
    this.phase = 0;
    this.effort = 0;
    this.clock = Math.random() * 9;
  }

  layOutLegs() {
    const { trousers, shin } = this;
    this.legs = [1, -1].map((side) => {
      const hip = this.joint(this.body, v3(side * 0.092, 0, 0), () => sleeve(THIGH, 0.095, 0.072, trousers));
      const knee = this.joint(hip, v3(0, -THIGH, 0), shin);
      return { side, hip, knee };
    });
  }

  // Whoever sits in a car is lit by what shines in there.
  litAs(material) {
    this.root.traverse((part) => {
      if (part.material === this.material) part.material = material;
    });
    this.material = material;
  }

  // Whoever sits in a car has none until somebody can see them.
  growLegs() {
    if (!this.legs.length) this.layOutLegs();
  }

  dress(figure, scarf) {
    if (!scarf) return figure;
    const [main, stripe] = scarf;
    const colorAt = (p) => (Math.sin(Math.atan2(p.x, p.z) * 11) > 0.4 ? stripe : main);
    const wrap = (radius, tube, y, tilt) => figure.add(new THREE.TorusGeometry(radius, tube, 12, 48).rotateX(Math.PI / 2 + tilt).translate(0, y, 0.006), colorAt);
    wrap(0.088, 0.030, 0.605, 0.10);
    wrap(0.080, 0.027, 0.640, -0.08);
    const end = taperedCapsule(v3(0.05, 0.60, 0.090), v3(0.075, 0.36, 0.165), 0.030, 0.034);
    return figure.sculpt(v3(0.062, 0.48, 0.125), end, (p) => (Math.sin(p.y * 90) > 0.2 ? stripe : main), { across: 20, down: 30 });
  }

  joint(parent, position, sculpt) {
    const pivot = new THREE.Group();
    pivot.position.copy(position);
    pivot.add(sculpt().build(this.material));
    parent.add(pivot);
    return pivot;
  }

  // The arm pose that brings the palm to a point in the world. inward: how far the forearm turns in, which sends the elbow out.
  reachFor(index, target, inward = 0) {
    this.root.updateWorldMatrix(true, true);
    const { side, shoulder } = this.arms[index];
    const at = this.body.worldToLocal(REACH.copy(target)).sub(shoulder.position);
    const distance = clamp(at.length(), Math.abs(UPPER_ARM - TO_PALM) + 0.02, UPPER_ARM + TO_PALM - 0.005);
    const bend = Math.PI - Math.acos((UPPER_ARM ** 2 + TO_PALM ** 2 - distance ** 2) / (2 * UPPER_ARM * TO_PALM));
    const straight = UPPER_ARM + TO_PALM * Math.cos(bend);
    const across = -TO_PALM * Math.sin(bend) * Math.sin(inward);
    const out = Math.asin(clamp((side * at.x) / Math.max(Math.hypot(straight, across), 0.05), -1, 1)) - Math.atan2(across, straight);
    const down = across * Math.sin(out) - straight * Math.cos(out);
    const ahead = TO_PALM * Math.sin(bend) * Math.cos(inward);
    const forward = Math.atan2(ahead, down) - Math.atan2(at.z, at.y);
    return { forward: wrapAngle(forward), out, bend, inward };
  }

  // Bends a leg so that its foot comes to a point in the world. After update, which has the legs walk.
  stepOn(index, target) {
    const { hip, knee } = this.legs[index];
    const at = this.body.worldToLocal(REACH.copy(target)).sub(hip.position);
    const distance = clamp(at.length(), Math.abs(THIGH - TO_SOLE) + 0.02, THIGH + TO_SOLE - 0.004);
    const bend = Math.PI - Math.acos((THIGH ** 2 + TO_SOLE ** 2 - distance ** 2) / (2 * THIGH * TO_SOLE));
    const straight = THIGH + TO_SOLE * Math.cos(bend);
    const out = Math.asin(clamp(at.x / Math.max(straight, 0.05), -1, 1));
    const behind = Math.atan2(-TO_SOLE * Math.sin(bend), -straight * Math.cos(out));
    hip.rotation.set(wrapAngle(Math.atan2(at.z, at.y) - behind), 0, out);
    knee.rotation.x = bend;
  }

  // A point beside the palm, as seen from the elbow.
  palmPoint(beside) {
    return beside.setY(beside.y - TO_PALM);
  }

  placeAt(x, y, z, heading) {
    this.root.position.set(x, y, z);
    this.root.rotation.y = heading;
  }

  // Eases towards the wanted pose while the legs keep up with the speed. Returns true whenever a foot lands.
  update(dt, speed = 0) {
    this.clock += dt;
    const { now, wanted } = this;
    const haste = wanted.haste ?? 1;
    for (const key of ['sit', 'lean', 'nod', 'turn', 'tilt', 'knees', 'apart', 'creeps']) now[key] = damp(now[key] ?? 0, wanted[key] ?? 0, 6 * haste, dt);
    const before = Math.floor(this.phase * 2);
    this.phase += (Math.abs(speed) / STRIDE) * dt;
    this.effort = damp(this.effort, Math.min(1, Math.abs(speed) / 1.3), 8, dt);
    const turn = this.phase * Math.PI * 2 * Math.sign(speed || 1);
    const breath = Math.sin(this.clock * 1.6);
    this.body.position.y = HIP_HEIGHT + 0.004 * breath - 0.02 * this.effort + 0.03 * this.effort * Math.abs(Math.sin(turn)) - 0.035 * now.creeps;
    this.body.rotation.set(now.lean + 0.05 * this.effort, 0.06 * Math.sin(turn) * this.effort, now.tilt * 0.4);
    this.head.rotation.set(now.nod - now.lean * 0.7, now.turn, now.tilt);
    for (const { side, hip, knee } of this.legs) {
      const swing = Math.sin(turn + (side > 0 ? 0 : Math.PI));
      const drive = Math.max(0, Math.cos(turn + (side > 0 ? 0 : Math.PI)));
      hip.rotation.x = lerp(-now.lean - 0.42 * swing * this.effort - now.creeps * (0.28 + 0.75 * drive * this.effort), -1.56 - now.lean, now.sit);
      hip.rotation.z = side * now.apart * now.sit;
      knee.rotation.x = lerp((0.08 + 0.75 * drive) * this.effort + now.creeps * (0.56 + 0.70 * drive * this.effort), 0.06 + now.knees, now.sit);
    }
    this.expression?.update(dt);
    this.arms.forEach((arm, i) => {
      const goal = (wanted.arms ?? AT_EASE.arms)[i];
      for (const key of ['forward', 'out', 'bend', 'inward']) arm.now[key] = damp(arm.now[key] ?? 0, goal[key] ?? 0, 7 * haste, dt);
      const swing = 0.32 * this.effort * Math.sin(turn + (arm.side > 0 ? Math.PI : 0));
      arm.shoulder.rotation.set(-arm.now.forward + swing, 0, arm.side * (arm.now.out + 0.008 * breath));
      arm.elbow.rotation.set(-arm.now.bend, -arm.side * arm.now.inward, 0);
    });
    return Math.floor(this.phase * 2) > before;
  }
}
