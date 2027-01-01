import * as THREE from 'three';
import { groundHeight, houses } from './layout.js';
import { breakable, solidBox, solidPost } from './colliders.js';
import { growSmallTree } from './trees.js';
import { makeRandom } from './util.js';
import { SHAPES } from './washingLine.js';
import { fieldstone } from './fieldstone.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const tint = (hex, brightness = 1) => new THREE.Color(hex).multiplyScalar(brightness);
const SNOW = tint(0xffffff);
const GREY_BOARDS = tint(0x7b746a);
const OLD_WOOD = tint(0x5d5146);
const TAR_PAPER = tint(0x2b2a2c);
const DARKNESS = tint(0x060505);
const STRAW = tint(0xa88d52);

// What stands in whose yard. at: from the middle of the house, metres to the right and metres out towards the road, as somebody sees it who comes out of the door. turn: how far it looks away from the road.
const YARDS = {
  kuuse: [
    { build: appleTree, at: [-7.4, 11.5] },
    { build: appleTree, at: [-15.6, 11.5], variant: 1 },
    { build: appleTree, at: [2, 12.5], variant: 1 },
    { build: washing, at: [-13.6, 6.4], turn: 0.1, items: [['sheet', 0xd9d4c6], ['sheet', 0xcfd4dc], ['towel', 0xb4574a], ['shirt', 0xb9c1cb]] },
  ],
  kase: [
    { build: appleTree, at: [-8.5, 6.5] },
    { build: appleTree, at: [-15, 6], scale: 0.85 },
    { build: hive, at: [-10.4, 2.8], turn: 0.1, paint: 0xb8862f },
    { build: hive, at: [-12.4, 3.4], turn: -0.1, paint: 0x47684a },
    { build: hive, at: [-14.5, 2.9], turn: 0.05, paint: 0x6f93a8 },
    { build: hive, at: [-16.5, 3.6], turn: 0.18, paint: 0xa5562c },
  ],
  tamme: [
    { build: milkStand, at: [-8, 14.4], turn: 0 },
    { build: kennel, at: [6.6, 7], turn: -0.5 },
    { build: appleTree, at: [2, 12] },
    { build: appleTree, at: [11.5, 10.5], scale: 1.05 },
  ],
  saare: [
    { build: lilacs, at: [8.6, 4], to: [8.6, -4], count: 5 },
  ],
  nurme: [
    { build: cellar, at: [14, 4.5], turn: -0.8 },
    { build: outhouse, at: [10.6, -6], turn: 0.1, look: 'grey' },
    { build: appleTree, at: [4, 10.6] },
    { build: appleTree, at: [-3, 10], scale: 0.9 },
  ],
  mae: [
    { build: outhouse, at: [9.6, -3.4], turn: 0, look: 'red' },
    { build: appleTree, at: [8.6, 9.4] },
    { build: appleTree, at: [2.6, 11], variant: 1 },
    { build: appleTree, at: [-2.4, 11], variant: 1, scale: 0.9 },
  ],
  poldu: [
    { build: outhouse, at: [11, -1.4], turn: 0.04, look: 'grey' },
    { build: outhouse, at: [13, -1.2], turn: 0, look: 'red' },
    { build: outhouse, at: [15, -1.5], turn: -0.05, look: 'green' },
    { build: appleTree, at: [-3.4, 11] },
    { build: appleTree, at: [3.6, 11.4] },
    { build: appleTree, at: [10.6, 10.8] },
  ],
  oja: [
    { build: lilacs, at: [-8.4, 5.6], to: [-8.4, -3.4], count: 6 },
    { build: washing, at: [-14, 8.2], turn: 0.12, items: [['towel', 0xd6d0bf], ['shirt', 0x9c3b34], ['longJohns', 0xcdc6b2], ['sock', 0xa32a20], ['sock', 0x2b4a86]] },
    { build: appleTree, at: [-3.4, 11] },
  ],
  metsa: [
    { build: logHive, at: [-10.4, 4.4], turn: 0.2, tall: 1.9 },
    { build: logHive, at: [-12.2, 3.2], turn: -0.1, tall: 1.55 },
    { build: logHive, at: [-11.4, 1.2], turn: 0.35, tall: 1.7 },
    { build: outhouse, at: [11.6, -8.6], turn: 0.1, look: 'grey' },
  ],
  lounatalu: [
    { build: outhouse, at: [13, 3.6], turn: 0, look: 'white' },
    { build: appleTree, at: [1.5, 11.2], variant: 1 },
    { build: appleTree, at: [5.5, 11.4], variant: 1 },
    { build: appleTree, at: [9.5, 11.2], variant: 1 },
    { build: kennel, at: [-3.6, 7.4], turn: -0.3 },
  ],
  jarve: [
    { build: lilacs, at: [-7.6, 4], to: [-7.6, -3.6], count: 5 },
    { build: washing, at: [-14, 0.6], turn: 0.15, items: [['sheet', 0xd9d4c6], ['towel', 0x6f93a8], ['mitten', 0x2f5f3c], ['mitten', 0x2f5f3c]] },
  ],
  pihla: [
    { build: lilacs, at: [7.6, 8.4], to: [13.6, 9.2], count: 5 },
    { build: washing, at: [12.4, 3.4], turn: -0.15, items: [['shirt', 0xa8402f], ['shirt', 0x47684a], ['towel', 0xd6d0bf], ['sheet', 0xd9d4c6]] },
    { build: appleTree, at: [1.4, 9.6], scale: 0.9 },
  ],
  lepa: [
    { build: cellar, at: [14.5, 6], turn: -0.8 },
    { build: kennel, at: [-5.6, 8.6], turn: -0.6 },
    { build: appleTree, at: [1.5, 13.5] },
    { build: appleTree, at: [8, 14] },
  ],
  soo: [
    { build: boatOuthouse, at: [-12, 1.4], turn: 0.5 },
    { build: washing, at: [-13.6, 7.6], turn: 0.1, items: [['longJohns', 0xcdc6b2], ['sock', 0x55606a], ['sock', 0x7a5a38], ['sock', 0x2f5f3c], ['shirt', 0x35506f]] },
  ],
  kivi: [
    { build: washing, at: [12.4, 4.6], turn: -0.1, items: [['longJohns', 0xb4574a, 0.7], ['longJohns', 0x6f93a8, 0.62], ['longJohns', 0xb8862f, 0.55], ['shirt', 0x7aa06a, 0.7], ['shirt', 0xd6d0bf, 0.62], ['sock', 0xa32a20, 0.8], ['sock', 0x2b4a86, 0.8], ['sock', 0xb8862f, 0.7]] },
    { build: appleTree, at: [11, 11], variant: 1 },
    { build: appleTree, at: [-1.6, 11.4], scale: 0.85 },
  ],
  vana: [
    { build: lilacs, at: [-9.6, 5.4], to: [-10.2, -4.6], count: 7 },
    { build: lilacs, at: [-13.6, 9.6], to: [-8, 10.6], count: 5 },
    { build: outhouse, at: [-14.4, -3], turn: 0.25, look: 'grey' },
    { build: appleTree, at: [1.8, 10] },
  ],
};

