import * as THREE from 'three';
import { makeRandom } from './util.js';
import { atlasUv } from './vegetationAtlas.js';
import { PAINTED_SNOW, PlantMesh, rootFlare, needleSpray, snowClump, twigCard } from './plantMesh.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const towards = (yaw, y = 0) => v3(Math.cos(yaw), y, Math.sin(yaw));
const SNOW_LIES_HERE = 2;
const HOARFROST = 0.5;

// How far up, and how wide there: all of it comes out of one place.
const FAN = [[0, 0.06], [0.22, 0.46], [0.5, 0.84], [1, 1]];

const HEDGE = { long: 1.0, high: 1.72, foot: 0.58, top: 0.40, sprays: 40, roof: 0.17 };
const GREENEST = { from: [0.28, 0.455], to: [0.56, 0.535] };

// A card that stands on p like a fan of shoots.
function fanCard(mesh, p, up, yaw, { width, height, shade }) {
  const across = towards(yaw).multiplyScalar(width / 2);
  const grows = up.clone().normalize().multiplyScalar(height);
  const outward = v3(p.x, 0, p.z).multiplyScalar(0.3).add(v3(0, 0.8, 0));
  const rows = FAN.map(([t, spread]) => [-1, 1].map((side) => mesh.vertex(p.clone().addScaledVector(grows, t).addScaledVector(across, side * spread), outward, atlasUv('shrub', side * 0.5 + 0.5, 1 - t), shade, HOARFROST * (0.4 + t * 0.6))));
  for (let i = 1; i < rows.length; i++) mesh.quad(...rows[i - 1], ...rows[i]);
}

// A metre of clipped spruce. Dead and brown inside, green for as deep as the shears leave it.
export function buildSpruceHedge(seed) {
  const random = makeRandom(seed);
  const mesh = new PlantMesh();
  const { long, high, foot, top, sprays, roof } = HEDGE;
  const outAt = (y) => foot + (top - foot) * (y / high) ** 1.5;
  const wallAt = (along, y, side) => v3(along * side * long * 0.5, y, side * (outAt(y) - 0.10));
  const green = (u, v) => atlasUv('spray', GREENEST.from[0] + u * (GREENEST.to[0] - GREENEST.from[0]), GREENEST.from[1] + v * (GREENEST.to[1] - GREENEST.from[1]));
  const [rows, columns] = [4, 2];

  for (const side of [-1, 1]) {
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const corner = (i, j) => mesh.vertex(wallAt(((column + i) / columns) * 2 - 1, ((row + j) / rows) * high, side), v3(0, 0.25, side), green((column + row) % 2 ? 1 - i : i, row % 2 ? 1 - j : j), 0.34 + 0.3 * ((row + j) / rows), PAINTED_SNOW);
        mesh.quad(corner(0, 0), corner(1, 0), corner(0, 1), corner(1, 1));
      }
    }
    // The needles let a little light through. The dead wood behind them does not.
    const heart = [0, high - 0.02].flatMap((y) => [-1, 1].map((along) => mesh.vertex(wallAt(along, y, side).add(v3(0, 0, -0.07 * side)), v3(0, 0.2, side), atlasUv('darkBark', 0.5 + along * 0.4, y / high), 0.16, PAINTED_SNOW)));
    mesh.quad(...heart);
    const end = [0, high - 0.08].map((y) => [1, -1].map((across) => mesh.vertex(v3(side * long * 0.5, y, across * side * (outAt(y) - 0.10)), v3(side, 0.2, 0), green(across * 0.5 + 0.5, y / high), 0.4, PAINTED_SNOW)));
    mesh.quad(end[0][0], end[0][1], end[1][0], end[1][1]);

    for (let i = 0; i < sprays; i++) {
      const t = ((i * 0.618) % 1 + random.range(-0.03, 0.03));
      const y = high * (0.04 + 0.92 * (i + 0.5) / sprays);
      const root = v3((t - 0.5) * 1.06 * long, y, side * (outAt(y) - 0.13));
      const direction = v3(random.range(-0.9, 0.9), random.range(-0.5, 0.35), side * random.range(0.4, 0.8));
      const isSnowy = random() < 0.03 + 0.14 * (y / high);
      const spray = needleSpray(mesh, root, direction, { cell: isSnowy ? 'snowySpray' : 'spray', length: random.range(0.32, 0.48), width: random.range(0.26, 0.36), sag: 0.14, roll: random.range(-0.4, 0.4), shade: random.range(0.7, 1.1) * (0.6 + 0.4 * (y / high)), flipped: random() < 0.5 });
      if (i % 3 === 0) mesh.distantQuad(...spray);
    }
    for (let i = 0; i < 7; i++) {
      const root = v3(((i + random()) / 7 - 0.5) * long, high - 0.10, side * (outAt(high) - 0.12));
      const spray = needleSpray(mesh, root, v3(random.range(-0.5, 0.5), random.range(0.15, 0.6), side), { cell: i % 3 ? 'spray' : 'snowySpray', length: random.range(0.24, 0.34), width: random.range(0.24, 0.32), sag: 0.5, roll: random.range(-0.3, 0.3), shade: random.range(0.8, 1.1) });
      if (i % 2) mesh.distantQuad(...spray);
    }
    for (let i = 0; i < 6; i++) {
      const y = high * random.range(0.1, 0.9);
      needleSpray(mesh, v3(side * (long * 0.5 - 0.1), y, random.range(-1, 1) * outAt(y) * 0.8), v3(side * 0.7, random.range(-0.5, 0.4), random.range(-1, 1)), { cell: 'spray', length: 0.34, width: 0.28, sag: 0.1, roll: random.range(-0.5, 0.5), shade: random.range(0.6, 0.95), flipped: random() < 0.5 });
    }
  }

  snowOnHedge(mesh, { long, high, top, roof });
  return mesh.build();
}

