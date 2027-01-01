import { SALOON } from './carBody.js';
import { SIGULI } from './carSiguli.js';
import { MOSSU, SAPAKAS } from './carSedans.js';
import { TAATSUN, SIRJE, KART } from './carEighties.js';
import { SIMMAN } from './carBandVan.js';
import { METSIS } from './carMetsis.js';
import { ESIMEES } from './carEsimees.js';
import { MULL } from './carMull.js';
import { VIUH } from './carViuh.js';
import { KAHLAJA } from './carKahlaja.js';
import { PAASIK } from './carPaasik.js';
import { JONNIPUNN } from './carJonnipunn.js';
import { KOLHOOSNIK } from './carKolhoosnik.js';
import { KYLGKORV } from './carKulgkorv.js';
import { EILNE } from './carEilne.js';
import { KOLMAS } from './carKolmas.js';

const [INSIDE, ON_ROOF] = [-0.455, 0.985];

// What a car is like when its own entry says nothing else.
const ORDINARY = {
  coachwork: SALOON,
  room: { back: 0, up: 0, roof: 0, ahead: 0 },
  garage: { view: 'car', forward: 0, lamps: 1, sheet: { beyond: 0.30, props: [] } },
  pipe: { x: -0.42, y: 0.24 },
  seats: {
    driver: 0.32, dog: -0.31, lift: 0, ahead: 0, guest: [0, -0.60, -0.64],
    // The last pair looks back at whoever follows the car.
    company: [
      { at: [0.335, INSIDE, -0.63], size: 0.84 },
      { at: [-0.335, INSIDE, -0.63], size: 0.84 },
      { at: [0, INSIDE + 0.03, -0.60], size: 0.80 },
      { at: [0.195, ON_ROOF, -0.06], size: 0.66, knees: 0.5, isOnRoof: true },
      { at: [-0.195, ON_ROOF, -0.06], size: 0.66, knees: 0.5, isOnRoof: true },
      { at: [0.195, ON_ROOF, -0.40], size: 0.66, turn: Math.PI, knees: 0.5, isOnRoof: true },
      { at: [-0.195, ON_ROOF, -0.40], size: 0.66, turn: Math.PI, knees: 0.5, isOnRoof: true },
    ],
  },
};

export const CARS = [SIGULI, MOSSU, SAPAKAS, TAATSUN, SIRJE, SIMMAN, METSIS, KART, MULL, ESIMEES, VIUH, KAHLAJA, PAASIK, JONNIPUNN, KOLHOOSNIK, KYLGKORV, EILNE, KOLMAS].map((car) => ({ ...ORDINARY, ...car }));
