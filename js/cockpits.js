import * as THREE from 'three';
import { paintScale, plate, telltales, words } from './instruments.js';
import { along, bezel, cylinder, knob, lid, rounded, roundVent, slattedVent } from './cockpitTrim.js';
import { STEERING_WHEEL, buildGearLever, buildHandbrake, cowl, furnishBus, furnishCar, loadArea } from './cockpitRoom.js';
import { v3 } from './partMesh.js';

const WHITE = '#e9e6da';
const CREAM = '#e9dcb4';
const BLACK = '#0b0b0c';
const VENT = { frame: 'dark', slats: 'rubber', hollow: 'hollow' };
const HALF_TANK = ['0', '½', '1'];
const COLD_TO_HOT = ['50', '90', '130'];
const LAMPS = ['#1f6a34', '#23489a', '#8a1c14', '#8a5a14', '#8a1c14'];

// What somebody left on the back seat. A folded blanket, a basket, a briefcase and a rope.
const ON_THE_BENCH = { y: 0.640, z: -0.80 };
const leaves = {
  blanket: (x) => (trim) => {
    const { y, z } = ON_THE_BENCH;
    for (const [i, finish] of ['wool', 'ivory', 'wool'].entries()) trim.of(finish).box(x, y + 0.022 + i * 0.032, z, 0.34 - i * 0.006, 0.031, 0.24, 0.014);
  },
  basket: (x) => (trim) => {
    const { y, z } = ON_THE_BENCH;
    for (let i = 0; i < 5; i++) trim.of('wood').add(new THREE.TorusGeometry(0.112 + i * 0.006, 0.013, 8, 30).rotateX(Math.PI / 2), along(x, y + 0.02 + i * 0.022, z));
    trim.of('hollow').add(new THREE.CylinderGeometry(0.12, 0.11, 0.09, 24), along(x, y + 0.055, z));
    trim.of('wood').add(new THREE.TorusGeometry(0.135, 0.008, 8, 30, Math.PI), along(x, y + 0.11, z));
    for (const [dx, dz] of [[-0.05, 0.02], [0.03, 0.05], [0.05, -0.03], [-0.02, -0.05]]) trim.of('apple').add(new THREE.SphereGeometry(0.038, 14, 10), along(x + dx, y + 0.108, z + dz));
  },
  briefcase: (x) => (trim) => {
    const { y, z } = ON_THE_BENCH;
    trim.of('rubber').box(x, y + 0.135, z - 0.045, 0.38, 0.27, 0.085, 0.014, [-0.14, 0, 0]);
    for (const s of [1, -1]) trim.of('chrome').box(x + s * 0.11, y + 0.225, z + 0.012, 0.030, 0.022, 0.006, 0.002);
    trim.of('rubber').tube([v3(x - 0.055, y + 0.27, z - 0.062), v3(x - 0.045, y + 0.305, z - 0.066), v3(x + 0.045, y + 0.305, z - 0.066), v3(x + 0.055, y + 0.27, z - 0.062)], 0.008, 8);
  },
  rope: (x) => (trim) => {
    const { y, z } = ON_THE_BENCH;
    for (let i = 0; i < 5; i++) trim.of('ivory').add(new THREE.TorusGeometry(0.115 - (i % 2) * 0.007, 0.012, 8, 32).rotateX(Math.PI / 2), along(x, y + 0.014 + i * 0.020, z));
  },
};

// A round instrument with a rim of its own. Its radius is in millimetres, like everything that is printed.
function gauge(cabin, place, { r, face = BLACK, ink = WHITE, rim = 'chrome', needle = {}, reads, ...scale }, paintMore = () => {}) {
  const size = (2 * r) / 1000;
  const dial = { x: 0, y: 0, r, ink, ...scale };
  cabin.print(place, { width: size, height: size, corner: size / 2 - 0.0002, paint(ctx) { paintScale(ctx, { ...dial, face }); paintMore(ctx); } });
  cabin.panel(place, (flat) => bezel(flat, rim, 0, 0, r / 1000, 0.0035));
  if (reads) cabin.needle(place, { ...dial, reads, ...needle });
}

// The small ones for fuel and heat, which only need three figures.
const small = (reads, r, more = {}) => ({ r, max: 1, step: 0.5, minor: 2, from: -60, to: 60, marks: reads === 'fuel' ? HALF_TANK : COLD_TO_HOT, digits: 0.30, numbers: 0.52, reads, needle: { width: 0.0016 }, ...more });

