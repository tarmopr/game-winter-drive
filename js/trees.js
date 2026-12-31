import * as THREE from 'three';
import { makeRandom, clamp, lerp, smoothstep, valueNoise } from './util.js';
import { villageMaterial, shared, grainPars } from './lighting.js';
import { makeVegetationAtlas, atlasUv } from './vegetationAtlas.js';
import { cutoutTexture } from './textures.js';
import { WORLD_HALF, groundHeight, roadEdge, lakeDistance, forestDensity, isClearOfHouses, nearestRoad, obstacles, clearings, houses, saunaPathDistance, isByBog, isInGrove, isKeptClear } from './layout.js';
import { BOG, bogDistance } from './bogLand.js';
import { distanceToObstacle, addBreakable } from './colliders.js';
import { TreeDetail } from './treeDetail.js';
import { strengthOfSpruce, strengthOfAppleTree } from './strengths.js';
import { TopplingTree } from './toppling.js';

const UP = new THREE.Vector3(0, 1, 0);
const PAINTED_SNOW = -1;

function rootFlare(path, radii) {
  const foot = path[0];
  const radius = radii[0];
  const top = Math.min(0.5, path[1].y * 0.7);
  const at = (y) => foot.clone().lerp(path[1], Math.max(0, y - foot.y) / (path[1].y - foot.y)).setY(y);
  return [[at(-0.5), at(0.0), at(top * 0.32), at(top), ...path.slice(1)], [radius * 1.75, radius * 1.62, radius * 1.24, radius, ...radii.slice(1)]];
}

function withRingsAtMirrorSeams(corners, cornerRadii, repeat) {
  const path = [corners[0]];
  const radii = [cornerRadii[0]];
  let travelled = 0;
  for (let k = 1; k < corners.length; k++) {
    const length = corners[k].distanceTo(corners[k - 1]);
    for (let seam = (Math.floor(travelled / repeat) + 1) * repeat; seam < travelled + length - 0.01; seam += repeat) {
      const t = (seam - travelled) / length;
      path.push(corners[k - 1].clone().lerp(corners[k], t));
      radii.push(cornerRadii[k - 1] + (cornerRadii[k] - cornerRadii[k - 1]) * t);
    }
    path.push(corners[k]);
    radii.push(cornerRadii[k]);
    travelled += length;
  }
  return { path, radii };
}

export class PlantMesh {
  constructor() {
    this.position = [];
    this.normal = [];
    this.uv = [];
    this.tint = [];
    this.index = [];
    this.middleIndex = [];
    this.distantIndex = [];
    this.branchEnds = [];
  }

  vertex(p, n, uv, shade, snow) {
    this.position.push(p.x, p.y, p.z);
    const inv = 1 / (Math.hypot(n.x, n.y, n.z) || 1);
    this.normal.push(n.x * inv, n.y * inv, n.z * inv);
    this.uv.push(uv[0], uv[1]);
    this.tint.push(shade, snow);
    return this.position.length / 3 - 1;
  }

  quad(a, b, c, d) {
    this.nearQuad(a, b, c, d);
    this.distantQuad(a, b, c, d);
  }

  nearQuad(a, b, c, d) {
    this.index.push(a, b, c, b, d, c);
  }

  middleQuad(a, b, c, d) {
    this.middleIndex.push(a, b, c, b, d, c);
  }

  distantQuad(a, b, c, d) {
    this.distantIndex.push(a, b, c, b, d, c);
  }

  tube(corners, cornerRadii, sides, cell, shade = 1, repeat = 1.2, thinned = false) {
    const { path, radii } = withRingsAtMirrorSeams(corners, cornerRadii, repeat);
    const rings = [];
    let travelled = 0;
    path.forEach((p, k) => {
      const ahead = path[Math.min(k + 1, path.length - 1)];
      const behind = path[Math.max(k - 1, 0)];
      const direction = ahead.clone().sub(behind).normalize();
      const side = Math.abs(direction.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3().crossVectors(UP, direction).normalize();
      const other = new THREE.Vector3().crossVectors(direction, side);
      if (k > 0) travelled += p.distanceTo(behind);
      const blownSnow = 1.45 * clamp(1 - p.y / 0.36, 0, 1);
      const ring = [];
      for (let s = 0; s <= sides; s++) {
        const angle = (s / sides) * Math.PI * 2;
        const n = side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(other, Math.sin(angle));
        const v = Math.abs(((travelled / repeat) % 2) - 1);
        ring.push(this.vertex(p.clone().addScaledVector(n, radii[k]), n, atlasUv(cell, s / sides, v), shade, blownSnow));
      }
      rings.push(ring);
    });
    const connect = (add, from, to) => {
      for (let s = 0; s < sides; s++) add.call(this, from[s], to[s], from[s + 1], to[s + 1]);
    };
    const stride = thinned ? 2 : 1;
    for (let k = 1; k < rings.length; k++) connect(this.nearQuad, rings[k - 1], rings[k]);
    for (let k = 0; k < rings.length - 1; k += stride) connect(this.distantQuad, rings[k], rings[Math.min(k + stride, rings.length - 1)]);
  }

  build() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geometry.setAttribute('tint', new THREE.Float32BufferAttribute(this.tint, 2));
    geometry.setIndex(this.index);
    geometry.computeBoundingSphere();
    geometry.computeBoundingBox();
    geometry.userData.branchEnds = this.branchEnds;
    if (this.middleIndex.length > 0) geometry.userData.middle = this.coarser(geometry, [...this.distantIndex, ...this.middleIndex]);
    if (this.distantIndex.length < this.index.length) geometry.userData.distant = this.coarser(geometry, this.distantIndex);
    return geometry;
  }

  coarser(geometry, index) {
    const coarse = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(geometry.attributes)) coarse.setAttribute(name, attribute);
    coarse.setIndex(index);
    coarse.boundingSphere = geometry.boundingSphere;
    coarse.boundingBox = geometry.boundingBox;
    return coarse;
  }
}

const EVERY_PAD_COLUMN = [0, 1, 2, 3];
const COARSE_PAD_COLUMNS = [0, 1, 3];

// From a distance a branch is one folded sheet of needles with a sheet of snow on it.
function branchSheet(mesh, branch, segments, addQuad, padColumns) {
  const { spine, outward, side, width, shade, withPad } = branch;
  const fold = width * 0.42;
  let last = null;
  let lastPad = null;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const centre = spine(t);
    const lightness = (0.35 + 0.65 * shade) * (0.55 + 0.45 * t);
    const lift = new THREE.Vector3(outward.x * 0.35, 0.95, outward.z * 0.35);
    const edge = (k) => centre.clone().addScaledVector(side, k * width * 0.5).add(new THREE.Vector3(0, -fold * (0.6 + 0.4 * t), 0));
    const row = [
      mesh.vertex(edge(1), lift.clone().addScaledVector(side, 0.55), atlasUv('frond', t, 0), lightness * 0.9, PAINTED_SNOW),
      mesh.vertex(centre, lift, atlasUv('frond', t, 0.5), lightness, PAINTED_SNOW),
      mesh.vertex(edge(-1), lift.clone().addScaledVector(side, -0.55), atlasUv('frond', t, 1), lightness * 0.9, PAINTED_SNOW),
    ];
    if (last) {
      addQuad.call(mesh, last[0], row[0], last[1], row[1]);
      addQuad.call(mesh, last[1], row[1], last[2], row[2]);
    }
    last = row;
    if (!withPad) continue;
    const lifted = centre.clone().add(new THREE.Vector3(0, 0.03 + 0.05 * Math.sin(Math.PI * clamp(t, 0.05, 0.95)), 0));
    const pad = padColumns.map((j) => {
      const k = [-1, -0.42, 0.42, 1][j];
      const p = lifted.clone().addScaledVector(side, k * width * 0.24).add(new THREE.Vector3(0, (1 - k * k) * 0.055 - fold * 0.42 * Math.abs(k), 0));
      return mesh.vertex(p, new THREE.Vector3(side.x * k * 0.9, 0.85, side.z * k * 0.9).addScaledVector(outward, 0.25), atlasUv('pad', 0.02 + t * 0.96, j / 3), 1, 2);
    });
    if (lastPad) for (let j = 1; j < pad.length; j++) addQuad.call(mesh, lastPad[j], pad[j], lastPad[j - 1], pad[j - 1]);
    lastPad = pad;
  }
}

