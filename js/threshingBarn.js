import * as THREE from 'three';
import { solidBox, solidPost } from './colliders.js';
import { firelight } from './firelight.js';
import { color, crosswise, smokeSources, SNOW, v3, woodpile } from './houseParts.js';
import { THRESHING_BARN } from './layout.js';
import { stoneWall } from './smithyHouse.js';
import { clamp, fbm, lerp, makeRandom, smoothstep, valueNoise } from './util.js';

// The threshing floor lies at the end by the road, the kiln room behind it, and the chambers at the far end.
const { left: LEFT, right: RIGHT, half: HALF } = THRESHING_BARN.walls;
const FLOOR_ENDS = 4.3;
const CHAMBERS_FROM = 10;
const THICK = 0.24;
const GATE = { half: 1.9, height: 3.3, opensBy: 2.86 };
const WALL_TOP = 3.5;
const ROOF = { out: 1.0, eave: 2.42, overGate: 3.52, peak: 8.3, hip: 3.4, corner: 1.5, thick: 0.34, gablet: 1.15 };
const CEILING = 3.95;
const BEAMS = { xs: [-2.35, 2.35], height: 3.52, radius: 0.14 };
// Where the sheaves are handed up. Whoever sits on its edge has his head in the dark.
const HATCH = { left: 1.72, right: 3.35, near: 0.30, far: 1.72, top: 5.7 };
// The mouth of the kiln lies where one looks in through the door, past the man who talks.
const KILN = { door: { z: -1.35, half: 0.56, sill: 0.24, top: 1.95 }, x: 7.1, z: 0.72 };
export const CHAFF_HEAP = { x: 2.80, z: 2.15, high: 0.72, wide: 0.90 };
export const REHEPAPP_STANDS = { x: 3.05, z: 0.02 };
export const HAT_HOLE = { x: 2.62, z: 0.50 };
export const RYE_ON_FLOOR = { x: 1.25, z: -0.35 };
const LAMP = { x: 2.35, y: 2.95, z: -1.55 };

// Both between nothing and one.
const speckles = (x, y) => 0.5 + 0.5 * valueNoise(x, y);
const patches = (x, y) => 0.5 + 0.6 * fbm(x, y, 3);

const OLD_LOGS = color(0xa09687);
const SOOTY_LOGS = color(0x8f7658);
const OLD_BOARDS = color(0x7d7264);
const THATCH = color(0xa3967a);
const STRAW = color(0xe2bd72);
const EARTH = color(0xa88f6d);
const POLE = color(0x7a6a55);
const IRON = color(0x33302e);

const { litBy, plane, block } = firelight({ fire: v3(KILN.x - 0.95, 0.75, KILN.z), glow: [2.3, 1.05, 0.34], lantern: [0.10, 0.065, 0.035] });

// Round logs lie on each other, and where two walls meet, every second one sticks out.
function notches(kit, x, z, { outX = 0, outZ = 0, from = -0.4, to = 2.9 }) {
  let row = 0;
  for (let y = from; y < to; y += 0.25, row++) {
    const alongX = row % 2 === 0;
    const way = alongX ? outX : outZ;
    if (!way) continue;
    const at = v3(x, y + 0.125, z);
    const end = at.clone().add(alongX ? v3(way * 0.30, 0, 0) : v3(0, 0, way * 0.30));
    kit.cylinder('log', at, end, 0.125, 0.12, 7, OLD_LOGS);
  }
}

function logWall(kit, x0, x1, z0, z1, bottom, top) {
  kit.box('log', (x0 + x1) / 2, (bottom + top) / 2, (z0 + z1) / 2, x1 - x0, top - bottom, z1 - z0, OLD_LOGS);
}

// What one sees from the threshing floor is black from a hundred winters of smoke. A little of it still shows that it is wood.
function sootyWall(kit, from, to, bottom, top, inward) {
  const along = to.clone().sub(from);
  const at = (p, y) => p.clone().addScaledVector(inward, 0.012).setY(y);
  const faces = v3(0, 1, 0).cross(inward).dot(along) > 0;
  const [a, b] = faces ? [from, to] : [to, from];
  kit.quad('sootyLog', at(a, bottom), at(b, bottom), at(b, top), at(a, top), SOOTY_LOGS);
}

