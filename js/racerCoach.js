import * as THREE from 'three';
import { clamp, lerp, valueNoise } from './util.js';
import { PartMesh, paced, v3 } from './partMesh.js';
import { Parts } from './carBody.js';
import { lacquerOf, lampMaterials, windowGlass } from './carMaterials.js';
import { RACER_SOLID } from './carVolume.js';
import { RACER_STANCE } from './stance.js';
import { Windscreen } from './windscreen.js';
import { canvasOf } from './coachwork.js';
import { wheelOf } from './cockpits.js';
import { BELLY, COCKPIT, HOOP, LUGGAGE, POD, SCREEN, TUB, WING, cockpitHalf, tubHalf, tubTop } from './racerShape.js';

const [FRONT_AXLE, REAR_AXLE] = RACER_STANCE.axles;
const FONT = '"Overpass", Arial, sans-serif';
const CREAM = 0xe6e1d2;
const ACROSS = Math.PI / 2;
export const LAMP = { x: 0.115, y: 0.505, z: 1.300, radius: 0.066 };
export const TAIL_LAMP = { x: 0.325, y: 0.835 };
const MIRROR = { x: 0.375, y: 0.800, z: 0.470, radius: 0.046 };
const STRIPE = { half: 0.062, line: 0.012, gap: 0.014 };
const FLASH = { low: 0.262, high: 0.300 };
const HUB = { front: { x: 0.590, y: 0.355 }, rear: { x: 0.515, y: 0.380 } };
const TRUMPETS = [-0.525, -0.630, -0.735, -0.840];
const ROUNDEL = 0.105;

const placed = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);
const rod = (radius, length, sides = 16, top = radius) => new THREE.CylinderGeometry(top, radius, length, sides);
const linear = (hex) => `vec3(${new THREE.Color(hex).toArray().map((v) => v.toFixed(4)).join(', ')})`;
const glsl = (value) => value.toFixed(4);

// A stripe from the nose to the engine with a thin one on either side, and a flash along the pods.
const LIVERY = /* glsl */ `
{
  float aside = abs(bodyAt.x);
  float soft = fwidth(aside) + 0.0006;
  float broad = smoothstep(${glsl(STRIPE.half)} + soft, ${glsl(STRIPE.half)} - soft, aside);
  float thin = smoothstep(${glsl(STRIPE.line / 2)} + soft, ${glsl(STRIPE.line / 2)} - soft, abs(aside - ${glsl(STRIPE.half + STRIPE.gap + STRIPE.line / 2)}));
  float rises = fwidth(bodyAt.y) + 0.0006;
  float flash = smoothstep(${glsl(FLASH.low)} - rises, ${glsl(FLASH.low)} + rises, bodyAt.y) * smoothstep(${glsl(FLASH.high)} + rises, ${glsl(FLASH.high)} - rises, bodyAt.y) * step(0.30, aside);
  diffuseColor.rgb = mix(diffuseColor.rgb, ${linear(CREAM)}, max(max(broad, thin), flash));
}
`;

function racerSkin(car, environment, bodywork) {
  const { shape, paints } = car;
  const lacquer = lacquerOf(paints[0], environment);
  const { saltGlsl, openingsGlsl } = shape;
  return {
    paint: bodywork.painted(lacquer, { livery: LIVERY, saltGlsl, fragmentColor: openingsGlsl }),
    paintedTrim: bodywork.painted({ ...lacquer, side: THREE.DoubleSide }, { saltGlsl }),
    cream: bodywork.material(lacquerOf(CREAM, environment), { salt: 0.6 }),
    lining: bodywork.inside({ color: 0x7d7f80, roughness: 0.62, metalness: 0.35, side: THREE.BackSide }, { ambient: 0.5, fragmentColor: openingsGlsl }),
    casting: bodywork.material({ color: 0x8b8f90, roughness: 0.52, metalness: 0.55, envMap: environment, envMapIntensity: 1.1 }, { salt: 0.4 }),
    enamel: bodywork.material({ ...lacquerOf(0x9a1c14, environment), clearcoat: 0.3 }, { salt: 0.3 }),
    rust: bodywork.material({ color: 0x4d3426, roughness: 0.7, metalness: 0.4, envMap: environment, envMapIntensity: 0.6 }, { salt: 0.1 }),
    glass: windowGlass(environment, bodywork, { below: tubTop(SCREEN.z) - 0.02, rim: 0.03 }),
    webbing: bodywork.inside({ color: 0x1d3f7a, roughness: 0.9 }, { ambient: 0.9 }),
    ...lampMaterials(car, bodywork),
  };
}

