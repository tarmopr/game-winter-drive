import * as THREE from 'three';
import { makeRandom, clamp, valueNoise } from './util.js';
import { roads, houses, deliveries, groundHeight, roadEdge, nearestRoad, obstacles, isClearOfHouses, lakeDistance, iceRoad, LAKE, RINK, ICE_ROAD_HALF_WIDTH, WELLS } from './layout.js';
import { solidBox, solidPost, distanceToObstacle, breakable } from './colliders.js';
import { shared, MAX_GROUPS } from './lighting.js';
import { addWindow, signTexture, SNOW, color, v3 } from './buildings.js';
import { makeSignMaterial } from './kit.js';
import { buildIceHole } from './iceHole.js';
import { restPlaces } from './restPlaces.js';

const SODIUM = [1.0, 0.50, 0.145];
const LED = [0.86, 0.92, 1.0];
const LAMP_POWER = 175;
const POLE_HEIGHT = 8.2;
const DELIVERY_TREE_SCALE = 0.98;

const wood = color(0x5d5146);
const whitePicket = color(0xc9c5ba);

function roadPoint(road, index) {
  const n = road.samples.length;
  const i = road.closed ? ((Math.round(index) % n) + n) % n : clamp(Math.round(index), 0, n - 1);
  const a = road.samples[road.closed ? (i - 2 + n) % n : Math.max(0, i - 2)];
  const b = road.samples[road.closed ? (i + 2) % n : Math.min(n - 1, i + 2)];
  const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  const s = road.samples[i];
  return { x: s.x, z: s.z, tx: (b.x - a.x) / length, tz: (b.z - a.z) / length };
}

export class WireSet {
  constructor(thickness = 0.022) {
    this.thickness = thickness;
    this.position = [];
    this.other = [];
    this.side = [];
    this.index = [];
  }

