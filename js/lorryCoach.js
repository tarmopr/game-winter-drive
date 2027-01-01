import * as THREE from 'three';
import { clamp, lerp } from './util.js';
import { PartMesh, v3 } from './partMesh.js';
import { Parts } from './carBody.js';
import { lacquerOf, lampMaterials } from './carMaterials.js';
import { LORRY_SOLID } from './carVolume.js';
import { LORRY_STANCE } from './stance.js';
import { Windscreen } from './windscreen.js';
import { ACROSS, placed, rod, woodGrain } from './carpentry.js';
import { canvasOf, speckle, textureOf } from './coachwork.js';
import { frame, glaze, roundedBoxGlsl, skinSheet } from './skinPanes.js';
import { BED, BENCHES, BUMPER, CAB, HOOD, LORRY_PANES, PANES, STEP, WING, doorPane } from './lorryShape.js';

const [FRONT_AXLE, REAR_AXLE] = LORRY_STANCE.axles;
const AXLE_Y = 0.385;
const FONT = '"Overpass", Arial, sans-serif';
const DOOR = { front: 1.27, rear: 0.47, low: 0.60, high: 1.815 };
const LAMP = { z: 2.50, radius: 0.102 };
const SIDE_LAMP = { x: 0.90, z: 2.50, radius: 0.030 };
const SEAT = { y: 1.11, z: 0.56 };
const CAB_FLOOR = 0.865;
const INNER_WALL = 0.028;
const MIRROR = { x: 1.03, y: 1.52, z: 1.24 };
const STREET_WHEEL = { x: 0.34, y: 0.865, z: 0.255, tilt: 0.72, radius: 0.215 };
const IN_CAB = v3(0, 0.53, 0.62);
const CABIN_GLOW = new THREE.Color(1, 0.74, 0.44);
const CABIN_BRIGHTNESS = 0.45;
const SNOW = { depth: 0.085, wanders: 0.12 };
const BOARDS = { count: 4, thick: 0.030, gap: 0.008 };
const SLOTS = 12;
const glsl = (value) => value.toFixed(4);

// Seams of the doors, which are wider than they are shut.
const shutLines = /* glsl */ `
{
  float onDoor = step(0.66, abs(bodyAt.x));
  float gap = max(shutLine(bodyAt.z - ${glsl(DOOR.front)}, bodyAt.y, ${glsl(DOOR.low)}, ${glsl(DOOR.high)}), shutLine(bodyAt.z - ${glsl(DOOR.rear)}, bodyAt.y, ${glsl(DOOR.low)}, ${glsl(DOOR.high)}));
  gap = max(gap, max(shutLine(bodyAt.y - ${glsl(DOOR.low)}, bodyAt.z, ${glsl(DOOR.rear)}, ${glsl(DOOR.front)}), shutLine(bodyAt.y - ${glsl(DOOR.high)}, bodyAt.z, ${glsl(DOOR.rear)}, ${glsl(DOOR.front)})));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.006), gap * onDoor * 0.85);
}
`;

// Where stones fly up and boots scrape, the tin has come through and then gone brown.
const rustyEdges = /* glsl */ `
{
  vec2 along = vec2(bodyAt.z + bodyAt.x * 0.31, bodyAt.y + bodyAt.x * 0.17);
  float patches = texture2D(uNoise, along * 0.55).g * 0.55 + texture2D(uNoise, along * 2.3).r * 0.30 + texture2D(uNoise, along * 7.0).g * 0.15;
  float struck = 0.17 * smoothstep(1.00, 0.56, bodyAt.y) + 0.13 * smoothstep(0.93, 0.995, abs(bodyAt.x));
  float bareTin = smoothstep(0.0, 0.045, patches - (0.735 - struck));
  diffuseColor.rgb *= 0.84 + 0.30 * patches;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.150, 0.058, 0.026) * (0.55 + 0.9 * texture2D(uNoise, along * 9.0).r), bareTin);
}
`;

