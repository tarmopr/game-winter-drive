import * as THREE from 'three';
import { valueNoise } from './util.js';
import { Figure, v3, ellipsoid, taperedCapsule, blend, mix3, step01 } from './sculpt.js';

export const FLESH = [0.52, 0.29, 0.20];
const SHIRT = [0.62, 0.62, 0.62];
const DOTS = [0.16, 0.22, 0.40];
const FLAT = 1.28;

// Indoors nobody wears a coat, so the clothes end at the hips and leave the neck bare.
function torso({ belly = 0, shoulders = 1, chest = 1 }) {
  const w = shoulders;
  const body = blend(0.085,
    ellipsoid(0, 0.40, 0, 0.200 * w * chest, 0.180, 0.165 * chest),
    ellipsoid(0, 0.18, 0.02 * FLAT, 0.180 + belly * 0.6, 0.20, 0.160 + belly * 1.1),
    ellipsoid(0, 0.02, 0, 0.178 + belly * 0.3, 0.13, 0.170 + belly * 0.5),
    ellipsoid(0, 0.520, -0.018, 0.128 * w, 0.058, 0.080),
    ellipsoid(0.165 * w, 0.498, 0, 0.078, 0.060, 0.086),
    ellipsoid(-0.165 * w, 0.498, 0, 0.078, 0.060, 0.086));
  return (p) => body(v3(p.x, p.y, p.z * FLAT)) / FLAT;
}

const neck = (figure, skin) => figure.sculpt(v3(0, 0.62, 0.004), taperedCapsule(v3(0, 0.50, -0.004), v3(0, 0.70, 0.010), 0.066, 0.058), skin, { across: 30, down: 24 });
const row = (points) => (v) => {
  const at = v * (points.length - 1);
  const i = Math.min(points.length - 2, Math.floor(at));
  const t = at - i;
  return points[i].map((end, side) => end.map((value, axis) => value + (points[i + 1][side][axis] - value) * t));
};
const mirrored = (points) => points.map(([[lx, ly], [rx, ry]]) => [[-rx, ry], [-lx, ly]]);
const weave = (colour, amount = 0.14) => (p) => colour.map((c) => c * (1 - amount / 2 + amount * valueNoise(p.x * 300 + 40, p.y * 300 + p.z * 200 + 40)));

export function suit({ cloth, trim, skin = FLESH, tie = [0.045, 0.13, 0.33], belly = 0.012 }) {
  const jacket = torso({ belly, shoulders: 1.10, chest: 1.06 });
  const darker = weave(cloth.map((c) => c * 0.80));
  const figure = neck(new Figure(), skin).sculpt(v3(0, 0.26, 0), jacket, weave(cloth), { across: 72, down: 64, reach: 0.6 });
  const withCollar = blend(0.012, jacket, taperedCapsule(v3(0, 0.50, 0.002), v3(0, 0.605, 0.008), 0.080, 0.071));
  figure.sculpt(v3(0, 0.585, 0.004), (p) => Math.max(taperedCapsule(v3(0, 0.50, 0), v3(0, 0.62, 0.008), 0.080, 0.070)(p), p.y - 0.612 + p.z * 0.16), SHIRT, { across: 48, down: 20 });

  const dotted = (p) => {
    const [u, v] = [p.x / 0.0125, p.y / 0.0125];
    const offset = (Math.floor(v) % 2) * 0.5;
    const isDot = Math.hypot(((u + offset) % 1 + 1) % 1 - 0.5, ((v % 1) + 1) % 1 - 0.5) < 0.18;
    return isDot ? mix3(SHIRT, DOTS, 0.55) : SHIRT;
  };
  figure.drape(withCollar, row([[[-0.074, 0.595], [0.074, 0.595]], [[-0.080, 0.500], [0.080, 0.500]], [[-0.046, 0.330], [0.046, 0.330]], [[-0.010, 0.180], [0.010, 0.180]]]), 0.003, dotted, { across: 58, down: 100 });
  figure.drape(withCollar, row([[[-0.015, 0.580], [0.015, 0.580]], [[-0.019, 0.566], [0.019, 0.566]], [[-0.013, 0.540], [0.013, 0.540]], [[-0.022, 0.440], [0.022, 0.440]], [[-0.031, 0.300], [0.031, 0.300]], [[-0.026, 0.165], [0.026, 0.165]]]), 0.010, (p) => weave(tie, 0.25)(p).map((c) => c * (p.y > 0.541 ? 1.12 : 1)), { across: 12, down: 50 });

  const wing = [[[0.006, 0.588], [0.050, 0.600]], [[0.017, 0.568], [0.062, 0.580]], [[0.036, 0.543], [0.060, 0.562]], [[0.050, 0.532], [0.052, 0.534]]];
  const lapel = [[[0.060, 0.590], [0.082, 0.580]], [[0.078, 0.520], [0.122, 0.520]], [[0.076, 0.462], [0.140, 0.474]], [[0.066, 0.400], [0.110, 0.440]], [[0.038, 0.290], [0.070, 0.320]], [[0.004, 0.160], [0.014, 0.175]]];
  for (const shape of [(points) => points, mirrored]) {
    figure.drape(withCollar, row(shape(wing)), 0.009, SHIRT, { across: 8, down: 14 });
    figure.drape(withCollar, row(shape(lapel)), 0.007, darker, { across: 12, down: 44 });
  }
  figure.drape(jacket, row([[[0.098, 0.392], [0.160, 0.408]], [[0.098, 0.382], [0.160, 0.396]]]), 0.006, trim, { across: 10, down: 3 });
  for (const y of [0.155, 0.075]) figure.sculpt(v3(0.002, y, 0.12 + belly), (p) => Math.max(jacket(p) - 0.006, Math.hypot(p.x - 0.002, p.y - y) - 0.010), [0.012, 0.012, 0.014], { across: 14, down: 10, reach: 0.12 });
  return figure;
}

