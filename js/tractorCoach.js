import * as THREE from 'three';
import { clamp, lerp } from './util.js';
import { PartMesh, v3 } from './partMesh.js';
import { Parts } from './carBody.js';
import { lacquerOf, lampMaterials } from './carMaterials.js';
import { TRACTOR_SOLID } from './carVolume.js';
import { TRACTOR_STANCE } from './stance.js';
import { Windscreen } from './windscreen.js';
import { canvasOf, speckle, textureOf } from './coachwork.js';
import { BOX, CAB, FENDER, HOOD, PANE, PIPE } from './tractorShape.js';

const [FRONT_AXLE, REAR_AXLE] = TRACTOR_STANCE.axles;
const FONT = '"Overpass", Arial, sans-serif';
const RIM_RED = 0x8f2015;
const BULB_AT = v3(0.0, CAB.roof - 0.13, -0.42);
const BULB_GLOW = new THREE.Color(1, 0.72, 0.40);
const CABIN_GLOW = new THREE.Color(1, 0.74, 0.44);
const CABIN_BRIGHTNESS = 0.55;
const LAMP = { radius: 0.080, z: 1.15 };
const SEAT = { y: 0.855, z: -0.585 };
const DOG_SEAT = { x: -0.425, y: 0.850, z: -0.57 };
const STREET_WHEEL = { x: 0, y: 0.88, z: 0.31, tilt: 0.95, radius: 0.20 };
const IN_CAB = v3(0, 0.25, -0.50);
const LID_OPENS = 1.1;
const CRANK = { x: -0.30, y: 0.62, z: 0.86, arm: 0.13, handle: 0.12 };
const SNOW = { depth: 0.10, wanders: 0.13 };

const placed = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);
const rod = (radius, length, sides = 16, top = radius) => new THREE.CylinderGeometry(top, radius, length, sides);
const ACROSS = Math.PI / 2;

// Boards that have stood outside for some winters. The grain runs along them, and no two are equally grey.
const woodGrain = (along, across, up) => /* glsl */ `
{
  float ring = bodyAt.${up} * 17.0 + bodyAt.${across} * 11.0;
  float grain = texture2D(uNoise, vec2(bodyAt.${along} * 0.55, ring)).r * 0.6 + texture2D(uNoise, vec2(bodyAt.${along} * 1.9, ring * 2.7)).r * 0.4;
  float weather = texture2D(uNoise, vec2(bodyAt.${along} * 0.35, bodyAt.${up} * 1.3 + bodyAt.${across})).g;
  float grey = dot(diffuseColor.rgb, vec3(0.33));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(grey * 1.05), smoothstep(0.35, 0.75, weather) * 0.6) * (0.50 + 0.85 * grain);
}
`;

function tractorSkin(car, environment, bodywork) {
  const { shape, paints } = car;
  const lacquer = { ...lacquerOf(paints[0], environment), roughness: 0.5, clearcoat: 0.6, clearcoatRoughness: 0.22, envMapIntensity: 1.2 };
  const { saltGlsl } = shape;
  const wood = (...axes) => bodywork.inside({ color: 0x9a8468, roughness: 0.92 }, { ambient: 0.9, fragmentColor: woodGrain(...axes) });
  return {
    paint: bodywork.painted(lacquer, { saltGlsl }),
    paintedTrim: bodywork.painted({ ...lacquer, side: THREE.DoubleSide }, { saltGlsl }),
    wheelPaint: bodywork.material({ ...lacquerOf(RIM_RED, environment), clearcoat: 0.4 }, { salt: 0.8 }),
    casting: bodywork.material({ color: 0x4b564d, roughness: 0.60, metalness: 0.2, envMap: environment, envMapIntensity: 0.7 }, { salt: 0.7 }),
    rust: bodywork.material({ color: 0x5a3019, roughness: 0.85 }, { salt: 0.2 }),
    post: wood('y', 'x', 'z'),
    board: wood('x', 'z', 'y'),
    rail: wood('z', 'x', 'y'),
    sauna: bodywork.inside({ color: 0xcfc8b4, roughness: 0.7 }, { ambient: 0.9 }),
    fleece: bodywork.inside({ color: 0xb8ab94, roughness: 1 }, { ambient: 0.9 }),
    rope: bodywork.inside({ color: 0x9c855a, roughness: 1 }, { ambient: 0.9 }),
    ...lampMaterials(car, bodywork),
    tube: new THREE.MeshBasicMaterial(),
  };
}