// Painted once, in the year it was built. Since then things have been slid over it.
const wornBoards = /* glsl */ `
{
  float runs = abs(bodyAt.x) > ${glsl(BED.half - 0.05)} ? bodyAt.z : bodyAt.x;
  float ring = bodyAt.y * 19.0;
  float grain = texture2D(uNoise, vec2(runs * 0.6, ring)).r * 0.6 + texture2D(uNoise, vec2(runs * 2.1, ring * 2.3)).r * 0.4;
  float rubbed = texture2D(uNoise, vec2(runs * 0.45, bodyAt.y * 2.2)).g + 0.35 * (grain - 0.5) + 0.30 * smoothstep(${glsl(BED.rim - 0.06)}, ${glsl(BED.rim)}, bodyAt.y);
  vec3 bare = vec3(0.300, 0.245, 0.180) * (0.45 + 0.95 * grain);
  diffuseColor.rgb = mix(diffuseColor.rgb * (0.72 + 0.45 * grain), bare, smoothstep(0.56, 0.72, rubbed));
}
`;

function lorrySkin(car, environment, bodywork) {
  const { shape, paints } = car;
  const lacquer = { ...lacquerOf(paints[0], environment), roughness: 0.5, clearcoat: 0.55, clearcoatRoughness: 0.24, envMapIntensity: 1.1 };
  const { saltGlsl, openingsGlsl } = shape;
  const wood = (colour, ...axes) => bodywork.material({ color: colour, roughness: 0.93 }, { salt: 0.5, fragmentColor: woodGrain(...axes) });
  return {
    paint: bodywork.painted(lacquer, { livery: rustyEdges, saltGlsl, fragmentPars: roundedBoxGlsl, fragmentColor: openingsGlsl + shutLines }),
    paintedTrim: bodywork.painted({ ...lacquer, side: THREE.DoubleSide }, { livery: rustyEdges, saltGlsl }),
    cabin: bodywork.painted({ ...lacquer, roughness: 0.86, clearcoat: 0.02, envMapIntensity: 0.3 }, { livery: wornBoards, saltGlsl }),
    lining: bodywork.inside({ color: 0x8f9a92, roughness: 0.75, side: THREE.BackSide }, { ambient: 0.35, fragmentPars: roundedBoxGlsl, fragmentColor: openingsGlsl }),
    cream: bodywork.material({ ...lacquerOf(0xd8cca8, environment), clearcoat: 0.4 }, { saltGlsl, salt: 0.9 }),
    casting: bodywork.material({ color: 0x1d2021, roughness: 0.68, metalness: 0.2, envMap: environment, envMapIntensity: 0.6 }, { salt: 0.9 }),
    iron: bodywork.material({ color: 0x35322f, roughness: 0.74, metalness: 0.3, envMap: environment, envMapIntensity: 0.5 }, { salt: 0.6 }),
    floorboard: wood(0x8d785c, 'z', 'x', 'y'),
    beam: wood(0x6f5c44, 'x', 'z', 'y'),
    bench: wood(0xa08b6a, 'x', 'z', 'y'),
    leather: bodywork.inside({ color: 0x3a2a20, roughness: 0.62 }, { ambient: 0.8 }),
    ...lampMaterials(car, bodywork),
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
    ctx.fillStyle = `rgba(0,0,0,${0.6 * speckle(i, 3)})`;
    ctx.beginPath();
    ctx.arc((speckle(i * 3.1, 9) * 7.7 % 1) * width, (speckle(i * 1.7, 5) * 5.3 % 1) * height, 0.8 + 3.4 * speckle(i, 7), 0, 7);
    ctx.fill();
  }
}

// The collective farm was called Tomorrow. Its sun is either rising or setting.
const farmSign = () => drawn(512, 300, (ctx) => {
  Object.assign(ctx, { textAlign: 'center', textBaseline: 'middle', fillStyle: '#e6dcbc', strokeStyle: '#e6dcbc', lineWidth: 9 });
  ctx.beginPath();
  ctx.arc(256, 128, 54, Math.PI, 0);
  ctx.fill();
  for (let i = 0; i < 7; i++) {
    const angle = Math.PI * (1 + (i + 0.5) / 7);
    ctx.beginPath();
    ctx.moveTo(256 + Math.cos(angle) * 70, 128 + Math.sin(angle) * 70);
    ctx.lineTo(256 + Math.cos(angle) * 100, 128 + Math.sin(angle) * 100);
    ctx.stroke();
  }
  ctx.fillRect(120, 134, 272, 9);
  ctx.font = `700 42px ${FONT}`;
  ctx.fillText('KOLHOOS', 256, 176);
  ctx.font = `800 82px ${FONT}`;
  ctx.fillText('„HOMME“', 256, 246);
  wornOff(ctx, 512, 300, 420);
});