function skirt(length) {
  const cone = taperedCapsule(v3(0, 0.05, 0), v3(0, -length, 0), 0.165, 0.250);
  const folds = (p) => 0.010 * Math.sin(Math.atan2(p.x, p.z) * 11) * step01(0, -length, p.y);
  return (p) => Math.max(cone(p) - folds(p), -length - p.y);
}

// Black, with a row of small buttons and the two white bands of a Lutheran pastor.
export function cassock({ cloth, trim, belly, length = 0, skin = FLESH }) {
  const robe = length > 0 ? blend(0.07, torso({ belly }), skirt(length)) : torso({ belly });
  const withCollar = blend(0.012, robe, taperedCapsule(v3(0, 0.50, 0.002), v3(0, 0.600, 0.008), 0.078, 0.070));
  const figure = neck(new Figure(), skin).sculpt(v3(0, 0.26, 0), withCollar, weave(cloth, 0.3), { across: 72, down: 72 + 60 * length, reach: 0.6 + length });
  figure.sculpt(v3(0, 0.602, 0.008), (p) => Math.max(taperedCapsule(v3(0, 0.55, 0.005), v3(0, 0.65, 0.010), 0.073, 0.067)(p), Math.abs(p.y - 0.603) - 0.016), trim, { across: 40, down: 14 });
  for (const s of [-1, 1]) figure.drape(withCollar, row([[[s * 0.013 - 0.010, 0.592], [s * 0.013 + 0.010, 0.592]], [[s * 0.022 - 0.015, 0.470], [s * 0.022 + 0.015, 0.470]]]), 0.007, trim, { across: 6, down: 16 });
  for (let i = 0; i < 8; i++) {
    const y = 0.43 - i * 0.052;
    figure.sculpt(v3(0, y, 0.11 + (belly ?? 0)), (p) => Math.max(withCollar(p) - 0.005, Math.hypot(p.x, p.y - y) - 0.0055), [0.02, 0.02, 0.022], { across: 10, down: 8, reach: 0.12 });
  }
  return figure;
}

// Hand-knitted, with a round collar, a ribbed hem and a pattern across the chest.
export function sweater({ cloth, trim, belly, skin = FLESH }) {
  const knit = torso({ belly });
  const withCollar = blend(0.012, knit, taperedCapsule(v3(0, 0.50, 0), v3(0, 0.585, 0.006), 0.084, 0.074));
  const rib = (p) => 0.0016 * Math.sin(Math.atan2(p.x, p.z) * 46);
  const pattern = (p) => {
    const turn = (Math.atan2(p.x, p.z) / (Math.PI * 2)) * 24;
    const zigzag = Math.abs(((turn % 1) + 1) % 1 - 0.5) * 0.050;
    const isBand = Math.abs(p.y - 0.405 - zigzag) < 0.0075 || Math.abs(p.y - 0.352) < 0.0045 || Math.abs(p.y - 0.468) < 0.0045;
    const isStar = Math.abs(p.y - 0.330) < 0.005 && ((turn * 2) % 1 + 1) % 1 < 0.4;
    return isBand || isStar ? trim : weave(cloth, 0.26)(p);
  };
  const figure = neck(new Figure(), skin).sculpt(v3(0, 0.26, 0), (p) => withCollar(p) - rib(p), pattern, { across: 190, down: 110, reach: 0.6 });
  return figure.add(new THREE.TorusGeometry(0.071, 0.013, 10, 48).rotateX(Math.PI / 2 - 0.12).translate(0, 0.592, 0.005), trim);
}

