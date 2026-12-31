import * as THREE from 'three';
import { clamp, lerp, valueNoise } from './util.js';
import { PartMesh, v3 } from './partMesh.js';
import { Parts } from './carBody.js';
import { ACROSS, placed, rod, woodGrain } from './carpentry.js';
import { lacquerOf, lampMaterials, windowGlass } from './carMaterials.js';
import { WADER_SOLID } from './carVolume.js';
import { WADER_STANCE } from './stance.js';
import { Windscreen } from './windscreen.js';
import { canvasOf, speckle } from './coachwork.js';
import { wheelOf } from './cockpits.js';
import { BENCH, BOAT, ENGINE, FLOAT, FOREDECK, GUARD, OAR, PIPE, RACK, SCREEN, edgeAt, edgeHalf, floorAt } from './waderShape.js';

const [FRONT_AXLE, REAR_AXLE] = WADER_STANCE.axles;
const [CREAM, TAR, RIM_WHITE] = [0xd9d3c0, 0x15110e, 0xb9b7ae];
export const LAMP = { x: 0.400, y: 0.905, z: 1.405, radius: 0.078 };
export const TAIL_LAMP = { x: 0.300, y: 0.640 };
export const PLATE_AT = { front: 0.560, rear: 0.480 };
const STRAKES = 4;
const LAPS = 0.013;
const PLANK = 0.020;
const HUB = { front: { x: 0.70, y: 0.260 }, rear: { x: 0.62, y: 0.270 } };
const BUOY = { y: 0.905, radius: 0.170, tube: 0.046 };
const SNOW = { depth: 0.034, wanders: 0.10 };

const linear = (hex) => `vec3(${new THREE.Color(hex).toArray().map((v) => v.toFixed(4)).join(', ')})`;

// Paint from eleven summers ago. Where it has come off, the wood underneath has gone grey.
const FLAKING = /* glsl */ `
{
  float peel = texture2D(uNoise, bodyAt.zy * vec2(0.9, 5.2) + 0.3).r * 0.62 + texture2D(uNoise, bodyAt.zy * vec2(3.1, 11.0)).r * 0.38;
  float bare = smoothstep(0.655, 0.685, peel + 0.05 * smoothstep(0.60, 0.34, bodyAt.y));
  float fibres = texture2D(uNoise, bodyAt.zy * vec2(0.7, 26.0)).r;
  diffuseColor.rgb = mix(diffuseColor.rgb * (0.86 + 0.24 * fibres), ${linear(0x8a8174)} * (0.45 + 0.75 * fibres), bare);
}
`;

function waderSkin(car, environment, bodywork) {
  const { shape, paints } = car;
  const { saltGlsl } = shape;
  const oilPaint = (color) => ({ ...lacquerOf(color, environment), roughness: 0.62, clearcoat: 0.25, clearcoatRoughness: 0.4, envMapIntensity: 0.9 });
  const woodOf = (color, ...axes) => bodywork.inside({ color, roughness: 0.92 }, { ambient: 0.9, fragmentColor: woodGrain(...axes) });
  const wood = (...axes) => woodOf(0xa08b6c, ...axes);
  return {
    paint: bodywork.painted(oilPaint(paints[0]), { livery: FLAKING, saltGlsl }),
    cream: bodywork.material(oilPaint(CREAM), { salt: 0.7, fragmentColor: FLAKING }),
    tar: bodywork.material({ color: TAR, roughness: 0.55, envMap: environment, envMapIntensity: 0.5 }, { salt: 1, saltGlsl }),
    wheelPaint: bodywork.material({ ...oilPaint(RIM_WHITE) }, { salt: 0.6 }),
    casting: bodywork.material({ color: 0x464b4c, roughness: 0.6, metalness: 0.3, envMap: environment, envMapIntensity: 0.8 }, { salt: 0.35 }),
    enamel: bodywork.material({ ...lacquerOf(0xa3241a, environment), clearcoat: 0.4 }, { salt: 0.3 }),
    rubber: bodywork.material({ color: 0x24262a, roughness: 0.80 }, { salt: 0.7 }),
    rust: bodywork.material({ color: 0x5a3019, roughness: 0.85 }, { salt: 0.2 }),
    foam: bodywork.material({ color: 0x86aec4, roughness: 0.95 }, { salt: 0.5, wrap: 0.2 }),
    buoy: bodywork.material({ color: 0xc2471a, roughness: 0.7 }, { salt: 0.2 }),
    linen: bodywork.material({ color: 0xd8d2c4, roughness: 0.9 }, { salt: 0.2 }),
    rail: wood('z', 'x', 'y'),
    oiled: woodOf(0x6a472b, 'z', 'x', 'y'),
    board: wood('x', 'z', 'y'),
    post: wood('y', 'x', 'z'),
    fleece: bodywork.inside({ color: 0xb8ab94, roughness: 1 }, { ambient: 0.9 }),
    blanket: bodywork.inside({ color: 0x3f5a48, roughness: 1 }, { ambient: 0.9 }),
    rope: bodywork.inside({ color: 0xb49a68, roughness: 1 }, { ambient: 0.9 }),
    glass: windowGlass(environment, bodywork, { below: SCREEN.foot + 0.04, rim: 0.05 }),
    ...lampMaterials(car, bodywork),
  };
}

