import * as THREE from 'three';
import { clamp, lerp, smoothstep } from './util.js';
import { v3 } from './partMesh.js';
import { canvasOf } from './coachwork.js';
import { CarShape } from './carShape.js';
import { Dynamics, REAR_DRIVE } from './carDynamics.js';
import { KOLMAS_STANCE } from './stance.js';
import { mouldedBumper, roundLamps, doorHandles, commonFittings } from './carFittings.js';
import { sheet } from './instruments.js';

const LIP = { low: 0.345, high: 0.420 };
// The wings stand higher than the lid between them, most of all over the lamps.
const LID = { sinks: [0.022, 0.085], edge: [0.60, 0.74] };
const TUCKED = { from: 0.40, deep: 0.17, begins: 0.30, ends: 1.25 };
const PANEL = { from: -1.38, to: -0.42, low: 0.935, high: 1.255, corner: 0.060 };
const DOOR = { half: 0.475, low: 0.470, high: 1.290 };
const LAMPS = { x: 0.505, y: 0.655, halfWidth: 0.088, halfHeight: 0.088 };
const POST = 0.165;

// A body that is moulded, not pressed: two wings with a lamp each, a lid sunk between them, and a belly tucked in like that of a boat.
class WingedShape extends CarShape {
  sideX(z, y) {
    const { from, deep, begins, ends } = TUCKED;
    return super.sideX(z, y) - deep * smoothstep(begins, ends, z) * clamp((from - y) / 0.16, 0, 1) ** 1.5;
  }

  deckPoint(z, k) {
    const sunk = lerp(...LID.sinks, smoothstep(this.cabin.front, this.nose, z)) * smoothstep(this.cabin.front - 0.10, this.cabin.front + 0.12, z);
    const at = super.deckPoint(z, k);
    at.y -= sunk * (1 - smoothstep(...LID.edge, k));
    return at;
  }

  valanceEdge(z) {
    return super.valanceEdge(z) + 0.085 * smoothstep(0.20, this.nose, z);
  }
}

// Plastic does not rust. It fades, it cracks, and it is mended with whatever colour there is.
const WORN = /* glsl */ `
{
  float faded = texture2D(uNoise, bodyAt.zy * 0.55 + 1.7).g;
  float chalk = texture2D(uNoise, bodyAt.zy * vec2(2.6, 1.3) + bodyAt.x).r;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.34))) * 1.25 + 0.04, 0.16 + 0.34 * smoothstep(0.42, 0.72, 0.6 * faded + 0.4 * chalk));
  bool isMendedWing = bodyAt.x < -0.40 && bodyAt.z > 0.50 && bodyAt.y > 0.40;
  bool isMendedDoor = bodyAt.x > 0.50 && bodyAt.z < 0.485 && bodyAt.z > -0.325 && bodyAt.y > 0.30 && bodyAt.y < 0.80;
  if (isMendedWing) diffuseColor.rgb = vec3(0.52, 0.45, 0.31) * (0.86 + 0.20 * chalk);
  if (isMendedDoor) diffuseColor.rgb = vec3(0.34, 0.075, 0.050) * (0.84 + 0.24 * chalk);
  vec2 fromPanel = abs(bodyAt.zy - vec2(${((PANEL.from + PANEL.to) / 2).toFixed(3)}, ${((PANEL.low + PANEL.high) / 2).toFixed(3)})) - vec2(${((PANEL.to - PANEL.from) / 2 - PANEL.corner).toFixed(3)}, ${((PANEL.high - PANEL.low) / 2 - PANEL.corner).toFixed(3)});
  float edge = length(max(fromPanel, 0.0)) + min(max(fromPanel.x, fromPanel.y), 0.0) - ${PANEL.corner.toFixed(3)};
  float pressed = step(0.45, abs(bodyAt.x)) * smoothstep(0.014, 0.004, abs(edge));
  diffuseColor.rgb *= 1.0 - 0.42 * pressed;
}
`;

function sign() {
  const canvas = canvasOf(1024, 340);
  const ctx = canvas.getContext('2d');
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  for (const [text, size, y] of [['KAUSID', 138, 128], ['JA KALTSUD', 104, 236], ['vahetan · tingin · ootan', 50, 310]]) {
    ctx.font = `italic 800 ${size}px "Overpass", Arial, sans-serif`;
    ctx.fillStyle = '#5a1612';
    ctx.fillText(text, 517, y + 6);
    ctx.fillStyle = '#efe2bd';
    ctx.fillText(text, 512, y);
  }
  return canvas;
}

