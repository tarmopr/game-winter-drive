import { Dynamics, REAR_DRIVE } from './carDynamics.js';
import { LORRY_STANCE } from './stance.js';
import { LORRY_COACHWORK } from './lorryCoach.js';
import { BENCHES, LorryShape } from './lorryShape.js';

const HIPS = 0.895;
const [FRONT_BENCH, REAR_BENCH] = BENCHES.at;
const onBench = (x, z, more = {}) => ({ at: [x, BENCHES.y - HIPS * 0.84, z], size: 0.84, knees: 1.30, ...more });
const backToCab = { turn: Math.PI };

// Out of the wind sit those who were first. The others look where it is going.
const COMPANY = [
  onBench(0.50, FRONT_BENCH, backToCab), onBench(-0.50, FRONT_BENCH, backToCab), onBench(0, FRONT_BENCH, backToCab),
  onBench(0.72, REAR_BENCH), onBench(-0.72, REAR_BENCH), onBench(0.25, REAR_BENCH), onBench(-0.25, REAR_BENCH),
];

export const KOLHOOSNIK = {
  id: 'kolhoosnik',
  name: 'Kolhoosnik',
  english: 'The Old Collective',
  coachwork: LORRY_COACHWORK,
  room: { back: 2.9, up: 1.1, roof: 1.0, ahead: 0.6 },
  garage: { view: 'bus', forward: 0.5, lamps: 0.8, sheet: { beyond: 0.45, props: [] } },
  pipe: { x: -0.56, y: 0.45, z: -0.70 },
  seats: { driver: 0.34, dog: -0.34, lift: 0.53, ahead: 0.62, guest: [0, BENCHES.y - HIPS, REAR_BENCH], guestLegs: { knees: 1.30 }, company: COMPANY },
  key: { opens: ({ album }) => album.found.has('hot water'), clue: ['Lepa õues magab keegi vateeritud teki all. Talle meeldiks midagi sooja.', 'Somebody is asleep under a quilt in the yard at Lepa. Something warm would do it good.'] },
  dynamics: new Dynamics({ drive: REAR_DRIVE, mass: 2700, balance: 0.48, wheelbase: LORRY_STANCE.wheelbase, height: 0.95, clearance: 0.245, wheels: { radius: 0.46, width: 0.40 }, frontWheels: { radius: 0.46, width: 0.19 }, pull: 10000, power: 43000, topSpeed: 17, swing: 1.1, softness: 0.8, steering: 4.4, brakes: 0.8, tyres: { front: 1.10, rear: 0.92 }, sprungFor: 3750, stance: LORRY_STANCE }),
  advice: ['Asta: „Tühjalt ta hüppab. Nagu Heino, kui kuuleb sõna „töö“.“', '“Empty, it jumps. Like Heino when somebody mentions work.”'],
  voice: { pitch: 0.62, brightness: 0.6, loudness: 1.2, horn: [196, 233] },
  about: ['Kandis kolm tonni ja ühe põlvkonna.', 'It carried three tonnes and one generation.'],
  paints: [0x5d7f86, 0x4f6a48, 0x8a3a24, 0xa68a4a, 0x6b7378, 0x2b2d31],
  wheels: 'twin',
  frontWheels: 'lorry',
  lamps: { x: 0.620, y: 1.165, halfWidth: 0.102, halfHeight: 0.102 },
  tailLamps: { x: 0.800, y: 0.840 },
  plate: { text: '084 KOL', front: { y: 0.520, out: 0.022 }, rear: { y: 0.965, out: -0.004 } },
  shape: new LorryShape(),
};