// What has an answer for whoever stops beside it: its kind, whose it is, where it stands, and the parts of it that may move.
export const yardThings = [];

const placeIn = (house, [right, out]) => ({ x: house.x + house.right.x * right + house.front.x * out, z: house.z + house.right.z * right + house.front.z * out });

function standAt(kit, { house, at, turn = 0 }) {
  const { x, z } = placeIn(house, at);
  kit.setFrame(x, groundHeight(x, z), z, house.yaw + turn);
}

function appleTree(_, { house, at, variant = 0, scale = 1, vegetation }) {
  growSmallTree(vegetation, { species: 'apple', variant, ...placeIn(house, at), scale, radius: variant ? 0.12 : 0.2, kind: 'appleTree', house });
}

function lilacs(_, { house, at, to, count, vegetation, random }) {
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const spot = at.map((from, k) => from + (to[k] - from) * t + random.range(-0.25, 0.25));
    growSmallTree(vegetation, { species: 'lilac', ...placeIn(house, spot), scale: random.range(1.0, 1.3), radius: 0.42, solidKind: 'fence', kind: 'lilac', house });
  }
}

// Rounded, and out over the edge on every side.
function snowLoaf(kit, { x = 0, y, z = 0, wide, deep, high, slope = 0 }) {
  const rounded = (t) => Math.sqrt(Math.max(0, 1 - Math.abs(t * 2 - 1) ** 3.2));
  kit.grid('snow', 10, 8, (u, v) => {
    const crown = rounded(u) * rounded(v);
    const out = 0.94 + 0.09 * Math.sqrt(crown);
    const [across, along] = [(u - 0.5) * wide * out, (0.5 - v) * deep * out];
    return v3(x + across, y + along * slope + high * crown * (0.92 + 0.10 * Math.sin(across * 5 + along * 7 + x)) - 0.03 * (1 - crown), z + along);
  }, SNOW);
}

// Boards on four sides, higher in front than at the back. Each side is in a few pieces, because they fly apart.
// doorway: what the front leaves open, if anybody is to go in.
function boardedWalls(kit, { wide, deep, front, back, foot = 0, paint, doorway = null }) {
  const [w, d] = [wide / 2, deep / 2];
  const side = (a, b, topA, topB) => {
    const count = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.33));
    for (let i = 0; i < count; i++) {
      const [s, t] = [i / count, (i + 1) / count];
      const at = (k, y) => v3(a[0] + (b[0] - a[0]) * k, y, a[1] + (b[1] - a[1]) * k);
      kit.startBit();
      kit.quad('boardV', at(s, foot), at(t, foot), at(t, topA + (topB - topA) * t), at(s, topA + (topB - topA) * s), paint.clone().multiplyScalar(0.9 + 0.2 * ((i * 7 + 3) % 5) / 5));
    }
  };
  const board = (left, right, from, to, shade) => {
    kit.startBit();
    kit.quad('boardV', v3(left, from, d), v3(right, from, d), v3(right, to, d), v3(left, to, d), paint.clone().multiplyScalar(shade));
  };
  if (doorway) {
    const half = doorway.wide / 2;
    board(-w, -half, foot, front, 0.94);
    board(half, w, foot, front, 1.02);
    board(-half, half, doorway.foot + doorway.high, front, 0.98);
    board(-half, half, foot, doorway.foot, 0.9);
  } else side([-w, d], [w, d], front, front);
  side([w, -d], [-w, -d], back, back);
  side([w, d], [w, -d], front, back);
  side([-w, -d], [-w, d], back, front);
}