function walls(kit) {
  const [inL, inHalf] = [LEFT + THICK, HALF - THICK];
  const low = -0.5;
  logWall(kit, LEFT, inL, -HALF, HALF, low, WALL_TOP);
  for (const s of [-1, 1]) {
    const [z0, z1] = [Math.min(s * HALF, s * inHalf), Math.max(s * HALF, s * inHalf)];
    logWall(kit, inL, -GATE.half, z0, z1, low, WALL_TOP);
    logWall(kit, GATE.half, RIGHT, z0, z1, low, WALL_TOP);
    logWall(kit, -GATE.half, GATE.half, z0, z1, GATE.height, WALL_TOP);
    for (const e of [-1, 1]) kit.box('boardV', e * (GATE.half + 0.02), GATE.height / 2, s * (HALF - THICK / 2), 0.20, GATE.height, THICK + 0.14, OLD_BOARDS);
    kit.box('boardH', 0, GATE.height + 0.02, s * (HALF - THICK / 2), GATE.half * 2 + 0.7, 0.22, THICK + 0.16, OLD_BOARDS, { skipBottom: false });
  }
  logWall(kit, RIGHT - THICK, RIGHT, -HALF, HALF, low, WALL_TOP);

  for (const x of [LEFT, FLOOR_ENDS + THICK / 2, CHAMBERS_FROM, RIGHT]) {
    for (const s of [-1, 1]) notches(kit, x, s * (HALF - THICK / 2), { outX: x === LEFT ? -1 : x === RIGHT ? 1 : 0, outZ: s });
  }
}

function foundation(kit) {
  const random = makeRandom(1862);
  const stones = (from, to, outward) => stoneWall(kit, random, { from, to, bottom: -0.45, top: 0.14, outward, squareness: [0.5, 0.8] });
  for (const s of [-1, 1]) {
    stones(v3(LEFT, 0, s * HALF), v3(-GATE.half, 0, s * HALF), v3(0, 0, s));
    stones(v3(GATE.half, 0, s * HALF), v3(RIGHT, 0, s * HALF), v3(0, 0, s));
  }
  stones(v3(LEFT, 0, -HALF), v3(LEFT, 0, HALF), v3(-1, 0, 0));
  stones(v3(RIGHT, 0, -HALF), v3(RIGHT, 0, HALF), v3(1, 0, 0));
}

function sootyWalls(kit) {
  const [inL, inHalf, top] = [LEFT + THICK, HALF - THICK, WALL_TOP + 0.5];
  for (const s of [-1, 1]) {
    const inward = v3(0, 0, -s);
    sootyWall(kit, v3(inL, 0, s * inHalf), v3(-GATE.half, 0, s * inHalf), 0, top, inward);
    sootyWall(kit, v3(GATE.half, 0, s * inHalf), v3(FLOOR_ENDS, 0, s * inHalf), 0, top, inward);
    sootyWall(kit, v3(-GATE.half, 0, s * inHalf), v3(GATE.half, 0, s * inHalf), GATE.height, top, inward);
  }
  sootyWall(kit, v3(inL, 0, -inHalf), v3(inL, 0, inHalf), 0, top, v3(1, 0, 0));

  const { z, half, sill, top: lintel } = KILN.door;
  const inward = v3(-1, 0, 0);
  sootyWall(kit, v3(FLOOR_ENDS, 0, -inHalf), v3(FLOOR_ENDS, 0, z - half), 0, top, inward);
  sootyWall(kit, v3(FLOOR_ENDS, 0, z + half), v3(FLOOR_ENDS, 0, inHalf), 0, top, inward);
  sootyWall(kit, v3(FLOOR_ENDS, 0, z - half), v3(FLOOR_ENDS, 0, z + half), 0, sill, inward);
  sootyWall(kit, v3(FLOOR_ENDS, 0, z - half), v3(FLOOR_ENDS, 0, z + half), lintel, top, inward);
}

const RIDGE = [LEFT - ROOF.out + ROOF.hip + 1.1, RIGHT + ROOF.out - ROOF.hip - 1.1];
const ROUND = 120;

// Once round the eaves. The corners are as round as straw makes them.
function onEaves(u) {
  const [x0, x1, z1] = [LEFT - ROOF.out, RIGHT + ROOF.out, HALF + ROOF.out];
  const r = ROOF.corner;
  const sides = [x1 - x0 - 2 * r, z1 * 2 - 2 * r, x1 - x0 - 2 * r, z1 * 2 - 2 * r];
  const arc = (Math.PI / 2) * r;
  let along = u * (sides.reduce((a, b) => a + b, 0) + 4 * arc);
  const starts = [[x0 + r, z1, 0], [x1, z1 - r, 1], [x1 - r, -z1, 2], [x0, -z1 + r, 3]];
  const ways = [[1, 0], [0, -1], [-1, 0], [0, 1]];
  for (let side = 0; side < 4; side++) {
    const [x, z] = starts[side];
    const way = ways[side];
    if (along <= sides[side]) return { x: x + way[0] * along, z: z + way[1] * along };
    along -= sides[side];
    const end = [x + way[0] * sides[side], z + way[1] * sides[side]];
    const next = ways[(side + 1) % 4];
    if (along <= arc) {
      const turn = along / r;
      return { x: end[0] + way[0] * Math.sin(turn) * r + next[0] * (1 - Math.cos(turn)) * r, z: end[1] + way[1] * Math.sin(turn) * r + next[1] * (1 - Math.cos(turn)) * r };
    }
    along -= arc;
  }
  return { x: starts[0][0], z: starts[0][1] };
}