  span(from, to, sag, steps = 14) {
    const at = (t) => from.clone().lerp(to, t).add(v3(0, -sag * 4 * t * (1 - t), 0));
    for (let i = 0; i < steps; i++) {
      const a = at(i / steps);
      const b = at((i + 1) / steps);
      const base = this.position.length / 3;
      this.position.push(...a.toArray(), ...a.toArray(), ...b.toArray(), ...b.toArray());
      this.other.push(...b.toArray(), ...b.toArray(), ...a.toArray(), ...a.toArray());
      this.side.push(-1, 1, 1, -1);
      this.index.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }

  build(resolution) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('other', new THREE.Float32BufferAttribute(this.other, 3));
    geometry.setAttribute('side', new THREE.Float32BufferAttribute(this.side, 1));
    geometry.setIndex(this.index);
    const material = new THREE.ShaderMaterial({
      uniforms: { uResolution: resolution },
      vertexShader: `
        attribute vec3 other; attribute float side; uniform vec2 uResolution; varying float vCover; varying float vAcross;
        void main() {
          vec4 a = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          vec4 b = projectionMatrix * modelViewMatrix * vec4(other, 1.0);
          vec2 d = normalize((b.xy / max(b.w, 0.01) - a.xy / max(a.w, 0.01)) * uResolution + 1e-5);
          float pixels = ${this.thickness.toFixed(4)} * projectionMatrix[1][1] * uResolution.y * 0.5 / max(a.w, 0.1);
          float drawn = max(pixels, 1.0);
          vCover = clamp(pixels / drawn, 0.0, 1.0);
          vAcross = side;
          a.xy += vec2(-d.y, d.x) * side * (drawn + 1.0) / uResolution * a.w;
          gl_Position = a;
        }`,
      fragmentShader: `varying float vCover; varying float vAcross; void main() { float a = vCover * smoothstep(1.0, 0.4, abs(vAcross)); if (a < 0.05) discard; gl_FragColor = vec4(vec3(0.012, 0.014, 0.018), a * 0.9); }`,
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.layers.set(1);
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    return mesh;
  }
}

// On the pole that stands in the current frame, over the road in front of it.
function hangStreetLamp(kit, lights, { top, isLed = false, power, towards = [0, -1, 0] }) {
  const reach = 1.55;
  kit.cylinder('metal', v3(0, top - 0.75, 0.08), v3(0, top - 0.1, 0.55), 0.028, 0.028, 6, color(0x77797a));
  kit.cylinder('metal', v3(0, top - 0.1, 0.55), v3(0, top + 0.06, reach), 0.028, 0.028, 6, color(0x77797a));
  kit.blob('metal', 0, top + 0.09, reach + 0.22, 0.16, 0.105, 0.37, color(0x8b8d8e), 10);
  kit.blob('snow', 0, top + 0.18, reach + 0.20, 0.14, 0.065, 0.32, SNOW, 8);
  const tone = isLed ? LED : SODIUM;
  kit.blob('glow', 0, top + 0.015, reach + 0.27, 0.115, 0.075, 0.235, new THREE.Color(...tone.map((c) => c * (isLed ? 15 : 19))), 10);
  const position = kit.toWorld(0, top - 0.02, reach + 0.27).toArray();
  return lights.add({ position, color: tone.map((c) => c * LAMP_POWER * power), radius: 33, direction: kit.directionToWorld(...towards).toArray(), cosOuter: 0.10, cosInner: 0.62, castsShadow: true });
}

function buildPowerLine(kit, lights, wires, spec, lampHeads) {
  const { road, from, to, spacing, side, lampEvery, led = [] } = spec;
  let previous = null;
  let order = 0;
  for (let index = from; index <= to; index += spacing) {
    let place = null;
    for (const shift of [0, 3, -3, 6, -6, 9, -9]) {
      const p = roadPoint(road, index + shift);
      const out = road.halfWidth + 1.75;
      const x = p.x + -p.tz * side * out;
      const z = p.z + p.tx * side * out;
      if (roadEdge(x, z) > 1.45 && isClearOfHouses(x, z, 1.2)) {
        place = { ...p, px: x, pz: z };
        break;
      }
    }
    if (!place) continue;
    const y = groundHeight(place.px, place.pz);
    const toRoad = Math.atan2(place.tz * side, -place.tx * side);
    kit.setFrame(place.px, y, place.pz, toRoad);
    const lean = (valueNoise(index * 0.37, 3) * 0.02);
    kit.cylinder('pole', v3(0, -0.6, 0), v3(lean * 4, POLE_HEIGHT, lean * 2), 0.145, 0.095, 9, wood);
    kit.box('paint', lean * 4, POLE_HEIGHT - 0.35, 0, 1.7, 0.11, 0.11, wood, { skipBottom: false });
    kit.box('snow', lean * 4, POLE_HEIGHT - 0.27, 0, 1.66, 0.06, 0.10, SNOW);
    kit.blob('snow', lean * 4, POLE_HEIGHT + 0.02, 0, 0.12, 0.09, 0.12, SNOW, 8);
    kit.mound(0, 0, 0.75, 0.17);
    const insulators = [-0.72, 0, 0.72].map((a) => {
      kit.cylinder('paint', v3(lean * 4 + a, POLE_HEIGHT - 0.30, 0), v3(lean * 4 + a, POLE_HEIGHT - 0.14, 0), 0.035, 0.03, 6, color(0xb8b4aa));
      return kit.toWorld(lean * 4 + a, POLE_HEIGHT - 0.13, 0);
    });
    if (previous) insulators.forEach((p, i) => wires.span(previous[i], p, 0.55 + 0.10 * i));
    previous = insulators;
    obstacles.push({ x: place.px, z: place.pz, r: 0.16, kind: 'pole' });
    if (order % lampEvery === 0) {
      const isLed = led.includes(order);
      const power = (isLed ? 0.72 : 1) * (0.92 + 0.16 * Math.abs(Math.sin(order * 4.7)));
      lampHeads.push(hangStreetLamp(kit, lights, { top: 7.25, isLed, power }));
    }
    order++;
  }
}

function alongFence(house, visit) {
  const { road, x, z } = house.gate;
  let start = 0;
  let best = Infinity;
  road.samples.forEach((s, i) => {
    const d = Math.hypot(s.x - house.x, s.z - house.z);
    if (d < best) { best = d; start = i; }
  });
  const reach = Math.round(house.length / 2 + 9);
  const here = roadPoint(road, start);
  const side = Math.sign((house.x - here.x) * -here.tz + (house.z - here.z) * here.tx) || 1;
  const points = [];
  for (let k = -reach; k <= reach; k += 0.5) {
    const i = start + Math.floor(k);
    if (!road.closed && (i < 2 || i > road.samples.length - 3)) continue;
    const a = roadPoint(road, i);
    const b = roadPoint(road, i + 1);
    const f = k - Math.floor(k);
    const px = a.x + (b.x - a.x) * f;
    const pz = a.z + (b.z - a.z) * f;
    const out = road.halfWidth + 3.0;
    points.push({ x: px - a.tz * side * out, z: pz + a.tx * side * out, tx: a.tx, tz: a.tz, facing: side });
  }
  visit(points, side, { x, z });
}

const clearForFence = (p) => roadEdge(p.x, p.z) > 2.7 && isClearOfHouses(p.x, p.z, 0.8) && !obstacles.some((o) => !o.box && o.kind !== 'fence' && Math.hypot(o.x - p.x, o.z - p.z) < 0.5);

const signedPower = (value, exponent) => Math.sign(value) * Math.abs(value) ** exponent;

function fieldstone(kit, random, x, y, z, rx, ry, rz) {
  const squareness = random.range(0.62, 0.85);
  const phase = random.range(0, 20);
  const roll = random.range(-0.16, 0.16);
  const tint = color(random.pick([0xc9c2b6, 0xb9a498, 0xa9adb2, 0xc4aca0, 0x9a968e]), random.range(0.5, 0.95));
  kit.grid('plaster', 14, 8, (u, v) => {
    const theta = u * Math.PI * 2;
    const phi = v * Math.PI;
    const nx = signedPower(Math.sin(phi), squareness) * signedPower(Math.cos(theta), squareness);
    const ny = signedPower(Math.cos(phi), squareness);
    const nz = signedPower(Math.sin(phi), squareness) * signedPower(Math.sin(theta), squareness);
    const swell = 1 + 0.09 * Math.sin(nx * 2.6 + phase) * Math.cos(ny * 2.2 + phase * 1.7) + 0.05 * Math.sin(nz * 4.1 + nx * 3.3 + phase * 0.6);
    const px = nx * rx * swell;
    const py = ny * ry * swell;
    return v3(x + px * Math.cos(roll) - py * Math.sin(roll), y + px * Math.sin(roll) + py * Math.cos(roll), z + nz * rz * swell);
  }, tint);
}

function fieldstoneWall(kit, random, length, yAt, { start, end, travelled }) {
  const along = (x) => travelled + length / 2 + x;
  const top = (x) => 0.78 + 0.05 * Math.sin(along(x) * 0.9) + 0.03 * Math.sin(along(x) * 2.3 + 1);
  kit.box('plaster', 0, 0.12, 0, length, 0.9, 0.26, color(0x2a2a2c), { tilt: new THREE.Euler(0, 0, Math.atan(yAt(1))) });
  const courses = [
    { middle: 0.10, halfHeight: 0.18, widths: [0.17, 0.33], depth: 0.27 },
    { middle: 0.40, halfHeight: 0.145, widths: [0.13, 0.27], depth: 0.24 },
    { middle: 0.64, halfHeight: 0.115, widths: [0.11, 0.23], depth: 0.21 },
  ];
  for (const { middle, halfHeight, widths, depth } of courses) {
    let x = -length / 2;
    while (x < length / 2 - 0.08) {
      const halfWidth = Math.min(random.range(...widths), (length / 2 - x) / 2 + 0.04);
      const height = Math.min(middle + random.range(-0.035, 0.035), top(x + halfWidth) - halfHeight);
      fieldstone(kit, random, x + halfWidth, yAt(x + halfWidth) + height, random.range(-0.03, 0.03), halfWidth * 1.06, halfHeight * random.range(0.98, 1.16), depth * random.range(0.92, 1.1));
      x += halfWidth * 2;
    }
  }
  kit.grid('snow', 22, 10, (u, v) => {
    const x = (u - 0.5) * (length + 0.02);
    const across = v * 2 - 1;
    const closing = Math.min(1, Math.min(start ? u : 1, end ? 1 - u : 1) * length / 0.3);
    const rounding = Math.sqrt(1 - (1 - closing) ** 2);
    const s = along(x);
    const depth = 0.19 + 0.035 * Math.sin(s * 1.7 + 0.6) + 0.02 * Math.sin(s * 4.1);
    const overhang = 0.27 + 0.025 * Math.sin(s * 2.9 + across * 1.5) + 0.015 * Math.sin(s * 7.3 + across * 2);
    const dome = Math.sqrt(Math.max(0, 1 - Math.abs(across) ** 2.6));
    return v3(x, yAt(x) + top(x) - 0.05 + depth * rounding * dome - 0.03 * Math.abs(across) ** 6, -across * overhang * (0.7 + 0.3 * rounding));
  }, SNOW);
}

function picketFence(kit, random, { length, tilt, yAt, postsAt }) {
  for (const x of postsAt) {
    kit.box('paint', x, yAt(x) + 0.5, 0, 0.09, 1.3, 0.09, whitePicket);
    kit.box('snow', x, yAt(x) + 1.18, 0, 0.12, 0.10, 0.12, SNOW);
  }
  for (const h of [0.34, 0.86]) kit.box('paint', 0, h, -0.05, length, 0.07, 0.035, whitePicket, { tilt, skipBottom: false });
  const count = Math.round(length / 0.155);
  for (let k = 0; k < count; k++) {
    if (random() < 0.018) continue;
    const x = -length / 2 + ((k + 0.5) / count) * length;
    const h = 1.04 + random.range(-0.015, 0.015);
    kit.box('paint', x, yAt(x) + h / 2, 0, 0.075, h, 0.022, whitePicket.clone().multiplyScalar(random.range(0.86, 1.03)));
    kit.box('snow', x, yAt(x) + h + 0.022, 0, 0.078, 0.045, 0.045, SNOW);
  }
}

function railFence(kit, random, { length, yAt, postsAt }) {
  for (const x of postsAt) {
    kit.cylinder('paint', v3(x, yAt(x) - 0.4, 0), v3(x, yAt(x) + 1.12, 0), 0.055, 0.05, 7, wood);
    kit.blob('snow', x, yAt(x) + 1.13, 0, 0.075, 0.06, 0.075, SNOW, 8);
    kit.mound(x, 0, 0.36, 0.09);
  }
  for (const h of [0.35, 0.68, 0.99]) {
    const from = v3(-length / 2 - 0.05, yAt(-length / 2) + h + random.range(-0.03, 0.03), 0.05);
    const to = v3(length / 2 + 0.05, yAt(length / 2) + h + random.range(-0.03, 0.03), 0.05);
    const beyond = to.clone().sub(from).setLength(0.05);
    kit.cylinder('paint', from, to, 0.036, 0.03, 6, wood.clone().multiplyScalar(random.range(0.85, 1.2)));
    kit.snowRidge(from.sub(beyond).add(v3(0, 0.022, 0)), to.add(beyond).add(v3(0, 0.018, 0)), 0.068, 0.062);
  }
}

const WOODEN_FENCES = { picket: picketFence, rail: railFence };

function buildFence(kit, house, style, random) {
  const neighboursFences = obstacles.filter((o) => o.kind === 'fence');
  const besideNeighboursFence = (p) => neighboursFences.some((o) => distanceToObstacle(o, p.x, p.z) < 1.2);
  alongFence(house, (points) => {
    const usable = points.map((p) => clearForFence(p) && !besideNeighboursFence(p));
    const hasSegment = (first) => first >= 0 && [0, 1, 2, 3, 4].every((k) => usable[first + k]);
    let travelled = 0;
    for (let i = 0; i + 4 < points.length; i += 4) {
      if (!hasSegment(i)) continue;
      const a = points[i];
      const b = points[i + 4];
      const cx = (a.x + b.x) / 2;
      const cz = (a.z + b.z) / 2;
      const ya = groundHeight(a.x, a.z);
      const yb = groundHeight(b.x, b.z);
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      const yaw = Math.atan2(-(b.z - a.z), b.x - a.x);
      kit.setFrame(cx, (ya + yb) / 2, cz, yaw);
      const slope = Math.atan2(yb - ya, length);
      const tilt = new THREE.Euler(0, 0, slope);
      const yAt = (x) => x * Math.tan(slope);
      const isFirstOfRun = !hasSegment(i - 4);
      const isLastOfRun = !hasSegment(i + 4);
      const postsAt = isLastOfRun ? [-length / 2, length / 2] : [-length / 2];
      if (WOODEN_FENCES[style]) {
        breakable(kit, { kind: 'fence', house }, () => {
          WOODEN_FENCES[style](kit, random, { length, tilt, yAt, postsAt });
          solidBox(kit, 0, 0, length / 2 + 0.06, 0.08, 'fence');
        });
        continue;
      }
      solidBox(kit, 0, 0, length / 2 + 0.06, 0.28, 'fence');
      fieldstoneWall(kit, random, length, yAt, { start: isFirstOfRun, end: isLastOfRun, travelled });
      travelled += length;
    }
  });
}

function buildHedge(vegetation, house, random) {
  alongFence(house, (points) => {
    points.forEach((p, i) => {
      if (i % 2 || !clearForFence(p)) return;
      vegetation.place('spruce', 3, p.x, p.z, 0.34 + random() * 0.03, { stretch: 0.92 });
      obstacles.push({ x: p.x, z: p.z, r: 0.35, kind: 'fence' });
    });
  });
}

export function addSignFactory(scene) {
  return (canvas, kit, x, y, z, w, h, yaw = 0, glow = 0) => {
    const material = makeSignMaterial(canvas, glow === 0);
    if (glow > 0) {
      material.emissive = new THREE.Color(0xffffff);
      material.emissiveMap = material.map;
      material.emissiveIntensity = glow;
    }
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    mesh.position.set(x, y, z);
    mesh.rotation.y = yaw;
    mesh.applyMatrix4(kit.frame);
    scene.add(mesh);
    return mesh;
  };
}

export function roadSign(kit, addSign, x, z, facingX, facingZ, canvas, w, h, height) {
  const posts = w > 1 ? [-w * 0.32, w * 0.32] : [0];
  const signs = [];
  kit.setFrame(x, groundHeight(x, z), z, Math.atan2(facingX, facingZ));
  for (const post of posts) kit.mound(post, -0.05, 0.4, 0.08);
  breakable(kit, { kind: 'sign', signs }, () => {
    kit.asOneBit(() => {
      for (const post of posts) kit.cylinder('metal', v3(post, -0.4, -0.05), v3(post, height + h * 0.42, -0.05), 0.032, 0.032, 8, color(0x8d9092));
      kit.box('metal', 0, height, -0.022, w + 0.02, h + 0.02, 0.02, color(0x74787a), { skipBottom: false });
      kit.grid('snow', 10, 4, (u, v) => v3((u - 0.5) * w, height + h / 2 + 0.075 * Math.sqrt(Math.max(0, Math.min(1, Math.min(u, 1 - u) * 8)) * Math.max(0, 1 - (v * 2 - 1) ** 2)), -0.012 - (v - 0.5) * 0.07), SNOW);
    });
    signs.push(addSign(canvas, kit, 0, height, 0, w, h));
    if (w > 1) solidBox(kit, 0, -0.04, w / 2, 0.08, 'pole');
    else solidPost(kit, 0, -0.05, 0.12);
  });
}

function busStopCanvas() {
  const canvas = signTexture([''], { w: 256, h: 360, background: '#1c4f9c' });
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(38, 40, 180, 190);
  ctx.fillStyle = '#111';
  ctx.beginPath();
  ctx.roundRect(58, 84, 140, 84, 12);
  ctx.fill();
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 4; i++) ctx.fillRect(68 + i * 32, 96, 25, 28);
  ctx.fillStyle = '#111';
  for (const x of [90, 166]) {
    ctx.beginPath();
    ctx.arc(x, 170, 14, 0, 7);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = '700 40px "Overpass", Arial, sans-serif';
  ctx.fillText('Härma', 128, 292);
  return canvas;
}

function restPlaceCanvas() {
  const canvas = signTexture([''], { w: 256, h: 360 });
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(38, 40, 180, 190);
  ctx.fillStyle = '#111';
  for (const [top, halfWidth, foot] of [[62, 30, 112], [92, 40, 152], [128, 50, 196]]) {
    ctx.beginPath();
    ctx.moveTo(102, top);
    ctx.lineTo(102 + halfWidth, foot);
    ctx.lineTo(102 - halfWidth, foot);
    ctx.fill();
  }
  ctx.fillRect(97, 190, 10, 24);
  ctx.fillRect(140, 178, 66, 9);
  for (const x of [150, 188]) ctx.fillRect(x, 184, 8, 30);
  ctx.fillStyle = '#fff';
  ctx.font = '700 34px "Overpass", Arial, sans-serif';
  ctx.fillText('Puhkekoht', 128, 292, 200);
  return canvas;
}

function buildRestPlace(kit, addSign, { bench: { x, z }, sign, along, outward }) {
  roadSign(kit, addSign, sign.x, sign.z, -along.x, -along.z, restPlaceCanvas(), 0.56, 0.79, 2.2);
  kit.setFrame(x, groundHeight(x, z), z, Math.atan2(outward.x, outward.z));
  for (const x of [-0.66, 0.66]) kit.mound(x, 0, 0.42, 0.10);
  breakable(kit, { kind: 'bench' }, () => bench(kit));
}

function bench(kit) {
  const plank = color(0x7a5a38);
  for (const z of [-0.13, 0.02, 0.17]) kit.box('paint', 0, 0.47, z, 1.7, 0.045, 0.13, plank, { skipBottom: false });
  for (const y of [0.70, 0.86]) kit.box('paint', 0, y, -0.24, 1.7, 0.12, 0.04, plank, { skipBottom: false });
  for (const x of [-0.66, 0.66]) {
    kit.box('paint', x, 0.18, 0, 0.09, 0.56, 0.36, wood);
    kit.box('paint', x, 0.55, -0.275, 0.07, 0.75, 0.05, wood);
  }
  kit.grid('snow', 18, 6, (u, v) => v3((u - 0.5) * 1.66, 0.49 + 0.13 * Math.sqrt(Math.max(0, Math.min(1, Math.min(u, 1 - u) * 14)) * Math.max(0, 1 - (v * 2 - 1) ** 2)) * (0.9 + 0.2 * valueNoise(u * 9, v * 3)), 0.02 - (v - 0.5) * 0.42), SNOW);
  kit.snowRidge(v3(-0.84, 0.925, -0.24), v3(0.84, 0.925, -0.24), 0.04, 0.05);
  solidBox(kit, 0, -0.05, 0.88, 0.28, 'fence');
}

// Filled in when the shelter is built: where the queue starts and which way it faces.
export const busStop = {};

function buildBusStop(kit, lights, addSign) {
  const hit = nearestRoad(-10, -16, ['main']);
  const side = Math.sign((-10 - hit.x) * -hit.tz + (-16 - hit.z) * hit.tx) || 1;
  const nx = -hit.tz * side;
  const nz = hit.tx * side;
  const x = hit.x + nx * 6.6;
  const z = hit.z + nz * 6.6;
  const y = groundHeight(x, z) - 0.1;
  kit.setFrame(x, y, z, Math.atan2(-nx, -nz));
  const dark = color(0x4c4238);
  const W = 4.2;
  const D = 1.9;
  kit.box('stone', 0, 0.02, 0, W + 0.2, 0.3, D + 0.3, color(0x9a9791));
  kit.box('boardV', 0, 1.25, -D / 2, W, 2.3, 0.09, dark);
  kit.box('boardV', W / 2 - 0.05, 1.25, 0, 0.09, 2.3, D, dark);
  kit.box('brick', -W / 2 - 0.05, 1.3, 0, 0.34, 2.5, D + 0.25, color(0x9d4a35));
  kit.box('boardV', W / 2 - 0.55, 1.25, D / 2, 1.0, 2.3, 0.07, dark);
  kit.box('boardV', -W / 2 + 0.52, 1.25, D / 2, 0.9, 2.3, 0.07, dark);
  const roofTilt = new THREE.Euler(0, 0, -0.10);
  kit.box('paint', 0, 2.62, 0.12, W + 1.3, 0.13, D + 1.0, color(0x7c241f), { tilt: roofTilt, skipBottom: false });
  kit.grid('snow', 16, 8, (u, v) => {
    const a = (u - 0.5) * (W + 1.34);
    const b = (v - 0.5) * (D + 1.04);
    const e = Math.min(1, Math.min(u, 1 - u) * 12) * Math.min(1, Math.min(v, 1 - v) * 7);
    return v3(a, 2.66 - a * 0.1 + 0.30 * Math.sqrt(e) * (0.9 + 0.2 * valueNoise(a, b)), 0.12 - b);
  }, SNOW);
  kit.box('paint', 0.1, 0.62, -D / 2 + 0.32, 2.9, 0.06, 0.40, color(0xb08a3c), { skipBottom: false });
  for (const s of [-1, 1]) kit.box('paint', 0.1 + s * 1.2, 0.36, -D / 2 + 0.32, 0.08, 0.5, 0.36, color(0x5f4a2a));
  addSign(signTexture(['HÄRMAKÜLA'], { w: 640, h: 128, background: '#8d1f1c', ink: '#f4ead2', border: false, font: '800 92px "Overpass", Arial, sans-serif' }), kit, 0.4, 2.36, D / 2 + 0.28, 2.0, 0.36);
  kit.blob('glow', 0.2, 2.24, -0.1, 0.09, 0.05, 0.09, new THREE.Color(8, 6, 3.6), 8);
  const p = kit.toWorld(0.2, 2.18, -0.1);
  lights.add({ position: p.toArray(), color: [7.5, 5.2, 2.7], radius: 9, direction: kit.directionToWorld(0, -1, 0.35).toArray(), cosOuter: -0.1, cosInner: 0.5 });
  obstacles.push({ box: true, x, z, yaw: Math.atan2(-nx, -nz), hx: W / 2 + 0.2, hz: D / 2 + 0.15, kind: 'house' });
  const sx = hit.x + nx * 4.7 + hit.tx * 4;
  const sz = hit.z + nz * 4.7 + hit.tz * 4;
  roadSign(kit, addSign, sx, sz, -hit.tx, -hit.tz, busStopCanvas(), 0.56, 0.79, 2.35);
  Object.assign(busStop, { direction: side, tx: hit.tx, tz: hit.tz, facing: Math.atan2(-nx, -nz), queue: { x: hit.x + nx * 5.1 + hit.tx * 6.9, z: hit.z + nz * 5.1 + hit.tz * 6.9 } });
  return buildLampOpposite(kit, lights, busStop);
}

// Shines across the road into the face of whoever waits.
function buildLampOpposite(kit, lights, { queue, facing }) {
  const px = queue.x + Math.sin(facing) * 10.1;
  const pz = queue.z + Math.cos(facing) * 10.1;
  kit.setFrame(px, groundHeight(px, pz), pz, facing + Math.PI);
  kit.cylinder('pole', v3(0, -0.6, 0), v3(0, 5.3, 0), 0.115, 0.080, 9, wood);
  kit.blob('snow', 0, 5.32, 0, 0.10, 0.07, 0.10, SNOW, 8);
  kit.mound(0, 0, 0.65, 0.15);
  obstacles.push({ x: px, z: pz, r: 0.14, kind: 'pole' });
  return hangStreetLamp(kit, lights, { top: 5.1, power: 0.80, towards: [0, -0.8, 0.6] });
}

function buildMailbox(kit, house) {
  const { x, z, tx, tz, road } = house.gate;
  const side = Math.sign((house.x - x) * -tz + (house.z - z) * tx) || 1;
  const out = road.halfWidth + 1.8;
  const mx = x - tz * side * out + tx * 3.2;
  const mz = z + tx * side * out + tz * 3.2;
  if (roadEdge(mx, mz) < 0.8) return;
  kit.setFrame(mx, groundHeight(mx, mz), mz, Math.atan2(tz * side, -tx * side));
  const tint = color([0x2f6b47, 0x2c4f7c, 0x8c2f24][Math.abs(Math.round(house.x)) % 3]);
  kit.mound(0, 0, 0.45, 0.10);
  breakable(kit, { kind: 'mailbox', house }, () => {
    kit.box('paint', 0, 0.45, 0, 0.09, 1.3, 0.09, wood);
    kit.asOneBit(() => {
      kit.box('paint', 0, 1.22, 0.02, 0.36, 0.42, 0.22, tint, { skipBottom: false });
      kit.box('paint', 0, 1.30, 0.135, 0.24, 0.03, 0.01, color(0x111111));
      kit.blob('snow', 0, 1.44, 0.02, 0.21, 0.11, 0.15, SNOW, 9);
    });
    solidPost(kit, 0, 0, 0.17);
  });
}

// The ring and the post. What moves belongs to the story of the wells.
function buildWell(kit, { x, z, yaw }) {
  kit.setFrame(x, groundHeight(x, z), z, yaw);
  const ring = (from, to) => (u, v) => {
    const turn = u * Math.PI * 2;
    const [[r0, y0], [r1, y1]] = [from, to];
    const r = r0 + (r1 - r0) * v;
    return v3(Math.cos(turn) * r, y0 + (y1 - y0) * v, Math.sin(turn) * r);
  };
  kit.cylinder('stone', v3(0, -0.2, 0), v3(0, 0.82, 0), 0.72, 0.68, 18, color(0xb4b0a8), { caps: false });
  kit.grid('stone', 24, 3, ring([0.56, 0.86], [0.56, -0.2]), color(0x4a4744), { flip: true });
  kit.cylinder('paint', v3(0, 0.82, 0), v3(0, 0.90, 0), 0.76, 0.76, 24, wood, { caps: false });
  kit.grid('paint', 24, 1, ring([0.56, 0.90], [0.76, 0.90]), wood);
  kit.grid('snow', 40, 6, (u, v) => {
    const turn = u * Math.PI * 2;
    const across = 0.60 + 0.16 * v;
    const lumps = 0.055 + 0.030 * Math.sin(turn * 3 + x) + 0.014 * Math.sin(turn * 8 + z);
    return v3(Math.cos(turn) * across, 0.895 + Math.sin(v * Math.PI) * Math.max(0.012, lumps), Math.sin(turn) * across);
  }, SNOW);
  for (const s of [-1, 1]) kit.cylinder('pole', v3(-2.5, -0.3, s * 0.13), v3(-2.5, 3.3, s * 0.10), 0.09, 0.07, 7, wood);
  solidPost(kit, 0, 0, 0.8, 'house');
  solidPost(kit, -2.5, 0, 0.22);
  solidPost(kit, -4.8, 0, 0.2);
}

function buildBales(kit, random) {
  for (const [x, z] of [[132, 226], [135.5, 229], [139, 227.5], [46, 214], [49, 217], [150, 222], [62, 158], [66, 156], [-92, 116], [-88, 118]]) {
    if (roadEdge(x, z) < 1.5) continue;
    const y = groundHeight(x, z);
    kit.setFrame(x, y, z, random() * 3);
    kit.cylinder('snow', v3(-0.6, 0.52, 0), v3(0.6, 0.52, 0), 0.64, 0.64, 18, color(0xe2e6e8));
    kit.blob('snow', 0, 1.10, 0, 0.62, 0.17, 0.42, SNOW, 12);
    solidBox(kit, 0, 0, 0.62, 0.66, 'soft');
  }
}

export function modelSnowman(kit) {
  kit.mound(0, 0, 0.95, 0.12);
  kit.blob('snow', 0, 0.38, 0, 0.50, 0.46, 0.50, SNOW, 26);
  kit.blob('snow', 0.02, 1.02, 0, 0.36, 0.33, 0.36, SNOW, 24);
  kit.blob('snow', 0, 1.50, 0, 0.24, 0.23, 0.24, SNOW, 22);
  kit.cylinder('paint', v3(0, 1.49, 0.21), v3(0.02, 1.46, 0.50), 0.032, 0.004, 7, color(0xd8691e));
  for (const s of [-1, 1]) kit.blob('paint', s * 0.085, 1.56, 0.215, 0.022, 0.024, 0.016, color(0x111111), 6);
  for (const h of [0.95, 1.1, 1.22]) kit.blob('paint', 0.01, h, 0.345, 0.022, 0.022, 0.015, color(0x111111), 6);
  kit.cylinder('paint', v3(0.3, 1.1, 0), v3(0.86, 1.42, 0.08), 0.018, 0.009, 5, color(0x3d2f25));
  kit.cylinder('paint', v3(-0.3, 1.1, 0), v3(-0.82, 1.30, 0.14), 0.018, 0.009, 5, color(0x3d2f25));
  kit.cylinder('paint', v3(0, 1.66, -0.01), v3(0.01, 1.92, -0.05), 0.17, 0.13, 12, color(0x35506f));
  kit.cylinder('paint', v3(0, 1.655, -0.01), v3(0, 1.70, -0.01), 0.20, 0.19, 12, color(0xd8d8d8));
  const wool = color(0xa2342a);
  kit.grid('paint', 28, 8, (u, v) => {
    const around = u * Math.PI * 2;
    const tube = v * Math.PI * 2;
    const r = 0.225 + 0.045 * Math.cos(tube);
    return v3(Math.cos(around) * r, 1.315 + 0.042 * Math.sin(tube) + 0.012 * Math.sin(around * 2), Math.sin(around) * r);
  }, wool, { flip: true });
  kit.grid('paint', 3, 12, (u, v) => {
    const y = 1.33 - 0.42 * v;
    const drop = clamp((y - 1.02) / 0.33, -0.95, 0.95);
    const out = Math.max(0.37 * Math.sqrt(1 - drop * drop), 0.255) + 0.022;
    const around = 0.40 + (u - 0.5) * 0.27 + v * 0.08;
    return v3(Math.sin(around) * out, y, Math.cos(around) * out);
  }, wool, { flip: true });
}

function buildKicksled(kit, x, z, yaw) {
  kit.setFrame(x, groundHeight(x, z), z, yaw);
  const steel = color(0x40444a);
  const birch = color(0xb48a55);
  for (const s of [-1, 1]) {
    kit.box('metal', s * 0.19, 0.03, 0.2, 0.012, 0.03, 1.9, steel, { skipBottom: false });
    kit.cylinder('metal', v3(s * 0.19, 0.03, 1.15), v3(s * 0.17, 0.26, 1.33), 0.01, 0.01, 5, steel);
    kit.cylinder('paint', v3(s * 0.19, 0.04, 0.12), v3(s * 0.21, 0.95, -0.08), 0.017, 0.017, 6, birch);
    kit.cylinder('paint', v3(s * 0.19, 0.04, 0.80), v3(s * 0.17, 0.42, 0.72), 0.015, 0.015, 6, birch);
  }
  kit.cylinder('paint', v3(-0.28, 0.95, -0.08), v3(0.28, 0.95, -0.08), 0.017, 0.017, 6, birch);
  for (let i = 0; i < 4; i++) kit.box('paint', 0, 0.42, 0.30 + i * 0.12, 0.40, 0.02, 0.085, color(0xa2342a), { skipBottom: false });
  for (const h of [0.55, 0.70]) kit.box('paint', 0, h, 0.02, 0.38, 0.06, 0.018, color(0xa2342a), { skipBottom: false });
  solidBox(kit, 0, 0.25, 0.28, 0.95, 'soft');
}

function buildLakeside(scene, kit, lights, resolution) {
  const y = LAKE.level;
  kit.setFrame(171, y, 51, Math.atan2(-8, -1));
  for (let i = 0; i < 16; i++) kit.box('paint', 0, 0.42, i * 0.34 - 2.2, 1.35, 0.05, 0.30, color(0x6e6152).multiplyScalar(0.9 + 0.2 * Math.sin(i * 5)), { skipBottom: false });
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) kit.cylinder('paint', v3(s * 0.58, -0.8, i * 1.7 - 2.1), v3(s * 0.58, 0.62, i * 1.7 - 2.1), 0.065, 0.06, 7, wood);
  kit.grid('snow', 5, 20, (u, v) => v3((u - 0.5) * 1.3, 0.46 + 0.10 * Math.sqrt(Math.max(0, 1 - (u * 2 - 1) ** 2)) * (0.8 + 0.4 * valueNoise(u * 4, v * 9)), 3.2 - v * 5.5), SNOW);
  solidBox(kit, 0, 0.35, 0.72, 2.8);
  kit.setFrame(RINK.x, y, RINK.z, -RINK.yaw);
  for (const s of [-1, 1]) {
    const gz = 0;
    const gx = s * (RINK.rx - 1.6);
    for (const p of [-0.9, 0.9]) kit.cylinder('paint', v3(gx, 0, gz + p), v3(gx, 1.15, gz + p), 0.035, 0.035, 7, color(0xb5281f));
    kit.cylinder('paint', v3(gx, 1.15, gz - 0.9), v3(gx, 1.15, gz + 0.9), 0.035, 0.035, 7, color(0xb5281f));
    kit.cylinder('paint', v3(gx + s * 0.7, 0.05, gz - 0.9), v3(gx + s * 0.7, 0.05, gz + 0.9), 0.025, 0.025, 6, color(0xb5281f));
    for (const p of [-0.9, 0.9]) kit.cylinder('paint', v3(gx, 1.15, gz + p), v3(gx + s * 0.7, 0.05, gz + p), 0.022, 0.022, 6, color(0xb5281f));
    solidBox(kit, gx + s * 0.35, gz, 0.39, 0.94, 'soft');
  }
  const cable = new WireSet(0.014);
  const poles = [[-RINK.rx - 1.2, -RINK.rz - 1.2], [RINK.rx + 1.2, -RINK.rz - 1.2], [RINK.rx + 1.2, RINK.rz + 1.2], [-RINK.rx - 1.2, RINK.rz + 1.2]];
  for (const [px, pz] of poles) {
    kit.cylinder('pole', v3(px, -0.5, pz), v3(px, 3.9, pz), 0.07, 0.05, 7, wood);
    solidPost(kit, px, pz, 0.12);
  }
  for (let e = 0; e < 4; e++) {
    const a = poles[e];
    const b = poles[(e + 1) % 4];
    const count = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.25);
    let previous = null;
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const p = v3(a[0] + (b[0] - a[0]) * t, 3.85 - 1.15 * 4 * t * (1 - t) * (count / 24), a[1] + (b[1] - a[1]) * t);
      const at = kit.toWorld(p.x, p.y, p.z);
      if (previous) cable.span(previous, at, 0, 1);
      previous = at;
      if (i === 0 || i === count) continue;
      kit.cylinder('paint', v3(p.x, p.y - 0.045, p.z), v3(p.x, p.y + 0.012, p.z), 0.014, 0.014, 6, color(0x101010));
      kit.blob('glow', p.x, p.y - 0.075, p.z, 0.031, 0.042, 0.031, new THREE.Color(14, 8.6, 3.7), 8);
    }
    const w = kit.toWorld((a[0] + b[0]) / 2, 2.9, (a[1] + b[1]) / 2);
    lights.add({ position: w.toArray(), color: [21, 12.6, 5.4], radius: 17 });
  }
  scene.add(cable.build(resolution));
}