// Returns the corners of the whole spray, for seeing it from further away.
function needleSpray(mesh, root, direction, { cell, length, width, sag, roll, shade, flipped }) {
  const along = direction.clone().normalize();
  const level = new THREE.Vector3(-along.z, 0, along.x);
  if (level.lengthSq() < 1e-4) level.set(1, 0, 0);
  level.normalize();
  const across = level.applyAxisAngle(along, roll);
  const facing = new THREE.Vector3().crossVectors(across, along);
  const normal = facing.clone().add(new THREE.Vector3(along.x * 0.35, 0.45, along.z * 0.35));
  const rows = [0, 0.5, 1].map((t) => {
    const centre = root.clone().addScaledVector(along, length * t);
    centre.y -= sag * length * t * t;
    return [0.5, -0.5].map((k) => mesh.vertex(centre.clone().addScaledVector(across, k * width), normal, atlasUv(cell, t, flipped ? 0.5 + k : 0.5 - k), shade * (0.68 + 0.32 * t), PAINTED_SNOW));
  });
  const [start, bend, tip] = rows;
  mesh.nearQuad(start[0], bend[0], start[1], bend[1]);
  mesh.nearQuad(bend[0], tip[0], bend[1], tip[1]);
  return [start[0], tip[0], start[1], tip[1]];
}

function snowClump(mesh, at, side, width, height, flipped) {
  const rows = [0, 1, 2, 3].map((i) => {
    const t = i / 3;
    const bulge = Math.sin(Math.PI * (0.14 + 0.72 * t));
    const centre = at(t);
    return [-1, 0, 1].map((k) => {
      const p = centre.clone().addScaledVector(side, k * width * 0.5);
      p.y += k === 0 ? height * bulge : -height * 0.55;
      return mesh.vertex(p, new THREE.Vector3(side.x * k * 1.1, 0.75, side.z * k * 1.1).addScaledVector(centre.clone().sub(at(0.5)).normalize(), i === 0 || i === 3 ? 0.6 : 0), atlasUv('pad', flipped ? 0.96 - t * 0.92 : 0.04 + t * 0.92, (k + 1) / 2), 1, 2);
    });
  });
  const slopesBetween = (from, to) => [1, 2].map((j) => [from[j], to[j], from[j - 1], to[j - 1]]);
  for (let i = 1; i < 4; i++) for (const slope of slopesBetween(rows[i - 1], rows[i])) mesh.nearQuad(...slope);
  return slopesBetween(rows[0], rows[3]);
}

// Up close every branch carries its own side sprays, hanging twigs and lumps of snow.
function branchSprays(mesh, random, branch) {
  const { spine, outward, side, length, width, hang, shade, snow, lower, height } = branch;
  const outOfReach = height > 5.5;
  const spray = (root, direction, size, options) => needleSpray(mesh, root, direction, {
    cell: random() < snow * 0.75 ? 'snowySpray' : 'spray', length: size, width: Math.max(0.15, size * 0.52), sag: random.range(0.12, 0.34), roll: random.range(-0.55, 0.55), shade: (0.35 + 0.65 * shade) * random.range(0.85, 1.15), flipped: random() < 0.5, ...options,
  });

  const perSide = Math.round(clamp(length / (outOfReach ? 0.34 : 0.2), 2, 9));
  for (let i = 0; i < perSide; i++) {
    for (const k of [-1, 1]) {
      const t = 0.08 + 0.86 * ((i + random.range(0.1, 0.9)) / perSide);
      const size = (width * 0.66 * Math.min(1, 0.45 + t * 3) * (1 - 0.62 * t) + 0.10) * random.range(0.82, 1.18);
      const splay = random.range(0.85, 1.12) - 0.4 * t;
      const direction = outward.clone().multiplyScalar(Math.cos(splay)).addScaledVector(side, k * Math.sin(splay));
      direction.y = -random.range(0.18, 0.5) - 0.22 * lower;
      const root = spine(t);
      mesh.middleQuad(...spray(root, direction, size, { roll: k * random.range(-0.1, 0.65) }));
      if (random() > snow * (outOfReach ? 0.3 : 0.62)) continue;
      const heading = direction.normalize();
      const start = random.range(0.12, 0.4);
      const reach = random.range(0.45, 0.65);
      const across = new THREE.Vector3(-heading.z, 0, heading.x).normalize();
      snowClump(mesh, (u) => root.clone().addScaledVector(heading, size * (start + reach * u)).add(new THREE.Vector3(0, 0.02 - 0.2 * size * (start + reach * u) ** 2, 0)), across, size * random.range(0.34, 0.52), random.range(0.04, 0.08), random() < 0.5);
    }
  }

  const overlap = 1.35;
  const links = Math.round(clamp(length / (outOfReach ? 0.9 : 0.5), 2, 5));
  for (let i = 0; i < links; i++) {
    const from = spine(i / links);
    const to = spine(Math.min(1, (i + overlap) / links));
    const direction = to.clone().sub(from);
    spray(from, direction, direction.length(), { width: Math.min(0.36, width * 0.5), sag: 0, roll: random.range(-0.4, 0.4) });
  }

  if (hang > 0) {
    const tassels = Math.round(clamp(length / (outOfReach ? 0.6 : 0.3), 1, 6));
    for (let i = 0; i < tassels; i++) {
      const t = 0.1 + 0.75 * ((i + random()) / tassels);
      const direction = outward.clone().multiplyScalar(random.range(0.1, 0.5)).addScaledVector(side, random.range(-0.5, 0.5)).setY(-1);
      spray(spine(t), direction, hang * random.range(0.65, 1.15) * (1 - t * 0.4), { cell: 'spray', sag: 0, roll: random.range(-1.4, 1.4), shade: 0.35 + 0.35 * shade });
    }
  }

  const clumps = Math.round(clamp(length / 0.5, 1, 5));
  for (let i = 0; i < clumps; i++) {
    if (random() > 0.5 + snow * 0.5) continue;
    const from = 0.04 + 0.86 * ((i + random.range(0, 0.25)) / clumps);
    const span = (0.86 / clumps) * random.range(0.7, 1.12);
    const slopes = snowClump(mesh, (u) => spine(from + span * u).add(new THREE.Vector3(0, 0.03, 0)), side, Math.min(0.75, width * random.range(0.42, 0.68)) * (1 - 0.4 * from), random.range(0.07, 0.14), random() < 0.5);
    for (const slope of slopes) mesh.middleQuad(...slope);
  }
}