// The number once more, so large that it can be read through any amount of mud.
const largeNumber = (text) => drawn(1024, 300, (ctx) => {
  Object.assign(ctx, { textAlign: 'center', textBaseline: 'middle', fillStyle: '#e2dccb', font: `800 262px ${FONT}` });
  ctx.fillText(text, 512, 162, 1000);
  wornOff(ctx, 1024, 300, 760);
});

function buildHood(parts, shape) {
  const [paint, dark, chrome] = ['paint', 'dark', 'chrome'].map((name) => parts.of(name));
  paint.patch(16, 34, (a, b) => shape.hoodSection(lerp(HOOD.rear, 2.46, a), b), { flip: true });
  // The shell of the radiator: it curves in to a flat face.
  const face = (a, b) => {
    const round = clamp((a - 0.4) / 0.6, 0, 1) * (Math.PI / 2);
    const z = a < 0.4 ? lerp(2.46, HOOD.face, a / 0.4) : HOOD.face + (HOOD.front - HOOD.face) * Math.sin(round);
    const shrinks = 1 - 0.13 * (1 - Math.cos(round));
    const p = b < 0.15 ? v3(shape.hoodHalf(z) * (b / 0.15), HOOD.chin, z) : shape.hoodSection(z, (b - 0.15) / 0.85, HOOD.chin);
    const middle = 0.93;
    return v3(p.x * shrinks * 1.012, middle + (p.y - middle) * shrinks * 1.008, z);
  };
  paint.patch(20, 36, face, { flip: true });
  const inFace = (a, b, grow = 0) => {
    const p = b < 0.15 ? v3(HOOD.halves[1] * (b / 0.15), HOOD.chin, 0) : shape.hoodSection(HOOD.face, (b - 0.15) / 0.85, HOOD.chin);
    return v3(p.x * (0.87 + grow) * a, 0.93 + (p.y - 0.93) * (0.87 + grow) * a, HOOD.front - 0.030);
  };
  dark.patch(8, 30, (a, b) => inFace(a, b, 0.01));
  // Upright bars, and the dark between them is the grille.
  const wide = HOOD.halves[1] * 0.87;
  const pitch = (wide * 2) / (SLOTS + 1);
  for (let i = 0; i <= SLOTS; i++) {
    const x = (i - SLOTS / 2) * pitch;
    const drop = HOOD.curve * (1 - (1 - Math.min(1, Math.abs(x) / HOOD.halves[1]) ** HOOD.squareness) ** (1 / HOOD.squareness)) * 0.87;
    const [low, high] = [0.655, 1.222 - drop];
    paint.box(x, (low + high) / 2, HOOD.front - 0.012, pitch * 0.46, high - low, 0.034, 0.007);
  }
  for (const y of [0.648, 1.215]) paint.box(0, y, HOOD.front - 0.010, wide * (y < 1 ? 1.96 : 1.35), 0.030, 0.034, 0.008);
  paint.box(0, shape.hoodTop(1.95) + 0.002, 1.95, 0.020, 0.012, 1.10, 0.005);
  chrome.add(rod(0.030, 0.028, 20, 0.026), placed(0, shape.hoodTop(2.42) + 0.014, 2.42)).add(new THREE.SphereGeometry(0.022, 16, 8, 0, Math.PI * 2, 0, ACROSS), placed(0, shape.hoodTop(2.42) + 0.027, 2.42));
  // Louvres in both sides, and the two catches.
  for (const side of [1, -1]) {
    for (let i = 0; i < 9; i++) {
      const z = 1.66 + i * 0.072;
      const x = shape.hoodHalf(z);
      dark.box(side * (x + 0.001), 1.005, z, 0.006, 0.150, 0.020, 0.003);
      paint.box(side * (x + 0.007), 1.005, z + 0.020, 0.018, 0.156, 0.022, 0.008, [0, side * 0.5, 0]);
    }
    for (const z of [1.52, 2.40]) chrome.box(side * (shape.hoodHalf(z) + 0.010), 0.845, z, 0.016, 0.075, 0.022, 0.006);
    paint.box(side * (shape.hoodHalf(1.95) + 0.002), 1.118, 1.93, 0.008, 0.010, 1.05, 0.003, [0, side * 0.115, 0]);
  }
}