// Four planks on each side, every one laid over the edge of the one below it.
function buildHull(parts, shape) {
  const { bow, stern } = BOAT;
  const along = (a) => lerp(stern, bow, 1 - (1 - a) ** 1.25);
  const lap = (z) => LAPS * clamp((bow - z) / 0.25, 0.15, 1);
  for (let i = 0; i < STRAKES; i++) {
    const plank = parts.of(['tar', 'paint', 'paint', 'cream'][i]);
    const [low, high] = [i / STRAKES, (i + 1) / STRAKES + (i < STRAKES - 1 ? 0.02 : 0)];
    plank.patch(64, 3, (a, b) => shape.sideAt(along(a), lerp(low, high, b), lerp(lap(along(a)), 0.001, b)), { flip: true });
    if (i) plank.patch(64, 1, (a, b) => shape.sideAt(along(a), low, lap(along(a)) * b), { flip: true });
  }
  const inner = (z, share) => shape.sideAt(z, share, -PLANK);
  parts.of('rail').patch(56, 6, (a, b) => {
    const p = inner(along(a), b);
    return p.setX(Math.max(0, p.x));
  });
  const [tar, board, oiled] = ['tar', 'board', 'oiled'].map((name) => parts.of(name));
  for (const [above, facing] of [[0, { flip: true }], [PLANK, {}]]) tar.patch(48, 2, (a, b) => {
    const p = shape.sideAt(along(a), 0, 0);
    return v3(p.x * b, p.y + above, p.z);
  }, facing);
  parts.of('paint').patch(8, 10, (a, b) => {
    const p = shape.sideAt(stern, b);
    return v3(p.x * a, p.y, stern - 0.022);
  }, { flip: true });
  board.patch(8, 10, (a, b) => {
    const p = shape.sideAt(stern, b);
    return v3(p.x * a, p.y, stern + 0.006);
  });
  board.patch(8, 1, (a, b) => v3(shape.sideAt(stern, 1).x * a, edgeAt(stern) + 0.002, stern - 0.022 + 0.028 * b), { flip: true });

  // The rail that everybody holds on to, inside and outside the uppermost plank.
  for (const [out, wide, high] of [[0.020, 0.032, 0.030], [-0.030, 0.028, 0.024]]) {
    const at = (a, b) => {
      const z = along(a);
      const turn = b * Math.PI * 2;
      const corner = (value) => Math.sign(value) * Math.abs(value) ** 0.4;
      return v3(Math.max(0.002, edgeHalf(z) + out * clamp((bow - z) / 0.2, 0.3, 1) + corner(Math.cos(turn)) * wide * 0.5), edgeAt(z) - 0.004 + corner(Math.sin(turn)) * high * 0.5, z);
    };
    oiled.patch(64, 16, at, { flip: true });
  }
  tar.tube([1.66, 1.76, 1.84, 1.90, bow, bow + 0.012].map((z, i) => v3(0, i < 5 ? floorAt(Math.min(z, bow)) - 0.005 : edgeAt(bow) + 0.035, z)), 0.020, 8);
}

