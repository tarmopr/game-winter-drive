import * as THREE from 'three';
import { makeRandom } from './util.js';
import { houses, groundHeight, SLIPPER_HOUSES } from './layout.js';
import { solidBox, solidPost } from './colliders.js';
import { Kit } from './kit.js';
import { SAUNA_DOOR_GROUP } from './lighting.js';
import { SMITHY_WALL, smithy } from './smithyHouse.js';
import { stackFirewood } from './firewood.js';
import { ROOF_GREY, SNOW, WHITE_TRIM, addWindow, chimney, color, crosswise, door, doorFrame, doorPane, doorPart, gableRoof, icicles, litWindowLight, porchLamp, signTexture, steps, v3, woodpile } from './houseParts.js';

const ALWAYS_LIT = -1;

const LEAF = { thick: 0.05, rail: 0.13 };

// The leaf of a front door from both sides, hung on its left edge: boards held together by rails on the inside, a handle, and a pane if the door has one.
export function doorLeaf(materials, { windowGroup, entrance: { across, from, width: w, height: h, tint, glass } }) {
  const kit = new Kit().setFrame(0, 0, 0, 0);
  const boards = new THREE.Color(...tint);
  const rails = boards.clone().multiplyScalar(0.8);
  // Upside down, because a box has no bottom: snow lies on every top, and this side of the door has just been indoors.
  const put = (material, x, y, z, bw, bh, bd, c, slant = 0) => kit.box(material, x, y, z, bw, bh, bd, c, { tilt: new THREE.Euler(Math.PI, 0, slant) });
  const inside = -LEAF.thick / 2 - 0.012;
  put('boardV', w / 2, h / 2, 0, w, h, LEAF.thick, boards);
  for (const y of [0.12, 0.46, 0.93]) put('paint', w / 2, h * y, inside, w * 0.9, LEAF.rail, 0.026, rails);
  put('paint', w / 2, h * 0.29, inside, Math.hypot(w * 0.8, h * 0.28), LEAF.rail * 0.8, 0.022, rails, Math.atan2(h * 0.28, w * 0.8));
  for (const side of [-1, 1]) {
    put('metal', w * 0.88, h * 0.48, side * (LEAF.thick / 2 + 0.008), 0.045, 0.19, 0.012, color(0x6a6a6a));
    put('metal', w * 0.84, h * 0.50, side * (LEAF.thick / 2 + 0.050), 0.13, 0.022, 0.022, color(0x9a9a9a));
  }
  if (glass) {
    doorPane(kit, w / 2, 0, LEAF.thick / 2 + 0.004, v3(0, 0, 1), w, h, across * 3.1 + from, windowGroup);
    put('paint', w / 2, h * 0.74, inside, w * 0.5 + 0.10, h * 0.3 + 0.10, 0.03, rails);
    put('ice', w / 2, h * 0.74, inside, w * 0.5, h * 0.3, 0.036, color(0x3a2c1c));
  }
  return kit.finish(new THREE.Group(), materials);
}

const roomTints = [0xd9b98a, 0xb9c0a0, 0xd3a07a, 0xc4b7a2, 0xcfae62, 0xa9b4b8].map((c) => color(c));

const DOORSTEP = { width: 0.95, height: 2.02, stairs: 0.45, proud: 0.106 };
const STEP_DEPTH = 0.70;

const FLOOR = 0.46;
const FLATS = { base: 0.75, storey: 2.85 };
const HALL = { base: 0.62, walls: 3.9 };
const LOFT_HOLE = { wide: 0.36, high: 0.44, upTheGable: 0.67 };

function heightsOf({ type, depth }) {
  if (type === 'flats') return { eave: FLATS.base + FLATS.storey * 2 + 0.25, rise: depth * 0.27 };
  if (type === 'hall') return { eave: HALL.base + HALL.walls, rise: depth * 0.36 };
  if (type === 'smithy') return { eave: SMITHY_WALL.eave, rise: SMITHY_WALL.rise };
  const farm = type === 'farm';
  return { eave: FLOOR + (farm ? 2.55 : 2.7), rise: depth * (farm ? 0.43 : 0.50) };
}

// The hole under the ridge where the smoke used to leave, and by which others still come and go. side: 1 for the gable on the right, as seen by somebody who comes out of the door.
export function gableHole(house, side) {
  const { eave, rise } = heightsOf(house);
  const { x, z, groundY, right, length } = house;
  const outwards = v3(right.x * side, 0, right.z * side);
  return { place: v3(x, groundY + eave + rise * LOFT_HOLE.upTheGable, z).addScaledVector(outwards, length / 2), outwards };
}

// Whether a house stands between two points in the air. A gable counts up to the middle of its height.
export function isBehindHouse(from, to) {
  const [dx, dz] = [to.x - from.x, to.z - from.z];
  const squared = dx * dx + dz * dz;
  return houses.some((house) => {
    const along = squared && ((house.x - from.x) * dx + (house.z - from.z) * dz) / squared;
    if (along <= 0 || along >= 1) return false;
    const aside = Math.hypot(from.x + dx * along - house.x, from.z + dz * along - house.z);
    if (aside > Math.min(house.length, house.depth) / 2) return false;
    const { eave, rise } = heightsOf(house);
    return from.y + (to.y - from.y) * along < house.groundY + eave + rise / 2;
  });
}

function loftHole(kit, x, y, trim) {
  const { wide, high } = LOFT_HOLE;
  const s = Math.sign(x);
  kit.box('paint', x + s * 0.012, y, 0, 0.024, high, wide, color(0x050404));
  for (const f of [-1, 1]) kit.box('paint', x + s * 0.02, y, f * (wide / 2 + 0.035), 0.05, high + 0.14, 0.07, trim);
  for (const f of [-1, 1]) kit.box('paint', x + s * 0.02, y + f * (high / 2 + 0.035), 0, 0.05, 0.07, wide, trim);
}