function iceRoadCanvas() {
  const canvas = signTexture([''], { w: 512, h: 640, background: '#f4f4f0', border: false });
  const ctx = canvas.getContext('2d');
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#111';
  ctx.strokeRect(12, 12, 488, 616);
  const write = (text, y, size, weight = 800) => {
    ctx.font = `${weight} ${size}px "Overpass", Arial, sans-serif`;
    ctx.fillText(text, 256, y);
  };
  ctx.textAlign = 'center';
  ctx.fillStyle = '#1c4f9c';
  ctx.fillRect(22, 22, 468, 112);
  ctx.fillStyle = '#fff';
  write('JÄÄTEE', 88, 78);
  for (const x of [148, 364]) {
    ctx.lineWidth = 20;
    ctx.strokeStyle = '#c4161c';
    ctx.beginPath();
    ctx.arc(x, 232, 74, 0, 7);
    ctx.stroke();
  }
  ctx.fillStyle = '#111';
  ctx.font = '800 50px "Overpass", Arial, sans-serif';
  ctx.fillText('2,5 t', 148, 236);
  ctx.beginPath();
  ctx.arc(364, 196, 17, 0, 7);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(334, 220, 60, 62, 16);
  ctx.fill();
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#f4f4f0';
  ctx.beginPath();
  ctx.moveTo(338, 222);
  ctx.lineTo(392, 280);
  ctx.stroke();
  ctx.strokeStyle = '#c4161c';
  ctx.lineWidth = 15;
  ctx.beginPath();
  ctx.moveTo(414, 182);
  ctx.lineTo(314, 282);
  ctx.stroke();
  ctx.fillStyle = '#111';
  write('10–25 või 40–70', 366, 54);
  write('km/h', 420, 38, 700);
  ctx.fillRect(40, 456, 432, 5);
  ctx.beginPath();
  ctx.ellipse(206, 518, 116, 25, 0, 0, 7);
  ctx.moveTo(300, 518);
  ctx.lineTo(358, 486);
  ctx.lineTo(358, 550);
  ctx.fill();
  ctx.fillStyle = '#f4f4f0';
  ctx.fillRect(112, 511, 22, 5);
  ctx.fillStyle = '#111';
  ctx.font = '800 44px "Overpass", Arial, sans-serif';
  ctx.fillText('zzz', 418, 522);
  write('Haug magab', 586, 42, 700);
  return canvas;
}

