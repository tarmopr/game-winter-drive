import * as THREE from 'three';
import { villageMaterial } from './lighting.js';
import { furMaterials, growCoat } from './fur.js';
import { clamp, lerp as mix, valueNoise } from './util.js';
import { Figure, v3, ellipsoid, taperedCapsule, blend, mix3, step01 } from './sculpt.js';
import { PATTERN } from './driverFigure.js';
import { BLACK_FUR, TAN_FUR, WHITE_FUR, TONGUE, dogFur } from './muri.js';

const EYE_BASE = [0.01, 0.009, 0.008];
const HOOF = [0.03, 0.026, 0.024];
const LIPS = [0.016, 0.012, 0.011];
const DEER_COAT = [0.118, 0.086, 0.063];
const DEER_BELLY = [0.150, 0.122, 0.095];
const DEER_RUMP = [0.60, 0.58, 0.53];
const FOX_COAT = [0.25, 0.078, 0.020];
const FOX_SPINE = [0.17, 0.048, 0.018];
const FOX_WHITE = [0.46, 0.43, 0.38];
const FOX_SOCKS = [0.035, 0.026, 0.022];
const HARE_COAT = [0.215, 0.145, 0.082];
const HARE_WHITE = [0.42, 0.40, 0.37];
const HARE_EAR_TIP = [0.02, 0.02, 0.02];

const MOOSE_COAT = [0.235, 0.180, 0.140];
const MOOSE_HUMP = [0.340, 0.270, 0.212];
const MOOSE_MUZZLE = [0.300, 0.252, 0.210];
const MOOSE_SOCKS = [0.300, 0.262, 0.220];
const SNOW_ON_BACK = [0.74, 0.76, 0.80];
const ANTLER = [0.30, 0.205, 0.120];
const LYNX_COAT = [0.200, 0.142, 0.095];
const LYNX_WHITE = [0.40, 0.37, 0.33];
const LYNX_SPOT = [0.080, 0.052, 0.036];
const WOLF_FLANK = [0.185, 0.170, 0.150];
const WOLF_SADDLE = [0.085, 0.078, 0.070];
const WOLF_PALE = [0.285, 0.258, 0.216];
const WOLF_RUST = [0.135, 0.092, 0.060];
const WOLF_EAR = [0.150, 0.124, 0.098];
const WOLF_LEG = [0.178, 0.152, 0.120];
const HOUND_LEG = [0.200, 0.092, 0.040];
const LYNX_TUFT = [0.014, 0.012, 0.012];

// Bulls shed their antlers around New Year, seldom both on the same day.
const antlerPoint = (out, up, ahead) => v3(0.075 + out, 0.115 + up, -0.02 + ahead);
const ANTLER_TINES = [[0.52, 0.42, 0.10], [0.62, 0.30, 0.16], [0.66, 0.16, 0.22], [0.40, 0.46, 0.02], [0.27, 0.42, -0.06]];
const antlerPalm = ellipsoid(0, 0, 0, 0.185, 0.135, 0.030);
const LAST_ANTLER = [{
  centre: antlerPoint(0.36, 0.17, 0.04),
  shape: blend(0.05,
    taperedCapsule(antlerPoint(0, 0, 0), antlerPoint(0.20, 0.035, 0.02), 0.030, 0.028),
    (p) => antlerPalm(v3((p.x - 0.435) * 0.86 + (p.y - 0.285) * 0.50, (p.y - 0.285) * 0.86 - (p.x - 0.435) * 0.50, p.z - 0.03 - (p.x - 0.435) * 0.25)),
    ...ANTLER_TINES.map((tip) => taperedCapsule(antlerPoint(0.36, 0.17, 0.05), antlerPoint(...tip), 0.034, 0.008))),
  color: ANTLER, across: 90, down: 70,
}];

const TAILWARD = v3(0, -0.45, -1.25);
const DOWNWARD = v3(0, -0.9, -0.15);
const BACKWARD = v3(0, 0.1, -1.1);

const furry = (shape, depth, scale) => (p) => shape(p) - valueNoise(p.x * scale + 50, p.y * scale * 0.6 + p.z * scale + 50) * depth;

const deerBody = (p) => {
  const rump = step01(-0.40, -0.425, p.z) * step01(0.115, 0.085, Math.hypot(p.x, p.y - 0.70));
  return mix3(mix3(DEER_COAT, DEER_BELLY, step01(0.60, 0.53, p.y)), DEER_RUMP, rump);
};
const deerHead = (p) => mix3(DEER_COAT, p.y < 0.285 ? DEER_RUMP : HOOF, step01(0.275, 0.295, p.z));
const hareBody = (p) => mix3(HARE_COAT, HARE_WHITE, step01(0.150, 0.125, p.y));
const foxBack = (p) => mix3(FOX_COAT, FOX_SPINE, step01(0.375, 0.42, p.y) * 0.6);
const foxBody = (p) => mix3(foxBack(p), FOX_WHITE, step01(0.300, 0.275, p.y) + step01(0.27, 0.30, p.z) * step01(0.36, 0.33, p.y));
const foxHead = (p) => mix3(FOX_COAT, FOX_WHITE, step01(0.088, 0.074, p.y) * step01(0.04, 0.09, p.z));