function dwelling(kit, lights, house) {
  const random = makeRandom(Math.round(house.x * 71 + house.z * 13 + 900));
  const { length: L, depth: D } = house;
  const farm = house.type === 'farm';
  const base = FLOOR;
  const { eave, rise } = heightsOf(house);
  const wallH = eave - base;
  const wallTint = color(house.tint);
  const trim = house.wall === 'log' ? color(0xd8d2c4) : random() < 0.75 ? WHITE_TRIM : color(0x7c3426);
  kit.box('stone', 0, base / 2 - 0.6, 0, L + 0.14, base + 1.2, D + 0.14, color(0xbdb8ae));
  kit.box(house.wall, 0, base + wallH / 2, 0, L, wallH, D, wallTint);
  const gableMaterial = house.wall === 'log' ? 'boardV' : house.wall === 'boardH' ? 'boardV' : 'boardH';
  for (const s of [-1, 1]) {
    const x = (s * L) / 2;
    const a = v3(x, eave, s * D * 0.5);
    const b = v3(x, eave, -s * D * 0.5);
    kit.triangle(gableMaterial, a, b, v3(x, eave + rise, 0), wallTint.clone().multiplyScalar(house.wall === 'log' ? 0.8 : 0.93));
    loftHole(kit, x, eave + rise * LOFT_HOLE.upTheGable, trim);
    kit.box('paint', x + s * 0.02, eave, 0, 0.05, 0.16, D, trim, { skipBottom: false });
    if (house.wall !== 'log') for (const f of [-1, 1]) {
      kit.box('paint', x + s * 0.015, base + wallH / 2, f * (D / 2 - 0.05), 0.05, wallH, 0.16, trim);
      kit.box('paint', x - s * 0.05, base + wallH / 2, f * (D / 2 + 0.015), 0.16, wallH, 0.05, trim);
    }
  }
  gableRoof(kit, { length: L, depth: D, eave, rise, trim, seed: house.x, snow: random.range(0.26, 0.36), tint: random() < 0.3 ? color(0x7e4a3c) : ROOF_GREY });
  icicles(kit, random, L, eave - 0.5 * (rise / (D / 2)) + 0.0, D / 2 + 0.49, farm ? 34 : 24);

  const front = v3(0, 0, 1);
  const back = v3(0, 0, -1);
  const doorAt = farm ? L * 0.12 : (random() < 0.5 ? -1 : 1) * L * 0.02;
  const style = random.pick(['cross', 'six', 'tall']);
  const windowW = 1.02;
  const windowH = 1.28;
  const sillY = base + 0.86 + windowH / 2;
  const slots = [];
  const count = farm ? 5 : 4;
  for (let i = 0; i < count; i++) slots.push(-L / 2 + (L * (i + 0.5)) / count);
  const veranda = !farm && random() < 0.62;
  const litSet = new Set([0, 1, farm ? 4 : 3]);
  if (random() < 0.4) litSet.add(2);
  const decorate = random.pick([1, 1, 2]);
  house.frontWindows = [];
  slots.forEach((x, i) => {
    if (Math.abs(x - doorAt) < (veranda ? 1.9 : 1.15)) return;
    const barnEnd = farm && x > L * 0.33 && house.wall === 'log';
    const lit = litSet.has(i) && !barnEnd;
    const type = lit ? (i % 2 === 0 ? decorate : random() < 0.3 ? decorate : 0) : 0;
    addWindow(kit, { x, y: sillY, z: D / 2, facing: front, w: windowW, h: windowH, trim, bars: style, seed: random() * 50, level: lit ? random.range(0.75, 1.15) : 0, type, group: kit.windowGroup, tint: random.pick(roomTints) });
    if (!lit) return;
    litWindowLight(lights, kit, x, sillY, D / 2, front, 1.5);
    house.frontWindows.push({ across: x, up: sillY, out: D / 2 });
  });
  for (let i = 0; i < 3; i++) {
    const x = (-0.32 + i * 0.32) * L;
    const lit = random() < 0.45;
    addWindow(kit, { x, y: sillY, z: -D / 2, facing: back, w: windowW, h: windowH, trim, bars: style, seed: random() * 50, level: lit ? 0.8 : 0, type: 0, group: kit.windowGroup, tint: random.pick(roomTints) });
    if (lit) litWindowLight(lights, kit, x, sillY, -D / 2, back, 1.2);
  }
  for (const s of [-1, 1]) {
    const facing = v3(s, 0, 0);
    const awaitsElves = s === house.driveSide && SLIPPER_HOUSES.includes(house.id);
    const isRoomLit = random() < 0.62;
    const lit = isRoomLit || awaitsElves;
    addWindow(kit, { x: (s * L) / 2, y: sillY, z: D * 0.2, facing, w: windowW, h: windowH, trim, bars: style, seed: random() * 50, level: lit ? 0.95 : 0, type: (isRoomLit && random() < 0.5) || awaitsElves ? 1 : 0, group: kit.windowGroup, tint: random.pick(roomTints) });
    if (lit) litWindowLight(lights, kit, (s * L) / 2, sillY, D * 0.2, facing, 1.5);
    addWindow(kit, { x: (s * L) / 2, y: sillY, z: -D * 0.22, facing, w: windowW, h: windowH, trim, bars: style, seed: random() * 50, level: 0, type: 0, group: kit.windowGroup, tint: random.pick(roomTints) });
    const attic = random() < 0.6;
    addWindow(kit, { x: (s * L) / 2, y: eave + rise * 0.36, z: 0, facing, w: 0.82, h: 0.92, trim, bars: 'cross', seed: random() * 50, level: attic ? 0.7 : 0, type: attic ? 1 : 0, group: kit.windowGroup, tint: random.pick(roomTints) });
  }

  const doorTint = random.pick([0x5b2d22, 0x2f4a3c, 0x6b4a2c, 0x274050].map((c) => color(c)));
  const glass = veranda || random() < 0.6;
  if (veranda) {
    const vw = 2.7;
    const vd = 1.9;
    const vz = D / 2 + vd / 2;
    kit.box('stone', doorAt, base / 2 - 0.5, vz, vw + 0.1, base + 1, vd + 0.1, color(0xbdb8ae));
    kit.box('boardV', doorAt, base + 0.45, vz, vw, 0.9, vd, wallTint);
    kit.box('paint', doorAt, base + 2.28, vz, vw, 0.28, vd, trim);
    const paneH = 1.24;
    for (const [px, pz, facing, w] of [[doorAt - 0.86, D / 2 + vd, front, 0.86], [doorAt + vw / 2, vz, v3(1, 0, 0), vd - 0.2], [doorAt - vw / 2, vz, v3(-1, 0, 0), vd - 0.2]]) {
      addWindow(kit, { x: px, y: base + 0.9 + paneH / 2, z: pz, facing, w, h: paneH, trim, bars: 'six', seed: 7 + random(), level: 0.55, type: 3, group: kit.windowGroup, tint: color(0xb8a27c) });
    }
    kit.box('boardV', doorAt, base + 1.55, vz - 0.02, vw - 0.05, 1.3, vd - 0.03, wallTint);
    for (const sx of [-1, 1]) for (const sz of [D / 2 + 0.05, D / 2 + vd]) kit.box('paint', doorAt + (sx * vw) / 2, base + 1.2, sz, 0.14, 2.44, 0.14, trim);
    kit.triangle('boardV', v3(doorAt - vw / 2, base + 2.4, D / 2 + vd), v3(doorAt + vw / 2, base + 2.4, D / 2 + vd), v3(doorAt, base + 3.35, D / 2 + vd), wallTint);
    door(kit, doorAt + 0.42, base, D / 2 + vd, front, doorTint, trim, { glass });
    const saved = kit.frame.clone();
    const rotated = saved.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(doorAt, 0, vz - 0.25));
    kit.frame.copy(rotated);
    kit.rotation.setFromMatrix4(kit.frame);
    gableRoof(kit, { length: vd + 0.5, depth: vw, eave: base + 2.4, rise: 0.95, overhang: 0.26, gableOver: 0.22, trim, seed: house.z, snow: 0.22 });
    kit.frame.copy(saved);
    kit.rotation.setFromMatrix4(kit.frame);
    steps(kit, doorAt + 0.42, D / 2 + vd, front, base, 1.3);
    solidBox(kit, doorAt, vz, vw / 2 + 0.08, vd / 2 + 0.08);
    porchLamp(kit, lights, doorAt + 1.12, base + 2.02, D / 2 + vd, front);
    litWindowLight(lights, kit, doorAt - 0.5, base + 1.5, D / 2 + vd, front, 1.1);
  } else {
    door(kit, doorAt, base, D / 2, front, doorTint, trim, { glass });
    steps(kit, doorAt, D / 2, front, base, 1.5);
    kit.box('paint', doorAt, base + 2.42, D / 2 + 0.5, 1.7, 0.07, 1.05, trim, { tilt: new THREE.Euler(0.24, 0, 0), skipBottom: false });
    kit.grid('snow', 8, 6, (u, v) => {
      const a = (u - 0.5) * 1.76;
      const b = (v - 0.5) * 1.1;
      const e = Math.min(1, Math.min(u, 1 - u) * 7) * Math.min(1, Math.min(v, 1 - v) * 6);
      return v3(doorAt + a, base + 2.46 - b * 0.245 + 0.19 * Math.sqrt(e), D / 2 + 0.5 + b);
    }, SNOW, { flip: true });
    for (const s of [-1, 1]) kit.box('paint', doorAt + s * 0.76, base + 2.08, D / 2 + 0.42, 0.06, 0.06, 0.95, trim, { tilt: new THREE.Euler(-0.55, 0, 0), skipBottom: false });
    porchLamp(kit, lights, doorAt + 0.78, base + 2.02, D / 2, front);
  }

  chimney(kit, L * (farm ? -0.12 : 0.18), eave + rise, D * 0.04, { tint: random.pick([0x8a4a36, 0x9a8f82, 0x7a4030]) });
  if (farm) chimney(kit, L * 0.26, eave + rise, -D * 0.05, { smoke: false, tall: 0.85, tint: 0x9a8f82 });
  const antennaX = L * 0.36;
  kit.cylinder('metal', v3(antennaX, eave + rise - 0.3, 0), v3(antennaX, eave + rise + 2.0, 0), 0.018, 0.018, 5, color(0x8a8a8a));
  const boomY = eave + rise + 1.86;
  kit.cylinder('metal', v3(antennaX - 0.35, boomY, 0), v3(antennaX + 0.95, boomY, 0), 0.012, 0.012, 5, color(0x9a9a9a));
  for (let i = 0; i < 8; i++) kit.cylinder('metal', v3(antennaX - 0.32 + i * 0.175, boomY + 0.015, -0.46 + i * 0.03), v3(antennaX - 0.32 + i * 0.175, boomY + 0.015, 0.46 - i * 0.03), 0.007, 0.007, 4, color(0x9a9a9a));

  woodpile(kit, -house.driveSide * (L / 2 + 0.34), -D * 0.02, 2.4, 1.35, false);
  const entrance = { across: doorAt + (veranda ? 0.42 : 0), from: D / 2 + (veranda ? 1.9 : 0) };
  house.entrance = { ...entrance, ...DOORSTEP, floor: base, to: entrance.from + STEP_DEPTH, tint: doorTint.toArray(), glass };
  house.doorstep = kit.toWorld(entrance.across, 0, entrance.from + 1.25);
  solidBox(kit, 0, 0, L / 2 + 0.1, D / 2 + 0.1);
}

