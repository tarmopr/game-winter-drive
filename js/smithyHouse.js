import * as THREE from 'three';
import { solidBox, solidPost } from './colliders.js';
import { addWindow, color, crosswise, gableRoof, icicles, litWindowLight, signTexture, smokeSources, SNOW, v3 } from './houseParts.js';
import { lerp, makeRandom } from './util.js';

export const SMITHY_WALL = { eave: 1.95, rise: 2.95, floor: 0.16 };
const GATE = { across: 0.62, width: 2.1, height: 2.42, opensBy: 2.55 };
const INSIDE = { left: -2.75, right: 2.75, floor: 0.24, back: -1.1, wallTop: 2.25, high: 3.35, levelTo: 1.45 };
const HEARTH = { x: -0.35, z: -0.55, top: 0.86 };
const FIRE = v3(HEARTH.x, HEARTH.top + 0.22, HEARTH.z + 0.25);
const FIRELIGHT = [2.45, 1.18, 0.40];
// From a lantern under the roof, so that wood in the shade of the fire is not red.
const LANTERN = [0.20, 0.150, 0.095];
// What is painted stands clear of the walls behind it.
const CLEAR = 0.03;
const SEEN_FROM_ROAD = [8, 2];
const MORTAR = color(0x6f675c);
const OLD_BOARDS = color(0x74665a);
const IRON = color(0x2e2c2b);
const DARK = color(0x1c0c05);
const STONES = [0xa89d90, 0x9a7f74, 0x8b8c8c, 0xa5867c, 0x7f7b72, 0xb5aba0].map((tint) => color(tint));

// Boulders from the field in rough rows, from one end of a wall to the other. outward: which way the wall looks.
export function stoneWall(kit, random, { from, to, bottom, top, outward, material = 'plaster', shine = (tint) => tint, net = [8, 3], squareness = [0.45, 0.72] }) {
  const along = to.clone().sub(from);
  const length = along.length();
  along.normalize();
  for (let y = bottom; y < top - 0.08;) {
    const high = Math.min(random.range(0.24, 0.42), top - y);
    for (let x = 0; x < length - 0.05;) {
      const rest = length - x;
      const wide = rest < 0.85 ? rest : random.range(0.30, 0.72);
      layStone(kit, random, from.clone().addScaledVector(along, x + wide / 2).setY(y + high / 2), along, outward, wide, high, { material, shine, net, squareness });
      x += wide;
    }
    y += high;
  }
}

function layStone(kit, random, middle, along, outward, wide, high, { material, shine, net, squareness: [squarest, roundest] }) {
  const proud = random.range(0.05, 0.11);
  const lean = random.range(-0.14, 0.14);
  const squareness = random.range(squarest, roundest);
  const squared = (value) => Math.sign(value) * Math.abs(value) ** squareness;
  kit.grid(material, ...net, (u, v) => {
    const turn = u * Math.PI * 2;
    const out = Math.cos(v * Math.PI / 2);
    const [a, b] = [squared(Math.cos(turn)) * out * wide * 0.485, squared(Math.sin(turn)) * out * high * 0.475];
    return middle.clone().addScaledVector(along, a - b * lean).addScaledVector(outward, proud * Math.sin(v * Math.PI / 2)).add(v3(0, b + a * lean, 0));
  }, shine(random.pick(STONES).clone().multiplyScalar(random.range(0.62, 1.05))), { flip: along.clone().cross(v3(0, 1, 0)).dot(outward) < 0 });
}

const roofAt = (house, x) => SMITHY_WALL.eave + SMITHY_WALL.rise * (1 - Math.abs(x) / (house.length / 2));

