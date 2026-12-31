import * as THREE from 'three';
import { paintScale, plate, words } from './instruments.js';
import { along, cylinder, knob } from './cockpitTrim.js';
import { v3 } from './partMesh.js';

const CREAM = '#efe4c6';
const SHELL = { x: 0, y: 0.888, z: 0.815, wide: 0.86 };
const DIAL = { x: 0.27, y: 0.972, z: 0.742, tilt: 0.16 };
const SPEED = { x: 0, y: -4, r: 47, max: 100, from: -128, to: 128 };
const PEDALS = [[0.095, 0.050, 0.046], [0.005, 0.050, 0.046], [-0.085, 0.040, 0.090]];
const GATE = { x: 0.515, y: 0.620, z: 0.165 };

// One dial for everything there is to know: how fast, and whether it is on at all.
function binnacle(cabin) {
  const { trim } = cabin;
  cabin.panel(DIAL, (flat) => {
    flat.of('shell').add(new THREE.CylinderGeometry(0.060, 0.044, 0.100, 36, 1).rotateX(Math.PI / 2), along(0, 0, -0.050));
    flat.of('chrome').add(new THREE.TorusGeometry(0.0575, 0.0048, 10, 48), along(0, 0, 0.001));
  });
  cabin.print({ ...DIAL, z: DIAL.z - 0.0015 }, {
    width: 0.112, height: 0.112, corner: 0.0558,
    paint(ctx) {
      paintScale(ctx, { ...SPEED, step: 20, minor: 2, ink: CREAM, digits: 0.22, numbers: 0.64, face: '#141210' });
      words(ctx, 'km/h', 0, -20, 7.5, CREAM);
      plate(ctx, 0, 24, 30, 9, '#e6dcc0', 1);
      words(ctx, '08 113', 0, 23.7, 7.5, '#1b1510');
      for (const [x, color] of [[-13, '#8a1c14'], [13, '#1f6a34']]) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, 37, 3.4, 0, 7);
        ctx.fill();
      }
    },
  });
  cabin.needle({ ...DIAL, z: DIAL.z - 0.0015 }, { ...SPEED, reads: 'speed', colour: 0xc83418, width: 0.0024 });
  trim.of('shell').box(DIAL.x, 0.915, 0.800, 0.070, 0.060, 0.070, 0.020);
}

function gearLever(trim) {
  const { x, y, z } = GATE;
  trim.of('shell').box(x + 0.030, y - 0.010, z, 0.020, 0.090, 0.200, 0.008);
  for (const lift of [0.018, -0.018]) trim.of('hollow').box(x + 0.019, y + lift, z, 0.006, 0.008, 0.150, 0.002);
  trim.of('hollow').box(x + 0.019, y, z, 0.006, 0.040, 0.008, 0.002);
  trim.of('chrome').tube([v3(x + 0.018, y, z), v3(x - 0.012, y + 0.030, z + 0.006), v3(x - 0.022, y + 0.075, z + 0.010)], 0.0062, 10);
  trim.of('knob').add(new THREE.SphereGeometry(0.020, 20, 14), along(x - 0.023, y + 0.088, z + 0.011));
}

// A crocheted mat, a vase for one flower, and the flower. The whole car is a living room, only smaller.
function vase(trim) {
  const [x, y, z] = [-0.20, 0.898, 0.770];
  trim.of('ivory').add(new THREE.CylinderGeometry(0.052, 0.054, 0.003, 28), along(x, y, z));
  trim.of('glaze').add(new THREE.LatheGeometry([[0, 0], [0.016, 0], [0.021, 0.022], [0.013, 0.050], [0.009, 0.066], [0.012, 0.072]].map(([r, h]) => new THREE.Vector2(r, h)), 24), along(x, y, z));
  trim.of('stalk').tube([v3(x, y + 0.05, z), v3(x + 0.004, y + 0.10, z - 0.004), v3(x + 0.012, y + 0.135, z - 0.010)], 0.0022, 6);
  for (let i = 0; i < 9; i++) trim.of('petal').add(new THREE.SphereGeometry(0.0095, 10, 8).scale(1, 0.5, 1), along(x + 0.012 + Math.cos(i * 0.698) * 0.014, y + 0.140, z - 0.010 + Math.sin(i * 0.698) * 0.014));
  trim.of('brass').add(new THREE.SphereGeometry(0.009, 12, 9), along(x + 0.012, y + 0.143, z - 0.010));
}