// The snow it has walked through all evening also draws its back against the fog.
const mooseBody = (p) => {
  const ridge = 1.69 + 0.09 * step01(-0.1, 0.35, p.z);
  const patches = 0.10 * (valueNoise(p.x * 9 + 40, p.z * 9 + 40) - 0.5);
  const snow = step01(ridge - 0.09, ridge + 0.01, p.y + patches);
  return mix3(mix3(MOOSE_COAT, MOOSE_HUMP, step01(1.55, 1.85, p.y)), SNOW_ON_BACK, snow);
};
const mooseHead = (p) => mix3(MOOSE_COAT, MOOSE_MUZZLE, step01(0.34, 0.50, p.z));
const lynxSpots = (p, base) => mix3(base, LYNX_SPOT, step01(0.22, 0.40, valueNoise(p.x * 34 + 90, p.y * 34 + p.z * 25 + 90)) * 0.9);
const lynxBody = (p) => mix3(lynxSpots(p, LYNX_COAT), LYNX_WHITE, step01(0.415, 0.375, p.y));
const lynxHead = (p) => {
  const aside = Math.abs(p.x);
  const muzzle = step01(-0.004, -0.020, p.y) * step01(0.030, 0.055, p.z);
  const throat = step01(-0.035, -0.055, p.y) * step01(0.060, 0.040, aside);
  const ruffStripe = step01(0.058, 0.066, aside) * step01(-0.028, -0.045, p.y) * step01(-0.085, -0.070, p.y);
  const brow = step01(0.030, 0.045, p.y) * step01(0.4, 0.6, Math.sin(aside * 420 + 1.2)) * step01(0.034, 0.024, aside) * 0.7;
  return mix3(mix3(LYNX_COAT, LYNX_WHITE, Math.max(muzzle, throat)), LYNX_SPOT, Math.max(ruffStripe, brow));
};

const houndBody = (p) => mix3(BLACK_FUR, WHITE_FUR, step01(0.365, 0.335, p.y) * step01(-0.05, 0.10, p.z) + step01(0.290, 0.320, p.z) * step01(0.50, 0.46, p.y));
// A winter coat: black tips along the back and over the shoulders, ochre behind the ears and down the legs, a pale mask round the muzzle.
const wolfBody = (p) => {
  const patches = 0.05 * (valueNoise(p.x * 14 + 30, p.z * 12 + p.y * 8 + 30) - 0.5);
  const back = step01(0.650, 0.755, p.y + patches);
  const saddle = 0.75 * step01(0.36, 0.20, Math.abs(p.z - 0.05)) + 0.25;
  const belly = step01(0.580, 0.515, p.y + patches);
  return mix3(mix3(WOLF_FLANK, WOLF_SADDLE, back * saddle), WOLF_PALE, belly);
};
const wolfHead = (p) => {
  const aside = Math.abs(p.x);
  const mask = Math.max(step01(-0.008, -0.028, p.y) * step01(-0.02, 0.05, p.z), step01(0.042, 0.066, aside) * step01(0.002, -0.022, p.y));
  const bridge = step01(-0.012, 0.004, p.y) * step01(0.055, 0.100, p.z) * step01(0.030, 0.012, aside);
  const browSpot = Math.exp(-(((aside - 0.030) / 0.012) ** 2) - ((p.y - 0.044) / 0.009) ** 2) * step01(0.02, 0.05, p.z);
  return mix3(mix3(mix3(WOLF_FLANK, WOLF_SADDLE, step01(0.020, 0.060, p.y) * 0.55), WOLF_RUST, bridge * 0.6), WOLF_PALE, Math.min(1, mask + browSpot * 0.7));
};

// Lies square across the neck, which fills its middle.
const COLLAR = v3(0, -0.075, -0.059);
const collar = (p) => {
  const [y, z] = [p.y - COLLAR.y, p.z - COLLAR.z];
  const [along, around] = [y * 0.77 + z * 0.63, z * 0.77 - y * 0.63];
  return Math.hypot(Math.max(0, Math.hypot(p.x, around) - 0.064), Math.max(0, Math.abs(along) - 0.006)) - 0.006;
};

