import * as THREE from 'three';
import { lerp } from './util.js';
import { v3 } from './partMesh.js';
import { canvasOf } from './coachwork.js';
import { CarShape } from './carShape.js';
import { Dynamics, FRONT_DRIVE } from './carDynamics.js';
import { chromeBumper, roundLamps, doorHandles, doorMirrors, sideStrip, sillStrip, commonFittings } from './carFittings.js';

const BELT = { low: 0.735, high: 0.850 };
const SIGN = { from: -1.68, to: -0.28, low: 0.965, high: 1.385 };

// A woven belt runs round the van at the height of a dancer's waist.
const LIVERY = /* glsl */ `
{
  float upper = step(${BELT.high.toFixed(3)}, bodyAt.y);
  float belt = step(${BELT.low.toFixed(3)}, bodyAt.y) * (1.0 - upper);
  vec3 cream = vec3(0.70, 0.62, 0.44);
  float across = (bodyAt.y - ${BELT.low.toFixed(3)}) / ${(BELT.high - BELT.low).toFixed(3)};
  float along = abs(bodyAt.x) > 0.60 ? bodyAt.z : bodyAt.x;
  vec2 stitch = vec2(floor(along * 78.0), floor(across * 9.0));
  float zigzag = abs(mod(stitch.x, 8.0) - 4.0);
  float isRed = step(abs(zigzag - abs(stitch.y - 4.0)), 0.5);
  float isGold = step(zigzag + abs(stitch.y - 4.0), 1.5);
  vec3 woven = mix(mix(cream, vec3(0.42, 0.012, 0.015), isRed), vec3(0.62, 0.30, 0.02), isGold);
  woven = mix(woven, vec3(0.42, 0.012, 0.015), step(abs(across - 0.5), 0.5) * step(0.44, abs(across - 0.5)));
  float isNear = smoothstep(0.022, 0.008, fwidth(along));
  woven = mix(mix(cream, vec3(0.42, 0.012, 0.015), 0.38), woven, isNear);
  diffuseColor.rgb = mix(mix(diffuseColor.rgb, woven, belt), cream, upper);
}
`;

function sign() {
  const canvas = canvasOf(1024, 288);
  const ctx = canvas.getContext('2d');
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.font = 'italic 800 170px "Overpass", Arial, sans-serif';
  for (const [ink, width] of [['#7a0e12', 26], ['#f3e6bf', 12]]) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = width;
    ctx.strokeText('SIMMAN', 512, 164);
  }
  ctx.fillStyle = '#123a86';
  ctx.fillText('SIMMAN', 512, 164);
  ctx.fillStyle = '#7a0e12';
  ctx.font = '700 48px "Overpass", Arial, sans-serif';
  ctx.fillText('tants · pulm · juubel · põrandalaud', 512, 244);
  return canvas;
}

const trumpet = (length, mouth) => new THREE.LatheGeometry([[0.012, 0], [0.016, length * 0.4], [0.030, length * 0.7], [mouth * 0.62, length * 0.9], [mouth, length]].map(([r, h]) => new THREE.Vector2(r, h)), 28).rotateX(Math.PI / 2);

