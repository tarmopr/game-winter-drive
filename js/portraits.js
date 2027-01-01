import * as THREE from 'three';
import { valueNoise } from './util.js';
import { ear } from './occupants.js';
import { Figure, v3, ellipsoid, taperedCapsule, blend, mix3, step01 } from './sculpt.js';

const PUPIL = [0.006, 0.005, 0.005];
const EYE_WHITE = [0.60, 0.57, 0.54];
const LASHES = [0.030, 0.018, 0.013];
const MOUTH_INSIDE = [0.055, 0.012, 0.012];
const EYE = v3(0.0285, 0.010, 0);
const NOSE_TIP = -0.018;
const MOUTH_Y = -0.0485;
const SHUT = 0.02;
// Far enough to be seen in a beard.
const SINGS_FORWARD = 2.4;

const mixed = (a, b, t) => a + (b - a) * t;
const bristles = (p, fineness) => valueNoise(p.x * fineness + 40, p.y * fineness * 0.6 + p.z * fineness * 0.8 + 40);

function skull({ width = 1, jaw = 1, nose = 1, cheeks = 0 }) {
  const w = width;
  return blend(0.022,
    ellipsoid(0, 0.016, -0.010, 0.0755 * w, 0.096, 0.090),
    ellipsoid(0, -0.056, 0.020, 0.0565 * w * jaw, 0.052, 0.060),
    ellipsoid(0.034 * w, -0.020, 0.052, 0.026 + cheeks * 0.008, 0.024 + cheeks * 0.005, 0.026 + cheeks * 0.006),
    ellipsoid(-0.034 * w, -0.020, 0.052, 0.026 + cheeks * 0.008, 0.024 + cheeks * 0.005, 0.026 + cheeks * 0.006),
    ellipsoid(0, 0.030, 0.066, 0.046 * w, 0.010, 0.015),
    ellipsoid(0, -0.082, 0.056, 0.020 * jaw, 0.014, 0.022),
    taperedCapsule(v3(0, 0.016, 0.079), v3(0, NOSE_TIP, 0.096 + nose * 0.006), 0.0075, 0.0075 * nose + 0.0030),
    ellipsoid(0.0105 * nose, -0.021, 0.0865, 0.0068 * nose, 0.0062, 0.0085),
    ellipsoid(-0.0105 * nose, -0.021, 0.0865, 0.0068 * nose, 0.0062, 0.0085));
}