const RAMP = { height: 0.42, length: 1.65, slope: 0.25 };

function barn(kit, lights, house) {
  const { length: L, depth: D } = house;
  const tint = color(house.tint);
  const wallH = 3.0;
  kit.box('stone', 0, -0.1, 0, L + 0.2, 1.4, D + 0.2, color(0xb5b0a6));
  kit.box(house.wall, 0, 0.6 + wallH / 2, 0, L, wallH, D, tint);
  const eave = 0.6 + wallH;
  const rise = D * 0.46;
  for (const s of [-1, 1]) kit.triangle('boardV', v3((s * L) / 2, eave, s * D * 0.5), v3((s * L) / 2, eave, -s * D * 0.5), v3((s * L) / 2, eave + rise, 0), tint.clone().multiplyScalar(0.8));
  gableRoof(kit, { length: L, depth: D, eave, rise, trim: color(0x5c5044), overhang: 0.7, gableOver: 0.5, seed: house.x * 3, snow: 0.34 });
  for (const s of [-1, 1]) {
    kit.box('boardV', s * 0.92, 1.75, D / 2 + 0.05, 1.8, 2.7, 0.07, tint.clone().multiplyScalar(1.25), { skipBottom: false });
    kit.box('paint', s * 0.92, 1.75, D / 2 + 0.10, 0.11, 3.1, 0.03, color(0x5a4c3e), { tilt: new THREE.Euler(0, 0, s * 0.56), skipBottom: false });
    kit.box('metal', s * 1.6, 2.7, D / 2 + 0.10, 0.45, 0.05, 0.03, color(0x222222));
  }
  kit.box('paint', 0, 3.2, D / 2 + 0.06, 4.0, 0.16, 0.10, color(0x54483c), { skipBottom: false });
  porchLamp(kit, lights, 2.3, 3.0, D / 2, v3(0, 0, 1), 4.2);
  kit.box('boardV', 0.92, 0.20, D / 2 + 0.85, 1.9, 0.05, 1.75, color(0x6a5a48), { tilt: new THREE.Euler(RAMP.slope, 0, 0), skipBottom: false });
  house.entrance = { lined: 'logs', across: 0.92, from: D / 2, to: D / 2 + 0.1, stairs: RAMP.length, width: 1.8, height: 2.7, floor: RAMP.height, proud: 0.128, tint: tint.toArray(), glass: false };
  woodpile(kit, -L * 0.33, D / 2 + 0.36, 3.2, 1.4);
  solidBox(kit, 0, 0, L / 2 + 0.1, D / 2 + 0.1);
}

function shop(kit, lights, house, addSign) {
  const { length: L, depth: D } = house;
  const wallH = 3.3;
  const base = 0.3;
  const eave = base + wallH;
  kit.box('stone', 0, base / 2 - 0.5, 0, L + 0.12, base + 1, D + 0.12, color(0x9d9a94));
  kit.box('plaster', 0, base + wallH / 2, 0, L, wallH, D, color(house.tint));
  const rise = D * 0.24;
  for (const s of [-1, 1]) kit.triangle('plaster', v3((s * L) / 2, eave, s * D * 0.5), v3((s * L) / 2, eave, -s * D * 0.5), v3((s * L) / 2, eave + rise, 0), color(house.tint, 0.95));
  gableRoof(kit, { length: L, depth: D, eave, rise, trim: color(0x5f7466), overhang: 0.55, seed: 4, snow: 0.32 });
  const front = v3(0, 0, 1);
  const cold = [1.0, 0.86, 0.62];
  for (const x of [-4.9, 4.6]) {
    addWindow(kit, { x, y: base + 1.75, z: D / 2, facing: front, w: 3.1, h: 1.75, trim: color(0x5f7466), bars: 'side', seed: 12 + x, level: 1.25, type: 4, group: kit.windowGroup, tint: color(0xe4d9bd) });
    litWindowLight(lights, kit, x, base + 1.6, D / 2, front, 5.2, -1, cold);
  }
  addSign(signTexture(['AVATUD'], { w: 384, h: 128, background: '#f0e8d2', ink: '#a3261c', border: false, font: '800 84px "Overpass", Arial, sans-serif' }), kit, 3.6, base + 1.28, D / 2 + 0.06, 0.62, 0.20, 0, 0.5);
  door(kit, -0.4, base, D / 2, front, color(0x4b6152), color(0x5f7466), { w: 1.25, h: 2.2, glass: true });
  steps(kit, -0.4, D / 2, front, base, 2.4);
  kit.box('paint', -0.4, base + 2.78, D / 2 + 0.75, 3.2, 0.1, 1.6, color(0x5f7466), { skipBottom: false });
  kit.box('snow', -0.4, base + 2.92, D / 2 + 0.75, 3.14, 0.2, 1.54, SNOW);
  for (const s of [-1, 1]) {
    kit.cylinder('metal', v3(-0.4 + s * 1.45, 0, D / 2 + 1.4), v3(-0.4 + s * 1.45, base + 2.75, D / 2 + 1.4), 0.035, 0.035, 6, color(0x5f7466));
    solidPost(kit, -0.4 + s * 1.45, D / 2 + 1.4, 0.05);
  }
  addSign(signTexture(['KAUPLUS'], { w: 768, h: 144, background: '#24362c', ink: '#f3e6c4', border: false, font: '800 112px "Overpass", Arial, sans-serif' }), kit, -0.4, base + 3.18, D / 2 + 1.585, 2.9, 0.54, 0, 0.55);
  kit.box('paint', -0.4, base + 3.18, D / 2 + 1.55, 2.98, 0.62, 0.05, color(0x2a3a30), { skipBottom: false });
  porchLamp(kit, lights, -0.4, base + 2.7, D / 2 + 0.1, front, 6);
  for (const s of [-1, 1]) {
    addWindow(kit, { x: (s * L) / 2, y: base + 1.9, z: 0, facing: v3(s, 0, 0), w: 1.4, h: 1.2, bars: 'side', seed: 3 * s, level: s < 0 ? 0.9 : 0, type: 3, group: kit.windowGroup, tint: color(0xd9cdb0) });
  }
  chimney(kit, -L * 0.3, eave + rise, 0, { tint: 0x9a8f82 });
  kit.box('paint', 5.4, 0.42, D / 2 + 0.6, 1.8, 0.07, 0.42, color(0x7a5a3a), { skipBottom: false });
  kit.box('snow', 5.4, 0.52, D / 2 + 0.6, 1.76, 0.12, 0.40, SNOW);
  for (const s of [-1, 1]) kit.box('stone', 5.4 + s * 0.7, 0.18, D / 2 + 0.6, 0.12, 0.42, 0.36, color(0x999999));
  solidBox(kit, 5.4, D / 2 + 0.6, 0.92, 0.23);
  solidBox(kit, 0, 0, L / 2 + 0.1, D / 2 + 0.1);
}

