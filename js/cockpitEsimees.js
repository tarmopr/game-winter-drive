import * as THREE from 'three';
import { paintScale, plate, telltales, words } from './instruments.js';
import { along, bezel, cylinder, knob, lid } from './cockpitTrim.js';
import { buildHandbrake, cowl, furnishCar } from './cockpitRoom.js';
import { gauge, small } from './cockpitGauges.js';
import { v3 } from './partMesh.js';

const CREAM = '#eee3c4';
const GREEN = '#1d3a30';
const WALNUT = { x: 0, y: 0.872, z: 0.446, tilt: -0.10 };
const GEARS = ['T', 'N', 'S', 'P'];
const SPEED = { x: 0, y: -84, r: 128, max: 180, from: -52, to: 52 };
const TELEPHONE = { y: 0.470, z: 0.20 };
const [ROSE, STALK, PAPER, RIBBON] = [0x9a4a3c, 0x3a4030, 0xb9ae96, 0xd8d0c0];

// Flowers that were thrown over a shoulder, and that nobody caught.
function bouquet(trim) {
  const lies = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.10, -0.75, 0, 'YXZ')).setPosition(0.30, 0.680, -1.50);
  trim.fix(lies, (flat) => {
    flat.of('paper').add(new THREE.ConeGeometry(0.070, 0.24, 20, 1, true).rotateX(-Math.PI / 2));
    flat.of('ribbon').add(new THREE.TorusGeometry(0.024, 0.006, 8, 20), along(0, 0, -0.045));
    for (let i = 0; i < 12; i++) {
      const [angle, out] = [i * 2.4, 0.019 * Math.sqrt(i)];
      flat.of(i % 4 === 3 ? 'stalk' : 'rose').add(new THREE.SphereGeometry(0.024, 12, 9), along(Math.cos(angle) * out, Math.sin(angle) * out, 0.135 - out * 0.5));
    }
  });
}

// It has no dial. Only the chairman could ring.
function telephone(trim) {
  const { y, z } = TELEPHONE;
  trim.of('dark').box(0, y - 0.030, z, 0.200, 0.030, 0.260, 0.010);
  trim.of('ivory').box(0, y + 0.020, z, 0.150, 0.066, 0.165, 0.022, [0.20, 0, 0]);
  trim.of('ivory').tube([v3(-0.105, y + 0.086, z + 0.012), v3(-0.060, y + 0.108, z + 0.012), v3(0.060, y + 0.108, z + 0.012), v3(0.105, y + 0.086, z + 0.012)], 0.0145, 12);
  for (const s of [-1, 1]) {
    trim.of('ivory').add(cylinder(0.027, 0.030, 20), along(s * 0.098, y + 0.074, z + 0.012).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)));
    trim.of('chrome').box(s * 0.045, y + 0.070, z + 0.012, 0.012, 0.030, 0.034, 0.005);
  }
  const cord = Array.from({ length: 40 }, (_, i) => v3(-0.110 - 0.055 * Math.sin((i / 39) * Math.PI) + 0.007 * Math.cos(i * 1.9), y + 0.060 - 0.075 * Math.sin((i / 39) * Math.PI) + 0.007 * Math.sin(i * 1.9), z + 0.01 - (i / 39) * 0.10));
  trim.of('rubber').tube(cord, 0.0028, 6);
}