function spruceBranch(mesh, random, { base, yaw, rise, droop, tip, ...rest }, spraysRandom) {
  const { length } = rest;
  const outward = new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw));
  const side = new THREE.Vector3(-outward.z, 0, outward.x);
  const swing = random.range(-0.16, 0.16);
  const spine = (t) => base.clone().addScaledVector(outward, length * t).addScaledVector(side, swing * length * t * t).add(new THREE.Vector3(0, length * (rise * t - droop * t * t + tip * t ** 4), 0));
  mesh.branchEnds.push(spine(0.86).add(new THREE.Vector3(0, 0.035, 0)));
  const branch = { ...rest, spine, outward, side, height: base.y };
  if (spraysRandom) {
    branchSprays(mesh, spraysRandom, branch);
    branchSheet(mesh, branch, 2, mesh.distantQuad, COARSE_PAD_COLUMNS);
    return;
  }
  branchSheet(mesh, branch, 2, mesh.nearQuad, EVERY_PAD_COLUMN);
  branchSheet(mesh, branch, 1, mesh.distantQuad, COARSE_PAD_COLUMNS);
}

function innerNeedles(mesh, random, trunkAt, y, radius, drop) {
  const sides = 6;
  const turn = random() * 6;
  const top = trunkAt(y + drop * 0.35);
  for (let s = 0; s < sides; s++) {
    const corner = (k, down) => {
      const angle = turn + ((s + k) / sides) * Math.PI * 2;
      const outward = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
      const p = top.clone().addScaledVector(outward, radius * (down ? 1 : 0.12)).add(new THREE.Vector3(0, down ? -drop : 0, 0));
      return mesh.vertex(p, outward.setY(0.3), atlasUv('curtain', 0.06 + 0.34 * k, down), down ? 0.42 : 0.24, 0);
    };
    mesh.quad(corner(0, 0), corner(0, 1), corner(1, 0), corner(1, 1));
  }
}

function leader(mesh, trunkAt, height) {
  const low = height * 0.925;
  const span = height * 0.095;
  const half = height * 0.014 + 0.03;
  for (const yaw of [0.3, 0.3 + Math.PI / 2]) {
    const across = new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw));
    const corner = (a, t) => mesh.vertex(trunkAt(low + span * t).addScaledVector(across, a * half), new THREE.Vector3(across.x * a, 0.7, across.z * a), atlasUv('frond', 0.45 + t * 0.55, a * 0.5 + 0.5), 0.95, PAINTED_SNOW);
    mesh.quad(corner(-1, 0), corner(1, 0), corner(-1, 1), corner(1, 1));
  }
}

function buildSpruce(seed, { height, whorls, perWhorl, withSprays, slender = 1, bareUpTo = 0.065 }) {
  const random = makeRandom(seed);
  const spraysRandom = withSprays ? makeRandom(seed + 700) : null;
  const mesh = new PlantMesh();
  const lean = random.range(-0.012, 0.012);
  const trunkAt = (y) => new THREE.Vector3(y * lean, y, y * lean * 0.6);
  const path = [0, 0.25, 0.5, 0.75, 0.99].map((t) => trunkAt(t * height));
  mesh.tube(...rootFlare(path, [0.018, 0.013, 0.0085, 0.0042, 0.0006].map((r) => r * height * 0.75)), 6, 'spruceBark', 0.55);
  const reach = height * 0.215 * slender;
  let twist = random() * 6;
  for (let w = 0; w < whorls; w++) {
    const t = (w / (whorls - 1)) ** 0.92;
    const y = height * (bareUpTo + (0.98 - bareUpTo) * t);
    const envelope = (1 - t) ** 0.82 * random.range(0.74, 1.0) + 0.03;
    const count = Math.max(3, Math.round(perWhorl * (0.5 + 0.5 * (1 - t)) * random.range(0.85, 1.15)));
    twist += random.range(0.7, 1.6);
    if (w % 2 === 0 && t < 0.94) innerNeedles(mesh, random, trunkAt, y, reach * envelope * 0.52, (height / whorls) * 3.2);
    for (let b = 0; b < count; b++) {
      const length = reach * envelope * random.range(0.66, 1.2);
      const lower = 1 - t;
      spruceBranch(mesh, random, {
        base: trunkAt(y + random.range(-0.32, 0.32) * (height / whorls)),
        yaw: twist + (b / count) * Math.PI * 2 + random.range(-0.42, 0.42),
        length,
        rise: 0.42 * t + random.range(-0.14, 0.12) - 0.02,
        droop: 0.42 + 0.34 * lower + random.range(-0.14, 0.18),
        tip: 0.20 + 0.14 * lower,
        width: Math.max(height * 0.028, length * random.range(0.52, 0.74)),
        hang: withSprays && length > 0.7 ? Math.min(0.62, length * 0.30) * random.range(0.7, 1.1) : 0,
        shade: random.range(0.66, 1.12),
        snow: random.range(0.35, 1),
        withPad: random() < 0.4,
        lower,
      }, spraysRandom);
    }
  }
  leader(mesh, trunkAt, height);
  return mesh.build();
}

export function twigCard(mesh, random, p, direction, { length, width, sag, shade }) {
  const d = direction.clone().normalize();
  const side = new THREE.Vector3().crossVectors(d, UP);
  if (side.lengthSq() < 0.01) side.set(1, 0, 0);
  side.normalize();
  const other = new THREE.Vector3().crossVectors(side, d);
  const roll = random() * Math.PI * 2;
  const across = side.multiplyScalar(Math.cos(roll)).addScaledVector(other, Math.sin(roll));
  const outward = new THREE.Vector3(p.x, 0, p.z).multiplyScalar(0.3).add(new THREE.Vector3(d.x * 0.5, 0.75, d.z * 0.5));
  const heading = d.clone();
  const centre = p.clone();
  const segments = sag > 0.3 ? 4 : 2;
  const rows = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const row = [0, 1].map((v) => mesh.vertex(centre.clone().addScaledVector(across, width * (0.5 - v)), outward, atlasUv('twig', t, v), shade, 0));
    const last = rows.at(-1);
    if (last) mesh.nearQuad(last[0], last[1], row[0], row[1]);
    rows.push(row);
    if (i > 0 && i % 2 === 0) mesh.distantQuad(rows[i - 2][0], rows[i - 2][1], row[0], row[1]);
    heading.y -= sag * (2 / segments);
    centre.addScaledVector(heading.clone().normalize(), length / segments);
  }
}