function buildWings(parts, shape) {
  const [trim, underside, rubber, iron] = ['paintedTrim', 'underside', 'rubber', 'iron'].map((name) => parts.of(name));
  for (const side of [1, -1]) {
    trim.patch(54, 16, (a, b) => shape.wing(a, b, side), { mirror: false, flip: side < 0 });
    // A rolled edge, so that the tin does not look as thin as it is.
    const edge = Array.from({ length: 30 }, (_, i) => shape.wing(i / 29, 1, side));
    trim.tube(edge, 0.011, 7);
    underside.patch(30, 2, (a, b) => {
      const p = shape.wing(a, 0, side);
      return v3(side * (WING.inner + 0.002), lerp(p.y - 0.004, 0.50, b), p.z);
    }, { mirror: false, flip: side > 0 });
    trim.patch(30, 2, (a, b) => {
      const p = shape.wing(a, 0, side);
      return v3(side * WING.inner, lerp(p.y, Math.min(p.y, 0.62), b), p.z);
    }, { mirror: false, flip: side > 0 });
    // Chequered iron to climb in by.
    iron.box(side * (STEP.inner + STEP.outer) / 2, STEP.y, (STEP.front + STEP.rear) / 2, STEP.outer - STEP.inner, 0.022, STEP.front - STEP.rear, 0.006);
    for (let i = 0; i < 12; i++) rubber.box(side * (STEP.inner + STEP.outer) / 2, STEP.y + 0.013, 0.32 + i * 0.075, STEP.outer - STEP.inner - 0.05, 0.007, 0.022, 0.003);
    trim.box(side * 0.735, 0.565, (STEP.front + STEP.rear) / 2, 0.05, 0.060, STEP.front - STEP.rear, 0.012);
  }
}

function buildCab(parts, shape, root, materials) {
  const section = (along, share) => shape.section(along, share * 2);
  root.add(...skinSheet(shape, section, { across: 96, up: 40, finerBy: 1 }, materials.paint), ...skinSheet(shape, section, { across: 64, up: 28, offset: -INNER_WALL }, materials.lining));
  const [rubber, glass, chrome, paint, iron, leather, dark] = ['rubber', 'glass', 'chrome', 'paint', 'iron', 'leather', 'dark'].map((name) => parts.of(name));
  const wound = doorPane(-1);
  for (const pane of LORRY_PANES) {
    frame(rubber, shape, pane, -0.008, 0.022, 0.006);
    frame(parts.of('paintedTrim'), shape, pane, -0.010, 0.021, -INNER_WALL - 0.004);
    if (pane.side !== wound.side || pane.from !== wound.from) glaze(glass, shape, pane);
  }
  paint.box(0, 1.600, CAB.front - 0.030, 0.040, 0.40, 0.020, 0.008, [-0.15, 0, 0]);
  // A peak over the glass, and the gutter.
  for (const side of [1, -1]) {
    parts.of('paintedTrim').tube(Array.from({ length: 26 }, (_, i) => {
      const p = shape.wall(0.30 + (i / 25) * 1.75, CAB.shoulder);
      return v3(side * (p.x + 0.008), p.y + 0.004, p.z + (i < 12 ? 0.006 : 0));
    }), 0.009, 6);
    // Door handle, hinges and the steps of a ladder nobody uses.
    chrome.box(side * 0.772, 1.245, 0.575, 0.016, 0.022, 0.030, 0.006).box(side * 0.790, 1.245, 0.615, 0.014, 0.018, 0.115, 0.006);
    for (const y of [0.80, 1.22]) iron.add(rod(0.012, 0.085, 10), placed(side * 0.772, y, DOOR.front + 0.002));
    iron.tube([v3(side * 0.755, 1.44, 1.285), v3(side * 0.90, 1.475, 1.31), v3(side * MIRROR.x, 1.50, MIRROR.z + 0.02)], 0.009, 7);
    dark.box(side * MIRROR.x, MIRROR.y, MIRROR.z, 0.135, 0.185, 0.026, 0.020);
    parts.of('mirror').add(new THREE.PlaneGeometry(0.118, 0.166).rotateY(Math.PI), placed(side * MIRROR.x, MIRROR.y, MIRROR.z - 0.0145));
    parts.picture(farmSign(), (a, b) => v3(side * (shape.skin(1.2, lerp(0.86, 1.13, b)).x + 0.004), lerp(0.86, 1.13, b), side > 0 ? lerp(1.10, 0.64, a) : lerp(0.64, 1.10, a)), {});
  }
  // One long sofa for everybody, with a seam where the driver ends.
  leather.box(0, SEAT.y - 0.075, SEAT.z, 1.36, 0.150, 0.44, 0.060).box(0, SEAT.y + 0.235, SEAT.z - 0.195, 1.34, 0.50, 0.11, 0.045, [-0.16, 0, 0]);
  for (let i = 1; i < 8; i++) dark.box(-0.68 + i * 0.17, SEAT.y + 0.235, SEAT.z - 0.136, 0.006, 0.44, 0.006, 0.002, [-0.16, 0, 0]);
  paint.box(0, 0.92, SEAT.z, 1.36, 0.16, 0.40, 0.02);
  iron.box(0, CAB_FLOOR - 0.012, 0.86, 1.46, 0.024, 1.02, 0.006);
}

