import * as THREE from 'three';
import { signTexture } from './houseParts.js';
import { solidBox, solidPost } from './colliders.js';
import { furMaterials, growCoat } from './fur.js';
import { Kit, makeSignMaterial } from './kit.js';
import { DEN, groundHeight } from './layout.js';
import { villageMaterial } from './lighting.js';
import { Figure, blend, ellipsoid, mix3, step01, taperedCapsule, v3 } from './sculpt.js';
import { soon } from './tailor.js';
import { lerp as mix, makeRandom, valueNoise } from './util.js';

const HIDDEN_BY_FOREST_BEYOND = 150;
const SNOW = [0.72, 0.74, 0.78];
const FROST = [0.60, 0.66, 0.74];
const EARTH = [0.088, 0.060, 0.041];
const ROOT = [0.170, 0.118, 0.080];
const BARK = [0.085, 0.058, 0.042];
const FUR = [0.110, 0.066, 0.037];
const FUR_TIP = [0.205, 0.130, 0.074];
const SNOUT = [0.215, 0.150, 0.098];
const SKIN = [0.020, 0.016, 0.015];
const PAD = [0.052, 0.038, 0.034];
const CLAW = [0.34, 0.29, 0.22];

// The way in, from the warm end to the snow outside.
const HOLE = { from: v3(-0.12, 0.30, 0.15), to: v3(-0.34, 0.44, 1.75), radius: 0.31 };
export const DOOR = v3(-0.30, 0.42, 1.36);
const SHOULDER = v3(-0.20, 0.46, 0.80);
const BOARD = { x: 0.66, z: 1.62, turn: -0.12 };

const grain = (x, y) => 0.5 + 0.5 * valueNoise(x + 60, y + 60);

const heavePars = 'uniform vec4 uHeave;';
const heaves = /* glsl */ `
{
  float near = exp(-dot(position.xz - uHeave.xy, position.xz - uHeave.xy) * 3.2);
  transformed += vec3(0.0, 1.0, 0.12) * near * uHeave.z;
}
`;

const groundAt = (x, z) => groundHeight(DEN.x + x * Math.cos(DEN.yaw) + z * Math.sin(DEN.yaw), DEN.z - x * Math.sin(DEN.yaw) + z * Math.cos(DEN.yaw)) - groundHeight(DEN.x, DEN.z);

// Heaps of snow blown together: where each lies, how wide, how deep and how high it is.
const HEAPS = [[0.05, -0.10, 2.05, 1.95, 0.92], [-1.10, 0.0, 1.70, 1.60, 0.30], [1.20, -0.1, 2.10, 1.90, 0.32], [0.1, 0.0, 3.1, 2.7, 0.14]];
const UNDER_THE_SNOW = 0.02;
const THINS_OUT_BELOW = 0.22;

function snowAt(x, z) {
  const depth = HEAPS.reduce((sum, [cx, cz, wide, deep, high]) => {
    const out = Math.min(1, Math.hypot((x - cx) / wide, (z - cz) / deep));
    return sum + high * (1 - out * out * (3 - 2 * out)) ** 0.9;
  }, 0);
  const uneven = 0.07 * valueNoise(x * 1.4 + 20, z * 1.4 + 20) + 0.018 * valueNoise(x * 4.5 + 20, z * 4.5 + 20);
  return groundAt(x, z) - UNDER_THE_SNOW + depth + uneven * Math.min(1, depth * 2.5);
}

const HOLE_ALONG = HOLE.to.clone().sub(HOLE.from).normalize();
const HOLE_GOES_IN = 0.95;

// How far a point is from the middle of the way in, in shares of its width.
function besideHole(point) {
  const along = point.clone().sub(HOLE.from).dot(HOLE_ALONG);
  return point.distanceTo(HOLE.from.clone().addScaledVector(HOLE_ALONG, along)) / HOLE.radius;
}

