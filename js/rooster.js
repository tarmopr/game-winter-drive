import { Hen } from './cargo.js';
import { Figure, ellipsoid, mix3, step01, taperedCapsule, blend, v3 } from './sculpt.js';

const PLUMAGE = { feathers: [0.150, 0.040, 0.016], hackles: [0.600, 0.270, 0.045], tail: [0.012, 0.035, 0.030] };
const GREEN_BLACK = [0.008, 0.050, 0.040];
const COMB = [0.66, 0.020, 0.016];
const CAPE = [0.62, 0.30, 0.05];
const SIZE = 1.3;
const SICKLES = [[0, 0.330, 0.130], [0.045, 0.265, 0.185], [-0.045, 0.255, 0.190], [0.075, 0.170, 0.200], [-0.075, 0.160, 0.205]];
const SPIKES = [[0.168, 0.418, 0.016], [0.150, 0.436, 0.021], [0.128, 0.444, 0.023], [0.106, 0.436, 0.021], [0.088, 0.420, 0.015]];
const TUCKED = 1.35;
const CROWS = { takesBreath: 0.25, lasts: 1.55 };

// Up, over and down again, each a little longer than it has any use for.
function sickle([aside, up, back]) {
  const root = v3(aside * 0.5, 0.300, -0.135);
  const top = v3(aside * 1.4, 0.300 + up * 0.75, -0.150 - back * 0.55);
  const tip = v3(aside * 2.1, 0.300 + up * 0.30, -0.170 - back * 1.35);
  const over = top.clone().add(v3(aside * 0.3, 0.02, -back * 0.45));
  return blend(0.02, taperedCapsule(root, top, 0.010, 0.013), taperedCapsule(top, over, 0.013, 0.012), taperedCapsule(over, tip, 0.012, 0.003));
}

// What he has and the hens have not.
function finery() {
  const figure = new Figure();
  for (const [aside, up, back] of SICKLES) {
    const feather = sickle([aside, up, back]);
    figure.sculpt(v3(aside * 1.4, 0.300 + up * 0.55, -0.160 - back * 0.5), (p) => feather(p), (p) => mix3(GREEN_BLACK, [0.05, 0.02, 0.07], step01(0.40, 0.56, p.y)), { across: 14, down: 26, reach: 0.5 });
  }
  for (const [z, y, tall] of SPIKES) figure.sculpt(v3(0, y, z), ellipsoid(0, y, z, 0.0075, tall, 0.0105), COMB, { across: 10, down: 10, reach: 0.1 });
  const crest = ellipsoid(0, 0.408, 0.130, 0.0085, 0.020, 0.046);
  figure.sculpt(v3(0, 0.408, 0.130), crest, COMB, { across: 16, down: 12, reach: 0.1 });
  for (const s of [-1, 1]) figure.sculpt(v3(s * 0.011, 0.322, 0.168), ellipsoid(s * 0.011, 0.322, 0.168, 0.008, 0.030, 0.012), COMB, { across: 10, down: 10, reach: 0.1 });
  const cape = blend(0.04, taperedCapsule(v3(0, 0.345, 0.122), v3(0, 0.255, 0.070), 0.042, 0.084), ellipsoid(0, 0.245, 0.055, 0.092, 0.060, 0.086));
  const ragged = (p) => 0.228 + 0.016 * Math.abs(Math.sin(Math.atan2(p.x, p.z) * 12));
  return figure.sculpt(v3(0, 0.300, 0.090), (p) => Math.max(cape(p), ragged(p) - p.y), (p) => mix3(CAPE, PLUMAGE.feathers, 0.55 * step01(0.285, 0.235, p.y) + 0.25 * Math.abs(Math.sin(Math.atan2(p.x, p.z) * 20))), { across: 48, down: 26, reach: 0.3 });
}

// The rooster of Mäe. He keeps his own counsel, and his own time.
export class Rooster {
  constructor(parent, plumage) {
    this.bird = new Hen(parent, { breed: PLUMAGE, plumage });
    this.bird.body.add(finery().build(plumage));
    this.root = this.bird.root;
    this.root.scale.setScalar(SIZE);
    this.clock = Math.random() * 9;
    this.crowsSince = Infinity;
  }

  set visible(isShown) {
    this.root.visible = isShown;
  }

  crow() {
    this.crowsSince = 0;
  }

  // flapping: from 0 to 1.
  sit(dt, { x, y, z, heading, flapping = 0 }) {
    this.clock += dt;
    this.crowsSince += dt;
    const { takesBreath, lasts } = CROWS;
    const stretched = step01(0, takesBreath, this.crowsSince) * step01(lasts, lasts - 0.35, this.crowsSince);
    const glance = Math.sin(this.clock * 0.9) > 0.55 ? 0.35 : 0;
    this.bird.pose({ x, y, z, heading: heading + glance * (1 - stretched), stride: this.clock * 15, pace: 0, flapping: Math.max(flapping, 0.35 * stretched), pecking: 0 });
    this.bird.body.rotation.x = -0.42 * stretched + 0.05 * Math.sin(this.clock * 2.3);
    for (const { pivot } of this.bird.legs) pivot.rotation.x = TUCKED * step01(0.6, 1, flapping);
  }
}