function leanToRoof(kit, { wide, deep, front, back, overhang = 0.09, snow = 0.2, paint = TAR_PAPER }) {
  const slope = (front - back) / deep;
  const middle = (front + back) / 2 + 0.02;
  kit.box('paint', 0, middle, 0, wide + overhang * 2, 0.035, (deep + overhang * 2) * Math.hypot(1, slope), paint, { tilt: new THREE.Euler(-Math.atan(slope), 0, 0), skipBottom: false });
  snowLoaf(kit, { y: middle + 0.015, wide: wide + overhang * 2 + 0.03, deep: deep + overhang * 2 + 0.05, high: snow, slope });
}

// A flat piece with any outline, seen from the front. Its texture lies on it as on a wall.
function plate(kit, material, outline, z, paint) {
  for (const corners of THREE.ShapeUtils.triangulateShape(outline.map(([x, y]) => new THREE.Vector2(x, y)), [])) {
    kit.triangle(material, ...corners.map((i) => v3(...outline[i], z)), paint);
  }
}

export const HEART = Array.from({ length: 14 }, (_, i) => {
  const t = Math.PI - (i / 14) * Math.PI * 2;
  return [0.0042 * 16 * Math.sin(t) ** 3, 0.0042 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))];
}).reverse();

export const HEART_UP = 1.58;

const OUTHOUSES = {
  grey: { paint: GREY_BOARDS, door: tint(0x6a6258), trim: OLD_WOOD },
  red: { paint: tint(0x7f2f25), door: tint(0x8d3a2d), trim: tint(0xb9b2a4) },
  green: { paint: tint(0x47604a), door: tint(0x556f57), trim: tint(0xb9b2a4) },
  white: { paint: tint(0xb7b2a6), door: tint(0x3f6488), trim: tint(0xc9c5ba) },
  boat: { paint: GREY_BOARDS, door: tint(0x4f7388), trim: tint(0xc9c5ba) },
};
const OUTHOUSE = { wide: 1.02, deep: 1.28, front: 2.02, back: 1.74 };

const DOORWAY = { wide: 0.68, high: 1.62, foot: 0.14 };

function doorFrame(kit, { trim }, z) {
  const { wide, high, foot } = DOORWAY;
  for (const s of [-1, 1]) kit.box('paint', s * (wide / 2 + 0.03), foot + high / 2, z, 0.05, high + 0.06, 0.05, trim);
  kit.box('paint', 0, foot + high + 0.03, z, wide + 0.11, 0.06, 0.05, trim);
}

function doorWithHeart(kit, { door, trim }, z) {
  const { wide, high, foot } = DOORWAY;
  kit.box('boardV', 0, foot + high / 2, z, wide, high, 0.04, door);
  for (const y of [0.45, 1.36]) kit.box('paint', 0, y, z + 0.026, wide - 0.06, 0.08, 0.018, trim);
  plate(kit, 'paint', HEART.map(([x, y]) => [x, y + HEART_UP]), z + 0.0215, DARKNESS);
  kit.box('metal', wide / 2 - 0.07, 0.95, z + 0.03, 0.03, 0.10, 0.03, tint(0x4a4c50));
}

function outhouse(kit, options) {
  const { house, look } = options;
  const { wide, deep, front, back } = OUTHOUSE;
  standAt(kit, options);
  kit.mound(0, -0.1, 1.05, 0.14);
  let door;
  const piece = breakable(kit, { kind: 'outhouse', house }, () => {
    solidBox(kit, 0, 0, wide / 2 + 0.04, deep / 2 + 0.04, 'house');
    boardedWalls(kit, { ...OUTHOUSE, paint: OUTHOUSES[look].paint, doorway: DOORWAY });
    kit.asOneBit(() => doorFrame(kit, OUTHOUSES[look], deep / 2 + 0.02));
    door = kit.asOneBit(() => doorWithHeart(kit, OUTHOUSES[look], deep / 2 + 0.02));
    kit.asOneBit(() => leanToRoof(kit, { wide, deep, front, back }));
  });
  return { kind: 'outhouse', piece, door: { bit: door, out: deep / 2 + 0.02 }, room: { wide, deep, high: back } };
}

function oar(kit, blade, grip) {
  const wood = tint(0xb39b74);
  const neck = blade.clone().lerp(grip, 0.32);
  kit.cylinder('paint', neck, grip, 0.022, 0.020, 6, wood);
  kit.cylinder('paint', blade, neck, 0.055, 0.024, 4, wood);
}