// Snow blown up against the roots, running out into the snow all round, with a hole in it that somebody's breath keeps open.
function drift() {
  const [rings, spokes] = [120, 128];
  const door = HOLE.from.clone();
  while (door.y < snowAt(door.x, door.z)) door.addScaledVector(HOLE_ALONG, 0.01);
  const positions = [];
  const index = [];
  for (let ring = 0; ring <= rings; ring++) {
    const share = ring / rings;
    const out = share < 0.5 ? share * 1.1 : 0.55 + ((share - 0.5) * 2) ** 1.7 * 3.6;
    for (let spoke = 0; spoke <= spokes; spoke++) {
      const turn = (spoke / spokes) * Math.PI * 2;
      const [x, z] = [door.x + Math.cos(turn) * out, door.z + Math.sin(turn) * out];
      const point = v3(x, snowAt(x, z), z);
      const beside = besideHole(point) + 0.05 * Math.sin(turn * 2 + 0.7) + 0.03 * Math.sin(turn * 5 + 2);
      const crust = 0.035 * step01(1.55, 1.05, beside) * step01(0.85, 1.05, beside) * grain(x * 14, z * 14);
      point.y += crust;
      point.addScaledVector(HOLE_ALONG, -HOLE_GOES_IN * step01(1.06, 0.80, beside));
      positions.push(point.x, point.y, point.z);
      if (ring === rings || spoke === spokes) continue;
      const at = ring * (spokes + 1) + spoke;
      index.push(at, at + 1, at + spokes + 1, at + 1, at + spokes + 2, at + spokes + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return new Figure().add(geometry, (p) => {
    const surface = snowAt(p.x, p.z);
    const beside = besideHole(p);
    const inside = step01(0.10, 0.40, surface - p.y) * step01(1.2, 0.9, beside);
    const rime = step01(1.7, 1.0, beside) * grain(p.x * 34, p.y * 34 + p.z * 22);
    return mix3(mix3(SNOW, FROST, rime), EARTH, inside);
  });
}

// Where the heap runs out the snow of the forest shows through, so that nobody sees where one begins.
function thinOut(mesh) {
  const { position, color } = mesh.geometry.attributes;
  const withAlpha = new Float32Array(position.count * 4);
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const isWayIn = snowAt(x, z) - y > 0.04;
    const over = isWayIn ? THINS_OUT_BELOW : snowAt(x, z) - groundAt(x, z);
    withAlpha.set([color.getX(i), color.getY(i), color.getZ(i), step01(-0.01, THINS_OUT_BELOW, over)], i * 4);
  }
  mesh.geometry.setAttribute('color', new THREE.Float32BufferAttribute(withAlpha, 4));
  mesh.renderOrder = -1;
  return mesh;
}

// Thick where it leaves the plate, thin where it tore.
function rootOf(curve, thick, thin) {
  const rings = 22;
  const sides = 8;
  const tube = new THREE.TubeGeometry(curve, rings, thick, sides);
  const { position } = tube.attributes;
  const point = v3();
  for (let ring = 0; ring <= rings; ring++) {
    const middle = curve.getPointAt(ring / rings);
    const share = (thin + (thick - thin) * (1 - ring / rings) ** 1.4) / thick;
    for (let k = ring * (sides + 1); k < (ring + 1) * (sides + 1); k++) {
      point.fromBufferAttribute(position, k).sub(middle).multiplyScalar(share * (0.85 + 0.3 * grain(k * 0.7, ring))).add(middle);
      position.setXYZ(k, point.x, point.y, point.z);
    }
  }
  return tube;
}

// The plate of roots and earth that stood up when the tree lay down.
function roots() {
  const random = makeRandom(404);
  const figure = new Figure();
  const bark = (p) => ROOT.map((c) => c * (0.55 + 0.9 * grain(p.x * 11, p.y * 11 + p.z * 5)));
  const plate = blend(0.25, ellipsoid(0.05, 1.05, -1.05, 1.20, 1.30, 0.28), ellipsoid(-0.65, 0.95, -1.08, 0.75, 0.95, 0.24), ellipsoid(0.75, 1.25, -1.10, 0.70, 0.80, 0.22));
  const clods = (p) => 0.26 * grain(p.x * 2.3, p.y * 2.3) + 0.10 * grain(p.x * 6, p.y * 6 + p.z * 5) + 0.035 * grain(p.x * 17, p.y * 17);
  figure.sculpt(v3(0, 1.05, -1.05), (p) => plate(p) - clods(p) + 0.16, (p) => EARTH.map((c) => c * (0.5 + 1.1 * grain(p.x * 7, p.y * 7))), { across: 120, down: 96, reach: 2.4 });
  const grow = (from, out, length, thick, sag) => {
    const drift = v3(random.range(-0.5, 0.5), random.range(-0.4, 0.4), random.range(-0.1, 0.7)).multiplyScalar(length * 0.6);
    const at = (share) => from.clone().addScaledVector(out, length * share).addScaledVector(drift, share * share).add(v3(0.08 * Math.sin(share * 9 + length * 7), -sag * share ** 2.2, 0.06 * Math.sin(share * 7 + thick * 90)));
    const curve = new THREE.CatmullRomCurve3([0, 0.2, 0.4, 0.6, 0.8, 1].map(at));
    figure.add(rootOf(curve, thick, thick * 0.16), bark);
    return at;
  };
  for (let i = 0; i < 17; i++) {
    const turn = random.range(-0.25, Math.PI + 0.25);
    const out = v3(Math.cos(turn), Math.sin(turn), random.range(-0.05, 0.35)).normalize();
    const from = v3(0.05, 1.0, -0.98).addScaledVector(v3(Math.cos(turn), Math.sin(turn), 0), random.range(0.25, 0.75));
    const thick = random.range(0.035, 0.105);
    const length = random.range(0.75, 1.0) + thick * 5;
    const at = grow(from, out, length, thick, random.range(0, 0.45));
    for (let fork = 0; fork < 2; fork++) grow(at(random.range(0.35, 0.65)), out.clone().add(v3(random.range(-0.9, 0.9), random.range(-0.9, 0.6), random.range(-0.2, 0.5))).normalize(), length * random.range(0.25, 0.5), thick * 0.42, random.range(0, 0.2));
  }
  const trunk = taperedCapsule(v3(0.02, 1.02, -0.9), v3(0.35, 0.52, -9.4), 0.40, 0.20);
  figure.sculpt(v3(0.18, 0.78, -5.1), (p) => trunk(p) - 0.03 * grain(p.x * 9, p.z * 2 + p.y * 9), (p) => BARK.map((c) => c * (0.5 + 0.9 * grain(p.x * 14, p.z * 3 + p.y * 14))), { across: 40, down: 90, reach: 5 });
  for (let i = 0; i < 16; i++) {
    const along = 1.6 + i * 0.48;
    const at = v3(0.02 + along * 0.038, 1.02 - along * 0.058, -0.9 - along);
    figure.add(new THREE.CylinderGeometry(0.010, 0.026, random.range(0.35, 1.1), 7).translate(0, 0.4, 0), BARK, new THREE.Matrix4().makeRotationZ(random.range(-1.2, 1.2)).setPosition(at.x, at.y, at.z));
  }
  return figure;
}

// All that anybody has ever seen of him from the front.
function snout() {
  const muzzle = blend(0.05, ellipsoid(0, 0, 0, 0.155, 0.135, 0.17), taperedCapsule(v3(0, -0.02, 0.08), v3(0, -0.045, 0.255), 0.088, 0.064), ellipsoid(0, 0.05, -0.08, 0.19, 0.16, 0.14));
  const nostril = (s) => ellipsoid(s * 0.022, -0.026, 0.328, 0.010, 0.008, 0.012);
  const nose = blend(0.01, ellipsoid(0, -0.022, 0.312, 0.040, 0.028, 0.022), ellipsoid(0, -0.044, 0.312, 0.012, 0.018, 0.014));
  return new Figure()
    .sculpt(v3(0, 0, 0.04), muzzle, (p) => mix3(FUR, SNOUT, step01(0.10, 0.20, p.z)), { across: 60, down: 46, reach: 0.6, pile: (p) => 0.004 + 0.030 * step01(0.20, 0.06, p.z), comb: v3(0, -0.3, -0.9) })
    .sculpt(v3(0, -0.028, 0.308), (p) => Math.max(nose(p), -nostril(1)(p), -nostril(-1)(p)), SKIN, { across: 48, down: 36 })
    .sculpt(v3(0, -0.075, 0.20), ellipsoid(0, -0.078, 0.215, 0.046, 0.010, 0.070), SKIN, { across: 24, down: 14 });
}

// Everything of the leg lies straight out along z, palm down, and starts at its own joint.
const ELBOW = 0.40;
const WRIST = 0.36;
const legFur = (p) => mix3(FUR, FUR_TIP, 0.6 * grain(p.x * 14, p.z * 14));

const upperArm = () => new Figure().sculpt(v3(0, 0, 0.02), taperedCapsule(v3(0, 0, -0.34), v3(0, 0, ELBOW), 0.135, 0.118), legFur, { across: 48, down: 48, reach: 0.8, pile: 0.026, comb: v3(0, -0.3, 0.7) });
const forearm = () => new Figure().sculpt(v3(0, 0, WRIST / 2), taperedCapsule(v3(0, 0, 0), v3(0, 0, WRIST), 0.120, 0.098), legFur, { across: 48, down: 48, reach: 0.6, pile: 0.024, comb: v3(0, -0.3, 0.7) });

function paw() {
  const figure = new Figure();
  const toes = [-2, -1, 0, 1, 2].map((i) => ({ x: i * 0.061, z: 0.222 - 0.016 * i * i }));
  const palm = blend(0.05, ellipsoid(0, 0.005, 0.090, 0.142, 0.070, 0.130), taperedCapsule(v3(0, 0, -0.03), v3(0, 0, 0.06), 0.096, 0.100));
  figure.sculpt(v3(0, 0, 0.08), palm, legFur, { across: 56, down: 44, pile: (p) => 0.018 * step01(-0.05, -0.01, p.y) + 0.004, comb: v3(0, -0.2, 0.7) });
  figure.sculpt(v3(0, -0.060, 0.088), blend(0.02, ellipsoid(0, -0.062, 0.084, 0.100, 0.034, 0.050), ellipsoid(0.050, -0.062, 0.062, 0.050, 0.032, 0.040), ellipsoid(-0.050, -0.062, 0.062, 0.050, 0.032, 0.040)), PAD, { across: 44, down: 20 });
  for (const { x, z } of toes) {
    figure.sculpt(v3(x, -0.006, z), ellipsoid(x, -0.006, z, 0.036, 0.042, 0.052), mix3(FUR, FUR_TIP, 0.45), { across: 24, down: 18, pile: (p) => 0.009 * step01(-0.035, 0, p.y) + 0.001, comb: v3(0, 0, 0.6) });
    figure.sculpt(v3(x, -0.042, z + 0.004), ellipsoid(x, -0.042, z + 0.004, 0.024, 0.014, 0.028), PAD, { across: 20, down: 14 });
    const claw = blend(0.004, taperedCapsule(v3(x, 0.006, z + 0.036), v3(x * 1.05, 0.012, z + 0.092), 0.0135, 0.0112), taperedCapsule(v3(x * 1.05, 0.012, z + 0.092), v3(x * 1.08, -0.018, z + 0.150), 0.0112, 0.0030));
    figure.sculpt(v3(x * 1.05, 0.004, z + 0.090), claw, CLAW, { across: 16, down: 28 });
  }
  return figure;
}

function board() {
  const root = new THREE.Group();
  const wood = villageMaterial({ vertexColors: true, roughness: 0.92 }, { wrap: 0.15 });
  root.add(new Figure().add(new THREE.CylinderGeometry(0.017, 0.021, 1.0, 9).translate(0, 0.10, -0.022), [0.13, 0.085, 0.05]).build(wood));
  const face = makeSignMaterial(signTexture(['PALUN', 'KEVADEL'], { w: 512, h: 288, background: '#c9b78f', border: false, ink: '#3a2413', font: '700 104px "Comic Neue", "Overpass", Arial, sans-serif' }), true);
  const plank = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.35, 0.026), face);
  plank.position.y = 0.46;
  plank.rotation.z = -0.05;
  root.add(plank);
  return root;
}

