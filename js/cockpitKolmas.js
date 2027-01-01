import * as THREE from 'three';
import { paintScale, plate, telltales, words } from './instruments.js';
import { along, cylinder, knob, lid } from './cockpitTrim.js';
import { buildGearLever, buildHandbrake, cowl, furnishCar } from './cockpitRoom.js';
import { gauge, small } from './cockpitGauges.js';
import { v3 } from './partMesh.js';

const CREAM = '#e6dcc0';
const DECK = 0.52;
const LAMPS = ['#1f6a34', '#23489a', '#8a1c14'];
const BOWL = [[0, 0], [0.034, 0], [0.036, 0.012], [0.062, 0.034], [0.078, 0.062], [0.074, 0.062], [0.056, 0.036], [0.030, 0.016], [0, 0.015]].map(([radius, height]) => new THREE.Vector2(radius, height));
const GLAZES = ['glazeBrown', 'glazeGreen', 'glazeCream'];

function crate(trim, { x, z, w, d, h }) {
  for (let y = 0.03; y < h; y += 0.072) {
    for (const s of [1, -1]) trim.of('plank').box(x, DECK + y, z + (s * d) / 2, w, 0.056, 0.014, 0.003).box(x + (s * w) / 2, DECK + y, z, 0.014, 0.056, d, 0.003);
  }
  trim.of('hollow').box(x, DECK + 0.02, z, w - 0.02, 0.02, d - 0.02, 0.002);
}

// Bowls in straw on one side, a bundle of rags on the other, and the one behind the driver rattles.
function shopFloor(trim, room) {
  const { bench } = room;
  const wide = room.wall(bench.z) - 0.02;
  for (let i = 0; i < 5; i++) trim.of('plank').box(0, DECK - 0.012, bench.back - 0.04 + i * 0.112, wide * 2, 0.022, 0.104, 0.003);
  trim.of('plank').box(0, DECK - 0.11, bench.back + 0.475, wide * 2, 0.20, 0.018, 0.003);
  const box = { x: 0.24, z: bench.z + 0.02, w: 0.40, d: 0.34, h: 0.16 };
  crate(trim, box);
  trim.of('straw').box(box.x, DECK + 0.07, box.z, box.w - 0.03, 0.08, box.d - 0.03, 0.020);
  for (const [i, [dx, dz, pile]] of [[-0.10, 0.07, 4], [0.09, 0.08, 2], [-0.09, -0.08, 2], [0.10, -0.07, 5]].entries()) {
    for (let n = 0; n < pile; n++) trim.of(GLAZES[(i + n) % 3]).add(new THREE.LatheGeometry(BOWL, 28), along(box.x + dx, DECK + 0.10 + n * 0.021, box.z + dz));
  }
  for (const [x, y, z, size, finish] of [[-0.34, 0.11, 0.05, 0.24, 'ragRed'], [-0.15, 0.09, -0.02, 0.20, 'ragBlue'], [-0.28, 0.25, 0, 0.20, 'ragCream']]) trim.of(finish).add(new THREE.SphereGeometry(size / 2, 18, 12).scale(1.15, 0.86, 1), along(x, DECK + y, bench.z + z));
  trim.of('straw').tube([v3(-0.47, DECK + 0.16, bench.z), v3(-0.36, DECK + 0.245, bench.z + 0.11), v3(-0.20, DECK + 0.21, bench.z + 0.10), v3(-0.05, DECK + 0.10, bench.z + 0.04)], 0.006, 8);
}