// In lumps, because every shoot carries its own. Both ends are the same, so that any two pieces fit together.
function snowOnHedge(mesh, { long, high, top, roof }) {
  const [columns, rows] = [8, 6];
  const at = (i, j) => {
    const along = i / columns - 0.5;
    const across = (j / rows) * 2 - 1;
    const free = 1 - (along * 2) ** 2;
    const lump = 0.95 + free * (0.22 * Math.sin(along * 13 + 1 + across * 2.1) + 0.12 * Math.cos(along * 7 - across * 4.3));
    const dome = Math.sqrt(Math.max(0, 1 - across ** 4));
    return v3(along * (long + 0.16), high - 0.07 + roof * dome * lump - 0.05 * across ** 4, across * (top + 0.03 + free * 0.05 * Math.sin(along * 11 + across * 3)));
  };
  const grid = Array.from({ length: columns + 1 }, (_, i) => Array.from({ length: rows + 1 }, (_, j) => {
    const p = at(i, j);
    const n = at(i, j + 0.5).sub(at(i, j - 0.5)).cross(at(i + 0.5, j).sub(at(i - 0.5, j)));
    return mesh.vertex(p, n, atlasUv('spruceBark', i / columns, j / rows), 1, SNOW_LIES_HERE);
  }));
  for (let i = 0; i < columns; i++) for (let j = 0; j < rows; j++) mesh.nearQuad(grid[i][j], grid[i][j + 1], grid[i + 1][j], grid[i + 1][j + 1]);
  for (let i = 0; i < columns; i += 4) for (const [j, next] of [[0, 1], [1, 3], [3, 5], [5, 6]]) mesh.distantQuad(grid[i][j], grid[i][next], grid[i + 4][j], grid[i + 4][next]);
}

