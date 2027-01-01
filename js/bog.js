import * as THREE from 'three';
import { BOG, POOLS, bogDistance, nearestPool, onPool } from './bogLand.js';
import { SNOW, color, signTexture, v3 } from './houseParts.js';
import { solidPost } from './colliders.js';
import { Kit, makeSignMaterial } from './kit.js';
import { bogTrack, groundHeight, obstacles, roadEdge } from './layout.js';
import { villageMaterial } from './lighting.js';
import { quakeLifts, quakePars, quakeTurns, quakeUniforms } from './quake.js';
import { buildBogPine } from './trees.js';
import { makeRandom, valueNoise } from './util.js';

const HIDDEN_BY_FOREST_BEYOND = 210;
const PINES = [
  { seed: 5, height: 2.3, leans: 0.10 }, { seed: 12, height: 1.7, leans: -0.16 }, { seed: 23, height: 3.0, leans: 0.07 }, { seed: 31, height: 1.2, leans: 0.05 },
  { seed: 44, height: 2.6, leans: 0.20, needles: 0.35 }, { seed: 57, height: 2.4, leans: -0.06, needles: 0 },
];
const PINE_SPOTS = { spacing: 3.3, chance: 0.78, fromRoad: 2.4, fromPool: 0.7, dead: 0.13 };
const STIFF_FROM = 2.1;
const STAKES = { every: 13, beside: 0.75, height: 1.25 };
const EYE = POOLS.find(({ id }) => id === 'eye');
// Open water that has never frozen in anybody's memory.
export const OPEN_WATER = { ...onPool(EYE, 0.05, -0.05), y: EYE.level, radius: 1.75 };

const woodGrey = color(0x6b6257);
const freshPole = color(0xa39a86);
const straw = color(0xb89a5c);

const icePars = `${quakePars} varying vec2 vShore; uniform float uStirred;`;
const iceColor = /* glsl */ `
vec2 at = vWorldPoint.xz;
float slow = texture2D(uNoise, at * 0.041).r;
float fine = texture2D(uNoise, at * 0.37 + 0.3).g;
float vein = smoothstep(0.016, 0.0, abs(texture2D(uNoise, at * 0.062).r + 0.5 * texture2D(uNoise, at * 0.17 + 0.3).g - 0.75));
float hair = smoothstep(0.008, 0.0, abs(texture2D(uNoise, at * 0.16 + 0.6).r + 0.5 * texture2D(uNoise, at * 0.41).g - 0.74));
float gas = smoothstep(0.70, 0.78, texture2D(uNoise, at * 0.85).a) * smoothstep(0.45, 0.65, slow);
vec3 brown = mix(vec3(0.020, 0.016, 0.012), vec3(0.055, 0.042, 0.028), fine);
vec3 ice = mix(brown, vec3(0.30, 0.34, 0.36), clamp(vein * 0.75 + hair * 0.35 + gas * 0.55, 0.0, 1.0));
float rim = smoothstep(0.66, 1.0, vShore.y + (fine - 0.5) * 0.30);
float drifted = smoothstep(0.50, 0.66, texture2D(uNoise, at * vec2(0.050, 0.092) + 0.2).r * 0.72 + fine * 0.26);
float dust = clamp(max(rim, drifted * 0.92), 0.0, 1.0);
float open = 1.0 - smoothstep(OPEN_RADIUS - 0.10, OPEN_RADIUS + 0.02, distance(at, OPEN_AT) + (fine - 0.5) * 0.55);
float brink = (1.0 - open) * smoothstep(0.20, 0.02, distance(at, OPEN_AT) + (fine - 0.5) * 0.55 - OPEN_RADIUS);
float glaze = (1.0 - open) * (1.0 - smoothstep(OPEN_RADIUS, OPEN_RADIUS + 1.1, distance(at, OPEN_AT) + (fine - 0.5) * 0.5));
dust *= 1.0 - max(open, glaze * 0.85);
ice = mix(mix(ice, vec3(0.34, 0.39, 0.42), brink * 0.8), vec3(0.012, 0.010, 0.009), open);
diffuseColor.rgb = mix(ice, vec3(0.78, 0.82, 0.88), dust);
`;
const intoWater = (glsl) => glsl.replaceAll('OPEN_RADIUS', OPEN_WATER.radius.toFixed(2)).replaceAll('OPEN_AT', `vec2(${OPEN_WATER.x.toFixed(2)}, ${OPEN_WATER.z.toFixed(2)})`);
const iceSurface = /* glsl */ `
roughnessFactor = mix(mix(0.24 + 0.20 * fine, 0.10, open), 0.85, dust);
{
  float t = uTime * 0.05;
  vec2 ripple = (vec2(texture2D(uNoise, at * 0.33 + t).g, texture2D(uNoise, at * 0.33 + 0.5 - t).g) - 0.5) * open * (0.35 + 0.9 * uStirred);
  vec2 away = at - OPEN_AT;
  float ring = length(away);
  ripple += open * uStirred * 0.34 * smoothstep(OPEN_RADIUS, 0.3, ring) * sin(ring * 13.0 - uTime * 9.0) * away / max(ring, 0.05);
  vec2 uneven = vec2(texture2D(uNoise, at * 0.12).r - 0.5, texture2D(uNoise, at * 0.12 + 0.5).r - 0.5) * 0.03;
  normal = normalize((viewMatrix * vec4(normalize(vec3(ripple.x + uneven.x, 1.0, ripple.y + uneven.y)), 0.0)).xyz);
}
`;

