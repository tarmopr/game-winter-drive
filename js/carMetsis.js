import * as THREE from 'three';
import { lerp } from './util.js';
import { v3 } from './partMesh.js';
import { canvasOf } from './coachwork.js';
import { CarShape } from './carShape.js';
import { Dynamics, ALL_WHEEL_DRIVE } from './carDynamics.js';
import { chromeBumper, roundLamps, doorHandles, doorMirrors, sillStrip, aerial, commonFittings } from './carFittings.js';

const CREST = { from: -0.02, to: 0.36, low: 0.470, high: 0.850 };
const SPARE = { y: 0.905, radius: 0.300, depth: 0.150 };

const BLADE = new THREE.Shape();
BLADE.moveTo(0, 0.058).lineTo(0.110, 0.062).quadraticCurveTo(0.165, 0.045, 0.190, 0).quadraticCurveTo(0.165, -0.045, 0.110, -0.062).lineTo(0, -0.058);

// A capercaillie in full song, which is what the car is named after and what it sounds like on a cold morning.
function crest() {
  const canvas = canvasOf(384, 384);
  const ctx = canvas.getContext('2d');
  const disc = (radius, ink) => {
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(192, 192, radius, 0, 7);
    ctx.fill();
  };
  disc(186, '#e9e2c8');
  disc(174, '#21402a');
  disc(166, '#e9e2c8');
  ctx.save();
  ctx.translate(-4, -14);
  ctx.fillStyle = '#17201c';
  ctx.beginPath();
  ctx.moveTo(232, 104);
  ctx.bezierCurveTo(212, 88, 190, 100, 190, 124);
  ctx.bezierCurveTo(190, 150, 176, 166, 158, 184);
  ctx.lineTo(120, 214);
  ctx.bezierCurveTo(140, 262, 204, 272, 232, 232);
  ctx.bezierCurveTo(248, 208, 238, 176, 226, 150);
  ctx.lineTo(228, 138);
  ctx.lineTo(252, 122);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 7; i++) {
    const angle = Math.PI * (0.94 + i * 0.075);
    ctx.save();
    ctx.translate(146, 212);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.ellipse(56, 0, 58, 13, 0, 0, 7);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#b3271c';
  ctx.beginPath();
  ctx.ellipse(216, 112, 9, 5, 0.3, 0, 7);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#21402a';
  ctx.textAlign = 'center';
  ctx.font = '800 34px "Overpass", Arial, sans-serif';
  ctx.fillText('METSKOND 7', 192, 306);
  return canvas;
}