function drawn(width, height, draw) {
  const canvas = canvasOf(width, height);
  draw(canvas.getContext('2d'));
  return canvas;
}

// One figure for each child at home. The youngest held the brush.
const startNumber = () => drawn(256, 256, (ctx) => {
  ctx.fillStyle = '#ece7d8';
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, 7);
  ctx.fill();
  Object.assign(ctx, { textAlign: 'center', textBaseline: 'middle', fillStyle: '#15161a', font: `800 214px ${FONT}` });
  ctx.fillText('3', 128, 142);
});

const lettering = () => drawn(512, 128, (ctx) => {
  Object.assign(ctx, { textAlign: 'center', textBaseline: 'middle', fillStyle: '#ece7d8', font: `italic 800 118px ${FONT}` });
  ctx.fillText('VIUH', 256, 70, 470);
});

function buildTub(parts, shape) {
  const { paint, lining } = { paint: parts.of('paint'), lining: parts.of('lining') };
  const section = (a, b) => shape.tubSection(lerp(TUB.rear, TUB.front, a), b);
  for (const part of [paint, lining]) part.patch(90, 40, section, { flip: true });
  const closed = (z, flip) => paint.patch(8, 10, (a, b) => {
    const edge = shape.tubSection(z, b);
    return v3(edge.x * a, edge.y, z);
  }, { flip });
  closed(TUB.front, false);
  closed(TUB.rear, true);
  parts.of('dark').box(0, BELLY + 0.006, 0.55, 0.40, 0.012, 2.10, 0.004).box(0, BELLY + 0.10, TUB.rear + 0.02, 0.44, 0.18, 0.02, 0.004);

  const rim = Array.from({ length: 49 }, (_, i) => {
    const angle = (i / 48) * Math.PI * 2;
    const power = 2 / COCKPIT.squareness;
    const z = COCKPIT.middle + Math.sign(Math.cos(angle)) * Math.abs(Math.cos(angle)) ** power * COCKPIT.half;
    const x = Math.sign(Math.sin(angle)) * Math.abs(Math.sin(angle)) ** power * COCKPIT.wide;
    return v3(x, tubTop(z) + TUB.crown * 0.6, z);
  });
  parts.of('rubber').tube(rim, 0.0085, 8);
}

function buildPods(parts, shape) {
  const [paint, dark, chrome] = ['paint', 'dark', 'chrome'].map((name) => parts.of(name));
  // The mouth leans back from its lower lip to its upper one.
  const zOf = (a, y) => lerp(POD.rear, POD.front - POD.slants * clamp((y - POD.bottom) / (POD.top - POD.bottom), 0, 1), a);
  const skin = (a, b) => {
    const { y } = shape.podSection(0, b);
    return shape.podSection(zOf(a, y), b);
  };
  paint.patch(36, 34, skin, { flip: true });
  const lip = (b) => skin(1, b);
  const mouth = v3((tubHalf(POD.front) + POD.out) / 2, (POD.bottom + POD.top) / 2, 0);
  const inward = (b, share) => {
    const edge = lip(b);
    const [x, y] = [lerp(edge.x, mouth.x, share), lerp(edge.y, mouth.y, share)];
    return v3(x, y, zOf(1, y));
  };
  paint.patch(40, 2, (a, b) => inward(a, b * 0.10), { flip: false });
  dark.patch(40, 4, (a, b) => inward(a, 0.10 + b * 0.90).add(v3(0, 0, -0.020)), { flip: false });
  for (const side of [1, -1]) {
    dark.box(side * (POD.out + tubHalf(0)) / 2, POD.bottom + 0.006, (POD.front + POD.rear) / 2 - 0.02, POD.out - tubHalf(0), 0.012, POD.front - POD.rear - 0.06, 0.004);
    for (let i = 0; i < 6; i++) {
      const y = lerp(POD.bottom + 0.055, POD.top - 0.060, i / 5);
      chrome.box(side * mouth.x, y, zOf(1, y) - 0.012, POD.out - tubHalf(POD.front) - 0.085, 0.0045, 0.012, 0.001);
    }
    const out = shape.podOut(POD.rear);
    dark.box(side * (out + 0.20) / 2, (POD.top + POD.bottom) / 2, POD.rear + 0.012, out - 0.22, POD.top - POD.bottom - 0.05, 0.016, 0.004);
    for (let i = 0; i < 5; i++) dark.box(side * 0.43, POD.top + 0.001, -0.585 - i * 0.030, 0.20, 0.004, 0.012, 0.001);
  }
  // Something softer than plastic for whoever has to ride out here.
  for (const side of [1, -1]) parts.of('seat').box(side * 0.440, POD.top + 0.011, 0.00, 0.270, 0.022, 0.300, 0.010).box(side * 0.440, POD.top + 0.011, -0.400, 0.270, 0.022, 0.280, 0.010);
}

