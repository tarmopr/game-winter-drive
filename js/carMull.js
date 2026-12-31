import { BUBBLE_COACHWORK, POD, TAIL_LAMP } from './bubbleCoach.js';
import { BubbleShape, TRUNK } from './bubbleShape.js';
import { Dynamics, REAR_DRIVE } from './carDynamics.js';
import { MULL_STANCE } from './stance.js';

const HIPS = 0.895;
const [ON_ROOF, ON_ROOF_SIZE] = [1.015, 0.62];
const roofSeat = (x, z, more = {}) => ({ at: [x, ON_ROOF, z], size: ON_ROOF_SIZE, knees: 0.5, isOnRoof: true, ...more });

// A refrigerator maker's idea of a car: two seats, one door, and no front to speak of.
export const MULL = {
  id: 'mull',
  name: 'Mull',
  english: 'The Bubble',
  coachwork: BUBBLE_COACHWORK,
  room: { back: -0.4, up: -0.1, roof: 0, ahead: -0.3 },
  garage: { view: 'car', forward: 0.10, lamps: 1, sheet: { beyond: 0.28, props: [-1, 1].map((side) => [side * POD.x, POD.y + 0.06, POD.z - 0.08]) } },
  pipe: { x: -0.415, y: 0.225, z: -0.500 },
  seats: {
    driver: 0.27, dog: -0.27, lift: -0.05, ahead: 0.12, guest: [0, -0.60, -0.56],
    company: [
      { at: [0.21, -0.42, -0.58], size: 0.76 },
      { at: [-0.21, -0.42, -0.58], size: 0.76 },
      roofSeat(0.195, -0.06), roofSeat(-0.195, -0.06),
      roofSeat(0.195, -0.40, { turn: Math.PI }), roofSeat(-0.195, -0.40, { turn: Math.PI }),
      { at: [0, TRUNK.high - HIPS * 0.66, -1.30], size: 0.66, turn: Math.PI, knees: 1.35 },
    ],
  },
  doorway: { angle: 1.42, turns: 0, edge: { x: 0.16, z: 0.34, up: 0, over: 0 }, upright: { x: -0.06, z: 1.52 }, clear: { x: -0.98, z: 1.36 } },
  key: { opens: ({ album }) => album.found.has('beat maie'), clue: ['Trepikojas seisab lapsevanker, millel on numbrimärk.', 'There is a pram in the stairwell, and it has a number plate.'] },
  dynamics: new Dynamics({ drive: REAR_DRIVE, stance: MULL_STANCE, mass: 360, balance: 0.48, wheelbase: MULL_STANCE.wheelbase, height: 0.46, clearance: 0.150, wheels: { radius: 0.240, width: 0.115 }, pull: 1150, power: 5850, topSpeed: 19, swing: 1.0, tyres: { front: 1.02, rear: 1.26 }, steering: 7.6, softness: 1.25, brakes: 0.85 }),
  advice: ['Kolmteist hobust, aga väikesed. Hoogu ära kaota, uut ei anta.', 'Thirteen horses, but small ones. Do not lose your speed: you will not be given another.'],
  voice: { pitch: 0.85, brightness: 1.05, loudness: 0.7, horn: [523, 659] },
  about: ['Uks on ees, mootor on taga ja nende vahel oled sina.', 'The door is in front, the engine is behind, and in between there is you.'],
  paints: [0x6fa596, 0xa33a2c, 0x5b83a8, 0xc79a35, 0x8d7fa0],
  wheels: 'whiteWall',
  lamps: { x: POD.x, y: POD.y, halfWidth: POD.radius, halfHeight: POD.radius },
  tailLamps: { x: TAIL_LAMP.x, y: TAIL_LAMP.y },
  plate: { text: '013 MUL', front: { y: 0.292, out: -0.030 }, rear: { y: 0.590, out: 0.026 } },
  shape: new BubbleShape(),
};
