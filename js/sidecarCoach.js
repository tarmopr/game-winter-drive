import * as THREE from 'three';
import { clamp, lerp, valueNoise } from './util.js';
import { PartMesh, v3 } from './partMesh.js';
import { Parts } from './carBody.js';
import { skirtCloth } from './carCoats.js';
import { lacquerOf, lampMaterials, windowGlass } from './carMaterials.js';
import { SIDECAR_SOLID } from './carVolume.js';
import { SIDECAR_STANCE } from './stance.js';
import { Windscreen } from './windscreen.js';
import { ACROSS, placed, rod } from './carpentry.js';
import { canvasOf, textureOf } from './coachwork.js';
import { BARS, BASKET, BESIDE, FENDER, HUB_Y, LUGGAGE, OPENING, PILLION, SADDLE, SCREEN, STEERS_ABOUT, STEM, TANK, WHEEL, basketDeck, onFork, openingHalf, tankTop } from './sidecarShape.js';
import { SKI, skiHalf, skiHeight } from './loneSki.js';

const [FRONT_AXLE, REAR_AXLE] = SIDECAR_STANCE.axles;
const FONT = '"Overpass", Arial, sans-serif';
const CREAM = 0xe6e1d2;
const FRONT_HUB = v3(0, HUB_Y, FRONT_AXLE);
export const LAMP = { y: 0.905, z: 0.600, radius: 0.086 };
export const TAIL_LAMP = { x: 0, y: 0.640 };
const LEGS_APART = 0.080;
const CYLINDER = { y: 0.445, z: 0.150, from: 0.120, to: 0.345, radius: 0.064 };
const APRON = { front: 0.075, back: -0.225 };
const linear = (hex) => `vec3(${new THREE.Color(hex).toArray().map((v) => v.toFixed(4)).join(', ')})`;

// Lines drawn by a steady hand, one round the basket and one along the tank.
const LIVERY = /* glsl */ `
{
  float rises = fwidth(bodyAt.y) + 0.0005;
  float height = bodyAt.x < -0.35 ? bodyAt.y - 0.652 - 0.05 * bodyAt.z * bodyAt.z : bodyAt.y - 0.800 - 0.10 * bodyAt.z;
  float line = smoothstep(0.0042 + rises, 0.0042 - rises, abs(height)) + smoothstep(0.0016 + rises, 0.0016 - rises, abs(height + 0.013));
  diffuseColor.rgb = mix(diffuseColor.rgb, ${linear(CREAM)}, min(line, 1.0) * min(1.0, 0.0084 / rises));
}
`;