function flats(kit, lights, house) {
  const random = makeRandom(77);
  const { length: L, depth: D } = house;
  const { base, storey: floorH } = FLATS;
  const { eave, rise } = heightsOf(house);
  const tint = color(house.tint);
  kit.box('stone', 0, base / 2 - 0.5, 0, L + 0.1, base + 1, D + 0.1, color(0x9c9a95));
  kit.box('brick', 0, base + (eave - base) / 2, 0, L, eave - base, D, tint);
  kit.box('brick', 0, base + floorH + 0.05, 0, L + 0.05, 0.22, D + 0.05, color(0x9a4c38));
  kit.box('brick', 0, eave - 0.15, 0, L + 0.05, 0.3, D + 0.05, color(0x9a4c38));
  for (const s of [-1, 1]) kit.triangle('brick', v3((s * L) / 2, eave, s * D * 0.5), v3((s * L) / 2, eave, -s * D * 0.5), v3((s * L) / 2, eave + rise, 0), tint);
  gableRoof(kit, { length: L, depth: D, eave, rise, trim: color(0x6b6258), seed: 9, snow: 0.33 });
  const columns = 8;
  for (const facing of [v3(0, 0, 1), v3(0, 0, -1)]) {
    for (let f = 0; f < 2; f++) {
      for (let i = 0; i < columns; i++) {
        const x = -L / 2 + (L * (i + 0.5)) / columns;
        const stair = facing.z > 0 && (i === 2 || i === 5);
        const y = base + f * floorH + (stair ? 2.55 : 1.62);
        if (stair && f === 1) continue;
        const lit = stair || random() < 0.52;
        addWindow(kit, { x, y, z: (facing.z * D) / 2, facing, w: stair ? 0.9 : 1.45, h: stair ? 0.9 : 1.42, bars: 'side', seed: random() * 60, level: lit ? random.range(0.6, 1.15) : 0, type: stair ? 3 : lit && random() < 0.55 ? (random() < 0.7 ? 1 : 2) : 0, group: kit.windowGroup, tint: random.pick(roomTints) });
        if (lit && (i + f) % 2 === 0) litWindowLight(lights, kit, x, y, (facing.z * D) / 2, facing, 1.9);
      }
    }
  }
  const doorTint = color(0x4b3a2c);
  const stairwell = { across: house.driveSide * L * 1.5 / columns, from: D / 2, floor: base - 0.45, width: 1.2, height: 2.05 };
  for (const x of [-stairwell.across, stairwell.across]) {
    const { floor, width: w, height: h } = stairwell;
    door(kit, x, floor, D / 2, v3(0, 0, 1), doorTint, color(0x6b6258), { w, h, glass: true });
    steps(kit, x, D / 2, v3(0, 0, 1), floor, 1.7);
    kit.box('paint', x, base + 1.95, D / 2 + 0.6, 2.2, 0.12, 1.25, color(0x8c8780), { skipBottom: false });
    kit.box('snow', x, base + 2.1, D / 2 + 0.6, 2.14, 0.2, 1.2, SNOW);
    porchLamp(kit, lights, x + 0.85, base + 1.72, D / 2, v3(0, 0, 1), 4);
  }
  house.entrance = { ...DOORSTEP, ...stairwell, lined: 'stairwell', to: D / 2 + STEP_DEPTH, tint: doorTint.toArray(), glass: true };
  for (const x of [-L * 0.32, 0, L * 0.32]) chimney(kit, x, eave + rise, 0, { tall: 0.8, tint: 0x9a4c38, smoke: x === 0 });
  solidBox(kit, 0, 0, L / 2 + 0.1, D / 2 + 0.1);
}

function arch(kit, x, y, z, facing, w, h, level) {
  addWindow(kit, { x, y, z, facing, w, h, bars: 'six', trim: color(0xe6e2d8), seed: x * 5 + z, level, type: 5, group: kit.lightGroup, tint: color(0xd8b070) });
  const across = v3(facing.z, 0, -facing.x);
  const bucket = kit.bucket('window');
  const top = v3(x, y + h / 2, z).add(v3(facing.x * 0.012, 0, facing.z * 0.012));
  const n = v3(facing.x, 0, facing.z);
  const push = (p, uv) => {
    bucket.room.push(x * 5 + z, level, 5, kit.lightGroup);
    bucket.pane.push(w, h);
    return kit.addVertex(bucket, p, n, uv, color(0xd8b070));
  };
  const hub = push(top, [0.5, 1]);
  let previous = null;
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * Math.PI;
    const p = top.clone().addScaledVector(across, (Math.cos(a) * w) / 2).add(v3(0, (Math.sin(a) * w) / 2, 0));
    const next = push(p, [0.5 + Math.cos(a) * 0.5, 1 + (Math.sin(a) * w * 0.5) / h]);
    if (previous !== null) bucket.index.push(hub, previous, next);
    previous = next;
  }
  kit.grid('plaster', 18, 4, (u, v) => {
    const angle = u * Math.PI;
    const [r, out] = [[w / 2 - 0.03, 0.01], [w / 2 - 0.03, 0.09], [w / 2 + 0.07, 0.10], [w / 2 + 0.13, 0.07], [w / 2 + 0.13, 0]][Math.round(v * 4)];
    return top.clone().addScaledVector(across, Math.cos(angle) * r).add(v3(facing.x * out, Math.sin(angle) * r, facing.z * out));
  }, color(0xe6e2d8), { flip: true });
}