function walls(kit, house) {
  const random = makeRandom(1871);
  const [side, front] = [house.length / 2, house.depth / 2];
  const gate = [GATE.across - GATE.width / 2, GATE.across + GATE.width / 2];
  const backing = (x0, x1, z0, z1) => kit.box('plaster', (x0 + x1) / 2, SMITHY_WALL.eave / 2 - 0.4, (z0 + z1) / 2, x1 - x0, SMITHY_WALL.eave + 0.8, z1 - z0, MORTAR);
  backing(-side, side, -front, INSIDE.back - 0.02);
  backing(-side, INSIDE.left, INSIDE.back, front);
  backing(INSIDE.right, side, INSIDE.back, front);
  backing(INSIDE.left, gate[0], front - 0.5, front);
  backing(gate[1], INSIDE.right, front - 0.5, front);

  const faces = [[gate[1], side], [-side, gate[0]]];
  for (const [x0, x1] of faces) stoneWall(kit, random, { from: v3(x0, 0, front), to: v3(x1, 0, front), bottom: -0.05, top: SMITHY_WALL.eave, outward: v3(0, 0, 1) });
  for (const s of [-1, 1]) stoneWall(kit, random, { from: v3(s * side, 0, -front), to: v3(s * side, 0, front), bottom: -0.05, top: SMITHY_WALL.eave, outward: v3(s, 0, 0) });
  for (const s of [-1, 1]) kit.box('boardV', GATE.across + s * (GATE.width / 2 + 0.07), GATE.height / 2, front - 0.02, 0.15, GATE.height + 0.1, 0.26, OLD_BOARDS);
  kit.box('boardH', GATE.across, GATE.height + 0.10, front - 0.02, GATE.width + 0.44, 0.20, 0.28, OLD_BOARDS, { skipBottom: false });
  gables(kit, house, gate);
}

function gables(kit, house, gate) {
  const { length, depth } = house;
  const front = depth / 2 + 0.03;
  const over = GATE.height + 0.15;
  const edge = (length / 2) * (1 - (over - SMITHY_WALL.eave) / SMITHY_WALL.rise);
  const board = (a, b, c) => kit.triangle('boardV', v3(...a, front), v3(...b, front), v3(...c, front), OLD_BOARDS);
  const low = SMITHY_WALL.eave - 0.04;
  board([-length / 2, low], [gate[0], low], [gate[0], over]);
  board([-length / 2, low], [gate[0], over], [-edge, over]);
  board([gate[1], low], [length / 2, low], [edge, over]);
  board([gate[1], low], [edge, over], [gate[1], over]);
  board([-edge, over], [edge, over], [0, SMITHY_WALL.eave + SMITHY_WALL.rise]);
  kit.triangle('boardV', v3(length / 2, SMITHY_WALL.eave, -depth / 2), v3(-length / 2, SMITHY_WALL.eave, -depth / 2), v3(0, SMITHY_WALL.eave + SMITHY_WALL.rise, -depth / 2), OLD_BOARDS);
}

// What the fire makes of a colour at a place that faces that way. Nobody walks in there with a lamp, so the light can be painted on.
function litByFire(tint, shade = 1) {
  return (at, normal) => {
    const toFire = FIRE.clone().sub(at);
    const away = toFire.length();
    const faces = Math.max(0, toFire.normalize().dot(normal));
    const light = shade * (0.045 + (0.25 + 0.75 * faces) * 1.5 / (0.35 + away * away));
    const [r, g, b] = FIRELIGHT.map((part, i) => part * light + shade * LANTERN[i]);
    return new THREE.Color(tint.r * r, tint.g * g, tint.b * b);
  };
}

function plane(kit, tint, [nu, nv], corner, across, up, shade) {
  const lit = litByFire(tint, shade);
  kit.grid('glow', nu, nv, (u, v) => corner.clone().addScaledVector(across, u).addScaledVector(up, v), lit);
}

function block(kit, tint, x, y, z, w, h, d, shade) {
  const [l, b, n] = [x - w / 2, y - h / 2, z - d / 2];
  plane(kit, tint, [2, 2], v3(l, b, n + d), v3(w, 0, 0), v3(0, h, 0), shade);
  plane(kit, tint, [2, 2], v3(l + w, b, n + d), v3(0, 0, -d), v3(0, h, 0), shade);
  plane(kit, tint, [2, 2], v3(l, b, n), v3(0, 0, d), v3(0, h, 0), shade);
  plane(kit, tint, [2, 2], v3(l, b + h, n + d), v3(w, 0, 0), v3(0, 0, -d), shade);
}

