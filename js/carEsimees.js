import * as THREE from 'three';
import { clamp, lerp, smoothstep } from './util.js';
import { v3 } from './partMesh.js';
import { SALOON } from './carBody.js';
import { CarShape } from './carShape.js';
import { LONG_CAR_SOLID } from './carVolume.js';
import { Dynamics, REAR_DRIVE } from './carDynamics.js';
import { ESIMEES_STANCE } from './stance.js';
import { chromeBumper, roundLamps, doorHandles, doorMirrors, sideStrip, sillStrip, aerial, commonFittings } from './carFittings.js';

const at = (x, y, z) => new THREE.Matrix4().setPosition(x, y, z);
const roundedOutline = (halfWidth, halfHeight, radius) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sy], quarter) => Array.from({ length: 7 }, (_, i) => {
  const angle = (quarter + i / 6) * (Math.PI / 2);
  return new THREE.Vector2(sx * (halfWidth - radius) + Math.cos(angle) * radius, sy * (halfHeight - radius) + Math.sin(angle) * radius);
}));
const FIN = { from: -0.98, crest: 1.010, inside: 0.022, thick: 0.021 };
const LAMP_IN_FIN = { x: 0.795, y: 0.800, radius: 0.052, halfWidth: 0.068, foot: 0.592, reaches: 0.42 };
const EYEBROW = { behind: 0.34, ahead: 0.050, above: 0.010 };
const GRILLE = { y: 0.560, halfWidth: 0.600, halfHeight: 0.112, corner: 0.075, bars: 21, stands: 0.040 };
const RIBBON = 0.030;
// Where the strip along the side meets the wheel arches.
const ARCH_HALF_WIDTH = 0.262;
const [ON_ROOF, SITS] = [1.125, -0.420];