function drawn(width, height, draw) {
  const canvas = canvasOf(width, height);
  draw(canvas.getContext('2d'));
  return canvas;
}

function wornOff(ctx, width, height, count) {
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.55 * speckle(i, 3)})`;
    ctx.beginPath();
    ctx.arc((speckle(i * 3.1, 9) * 7.7 % 1) * width, (speckle(i * 1.7, 5) * 5.3 % 1) * height, 0.8 + 2.6 * speckle(i, 7), 0, 7);
    ctx.fill();
  }
}

// Painted by hand on the tailboard, by somebody who has been asked too often.
const itWorks = () => drawn(1024, 150, (ctx) => {
  Object.assign(ctx, { textAlign: 'center', textBaseline: 'middle', fillStyle: '#f0e7cf', font: `800 118px ${FONT}` });
  let x = 150;
  for (const [i, letter] of [...'KÄIB KÜLL'].entries()) {
    ctx.save();
    ctx.translate(x, 80 + 7 * (speckle(i * 2.7, 4) - 0.5));
    ctx.rotate(0.10 * (speckle(i * 1.9, 11) - 0.5));
    ctx.fillText(letter, 0, 0);
    ctx.restore();
    x += letter === ' ' ? 62 : 92;
  }
  wornOff(ctx, 1024, 150, 260);
});

const nameplate = () => drawn(512, 96, (ctx) => {
  ctx.fillStyle = '#7d1a12';
  ctx.beginPath();
  ctx.roundRect(4, 4, 504, 88, 40);
  ctx.fill();
  Object.assign(ctx, { strokeStyle: '#d9d2bd', lineWidth: 7, textAlign: 'center', textBaseline: 'middle', fillStyle: '#ece5d0', font: `italic 800 58px ${FONT}` });
  ctx.stroke();
  ctx.fillText('Jonnipunn', 256, 53, 440);
});

const kitchenCloth = () => drawn(512, 64, (ctx) => {
  ctx.fillStyle = '#d8d0bf';
  ctx.fillRect(0, 0, 512, 64);
  ctx.fillStyle = 'rgba(150, 22, 18, 0.55)';
  for (let x = 0; x < 512; x += 32) ctx.fillRect(x, 0, 16, 64);
  for (let y = 0; y < 64; y += 32) ctx.fillRect(0, y, 512, 16);
});

// The bonnet, and the shell with the grille that closes it in front.
function buildHood(parts, shape) {
  const paint = parts.of('paint');
  const shell = 1.13;
  paint.patch(10, 30, (a, b) => shape.hoodSection(lerp(HOOD.rear, shell, a), b), { flip: true });
  const face = (a, b) => {
    const angle = a * Math.PI * 0.5;
    const z = a < 0.5 ? lerp(shell, HOOD.face, a / 0.5) : HOOD.face + (HOOD.front - HOOD.face) * Math.sin((a - 0.5) * Math.PI) ** 0.62;
    const shrinks = a < 0.5 ? 1 : Math.max(0, Math.cos((a - 0.5) * Math.PI)) ** 0.42;
    const swells = 1 + 0.045 * Math.min(1, angle * 3);
    const p = b < 0.12 ? v3(HOOD.halfWidth * (b / 0.12), HOOD.chin, z) : shape.hoodSection(z, (b - 0.12) / 0.88, HOOD.chin);
    const middle = 0.77;
    return v3(p.x * swells * shrinks, middle + (p.y - middle) * swells * shrinks, z);
  };
  paint.patch(28, 36, face, { flip: true });

  const [dark, chrome, rubber] = ['dark', 'chrome', 'rubber'].map((name) => parts.of(name));
  dark.box(0, 0.74, HOOD.front + 0.003, 0.235, 0.40, 0.012, 0.05);
  for (let i = 0; i < 7; i++) paint.box((i - 3) * 0.032, 0.74, HOOD.front + 0.008, 0.011, 0.385 - 0.012 * Math.abs(i - 3), 0.014, 0.004);
  paint.box(0, 0.74, HOOD.front + 0.013, 0.225, 0.014, 0.012, 0.004);
  parts.picture(nameplate(), (a, b) => v3(lerp(-0.098, 0.098, a), lerp(0.958, 0.995, b), HOOD.front + 0.004), {});
  for (const side of [1, -1]) {
    for (let i = 0; i < 6; i++) dark.box(side * (HOOD.halfWidth + 0.001), 0.72, 0.84 - i * 0.055, 0.006, 0.12, 0.020, 0.003);
    rubber.box(side * (HOOD.halfWidth + 0.003), 0.72, 1.06, 0.010, 0.030, 0.045, 0.004);
    for (const z of [0.18, 1.02]) chrome.box(side * (HOOD.halfWidth + 0.006), 0.615, z, 0.012, 0.045, 0.020, 0.004);
  }
  paint.box(0, shape.hoodTop(0.6) + 0.001, 0.6, 0.016, 0.010, 1.02, 0.004);
  chrome.add(rod(0.036, 0.030, 20, 0.032), placed(0, shape.hoodTop(0.34) + 0.016, 0.34)).box(0, shape.hoodTop(0.34) + 0.034, 0.34, 0.052, 0.012, 0.012, 0.004);
  const cleaner = [0.095, shape.hoodTop(0.98), 0.98];
  dark.add(rod(0.026, 0.20, 16), placed(cleaner[0], cleaner[1] + 0.07, cleaner[2]));
  dark.add(rod(0.054, 0.065, 22, 0.050), placed(cleaner[0], cleaner[1] + 0.19, cleaner[2])).add(new THREE.SphereGeometry(0.052, 22, 8, 0, Math.PI * 2, 0, ACROSS).scale(1, 0.45, 1), placed(cleaner[0], cleaner[1] + 0.222, cleaner[2]));
}

// One cylinder stands upright under the bonnet, and everything it needs hangs on its sides.
function buildEngine(parts) {
  const [casting, dark, chrome, rust, rubber, wheelPaint] = ['casting', 'dark', 'chrome', 'rust', 'rubber', 'wheelPaint'].map((name) => parts.of(name));
  casting.box(0, 0.42, 0.62, 0.30, 0.22, 0.72, 0.04).box(0, 0.36, 1.02, 0.24, 0.14, 0.34, 0.03).box(0, 0.62, 0.70, 0.25, 0.22, 0.32, 0.03);
  casting.add(rod(0.185, 0.17, 30).rotateX(ACROSS), placed(0, 0.43, 0.22)).box(0, 0.36, -0.20, 0.27, 0.30, 0.72, 0.05).box(0, 0.365, -0.66, 0.36, 0.39, 0.36, 0.07);
  casting.add(rod(0.075, 1.16, 20).rotateZ(ACROSS), placed(0, FENDER.y, REAR_AXLE));
  for (const side of [1, -1]) {
    casting.add(rod(0.115, 0.10, 24, 0.08).rotateZ(ACROSS * side), placed(side * 0.50, FENDER.y, REAR_AXLE)).box(side * 0.155, 0.36, 1.02, 0.045, 0.085, 0.55, 0.010);
    for (let i = 0; i < 7; i++) chrome.add(rod(0.008, 0.012, 6).rotateZ(ACROSS), placed(side * 0.150, 0.51 - (i % 2) * 0.16, 0.34 + i * 0.09));
  }
  casting.box(0.165, 0.56, 0.50, 0.07, 0.13, 0.17, 0.015);
  wheelPaint.add(rod(0.032, 0.12, 18), placed(0.165, 0.56, 0.78));
  chrome.tube([v3(0.165, 0.63, 0.50), v3(0.175, 0.70, 0.55), v3(0.150, 0.735, 0.66), v3(0.10, 0.74, 0.70)], 0.0055, 7).tube([v3(0.165, 0.50, 0.78), v3(0.18, 0.46, 0.66), v3(0.165, 0.50, 0.52)], 0.005, 7);
  dark.add(rod(0.030, 0.13, 18).rotateX(ACROSS), placed(-0.185, 0.45, 0.42)).add(rod(0.045, 0.10, 20).rotateX(ACROSS), placed(-0.175, 0.62, 1.00));
  rubber.add(new THREE.TorusGeometry(0.085, 0.009, 7, 30), placed(-0.02, 0.56, 1.10));
  rust.tube([v3(-0.12, 0.66, 0.74), v3(-0.20, 0.66, 0.74), v3(PIPE.x, 0.69, PIPE.z), v3(PIPE.x, PIPE.foot, PIPE.z), v3(PIPE.x, 1.0, PIPE.z)], 0.032, 12);
}

function buildExhaust(parts) {
  const [rust, dark] = [parts.of('rust'), parts.of('dark')];
  rust.add(rod(0.058, 0.44, 22), placed(PIPE.x, 1.20, PIPE.z)).add(rod(0.058, 0.03, 22, 0.032), placed(PIPE.x, 1.435, PIPE.z)).add(rod(0.032, 0.03, 22, 0.058), placed(PIPE.x, 0.965, PIPE.z));
  rust.add(new THREE.CylinderGeometry(0.029, 0.029, PIPE.top - 1.42, 18, 1, true), placed(PIPE.x, (PIPE.top + 1.42) / 2, PIPE.z));
  dark.add(rod(0.026, 0.012, 16), placed(PIPE.x, PIPE.top - 0.012, PIPE.z));
  dark.box(-0.235, 0.90, PIPE.z, 0.09, 0.016, 0.030, 0.004);
}

// Jumps on its hinge with every stroke.
function buildLid(materials) {
  const lid = new THREE.Group();
  lid.position.set(PIPE.x, PIPE.top, PIPE.z + 0.034);
  lid.add(new PartMesh().add(rod(0.036, 0.006, 20), placed(0, 0.003, -0.034)).box(0, 0.002, 0.012, 0.014, 0.008, 0.036, 0.003).build(materials.rust));
  return lid;
}

// There is no key. Turned about the shaft it sits on, with a grip of its own at the end of the arm.
function buildCrank(materials) {
  const crank = new THREE.Group();
  const { x, y, z, arm, handle } = CRANK;
  crank.position.set(x, y, z);
  crank.rotation.x = ACROSS;
  crank.add(new PartMesh().add(rod(0.013, 0.12, 14).rotateZ(ACROSS), placed(0.055, 0, 0)).add(rod(0.026, 0.026, 18).rotateZ(ACROSS), placed(0, 0, 0)).box(-0.004, 0, arm / 2, 0.012, 0.026, arm, 0.004).build(materials.casting));
  crank.add(new PartMesh().add(rod(0.015, handle, 16, 0.018).rotateZ(ACROSS), placed(-handle / 2, 0, arm)).build(materials.wheelPaint));
  return crank;
}

// The front wheels stand far below a beam that a field of potatoes can pass under.
function buildFrontAxle(parts) {
  const [casting, chrome] = [parts.of('casting'), parts.of('chrome')];
  const beam = 0.42;
  casting.box(0, beam, FRONT_AXLE, 1.10, 0.075, 0.085, 0.014).box(0, beam - 0.02, FRONT_AXLE, 0.22, 0.14, 0.17, 0.03);
  for (const side of [1, -1]) {
    casting.add(rod(0.034, 0.42, 16), placed(side * 0.555, 0.265, FRONT_AXLE)).add(rod(0.050, 0.11, 18), placed(side * 0.555, beam, FRONT_AXLE)).add(rod(0.036, 0.12, 14).rotateZ(ACROSS), placed(side * 0.61, 0.10, FRONT_AXLE));
    casting.box(side * 0.53, 0.30, FRONT_AXLE - 0.09, 0.030, 0.020, 0.18, 0.006);
  }
  chrome.tube([v3(-0.52, 0.30, FRONT_AXLE - 0.17), v3(0, 0.30, FRONT_AXLE - 0.17), v3(0.52, 0.30, FRONT_AXLE - 0.17)], 0.011, 8).tube([v3(0.17, 0.40, 0.18), v3(0.36, 0.35, 0.55), v3(0.52, 0.31, FRONT_AXLE - 0.17)], 0.011, 8);
}

// Flat iron from under the gearbox to where a trailer wants its hook.
function buildDrawbar(parts) {
  const [casting, chrome] = [parts.of('casting'), parts.of('chrome')];
  const [front, rear, y] = [REAR_AXLE + 0.10, BOX.rear - 0.21, 0.246];
  casting.box(0, y, (front + rear) / 2, 0.075, 0.026, front - rear, 0.008).box(0, y, front, 0.16, 0.06, 0.14, 0.010);
  for (const side of [1, -1]) {
    casting.tube([v3(side * 0.42, FENDER.y - 0.06, REAR_AXLE), v3(side * 0.24, 0.29, BOX.front - 0.20), v3(side * 0.03, y + 0.005, BOX.rear + 0.10)], 0.014, 8);
    casting.tube([v3(side * 0.34, BOX.floor - 0.03, BOX.rear + 0.22), v3(side * 0.03, y + 0.01, BOX.rear + 0.06)], 0.012, 8);
  }
  chrome.add(rod(0.013, 0.13, 14), placed(0, y - 0.008, BOX.rear - 0.15)).add(rod(0.024, 0.014, 18), placed(0, y + 0.062, BOX.rear - 0.15));
}

function buildFenders(parts) {
  const { y, z, radius, inner, outer, from, to } = FENDER;
  const tin = parts.of('paintedTrim');
  const round = (reach, a, x) => {
    const angle = lerp(from, to, a);
    return v3(x, y + Math.sin(angle) * reach, z + Math.cos(angle) * reach);
  };
  tin.patch(40, 8, (a, b) => round(radius - 0.030 * Math.max(0, (b - 0.72) / 0.28) ** 2, a, lerp(inner, outer, b)));
  tin.patch(40, 4, (a, b) => round(lerp(0.20, radius, b), a, inner));
  parts.of('casting').patch(40, 3, (a, b) => round(radius - 0.034 + 0.010 * Math.cos(b * Math.PI * 2), a, outer - 0.004 + 0.008 * Math.sin(b * Math.PI * 2)));
}

function buildFloor(parts) {
  const [casting, board] = [parts.of('casting'), parts.of('board')];
  for (const side of [1, -1]) {
    casting.box(side * 0.35, CAB.floor - 0.012, -0.12, 0.44, 0.020, 0.52, 0.004);
    for (let i = 0; i < 5; i++) casting.box(side * 0.35, CAB.floor, -0.32 + i * 0.10, 0.38, 0.006, 0.012, 0.002);
    board.box(side * 0.36, 0.20, -0.02, 0.30, 0.022, 0.16, 0.005);
    casting.box(side * 0.24, 0.29, -0.02, 0.014, 0.20, 0.10, 0.004).box(side * 0.48, 0.29, -0.02, 0.014, 0.20, 0.10, 0.004);
  }
}

function buildSeats(parts) {
  const [casting, fleece, rail] = [parts.of('casting'), parts.of('fleece'), parts.of('rail')];
  casting.box(0, SEAT.y - 0.075, SEAT.z, 0.42, 0.030, 0.36, 0.014).box(0, SEAT.y + 0.10, SEAT.z - 0.20, 0.40, 0.26, 0.024, 0.012, [-0.22, 0, 0]);
  casting.tube([v3(0, SEAT.y - 0.08, SEAT.z), v3(0, 0.70, -0.66), v3(0, 0.62, -0.60), v3(0, 0.55, -0.66)], 0.026, 8);
  fleece.box(0, SEAT.y - 0.030, SEAT.z + 0.01, 0.43, 0.070, 0.38, 0.034).box(0, SEAT.y + 0.10, SEAT.z - 0.175, 0.38, 0.24, 0.045, 0.020, [-0.22, 0, 0]);
  rail.box(DOG_SEAT.x, DOG_SEAT.y - 0.055, DOG_SEAT.z, 0.27, 0.024, 0.40, 0.005);
  fleece.box(DOG_SEAT.x, DOG_SEAT.y - 0.022, DOG_SEAT.z, 0.25, 0.048, 0.36, 0.022);
  for (const z of [-0.14, 0.14]) casting.box(DOG_SEAT.x - 0.06, 0.62, DOG_SEAT.z + z, 0.020, 0.36, 0.020, 0.004);
}

// Knocked together from what was left of the old sauna.
function buildCab(parts) {
  const [post, rail, board, sauna, dark, chrome, casting] = ['post', 'rail', 'board', 'sauna', 'dark', 'chrome', 'casting'].map((name) => parts.of(name));
  const under = CAB.roof - 0.03;
  for (const side of [1, -1]) {
    post.box(side * CAB.half, (CAB.floor + under) / 2, CAB.front, 0.055, under - CAB.floor, 0.050, 0.006);
    post.box(side * CAB.half, (0.72 + under) / 2, CAB.rear, 0.055, under - 0.72, 0.050, 0.006);
    rail.box(side * CAB.half, under - 0.032, -0.40, 0.040, 0.062, 1.40, 0.006);
    post.box(side * CAB.half, under - 0.17, CAB.front - 0.14, 0.036, 0.36, 0.040, 0.006, [-0.80, 0, 0]).box(side * CAB.half, under - 0.17, CAB.rear + 0.14, 0.036, 0.36, 0.040, 0.006, [0.80, 0, 0]);
    for (let i = 0; i < 4; i++) board.box(side * 0.385, 0.46 + i * 0.172, CAB.front + 0.012 + 0.002 * (i % 2), 0.33, 0.164, 0.022, 0.004);
    chrome.tube([v3(side * 0.575, 1.44, 0.15), v3(side * 0.72, 1.41, 0.21), v3(side * 0.82, 1.35, 0.20)], 0.007, 8);
    dark.add(rod(0.072, 0.022, 26).rotateX(ACROSS), placed(side * 0.86, 1.33, 0.20));
    parts.of('mirror').add(new THREE.CircleGeometry(0.064, 26).rotateY(Math.PI), placed(side * 0.86, 1.33, 0.187));
  }
  board.box(0, 1.108, CAB.front + 0.012, 1.13, 0.034, 0.034, 0.005).box(0, under - 0.055, CAB.front, 1.06, 0.075, 0.028, 0.005).box(0, under - 0.035, CAB.rear, 1.06, 0.062, 0.030, 0.005);
  const { front, rear, half } = CAB.eaves;
  const count = 9;
  for (let i = 0; i < count; i++) {
    const wide = (front - rear) / count;
    board.box(0.012 * (speckle(i * 3.3, 2) - 0.5), CAB.roof - 0.012, rear + (i + 0.5) * wide, half * 2 + 0.03 * (speckle(i * 1.7, 8) - 0.5), 0.022, wide - 0.006, 0.004);
  }
  dark.box(0, CAB.roof + 0.010, (front + rear) / 2, half * 2 + 0.02, 0.016, front - rear + 0.02, 0.006);

  const { low, height, z, bar, barHalf, vent } = PANE;
  const wide = 0.514;
  for (const y of [low - 0.012, low + height + 0.012]) sauna.box(0, y, z - 0.010, wide * 2 + 0.03, 0.036, 0.042, 0.006);
  for (const x of [-wide, wide]) sauna.box(x, low + height / 2, z - 0.010, 0.036, height + 0.05, 0.042, 0.006);
  sauna.box(bar, low + height / 2, z - 0.012, barHalf * 2, height, 0.034, 0.005).box((bar - wide) / 2, low + vent, z - 0.012, wide + bar, 0.030, 0.034, 0.005);
  chrome.box(bar - 0.035, low + vent + 0.07, z - 0.034, 0.012, 0.040, 0.012, 0.003);
  parts.of('glass').patch(1, 1, (a, b) => v3(lerp(-wide, wide, a), lerp(low, low + height, b), z - 0.006), { mirror: false });

  casting.add(new THREE.ConeGeometry(0.085, 0.055, 24, 1, true), placed(BULB_AT.x, BULB_AT.y + 0.055, BULB_AT.z)).add(rod(0.012, 0.05, 10), placed(BULB_AT.x, BULB_AT.y + 0.095, BULB_AT.z));
  parts.of('tube').add(new THREE.SphereGeometry(0.030, 18, 14).scale(1, 1.2, 1), placed(BULB_AT.x, BULB_AT.y + 0.012, BULB_AT.z));
  parts.of('rope').tube([v3(0.55, 1.12, CAB.front - 0.03), v3(0.57, 0.98, -0.40), v3(0.55, 1.16, CAB.rear + 0.03)], 0.011, 8);
}

function buildCloth(bodywork) {
  const map = textureOf(kitchenCloth());
  const cloth = new PartMesh().patch(80, 6, (a, b) => {
    const x = lerp(-0.50, 0.50, a);
    const hang = 0.090 + 0.012 * Math.sin(a * 60);
    return v3(x, CAB.roof - 0.045 - hang * (1 - b), CAB.front - 0.030 + 0.012 * Math.sin(a * 60) * (1 - 0.7 * b));
  }, { mirror: false });
  return cloth.build(bodywork.inside({ map, roughness: 1, side: THREE.DoubleSide }, { ambient: 0.9 }));
}

function buildLamps(parts, { lamps, tailLamps }) {
  const [chrome, lens, paint, tail, amber, reverse, casting] = ['chrome', 'lens', 'paint', 'tail', 'amber', 'reverse', 'casting'].map((name) => parts.of(name));
  for (const side of [1, -1]) {
    const x = side * lamps.x;
    paint.add(new THREE.SphereGeometry(LAMP.radius * 1.06, 28, 14, 0, Math.PI * 2, 0, ACROSS).rotateX(-ACROSS).scale(1, 1, 1.25), placed(x, lamps.y, LAMP.z));
    chrome.add(new THREE.TorusGeometry(LAMP.radius * 1.02, 0.009, 10, 36), placed(x, lamps.y, LAMP.z + 0.004));
    lens.add(new THREE.SphereGeometry(LAMP.radius, 24, 10, 0, Math.PI * 2, 0, ACROSS).rotateX(ACROSS).scale(1, 1, 0.30), placed(x, lamps.y, LAMP.z));
    casting.tube([v3(side * 0.19, 0.76, LAMP.z - 0.05), v3(side * 0.27, 0.76, LAMP.z - 0.05), v3(x, lamps.y - 0.07, LAMP.z - 0.04)], 0.012, 8);
    tail.add(rod(0.038, 0.024, 22).rotateX(ACROSS), placed(side * tailLamps.x, tailLamps.y, BOX.rear - 0.030));
    chrome.add(new THREE.TorusGeometry(0.040, 0.005, 8, 26), placed(side * tailLamps.x, tailLamps.y, BOX.rear - 0.030));
    amber.box(side * (tailLamps.x - 0.085), tailLamps.y, BOX.rear - 0.026, 0.050, 0.050, 0.020, 0.008);
  }
  reverse.box(0.335, 0.510, BOX.rear - 0.026, 0.050, 0.036, 0.018, 0.006);
}

// A box on the two arms behind, for milk churns on weekdays and for company on Sundays.
function buildBox(parts) {
  const [rail, board, casting, fleece, paint] = ['rail', 'board', 'casting', 'fleece', 'paint'].map((name) => parts.of(name));
  const { front, rear, half, floor, rim, bench, benchAt } = BOX;
  const long = front - rear;
  const middle = (front + rear) / 2;
  const tall = (rim - floor) / 3;
  for (let i = 0; i < 7; i++) rail.box((i - 3) * ((half * 2) / 7), floor - 0.014, middle, (half * 2) / 7 - 0.006, 0.026, long, 0.004);
  for (let i = 0; i < 3; i++) {
    const y = floor + (i + 0.5) * tall;
    for (const side of [1, -1]) rail.box(side * half, y, middle, 0.024, tall - 0.008, long, 0.004);
    for (const z of [front, rear]) board.box(0, y, z, half * 2 + 0.024, tall - 0.008, 0.024, 0.004);
  }
  for (const side of [1, -1]) {
    for (const z of [front - 0.06, rear + 0.06]) casting.box(side * (half + 0.014), (floor + rim) / 2, z, 0.010, rim - floor + 0.04, 0.045, 0.003);
    rail.box(side * (half - 0.10), (floor + bench) / 2, benchAt, 0.030, bench - floor - 0.05, 0.26, 0.005);
    casting.tube([v3(side * 0.24, 0.30, -0.76), v3(side * 0.34, 0.33, -1.10), v3(side * 0.40, 0.42, front - 0.03)], 0.021, 8);
    casting.box(side * 0.40, floor - 0.05, middle, 0.050, 0.050, long - 0.04, 0.008);
    paint.tube([v3(side * (half - 0.02), rim, front + 0.0), v3(side * (half - 0.02), rim + 0.20, front - 0.02), v3(side * (half - 0.02), rim + 0.20, rear + 0.02), v3(side * (half - 0.02), rim, rear)], 0.010, 7);
  }
  casting.tube([v3(0, 0.56, -0.80), v3(0, 0.64, -1.10), v3(0, 0.70, front - 0.01)], 0.017, 8);
  board.box(0, bench - 0.040, benchAt - 0.085, half * 2 - 0.05, 0.030, 0.155, 0.005).box(0, bench - 0.040, benchAt + 0.085, half * 2 - 0.05, 0.030, 0.155, 0.005);
  fleece.box(-0.20, bench - 0.014, benchAt, 0.62, 0.030, 0.33, 0.014);
  parts.picture(itWorks(), (a, b) => v3(lerp(0.40, -0.40, a), lerp(0.655, 0.772, b), rear - 0.0135), {});
}

// The dashboard and the wheel, for whoever looks in from the street.
function buildDashboard(material) {
  const wheelAt = new THREE.Matrix4().makeRotationX(ACROSS - (ACROSS - STREET_WHEEL.tilt)).setPosition(v3(STREET_WHEEL.x, STREET_WHEEL.y, STREET_WHEEL.z).add(IN_CAB));
  const dash = new PartMesh().box(0, 1.02, 0.06, 0.46, 0.13, 0.05, 0.02);
  dash.add(new THREE.TorusGeometry(STREET_WHEEL.radius, 0.013, 9, 44), wheelAt).add(rod(0.036, 0.030, 20).rotateX(ACROSS), wheelAt);
  for (const turn of [0, 2.094, 4.189]) dash.add(new THREE.BoxGeometry(0.018, 0.19, 0.010).translate(0, 0.095, 0).applyMatrix4(new THREE.Matrix4().makeRotationZ(turn)), wheelAt);
  const hub = v3(0, STREET_WHEEL.y, STREET_WHEEL.z).add(IN_CAB);
  return dash.tube([hub, v3(0, hub.y - 0.10, hub.z + 0.14), v3(0, 0.88, 0.12)], 0.018, 8).build(material);
}

// The roof carries its share, and it is allowed to slide off at the edges.
function buildSnow(material) {
  const { half, front, rear } = CAB.eaves;
  return new PartMesh().patch(44, 34, (a, b) => {
    const [x, z] = [lerp(-half, half, b), lerp(rear, front, a)];
    const inset = Math.min(half - Math.abs(x), front - z, z - rear);
    const wander = (speckle(x * 3.4 + 5, z * 3.4 + 20) * SNOW.wanders + speckle(x * 12 + 5, z * 12 + 60) * 0.02);
    const depth = clamp((inset - wander) / 0.09, 0, 1);
    const lumps = 0.75 + 0.5 * speckle(x * 3 + 9, z * 3 + 40);
    return v3(x, CAB.roof + 0.018 + SNOW.depth * Math.sqrt(1 - (1 - depth) ** 2) * lumps - 0.03 * (1 - depth), z);
  }, { mirror: false, minUp: 0.45 }).build(material);
}

function buildRackFeet(parts) {
  const top = CAB.roof + 0.155;
  const chrome = parts.of('chrome');
  for (const z of [-0.60, -0.24, 0.12]) chrome.tube([v3(-0.52, CAB.roof, z), v3(-0.50, top, z), v3(0, top, z), v3(0.50, top, z), v3(0.52, CAB.roof, z)], 0.010, 7);
  for (const side of [1, -1]) chrome.tube([v3(side * 0.50, top, -0.72), v3(side * 0.50, top, -0.24), v3(side * 0.50, top, 0.24)], 0.010, 7);
}

function assembleTractor(car, materials, root, bodywork) {
  const parts = new Parts(bodywork);
  buildHood(parts, car.shape);
  buildEngine(parts);
  buildExhaust(parts);
  buildFrontAxle(parts);
  buildFenders(parts);
  buildFloor(parts);
  buildSeats(parts);
  buildCab(parts);
  buildLamps(parts, car);
  buildBox(parts);
  buildDrawbar(parts);
  buildRackFeet(parts);
  parts.build(materials, root);
  const dashboard = buildDashboard(materials.dashboard);
  const lid = buildLid(materials);
  const crank = buildCrank(materials);
  root.add(buildSnow(materials.snow), buildCloth(bodywork), dashboard, lid, crank);
  return {
    passengerWindow: new THREE.Group(),
    windsDown: v3(0, 0, 0),
    seenFromStreet: [dashboard],
    windscreen: new Windscreen(car.shape.screen, bodywork, materials.dark, root),
    wheelSeenFromStreet: STREET_WHEEL,
    // From 0 to 1: the lid jumps with every stroke.
    openPipe(share) {
      lid.rotation.x = LID_OPENS * share;
    },
    // Returns where the grip is by then.
    turnCrank(angle) {
      crank.rotation.x = ACROSS - angle;
      return crank.localToWorld(v3(-CRANK.handle / 2, 0, CRANK.arm));
    },
    light(level) {
      bodywork.cabinLight.value.copy(CABIN_GLOW).multiplyScalar(CABIN_BRIGHTNESS * level);
      materials.tube.color.copy(BULB_GLOW).multiplyScalar(0.08 + 3.2 * level);
    },
  };
}

export const TRACTOR_COACHWORK = { solid: TRACTOR_SOLID, materials: tractorSkin, assemble: assembleTractor };