function buildBroadleaf(seed, { height, bark, spread, upright, twig, density, sides, crookedness, weep = 0 }) {
  const random = makeRandom(seed);
  const mesh = new PlantMesh();
  const grow = (start, direction, length, radius, depth) => {
    const steps = depth === 0 ? 7 : depth === 1 ? 6 : 4;
    const path = [start.clone()];
    const radii = [radius];
    const headings = [direction.clone()];
    const d = direction.clone();
    for (let i = 1; i <= steps; i++) {
      d.x += random.range(-1, 1) * crookedness;
      d.z += random.range(-1, 1) * crookedness;
      d.y += depth === 0 ? 0.05 : upright * 0.14 - weep * (i / steps) ** 2 * (depth === 1 ? 0.45 : 0.7);
      d.normalize();
      headings.push(d.clone());
      path.push(path[i - 1].clone().addScaledVector(d, length / steps));
      radii.push(Math.max(0.004, radius * (1 - (i / steps) * (depth === 0 ? 0.94 : 0.97))));
    }
    mesh.tube(...(depth === 0 ? rootFlare(path, radii) : [path, radii]), depth === 0 ? sides : depth === 1 ? 4 : 3, depth === 2 ? 'darkBark' : bark, depth === 0 ? 1 : 0.85, height * 0.11, depth > 0);
    if (depth < 2) {
      const count = Math.round((depth === 0 ? 17 : 6) * density);
      for (let i = 0; i < count; i++) {
        const t = depth === 0 ? 0.26 + 0.70 * ((i + random() * 0.6) / count) : 0.25 + 0.75 * ((i + random() * 0.7) / count);
        const f = t * steps;
        const k = Math.min(steps - 1, Math.floor(f));
        const p = path[k].clone().lerp(path[k + 1], f - k);
        const yaw = i * 2.399 + random.range(-0.5, 0.5);
        const outward = new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw));
        const local = path[k + 1].clone().sub(path[k]).normalize();
        const child = local.multiplyScalar(depth === 0 ? upright * 0.9 : 0.9).addScaledVector(outward, spread).normalize();
        const childLength = depth === 0 ? height * 0.36 * (1.08 - t * 0.72) * random.range(0.8, 1.15) : length * random.range(0.38, 0.6);
        grow(p, child, childLength, radii[k] * random.range(0.42, 0.58) * (depth === 0 ? 1 : 0.7), depth + 1);
      }
    }
    const cards = 4;
    for (let i = depth === 0 ? cards - 2 : 0; i < cards; i++) {
      const k = Math.min(steps, Math.round(((i + 1.4) / (cards + 0.4)) * steps));
      const away = headings[k].clone().add(new THREE.Vector3(random.range(-0.75, 0.75), random.range(-0.3, 0.3), random.range(-0.75, 0.75)));
      twigCard(mesh, random, path[k], i === cards - 1 ? headings[k] : away, {
        length: twig.length * random.range(0.75, 1.2),
        width: twig.width * random.range(0.8, 1.15),
        sag: twig.sag * random.range(0.6, 1.3),
        shade: random.range(0.8, 1.1),
      });
    }
  };
  grow(new THREE.Vector3(0, -0.2, 0), new THREE.Vector3(random.range(-0.05, 0.05), 1, random.range(-0.05, 0.05)), height * 0.94, height * 0.0135, 0);
  return mesh.build();
}

function buildPine(seed, height) {
  const random = makeRandom(seed);
  const mesh = new PlantMesh();
  const path = [];
  const radii = [];
  let x = 0;
  let z = 0;
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    x += random.range(-0.09, 0.09);
    z += random.range(-0.09, 0.09);
    path.push(new THREE.Vector3(x, t * height * 0.95 - 0.2, z));
    radii.push(height * 0.0145 * (1 - t * 0.78));
  }
  mesh.tube(...rootFlare(path, radii), 9, 'pineBark', 1, 2.4);
  const tuft = (centre, size) => {
    for (let k = 0; k < 3; k++) {
      const yaw = random() * Math.PI;
      const tilt = k === 0 ? 0 : random.range(-0.5, 0.5);
      const across = new THREE.Vector3(Math.cos(yaw), tilt * 0.4, Math.sin(yaw)).normalize();
      const rise = k === 0 ? new THREE.Vector3(-Math.sin(yaw), 0.35, Math.cos(yaw)).normalize() : new THREE.Vector3(0, 1, 0);
      const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => {
        const p = centre.clone().addScaledVector(across, a * size).addScaledVector(rise, b * size * 0.72);
        const n = p.clone().sub(centre).multiplyScalar(0.9 / size).add(new THREE.Vector3(centre.x * 0.2, 0.9, centre.z * 0.2));
        return mesh.vertex(p, n, atlasUv('pine', a * 0.5 + 0.5, 0.5 - b * 0.5), 0.72 + b * 0.28, 0.55 + b * 0.45);
      });
      mesh.quad(corners[0], corners[1], corners[2], corners[3]);
    }
  };
  for (let b = 0; b < 21; b++) {
    const t = 0.52 + 0.46 * (b / 20);
    const k = Math.min(7, Math.floor(t * 8));
    const base = path[k].clone().lerp(path[k + 1], t * 8 - k);
    const yaw = b * 2.399 + random.range(-0.4, 0.4);
    const length = height * 0.17 * (1.12 - (t - 0.5) * 1.35) * random.range(0.6, 1.15);
    const end = base.clone().add(new THREE.Vector3(Math.cos(yaw) * length, length * random.range(0.05, 0.42), Math.sin(yaw) * length));
    const mid = base.clone().lerp(end, 0.55).add(new THREE.Vector3(0, -length * 0.08, 0));
    mesh.tube([base, mid, end], [0.055, 0.035, 0.015], 4, 'pineBark', 0.8);
    const clumps = 3 + Math.floor(length * 1.1);
    for (let c = 0; c < clumps; c++) {
      const p = mid.clone().lerp(end, c / (clumps - 1)).add(new THREE.Vector3(random.range(-0.5, 0.5), random.range(0, 0.3), random.range(-0.5, 0.5)));
      tuft(p, random.range(0.5, 0.82));
    }
  }
  tuft(path[8].clone(), 0.8);
  return mesh.build();
}

// Two hundred years old and no taller than a car: a bog gives a pine nothing but rain. needles: the share of its boughs that still have any.
export function buildBogPine(seed, { height, leans, needles = 1 }) {
  const random = makeRandom(seed);
  const mesh = new PlantMesh();
  const [bark, girth] = needles ? ['pineBark', 0.021] : ['darkBark', 0.017];
  const steps = 7;
  const turn = random() * Math.PI * 2;
  const path = [];
  const radii = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const bow = leans * height * Math.sin(t * 2.4) + height * 0.05 * Math.sin(t * 7 + seed);
    path.push(new THREE.Vector3(Math.cos(turn) * bow, t * height - 0.15, Math.sin(turn) * bow));
    radii.push(height * girth * (1 - t * 0.72));
  }
  mesh.tube(path, radii, 7, bark, 1, 0.7);
  const tuft = (centre, size) => {
    const facing = random() * Math.PI;
    for (let k = 0; k < 3; k++) {
      const yaw = facing + (k * Math.PI) / 3;
      const across = new THREE.Vector3(Math.cos(yaw), random.range(-0.25, 0.25), Math.sin(yaw)).normalize();
      const rise = k ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(-Math.sin(yaw), 0.4, Math.cos(yaw)).normalize();
      const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => {
        const p = centre.clone().addScaledVector(across, a * size).addScaledVector(rise, b * size * 0.62);
        const n = p.clone().sub(centre).multiplyScalar(0.9 / size).add(new THREE.Vector3(0, 0.9, 0));
        return mesh.vertex(p, n, atlasUv('pine', a * 0.5 + 0.5, 0.5 - b * 0.5), 0.74 + b * 0.24, 0.82 + b * 0.60);
      });
      mesh.quad(...corners);
    }
  };
  const boughs = 13;
  for (let b = 0; b < boughs; b++) {
    const t = 0.26 + 0.70 * (b / (boughs - 1));
    const k = Math.min(steps - 1, Math.floor(t * steps));
    const base = path[k].clone().lerp(path[k + 1], t * steps - k);
    const yaw = b * 2.399 + random.range(-0.5, 0.5);
    const length = height * (0.25 - 0.09 * t) * random.range(0.6, 1.2);
    const end = base.clone().add(new THREE.Vector3(Math.cos(yaw) * length, length * random.range(0.05, 0.5), Math.sin(yaw) * length));
    const mid = base.clone().lerp(end, 0.5).add(new THREE.Vector3(0, -length * 0.14, 0));
    mesh.tube([base, mid, end], [0.0085, 0.006, 0.003].map((r) => r * height), 4, bark, 0.85);
    if (random() > needles) continue;
    const size = height * random.range(0.10, 0.145);
    tuft(end, size);
    if (random() < 0.75) tuft(mid.clone().lerp(end, 0.35).add(new THREE.Vector3(0, size * 0.4, 0)), size * 0.85);
  }
  if (needles) for (const [across, along] of [[0, 0], [0.09, 0.05], [-0.08, 0.06]]) tuft(path[steps].clone().add(new THREE.Vector3(across * height, -0.02 * height, along * height)), height * 0.12);
  return mesh.build();
}