// Everything one sees from the road through the open gate: the hearth with its hood, the bellows, the anvil and what hangs on the wall.
function inside(kit, lights, house) {
  const front = house.depth / 2;
  const deep = front - INSIDE.back;
  const wide = INSIDE.right - INSIDE.left;
  const [earth, stone, soot, wood, iron] = [color(0x6a5440), color(0x9a9084), color(0x3a322c), color(0x8a6238), color(0x8f8a86)];
  const random = makeRandom(17);
  const { left, right, back, wallTop, high, levelTo } = INSIDE;
  plane(kit, earth, [10, 10], v3(left, INSIDE.floor, front), v3(wide, 0, 0), v3(0, 0, -deep));
  plane(kit, soot, [8, 6], v3(left, 0, back), v3(wide, 0, 0), v3(0, wallTop, 0));
  plane(kit, wood, [8, 4], v3(-levelTo, wallTop, back), v3(levelTo * 2, 0, 0), v3(0, high - wallTop, 0), 0.6);
  kit.triangle('glow', v3(levelTo, wallTop, back), v3(right, wallTop, back), v3(levelTo, high, back), DARK);
  kit.triangle('glow', v3(left, wallTop, back), v3(-levelTo, wallTop, back), v3(-levelTo, high, back), DARK);
  stoneWall(kit, random, { from: v3(left, 0, back), to: v3(right, 0, back), bottom: 0, top: wallTop, outward: v3(0, 0, 1), material: 'glow', shine: litByFire, net: SEEN_FROM_ROAD });
  plane(kit, stone, [8, 6], v3(right - CLEAR, 0, back), v3(0, 0, deep), v3(0, wallTop, 0));
  plane(kit, stone, [8, 6], v3(left + CLEAR, 0, front), v3(0, 0, -deep), v3(0, wallTop, 0));
  for (const s of [-1, 1]) kit.grid('glow', 6, 4, (u, v) => v3(s * lerp(right, levelTo, v), lerp(wallTop, high, v), lerp(front, back, u)), litByFire(soot, 1.2), { flip: s > 0 });
  plane(kit, soot, [5, 6], v3(-levelTo, high, back), v3(levelTo * 2, 0, 0), v3(0, 0, deep), 1.2);
  for (const z of [0.2, 1.6, 3.0]) block(kit, wood, 0, wallTop + 0.10, z, wide, 0.17, 0.17, 0.8);

  block(kit, stone, HEARTH.x, HEARTH.top / 2, HEARTH.z, 1.7, HEARTH.top, 1.05, 0.7);
  stoneWall(kit, random, { from: v3(HEARTH.x - 0.85, 0, HEARTH.z + 0.53), to: v3(HEARTH.x + 0.85, 0, HEARTH.z + 0.53), bottom: 0.1, top: HEARTH.top - 0.06, outward: v3(0, 0, 1), material: 'glow', shine: (tint) => litByFire(tint, 1.3), net: SEEN_FROM_ROAD });
  for (const s of [-1, 1]) plane(kit, soot, [3, 5], v3(HEARTH.x + s * 0.95, 1.75, HEARTH.z + 0.6), v3(-s * 0.95, 0, 0), v3(-s * 0.55, 1.5, -0.55), 1.5);
  plane(kit, soot, [5, 5], v3(HEARTH.x - 0.95, 1.75, HEARTH.z + 0.6), v3(1.9, 0, 0), v3(0, 1.5, -0.55), 1.6);
  block(kit, wood, HEARTH.x, 1.72, HEARTH.z + 0.6, 2.0, 0.13, 0.13, 1.5);
  for (let i = 0; i < 26; i++) {
    const [turn, out] = [random.range(0, Math.PI * 2), random() ** 0.6];
    const heat = 1 - out;
    kit.blob('glow', HEARTH.x + Math.cos(turn) * out * 0.52, HEARTH.top + 0.05 + heat * 0.16, HEARTH.z + 0.15 + Math.sin(turn) * out * 0.34, 0.085, 0.065, 0.085, new THREE.Color(lerp(0.35, 7.5, heat), lerp(0.05, 2.9, heat ** 1.4), lerp(0.02, 0.55, heat ** 2)), 6);
  }

  bellows(kit, wood, soot);
  const anvil = { x: 0.95, z: 1.75 };
  const stump = (turn, out, y) => v3(anvil.x + Math.cos(turn) * out, y, anvil.z - Math.sin(turn) * out);
  kit.grid('glow', 14, 2, (u, v) => stump(u * Math.PI * 2, 0.25, INSIDE.floor - 0.02 + v * 0.50), litByFire(wood));
  kit.grid('glow', 14, 1, (u, v) => stump(u * Math.PI * 2, 0.25 * (1 - v), INSIDE.floor + 0.48), litByFire(wood));
  block(kit, iron, anvil.x, 0.79, anvil.z, 0.24, 0.16, 0.18);
  block(kit, iron, anvil.x, 0.93, anvil.z, 0.56, 0.13, 0.17);
  for (const [i, long] of [0.62, 0.50, 0.70, 0.44, 0.58].entries()) block(kit, iron, -2.3 + i * 0.17, 2.0 - long / 2, INSIDE.back + 0.05, 0.035, long, 0.03, 1.3);
  for (const [x, y] of [[1.0, 2.1], [1.28, 2.24], [1.56, 2.1], [1.84, 2.24], [2.12, 2.1]]) horseshoe(kit, 'glow', v3(x, y, INSIDE.back + 0.05), 0.085, 0.014, color(0x3a2010));

  const warm = ([x, y, z], aim, strength, radius) => lights.add({ position: kit.toWorld(x, y, z).toArray(), color: [1.0 * strength, 0.47 * strength, 0.15 * strength], radius, direction: kit.directionToWorld(...aim).toArray(), cosOuter: 0.05, cosInner: 0.75, group: house.lightGroup });
  warm([GATE.across, 1.35, front + 0.15], [0, -0.30, 1], 9.5, 17);
}

