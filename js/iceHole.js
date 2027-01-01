import * as THREE from 'three';
import { LAKE, ICE_HOLE, besideIceHole, saunaPath, groundHeight } from './layout.js';
import { villageMaterial } from './lighting.js';
import { solidBox, solidPost } from './colliders.js';
import { SNOW, signTexture, color, v3 } from './houseParts.js';
import { valueNoise } from './util.js';

const { halfWidth, halfLength, jettyStart, jettyHalfWidth } = ICE_HOLE;
const DECK = ICE_HOLE.deck - LAKE.level;
const WATERLINE = ICE_HOLE.water - LAKE.level;
const ICE = color(0xc6d6da);
const PLANK = color(0x857462);
const POST = color(0x5d5146);
const LINEN = color(0xcfc8ba);
const LINEN_STRIPE = color(0x9c2a22);
const RUNG_SPACING = 0.27;
const ICE_LANTERNS = [[25, 1], [41, -1], [57, 1], [73, -1]];

const uSplash = { value: new THREE.Vector2(99, 0) };

export const waterMaterial = villageMaterial({ color: 0xffffff, roughness: 0.06 }, {
  wrap: 0,
  uniforms: { uSplash },
  fragmentPars: `
uniform vec2 uSplash;
float ripple(vec2 p) {
  float lapping = 0.004 * (sin(p.x * 5.0 + uTime * 1.3) + sin(p.y * 6.3 - uTime * 1.1) + sin((p.x + p.y) * 8.7 + uTime * 1.9));
  float reach = length(p);
  float rings = sin(reach * 15.0 - uSplash.x * 11.0) * exp(-uSplash.x * 0.75) * smoothstep(uSplash.x * 2.6 + 0.2, uSplash.x * 2.6 - 0.4, reach);
  return lapping + 0.035 * uSplash.y * rings;
}`,
  fragmentColor: 'diffuseColor.rgb = vec3(0.010, 0.021, 0.027);',
  fragmentSurface: `
{
  vec2 p = vWorldPoint.xz - vec2(${ICE_HOLE.x.toFixed(2)}, ${ICE_HOLE.z.toFixed(2)});
  float here = ripple(p);
  vec3 worldN = normalize(vec3(here - ripple(p + vec2(0.02, 0.0)), 0.02, here - ripple(p + vec2(0.0, 0.02))));
  normal = normalize((viewMatrix * vec4(worldN, 0.0)).xyz);
}`,
});

export function stirWater(strength) {
  uSplash.value.set(0, strength);
}

export function calmWater(dt) {
  uSplash.value.x += dt;
}

function rim(turn, spread) {
  const corner = (value) => Math.sign(value) * Math.abs(value) ** 0.28;
  return [corner(Math.cos(turn)) * (halfWidth + spread), corner(Math.sin(turn)) * (halfLength + spread)];
}

function sawnEdge(kit) {
  kit.grid('ice', 72, 3, (u, v) => {
    const [x, z] = rim(u * Math.PI * 2, -0.02 + 0.015 * Math.sin(u * Math.PI * 28));
    return v3(x, WATERLINE - 0.25 + v * 0.46, z);
  }, ICE);
  kit.grid('snow', 72, 10, (u, v) => {
    const turn = u * Math.PI * 2;
    const [x, z] = rim(turn, v * 1.0);
    const lumps = 0.7 + 0.5 * valueNoise(Math.cos(turn) * 4 + 9, Math.sin(turn) * 4 + v * 3 + 9);
    return v3(x, 0.05 + 0.11 * Math.sin(Math.min(1, v * 1.3) * Math.PI) * lumps - 0.30 * v ** 3, z);
  }, SNOW);
  for (const [x, z, size, turn, lean] of [[1.62, 0.7, 0.40, 0.4, 0.15], [1.78, 0.18, 0.34, 1.2, -0.2], [1.58, 0.42, 0.30, 2.2, 0.5]]) {
    kit.box('ice', x, 0.02 + size * 0.42 + (lean > 0.4 ? 0.28 : 0), z, size * 1.3, size * 0.62, size, ICE, { tilt: new THREE.Euler(lean, turn, lean * 0.6), skipBottom: false });
  }
}