function buildNumbers(parts, shape) {
  const three = startNumber();
  const [z, y] = [-0.235, 0.385];
  for (const side of [1, -1]) {
    parts.picture(three, (a, b) => v3(side * (POD.out + 0.0015), y + lerp(-ROUNDEL, ROUNDEL, b), z + side * lerp(ROUNDEL, -ROUNDEL, a)), {});
    parts.picture(lettering(), (a, b) => v3(side * (POD.out + 0.0015), lerp(0.335, 0.425, b), side > 0 ? lerp(-0.36, -0.70, a) : lerp(-0.70, -0.36, a)), {});
  }
  const at = 0.905;
  parts.picture(three, (a, b) => {
    const [x, along] = [lerp(-ROUNDEL, ROUNDEL, a), at + lerp(ROUNDEL * 1.1, -ROUNDEL * 1.1, b)];
    return shape.deckPoint(along, x / (tubHalf(along) - TUB.rounding)).add(v3(0, 0.0025, 0));
  }, {});
}

function buildSuspension(parts) {
  const [chrome, casting, dark] = ['chrome', 'casting', 'dark'].map((name) => parts.of(name));
  const wishbone = (inner, hub, z, apart, y) => {
    for (const reach of [apart, -apart]) chrome.tube([v3(inner, y.in, z + reach), v3((inner + hub.x) / 2, (y.in + y.out) / 2, z + reach / 2), v3(hub.x, y.out, z)], 0.0105, 8);
  };
  for (const side of [1, -1]) {
    const mirrored = (hub) => ({ ...hub, x: side * hub.x });
    const [front, rear] = [mirrored(HUB.front), mirrored(HUB.rear)];
    wishbone(side * 0.190, front, FRONT_AXLE, 0.150, { in: 0.400, out: 0.445 });
    wishbone(side * 0.190, front, FRONT_AXLE, 0.170, { in: 0.225, out: 0.255 });
    chrome.tube([v3(side * 0.19, 0.350, FRONT_AXLE - 0.12), v3(side * 0.38, 0.345, FRONT_AXLE - 0.12), v3(front.x, 0.340, FRONT_AXLE - 0.10)], 0.0075, 7);
    casting.box(front.x, 0.350, FRONT_AXLE, 0.045, 0.215, 0.070, 0.014);
    casting.add(rod(0.095, 0.014, 28).rotateZ(ACROSS), placed(side * (HUB.front.x + 0.018), HUB.front.y, FRONT_AXLE));
    wishbone(side * 0.110, rear, REAR_AXLE, 0.190, { in: 0.480, out: 0.485 });
    wishbone(side * 0.110, rear, REAR_AXLE, 0.210, { in: 0.250, out: 0.265 });
    casting.box(rear.x, 0.375, REAR_AXLE, 0.050, 0.240, 0.080, 0.014);
    casting.add(rod(0.026, 0.40, 14).rotateZ(ACROSS), placed(side * 0.315, 0.380, REAR_AXLE));
    dark.add(rod(0.046, 0.07, 18).rotateZ(ACROSS), placed(side * 0.145, 0.380, REAR_AXLE)).add(rod(0.044, 0.06, 18).rotateZ(ACROSS), placed(side * 0.455, 0.380, REAR_AXLE));
    // A spring round its damper, from the lower arm to the gearbox.
    const [foot, head] = [v3(side * 0.420, 0.275, REAR_AXLE - 0.09), v3(side * 0.180, 0.585, REAR_AXLE - 0.06)];
    dark.tube([foot, foot.clone().lerp(head, 0.5), head], 0.016, 8);
    for (const end of [foot, head]) casting.add(rod(0.021, 0.034, 16).rotateX(ACROSS), placed(end.x, end.y, end.z));
    casting.box(side * 0.120, 0.560, REAR_AXLE - 0.06, 0.140, 0.024, 0.030, 0.006);
    const coil = Array.from({ length: 61 }, (_, i) => {
      const [share, angle] = [lerp(0.22, 0.88, i / 60), i * 0.72];
      return foot.clone().lerp(head, share).add(v3(0.030 * Math.cos(angle) * 0.8, 0.030 * Math.cos(angle) * 0.6 * side, 0.030 * Math.sin(angle)));
    });
    parts.of('enamel').tube(coil, 0.0055, 6);
  }
}