// Spruce tops mark the lane, so nobody loses it in a snowstorm.
function buildIceRoad(kit, addSign, vegetation) {
  const last = iceRoad.samples.length - 1;
  for (let i = 9, order = 0; i < last - 6; i += 11, order++) {
    const { x, z, tx, tz } = roadPoint(iceRoad, i);
    for (const side of [-1, 1]) {
      const out = side * (ICE_ROAD_HALF_WIDTH + 1.0 + 0.15 * Math.sin(i * 3 + side));
      const at = { x: x - tz * out, z: z + tx * out };
      vegetation.place('spruce', (order + (side > 0 ? 1 : 0)) % 3, at.x, at.z, 0.125 + 0.022 * Math.sin(i * 5.3 + side * 2));
      obstacles.push({ ...at, r: 0.28, kind: 'brush' });
    }
  }
  const board = iceRoadCanvas();
  for (const [index, onwards] of [[5, 1], [last - 5, -1]]) {
    const { x, z, tx, tz } = roadPoint(iceRoad, index);
    const out = onwards * (ICE_ROAD_HALF_WIDTH + 1.5);
    roadSign(kit, addSign, x - tz * out, z + tx * out, -tx * onwards, -tz * onwards, board, 1.28, 1.6, 1.75);
  }
}

function deliveryTreeSpot(house) {
  const { gate } = house;
  const side = Math.sign((house.x - gate.x) * -gate.tz + (house.z - gate.z) * gate.tx) || 1;
  const inward = { x: -gate.tz * side, z: gate.tx * side };
  for (const along of [-5.2, 5.2, -7, 7, -3.8, 3.8, -9, 9]) {
    for (const deep of [5.8, 7, 4.8]) {
      const x = gate.x + gate.tx * along + inward.x * (gate.road.halfWidth + deep);
      const z = gate.z + gate.tz * along + inward.z * (gate.road.halfWidth + deep);
      if (roadEdge(x, z) > 2.2 && isClearOfHouses(x, z, 2.1) && lakeDistance(x, z) > 2) return { x, z };
    }
  }
  return { x: house.x + house.front.x * 7, z: house.z + house.front.z * 7 };
}