function frozenPools(environment, stirred) {
  const [round, inwards] = [56, 7];
  const past = 1.32;
  const [position, normal, shore, index] = [[], [], [], []];
  for (const pool of POOLS) {
    const first = position.length / 3;
    for (let ring = 0; ring <= inwards; ring++) {
      for (let spoke = 0; spoke <= round; spoke++) {
        const turn = (spoke / round) * Math.PI * 2;
        const reach = (ring / inwards) * past;
        const { x, z } = onPool(pool, Math.cos(turn) * reach, Math.sin(turn) * reach);
        position.push(x, pool.level, z);
        normal.push(0, 1, 0);
        shore.push(pool.level, 1 + nearestPool(x, z).distance / 2.2);
      }
    }
    for (let ring = 0; ring < inwards; ring++) {
      for (let spoke = 0; spoke < round; spoke++) {
        const a = first + ring * (round + 1) + spoke;
        index.push(a, a + round + 1, a + 1, a + 1, a + round + 1, a + round + 2);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('shore', new THREE.Float32BufferAttribute(shore, 2));
  geometry.setIndex(index);
  const material = villageMaterial({ color: 0xffffff, roughness: 0.15, envMap: environment }, {
    wrap: 0, uniforms: { ...quakeUniforms, uStirred: stirred }, vertexPars: `${icePars} attribute vec2 shore;`, vertexNormal: quakeTurns, vertexPosition: `vShore = shore; ${quakeLifts}`, fragmentPars: icePars, fragmentColor: intoWater(iceColor), fragmentSurface: intoWater(iceSurface),
  });
  return new THREE.Mesh(geometry, material);
}

// They stand in the moss like masts, and every one of them nods when the ground goes by underneath.
const pineNods = /* glsl */ `
{
  vec2 foot = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz;
  vec2 lean = -3.2 * quakeTilt(foot);
  vec2 breeze = 0.012 * vec2(sin(uTime * 0.9 + foot.x), sin(uTime * 0.7 + foot.y));
  mat3 upright = mat3(instanceMatrix);
  vec3 bent = vec3(lean.x + breeze.x, 0.0, lean.y + breeze.y) * max(transformed.y, 0.0);
  transformed += vec3(dot(bent, upright[0]), dot(bent, upright[1]), dot(bent, upright[2])) / dot(upright[0], upright[0]);
  transformed.y += quakeAt(foot);
}
`;

function standsFree(x, z) {
  return bogDistance(x, z) < 1 && roadEdge(x, z) > PINE_SPOTS.fromRoad && nearestPool(x, z).distance > PINE_SPOTS.fromPool;
}

function plantPines(vegetation, keepsClear) {
  const random = makeRandom(4021);
  const matrices = PINES.map(() => []);
  const { spacing, chance, dead } = PINE_SPOTS;
  for (let gz = -BOG.rz * 1.2; gz < BOG.rz * 1.2; gz += spacing) {
    for (let gx = -BOG.rx * 1.2; gx < BOG.rx * 1.2; gx += spacing) {
      const x = BOG.x + gx + random() * spacing;
      const z = BOG.z + gz + random() * spacing;
      const [roll, pick, turn, size] = [random(), random(), random() * Math.PI * 2, random.range(0.75, 1.2)];
      const clump = 0.7 + 0.8 * valueNoise(x / 13 + 4, z / 13);
      if (roll > chance * clump || !standsFree(x, z) || keepsClear.some((spot) => Math.hypot(spot.x - x, spot.z - z) < spot.radius)) continue;
      const kind = pick < dead ? 4 + (pick < dead * 0.55 ? 0 : 1) : Math.floor(((pick - dead) / (1 - dead)) * 4);
      const edge = 1 + 0.35 * Math.max(0, 1 + bogDistance(x, z) / 9);
      const scale = size * edge;
      matrices[kind].push(new THREE.Matrix4().compose(v3(x, groundHeight(x, z) - 0.05, z), new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), turn), v3(scale, scale, scale)));
      const isStiff = PINES[kind].height * scale > STIFF_FROM;
      obstacles.push({ x, z, r: isStiff ? 0.13 : 0.3, kind: isStiff ? 'tree' : 'brush' });
    }
  }
  const material = vegetation.needlesThat({ uniforms: quakeUniforms, vertexPars: `${quakePars} uniform float uTime;`, vertexPosition: pineNods });
  const pines = new THREE.Group();
  PINES.forEach(({ seed, ...shape }, i) => {
    const mesh = new THREE.InstancedMesh(buildBogPine(seed, shape), material, matrices[i].length);
    mesh.geometry.setAttribute('presence', new THREE.InstancedBufferAttribute(new Float32Array(matrices[i].length).fill(1), 1));
    matrices[i].forEach((matrix, k) => mesh.setMatrixAt(k, matrix));
    mesh.computeBoundingSphere();
    pines.add(mesh);
  });
  return pines;
}

function plantHeather(vegetation) {
  const random = makeRandom(88);
  for (let i = 0; i < 1100; i++) {
    const [turn, out] = [random() * Math.PI * 2, Math.sqrt(random())];
    const x = BOG.x + Math.cos(turn) * out * BOG.rx * 1.05;
    const z = BOG.z + Math.sin(turn) * out * BOG.rz * 1.05;
    const { distance } = nearestPool(x, z);
    if (roadEdge(x, z) < 0.7 || distance < 0.15) continue;
    const growsHere = distance < 1.6 ? 0.85 : 0.30 + 0.5 * valueNoise(x / 6, z / 6 + 11);
    if (random() > growsHere) continue;
    vegetation.place('grass', i % 2, x, z, random.range(0.45, distance < 1.6 ? 1.15 : 0.8), {});
  }
}

// Poles with a wisp of straw along the winter road, so that it can be found again after a night of snow.
function markRoad(kit) {
  const { samples, halfWidth } = bogTrack;
  for (let i = 8; i < samples.length - 8; i += STAKES.every) {
    const [a, b] = [samples[i - 1], samples[i + 1]];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const side = (i / STAKES.every) % 2 < 1 ? 1 : -1;
    const out = side * (halfWidth + STAKES.beside);
    const [x, z] = [samples[i].x + ((b.z - a.z) / length) * out, samples[i].z - ((b.x - a.x) / length) * out];
    const top = v3(0.10 * Math.sin(i), STAKES.height, 0.10 * Math.cos(i * 1.7));
    kit.setFrame(x, groundHeight(x, z), z, 0);
    kit.cylinder('log', v3(0, -0.3, 0), top, 0.020, 0.014, 6, freshPole);
    for (let wisp = 0; wisp < 9; wisp++) {
      const turn = wisp * 2.4;
      const knot = top.clone().multiplyScalar(0.86);
      kit.cylinder('log', knot, knot.clone().add(v3(0.11 * Math.cos(turn), 0.13 + 0.04 * Math.sin(wisp * 5), 0.11 * Math.sin(turn))), 0.006, 0.003, 4, straw);
    }
    obstacles.push({ x, z, r: 0.2, kind: 'brush' });
  }
}

const [EAVES, RIDGE, OVERHANG] = [2.25, 0.72, 0.42];
const TOWER = { x: -206.5, z: -5.5, yaw: -Math.PI / 2, deck: 4.3, half: 1.1, splay: 0.45, rail: 1.02 };

// Local z looks towards the road and the pools.
function buildTower(kit) {
  const { x, z, yaw, deck, half, splay, rail } = TOWER;
  kit.setFrame(x, groundHeight(x, z), z, yaw);
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const legAt = ([i, k], y) => {
    const out = half + splay * (1 - y / deck);
    return v3(i * out, y, k * out);
  };
  for (const corner of corners) {
    kit.cylinder('log', legAt(corner, -0.5), legAt(corner, deck), 0.105, 0.09, 9, woodGrey);
    kit.cylinder('log', legAt(corner, deck), v3(corner[0] * half, deck + EAVES + RIDGE * (1 - half / (half + OVERHANG)), corner[1] * half), 0.07, 0.06, 8, woodGrey);
    const foot = legAt(corner, 0);
    solidPost(kit, foot.x, foot.z, 0.16, 'house');
    kit.mound(foot.x, foot.z, 0.5, 0.16);
  }
  corners.forEach((corner, i) => {
    const next = corners[(i + 1) % 4];
    const [lower, upper] = [0.55, 3.0];
    for (const y of [lower, upper]) kit.cylinder('log', legAt(corner, y), legAt(next, y), 0.055, 0.055, 7, woodGrey);
    // The side with the ladder stays open.
    if (i !== 1) {
      kit.cylinder('log', legAt(corner, lower), legAt(next, upper), 0.042, 0.042, 6, woodGrey);
      kit.cylinder('log', legAt(next, lower), legAt(corner, upper), 0.042, 0.042, 6, woodGrey);
    }
    for (const y of [deck + 0.52, deck + rail]) if (i !== 1) kit.cylinder('log', v3(corner[0] * half, y, corner[1] * half), v3(next[0] * half, y, next[1] * half), 0.038, 0.038, 6, freshPole);
  });
  const planks = 9;
  for (let i = 0; i < planks; i++) {
    const across = -half - 0.12 + ((i + 0.5) / planks) * (half + 0.12) * 2;
    kit.box('boardH', across, deck + 0.02, 0, ((half + 0.12) * 2) / planks - 0.02, 0.05, half * 2 + 0.3, woodGrey, { skipBottom: false });
  }
  kit.blob('snow', -0.45, deck + 0.10, -0.35, 0.62, 0.065, 0.65, SNOW, 12);
  roofOver(kit, deck + EAVES, half + OVERHANG);
  climbUp(kit);
}

function roofOver(kit, eaves, out) {
  const ridge = eaves + RIDGE;
  for (const side of [-1, 1]) {
    const [a, b, c, d] = [v3(-out, eaves, side * out), v3(out, eaves, side * out), v3(out, ridge, 0), v3(-out, ridge, 0)];
    const lift = (p, by) => p.clone().add(v3(0, by, 0));
    const face = side > 0 ? [a, b, c, d] : [b, a, d, c];
    kit.quad('boardH', ...face.map((p) => lift(p, 0.03)), woodGrey);
    kit.quad('boardH', ...[...face].reverse(), woodGrey);
    kit.grid('snow', 10, 6, (u, w) => {
      const edge = Math.min(1, Math.min(u, 1 - u) * 9) * Math.min(1, w * 7 + 0.15);
      return v3((u * 2 - 1) * (out + 0.03) * side, eaves + (ridge - eaves) * w + 0.04 + 0.17 * edge ** 0.5 + 0.02 * Math.sin(u * 9 + w * 4), side * (out + 0.03) * (1 - w));
    }, SNOW);
  }
  for (const x of [-1, 1]) for (const side of [-1, 1]) kit.triangle('boardV', ...(x * side > 0 ? [v3(x * (out - 0.35), eaves, side * out * 0.86), v3(x * (out - 0.35), eaves, 0), v3(x * (out - 0.35), ridge, 0)] : [v3(x * (out - 0.35), eaves, 0), v3(x * (out - 0.35), eaves, side * out * 0.86), v3(x * (out - 0.35), ridge, 0)]), woodGrey);
}

function climbUp(kit) {
  const { deck, half, splay } = TOWER;
  const [foot, top] = [v3(half + splay + 1.15, -0.1, 0), v3(half + 0.05, deck + 0.95, 0)];
  const steps = 15;
  for (const z of [-0.32, 0.32]) kit.cylinder('log', foot.clone().setZ(z), top.clone().setZ(z), 0.05, 0.045, 7, woodGrey);
  for (let i = 1; i < steps; i++) {
    const at = foot.clone().lerp(top, i / steps);
    if (at.y > deck) break;
    kit.box('boardH', at.x, at.y, 0, 0.17, 0.04, 0.66, woodGrey, { skipBottom: false });
    kit.box('snow', at.x + 0.02, at.y + 0.035, 0.05 * Math.sin(i * 3), 0.14, 0.035, 0.44, SNOW);
  }
}

// Two planks wide, from the road to the ladder.
function layBoards(kit) {
  const from = v3(-216.6, 0, -3.4);
  const to = v3(TOWER.x - 0.4, 0, TOWER.z + TOWER.half + TOWER.splay + 1.7);
  const length = from.distanceTo(to);
  const count = Math.round(length / 2.2);
  const yaw = Math.atan2(to.x - from.x, to.z - from.z);
  for (let i = 0; i < count; i++) {
    const at = from.clone().lerp(to, (i + 0.5) / count);
    const long = length / count - 0.03;
    const [near, far] = [-1, 1].map((end) => groundHeight(at.x + (Math.sin(yaw) * end * long) / 2, at.z + (Math.cos(yaw) * end * long) / 2));
    kit.setFrame(at.x, (near + far) / 2 + 0.17, at.z, yaw);
    const tilt = new THREE.Euler(-Math.atan2(far - near, long), 0, 0.03 * Math.sin(i * 2.3));
    for (const side of [-0.21, 0.21]) kit.box('boardH', side, 0.03, 0, 0.30, 0.055, long, woodGrey, { tilt });
    for (const side of [-0.21, 0.21]) kit.box('snow', side + 0.02 * Math.sin(i * 5 + side), 0.078, long * 0.16 * Math.sin(i * 2.1 + side * 9), 0.20, 0.045, long * (0.52 + 0.14 * Math.sin(i * 3 + side * 7)), SNOW, { tilt });
    for (const end of [-0.40, 0.40]) kit.cylinder('log', v3(-0.62, -0.06, long * end), v3(0.62, -0.05, long * end), 0.065, 0.065, 7, woodGrey);
  }
}

// Birch poles round the water. Urmas has pulled out one cow in his life, and says that it was enough.
function fenceWater(kit) {
  const [posts, ashore] = [17, 0.40];
  const feet = Array.from({ length: posts }, (_, i) => {
    const turn = (i / posts) * Math.PI * 2;
    let reach = 1;
    let foot;
    do {
      reach += 0.02;
      foot = onPool(EYE, Math.cos(turn) * reach, Math.sin(turn) * reach);
    } while (nearestPool(foot.x, foot.z).distance < ashore);
    return v3(foot.x, groundHeight(foot.x, foot.z), foot.z);
  });
  kit.setFrame(0, 0, 0, 0);
  feet.forEach((foot, i) => {
    const next = feet[(i + 1) % posts];
    const top = foot.clone().add(v3(0.05 * Math.sin(i * 3), 0.98 + 0.05 * Math.sin(i * 5), 0.05 * Math.cos(i * 4)));
    kit.cylinder('log', foot.clone().setY(foot.y - 0.4), top, 0.042, 0.036, 7, freshPole);
    kit.blob('snow', top.x, top.y + 0.005, top.z, 0.048, 0.026, 0.048, SNOW, 8);
    kit.cylinder('log', foot.clone().setY(foot.y + 0.76 + 0.05 * Math.sin(i * 2)), next.clone().setY(next.y + 0.74 + 0.05 * Math.sin(i * 2 + 2)), 0.030, 0.026, 6, freshPole);
    solidPost(kit, foot.x, foot.z, 0.3);
    solidPost(kit, (foot.x + next.x) / 2, (foot.z + next.z) / 2, 0.4);
  });
}

const SIGN_BY = [12, 16];
export const SIGN_AT = bogTrack.samples.at(-SIGN_BY[0]);

function putUpSign(scene, kit) {
  const [here, next] = [SIGN_AT, bogTrack.samples.at(-SIGN_BY[1])];
  const length = Math.hypot(next.x - here.x, next.z - here.z);
  const [tx, tz] = [(next.x - here.x) / length, (next.z - here.z) / length];
  const out = bogTrack.halfWidth + 1.0;
  const [x, z] = [here.x - tz * out, here.z + tx * out];
  kit.setFrame(x, groundHeight(x, z), z, Math.atan2(-tx, -tz));
  for (const side of [-0.46, 0.46]) kit.cylinder('log', v3(side, -0.4, 0), v3(side, 1.62, 0), 0.05, 0.045, 8, woodGrey);
  kit.box('boardH', 0, 1.22, 0.045, 1.22, 0.62, 0.035, woodGrey);
  kit.box('snow', 0, 1.555, 0.045, 1.2, 0.06, 0.10, SNOW);
  solidPost(kit, 0, 0, 0.5, 'pole');
  const canvas = signTexture(['TALITEE', 'kuni 1 hobune'], { w: 768, h: 384, background: '#cdbf9e', ink: '#2b2018', border: false, font: '700 108px "Overpass", Arial, sans-serif' });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 0.55), makeSignMaterial(canvas, true));
  face.applyMatrix4(new THREE.Matrix4().makeTranslation(0, 1.22, 0.066).premultiply(kit.frame));
  scene.add(face);
}

export class Bog {
  constructor(scene, environment, materials, vegetation) {
    const kit = new Kit('bog');
    buildTower(kit);
    layBoards(kit);
    fenceWater(kit);
    putUpSign(scene, kit);
    markRoad(kit);
    plantHeather(vegetation);
    this.stirred = { value: 0 };
    this.root = new THREE.Group();
    this.root.add(frozenPools(environment, this.stirred), plantPines(vegetation, [{ ...TOWER, radius: 4.2 }, { x: -214.5, z: -3.1, radius: 2.4 }, { x: -210.5, z: -2.7, radius: 2.4 }, { ...OPEN_WATER, radius: 5 }, { ...POOLS[3], radius: 8 }]));
    scene.add(this.root);
    kit.finish(scene, materials);
  }

  // From 0, when the open water lies still, to 1.
  stir(strength) {
    this.stirred.value = strength;
  }

  showFrom(seenFrom) {
    this.root.visible = Math.hypot(seenFrom.x - BOG.x, seenFrom.z - BOG.z) < HIDDEN_BY_FOREST_BEYOND;
  }
}