// Four cylinders lying along the car. In summer there was a cover for it, but the cover is a sledge now.
function buildEngine(parts) {
  const [casting, dark, chrome, enamel, rust, rubber] = ['casting', 'dark', 'chrome', 'enamel', 'rust', 'rubber'].map((name) => parts.of(name));
  casting.box(0, 0.360, -0.690, 0.270, 0.270, 0.470, 0.030).box(0, 0.525, -0.690, 0.225, 0.110, 0.460, 0.020).box(0, 0.225, -0.690, 0.230, 0.070, 0.440, 0.018);
  enamel.box(0, 0.612, -0.690, 0.170, 0.075, 0.450, 0.026);
  for (let i = 0; i < 9; i++) casting.box(0, 0.652, -0.500 - i * 0.047, 0.115, 0.007, 0.010, 0.002);
  chrome.add(rod(0.028, 0.020, 20), placed(0.03, 0.660, -0.530));
  for (const z of TRUMPETS) {
    casting.tube([v3(0.10, 0.535, z), v3(0.165, 0.545, z), v3(0.215, 0.590, z), v3(0.225, 0.640, z)], 0.024, 12);
    chrome.add(new THREE.LatheGeometry([[0.0265, 0], [0.0265, 0.045], [0.031, 0.070], [0.041, 0.083], [0.0435, 0.085], [0.041, 0.086], [0.029, 0.072], [0.0235, 0.045], [0.0235, 0.030]].map(([r, h]) => new THREE.Vector2(r, h)), 22), placed(0.225, 0.635, z));
    dark.add(rod(0.0235, 0.004, 18), placed(0.225, 0.668, z)).add(rod(0.0285, 0.010, 18), placed(0.225, 0.642, z));
    rust.tube([v3(-0.10, 0.520, z), v3(-0.175, 0.505, z), v3(-0.225, 0.420, z - 0.05), v3(-0.215, 0.320, -0.93), v3(-0.200, 0.300, -1.00)], 0.0165, 10);
    dark.tube([v3(-0.055, 0.640, z + 0.02), v3(-0.120, 0.690, z), v3(-0.165, 0.640, z - 0.04), v3(-0.160, 0.560, -0.905)], 0.0055, 6);
  }
  rust.tube([v3(-0.200, 0.300, -0.99), v3(-0.200, 0.300, -1.12), v3(-0.215, 0.360, -1.32), v3(-0.215, 0.400, -1.40)], 0.030, 14);
  casting.add(rod(0.050, 0.38, 22).rotateX(ACROSS), placed(-0.215, 0.405, -1.560));
  rust.add(new THREE.LatheGeometry([[0.030, 0], [0.030, 0.088], [0.0285, 0.090], [0.027, 0.088], [0.027, 0.020]].map(([r, h]) => new THREE.Vector2(r, h)), 20).rotateX(-ACROSS), placed(-0.215, 0.405, -1.740));
  dark.add(rod(0.0275, 0.006, 16).rotateX(ACROSS), placed(-0.215, 0.405, -1.770));
  dark.add(rod(0.062, 0.13, 22).rotateZ(ACROSS), placed(-0.165, 0.380, -0.560));
  casting.add(rod(0.165, 0.10, 28, 0.140).rotateX(-ACROSS), placed(0, 0.385, -0.965)).box(0, 0.375, -1.170, 0.205, 0.235, 0.330, 0.035).box(0, 0.365, -1.390, 0.150, 0.180, 0.140, 0.030);
  for (let i = 0; i < 5; i++) casting.box(0, 0.375, -1.060 - i * 0.052, 0.225, 0.252, 0.010, 0.003);
  rubber.tube([v3(0.13, 0.480, -0.470), v3(0.26, 0.500, -0.560), v3(0.33, 0.470, -0.700), v3(0.36, 0.440, -0.780)], 0.021, 10);
  chrome.tube([v3(0.06, 0.505, -1.10), v3(0.07, 0.560, -0.80), v3(0.17, 0.600, -0.52)], 0.006, 6);
}