function buildFace(parts, { lamps, tailLamps }) {
  const [chrome, lens, paint, tail, amber, reverse, iron, glass] = ['chrome', 'lens', 'paintedTrim', 'tail', 'amber', 'reverse', 'iron', 'silk'].map((name) => parts.of(name));
  const { y, z, half } = BUMPER;
  iron.box(0, y, z, half * 2, 0.130, 0.050, 0.018).box(0, y + 0.058, z - 0.030, half * 2 - 0.02, 0.014, 0.060, 0.004).box(0, y - 0.058, z - 0.030, half * 2 - 0.02, 0.014, 0.060, 0.004);
  for (const side of [1, -1]) {
    // Hooks that have pulled out everybody at least once.
    iron.tube([v3(side * 0.44, y + 0.01, z + 0.02), v3(side * 0.44, y + 0.015, z + 0.10), v3(side * 0.44, y + 0.065, z + 0.125), v3(side * 0.44, y + 0.095, z + 0.085)], 0.015, 9);
    iron.box(side * 0.44, 0.545, 2.66, 0.075, 0.090, 0.28, 0.008);
    const x = side * lamps.x;
    paint.add(new THREE.SphereGeometry(LAMP.radius * 1.10, 28, 14, 0, Math.PI * 2, 0, ACROSS).rotateX(-ACROSS).scale(1, 1, 1.35), placed(x, lamps.y, LAMP.z));
    chrome.add(new THREE.TorusGeometry(LAMP.radius * 1.05, 0.010, 10, 36), placed(x, lamps.y, LAMP.z + 0.006));
    lens.add(new THREE.SphereGeometry(LAMP.radius, 24, 10, 0, Math.PI * 2, 0, ACROSS).rotateX(ACROSS).scale(1, 1, 0.30), placed(x, lamps.y, LAMP.z + 0.002));
    iron.tube([v3(side * 0.34, 1.06, LAMP.z - 0.05), v3(side * 0.47, 1.045, LAMP.z - 0.05), v3(x, lamps.y - 0.095, LAMP.z - 0.04)], 0.014, 8);
    paint.add(new THREE.SphereGeometry(SIDE_LAMP.radius * 1.2, 16, 10).scale(1, 1, 1.5), placed(side * SIDE_LAMP.x, 1.035, SIDE_LAMP.z - 0.03));
    glass.add(new THREE.SphereGeometry(SIDE_LAMP.radius, 14, 8, 0, Math.PI * 2, 0, ACROSS).rotateX(ACROSS).scale(1, 1, 0.5), placed(side * SIDE_LAMP.x, 1.035, SIDE_LAMP.z + 0.006));
    iron.box(side * tailLamps.x, 0.93, BED.rear + 0.035, 0.030, 0.20, 0.014, 0.004).box(side * (tailLamps.x - 0.035), tailLamps.y, BED.rear + 0.004, 0.22, 0.115, 0.050, 0.012);
    tail.add(rod(0.044, 0.024, 22).rotateX(ACROSS), placed(side * tailLamps.x, tailLamps.y, BED.rear - 0.028));
    amber.add(rod(0.034, 0.020, 20).rotateX(ACROSS), placed(side * (tailLamps.x - 0.095), tailLamps.y, BED.rear - 0.026));
  }
  iron.box(0.36, 0.710, BED.rear + 0.095, 0.086, 0.070, 0.050, 0.008);
  reverse.box(0.36, 0.714, BED.rear + 0.066, 0.060, 0.042, 0.014, 0.006);
}