// A buttoned cardigan over a blouse.
export function cardigan({ cloth, trim, belly, skin = FLESH }) {
  const knit = torso({ belly, shoulders: 0.92 });
  const figure = neck(new Figure(), skin).sculpt(v3(0, 0.26, 0), (p) => knit(p) - 0.0015 * Math.sin(Math.atan2(p.x, p.z) * 60), weave(cloth, 0.26), { across: 130, down: 72, reach: 0.6 });
  const withCollar = blend(0.012, knit, taperedCapsule(v3(0, 0.50, 0.002), v3(0, 0.580, 0.008), 0.076, 0.068));
  figure.drape(withCollar, row([[[-0.062, 0.582], [0.062, 0.582]], [[-0.052, 0.500], [0.052, 0.500]], [[-0.012, 0.385], [0.012, 0.385]]]), 0.004, trim, { across: 24, down: 30 });
  const round = [[[0.004, 0.578], [0.060, 0.598]], [[0.010, 0.545], [0.078, 0.560]], [[0.030, 0.524], [0.066, 0.532]]];
  for (const shape of [(points) => points, mirrored]) figure.drape(withCollar, row(shape(round)), 0.009, trim, { across: 10, down: 12 });
  for (let i = 0; i < 5; i++) {
    const y = 0.35 - i * 0.075;
    figure.sculpt(v3(0, y, 0.10 + (belly ?? 0)), (p) => Math.max(knit(p) - 0.007, Math.hypot(p.x, p.y - y) - 0.011), trim, { across: 14, down: 10, reach: 0.14 });
  }
  return figure;
}

// A checked shirt with braces.
export function workShirt({ cloth, trim, belly, skin = FLESH }) {
  const linen = torso({ belly });
  const withCollar = blend(0.012, linen, taperedCapsule(v3(0, 0.50, 0.002), v3(0, 0.585, 0.008), 0.078, 0.070));
  const checked = (p) => {
    const [a, b] = [Math.atan2(p.x, p.z) * 0.17, p.y].map((v) => (((v / 0.045) % 1) + 1) % 1 < 0.42);
    return mix3(cloth, trim, a && b ? 0.95 : a || b ? 0.45 : 0);
  };
  const figure = neck(new Figure(), skin).sculpt(v3(0, 0.26, 0), withCollar, checked, { across: 150, down: 110, reach: 0.6 });
  const brace = [[[0.070, 0.520], [0.100, 0.520]], [[0.074, 0.300], [0.104, 0.300]], [[0.066, 0.020], [0.096, 0.020]]];
  const wing = [[[0.006, 0.585], [0.050, 0.600]], [[0.016, 0.560], [0.064, 0.580]], [[0.040, 0.528], [0.052, 0.534]]];
  for (const shape of [(points) => points, mirrored]) {
    figure.drape(withCollar, row(shape(brace)), 0.005, [0.10, 0.045, 0.02], { across: 5, down: 40 });
    figure.drape(withCollar, row(shape(wing)), 0.009, cloth, { across: 8, down: 12 });
  }
  return figure;
}

// A linen sheet wound round, up to a line that may run higher over one shoulder.
export function sheet({ linen, stripe, shoulder = 0 }) {
  return ({ cloth: skin, belly }) => {
    const person = torso({ belly });
    const top = (p) => 0.405 + shoulder * p.x + 0.012 * Math.sin(p.x * 16);
    const folds = (p) => 0.012 + 0.0035 * Math.sin(Math.atan2(p.x, p.z) * 17 + p.y * 9);
    const wound = (p) => Math.max(person(p) - folds(p), p.y - top(p));
    const colorAt = (p) => {
      if (wound(p) > person(p) + 0.001) return skin;
      const down = top(p) - p.y;
      return (down > 0.020 && down < 0.034) || (down > 0.046 && down < 0.054) ? stripe : weave(linen, 0.12)(p);
    };
    return neck(new Figure(), skin).sculpt(v3(0, 0.26, 0), (p) => Math.min(person(p), wound(p)), colorAt, { across: 110, down: 110, reach: 0.6 });
  };
}

export const bareShin = (skin) => () => {
  const foot = blend(0.02, ellipsoid(0, -0.422, 0.055, 0.041, 0.030, 0.100), ellipsoid(0, -0.405, -0.01, 0.034, 0.040, 0.040));
  return new Figure()
    .sculpt(v3(0, -0.20, 0), taperedCapsule(v3(0, 0, 0), v3(0, -0.40, 0), 0.062, 0.038), skin, { across: 20, down: 26, reach: 0.4 })
    .sculpt(v3(0, -0.415, 0.03), foot, skin, { across: 22, down: 16 });
};