// How far hair covers the head at a point, and how thick it lies there.
const CUTS = {
  bald: () => ({ cover: 0, thick: 0 }),
  cropped: (p) => {
    const aside = Math.abs(p.x);
    const forehead = 0.075 - 0.046 * step01(0.030, 0.072, aside);
    const line = mixed(-0.034, forehead, step01(-0.030, 0.040, p.z));
    const cover = step01(line - 0.004, line + 0.013, p.y + 0.004 * bristles(p, 150));
    const fade = step01(-0.004, 0.056, p.y);
    return { cover: cover * (0.42 + 0.58 * fade), thick: cover * (0.0010 + 0.0085 * fade * fade), smooth: 0.75 };
  },
  thinning: (p) => {
    const cover = step01(0.020, -0.012, p.z) * step01(-0.055, -0.040, p.y) * step01(0.066, 0.050, p.y);
    return { cover, thick: cover * 0.010 };
  },
  // Short at the sides, long on top, combed up from the forehead and over to one side.
  swept: (p) => {
    const aside = Math.abs(p.x);
    const forehead = 0.073 - 0.040 * step01(0.036, 0.070, aside) + 0.05 * p.x;
    const line = mixed(-0.052, forehead, step01(-0.020, 0.046, p.z));
    const front = step01(-0.020, 0.046, p.z);
    // The colour begins below the volume, or the skin would be smeared up the front of the quiff.
    const roots = line - mixed(0.016, 0.005, front);
    const cover = step01(roots, line + 0.002, p.y + 0.0030 * bristles(p, 190));
    const onTop = step01(0.036, 0.080, p.y + 0.012 * step01(0.02, 0.07, p.z));
    const quiff = step01(-0.02, 0.060, p.z) * (0.60 + 0.45 * step01(-0.055, 0.035, p.x)) * step01(0.078, 0.046, aside);
    const rises = step01(line, line + 0.050, p.y);
    const locks = 0.0030 * Math.sin(p.x * 150 - p.z * 60 + 2.2 * Math.sin(p.z * 45)) * onTop;
    return { cover: cover * (0.80 + 0.20 * step01(-0.02, 0.040, p.y)), thick: cover * (0.0012 + rises * (onTop * (0.012 + 0.018 * quiff) + locks)), smooth: 0.90 };
  },
  tousled: (p) => {
    const line = mixed(-0.055, 0.058, step01(-0.020, 0.050, p.z));
    const cover = step01(line, line + 0.010, p.y);
    return { cover, thick: cover * (0.020 + 0.012 * bristles(p, 60)) };
  },
  // Set in curlers every other Friday. The colour begins below the volume here too.
  permed: (p) => {
    const line = mixed(-0.052, 0.054, step01(0.004, 0.062, p.z));
    const cover = step01(line - 0.012, line - 0.004, p.y + 0.003 * bristles(p, 190));
    const rises = step01(line, line + 0.034, p.y);
    const curls = Math.min(1, 1.5 * Math.abs(valueNoise(p.x * 58 + 9, p.y * 58 + p.z * 40 + 20)));
    return { cover, thick: rises * (0.017 + 0.011 * curls) + cover * 0.002, smooth: 0.94, shade: 0.50 + 0.80 * curls };
  },
  parted: (p) => {
    const line = mixed(-0.062, 0.062, step01(0.000, 0.055, p.z)) + 0.010 * Math.abs(p.x) / 0.05 * -step01(0.02, 0.06, p.z);
    const cover = step01(line, line + 0.008, p.y);
    const groove = 0.007 * step01(0.007, 0, Math.abs(p.x - 0.014)) * step01(0.02, 0.06, p.y);
    return { cover, thick: cover * 0.017 - groove * cover, smooth: 0.45 };
  },
};

const mouthDistance = (p) => Math.hypot(p.x / 0.023, (p.y - MOUTH_Y) / 0.0075);
const WHISKERS = {
  none: () => ({ cover: 0, thick: 0 }),
  trimmed: (p) => {
    const cheekLine = mixed(-0.0345, 0.004, step01(0.030, 0.074, Math.abs(p.x)));
    const cover = step01(cheekLine + 0.007, cheekLine - 0.007, p.y) * step01(-0.012, 0.012, p.z) * step01(0.95, 1.35, mouthDistance(p));
    return { cover: cover * (0.52 + 0.30 * step01(0.055, 0.030, Math.abs(p.x))), thick: cover * 0.0026 };
  },
  full: (p) => {
    const cheekLine = mixed(-0.0335, 0.004, step01(0.026, 0.074, Math.abs(p.x)));
    const cover = step01(cheekLine + 0.006, cheekLine - 0.004, p.y) * step01(-0.020, 0.005, p.z) * step01(0.95, 1.30, mouthDistance(p));
    return { cover, thick: cover * (0.011 + 0.012 * step01(-0.04, -0.09, p.y)) };
  },
  bushy: (p) => {
    const aside = Math.abs(p.x);
    const cheekLine = mixed(-0.0325, -0.020, step01(0.022, 0.058, aside)) + 0.034 * step01(0.062, 0.072, aside);
    const behind = mixed(0.004, 0.018, step01(-0.045, -0.010, p.y));
    const cover = step01(cheekLine + 0.008, cheekLine - 0.006, p.y + 0.0025 * bristles(p, 190)) * step01(behind - 0.018, behind, p.z) * step01(0.84, 1.04, mouthDistance(p));
    const lip = step01(0.011, 0.003, Math.abs(p.y + 0.0365 + aside * 0.20)) * step01(0.038, 0.026, aside);
    return { cover, thick: cover * (0.0035 + 0.0065 * lip + 0.024 * step01(-0.042, -0.088, p.y) * (1 - 0.45 * step01(0.03, 0.06, aside))) };
  },
  moustache: (p) => {
    const line = -0.0385 - Math.abs(p.x) * 0.22;
    const cover = step01(0.038, 0.030, Math.abs(p.x)) * step01(0.0085, 0.006, Math.abs(p.y - line)) * step01(0.05, 0.06, p.z);
    return { cover, thick: cover * 0.0105 };
  },
};