const SIGULI = {
  furnish: furnishCar,
  leaves: leaves.blanket(-0.30),
  wheel: { spokes: [-14, 194], spokeWidth: 0.022, thickness: 0.0098, hub: { radius: 0.040, finish: 'rubber', cap: 'chrome' }, ring: { radius: 0.108, arc: [190, 350] } },
  seats: { pleats: 8, top: 1.0 },
  doors: { ribs: 95 },
  fit(cabin) {
    const { trim } = cabin;
    cabin.dashboard([[0.58, 0.940], [0.475, 0.946], [0.452, 0.922], [0.470, 0.800], [0.52, 0.735], [0.64, 0.70]]);
    const cluster = { x: 0.32, y: 0.962, z: 0.462, tilt: 0.20 };
    const size = { w: 0.240, h: 0.098 };
    cowl(trim, 'dash', cluster, { ...size, depth: 0.040, radius: 0.016 });
    const fan = { x: -34, y: -35, r: 72, max: 160, from: -58, to: 58 };
    const [fuel, heat] = [{ ...small('fuel', 27), x: 53, y: 10 }, { ...small('heat', 27), x: 94, y: 10 }];
    cabin.print(cluster, {
      width: size.w, height: size.h,
      paint(ctx) {
        plate(ctx, 0, 0, 240, 98, BLACK, 0);
        paintScale(ctx, { ...fan, step: 20, every: 2, minor: 2, ink: WHITE, digits: 0.155, numbers: 0.66 });
        for (const dial of [fuel, heat]) paintScale(ctx, { ...dial, ink: WHITE });
        plate(ctx, -34, -14, 34, 10, '#050505', 1);
        words(ctx, '048 716', -34, -14.4, 7.5, WHITE);
        telltales(ctx, 74, -27, 13, 4, LAMPS);
      },
    });
    cabin.needle(cluster, { ...fan, reads: 'speed' });
    for (const dial of [fuel, heat]) cabin.needle(cluster, { ...dial, ...dial.needle });
    cabin.panel({ x: 0, y: 0.868, z: 0.453, tilt: -0.14 }, (flat) => {
      for (const side of [1, -1]) roundVent(flat, { ...VENT, frame: 'chrome' }, side * 0.045, 0.032, 0.030);
      flat.of('dark').box(0, -0.045, 0.002, 0.185, 0.050, 0.012, 0.004);
      flat.of('chrome').box(0, -0.045, 0.009, 0.080, 0.030, 0.003, 0.001);
      flat.of('hollow').box(0, -0.045, 0.0105, 0.074, 0.024, 0.002, 0.001);
      for (const side of [1, -1]) knob(flat, 'knob', side * 0.072, -0.045, 0.010, 0.026);
    });
    cabin.panel({ x: -0.335, y: 0.872, z: 0.453, tilt: -0.14 }, (flat) => {
      flat.of('wood').box(0, 0.030, 0.002, 0.42, 0.034, 0.008, 0.003);
      flat.of('chrome').box(0, 0.049, 0.004, 0.42, 0.003, 0.008, 0.001).box(0, 0.011, 0.004, 0.42, 0.003, 0.008, 0.001);
      lid(flat, { panel: 'dash', gap: 'gap', lock: 'chrome' }, 0, -0.045, 0.34, 0.082);
    });
    buildGearLever(trim, { height: 0.27, z: 0.20, lean: 0.10 });
    buildHandbrake(trim, {});
  },
};

const MOSSU = {
  furnish: furnishCar,
  leaves: leaves.briefcase(-0.32),
  finishes: { seat: { on: 'matte', colour: 0x8f6236 }, card: { on: 'matte', colour: 0x7a5632 }, cardTop: { on: 'matte', colour: 0x3a2c20 } },
  wheel: { at: { radius: 0.178 }, spokes: [0, 180], spokeWidth: 0.030, thickness: 0.0105, hub: { radius: 0.046, finish: 'rubber', cap: 'dark' }, ring: { radius: 0.104, arc: [0, 360] } },
  seats: { pleats: 6, top: 0.99, w: 0.48 },
  fit(cabin) {
    const { trim } = cabin;
    cabin.dashboard([[0.60, 0.930], [0.480, 0.938], [0.455, 0.915], [0.462, 0.780], [0.50, 0.720], [0.64, 0.69]], { radius: 0.024 });
    const cluster = { x: 0.32, y: 0.968, z: 0.460, tilt: 0.24 };
    cowl(trim, 'dash', cluster, { w: 0.212, h: 0.112, depth: 0.052, radius: 0.030 });
    const fan = { x: 0, y: -50, r: 94, max: 160, from: -52, to: 52 };
    const lower = [{ ...small('fuel', 19), x: -66, y: -34 }, { ...small('heat', 19), x: 66, y: -34 }];
    cabin.print(cluster, {
      width: 0.212, height: 0.112,
      paint(ctx) {
        plate(ctx, 0, 0, 212, 112, '#10110f', 0);
        paintScale(ctx, { ...fan, step: 20, every: 2, minor: 4, ink: CREAM, digits: 0.125, numbers: 0.70 });
        for (const dial of lower) paintScale(ctx, { ...dial, ink: CREAM });
        plate(ctx, 0, -18, 40, 11, '#050505', 1);
        words(ctx, '091 408', 0, -18.4, 8, CREAM);
        telltales(ctx, 0, -40, 14, 4, LAMPS.slice(0, 4));
      },
    });
    cabin.needle(cluster, { ...fan, reads: 'speed', colour: 0xe8702c });
    for (const dial of lower) cabin.needle(cluster, { ...dial, width: 0.0014, colour: 0xe8702c });
    for (const x of [0.055, -0.10]) cabin.panel({ x, y: 0.946, z: 0.530, tilt: 1.36 }, (flat) => slattedVent(flat, VENT, 0, 0, 0.12, 0.045, 5));
    cabin.panel({ x: -0.01, y: 0.848, z: 0.452, tilt: -0.05 }, (flat) => {
      flat.of('chrome').box(0, 0.030, 0.002, 0.196, 0.058, 0.008, 0.004);
      flat.of('dark').box(0, 0.030, 0.006, 0.188, 0.050, 0.006, 0.003);
      for (const side of [1, -1]) knob(flat, 'chrome', side * 0.076, 0.030, 0.011, 0.024);
      for (let i = 0; i < 5; i++) flat.of('ivory').box((i - 2) * 0.019, 0.016, 0.012, 0.015, 0.010, 0.008, 0.002);
      for (const x of [-0.06, 0, 0.06]) knob(flat, 'knob', x, -0.035, 0.012, 0.018);
    });
    cabin.print({ x: -0.01, y: 0.885, z: 0.441, tilt: -0.05 }, { width: 0.100, height: 0.018, glow: 0.45, paint(ctx) { plate(ctx, 0, 0, 100, 18, '#2a2110', 1); for (let i = 0; i < 9; i++) plate(ctx, -40 + i * 10, 2, 0.8, i % 2 ? 5 : 9, CREAM, 0); plate(ctx, 12, 0, 1.4, 16, '#e0401c', 0); } });
    cabin.panel({ x: -0.36, y: 0.855, z: 0.452, tilt: -0.05 }, (flat) => {
      lid(flat, { panel: 'wood', gap: 'gap', lock: 'chrome' }, 0, -0.012, 0.36, 0.105);
      flat.of('chrome').box(0, 0.052, 0.003, 0.40, 0.005, 0.008, 0.002);
    });
    buildGearLever(trim, { height: 0.25, z: 0.16, lean: 0.07, top: 'ivory' });
    buildHandbrake(trim, {});
  },
};