function church(kit, lights, house) {
  const white = color(house.tint);
  const L = 15;
  const W = 9;
  const H = 6.4;
  const front = 7;
  kit.box('stone', 0, -0.1, 0, W + 0.4, 1.4, L + 0.4, color(0xaaa69d));
  kit.box('plaster', 0, 0.6 + H / 2, 0, W, H, L, white);
  const eave = 0.6 + H;
  const rise = W * 0.62;
  const saved = kit.frame.clone();
  kit.frame.multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2));
  kit.rotation.setFromMatrix4(kit.frame);
  for (const s of [-1, 1]) kit.triangle('plaster', v3((s * L) / 2, eave, s * W * 0.5), v3((s * L) / 2, eave, -s * W * 0.5), v3((s * L) / 2, eave + rise, 0), white);
  gableRoof(kit, { length: L, depth: W, eave, rise, trim: color(0x5e564c), overhang: 0.35, gableOver: 0.2, seed: 21, snow: 0.3, tint: color(0x8a4a38) });
  kit.frame.copy(saved);
  kit.rotation.setFromMatrix4(kit.frame);
  for (const s of [-1, 1]) {
    for (const z of [-4.6, -0.6, 3.4]) {
      arch(kit, (s * W) / 2, 3.7, z, v3(s, 0, 0), 1.15, 2.5, 1.0);
      kit.box('plaster', s * (W / 2 + 0.3), 2.3, z + 2.0, 0.7, 4.4, 0.8, white);
      kit.box('snow', s * (W / 2 + 0.3), 4.56, z + 2.0, 0.74, 0.16, 0.84, SNOW);
    }
    litWindowLight(lights, kit, (s * W) / 2, 3.5, 0, v3(s, 0, 0), 5, kit.lightGroup);
  }
  const tz = L / 2 + 1.7;
  const TW = 4.8;
  kit.box('stone', 0, -0.1, tz, TW + 0.4, 1.4, TW + 0.4, color(0xaaa69d));
  kit.box('plaster', 0, 7.2, tz, TW, 13.2, TW, white);
  for (const y of [5.4, 9.8, 13.75]) kit.box('plaster', 0, y, tz, TW + 0.28, 0.26, TW + 0.28, color(house.tint, 0.94), { skipBottom: false });
  kit.box('snow', 0, 13.94, tz, TW + 0.3, 0.12, TW + 0.3, SNOW);
  door(kit, 0, 0.6, tz + TW / 2, v3(0, 0, 1), color(0x4a2c1e), color(0xd8d3c6), { w: 1.7, h: 2.7 });
  steps(kit, 0, tz + TW / 2, v3(0, 0, 1), 0.6, 3);
  arch(kit, 0, 6.55, tz + TW / 2, v3(0, 0, 1), 1.0, 1.5, 0.9);
  for (const facing of [v3(0, 0, 1), v3(1, 0, 0), v3(-1, 0, 0), v3(0, 0, -1)]) {
    const wx = facing.x * (TW / 2);
    const wz = tz + facing.z * (TW / 2);
    arch(kit, wx, 11.5, wz, facing, 1.15, 1.7, 0.45);
  }
  const spireBase = 13.95;
  const spireH = 9.2;
  const sides = 8;
  for (let i = 0; i < sides; i++) {
    const a0 = ((i + 0.5) / sides) * Math.PI * 2;
    const a1 = ((i + 1.5) / sides) * Math.PI * 2;
    const r = TW * 0.56;
    const p0 = v3(Math.sin(a0) * r, spireBase, tz + Math.cos(a0) * r);
    const p1 = v3(Math.sin(a1) * r, spireBase, tz + Math.cos(a1) * r);
    const m = (p, t, k) => v3(p.x * k, spireBase + spireH * t, tz + (p.z - tz) * k);
    kit.quad('metal', p0, p1, m(p1, 0.16, 0.66), m(p0, 0.16, 0.66), color(0x59605c));
    kit.triangle('metal', m(p0, 0.16, 0.66), m(p1, 0.16, 0.66), v3(0, spireBase + spireH, tz), color(0x59605c));
  }
  const tip = spireBase + spireH;
  kit.blob('metal', 0, tip + 0.1, tz, 0.17, 0.17, 0.17, color(0xc9a24a), 8);
  kit.box('metal', 0, tip + 0.85, tz, 0.06, 1.4, 0.06, color(0xc9a24a), { skipBottom: false });
  kit.box('metal', 0, tip + 1.05, tz, 0.62, 0.06, 0.06, color(0xc9a24a), { skipBottom: false });
  for (const [x, z, aim, k] of [[7.5, tz + 6.5, [-0.45, 0.72, -0.52], 210], [-7.5, tz + 6.0, [0.45, 0.72, -0.5], 170]]) {
    const p = kit.toWorld(x, 0, z);
    p.y = groundHeight(p.x, p.z) + 0.55;
    lights.add({ position: p.toArray(), color: [1.0 * k, 0.70 * k, 0.40 * k], radius: 34, direction: kit.directionToWorld(...aim).toArray(), cosOuter: 0.80, cosInner: 0.97, group: kit.lightGroup });
    const local = v3(x, p.y - house.groundY, z);
    kit.box('paint', local.x, local.y - 0.12, local.z, 0.34, 0.28, 0.24, color(0x1c1c1c));
    kit.cylinder('metal', v3(local.x, local.y - 1.1, local.z), v3(local.x, local.y - 0.22, local.z), 0.03, 0.03, 7, color(0x3a3c3e));
    kit.mound(local.x, local.z, 0.55, 0.2);
    solidPost(kit, local.x, local.z, 0.2);
    kit.box('glow', local.x - Math.sign(x) * 0.05, local.y + 0.05, local.z - 0.1, 0.22, 0.03, 0.16, new THREE.Color(6, 4.4, 2.6));
  }
  porchLamp(kit, lights, 1.3, 3.2, tz + TW / 2, v3(0, 0, 1), 4);
  solidBox(kit, 0, 0, W / 2 + 0.65, L / 2 + 0.2);
  solidBox(kit, 0, tz, TW / 2 + 0.2, TW / 2 + 0.2);
  house.towerFront = front;
}

function saunaDoorway(kit, lights, house, at, { width, height }) {
  const outward = v3(-1, 0, 0);
  doorFrame(doorPart(kit, at.x, at.y, at.z, outward), color(0x54483c), width, height);
  kit.lightGroup = SAUNA_DOOR_GROUP;
  const inside = (from, to, bottom, top, tint, layer) => {
    const x = at.x - 0.004 - layer * 0.003;
    const [near, far] = [at.z - width / 2 + from * width, at.z - width / 2 + to * width];
    kit.quad('glow', v3(x, at.y + bottom, near), v3(x, at.y + bottom, far), v3(x, at.y + top, far), v3(x, at.y + top, near), new THREE.Color(...tint));
  };
  for (let i = 0; i < 9; i++) inside(0, 1, (i / 9) * height, ((i + 1) / 9) * height - 0.012, [0.34 + i * 0.15, 0.125 + i * 0.062, 0.030 + i * 0.020], 1);
  inside(0, 1, 0, height, [0.12, 0.04, 0.012], 0);
  for (const [bottom, top] of [[0.40, 0.47], [0.86, 0.93]]) {
    inside(0.36, 1, bottom - 0.30, bottom, [0.07, 0.024, 0.008], 2);
    inside(0.32, 1, bottom, top, [1.5, 0.72, 0.26], 3);
  }
  inside(0.03, 0.29, 0, 0.72, [0.018, 0.012, 0.010], 2);
  inside(0.08, 0.24, 0.16, 0.30, [4.2, 1.15, 0.16], 3);
  inside(0.05, 0.27, 0.72, 0.80, [0.16, 0.13, 0.12], 3);
  lights.add({ position: kit.toWorld(at.x - 0.35, at.y + 1.1, at.z).toArray(), color: [5.6, 3.1, 1.2], radius: 11, direction: kit.directionToWorld(-1, -0.25, 0).toArray(), cosOuter: -0.1, cosInner: 0.7, group: SAUNA_DOOR_GROUP });
  kit.lightGroup = house.lightGroup;
  house.doorway = { hinge: kit.toWorld(at.x - 0.04, at.y, at.z - width / 2), middle: kit.toWorld(at.x - 0.3, at.y, at.z), floor: kit.toWorld(0, at.y, 0).y, width, height };
}