const SPECIES = {
  hound: {
    body: { centre: v3(0, 0.45, 0), shape: blend(0.06, ellipsoid(0, 0.440, 0.175, 0.092, 0.130, 0.165), ellipsoid(0, 0.468, -0.195, 0.080, 0.098, 0.140), ellipsoid(0, 0.462, 0, 0.078, 0.090, 0.25)), color: houndBody, fur: [0.0024, 60], pile: 0.012 },
    neck: { at: v3(0, 0.515, 0.290), from: v3(0, -0.04, -0.05), to: v3(0, 0.125, 0.085), radii: [0.082, 0.056], color: (p) => mix3(BLACK_FUR, WHITE_FUR, step01(0.030, 0.055, p.z - p.y * 0.55)), pile: 0.011 },
    skull: { at: v3(0, 0.165, 0.115), scale: 1.14 },
    head: [
      { centre: v3(0, 0, 0.012), shape: blend(0.030, ellipsoid(0, 0.012, -0.004, 0.056, 0.052, 0.066), ellipsoid(0, -0.018, 0.030, 0.044, 0.032, 0.044), taperedCapsule(v3(0, -0.010, 0.052), v3(0, -0.018, 0.122), 0.029, 0.021)), color: dogFur, across: 60, down: 44, pile: (p) => 0.0055 * step01(0.150, 0.085, p.z) },
      { centre: v3(0, -0.004, 0.140), shape: ellipsoid(0, -0.004, 0.140, 0.012, 0.009, 0.009), color: LIPS, across: 14, down: 10 },
      { centre: v3(0, -0.040, 0.075), shape: taperedCapsule(v3(0, -0.032, 0.045), v3(0, -0.040, 0.105), 0.018, 0.012), color: WHITE_FUR, across: 20, down: 14 },
      { centre: v3(0, -0.044, 0.118), shape: ellipsoid(0, -0.044, 0.118, 0.012, 0.006, 0.020), color: TONGUE, across: 14, down: 10 },
      ...[-1, 1].map((s) => ({ centre: v3(s * 0.066, -0.006, -0.004), shape: blend(0.02, taperedCapsule(v3(s * 0.045, 0.040, -0.012), v3(s * 0.064, 0.018, -0.004), 0.014, 0.017), ellipsoid(s * 0.070, -0.026, 0.000, 0.0095, 0.052, 0.031)), color: (p) => mix3(TAN_FUR, BLACK_FUR, step01(-0.045, 0.020, p.y) * 0.75), pile: 0.004, comb: DOWNWARD })),
      { centre: COLLAR, shape: collar, color: PATTERN, across: 64, down: 40 },
    ],
    eyes: { x: 0.030, y: 0.018, z: 0.052, radius: 0.0112 },
    tail: { at: v3(0, 0.505, -0.315), centre: v3(0, 0.055, -0.10), shape: blend(0.03, taperedCapsule(v3(0, 0, 0), v3(0, 0.040, -0.125), 0.027, 0.024), taperedCapsule(v3(0, 0.040, -0.125), v3(0, 0.150, -0.205), 0.024, 0.009)), color: (p) => mix3(BLACK_FUR, WHITE_FUR, step01(0.090, 0.115, p.y)), pile: 0.014, rest: -0.25 },
    legs: { front: { x: 0.060, y: 0.42, z: 0.205, upper: 0.20, lower: 0.22, radii: [0.050, 0.027, 0.020] }, hind: { x: 0.062, y: 0.45, z: -0.215, upper: 0.22, lower: 0.23, radii: [0.078, 0.032, 0.020] }, thigh: (p) => mix3(BLACK_FUR, HOUND_LEG, step01(-0.05, -0.15, p.y)), color: HOUND_LEG, sock: HOUND_LEG, foot: WHITE_FUR, pile: [0.012, 0.004] },
    gait: { style: 'trot', stride: 0.95, swing: 0.52, flex: 0.95, hop: 0.02, pitch: 0.025 },
    sitting: { hips: 0.15, footAhead: 0.12, splay: 0.30 },
    print: [0.08, 0.07],
  },
  // High on the leg, narrow in the chest, and the head no higher than the back.
  wolf: {
    body: { centre: v3(0, 0.66, 0), shape: blend(0.09, ellipsoid(0, 0.640, 0.25, 0.128, 0.172, 0.215), ellipsoid(0, 0.735, 0.24, 0.070, 0.085, 0.16), ellipsoid(0, 0.665, -0.27, 0.102, 0.135, 0.185), ellipsoid(0, 0.665, 0, 0.098, 0.122, 0.34)), color: wolfBody, fur: [0.0045, 34], pile: (p) => 0.036 + 0.026 * step01(0.70, 0.80, p.y) * step01(-0.15, 0.20, p.z) + 0.014 * step01(0.54, 0.48, p.y) },
    neck: { at: v3(0, 0.715, 0.395), from: v3(0, -0.04, -0.09), to: v3(0, 0.075, 0.130), radii: [0.146, 0.118], color: (p) => mix3(mix3(WOLF_FLANK, WOLF_SADDLE, step01(0.045, 0.110, p.y - p.z * 0.4)), WOLF_PALE, step01(0.01, 0.07, p.z * 0.6 - p.y)), pile: 0.055 },
    skull: { at: v3(0, 0.105, 0.180), scale: 1.30 },
    head: [
      { centre: v3(0, -0.004, 0.030), shape: blend(0.032, ellipsoid(0, 0.012, -0.006, 0.074, 0.062, 0.084), ellipsoid(0.052, -0.022, -0.006, 0.034, 0.046, 0.046), ellipsoid(-0.052, -0.022, -0.006, 0.034, 0.046, 0.046), taperedCapsule(v3(0, -0.012, 0.070), v3(0, -0.027, 0.184), 0.046, 0.0310)), color: wolfHead, across: 60, down: 48, pile: (p) => mix(0.011 + 0.040 * step01(0.046, 0.078, Math.abs(p.x)) * step01(0.05, 0.0, p.z), 0.0022, step01(0.06, 0.13, p.z)), comb: v3(0, -0.5, -0.8) },
      { centre: v3(0, -0.012, 0.216), shape: ellipsoid(0, -0.012, 0.216, 0.0160, 0.0120, 0.0100), color: LIPS, across: 18, down: 12 },
      ...[-1, 1].map((s) => ({ centre: v3(s * 0.054, 0.082, -0.026), shape: blend(0.01, taperedCapsule(v3(s * 0.046, 0.048, -0.018), v3(s * 0.056, 0.090, -0.028), 0.030, 0.022), taperedCapsule(v3(s * 0.056, 0.090, -0.028), v3(s * 0.063, 0.124, -0.036), 0.022, 0.009)), color: (p) => mix3(WOLF_EAR, WOLF_SADDLE, step01(0.085, 0.125, p.y)), pile: 0.008 })),
    ],
    mouth: { radius: 0.0016, line: [v3(0, -0.0260, 0.2205), v3(0, -0.0400, 0.2145), v3(0.0160, -0.0390, 0.1900), v3(0.0330, -0.0340, 0.1180)] },
    eyes: { x: 0.0345, y: 0.0165, z: 0.0655, radius: 0.0105 },
    tail: { at: v3(0, 0.735, -0.425), centre: v3(0, -0.19, -0.075), shape: blend(0.04, taperedCapsule(v3(0, 0, 0), v3(0, -0.18, -0.080), 0.034, 0.052), taperedCapsule(v3(0, -0.18, -0.080), v3(0, -0.385, -0.095), 0.052, 0.014)), color: (p) => mix3(mix3(WOLF_FLANK, WOLF_SADDLE, step01(-0.06, -0.09, p.z + p.y * 0.05)), WOLF_SADDLE, step01(-0.33, -0.37, p.y)), pile: 0.046, comb: DOWNWARD, rest: 0.04 },
    legs: { front: { x: 0.070, y: 0.60, z: 0.27, upper: 0.29, lower: 0.31, radii: [0.064, 0.032, 0.034] }, hind: { x: 0.076, y: 0.645, z: -0.30, upper: 0.315, lower: 0.33, radii: [0.104, 0.036, 0.034] }, thigh: (p) => mix3(WOLF_FLANK, WOLF_LEG, step01(-0.14, -0.30, p.y)), color: WOLF_LEG, sock: WOLF_LEG, foot: WOLF_PALE, pile: [0.026, 0.0065] },
    gait: { style: 'trot', stride: 1.55, swing: 0.50, flex: 0.95, hop: 0.018, pitch: 0.018 },
    sitting: { hips: 0.19, footAhead: 0.155, splay: 0.28 },
    print: [0.12, 0.10],
  },
  moose: {
    body: { centre: v3(0, 1.44, 0), shape: blend(0.16, ellipsoid(0, 1.42, 0.42, 0.265, 0.40, 0.44), ellipsoid(0, 1.68, 0.36, 0.14, 0.20, 0.36), ellipsoid(0, 1.43, -0.48, 0.270, 0.335, 0.40), ellipsoid(0, 1.42, 0, 0.265, 0.325, 0.58)), color: mooseBody, fur: [0.010, 17], pile: (p) => 0.032 + 0.035 * step01(1.60, 1.88, p.y) + 0.02 * step01(1.22, 1.08, p.y) },
    neck: { at: v3(0, 1.58, 0.74), from: v3(0, -0.08, -0.16), to: v3(0, 0.13, 0.30), radii: [0.255, 0.165], color: MOOSE_COAT, pile: 0.045 },
    skull: { at: v3(0, 0.15, 0.32), scale: 1 },
    head: [
      { centre: v3(0, -0.05, 0.22), shape: blend(0.07, ellipsoid(0, 0.02, 0.05, 0.112, 0.125, 0.170), taperedCapsule(v3(0, -0.02, 0.14), v3(0, -0.155, 0.46), 0.098, 0.082), ellipsoid(0, -0.205, 0.50, 0.088, 0.100, 0.115), ellipsoid(0, -0.215, 0.34, 0.052, 0.050, 0.140)), color: mooseHead, across: 44, down: 40, pile: (p) => mix(0.022, 0.006, step01(0.10, 0.42, p.z)) },
      ...[-1, 1].map((s) => ({ centre: v3(s * 0.047, -0.165, 0.582), shape: ellipsoid(s * 0.047, -0.165, 0.582, 0.017, 0.025, 0.012), color: HOOF, across: 14, down: 10 })),
      ...[-1, 1].map((s) => ({ centre: v3(s * 0.185, 0.165, -0.04), shape: blend(0.02, taperedCapsule(v3(s * 0.085, 0.085, -0.01), v3(s * 0.190, 0.170, -0.04), 0.030, 0.062), taperedCapsule(v3(s * 0.190, 0.170, -0.04), v3(s * 0.285, 0.245, -0.06), 0.060, 0.012)), color: MOOSE_COAT, pile: 0.012 })),
      { centre: v3(0, -0.29, 0.08), shape: blend(0.04, taperedCapsule(v3(0, -0.14, 0.10), v3(0, -0.30, 0.08), 0.060, 0.042), taperedCapsule(v3(0, -0.30, 0.08), v3(0.012, -0.44, 0.07), 0.040, 0.012)), color: MOOSE_COAT, pile: 0.035, comb: DOWNWARD },
      ...LAST_ANTLER,
    ],
    mouth: { radius: 0.004, line: [v3(0, -0.262, 0.594), v3(0.040, -0.256, 0.580), v3(0.070, -0.246, 0.545), v3(0.083, -0.236, 0.500)] },
    eyes: { x: 0.098, y: 0.045, z: 0.135, radius: 0.019 },
    tail: { at: v3(0, 1.52, -0.86), centre: v3(0, -0.05, -0.02), shape: taperedCapsule(v3(0, 0.02, 0), v3(0, -0.10, -0.03), 0.035, 0.018), color: MOOSE_COAT, pile: 0.02, comb: DOWNWARD },
    legs: { front: { x: 0.155, y: 1.24, z: 0.46, upper: 0.60, lower: 0.62, radii: [0.120, 0.058, 0.042] }, hind: { x: 0.165, y: 1.28, z: -0.54, upper: 0.62, lower: 0.64, radii: [0.185, 0.064, 0.044] }, color: MOOSE_COAT, sock: MOOSE_SOCKS, foot: HOOF, pile: [0.026, 0.009] },
    gait: { style: 'trot', stride: 2.1, swing: 0.42, flex: 0.85, hop: 0.035, pitch: 0.02 },
    sitting: { hips: 0.44, footAhead: 0.34, splay: 0.42 },
    print: [0.17, 0.12],
  },
  lynx: {
    size: 1.12,
    body: { centre: v3(0, 0.48, 0), shape: blend(0.06, ellipsoid(0, 0.475, 0.19, 0.092, 0.125, 0.165), ellipsoid(0, 0.500, -0.21, 0.098, 0.125, 0.165), ellipsoid(0, 0.480, 0, 0.088, 0.108, 0.27)), color: lynxBody, fur: [0.0022, 70], pile: (p) => 0.020 + 0.012 * step01(0.42, 0.37, p.y) },
    neck: { at: v3(0, 0.53, 0.29), from: v3(0, -0.03, -0.05), to: v3(0, 0.095, 0.060), radii: [0.088, 0.070], color: LYNX_COAT, pile: 0.026 },
    skull: { at: v3(0, 0.125, 0.075), scale: 1.12 },
    head: [
      { centre: v3(0, 0, 0.02), shape: blend(0.025, ellipsoid(0, 0.008, 0, 0.072, 0.066, 0.070), ellipsoid(0, -0.024, 0.056, 0.036, 0.029, 0.036), ellipsoid(0.056, -0.038, 0.000, 0.026, 0.046, 0.024), ellipsoid(-0.056, -0.038, 0.000, 0.026, 0.046, 0.024)), color: lynxHead, across: 44, down: 36, pile: (p) => mix(0.008, 0.022, step01(0.050, 0.072, Math.abs(p.x)) * step01(0.01, -0.03, p.y)) * step01(0.085, 0.045, p.z), comb: v3(0, -0.8, -0.6) },
      ...[-1, 1].map((s) => ({ centre: v3(s * 0.050, 0.075, -0.010), shape: taperedCapsule(v3(s * 0.044, 0.045, -0.004), v3(s * 0.060, 0.115, -0.016), 0.026, 0.005), color: (p) => mix3(LYNX_COAT, LYNX_TUFT, step01(0.075, 0.100, p.y)), pile: 0.006 })),
      ...[-1, 1].map((s) => ({ centre: v3(s * 0.063, 0.135, -0.019), shape: taperedCapsule(v3(s * 0.060, 0.110, -0.016), v3(s * 0.066, 0.162, -0.024), 0.006, 0.0025), color: LYNX_TUFT, across: 10, down: 12 })),
      { centre: v3(0, -0.012, 0.0895), shape: blend(0.006, ellipsoid(0, -0.010, 0.0895, 0.0125, 0.0055, 0.0060), ellipsoid(0, -0.015, 0.0900, 0.0055, 0.0060, 0.0050)), color: [0.095, 0.050, 0.045], across: 20, down: 14 },
    ],
    mouth: { radius: 0.0011, line: [v3(0, -0.018, 0.0932), v3(0, -0.029, 0.0920), v3(0.008, -0.036, 0.0885), v3(0.020, -0.037, 0.0815)] },
    eyes: { x: 0.029, y: 0.014, z: 0.062, radius: 0.0105 },
    tail: { at: v3(0, 0.56, -0.36), centre: v3(0, -0.02, -0.06), shape: taperedCapsule(v3(0, 0, 0), v3(0, -0.070, -0.070), 0.031, 0.029), color: (p) => mix3(LYNX_COAT, LYNX_TUFT, step01(-0.052, -0.066, p.y)), pile: 0.018, comb: DOWNWARD },
    legs: { front: { x: 0.056, y: 0.44, z: 0.21, upper: 0.21, lower: 0.23, radii: [0.050, 0.031, 0.030] }, hind: { x: 0.064, y: 0.47, z: -0.23, upper: 0.23, lower: 0.24, radii: [0.080, 0.034, 0.030] }, color: LYNX_COAT, sock: LYNX_COAT, foot: LYNX_WHITE, pile: [0.018, 0.013] },
    gait: { style: 'trot', stride: 1.1, swing: 0.55, flex: 0.95, hop: 0.02, pitch: 0.02 },
    sitting: { hips: 0.135, footAhead: 0.11, splay: 0.30 },
    print: [0.11, 0.10],
  },
  deer: {
    body: { centre: v3(0, 0.66, 0), shape: blend(0.09, ellipsoid(0, 0.65, 0.22, 0.115, 0.165, 0.23), ellipsoid(0, 0.675, -0.23, 0.125, 0.160, 0.21), ellipsoid(0, 0.655, 0, 0.115, 0.135, 0.32)), color: deerBody, fur: [0.0028, 34], pile: (p) => 0.020 + 0.016 * step01(-0.38, -0.42, p.z) },
    neck: { at: v3(0, 0.73, 0.36), from: v3(0, -0.05, -0.05), to: v3(0, 0.215, 0.115), radii: [0.098, 0.056], color: DEER_COAT, pile: 0.024 },
    skull: { at: v3(0, -0.150, -0.055), scale: 1.16 },
    head: [
      { centre: v3(0, 0.325, 0.19), shape: blend(0.03, ellipsoid(0, 0.335, 0.17, 0.045, 0.052, 0.070), taperedCapsule(v3(0, 0.325, 0.20), v3(0, 0.285, 0.305), 0.036, 0.022)), color: deerHead, across: 40, down: 36, pile: (p) => mix(0.010, 0.002, step01(0.19, 0.27, p.z)) },
      ...[-1, 1].map((s) => ({ centre: v3(s * 0.0105, 0.291, 0.3225), shape: ellipsoid(s * 0.0105, 0.291, 0.3225, 0.0045, 0.0035, 0.0030), color: LIPS, across: 12, down: 8 })),
      ...[-1, 1].map((s) => ({ centre: v3(s * 0.066, 0.415, 0.13), shape: blend(0.01, taperedCapsule(v3(s * 0.036, 0.375, 0.14), v3(s * 0.066, 0.415, 0.13), 0.013, 0.024), taperedCapsule(v3(s * 0.066, 0.415, 0.13), v3(s * 0.092, 0.470, 0.12), 0.024, 0.006)), color: DEER_COAT, pile: 0.007 })),
    ],
    mouth: { radius: 0.0011, line: [v3(0, 0.2735, 0.3235), v3(0.011, 0.274, 0.3205), v3(0.021, 0.280, 0.300), v3(0.0258, 0.290, 0.262)] },
    eyes: { x: 0.040, y: 0.348, z: 0.200, radius: 0.011 },
    legs: { front: { x: 0.070, y: 0.56, z: 0.27, upper: 0.27, lower: 0.29, radii: [0.050, 0.021, 0.013] }, hind: { x: 0.078, y: 0.62, z: -0.30, upper: 0.30, lower: 0.32, radii: [0.082, 0.024, 0.013] }, color: DEER_COAT, foot: HOOF, pile: [0.014, 0.004] },
    gait: { style: 'bound', stride: 2.9, swing: 0.85, flex: 1.5, hop: 0.30, pitch: 0.17 },
    print: [0.13, 0.05],
  },
  fox: {
    body: { centre: v3(0, 0.34, 0), shape: blend(0.05, ellipsoid(0, 0.330, 0.165, 0.066, 0.092, 0.135), ellipsoid(0, 0.350, -0.17, 0.064, 0.076, 0.125), ellipsoid(0, 0.352, 0, 0.056, 0.062, 0.22)), color: foxBody, fur: [0.0030, 48], pile: (p) => 0.024 + 0.010 * step01(0.30, 0.26, p.y) },
    neck: { at: v3(0, 0.375, 0.25), from: v3(0, -0.02, -0.04), to: v3(0, 0.075, 0.075), radii: [0.066, 0.050], color: (p) => mix3(FOX_COAT, FOX_WHITE, step01(0.02, 0.05, p.z - p.y * 0.5) * step01(0.05, 0.01, p.y)), pile: 0.032 },
    skull: { at: v3(0, -0.010, -0.010), scale: 1.12 },
    head: [
      { centre: v3(0, 0.092, 0.13), shape: blend(0.025, ellipsoid(0, 0.100, 0.115, 0.054, 0.046, 0.058), taperedCapsule(v3(0, 0.088, 0.15), v3(0, 0.070, 0.238), 0.029, 0.012)), color: foxHead, across: 40, down: 36, pile: (p) => mix(0.013 + 0.014 * step01(0.030, 0.050, Math.abs(p.x)) * step01(0.13, 0.10, p.z), 0.002, step01(0.13, 0.20, p.z)) },
      ...[-1, 1].map((s) => ({ centre: v3(s * 0.038, 0.158, 0.092), shape: taperedCapsule(v3(s * 0.032, 0.130, 0.095), v3(s * 0.046, 0.200, 0.088), 0.021, 0.004), color: (p) => mix3(FOX_COAT, FOX_SOCKS, step01(0.155, 0.175, p.y)), pile: 0.006 })),
      { centre: v3(0, 0.0745, 0.2445), shape: ellipsoid(0, 0.0745, 0.2445, 0.0085, 0.0068, 0.0070), color: LIPS, across: 18, down: 12 },
    ],
    mouth: { radius: 0.0010, line: [v3(0, 0.066, 0.2495), v3(0, 0.0605, 0.2455), v3(0.011, 0.0640, 0.228), v3(0.0190, 0.0705, 0.190)] },
    eyes: { x: 0.026, y: 0.110, z: 0.162, radius: 0.0085 },
    tail: { at: v3(0, 0.375, -0.28), centre: v3(0, -0.02, -0.20), shape: blend(0.04, taperedCapsule(v3(0, 0, 0), v3(0, -0.02, -0.16), 0.026, 0.055), taperedCapsule(v3(0, -0.02, -0.16), v3(0, 0.0, -0.40), 0.056, 0.012)), color: (p) => mix3(FOX_COAT, FOX_WHITE, step01(-0.30, -0.33, p.z)), pile: 0.044, comb: v3(0, 0, -0.9), rest: -0.50 },
    legs: { front: { x: 0.045, y: 0.29, z: 0.19, upper: 0.14, lower: 0.15, radii: [0.032, 0.013, 0.010] }, hind: { x: 0.044, y: 0.325, z: -0.19, upper: 0.165, lower: 0.16, radii: [0.050, 0.015, 0.010] }, color: FOX_COAT, sock: FOX_SOCKS, foot: FOX_SOCKS, pile: [0.014, 0.003] },
    gait: { style: 'trot', stride: 1.15, swing: 0.62, flex: 1.0, hop: 0.03, pitch: 0.03 },
    print: [0.11, 0.05],
  },
  hare: {
    size: 1.25,
    body: { centre: v3(0, 0.19, -0.02), shape: blend(0.05, ellipsoid(0, 0.205, -0.09, 0.085, 0.100, 0.135), ellipsoid(0, 0.185, 0.08, 0.062, 0.074, 0.115)), color: hareBody, fur: [0.0030, 56], pile: 0.018 },
    neck: { at: v3(0, 0.22, 0.16), from: v3(0, -0.02, -0.03), to: v3(0, 0.035, 0.03), radii: [0.050, 0.038], color: HARE_COAT, pile: 0.016 },
    skull: { at: v3(0, 0, 0), scale: 1.05 },
    head: [
      { centre: v3(0, 0.055, 0.06), shape: blend(0.02, ellipsoid(0, 0.060, 0.050, 0.038, 0.041, 0.052), ellipsoid(0, 0.048, 0.090, 0.024, 0.024, 0.030)), color: HARE_COAT, across: 36, down: 30, pile: (p) => mix(0.009, 0.0012, step01(0.07, 0.11, p.z)) },
      { centre: v3(0, 0.0535, 0.1180), shape: ellipsoid(0, 0.0535, 0.1180, 0.0058, 0.0040, 0.0040), color: [0.10, 0.055, 0.050], across: 14, down: 10 },
      ...[-1, 1].map((s) => ({ centre: v3(s * 0.022, 0.15, 0.020), shape: blend(0.01, taperedCapsule(v3(s * 0.015, 0.09, 0.035), v3(s * 0.022, 0.15, 0.020), 0.012, 0.018), taperedCapsule(v3(s * 0.022, 0.15, 0.020), v3(s * 0.030, 0.215, 0.000), 0.018, 0.007)), color: (p) => mix3(HARE_COAT, HARE_EAR_TIP, step01(0.185, 0.195, p.y)), pile: 0.003 })),
    ],
    mouth: { radius: 0.0008, line: [v3(0, 0.0500, 0.1205), v3(0, 0.0400, 0.1190), v3(0.005, 0.0365, 0.1160), v3(0.011, 0.0365, 0.1115)] },
    eyes: { x: 0.032, y: 0.068, z: 0.066, radius: 0.0085 },
    tail: { at: v3(0, 0.21, -0.215), centre: v3(0, 0, 0), shape: ellipsoid(0, 0, 0, 0.032, 0.034, 0.030), color: HARE_WHITE, pile: 0.016 },
    legs: { front: { x: 0.034, y: 0.15, z: 0.12, upper: 0.07, lower: 0.08, radii: [0.024, 0.014, 0.011] }, hind: { x: 0.056, y: 0.17, z: -0.10, upper: 0.09, lower: 0.09, radii: [0.050, 0.020, 0.014] }, color: HARE_COAT, foot: HARE_COAT, pile: [0.012, 0.007] },
    gait: { style: 'bound', stride: 1.7, swing: 1.0, flex: 1.1, hop: 0.17, pitch: 0.24, crouch: 1 },
    print: [0.12, 0.05],
  },
};

