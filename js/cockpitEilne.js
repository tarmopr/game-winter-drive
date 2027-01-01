import { plate, words } from './instruments.js';
import { lid, knob, slattedVent } from './cockpitTrim.js';
import { buildGearLever, buildHandbrake, cowl, furnishCar } from './cockpitRoom.js';
import { gauge, small } from './cockpitGauges.js';

const VENT = { frame: 'dark', slats: 'rubber', hollow: 'hollow' };
const AMBER = '#ffb347';
const NAIL_VARNISH = '#e0263c';
export const MARKED_AT = 88;
const DIAL = { r: 50, max: 140, step: 20, minor: 2, digits: 0.20, numbers: 0.60, unit: 'km/h', reads: 'speed' };
const SWEEP = { from: -120, to: 120 };

const twoDigits = (value) => String(value).padStart(2, '0');
const clockTime = (hours) => {
  const minutes = Math.floor((((hours % 24) + 24) % 24) * 60);
  return `${twoDigits(Math.floor(minutes / 60))}:${twoDigits(minutes % 60)}`;
};

// Somebody has marked one speed on the dial, and did not say why.
function markSpeed(ctx) {
  const angle = ((SWEEP.from + ((SWEEP.to - SWEEP.from) * MARKED_AT) / DIAL.max) * Math.PI) / 180;
  ctx.save();
  ctx.rotate(angle);
  plate(ctx, 0, DIAL.r * 0.86, 3.2, 10, NAIL_VARNISH, 1.2);
  ctx.restore();
}

export const EILNE = {
  furnish: furnishCar,
  places: 2,
  finishes: { dash: { on: 'matte', colour: 0x4a4c50 }, seat: { on: 'matte', colour: 0x5c5f64 }, sides: { on: 'matte', colour: 0x45474b }, card: { on: 'matte', colour: 0x4d4f54 }, cardTop: { on: 'matte', colour: 0x35373a }, carpet: { on: 'matte', colour: 0x2a2b2e }, steel: { on: 'satin', colour: 0x9a9ea2 }, strap: { on: 'matte', colour: 0x7a1c1c } },
  wheel: { at: { x: 0.35, radius: 0.170, tilt: 0.36 }, spokes: [-12, 192], spokeWidth: 0.040, thickness: 0.0135, dished: 0.030, hub: { radius: 0.034, finish: 'rubber' }, pad: { finish: 'rubber', w: 0.150, h: 0.070, y: -0.008 } },
  seats: { pleats: 6, top: 0.98, w: 0.46, sides: 'sides', headrest: true },
  doors: { armrest: 'rest', crank: null },
  glow: 0xffb468,
  fit(cabin) {
    const { trim } = cabin;
    cabin.dashboard([[0.62, 0.930], [0.500, 0.932], [0.478, 0.908], [0.492, 0.800], [0.53, 0.72], [0.64, 0.69]], { radius: 0.016 });
    const cluster = { x: 0.35, y: 0.962, z: 0.462, tilt: 0.18 };
    cowl(trim, 'dash', cluster, { w: 0.270, h: 0.112, depth: 0.052, radius: 0.014 });
    gauge(cabin, { ...cluster, x: 0.408 }, { ...DIAL, ...SWEEP, rim: 'dark', needle: { colour: 0xff8a2a } }, markSpeed);
    gauge(cabin, { ...cluster, x: 0.300 }, { r: 44, max: 7000, step: 1000, minor: 2, red: 5500, marks: [0, 1, 2, 3, 4, 5, 6, 7], digits: 0.21, numbers: 0.60, unit: '× 1000', reads: 'revs', rim: 'dark', needle: { colour: 0xff8a2a } });
    for (const [y, reads] of [[0.985, 'fuel'], [0.938, 'heat']]) gauge(cabin, { ...cluster, x: 0.232, y }, { ...small(reads, 19), rim: 'dark' });
    this.fitClock(cabin);
    this.fitConsole(cabin);
    cabin.panel({ x: -0.36, y: 0.856, z: 0.486, tilt: -0.10 }, (flat) => {
      flat.of('steel').box(0, 0.046, 0.002, 0.42, 0.010, 0.006, 0.002);
      lid(flat, { panel: 'dash', gap: 'gap', lock: 'dark' }, 0, -0.012, 0.36, 0.084);
    });
    buildGearLever(trim, { height: 0.20, z: 0.12, lean: 0.03, stick: 'steel' });
    buildHandbrake(trim, { x: 0.125, z: -0.14 });
  },

  // In a box of its own on top, where the elbow of whoever steers does not hide it.
  fitClock(cabin) {
    const place = { x: 0.004, y: 0.957, z: 0.486, tilt: 0.16 };
    cowl(cabin.trim, 'dash', place, { w: 0.112, h: 0.044, depth: 0.026, radius: 0.008, lip: 0.005 });
    cabin.print(place, {
      width: 0.108, height: 0.040, glow: 0.95, resting: 0.3,
      readsOut: ({ hours = 0 }) => clockTime(hours),
      paint(ctx, { hours = 0 }) {
        plate(ctx, 0, 0, 108, 40, '#0c0703', 1);
        words(ctx, clockTime(hours), 0, 0, 33, AMBER, { weight: 700 });
      },
    });
  },

  // As wide as a kitchen shelf, because the car is carried by what is under it.
  fitConsole(cabin) {
    const { trim } = cabin;
    trim.of('dash').box(0, 0.500, 0.10, 0.250, 0.13, 0.78, 0.030);
    const face = { x: 0.030, y: 0.840, z: 0.476, tilt: 0.02 };
    cabin.panel(face, (flat) => {
      flat.of('dash').box(0, -0.100, -0.024, 0.250, 0.330, 0.060, 0.012);
      for (const side of [1, -1]) slattedVent(flat, VENT, side * 0.056, -0.028, 0.094, 0.034, 4);
      flat.of('dark').box(0, -0.082, 0.008, 0.206, 0.050, 0.010, 0.003);
      for (const side of [1, -1]) knob(flat, 'knob', side * 0.084, -0.082, 0.012, 0.024);
      flat.of('steel').box(0, -0.120, 0.008, 0.206, 0.004, 0.004, 0.001);
      for (const x of [-0.066, 0, 0.066]) knob(flat, 'knob', x, -0.150, 0.014, 0.018);
    });
    cabin.print({ ...face, y: 0.758, z: 0.4600 }, { width: 0.104, height: 0.022, glow: 0.45, paint(ctx) { plate(ctx, 0, 0, 104, 22, '#1a1006', 1); for (let i = 0; i < 9; i++) plate(ctx, -42 + i * 10.5, 2, 0.9, i % 2 ? 6 : 10, AMBER, 0); plate(ctx, 18, 0, 1.6, 20, '#ff5a2a', 0); } });
  },
};