function buildHoop(parts) {
  const chrome = parts.of('chrome');
  const { half, foot, top, z } = HOOP;
  chrome.tube([v3(-half, foot, z), v3(-half, 0.86, z), v3(-half * 0.86, 0.985, z), v3(-half * 0.42, top - 0.010, z), v3(0, top, z), v3(half * 0.42, top - 0.010, z), v3(half * 0.86, 0.985, z), v3(half, 0.86, z), v3(half, foot, z)], 0.0165, 12);
  chrome.tube([v3(half * 0.97, 0.89, z), v3(0, 0.79, z), v3(-half, 0.69, z)], 0.0110, 8);
  for (const side of [1, -1]) chrome.add(rod(0.030, 0.008, 18), placed(side * half, foot + 0.034, z));
  parts.of('seat').box(0, 0.905, z + 0.042, 0.150, 0.105, 0.050, 0.022);
}

// The roof rack lost its roof. It stands on four legs where the cover of the engine used to be.
function buildRackLegs(parts) {
  const chrome = parts.of('chrome');
  const under = LUGGAGE.floor - 0.018;
  const [front, rear] = [-0.500, -1.370];
  for (const side of [1, -1]) {
    chrome.tube([v3(side * 0.40, under, front + 0.06), v3(side * 0.40, under, (front + rear) / 2), v3(side * 0.40, under, rear - 0.05)], 0.0105, 7);
    chrome.tube([v3(side * 0.205, 0.665, TUB.rear + 0.03), v3(side * 0.300, 0.775, front + 0.02), v3(side * 0.40, under, front)], 0.0105, 7);
    chrome.tube([v3(side * 0.070, 0.450, -1.390), v3(side * 0.230, 0.665, -1.385), v3(side * 0.40, under, rear)], 0.0105, 7);
  }
  for (const z of [front, (front + rear) / 2, rear]) chrome.tube([v3(-0.44, under + 0.004, z), v3(0, under + 0.004, z), v3(0.44, under + 0.004, z)], 0.0095, 7);
}

function buildWing(parts) {
  const { front, rear, half, y } = WING;
  const paint = parts.of('paintedTrim');
  const [cream, chrome, dark] = ['cream', 'chrome', 'dark'].map((name) => parts.of(name));
  const aerofoil = (from, to, low, rises, thick, part) => {
    const at = (a, over) => {
      const share = a;
      const swell = thick * Math.sqrt(share) * (1 - share) * 2.6;
      return [lerp(from, to, share), low + rises * share ** 1.6 + (over ? swell * 0.45 : -swell)];
    };
    for (const over of [true, false]) part.patch(18, 1, (a, b) => {
      const [z, height] = at(a, over);
      return v3(half * b, height, z);
    }, { flip: over });
  };
  aerofoil(front, -1.690, y, 0.030, 0.030, paint);
  aerofoil(-1.680, rear, y + 0.045, 0.050, 0.014, cream);
  for (const side of [1, -1]) {
    paint.box(side * (half + 0.005), y + 0.010, (front + rear) / 2, 0.010, 0.190, front - rear + 0.050, 0.004);
    chrome.tube([v3(side * 0.055, 0.440, -1.420), v3(side * 0.060, 0.680, -1.540), v3(side * 0.060, y - 0.015, -1.600)], 0.012, 8);
  }
  dark.box(0, TAIL_LAMP.y, rear + 0.010, 0.560, 0.125, 0.008, 0.003);
  for (const side of [1, -1]) dark.box(side * 0.20, y - 0.010, rear + 0.014, 0.018, 0.050, 0.010, 0.002);
}

