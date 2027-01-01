import * as THREE from 'three';
import { valueNoise } from './util.js';
import { Figure, v3, ellipsoid, taperedCapsule, blend, mix3, step01 } from './sculpt.js';

export const FLESH = [0.52, 0.29, 0.20];
const FLAT = 1.28;
const LINEN = [0.56, 0.54, 0.49];
const HOME_HEM = 0.44;
const APRON_HEM = 0.36;
const SOFT_EDGE = 0.011;
const WAISTCOAT_BLUE = [0.030, 0.085, 0.235];
const BELT = { red: [0.42, 0.025, 0.028], white: [0.62, 0.58, 0.48], yellow: [0.60, 0.36, 0.04], green: [0.035, 0.16, 0.06], brass: [0.60, 0.40, 0.11], silver: [0.60, 0.61, 0.63] };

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

// Red, white, yellow and green, as belts have been woven here for a few hundred years.
function wovenBelt(along, across, thread = 0.0042) {
  const [i, j] = [Math.floor(along / thread), Math.floor(across / thread)];
  const beat = ((i % 16) + 16) % 16;
  const distance = Math.abs(beat - 8) + Math.abs(j);
  if (Math.abs(j) > 6) return BELT.green;
  if (distance < 2) return BELT.yellow;
  if (distance < 5) return BELT.red;
  return distance < 7 || distance === 10 ? BELT.white : BELT.red;
}

// Linen shirt, striped waistcoat with two rows of brass buttons, and a woven belt. He could not part with the tie, so somebody wove him one.
export function folkCostume({ cloth, trim, skin = FLESH, belly = 0.012 }) {
  const person = torso({ belly, shoulders: 1.10, chest: 1.06 });
  const shirt = blend(0.012, person, taperedCapsule(v3(0, 0.50, 0.002), v3(0, 0.605, 0.008), 0.080, 0.071));
  const opening = (p) => (p.z > 0 ? p.y - 0.285 - Math.abs(p.x) * 3.1 : p.y - 0.575);
  const armhole = (p) => 0.112 - Math.hypot(Math.abs(p.x) - 0.262, (p.y - 0.455) * 0.86, p.z * 0.75);
  const cut = (p) => Math.max(opening(p) * 0.32, armhole(p));
  const waistcoat = (p) => Math.max(person(p) - 0.012, cut(p));
  const striped = (p) => {
    const at = (Math.abs(Math.atan2(p.x, p.z)) / 0.19 + 0.45) % 1;
    if (at < 0.10 || (at > 0.20 && at < 0.26)) return BELT.red;
    if (at > 0.13 && at < 0.17) return BELT.yellow;
    return weave(WAISTCOAT_BLUE, 0.3)(p);
  };
  const colorAt = (p) => {
    if (waistcoat(p) > shirt(p) + 0.001) return weave(cloth, 0.10)(p);
    if (cut(p) > -0.0065 || (p.z > 0 && Math.abs(p.x) < 0.0045)) return BELT.red;
    return striped(p);
  };
  const figure = neck(new Figure(), skin).sculpt(v3(0, 0.26, 0), (p) => Math.min(shirt(p), waistcoat(p)), colorAt, { across: 230, down: 170, reach: 0.6 });
  figure.sculpt(v3(0, 0.585, 0.004), (p) => Math.max(taperedCapsule(v3(0, 0.50, 0), v3(0, 0.62, 0.008), 0.080, 0.070)(p), p.y - 0.612 + p.z * 0.16), cloth, { across: 48, down: 20 });

  const wing = [[[0.006, 0.588], [0.050, 0.600]], [[0.017, 0.562], [0.066, 0.578]], [[0.040, 0.530], [0.064, 0.552]], [[0.054, 0.520], [0.056, 0.522]]];
  const embroidered = (p) => (Math.abs(p.x) < 0.050 && Math.sin(p.x * 900) * Math.sin(p.y * 900) > 0.35 ? trim : cloth);
  for (const shape of [(points) => points, mirrored]) figure.drape(shirt, row(shape(wing)), 0.009, embroidered, { across: 22, down: 30 });
  figure.drape(shirt, row([[[-0.017, 0.580], [0.017, 0.580]], [[-0.021, 0.564], [0.021, 0.564]], [[-0.014, 0.538], [0.014, 0.538]], [[-0.025, 0.440], [0.025, 0.440]], [[-0.034, 0.300], [0.034, 0.300]], [[-0.026, 0.235], [0.026, 0.235]]]), 0.011, (p) => wovenBelt(p.y, p.x), { across: 20, down: 110 });
  silverBrooch(figure, v3(0, 0.478, frontOf(shirt, 0, 0.478) + 0.018));

  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const [x, y] = [s * (0.040 + i * 0.002), 0.258 - i * 0.043];
      figure.add(new THREE.SphereGeometry(0.0125, 14, 8).scale(1, 1, 0.45).translate(x, y, frontOf(waistcoat, x, y) + 0.001), BELT.brass);
    }
  }
  const waist = (p) => Math.max(person(p) - 0.019, Math.abs(p.y - 0.065) - 0.031);
  figure.sculpt(v3(0, 0.065, 0), waist, (p) => wovenBelt(Math.atan2(p.x, p.z) * 0.18, p.y - 0.065), { across: 260, down: 30, reach: 0.5, finerBy: 1 });
  for (const [x, end] of [[0.092, -0.110], [0.118, -0.080]]) figure.drape((p) => person(p) - 0.018, row([[[x - 0.013, 0.050], [x + 0.013, 0.050]], [[x - 0.013, end], [x + 0.013, end]]]), 0.004, (p) => (p.y < end + 0.022 ? BELT.red : wovenBelt(p.y, p.x - x)), { across: 8, down: 50 });
  return figure;
}