// A den under the roots of a fallen spruce. Whoever lives there is seen a paw at a time.
export class BearDen {
  constructor(scene) {
    this.root = new THREE.Group();
    this.root.position.set(DEN.x, groundHeight(DEN.x, DEN.z), DEN.z);
    this.root.rotation.y = DEN.yaw;
    this.heave = { value: new THREE.Vector4(0, 0, 0, 0) };
    const snow = villageMaterial({ vertexColors: true, roughness: 0.85, transparent: true }, { wrap: 0.35, uniforms: { uHeave: this.heave }, vertexPars: heavePars, vertexPosition: heaves });
    this.heap = thinOut(drift().build(snow));
    this.heap.position.copy(this.root.position);
    this.heap.rotation.copy(this.root.rotation);
    scene.add(this.heap);
    this.root.add(roots().build(villageMaterial({ vertexColors: true, roughness: 0.95 }, { wrap: 0.12, snowCover: 1 })));
    this.snout = soon(() => growCoat(snout().build(furMaterials().undercoat)));
    this.arm = new THREE.Group();
    this.forearm = new THREE.Group();
    this.paw = new THREE.Group();
    this.forearm.position.z = ELBOW;
    this.paw.position.z = WRIST;
    soon(() => [[this.arm, upperArm()], [this.forearm, forearm()], [this.paw, paw()]].forEach(([joint, part]) => joint.add(growCoat(part.build(furMaterials().undercoat)))));
    this.forearm.add(this.paw);
    this.arm.add(this.forearm);
    this.board = board();
    this.root.add(this.snout, this.arm, this.board);
    this.root.updateMatrixWorld(true);
    scene.add(this.root);

    const kit = new Kit();
    kit.setFrame(DEN.x, this.root.position.y, DEN.z, DEN.yaw);
    solidPost(kit, 0, -0.1, 1.45, 'house');
    solidBox(kit, 0.18, -5.2, 0.4, 4.3);
    this.pose({});
  }