function jetty(kit) {
  const end = -halfLength - 0.04;
  const planks = Math.floor((end - jettyStart) / 0.2);
  for (let i = 0; i < planks; i++) {
    const worn = 0.86 + 0.2 * valueNoise(i * 3.7, 2);
    kit.box('paint', 0.02 * Math.sin(i * 7), DECK - 0.025, jettyStart + 0.1 + i * 0.2, jettyHalfWidth * 2, 0.05, 0.176, PLANK.clone().multiplyScalar(worn), { skipBottom: false });
  }
  for (const s of [-1, 1]) {
    kit.box('paint', s * (jettyHalfWidth - 0.12), DECK - 0.10, (jettyStart + end) / 2, 0.09, 0.11, end - jettyStart, POST, { skipBottom: false });
    for (const z of [jettyStart + 0.4, (jettyStart + end) / 2]) kit.cylinder('paint', v3(s * (jettyHalfWidth - 0.05), -0.5, z), v3(s * (jettyHalfWidth - 0.05), DECK + 0.03, z), 0.06, 0.055, 8, POST);
    kit.grid('snow', 3, 18, (u, v) => {
      const across = s * (jettyHalfWidth - 0.13 + (s > 0 ? u : 1 - u) * 0.15);
      return v3(across, DECK + 0.075 * Math.sin(u * Math.PI) * (0.5 + 0.7 * valueNoise(v * 14, s * 5 + 9)), end - 0.55 - v * (end - 0.6 - jettyStart));
    }, SNOW);
  }
}

function ladder(kit) {
  const top = v3(0, DECK + 0.78, -halfLength - 0.12);
  const lip = v3(0, DECK + 0.70, -halfLength + 0.06);
  const foot = v3(0, WATERLINE - 0.5, -halfLength + 0.16);
  const heel = v3(0, DECK, -halfLength - 0.22);
  for (const s of [-1, 1]) {
    const side = (p) => p.clone().setX(s * 0.30);
    for (const [from, to] of [[heel, top], [top, lip], [lip, foot]]) kit.cylinder('paint', side(from), side(to), 0.024, 0.024, 7, PLANK);
  }
  for (let y = WATERLINE - 0.1; y < DECK; y += RUNG_SPACING) {
    const z = foot.z + (lip.z - foot.z) * ((y - foot.y) / (lip.y - foot.y));
    kit.box('paint', 0, y, z, 0.58, 0.035, 0.07, PLANK, { skipBottom: false });
  }
}

function lanternPost(kit, lights, addSign) {
  const x = jettyHalfWidth + 0.12;
  const z = -halfLength - 0.75;
  kit.cylinder('paint', v3(x, -0.4, z), v3(x, 2.0, z), 0.05, 0.042, 8, POST);
  kit.box('paint', x - 0.16, 1.93, z, 0.36, 0.04, 0.04, POST, { skipBottom: false });
  const lamp = v3(x - 0.28, 1.70, z);
  kit.box('paint', lamp.x, lamp.y + 0.135, lamp.z, 0.17, 0.035, 0.17, color(0x1c1c1c), { skipBottom: false });
  kit.box('paint', lamp.x, lamp.y - 0.12, lamp.z, 0.15, 0.03, 0.15, color(0x1c1c1c), { skipBottom: false });
  for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) kit.box('paint', lamp.x + a * 0.062, lamp.y, lamp.z + b * 0.062, 0.014, 0.24, 0.014, color(0x1c1c1c));
  kit.blob('glow', lamp.x, lamp.y - 0.02, lamp.z, 0.034, 0.062, 0.034, new THREE.Color(13, 7.6, 3.0), 8);
  lights.add({ position: kit.toWorld(lamp.x, lamp.y - 0.05, lamp.z).toArray(), color: [6.4, 3.9, 1.6], radius: 11 });
  const board = signTexture(['VESI  +1°', 'ÕHK  −20°'], { w: 384, h: 224, background: '#cdbb98', ink: '#2b2018', border: false, font: '700 78px "Overpass", Arial, sans-serif' });
  kit.box('paint', x, 1.28, z - 0.055, 0.46, 0.30, 0.02, PLANK, { skipBottom: false });
  addSign(board, kit, x, 1.28, z - 0.068, 0.42, 0.25, Math.PI);
}