// Two boards and a bag of leather between them, with the nose in the fire.
function bellows(kit, wood, leather) {
  const [x, y, z] = [1.35, 1.12, -0.5];
  const width = (u) => 0.10 + 0.30 * Math.sin(Math.min(1, u * 1.25) * Math.PI * 0.62);
  for (const [lift, slope] of [[-0.20, 0.10], [0.24, -0.16]]) {
    for (const [side, thick] of [[1, 0.025], [-1, -0.025]]) kit.grid('glow', 8, 2, (u, v) => v3(x - 0.62 + u * 1.25, y + lift * (0.25 + u) + slope * 0.1 + thick, z + (v * 2 - 1) * width(u)), litByFire(wood, 1.2), { flip: side > 0 });
    kit.grid('glow', 8, 1, (u, v) => v3(x - 0.62 + u * 1.25, y + lift * (0.25 + u) + slope * 0.1 + (v - 0.5) * 0.05, z + width(u)), litByFire(wood, 1.7));
  }
  kit.grid('glow', 10, 8, (u, v) => {
    const fold = 1 - 0.16 * Math.abs(Math.sin(v * Math.PI * 4));
    return v3(x - 0.62 + u * 1.25, y + lerp(-0.20, 0.24, v) * (0.25 + u), z + width(u) * fold * 0.97);
  }, litByFire(leather, 1.7));
  kit.cylinder('glow', v3(x - 0.62, y, z), v3(HEARTH.x + 0.5, HEARTH.top + 0.10, HEARTH.z + 0.1), 0.05, 0.03, 8, color(0x4a200c));
}

// An open ring of iron with its ends up. Which way up it belongs is a matter of opinion.
function horseshoe(kit, material, { x, y, z }, radius, thick, tint) {
  const at = (i) => { const turn = Math.PI * (0.72 + (i / 7) * 1.56); return v3(x + Math.cos(turn) * radius * 0.86, y + Math.sin(turn) * radius, z); };
  for (let i = 0; i < 7; i++) kit.cylinder(material, at(i), at(i + 1), thick, thick, 5, tint, { caps: i === 0 || i === 6 });
}