export const ESIMEES = {
  furnish: furnishCar,
  leaves: bouquet,
  finishes: {
    dash: { on: 'matte', colour: 0x23211f }, walnut: { on: 'enamel', colour: 0x5a3018 }, seat: { on: 'matte', colour: 0x6d6a5e }, card: { on: 'matte', colour: 0x65614f }, cardTop: { on: 'satin', colour: 0x4a2814 },
    rose: { on: 'matte', colour: ROSE }, stalk: { on: 'matte', colour: STALK }, paper: { on: 'matte', colour: PAPER }, ribbon: { on: 'satin', colour: RIBBON }, button: { on: 'satin', colour: 0xd8ceb0 },
  },
  wheel: { at: { x: 0.37, radius: 0.205, y: 0.905, tilt: 0.46 }, rim: 'ivory', spoke: 'ivory', spokes: [0, 180], spokeWidth: 0.026, thickness: 0.0092, dished: 0.050, hub: { radius: 0.050, finish: 'ivory', cap: 'chrome' }, ring: { radius: 0.128, arc: [186, 354] }, hands: { apart: 62 } },
  column: { finish: 'ivory', stalks: ['ivory'] },
  seats: { pleats: 9, top: 0.99, w: 0.62 },
  doors: { armrest: 'rest', crank: 'chrome' },
  glow: 0x9fd8b0,
  mirror: 'chrome',
  fit(cabin) {
    const { trim, room } = cabin;
    cabin.dashboard([[0.62, 0.950], [0.500, 0.960], [0.462, 0.945], [0.452, 0.920], [0.462, 0.812], [0.50, 0.745], [0.64, 0.70]], { radius: 0.020 });
    const wide = room.wall(0.45) * 2 - 0.05;
    trim.fix(along(0, WALNUT.y, WALNUT.z + 0.004), (flat) => {
      flat.of('walnut').box(0, 0, 0, wide, 0.098, 0.016, 0.006);
      for (const s of [-1, 1]) flat.of('chrome').box(0, s * 0.052, -0.004, wide, 0.0045, 0.012, 0.002);
    });

    const cluster = { x: 0.37, y: 0.975, z: 0.470, tilt: 0.20 };
    const size = { w: 0.310, h: 0.096 };
    cowl(trim, 'dash', cluster, { ...size, depth: 0.046, radius: 0.020 });
    cabin.print(cluster, {
      width: size.w, height: size.h,
      paint(ctx) {
        plate(ctx, 0, 0, 310, 96, GREEN, 0);
        paintScale(ctx, { ...SPEED, step: 30, minor: 3, ink: CREAM, digits: 0.095, numbers: 0.69, thick: 0.8 });
        plate(ctx, 0, -28, 46, 12, '#0a0f0c', 1);
        words(ctx, '001 994', 0, -28.4, 8.5, CREAM);
        telltales(ctx, 118, -35, 13, 4, ['#1f6a34', '#8a1c14', '#8a5a14']);
      },
    });
    cabin.needle(cluster, { ...SPEED, reads: 'speed', colour: 0xd23a1c });

    for (const [x, reads] of [[0.110, 'fuel'], [0.030, 'heat']]) gauge(cabin, { ...WALNUT, x, z: WALNUT.z - 0.010 }, { ...small(reads, 31), face: GREEN, ink: CREAM });
    gauge(cabin, { ...WALNUT, x: -0.360, z: WALNUT.z - 0.010 }, { r: 37, max: 12, step: 1, minor: 1, from: 0, to: 360, marks: [' ', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'], face: GREEN, ink: CREAM, digits: 0.20, numbers: 0.70 }, (ctx) => {
      for (const [angle, length] of [[2.65, 15], [0.52, 23]]) {
        ctx.save();
        ctx.rotate(angle);
        plate(ctx, 0, -length / 2, 2, length, CREAM, 0);
        ctx.restore();
      }
    });
    cabin.panel({ ...WALNUT, x: -0.235, z: WALNUT.z - 0.008 }, (flat) => {
      flat.of('chrome').box(0, 0, 0, 0.140, 0.066, 0.008, 0.004);
      for (let i = 0; i < 9; i++) flat.of('dark').box(0, 0.024 - i * 0.006, 0.005, 0.128, 0.003, 0.004, 0.001);
    });
    cabin.panel({ ...WALNUT, x: -0.565, z: WALNUT.z - 0.008 }, (flat) => {
      lid(flat, { panel: 'walnut', gap: 'gap', lock: 'chrome' }, 0, 0, 0.250, 0.080);
      bezel(flat, 'chrome', 0, 0, 0.010, 0.002);
    });

    // The gears are pressed like the floors of a lift.
    const buttons = { x: -0.085, y: WALNUT.y, z: WALNUT.z - 0.006, tilt: -0.10 };
    cabin.panel(buttons, (flat) => {
      flat.of('chrome').box(0, 0, 0, 0.104, 0.072, 0.008, 0.005);
      GEARS.forEach((_, i) => flat.of('button').box((i % 2 ? 1 : -1) * 0.023, i < 2 ? 0.016 : -0.016, 0.008, 0.040, 0.026, 0.010, 0.004));
    });
    GEARS.forEach((gear, i) => cabin.print({ ...buttons, x: buttons.x - (i % 2 ? 1 : -1) * 0.023, y: buttons.y + (i < 2 ? 0.016 : -0.016), z: buttons.z - (i < 2 ? 0.0165 : 0.0145) }, { width: 0.030, height: 0.020, glow: 0.35, paint(ctx) { plate(ctx, 0, 0, 30, 20, '#d8ceb0', 0); words(ctx, gear, 0, -0.5, 14, '#2a1a10'); } }));
    cabin.panel({ x: 0.37, y: 0.800, z: 0.452, tilt: -0.30 }, (flat) => {
      for (const u of [-0.16, -0.11, 0.11, 0.16]) knob(flat, 'ivory', u, 0, 0.011, 0.022);
    });
    telephone(trim);
    buildHandbrake(trim, { x: 0.02, z: -0.22 });
  },
};