// Cut higher over the gates, for a load of sheaves to pass.
const eaveAt = (x, z) => lerp(ROOF.overGate, ROOF.eave, Math.abs(z) < HALF ? 1 : smoothstep(GATE.half * 0.75, GATE.half + 1.9, Math.abs(x)));

// up: 0 at the eaves, 1 at the ridge. lift: how far off the straw.
function onRoof(u, up, lift = 0) {
  const { x, z } = onEaves(u);
  const ridgeX = clamp(x, ...RIDGE);
  const eave = eaveAt(x, z);
  const sag = 0.16 * Math.sin(up * Math.PI);
  const settled = 0.10 * (speckles(x * 0.35 + 7, z * 0.35 + up * 2) - 0.5);
  const at = v3(lerp(x, ridgeX, up), lerp(eave, ROOF.peak, up) - sag + settled, lerp(z, 0, up));
  const outward = v3(x - ridgeX, 0, z).normalize();
  return at.addScaledVector(outward.multiplyScalar(0.72).add(v3(0, 0.69, 0)), lift);
}

function thatch(kit) {
  const rows = 20;
  const under = (u, inward, y) => {
    const { x, z } = onEaves(u);
    const ridgeX = clamp(x, ...RIDGE);
    const towards = v3(ridgeX - x, 0, -z).normalize();
    return v3(x, eaveAt(x, z) + y, z).addScaledVector(towards, inward);
  };
  const shade = (at) => THATCH.clone().multiplyScalar(0.72 + 0.5 * patches(at.x * 0.4 + 3, at.y * 0.5 + at.z * 0.4));
  const point = (u, v) => {
    const row = v * (rows + 3);
    if (row < 1) return under(u, lerp(ROOF.out + 0.1, 0.10, row), lerp(0.75, -0.02, row));
    if (row < 2) return under(u, 0.10 - 0.12 * (row - 1), -0.02 + 0.10 * (row - 1));
    if (row < 3) return onRoof(u, 0, lerp(0.06, ROOF.thick, row - 2));
    return onRoof(u, (row - 3) / rows, ROOF.thick);
  };
  kit.grid('thatch', ROUND, rows + 3, point, shade, { tiles: [22, 3] });
}

// Thin, and never whole: it slides off so steep a roof, and the straw comes through along the stalks.
function snowOnThatch(kit) {
  kit.grid('snow', ROUND * 2, 30, (u, v) => {
    const up = v * 0.97;
    const { x, z } = onEaves(u);
    const broad = patches(x * 0.21 + 11, z * 0.21 + up * 2.2 + 5);
    const stalks = speckles(x * 4.6 + 3, z * 4.6 + up * 3.5);
    const flecks = speckles(x * 2.1 + up * 17, z * 2.1 + up * 23 + 9);
    const held = broad * 0.62 + stalks * 0.22 + flecks * 0.20 - 0.22 * smoothstep(0.72, 1, up) - 0.06 * smoothstep(0.10, 0, up);
    return onRoof(u, up, ROOF.thick + lerp(-0.09, 0.055, smoothstep(0.38, 0.60, held)));
  }, SNOW);
}

// A little gable at each end of the ridge, and a hole in it for the smoke.
function gablets(kit) {
  for (const [x, s] of [[RIDGE[0], -1], [RIDGE[1], 1]]) {
    const end = x + s * ROOF.gablet;
    const drop = 1.5;
    const wide = drop * (HALF + ROOF.out) / (ROOF.peak - ROOF.eave);
    const top = ROOF.peak + ROOF.thick * 0.72;
    for (const side of [-1, 1]) {
      const [a, b, c, d] = [v3(x - s * 0.8, top, 0), v3(end, top, 0), v3(end, top - drop, side * wide), v3(x - s * 0.8, top - drop, side * wide)];
      const flip = s * side > 0;
      if (flip) kit.quad('thatch', d, c, b, a, THATCH); else kit.quad('thatch', a, b, c, d, THATCH);
      const [e, f] = [v3(end, top - 0.26, 0), v3(end, top - drop, side * (wide - 0.26))];
      if (flip) kit.quad('thatch', c, f, e, b, THATCH); else kit.quad('thatch', b, e, f, c, THATCH);
    }
    const hole = [v3(end - s * 0.22, top - drop, -wide), v3(end - s * 0.22, top - drop, wide), v3(end - s * 0.22, top - 0.1, 0)];
    kit.triangle('paint', ...(s > 0 ? [hole[1], hole[0], hole[2]] : hole), color(0x0b0908));
  }
  smokeSources.push(Object.assign(kit.toWorld(RIDGE[1] + ROOF.gablet + 0.2, ROOF.peak - 0.5, 0), { group: kit.lightGroup }));
}