// Built for people who never drove themselves. Then the people went, and the car stayed for the weddings.
export const ESIMEES = {
  id: 'esimees',
  name: 'Esimees',
  english: 'The Chairman',
  coachwork: { ...SALOON, solid: LONG_CAR_SOLID },
  room: { back: 1.3, up: 0.25, roof: 0.15, ahead: 0.75 },
  garage: { view: 'long', forward: 0.10, lamps: 1, sheet: { beyond: 0.30, props: [] } },
  seats: {
    driver: 0.37, dog: -0.36, lift: 0.06, ahead: 0.26, guest: [0, -0.54, -1.13],
    company: [
      { at: [0.40, SITS, -1.13], size: 0.86 },
      { at: [-0.40, SITS, -1.13], size: 0.86 },
      { at: [0, SITS + 0.01, -1.11], size: 0.84 },
      { at: [0.24, SITS, -0.46], size: 0.80, turn: Math.PI },
      { at: [-0.24, SITS, -0.46], size: 0.80, turn: Math.PI },
      { at: [0.21, ON_ROOF, -0.10], size: 0.66, knees: 0.5, isOnRoof: true },
      { at: [-0.21, ON_ROOF, -0.10], size: 0.66, knees: 0.5, isOnRoof: true },
    ],
  },
  key: { opens: ({ album }) => album.found.has('beat rein'), clue: ['Must auto vajab kaht parkimiskohta. Selle omanik vajab õppetundi.', 'A black car needs two parking places. Its owner needs a lesson.'] },
  dynamics: new Dynamics({ drive: REAR_DRIVE, stance: ESIMEES_STANCE, mass: 2050, balance: 0.53, wheelbase: ESIMEES_STANCE.wheelbase, height: 0.62, clearance: 0.180, wheels: { radius: 0.350, width: 0.205 }, pull: 7600, power: 87750, topSpeed: 25, swing: 1.05, tyres: { front: 0.98, rear: 1.02 }, steering: 3.8, softness: 2.1, brakes: 0.76 }),
  advice: ['Kaks tonni ja kaheksa silindrit. Kurvi sõida nii, nagu veaksid suppi.', 'Two tonnes and eight cylinders. Take the bends as if you were carrying soup.'],
  voice: { pitch: 0.62, brightness: 0.70, loudness: 1.0, horn: [247, 311] },
  about: ['Vedas kunagi esimeest, siis pruute. Kumbki ei andnud jootraha.', 'It once drove the chairman, and later the brides. Neither of them ever tipped.'],
  paints: [0x08080a, 0x3b0a10, 0xc9bfa6],
  wheels: 'fullDisc',
  lamps: { x: 0.735, y: 0.735, halfWidth: 0.105, halfHeight: 0.105 },
  tailLamps: { x: LAMP_IN_FIN.x, y: LAMP_IN_FIN.y },
  plate: { text: '001 ESI', front: { y: 0.352, out: 0.180 }, rear: { y: 0.600, out: 0.0345 } },
  snowOn: [
    { on: 'roof', from: -1.40, to: 0.50, share: 1.02, depth: 0.058 },
    { on: 'lid', from: -2.60, to: -1.86, share: 0.86, depth: 0.040 },
  ],
  shape: new CarShape({
    nose: 2.56,
    tail: -2.74,
    goodsAt: -2.15,
    stance: ESIMEES_STANCE,
    arch: { radius: 0.400, y: 0.345 },
    inside: { bench: -1.30, halfWidth: 0.74 },
    doorsUpTo: 0.885,
    plan: { halfWidth: 0.920, taper: 0.050, power: 3.2, cornersFrom: 0.93, cornerCut: 0.085 },
    sides: { waist: 0.62, tumble: 0.045, flare: 0.010 },
    deck: { rounding: 0.080, crown: 0.040, hood: [0.865, 0.955], cowl: 0.96, boot: [0.850, 0.945], bootFrom: -1.62, noseDrop: 0.050, noseRun: 0.12, rearDrop: 0.040, rearRun: 0.10, lidsAbove: 0.86 },
    cabin: { front: 1.00, rear: -1.76, frontRun: 0.40, rearRun: 0.42, foot: 0.920, roof: 1.455, crown: 0.026, corners: [0.050, 0.060], halfWidths: [0.812, 0.665], rounding: 0.095 },
    paneHeights: [0.975, 1.370],
    panes: [{ rear: 0.115, front: 0.850, frontLean: -0.30 }, { rear: -0.880, front: 0.020 }, { rear: -1.420, rearLean: 0.14, front: -0.960 }],
    windscreen: [0.958, 0.640, 0.965],
    rearScreen: [-1.700, -1.395, 0.92],
    doors: [0.930, 0.068, -0.920],
    lids: [{ halfWidth: 0.690, from: 1.04, to: 2.44, hinge: 1.04 }, { halfWidth: 0.660, from: -2.66, to: -1.80, hinge: -1.80 }],
  }),

  fit(parts, shape) {
    const { nose, tail } = shape;
    const chrome = parts.of('chrome');
    const [front, rear] = shape.stance.axles;
    const pieces = [[tail + 0.10, rear - ARCH_HALF_WIDTH], [rear + ARCH_HALF_WIDTH, front - ARCH_HALF_WIDTH], [front + ARCH_HALF_WIDTH, nose - 0.12]];
    for (const [from, to] of pieces) sideStrip(chrome, shape, { from, to, low: 0.655, high: 0.678 });
    sideStrip(chrome, shape, { from: -1.00, to: 1.05, low: 0.905, high: 0.915, offset: 0.004 });
    sillStrip(chrome, shape, 0.262);
    chromeBumper(parts, shape, { z: nose, sign: 1, height: 0.378, width: 0.860, thickness: 0.055, overriders: 0.42 });
    chromeBumper(parts, shape, { z: tail, sign: -1, height: 0.420, width: 0.860, thickness: 0.055, overriders: 0.46 });
    roundLamps(parts, { x: this.lamps.x, y: this.lamps.y, radius: this.lamps.halfWidth, z: nose - 0.030 });
    this.fitGrille(parts, shape);
    this.fitEyebrows(parts, shape);
    this.fitFins(parts, shape);
    this.fitHare(chrome, shape);
    this.fitRibbons(parts, shape);
    chrome.box(0, 0.700, tail - 0.014, 1.02, 0.018, 0.014, 0.004);
    doorHandles(chrome, [0.22, -0.78], { y: 0.840, x: 0.912 });
    doorMirrors(parts, 'chrome', shape, { z: 0.86, x: 1.010, y: 1.040 });
    aerial(parts, shape);
    commonFittings(parts, shape, this);
  },

  // A mouth from one lamp to the other, with more teeth than anybody needs.
  fitGrille(parts, { nose }) {
    const { y, halfWidth, halfHeight, corner, bars, stands } = GRILLE;
    const chrome = parts.of('chrome');
    const z = nose + stands;
    const mouth = new THREE.Shape(roundedOutline(halfWidth, halfHeight, corner));
    parts.of('dark').add(new THREE.ExtrudeGeometry(mouth, { depth: 0.030, bevelEnabled: false }), at(0, y, nose + 0.002));
    for (let i = 0; i < bars; i++) {
      const x = lerp(-halfWidth, halfWidth, (i + 0.5) / bars);
      const intoCorner = Math.max(0, Math.abs(x) - halfWidth + corner);
      const half = halfHeight - corner + Math.sqrt(corner ** 2 - intoCorner ** 2);
      chrome.box(x, y, z - 0.006, 0.010, half * 2, 0.016, 0.004);
    }
    for (const v of [-0.40, 0.40]) chrome.box(0, y + v * halfHeight, z - 0.004, halfWidth * 2, 0.010, 0.016, 0.004);
    const rim = roundedOutline(halfWidth, halfHeight, corner).map(({ x, y: up }) => v3(x, y + up, z));
    chrome.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim, true, 'centripetal'), 160, 0.0135, 9, true));
    for (const s of [-1, 1]) parts.of('amber').box(s * 0.775, 0.520, nose + 0.004, 0.120, 0.058, 0.034, 0.016);
  },

  // Hoods over the lamps, which grow out of the wings.
  fitEyebrows(parts, { nose }) {
    const { x, y, halfWidth: radius } = this.lamps;
    const { behind, ahead, above } = EYEBROW;
    const edge = (angle, k) => {
      const out = radius * 1.13 + above * k;
      const overhang = ahead * smoothstep(-0.70, 0.25, Math.sin(angle)) + 0.030 * Math.max(0, Math.sin(angle)) - 0.020;
      return v3(x + Math.cos(angle) * out, y + Math.sin(angle) * out, nose + lerp(-behind, overhang, k));
    };
    parts.of('paintedTrim').patch(40, 14, (a, b) => edge(Math.PI * (2 * a - 0.5), b), { flip: true });
    for (const s of [-1, 1]) {
      const rim = Array.from({ length: 29 }, (_, i) => edge(Math.PI * (i / 14 - 0.5), 1).multiply(v3(s, 1, 1)));
      parts.of('chrome').tube(rim, 0.0062, 7);
    }
  },

  // They rise out of the shoulders behind the back doors, and each one ends in its lamps.
  fitFins(parts, shape) {
    const { tail } = shape;
    const { from, crest, inside, thick } = FIN;
    const lamp = LAMP_IN_FIN;
    const ridge = (z) => {
      const foot = shape.bodySection(z, 1.35);
      return v3(foot.x - inside, foot.y, z);
    };
    const startsAt = ridge(from).y;
    const crestAt = (z) => lerp(startsAt, crest, clamp((z - from) / (tail - from), 0, 1) ** 1.25);
    parts.of('paintedTrim').patch(40, 14, (a, b) => {
      const z = lerp(from, tail + lamp.reaches / 4, a);
      const foot = ridge(z);
      const angle = Math.PI * b;
      return v3(foot.x + Math.cos(angle) * lerp(thick * 2.8, thick, Math.sin(angle)), foot.y - 0.030 + Math.sin(angle) * (crestAt(z) - foot.y + 0.030), z);
    }, { flip: true });
    // Seen from behind: a pod for the lamps that narrows into the fin.
    const outlineAt = (top) => [[-0.8, lamp.foot], [0.8, lamp.foot], [1, lamp.foot + 0.03], [1, lamp.y + 0.03], [0.46, top - 0.02], [0.28, top], [-0.28, top], [-0.46, top - 0.02], [-1, lamp.y + 0.03], [-1, lamp.foot + 0.03]].map(([u, y]) => new THREE.Vector2(u * lamp.halfWidth, y));
    parts.of('paintedTrim').patch(60, 12, (a, b) => {
      const z = lerp(tail - 0.012, tail + lamp.reaches, b);
      const outline = outlineAt(crestAt(z));
      const [corner, share] = [Math.floor(a * outline.length) % outline.length, (a * outline.length) % 1];
      const { x, y } = outline[corner].lerp(outline[(corner + 1) % outline.length], share);
      return v3(lamp.x + x, y, z);
    }, { flip: true });
    const plate = new THREE.ExtrudeGeometry(new THREE.Shape(outlineAt(crest)), { depth: 0.010, bevelThickness: 0.007, bevelSize: 0.006, bevelSegments: 3 });
    const chrome = parts.of('chrome');
    for (const s of [-1, 1]) {
      chrome.tube(Array.from({ length: 9 }, (_, i) => {
        const z = lerp(from + 0.10, tail - 0.010, i / 8);
        const foot = ridge(z);
        return v3(s * lerp(foot.x, lamp.x, smoothstep(tail + lamp.reaches, tail, z)), crestAt(z) + 0.004, z);
      }), 0.0060, 6);
      chrome.add(plate, at(s * lamp.x, 0, tail - 0.024));
      for (const [i, y] of [0.012, -0.105].entries()) {
        chrome.add(new THREE.TorusGeometry(lamp.radius * 1.06, 0.0085, 8, 28), at(s * lamp.x, lamp.y + y, tail - 0.032));
        parts.of(i ? 'reverse' : 'tail').add(new THREE.SphereGeometry(lamp.radius, 22, 12), new THREE.Matrix4().makeScale(1, 1, 0.55).setPosition(s * lamp.x, lamp.y + y, tail - 0.028));
      }
      parts.of('amber').box(s * lamp.x, 0.622, tail - 0.034, 0.086, 0.024, 0.014, 0.007);
    }
  },

  // Other chairmen had a stag on the bonnet. This one got what the village smith had once seen from behind.
  fitHare(chrome, shape) {
    const z = shape.nose - 0.20;
    const y = shape.deckPoint(z, 0).y;
    const egg = (cx, cy, cz, rx, ry, rz, tilt = 0) => chrome.add(new THREE.SphereGeometry(1, 18, 12), new THREE.Matrix4().makeRotationX(tilt).multiply(new THREE.Matrix4().makeScale(rx, ry, rz)).setPosition(cx, y + cy, z + cz));
    chrome.box(0, y + 0.004, z - 0.010, 0.034, 0.012, 0.150, 0.005);
    egg(0, 0.052, -0.030, 0.017, 0.021, 0.052, -0.30);
    egg(0, 0.072, 0.038, 0.012, 0.014, 0.022, -0.10);
    egg(0, 0.052, -0.084, 0.010, 0.010, 0.010);
    for (const s of [-1, 1]) {
      chrome.tube([v3(s * 0.006, y + 0.080, z + 0.028), v3(s * 0.010, y + 0.100, z - 0.006), v3(s * 0.011, y + 0.104, z - 0.040)], 0.0048, 6);
      chrome.tube([v3(s * 0.009, y + 0.046, z + 0.006), v3(s * 0.010, y + 0.038, z + 0.044), v3(s * 0.010, y + 0.012, z + 0.058)], 0.0048, 6);
      chrome.tube([v3(s * 0.012, y + 0.044, z - 0.058), v3(s * 0.013, y + 0.026, z - 0.084), v3(s * 0.013, y + 0.008, z - 0.078)], 0.0062, 6);
    }
  },

  // From a wedding in 1994. Nobody has had the heart to take them off.
  fitRibbons(parts, shape) {
    const silk = parts.of('silk');
    const [front, back] = [shape.nose - 0.12, 1.06];
    silk.patch(40, 2, (a, b) => {
      const z = lerp(front, back, a);
      const k = lerp(0.045, 0.80, a) + (b - 0.5) * RIBBON * 1.5;
      return shape.deckPoint(z, k).add(v3(0, 0.004, 0));
    }, { offset: 0.002, flip: true });
    const y = shape.deckPoint(front, 0).y + 0.020;
    for (const s of [-1, 1]) {
      silk.box(s * 0.050, y + 0.008, front + 0.004, 0.082, 0.040, 0.020, 0.010, [0, 0, s * 0.28]);
      silk.box(s * 0.034, y - 0.034, front + 0.066, 0.026, 0.088, 0.005, 0.002, [-0.55, 0, s * 0.22]);
    }
    silk.box(0, y + 0.006, front + 0.008, 0.030, 0.034, 0.028, 0.010);
  },
};