const disc = (radius, depth) => new THREE.CylinderGeometry(radius, radius, depth, 24).rotateX(Math.PI / 2);
const at = (x, y, z) => new THREE.Matrix4().setPosition(x, y, z);

// One wheel in front, two behind, and everything that a household can do without in between.
export const KOLMAS = {
  id: 'kolmas',
  name: 'Kolmas ratas',
  english: 'The Third Wheel',
  seats: {
    driver: 0.29, dog: -0.29, lift: 0, ahead: -0.08, guest: [0, -0.58, -0.62],
    company: [
      { at: [0.29, -0.455, -0.63], size: 0.80 },
      { at: [-0.29, -0.455, -0.63], size: 0.80 },
      { at: [0, -0.425, -0.60], size: 0.78 },
      { at: [0.195, 1.025, -0.06], size: 0.66, knees: 0.5, isOnRoof: true },
      { at: [-0.195, 1.025, -0.06], size: 0.66, knees: 0.5, isOnRoof: true },
      { at: [0.195, 1.025, -0.40], size: 0.66, turn: Math.PI, knees: 0.5, isOnRoof: true },
      { at: [-0.195, 1.025, -0.40], size: 0.66, turn: Math.PI, knees: 0.5, isOnRoof: true },
    ],
  },
  key: { opens: ({ album }) => album.found.has('good swap'), clue: ['Maantee ääres on üks pood külili. Kes ta püsti aitab, saab kaubale.', 'By the main road there is a shop lying on its side. Whoever helps it up may trade.'] },
  dynamics: new Dynamics({ drive: REAR_DRIVE, stance: KOLMAS_STANCE, mass: 470, balance: 0.37, wheelbase: KOLMAS_STANCE.wheelbase, height: 0.66, clearance: 0.152, wheels: { radius: 0.285, width: 0.140 }, pull: 1900, power: 13000, topSpeed: 22, tyres: { front: 1.16, rear: 1.14 }, softness: 1.2, steering: 6.5, brakes: 0.90 }),
  advice: ['Kurvis hoia gaasi või palveta. Pidurdada tohib ainult otse.', 'In a bend, keep your foot on the gas or pray. Brake only when going straight.'],
  voice: { pitch: 1.22, brightness: 1.25, loudness: 0.85, horn: [466, 587] },
  about: ['Rändkaupmehe buss. Neljas ratas läks kausi vastu.', "The travelling trader's van. The fourth wheel went for a bowl."],
  paints: [0x579287, 0xa8905c, 0x8a3326],
  finish: { roughness: 0.58, clearcoat: 0.28 },
  windowTrim: 'rubber',
  archTrim: null,
  wheels: 'steel',
  livery: WORN,
  lamps: LAMPS,
  tailLamps: { x: 0.612, y: 0.610 },
  plate: { text: 'POLE 4', front: { y: 0.372, out: 0.100 }, rear: { y: 0.700, out: 0.0345 } },
  snowOn: [
    { on: 'roof', from: -1.46, to: 0.16, share: 1.02, depth: 0.055 },
    { on: 'lid', from: 0.72, to: 1.10, share: 0.60, depth: 0.022 },
  ],
  shape: new WingedShape({
    nose: 1.61,
    tail: -1.58,
    stance: KOLMAS_STANCE,
    arch: { radius: 0.338, y: 0.295 },
    inside: { bench: -0.83, halfWidth: 0.60, soft: [[0, 0.50, 0.40, 0.30, 0.36, 0.34], [0, 0.40, 0.08, 0.20, 0.16, 0.50]] },
    plan: { halfWidth: 0.722, taper: 0.075, power: 2.6, cornersFrom: 0.93, cornerCut: 0.070 },
    sides: { waist: 0.55, tumble: 0.050, flare: 0.018 },
    deck: { rounding: 0.060, crown: 0.018, hood: [0.770, 0.880], cowl: 0.62, boot: [0.870, 0.880], bootFrom: -1.0, noseDrop: 0.016, noseRun: 0.06, rearDrop: 0.008, rearRun: 0.04, lidsAbove: 0.64 },
    cabin: { front: 0.64, rear: -1.568, frontRun: 0.40, rearRun: 0.075, foot: 0.845, roof: 1.372, crown: 0.030, corners: [0.045, 0.045], halfWidths: [0.662, 0.580], rounding: 0.095 },
    paneHeights: [0.905, 1.270],
    panes: [{ rear: -0.290, front: 0.500, frontLean: -0.27 }],
    windscreen: [0.590, 0.300, 0.94],
    rearScreen: [-1.548, -1.516, 0.72],
    doors: [0.490, -0.330],
    lids: [{ halfWidth: 0.400, from: 0.74, to: 1.46, hinge: 0.74 }],
  }),

  fit(parts, shape) {
    const { nose, tail } = shape;
    const [paint, dark] = [parts.of('paint'), parts.of('dark')];
    // The bumper is the lower lip of the body, and runs on along the sides until it gives up.
    mouldedBumper(paint, shape, { sign: 1, ...LIP, bulge: 0.050, wraps: nose - 0.50, grows: 0.62 });
    mouldedBumper(paint, shape, { sign: -1, low: 0.345, high: 0.425, bulge: 0.040 });
    roundLamps(parts, { x: LAMPS.x, y: LAMPS.y, radius: LAMPS.halfWidth, z: nose - 0.016 });
    for (const s of [-1, 1]) {
      dark.box(s * 0.195, 0.545, nose + 0.010, 0.270, 0.026, 0.016, 0.006);
      parts.of('amber').add(new THREE.SphereGeometry(0.034, 18, 10).scale(1, 1, 0.5), at(s * 0.520, 0.490, nose + 0.010));
      parts.of('chrome').add(new THREE.TorusGeometry(0.035, 0.006, 8, 24), at(s * 0.520, 0.490, nose + 0.010));
      parts.of('chrome').box(s * 0.300, shape.deckPoint(1.47, 0.48).y + 0.006, 1.475, 0.026, 0.018, 0.060, 0.006);
      parts.of('tail').box(s * 0.612, 0.610, tail - 0.012, 0.062, 0.150, 0.030, 0.012);
      parts.of('amber').box(s * 0.612, 0.730, tail - 0.012, 0.062, 0.076, 0.030, 0.012);
      parts.of('reverse').box(s * 0.520, 0.500, tail - 0.006, 0.070, 0.034, 0.022, 0.008);
      this.mirror(parts, shape, s);
      const post = (y) => v3(s * (shape.cabinX(POST, y) + 0.003), y, POST + 0.02);
      parts.of('chrome').tube([post(0.888), post(1.085), post(1.284)], 0.0085, 8);
      parts.picture(sign(), (a, b) => {
        const z = s > 0 ? lerp(PANEL.to - 0.03, PANEL.from + 0.03, a) : lerp(PANEL.from + 0.03, PANEL.to - 0.03, a);
        const y = lerp(PANEL.low + 0.006, PANEL.high - 0.006, b);
        return v3(s * shape.cabinX(z, y), y, z);
      }, { offset: 0.006 });
    }
    doorHandles(parts.of('chrome'), [-0.235], { y: 0.745, x: 0.722 });
    this.frontWheelWell(parts.of('underside'), nose);
    this.chassis(parts, shape);
    this.tailDoor(parts, shape);
    commonFittings(parts, shape, this);
  },

  // Far out on the wings, where only a passenger with long arms can set them.
  mirror(parts, shape, s) {
    const foot = shape.deckPoint(1.06, 0.97);
    const top = v3(s * 0.800, 1.000, 1.02);
    parts.of('chrome').tube([v3(s * foot.x, foot.y - 0.01, foot.z), v3(s * 0.72, 0.930, 1.045), top], 0.0075, 8).box(top.x, top.y + 0.02, top.z, 0.120, 0.078, 0.034, 0.016);
    parts.of('mirror').add(sheet(0.098, 0.058, 0.014).rotateY(Math.PI), at(top.x, top.y + 0.02, top.z - 0.0184));
  },

  frontWheelWell(underside, nose) {
    for (const s of [-1, 1]) underside.box(s * 0.335, 0.480, 1.10, 0.42, 0.26, 0.86, 0.01);
    underside.box(0, 0.640, 1.13, 0.90, 0.03, 0.84, 0.005).box(0, 0.440, nose - 0.08, 0.96, 0.20, 0.05, 0.005).box(0, 0.440, 0.68, 0.50, 0.36, 0.03, 0.005);
  },

  // No other car shows so often what it stands on.
  chassis(parts, { tail, stance: { axles: [front, rear], rearHalfTrack } }) {
    const [frame, steel, slush] = [parts.of('plastic'), parts.of('rim'), parts.of('slush')];
    frame.box(0, 0.222, -0.40, 1.16, 0.012, 2.00, 0.004);
    for (const z of [0.66, 0.06, -0.38, -1.34]) frame.box(0, 0.200, z, 0.66, 0.036, 0.050, 0.006);
    steel.box(0, 0.220, 0.40, 0.170, 0.100, 0.420, 0.040).box(0, 0.228, 0.64, 0.230, 0.110, 0.160, 0.030).tube([v3(0, 0.205, 0.20), v3(0, 0.215, rear + 0.10)], 0.020, 10);
    steel.add(new THREE.SphereGeometry(0.088, 18, 12).scale(1.1, 0.9, 1), at(0, 0.250, rear));
    frame.tube([v3(-rearHalfTrack + 0.10, 0.285, rear), v3(rearHalfTrack - 0.10, 0.285, rear)], 0.030, 10).box(0.20, 0.196, tail + 0.28, 0.46, 0.060, 0.300, 0.020);
    for (const s of [-1, 1]) {
      frame.box(s * 0.300, 0.196, -0.38, 0.046, 0.048, 2.16, 0.006).tube([v3(s * 0.400, 0.215, rear + 0.44), v3(s * 0.400, 0.188, rear), v3(s * 0.400, 0.215, rear - 0.44)], 0.016, 8);
      steel.tube([v3(s * 0.130, 0.235, 0.70), v3(s * 0.120, 0.250, front - 0.06), v3(s * 0.085, 0.285, front)], 0.017, 8).tube([v3(s * 0.105, 0.265, front - 0.04), v3(s * 0.120, 0.600, front - 0.10)], 0.022, 10);
      slush.add(new THREE.SphereGeometry(0.1, 14, 10).scale(1.1, 0.35, 1.5), at(s * 0.470, 0.215, rear + 0.46)).add(new THREE.SphereGeometry(0.1, 14, 10).scale(1.6, 0.4, 0.8), at(s * 0.300, 0.345, 0.75));
    }
    steel.add(new THREE.CylinderGeometry(0.052, 0.052, 0.46, 20).rotateX(Math.PI / 2), at(-0.445, 0.224, -0.16)).tube([v3(-0.10, 0.225, 0.46), v3(-0.30, 0.214, 0.28), v3(-0.445, 0.224, 0.08)], 0.018, 8).tube([v3(-0.445, 0.224, -0.38), v3(-0.300, 0.240, rear), v3(-0.420, 0.245, rear - 0.32)], 0.018, 8);
    for (const [x, z, size] of [[0.12, -0.20, 1.2], [-0.14, -1.02, 1.5], [0.40, -1.36, 1.1]]) slush.add(new THREE.SphereGeometry(0.1, 14, 10).scale(size, 0.22, size * 0.8), at(x, 0.212, z));
  },

  // One door for everything, hinged on the right.
  tailDoor(parts, shape) {
    const { tail, cabin: { rear, rearRun, foot, roof } } = shape;
    const { half, low, high } = DOOR;
    const upright = (s) => [v3(s * half, low, tail - 0.010), v3(s * half, foot, tail - 0.008), v3(s * half, high, rear + (rearRun * (high - foot)) / (roof - foot) - 0.004)];
    parts.of('dark').tube([...upright(-1).reverse(), ...upright(1)], 0.0045, 6);
    for (const y of [0.560, 0.800]) parts.of('chrome').add(new THREE.CylinderGeometry(0.011, 0.011, 0.075, 12), at(-half - 0.006, y, tail - 0.014)).box(-half + 0.030, y, tail - 0.008, 0.070, 0.030, 0.014, 0.005);
    parts.of('chrome').add(disc(0.016, 0.040), at(half - 0.050, 0.765, tail - 0.020)).box(half - 0.080, 0.765, tail - 0.042, 0.095, 0.018, 0.014, 0.006);
  },
};