// Crossed in pairs, so that the wind leaves the straw on the ridge alone.
function ridgePoles(kit) {
  const random = makeRandom(33);
  const top = ROOF.peak + ROOF.thick * 0.72;
  for (let x = RIDGE[0] - 0.7; x < RIDGE[1] + 0.8; x += 0.62) {
    for (const s of [-1, 1]) {
      const lean = random.range(-0.06, 0.06);
      kit.cylinder('boardH', v3(x + s * 0.05, top + 0.36 + lean, -s * 0.30), v3(x + s * 0.05 + lean, top - 1.0, s * 1.02), 0.045, 0.055, 6, POLE);
    }
  }
}

// Somebody used to live at the far end.
function chambers(kit) {
  for (const s of [-1, 1]) {
    const z = s * (HALF + 0.03);
    kit.box('boardV', 10.95, 0.98, z, 0.92, 1.80, 0.07, OLD_BOARDS);
    for (const x of [10.43, 11.47]) kit.box('boardV', x, 1.02, z, 0.13, 1.96, 0.12, OLD_LOGS);
    kit.box('boardH', 10.95, 1.98, z, 1.24, 0.14, 0.12, OLD_LOGS, { skipBottom: false });
    for (const y of [0.45, 1.5]) kit.box('metal', 10.72, y, s * (HALF + 0.075), 0.44, 0.045, 0.02, IRON);
    kit.box('boardV', 12.25, 1.32, z, 0.46, 0.50, 0.08, OLD_BOARDS, { skipBottom: false });
    kit.box('boardH', 12.25, 1.32, s * (HALF + 0.08), 0.52, 0.09, 0.03, OLD_LOGS, { skipBottom: false });
  }
}

function gateLeaves(kit) {
  for (const end of [-1, 1]) {
    for (const s of [-1, 1]) {
      const [width, height] = [GATE.half - 0.03, GATE.height - 0.22];
      const hinge = v3(s * (GATE.half + 0.10), 0, end * (HALF + 0.12));
      const yaw = end * s * GATE.opensBy;
      const at = (along, y, out) => hinge.clone().add(v3(-s * along, y, end * out).applyAxisAngle(v3(0, 1, 0), yaw));
      const put = (along, y, out, w, h, d, slant = 0, material = 'boardV') => { const p = at(along, y, out); kit.box(material, p.x, p.y, p.z, w, h, d, OLD_BOARDS, { tilt: new THREE.Euler(0, yaw, slant, 'YXZ'), skipBottom: false }); };
      put(width / 2, 0.12 + height / 2, 0, width, height, 0.055);
      for (const y of [0.55, height - 0.35]) put(width / 2, y, -0.05, width * 0.96, 0.17, 0.05, 0, 'boardH');
      put(width / 2, height / 2 + 0.1, -0.048, Math.hypot(width * 0.9, height - 0.9), 0.14, 0.04, s * Math.atan2(height - 0.9, width * 0.9), 'boardH');
    }
  }
}

// Trodden clay, and what the flails have left on it.
function floor(kit) {
  const [x0, x1, z] = [LEFT + THICK, FLOOR_ENDS, HALF];
  const strewn = (x, along) => smoothstep(0.42, 0.72, patches(x * 0.55 + 4, along * 0.55) + 0.22 * smoothstep(1.2, 3.4, Math.abs(x)));
  kit.grid('chaff', 26, 26, (u, v) => {
    const at = v3(lerp(x0, x1, u), 0.03, lerp(z, -z, v));
    return at;
  }, (at) => EARTH.clone().lerp(STRAW, 0.75 * strewn(at.x, at.z)).multiplyScalar(0.85 + 0.3 * speckles(at.x * 1.7, at.z * 1.7)), { uvScale: 5 });
  for (const s of [-1, 1]) {
    kit.cylinder('boardH', v3(-GATE.half - 0.1, -0.045, s * HALF), v3(GATE.half + 0.1, -0.045, s * HALF), 0.10, 0.10, 10, OLD_BOARDS);
    for (const e of [-1, 1]) kit.blob('paint', e * (GATE.half + 0.06), 0.0, s * (HALF + 0.02), 0.20, 0.13, 0.22, color(0x57534e), 9);
  }
}