// The roads around the village, on a sheet that has been folded wrong for thirty years.
function paintMap(ctx) {
  plate(ctx, 0, 0, 250, 150, '#ded3b2', 0);
  plate(ctx, 62, -30, 70, 44, '#9fbccb', 20);
  for (const [x, y, w, h] of [[-80, 40, 60, 46], [80, 48, 52, 34], [-60, -48, 74, 34]]) plate(ctx, x, y, w, h, '#b9c795', 12);
  for (const [colour, width] of [['#5b4a34', 5], ['#d9862c', 3]]) {
    Object.assign(ctx, { strokeStyle: colour, lineWidth: width });
    for (const line of [[[-125, 20], [-50, 8], [10, -4], [40, 30], [125, 22]], [[10, -4], [-6, -40], [-30, -75]], [[-50, 8], [-44, 75]]]) {
      ctx.beginPath();
      for (const [x, y] of line) ctx.lineTo(x, y);
      ctx.stroke();
    }
  }
  words(ctx, 'HÄRMAKÜLA', 26, 12, 13, '#2a2118');
  for (const x of [-63, 0, 63]) plate(ctx, x, 0, 1.2, 150, '#b3a582', 0);
  plate(ctx, 0, 0, 250, 1.2, '#b3a582', 0);
}

const SAPAKAS = {
  furnish: furnishCar,
  leaves: leaves.basket(-0.28),
  finishes: { dash: { on: 'enamel', colour: 0xffffff }, seat: { on: 'matte', colour: 0x7c3b2c }, sides: { on: 'matte', colour: 0xa89a7c }, card: { on: 'matte', colour: 0x7c3b2c }, cardTop: { on: 'enamel', colour: 0xd8d8d8 }, carpet: { on: 'matte', colour: 0x2d2b2a }, under: { on: 'matte', colour: 0x1c1b1a } },
  wheel: { at: { radius: 0.184, tilt: 0.52 }, rim: 'ivory', spoke: 'ivory', spokes: [-20, 200], spokeWidth: 0.016, thickness: 0.0085, dished: 0.046, hub: { radius: 0.036, finish: 'ivory', cap: 'dark' }, ring: { radius: 0.080, arc: [200, 340] } },
  column: { finish: 'enamel', stalks: ['ivory', 'ivory'] },
  seats: { pleats: 6, top: 0.95, w: 0.44, sides: 'sides' },
  doors: { crank: 'chrome', ribs: 0 },
  glow: 0xffc070,
  fit(cabin) {
    const { trim } = cabin;
    cabin.dashboard([[0.60, 0.915], [0.500, 0.918], [0.478, 0.895], [0.482, 0.835], [0.505, 0.815], [0.62, 0.812]], { radius: 0.022 });
    trim.span('under', [v3(0, 0.735, 0.485), v3(0, 0.728, 0.66)], [-0.6, 0.6], { towards: v3(0, 2, 0) });
    trim.of('enamel').box(0, 0.740, 0.482, 1.18, 0.026, 0.010, 0.004);
    trim.of('chrome').box(0, 0.826, 0.480, 1.10, 0.005, 0.006, 0.002);
    const cluster = { x: 0.32, y: 0.950, z: 0.478, tilt: 0.24 };
    cowl(trim, 'ivory', cluster, { w: 0.172, h: 0.104, depth: 0.016, radius: 0.050, lip: 0.007, below: 1 });
    const dial = { x: 0, y: -26, r: 66, max: 120, from: -78, to: 78 };
    const fuel = { ...small('fuel', 17), x: 0, y: -27, from: -50, to: 50 };
    cabin.print(cluster, {
      width: 0.172, height: 0.104, corner: 0.050, glow: 0.30,
      paint(ctx) {
        plate(ctx, 0, 0, 172, 104, '#cdbd92', 50);
        paintScale(ctx, { ...dial, step: 20, minor: 2, ink: '#2a2118', digits: 0.17, numbers: 0.66 });
        plate(ctx, 0, -28, 56, 34, '#15130f', 15);
        words(ctx, '23 507', 0, -21, 9, CREAM);
        telltales(ctx, 0, -36, 13, 3.6, LAMPS.slice(0, 3));
      },
    });
    cabin.needle(cluster, { ...dial, reads: 'speed', colour: 0xa8200f, width: 0.0026 });
    cabin.panel({ x: 0.02, y: 0.866, z: 0.474, tilt: -0.05 }, (flat) => {
      for (let i = 0; i < 5; i++) knob(flat, 'ivory', (i - 2) * 0.038, 0, 0.0095, 0.022);
      bezel(flat, 'chrome', 0.150, 0.002, 0.020, 0.003);
    });
    gauge(cabin, { x: -0.13, y: 0.868, z: 0.468, tilt: -0.05 }, { ...small('fuel', 20), face: '#cdbd92', ink: '#2a2118' });
    trim.of('chrome').tube([v3(-0.24, 0.885, 0.476), v3(-0.25, 0.888, 0.448), v3(-0.37, 0.890, 0.442), v3(-0.49, 0.888, 0.448), v3(-0.50, 0.885, 0.476)], 0.006, 8);
    buildGearLever(trim, { height: 0.30, z: 0.22, lean: 0.12, top: 'ivory' });
    buildHandbrake(trim, { z: -0.10 });
    cabin.print({ x: -0.29, y: 0.772, z: 0.545, tilt: 1.15 }, { width: 0.250, height: 0.150, glow: 0.02, resting: 0, paint: paintMap });
  },
};