function frontOf(shape, x, y) {
  let z = 0.16;
  for (let i = 0; i < 40; i++) z -= shape(v3(x, y, z)) * 0.8;
  return z;
}

const SORE = [0.58, 0.075, 0.055];
const SOOT = [0.0045, 0.0050, 0.0062];

const smudge = (p, x, y, reach) => step01(1, 0.25, Math.hypot((p.x - x) / reach, (p.y - y) / (reach * 0.62)));
const alongLip = (p, line, thick, half) => {
  const u = Math.abs(p.x) / half;
  return step01(1.15, 0.55, Math.abs(p.y - line(u)) / (thick * Math.sqrt(Math.max(0.02, 1 - u ** 3)))) * step01(1.05, 0.85, u);
};

// Where a sooty thumb has been, from 0 to 1 at each point of a face.
const SOOT_MARKS = {
  moustache: (p) => Math.max(alongLip(p, (u) => -0.0340 - 0.0070 * Math.sin(Math.PI * Math.min(1, u * 1.15)) + 0.014 * step01(0.62, 1, u), 0.0082, 0.043), 0.65 * smudge(p, 0.046, -0.012, 0.012)),
  ownMoustache: (p) => Math.max(alongLip(p, (u) => -0.0385 - 0.0085 * u, 0.0120, 0.042), 0.6 * smudge(p, -0.050, -0.022, 0.013)),
  kiln: (p) => Math.max(0.95 * smudge(p, 0.026, 0.052, 0.040), smudge(p, -0.046, -0.006, 0.036), 0.9 * smudge(p, 0.052, -0.016, 0.032), 0.8 * smudge(p, -0.030, 0.056, 0.030), 0.95 * smudge(p, 0.006, NOSE_TIP + 0.006, 0.019)),
  nose: (p) => Math.max(step01(0.0290, 0.0150, Math.hypot(p.x * 0.9, p.y - NOSE_TIP, (p.z - 0.100) * 0.8)), 0.75 * smudge(p, 0.028, -0.0175, 0.022)),
};

const coveredWith = (mark, p) => {
  const rubbed = SOOT_MARKS[mark](p);
  return rubbed && 0.975 * step01(0.12, 0.62, rubbed + 0.34 * (bristles(p, 240) - 0.5));
};

// Rubs soot into the colours of a face, and gives back what washes it off.
export function blacken({ attributes: { position, color } }, mark) {
  const clean = color.array.slice();
  const p = v3(0, 0, 0);
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    if (p.z < 0.02) continue;
    const covered = coveredWith(mark, p);
    if (!covered) continue;
    color.setXYZ(i, ...mix3([color.getX(i), color.getY(i), color.getZ(i)], SOOT, covered));
  }
  color.needsUpdate = true;
  return () => {
    color.array.set(clean);
    color.needsUpdate = true;
  };
}