export function reserveDeliveryTrees() {
  for (const house of deliveries) {
    house.tree = deliveryTreeSpot(house);
    house.tree.facing = Math.atan2(house.gate.x - house.tree.x, house.gate.z - house.tree.z);
    obstacles.push({ x: house.tree.x, z: house.tree.z, r: 0.4, kind: 'tree' });
  }
}

function lightString(ends, height) {
  const turns = 8;
  const steps = 150;
  const free = new Set(ends);
  const string = [];
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    const h = height * (0.94 - 0.80 * t ** 0.82);
    const angle = t * turns * Math.PI * 2;
    let best = null;
    let bestMiss = 0.5;
    for (const p of free) {
      const turn = Math.atan2(p.z, p.x) - angle;
      const miss = Math.abs(p.y - h) + Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) * Math.hypot(p.x, p.z) * 0.8;
      if (miss < bestMiss) {
        bestMiss = miss;
        best = p;
      }
    }
    if (!best) continue;
    free.delete(best);
    string.push(best);
  }
  return string;
}

const groupGlowVertex = /* glsl */ `
attribute vec3 bulb; varying vec3 vGlow; varying vec3 vFacing; uniform float uGroupLevel[${MAX_GROUPS}];
void main() {
  float level = uGroupLevel[int(bulb.x)];
  float on = smoothstep(bulb.y * 0.8, bulb.y * 0.8 + 0.2, level);
  vec4 centre = viewMatrix * vec4(instanceMatrix[3].xyz, 1.0);
  float grow = max(1.0, -centre.z * GROW);
  vGlow = vec3(1.0, 0.63, 0.27) * bulb.z * (UNLIT + on) / (grow * grow * 0.6 + 0.4);
  vFacing = normalize((viewMatrix * instanceMatrix * vec4(normal, 0.0)).xyz);
  vec3 offset = (viewMatrix * instanceMatrix * vec4(position, 0.0)).xyz;
  gl_Position = projectionMatrix * vec4(centre.xyz + offset * grow * max(on, SHOWN_OFF), 1.0);
}`;