function buildLamps(parts) {
  const [chrome, lens, dark, tail, amber, reverse] = ['chrome', 'lens', 'dark', 'tail', 'amber', 'reverse'].map((name) => parts.of(name));
  chrome.tube([v3(-0.175, LAMP.y - 0.075, LAMP.z - 0.030), v3(0, LAMP.y - 0.075, LAMP.z - 0.030), v3(0.175, LAMP.y - 0.075, LAMP.z - 0.030)], 0.0075, 7);
  for (const side of [1, -1]) {
    const x = side * LAMP.x;
    dark.add(new THREE.SphereGeometry(LAMP.radius * 1.04, 26, 12, 0, Math.PI * 2, 0, ACROSS).rotateX(-ACROSS).scale(1, 1, 1.05), placed(x, LAMP.y, LAMP.z));
    chrome.add(new THREE.TorusGeometry(LAMP.radius * 1.02, 0.0075, 10, 34), placed(x, LAMP.y, LAMP.z + 0.003));
    lens.add(new THREE.SphereGeometry(LAMP.radius, 24, 10, 0, Math.PI * 2, 0, ACROSS).rotateX(ACROSS).scale(1, 1, 0.28), placed(x, LAMP.y, LAMP.z));
    chrome.add(rod(0.008, 0.05, 10), placed(x, LAMP.y - 0.070, LAMP.z - 0.030));
    chrome.add(rod(0.008, 0.07, 10), placed(side * 0.150, tubTop(LAMP.z) + 0.010, LAMP.z - 0.030));
    amber.box(side * 0.215, tubTop(1.52) + 0.018, 1.50, 0.050, 0.026, 0.040, 0.008);
    const at = [side * TAIL_LAMP.x, TAIL_LAMP.y, WING.rear - 0.004];
    dark.add(rod(0.048, 0.022, 22).rotateX(ACROSS), placed(at[0], at[1], at[2] + 0.010));
    tail.add(rod(0.040, 0.020, 24).rotateX(ACROSS), placed(...at));
    amber.add(rod(0.020, 0.018, 16).rotateX(ACROSS), placed(side * (TAIL_LAMP.x + 0.075), at[1], at[2]));
  }
  reverse.box(0, 0.330, -1.463, 0.050, 0.030, 0.014, 0.005);
}

function buildMirrors(parts) {
  const [dark, chrome, mirror] = ['dark', 'chrome', 'mirror'].map((name) => parts.of(name));
  const { x, y, z, radius } = MIRROR;
  for (const side of [1, -1]) {
    chrome.tube([v3(side * 0.245, 0.620, z + 0.02), v3(side * 0.310, 0.715, z + 0.02), v3(side * x, y - radius * 0.5, z + 0.012)], 0.0065, 7);
    dark.add(new THREE.SphereGeometry(radius * 1.12, 22, 10, 0, Math.PI * 2, 0, ACROSS).rotateX(ACROSS).scale(1.25, 1, 0.9), placed(side * x, y, z));
    mirror.add(new THREE.CircleGeometry(radius, 30).rotateY(Math.PI).scale(1.25, 1, 1), placed(side * x, y, z - 0.003));
    dark.add(new THREE.TorusGeometry(radius * 1.05, radius * 0.09, 8, 36).scale(1.25, 1, 1), placed(side * x, y, z - 0.002));
  }
}

function buildScreen(parts, shape) {
  const { glass: { height, panes: [widthAt] } } = shape.screen;
  parts.of('glass').patch(24, 8, (a, b) => {
    const [from, to] = widthAt(b);
    return shape.screenPoint(lerp(from, to, a), b * height);
  }, { mirror: false });
  const side = (s) => Array.from({ length: 13 }, (_, i) => shape.screenPoint(s * widthAt(i / 12)[1], (i / 12) * height));
  const top = Array.from({ length: 9 }, (_, i) => shape.screenPoint(lerp(-1, 1, (i + 1) / 10) * widthAt(1)[1], height));
  const edge = paced([...side(-1), ...top, ...side(1).reverse()], 60);
  parts.of('rubber').tube(edge, 0.0045, 6);
}