function sauna(kit, lights, house) {
  const { length: L, depth: D } = house;
  const eave = 0.35 + 2.3;
  const rise = D * 0.44;
  const tint = color(house.tint);
  kit.box('stone', 0, -0.15, 0, L + 0.1, 1.0, D + 0.1, color(0xb0aca4));
  kit.box('log', 0.9, 0.35 + 1.15, 0, L - 1.8, 2.3, D, tint);
  for (const s of [-1, 1]) {
    const x = s < 0 ? -L / 2 : L / 2;
    kit.triangle('boardV', v3(x, eave, s * D * 0.5), v3(x, eave, -s * D * 0.5), v3(x, eave + rise, 0), tint.clone().multiplyScalar(0.85));
    kit.cylinder('paint', v3(-L / 2 + 0.12, 0.3, s * (D / 2 - 0.12)), v3(-L / 2 + 0.12, eave, s * (D / 2 - 0.12)), 0.09, 0.09, 7, tint);
  }
  gableRoof(kit, { length: L, depth: D, eave, rise, trim: color(0x54483c), seed: 31, snow: 0.34 });
  icicles(kit, makeRandom(3), L, eave - 0.4, D / 2 + 0.49, 18);
  const front = v3(0, 0, 1);
  for (const [x, level] of [[0.6, 1.1], [2.8, 0.85]]) {
    addWindow(kit, { x, y: 1.75, z: D / 2, facing: front, w: 0.85, h: 0.8, bars: 'cross', seed: x, level, type: x < 1 ? 1 : 3, group: kit.windowGroup, tint: color(0xc98a4e) });
    litWindowLight(lights, kit, x, 1.7, D / 2, front, 2.0);
  }
  addWindow(kit, { x: 0.6, y: 1.75, z: -D / 2, facing: v3(0, 0, -1), w: 0.95, h: 0.85, bars: 'cross', seed: 5, level: 1.1, type: 3, group: kit.windowGroup, tint: color(0xc98a4e) });
  litWindowLight(lights, kit, 0.6, 1.7, -D / 2, v3(0, 0, -1), 2.6);
  saunaDoorway(kit, lights, house, v3(-L / 2 + 1.8, 0.35, 0.3), { width: 0.85, height: 1.85 });
  porchLamp(kit, lights, -L / 2 + 1.8, 2.05, -0.55, v3(-1, 0, 0), 3.4);
  chimney(kit, 1.4, eave + rise, 0, { tall: 0.8 });
  stackFirewood(kit, { x: L / 2 + 0.3, z: 0, length: 2.6, height: 1.3, house });
  solidBox(kit, 0, 0, L / 2 + 0.1, D / 2 + 0.1);
}

// A long roadside inn with a pillared gallery, the way they were built along the post roads.
function pub(kit, lights, house, addSign) {
  const { length: L, depth: D } = house;
  const base = 0.42;
  const wallH = 2.75;
  const eave = base + wallH;
  const rise = D * 0.52;
  const front = v3(0, 0, 1);
  const tint = color(house.tint);
  const trim = color(0xd8d2c4);
  const lime = color(0xd9d3c6);
  const gallery = { depth: 2.1, z: D / 2 + 1.05, eave: eave - 0.42 };

  kit.box('stone', 0, base / 2 - 0.6, 0, L + 0.16, base + 1.2, D + 0.16, color(0xbdb8ae));
  kit.box('stone', 0, base / 2 - 0.62, gallery.z, L * 0.86, base + 1.16, gallery.depth, color(0xa9a59c));
  kit.box('log', 0, base + wallH / 2, 0, L, wallH, D, tint);
  for (const s of [-1, 1]) {
    const x = (s * L) / 2;
    kit.triangle('boardV', v3(x, eave, s * D * 0.5), v3(x, eave, -s * D * 0.5), v3(x, eave + rise, 0), tint.clone().multiplyScalar(0.72));
    kit.box('plaster', s * (L / 2 - 0.9), base + wallH / 2, 0, 1.9, wallH + 0.01, D + 0.07, lime);
    addWindow(kit, { x, y: eave + rise * 0.36, z: 0, facing: v3(s, 0, 0), w: 0.82, h: 0.92, trim, bars: 'six', seed: 3 + s, level: 0.7, type: 0, group: kit.windowGroup, tint: color(0xd3a07a) });
    addWindow(kit, { x: x + s * 0.045, y: base + 1.5, z: 0.6, facing: v3(s, 0, 0), w: 1.0, h: 1.15, trim, bars: 'six', seed: 9 + s, level: 1.05, type: 3, group: kit.windowGroup, tint: color(0xd9a35f) });
    litWindowLight(lights, kit, x, base + 1.5, 0.6, v3(s, 0, 0), 1.6);
  }
  gableRoof(kit, { length: L, depth: D, eave, rise, trim, seed: 17, snow: 0.38, tint: color(0x6f5a48) });

  for (const x of [-L * 0.33, -L * 0.17, L * 0.17, L * 0.33]) {
    addWindow(kit, { x, y: base + 1.5, z: D / 2, facing: front, w: 1.05, h: 1.2, trim, bars: 'six', seed: 11 + x, level: 1.2, type: 3, group: kit.windowGroup, tint: color(0xe0a860) });
    litWindowLight(lights, kit, x, base + 1.5, D / 2, front, 2.2);
  }
  door(kit, 0, base, D / 2, front, color(0x5b2d22), trim, { w: 1.25, h: 2.1, glass: true });
  steps(kit, 0, D / 2 + gallery.depth - 0.1, front, base, 2.2);

  const span = L * 0.43;
  const roofTilt = 0.17;
  kit.box('paint', 0, gallery.eave + 0.10, gallery.z + 0.12, span * 2 + 0.5, 0.10, gallery.depth + 0.7, color(0x6f5a48), { tilt: new THREE.Euler(roofTilt, 0, 0), skipBottom: false });
  kit.grid('snow', 40, 6, (u, v) => {
    const across = (u - 0.5) * (span * 2 + 0.6);
    const out = (v - 0.5) * (gallery.depth + 0.8);
    const edge = Math.min(1, Math.min(u, 1 - u) * 26) * Math.min(1, Math.min(v, 1 - v) * 6);
    return v3(across, gallery.eave + 0.14 - out * Math.tan(roofTilt) + (0.24 + 0.03 * Math.sin(across * 1.7)) * Math.sqrt(edge), gallery.z + 0.12 + out);
  }, SNOW, { flip: true });
  const beamZ = D / 2 + gallery.depth - 0.18;
  kit.box('paint', 0, gallery.eave - 0.16, beamZ, span * 2 + 0.3, 0.2, 0.2, trim, { skipBottom: false });
  for (const x of [-span, -span * 0.6, -span * 0.22, span * 0.22, span * 0.6, span]) {
    kit.cylinder('plaster', v3(x, base, beamZ), v3(x, gallery.eave - 0.26, beamZ), 0.19, 0.155, 14, lime);
    kit.box('plaster', x, base + 0.07, beamZ, 0.48, 0.14, 0.48, lime);
    kit.box('plaster', x, gallery.eave - 0.29, beamZ, 0.42, 0.09, 0.42, lime);
    solidPost(kit, x, beamZ, 0.22);
  }
  icicles(kit, makeRandom(12), span * 1.9, gallery.eave - 0.13, D / 2 + gallery.depth + 0.42, 16);
  porchLamp(kit, lights, 1.15, base + 2.05, D / 2, front, 5);

  const board = signTexture(['KIRIKUKÕRTS'], { w: 1024, h: 150, background: '#4a1d16', ink: '#f3e0b4', font: '800 108px "Overpass", Arial, sans-serif' });
  addSign(board, kit, 0, gallery.eave + 0.62, D / 2 + gallery.depth + 0.36, 3.7, 0.54, 0, 0.45);
  for (const s of [-1, 1]) kit.box('paint', s * 1.6, gallery.eave + 0.3, D / 2 + gallery.depth + 0.31, 0.06, 0.5, 0.06, color(0x3a2a20));
  kit.box('paint', 0, gallery.eave + 0.62, D / 2 + gallery.depth + 0.325, 3.78, 0.62, 0.05, color(0x33231a), { skipBottom: false });
  const slate = signTexture(['Täna', 'õlu, kali', 'turakas', 'vaikus'], { w: 300, h: 400, background: '#1d2320', ink: '#e9e6da', border: false, font: '700 54px "Overpass", Arial, sans-serif' });
  addSign(slate, kit, -1.35, base + 1.35, D / 2 + 0.05, 0.62, 0.83, 0, 0.12);

  for (const [x, z] of [[span * 0.42, D / 2 + 0.55], [span * 0.42 + 0.72, D / 2 + 0.6]]) {
    const widths = [0.25, 0.31, 0.33, 0.31, 0.25];
    for (let i = 0; i < 4; i++) kit.cylinder('boardV', v3(x, base + i * 0.21, z), v3(x, base + (i + 1) * 0.21, z), widths[i], widths[i + 1], 14, color(0x8a5a30));
    for (const y of [0.12, 0.42, 0.72]) kit.cylinder('metal', v3(x, base + y - 0.02, z), v3(x, base + y + 0.02, z), 0.335 - Math.abs(y - 0.42) * 0.16, 0.335 - Math.abs(y - 0.42) * 0.16, 14, color(0x4a4a4a), { caps: false });
  }
  chimney(kit, -L * 0.1, eave + rise, 0, { tall: 1.3, tint: 0xcfc8ba, material: 'plaster' });
  chimney(kit, L * 0.3, eave + rise, 0, { tall: 0.9, smoke: false, tint: 0xcfc8ba, material: 'plaster' });
  woodpile(kit, L / 2 + 0.36, -0.6, 3.4, 1.4, false);
  house.doorstep = kit.toWorld(0, 0, D / 2 + gallery.depth + 1.3);
  house.entrance = { lined: 'logs', across: 0, floor: base, from: D / 2, to: D / 2 + gallery.depth, stairs: 0.9, width: 1.25, height: 2.1, proud: 0.075, tint: [0.105, 0.034, 0.020], glass: true };
  solidBox(kit, 0, 0, L / 2 + 0.1, D / 2 + 0.1);
}