// A ladder of two long beams, and everything that hangs on it.
function buildChassis(parts) {
  const [casting, iron, rubber, paint, dark] = ['casting', 'iron', 'rubber', 'paintedTrim', 'dark'].map((name) => parts.of(name));
  for (const side of [1, -1]) {
    casting.box(side * 0.42, 0.685, -0.05, 0.060, 0.150, 5.35, 0.008);
    for (const [axle, width, reach] of [[FRONT_AXLE, 0.07, 0.52], [REAR_AXLE, 0.085, 0.58]]) {
      const x = side * (axle > 0 ? 0.42 : 0.47);
      for (let i = 0; i < 6; i++) iron.box(x, AXLE_Y + 0.075 + i * 0.013, axle, width, 0.011, (reach - i * 0.07) * 2, 0.003);
      for (const end of [-1, 1]) iron.tube([v3(x, AXLE_Y + 0.080, axle + end * reach * 0.9), v3(x, AXLE_Y + 0.135, axle + end * (reach + 0.05)), v3(x, 0.63, axle + end * (reach + 0.06))], 0.018, 7);
    }
    rubber.box(side * 0.80, 0.66, REAR_AXLE - 0.60, 0.44, 0.52, 0.014, 0.004);
  }
  casting.add(rod(0.050, 1.44, 16).rotateZ(ACROSS), placed(0, AXLE_Y - 0.02, FRONT_AXLE)).box(0, AXLE_Y - 0.045, FRONT_AXLE, 1.00, 0.075, 0.080, 0.014);
  casting.add(rod(0.070, 1.20, 18).rotateZ(ACROSS), placed(0, AXLE_Y, REAR_AXLE)).add(new THREE.SphereGeometry(0.205, 26, 18).scale(0.86, 1, 1.05), placed(0, AXLE_Y, REAR_AXLE));
  casting.add(rod(0.038, 2.1, 14).rotateX(ACROSS - 0.13), placed(0, 0.505, -0.12)).box(0, 0.58, 1.35, 0.34, 0.30, 0.55, 0.05).box(0, 0.64, 2.05, 0.36, 0.34, 0.85, 0.05);
  // A tank on one side, and on the other a box that has held the same jack since it was new.
  paint.add(rod(0.150, 0.62, 28).rotateX(ACROSS), placed(0.72, 0.72, -0.34));
  for (const z of [-0.52, -0.16]) iron.add(new THREE.TorusGeometry(0.153, 0.010, 6, 30), placed(0.72, 0.72, z));
  dark.add(rod(0.036, 0.03, 16), placed(0.72, 0.875, -0.30));
  paint.box(-0.74, 0.72, -0.36, 0.34, 0.27, 0.56, 0.012);
  iron.box(-0.915, 0.76, -0.36, 0.012, 0.055, 0.075, 0.004);
  iron.tube([v3(-0.42, 0.50, 1.30), v3(-0.50, 0.44, 0.60), v3(-0.50, 0.43, -0.10), v3(-0.56, 0.45, -0.66)], 0.026, 9).add(rod(0.075, 0.62, 20).rotateX(ACROSS), placed(-0.50, 0.44, 0.10));
  // The spare wheel lies under the tail.
  rubber.add(new THREE.TorusGeometry(0.34, 0.105, 12, 34).rotateX(ACROSS), placed(0, 0.800, -2.28));
  casting.add(rod(0.24, 0.05, 26), placed(0, 0.800, -2.28));
  iron.box(0, 0.62, BED.rear + 0.10, 0.90, 0.12, 0.060, 0.010).add(new THREE.TorusGeometry(0.045, 0.014, 8, 20), placed(0, 0.62, BED.rear + 0.05));
}

// Boards on edge, one above the other, from one end to the other.
function boardWall(part, { from, to, low, high }, along) {
  const tall = (high - low) / BOARDS.count;
  for (let i = 0; i < BOARDS.count; i++) along(part, low + (i + 0.5) * tall, tall - BOARDS.gap, from, to);
}