// Half an old rowing boat, stood on its end with the bow up, as on the coast.
function boatOuthouse(kit, options) {
  const { house } = options;
  const [tall, half, keel] = [2.75, 0.66, 0.92];
  const fullness = (t) => (1 - t ** 2.4) ** 0.62 * (0.90 + 0.10 * Math.sin(Math.PI * Math.min(1, t * 1.6)));
  const tar = tint(0x3a3430);
  standAt(kit, options);
  kit.mound(0, -0.3, 1.15, 0.16);
  const piece = breakable(kit, { kind: 'outhouse', house }, () => {
    solidBox(kit, 0, -0.35, half + 0.04, 0.55, 'house');
    const strakes = 7;
    for (let k = 0; k < strakes; k++) {
      const shade = tar.clone().multiplyScalar(k % 2 ? 0.9 : 1.15);
      kit.grid('boardH', 3, 12, (u, v) => {
        const turn = Math.min(1, (k + u * 1.06) / strakes) * Math.PI;
        const w = fullness(v);
        const lap = 1 + 0.03 * (1 - u);
        return v3(Math.cos(turn) * half * w * lap, tall * v, -(Math.sin(turn) ** 0.8) * keel * w ** 0.8 * lap);
      }, shade);
    }
    const steps = 12;
    const edge = Array.from({ length: steps }, (_, i) => [half * fullness(i / steps), tall * i / steps]);
    plate(kit, 'boardV', [...edge, [0, tall * 0.995], ...[...edge].reverse().map(([x, y]) => [-x, y])], 0, GREY_BOARDS);
    kit.asOneBit(() => {
      for (const s of [-1, 1]) for (let i = 0; i < steps; i++) {
        const [from, to] = [i, i + 1].map((k) => v3(s * half * fullness(k / steps) * 1.02, tall * k / steps, 0.01));
        kit.cylinder('paint', from, to, 0.032, 0.032, 5, tint(0xc9c5ba), { caps: false });
      }
    });
    kit.asOneBit(() => {
      doorFrame(kit, OUTHOUSES.boat, 0.02);
      doorWithHeart(kit, OUTHOUSES.boat, 0.02);
    });
    kit.asOneBit(() => oar(kit, v3(half + 0.42, 0, 0.16), v3(half * 0.62 + 0.06, 2.35, 0.02)));
    kit.asOneBit(() => {
      kit.cylinder('paint', v3(0, 0, -keel - 0.02), v3(0, 0.6, -keel - 0.05), 0.03, 0.03, 5, tar);
      kit.blob('snow', 0, tall + 0.02, -0.12, 0.13, 0.10, 0.17, SNOW, 9);
    });
  });
  return { kind: 'outhouse', piece, door: { out: 0.02 } };
}

// One gable roof, two boards long, on a painted box with short legs.
function hive(kit, options) {
  const { house, paint } = options;
  const [wide, deep, foot, eaves, ridge] = [0.80, 0.54, 0.20, 0.90, 1.14];
  const body = tint(paint);
  standAt(kit, options);
  kit.mound(0, 0, 0.8, 0.16);
  const piece = breakable(kit, { kind: 'hive', house }, () => {
    solidBox(kit, 0, 0, wide / 2 + 0.05, deep / 2 + 0.08, 'house');
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) kit.box('paint', x * (wide / 2 - 0.07), foot / 2, z * (deep / 2 - 0.07), 0.09, foot + 0.1, 0.09, OLD_WOOD);
    kit.box('boardH', 0, (foot + eaves) / 2, 0, wide, eaves - foot, deep, body, { skipBottom: false });
    kit.box('paint', 0, 0.56, deep / 2 + 0.006, wide + 0.015, 0.03, 0.02, body.clone().multiplyScalar(0.7));
    kit.box('paint', 0, foot + 0.075, deep / 2 + 0.004, 0.17, 0.022, 0.012, DARKNESS);
    kit.box('paint', 0, foot + 0.035, deep / 2 + 0.09, 0.46, 0.022, 0.19, OLD_WOOD, { skipBottom: false });
    kit.blob('snow', 0.02, foot + 0.06, deep / 2 + 0.11, 0.21, 0.075, 0.09, SNOW, 9);
    for (const s of [-1, 1]) {
      kit.triangle('boardH', v3(s * (wide / 2), eaves, s * (deep / 2)), v3(s * (wide / 2), eaves, -s * (deep / 2)), v3(s * (wide / 2), ridge, 0), body);
      const pitch = Math.atan2(ridge - eaves, deep / 2);
      kit.box('paint', 0, (eaves + ridge) / 2 + 0.012, s * (deep / 4 + 0.02), wide + 0.14, 0.025, 0.41, tint(0x4a241d), { tilt: new THREE.Euler(s * pitch, 0, 0), skipBottom: false });
    }
    kit.grid('snow', 10, 8, (u, v) => {
      const t = 1 - v * 2;
      const end = Math.abs(u * 2 - 1);
      const across = (u - 0.5) * (wide + 0.19) * (1 - 0.07 * Math.abs(t) ** 5);
      const crown = Math.sqrt(Math.max(0, 1 - Math.abs(u * 2 - 1) ** 5)) * Math.sqrt(Math.max(0, 1 - Math.abs(t) ** 3));
      return v3(across, eaves + 0.035 - 0.05 * Math.abs(t) ** 6 + (ridge - eaves) * (1 - Math.abs(t) ** 1.6) + 0.24 * crown * (0.94 + 0.08 * Math.sin(across * 6 + paint)), t * (deep / 2 + 0.13) * (1 - 0.10 * end ** 6));
    }, SNOW);
  });
  return { kind: 'hive', piece };
}