function buildInside(parts, shape) {
  const [rail, board, fleece, blanket] = ['rail', 'board', 'fleece', 'blanket'].map((name) => parts.of(name));
  for (let i = 0; i < 9; i++) {
    const z = -1.50 + i * 0.36;
    if (z > FOREDECK.from) continue;
    const at = (share, out) => shape.sideAt(z, share, -PLANK - out);
    for (const side of [1, -1]) {
      const curve = Array.from({ length: 7 }, (_, k) => at(k / 6, 0.010)).map((p) => v3(side * p.x, p.y, z));
      board.tube(curve, 0.013, 7);
    }
    board.box(0, floorAt(z) + 0.012, z, shape.sideAt(z, 0, -0.02).x * 2, 0.022, 0.035, 0.004);
  }
  for (let i = -3; i <= 3; i++) {
    const wide = 0.098;
    const from = -1.02;
    rail.box(i * (wide + 0.006), floorAt(0) + 0.028, (from + FOREDECK.from + 0.24) / 2, wide, 0.014, FOREDECK.from + 0.24 - from, 0.003);
  }
  for (const z of [BENCH.front, BENCH.back]) {
    const reach = edgeHalf(z) - 0.035;
    for (const off of [-1, 1]) board.box(0, BENCH.top - 0.014, z + (off * BENCH.wide) / 4, reach * 2, 0.028, BENCH.wide / 2 - 0.004, 0.005);
    for (const side of [1, -1]) rail.box(side * (reach - 0.010), BENCH.top - 0.050, z, 0.030, 0.045, BENCH.wide + 0.10, 0.005);
    board.box(0, (BENCH.top + floorAt(z)) / 2, z, 0.045, BENCH.top - floorAt(z) - 0.03, 0.10, 0.005);
  }
  fleece.box(0.225, BENCH.top + 0.018, BENCH.front, 0.40, 0.050, BENCH.wide + 0.05, 0.024);
  blanket.box(-0.225, BENCH.top + 0.014, BENCH.front, 0.38, 0.040, BENCH.wide + 0.03, 0.018);
  blanket.box(0, BENCH.top + 0.010, BENCH.back, 0.94, 0.030, BENCH.wide + 0.02, 0.014);
}

// Planks over the bow, a cleat to tie up to, and the rope that nobody has needed since the lake froze.
function buildForedeck(parts, shape) {
  const [board, casting, rope] = ['board', 'casting', 'rope'].map((name) => parts.of(name));
  const { from, to } = FOREDECK;
  const count = 9;
  const wide = (to - from) / count;
  for (let i = 0; i < count; i++) {
    const z = from + (i + 0.5) * wide;
    const half = (at) => Math.max(0.01, edgeHalf(at) - 0.022);
    const top = (a, b) => {
      const at = z + (b - 0.5) * (wide - 0.007);
      const k = a * 2 - 1;
      const p = shape.deckPoint(at, k * (half(at) / edgeHalf(at)));
      return v3(p.x || 0, p.y - 0.004 - 0.003 * speckle(i * 3.1, 2), at);
    };
    board.patch(14, 1, top, { mirror: false, flip: true });
    board.patch(14, 1, (a, b) => top(a, 0).add(v3(0, -0.022 * b, 0)), { mirror: false });
    board.patch(14, 1, (a, b) => top(a, 1).add(v3(0, -0.022 * b, 0)), { mirror: false, flip: true });
  }
  const post = shape.deckPoint(1.660, 0).y;
  casting.add(rod(0.019, 0.075, 16), placed(0, post + 0.034, 1.660)).add(rod(0.012, 0.150, 14).rotateZ(ACROSS), placed(0, post + 0.056, 1.660));
  for (let i = 0; i < 5; i++) rope.add(new THREE.TorusGeometry(0.105 - 0.011 * (i % 3), 0.0105, 8, 36).rotateX(ACROSS + 0.05 * Math.sin(i * 2.1)), placed(0.012 * Math.sin(i * 3), shape.deckPoint(1.18, 0).y + 0.010 + i * 0.012, 1.175 + 0.012 * Math.cos(i * 5)));
}

