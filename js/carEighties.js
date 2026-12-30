import * as THREE from 'three';
import { lerp } from './util.js';
import { v3 } from './partMesh.js';
import { CarShape } from './carShape.js';
import { Dynamics, REAR_DRIVE, FRONT_DRIVE } from './carDynamics.js';
import { chromeBumper, mouldedBumper, squareLamps, roundLamps, doorHandles, doorMirrors, sideStrip, sillStrip, aerial, commonFittings } from './carFittings.js';

// A thin wing on two feet, standing over the tail.
function wing(part, { z, y, span, chord, rise = 0, tilt = 0.12, foot = 0.42, lift }) {
  part.box(0, y + rise, z, span, 0.022, chord, 0.009, [tilt, 0, 0]);
  for (const s of [-1, 1]) {
    part.box(s * (span / 2 - 0.012), y + rise - 0.012, z, 0.024, 0.050, chord * 0.96, 0.009, [tilt, 0, 0]);
    part.box(s * foot, y + rise - lift / 2, z, 0.026, lift, chord * 0.55, 0.008);
  }
}

// A long bonnet from the far east, bought by a bus driver who had been promised a small sensible car.
export const TAATSUN = {
  id: 'taatsun',
  name: 'Taatsun',
  english: 'The old sport',
  key: { opens: ({ album }) => album.found.has('bus'), clue: ['Bussipeatuses istub mees, kes kaotas midagi suurt.', "The man at the bus stop has lost something large."] },
  dynamics: new Dynamics({ drive: REAR_DRIVE, mass: 860, balance: 0.53, wheelbase: 2.30, height: 0.47, clearance: 0.16, wheels: { radius: 0.295, width: 0.175 }, pull: 3500, power: 38000, topSpeed: 23, tyres: { front: 1.08, rear: 1.08 }, steering: 8, softness: 0.7 }),
  advice: ['Palju jõudu, vähe raskust taga. Gaasi tuleb paluda, mitte käskida.', 'Plenty of power, little weight at the back. Ask the throttle, do not order it.'],
  voice: { pitch: 0.94, brightness: 1.15, loudness: 1.10, horn: [415, 523] },
  about: ['Bussijuht Arvo nooruspatt. Taat ise, aga jalad on noored.', "Bus driver Arvo's youthful sin. A granddad with young legs."],
  paints: [0xd0660c, 0x246b54, 0xd9d4c4],
  windowTrim: 'dark',
  archTrim: null,
  wheels: 'slotted',
  lamps: { x: 0.545, y: 0.640, halfWidth: 0.086, halfHeight: 0.086 },
  tailLamps: { x: 0.500, y: 0.678 },
  plate: { text: '240 TAT', front: { y: 0.400, out: 0.125 }, rear: { y: 0.540, out: 0.0345 } },
  snowOn: [{ on: 'roof', from: -0.66, to: 0.20, share: 1.0, depth: 0.050 }],
  shape: new CarShape({
    nose: 2.00,
    tail: -1.80,
    plan: { halfWidth: 0.768, taper: 0.075, power: 2.4, cornersFrom: 0.86, cornerCut: 0.130 },
    sides: { waist: 0.48, tumble: 0.065, flare: 0.034 },
    deck: { rounding: 0.120, crown: 0.045, hood: [0.735, 0.885], cowl: 0.55, boot: [0.862, 0.892], bootFrom: -1.0, noseDrop: 0.075, noseRun: 0.16, rearDrop: 0.040, rearRun: 0.10, lidsAbove: 0.66 },
    cabin: { front: 0.71, rear: -1.60, frontRun: 0.45, rearRun: 0.99, foot: 0.835, roof: 1.335, crown: 0.034, corners: [0.06, 0.08], halfWidths: [0.672, 0.520], rounding: 0.100 },
    paneHeights: [0.895, 1.238],
    panes: [{ rear: -0.285, front: 0.545, frontLean: -0.33 }, { rear: -0.980, rearLean: 0.300, front: -0.375, frontLean: 0.02 }],
    windscreen: [0.655, 0.300, 0.945],
    rearScreen: [-1.430, -0.810, 0.84],
    doors: [0.620, -0.330],
    lids: [{ halfWidth: 0.560, from: 0.74, to: 1.86, hinge: 0.76 }],
  }),

  fit(parts, shape) {
    const { nose, tail } = shape;
    const [chrome, dark] = [parts.of('chrome'), parts.of('dark')];
    sillStrip(dark, shape, 0.330);
    chromeBumper(parts, { z: nose - 0.045, sign: 1, height: 0.470, width: 0.735, thickness: 0.026, overriders: 0 });
    chromeBumper(parts, { z: tail - 0.010, sign: -1, height: 0.430, width: 0.735, thickness: 0.026, overriders: 0 });
    // One wide mouth under the bumper, for swallowing air and slow hares.
    dark.box(0, 0.375, nose - 0.002, 0.92, 0.125, 0.050, 0.030);
    chrome.box(0, 0.372, nose + 0.028, 0.88, 0.008, 0.008, 0.003);
    dark.box(0, 0.560, nose + 0.004, 0.62, 0.070, 0.026, 0.016);
    roundLamps(parts, { x: this.lamps.x, y: this.lamps.y, radius: this.lamps.halfWidth, z: nose - 0.062 });
    for (const s of [-1, 1]) {
      parts.of('amber').box(s * 0.560, 0.412, nose + 0.012, 0.120, 0.036, 0.034, 0.010);
      dark.box(s * 0.460, 0.678, tail - 0.012, 0.330, 0.130, 0.030, 0.012);
      parts.of('tail').box(s * 0.500, 0.678, tail - 0.028, 0.215, 0.090, 0.028, 0.012);
      parts.of('reverse').box(s * 0.345, 0.678, tail - 0.028, 0.065, 0.070, 0.028, 0.010);
      this.fenderMirror(parts, shape, s);
    }
    // A black stripe either side of a long story.
    for (const k of [0.30, 0.44]) dark.patch(40, 2, (a, b) => shape.deckPoint(lerp(0.84, nose - 0.17, a), k + 0.05 * b), { offset: 0.004, minUp: 0.2 });
    doorHandles(chrome, [-0.22], { y: 0.760, x: 0.758 });
    aerial(parts, shape);
    commonFittings(parts, shape, this);
  },

  // Mirrors out on the wings, where the driver sees them without turning the head.
  fenderMirror(parts, shape, s) {
    const foot = shape.deckPoint(1.12, 0.95);
    parts.of('chrome').tube([v3(s * foot.x, foot.y - 0.01, 1.12), v3(s * (foot.x + 0.018), foot.y + 0.060, 1.10), v3(s * (foot.x + 0.040), foot.y + 0.095, 1.09)], 0.0075, 7);
    parts.of('dark').add(new THREE.SphereGeometry(0.052, 20, 12), new THREE.Matrix4().makeScale(1.05, 0.78, 0.95).setPosition(s * (foot.x + 0.045), foot.y + 0.118, 1.10));
    parts.of('mirror').add(new THREE.CircleGeometry(0.040, 20).rotateY(Math.PI), new THREE.Matrix4().makeScale(1.05, 0.78, 1).setPosition(s * (foot.x + 0.045), foot.y + 0.118, 1.0495));
  },
};

