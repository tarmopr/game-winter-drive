import { clamp, lerp, smoothLine } from './util.js';
import { paced, v3 } from './partMesh.js';
import { SIDECAR_STANCE } from './stance.js';

const [FRONT_AXLE, REAR_AXLE] = SIDECAR_STANCE.axles;
export const { beside: BESIDE } = SIDECAR_STANCE;
export const WHEEL = { radius: 0.34, width: 0.105 };
// The hubs, as high as everything on the coach is drawn.
export const HUB_Y = 0.385;
// The fork turns about a line that leans back from the front hub.
const RAKE = 0.464;
export const STEERS_ABOUT = v3(0, Math.cos(RAKE), -Math.sin(RAKE));
export const onFork = (up, ahead = 0, aside = 0) => v3(aside, HUB_Y + up * STEERS_ABOUT.y + ahead * Math.sin(RAKE), FRONT_AXLE + up * STEERS_ABOUT.z + ahead * Math.cos(RAKE));
export const STEM = onFork(0.665);
// Where a grip is, seen from the top of the stem, and how far the bar is bent back there.
export const BARS = { half: 0.335, back: 0.285, up: 0.060, sweep: 0.587 };
const GRIPS_AT = { y: STEM.y + BARS.up, z: STEM.z - BARS.back };
// Where the saddle has everybody, for whoever thinks in seats.
export const SEATED = { lift: 0.185, ahead: -0.240 };

// Whatever is held on the bars goes round on a circle about the stem, just as hands do on a steering wheel.
function roundTheStem({ half, back, up }) {
  const held = v3(0, up, -back);
  const above = held.dot(STEERS_ABOUT);
  const below = Math.sqrt(held.lengthSq() - above ** 2);
  const middle = STEM.clone().addScaledVector(STEERS_ABOUT, above);
  return { y: middle.y - SEATED.lift, z: middle.z - SEATED.ahead, radius: Math.hypot(half, below), apart: Math.PI - Math.atan2(half, below) };
}

const NEARER_THE_STEM = { half: 0.235, back: 0.175, up: 0.080 };

export const barsAsWheel = () => ({ x: 0, tilt: Math.PI / 2 - RAKE, sweep: BARS.sweep, ...roundTheStem(BARS), paws: { ...roundTheStem(NEARER_THE_STEM), turn: 1 } });

export const BASKET = { x: -0.72, front: 0.68, rear: -1.02, roundness: 2.7 };
// From the tail to the tip of the nose: how wide the basket is, how low and how high.
const HALF_WIDTHS = [[-1.02, 0.090], [-0.97, 0.165], [-0.82, 0.232], [-0.50, 0.276], [-0.20, 0.285], [0.08, 0.268], [0.30, 0.215], [0.50, 0.130], [0.62, 0.062], [0.68, 0.010]];
const KEELS = [[-1.02, 0.500], [-0.95, 0.400], [-0.76, 0.318], [-0.40, 0.292], [0.00, 0.296], [0.25, 0.345], [0.46, 0.440], [0.60, 0.535], [0.68, 0.595]];
const DECKS = [[-1.02, 0.620], [-0.95, 0.715], [-0.80, 0.780], [-0.62, 0.805], [-0.30, 0.770], [0.02, 0.752], [0.20, 0.748], [0.42, 0.715], [0.58, 0.662], [0.68, 0.605]];
const WAIST = 0.52;
export const OPENING = { middle: -0.265, half: 0.335, wide: 0.212, squareness: 2.6, above: 0.60 };
export const SCREEN = { z: 0.085, half: 0.200, height: 0.205, leans: 0.42, bends: 1.5 };
export const TANK = { rear: -0.030, front: 0.415 };
const TANK_WIDTHS = [[-0.030, 0.062], [0.06, 0.104], [0.18, 0.136], [0.30, 0.140], [0.37, 0.112], [0.415, 0.030]];
const TANK_TOPS = [[-0.030, 0.812], [0.06, 0.868], [0.18, 0.908], [0.28, 0.918], [0.37, 0.900], [0.415, 0.850]];
const TANK_FEET = [[-0.030, 0.765], [0.10, 0.742], [0.30, 0.760], [0.415, 0.825]];
export const SADDLE = { z: -0.285, y: 0.800 };
export const PILLION = { z: -0.660, y: 0.842 };
export const FENDER = { over: 0.052, half: 0.082 };
export const LUGGAGE = { floor: 0.905, back: -0.780, half: 0.42 };
const SLATS_ABOVE_ROOF = 0.127;
const GARLAND_POINTS = 49;
const glsl = (value) => value.toFixed(4);