// Water pipe and bed frame, welded across under the floor.
function buildFrame(parts) {
  const [casting, chrome, dark] = ['casting', 'chrome', 'dark'].map((name) => parts.of(name));
  for (const [axle, { x, y }] of [[FRONT_AXLE, HUB.front], [REAR_AXLE, HUB.rear]]) {
    casting.add(rod(0.030, x * 2, 18).rotateZ(ACROSS), placed(0, y - 0.06, axle)).box(0, 0.187, axle, 0.62, 0.034, 0.060, 0.006);
    for (const side of [1, -1]) {
      casting.add(rod(0.046, 0.09, 18).rotateZ(ACROSS), placed(side * (x - 0.04), y - 0.03, axle)).tube([v3(side * 0.30, 0.19, axle - 0.28), v3(side * 0.46, 0.20, axle - 0.10), v3(side * (x - 0.05), y - 0.05, axle)], 0.016, 8);
      casting.box(side * 0.215, 0.187, (FRONT_AXLE + REAR_AXLE) / 2, 0.040, 0.034, FRONT_AXLE - REAR_AXLE + 0.30, 0.006);
    }
  }
  chrome.tube([v3(-HUB.front.x + 0.04, 0.215, FRONT_AXLE - 0.16), v3(0, 0.200, FRONT_AXLE - 0.17), v3(HUB.front.x - 0.04, 0.215, FRONT_AXLE - 0.16)], 0.010, 8);
  dark.add(rod(0.075, 0.12, 24).rotateZ(ACROSS), placed(0, 0.250, REAR_AXLE));
  const { front } = PLATE_AT;
  const bar = BOAT.bow + 0.018;
  for (const side of [1, -1]) casting.tube([v3(side * 0.215, 0.19, FRONT_AXLE + 0.12), v3(side * 0.250, 0.250, 1.50), v3(side * 0.245, 0.42, bar - 0.10), v3(side * 0.200, front, bar - 0.030)], 0.013, 8);
  parts.of('board').box(0, front, bar, 0.56, 0.150, 0.020, 0.005);
}

// Insulation left over from somebody's sauna. With it on board the lake may do what it likes.
function buildFloats(parts, shape) {
  const [foam, rope] = [parts.of('foam'), parts.of('rope')];
  const { inner, outer, low, high, front, rear } = FLOAT;
  const z = (front + rear) / 2;
  const slabs = 4;
  const thick = (high - low) / slabs;
  for (const side of [1, -1]) {
    for (let i = 0; i < slabs; i++) {
      const upper = low + (i + 1) * thick;
      const against = shape.sideAt(0, (upper - floorAt(0)) / (edgeAt(0) - floorAt(0)), LAPS).x + 0.008;
      foam.box(side * ((against + outer) / 2 + 0.007 * Math.sin(i * 2.6 + side)), upper - thick / 2, z + 0.010 * Math.sin(i * 4.1), outer - against, thick - 0.004, front - rear, 0.007);
    }
    for (const at of [rear + 0.13, front - 0.13]) {
      const loop = [[edgeHalf(at) + 0.030, edgeAt(at) - 0.020], [outer - 0.03, high + 0.020], [outer + 0.009, high - 0.006], [outer + 0.009, low + 0.004], [outer - 0.02, low - 0.010], [inner + 0.02, low - 0.010]];
      rope.tube(loop.map(([out, up]) => v3(side * out, up, at)), 0.0085, 8);
    }
  }
}