// The company car of a man who once opened every door in the city.
export const SIRJE = {
  id: 'sirje',
  name: 'Sirje',
  english: 'The company car',
  key: { opens: ({ album }) => album.found.has('turakas'), clue: ['Kõrtsis on kaardilaud ja baarmen, kellel on üks võti üle.', "There is a card table in the pub, and a barman with one key too many."] },
  dynamics: new Dynamics({ drive: REAR_DRIVE, mass: 960, balance: 0.50, wheelbase: 2.55, height: 0.52, clearance: 0.165, wheels: { radius: 0.298, width: 0.185 }, pull: 3150, power: 36000, topSpeed: 22.5, tyres: { front: 1.10, rear: 1.18 }, steering: 6.8, softness: 0.8, brakes: 1.08 }),
  advice: ['Pikk teljevahe: püsib otse ka siis, kui juht enam mitte.', 'A long wheelbase: it keeps straight even when the driver does not.'],
  voice: { pitch: 0.98, brightness: 1.0, loudness: 0.95, horn: [370, 466] },
  about: ['Urmo vana ametiauto. Kaks tiiba, üks võti, null luba.', "Urmo's old company car. Two wings, one key, no permission."],
  paints: [0xa3abb2, 0x23467e, 0x8d1a1c],
  windowTrim: 'dark',
  archTrim: null,
  wheels: 'alloy',
  lamps: { x: 0.500, y: 0.612, halfWidth: 0.158, halfHeight: 0.056, isSquare: true },
  tailLamps: { x: 0.560, y: 0.690 },
  plate: { text: '404 URM', front: { y: 0.395, out: 0.075 }, rear: { y: 0.660, out: 0.0345 } },
  snowOn: [
    { on: 'roof', from: -0.78, to: 0.22, share: 1.0, depth: 0.052 },
    { on: 'lid', from: 0.86, to: 1.14, share: 0.94, depth: 0.018 },
  ],
  shape: new CarShape({
    nose: 1.96,
    tail: -1.88,
    plan: { halfWidth: 0.776, taper: 0.060, power: 2.4, cornersFrom: 0.85, cornerCut: 0.150 },
    sides: { waist: 0.52, tumble: 0.055, flare: 0.022 },
    deck: { rounding: 0.105, crown: 0.034, hood: [0.715, 0.890], cowl: 0.62, boot: [0.862, 0.892], bootFrom: -1.0, noseDrop: 0.070, noseRun: 0.17, rearDrop: 0.040, rearRun: 0.10, lidsAbove: 0.66 },
    cabin: { front: 0.86, rear: -1.72, frontRun: 0.62, rearRun: 0.86, foot: 0.840, roof: 1.348, crown: 0.036, corners: [0.06, 0.08], halfWidths: [0.692, 0.540], rounding: 0.100 },
    paneHeights: [0.900, 1.256],
    panes: [{ rear: -0.150, front: 0.660, frontLean: -0.42 }, { rear: -0.865, rearLean: 0.080, front: -0.235 }, { rear: -1.300, rearLean: 0.310, front: -0.950, frontLean: 0.075 }],
    windscreen: [0.800, 0.300, 0.950],
    rearScreen: [-1.560, -0.985, 0.90],
    doors: [0.690, -0.190, -0.82],
    lids: [{ halfWidth: 0.590, from: 0.88, to: 1.84, hinge: 0.90 }],
  }),

  fit(parts, shape) {
    const { nose, tail } = shape;
    const plastic = parts.of('plastic');
    mouldedBumper(plastic, shape, { sign: 1, low: 0.262, high: 0.500, reach: 0.40 });
    mouldedBumper(plastic, shape, { sign: -1, low: 0.380, high: 0.570, reach: 0.38 });
    sillStrip(plastic, shape, 0.420);
    sideStrip(parts.of('ribbon'), shape, { from: -0.755, to: 0.785, low: 0.428, high: 0.440, offset: 0.006 });
    // No grille at all: in 1983 that was the future.
    squareLamps(parts, { ...this.lamps, z: nose - 0.030, frame: 'dark' });
    parts.of('dark').box(0, 0.345, nose + 0.050, 0.62, 0.060, 0.030, 0.012);
    parts.of('chrome').add(new THREE.CylinderGeometry(0.036, 0.036, 0.012, 24).rotateX(Math.PI / 2), new THREE.Matrix4().makeScale(1.5, 0.9, 1).setPosition(0, 0.622, nose + 0.014));
    for (const s of [-1, 1]) {
      parts.of('amber').box(s * 0.690, 0.605, nose - 0.110, 0.060, 0.085, 0.120, 0.016, [0, s * 0.5, 0]);
      parts.of('tail').box(s * 0.560, 0.690, tail - 0.012, 0.250, 0.120, 0.030, 0.014);
      parts.of('amber').box(s * 0.560, 0.773, tail - 0.010, 0.250, 0.036, 0.028, 0.010);
      parts.of('reverse').box(s * 0.396, 0.690, tail - 0.012, 0.062, 0.120, 0.030, 0.012);
    }
    wing(plastic, { z: -1.52, y: shape.topAt(-1.52), rise: 0.115, span: 1.26, chord: 0.17, lift: 0.16, foot: 0.45 });
    wing(plastic, { z: -1.80, y: shape.topAt(-1.80), rise: 0.075, span: 1.34, chord: 0.19, lift: 0.10, foot: 0.50 });
    doorHandles(parts.of('dark'), [-0.04, -0.70], { y: 0.780 });
    doorMirrors(parts, 'plastic', { z: 0.640 });
    aerial(parts, shape);
    commonFittings(parts, shape, this);
  },
};