// Untied, ears to the middle, for the flail. Cars have been over it, and it does the rye no harm.
function ryeOnFloor(kit) {
  const { x, z } = RYE_ON_FLOOR;
  const random = makeRandom(1881);
  for (let i = 0; i < 420; i++) {
    const row = i % 2 ? 1 : -1;
    const foot = v3(x + random.range(-0.85, 0.85), 0.035 + random() * 0.05, z + row * random.range(0.75, 1.05));
    const ear = v3(foot.x + random.range(-0.16, 0.16), 0.045 + random() * 0.06, z + row * random.range(-0.12, 0.18));
    const tint = STRAW.clone().multiplyScalar(random.range(0.6, 1.1));
    kit.cylinder('chaff', foot, ear, 0.008, 0.006, 3, tint, { caps: false });
    if (i % 3 === 0) kit.cylinder('chaff', ear, ear.clone().add(v3(random.range(-0.03, 0.03), 0.01, -row * 0.11)), 0.014, 0.004, 4, color(0xc8a050), { caps: false });
  }
}

function hatch(kit) {
  const { left, right, near, far, top } = HATCH;
  const dark = new THREE.Color(0.004, 0.003, 0.002);
  const side = (x0, z0, x1, z1) => kit.quad('glow', v3(x0, CEILING, z0), v3(x1, CEILING, z1), v3(x1, top, z1), v3(x0, top, z0), dark);
  side(left, far, left, near);
  side(right, near, right, far);
  side(left, near, right, near);
  side(right, far, left, far);
  kit.quad('glow', v3(left, top, near), v3(right, top, near), v3(right, top, far), v3(left, top, far), dark);
  const random = makeRandom(66);
  for (let i = 0; i < 46; i++) {
    const along = random();
    const at = [v3(left, CEILING, lerp(near, far, along)), v3(right, CEILING, lerp(near, far, along)), v3(lerp(left, right, along), CEILING, near), v3(lerp(left, right, along), CEILING, far)][i % 4];
    kit.cylinder('thatch', at, at.clone().add(v3(random.range(-0.12, 0.12), -random.range(0.12, 0.42), random.range(-0.12, 0.12))), 0.009, 0.003, 3, color(0xb89450), { caps: false });
  }
}

function roofFrame(kit) {
  const inHalf = HALF - THICK;
  for (const x of BEAMS.xs) kit.cylinder('chaff', v3(x, BEAMS.height, -inHalf), v3(x, BEAMS.height, inHalf), BEAMS.radius, BEAMS.radius, 9, SOOTY_LOGS, { caps: false });
  const ceiling = (x0, x1, z0, z1) => kit.quad('thatch', v3(x0, CEILING, z0), v3(x1, CEILING, z0), v3(x1, CEILING, z1), v3(x0, CEILING, z1), color(0x3d3122));
  const { left, right, near, far } = HATCH;
  ceiling(LEFT + THICK, left, -inHalf, inHalf);
  ceiling(right, FLOOR_ENDS, -inHalf, inHalf);
  ceiling(left, right, -inHalf, near);
  ceiling(left, right, far, inHalf);
  hatch(kit);
  const random = makeRandom(9);
  for (let z = -inHalf + 0.35; z < inHalf; z += 0.52) {
    const [from, to] = [random.range(-0.06, 0.06), random.range(-0.06, 0.06)];
    const pole = (x0, x1) => kit.cylinder('chaff', v3(x0, BEAMS.height + 0.20, z + from), v3(x1, BEAMS.height + 0.20, z + to), 0.055, 0.055, 6, SOOTY_LOGS);
    if (z < near || z > far) pole(LEFT + THICK, FLOOR_ENDS);
    else for (const ends of [[LEFT + THICK, left - 0.06], [right + 0.06, FLOOR_ENDS]]) pole(...ends);
  }
  for (let i = 0; i < 150; i++) {
    const at = v3(random.range(LEFT + 0.4, FLOOR_ENDS - 0.1), BEAMS.height + 0.18, random.range(-inHalf + 0.1, inHalf - 0.1));
    const long = random.range(0.10, 0.34);
    kit.cylinder('thatch', at, at.clone().add(v3(random.range(-0.10, 0.10), -long, random.range(-0.10, 0.10))), 0.009, 0.003, 3, color(0xb89450), { caps: false });
  }
}

function sheaf(kit, x, z, lean, turn, tall = 1.15) {
  const middle = v3(x, 0.03, z);
  const top = middle.clone().add(v3(Math.cos(turn) * lean, tall, Math.sin(turn) * lean));
  const tie = middle.clone().lerp(top, 0.52);
  kit.cylinder('thatch', middle, tie, 0.20, 0.105, 9, STRAW, { caps: false });
  kit.cylinder('thatch', tie, top, 0.11, 0.24, 9, color(0xd9b56a));
  kit.cylinder('thatch', tie.clone().add(v3(0, -0.03, 0)), tie.clone().add(v3(0, 0.04, 0)), 0.125, 0.125, 9, color(0x9a7a3c), { caps: false });
}