export const basketHalf = (z) => smoothLine(HALF_WIDTHS, z);
export const basketKeel = (z) => smoothLine(KEELS, z);
export const basketDeck = (z) => smoothLine(DECKS, z);
export const tankHalf = (z) => smoothLine(TANK_WIDTHS, z);
export const tankTop = (z) => smoothLine(TANK_TOPS, z);
export const tankFoot = (z) => smoothLine(TANK_FEET, z);

const rounded = (value, roundness) => Math.sign(value) * Math.abs(value) ** (2 / roundness);

// How wide the hole for the passenger is.
export function openingHalf(z) {
  const along = Math.abs(z - OPENING.middle) / OPENING.half;
  return along < 1 ? OPENING.wide * (1 - along ** OPENING.squareness) ** (1 / OPENING.squareness) : 0;
}

// A motorcycle on the middle line, and a basket that hangs out to the right of it.
export class SidecarShape {
  nose = FRONT_AXLE + WHEEL.radius + 0.01;
  tail = REAR_AXLE - WHEEL.radius - 0.05;
  // Where the lid, the bonnet and the luggage are.
  aside = BASKET.x;
  steersAbout = STEERS_ABOUT;
  goodsAt = -0.830;
  plan = { halfWidth: 0.800, offCentre: -0.450 };
  deck = { rounding: 0.05 };
  cabin = { front: 0.10, rear: -0.60, roof: LUGGAGE.floor - SLATS_ABOVE_ROOF, halfWidths: [0.24, 0.24] };
  // On the edge of the windscreen, in front of whoever would look good in them.
  crown = { y: basketDeck(SCREEN.z) + 0.130, z: SCREEN.z - 0.102, half: 0.100 };
  perchAt = 0.33;
  // Hung on the end of the rack, with a view of the road behind.
  benchAt = { y: LUGGAGE.floor - 0.10, z: LUGGAGE.back - 0.82, turn: Math.PI };
  redNoseAt = { y: 0.604, z: 0.690 };
  wreathAt = { y: 0.590, z: 0.500, lean: -0.24 };
  luggageBack = LUGGAGE.back;
  bonnet = { from: 0.16, to: 0.56 };
  teaAt = { z: 0.27, snow: 0.004 };
  handOut = v3(0.52, 1.18, 0.10);
  eyes = { x: 0, height: 1.16, front: 0.42, rear: -1.10 };
  screen = {
    pivots: [0], reach: 0.18, frosts: 0.25,
    glass: { point: (across, up) => this.screenPoint(across, up), height: SCREEN.height, panes: [(share) => [-1, 1].map((side) => side * SCREEN.half * Math.sqrt(1 - 0.80 * share ** 3))] },
  };

  // Bent round whoever sits behind it, and leaning back.
  screenPoint(across, up) {
    const z = SCREEN.z - SCREEN.bends * across * across;
    return v3(BASKET.x + across, basketDeck(SCREEN.z) - 0.004 - 0.35 * across * across + up * Math.cos(SCREEN.leans), z - up * Math.sin(SCREEN.leans));
  }

  // Once round the basket: from the keel at 0 over the left side to the deck at a half, and down again on the right.
  basketSection(z, share) {
    const [half, keel, deck] = [basketHalf(z), basketKeel(z), basketDeck(z)];
    const waist = lerp(keel, deck, WAIST);
    const turn = share * Math.PI * 2;
    const [aside, up] = [Math.sin(turn), -Math.cos(turn)];
    return v3(BASKET.x + half * rounded(aside, BASKET.roundness), waist + (up < 0 ? waist - keel : deck - waist) * rounded(up, up < 0 ? 2.3 : BASKET.roundness), z);
  }

  // How high the skin of the basket is, a little way off its middle.
  basketSkin(z, across) {
    const [half, keel, deck] = [basketHalf(z), basketKeel(z), basketDeck(z)];
    const waist = lerp(keel, deck, WAIST);
    return waist + (deck - waist) * (1 - Math.min(1, Math.abs(across) / half) ** BASKET.roundness) ** (1 / BASKET.roundness);
  }