// Bare plastic in the colour of the body, a plank for a dashboard, and the engine between the knees.
export const KOLMAS = {
  furnish: furnishCar,
  behind: shopFloor,
  finishes: {
    dash: { on: 'matte', colour: 0x2f2d2b }, seat: { on: 'satin', colour: 0x2c2a29 }, card: { on: 'enamel', colour: 0xd0d0d0 }, cardTop: { on: 'enamel', colour: 0xe6e6e6 }, carpet: { on: 'matte', colour: 0x33302d }, veneer: { on: 'satin', colour: 0x77502c },
    plank: { on: 'matte', colour: 0x7d6443 }, straw: { on: 'matte', colour: 0x9c8446 }, glazeBrown: { on: 'satin', colour: 0x5e2f18 }, glazeGreen: { on: 'satin', colour: 0x3c5a38 }, glazeCream: { on: 'satin', colour: 0xc2b48e },
    ragRed: { on: 'matte', colour: 0x7c2c26 }, ragBlue: { on: 'matte', colour: 0x35486a }, ragCream: { on: 'matte', colour: 0xa3977e },
  },
  wheel: { at: { x: 0.29, y: 0.900, z: 0.335, radius: 0.170, tilt: 0.44 }, turns: 2.6, spokes: [0, 180, 270], spokeWidth: 0.015, thickness: 0.0085, dished: 0.028, hub: { radius: 0.030, finish: 'rubber', cap: 'dark' } },
  seats: { pleats: 9, top: 0.90, w: 0.42 },
  doors: { crank: null },
  glow: 0xffc27a,
  fit(cabin) {
    const { trim } = cabin;
    cabin.dashboard([[0.62, 0.902], [0.505, 0.906], [0.490, 0.892], [0.500, 0.800], [0.52, 0.786], [0.66, 0.784]], { radius: 0.010 });
    cabin.panel({ x: 0, y: 0.848, z: 0.490, tilt: -0.10 }, (flat) => {
      flat.of('veneer').box(0, 0, 0.002, 1.08, 0.070, 0.006, 0.002);
      lid(flat, { panel: 'veneer', gap: 'gap', lock: 'chrome' }, 0.30, 0, 0.30, 0.060);
      for (const [x, finish] of [[0.060, 'ivory'], [0.022, 'dark'], [-0.016, 'dark']]) knob(flat, finish, x, 0, 0.0095, 0.022);
    });
    this.fitDials(cabin);
    this.fitEngineBox(trim);
    buildGearLever(trim, { z: 0.10, height: 0.20, lean: 0.06, top: 'ivory' });
    buildHandbrake(trim, { x: 0.065, z: -0.14 });
  },

  fitDials(cabin) {
    const hump = { x: 0.29, y: 0.938, z: 0.478, tilt: 0.24 };
    cowl(cabin.trim, 'dash', hump, { w: 0.176, h: 0.100, depth: 0.024, radius: 0.046, lip: 0.006 });
    const dial = { x: 0, y: -30, r: 72, max: 120, from: -74, to: 74 };
    cabin.print(hump, {
      width: 0.176, height: 0.100, corner: 0.040,
      paint(ctx) {
        plate(ctx, 0, 0, 176, 100, '#12110f', 40);
        paintScale(ctx, { ...dial, step: 20, minor: 2, ink: CREAM, digits: 0.16, numbers: 0.68 });
        plate(ctx, 0, -14, 34, 10, '#050505', 1);
        words(ctx, '99 871', 0, -14.4, 8, CREAM);
        telltales(ctx, 0, -33, 15, 4, LAMPS);
      },
    });
    cabin.needle(hump, { ...dial, reads: 'speed', colour: 0xd8401c, width: 0.0024 });
    for (const [x, reads] of [[0.150, 'fuel'], [0.096, 'heat']]) gauge(cabin, { x, y: 0.934, z: 0.486, tilt: 0.14 }, { ...small(reads, 23), ink: CREAM });
  },

  // The engine stands behind the front wheel, half inside. That is the heater as well.
  fitEngineBox(trim) {
    trim.of('carpet').box(0, 0.515, 0.475, 0.255, 0.36, 0.36, 0.050);
    trim.of('rubber').box(0, 0.700, 0.470, 0.235, 0.012, 0.300, 0.005);
    for (const z of [0.375, 0.565]) trim.of('chrome').box(0.131, 0.640, z, 0.008, 0.050, 0.022, 0.003);
    // What he has traded today, and has not found a place for yet.
    trim.of('glazeBrown').add(new THREE.LatheGeometry(BOWL, 32), along(-0.02, 0.706, 0.440));
    trim.of('ivory').add(cylinder(0.018, 0.010, 16).rotateX(Math.PI / 2), along(-0.030, 0.728, 0.445));
  },
};