// Many stems from the ground, bare at the foot, forking again and again until nobody can see through.
export function buildLilac(seed) {
  const random = makeRandom(seed);
  const mesh = new PlantMesh();
  const stems = 11;
  for (let i = 0; i < stems; i++) {
    const yaw = i * 2.399 + random.range(-0.4, 0.4);
    const out = 0.30 * Math.sqrt((i + 0.5) / stems);
    const tall = random.range(2.0, 2.7) * (1 - 0.3 * (i / stems));
    const lean = random.range(0.14, 0.26) + 0.26 * (i / stems);
    const crook = random.range(-0.14, 0.14);
    const along = (t) => towards(yaw).multiplyScalar(out + lean * tall * t ** 1.6).add(towards(yaw + Math.PI / 2).multiplyScalar(crook * Math.sin(t * 5))).setY(tall * t - 0.1);
    const thick = random.range(0.011, 0.024);
    mesh.tube([0, 0.3, 0.62, 1].map(along), [thick, thick * 0.8, thick * 0.5, thick * 0.15], 3, 'darkBark', 1.25, 1.2, true);
    for (const t of [0.38, 0.62]) {
      const fork = along(t);
      const heading = towards(yaw + random.sign() * random.range(0.4, 1.1), 1.7).normalize();
      const reach = tall * random.range(0.34, 0.46);
      mesh.tube([fork, fork.clone().addScaledVector(heading, reach * 0.5).add(towards(yaw).multiplyScalar(0.04)), fork.clone().addScaledVector(heading, reach)], [thick * 0.55, thick * 0.38, 0.003], 3, 'darkBark', 1.25, 1.2, true);
      fanCard(mesh, fork, heading.add(towards(yaw, 0).multiplyScalar(0.2)), random() * Math.PI, { width: random.range(0.9, 1.25), height: tall * (1.12 - t) * random.range(0.95, 1.1), shade: random.range(1.1, 1.4) });
    }
    if (i % 3) continue;
    const fork = along(0.4);
    snowClump(mesh, (t) => fork.clone().add(towards(yaw, 0.5).multiplyScalar((t - 0.5) * 0.18)), towards(yaw + Math.PI / 2), 0.10, 0.05, random() < 0.5);
  }
  return mesh.build();
}

const CROWN = { limbs: 6, reach: [1.9, 2.7] };

// Low, wide and crooked, with nothing that could be called a top. Straight shoots stand on its limbs, because nobody has pruned it lately.
export function buildOldAppleTree(seed) {
  const random = makeRandom(seed);
  const mesh = new PlantMesh();
  const trunk = [v3(0, -0.2, 0), v3(0.05, 0.45, -0.02), v3(0.17, 0.95, 0.05), v3(0.20, 1.45, 0.16), v3(0.12, 1.85, 0.24)];
  mesh.tube(...rootFlare(trunk, [0.115, 0.105, 0.10, 0.105, 0.05]), 7, 'darkBark', 0.95, 0.9);
  for (let i = 0; i < CROWN.limbs; i++) {
    const yaw = i * (Math.PI * 2 / CROWN.limbs) + random.range(-0.35, 0.35);
    const start = trunk[3].clone().lerp(trunk[i % 2 ? 4 : 2], random.range(0.1, 0.7));
    const reach = random.range(...CROWN.reach);
    const rise = random.range(0.9, 1.7);
    const swing = random.range(-0.5, 0.5);
    const along = (t) => start.clone().addScaledVector(towards(yaw), reach * t).addScaledVector(towards(yaw + Math.PI / 2), swing * Math.sin(t * 3.4) * 0.6).add(v3(0, rise * Math.sin(t * 2.0) + 0.09 * Math.sin(t * 11 + i), 0));
    const limb = [0, 0.2, 0.4, 0.6, 0.8, 1].map(along);
    const onLimb = (t) => {
      const joint = Math.min(4, Math.floor(t * 5));
      return limb[joint].clone().lerp(limb[joint + 1], t * 5 - joint);
    };
    mesh.tube(limb, [0.066, 0.056, 0.044, 0.032, 0.02, 0.007], 5, 'darkBark', 0.9, 0.9, true);
    mesh.branchEnds.push(limb[5]);

    for (const [from, to] of [[0.12, 0.36], [0.44, 0.66]]) {
      const slopes = snowClump(mesh, (t) => onLimb(from + (to - from) * t).add(v3(0, 0.035, 0)), towards(yaw + Math.PI / 2), 0.13, 0.05, random() < 0.5);
      for (const slope of slopes) mesh.distantQuad(...slope);
    }

    for (let b = 0; b < 6; b++) {
      const t = 0.3 + 0.65 * ((b + random() * 0.7) / 6);
      const from = onLimb(t);
      const side = b % 2 ? 1 : -1;
      const long = (1.15 - 0.55 * t) * random.range(0.8, 1.25);
      const heading = towards(yaw + side * random.range(0.6, 1.25), random.range(0.05, 0.6)).normalize();
      const bend = from.clone().addScaledVector(heading, long * 0.55).add(v3(0, 0.1, 0));
      const tip = from.clone().addScaledVector(heading, long).add(v3(0, random.range(-0.1, 0.14), 0));
      mesh.tube([from, bend, tip], [0.021, 0.013, 0.004], 3, 'darkBark', 0.85, 1.2, true);
      for (const [root, turn] of [[bend, 0.7], [bend, -0.6], [tip, 0]]) {
        twigCard(mesh, random, root, heading.clone().applyAxisAngle(v3(0, 1, 0), turn), { length: random.range(0.55, 0.85), width: random.range(0.45, 0.65), sag: random.range(-0.1, 0.12), shade: random.range(0.8, 1.1) });
      }
    }
    for (const t of [0.45, 0.68, 0.9]) fanCard(mesh, onLimb(t), v3(random.range(-0.2, 0.2), 1, random.range(-0.2, 0.2)).addScaledVector(towards(yaw), 0.35 * t), random() * Math.PI, { width: random.range(0.85, 1.2), height: random.range(0.75, 1.15), shade: random.range(1.0, 1.3) });
  }
  return mesh.build();
}