const TAATSUN = {
  furnish: furnishCar,
  places: 2,
  finishes: { seat: { on: 'matte', colour: 0x343130 } },
  wheel: { at: { radius: 0.168, tilt: 0.34 }, rim: 'wood', spoke: 'chrome', spokes: [0, 180, 270], spokeWidth: 0.026, holes: 3, thickness: 0.0125, dished: 0.040, hub: { radius: 0.034, finish: 'rubber', cap: 'chrome' } },
  seats: { pleats: 9, top: 0.99, w: 0.45, sides: 'rubber', headrest: true },
  doors: { armrest: 'rest', crank: 'chrome' },
  glow: 0xffb060,
  fit(cabin) {
    const { trim } = cabin;
    cabin.dashboard([[0.56, 0.945], [0.485, 0.945], [0.462, 0.915], [0.500, 0.790], [0.55, 0.72], [0.64, 0.69]], { radius: 0.026 });
    for (const [x, reads, dial] of [[0.378, 'speed', { max: 200, step: 20, every: 2, minor: 2, unit: 'km/h' }], [0.262, 'revs', { max: 8000, step: 1000, minor: 2, red: 6500, marks: [0, 1, 2, 3, 4, 5, 6, 7, 8], unit: '× 1000' }]]) {
      const place = { x, y: 0.968, z: 0.470, tilt: 0.16 };
      cowl(trim, 'dash', place, { w: 0.112, h: 0.108, depth: 0.066, radius: 0.052 });
      gauge(cabin, place, { r: 49, ...dial, digits: 0.21, numbers: 0.60, reads, needle: { colour: 0xe85a1c } });
    }
    for (const [i, reads] of ['heat', 'fuel', null].entries()) {
      const place = { x: 0.105 - i * 0.082, y: 0.920, z: 0.452, tilt: 0.02 };
      cowl(trim, 'dash', place, { w: 0.076, h: 0.074, depth: 0.026, radius: 0.036, lip: 0.005 });
      if (reads) gauge(cabin, place, small(reads, 31));
      else gauge(cabin, place, { r: 31, max: 12, step: 1, every: 3, from: 0, to: 360, marks: ['', '3', '6', '9', '12'], digits: 0.28, numbers: 0.56, reads: 'hours' });
    }
    cabin.panel({ x: 0.02, y: 0.800, z: 0.474, tilt: 0.10 }, (flat) => {
      flat.of('dash').box(0, -0.10, -0.03, 0.245, 0.29, 0.07, 0.016);
      for (const side of [1, -1]) slattedVent(flat, VENT, side * 0.056, 0.020, 0.092, 0.034, 4);
      flat.of('dark').box(0, -0.040, 0.008, 0.200, 0.050, 0.010, 0.003);
      flat.of('chrome').box(0, -0.040, 0.014, 0.100, 0.026, 0.003, 0.001);
      for (const side of [1, -1]) knob(flat, 'chrome', side * 0.080, -0.040, 0.011, 0.026);
      for (const x of [-0.06, 0, 0.06]) knob(flat, 'knob', x, -0.095, 0.013, 0.018);
    });
    cabin.panel({ x: -0.385, y: 0.850, z: 0.476, tilt: -0.28 }, (flat) => lid(flat, { panel: 'dash', gap: 'gap', lock: 'chrome' }, 0, 0, 0.32, 0.085));
    trim.of('dash').box(0, 0.480, 0.12, 0.175, 0.11, 0.62, 0.030);
    buildGearLever(trim, { height: 0.21, z: 0.16, lean: 0.03, top: 'wood' });
    buildHandbrake(trim, { x: -0.035, z: -0.12 });
  },
};