function buildCards(cell, count, size, seed, squash = 1) {
  const random = makeRandom(seed);
  const mesh = new PlantMesh();
  for (let i = 0; i < count; i++) {
    const yaw = (i / count) * Math.PI + random.range(-0.2, 0.2);
    const across = new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw)).multiplyScalar(size * 0.5 * squash);
    const corner = (a, b) => mesh.vertex(across.clone().multiplyScalar(a).add(new THREE.Vector3(0, b * size - 0.04, 0)), new THREE.Vector3(across.x * a, 0.8, across.z * a), atlasUv(cell, a * 0.5 + 0.5, 1 - b), 0.75 + b * 0.3, 0.2 + b * 0.4);
    mesh.quad(corner(-1, 0), corner(1, 0), corner(-1, 1), corner(1, 1));
  }
  return mesh.build();
}

const foliageVertexPars = 'attribute vec2 tint; attribute float presence; varying vec2 vTint; varying float vPresence;';
const foliagePars = grainPars + 'varying vec2 vTint; varying float vPresence;';
const crossFade = /* glsl */ `
if (vPresence > 0.0 ? screenGrain() >= vPresence : screenGrain() < -vPresence) discard;
`;
// Branches melt away in front of the lens and between it and the car.
const foliageFinish = /* glsl */ `
if (uCapture < 0.5) {
  float near = distance(vWorldPoint, cameraPosition);
  float clear = uSightline.w > 0.5 ? smoothstep(0.9, 3.2, near) : smoothstep(0.3, 0.8, near);
  if (uSightline.w > 0.5) {
    vec3 sight = uSightline.xyz - cameraPosition;
    float along = clamp(dot(vWorldPoint - cameraPosition, sight) / dot(sight, sight), 0.0, 0.72);
    clear *= smoothstep(0.7, 1.7, distance(vWorldPoint, cameraPosition + sight * along));
  }
  if (clear < 1.0) diffuseColor.a = floor(diffuseColor.a * clear * uCoverageSamples + screenGrain()) / uCoverageSamples;
  if (diffuseColor.a < 0.02) discard;
}
`;
const foliageColor = /* glsl */ `
${crossFade}
{
  float dust = texture2D(uNoise, vWorldPoint.xz * 1.3 + vWorldPoint.y * 0.7).g;
  float distant = smoothstep(0.012, 0.07, length(fwidth(vWorldPoint)));
  float top = mix(gl_FrontFacing ? 1.0 : 0.22, 0.62, distant * 0.8);
  float soft = 0.10 + 0.16 * distant;
  float settled = vTint.y > 1.5 ? 1.0 : smoothstep(1.12 - soft - vTint.y * 0.62, 1.12 + soft - vTint.y * 0.62, dust * 1.15 + 0.08) * top;
  vec3 leaf = diffuseColor.rgb * vTint.x;
  if (vTint.y < 0.0) {
    settled = 0.0;
    leaf = mix(leaf, diffuseColor.rgb * (0.85 + 0.35 * vTint.x), smoothstep(0.18, 0.45, diffuseColor.b));
    if (!gl_FrontFacing) leaf = min(leaf, vec3(0.030, 0.045, 0.026) * vTint.x);
  }
  float crevice = vTint.y > 1.5 ? 0.90 + 0.16 * dust : 1.0;
  diffuseColor.rgb = mix(leaf, vec3(0.80, 0.84, 0.90) * crevice * (0.55 + 0.45 * min(vTint.x, 1.0)), settled);
}
`;
const foliageSurface = /* glsl */ `
normal = normalize(vNormal);
ambientVisibility *= clamp(vTint.x, 0.25, 1.0);
`;

const twigCoverage = /* glsl */ `
float ditheredCoverage = floor(min(diffuseColor.a * 1.02, 1.0) * uCoverageSamples + screenGrain()) / uCoverageSamples;
float twigAlpha = uCapture > 0.5 ? diffuseColor.a : ditheredCoverage;
`;
const bareColor = /* glsl */ `
${foliageColor}
${twigCoverage}
diffuseColor.a = twigAlpha;
if (diffuseColor.a < 0.02) discard;
`;

const billboardVertexPars = 'attribute vec2 tile; attribute float presence; varying float vPresence; varying vec2 vTileUv; varying vec3 vSide; varying vec3 vToward;';
const billboardPosition = /* glsl */ `
vec3 stand = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz;
vec3 toward = uBillboardDirection.w > 0.5 ? uBillboardDirection.xyz : cameraPosition - stand;
toward.y = 0.0;
toward = normalize(toward + vec3(1e-4, 0.0, 0.0));
vec3 sideways = normalize(cross(vec3(0.0, 1.0, 0.0), toward));
transformed = sideways * position.x + vec3(0.0, position.y, 0.0);
vSide = sideways;
vToward = toward;
vPresence = presence;
vTileUv = (tile + vec2(uv.x, uv.y)) * vec2(1.0 / 8.0, 1.0 / 2.0);
`;

const KEEPS_DOOR_CLEAR = 1.9;
const BARE_KINDS = new Set(['birch', 'linden', 'apple', 'shrub']);
const BARE_TILE = 5;
const TRUNK_KINDS = new Set(['spruce', 'birch', 'linden', 'apple', 'pine']);