function groupGlowMaterial(defines) {
  return new THREE.ShaderMaterial({
    defines, uniforms: { uGroupLevel: shared.uGroupLevel }, vertexShader: groupGlowVertex,
    fragmentShader: 'varying vec3 vGlow; varying vec3 vFacing; void main() { float core = CORE * pow(max(vFacing.z, 0.0), 4.0); gl_FragColor = vec4(vGlow * (0.5 + core) + vGlow.r * vec3(0.0, 0.18, 0.30) * core, 1.0); }',
  });
}

function treeStar() {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.055 : 0.135;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  return new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.018, bevelSegments: 1 }).center();
}

function buildDeliveryTrees(scene, lights, vegetation, resolution) {
  const random = makeRandom(88);
  const cable = new WireSet(0.009);
  const bulbs = [];
  const stars = [];
  const treeHeight = 5 * DELIVERY_TREE_SCALE;
  const string = lightString(vegetation.models.spruce[3].userData.branchEnds.map((p) => p.clone().multiplyScalar(DELIVERY_TREE_SCALE)), treeHeight);
  deliveries.forEach((house, group) => {
    const { x, z, facing } = house.tree;
    const foot = v3(x, groundHeight(x, z) - 0.06, z);
    vegetation.place('spruce', 3, x, z, DELIVERY_TREE_SCALE, { yaw: 0 });
    string.forEach((p, i) => {
      const at = p.clone().add(foot);
      bulbs.push({ matrix: new THREE.Matrix4().setPosition(at), data: [group, i / string.length, random.range(5, 13)] });
      const next = string[i + 1];
      if (next && next.distanceTo(p) < 1.1) cable.span(at, next.clone().add(foot), 0.05, 4);
    });
    const top = foot.clone().add(v3(0, treeHeight * 1.022 + 0.09, 0));
    for (const quarter of [0, Math.PI / 2]) stars.push({ matrix: new THREE.Matrix4().makeRotationY(facing + quarter).setPosition(top), data: [group, 0, 2.6] });
    for (const [h, share] of [[0.9, 0.42], [2.4, 0.36], [3.9, 0.30]]) lights.add({ position: [x, foot.y + h, z], color: [13, 7.6, 3.2].map((c) => c * share), radius: 17, group, softness: 1.4 });
    shared.uGroupLevel.value[group] = 0;
  });
  const sphere = new THREE.SphereGeometry(0.0165, 8, 6);
  for (const [geometry, material, items] of [
    [sphere, groupGlowMaterial({ GROW: '0.075', UNLIT: '0.0', SHOWN_OFF: '0.0', CORE: '1.6' }), bulbs],
    [treeStar(), groupGlowMaterial({ GROW: '0.0', UNLIT: '0.012', SHOWN_OFF: '1.0', CORE: '0.5' }), stars],
  ]) {
    geometry.setAttribute('bulb', new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap((item) => item.data)), 3));
    const mesh = new THREE.InstancedMesh(geometry, material, items.length);
    items.forEach((item, i) => mesh.setMatrixAt(i, item.matrix));
    mesh.frustumCulled = false;
    mesh.layers.set(1);
    scene.add(mesh);
  }
  scene.add(cable.build(resolution));
}