  // nose: how far it has come to the door. reach: how far the leg is out. up and aside: the elbow. wrist and roll: the paw. board: how far it has come out, and lifted: how high over its place it still is. Shares from 0 to 1, or radians and metres.
  pose({ nose = 0, breath = 0, reach = 0, up = 0, aside = 0, wrist = 0, roll = 0, heave = 0, from = 0, board = 0, lifted = 0 }) {
    this.snout.position.set(-0.30, 0.34 + 0.012 * breath, 0.70 + 0.30 * nose);
    this.snout.rotation.set(0.10 - 0.05 * breath, -0.10, 0.10);
    this.arm.visible = reach > 0.01;
    this.arm.position.copy(SHOULDER).addScaledVector(HOLE_ALONG, -0.75 + 0.95 * reach);
    this.arm.rotation.set(-0.08, -0.14, 0);
    this.forearm.rotation.set(-up, aside, roll, 'YXZ');
    this.paw.rotation.x = -wrist;
    this.heave.value.set(from, 0.05, heave, 0);
    this.board.visible = board > 0.01;
    this.board.position.set(mix(DOOR.x, BOARD.x, board), 0.02 + lifted, mix(DOOR.z - 0.9, BOARD.z, board));
    this.board.rotation.y = mix(-1.45, BOARD.turn, board);
  }

  showFrom(viewpoint) {
    this.root.visible = this.heap.visible = viewpoint.distanceTo(this.root.position) < HIDDEN_BY_FOREST_BEYOND;
  }

  at(place) {
    return this.root.localToWorld(place.clone());
  }
}