export class Vegetation {
  constructor() {
    const atlas = makeVegetationAtlas();
    this.atlas = atlas.texture;
    this.material = this.needlesThat({});
    this.bareMaterial = villageMaterial({ map: atlas.texture, side: THREE.DoubleSide, roughness: 0.92 }, {
      wrap: 0.42, headWrap: 0.35, vertexPars: foliageVertexPars, vertexPosition: 'vTint = tint; vPresence = presence;', fragmentPars: foliagePars, fragmentColor: bareColor, fragmentSurface: foliageSurface, fragmentFinish: foliageFinish, captureAlpha: 'diffuseColor.a', silhouette: { alphaTest: 0.3 },
    });
    this.bareMaterial.alphaToCoverage = true;
    this.blendedTwigs = this.bareMaterial.clone();
    this.blendedTwigs.onBeforeCompile = this.bareMaterial.onBeforeCompile;
    this.blendedTwigs.customProgramCacheKey = this.bareMaterial.customProgramCacheKey;
    Object.assign(this.blendedTwigs, { alphaToCoverage: false, transparent: true, depthWrite: false });
    this.models = {
      spruce: [
        buildSpruce(1, { height: 14, whorls: 38, perWhorl: 6.5, withSprays: true }),
        buildSpruce(2, { height: 11, whorls: 32, perWhorl: 6.5, slender: 1.12, withSprays: true }),
        buildSpruce(3, { height: 16.5, whorls: 42, perWhorl: 6.5, slender: 0.86, withSprays: true }),
        buildSpruce(4, { height: 5, whorls: 23, perWhorl: 7, slender: 1.3, withSprays: true }),
      ],
      // Its lowest branches leave room for a pair of shoes.
      shodSpruce: [buildSpruce(9, { height: 5, whorls: 19, perWhorl: 7, slender: 1.12, withSprays: true, bareUpTo: 0.05 })],
      spruceMid: [
        buildSpruce(1, { height: 14, whorls: 27, perWhorl: 5.4 }),
        buildSpruce(2, { height: 11, whorls: 23, perWhorl: 5.4, slender: 1.12 }),
        buildSpruce(3, { height: 16.5, whorls: 29, perWhorl: 5.4, slender: 0.86 }),
      ],
      birch: [
        buildBroadleaf(21, { height: 13, bark: 'birchBark', spread: 0.72, upright: 0.9, twig: { length: 1.7, width: 1.15, sag: 0.62 }, density: 1, sides: 7, crookedness: 0.10, weep: 1 }),
        buildBroadleaf(22, { height: 15, bark: 'birchBark', spread: 0.62, upright: 1.0, twig: { length: 1.8, width: 1.2, sag: 0.7 }, density: 1, sides: 7, crookedness: 0.12, weep: 1 }),
      ],
      linden: [
        buildBroadleaf(31, { height: 15, bark: 'darkBark', spread: 0.95, upright: 0.7, twig: { length: 1.4, width: 1.3, sag: 0.08 }, density: 1.12, sides: 8, crookedness: 0.16 }),
      ],
      apple: [
        buildBroadleaf(41, { height: 4.6, bark: 'darkBark', spread: 1.3, upright: 0.35, twig: { length: 0.8, width: 0.75, sag: -0.06 }, density: 0.8, sides: 6, crookedness: 0.28 }),
      ],
      pine: [buildPine(51, 16), buildPine(52, 18)],
      shrub: [buildCards('shrub', 4, 1.7, 61, 0.72), buildCards('shrub', 5, 2.3, 62, 0.72)],
      grass: [buildCards('grass', 3, 0.62, 71), buildCards('grass', 3, 0.82, 72)],
    };
    this.random = makeRandom(9001);
    this.batches = new Map();
    this.trunkFeet = [];
    this.far = new Map();
    this.quad = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    this.farMaterial = this.makeFarMaterial();
    this.detail = new TreeDetail(this.farMaterial, this.quad);
  }

  // Needles and bark, for trees that move in a way of their own.
  needlesThat({ uniforms, vertexPars = '', vertexPosition = '', silhouette }) {
    const material = villageMaterial({ map: this.atlas, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.92 }, {
      wrap: 0.42, headWrap: 0.35, uniforms, silhouette, vertexPars: foliageVertexPars + vertexPars, vertexPosition: `vTint = tint; vPresence = presence; ${vertexPosition}`, fragmentPars: foliagePars, fragmentColor: foliageColor, fragmentSurface: foliageSurface, fragmentFinish: foliageFinish,
    });
    material.alphaToCoverage = true;
    return material;
  }

  // Distant trees are pictures of the near ones.
  photographTrees(renderer) {
    const sources = [...this.models.spruce.slice(0, 3), ...this.models.pine, ...this.models.birch, this.models.linden[0]];
    this.impostorTiles = new Map(sources.map((geometry, tile) => [geometry, tile]));
    this.models.spruceMid.forEach((geometry, i) => this.impostorTiles.set(geometry, this.impostorTiles.get(this.models.spruce[i])));
    this.impostorSizes = sources.map((g) => {
      const box = g.boundingBox;
      const half = Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z);
      return { half, height: box.max.y };
    });
    const tileW = 256;
    const tileH = 512;
    const width = tileW * 8;
    const height = tileH * 2;
    const capture = (mode, background) => {
      const target = new THREE.WebGLRenderTarget(width, height, { samples: 4 });
      renderer.setClearColor(background, 0);
      renderer.setRenderTarget(target);
      renderer.clear();
      shared.uCapture.value = mode;
      sources.forEach((geometry, i) => {
        const { half, height: tall } = this.impostorSizes[i];
        for (let view = 0; view < 2; view++) {
          const mesh = new THREE.InstancedMesh(geometry, i < BARE_TILE ? this.material : this.blendedTwigs, 1);
          mesh.setMatrixAt(0, new THREE.Matrix4().makeRotationY(view * 1.9));
          const scene = new THREE.Scene().add(mesh);
          const camera = new THREE.OrthographicCamera(-half, half, tall, 0, 0.1, 100);
          camera.position.set(0, 0, 50);
          target.viewport.set(i * tileW, view * tileH, tileW, tileH);
          target.scissor.set(i * tileW, view * tileH, tileW, tileH);
          target.scissorTest = true;
          renderer.setRenderTarget(target);
          renderer.render(scene, camera);
        }
      });
      shared.uCapture.value = 0;
      const pixels = new Uint8Array(width * height * 4);
      renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
      renderer.setRenderTarget(null);
      target.dispose();
      return pixels;
    };
    const color = capture(1, 0x000000);
    const normals = capture(2, 0x000000);
    const bareRects = [[BARE_TILE / 8, 0, 1 - BARE_TILE / 8, 1]];
    const isBareTexel = (i) => (i >> 2) % width >= BARE_TILE * tileW;
    for (let i = 0; i < color.length; i += 4) {
      const a = color[i + 3] / 255;
      if (a === 0) continue;
      for (let c = 0; c < 3; c++) {
        if (isBareTexel(i)) color[i + c] = clamp(color[i + c] / a, 0, 255);
        normals[i + c] = a < 1 ? clamp(normals[i + c] / a, 0, 255) : normals[i + c];
      }
    }
    const canvasFrom = (pixels) => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(pixels.buffer), width, height), 0, 0);
      return canvas;
    };
    this.photographs.uImpostor.value = cutoutTexture(canvasFrom(color), 0.4, false, bareRects);
    this.photographs.uImpostorNormal.value = cutoutTexture(canvasFrom(normals), 0.4, false, bareRects);
  }

  makeFarMaterial() {
    this.photographs = { uImpostor: { value: null }, uImpostorNormal: { value: null } };
    const material = villageMaterial({ roughness: 0.95, side: THREE.DoubleSide }, {
      wrap: 0.45, headWrap: 0.4,
      uniforms: this.photographs,
      silhouette: {
        vertexPars: `uniform vec4 uBillboardDirection; ${billboardVertexPars}`, vertexPosition: billboardPosition,
        fragmentPars: 'uniform sampler2D uImpostor; varying vec2 vTileUv;',
        fragmentColor: `if (texture2D(uImpostor, vTileUv).a < (vTileUv.x * 8.0 > ${BARE_TILE.toFixed(1)} ? 0.3 : 0.4)) discard;`,
      },
      vertexPars: billboardVertexPars, vertexPosition: billboardPosition,
      fragmentPars: grainPars + 'varying float vPresence; uniform sampler2D uImpostor, uImpostorNormal; varying vec2 vTileUv; varying vec3 vSide; varying vec3 vToward;',
      fragmentColor: `
        ${crossFade}
        vec4 impostor = texture2D(uImpostor, vTileUv);
        diffuseColor = vec4(impostor.rgb * impostor.rgb, impostor.a);
        ${twigCoverage}
        float needleAlpha = smoothstep(0.4, 0.4 + fwidth(impostor.a), impostor.a);
        diffuseColor.a = vTileUv.x * 8.0 > ${BARE_TILE.toFixed(1)} ? twigAlpha : needleAlpha;
        if (diffuseColor.a < 0.02) discard;`,
      fragmentSurface: `
        vec3 stored = texture2D(uImpostorNormal, vTileUv).rgb * 2.0 - 1.0;
        vec3 farN = normalize(vSide * stored.x + vec3(0.0, 1.0, 0.0) * stored.y + vToward * stored.z);
        normal = normalize((viewMatrix * vec4(farN, 0.0)).xyz);
        ambientVisibility *= 0.8;`,
    });
    material.alphaToCoverage = true;
    return material;
  }

  place(kind, variant, x, z, scale, options = {}) {
    const chunk = `${Math.floor(x / 54)}:${Math.floor(z / 54)}`;
    const y = (options.y ?? groundHeight(x, z)) - 0.06;
    if (kind === 'far') {
      const list = this.far.get(chunk) ?? [];
      list.push({ x, y, z, scale, tile: variant, view: this.random() < 0.5 ? 0 : 1 });
      this.far.set(chunk, list);
      return null;
    }
    if (TRUNK_KINDS.has(kind) && scale > 0.5) this.trunkFeet.push({ x, y: y + 0.06, z, radius: (kind === 'apple' ? 0.45 : 0.85) * Math.min(scale, 1.1) });
    const geometry = this.models[kind][variant];
    const material = BARE_KINDS.has(kind) ? this.bareMaterial : this.material;
    const stretch = options.stretch ?? 1;
    const matrix = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(options.tilt ?? 0, options.yaw ?? this.random() * 6.283, 0)), new THREE.Vector3(scale, scale * stretch, scale));
    if (TRUNK_KINDS.has(kind) || kind === 'spruceMid') {
      return this.detail.add(geometry, material, matrix, this.impostorFor(geometry, x, y, z, scale, stretch));
    }
    const key = `${kind}/${variant}/${chunk}`;
    const batch = this.batches.get(key) ?? { geometry, material, matrices: [] };
    batch.matrices.push(matrix);
    this.batches.set(key, batch);
    return null;
  }

  // One of each kind of plant, for the shaders to be tried on.
  samples() {
    const { spruce, birch } = this.models;
    return [[spruce[0], this.material], [birch[0], this.bareMaterial], [birch[0], this.blendedTwigs], [this.detail.impostorSample(), this.farMaterial]].map(([geometry, material]) => new THREE.InstancedMesh(geometry, material, 1));
  }

  impostorFor(geometry, x, y, z, scale, stretch) {
    const tile = this.impostorTiles.get(geometry);
    return tile === undefined ? null : { tile, view: Math.floor(Math.abs(x + z)) % 2, matrix: this.impostorMatrix(tile, x, y, z, scale, stretch) };
  }

  impostorMatrix(tile, x, y, z, scale, stretch = 1) {
    const { half, height } = this.impostorSizes[tile];
    return new THREE.Matrix4().makeScale(half * 2 * scale, height * scale * stretch, half * 2 * scale).setPosition(x, y, z);
  }

  finish(scene) {
    const group = new THREE.Group();
    for (const [key, { geometry, material, matrices }] of this.batches) {
      const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
      matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.computeBoundingSphere();
      mesh.name = `plants ${key}`;
      group.add(mesh);
    }
    this.detail.build(group);
    for (const [chunk, items] of this.far) {
      const geometry = this.quad.clone();
      geometry.setAttribute('tile', new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap((i) => [i.tile, i.view])), 2));
      const mesh = new THREE.InstancedMesh(geometry, this.farMaterial, items.length);
      items.forEach(({ tile, x, y, z, scale }, i) => mesh.setMatrixAt(i, this.impostorMatrix(tile, x, y, z, scale)));
      mesh.computeBoundingSphere();
      mesh.name = `far trees ${chunk}`;
      group.add(mesh);
    }
    scene.add(group);
    return group;
  }
}