const SIRJE = {
  furnish: furnishCar,
  places: 3,
  leaves: leaves.briefcase(0.02),
  finishes: { pad: { on: 'matte', colour: 0x3f4954 }, dash: { on: 'matte', colour: 0x4b545e }, card: { on: 'matte', colour: 0x46505a }, cardTop: { on: 'matte', colour: 0x353c44 }, seat: { on: 'matte', colour: 0x4d5d72 }, sides: { on: 'matte', colour: 0x343c46 }, carpet: { on: 'matte', colour: 0x2b3036 } },
  wheel: { at: { radius: 0.170, tilt: 0.36 }, spokes: [0, 180], spokeWidth: 0.050, thickness: 0.0140, dished: 0.028, hub: { radius: 0.030, finish: 'rubber' }, pad: { finish: 'pad', w: 0.180, h: 0.072, y: -0.010 } },
  seats: { pleats: 0, top: 0.98, w: 0.47, sides: 'sides', headrest: true },
  doors: { armrest: 'rest', crank: 'rubber' },
  glow: 0xd2e8a8,
  fit(cabin) {
    const { trim } = cabin;
    cabin.dashboard([[0.62, 0.935], [0.505, 0.930], [0.488, 0.905], [0.495, 0.790], [0.53, 0.72], [0.64, 0.69]], { radius: 0.014 });
    trim.of('dash').box(0.300, 0.945, 0.540, 0.345, 0.105, 0.150, 0.022);
    const cluster = { x: 0.318, y: 0.958, z: 0.462, tilt: 0.16 };
    cowl(trim, 'dash', cluster, { w: 0.268, h: 0.100, depth: 0.050, radius: 0.012 });
    const dials = [
      { x: -50, y: 0, r: 42, max: 180, step: 20, every: 2, minor: 2, unit: 'km/h', digits: 0.21, numbers: 0.60, reads: 'speed' },
      { x: 50, y: 0, r: 42, max: 7000, step: 1000, minor: 2, red: 6000, marks: [0, 1, 2, 3, 4, 5, 6, 7], digits: 0.21, numbers: 0.60, reads: 'revs' },
      { ...small('fuel', 20), x: -112, y: 6, numbers: 0.5 },
      { ...small('heat', 20), x: 112, y: 6, numbers: 0.5 },
    ];
    cabin.print(cluster, {
      width: 0.268, height: 0.100,
      paint(ctx) {
        plate(ctx, 0, 0, 268, 100, '#0a0c0d', 0);
        for (const dial of dials) paintScale(ctx, { ...dial, ink: '#cfeaa8' });
        telltales(ctx, 0, -42, 11, 3.2, LAMPS);
      },
    });
    for (const dial of dials) cabin.needle(cluster, { width: 0.0018, ...dial, colour: 0xff7a28 });
    cabin.panel({ x: 0.015, y: 0.850, z: 0.480, tilt: -0.02 }, (flat) => {
      flat.of('cardTop').box(0, -0.055, -0.020, 0.215, 0.250, 0.060, 0.012);
      for (const side of [1, -1]) slattedVent(flat, VENT, side * 0.050, 0.038, 0.086, 0.036, 4);
      flat.of('dark').box(0, -0.022, 0.011, 0.184, 0.048, 0.008, 0.003);
      for (const side of [1, -1]) knob(flat, 'knob', side * 0.076, -0.022, 0.011, 0.028);
      for (const y of [-0.070, -0.088]) {
        flat.of('hollow').box(0, y, 0.0105, 0.130, 0.004, 0.002, 0.0005);
        flat.of('ivory').box(y < -0.08 ? 0.030 : -0.022, y, 0.014, 0.008, 0.013, 0.010, 0.002);
      }
      for (let i = 0; i < 4; i++) flat.of('dark').box((i - 1.5) * 0.045, -0.128, 0.012, 0.038, 0.024, 0.010, 0.003);
    });
    cabin.print({ x: 0.015, y: 0.832, z: 0.4645, tilt: -0.02 }, { width: 0.096, height: 0.020, glow: 0.5, paint(ctx) { plate(ctx, 0, 0, 96, 20, '#0a1408', 1); words(ctx, 'KASSETT  ▸', 0, 0, 9, '#8fe05a'); } });
    cabin.panel({ x: -0.36, y: 0.860, z: 0.484, tilt: -0.05 }, (flat) => {
      flat.of('cardTop').box(0, 0.030, 0.000, 0.40, 0.034, 0.012, 0.004);
      lid(flat, { panel: 'dash', gap: 'gap', lock: 'dark' }, 0, -0.040, 0.36, 0.080);
      slattedVent(flat, VENT, 0.150, 0.030, 0.070, 0.026, 3);
    });
    buildGearLever(trim, { height: 0.19, z: 0.13, lean: 0.03, stick: 'rubber' });
    buildHandbrake(trim, {});
  },
};

const NORTHERN = { green: '#5cf0a0', violet: '#a978ff', dim: '#1d4a3a' };
const BARS = 24;