// Ajar for the winter would do. But then nobody would see the fire.
function gateLeaves(kit, front) {
  for (const s of [-1, 1]) {
    const leaf = { width: GATE.width / 2 - 0.02, height: GATE.height - 0.10 };
    const hinge = v3(GATE.across + s * (GATE.width / 2 + 0.06), 0, front + 0.16);
    const yaw = s * GATE.opensBy;
    const at = (along, y, out) => hinge.clone().add(v3(-s * along, y, 0).applyAxisAngle(v3(0, 1, 0), yaw)).add(v3(0, 0, out).applyAxisAngle(v3(0, 1, 0), yaw));
    const put = (material, along, y, out, w, h, d, tint, slant = 0) => { const p = at(along, y, out); kit.box(material, p.x, p.y, p.z, w, h, d, tint, { tilt: new THREE.Euler(0, yaw, slant, 'YXZ'), skipBottom: false }); };
    const middle = SMITHY_WALL.floor + 0.02 + leaf.height / 2;
    put('boardV', leaf.width / 2, middle, 0, leaf.width, leaf.height, 0.05, OLD_BOARDS);
    for (const y of [0.45, 2.0]) put('boardH', leaf.width / 2, y, -0.045, leaf.width * 0.94, 0.15, 0.04, OLD_BOARDS);
    put('boardH', leaf.width / 2, 1.22, -0.043, Math.hypot(leaf.width * 0.9, 1.4), 0.12, 0.035, OLD_BOARDS, s * Math.atan2(1.4, leaf.width * 0.9));
  }
}

function chimneyOfStone(kit, house) {
  const random = makeRandom(5);
  const [x, z, wide] = [-1.35, -1.5, 1.0];
  const [bottom, top] = [roofAt(house, x) - 0.5, SMITHY_WALL.eave + SMITHY_WALL.rise + 0.75];
  kit.box('plaster', x, (bottom + top) / 2, z, wide, top - bottom, wide, MORTAR);
  const half = wide / 2;
  for (const [from, to, outward] of [[[-half, half], [half, half], [0, 0, 1]], [[half, half], [half, -half], [1, 0, 0]], [[half, -half], [-half, -half], [0, 0, -1]], [[-half, -half], [-half, half], [-1, 0, 0]]]) {
    stoneWall(kit, random, { from: v3(x + from[0], 0, z + from[1]), to: v3(x + to[0], 0, z + to[1]), bottom, top, outward: v3(...outward) });
  }
  kit.box('stone', x, top + 0.06, z, wide + 0.24, 0.13, wide + 0.24, color(0x8a857c), { skipBottom: false });
  kit.box('paint', x, top + 0.14, z, 0.5, 0.05, 0.5, color(0x0a0908));
  for (const [dx, dz, w, d] of [[-0.44, 0, 0.30, 1.16], [0.44, 0, 0.30, 1.16], [0, 0.44, 0.6, 0.28]]) kit.box('snow', x + dx, top + 0.17, z + dz, w, 0.12, d, SNOW);
  smokeSources.push(Object.assign(kit.toWorld(x, top + 0.25, z), { group: kit.lightGroup }));
}

function cartWheel(kit, x, z, radius, lean) {
  const tint = color(0x6b5a4a);
  const at = (turn, r) => v3(x + Math.cos(turn) * r, radius + Math.sin(turn) * r * Math.cos(lean), z - (radius + Math.sin(turn) * r) * Math.sin(lean));
  const parts = 14;
  const step = (Math.PI * 2) / parts;
  for (let i = 0; i < parts; i++) {
    kit.cylinder('boardH', at(i * step, radius * 0.94), at((i + 1) * step, radius * 0.94), 0.038, 0.038, 5, tint, { caps: false });
    if (i % 2 === 0) kit.cylinder('boardH', at(i * step, 0.07), at(i * step, radius * 0.92), 0.022, 0.018, 5, tint, { caps: false });
  }
  kit.blob('boardH', ...at(0, 0).toArray(), 0.09, 0.09, 0.09, tint, 8);
}