function buildBed(parts, { plate }) {
  const [boards, floor, beam, iron, bench] = ['cabin', 'floorboard', 'beam', 'iron', 'bench'].map((name) => parts.of(name));
  const { front, rear, half, floor: y, rim, board } = BED;
  const [middle, long] = [(front + rear) / 2, front - rear];
  const count = 13;
  for (let i = 0; i < count; i++) floor.box((i - (count - 1) / 2) * ((half * 2) / count), y - 0.018, middle, (half * 2) / count - 0.007, 0.034, long - 0.02, 0.004);
  for (let i = 0; i < 6; i++) beam.box(0, y - 0.078, lerp(front - 0.20, rear + 0.20, i / 5), half * 2 - 0.02, 0.085, 0.075, 0.008);
  for (const side of [1, -1]) beam.box(side * 0.42, y - 0.160, middle, 0.085, 0.085, long - 0.10, 0.008);

  const lengthwise = (side) => (part, at, tall, from, to) => part.box(side * (half - 0.015), at, (from + to) / 2, BOARDS.thick, tall, from - to, 0.004);
  const crosswise = (z) => (part, at, tall) => part.box(0, at, z, half * 2 - 0.006, tall, BOARDS.thick, 0.004);
  for (const side of [1, -1]) boardWall(boards, { from: front - 0.02, to: rear + 0.035, low: y, high: rim }, lengthwise(side));
  boardWall(boards, { low: y, high: rim }, crosswise(rear));
  boardWall(boards, { low: y, high: board - 0.11 }, crosswise(front));
  boards.box(0, board - 0.052, front, half * 2 - 0.20, 0.100, BOARDS.thick, 0.004);

  const strapsAlong = [-0.02, -0.96, -1.90, -2.66];
  for (const side of [1, -1]) {
    for (const z of strapsAlong) {
      iron.box(side * (half + 0.004), (y + rim) / 2, z, 0.008, rim - y + 0.01, 0.055, 0.003).add(rod(0.016, 0.095, 10).rotateX(ACROSS), placed(side * (half + 0.006), y - 0.020, z));
      for (let i = 0; i < BOARDS.count; i++) iron.add(rod(0.010, 0.010, 8).rotateZ(ACROSS), placed(side * (half + 0.011), y + ((i + 0.5) * (rim - y)) / BOARDS.count, z));
    }
    iron.box(side * (half - 0.03), (y + board) / 2 - 0.04, front + 0.022, 0.060, board - y - 0.06, 0.014, 0.003).box(side * 0.36, (y + board) / 2, front + 0.022, 0.055, board - y, 0.012, 0.003);
    for (const x of [0.36, 0.84]) iron.box(side * x, (y + rim) / 2, rear - 0.019, 0.055, rim - y + 0.01, 0.008, 0.003).add(rod(0.016, 0.095, 10).rotateZ(ACROSS), placed(side * x, y - 0.020, rear - 0.016));
    // The latch at each corner, which rattles when there is nothing else to listen to.
    iron.box(side * (half + 0.006), rim - 0.115, rear + 0.075, 0.012, 0.060, 0.14, 0.004).add(rod(0.013, 0.115, 9), placed(side * (half + 0.020), rim - 0.105, rear + 0.008)).box(side * (half - 0.05), rim - 0.115, rear - 0.021, 0.12, 0.055, 0.010, 0.003);
    iron.tube([v3(side * (half + 0.010), rim - 0.17, rear + 0.02), v3(side * (half + 0.022), rim - 0.30, rear + 0.05), v3(side * (half + 0.012), rim - 0.36, rear + 0.10)], 0.005, 5);
  }
  for (const z of BENCHES.at) {
    for (const k of [-1, 1]) bench.box(0, BENCHES.y - 0.018, z + k * (BENCHES.deep / 4 + 0.003), half * 2 - 0.09, 0.034, BENCHES.deep / 2 - 0.006, 0.005);
    for (const side of [1, -1]) iron.tube([v3(side * (half - 0.16), BENCHES.y - 0.042, z), v3(side * (half - 0.045), BENCHES.y - 0.038, z), v3(side * (half - 0.040), rim + 0.010, z), v3(side * (half - 0.005), rim + 0.022, z), v3(side * (half + 0.016), rim - 0.03, z)], 0.011, 7);
  }
  parts.picture(largeNumber(plate.text), (a, b) => v3(lerp(0.305, -0.305, a), lerp(y + 0.19, y + 0.19 + 0.178, b), rear - 0.0165), {});
}

