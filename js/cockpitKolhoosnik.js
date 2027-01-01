import * as THREE from 'three';
import { plate, words } from './instruments.js';
import { along, cylinder, knob, lid } from './cockpitTrim.js';
import { gauge, small } from './cockpitGauges.js';
import { v3 } from './partMesh.js';

const CREAM = '#e9dcb4';
const INK = '#39342a';
const PANEL = { x: 0.34, y: 0.795, z: 0.6235, tilt: 0.16 };
const WAYBILL = [['Kust', 'siit'], ['Kuhu', 'sinna'], ['Koorem', 'olemas'], ['Tagasi', 'homme']];
const LEVER = [[0.010, 0.345, 0.500], [-0.010, 0.52, 0.500], [-0.056, 0.68, 0.430], [-0.076, 0.765, 0.380]];

const along3 = (points) => points.map((at) => v3(...at));

// Everything in here is painted tin, and everything that moves is as long as an arm.
export const KOLHOOSNIK = {
  furnish(cabin, style) {
    cabin.hangMirror(v3(0, 1.262, 0.655), 0.190, 0.058);
    cabin.trim.of('dark').box(0, 1.262, 0.666, 0.202, 0.070, 0.014, 0.008).box(0, 1.305, 0.680, 0.014, 0.050, 0.014, 0.004);
    style.fit(cabin);
  },
  finishes: { roseRed: { on: 'satin', colour: 0xa81c22 }, roseLeaf: { on: 'satin', colour: 0x2f5a2c }, resin: { on: 'satin', colour: 0xd9d3bd }, brass: { on: 'metal', colour: 0xa98a4c }, oilcloth: { on: 'satin', colour: 0x4a3526 } },
  wheel: { at: { x: 0.34, y: 0.865, z: 0.255, tilt: 0.72, radius: 0.215 }, hands: { apart: 62 }, turns: 3.6, spokes: [30, 150, 270], spokeWidth: 0.017, thickness: 0.0120, dished: 0.045, hub: { radius: 0.036, finish: 'rubber', cap: 'chrome' } },
  column: { stalks: [] },
  glow: 0xffb85a,
  lampAt: { x: 0.34, y: 0.92, z: 0.50 },
  fit(cabin) {
    this.fitDashboard(cabin);
    this.fitDials(cabin);
    this.fitWaybill(cabin);
    this.fitFloor(cabin.trim);
    this.fitDoors(cabin.trim);
  },

  fitDashboard({ trim }) {
    trim.of('enamel').box(0, 0.795, 0.690, 1.44, 0.185, 0.120, 0.030, [0.16, 0, 0]).box(0, 0.886, 0.735, 1.46, 0.030, 0.130, 0.012);
    trim.of('dark').box(0, 0.690, 0.690, 1.36, 0.030, 0.100, 0.010);
  },

  fitDials(cabin) {
    const onPanel = (u, v = 0) => ({ ...PANEL, x: PANEL.x - u, y: PANEL.y + v });
    cabin.panel(PANEL, (flat) => flat.of('dark').box(0, 0, -0.0055, 0.500, 0.122, 0.010, 0.004));
    gauge(cabin, onPanel(0), { r: 47, max: 80, step: 20, minor: 2, digits: 0.22, numbers: 0.60, unit: 'km/h', ink: CREAM, reads: 'speed' });
    for (const [u, reads] of [[-0.095, 'heat'], [0.095, 'fuel']]) gauge(cabin, onPanel(u), { ...small(reads, 30), ink: CREAM });
    // Two of them have pointed at the same spot since 1983, and nobody has missed them.
    for (const [u, rests] of [[-0.172, -38], [0.172, 22]]) gauge(cabin, onPanel(u), { ...small('fuel', 30), reads: null, marks: ['–', '0', '+'], ink: CREAM }, (ctx) => {
      ctx.save();
      ctx.rotate((rests * Math.PI) / 180);
      plate(ctx, 0, 9, 1.6, 20, '#c8401e', 0.6);
      ctx.restore();
    });
    cabin.panel(onPanel(0), (flat) => {
      for (const [u, finish] of [[-0.300, 'dark'], [-0.335, 'dark'], [0.300, 'ivory']]) knob(flat, finish, u, -0.018, 0.0105, 0.024);
      flat.of('chrome').add(cylinder(0.010, 0.008, 18), along(-0.318, 0.030, 0.004));
    });
  },

  // What is carried from where to where. It has been filled in once and for all.
  fitWaybill(cabin) {
    const at = { ...PANEL, x: -0.115 };
    cabin.panel(at, (flat) => flat.of('chrome').box(0, 0.060, 0.008, 0.036, 0.014, 0.010, 0.003));
    cabin.print({ ...at, z: PANEL.z - 0.003 }, {
      width: 0.100, height: 0.124,
      paint(ctx) {
        plate(ctx, 0, 0, 100, 124, '#d9cfae', 0);
        words(ctx, 'TEEKONNALEHT', 0, 46, 10, INK);
        for (const [i, [what, answer]] of WAYBILL.entries()) {
          words(ctx, `${what}: ${answer}`, 0, 24 - i * 20, 11, INK);
          plate(ctx, 0, 16 - i * 20, 84, 0.7, INK, 0);
        }
      },
    });
    cabin.panel({ ...PANEL, x: -0.440 }, (flat) => {
      lid(flat, { panel: 'enamel', gap: 'gap', lock: 'chrome' }, 0, 0, 0.36, 0.110);
      flat.of('brass').box(0, -0.022, 0.0075, 0.170, 0.034, 0.003, 0.002);
    });
    cabin.print({ ...PANEL, x: -0.440, y: PANEL.y - 0.0224, z: PANEL.z - 0.0155 }, {
      width: 0.164, height: 0.030,
      paint(ctx) {
        plate(ctx, 0, 0, 164, 30, '#8d7136', 0);
        words(ctx, 'KANDEVÕIME 2,5 t', 0, 7, 11.5, '#221a0c');
        words(ctx, 'JA KAKS MEEST', 0, -7, 11.5, '#221a0c');
      },
    });
  },

  fitFloor(trim) {
    trim.of('chrome').tube(along3(LEVER), 0.0088, 12);
    trim.of('rubber').add(new THREE.CylinderGeometry(0.022, 0.070, 0.090, 24, 1), along(0.010, 0.375, 0.500));
    // Somebody had time on a night shift, and a rose.
    const [x, y, z] = LEVER.at(-1);
    trim.of('resin').add(new THREE.SphereGeometry(0.0285, 26, 18), along(x, y + 0.016, z - 0.008));
    for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 5 - ring; i++) {
      const [turn, out] = [(i / (5 - ring)) * Math.PI * 2 + ring, 0.0125 - ring * 0.005];
      trim.of('roseRed').add(new THREE.SphereGeometry(0.0078, 12, 8).scale(1, 0.55, 1), along(x + Math.cos(turn) * out, y + 0.0385 + ring * 0.0022, z - 0.014 + Math.sin(turn) * out));
    }
    for (const side of [1, -1]) trim.of('roseLeaf').add(new THREE.SphereGeometry(0.0080, 10, 8).scale(1.5, 0.4, 0.8), along(x + side * 0.0175, y + 0.0340, z - 0.022));
    trim.of('dark').tube(along3([[-0.085, 0.340, 0.330], [-0.085, 0.54, 0.300], [-0.085, 0.640, 0.235]]), 0.010, 10);
    for (const [at, w] of [[0.47, 0.075], [0.315, 0.075], [0.205, 0.050]]) {
      trim.of('dark').tube(along3([[at, 0.355, 0.640], [at, 0.440, 0.585]]), 0.008, 8);
      trim.of('rubber').box(at, 0.452, 0.572, w, 0.082, 0.018, 0.006, [-0.62, 0, 0]);
      for (let i = -2; i <= 2; i++) trim.of('dark').box(at, 0.452 + i * 0.014, 0.562 + i * 0.010, w - 0.010, 0.005, 0.006, 0.001, [-0.62, 0, 0]);
    }
    trim.of('chrome').add(cylinder(0.018, 0.030, 20).rotateX(Math.PI / 2), along(0.205, 0.365, 0.470));
  },

  fitDoors(trim) {
    for (const side of [1, -1]) {
      trim.of('oilcloth').box(side * 0.722, 0.560, 0.255, 0.012, 0.400, 0.640, 0.006);
      trim.of('chrome').add(new THREE.CylinderGeometry(0.014, 0.014, 0.022, 16).rotateZ(Math.PI / 2), along(side * 0.706, 0.690, 0.400)).box(side * 0.698, 0.655, 0.400, 0.010, 0.085, 0.014, 0.004).box(side * 0.702, 0.700, 0.110, 0.012, 0.016, 0.100, 0.005);
      trim.of('knob').add(new THREE.SphereGeometry(0.012, 14, 10), along(side * 0.684, 0.618, 0.400));
    }
  },
};
