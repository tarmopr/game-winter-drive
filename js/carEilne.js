import { v3 } from './partMesh.js';
import { lerp } from './util.js';
import { SALOON } from './carBody.js';
import { CarShape } from './carShape.js';
import { Dynamics, REAR_DRIVE } from './carDynamics.js';
import { EILNE_STANCE } from './stance.js';
import { skinMaterials } from './carMaterials.js';
import { RoofDoors } from './roofDoors.js';
import { mouldedBumper, doorMirrors, sideStrip, commonFittings } from './carFittings.js';

// Each as [x, y, z, width, height, depth].
const WALL_TO_ENGINE = [0, 0.56, -0.46, 1.33, 0.52, 0.05];
const TUNNEL = [0, 0.43, 0.10, 0.17, 0.24, 1.08];
const UNDER_DASHBOARD = [0, 0.835, 0.60, 1.20, 0.15, 0.30];
const LOUVRES = 6;
const RAIL = { at: 0.86, from: -1.63, to: -0.60, rises: 0.022, radius: 0.017 };
const FACE = { y: 0.520, high: 0.100 };
const LAMPS = { x: 0.560, apart: 0.088 };
export const EILNE_HANDLE = { y: 0.590, z: -0.235 };
const TAIL = { y: 0.700, x: 0.545, columns: 4, rows: 3, wide: 0.112, high: 0.052 };

// With the doors up everybody sees how it looks in there.
const greyInside = (bodywork) => ({ seat: bodywork.inside({ color: 0x4e5157, roughness: 0.75 }, { ambient: 1.0 }), dashboard: bodywork.inside({ color: 0x1b1c1e, roughness: 0.8 }, { ambient: 0.6 }) });