// Whitewashed against the sun of March, and in a skirt of spruce with the tips down against hares.
export function buildYoungAppleTree(seed) {
  const random = makeRandom(seed);
  const mesh = new PlantMesh();
  const trunk = [v3(0, -0.2, 0), v3(0.02, 0.5, 0), v3(0.03, 1.0, 0.02), v3(0.03, 1.25, 0.03)];
  const painted = mesh.tint.length;
  mesh.tube(trunk, [0.036, 0.032, 0.028, 0.026], 6, 'darkBark', 1);
  for (let i = painted + 1; i < mesh.tint.length; i += 2) mesh.tint[i] = SNOW_LIES_HERE;
  for (let i = 0; i < 7; i++) {
    const yaw = i * 2.399;
    const start = trunk[3].clone().add(v3(0, i * 0.09 - 0.05, 0));
    const long = 1.05 - i * 0.09;
    const tip = start.clone().addScaledVector(towards(yaw, 0.95).normalize(), long);
    const middle = start.clone().lerp(tip, 0.5).addScaledVector(towards(yaw), 0.09);
    mesh.tube([start, middle, tip], [0.016, 0.011, 0.004], 3, 'darkBark', 0.9);
    twigCard(mesh, random, middle, towards(yaw + 0.6, 0.7), { length: 0.6, width: 0.45, sag: 0, shade: 1 });
    twigCard(mesh, random, tip, towards(yaw, 1.2), { length: 0.5, width: 0.36, sag: 0, shade: 1 });
  }
  for (const turn of [0.3, 1.9]) fanCard(mesh, trunk[3], v3(0, 1, 0), turn, { width: 1.15, height: 1.35, shade: 1.1 });
  mesh.tube([trunk[3], v3(0.02, 2.0, 0.02)], [0.024, 0.012], 4, 'darkBark', 0.9);
  for (let i = 0; i < 9; i++) {
    const yaw = i * 0.698 + random.range(-0.2, 0.2);
    const spray = needleSpray(mesh, trunk[1].clone().add(towards(yaw, random.range(0.12, 0.26)).multiplyScalar(0.05 + 0.02 * (i % 2))).setY(random.range(0.62, 0.78)), towards(yaw, -4.2), { cell: i % 3 ? 'spray' : 'snowySpray', length: 0.72, width: 0.3, sag: 0, roll: 1.5, shade: 0.9, flipped: i % 2 === 0 });
    mesh.distantQuad(...spray);
  }
  return mesh.build();
}