// Two staves and a strap. Three of them lean in a row, as if three men had only just put them down.
function flail(kit, x, z) {
  const [foot, top] = [v3(x, 0.03, z), v3(x - 0.34, 1.85, z + 0.05)];
  kit.cylinder('boardV', foot, top, 0.021, 0.018, 6, color(0xb59b74));
  kit.cylinder('boardV', top.clone().add(v3(0.03, 0.01, 0.03)), top.clone().add(v3(0.16, -0.82, 0.10)), 0.028, 0.034, 7, color(0x9a7c54));
}

// What the wind has left at the gate. Somebody has fallen into it more than once.
function chaffHeap(kit) {
  const { x, z, high, wide } = CHAFF_HEAP;
  const outline = (turn) => wide * (1 + 0.14 * Math.sin(turn * 2 + 1) + 0.09 * Math.sin(turn * 5));
  const surface = (turn, out) => {
    const r = outline(turn) * out;
    const [px, pz] = [x + Math.cos(turn) * r, z + Math.sin(turn) * r];
    const lumps = 0.16 * fbm(px * 2.6 + 3, pz * 2.6, 3) * (1 - out ** 4);
    return v3(px, 0.02 + high * Math.cos((out * Math.PI) / 2) ** 1.25 * (1 + lumps) + lumps * 0.5 * (1 - out), pz);
  };
  kit.grid('chaff', 44, 18, (u, v) => surface(-u * Math.PI * 2, 1 - v), (at) => STRAW.clone().multiplyScalar(0.62 + 0.42 * speckles(at.x * 3.1, at.z * 3.1 + at.y * 2)), { tiles: [6, 2] });
  const random = makeRandom(58);
  for (let i = 0; i < 190; i++) {
    const [turn, out] = [random() * Math.PI * 2, Math.sqrt(random()) * 1.12];
    const from = out < 1 ? surface(turn, out) : v3(x + Math.cos(turn) * wide * out, 0.03, z + Math.sin(turn) * wide * out);
    const way = v3(random.range(-1, 1), out < 1 ? random.range(0.05, 0.75) : 0.04, random.range(-1, 1)).normalize().multiplyScalar(random.range(0.10, 0.26));
    kit.cylinder('chaff', from.clone().addScaledVector(way, -0.35), from.add(way), 0.0075, 0.005, 3, STRAW.clone().multiplyScalar(random.range(0.75, 1.25)), { caps: false });
  }
}

// Deep, and older than the barn.
function hatHole(kit) {
  const { x, z } = HAT_HOLE;
  kit.cylinder('chaff', v3(x, 0.030, z), v3(x, 0.036, z), 0.15, 0.15, 18, color(0x040303));
  const random = makeRandom(3);
  for (let i = 0; i < 13; i++) {
    const turn = (i / 13) * Math.PI * 2;
    kit.blob('chaff', x + Math.cos(turn) * 0.185, 0.03, z + Math.sin(turn) * 0.185, random.range(0.045, 0.075), 0.035, random.range(0.045, 0.075), EARTH, 6);
  }
}

// Threshed, and not his to keep: one of them goes to whoever asks for it.
function ryeSacks(kit) {
  const [cloth, grain] = [color(0xb59c74), color(0x8a6a3c)];
  for (const [x, z, high, turn] of [[3.86, 1.10, 0.66, 0.4], [3.92, 0.62, 0.58, 2.1]]) {
    const around = (u, y, r) => v3(x + Math.cos(u * Math.PI * 2) * r, y, z - Math.sin(u * Math.PI * 2) * r);
    const swell = (v) => 0.15 + 0.07 * Math.sin(Math.min(1, v * 1.25) * Math.PI) ** 0.8 - 0.02 * v;
    const crease = (u, v) => 0.012 * Math.sin(u * Math.PI * 14 + turn + v * 5) * v;
    kit.grid('chaff', 28, 12, (u, v) => around(u, 0.02 + v * high, swell(v) + crease(u, v)), (at) => cloth.clone().multiplyScalar(0.8 + 0.35 * speckles(at.x * 9, at.y * 9 + at.z * 9)), { tiles: [3, 2] });
    // The mouth is rolled down outside.
    kit.grid('chaff', 28, 6, (u, v) => {
      const fold = v * Math.PI;
      return around(u, high - 0.02 + Math.sin(fold) * 0.045 - v * 0.07, swell(1) + 0.016 + 0.030 * (1 - Math.cos(fold)) + 0.008 * Math.sin(u * Math.PI * 10 + turn));
    }, () => cloth.clone().multiplyScalar(1.12), { tiles: [3, 1] });
    kit.grid('chaff', 28, 4, (u, v) => around(u, high - 0.05 + 0.055 * v, (swell(1) + 0.01) * (1 - v)), (at) => grain.clone().multiplyScalar(0.7 + 0.7 * speckles(at.x * 40, at.z * 40)), { tiles: [3, 1] });
  }
}