// What hangs outside, for whoever does not come in.
function posters() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 610 });
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#8a6a42';
  ctx.fillRect(0, 0, 512, 610);
  ctx.textAlign = 'center';
  const paper = (x, y, w, h, tilt, background, ink, lines) => {
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(tilt);
    ctx.fillStyle = background;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = ink;
    for (const [text, size, at] of lines) {
      ctx.font = `800 ${size}px "Overpass", Arial, sans-serif`;
      ctx.fillText(text, 0, at - h / 2, w * 0.9);
    }
    ctx.fillStyle = '#b8402c';
    ctx.beginPath();
    ctx.arc(0, 12 - h / 2, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  paper(26, 24, 460, 300, -0.012, '#f1e6c8', '#8c1f16', [['TÄNA', 58, 84], ['LOTERII', 104, 188], ['Iga loos võidab!', 48, 258]]);
  paper(36, 350, 206, 236, 0.03, '#e7ecef', '#22323c', [['Laulukoor', 36, 70], ['otsib bassi.', 32, 118], ['Kell on', 30, 172], ['juba olemas.', 30, 208]]);
  paper(270, 344, 212, 214, -0.035, '#f3e3a2', '#2c2a1c', [['Kadunud:', 36, 70], ['üks kinnas.', 32, 116], ['Leitud:', 36, 166], ['teine kinnas.', 32, 200]]);
  return canvas;
}

// What the villages built for themselves between the wars: tall windows for the hall, a porch on pillars for the speeches, and a low end for the stage.
function villageHall(kit, lights, house, addSign) {
  const { length: L, depth: D } = house;
  const { base, walls } = HALL;
  const { eave, rise } = heightsOf(house);
  const front = v3(0, 0, 1);
  const tint = color(house.tint);
  const trim = color(0xe2ddd0);
  const stone = color(0xb3aea4);
  const roofTint = color(0x7e4a3c);
  const cornerBoards = (length, depth, top, middle = 0) => {
    for (const s of [-1, 1]) for (const f of [-1, 1]) {
      kit.box('paint', middle + s * (length / 2 + 0.015), (base + top) / 2, f * (depth / 2 - 0.09), 0.05, top - base, 0.22, trim);
      kit.box('paint', middle + s * (length / 2 - 0.09), (base + top) / 2, f * (depth / 2 + 0.015), 0.22, top - base, 0.05, trim);
    }
  };

  kit.box('stone', 0, base / 2 - 0.6, 0, L + 0.16, base + 1.2, D + 0.16, stone);
  kit.box(house.wall, 0, base + walls / 2, 0, L, walls, D, tint);
  kit.box('paint', 0, base + 0.09, 0, L + 0.07, 0.18, D + 0.07, trim);
  kit.box('paint', 0, eave - 0.16, 0, L + 0.06, 0.30, D + 0.06, trim);
  cornerBoards(L, D, eave);
  for (const s of [-1, 1]) kit.triangle('boardV', v3((s * L) / 2, eave, s * D * 0.5), v3((s * L) / 2, eave, -s * D * 0.5), v3((s * L) / 2, eave + rise, 0), tint.clone().multiplyScalar(0.92));
  gableRoof(kit, { length: L, depth: D, eave, rise, trim, seed: 27, snow: 0.34, tint: roofTint });
  icicles(kit, makeRandom(27), L, eave - 0.36, D / 2 + 0.49, 26);

  const [tall, wide] = [2.15, 1.25];
  for (const x of [-L * 0.40, -L * 0.265, L * 0.265, L * 0.40]) {
    addWindow(kit, { x, y: base + 0.95 + tall / 2, z: D / 2, facing: front, w: wide, h: tall, trim, bars: 'six', seed: 31 + x, level: 1.2, type: 3, group: kit.windowGroup, tint: color(0xe6b468) });
    litWindowLight(lights, kit, x, base + 1.9, D / 2, front, 2.5);
  }
  for (const x of [-L * 0.36, -L * 0.12, L * 0.12, L * 0.36]) {
    addWindow(kit, { x, y: base + 0.95 + tall / 2, z: -D / 2, facing: v3(0, 0, -1), w: wide, h: tall, trim, bars: 'six', seed: 41 + x, level: 0.9, type: 3, group: kit.windowGroup, tint: color(0xe6b468) });
  }
  addWindow(kit, { x: (house.driveSide * L) / 2, y: base + 1.95, z: 0, facing: v3(house.driveSide, 0, 0), w: 1.05, h: 1.45, trim, bars: 'six', seed: 5, level: 0.9, type: 3, group: kit.windowGroup, tint: color(0xd9a35f) });
  addWindow(kit, { x: (house.driveSide * L) / 2, y: eave + rise * 0.38, z: 0, facing: v3(house.driveSide, 0, 0), w: 0.9, h: 0.9, trim, bars: 'cross', seed: 6, level: 0, type: 0, group: kit.windowGroup, tint: color(0xd9a35f) });

  const porch = { width: 5.0, depth: 2.2, eave: base + 3.05, rise: 1.25 };
  const porchZ = D / 2 + porch.depth / 2;
  const edge = D / 2 + porch.depth;
  kit.box('stone', 0, base / 2 - 0.6, porchZ, porch.width + 0.2, base + 1.2, porch.depth + 0.2, stone);
  for (const x of [-porch.width / 2 + 0.2, -0.98, 0.98, porch.width / 2 - 0.2]) {
    kit.box('paint', x, (base + porch.eave) / 2, edge - 0.2, 0.24, porch.eave - base, 0.24, trim);
    kit.box('paint', x, base + 0.14, edge - 0.2, 0.34, 0.28, 0.34, trim);
    kit.box('paint', x, porch.eave - 0.30, edge - 0.2, 0.34, 0.10, 0.34, trim, { skipBottom: false });
    solidPost(kit, x, edge - 0.2, 0.18);
  }
  kit.box('paint', 0, porch.eave - 0.02, porchZ, porch.width + 0.1, 0.46, porch.depth + 0.06, trim, { skipBottom: false });
  kit.triangle('boardV', v3(-porch.width / 2, porch.eave + 0.2, edge), v3(porch.width / 2, porch.eave + 0.2, edge), v3(0, porch.eave + 0.2 + porch.rise, edge), tint);
  crosswise(kit, 0, porchZ, () => gableRoof(kit, { length: porch.depth, depth: porch.width, eave: porch.eave + 0.2, rise: porch.rise, overhang: 0.32, gableOver: 0.3, trim, seed: 8, snow: 0.26, tint: roofTint }));
  addSign(signTexture(['RAHVAMAJA'], { w: 1024, h: 120, background: '#e9e3d3', ink: '#6d1f17', border: false, font: '800 104px "Overpass", Arial, sans-serif' }), kit, 0, porch.eave - 0.02, edge + 0.045, 3.5, 0.41, 0, 0.45);
  addSign(signTexture(['1934'], { w: 256, h: 128, background: '#e9e3d3', ink: '#6d1f17', border: false, font: '800 96px "Overpass", Arial, sans-serif' }), kit, 0, porch.eave + 0.62, edge + 0.03, 0.72, 0.36, 0, 0.3);
  for (let i = 0; i < 14; i++) kit.blob('glow', -porch.width / 2 + 0.25 + i * 0.346, porch.eave - 0.31 - 0.05 * Math.sin((i % 7) / 6 * Math.PI), edge + 0.02, 0.026, 0.034, 0.026, new THREE.Color(...[[7, 1.0, 0.5], [6, 3.6, 0.7], [0.7, 4.2, 1.0], [0.9, 1.9, 7]][i % 4]), 6);

  const entry = { width: 1.7, height: 2.3 };
  door(kit, 0, base, D / 2, front, color(0x5b2d22), trim, { w: entry.width, h: entry.height, glass: true });
  kit.box('paint', 0, base + entry.height / 2, D / 2 + 0.045, 0.05, entry.height, 0.03, color(0x3a1c14));
  steps(kit, 0, edge, front, base, 3.2);
  porchLamp(kit, lights, 1.35, base + 2.2, D / 2, front, 5);

  const board = { x: -1.72, y: base + 1.52, width: 0.94, height: 1.12 };
  kit.box('paint', board.x, board.y, D / 2 + 0.05, board.width + 0.10, board.height + 0.10, 0.09, color(0x6d1f17), { skipBottom: false });
  addSign(posters(), kit, board.x, board.y, D / 2 + 0.098, board.width, board.height, 0, 0.16);

  const annex = { length: 4.2, depth: D * 0.72, eave: base + 2.7 };
  const annexX = -house.driveSide * (L / 2 + annex.length / 2);
  kit.box('stone', annexX, base / 2 - 0.6, 0, annex.length + 0.12, base + 1.2, annex.depth + 0.12, stone);
  kit.box(house.wall, annexX, (base + annex.eave) / 2, 0, annex.length, annex.eave - base, annex.depth, tint);
  cornerBoards(annex.length, annex.depth, annex.eave, annexX);
  const outer = annexX - house.driveSide * annex.length / 2;
  const s = Math.sign(outer);
  const annexRise = annex.depth * 0.30;
  kit.triangle('boardV', v3(outer, annex.eave, s * annex.depth / 2), v3(outer, annex.eave, -s * annex.depth / 2), v3(outer, annex.eave + annexRise, 0), tint.clone().multiplyScalar(0.92));
  kit.setFrame(house.x + house.right.x * annexX, house.groundY, house.z + house.right.z * annexX, house.yaw);
  gableRoof(kit, { length: annex.length, depth: annex.depth, eave: annex.eave, rise: annexRise, gableOver: 0.02, trim, seed: 14, snow: 0.3, tint: roofTint });
  kit.setFrame(house.x, house.groundY, house.z, house.yaw);
  addWindow(kit, { x: annexX, y: base + 1.55, z: annex.depth / 2, facing: front, w: 1.0, h: 1.1, trim, bars: 'cross', seed: 77, level: 0.55, type: 3, group: kit.windowGroup, tint: color(0xd3a07a) });
  solidBox(kit, annexX, 0, annex.length / 2 + 0.1, annex.depth / 2 + 0.1);

  chimney(kit, -L * 0.24, eave + rise, 0.3, { tall: 1.2, tint: 0x8a4a36 });
  chimney(kit, L * 0.3, eave + rise, 0.3, { tall: 0.9, tint: 0x8a4a36, smoke: false });

  const pole = { x: -house.driveSide * 5.2, z: edge + 1.6, height: 8.4 };
  kit.cylinder('paint', v3(pole.x, 0, pole.z), v3(pole.x, pole.height, pole.z), 0.065, 0.035, 10, color(0xe8e6de));
  kit.blob('metal', pole.x, pole.height + 0.06, pole.z, 0.08, 0.08, 0.08, color(0xc9a24a), 10);
  kit.mound(pole.x, pole.z, 0.6, 0.2);
  solidPost(kit, pole.x, pole.z, 0.12);

  house.doorstep = kit.toWorld(0, 0, edge + 1.5);
  const betweenPillars = { side: 1.3, out: 6.2 };
  house.entrance = { across: 0, floor: base, from: D / 2, to: edge, stairs: 0.9, ...entry, proud: 0.075, tint: [0.105, 0.034, 0.020], glass: true, filmedFrom: betweenPillars };
  solidBox(kit, 0, 0, L / 2 + 0.1, D / 2 + 0.1);
}

const builders = { pub, smithy, hall: villageHall, farm: dwelling, cottage: dwelling, barn, shop, flats, church, sauna };

export function buildHouses(kit, lights, addSign) {
  for (const house of houses) {
    house.groundY = groundHeight(house.x, house.z) - 0.12;
    kit.setFrame(house.x, house.groundY, house.z, house.yaw);
    kit.lightGroup = house.lightGroup;
    kit.windowGroup = house.windowGroup;
    builders[house.type](kit, lights, house, addSign);
  }
  kit.lightGroup = kit.windowGroup = ALWAYS_LIT;
}