// Hollowed out of a trunk, a hundred years old, with a hat of boards.
function logHive(kit, options) {
  const { house, tall } = options;
  const [radius, foot, brim] = [0.27, 0.34, tall - 0.42];
  const bark = tint(0x6b5a48);
  standAt(kit, options);
  kit.mound(0, 0, 0.7, 0.16);
  const piece = breakable(kit, { kind: 'hive', house }, () => {
    solidPost(kit, 0, 0, radius + 0.06, 'house');
    for (let i = 0; i < 4; i++) {
      const turn = i * Math.PI / 2 + 0.78;
      kit.cylinder('paint', v3(Math.cos(turn) * 0.19, -0.1, Math.sin(turn) * 0.19), v3(Math.cos(turn) * 0.17, foot + 0.03, Math.sin(turn) * 0.17), 0.055, 0.075, 6, OLD_WOOD);
    }
    kit.grid('log', 12, 5, (u, v) => {
      const turn = -u * Math.PI * 2;
      const r = radius * (1.03 - 0.10 * v + 0.03 * Math.sin(turn * 3 + v * 4));
      return v3(Math.cos(turn) * r, foot + (brim - foot) * v, Math.sin(turn) * r);
    }, bark);
    kit.cylinder('paint', v3(0, foot, 0), v3(0, foot + 0.01, 0), radius, radius, 12, OLD_WOOD);
    for (const y of [foot + 0.14, brim - 0.12]) kit.cylinder('metal', v3(0, y, 0), v3(0, y + 0.035, 0), radius * 1.045, radius * 1.045, 14, tint(0x3a3532), { caps: false });
    kit.box('paint', 0, foot + (brim - foot) * 0.42, radius - 0.005, 0.035, 0.15, 0.02, DARKNESS);
    kit.box('paint', 0, foot + (brim - foot) * 0.42 - 0.10, radius + 0.03, 0.20, 0.025, 0.11, OLD_WOOD, { skipBottom: false });
    kit.cylinder('paint', v3(0, brim - 0.02, 0), v3(0, tall - 0.06, 0), radius * 1.42, 0.03, 12, tint(0x4d4238));
    kit.cylinder('paint', v3(0, tall - 0.10, 0), v3(0, tall + 0.06, 0), 0.032, 0.026, 7, OLD_WOOD);
    kit.grid('snow', 16, 6, (u, v) => {
      const turn = -u * Math.PI * 2;
      const r = radius * 1.46 * Math.cos(v * Math.PI / 2);
      return v3(Math.cos(turn) * r, brim + (tall - brim) * v ** 0.8 + 0.12 * Math.sin(Math.min(1, v * 2.4) * Math.PI / 2) * (0.9 + 0.12 * Math.sin(turn * 3 + tall * 9)), Math.sin(turn) * r);
    }, SNOW);
  });
  return { kind: 'hive', piece };
}

// The way in is at one side, so that whoever lives there can lie out of the wind.
function kennel(kit, options) {
  const { house } = options;
  const [wide, deep, front, back, foot] = [1.05, 0.80, 0.88, 0.70, 0.08];
  const paint = tint(0x7a4a2c);
  const [left, right, top] = [-0.40, -0.04, 0.56];
  standAt(kit, options);
  kit.mound(0, -0.05, 0.95, 0.13);
  const piece = breakable(kit, { kind: 'kennel', house }, () => {
    solidBox(kit, 0, 0, wide / 2 + 0.04, deep / 2 + 0.04, 'fence');
    kit.asOneBit(() => boardedWalls(kit, { wide, deep, front, back, foot, paint }));
    const z = deep / 2;
    kit.box('paint', (left + right) / 2, (foot + top) / 2 + 0.02, z + 0.003, right - left, top - foot, 0.01, DARKNESS);
    for (const x of [left, right]) kit.box('paint', x, (foot + top) / 2 + 0.02, z + 0.015, 0.05, top - foot + 0.05, 0.035, OLD_WOOD);
    kit.box('paint', (left + right) / 2, top + 0.035, z + 0.015, right - left + 0.09, 0.05, 0.035, OLD_WOOD);
    kit.asOneBit(() => leanToRoof(kit, { wide, deep, front, back, snow: 0.24 }));
    const random = makeRandom(Math.round(house.x * 10));
    kit.asOneBit(() => {
      for (let i = 0; i < 22; i++) {
        const from = v3(random.range(left + 0.02, right - 0.02), 0.13, z + random.range(-0.02, 0.10));
        const to = from.clone().add(v3(random.range(-0.16, 0.16), random.range(-0.03, 0.05), random.range(0.05, 0.24)));
        kit.cylinder('paint', from, to, 0.006, 0.004, 3, STRAW.clone().multiplyScalar(random.range(0.6, 1.1)), { caps: false });
      }
    });
  });
  return { kind: 'kennel', piece, wayIn: { x: (left + right) / 2, z: deep / 2 } };
}

const CELLAR = { wide: 5.4, high: 1.95, long: 4.7, thick: 0.62, door: { wide: 0.86, foot: 0.12, high: 1.12 } };

const MORTAR = tint(0x55504a);
const LIP = 0.2;
// Where the hill meets the ground: the wind has filled the corner.
const SKIRT = { from: 0.78, under: 0.35, wide: 1.15 };

const archOver = (x) => CELLAR.high * Math.max(0, 1 - Math.abs(x / (CELLAR.wide / 2)) ** 2.1);

// Boulders from the field in courses, a long one over the door, and a little snow on whichever of them sticks out.
function cellarFront(kit, { jamb, lintel }) {
  const { wide, high } = CELLAR;
  const random = makeRandom(1897);
  const course = 0.29;
  for (let y = 0.02; y < high - 0.05; y += course) {
    let x = -wide / 2 + 0.05;
    while (x < wide / 2 - 0.1) {
      const half = random.range(0.16, 0.30);
      const middle = x + half;
      x += half * 2 + 0.02;
      const isInDoorway = y < lintel + course * 0.5 && Math.abs(middle) < jamb + half * 0.85;
      if (isInDoorway || archOver(middle) < y + 0.02) continue;
      const up = y + random.range(-0.03, 0.03);
      fieldstone(kit, random, middle, up, -0.08, half, course * 0.54, 0.17, [9, 6]);
      if (random() < 0.4) kit.blob('snow', middle, up + course * 0.47, 0.03, half * 0.7, 0.035, 0.07, SNOW, 7);
    }
  }
  for (const s of [-1, 1]) for (const y of [0.16, 0.50, 0.84, 1.10]) fieldstone(kit, random, s * (jamb + 0.13), y, -0.06, 0.15, 0.18, 0.17, [9, 6]);
  fieldstone(kit, random, 0, lintel + 0.13, -0.04, jamb + 0.24, 0.15, 0.19, [12, 6]);
  kit.blob('snow', 0, lintel + 0.27, 0.04, jamb + 0.1, 0.05, 0.11, SNOW, 10);
}

