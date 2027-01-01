import { Dynamics, REAR_DRIVE } from './carDynamics.js';
import { SIDECAR_STANCE } from './stance.js';
import { LAMP, SIDECAR_COACHWORK, TAIL_LAMP } from './sidecarCoach.js';
import { BASKET, PILLION, SEATED, SidecarShape } from './sidecarShape.js';

const HIPS = 0.895;
const [ON_RACK, ON_RACK_SIZE] = [0.985, 0.66];
const onRack = (x, z, more = {}) => ({ at: [x, ON_RACK, z], size: ON_RACK_SIZE, knees: 0.5, isOnRoof: true, ...more });
const ASTRIDE = { knees: 1.2, apart: 0.5 };
const behind = (z, size) => ({ at: [0, PILLION.y + 0.02 - HIPS * size, z], size, ...ASTRIDE });
const onNose = (x, z) => ({ at: [BASKET.x + x, 0.745 - HIPS * 0.62, z], size: 0.62, knees: 0.9 });

// Two wheels that do the work, one that stands on a ski, and a basket for whoever talks most.
export const KYLGKORV = {
  id: 'külgkorv',
  name: 'Külgkorv',
  english: 'The Sidecar',
  coachwork: SIDECAR_COACHWORK,
  room: { back: -0.3, up: -0.2, roof: -0.2, ahead: 0 },
  garage: { view: 'car', forward: 0, lamps: 1, sheet: { beyond: 0.25, props: [] } },
  pipe: { x: -0.172, y: 0.262, z: -1.02 },
  seats: {
    driver: 0, dog: BASKET.x, ...SEATED, perch: -0.165, leansOut: 0.35, astride: true, basket: { x: BASKET.x, head: 1.06, z: -0.34 }, guest: [0, PILLION.y - HIPS, PILLION.z], guestLegs: ASTRIDE,
    company: [behind(PILLION.z + 0.06, 0.72), behind(PILLION.z - 0.20, 0.66), onNose(0, 0.30), onRack(0.215, -0.10), onRack(-0.215, -0.10, { turn: -Math.PI / 2 }), onRack(0.215, -0.46, { turn: Math.PI }), onRack(-0.215, -0.46, { turn: Math.PI })],
  },
  key: { opens: ({ album }) => album.found.has('one ski'), clue: ['Rannas istub keegi mootorrattal, mis ei sõida. Üks suusk on puudu.', 'Somebody at the beach sits on a motorcycle that goes nowhere. It is one ski short.'] },
  dynamics: new Dynamics({ drive: REAR_DRIVE, stance: SIDECAR_STANCE, mass: 420, balance: 0.33, wheelbase: SIDECAR_STANCE.wheelbase, height: 0.66, aside: 0.23, clearance: 0.125, wheels: { radius: 0.34, width: 0.105 }, pull: 1700, power: 20000, topSpeed: 24, swing: 1.0, tyres: { front: 1.06, rear: 1.12 }, steering: 5.5, softness: 0.7, brakes: 0.75 }),
  advice: ['Gaasiga veab paremale, piduriga vasakule. Muri istub õiges kohas.', 'It pulls right on the throttle and left on the brake. Muri is on the correct side.'],
  voice: { pitch: 0.58, brightness: 0.9, loudness: 1.1, horn: [330, 247] },
  about: ['Kolm ratast, kaks istet ja üks suusk.', 'Three wheels, two seats and one ski.'],
  paints: [0x2f6b62, 0x23406e, 0x5d2a24, 0xb98a2c, 0x7c8488, 0x24262a],
  wheels: 'wiredInChains',
  frontWheels: 'wired',
  besideWheel: 'wired',
  lamps: { x: 0, y: LAMP.y, halfWidth: LAMP.radius, halfHeight: LAMP.radius },
  tailLamps: { x: TAIL_LAMP.x, y: TAIL_LAMP.y },
  plate: { text: 'KIHNU 3', rear: { y: 0.530, out: 0.010, size: 0.62 } },
  shape: new SidecarShape(),
};