// It used to live in a motorcycle. The box over it is warm, so somebody will want to sit there.
function buildEngine(parts) {
  const [board, post, casting, dark, chrome, rust, enamel] = ['board', 'post', 'casting', 'dark', 'chrome', 'rust', 'enamel'].map((name) => parts.of(name));
  const { front, rear, half, top } = ENGINE;
  const middle = (front + rear) / 2;
  casting.box(0, 0.330, middle, 0.34, 0.20, 0.40, 0.05);
  casting.add(rod(0.095, 0.20, 26).rotateZ(ACROSS), placed(0.12, 0.34, middle - 0.06));
  for (let i = 0; i < 9; i++) casting.box(0, 0.455 + i * 0.022, middle + 0.05, 0.175, 0.007, 0.190, 0.004);
  dark.add(rod(0.055, 0.21, 20), placed(0, 0.54, middle + 0.05));
  chrome.add(rod(0.009, 0.06, 8), placed(0, 0.675, middle + 0.05));
  for (const side of [1, -1]) for (const z of [front, rear]) post.box(side * (half + 0.012), (0.24 + top) / 2, z, 0.034, top - 0.24, 0.034, 0.004);
  const count = 5;
  const wide = (front - rear + 0.06) / count;
  for (let i = 0; i < count; i++) board.box(0, top - 0.010, rear - 0.03 + (i + 0.5) * wide, half * 2 + 0.07, 0.020, wide - 0.005, 0.004);
  enamel.box(-0.185, 0.355, rear + 0.075, 0.140, 0.230, 0.180, 0.020).box(-0.185, 0.480, rear + 0.075, 0.020, 0.030, 0.110, 0.008);
  rust.tube([v3(-0.09, 0.50, middle + 0.05), v3(-0.24, 0.50, middle), v3(PIPE.x, 0.55, PIPE.z), v3(PIPE.x, 0.72, PIPE.z), v3(PIPE.x, 0.86, PIPE.z)], 0.019, 10);
  rust.add(new THREE.CylinderGeometry(0.018, 0.018, PIPE.top - 0.84, 16, 1, true), placed(PIPE.x, (PIPE.top + 0.84) / 2, PIPE.z));
}

const rackPost = (side, z) => {
  const { half, top } = RACK;
  return [v3(side * (edgeHalf(z) - 0.045), 0.50, z), v3(side * (edgeHalf(z) - 0.040), 0.74, z), v3(side * (half - 0.006), 0.86, z), v3(side * half, top - 0.010, z)];
};

const rackBar = (z) => [-1, 0, 1].map((side) => v3(side * RACK.half, RACK.top - 0.010, z));

// The lifebuoy hangs on it. When there is something to carry, the rack rests on it too.
function buildSternRail(parts) {
  const casting = parts.of('casting');
  for (const side of [1, -1]) casting.tube(rackPost(side, RACK.rear), 0.0125, 8);
  casting.tube(rackBar(RACK.rear), 0.0125, 8);
}

function buildRackFeet(parts) {
  const casting = parts.of('casting');
  const { half, front, rear, top } = RACK;
  const middle = (front + rear) / 2;
  for (const side of [1, -1]) {
    casting.tube(rackPost(side, front), 0.0125, 8);
    casting.tube([front, middle, rear].map((z) => v3(side * half, top - 0.010, z)), 0.0125, 8);
  }
  for (const z of [front, middle]) casting.tube(rackBar(z), 0.0125, 8);
}