function onFloor(kit) {
  const random = makeRandom(4);
  const wall = LEFT + THICK;
  for (const [i, z] of [-3.5, -3.05, -2.6, -3.3, -2.8].entries()) sheaf(kit, wall + 0.35 + (i > 2 ? 0.42 : 0), z, -0.14, 0, 1.1 + random.range(-0.05, 0.08));
  for (const z of [-1.5, -1.15, -0.8]) flail(kit, wall + 0.52, z);
  kit.cylinder('chaff', v3(wall + 0.05, 1.75, 2.9), v3(wall + 0.13, 1.75, 2.9), 0.42, 0.42, 18, color(0xa08052));
  const [lx, lz] = [FLOOR_ENDS - 0.25, 2.75];
  for (const s of [-1, 1]) kit.cylinder('chaff', v3(lx - 0.75, 0, lz + s * 0.24), v3(lx, CEILING, lz + s * 0.24), 0.04, 0.035, 6, POLE, { caps: false });
  for (let i = 1; i < 11; i++) { const at = (i * 0.34) / CEILING; kit.cylinder('chaff', v3(lx - 0.75 + 0.75 * at, i * 0.34, lz - 0.26), v3(lx - 0.75 + 0.75 * at, i * 0.34, lz + 0.26), 0.022, 0.022, 5, POLE, { caps: false }); }
}

// Through the low door one sees the mouth of the kiln, and nothing else. There is no chimney.
function kilnRoom(kit) {
  const { z, half, sill, top } = KILN.door;
  const [x0, x1] = [FLOOR_ENDS, KILN.x + 1.1];
  const [z0, z1] = [-HALF + THICK, KILN.z + 1.6];
  const [deep, middle] = [z1 - z0, (z0 + z1) / 2];
  const [earth, soot, stone] = [color(0x6a5440), color(0x33291f), color(0x8d8378)];
  plane(kit, earth, [6, 6], v3(x0, sill, z1), v3(x1 - x0, 0, 0), v3(0, 0, -deep));
  plane(kit, soot, [5, 5], v3(x1, 0, z0), v3(0, 0, deep), v3(0, 2.6, 0));
  plane(kit, soot, [5, 5], v3(x0, 0, z0), v3(x1 - x0, 0, 0), v3(0, 2.6, 0));
  plane(kit, soot, [5, 5], v3(x1, 0, z1), v3(x0 - x1, 0, 0), v3(0, 2.6, 0));
  plane(kit, soot, [5, 5], v3(x0, 2.6, z0), v3(x1 - x0, 0, 0), v3(0, 0, deep));
  // The poles on which the sheaves dry.
  for (let i = 0; i < 6; i++) block(kit, soot, x0 + 0.45 + i * 0.62, 2.05, middle, 0.09, 0.09, deep - 0.1, 0.9);
  for (let i = 0; i < 9; i++) plane(kit, color(0x15100c), [5, 1], v3(x0, sill + 0.24 * i + 0.20, z0 + 0.01), v3(x1 - x0, 0, 0), v3(0, 0.035, 0));
  for (let i = 0; i < 9; i++) plane(kit, color(0x15100c), [1, 5], v3(x1 - 0.01, sill + 0.24 * i + 0.20, z0), v3(0, 0, deep), v3(0, 0.035, 0));
  const random = makeRandom(21);
  const face = KILN.x - 0.9;
  block(kit, soot, KILN.x, 0.8, KILN.z, 1.8, 1.6, 2.2, 0.7);
  const stones = (from, to, bottom, high) => stoneWall(kit, random, { from: v3(face, 0, KILN.z + from), to: v3(face, 0, KILN.z + to), bottom, top: high, outward: v3(-1, 0, 0), material: 'glow', shine: (tint) => litBy(tint, 0.42), net: [8, 2] });
  stones(-1.1, -0.34, sill, 1.55);
  stones(0.34, 1.1, sill, 1.55);
  stones(-0.34, 0.34, 1.02, 1.55);
  // White where the embers lie, and black under the vault.
  kit.grid('glow', 14, 14, (u, v) => v3(face - 0.03, lerp(sill, 1.06 - 0.30 * (2 * u - 1) ** 2, v), KILN.z + lerp(-0.36, 0.36, u)), ({ y, z: along }) => {
    const up = (y - sill) / (1.06 - sill);
    const tongue = 0.45 + 0.20 * Math.sin(along * 17 + 1) + 0.13 * Math.sin(along * 41);
    const heat = Math.max(0.05, 1.25 * smoothstep(tongue + 0.35, tongue - 0.45, up));
    return new THREE.Color(2.6 * heat, 0.85 * heat ** 1.8, 0.10 * heat ** 2.5);
  });
  for (let i = 0; i < 26; i++) {
    const heat = random.range(0.15, 1);
    kit.blob('glow', face - 0.05 - random() * 0.10, sill + 0.03 + random() * 0.10, KILN.z + random.range(-0.31, 0.31), 0.035, 0.032, 0.045, new THREE.Color(3.2 * heat, 0.9 * heat ** 2, 0.08 * heat ** 2), 7);
  }
  for (const s of [-1, 1]) kit.box('sootyLog', FLOOR_ENDS - 0.03, (sill + top) / 2, z + s * (half + 0.05), 0.12, top - sill, 0.12, OLD_BOARDS);
  for (const y of [sill, top]) kit.box('sootyLog', FLOOR_ENDS - 0.03, y, z, 0.16, 0.13, half * 2 + 0.24, OLD_BOARDS, { skipBottom: false });
}