const CROWN_WHEN_LYING = 0.42;
const strengthOf = { spruce: strengthOfSpruce, apple: strengthOfAppleTree };

// One that gives way to a car.
export function growSmallTree(vegetation, { species, variant = 0, x, z, scale, stretch = 1, radius, solidKind = 'tree', kind, house, strength = strengthOf[species](scale) }) {
  const tree = vegetation.place(species, variant, x, z, scale, { stretch });
  const { min, max } = vegetation.models[species][variant].boundingBox;
  const solid = { x, z, r: radius, kind: solidKind };
  obstacles.push(solid);
  addBreakable({ kind, house, strength, solids: [solid], body: new TopplingTree(tree, { height: max.y * scale * stretch, crown: max.x * scale * CROWN_WHEN_LYING, buried: -min.y * scale * stretch }) });
}

export function plantVegetation(vegetation) {
  const random = makeRandom(5150);
  const farTile = { spruce: [0, 1, 2], pine: [3, 4], birch: [5, 6], linden: [7] };

  const fences = [...obstacles.filter((o) => o.kind === 'fence'), ...clearings];
  const plant = (species, x, z, scale, distance) => {
    if (distance < 13) {
      const variants = vegetation.models[species].length;
      const variant = species === 'spruce' && random() < 0.16 ? 3 : Math.floor(random() * Math.min(variants, 3));
      const stretch = random.range(0.92, 1.1);
      const clearance = species === 'spruce' ? 2.0 : 0.9;
      if (isKeptClear(x, z) || fences.some((o) => distanceToObstacle(o, x, z) < clearance)) return;
      if (variant === 3) {
        growSmallTree(vegetation, { species, variant, x, z, scale, stretch, radius: 0.35, kind: 'youngSpruce' });
        return;
      }
      vegetation.place(species, variant, x, z, scale, { stretch });
      obstacles.push({ x, z, r: 0.24 * scale, kind: 'tree' });
      return;
    }
    const isNear = distance < 30;
    const kind = !isNear ? 'far' : species === 'spruce' ? 'spruceMid' : species;
    const variant = isNear ? Math.floor(random() * vegetation.models[kind].length) : random.pick(farTile[species]);
    const [size, stretch] = isNear ? [scale, random.range(0.92, 1.1)] : [scale * random.range(0.9, 1.15), 1];
    if (isKeptClear(x, z)) return;
    obstacles.push({ x, z, r: 0.24 * scale, kind: 'tree' });
    vegetation.place(kind, variant, x, z, size, { stretch });
  };

  const plantShrub = (variant, x, z, scale) => {
    vegetation.place('shrub', variant, x, z, scale);
    obstacles.push({ x, z, r: 0.55 * scale, kind: 'brush' });
  };

  // The forest drew its lots before anybody knew of the grove or the bog, so every other tree stands where it always has.
  const edgeOfOldRoads = (x, z) => {
    if (!isInGrove(x, z) && !isByBog(x, z)) return roadEdge(x, z);
    const { distance, road } = nearestRoad(x, z);
    return distance - road.halfWidth;
  };
  const spacing = 4.1;
  const reach = WORLD_HALF + 70;
  for (let gz = -reach; gz < reach; gz += spacing) {
    for (let gx = -reach; gx < reach; gx += spacing) {
      const x = gx + random.range(0.1, 0.9) * spacing;
      const z = gz + random.range(0.1, 0.9) * spacing;
      const roll = random();
      const density = forestDensity(x, z);
      if (density < 0.05) continue;
      const inWorld = Math.abs(x) < WORLD_HALF - 2 && Math.abs(z) < WORLD_HALF - 2;
      const edge = inWorld ? edgeOfOldRoads(x, z) : 15;
      const clearance = 2.7 + 1.7 * valueNoise(x / 9, z / 9);
      if (edge < clearance || (inWorld && lakeDistance(x, z) < 4)) continue;
      if (!isClearOfHouses(x, z, 6.5)) continue;
      const road = nearestRoad(x, z);
      const distance = road.distance - road.road.halfWidth;
      const keep = density * (distance < 13 ? 0.86 : distance < 30 ? 0.62 : distance < 90 ? 0.60 : 0.34);
      if (roll > keep) continue;
      const patch = valueNoise(x / 34 + 9, z / 34);
      const pick = random();
      const species = patch > 0.42 && pick < 0.72 ? 'pine' : pick < (distance < 8 ? 0.60 : 0.76) ? 'spruce' : 'birch';
      const edgeYoung = smoothstep(9, 2.5, distance);
      const scale = random.range(0.78, 1.18) * (1 - edgeYoung * random() * 0.35);
      plant(species, x, z, scale, distance);
    }
  }

  const placeTuft = (variant, x, z, scale) => {
    const patch = valueNoise(x / 11 + 40, z / 11);
    if (patch < 0 || saunaPathDistance(x, z) <= 1 || (isByBog(x, z) && roadEdge(x, z) < 1)) return;
    vegetation.place('grass', variant, x, z, scale * (0.55 + 0.7 * patch), { tilt: 0.25 * valueNoise(x * 3, z * 3) });
  };

  for (let i = 0; i < 2600; i++) {
    const x = random.range(-225, 240);
    const z = random.range(-215, 235);
    const edge = edgeOfOldRoads(x, z);
    if (edge < 1.5 || edge > 9 || lakeDistance(x, z) < 1 || !isClearOfHouses(x, z, 1.2)) continue;
    if (random() < 0.80) placeTuft(random() < 0.5 ? 0 : 1, x, z, random.range(0.6, 1.15));
    else if (edge > 3 && forestDensity(x, z) > 0.2 && !isKeptClear(x, z)) plantShrub(random() < 0.5 ? 0 : 1, x, z, random.range(0.6, 1.1));
  }
  for (let i = 0; i < 210; i++) {
    const angle = random() * Math.PI * 2;
    const x = 120 + Math.cos(angle) * random.range(50, 66);
    const z = 44 + Math.sin(angle) * random.range(38, 54);
    const shore = lakeDistance(x, z);
    if (shore < -1.5 || shore > 4 || roadEdge(x, z) < 1.5) continue;
    placeTuft(1, x, z, random.range(1.2, 2.2));
  }

  const grove = [
    ['linden', -30, -146], ['linden', -18, -138], ['linden', 14, -170], ['linden', -34, -164], ['linden', 4, -186], ['linden', -24, -182],
    ['birch', -10, 72], ['birch', -46, 58], ['birch', -58, 112], ['birch', 16, 112], ['birch', 14, 98], ['birch', -58, 50], ['birch', 20, -20], ['birch', 24, -26],
    ['birch', -58, -40], ['birch', -60, -52], ['birch', 22, -62], ['birch', -94, 90], ['birch', -96, 34], ['birch', -92, -6], ['birch', -112, -14], ['birch', -168, 6], ['birch', -146, -66], ['birch', -104, -104],
    ['birch', 74, 184], ['birch', 78, 178], ['birch', 122, 190], ['birch', 58, 20], ['birch', 62, 4], ['birch', 194, 72], ['birch', 192, 34], ['birch', 60, 62], ['birch', 66, 72], ['birch', 86, 98], ['birch', 148, 100],
    ['spruce', -54, 146], ['spruce', 14, 134], ['spruce', -56, 26], ['spruce', 14, 64], ['spruce', -54, -76], ['spruce', 18, -96], ['spruce', -96, 72], ['spruce', -122, 2], ['spruce', -180, -30], ['spruce', -138, -108], ['spruce', 34, 2], ['spruce', 114, 182], ['spruce', -20, -36], ['spruce', -60, 6],
  ];
  for (const [species, x, z] of grove) {
    if (roadEdge(x, z) < 2.2 || !isClearOfHouses(x, z, 2)) continue;
    const variant = species === 'spruce' ? Math.floor(random() * 3) : Math.floor(random() * vegetation.models[species].length);
    vegetation.place(species, variant, x, z, random.range(0.8, 1.05));
    obstacles.push({ x, z, r: 0.35, kind: 'tree' });
  }

  for (const house of houses) {
    if (['shop', 'flats', 'church', 'sauna', 'pub'].includes(house.type)) continue;
    const count = house.type === 'barn' ? 0 : 3 + Math.floor(random() * 3);
    for (let i = 0; i < count; i++) {
      const along = random.range(-0.9, 0.9) * house.length;
      const back = -random.range(house.depth / 2 + 3.5, house.depth / 2 + 12);
      const x = house.x + house.right.x * along + house.front.x * back;
      const z = house.z + house.right.z * along + house.front.z * back;
      if (roadEdge(x, z) < 2 || !isClearOfHouses(x, z, 2)) continue;
      growSmallTree(vegetation, { species: 'apple', x, z, scale: random.range(0.75, 1.1), radius: 0.2, kind: 'appleTree', house });
    }
    for (let i = 0; i < 4; i++) {
      const along = random.range(-0.5, 0.5) * house.length;
      const front = house.depth / 2 + random.range(0.7, 1.3);
      const x = house.x + house.right.x * along + house.front.x * front;
      const z = house.z + house.right.z * along + house.front.z * front;
      if (roadEdge(x, z) < 1 || Math.abs(along - house.entrance.across) < KEEPS_DOOR_CLEAR) continue;
      plantShrub(i % 2, x, z, random.range(0.5, 0.8));
    }
  }
}