// Goes where the road gives up, and comes back with firewood.
export const METSIS = {
  id: 'metsis',
  name: 'Metsis',
  english: "The forest ranger's 4x4",
  key: { opens: ({ album }) => album.found.has('moose'), clue: ['Metsavaht otsib üht põtra. Sõida vaikselt ja vaata metsa poole.', 'The forest ranger is looking for a moose. Drive slowly and keep an eye on the woods.'] },
  dynamics: new Dynamics({ drive: ALL_WHEEL_DRIVE, mass: 1120, balance: 0.54, wheelbase: 2.20, height: 0.66, clearance: 0.24, wheels: { radius: 0.333, width: 0.175 }, pull: 4300, power: 32000, topSpeed: 20, tyres: { front: 1.04, rear: 1.17 }, steering: 5.8, softness: 1.3, brakes: 0.95 }),
  advice: ['Nelikvedu: läheb hangest läbi. Pidurdada tuleb ikka ise.', 'Four-wheel drive: it goes through drifts. Braking is still up to you.'],
  voice: { pitch: 0.84, brightness: 1.25, loudness: 1.15, horn: [311, 415] },
  about: ['Teab kõiki seenekohti ja ei ütle kellelegi.', 'It knows every mushroom spot, and tells nobody.'],
  paints: [0x35543a, 0xb07f3a, 0xc6c9b8],
  windowTrim: 'dark',
  archTrim: 'plastic',
  wheels: 'steel',
  lamps: { x: 0.560, y: 0.700, halfWidth: 0.098, halfHeight: 0.098 },
  tailLamps: { x: 0.660, y: 0.700 },
  plate: { text: '7 METS', front: { y: 0.405, out: 0.165 }, rear: { y: 0.505, out: 0.0345 } },
  snowOn: [
    { on: 'roof', from: -1.30, to: 0.26, share: 1.03, depth: 0.066 },
    { on: 'lid', from: 0.86, to: 1.24, share: 0.98, depth: 0.030 },
  ],
  shape: new CarShape({
    nose: 1.70,
    tail: -1.66,
    plan: { halfWidth: 0.780, taper: 0.030, power: 3, cornersFrom: 0.945, cornerCut: 0.060 },
    sides: { waist: 0.55, tumble: 0.024, flare: 0.034 },
    deck: { rounding: 0.060, crown: 0.022, hood: [0.872, 0.905], cowl: 0.80, boot: [0.880, 0.890], bootFrom: -1.0, noseDrop: 0.022, noseRun: 0.07, rearDrop: 0.012, rearRun: 0.05, lidsAbove: 0.82 },
    cabin: { front: 0.84, rear: -1.63, frontRun: 0.38, rearRun: 0.20, foot: 0.845, roof: 1.440, crown: 0.020, corners: [0.035, 0.045], halfWidths: [0.704, 0.606], rounding: 0.070 },
    paneHeights: [0.925, 1.345],
    panes: [{ rear: -0.215, front: 0.665, frontLean: -0.27 }, { rear: -1.300, rearLean: 0.050, front: -0.320 }],
    windscreen: [0.795, 0.500, 0.955],
    rearScreen: [-1.603, -1.490, 0.86],
    doors: [0.700, -0.270],
    lids: [{ halfWidth: 0.640, from: 0.88, to: 1.66, hinge: 0.88 }],
  }),

  fit(parts, shape) {
    const { nose, tail } = shape;
    const [dark, chrome, plastic] = ['dark', 'chrome', 'plastic'].map((name) => parts.of(name));
    sillStrip(plastic, shape, 0.360);
    chromeBumper(parts, shape, { z: nose, sign: 1, height: 0.440, thickness: 0.052, overriders: 0.42 });
    chromeBumper(parts, shape, { z: tail, sign: -1, height: 0.420, thickness: 0.046, overriders: 0 });
    this.fitFace(parts, shape);
    this.fitSpareWheel(parts, shape);
    for (const s of [-1, 1]) {
      parts.of('tail').box(s * 0.660, 0.690, tail - 0.020, 0.090, 0.130, 0.034, 0.012);
      parts.of('amber').box(s * 0.660, 0.785, tail - 0.018, 0.090, 0.052, 0.032, 0.010);
      parts.of('reverse').box(s * 0.660, 0.598, tail - 0.018, 0.090, 0.044, 0.032, 0.010);
      dark.box(s * 0.480, 0.930, tail - 0.012, 0.050, 0.110, 0.022, 0.008);
      parts.picture(crest(), (a, b) => {
        const z = s > 0 ? lerp(CREST.to, CREST.from, a) : lerp(CREST.from, CREST.to, a);
        const y = lerp(CREST.low, CREST.high, b);
        return v3(s * shape.sideX(z, y), y, z);
      }, { offset: 0.005 });
    }
    this.fitSpade(parts, shape);
    doorHandles(chrome, [-0.18], { y: 0.810, x: 0.774 });
    doorMirrors(parts, 'dark', shape, { z: 0.630, y: 0.985, x: 0.880 });
    aerial(parts, shape);
    commonFittings(parts, shape, this);
  },

  // One wide slot from lamp to lamp, with a winch below it for those who trusted a map.
  fitFace(parts, shape) {
    const { nose } = shape;
    const [dark, metal] = [parts.of('dark'), parts.of('chrome')];
    dark.box(0, 0.700, nose + 0.012, 1.36, 0.225, 0.040, 0.030);
    for (const y of [0.655, 0.700, 0.745]) parts.of('paintedTrim').box(0, y, nose + 0.034, 0.84, 0.021, 0.020, 0.007);
    roundLamps(parts, { x: this.lamps.x, y: this.lamps.y, radius: this.lamps.halfWidth, z: nose + 0.012 });
    for (const s of [-1, 1]) {
      parts.of('amber').box(s * 0.560, 0.562, nose + 0.014, 0.130, 0.036, 0.030, 0.010);
      dark.box(s * 0.200, 0.530, nose + 0.105, 0.030, 0.110, 0.130, 0.008);
    }
    metal.add(new THREE.CylinderGeometry(0.036, 0.036, 0.37, 20).rotateZ(Math.PI / 2), new THREE.Matrix4().setPosition(0, 0.530, nose + 0.115));
    for (let i = -4; i <= 4; i++) dark.add(new THREE.TorusGeometry(0.038, 0.006, 6, 20).rotateY(Math.PI / 2), new THREE.Matrix4().setPosition(i * 0.036, 0.530, nose + 0.115));
  },

  fitSpareWheel(parts, { tail }) {
    const { y, radius, depth } = SPARE;
    const at = (z) => new THREE.Matrix4().setPosition(0, y, z);
    parts.of('rubber')
      .add(new THREE.CylinderGeometry(radius, radius, depth * 0.72, 44).rotateX(Math.PI / 2), at(tail - 0.030 - depth / 2))
      .add(new THREE.TorusGeometry(radius - 0.045, 0.054, 12, 44), at(tail - 0.030 - depth * 0.78));
    parts.of('rim').add(new THREE.CylinderGeometry(radius - 0.090, radius - 0.075, 0.030, 36).rotateX(-Math.PI / 2), at(tail - 0.030 - depth * 0.92));
    parts.of('chrome').add(new THREE.SphereGeometry(0.070, 22, 10), new THREE.Matrix4().makeScale(1, 1, 0.4).setPosition(0, y, tail - 0.045 - depth));
  },

  fitSpade(parts, shape) {
    const [y, x] = [0.800, shape.sideX(1.2, 0.80) + 0.012];
    parts.of('wood').add(new THREE.CylinderGeometry(0.013, 0.013, 0.56, 10).rotateX(Math.PI / 2), new THREE.Matrix4().setPosition(x, y, 1.27)).box(x, y, 1.555, 0.020, 0.100, 0.024, 0.008);
    parts.of('plastic').add(new THREE.ExtrudeGeometry(BLADE, { depth: 0.006, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2 }).rotateY(Math.PI / 2), new THREE.Matrix4().setPosition(x - 0.003, y, 0.990));
    for (const z of [1.10, 1.42]) parts.of('dark').box(x - 0.004, y, z, 0.034, 0.046, 0.022, 0.006);
  },
};