const KART = {
  furnish: furnishCar,
  places: 3,
  finishes: { dash: { on: 'matte', colour: 0x35332f }, seat: { on: 'matte', colour: 0x94704a }, sides: { on: 'matte', colour: 0x7d5c3a }, card: { on: 'matte', colour: 0x86643f }, cardTop: { on: 'matte', colour: 0x35312c } },
  wheel: { at: { radius: 0.165, tilt: 0.34 }, turns: 1.9, hands: { apart: 84, rises: 62, sinks: 70 }, yoke: [[-0.128, 0.050], [-0.150, 0.066], [-0.168, 0.020], [-0.160, -0.055], [-0.115, -0.108], [0, -0.112], [0.115, -0.108], [0.160, -0.055], [0.168, 0.020], [0.150, 0.066], [0.128, 0.050]], spokes: [-4, 184], spokeWidth: 0.046, thickness: 0.0145, dished: 0.022, hub: { radius: 0.030, finish: 'rubber' }, pad: { finish: 'rubber', w: 0.150, h: 0.088, y: -0.014 } },
  seats: { pleats: 5, top: 0.98, w: 0.47, sides: 'sides', headrest: true },
  doors: { armrest: 'rest', crank: null },
  glow: 0x50e0a0,
  lampAt: { x: 0.32, y: 0.985, z: 0.44 },
  fit(cabin) {
    const { trim } = cabin;
    cabin.dashboard([[0.58, 0.935], [0.505, 0.935], [0.480, 0.910], [0.505, 0.790], [0.55, 0.72], [0.64, 0.69]], { radius: 0.014 });
    const cluster = { x: 0.32, y: 0.962, z: 0.462, tilt: 0.20 };
    cowl(trim, 'dash', cluster, { w: 0.286, h: 0.108, depth: 0.046, radius: 0.010 });
    cabin.print(cluster, {
      width: 0.286, height: 0.108, glow: 0.95, resting: 0.25,
      readsOut: ({ speed = 0, revs = 0 }) => `${Math.round(speed)} ${Math.round((revs / 6500) * BARS)}`,
      paint(ctx, { speed = 0, revs = 0, fuel = 0.6, heat = 0.4 }) {
        plate(ctx, 0, 0, 286, 108, '#050807', 0);
        const lit = Math.round((revs / 6500) * BARS);
        for (let i = 0; i < BARS; i++) plate(ctx, -115 + i * 10, 34 + 7 * Math.sin((i / (BARS - 1)) * Math.PI), 7, 15, i >= lit ? NORTHERN.dim : i > BARS * 0.7 ? NORTHERN.violet : NORTHERN.green, 1);
        ctx.save();
        ctx.transform(1, 0, -0.12, 1, 0, 0);
        words(ctx, String(Math.round(speed)), 26, -6, 48, NORTHERN.green, { weight: 700, align: 'right' });
        ctx.restore();
        words(ctx, 'km/h', 48, -17, 10, NORTHERN.green);
        for (const [x, share, name, colour] of [[-108, fuel, 'KÜTUS', NORTHERN.green], [92, heat, 'SOOJUS', NORTHERN.violet]]) {
          for (let i = 0; i < 6; i++) plate(ctx, x + i * 8, -6, 6, 13, i / 6 < share ? colour : NORTHERN.dim, 1);
          words(ctx, name, x + 20, -21, 8, colour);
        }
        words(ctx, 'KÕIK ON KORRAS', 0, -43, 10, NORTHERN.violet);
      },
    });
    for (const [x, lines, colour] of [[0.090, ['TEE', 'LUMINE'], NORTHERN.green], [-0.035, ['MURI', 'PARDAL'], NORTHERN.violet]]) {
      const place = { x, y: 0.880, z: 0.462, tilt: -0.10 };
      cabin.panel(place, (flat) => flat.of('dark').box(0, 0, 0, 0.112, 0.082, 0.026, 0.008));
      cabin.print({ ...place, z: 0.4485 }, { width: 0.096, height: 0.066, glow: 0.8, resting: 0.2, paint(ctx) { plate(ctx, 0, 0, 96, 66, '#04100b', 3); words(ctx, lines[0], 0, 14, 17, colour); words(ctx, lines[1], 0, -8, 13, colour); for (let i = 0; i < 7; i++) plate(ctx, -36 + i * 12, -24, 8, 4 + 5 * Math.abs(Math.sin(i * 1.7)), colour, 1); } });
    }
    cabin.panel({ x: 0.008, y: 0.795, z: 0.478, tilt: 0.0 }, (flat) => {
      flat.of('rubber').box(0, -0.06, -0.02, 0.240, 0.200, 0.060, 0.012);
      const colours = ['green', 'violet', 'amber', 'green', 'red', 'green', 'violet', 'green'];
      for (let i = 0; i < 8; i++) flat.of(`${colours[i]}Key`).box(((i % 4) - 1.5) * 0.050, i < 4 ? 0.006 : -0.026, 0.014, 0.042, 0.022, 0.010, 0.003);
      flat.of('dark').box(0, -0.085, 0.010, 0.186, 0.046, 0.010, 0.003);
    });
    cabin.panel({ x: -0.36, y: 0.856, z: 0.488, tilt: -0.20 }, (flat) => lid(flat, { panel: 'dash', gap: 'gap', lock: 'dark' }, 0, 0, 0.36, 0.090));
    trim.of('rubber').box(0, 0.470, 0.05, 0.185, 0.10, 0.70, 0.030);
    buildGearLever(trim, { height: 0.17, z: 0.10, lean: 0.02, stick: 'chrome', top: 'rubber' });
  },
};
Object.assign(KART.finishes, { greenKey: { on: 'satin', colour: 0x2f9a68 }, violetKey: { on: 'satin', colour: 0x6a4ab0 }, amberKey: { on: 'satin', colour: 0xb87820 }, redKey: { on: 'satin', colour: 0xa8281c } });