// The dashboard and the wheel, for whoever looks in from the street.
function buildDashboard(material) {
  const hub = v3(STREET_WHEEL.x, STREET_WHEEL.y, STREET_WHEEL.z).add(IN_CAB);
  const wheelAt = new THREE.Matrix4().makeRotationX(STREET_WHEEL.tilt).setPosition(hub);
  const dash = new PartMesh().box(0, 1.305, 1.30, 1.38, 0.165, 0.10, 0.035);
  dash.add(new THREE.TorusGeometry(STREET_WHEEL.radius, 0.012, 9, 44), wheelAt).add(rod(0.038, 0.032, 20).rotateX(ACROSS), wheelAt);
  for (const turn of [0, 2.094, 4.189]) dash.add(new THREE.BoxGeometry(0.018, 0.20, 0.010).translate(0, 0.10, 0).applyMatrix4(new THREE.Matrix4().makeRotationZ(turn)), wheelAt);
  return dash.tube([hub, v3(hub.x, hub.y - 0.18, hub.z + 0.16), v3(hub.x, 0.90, hub.z + 0.38)], 0.018, 8).build(material);
}

// What lies on top: a pillow on the roof, which is allowed to slide off at the edges.
function buildSnow(shape, material) {
  const [half, front, rear] = [CAB.half - 0.065, CAB.front - 0.085, CAB.rear + 0.035];
  return new PartMesh().patch(40, 34, (a, b) => {
    const [x, z] = [lerp(-half, half, b), lerp(rear, front, a)];
    const inset = Math.min(half - Math.abs(x), front - z, z - rear);
    const wander = speckle(x * 3.4 + 5, z * 3.4 + 20) * SNOW.wanders + speckle(x * 12 + 5, z * 12 + 60) * 0.02;
    const depth = clamp((inset - wander) / 0.10, 0, 1);
    const lumps = 0.75 + 0.5 * speckle(x * 3 + 9, z * 3 + 40);
    return v3(x, shape.roofOver(x, z) + 0.004 + SNOW.depth * Math.sqrt(1 - (1 - depth) ** 2) * lumps - 0.03 * (1 - depth), z);
  }, { mirror: false, minUp: 0.45, finerBy: 1 }).build(material);
}

// What the evening hands over stands on the floor between the benches, where nothing can roll far.
function buildRackFeet(parts) {
  const bench = parts.of('bench');
  for (const side of [1, -1]) bench.box(side * 0.47, BED.floor + 0.030, (BENCHES.at[0] + BENCHES.at[1]) / 2, 0.050, 0.060, 0.74, 0.006);
}

function assembleLorry(car, materials, root, bodywork) {
  const { shape } = car;
  const parts = new Parts(bodywork);
  buildHood(parts, shape);
  buildWings(parts, shape);
  buildCab(parts, shape, root, materials);
  buildFace(parts, car);
  buildChassis(parts);
  buildBed(parts, car);
  parts.build(materials, root);
  const dashboard = buildDashboard(materials.dashboard);
  const pane = new PartMesh();
  glaze(pane, shape, doorPane(-1));
  const passengerWindow = pane.build(materials.glass);
  root.add(buildSnow(shape, materials.snow), dashboard, passengerWindow);
  const lightCabin = (level) => bodywork.cabinLight.value.copy(CABIN_GLOW).multiplyScalar(CABIN_BRIGHTNESS * level);
  return {
    passengerWindow,
    windsDown: v3(0.02, -(PANES.doors.high - PANES.doors.low) * 0.96, 0),
    seenFromStreet: [dashboard],
    windscreen: new Windscreen(shape.screen, bodywork, materials.dark, root),
    wheelSeenFromStreet: STREET_WHEEL,
    light: () => lightCabin(0),
    lightCabin,
  };
}

export const LORRY_COACHWORK = { solid: LORRY_SOLID, materials: lorrySkin, assemble: assembleLorry, buildRackFeet };