const GAIT_PHASES = {
  bound: { front: [0, 0.35], hind: [Math.PI * 0.95, Math.PI * 0.95 + 0.25] },
  trot: { front: [0, Math.PI], hind: [Math.PI, Math.PI * 2] },
};

let materials;
export const animalMaterials = () => {
  materials ??= {
    // The mirror layer behind the retina sends headlight beams straight back.
    eye: villageMaterial({ vertexColors: true, roughness: 0.2 }, {
      fragmentEmissive: `{
        vec3 beamDirection;
        float beam = headIrradiance(vWorldPoint, beamDirection).g;
        totalEmissiveRadiance += vec3(0.62, 1.0, 0.66) * 22.0 * (1.0 - exp(-beam * 180.0));
      }`,
    }),
  };
  return materials;
};

const lipLine = ({ line, radius }, side) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line.map(({ x, y, z }) => v3(side * x, y, z))), 14, radius, 5);

function sittingPose({ body, legs: { front, hind }, sitting: { hips, footAhead, splay } }) {
  const pivotY = body.centre.y;
  const heightWhenPitched = (pitch) => front.y - (front.y - pivotY) * Math.cos(pitch) + front.z * Math.sin(pitch);
  const hipsWhenPitched = (pitch) => heightWhenPitched(pitch) + (hind.y - pivotY) * Math.cos(pitch) - hind.z * Math.sin(pitch);
  let pitch = 0;
  while (hipsWhenPitched(pitch) > hips && pitch > -1.2) pitch -= 0.005;
  const drop = hips - hind.radii[2];
  const reach = Math.min(Math.hypot(drop, footAhead), hind.upper + hind.lower - 0.001);
  const knee = Math.acos((hind.upper ** 2 + hind.lower ** 2 - reach ** 2) / (2 * hind.upper * hind.lower));
  const thigh = Math.atan2(footAhead, drop) + Math.acos((hind.upper ** 2 + reach ** 2 - hind.lower ** 2) / (2 * hind.upper * reach));
  return { pitch, height: heightWhenPitched(pitch), thigh: -thigh - pitch, shin: Math.PI - knee, splay };
}