const SIMMAN = {
  furnish: furnishCar,
  behind: loadArea,
  finishes: { dash: { on: 'satin', colour: 0x9a7436 }, seat: { on: 'matte', colour: 0x8c2a1c }, card: { on: 'matte', colour: 0x9a7436 }, cardTop: { on: 'satin', colour: 0x9a7436 }, quilt: { on: 'matte', colour: 0x2c2a2a }, plank: { on: 'matte', colour: 0x8a6a42 }, bottle: { on: 'satin', colour: 0x1d3420 } },
  wheel: { at: { radius: 0.192, tilt: 0.72, y: 0.890, z: 0.330 }, spokes: [90, 210, 330], spokeWidth: 0.018, thickness: 0.0115, dished: 0.026, hub: { radius: 0.038, finish: 'rubber', cap: 'chrome' } },
  seats: { pleats: 5, top: 0.96, w: 0.44 },
  doors: { crank: 'chrome' },
  fit(cabin) {
    const { trim } = cabin;
    cabin.dashboard([[0.70, 0.905], [0.520, 0.905], [0.500, 0.885], [0.500, 0.790], [0.52, 0.775], [0.64, 0.77]], { radius: 0.012 });
    const cluster = { x: 0.32, y: 0.955, z: 0.500, tilt: 0.24 };
    trim.of('dash').box(0.32, 0.930, 0.560, 0.300, 0.110, 0.130, 0.020);
    for (const [x, dial] of [[0.375, { max: 120, step: 20, minor: 2, reads: 'speed', unit: 'km/h' }], [0.268, { ...small('fuel', 44), digits: 0.24, numbers: 0.56, needle: {} }]]) gauge(cabin, { ...cluster, x, z: 0.482 }, { r: 44, digits: 0.22, numbers: 0.58, ink: CREAM, ...dial });
    trim.of('chrome').box(0, 0.893, 0.498, 1.14, 0.005, 0.008, 0.002);
    cabin.panel({ x: 0.06, y: 0.838, z: 0.498, tilt: 0 }, (flat) => {
      for (let i = 0; i < 4; i++) knob(flat, 'knob', (i - 1.5) * 0.040, 0, 0.011, 0.024);
    });
    cabin.panel({ x: -0.36, y: 0.840, z: 0.498, tilt: 0 }, (flat) => {
      lid(flat, { panel: 'dash', gap: 'gap', lock: 'chrome' }, 0, 0, 0.30, 0.080);
    });
    cabin.print({ x: -0.36, y: 0.834, z: 0.4905, tilt: 0 }, { width: 0.170, height: 0.026, glow: 0.05, paint(ctx) { plate(ctx, 0, 0, 170, 26, '#d8c79a', 3); words(ctx, 'TANTS REEDEL', 0, 0, 15, '#6e1a12', { weight: 700 }); } });
    trim.pad('quilt', { at: [0.005, 0.560, 0.36], size: [0.235, 0.30, 0.52], pleats: 3, depth: 0.014, squareness: 0.24 });
    for (const z of [0.22, 0.36, 0.50]) trim.of('quilt').box(0.005, 0.711, z, 0.215, 0.008, 0.010, 0.003);
    for (const x of [0.115, -0.105]) trim.of('chrome').box(x, 0.60, 0.20, 0.012, 0.045, 0.030, 0.004);
    buildGearLever(trim, { x: 0.02, height: 0.36, z: 0.06, lean: 0.06, stick: 'dark' });
  },
};

const METSIS = {
  furnish: furnishCar,
  leaves: leaves.rope(-0.26),
  finishes: { dash: { on: 'enamel', colour: 0xd8d8d8 }, card: { on: 'enamel', colour: 0xd0d0d0 }, cardTop: { on: 'enamel', colour: 0xffffff }, face: { on: 'satin', colour: 0x2f2e2c } },
  wheel: { at: { radius: 0.186, tilt: 0.50 }, spokes: [0, 180, 270], spokeWidth: 0.014, thickness: 0.0095, dished: 0.030, hub: { radius: 0.036, finish: 'rubber', cap: 'dark' } },
  seats: { pleats: 7, top: 0.97, w: 0.44 },
  doors: { crank: 'chrome' },
  glow: 0xffa850,
  fit(cabin) {
    const { trim } = cabin;
    cabin.dashboard([[0.62, 0.925], [0.505, 0.932], [0.482, 0.915], [0.482, 0.800], [0.50, 0.775], [0.64, 0.77]], { radius: 0.010 });
    trim.of('face').box(0.155, 0.945, 0.535, 0.640, 0.110, 0.110, 0.010);
    const row = { y: 0.950, z: 0.477, tilt: 0.08 };
    gauge(cabin, { ...row, x: 0.380 }, { r: 43, max: 140, step: 20, minor: 2, digits: 0.22, numbers: 0.58, unit: 'km/h', reads: 'speed' });
    for (const [x, reads] of [[0.284, 'fuel'], [0.212, 'heat'], [0.140, 'fuel'], [0.068, 'heat']]) gauge(cabin, { ...row, x }, small(reads, 30));
    cabin.panel({ ...row, x: 0 - 0.055 }, (flat) => {
      for (const [i, colour] of ['redLamp', 'greenLamp', 'amberLamp'].entries()) knob(flat, colour, 0, 0.030 - i * 0.030, 0.008, 0.008);
      for (const y of [0.026, -0.022]) knob(flat, 'knob', 0.045, y, 0.011, 0.022);
    });
    cabin.panel({ x: 0.10, y: 0.848, z: 0.480, tilt: 0 }, (flat) => {
      for (let i = 0; i < 6; i++) {
        flat.of('chrome').add(cylinder(0.009, 0.006, 16), along((i - 2.5) * 0.045, 0, 0.002));
        flat.of('chrome').box((i - 2.5) * 0.045, 0.004, 0.014, 0.005, 0.007, 0.022, 0.002, [i % 2 ? 0.5 : -0.5, 0, 0]);
      }
    });
    trim.of('chrome').tube([v3(-0.18, 0.955, 0.500), v3(-0.19, 0.985, 0.470), v3(-0.35, 0.990, 0.462), v3(-0.51, 0.985, 0.470), v3(-0.52, 0.955, 0.500)], 0.010, 10);
    trim.of('rubber').tube([v3(-0.22, 0.9875, 0.4665), v3(-0.35, 0.990, 0.462), v3(-0.48, 0.9875, 0.4665)], 0.0135, 12);
    cabin.panel({ x: -0.36, y: 0.848, z: 0.480, tilt: 0 }, (flat) => lid(flat, { panel: 'dash', gap: 'gap', lock: 'chrome' }, 0, 0, 0.32, 0.080));
    buildGearLever(trim, { height: 0.27, z: 0.22, lean: 0.07 });
    for (const [x, z, height, top] of [[-0.050, 0.10, 0.17, 'redLamp'], [0.045, 0.06, 0.15, 'knob']]) buildGearLever(trim, { x, z, height, lean: 0.03, stick: 'dark', top });
    buildHandbrake(trim, { x: 0.06 });
  },
};
Object.assign(METSIS.finishes, { redLamp: { on: 'satin', colour: 0x8c1c12 }, greenLamp: { on: 'satin', colour: 0x1d6a34 }, amberLamp: { on: 'satin', colour: 0xa06414 } });