// A stone front as low as it is wide, a door for somebody who is ready to bow, and a hill of earth behind it with potatoes inside.
function cellar(kit, options) {
  const { wide, high, long, thick, door } = CELLAR;
  standAt(kit, options);
  const groundAt = (x, z) => {
    const at = kit.toWorld(x, 0, z);
    return groundHeight(at.x, at.z) - kit.toWorld(0, 0, 0).y;
  };
  const steps = 14;
  const arch = Array.from({ length: steps + 1 }, (_, k) => (0.5 - k / steps) * wide).map((x) => [x, archOver(x)]);
  const [jamb, lintel] = [door.wide / 2, door.foot + door.high];
  plate(kit, 'plaster', [[-wide / 2, -0.5], [-jamb, -0.5], [-jamb, lintel], [jamb, lintel], [jamb, -0.5], [wide / 2, -0.5], ...arch], -0.06, MORTAR);
  cellarFront(kit, { jamb, lintel });
  const recess = -0.34;
  for (const s of [-1, 1]) {
    const [near, far] = s < 0 ? [recess, 0] : [0, recess];
    kit.quad('plaster', v3(-s * jamb, -0.2, near), v3(-s * jamb, -0.2, far), v3(-s * jamb, lintel, far), v3(-s * jamb, lintel, near), MORTAR);
  }
  kit.quad('plaster', v3(-jamb, lintel, recess), v3(jamb, lintel, recess), v3(jamb, lintel, 0), v3(-jamb, lintel, 0), MORTAR);
  kit.box('boardV', 0, door.foot + door.high / 2, recess + 0.02, door.wide, door.high, 0.05, tint(0x9a6a44));
  for (const y of [0.42, 0.98]) kit.box('metal', -0.10, y, recess + 0.05, door.wide * 0.72, 0.05, 0.012, tint(0x35322f));
  kit.box('metal', 0.30, 0.70, recess + 0.055, 0.035, 0.12, 0.03, tint(0x35322f));

  kit.startBit();
  kit.grid('snow', 34, 18, (u, v) => {
    const back = Math.max(0, (v - LIP) / (1 - LIP));
    const lip = Math.min(1, v / LIP);
    const swell = Math.sin(lip * Math.PI / 2);
    const half = wide / 2 - 0.10 + 0.30 * swell + 0.75 * back;
    const side = Math.abs(u * 2 - 1);
    const x = Math.sign(u - 0.5) * (side < SKIRT.from ? half * (side / SKIRT.from) : half + SKIRT.wide * (side - SKIRT.from) / (1 - SKIRT.from));
    const over = archOver(x * (wide / 2) / half);
    const sink = Math.max(0, Math.cos(back ** 1.4 * Math.PI / 2)) ** 1.5;
    const outside = Math.max(0, Math.abs(x) - half + SKIRT.under) / (SKIRT.wide + SKIRT.under);
    const drift = 0.42 * (1 - outside) ** 2 * (1 + 0.25 * Math.sin(back * 9 + Math.sign(x)));
    const thickness = 0.38 * Math.min(1, over * 2.5);
    const y = -0.14 * (1 - swell) + (over + Math.max(thickness, drift) * swell) * sink + 0.03 * Math.sin(x * 2.1 + back * 8) * sink * lip;
    const z = -0.10 + 0.32 * Math.sin(lip * Math.PI * 0.62) - 0.16 * lip - back * long;
    const isRim = outside >= 1 || back >= 1 || (over === 0 && v === 0);
    const level = groundAt(x, z) - (isRim ? 0.06 : 0);
    return v3(x, Math.max(y + level * (1 - Math.min(1, over * sink / high)), level), z);
  }, SNOW);

  const vent = v3(0.7, high * 0.82, -long * 0.42);
  kit.box('boardV', vent.x, vent.y + 0.38, vent.z, 0.26, 0.76, 0.26, GREY_BOARDS);
  for (const s of [-1, 1]) kit.box('paint', vent.x + s * 0.09, vent.y + 0.84, vent.z, 0.25, 0.025, 0.40, OLD_WOOD, { tilt: new THREE.Euler(0, 0, -s * 0.62), skipBottom: false });
  kit.blob('snow', vent.x, vent.y + 0.93, vent.z, 0.19, 0.10, 0.21, SNOW, 10);

  solidBox(kit, 0, -thick, wide / 2, thick);
  solidBox(kit, 0, -long * 0.55, wide * 0.36, long * 0.32);
  return { kind: 'cellar', door: { ...door, z: recess + 0.05 } };
}

