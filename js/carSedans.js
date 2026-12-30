import * as THREE from 'three';
import { lerp } from './util.js';
import { v3 } from './partMesh.js';
import { CarShape } from './carShape.js';
import { Dynamics, REAR_DRIVE } from './carDynamics.js';
import { chromeBumper, roundLamps, squareLamps, grilleBars, doorHandles, doorMirrors, sideStrip, sillStrip, aerial, commonFittings } from './carFittings.js';

// A square-shouldered saloon that has stood in a barn since the collective farm closed.
export const MOSSU = {
  id: 'mossu',
  name: 'Mossu',
  english: 'The barn find',
  key: { opens: ({ keepsakes }) => keepsakes.rounds > 0, clue: ['Vii üks õhtu lõpuni. Keegi heinaküünist jälgib.', "Finish one whole evening. Somebody in the hay barn is watching."] },
  dynamics: new Dynamics({ drive: REAR_DRIVE, mass: 940, balance: 0.51, wheelbase: 2.45, height: 0.55, clearance: 0.185, wheels: { radius: 0.300, width: 0.165 }, pull: 2650, power: 25000, topSpeed: 19.5, tyres: { front: 1.02, rear: 1.06 }, steering: 5.2, softness: 1.5, brakes: 0.88 }),
  advice: ['Mossu on pikk ja pehme. Küsi kurvi varakult.', 'Long and soft. Ask for a bend well in advance.'],
  voice: { pitch: 0.86, brightness: 0.95, loudness: 1.05, horn: [330, 392] },
  about: ['Seisis kakskümmend aastat heinte all. Lõhnab siiani suve järele.', 'Stood under hay for twenty years. It still smells of summer.'],
  paints: [0xb59a68, 0x5f8f86, 0xc4551a],
  wheels: 'steel',
  lamps: { x: 0.560, y: 0.632, halfWidth: 0.118, halfHeight: 0.072, isSquare: true },
  tailLamps: { x: 0.655, y: 0.690 },
  plate: { text: '19 HEI', front: { y: 0.405, out: 0.165 }, rear: { y: 0.600, out: 0.0345 } },
  snowOn: [
    { on: 'roof', from: -0.82, to: 0.32, share: 1.04, depth: 0.060 },
    { on: 'lid', from: -1.88, to: -1.10, share: 1.02, depth: 0.044 },
  ],
  shape: new CarShape({
    nose: 1.90,
    tail: -1.94,
    plan: { halfWidth: 0.770, taper: 0.040, power: 3, cornersFrom: 0.95, cornerCut: 0.055 },
    sides: { waist: 0.54, tumble: 0.030, flare: 0.014 },
    deck: { rounding: 0.060, crown: 0.018, hood: [0.815, 0.880], cowl: 0.74, boot: [0.868, 0.888], bootFrom: -1.0, noseDrop: 0.020, noseRun: 0.07, rearDrop: 0.018, rearRun: 0.06, lidsAbove: 0.80 },
    cabin: { front: 0.77, rear: -1.13, frontRun: 0.40, rearRun: 0.27, foot: 0.840, roof: 1.350, crown: 0.022, corners: [0.035, 0.045], halfWidths: [0.690, 0.580], rounding: 0.075 },
    paneHeights: [0.890, 1.275],
    panes: [{ rear: -0.155, front: 0.610, frontLean: -0.30 }, { rear: -1.000, rearLean: 0.180, front: -0.245 }],
    windscreen: [0.728, 0.412, 0.955],
    rearScreen: [-1.094, -0.895, 0.93],
    doors: [0.665, -0.200, -0.82],
    lids: [{ halfWidth: 0.625, from: 0.80, to: 1.85, hinge: 0.80 }, { halfWidth: 0.620, from: -1.89, to: -1.15, hinge: -1.15 }],
  }),

  fit(parts, shape) {
    const { nose, tail } = shape;
    const chrome = parts.of('chrome');
    sideStrip(chrome, shape, { from: tail + 0.05, to: nose - 0.05, low: 0.728, high: 0.746 });
    sillStrip(chrome, shape, 0.240);
    chromeBumper(parts, shape, { z: nose, sign: 1, height: 0.395 });
    chromeBumper(parts, shape, { z: tail, sign: -1, height: 0.445 });
    grilleBars(parts, { y: 0.632, z: nose, width: 0.86, height: 0.165, bars: 5, bar: 0.011 });
    for (let i = -7; i <= 7; i++) chrome.box(i * 0.055, 0.632, nose + 0.044, 0.005, 0.150, 0.010, 0.002);
    squareLamps(parts, { ...this.lamps, z: nose });
    for (const s of [-1, 1]) {
      parts.of('amber').box(s * 0.560, 0.510, nose + 0.028, 0.15, 0.040, 0.03, 0.010);
      parts.of('tail').box(s * 0.655, 0.690, tail - 0.026, 0.070, 0.180, 0.034, 0.012);
      parts.of('amber').box(s * 0.655, 0.812, tail - 0.024, 0.070, 0.050, 0.030, 0.010);
      parts.of('reverse').box(s * 0.655, 0.572, tail - 0.024, 0.070, 0.042, 0.030, 0.010);
      chrome.box(s * 0.655, 0.693, tail - 0.010, 0.092, 0.306, 0.030, 0.012);
    }
    chrome.box(0, 0.745, tail - 0.016, 0.60, 0.014, 0.014, 0.004);
    doorHandles(chrome, [-0.03, -0.72], { y: 0.795 });
    doorMirrors(parts, 'chrome', shape);
    aerial(parts, shape);
    commonFittings(parts, shape, this);
  },
};