const BOG_FOREST = { spacing: 3.7, reach: { west: 72, east: 104, north: 86, south: 76 }, thickensOver: 30, dwarfed: 0.34 };

// Pines that get smaller and thinner the nearer they stand to the bog, and the forest along the way there.
export function plantBogForest(vegetation) {
  const random = makeRandom(1718);
  const { spacing, reach, thickensOver, dwarfed } = BOG_FOREST;
  for (let gz = BOG.z - reach.north; gz < BOG.z + reach.south; gz += spacing) {
    for (let gx = BOG.x - reach.west; gx < BOG.x + reach.east; gx += spacing) {
      const x = gx + random.range(0.05, 0.95) * spacing;
      const z = gz + random.range(0.05, 0.95) * spacing;
      const [roll, pick, size, stretch] = [random(), random(), random.range(0.8, 1.15), random.range(0.92, 1.1)];
      const beyond = bogDistance(x, z);
      if (beyond < 3 || !isByBog(x, z) || forestDensity(x, z) < 0.05) continue;
      if (roadEdge(x, z) < 1.9 + 0.8 * valueNoise(x / 9, z / 9) || !isClearOfHouses(x, z, 6.5)) continue;
      const grown = smoothstep(2, thickensOver, beyond);
      if (roll > lerp(0.42, 0.74, grown)) continue;
      const species = pick < lerp(0.80, 0.42, grown) ? 'pine' : pick < lerp(0.93, 0.62, grown) ? 'birch' : 'spruce';
      const variant = Math.floor(random() * Math.min(vegetation.models[species].length, 3));
      const scale = size * lerp(species === 'pine' ? dwarfed : dwarfed * 0.8, 1, grown);
      vegetation.place(species, variant, x, z, scale, { stretch: stretch * lerp(0.85, 1, grown) });
      obstacles.push({ x, z, r: 0.24 * scale, kind: 'tree' });
    }
  }
}