// A face to be looked at from across a table. The coarser faces in occupants.js do for the road.
export function portrait(figure, { skin, hair, cut = 'cropped', whiskers = 'none', whiskerColor = hair, iris = [0.10, 0.16, 0.20], lips = [0.40, 0.125, 0.105], blush = 0.25, brow = hair, browWeight = 1, browLift = 0, browCalm = 0, smile = 1, coldNose = 0, sooty = null, ...build }) {
  const face = skull(build);
  const rosy = mix3(skin, [0.50, 0.12, 0.08], blush);
  const surface = (p) => {
    const { thick, smooth = 0 } = CUTS[cut](p);
    return face(p) - thick * (1 - (1 - smooth) * (0.28 - 0.45 * bristles(p, 210))) - WHISKERS[whiskers](p).thick * (0.72 + 0.45 * bristles(p, 260));
  };
  const colorAt = (p) => {
    const cheek = Math.exp(-((Math.abs(p.x) - 0.040) ** 2 + (p.y + 0.018) ** 2) / 0.00045) * step01(0.02, 0.05, p.z);
    const nosy = Math.exp(-(p.x ** 2 + (p.y - NOSE_TIP) ** 2) / 0.00016) * step01(0.085, 0.095, p.z);
    const tone = 0.90 + 0.20 * bristles(p, 330);
    const runny = coldNose * step01(0.030, 0.012, Math.hypot(p.x, (p.y - NOSE_TIP) * 0.8, (p.z - 0.098) * 0.9)) * step01(0.074, 0.086, p.z);
    const flesh = mix3(mix3(skin, rosy, Math.min(1, cheek + nosy * 0.8)), SORE, runny);
    const bearded = mix3(flesh, whiskerColor.map((c) => c * tone), WHISKERS[whiskers](p).cover);
    const { cover, shade = 1 } = CUTS[cut](p);
    const washed = mix3(bearded, hair.map((c) => c * tone * shade), cover);
    return sooty && p.z > 0.02 ? mix3(washed, SOOT, 0.80 * coveredWith(sooty, p)) : washed;
  };
  figure.sculpt(v3(0, 0, 0), surface, colorAt, { across: 132, down: 96 });

  for (const s of [-1, 1]) {
    ear(figure, s, skin, build.width);
    const z = frontOf(face, s * EYE.x, EYE.y) - 0.0052;
    const eye = v3(s * EYE.x, EYE.y, z);
    const gaze = (p) => Math.hypot(p.x - eye.x + s * 0.0008, p.y - eye.y);
    figure.sculpt(eye, ellipsoid(eye.x, eye.y, eye.z, 0.0118, 0.0074, 0.0092), (p) => (gaze(p) < 0.0024 ? PUPIL : gaze(p) < 0.0052 ? iris : EYE_WHITE), { across: 40, down: 30 });
    figure.sculpt(eye.clone().add(v3(0.0014, 0.0024, 0.0090)), ellipsoid(eye.x + 0.0014, eye.y + 0.0024, eye.z + 0.0090, 0.0011, 0.0011, 0.0008), [1.3, 1.25, 1.2], { across: 8, down: 6 });
    const lid = blend(0.004,
      taperedCapsule(eye.clone().add(v3(-s * 0.0115, 0.0010, 0.0050)), eye.clone().add(v3(0, 0.0070, 0.0072)), 0.0022, 0.0030),
      taperedCapsule(eye.clone().add(v3(0, 0.0070, 0.0072)), eye.clone().add(v3(s * 0.0125, 0.0012, 0.0020)), 0.0030, 0.0022));
    figure.sculpt(eye.clone().add(v3(0, 0.0055, 0.0062)), lid, (p) => mix3(skin.map((c) => c * 0.80), LASHES, step01(0.0066, 0.0052, p.y - eye.y) * step01(0.004, 0.008, p.z - eye.z)), { across: 34, down: 16 });

    const at = (x, y) => v3(s * x, y, frontOf(face, s * x, y) - 0.0020 * Math.max(0, browWeight - 1));
    const [from, top, to] = [at(0.0130, 0.0285 + browLift + browCalm), at(0.031, 0.0325 + browLift), at(0.0475, 0.0262)];
    const arch = blend(0.004, taperedCapsule(from, top, 0.0036 * browWeight, 0.0034 * browWeight), taperedCapsule(top, to, 0.0034 * browWeight, 0.0014));
    figure.sculpt(top.clone().add(v3(-s * 0.004, -0.002, 0)), (p) => arch(p) - 0.0011 * bristles(p, 420), brow, { across: 44, down: 20 });
  }

  const corner = 0.0225;
  const lip = (x, y, lift) => v3(x, y, frontOf(face, x, y) + lift);
  const [left, right] = [-1, 1].map((s) => lip(s * corner, MOUTH_Y + 0.0038 * smile, -0.0010));
  const upper = lip(0, MOUTH_Y + 0.0012 - 0.0008 * smile, 0.0002);
  const lower = lip(0, MOUTH_Y - 0.0042 - 0.0010 * smile, 0);
  const mouth = blend(0.0025, taperedCapsule(left, upper, 0.0014, 0.0030), taperedCapsule(right, upper, 0.0014, 0.0030), taperedCapsule(left, lower, 0.0012, 0.0036), taperedCapsule(right, lower, 0.0012, 0.0036));
  const seam = (p) => step01(0.0015, 0.0004, Math.abs(p.y - (MOUTH_Y - 0.0016 + 0.0045 * smile * (p.x / corner) ** 2)));
  return figure.sculpt(lip(0, MOUTH_Y - 0.0014, 0), mouth, (p) => mix3(lips, MOUTH_INSIDE, seam(p) * 0.8), { across: 56, down: 34 });
}