function sidecarSkin(car, environment, bodywork) {
  const { shape, paints } = car;
  const lacquer = lacquerOf(paints[0], environment);
  const { saltGlsl, openingsGlsl } = shape;
  const cloth = Object.assign(textureOf(skirtCloth()), { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  const { tail } = lampMaterials(car, bodywork);
  // The lamp turns with the fork, and the pattern of its glass with it.
  const { lens } = lampMaterials(car, { inverse: { value: new THREE.Matrix4() } });
  return {
    paint: bodywork.painted(lacquer, { livery: LIVERY, saltGlsl, fragmentColor: openingsGlsl }),
    paintedTrim: bodywork.painted({ ...lacquer, side: THREE.DoubleSide }, { saltGlsl }),
    lining: bodywork.inside({ color: 0x4a4238, roughness: 0.95, side: THREE.BackSide }, { ambient: 0.4, fragmentColor: openingsGlsl }),
    casting: bodywork.material({ color: 0xa2a6a6, roughness: 0.55, metalness: 0.35, envMap: environment, envMapIntensity: 1.1 }, { salt: 0.4 }),
    odd: bodywork.material({ ...lacquerOf(0x8f1d16, environment), side: THREE.DoubleSide }, { salt: 0.6, saltGlsl }),
    pipes: bodywork.material({ color: 0x86796c, roughness: 0.36, metalness: 0.9, envMap: environment, envMapIntensity: 1.2 }, { salt: 0.4 }),
    leather: bodywork.material({ color: 0x2a1910, roughness: 0.62 }, { salt: 0.05, wrap: 0.1 }),
    apron: bodywork.material({ map: cloth, roughness: 1, side: THREE.DoubleSide }, { salt: 0.1, wrap: 0.3 }),
    brass: bodywork.material({ color: 0xb98a3c, roughness: 0.28, metalness: 1, envMap: environment, envMapIntensity: 1.8 }, { salt: 0.2 }),
    glass: windowGlass(environment, bodywork, { below: basketDeck(SCREEN.z) - 0.01, rim: 0.03 }),
    tail, lens,
  };
}

const motto = () => {
  const canvas = canvasOf(768, 128);
  const ctx = canvas.getContext('2d');
  Object.assign(ctx, { textAlign: 'center', textBaseline: 'middle', fillStyle: '#ece7d8', font: `italic 800 96px ${FONT}` });
  ctx.fillText('EI OLE TAKSO', 384, 70, 740);
  return canvas;
};

// Bent over a wheel, from one angle to another, counted from the top towards the front.
function mudguard(part, { x = 0, y = 0, z = 0, from, to, half = FENDER.half, over = FENDER.over }) {
  const radius = WHEEL.radius + over;
  return part.patch(44, 12, (a, b) => {
    const angle = lerp(to, from, a);
    const across = lerp(-1, 1, b);
    const r = radius - 0.036 * Math.abs(across) ** 3.2;
    return v3(x + half * across, y + r * Math.cos(angle), z + r * Math.sin(angle));
  }, { mirror: false });
}

function stay(part, axle, x, y, angle, half) {
  const r = WHEEL.radius + 0.030;
  for (const side of [1, -1]) part.tube([v3(x + side * 0.062, y, axle), v3(x + side * half, y + r * 0.55 * Math.cos(angle), axle + r * 0.55 * Math.sin(angle)), v3(x + side * half, y + r * Math.cos(angle), axle + r * Math.sin(angle))], 0.0055, 6);
}

function buildBasket(parts, shape) {
  const [paint, lining, rubber, chrome, dark] = ['paint', 'lining', 'rubber', 'chrome', 'dark'].map((name) => parts.of(name));
  const skin = (a, b) => shape.basketSection(lerp(BASKET.rear, BASKET.front, a), b);
  for (const part of [paint, lining]) part.patch(84, 72, skin, { mirror: false, flip: true });
  paint.patch(6, 40, (a, b) => {
    const edge = shape.basketSection(BASKET.rear, b);
    return v3(lerp(BASKET.x, edge.x, a), lerp(0.565, edge.y, a), BASKET.rear - 0.012 * (1 - a * a));
  }, { mirror: false });

  const { middle, half, wide, squareness } = OPENING;
  const rim = Array.from({ length: 57 }, (_, i) => {
    const angle = (i / 56) * Math.PI * 2;
    const bent = (value) => Math.sign(value) * Math.abs(value) ** (2 / squareness);
    const [across, z] = [bent(Math.sin(angle)) * wide, middle + bent(Math.cos(angle)) * half];
    return v3(BASKET.x + across, shape.basketSkin(z, across) + 0.002, z);
  });
  rubber.tube(rim, 0.0105, 8);

  // A seat for one, or for as many as there is no other room for.
  parts.of('leather').box(BASKET.x, 0.520, -0.300, 0.40, 0.185, 0.36, 0.040).box(BASKET.x, 0.680, -0.515, 0.40, 0.34, 0.070, 0.032, [-0.20, 0, 0]);
  dark.box(BASKET.x, 0.360, -0.14, 0.36, 0.012, 0.80, 0.004);

  // A bow to hold on to, for whoever is asked not to scream, and the lid behind the seat.
  const bow = Array.from({ length: 17 }, (_, i) => {
    const [across, up] = [lerp(-0.150, 0.150, i / 16), Math.sin((i / 16) * Math.PI) ** 0.45];
    return v3(BASKET.x + across, shape.basketSkin(0.115, across) + 0.052 * up - 0.006, 0.115 + 0.012 * up);
  });
  chrome.tube(bow, 0.0070, 8);
  const lid = Array.from({ length: 41 }, (_, i) => {
    const angle = (i / 40) * Math.PI * 2;
    const [across, z] = [0.165 * Math.sign(Math.sin(angle)) * Math.abs(Math.sin(angle)) ** 0.6, -0.800 + 0.115 * Math.sign(Math.cos(angle)) * Math.abs(Math.cos(angle)) ** 0.6];
    return v3(BASKET.x + across, shape.basketSkin(z, across) + 0.0005, z);
  });
  dark.tube(lid, 0.0028, 5);
  chrome.box(BASKET.x, shape.basketSkin(-0.905, 0) + 0.004, -0.905, 0.045, 0.012, 0.018, 0.004);
  parts.picture(motto(), (a, b) => shape.basketSection(lerp(0.17, 0.47, 1 - a), lerp(0.735, 0.690, b)).add(v3(-0.0015, 0, 0)), {});
}

// Somebody's festive apron, buttoned on so that no snow gets in. It has more stripes than the law asks for.
function buildApron(parts, shape) {
  const { front, back } = APRON;
  parts.of('apron').patch(40, 16, (a, b) => {
    const z = lerp(back, front, b);
    const reach = Math.max(openingHalf(z), 0.03) + 0.020;
    const across = lerp(-1, 1, a) * reach;
    const sags = 0.030 * (1 - (across / reach) ** 2) * Math.sin(Math.PI * clamp(1 - b * 0.8, 0, 1)) + 0.0035 * Math.sin(across * 110) * (1 - b);
    return v3(BASKET.x + across, shape.basketSkin(z, across) + 0.013 - sags, z);
  }, { mirror: false, flip: true });
  for (let i = 0; i <= 8; i++) {
    const angle = lerp(-1, 1, i / 8);
    const z = lerp(back + 0.02, front - 0.012, 1 - Math.abs(angle) ** 1.6);
    const across = Math.sign(angle) * openingHalf(z) * Math.min(1, Math.abs(angle) * 3) * 1.045;
    parts.of('chrome').add(new THREE.SphereGeometry(0.0062, 10, 6), placed(BASKET.x + across, shape.basketSkin(z, across) + 0.0145, z));
  }
}

function buildChassis(parts) {
  const [dark, casting, chrome] = ['dark', 'casting', 'chrome'].map((name) => parts.of(name));
  const tube = (points, radius = 0.0165) => dark.tube(points.map((p) => v3(...p)), radius, 9);
  for (const side of [1, -1]) {
    // One tube from the steering head under the engine and back to the rear wheel.
    tube([[side * 0.022, 0.840, 0.470], [side * 0.085, 0.600, 0.425], [side * 0.125, 0.300, 0.345], [side * 0.128, 0.235, 0.260], [side * 0.128, 0.232, -0.100], [side * 0.122, 0.240, -0.380], [side * 0.105, 0.330, -0.600], [side * 0.098, 0.350, REAR_AXLE + 0.02]]);
    tube([[side * 0.030, 0.745, 0.400], [side * 0.055, 0.725, 0.100], [side * 0.085, 0.690, -0.180], [side * 0.108, 0.620, -0.420], [side * 0.104, 0.560, REAR_AXLE]]);
    tube([[side * 0.100, 0.640, -0.330], [side * 0.112, 0.440, -0.350], [side * 0.120, 0.245, -0.330]], 0.0135);
    // A spring on either side of the rear hub, inside a tin.
    casting.add(rod(0.030, 0.230, 18), placed(side * 0.108, 0.430, REAR_AXLE)).add(rod(0.034, 0.030, 18), placed(side * 0.108, 0.305, REAR_AXLE));
    chrome.add(rod(0.022, 0.300, 16), placed(side * 0.108, 0.440, REAR_AXLE));
    chrome.add(rod(0.012, 0.115, 12).rotateZ(ACROSS), placed(side * 0.215, 0.345, -0.170));
    parts.of('rubber').add(rod(0.021, 0.090, 14).rotateZ(ACROSS), placed(side * 0.245, 0.345, -0.170));
  }
  dark.add(rod(0.030, 0.150, 18), new THREE.Matrix4().makeRotationX(-0.464).setPosition(onFork(0.555)));

  // What holds the basket: a frame of its own, four arms and a good deal of trust.
  tube([[-0.460, 0.262, 0.440], [-0.460, 0.255, 0.200], [-0.460, 0.255, -0.500], [-0.470, 0.300, -0.860]], 0.019);
  tube([[-0.960, 0.300, 0.340], [-0.985, 0.262, 0.160], [-0.985, 0.258, -0.450], [-0.950, 0.300, -0.860]], 0.019);
  tube([[-0.460, 0.262, 0.440], [-0.600, 0.300, 0.500], [-0.840, 0.315, 0.470], [-0.960, 0.300, 0.340]], 0.019);
  tube([[-0.470, 0.300, -0.860], [-0.710, 0.310, -0.880], [-0.950, 0.300, -0.860]], 0.017);
  tube([[-0.120, 0.235, 0.255], [-0.300, 0.245, 0.250], [-0.985, 0.262, 0.230]], 0.021);
  tube([[-0.120, 0.250, -0.400], [-0.300, 0.255, -0.470], [-0.985, 0.275, BESIDE.z], [BESIDE.x + 0.075, HUB_Y - 0.02, BESIDE.z]], 0.023);
  tube([[-0.060, 0.695, 0.443], [-0.240, 0.500, 0.390], [-0.455, 0.285, 0.330]], 0.0150);
  tube([[-0.095, 0.640, -0.330], [-0.280, 0.450, -0.360], [-0.455, 0.280, -0.380]], 0.0150);
  for (const [x, y, z] of [[-0.062, 0.692, 0.442], [-0.104, 0.630, -0.332], [-0.128, 0.235, 0.255], [-0.460, 0.258, 0.250], [-0.128, 0.250, -0.400], [-0.460, 0.258, -0.470], [-0.455, 0.285, 0.330], [-0.455, 0.280, -0.380]]) casting.add(new THREE.SphereGeometry(0.029, 14, 10), placed(x, y, z));
  // Leaf springs, bent like a C, carry the back of the basket.
  for (const x of [-0.560, -0.880]) for (let leaf = 0; leaf < 3; leaf++) {
    const r = 0.070 - leaf * 0.007;
    dark.tube(Array.from({ length: 9 }, (_, i) => v3(x, 0.372 + r * Math.sin(-2.0 + i * 0.44), -0.880 - r * Math.cos(-2.0 + i * 0.44))), 0.0065, 6, 1);
  }
  for (const x of [-0.560, -0.880]) parts.of('rubber').add(rod(0.026, 0.050, 14), placed(x, 0.300, 0.255));
}

// Two cylinders that look away from each other, like most brothers.
function buildEngine(parts) {
  const [casting, dark, chrome, pipes, rubber] = ['casting', 'dark', 'chrome', 'pipes', 'rubber'].map((name) => parts.of(name));
  const { y, z, from, to, radius } = CYLINDER;
  casting.box(0, 0.420, 0.150, 0.225, 0.270, 0.330, 0.050).box(0, 0.270, 0.140, 0.190, 0.060, 0.300, 0.020).add(rod(0.112, 0.060, 30).rotateX(ACROSS), placed(0, 0.455, 0.325)).add(rod(0.086, 0.020, 26, 0.070).rotateX(ACROSS), placed(0, 0.455, 0.362));
  casting.box(0, 0.215, 0.140, 0.165, 0.090, 0.250, 0.016);
  for (let i = 0; i < 6; i++) casting.box(0, 0.212, 0.045 + i * 0.038, 0.182, 0.066, 0.007, 0.002);
  casting.box(0, 0.420, -0.110, 0.170, 0.225, 0.230, 0.040).box(0, 0.560, 0.120, 0.150, 0.040, 0.200, 0.016);
  for (const side of [1, -1]) {
    const across = (x, r, wide, sides = 24) => rod(r, wide, sides).rotateZ(ACROSS);
    dark.add(across(0, radius * 0.86, to - from), placed(side * (from + to) / 2, y, z));
    for (let i = 0; i < 9; i++) casting.add(across(0, radius * (1.30 - 0.05 * (i % 2)), 0.0065), placed(side * lerp(from + 0.012, to - 0.075, i / 8), y, z));
    casting.box(side * (to - 0.035), y, z, 0.050, radius * 2.3, radius * 2.3, 0.022);
    for (let i = 0; i < 4; i++) casting.box(side * (to - 0.056 + i * 0.013), y, z, 0.0055, radius * 2.75, radius * 2.6, 0.002);
    casting.box(side * (to + 0.012), y, z, 0.052, radius * 1.75, radius * 2.0, 0.030);
    chrome.add(across(0, 0.011, 0.012, 6), placed(side * (to + 0.042), y, z));
    for (const lift of [0.052, 0.078]) chrome.tube([v3(side * from, y + lift * 0.6, z + 0.030), v3(side * lerp(from, to, 0.5), y + lift, z + 0.030), v3(side * (to - 0.050), y + lift, z + 0.030)], 0.0065, 7);
    // Air from behind, and a pipe that runs down and back.
    casting.box(side * 0.235, y + 0.030, z - 0.150, 0.058, 0.090, 0.075, 0.014).add(rod(0.026, 0.045, 16), placed(side * 0.235, y - 0.030, z - 0.150));
    dark.tube([v3(side * 0.235, y + 0.035, z - 0.185), v3(side * 0.225, y + 0.050, z - 0.230), v3(side * 0.140, y + 0.085, z - 0.260), v3(side * 0.060, y + 0.095, z - 0.250)], 0.021, 10);
    pipes.tube([v3(side * (to - 0.040), y - 0.030, z + 0.050), v3(side * (to - 0.045), y - 0.075, z + 0.105), v3(side * (to - 0.085), 0.300, z + 0.090), v3(side * 0.205, 0.262, z - 0.060), v3(side * 0.180, 0.255, -0.250), v3(side * 0.172, 0.265, -0.420)], 0.0205, 12);
    pipes.add(new THREE.LatheGeometry([[0.021, 0], [0.043, 0.075], [0.046, 0.200], [0.046, 0.470], [0.036, 0.560], [0.022, 0.600], [0.019, 0.600], [0.019, 0.570]].map(([r, h]) => new THREE.Vector2(r, h)), 20).rotateX(-ACROSS - 0.05), placed(side * 0.172, 0.262, -0.400));
    rubber.tube([v3(side * (to - 0.035), y + 0.060, z - 0.040), v3(side * 0.230, y + 0.150, z - 0.020), v3(side * 0.060, y + 0.140, z + 0.040)], 0.0048, 6);
  }
  // The shaft and the box it ends in, on the side that nothing else wants.
  dark.tube([v3(-0.070, 0.390, -0.200), v3(-0.072, 0.388, -0.420), v3(-0.074, 0.385, REAR_AXLE + 0.05)], 0.018, 10);
  casting.add(rod(0.085, 0.060, 26).rotateZ(ACROSS), placed(-0.085, HUB_Y, REAR_AXLE));
  chrome.tube([v3(0.100, 0.470, -0.150), v3(0.150, 0.480, -0.155), v3(0.165, 0.560, -0.210), v3(0.170, 0.610, -0.245)], 0.0085, 8);
  rubber.add(rod(0.014, 0.075, 12).rotateZ(ACROSS), placed(0.200, 0.618, -0.250));
}

function buildTank(parts, shape) {
  const [paint, rubber, chrome] = ['paint', 'rubber', 'chrome'].map((name) => parts.of(name));
  paint.patch(48, 26, (a, b) => shape.tankSection(lerp(TANK.rear, TANK.front, a), b), { flip: true });
  // Two pads for the knees, worn through at the same time as the trousers.
  rubber.patch(8, 32, (a, b) => {
    const angle = b * Math.PI * 2;
    const reach = Math.min(1, a * 1.15);
    const swells = a > 0.99 ? -0.004 : 0.009 * Math.sqrt(1 - Math.max(0, reach - 0.6) ** 2 * 5);
    return shape.tankSection(0.105 + 0.082 * reach * Math.sin(angle), 0.33 + 0.175 * reach * Math.cos(angle)).add(v3(swells, 0, 0));
  }, { flip: false });
  chrome.add(rod(0.036, 0.016, 26, 0.033), placed(0, tankTop(0.285) + 0.006, 0.285)).add(rod(0.012, 0.012, 14), placed(0, tankTop(0.285) + 0.019, 0.285));
}

// Leather over springs. The frame underneath has none to speak of.
function buildSaddle(parts, { z, y }, size) {
  const [leather, chrome] = ['leather', 'chrome'].map((name) => parts.of(name));
  const across = (a) => size * lerp(0.050, 0.150, clamp((0.62 - a) / 0.55, 0, 1) ** 0.8) * Math.sqrt(1 - clamp((0.10 - a) / 0.10, 0, 1) ** 2 * 0.75);
  const top = (a, b, sinks) => {
    const [half, along] = [across(a), z + size * lerp(-0.145, 0.170, a)];
    const height = y + 0.016 * Math.cos(a * 5.2) - 0.010 * (1 - b) - sinks * b ** 3;
    return v3(half * b, height, along);
  };
  leather.patch(30, 12, (a, b) => top(a, b, 0.030), { flip: true });
  leather.patch(30, 6, (a, b) => top(a, 1 - b * 0.12, 0.030).add(v3(0, -0.034 * b, 0)));
  for (const side of [1, -1]) {
    const coil = Array.from({ length: 41 }, (_, i) => v3(side * 0.082 * size + 0.020 * Math.cos(i * 0.9), y - 0.105 + i * 0.0021, z - 0.085 * size + 0.020 * Math.sin(i * 0.9)));
    chrome.tube(coil, 0.0038, 5);
  }
  chrome.tube([v3(-0.082 * size, y - 0.108, z - 0.085 * size), v3(0, y - 0.100, z - 0.030), v3(0, y - 0.050, z + 0.140 * size)], 0.0085, 7).tube([v3(0.082 * size, y - 0.108, z - 0.085 * size), v3(0, y - 0.100, z - 0.030), v3(0, y - 0.050, z + 0.140 * size)], 0.0085, 7);
}

function buildMudguards(parts) {
  const [trim, odd, dark, chrome, tail, amber, reverse] = ['paintedTrim', 'odd', 'dark', 'chrome', 'tail', 'amber', 'reverse'].map((name) => parts.of(name));
  mudguard(trim, { y: HUB_Y, z: REAR_AXLE, from: 0.75, to: -1.95 });
  stay(chrome, REAR_AXLE, 0, HUB_Y, -1.15, 0.080);
  // This one was red when it was found, and nobody has asked where that was.
  mudguard(odd, { x: BESIDE.x, y: HUB_Y, z: BESIDE.z, from: 1.25, to: -1.55, half: 0.088 });
  stay(dark, BESIDE.z, BESIDE.x, HUB_Y, -1.00, 0.084);
  stay(dark, BESIDE.z, BESIDE.x, HUB_Y, 0.80, 0.084);

  const end = v3(0, TAIL_LAMP.y, REAR_AXLE - Math.sqrt((WHEEL.radius + FENDER.over) ** 2 - (TAIL_LAMP.y - HUB_Y) ** 2));
  dark.add(rod(0.044, 0.050, 22).rotateX(ACROSS), placed(0, end.y, end.z - 0.012));
  tail.add(rod(0.037, 0.022, 24).rotateX(ACROSS), placed(0, end.y, end.z - 0.036));
  dark.box(0, 0.530, REAR_AXLE - WHEEL.radius - 0.043, 0.325, 0.085, 0.008, 0.003);
  chrome.tube([v3(-0.080, PILLION.y - 0.010, PILLION.z - 0.120), v3(0, PILLION.y + 0.026, PILLION.z - 0.170), v3(0.080, PILLION.y - 0.010, PILLION.z - 0.120)], 0.0080, 7);
  // One lamp for whoever meets the wide side in the dark.
  const crown = HUB_Y + WHEEL.radius + FENDER.over;
  dark.add(rod(0.021, 0.040, 14).rotateX(ACROSS), placed(BESIDE.x, crown + 0.018, BESIDE.z + 0.030));
  amber.add(new THREE.SphereGeometry(0.021, 14, 8, 0, Math.PI * 2, 0, ACROSS).rotateX(ACROSS), placed(BESIDE.x, crown + 0.018, BESIDE.z + 0.050));
  reverse.box(BASKET.x, 0.470, BASKET.rear - 0.002, 0.040, 0.026, 0.014, 0.005);
}

// Everything that turns with the front wheel and hangs on the springs: the upper half of the fork, the bars and the lamp.
function buildFork(parts) {
  const [paint, chrome, dark, rubber, lens, mirror, brass, casting] = ['paintedTrim', 'chrome', 'dark', 'rubber', 'lens', 'mirror', 'brass', 'casting'].map((name) => parts.of(name));
  for (const side of [1, -1]) {
    const x = side * LEGS_APART;
    chrome.tube([0.20, 0.45, 0.67].map((up) => onFork(up, 0, x)), 0.0165, 12);
    paint.tube([0.440, 0.50, 0.625].map((up) => onFork(up, 0, x)), 0.0265, 14);
    rubber.tube([0.330, 0.385, 0.440].map((up) => onFork(up, 0, x)), 0.0275, 12);
    for (let i = 0; i < 6; i++) rubber.add(new THREE.TorusGeometry(0.027, 0.0060, 6, 20).rotateX(ACROSS), new THREE.Matrix4().makeRotationX(-0.464).setPosition(onFork(0.340 + i * 0.019, 0, x)));

    const at = (out, up, back) => v3(side * out, STEM.y + up, STEM.z - back);
    const { half, up, back } = BARS;
    chrome.tube([at(0, 0.036, 0.006), at(0.070, 0.050, 0.006), at(0.165, 0.088, 0.066), at(0.235, 0.080, 0.175), at(half, up, back), at(half + 0.052, up - 0.008, back + 0.034)], 0.0115, 12);
    rubber.tube([at(half - 0.062, up + 0.008, back - 0.043), at(half, up, back), at(half + 0.060, up - 0.009, back + 0.040)], 0.0175, 12);
    chrome.tube([at(0.232, 0.066, 0.150), at(0.300, 0.054, 0.170), at(half + 0.050, 0.036, 0.240)], 0.0055, 7);
    chrome.tube([at(0.214, 0.086, 0.130), at(0.252, 0.150, 0.110), at(0.292, 0.196, 0.092)], 0.0050, 6);
    dark.add(new THREE.SphereGeometry(0.050, 20, 10, 0, Math.PI * 2, 0, ACROSS).rotateX(ACROSS).scale(1.15, 0.9, 0.55), placed(side * 0.297, STEM.y + 0.216, STEM.z - 0.092));
    mirror.add(new THREE.CircleGeometry(0.0475, 28).rotateY(Math.PI).scale(1.15, 0.9, 1), placed(side * 0.297, STEM.y + 0.216, STEM.z - 0.0935));
    dark.tube([at(0.220, 0.070, 0.150), at(0.135, 0.030, 0.020), onFork(0.560, 0.030, side * 0.055), onFork(0.420, 0.010, side * 0.050)], 0.0042, 6);
    casting.add(rod(0.014, 0.040, 12), new THREE.Matrix4().makeRotationX(-0.464).setPosition(onFork(0.690, 0, x)));
    paint.tube([onFork(0.545, 0.020, x), onFork(0.565, 0.095, side * 0.095)], 0.012, 8);
  }
  for (const [up, half] of [[0.665, 0.100], [0.460, 0.105]]) casting.add(new THREE.BoxGeometry(half * 2, 0.026, 0.070), new THREE.Matrix4().makeRotationX(-0.464).setPosition(onFork(up)));

  const { y, z, radius } = LAMP;
  paint.add(new THREE.SphereGeometry(radius * 1.10, 30, 16, 0, Math.PI * 2, 0, ACROSS).rotateX(-ACROSS).scale(1, 1, 1.45), placed(0, y, z));
  chrome.add(new THREE.TorusGeometry(radius * 1.05, 0.0095, 10, 40), placed(0, y, z + 0.004));
  lens.add(new THREE.SphereGeometry(radius, 28, 12, 0, Math.PI * 2, 0, ACROSS).rotateX(ACROSS).scale(1, 1, 0.30), placed(0, y, z));
  // A horn with a rubber ball. It has never lost its voice in the frost.
  brass.add(new THREE.LatheGeometry([[0.008, 0], [0.010, 0.080], [0.017, 0.120], [0.034, 0.150], [0.043, 0.158], [0.032, 0.146], [0.010, 0.110]].map(([r, h]) => new THREE.Vector2(r, h)), 20).rotateX(ACROSS), placed(0.172, STEM.y + 0.098, STEM.z - 0.020));
  rubber.add(new THREE.SphereGeometry(0.032, 16, 12).scale(1, 1, 1.25), placed(0.172, STEM.y + 0.098, STEM.z - 0.058));
}

// What goes up and down with the front wheel: the lower half of the fork and the mudguard. Measured from the hub.
function buildFrontGear(parts) {
  const [trim, casting, chrome] = ['paintedTrim', 'casting', 'chrome'].map((name) => parts.of(name));
  for (const side of [1, -1]) {
    casting.tube([-0.035, 0.12, 0.340].map((up) => onFork(up, 0, side * LEGS_APART).sub(FRONT_HUB)), 0.0225, 12);
    chrome.add(rod(0.015, 0.030, 12).rotateZ(ACROSS), placed(side * 0.108, 0, 0));
  }
  casting.add(rod(0.088, 0.030, 28).rotateZ(ACROSS), placed(0.052, 0, 0));
  mudguard(trim, { from: 0.62, to: -1.75, over: 0.034, half: 0.070 });
  stay(chrome, 0, 0, 0, -1.20, 0.068);
}

// The wheel beside stands on half a pair of skis. Where the other half went is another story.
function buildSki(parts) {
  const { half, front, rear, thick } = SKI;
  const under = -WHEEL.radius - thick + 0.004;
  const wood = parts.of('wood');
  for (const [lift, flip] of [[thick, true], [0, false]]) wood.patch(60, 6, (a, b) => {
    const z = lerp(rear, front, a);
    return v3(skiHalf(z) * b, under + skiHeight(z) + lift - (lift ? 0.004 * b ** 4 : 0), z);
  }, { flip });
  wood.patch(60, 2, (a, b) => {
    const z = lerp(rear, front, a);
    return v3(skiHalf(z), under + skiHeight(z) + b * (thick - 0.004), z);
  }, { flip: true });
  const [leather, casting] = ['leather', 'casting'].map((name) => parts.of(name));
  for (const z of [0.115, -0.115]) {
    const on = under + thick;
    const over = WHEEL.radius * (1 - Math.cos(Math.asin(Math.abs(z) / WHEEL.radius)));
    leather.tube([v3(half + 0.002, on, z), v3(half + 0.002, on + 0.030, z * 0.99), v3(0.045, on + over + 0.060, z * 0.96), v3(0, on + over + 0.066, z * 0.95), v3(-0.045, on + over + 0.060, z * 0.96), v3(-half - 0.002, on + 0.030, z * 0.99), v3(-half - 0.002, on, z)], 0.0095, 6);
    casting.box(half + 0.004, on + 0.018, z, 0.008, 0.028, 0.034, 0.003).box(-half - 0.004, on + 0.018, z, 0.008, 0.028, 0.034, 0.003);
  }
}

function buildScreen(parts, shape) {
  const { glass: { height, panes: [widthAt] } } = shape.screen;
  parts.of('glass').patch(22, 8, (a, b) => {
    const [from, to] = widthAt(b);
    return shape.screenPoint(lerp(from, to, a), b * height);
  }, { mirror: false });
  const side = (s) => Array.from({ length: 11 }, (_, i) => shape.screenPoint(s * widthAt(i / 10)[1], (i / 10) * height));
  const top = Array.from({ length: 8 }, (_, i) => shape.screenPoint(lerp(-1, 1, (i + 1) / 9) * widthAt(1)[1], height));
  const foot = Array.from({ length: 8 }, (_, i) => shape.screenPoint(lerp(1, -1, (i + 1) / 9) * widthAt(0)[1], 0));
  const edge = [...side(-1), ...top, ...side(1).reverse(), ...foot];
  parts.of('chrome').tube([...edge, edge[0]], 0.0052, 6);
}

// The parcels ride behind the passenger, on tubes that once were a bed.
function buildRackFeet(parts) {
  const chrome = parts.of('chrome');
  const under = LUGGAGE.floor - 0.018;
  const [front, rear] = [LUGGAGE.back + 0.10, LUGGAGE.back - 0.64];
  for (const side of [1, -1]) {
    const x = BASKET.x + side * 0.36;
    chrome.tube([v3(x, under, front), v3(x, under, (front + rear) / 2), v3(x, under, rear)], 0.0110, 7);
    chrome.tube([v3(BASKET.x + side * 0.245, 0.300, -0.860), v3(BASKET.x + side * 0.290, 0.560, -0.930), v3(x, under, -0.960)], 0.0110, 7);
    chrome.tube([v3(BASKET.x + side * 0.240, 0.305, -0.860), v3(BASKET.x + side * 0.290, 0.560, -1.120), v3(x, under, rear + 0.10)], 0.0110, 7);
  }
  for (const z of [front, (front + rear) / 2, rear]) chrome.tube([v3(BASKET.x - 0.40, under + 0.004, z), v3(BASKET.x, under + 0.004, z), v3(BASKET.x + 0.40, under + 0.004, z)], 0.0095, 7);
}

// What the wind left: some on the nose of the basket, some on the lid, and a cap on the odd mudguard.
function buildSnow(shape, material) {
  const heap = ({ x: [x0, x1], z: [z0, z1], on, depth, seed }) => new PartMesh().patch(26, 18, (a, b) => {
    const [x, z] = [lerp(x0, x1, b), lerp(z0, z1, a)];
    const inset = Math.min(x - x0, x1 - x, z - z0, z1 - z);
    const wander = valueNoise(x * 7 + seed, z * 7) * 0.055 + valueNoise(x * 26, z * 26 + seed) * 0.014;
    const thick = clamp((inset - wander) / 0.060, 0, 1);
    return v3(x, on(x, z) + depth * Math.sqrt(1 - (1 - thick) ** 2) - 0.014 * (1 - thick), z);
  }, { mirror: false, minUp: 0.4 }).geometry();
  const onBasket = (x, z) => shape.basketSkin(z, x - BASKET.x);
  const onOddOne = (x, z) => shape.overWheel(BESIDE.z, z) - 0.036 * (Math.abs(x - BESIDE.x) / 0.088) ** 3.2;
  return new PartMesh()
    .add(heap({ x: [BASKET.x - 0.150, BASKET.x + 0.150], z: [0.16, 0.42], on: onBasket, depth: 0.022, seed: 21 }))
    .add(heap({ x: [BASKET.x - 0.170, BASKET.x + 0.170], z: [-0.93, -0.65], on: onBasket, depth: 0.026, seed: 4 }))
    .add(heap({ x: [BESIDE.x - 0.082, BESIDE.x + 0.082], z: [BESIDE.z - 0.17, BESIDE.z + 0.13], on: onOddOne, depth: 0.030, seed: 12 }))
    .build(material);
}

const builtOf = (bodywork, materials, assemble) => {
  const [group, parts] = [new THREE.Group(), new Parts(bodywork)];
  assemble(parts);
  parts.build(materials, group);
  return group;
};

// The fork, hung so that it turns about its own axis. Its lamp tells the glass where it has got to.
function hangFork(bodywork, materials, root) {
  const fork = builtOf(bodywork, materials, buildFork);
  const turning = new THREE.Group();
  turning.position.copy(FRONT_HUB);
  fork.position.copy(FRONT_HUB).negate();
  root.add(turning.add(fork));
  const { lens } = materials;
  fork.children.find(({ material }) => material === lens).onBeforeRender = () => {
    lens.uniforms.uBodyInverse.value.copy(fork.matrixWorld).invert();
    lens.uniformsNeedUpdate = true;
  };
  return (angle) => turning.quaternion.setFromAxisAngle(STEERS_ABOUT, angle);
}

function assembleSidecar({ shape }, materials, root, bodywork) {
  const parts = new Parts(bodywork);
  buildBasket(parts, shape);
  buildApron(parts, shape);
  buildChassis(parts);
  buildEngine(parts);
  buildTank(parts, shape);
  buildSaddle(parts, SADDLE, 1);
  buildSaddle(parts, PILLION, 0.92);
  buildMudguards(parts);
  buildScreen(parts, shape);
  parts.build(materials, root);
  root.add(buildSnow(shape, materials.snow));
  const [driverWindow, passengerWindow] = [new THREE.Group(), new THREE.Group()];
  return {
    driverWindow, passengerWindow,
    coversInside: [],
    seenFromStreet: [],
    windscreen: new Windscreen(shape.screen, bodywork, materials.dark, root),
    windsDown: v3(0, 0, 0),
    besideWheels: [[builtOf(bodywork, materials, buildFrontGear)], [], [builtOf(bodywork, materials, buildSki)]],
    turnFork: hangFork(bodywork, materials, root),
    light() {},
  };
}

export const SIDECAR_COACHWORK = { solid: SIDECAR_SOLID, materials: sidecarSkin, assemble: assembleSidecar, buildRackFeet };