const LOUVRES = 7;

// Small, round and cooled by air, with its ears out and its engine where others keep the potatoes.
export const SAPAKAS = {
  id: 'sapakas',
  name: 'Sapakas',
  english: 'The hunchback',
  key: { opens: ({ album }) => album.found.has('pastor ride'), clue: ['Ühel kirikuõpetajal on kõrtsi minek ja vana auto.', "A certain pastor needs a lift to the pub, and has an old car he never drives."] },
  dynamics: new Dynamics({ drive: REAR_DRIVE, mass: 690, balance: 0.38, wheelbase: 2.08, height: 0.50, clearance: 0.19, wheels: { radius: 0.292, width: 0.150 }, pull: 2250, power: 18500, topSpeed: 18, swing: 1.25, tyres: { front: 1.06, rear: 1.00 }, steering: 8.5, softness: 1.2, brakes: 0.95 }),
  advice: ['Mootor on taga: pidama saab hästi, aga saba on raske.', 'The engine is in the back: good grip, but a heavy tail.'],
  voice: { pitch: 1.30, brightness: 1.25, loudness: 0.95, horn: [587, 698] },
  about: ['Mootor taga, kohver ees, küte olemas suvel.', 'Engine in the back, boot in the front, heating in summer.'],
  paints: [0x5d9cc4, 0xd8cfae, 0x7da05a],
  wheels: 'whiteWall',
  lamps: { x: 0.500, y: 0.655, halfWidth: 0.096, halfHeight: 0.096 },
  tailLamps: { x: 0.560, y: 0.640 },
  plate: { text: '40 HJ', front: { y: 0.365, out: 0.150 }, rear: { y: 0.560, out: 0.0345 } },
  snowOn: [
    { on: 'roof', from: -0.66, to: 0.28, share: 0.98, depth: 0.066 },
    { on: 'lid', from: 0.80, to: 1.18, share: 0.86, depth: 0.026 },
  ],
  shape: new CarShape({
    nose: 1.68,
    tail: -1.70,
    plan: { halfWidth: 0.778, taper: 0.085, power: 2.2, cornersFrom: 0.80, cornerCut: 0.19 },
    sides: { waist: 0.46, tumble: 0.075, flare: 0.034 },
    deck: { rounding: 0.150, crown: 0.062, hood: [0.745, 0.905], cowl: 0.66, boot: [0.720, 0.920], bootFrom: -0.98, noseDrop: 0.150, noseRun: 0.26, rearDrop: 0.140, rearRun: 0.24, lidsAbove: 0.60 },
    cabin: { front: 0.74, rear: -1.24, frontRun: 0.46, rearRun: 0.60, foot: 0.835, roof: 1.360, crown: 0.050, corners: [0.07, 0.11], halfWidths: [0.668, 0.505], rounding: 0.140 },
    paneHeights: [0.900, 1.240],
    panes: [{ rear: -0.235, rearLean: 0.02, front: 0.570, frontLean: -0.32 }, { rear: -0.800, rearLean: 0.205, front: -0.330 }],
    windscreen: [0.690, 0.335, 0.93],
    rearScreen: [-1.120, -0.760, 0.80],
    doors: [0.640, -0.285],
    lids: [{ halfWidth: 0.500, from: 0.80, to: 1.50, hinge: 0.80 }],
  }),

  fit(parts, shape) {
    const { nose, tail } = shape;
    const [chrome, dark] = [parts.of('chrome'), parts.of('dark')];
    sideStrip(chrome, shape, { from: -1.30, to: 1.42, low: 0.660, high: 0.674 });
    sillStrip(dark, shape, 0.262);
    chromeBumper(parts, shape, { z: nose, sign: 1, height: 0.365, width: 0.700, thickness: 0.036, overriders: 0.30 });
    chromeBumper(parts, shape, { z: tail, sign: -1, height: 0.410, width: 0.700, thickness: 0.036, overriders: 0.38 });
    roundLamps(parts, { x: this.lamps.x, y: this.lamps.y, radius: this.lamps.halfWidth, z: nose - 0.022 });
    // A moustache instead of a grille: there is nothing behind it to cool.
    for (const s of [-1, 1]) {
      chrome.tube([v3(s * 0.02, 0.560, nose + 0.018), v3(s * 0.16, 0.578, nose + 0.018), v3(s * 0.34, 0.560, nose + 0.010)], 0.009, 7);
      parts.of('amber').add(new THREE.SphereGeometry(0.036, 16, 10), new THREE.Matrix4().makeScale(1, 1, 0.6).setPosition(s * 0.505, 0.500, nose + 0.005));
      parts.of('tail').add(new THREE.SphereGeometry(0.056, 20, 12), new THREE.Matrix4().makeScale(1, 1, 0.5).setPosition(s * 0.560, 0.640, tail - 0.012));
      parts.of('amber').add(new THREE.SphereGeometry(0.036, 16, 10), new THREE.Matrix4().makeScale(1, 1, 0.5).setPosition(s * 0.555, 0.735, tail + 0.004));
      parts.of('reverse').box(s * 0.36, 0.480, tail - 0.024, 0.060, 0.034, 0.024, 0.010);
    }
    chrome.box(0, 0.625, nose + 0.016, 0.060, 0.060, 0.012, 0.006);
    this.fitEars(parts, shape);
    for (let i = 0; i < LOUVRES; i++) {
      const z = -1.30 - i * 0.045;
      const y = shape.deckPoint(z, 0).y;
      dark.box(0, y + 0.004, z, 0.52, 0.010, 0.020, 0.004, [-0.5, 0, 0]);
    }
    doorHandles(chrome, [-0.14], { y: 0.765, x: 0.766 });
    doorMirrors(parts, 'chrome', shape, { x: 0.845 });
    commonFittings(parts, shape, this);
  },

  // The scoops behind the doors that catch air for the engine, and give the car its hearing.
  fitEars(parts, shape) {
    const [z0, z1, y0, y1] = [-1.16, -0.86, 0.735, 0.860];
    parts.of('paintedTrim').patch(14, 10, (a, b) => {
      const z = lerp(z0, z1, a);
      const y = lerp(y0, y1, b);
      const swell = Math.sin(Math.PI * b) ** 0.6 * Math.sin((Math.PI / 2) * a) ** 0.8 * 0.150;
      return v3(shape.sideX(z, Math.min(y, 0.80)) - Math.max(0, y - 0.80) * 0.5 + swell - 0.004, y, z);
    }, { flip: true });
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) parts.of('dark').box(s * (shape.sideX(z1, 0.79) + 0.040), 0.762 + i * 0.024, z1 + 0.004, 0.090, 0.012, 0.018, 0.004);
      parts.of('chrome').box(s * (shape.sideX(z1, 0.79) + 0.042), 0.746, z1 + 0.006, 0.100, 0.007, 0.018, 0.003);
    }
  },
};