function buildSeat(parts) {
  const [seat, webbing, dark] = ['seat', 'webbing', 'dark'].map((name) => parts.of(name));
  seat.box(0, 0.395, -0.03, 0.36, 0.060, 0.40, 0.026).box(0, 0.620, -0.225, 0.37, 0.44, 0.050, 0.024, [-0.16, 0, 0]);
  dark.box(0, 0.40, 0.42, 0.44, 0.44, 0.03, 0.01);
  for (const side of [1, -1]) webbing.box(side * 0.085, 0.760, -0.218, 0.042, 0.200, 0.012, 0.004, [-0.16, 0, 0]);
}

// Just enough of a wheel and a panel for whoever looks in from the street.
function buildDashboard(material, { seats: { lift, ahead }, ...car }) {
  const { x, tilt, radius, ...wheel } = wheelOf(car);
  const at = v3(x, wheel.y + lift, wheel.z + ahead);
  const wheelAt = placed(at.x, at.y, at.z, tilt);
  const dash = new PartMesh().box(0, tubTop(0.44) + 0.006, 0.440, 0.27, 0.080, 0.030, 0.012);
  dash.add(new THREE.TorusGeometry(radius, 0.0130, 9, 40), wheelAt).add(new THREE.CylinderGeometry(0.030, 0.030, 0.03, 18).rotateX(ACROSS), wheelAt);
  for (const turn of [0, 2.094, 4.189]) dash.add(new THREE.BoxGeometry(0.020, radius, 0.006).translate(0, -radius / 2, 0).applyMatrix4(new THREE.Matrix4().makeRotationZ(turn)), wheelAt);
  return dash.tube([at, v3(0, at.y - 0.05, at.z + 0.10), v3(0, at.y - 0.11, 0.50)], 0.013, 8).build(material);
}

// What the air did not blow off: a little on the nose, a little on the pods behind the seats.
function buildSnow(shape, material) {
  const heap = ({ x: [x0, x1], z: [z0, z1], on, depth, seed }) => new PartMesh().patch(24, 18, (a, b) => {
    const [x, z] = [lerp(x0, x1, b), lerp(z0, z1, a)];
    const inset = Math.min(x - x0, x1 - x, z - z0, z1 - z);
    const wander = valueNoise(x * 9 + seed, z * 9) * 0.07 + valueNoise(x * 26, z * 26 + seed) * 0.02;
    const thick = clamp((inset - wander) / 0.045, 0, 1);
    return v3(x, on(x, z) + depth * Math.sqrt(1 - (1 - thick) ** 2) - 0.014 * (1 - thick), z);
  }, { mirror: false, minUp: 0.4 }).geometry();
  const snow = new PartMesh();
  for (const side of [1, -1]) snow.add(heap({ x: side > 0 ? [0.27, 0.585] : [-0.585, -0.27], z: [-0.765, -0.560], on: () => POD.top, depth: 0.026, seed: 5 + side }));
  return snow.add(heap({ x: [-0.150, 0.150], z: [1.57, 1.84], on: (x, z) => shape.deckPoint(z, x / (tubHalf(z) - TUB.rounding)).y, depth: 0.024, seed: 21 })).build(material);
}

function assembleRacer(car, materials, root, bodywork) {
  const { shape } = car;
  const parts = new Parts(bodywork);
  buildTub(parts, shape);
  buildPods(parts, shape);
  buildNumbers(parts, shape);
  buildSuspension(parts);
  buildEngine(parts);
  buildHoop(parts);
  buildRackLegs(parts);
  buildWing(parts);
  buildLamps(parts);
  buildMirrors(parts);
  buildScreen(parts, shape);
  buildSeat(parts);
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

// There is no door. One steps over the side and holds on to the hoop.
class OverTheSide {
  constructor({ coachRoot }) {
    this.coachRoot = coachRoot;
  }

  get corner() {
    return this.coachRoot.localToWorld(v3(HOOP.half * 0.86, 0.985, HOOP.z));
  }

  cutNext() {}

  swing() {}

  follow() {}
}

export const RACER_COACHWORK = { solid: RACER_SOLID, materials: racerSkin, assemble: assembleRacer, Door: OverTheSide };
