import { ALL_WHEEL_DRIVE, Dynamics } from './carDynamics.js';
import { WADER_STANCE } from './stance.js';
import { LAMP, PLATE_AT, TAIL_LAMP, WADER_COACHWORK } from './waderCoach.js';
import { BENCH, GUARD, OAR, PIPE, WaderShape } from './waderShape.js';

const HIPS = 0.895;
const sitting = (height, size) => height - HIPS * size;
const onBench = (x) => ({ at: [x, sitting(BENCH.top + 0.02, 0.80), BENCH.back], size: 0.80, knees: 1.40 });
const OVER_WHEEL = (GUARD.inner + GUARD.outer) / 2;
const onGuard = (side, z, more = {}) => ({ at: [side * OVER_WHEEL, sitting(GUARD.top + 0.02, 0.66), z], size: 0.66, knees: 0.9, ...more });

// Three on the bench, and four over the wheels: two of them see where it is going.
const COMPANY = [
  onBench(0.31), onBench(-0.31), onBench(0),
  onGuard(1, -0.74), onGuard(-1, -0.74), onGuard(1, -1.10, { turn: Math.PI }), onGuard(-1, -1.10, { turn: Math.PI }),
];

export const KAHLAJA = {
  id: 'kahlaja',
  name: 'Kahlaja',
  english: 'The Wader',
  coachwork: WADER_COACHWORK,
  room: { back: 0.4, up: 0.4, roof: 0.4, ahead: 0 },
  garage: { view: 'car', forward: 0, lamps: 0.9, sheet: { beyond: 0.32, props: [[OAR.x + 0.05, OAR.top - 0.3, OAR.z], [-OAR.x - 0.05, OAR.top - 0.3, OAR.z]] } },
  pipe: { x: PIPE.x, y: PIPE.top, z: PIPE.z, rises: 0.9, smoke: 0.34, thins: 0.05 },
  seats: { driver: 0.225, dog: -0.225, lift: 0.065, ahead: 0, legroom: 0.40, leansOut: 0.6, guest: [0, sitting(BENCH.top - 0.07, 1), BENCH.back], company: COMPANY },
  key: { opens: ({ album }) => album.found.has('burbot'), clue: ['Mall jättis midagi järvele. Sellel on neli palli ja kaks aeru.', 'Mall has left something out on the lake. It has four balloons and two oars.'] },
  dynamics: new Dynamics({ drive: ALL_WHEEL_DRIVE, stance: WADER_STANCE, mass: 430, balance: 0.46, wheelbase: WADER_STANCE.wheelbase, height: 0.78, clearance: 0.50, wheels: { radius: 0.60, width: 0.44 }, frontWheels: { radius: 0.56, width: 0.40 }, pull: 2300, power: 12500, topSpeed: 13, swing: 1.05, tyres: { front: 0.92, rear: 0.98 }, steering: 4.2, softness: 2.1, brakes: 0.7 }),
  advice: ['Mall: „Teed ei ole vaja. Aga kinni hoia.“', '“You will not need a road. But do hold on.”'],
  voice: { pitch: 0.78, brightness: 0.85, loudness: 1.05, horn: [330, 330] },
  about: ['Vana paat neljal sisekummil. Lumi seda ei märka.', 'An old boat on four inner tubes. The snow never notices.'],
  paints: [0x2f6a8c, 0x3d6b48, 0x9a3324, 0xb98a2c, 0x6d7276],
  wheels: 'balloon',
  lamps: { x: LAMP.x, y: LAMP.y, halfWidth: LAMP.radius, halfHeight: LAMP.radius },
  tailLamps: TAIL_LAMP,
  plate: { text: 'LUTS 1', front: { y: PLATE_AT.front, out: 0.002 }, rear: { y: PLATE_AT.rear, out: 0.004 } },
  shape: new WaderShape(),
};