function lamps(kit, lights) {
  const warm = (x, y, z, strength, radius, more = {}) => lights.add({ position: kit.toWorld(x, y, z).toArray(), color: [1.0 * strength, 0.56 * strength, 0.22 * strength], radius, group: kit.lightGroup, ...more });
  warm(LAMP.x, LAMP.y - 0.2, LAMP.z, 44, 15, { castsShadow: true, cosOuter: 0.32, cosInner: 0.55 });
  // Up past the lamp's own lid, and along the beam.
  warm(LAMP.x, LAMP.y, LAMP.z, 40, 9, { direction: kit.directionToWorld(0, 0.45, 0.9).toArray(), cosOuter: -0.15, cosInner: 0.5 });
  const { z } = KILN.door;
  warm(FLOOR_ENDS - 0.1, 1.2, z, 11, 9, { direction: kit.directionToWorld(-1, -0.15, 0).toArray(), cosOuter: 0.05, cosInner: 0.8 });
  const { x, y } = LAMP;
  kit.cylinder('metal', v3(x, y + 0.30, LAMP.z), v3(x, BEAMS.height, LAMP.z), 0.008, 0.008, 4, IRON, { caps: false });
  kit.cylinder('metal', v3(x, y + 0.16, LAMP.z), v3(x, y + 0.30, LAMP.z), 0.10, 0.03, 9, IRON);
  kit.cylinder('glow', v3(x, y - 0.05, LAMP.z), v3(x, y + 0.16, LAMP.z), 0.055, 0.055, 9, new THREE.Color(5.2, 2.7, 0.9));
  kit.cylinder('metal', v3(x, y - 0.12, LAMP.z), v3(x, y - 0.05, LAMP.z), 0.085, 0.085, 9, IRON);
}

function solids(kit) {
  solidPost(kit, CHAFF_HEAP.x + 0.15, CHAFF_HEAP.z, CHAFF_HEAP.wide * 0.75, 'soft');
  solidPost(kit, REHEPAPP_STANDS.x, REHEPAPP_STANDS.z, 0.30, 'soft');
  solidBox(kit, LEFT + THICK / 2, 0, THICK / 2 + 0.06, HALF);
  solidBox(kit, (FLOOR_ENDS + RIGHT) / 2, 0, (RIGHT - FLOOR_ENDS) / 2, HALF + 0.05);
  for (const s of [-1, 1]) {
    for (const [x0, x1] of [[LEFT, -GATE.half], [GATE.half, FLOOR_ENDS]]) solidBox(kit, (x0 + x1) / 2, s * (HALF - THICK / 2), (x1 - x0) / 2, THICK / 2 + 0.05);
  }
}

// Kiln, threshing floor and chambers under one roof of straw. The smoke goes where it likes.
// upClose: a kit of its own for what nobody can make out from across the fields.
export function buildThreshingBarn(kit, upClose, lights) {
  const { x, z, yaw, floor: level } = THRESHING_BARN;
  for (const part of [kit, upClose]) part.setFrame(x, level, z, yaw);
  walls(kit);
  thatch(kit);
  snowOnThatch(kit);
  gablets(kit);
  ridgePoles(kit);
  gateLeaves(kit);
  chambers(kit);
  lamps(kit, lights);
  crosswise(kit, LEFT, 0, () => woodpile(kit, -2.2, -0.36, 2.6, 1.2));
  solids(kit);

  foundation(upClose);
  sootyWalls(upClose);
  floor(upClose);
  roofFrame(upClose);
  ryeOnFloor(upClose);
  onFloor(upClose);
  ryeSacks(upClose);
  chaffHeap(upClose);
  hatHole(upClose);
  kilnRoom(upClose);
}