const CHORES_FOR_KART = 8;
const GILLS = 5;
const SLATS = 6;

// A wedge that talks. Drawn by somebody who had seen the northern lights and one calculator.
export const KART = {
  id: 'kärt',
  name: 'KÄRT',
  english: 'The one that talks',
  key: { opens: ({ todo }) => todo.done.size >= CHORES_FOR_KART, clue: ['Kaheksa rida Muri nimekirjast. Siis me räägime.', "Eight lines on Muri's list. Then we shall talk."] },
  dynamics: new Dynamics({ drive: FRONT_DRIVE, mass: 980, balance: 0.62, wheelbase: 2.42, height: 0.45, clearance: 0.15, wheels: { radius: 0.292, width: 0.195 }, pull: 3400, power: 41000, topSpeed: 24, tyres: { front: 1.22, rear: 1.24 }, steering: 8, softness: 0.6, brakes: 1.15 }),
  advice: ['Esivedu: gaas viib nina otse. Kurvis lase lahti, siis keerab.', 'Front-wheel drive: gas pushes the nose wide. Ease off in the bend, and it turns.'],
  voice: { pitch: 0.70, brightness: 0.75, loudness: 0.60, horn: [262, 392] },
  about: ['Külmakindel, Äärmiselt Rahulik Teekaaslane. Räägib. Enamasti vaikib.', 'Cold-proof, Extremely Calm Travelling Companion. It talks. Mostly it does not.'],
  paints: [0x0e3b40, 0x3a1d4d, 0x8f9499],
  windowTrim: 'dark',
  archTrim: null,
  wheels: 'turbine',
  livery: /* glsl */ `if (bodyAt.y < 0.452) diffuseColor.rgb = vec3(0.34, 0.35, 0.36);`,
  lamps: { x: 0.560, y: 0.498, halfWidth: 0.110, halfHeight: 0.040, isSquare: true },
  tailLamps: { x: 0.400, y: 0.690 },
  plate: { text: '1 KÄRT', front: { y: 0.340, out: 0.062 }, rear: { y: 0.520, out: 0.0720 } },
  snowOn: [{ on: 'roof', from: -0.52, to: 0.16, share: 0.96, depth: 0.034 }],
  shape: new CarShape({
    nose: 2.02,
    tail: -1.92,
    plan: { halfWidth: 0.776, taper: 0.050, power: 3, cornersFrom: 0.93, cornerCut: 0.080 },
    sides: { waist: 0.46, tumble: 0.060, flare: 0.020 },
    deck: { rounding: 0.060, crown: 0.020, hood: [0.640, 0.880], cowl: 0.50, boot: [0.868, 0.888], bootFrom: -1.0, noseDrop: 0.035, noseRun: 0.10, rearDrop: 0.020, rearRun: 0.06, lidsAbove: 0.60 },
    cabin: { front: 0.90, rear: -1.62, frontRun: 0.72, rearRun: 0.90, foot: 0.835, roof: 1.330, crown: 0.018, corners: [0.045, 0.05], halfWidths: [0.690, 0.515], rounding: 0.070 },
    paneHeights: [0.892, 1.248],
    panes: [{ rear: -0.260, front: 0.690, frontLean: -0.50 }, { rear: -0.905, rearLean: 0.330, front: -0.350, frontLean: 0.02 }],
    windscreen: [0.838, 0.255, 0.955],
    rearScreen: [-1.480, -0.800, 0.86],
    doors: [0.700, -0.305],
    lids: [{ halfWidth: 0.580, from: 0.92, to: 1.92, hinge: 0.94 }],
  }),

  fit(parts, shape) {
    const { nose, tail } = shape;
    const dark = parts.of('dark');
    mouldedBumper(dark, shape, { sign: 1, low: 0.262, high: 0.432, reach: 0.38, bulge: 0.028 });
    mouldedBumper(dark, shape, { sign: -1, low: 0.380, high: 0.560, reach: 0.38, bulge: 0.028 });
    for (const [from, to] of [[tail + 0.40, -1.46], [-0.80, 0.83], [1.49, nose - 0.40]]) sideStrip(dark, shape, { from, to, low: 0.446, high: 0.462 });
    // Its voice: a band of northern lights from one corner of the nose to the other.
    dark.box(0, 0.572, nose + 0.006, 1.36, 0.062, 0.030, 0.012);
    parts.of('aurora').box(0, 0.572, nose + 0.020, 1.31, 0.036, 0.014, 0.005);
    squareLamps(parts, { ...this.lamps, z: nose - 0.004, frame: 'dark' });
    for (const s of [-1, 1]) {
      parts.of('amber').box(s * 0.705, 0.498, nose - 0.012, 0.050, 0.070, 0.040, 0.010);
      for (let i = 0; i < GILLS; i++) dark.box(s * (shape.sideX(0.74, 0.64) + 0.002), 0.600 + i * 0.026, 0.755 - i * 0.012, 0.012, 0.011, 0.110, 0.003);
      parts.of('reverse').box(s * 0.655, 0.690, tail - 0.014, 0.070, 0.090, 0.030, 0.008);
    }
    dark.box(0, 0.690, tail - 0.006, 1.42, 0.135, 0.030, 0.012);
    parts.of('tail').box(0, 0.690, tail - 0.016, 1.18, 0.090, 0.028, 0.008);
    for (let i = 0; i < 4; i++) dark.box(0, 0.657 + i * 0.022, tail - 0.030, 1.20, 0.007, 0.012, 0.003);
    dark.box(0, shape.topAt(-1.80) + 0.050, -1.835, 1.34, 0.026, 0.150, 0.010, [0.16, 0, 0]);
    for (const s of [-1, 1]) dark.box(s * 0.610, shape.topAt(-1.80) + 0.022, -1.830, 0.060, 0.060, 0.120, 0.012);
    for (let i = 0; i < SLATS; i++) {
      const z = lerp(-1.44, -0.92, i / (SLATS - 1));
      dark.box(0, shape.cabinSection(z, 3).y + 0.030, z, 0.92 - i * 0.012, 0.010, 0.078, 0.004, [-0.42, 0, 0]);
    }
    doorHandles(dark, [-0.20], { y: 0.780, x: 0.762 });
    doorMirrors(parts, 'dark', { z: 0.660 });
    commonFittings(parts, shape, this);
  },
};