// Standing, the hind legs lean back to the hock and the shank comes forward again.
const HOCK = { hip: 0.30, shin: -0.38 };
const straight = { hip: 0, shin: 0 };

const landings = (phase) => Math.floor((phase + 0.6 + Math.PI) / (Math.PI * 2));

export class Animal {
  constructor(kind) {
    const spec = SPECIES[kind];
    const { eye } = animalMaterials();
    this.kind = kind;
    this.gait = spec.gait;
    this.print = spec.print;
    this.root = new THREE.Group();
    this.root.scale.setScalar(spec.size ?? 1);
    this.torso = new THREE.Group();
    this.root.add(this.torso);
    this.pivotY = spec.body.centre.y;
    this.torso.position.y = this.pivotY;
    const inner = new THREE.Group();
    inner.position.y = -this.pivotY;
    this.torso.add(inner);

    const sculpted = (parts, mouth) => {
      const figure = new Figure();
      if (mouth) for (const s of [-1, 1]) figure.add(lipLine(mouth, s), LIPS);
      for (const { centre, shape, color, pile, comb, across = 30, down = 24 } of parts) figure.sculpt(centre, shape, color, { across, down, pile, comb, reach: 0.75 });
      return growCoat(figure.build(furMaterials().undercoat));
    };
    inner.add(sculpted([{ ...spec.body, shape: furry(spec.body.shape, ...spec.body.fur), across: 40, down: 44, comb: TAILWARD }]));

    this.neck = new THREE.Group();
    this.neck.position.copy(spec.neck.at);
    const { from, to, radii, color, pile } = spec.neck;
    this.neck.add(sculpted([{ centre: from.clone().lerp(to, 0.5), shape: taperedCapsule(from, to, ...radii), color, pile, comb: TAILWARD, across: 24, down: 30 }]));
    const skull = new THREE.Group();
    skull.position.copy(spec.skull.at);
    skull.scale.setScalar(spec.skull.scale);
    const bareAroundEyes = (pile) => (p) => {
      const { x, y, z, radius } = spec.eyes;
      const toEye = Math.hypot(Math.abs(p.x) - x, p.y - y, p.z - z);
      return (typeof pile === 'function' ? pile(p) : pile) * step01(radius * 1.1, radius * 3.2, toEye);
    };
    skull.add(sculpted(spec.head.map(({ pile, ...part }) => ({ comb: BACKWARD, ...part, pile: pile && bareAroundEyes(pile) })), spec.mouth));
    this.neck.add(skull);
    this.eyes = [-1, 1].map((s) => {
      const { x, y, z, radius } = spec.eyes;
      const ball = new Figure().sculpt(v3(0, 0, 0), ellipsoid(0, 0, 0, radius, radius, radius), EYE_BASE, { across: 18, down: 12 }).build(eye);
      ball.position.set(s * x, y, z);
      skull.add(ball);
      return ball;
    });
    inner.add(this.neck);

    if (spec.tail) {
      this.tail = new THREE.Group();
      this.tailRest = spec.tail.rest ?? 0.35;
      this.tail.position.copy(spec.tail.at);
      this.tail.add(sculpted([{ comb: BACKWARD, across: 24, down: 30, ...spec.tail }]));
      inner.add(this.tail);
    }

    this.legs = [];
    for (const end of ['front', 'hind']) {
      const { x, y, z, radii: [thigh, knee, ankle] } = spec.legs[end];
      const stance = end === 'hind' ? HOCK : straight;
      const upper = spec.legs[end].upper / Math.cos(stance.hip);
      const lower = spec.legs[end].lower / Math.cos(stance.hip + stance.shin);
      GAIT_PHASES[spec.gait.style][end].forEach((offset, i) => {
        const hip = new THREE.Group();
        const shin = new THREE.Group();
        hip.position.set((i ? 1 : -1) * x, y, z);
        shin.position.y = -upper;
        hip.add(sculpted([{ centre: v3(0, -upper / 2, 0), shape: taperedCapsule(v3(0, 0, 0), v3(0, -upper, 0), thigh, knee), color: spec.legs.thigh ?? spec.legs.color, pile: (p) => mix(...spec.legs.pile, step01(0, -upper, p.y)), comb: DOWNWARD, across: 16, down: 20 }]), shin);
        shin.add(sculpted([{ centre: v3(0, -lower / 2, 0), shape: blend(0.01, taperedCapsule(v3(0, 0, 0), v3(0, -lower + ankle, 0), knee * 0.95, ankle), ellipsoid(0, -lower + ankle * 0.8, ankle * 0.7, ankle * 1.25, ankle * 0.9, ankle * 1.9)), color: (p) => mix3(mix3(spec.legs.color, spec.legs.sock ?? spec.legs.color, step01(-lower * 0.05, -lower * 0.25, p.y)), spec.legs.foot, step01(-lower * (spec.legs.sock ? 0.86 : 0.55), -lower * (spec.legs.sock ? 0.90 : 0.8), p.y)), pile: spec.legs.pile[1], comb: DOWNWARD, across: 14, down: 20 }]));
        inner.add(hip);
        this.legs.push({ hip, shin, offset, stance, hind: end === 'hind', side: i ? 1 : -1 });
      });
    }
    this.phase = 0;
    this.effort = 0;
    this.seated = 0;
    if (spec.sitting) this.seat = sittingPose(spec);
  }

