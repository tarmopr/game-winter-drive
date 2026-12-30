import { CarShape } from './carShape.js';
import { Dynamics, REAR_DRIVE } from './carDynamics.js';
import { chromeBumper, roundLamps, grilleBars, doorHandles, doorMirrors, sideStrip, sillStrip, aerial, commonFittings } from './carFittings.js';

const LAMPS = { x: 0.545, y: 0.618, halfWidth: 0.092, halfHeight: 0.092 };
const TAIL_LAMPS = { x: 0.602, y: 0.635 };

// The car everybody starts with, and the one the others are measured against.
export const SIGULI = {
  // The name it had when the first garages were saved.
  id: 'punane',
  name: 'Siguli',
  english: 'The Piglet',
  dynamics: new Dynamics({ drive: REAR_DRIVE, mass: 820, balance: 0.4934, wheelbase: 2.29, height: 0.50, clearance: 0.17, wheels: { radius: 0.292, width: 0.155 }, pull: 2700, power: 27000, topSpeed: 21, tyres: { front: 1.01, rear: 1.08 } }),
  advice: ['Tagavedu: annad gaasi, saba tuleb kaasa.', 'Rear-wheel drive: give it gas, and the tail comes along.'],
  voice: { pitch: 1, brightness: 1, loudness: 1, horn: [392, 494] },
  about: ['Sinu oma. Käivitub alati, välja arvatud esmaspäeviti.', 'Your own. It always starts, except on Mondays.'],
  paints: [0x9e2016, 0x1d3f7a, 0x1f4a2c, 0xc9b27a, 0x4a2350, 0x2b2d31],
  wheels: 'steel',
  lamps: LAMPS,
  tailLamps: TAIL_LAMPS,
  plate: { text: '572 HRM', front: { y: 0.405, out: 0.165 }, rear: { y: 0.565, out: 0.0345 } },
  snowOn: [
    { on: 'roof', from: -0.76, to: 0.28, share: 1.04, depth: 0.062 },
    { on: 'lid', from: -1.77, to: -1.10, share: 1.03, depth: 0.040 },
    { on: 'lid', from: 0.76, to: 1.02, share: 0.98, depth: 0.020 },
  ],
  shape: new CarShape({
    nose: 1.83,
    tail: -1.80,
    plan: { halfWidth: 0.772, taper: 0.055, power: 2.4, cornersFrom: 0.925, cornerCut: 0.085 },
    sides: { waist: 0.50, tumble: 0.045, flare: 0.026 },
    deck: { rounding: 0.085, crown: 0.032, hood: [0.775, 0.875], cowl: 0.72, boot: [0.80, 0.880], bootFrom: -1.0, noseDrop: 0.045, noseRun: 0.13, rearDrop: 0.035, rearRun: 0.10, lidsAbove: 0.77 },
    cabin: { front: 0.76, rear: -1.12, frontRun: 0.50, rearRun: 0.38, foot: 0.835, roof: 1.335, crown: 0.042, corners: [0.05, 0.07], halfWidths: [0.690, 0.545], rounding: 0.085 },
    paneHeights: [0.885, 1.262],
    panes: [{ rear: -0.125, front: 0.585, frontLean: -0.37 }, { rear: -0.965, rearLean: 0.235, front: -0.215 }],
    windscreen: [0.700, 0.296, 0.955],
    rearScreen: [-1.066, -0.760, 0.93],
    doors: [0.655, -0.165, -0.80],
    lids: [{ halfWidth: 0.615, from: 0.80, to: 1.74, hinge: 0.80 }, { halfWidth: 0.605, from: -1.74, to: -1.16, hinge: -1.16 }],
  }),

  fit(parts, shape) {
    const { nose, tail } = shape;
    const [chrome, amber, tailLamps, reverse] = ['chrome', 'amber', 'tail', 'reverse'].map((name) => parts.of(name));
    sideStrip(chrome, shape, { from: -1.70, to: 1.70, low: 0.6595, high: 0.6765 });
    sillStrip(parts.of('dark'), shape);
    chromeBumper(parts, shape, { z: nose, sign: 1, height: 0.395 });
    chromeBumper(parts, shape, { z: tail, sign: -1, height: 0.445 });
    grilleBars(parts, { y: 0.618, z: nose, width: 0.80, height: 0.19, bars: 7 });
    chrome.box(0, 0.618, nose + 0.055, 0.075, 0.055, 0.012, 0.006);
    roundLamps(parts, { x: LAMPS.x, y: LAMPS.y, radius: LAMPS.halfWidth, z: nose });
    for (const s of [-1, 1]) {
      amber.box(s * 0.545, 0.478, nose + 0.032, 0.15, 0.042, 0.03, 0.010);
      tailLamps.box(s * 0.602, 0.635, tail - 0.030, 0.125, 0.125, 0.030, 0.012);
      amber.box(s * 0.602, 0.735, tail - 0.028, 0.125, 0.055, 0.028, 0.010);
      reverse.box(s * 0.602, 0.545, tail - 0.028, 0.125, 0.040, 0.028, 0.010);
      chrome.box(s * 0.602, 0.64, tail - 0.016, 0.148, 0.262, 0.028, 0.012);
    }
    doorHandles(chrome, [0.02, -0.70]);
    doorMirrors(parts, 'chrome', shape);
    aerial(parts, shape);
    commonFittings(parts, shape, this);
  },
};