// The parts of a face that move: lids that blink and a mouth that opens.
export class Expression {
  constructor(head, material, looks) {
    const face = skull(looks);
    const lids = new Figure();
    for (const s of [-1, 1]) {
      const z = frontOf(face, s * EYE.x, EYE.y) - 0.0052;
      lids.sculpt(v3(s * EYE.x, EYE.y, z), ellipsoid(s * EYE.x, EYE.y, z, 0.0126, 0.0084, 0.0101), (p) => mix3(looks.skin.map((c) => c * 0.86), LASHES, step01(-0.0052, -0.0066, p.y - EYE.y)), { across: 24, down: 18 });
    }
    this.lids = lids.build(material);
    const z = frontOf(face, 0, MOUTH_Y - 0.0015) + 0.0012;
    this.mouth = new Figure().sculpt(v3(0, 0, 0), ellipsoid(0, 0, 0, 0.0125, 0.0066, 0.0034), MOUTH_INSIDE, { across: 26, down: 16 }).build(material);
    this.mouth.position.set(0, MOUTH_Y - 0.0018, z);
    head.add(this.lids, this.mouth);
    this.clock = Math.random() * 5;
    this.blinksAt = 1 + Math.random() * 3;
    this.isTalking = false;
    this.sung = this.width = 0;
    this.isRapt = false;
    this.lids.visible = this.mouth.visible = false;
  }

  // openness: how far the mouth is open, from 0 to 1. width: round for an o, broad for an i. Whoever is rapt sings with their eyes shut.
  sing(openness, width, isRapt) {
    Object.assign(this, { sung: openness, width, isRapt });
  }

  update(dt) {
    this.clock += dt;
    if (this.clock > this.blinksAt + 0.13) this.blinksAt = this.clock + 2 + Math.random() * 3.6;
    this.lids.visible = this.isRapt || this.clock > this.blinksAt;
    if (this.sung > SHUT) {
      this.mouth.visible = true;
      this.mouth.scale.set(0.75 + 0.6 * this.width, 0.5 + 3 * this.sung, SINGS_FORWARD);
      return;
    }
    const syllable = Math.max(0, Math.sin(this.clock * 15) * 0.6 + Math.sin(this.clock * 23.7) * 0.5);
    this.mouth.visible = this.isTalking && syllable > 0.12;
    this.mouth.scale.set(1 - 0.25 * syllable, 0.25 + 0.9 * syllable, 1);
  }
}