// Where a horse waits its turn.
function tetheringRail(kit, x, z) {
  for (const s of [-1, 1]) {
    kit.cylinder('boardV', v3(x + s * 1.1, -0.2, z), v3(x + s * 1.1, 1.12, z), 0.075, 0.065, 8, OLD_BOARDS);
    kit.blob('snow', x + s * 1.1, 1.14, z, 0.11, 0.07, 0.11, SNOW, 8);
    solidPost(kit, x + s * 1.1, z, 0.1);
  }
  kit.cylinder('boardH', v3(x - 1.35, 0.94, z), v3(x + 1.35, 0.98, z), 0.055, 0.05, 8, OLD_BOARDS);
  kit.grid('snow', 10, 4, (u, v) => {
    const turn = v * Math.PI;
    return v3(x + (u - 0.5) * 2.5, 1.0 + 0.055 * Math.sin(turn) + 0.02 * Math.sin(u * 17), z + 0.05 * Math.cos(turn));
  }, SNOW);
}

function barrel(kit, x, z) {
  const widths = [0.33, 0.40, 0.43, 0.40, 0.34];
  for (let i = 0; i < 4; i++) kit.cylinder('boardV', v3(x, i * 0.22, z), v3(x, (i + 1) * 0.22, z), widths[i], widths[i + 1], 14, OLD_BOARDS, { caps: i === 3 });
  for (const y of [0.20, 0.66]) kit.cylinder('metal', v3(x, y, z), v3(x, y + 0.05, z), 0.415, 0.415, 14, IRON, { caps: false });
  kit.blob('snow', x, 0.87, z, 0.33, 0.13, 0.33, SNOW, 12);
  solidPost(kit, x, z, 0.44);
}

// Low walls of boulders, a boarded gable with the gate in it, and a fire that can be seen from the road. It stands by itself, because of the fire.
export function smithy(kit, lights, house, addSign) {
  const { length, depth } = house;
  const front = depth / 2;
  walls(kit, house);
  inside(kit, lights, house);
  gateLeaves(kit, front);
  crosswise(kit, 0, 0, () => {
    gableRoof(kit, { length: depth, depth: length, eave: SMITHY_WALL.eave, rise: SMITHY_WALL.rise, overhang: 0.55, gableOver: 0.75, trim: color(0x5c5044), seed: 71, snow: 0.34 });
    for (const s of [-1, 1]) icicles(kit, makeRandom(40 + s), depth, SMITHY_WALL.eave - 0.5, s * (length / 2 + 0.52), 12);
  });
  chimneyOfStone(kit, house);

  addWindow(kit, { x: -2.05, y: 1.32, z: front + 0.06, facing: v3(0, 0, 1), w: 0.62, h: 0.62, trim: OLD_BOARDS, bars: 'cross', seed: 3, level: 0.9, type: 3, group: kit.windowGroup, tint: color(0xd07a35) });
  litWindowLight(lights, kit, -2.05, 1.3, front + 0.06, v3(0, 0, 1), 1.0);
  horseshoe(kit, 'metal', v3(GATE.across, GATE.height + 0.42, front + 0.07), 0.17, 0.026, color(0x8a8580));
  addSign(signTexture(['SEPIKODA', 'lahti, kui kõliseb'], { w: 640, h: 200, background: '#5d5147', ink: '#eadfc8', border: false, font: '800 72px "Overpass", Arial, sans-serif' }), kit, 0, 3.52, front + 0.06, 1.5, 0.47, 0, 0.3);

  crosswise(kit, length / 2, 0, () => {
    cartWheel(kit, -2.3, 0.50, 0.56, 0.24);
    cartWheel(kit, -1.35, 0.44, 0.40, 0.26);
  });
  barrel(kit, -2.05, front + 0.62);
  tetheringRail(kit, -3.9, front + 2.6);
  house.doorstep = kit.toWorld(GATE.across, 0, front + 1.7);
  house.entrance = { across: GATE.across, floor: SMITHY_WALL.floor, from: front, to: front + 0.3, stairs: 0.5, width: GATE.width, height: GATE.height };
  solidBox(kit, 0, 0, length / 2 + 0.1, front + 0.05);
}
