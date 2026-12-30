import { Dynamics, REAR_DRIVE } from './carDynamics.js';
import { TRACTOR_STANCE } from './stance.js';
import { TRACTOR_COACHWORK } from './tractorCoach.js';
import { BOX, PIPE, TractorShape } from './tractorShape.js';

const HIPS = 0.895;
const onBench = (x, z, more = {}) => ({ at: [x, BOX.bench - HIPS * 0.80, z], size: 0.80, knees: 1.40, ...more });

// Three look where it is going, three look where it has been, and one sits on the fender.
const COMPANY = [
  onBench(0.42, -1.72), onBench(-0.42, -1.72), onBench(0, -1.72),
  onBench(0.42, -1.87, { turn: Math.PI }), onBench(-0.42, -1.87, { turn: Math.PI }), onBench(0, -1.87, { turn: Math.PI }),
  { at: [0.70, 1.06 - HIPS * 0.66, -0.68], size: 0.66, knees: 0.9 },
];

export const JONNIPUNN = {
  id: 'jonnipunn',
  name: 'Jonnipunn',
  english: 'Old Stubborn',
  coachwork: TRACTOR_COACHWORK,
  room: { back: 0.3, up: 0.5, roof: 0.6, ahead: -0.6 },
  garage: { view: 'car', forward: 0.4, lamps: 0.8, sheet: { beyond: 0.35, props: [[PIPE.x, PIPE.top, PIPE.z]] } },
  pipe: { x: PIPE.x, y: PIPE.top, z: PIPE.z, rises: 1.4, smoke: 0.62, thins: 0 },
  seats: { driver: 0, dog: -0.42, lift: 0.25, ahead: -0.50, legroom: 0.38, guest: [0, BOX.bench - HIPS, -1.72], company: COMPANY },
  key: { opens: ({ album }) => album.found.has('tractor'), clue: ['Jaan on juba aastaid öelnud, et saab ta kohe käima.', 'Jaan has been about to get it started for years.'] },
  dynamics: new Dynamics({ drive: REAR_DRIVE, mass: 1560, balance: 0.38, wheelbase: TRACTOR_STANCE.wheelbase, height: 0.80, clearance: 0.40, wheels: { radius: 0.61, width: 0.21 }, frontWheels: { radius: 0.33, width: 0.15 }, pull: 7600, power: 9000, topSpeed: 11, swing: 0.95, softness: 0.55, steering: 5.0, brakes: 0.8, tyres: { front: 1.05, rear: 1.25 }, stance: TRACTOR_STANCE }),
  advice: ['Jaan: „Kiirustada pole vaja. Ta nagunii ei kiirusta.“', '“No need to hurry. He is not going to either.”'],
  voice: { pitch: 0.28, brightness: 0.7, loudness: 1.2, horn: [262, 262] },
  about: ['Üks silinder, kakskümmend hobust ja oma arvamus.', 'One cylinder, twenty horses and an opinion of his own.'],
  paints: [0x2c6a3c, 0x9a2a1a, 0x2a5a86, 0xc08a1c, 0x7c8488, 0x2b2d31],
  wheels: 'tractorRear',
  frontWheels: 'tractorFront',
  lamps: { x: 0.300, y: 0.885, halfWidth: 0.080, halfHeight: 0.080 },
  tailLamps: { x: 0.560, y: 0.560 },
  plate: { text: '020 PUT', front: { y: 0.405, out: 0.012 }, rear: { y: 0.560, out: 0.006 } },
  shape: new TractorShape(),
};