function buildGuards(parts) {
  const [rail, casting, rubber, fleece] = ['rail', 'casting', 'rubber', 'fleece'].map((name) => parts.of(name));
  const { inner, outer, front, rear, top } = GUARD;
  const planks = 3;
  const wide = (outer - inner) / planks;
  for (const side of [1, -1]) {
    for (let i = 0; i < planks; i++) rail.box(side * (inner + (i + 0.5) * wide), top - 0.012, (front + rear) / 2 + 0.012 * Math.sin(i * 3.3 + side), wide - 0.006, 0.024, front - rear, 0.004);
    for (const z of [front - 0.10, rear + 0.10]) casting.tube([v3(side * (edgeHalf(z) + 0.012), edgeAt(z) - 0.10, z), v3(side * (edgeHalf(z) + 0.030), top - 0.075, z), v3(side * (inner + 0.04), top - 0.034, z), v3(side * (outer - 0.03), top - 0.034, z)], 0.012, 8);
    rubber.box(side * (inner + outer) / 2, top - 0.135, rear - 0.040, outer - inner - 0.05, 0.230, 0.008, 0.003, [0.24, 0, 0]);
    fleece.box(side * (inner + outer) / 2, top + 0.008, (front + rear) / 2, 0.30, 0.022, 0.66, 0.010);
  }
}

function buildScreen(parts, shape) {
  const [rail, post, casting, glass] = ['board', 'post', 'casting', 'glass'].map((name) => parts.of(name));
  const { glass: { point, height } } = shape.screen;
  const { half, leans } = SCREEN;
  glass.patch(1, 1, (a, b) => point(lerp(-half, half, a), b * height), { mirror: false });
  for (const up of [-0.014, height + 0.014]) {
    const p = point(0, up);
    rail.box(0, p.y, p.z, half * 2 + 0.060, 0.032, 0.034, 0.006, [-leans, 0, 0]);
  }
  for (const side of [1, -1]) {
    const p = point(side * (half + 0.014), height / 2);
    post.box(p.x, p.y, p.z, 0.030, height + 0.050, 0.034, 0.006, [-leans, 0, 0]);
    const top = point(side * half, height * 0.8);
    casting.tube([top.clone().add(v3(side * 0.028, 0, 0)), v3(side * 0.520, 0.90, 0.56), v3(side * (edgeHalf(0.46) - 0.010), edgeAt(0.46) + 0.01, 0.46)], 0.008, 8).box(side * (edgeHalf(0.46) - 0.010), edgeAt(0.46) + 0.014, 0.46, 0.040, 0.008, 0.060, 0.003);
  }
}

function buildLamps(parts) {
  const [chrome, lens, casting, tail, amber, reverse, dark] = ['chrome', 'lens', 'casting', 'tail', 'amber', 'reverse', 'dark'].map((name) => parts.of(name));
  const { x, y, z, radius } = LAMP;
  for (const side of [1, -1]) {
    casting.add(new THREE.SphereGeometry(radius * 1.05, 28, 14, 0, Math.PI * 2, 0, ACROSS).rotateX(-ACROSS).scale(1, 1, 1.15), placed(side * x, y, z));
    chrome.add(new THREE.TorusGeometry(radius * 1.02, 0.0085, 10, 36), placed(side * x, y, z + 0.004));
    lens.add(new THREE.SphereGeometry(radius, 24, 10, 0, Math.PI * 2, 0, ACROSS).rotateX(ACROSS).scale(1, 1, 0.28), placed(side * x, y, z));
    casting.tube([v3(side * (edgeHalf(z) - 0.02), edgeAt(z) - 0.06, z - 0.05), v3(side * (x - 0.05), edgeAt(z) - 0.07, z - 0.05), v3(side * x, y - radius, z - 0.03)], 0.011, 8);
    dark.add(rod(0.050, 0.022, 24).rotateX(ACROSS), placed(side * TAIL_LAMP.x, TAIL_LAMP.y, BOAT.stern - 0.030));
    tail.add(rod(0.042, 0.022, 24).rotateX(ACROSS), placed(side * TAIL_LAMP.x, TAIL_LAMP.y, BOAT.stern - 0.040));
    amber.box(side * TAIL_LAMP.x, TAIL_LAMP.y - 0.085, BOAT.stern - 0.034, 0.060, 0.036, 0.020, 0.008);
  }
  reverse.box(0, 0.605, BOAT.stern - 0.034, 0.060, 0.030, 0.016, 0.006);
}

