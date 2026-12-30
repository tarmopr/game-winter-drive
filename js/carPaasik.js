import { BusShape } from './busShape.js';
import { BENCHES, BUS_COACHWORK, CAB, placeOnBench } from './busCoach.js';
import { BUS_STANCE } from './stance.js';
import { Dynamics, REAR_DRIVE } from './carDynamics.js';

// Bench and seat, in the order in which people get on. The first two benches belong to Arvo and Heino.
const COMPANY = [[6, 0], [2, 0], [7, 0], [3, 0], [4, 0], [6, 1], [2, 1]];
const NEIGHBOUR = 0.9;

// The spare bus key hangs where nobody would steal it: on whoever is patient enough.
export const PAASIK = {
  id: 'paasik',
  name: 'Paasik',
  english: 'Old Limestone',
  coachwork: BUS_COACHWORK,
  room: { back: 4.0, up: 1.6, roof: 1.25, ahead: 2.3 },
  garage: { view: 'bus', forward: 0.9, lamps: 0.45, sheet: { beyond: 0.55, props: [-1, 1].map((side) => [side * 1.31, 2.12, 3.30]) } },
  pipe: { x: 0.70, y: 0.33 },
  seats: { driver: CAB.driver, dog: CAB.conductor, lift: 0.66, ahead: 2.40, legroom: 0.44, guest: placeOnBench(BENCHES[5], 0, 1), company: COMPANY.map(([bench, seat]) => ({ at: placeOnBench(BENCHES[bench], seat, NEIGHBOUR), size: NEIGHBOUR, knees: 1.42 })) },
  key: { opens: ({ album }) => album.found.has('spare key'), clue: ['Varuvõtme saab see, kes oskab bussi oodata.', 'The spare key goes to somebody who knows how to wait for a bus.'] },
  dynamics: new Dynamics({ drive: REAR_DRIVE, mass: 4000, balance: 0.42, wheelbase: BUS_STANCE.wheelbase, height: 0.95, clearance: 0.21, wheels: { radius: 0.45, width: 0.22 }, pull: 8200, power: 51750, topSpeed: 17.5, swing: 1.25, softness: 1.15, steering: 4.4, brakes: 0.8, tyres: { front: 1.0, rear: 1.12 }, stance: BUS_STANCE }),
  advice: ['Arvo: „Buss ei pidurda. Buss kavatseb peatuda.“', '“A bus does not brake. A bus makes plans to stop.”'],
  voice: { pitch: 0.6, brightness: 0.75, loudness: 1.15, horn: [233, 294] },
  about: ['Maakonnaliin 94. Seitse meetrit kannatlikkust.', 'County line 94. Seven metres of patience.'],
  paints: [0xb8781f, 0x8f2318, 0x2a5a86, 0x35603c, 0x6b7378, 0x2b2d31],
  wheels: 'lorry',
  lamps: { x: 0.70, y: 0.665, halfWidth: 0.088, halfHeight: 0.088, apart: 0.105 },
  tailLamps: { x: 0.99, y: 0.985 },
  plate: { text: '094 BUS', front: { y: 0.495, out: 0.095 }, rear: { y: 0.70, out: 0.012 } },
  shape: new BusShape(),
};