function milkCan(kit, x, y, z, paint) {
  const at = (h) => v3(x, y + h, z);
  return kit.asOneBit(() => {
    kit.cylinder('metal', at(0), at(0.42), 0.185, 0.185, 12, paint, { caps: false });
    kit.cylinder('metal', at(0.42), at(0.50), 0.185, 0.115, 12, paint, { caps: false });
    kit.cylinder('metal', at(0.50), at(0.55), 0.112, 0.112, 12, paint, { caps: false });
    kit.cylinder('metal', at(0.545), at(0.585), 0.135, 0.125, 12, paint.clone().multiplyScalar(0.85));
    for (const h of [0.10, 0.36]) kit.cylinder('metal', at(h), at(h + 0.02), 0.191, 0.191, 12, paint.clone().multiplyScalar(0.8), { caps: false });
    for (const s of [-1, 1]) {
      kit.cylinder('metal', v3(x + s * 0.17, y + 0.44, z), v3(x + s * 0.21, y + 0.52, z), 0.011, 0.011, 5, paint);
      kit.cylinder('metal', v3(x + s * 0.21, y + 0.52, z), v3(x + s * 0.12, y + 0.535, z), 0.011, 0.011, 5, paint);
    }
    kit.blob('snow', x, y + 0.60, z, 0.135, 0.085, 0.135, SNOW, 10);
  });
}

// As high as the back of a lorry. It has been a long time since one stopped here.
function milkStand(kit, options) {
  const { house } = options;
  const [long, deep, deck, rail] = [2.66, 1.18, 1.32, 2.12];
  const plank = tint(0x82786a);
  const [w, d] = [long / 2 - 0.12, deep / 2 - 0.10];
  standAt(kit, options);
  for (const x of [-w, w]) kit.mound(x, 0, 0.75, 0.16);
  let cans;
  const piece = breakable(kit, { kind: 'milkStand', house }, () => {
    solidBox(kit, 0, 0, long / 2, deep / 2, 'house');
    for (const [x, z, top] of [[-w, -d, rail], [w, -d, rail], [w, d, rail], [-w, d, deck]]) {
      kit.cylinder('paint', v3(x, -0.4, z), v3(x, top, z), 0.088, 0.078, 8, OLD_WOOD);
      if (top > deck) kit.blob('snow', x, top + 0.02, z, 0.095, 0.075, 0.095, SNOW, 9);
    }
    for (const z of [-d, d]) for (const s of [-1, 1]) kit.cylinder('paint', v3(-s * (w - 0.05), 0.22, z + s * 0.045), v3(s * (w - 0.05), deck - 0.16, z + s * 0.045), 0.038, 0.034, 6, OLD_WOOD);
    for (const s of [-1, 1]) kit.cylinder('paint', v3(s * w, 0.22, -s * d), v3(s * w, deck - 0.16, s * d), 0.038, 0.034, 6, OLD_WOOD);
    for (const x of [-w, w]) kit.box('paint', x, deck - 0.08, 0, 0.11, 0.12, deep + 0.05, OLD_WOOD, { skipBottom: false });
    for (let i = 0; i < 6; i++) kit.box('boardH', 0, deck, (i / 5 - 0.5) * (deep - 0.19), long + 0.02 * (i % 3), 0.05, 0.185, plank.clone().multiplyScalar(0.85 + 0.07 * (i % 4)), { skipBottom: false });
    kit.cylinder('paint', v3(-w - 0.12, rail - 0.10, -d), v3(w + 0.12, rail - 0.08, -d), 0.045, 0.042, 7, OLD_WOOD);
    kit.cylinder('paint', v3(w, rail - 0.16, -d - 0.1), v3(w, rail - 0.16, d + 0.1), 0.045, 0.042, 7, OLD_WOOD);
    kit.snowRidge(v3(-w - 0.12, rail - 0.065, -d), v3(w + 0.12, rail - 0.045, -d), 0.09, 0.07);
    snowLoaf(kit, { y: deck + 0.02, wide: long + 0.05, deep: deep + 0.05, high: 0.10 });
    const [stepsFoot, stepsTop] = [v3(-w - 1.05, -0.05, 0), v3(-w - 0.08, deck - 0.03, 0)];
    for (const z of [-0.30, 0.30]) kit.cylinder('paint', stepsFoot.clone().setZ(z), stepsTop.clone().setZ(z), 0.05, 0.045, 6, OLD_WOOD);
    for (let i = 1; i <= 5; i++) {
      const at = stepsFoot.clone().lerp(stepsTop, i / 5.7);
      kit.box('paint', at.x, at.y + 0.05, 0, 0.21, 0.04, 0.72, plank, { skipBottom: false });
      snowLoaf(kit, { x: at.x, y: at.y + 0.065, wide: 0.21, deep: 0.70, high: 0.06 });
    }
    solidBox(kit, -w - 0.5, 0, 0.45, 0.36, 'house');
    cans = [[0.35, -0.12, 1], [0.80, 0.10, 0.88], [-0.55, -0.2, 0.94]].map(([x, z, shade]) => milkCan(kit, x, deck + 0.03, z, tint(0xa9adb0, shade)));
  });
  return { kind: 'milkStand', piece, cans };
}

const LINE = { high: 1.98, sag: 0.13 };
const ITEM_GAP = 0.16;
const SHEET = { wide: 1.45, drop: 0.98 };
const widthOf = ([shape, , size = 1]) => (shape === 'sheet' ? SHEET.wide : (Math.max(...SHAPES[shape].outline.map(([x]) => x)) - Math.min(...SHAPES[shape].outline.map(([x]) => x)))) * size;