// Both oars stand in the stern, blades up. One never knows about April.
function buildOars(parts) {
  const [post, rope, enamel] = ['post', 'rope', 'enamel'].map((name) => parts.of(name));
  const { x, z, foot, top, leans } = OAR;
  const long = top - foot;
  for (const side of [1, -1]) {
    const at = placed(side * x, (foot + top) / 2, z, -0.02, 0, -side * leans);
    const upTo = (from, to) => ({ length: (to - from) * long, middle: ((from + to) / 2 - 0.5) * long });
    const shaft = upTo(0.09, 0.76);
    const grip = upTo(0, 0.10);
    post.add(rod(0.0165, shaft.length, 14, 0.0140).translate(0, shaft.middle, 0), at).add(rod(0.0125, grip.length, 12).translate(0, grip.middle, 0), at);
    const blade = new PartMesh();
    for (const face of [1, -1]) blade.patch(12, 22, (a, b) => {
      const across = a * 2 - 1;
      const wide = 0.017 + 0.050 * Math.sin(Math.min(1, b * 1.6) * ACROSS) ** 1.4 * (1 - 0.10 * b);
      const thin = lerp(0.014, 0.006, b);
      return v3(across * wide, lerp(0.74, 1, b) * long - long / 2 - 0.012 * across * across * b, face * thin * (1 - 0.75 * across * across));
    }, { mirror: false, flip: face < 0 });
    post.add(blade.geometry(), at);
    enamel.add(rod(0.0172, 0.030, 14).translate(0, 0.21 * long, 0), at);
    for (const y of [0.735, 0.965]) {
      const lean = side * (x + (y - (foot + top) / 2) * leans);
      rope.add(new THREE.TorusGeometry(0.027, 0.0065, 8, 24).rotateX(ACROSS), placed(lean - side * 0.006, y, z)).add(new THREE.TorusGeometry(0.027, 0.0065, 8, 24).rotateX(ACROSS), placed(lean - side * 0.006, y + 0.013, z));
    }
  }
}

function buildLifebuoy(parts) {
  const { y, radius, tube } = BUOY;
  const at = placed(0, y, RACK.rear - 0.052, 0.06, 0, 0);
  const quarter = Math.PI / 2;
  const cloth = 0.42;
  for (let i = 0; i < 4; i++) {
    const turn = new THREE.Matrix4().makeRotationZ(i * quarter + 0.5);
    parts.of('buoy').add(new THREE.TorusGeometry(radius, tube, 16, 20, quarter - cloth).applyMatrix4(turn), at);
    parts.of('linen').add(new THREE.TorusGeometry(radius, tube + 0.002, 16, 10, cloth).applyMatrix4(turn.multiply(new THREE.Matrix4().makeRotationZ(quarter - cloth))), at);
  }
  parts.of('rope').add(new THREE.TorusGeometry(radius + tube + 0.006, 0.006, 6, 44), at);
}

// By hand, in the paint of the boat, on both bows. The last letter had to squeeze in.
const nameBoard = (colour) => Object.assign(canvasOf(768, 112), { draw(ctx) {
  Object.assign(ctx, { textBaseline: 'middle', textAlign: 'center', fillStyle: colour, font: '800 92px "Overpass", Arial, sans-serif' });
  let x = 62;
  for (const [i, letter] of [...'KAHLAJA'].entries()) {
    const squeezed = i > 4 ? 0.80 : 1;
    ctx.save();
    ctx.translate(x, 59 + 6 * (speckle(i * 2.7, 9) - 0.5));
    ctx.rotate(0.10 * (speckle(i * 1.9, 4) - 0.5));
    ctx.scale(squeezed, 1);
    ctx.fillText(letter, 0, 0);
    ctx.restore();
    x += 112 * (i > 3 ? 0.84 : 1);
  }
} });

function buildName(parts, shape) {
  const canvas = nameBoard('#1c3550');
  canvas.draw(canvas.getContext('2d'));
  const [from, to] = [0.34, 0.98];
  for (const side of [1, -1]) {
    parts.picture(canvas, (a, b) => {
      const z = side > 0 ? lerp(to, from, a) : lerp(from, to, a);
      const p = shape.sideAt(z, lerp(0.775, 0.955, b), 0.010);
      return p.setX(side * p.x);
    }, {});
  }
}