// Four musicians, one accordion and a drum have lived in it every summer since 1979.
export const SIMMAN = {
  id: 'simman',
  name: 'Simmanibuss',
  english: 'The dance band van',
  key: { opens: ({ album }) => album.found.has('singers evening'), clue: ['Vii terve koor kirikusse. Pillimehed märkavad selliseid asju.', "Take a whole choir to church. Musicians notice such things."] },
  dynamics: new Dynamics({ drive: FRONT_DRIVE, mass: 1240, balance: 0.56, wheelbase: 2.60, height: 0.68, clearance: 0.19, wheels: { radius: 0.300, width: 0.170 }, pull: 3500, power: 28000, topSpeed: 18.5, steering: 4.8, softness: 1.4, brakes: 0.80 }),
  advice: ['Esivedu ja kontrabass: võtab hoogu kaua ja annab ära veel kauem.', 'Front-wheel drive and a double bass: slow to get going, slower to stop.'],
  voice: { pitch: 0.78, brightness: 0.9, loudness: 1.10, horn: [349, 440, 523] },
  about: ['Pulmabändi buss. Lõõts on taga, neljas mees kadunud.', "The wedding band's van. Accordion in the back, fourth man missing."],
  paints: [0x16469a, 0x1f6a3c, 0x7c2230],
  wheels: 'whiteWall',
  livery: LIVERY,
  lamps: { x: 0.545, y: 0.668, halfWidth: 0.100, halfHeight: 0.100 },
  tailLamps: { x: 0.655, y: 0.640 },
  plate: { text: '3 POLKA', front: { y: 0.405, out: 0.165 }, rear: { y: 0.560, out: 0.0345 } },
  snowOn: [
    { on: 'roof', from: -1.84, to: 0.34, share: 1.02, depth: 0.060 },
    { on: 'lid', from: 1.04, to: 1.34, share: 0.94, depth: 0.024 },
  ],
  shape: new CarShape({
    // Behind the loudspeakers.
    toolsAt: { z: -1.80 },
    nose: 1.76,
    tail: -1.98,
    plan: { halfWidth: 0.780, taper: 0.040, power: 3, cornersFrom: 0.89, cornerCut: 0.120 },
    sides: { waist: 0.52, tumble: 0.022, flare: 0.022 },
    deck: { rounding: 0.110, crown: 0.040, hood: [0.850, 0.940], cowl: 0.90, boot: [0.890, 0.900], bootFrom: -1.0, noseDrop: 0.080, noseRun: 0.16, rearDrop: 0.010, rearRun: 0.05, lidsAbove: 0.76 },
    cabin: { front: 0.98, rear: -1.965, frontRun: 0.50, rearRun: 0.085, foot: 0.840, roof: 1.660, crown: 0.028, corners: [0.05, 0.05], halfWidths: [0.722, 0.640], rounding: 0.130 },
    paneHeights: [0.950, 1.400],
    panes: [{ rear: -0.120, front: 0.790, frontLean: -0.26 }],
    windscreen: [0.905, 0.570, 0.955],
    rearScreen: [-1.946, -1.912, 0.74],
    doors: [0.745, -0.180],
    lids: [{ halfWidth: 0.560, from: 1.00, to: 1.66, hinge: 1.02 }],
  }),

  fit(parts, shape) {
    const { nose, tail } = shape;
    const chrome = parts.of('chrome');
    sideStrip(chrome, shape, { from: tail + 0.06, to: nose - 0.08, low: 0.716, high: 0.730 });
    sillStrip(parts.of('dark'), shape, 0.270);
    chromeBumper(parts, shape, { z: nose, sign: 1, height: 0.395, overriders: 0.40 });
    chromeBumper(parts, shape, { z: tail, sign: -1, height: 0.430 });
    roundLamps(parts, { x: this.lamps.x, y: this.lamps.y, radius: this.lamps.halfWidth, z: nose - 0.018 });
    // The grille is an accordion, as far as metal can be one.
    parts.of('dark').box(0, 0.640, nose + 0.008, 0.70, 0.180, 0.030, 0.012);
    for (let i = -8; i <= 8; i++) chrome.box(i * 0.040, 0.640, nose + 0.024, 0.016, 0.170, 0.024, 0.007, [0, i % 2 ? 0.7 : -0.7, 0]);
    for (const s of [-1, 1]) {
      chrome.box(0, 0.640 + s * 0.094, nose + 0.024, 0.72, 0.013, 0.022, 0.005);
      parts.of('amber').box(s * 0.545, 0.520, nose + 0.010, 0.120, 0.038, 0.034, 0.010);
      parts.of('tail').box(s * 0.655, 0.640, tail - 0.014, 0.085, 0.130, 0.030, 0.012);
      parts.of('amber').box(s * 0.655, 0.545, tail - 0.014, 0.085, 0.044, 0.030, 0.010);
      parts.of('reverse').box(s * 0.655, 0.490, tail - 0.014, 0.085, 0.036, 0.030, 0.010);
      this.horn(parts, shape, s);
      parts.picture(sign(), (a, b) => {
        const z = s > 0 ? lerp(SIGN.to, SIGN.from, a) : lerp(SIGN.from, SIGN.to, a);
        const y = lerp(SIGN.low, SIGN.high, b);
        return v3(s * shape.cabinX(z, y), y, z);
      }, { offset: 0.006 });
    }
    doorHandles(chrome, [-0.085], { y: 0.880, x: 0.735 });
    parts.of('dark').box(0, 1.02, tail + 0.016, 0.008, 0.90, 0.012, 0.003);
    doorMirrors(parts, 'chrome', shape, { x: 0.900, y: 1.070, z: 0.735 });
    commonFittings(parts, shape, this);
  },

  // Loudspeakers on the roof: the whole parish hears when there is dancing.
  horn(parts, shape, s) {
    const [x, y, z] = [s * 0.24, shape.cabin.roof + 0.230, -1.42];
    parts.of('chrome').add(trumpet(0.38, 0.165), new THREE.Matrix4().makeRotationY(s * 2.35).setPosition(x, y, z));
    parts.of('dark').box(x, y - 0.115, z, 0.030, 0.23, 0.030, 0.006).box(x, y, z, 0.105, 0.105, 0.105, 0.04);
  },
};