  // Half of the tank, from its foot at 0 to the middle of its top at 1.
  tankSection(z, share) {
    const [half, top, foot] = [tankHalf(z), tankTop(z), tankFoot(z)];
    const turn = share * Math.PI * 0.62 + Math.PI * 0.38;
    const waist = lerp(foot, top, 0.42);
    const up = -Math.cos(turn);
    return v3(half * rounded(Math.sin(turn), 2.4), waist + (up < 0 ? (waist - foot) * 2.7 : top - waist) * rounded(up, 2.2), z);
  }

  isOverBasket(x, z) {
    return z > BASKET.rear && z < BASKET.front && Math.abs(x - BASKET.x) < basketHalf(z);
  }

  deckPoint(z, k) {
    const { x, y } = this.basketSection(z, 0.5 - 0.155 * Math.min(1, Math.abs(k)));
    return v3(Math.sign(k) * (x - BASKET.x), y, z);
  }

  deckHeight(z) {
    return this.topAt(z);
  }

  topAt(z) {
    return basketDeck(clamp(z, BASKET.rear, BASKET.front));
  }

  // How high a mudguard reaches over a hub.
  overWheel(axle, z) {
    const reach = WHEEL.radius + FENDER.over;
    const away = Math.abs(z - axle);
    return away < reach ? HUB_Y + Math.sqrt(reach ** 2 - away ** 2) : 0;
  }

  heightOver(x, z) {
    if (Math.abs(z - GRIPS_AT.z) < 0.05 && Math.abs(x) < BARS.half + 0.05) return GRIPS_AT.y + 0.02;
    if (this.isOverBasket(x, z)) return basketDeck(z);
    if (Math.abs(x - BESIDE.x) < 0.10) return this.overWheel(BESIDE.z, z);
    if (Math.abs(x) > 0.15) return 0;
    if (z > TANK.rear && z < TANK.front) return tankTop(z);
    if (Math.abs(z - SADDLE.z) < 0.16) return SADDLE.y;
    if (Math.abs(z - PILLION.z) < 0.15) return PILLION.y;
    return Math.max(this.overWheel(FRONT_AXLE, z), this.overWheel(REAR_AXLE, z));
  }

  // Measured from the middle of the whole thing, for whoever covers it up.
  sideX() {
    return this.plan.halfWidth;
  }

  // One string round the rim of the basket, and one along the motorcycle.
  get garlandLoops() {
    const rim = Array.from({ length: 24 }, (_, i) => {
      const turn = (i / 24) * Math.PI * 2;
      const z = lerp(BASKET.rear + 0.07, BASKET.front - 0.05, 0.5 + 0.5 * Math.cos(turn));
      const { x, y } = this.basketSection(z, Math.sin(turn) > 0 ? 0.36 : 0.64);
      return v3(x, y, z);
    });
    const along = [[0.10, 1.00, 0.46], [0.30, GRIPS_AT.y - 0.03, 0.25], [0.15, 0.80, 0.10], [0.15, 0.74, -0.28], [0.13, 0.78, -0.66], [0.10, 0.68, -1.04]];
    const machine = [...along, ...along.toReversed().map(([x, y, z]) => [-x, y, z])].map((p) => v3(...p));
    return [paced([...rim, rim[0]], GARLAND_POINTS), paced([...machine, machine[0]], GARLAND_POINTS)].map((loop) => loop.slice(0, -1));
  }

  get flagBands() {
    return [0.47, 0.61];
  }

  get saltGlsl() {
    return /* glsl */ `
salt = max(salt, smoothstep(0.56, 0.24, bodyAt.y + (film - 0.5) * 0.20) * (0.20 + 0.28 * speckle));
`;
  }

  // The hole one climbs into.
  get openingsGlsl() {
    const { middle, half, wide, squareness, above } = OPENING;
    return /* glsl */ `
if (bodyAt.y > ${glsl(above)} && pow(abs(bodyAt.x - (${glsl(BASKET.x)})) / ${glsl(wide)}, ${glsl(squareness)}) + pow(abs(bodyAt.z - (${glsl(middle)})) / ${glsl(half)}, ${glsl(squareness)}) < 1.0) discard;
`;
  }
}