function towelRail(kit) {
  const x = -jettyHalfWidth - 0.1;
  const from = -halfLength - 0.5;
  for (const z of [from, from - 0.9]) kit.cylinder('paint', v3(x, -0.4, z), v3(x, 1.18, z), 0.034, 0.03, 7, POST);
  kit.cylinder('paint', v3(x, 1.14, from + 0.05), v3(x, 1.14, from - 0.95), 0.02, 0.02, 7, POST);
  const hang = (y0, y1, tint, out) => kit.grid('paint', 1, 12, (u, v) => {
    const y = y0 + (y1 - y0) * u;
    return v3(x + out + 0.012 * Math.sin(v * 17) * (1.16 - y) * 2.2, y, from - 0.2 - v * 0.44);
  }, tint, { flip: out < 0 });
  for (const out of [-0.026, 0.026]) {
    hang(0.50, 1.165, LINEN, out);
    for (const y of [0.56, 0.62]) hang(y, y + 0.028, LINEN_STRIPE, out * 1.16);
  }
}

// Water frozen in a bucket with a candle inside: the usual way to light a path to the sauna.
export function iceLantern(kit, lights, group) {
  kit.cylinder('glow', v3(0, -0.05, 0), v3(0, 0.15, 0), 0.115, 0.125, 14, new THREE.Color(1.15, 0.60, 0.26));
  kit.cylinder('glow', v3(0, 0.15, 0), v3(0, 0.27, 0), 0.125, 0.132, 14, new THREE.Color(0.55, 0.36, 0.24));
  kit.blob('glow', 0, 0.27, 0, 0.022, 0.045, 0.022, new THREE.Color(11, 6.2, 2.2), 7);
  lights.add({ position: kit.toWorld(0, 0.55, 0).toArray(), color: [3.0, 1.75, 0.70], radius: 7, group });
  solidPost(kit, 0, 0, 0.14, 'soft');
}

function iceLanterns(kit, lights) {
  for (const [index, side] of ICE_LANTERNS) {
    const here = saunaPath[index];
    const next = saunaPath[index + 1];
    const step = Math.hypot(next.x - here.x, next.z - here.z);
    const x = here.x + ((next.z - here.z) / step) * side * 0.85;
    const z = here.z - ((next.x - here.x) / step) * side * 0.85;
    kit.setFrame(x, groundHeight(x, z), z, index);
    iceLantern(kit, lights);
  }
}

export function buildIceHole(scene, kit, lights, vegetation, addSign) {
  kit.setFrame(ICE_HOLE.x, LAKE.level, ICE_HOLE.z, ICE_HOLE.yaw);
  sawnEdge(kit);
  jetty(kit);
  ladder(kit);
  lanternPost(kit, lights, addSign);
  towelRail(kit);
  const from = jettyStart - 0.1;
  const to = halfLength + 0.9;
  solidBox(kit, 0, (from + to) / 2, halfWidth + 0.8, (to - from) / 2);
  // Villagers mark open water with spruce tops, so nobody walks into it in the dark.
  [[-1.2, halfLength + 0.85], [1.45, halfLength + 0.55], [1.5, -halfLength - 0.25]].forEach(([across, along], i) => {
    const [x, z] = besideIceHole(across, along);
    vegetation.place('spruce', i, x, z, 0.095 + 0.012 * i, { y: LAKE.level + 0.05 });
  });
  iceLanterns(kit, lights);

  const water = new THREE.Mesh(new THREE.PlaneGeometry(halfWidth * 2 + 0.1, halfLength * 2 + 0.1).rotateX(-Math.PI / 2), waterMaterial);
  water.position.set(ICE_HOLE.x, ICE_HOLE.water, ICE_HOLE.z);
  water.rotation.y = ICE_HOLE.yaw;
  scene.add(water);
}