  // Sits the way a dog does: front legs upright, haunches down.
  sit() {
    const { seat, seated: s } = this;
    this.torso.position.y += (seat.height - this.pivotY) * s;
    this.torso.rotation.x += seat.pitch * s;
    this.neck.rotation.x -= seat.pitch * 0.75 * s;
    for (const { hip, shin, stance, hind, side } of this.legs) {
      hip.rotation.x += (hind ? seat.thigh - stance.hip : -seat.pitch) * s;
      hip.rotation.z = hind ? side * seat.splay * s : 0;
      shin.rotation.x += hind ? (seat.shin - stance.shin) * s : 0;
    }
  }

  // Returns true at the moment the feet land, once per stride.
  animate(dt, speed, gaze, viewDistance) {
    const { stride, swing, flex, hop, pitch, crouch = 0 } = this.gait;
    const before = this.phase;
    this.phase += ((speed / stride) * Math.PI * 2 * dt);
    this.effort += (Math.min(1, speed / (stride * 1.6)) - this.effort) * (1 - Math.exp(-9 * dt));
    const { effort, phase } = this;
    const lift = Math.max(0, Math.sin(phase + 0.6));
    const sitting = crouch * (1 - effort);
    this.torso.position.y = this.pivotY + lift * hop * effort - sitting * 0.05;
    this.torso.rotation.x = Math.cos(phase + 0.6) * -pitch * effort - sitting * 0.28;
    for (const { hip, shin, offset, stance, hind } of this.legs) {
      const p = phase + offset;
      const fold = Math.max(0, -Math.cos(p)) * flex * effort;
      const upright = 1 - sitting;
      hip.rotation.x = stance.hip * upright + Math.sin(p) * swing * effort * (hind ? 1.1 : 1) + (hind ? fold * 0.25 - sitting * 0.95 : sitting * 0.25);
      shin.rotation.x = stance.shin * upright + (hind ? sitting * 1.9 - fold * 0.9 : fold);
    }
    const alert = 1 - effort;
    this.neck.rotation.set(effort * 0.42 - Math.cos(phase + 0.6) * -pitch * effort * 0.7, gaze * (0.35 + 0.65 * alert), 0);
    if (this.tail) this.tail.rotation.set(this.tailRest * alert - 0.12 * effort * Math.sin(phase), 0.18 * Math.sin(phase * 0.5) * effort, 0);
    if (this.seated) this.sit();
    for (const eye of this.eyes) eye.scale.setScalar(clamp(viewDistance / 11, 1, 3.4));
    return landings(phase) > landings(before);
  }
}