// Somebody left it at Õie's in 1987 and said he would be back yesterday.
export const EILNE = {
  id: 'eilne',
  name: 'Eilne',
  english: "Yesterday's",
  coachwork: { ...SALOON, Door: RoofDoors, materials: (car, environment, bodywork) => ({ ...skinMaterials(car, environment, bodywork), ...greyInside(bodywork) }) },
  seats: {
    driver: 0.35, dog: -0.34, lift: -0.055, ahead: 0, legroom: 0.34, guest: [0, -0.66, -0.62],
    company: [
      { at: [0.33, -0.50, -0.62], size: 0.80 },
      { at: [-0.33, -0.50, -0.62], size: 0.80 },
      { at: [0, -0.47, -0.60], size: 0.76 },
      { at: [0.195, 0.920, -0.06], size: 0.66, knees: 0.5, isOnRoof: true },
      { at: [-0.195, 0.920, -0.06], size: 0.66, knees: 0.5, isOnRoof: true },
      { at: [0.195, 0.920, -0.40], size: 0.66, turn: Math.PI, knees: 0.5, isOnRoof: true },
      { at: [-0.195, 0.920, -0.40], size: 0.66, turn: Math.PI, knees: 0.5, isOnRoof: true },
    ],
  },
  garage: { view: 'car', forward: 0, lamps: 1, sheet: { beyond: 0.30, props: [] }, doorsUp: 1.85 },
  key: { opens: ({ album }) => album.found.has('yesterday'), clue: ['Vana talu õues oodatakse kedagi. Enne tuleb sinna viia üks kiri.', 'In the yard at Vana somebody is being waited for. A letter has to get there first.'] },
  dynamics: new Dynamics({ drive: REAR_DRIVE, stance: EILNE_STANCE, mass: 1230, balance: 0.35, wheelbase: EILNE_STANCE.wheelbase, height: 0.46, clearance: 0.150, wheels: { radius: 0.308, width: 0.225 }, frontWheels: { radius: 0.292, width: 0.185 }, pull: 3800, power: 78000, topSpeed: 29, swing: 1.7, tyres: { front: 1.40, rear: 0.94 }, steering: 6.2, softness: 1.1, brakes: 1.08 }),
  advice: ['Mootor on sabas. Kaua ei juhtu midagi, siis juhtub kõik korraga.', 'The engine sits in the tail. For a long time nothing happens, and then all of it does.'],
  voice: { pitch: 0.80, brightness: 0.85, loudness: 0.85, horn: [311, 392] },
  about: ['Uksed avanevad üles. Külmaga ei avane üldse.', 'The doors open upwards. In the cold they do not open at all.'],
  paints: [0xa4a8ac, 0xa8956a, 0x6f7c9a],
  finish: { roughness: 0.30, metalness: 0.92, clearcoat: 0.001 },
  windowTrim: 'dark',
  archTrim: null,
  wheels: 'finned',
  // Brushed along the car, and never washed off.
  livery: /* glsl */ `
float grain = texture2D(uNoise, bodyAt.yz * vec2(64.0, 0.45) + bodyAt.x * 0.2).r - 0.5;
float hands = texture2D(uNoise, bodyAt.zy * 0.7 + 3.1).g - 0.5;
diffuseColor.rgb *= 1.0 + 0.24 * grain + 0.16 * hands;
if (bodyAt.y < 0.300) diffuseColor.rgb = vec3(0.030, 0.031, 0.033);`,
  lamps: { x: LAMPS.x, y: FACE.y, halfWidth: 0.072, halfHeight: 0.040, isSquare: true, apart: LAMPS.apart },
  tailLamps: { x: TAIL.x, y: TAIL.y },
  plate: { text: '1987 EI', front: { y: 0.350, out: 0.062 }, rear: { y: 0.700, out: 0.0345 } },
  snowOn: [{ on: 'roof', from: -0.44, to: 0.10, share: 0.96, depth: 0.030 }],
  shape: new CarShape({
    nose: 2.04,
    tail: -1.96,
    stance: EILNE_STANCE,
    arch: { radius: 0.366, y: 0.325 },
    inside: { bench: -0.80, halfWidth: 0.67, backrest: 0.085, firewall: 0.80, soft: [WALL_TO_ENGINE, TUNNEL], hard: [UNDER_DASHBOARD] },
    doorsUpTo: 0.80,
    plan: { halfWidth: 0.838, taper: 0.060, power: 3, cornersFrom: 0.93, cornerCut: 0.075 },
    sides: { waist: 0.46, tumble: 0.070, flare: 0.012 },
    deck: { rounding: 0.055, crown: 0.016, hood: [0.600, 0.850], cowl: 0.60, boot: [0.850, 0.868], bootFrom: -1.0, noseDrop: 0.030, noseRun: 0.09, rearDrop: 0.016, rearRun: 0.05, lidsAbove: 0.56 },
    cabin: { front: 1.00, rear: -1.78, frontRun: 0.86, rearRun: 1.26, foot: 0.805, roof: 1.262, crown: 0.014, corners: [0.040, 0.05], halfWidths: [0.745, 0.520], rounding: 0.060 },
    paneHeights: [0.862, 1.180],
    panes: [{ rear: -0.340, rearLean: 0.045, front: 0.730, frontLean: -0.54 }, { rear: -0.960, rearLean: 0.420, front: -0.420, frontLean: 0.045 }],
    windscreen: [0.925, 0.190, 0.955],
    rearScreen: [-1.520, -0.640, 0.80],
    doors: [0.775, -0.375],
    lids: [{ halfWidth: 0.600, from: 1.02, to: 1.94, hinge: 1.04 }],
  }),

  fit(parts, shape) {
    const { nose, tail } = shape;
    const dark = parts.of('dark');
    mouldedBumper(parts.of('plastic'), shape, { sign: 1, low: 0.250, high: 0.420, bulge: 0.030 });
    mouldedBumper(parts.of('plastic'), shape, { sign: -1, low: 0.340, high: 0.520, bulge: 0.030 });
    for (const [from, to] of [[tail + 0.40, -1.57], [-0.81, 0.84], [1.60, nose - 0.40]]) sideStrip(dark, shape, { from, to, low: 0.440, high: 0.462 });
    this.fitFace(parts, nose);
    this.fitTail(parts, tail);
    this.fitHandles(parts, shape);
    this.fitLouvres(dark, shape);
    doorMirrors(parts, 'dark', shape, { z: 0.640, x: 0.905, y: 0.925 });
    commonFittings(parts, shape, this);
  },

  // One black band from corner to corner, with four square lamps in it.
  fitFace(parts, nose) {
    const { y, high } = FACE;
    parts.of('dark').box(0, y, nose + 0.004, 1.48, high, 0.034, 0.010);
    for (let i = 0; i < 4; i++) parts.of('plastic').box(0, y + (i - 1.5) * 0.020, nose + 0.022, 0.70, 0.006, 0.010, 0.002);
    for (const s of [-1, 1]) {
      for (const k of [-1, 1]) {
        const x = s * (this.lamps.x + k * this.lamps.apart);
        parts.of('chrome').box(x, y, nose + 0.018, 0.164, 0.094, 0.020, 0.010);
        parts.of('lens').box(x, y, nose + 0.024, 0.144, 0.080, 0.022, 0.008);
      }
      parts.of('amber').box(s * 0.690, 0.335, nose - 0.010, 0.100, 0.040, 0.060, 0.010);
    }
  },

  // A hollow low in each door, and a flap in it for the fingers.
  fitHandles(parts, shape) {
    const { z, y } = EILNE_HANDLE;
    for (const s of [-1, 1]) {
      const x = s * shape.sideX(z, y);
      parts.of('dark').box(x, y, z, 0.014, 0.062, 0.190, 0.006);
      parts.of('chrome').box(x + s * 0.010, y + 0.012, z, 0.012, 0.026, 0.150, 0.005);
    }
  },

  // A chessboard on each side of the number plate.
  fitTail(parts, tail) {
    const { x, y, columns, rows, wide, high } = TAIL;
    parts.of('dark').box(0, y, tail - 0.004, 1.50, rows * high + 0.030, 0.030, 0.010);
    for (const s of [-1, 1]) for (let i = 0; i < columns; i++) for (let j = 0; j < rows; j++) {
      const lamp = i === 0 && j > 0 ? 'reverse' : i === columns - 1 && j > 0 ? 'amber' : 'tail';
      parts.of(lamp).box(s * (x + (i - (columns - 1) / 2) * wide), y + (j - (rows - 1) / 2) * high, tail - 0.018, wide - 0.014, high - 0.011, 0.018, 0.006);
    }
  },

  // Slats over the engine, wide enough for a cat to warm itself on.
  fitLouvres(dark, shape) {
    for (let i = 0; i < LOUVRES; i++) {
      const z = lerp(-1.56, -0.66, i / (LOUVRES - 1));
      dark.box(0, shape.cabinSection(z, 3).y + 0.026, z, lerp(1.02, 0.88, i / (LOUVRES - 1)), 0.014, 0.135, 0.005, [-0.14, 0, 0]);
    }
    for (const s of [-1, 1]) dark.tube(Array.from({ length: 9 }, (_, i) => {
      const { x, y, z } = shape.cabinSection(lerp(RAIL.from, RAIL.to, i / 8), 3 - RAIL.at);
      return v3(s * x, y + RAIL.rises, z);
    }), RAIL.radius, 8);
  },
};