// Floor, bench and walls are there already for whoever looks in. What is missing hangs on the door, or wants a foot.
export const MULL = {
  furnish(cabin, style) {
    const { trim } = cabin;
    cabin.hangMirror(v3(0.02, 1.292, 0.560), 0.150, 0.046);
    trim.of('dark').box(0.02, 1.292, 0.569, 0.160, 0.056, 0.012, 0.008).box(0.02, 1.335, 0.590, 0.012, 0.060, 0.012, 0.004);
    style.fit(cabin);
  },
  finishes: {
    shell: { on: 'enamel', colour: 0xffffff }, glaze: { on: 'satin', colour: 0x35586e }, petal: { on: 'matte', colour: 0xd8d2c0 }, stalk: { on: 'matte', colour: 0x35452a }, brass: { on: 'satin', colour: 0xb98a2c },
  },
  wheel: { at: { x: 0.27, y: 0.905, z: 0.335, tilt: 0.46, radius: 0.168 }, rim: 'ivory', spoke: 'chrome', spokes: [0, 180], spokeWidth: 0.012, thickness: 0.0092, dished: 0.030, hub: { radius: 0.030, finish: 'ivory', cap: 'chrome' }, hands: { apart: 70 }, turns: 2.6 },
  column: { finish: 'shell', stalks: ['ivory'] },
  lampAt: { x: DIAL.x, y: DIAL.y, z: DIAL.z - 0.04 },
  glow: 0xffc070,
  fit(cabin) {
    const { trim } = cabin;
    trim.of('shell').box(SHELL.x, SHELL.y - 0.030, SHELL.z, SHELL.wide, 0.066, 0.080, 0.026);
    trim.of('chrome').box(SHELL.x, SHELL.y - 0.066, SHELL.z - 0.036, SHELL.wide - 0.05, 0.004, 0.006, 0.002);
    binnacle(cabin);
    cabin.panel({ x: 0, y: SHELL.y - 0.030, z: SHELL.z - 0.040 }, (flat) => {
      for (const u of [-0.10, -0.055, 0.055, 0.10]) knob(flat, 'ivory', u, 0, 0.0095, 0.022);
      flat.of('chrome').add(cylinder(0.012, 0.006, 18), along(0, 0, 0.003));
    });
    // The column has a joint in it, because it goes along when the door opens.
    trim.of('shell').tube([v3(0.27, 0.835, 0.480), v3(0.27, 0.740, 0.640), v3(0.27, 0.700, 0.705)], 0.021, 14);
    trim.of('rubber').add(new THREE.SphereGeometry(0.036, 18, 12).scale(1, 1.2, 1), along(0.27, 0.690, 0.712));
    trim.of('dark').tube([v3(0.27, 0.680, 0.716), v3(0.24, 0.500, 0.700), v3(0.20, 0.300, 0.640)], 0.014, 10);
    for (const [aside, w, h] of PEDALS) trim.of('rubber').box(0.27 + aside, 0.360, 0.560, w, h, 0.014, 0.005, [-0.6, 0, 0]).box(0.27 + aside, 0.315, 0.585, 0.010, 0.080, 0.010, 0.003, [-0.2, 0, 0]);
    gearLever(trim);
    trim.of('chrome').tube([v3(0.505, 0.470, -0.02), v3(0.505, 0.520, 0.07), v3(0.500, 0.535, 0.12)], 0.008, 8);
    trim.of('rubber').tube([v3(0.501, 0.531, 0.105), v3(0.498, 0.546, 0.17)], 0.012, 10);
    vase(trim);
  },
};