// Just enough of a wheel and a panel for whoever looks in from the street.
function buildDashboard(material, { seats: { lift, ahead }, ...car }) {
  const { x, tilt, radius, ...wheel } = wheelOf(car);
  const at = v3(x, wheel.y + lift, wheel.z + ahead);
  const wheelAt = placed(at.x, at.y, at.z, tilt);
  const dash = new PartMesh().box(0.225, 0.775, 0.665, 0.36, 0.115, 0.030, 0.012);
  dash.add(new THREE.TorusGeometry(radius, 0.0125, 9, 44), wheelAt).add(new THREE.CylinderGeometry(0.030, 0.030, 0.03, 18).rotateX(ACROSS), wheelAt);
  for (const turn of [0, 2.094, 4.189]) dash.add(new THREE.BoxGeometry(0.018, radius, 0.007).translate(0, -radius / 2, 0).applyMatrix4(new THREE.Matrix4().makeRotationZ(turn)), wheelAt);
  return dash.tube([at, v3(x, at.y - 0.10, at.z + 0.14), v3(x, 0.60, 0.70)], 0.014, 8).build(material);
}

// What lies on the bow and on the planks over the wheels until somebody sits down.
function buildSnow(shape, material) {
  const heap = ({ x: [x0, x1], z: [z0, z1], on, depth, seed }) => new PartMesh().patch(26, 22, (a, b) => {
    const z = lerp(z0, z1, a);
    const [left, right] = [x0(z), x1(z)];
    const x = lerp(left, right, b);
    const inset = Math.min(x - left, right - x, z - z0, z1 - z);
    const wander = speckle(x * 7 + seed, z * 7) * SNOW.wanders + valueNoise(x * 24, z * 24 + seed) * 0.012;
    const thick = clamp((inset - wander) / 0.05, 0, 1);
    return v3(x, on(x, z) + depth * Math.sqrt(1 - (1 - thick) ** 2) * (0.8 + 0.4 * speckle(x * 5, z * 5 + seed)) - 0.014 * (1 - thick), z);
  }, { mirror: false, minUp: 0.4 }).geometry();
  const half = (z) => edgeHalf(z) - 0.02;
  return new PartMesh()
    .add(heap({ x: [(z) => -half(z), half], z: [1.36, 1.80], on: (x, z) => shape.deckPoint(z, x / edgeHalf(z)).y - 0.004, depth: SNOW.depth, seed: 7 }))
    .add(heap({ x: [(z) => -half(z), (z) => -half(z) * 0.30], z: [0.83, 1.22], on: (x, z) => shape.deckPoint(z, x / edgeHalf(z)).y - 0.004, depth: SNOW.depth, seed: 31 }))
    .build(material);
}

function assembleWader(car, materials, root, bodywork) {
  const { shape } = car;
  const parts = new Parts(bodywork);
  buildHull(parts, shape);
  buildInside(parts, shape);
  buildForedeck(parts, shape);
  buildFrame(parts);
  buildFloats(parts, shape);
  buildEngine(parts);
  buildGuards(parts);
  buildScreen(parts, shape);
  buildLamps(parts);
  buildOars(parts);
  buildSternRail(parts);
  buildLifebuoy(parts);
  buildName(parts, shape);
  parts.build(materials, root);
  const dashboard = buildDashboard(materials.dashboard, car);
  root.add(buildSnow(shape, materials.snow), dashboard);
  const [driverWindow, passengerWindow] = [new THREE.Group(), new THREE.Group()];
  return {
    driverWindow, passengerWindow,
    coversInside: [],
    seenFromStreet: [dashboard],
    windscreen: new Windscreen(shape.screen, bodywork, materials.dark, root),
    windsDown: v3(0, 0, 0),
    light() {},
  };
}

export const WADER_COACHWORK = { solid: WADER_SOLID, materials: waderSkin, assemble: assembleWader, buildRackFeet };