export function buildProps(scene, kit, lights, vegetation, addSign, resolution) {
  const random = makeRandom(31337);
  const [main, west, lakeLane] = roads;
  const wires = new WireSet();
  const lampHeads = [];
  buildPowerLine(kit, lights, wires, { road: main, from: 44, to: 420, spacing: 35, side: 1, lampEvery: 1, led: [6] }, lampHeads);
  buildPowerLine(kit, lights, wires, { road: west, from: 14, to: 322, spacing: 38, side: 1, lampEvery: 2, led: [] }, lampHeads);
  buildPowerLine(kit, lights, wires, { road: lakeLane, from: 26, to: 70, spacing: 36, side: -1, lampEvery: 2, led: [] }, lampHeads);
  const mainLength = main.samples.length;
  buildPowerLine(kit, lights, wires, { road: main, from: mainLength - 58, to: mainLength - 20, spacing: 36, side: -1, lampEvery: 2, led: [] }, lampHeads);
  const shoreIndex = main.samples.reduce((best, s, i) => (Math.hypot(s.x - 206, s.z - 50) < Math.hypot(main.samples[best].x - 206, main.samples[best].z - 50) ? i : best), 0);
  buildPowerLine(kit, lights, wires, { road: main, from: shoreIndex - 8, to: shoreIndex + 20, spacing: 36, side: -1, lampEvery: 1, led: [] }, lampHeads);
  scene.add(wires.build(resolution));

  lampHeads.push(buildBusStop(kit, lights, addSign));

  const entry = roadPoint(main, 22);
  roadSign(kit, addSign, entry.x - entry.tz * 5.4, entry.z + entry.tx * 5.4, -entry.tx, -entry.tz, signTexture(['HÄRMAKÜLA'], { w: 1024, h: 230, font: '700 138px "Overpass", "Helvetica Neue", Arial, sans-serif' }), 2.5, 0.56, 1.75);
  const northIndex = main.samples.reduce((best, s, i) => (Math.hypot(s.x - 62, s.z + 163) < Math.hypot(main.samples[best].x - 62, main.samples[best].z + 163) ? i : best), 0);
  const north = roadPoint(main, northIndex);
  roadSign(kit, addSign, north.x + north.tz * 5.4, north.z - north.tx * 5.4, north.tx, north.tz, signTexture(['HÄRMAKÜLA'], { w: 1024, h: 230, font: '700 138px "Overpass", "Helvetica Neue", Arial, sans-serif' }), 2.5, 0.56, 1.75);

  const fenceStyles = { kuuse: 'picket', kase: 'picket', tamme: 'rail', saare: 'picket', nurme: 'stone', mae: 'hedge', poldu: 'rail', oja: 'picket', kuur: 'rail', pihla: 'picket', lepa: 'stone', soo: 'rail', kivi: 'stone', vana: 'rail', lounatalu: 'picket', jarve: 'rail', metsa: 'rail', ait: 'rail' };
  for (const house of houses) {
    const style = fenceStyles[house.id];
    if (style === 'hedge') buildHedge(vegetation, house, random);
    else if (style) buildFence(kit, house, style, random);
    if (['farm', 'cottage'].includes(house.type)) buildMailbox(kit, house);
  }

  for (const well of WELLS) buildWell(kit, well);
  buildBales(kit, random);
  buildKicksled(kit, -27.6, 11.5, 1.5);
  buildLakeside(scene, kit, lights, resolution);
  buildIceHole(scene, kit, lights, vegetation, addSign);
  buildIceRoad(kit, addSign, vegetation);
  for (const place of restPlaces) buildRestPlace(kit, addSign, place);
  buildDeliveryTrees(scene, lights, vegetation, resolution);
  return { lampHeads };
}
