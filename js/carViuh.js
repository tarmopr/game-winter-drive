import { LAMP, RACER_COACHWORK, TAIL_LAMP } from './racerCoach.js';
import { RacerShape } from './racerShape.js';
import { Dynamics, REAR_DRIVE } from './carDynamics.js';
import { RACER_STANCE } from './stance.js';

const [ON_ROOF, ON_ROOF_SIZE] = [0.985, 0.66];
const roofSeat = (x, z, more = {}) => ({ at: [x, ON_ROOF, z], size: ON_ROOF_SIZE, knees: 0.5, isOnRoof: true, ...more });
const [ON_POD, ON_POD_SIZE] = [0.055, 0.66];
const podSeat = (x, z) => ({ at: [x, ON_POD, z], size: ON_POD_SIZE, knees: 0.9 });
const PLACE_ON_POD = 0.44;

// One seat, two radiators to sit on, and more power than the road has room for.
export const VIUH = {
  id: 'viuh',
  name: 'Viuh',
  english: 'The Whoosh',
  coachwork: RACER_COACHWORK,
  room: { back: -0.3, up: -0.2, roof: -0.2, ahead: 0 },
  garage: { view: 'car', forward: 0, lamps: 1, sheet: { beyond: 0.30, props: [] } },
  pipe: { x: -0.215, y: 0.405, z: -1.86 },
  seats: {
    driver: 0, dog: -PLACE_ON_POD, lift: -0.20, ahead: 0, perch: 0.165, leansOut: 0.35, guest: [PLACE_ON_POD, -0.265, -0.04], guestLegs: { knees: 0.9 },
    company: [podSeat(PLACE_ON_POD, -0.02), podSeat(PLACE_ON_POD, -0.42), podSeat(-PLACE_ON_POD, -0.50), roofSeat(0.215, -0.04), roofSeat(-0.215, -0.04), roofSeat(0.215, -0.42, { turn: Math.PI }), roofSeat(-0.215, -0.42, { turn: Math.PI })],
  },
  doorway: { angle: 0, turns: Math.PI / 2, edge: { x: PLACE_ON_POD, z: 0, up: 0.165, over: 0.22 }, upright: { x: 1.12, z: 0.02 }, clear: { x: 1.30, z: -0.62 }, stepsOver: 0.50 },
  key: { opens: ({ album }) => album.found.has('beat linda'), clue: ['Kelgukuuris seisab midagi, millel on neli laia ratast ja üks iste.', 'Something stands in the sledge shed. It has four wide wheels and a single seat.'] },
  dynamics: new Dynamics({ drive: REAR_DRIVE, stance: RACER_STANCE, mass: 455, balance: 0.42, wheelbase: RACER_STANCE.wheelbase, height: 0.30, clearance: 0.075, wheels: { radius: 0.280, width: 0.250 }, frontWheels: { radius: 0.255, width: 0.190 }, pull: 1900, power: 45000, topSpeed: 30, swing: 0.95, tyres: { front: 1.30, rear: 1.42 }, steering: 9, softness: 0.45, brakes: 1.25 }),
  advice: ['Sada hobust ja alla poole tonni. Gaasi lisa nagu soola.', 'A hundred horses and less than half a tonne. Add the throttle like salt.'],
  voice: { pitch: 1.55, brightness: 1.5, loudness: 1.2, horn: [784, 988] },
  about: ['Ühe inimese auto. Kõik teised istuvad väljas.', 'A car for one person. Everybody else sits outside.'],
  paints: [0x1d4f9a, 0xb01c14, 0x1c5a34, 0xc98a14, 0x2a2c30],
  wheels: 'racingRear',
  frontWheels: 'racingFront',
  lamps: { x: LAMP.x, y: LAMP.y, halfWidth: LAMP.radius, halfHeight: LAMP.radius },
  tailLamps: { x: TAIL_LAMP.x, y: TAIL_LAMP.y },
  plate: { text: '300 VUH', front: { y: 0.222, out: 0.012 }, rear: { y: TAIL_LAMP.y, out: 0.010 } },
  shape: new RacerShape(),
};