// Long johns bend where a leg begins, for as long as somebody gives them a reason to.
const HIPS = -0.42;
const LEG = [[0.03, HIPS + 0.07], [0.012, HIPS], [0.055, -0.98], [0.17, -0.98], [0.214, HIPS], [0.19, HIPS + 0.07]];
const LEG_HANGS_AT = 0.113;
const CUT_IN_PARTS = {
  longJohns: [[[-0.20, 0], [0.20, 0], [0.214, HIPS], [0.012, HIPS + 0.02], [-0.012, HIPS + 0.02], [-0.214, HIPS]], LEG, LEG.map(([x, y]) => [-x, y])],
};

// Stiff as a board, and still leaning the way the wind left it.
// Returns its parts: the body first, then the legs, if it has any.
function frozenCloth(kit, [shape, paint, size = 1], hangs, lean, random) {
  const cloth = tint(paint, 0.92);
  const skew = random.range(-0.05, 0.05);
  const place = (x, y) => v3(hangs.x + x * size + skew * y, hangs.y + y * size * Math.cos(lean), hangs.z - y * size * Math.sin(lean) + 0.09 * y * Math.sin(x * 6 + hangs.x * 3));
  if (shape === 'sheet') {
    return [kit.rangesOf(() => {
      for (const flip of [false, true]) kit.grid('paint', 8, 4, (u, v) => place((u - 0.5) * SHEET.wide, -(1 - v) * SHEET.drop * (1 + 0.02 * Math.sin(u * 9))), cloth, { flip });
    })];
  }
  return (CUT_IN_PARTS[shape] ?? [SHAPES[shape].outline]).map((outline) => kit.rangesOf(() => {
    const points = outline.map(([x, y]) => new THREE.Vector2(x, y));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(points, [])) {
      const [from, to, over] = [a, b, c].map((i) => place(...outline[i]));
      kit.triangle('paint', from, to, over, cloth);
      kit.triangle('paint', from, over, to, cloth);
    }
  }));
}

function washing(kit, options) {
  const { house, items } = options;
  const random = makeRandom(Math.round(Math.abs(house.x * 7 + house.z)));
  const length = items.reduce((sum, item) => sum + widthOf(item) + ITEM_GAP, 0.9);
  const half = length / 2;
  const ropeAt = (x) => LINE.high - LINE.sag * (1 - (x / half) ** 2);
  const lean = random.range(0.16, 0.34) * random.sign();
  standAt(kit, options);
  for (const x of [-half, half]) kit.mound(x, 0, 0.42, 0.13);
  const garments = [];
  const piece = breakable(kit, { kind: 'washing', house }, () => {
    for (const s of [-1, 1]) {
      kit.cylinder('paint', v3(s * (half + 0.05), -0.4, 0), v3(s * half, LINE.high + 0.12, 0), 0.055, 0.045, 7, OLD_WOOD);
      kit.blob('snow', s * half, LINE.high + 0.14, 0, 0.065, 0.055, 0.065, SNOW, 8);
      solidPost(kit, s * half, 0, 0.1);
    }
    solidBox(kit, 0, 0, half, 0.1, 'fence');
    const pieces = 8;
    for (let i = 0; i < pieces; i++) {
      const [from, to] = [i, i + 1].map((k) => (k / pieces * 2 - 1) * half);
      kit.cylinder('paint', v3(from, ropeAt(from), 0), v3(to, ropeAt(to), 0), 0.013, 0.013, 4, tint(0xd8d4c8), { caps: false });
    }
    let at = -half + 0.45;
    const gaps = [];
    for (const item of items) {
      const middle = at + widthOf(item) / 2 + ITEM_GAP / 2;
      const hangs = v3(middle, ropeAt(middle) - 0.005, 0);
      kit.asOneBit(() => {
        const leans = lean + random.range(-0.07, 0.07);
        const [shape, , size = 1] = item;
        garments.push({ shape, parts: frozenCloth(kit, item, hangs, leans, random), at: hangs, hips: [1, -1].map((side) => v3(side * LEG_HANGS_AT, HIPS * Math.cos(leans), -HIPS * Math.sin(leans)).multiplyScalar(size)) });
        for (const s of [-1, 1]) kit.box('paint', middle + s * widthOf(item) * 0.3, hangs.y + 0.012, 0, 0.018, 0.085, 0.03, tint(0xb08a52), { skipBottom: false });
      });
      at += widthOf(item) + ITEM_GAP;
      gaps.push(at);
    }
    const prop = gaps.reduce((best, gap) => (Math.abs(gap) < Math.abs(best) ? gap : best));
    kit.cylinder('paint', v3(prop - 0.28, 0, -0.42), v3(prop, ropeAt(prop) - 0.02, -0.015), 0.026, 0.02, 6, GREY_BOARDS);
    for (const s of [-1, 1]) kit.cylinder('paint', v3(prop, ropeAt(prop) - 0.03, -0.015), v3(prop + s * 0.05, ropeAt(prop) + 0.09, 0), 0.015, 0.011, 5, GREY_BOARDS);
  });
  return { kind: 'washing', piece, garments };
}

export function buildYards(kit, vegetation) {
  const random = makeRandom(6059);
  for (const [id, things] of Object.entries(YARDS)) {
    const house = houses.find((one) => one.id === id);
    for (const { build, at, turn = 0, ...thing } of things) {
      const made = build(kit, { house, vegetation, random, at, turn, ...thing });
      if (made) yardThings.push({ ...made, house, ...placeIn(house, at), yaw: house.yaw + turn });
    }
  }
}