// How far forward a garment reaches at a height.
function frontOf(garment, x, y) {
  let z = 0.3;
  while (garment(v3(x, y, z)) > 0.0005 && z > 0) z -= 0.0005;
  return z;
}

// A sõlg: a shallow cone of silver with a ring of small bosses.
function silverBrooch(figure, { x, y, z }) {
  const facing = (radius, height) => new THREE.ConeGeometry(radius, height, 30).rotateX(Math.PI / 2 - 0.22).translate(x, y, z);
  figure.add(facing(0.031, 0.020), BELT.silver);
  for (let i = 0; i < 9; i++) {
    const turn = (i / 9) * Math.PI * 2;
    figure.add(new THREE.SphereGeometry(0.0034, 8, 6).translate(x + Math.cos(turn) * 0.023, y + Math.sin(turn) * 0.023, z - 0.002 - Math.sin(turn) * 0.005), BELT.brass);
  }
  figure.add(new THREE.SphereGeometry(0.0062, 10, 8).translate(x, y + 0.002, z + 0.009), BELT.red);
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
  const figure = neck(new Figure(), skin).sculpt(v3(0, 0.26, 0), withCollar, weave(cloth, 0.3), { across: 72, down: Math.round(72 + 60 * length), reach: 0.6 + length });
  figure.sculpt(v3(0, 0.602, 0.008), (p) => Math.max(taperedCapsule(v3(0, 0.55, 0.005), v3(0, 0.65, 0.010), 0.073, 0.067)(p), Math.abs(p.y - 0.603) - 0.016), trim, { across: 40, down: 14, finerBy: 1 });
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

// A cardigan with a white apron over it, and straps up to the shoulders.
export function shopApron(look) {
  const over = torso({ belly: look.belly, shoulders: 0.92 });
  const linen = [0.60, 0.58, 0.53];
  const figure = cardigan(look);
  figure.drape(over, row([[[-0.074, 0.405], [0.074, 0.405]], [[-0.084, 0.300], [0.084, 0.300]], [[-0.125, 0.225], [0.125, 0.225]], [[-0.135, 0.020], [0.135, 0.020]]]), 0.011, linen, { across: 24, down: 40 });
  const strap = [[[0.052, 0.545], [0.074, 0.545]], [[0.054, 0.470], [0.075, 0.470]], [[0.052, 0.395], [0.074, 0.395]]];
  for (const shape of [(points) => points, mirrored]) figure.drape(over, row(shape(strap)), 0.012, linen, { across: 5, down: 20 });
  return figure;
}

// Checks run round whatever it is, which is this thick.
const checks = (cloth, trim, thick) => (p) => {
  const [a, b] = [Math.atan2(p.x, p.z) * thick, p.y].map((v) => (((v / 0.045) % 1) + 1) % 1 < 0.42);
  return mix3(cloth, trim, a && b ? 0.95 : a || b ? 0.45 : 0);
};

export const checkedSleeve = (cloth, trim) => (length, from, to) => new Figure().sculpt(v3(0, -length / 2, 0), taperedCapsule(v3(0, 0, 0), v3(0, -length, 0), from, to), checks(cloth, trim, 0.057), { across: 44, down: 64, reach: 0.4 });

// A checked shirt with braces.
export function workShirt({ cloth, trim, belly, skin = FLESH }) {
  const linen = torso({ belly });
  const withCollar = blend(0.012, linen, taperedCapsule(v3(0, 0.50, 0.002), v3(0, 0.585, 0.008), 0.078, 0.070));
  const checked = checks(cloth, trim, 0.17);
  const figure = neck(new Figure(), skin).sculpt(v3(0, 0.26, 0), withCollar, checked, { across: 150, down: 110, reach: 0.6 });
  const brace = [[[0.070, 0.520], [0.100, 0.520]], [[0.074, 0.300], [0.104, 0.300]], [[0.066, 0.020], [0.096, 0.020]]];
  const wing = [[[0.006, 0.585], [0.050, 0.600]], [[0.016, 0.560], [0.064, 0.580]], [[0.040, 0.528], [0.052, 0.534]]];
  for (const shape of [(points) => points, mirrored]) {
    figure.drape(withCollar, row(shape(brace)), 0.005, [0.10, 0.045, 0.02], { across: 5, down: 40 });
    figure.drape(withCollar, row(shape(wing)), 0.009, cloth, { across: 8, down: 12 });
  }
  return figure;
}

const HIDE = [0.125, 0.058, 0.026];
const burnt = (p) => mix3(HIDE, [0.055, 0.026, 0.014], 0.8 * step01(0.35, 0.85, valueNoise(p.x * 11 + 40, p.y * 9 + 40)) * step01(0.25, -0.05, p.y));
const aproned = (look) => blend(0.07, torso({ belly: look.belly }), skirt(APRON_HEM));
// Where the apron is tied, and where its lower half hangs from.
export const APRON_TIED = { y: 0.085, z: 0.135 };

// The same shirt with an apron of hide tied over it, from the chest to the waist. The rest hangs by itself: see apronFall.
export function leatherApron(look) {
  const over = torso({ belly: look.belly });
  const { y: waist } = APRON_TIED;
  const bib = [[[-0.098, 0.412], [0.098, 0.412]], [[-0.106, 0.330], [0.106, 0.330]], [[-0.110, 0.250], [0.110, 0.250]], [[-0.158, 0.170], [0.158, 0.170]], [[-0.172, waist - 0.02], [0.172, waist - 0.02]]];
  const strap = [[[0.058, 0.540], [0.084, 0.540]], [[0.062, 0.470], [0.088, 0.470]], [[0.066, 0.395], [0.092, 0.395]]];
  const string = (p) => Math.max(over(p) - 0.017, Math.abs(p.y - waist) - 0.011);
  const figure = workShirt(look).drape(aproned(look), row(bib), 0.015, burnt, { across: 24, down: 34 });
  for (const shape of [(points) => points, mirrored]) figure.drape(over, row(shape(strap)), 0.013, HIDE, { across: 5, down: 20 });
  return figure.sculpt(v3(0, waist, 0), string, [0.060, 0.028, 0.014], { across: 60, down: 40, reach: 0.5 });
}

// From the waist to the knees. A piece of its own, because it hangs straight down whatever the back does.
export function apronFall(look) {
  const { y: waist } = APRON_TIED;
  const hem = (x) => -APRON_HEM + 0.012 + 0.010 * Math.sin(x * 23 + 1);
  const edges = (v) => [-1, 1].map((s) => [s * (0.168 + 0.030 * v), waist + (hem(s * 0.19) - waist) * v]);
  return new Figure().drape(aproned(look), edges, 0.016, burnt, { across: 26, down: 40 });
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

// What people wear at home, for whoever only shows up in the light of their own doorway: seen from the road, so cheaper than the clothes in the pub.
export function houseDress({ cloth, trim, belly = 0.02, skin = FLESH }) {
  const bodice = torso({ belly, shoulders: 0.94 });
  const skirted = blend(0.06, bodice, skirt(HOME_HEM));
  // How deep a place is inside the linen, in metres, so that its edge can be soft where the mesh is coarser than the seam.
  const apron = (p) => Math.min(0.145 - p.y, p.y - 0.06 + HOME_HEM, 0.125 + 0.10 * step01(0.1, -HOME_HEM, p.y) - Math.abs(p.x));
  const bib = (p) => Math.min(p.y - 0.130, 0.40 - p.y, 0.085 - Math.abs(p.x));
  const band = (p) => 0.016 - Math.abs(p.y - 0.140);
  const linen = (p) => step01(-SOFT_EDGE, SOFT_EDGE, Math.max(Math.min(p.z - 0.04, Math.max(apron(p), bib(p))), band(p)));
  const dress = (p) => mix3(trim, cloth, step01(0.03 - SOFT_EDGE, 0.03 + SOFT_EDGE, p.y + HOME_HEM));
  const colorAt = (p) => mix3(dress(p), weave(LINEN)(p), linen(p));
  return neck(new Figure(), skin).sculpt(v3(0, -0.10, 0), (p) => skirted(p) - 0.004 * linen(p), colorAt, { across: 96, down: 96, reach: 0.9 });
}

export function houseShirt({ cloth, trim, belly = 0.03, skin = FLESH }) {
  const shirt = torso({ belly });
  const withCollar = blend(0.012, shirt, taperedCapsule(v3(0, 0.50, 0.002), v3(0, 0.585, 0.008), 0.080, 0.071));
  const brace = (p) => Math.abs(Math.abs(p.x) - 0.088) < 0.017 && p.y > 0.03;
  return neck(new Figure(), skin).sculpt(v3(0, 0.26, 0), withCollar, (p) => (brace(p) ? trim : weave(cloth)(p)), { across: 72, down: 56, reach: 0.6 });
}

// A woollen sock in a felt slipper.
export const slipper = (sock, felt) => () => {
  const foot = blend(0.02, ellipsoid(0, -0.425, 0.060, 0.050, 0.036, 0.108), ellipsoid(0, -0.410, -0.012, 0.044, 0.044, 0.046));
  return new Figure()
    .sculpt(v3(0, -0.20, 0), taperedCapsule(v3(0, 0, 0), v3(0, -0.40, 0), 0.066, 0.046), sock, { across: 18, down: 20, reach: 0.4 })
    .sculpt(v3(0, -0.420, 0.03), foot, felt, { across: 20, down: 14 });
};