// Diamonds between stripes, as grandmothers weave them for benches.
function paintRug(ctx, width, height) {
  plate(ctx, 0, 0, width, height, '#5a1512', 6);
  for (const [x, w, colour] of [[-0.42, 10, '#d8cfb4'], [-0.36, 14, '#23406e'], [-0.30, 6, '#d8a83a'], [0.30, 6, '#d8a83a'], [0.36, 14, '#23406e'], [0.42, 10, '#d8cfb4']]) plate(ctx, x * width, 0, w, height, colour, 0);
  for (let i = 0; i < 7; i++) {
    const y = (i - 3) * height * 0.14;
    for (const [size, colour] of [[1, '#d8cfb4'], [0.72, '#23406e'], [0.40, '#d8a83a']]) {
      ctx.fillStyle = colour;
      ctx.beginPath();
      for (const [dx, dy] of [[0.20, 0], [0, 0.064], [-0.20, 0], [0, -0.064]]) ctx.lineTo(dx * width * size, -y + dy * height * size);
      ctx.fill();
    }
  }
}

const PAASIK = {
  furnish: furnishBus,
  finishes: { dash: { on: 'satin', colour: 0x59605c }, face: { on: 'satin', colour: 0x6c736e } },
  wheel: { at: { x: 0.62, y: 0.800, z: 0.330, tilt: 0.92, radius: 0.215 }, hands: { apart: 62 }, turns: 4.2, rim: 'ivory', spokes: [0, 120, 240], spokeWidth: 0.020, thickness: 0.0120, dished: 0.040, hub: { radius: 0.044, finish: 'rubber', cap: 'chrome' } },
  column: { finish: 'rubber' },
  lampAt: { x: 0.60, y: 0.86, z: 0.62 },
  fit(cabin) {
    const { trim } = cabin;
    const outline = rounded([v3(0, 0.735, 0.975), v3(0, 0.752, 0.80), v3(0, 0.735, 0.660), v3(0, 0.560, 0.640), v3(0, 0.30, 0.76)], 0.04, 6);
    trim.span('dash', outline, [-1.06, 1.06], { across: 16 });
    trim.of('dash').box(0.60, 0.750, 0.740, 0.56, 0.120, 0.170, 0.030, [0.45, 0, 0]);
    const panel = { x: 0.60, y: 0.784, z: 0.655, tilt: 0.45 };
    cabin.panel(panel, (flat) => {
      flat.of('face').box(0, 0, 0, 0.520, 0.120, 0.014, 0.006);
      for (const [x, y] of [[-0.250, 0.050], [0.250, 0.050], [-0.250, -0.050], [0.250, -0.050]]) flat.of('chrome').add(cylinder(0.004, 0.004, 10), along(x, y, 0.008));
    });
    const onPanel = (u, v) => ({ ...panel, x: panel.x - u, y: panel.y + v * Math.cos(panel.tilt) + 0.009 * Math.sin(panel.tilt), z: panel.z + v * Math.sin(panel.tilt) - 0.009 * Math.cos(panel.tilt) });
    gauge(cabin, onPanel(0, 0.004), { r: 48, max: 120, step: 20, minor: 2, digits: 0.21, numbers: 0.60, unit: 'km/h', ink: CREAM, reads: 'speed' });
    for (const [u, reads] of [[-0.180, 'fuel'], [-0.098, 'heat'], [0.098, 'heat'], [0.180, 'fuel']]) gauge(cabin, onPanel(u, 0.012), { ...small(reads, 32), ink: CREAM });
    cabin.panel(onPanel(0, -0.047), (flat) => {
      for (const u of [-0.21, -0.17, -0.13, -0.09, 0.09, 0.13, 0.17, 0.21]) {
        flat.of('chrome').add(cylinder(0.007, 0.004, 14), along(u, 0, 0.001));
        flat.of('chrome').box(u, 0.003, 0.010, 0.004, 0.005, 0.018, 0.0015, [u % 0.08 > 0.01 ? 0.5 : -0.5, 0, 0]);
      }
    });
    cabin.panel({ x: -0.60, y: 0.752, z: 0.72, tilt: 1.45 }, (flat) => {
      flat.of('dark').box(0, 0, 0.030, 0.230, 0.110, 0.060, 0.010);
    });
    cabin.print({ x: 0.005, y: 0.603, z: 0.24, tilt: Math.PI / 2 }, { width: 0.46, height: 0.72, glow: 0, resting: 0, paint(ctx) { paintRug(ctx, 460, 720); } });
    trim.of('wood').box(-0.05, 0.622, 0.36, 0.085, 0.030, 0.055, 0.008);
    trim.of('ivory').add(cylinder(0.026, 0.060, 20).rotateX(Math.PI / 2), along(-0.05, 0.665, 0.36));
  },
};

export const COCKPITS = { punane: SIGULI, mossu: MOSSU, sapakas: SAPAKAS, taatsun: TAATSUN, sirje: SIRJE, kärt: KART, simman: SIMMAN, metsis: METSIS, paasik: PAASIK };

export const wheelOf = ({ id }) => ({ ...STEERING_WHEEL, ...COCKPITS[id].wheel.at });
