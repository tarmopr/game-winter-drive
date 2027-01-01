import * as THREE from 'three';
import { groundHeight } from './layout.js';
import { villageMaterial } from './lighting.js';
import { Figure, blend, ellipsoid, mix3, step01, taperedCapsule, v3 } from './sculpt.js';
import { damp, lerp, smoothstep, valueNoise, wrapAngle } from './util.js';
import { AT_EASE, HATS, Villager, grippingHand, longBeard } from './villager.js';

// So many times as tall as a villager.
export const GIANT = 10;
const HIPS = { up: 0.90, squatting: 0.31, back: 0.17 };
const FEET = { apart: [0.10, 0.15], ahead: 0.06 };
// How deep the soles of his shoes are in the snow.
const SINKS = 0.22;
// Everything below as seen from his hips, in his own measure.
const LAP = v3(0, 0.022, 0.318);
const CORNERS = [v3(0.235, 0.205, 0.400), v3(-0.235, 0.205, 0.400)];
const ON_STONE = [v3(2.15, 1.35, 0.1), v3(-2.05, 1.45, 0.1)];
const ON_EARS = [v3(0.135, 0.760, 0.02), v3(-0.135, 0.760, 0.02)];

const [SKIN, RUST, SHEEPSKIN, LEATHER, MOSS] = [[0.40, 0.215, 0.145], [0.215, 0.092, 0.036], [0.430, 0.385, 0.305], [0.075, 0.042, 0.024], [0.085, 0.120, 0.040]];
const LOOKS = { skin: SKIN, hair: RUST, cut: 'swept', whiskers: 'bushy', whiskerColor: RUST, brow: [0.130, 0.058, 0.025], browWeight: 1.7, browLift: 0.002, iris: [0.10, 0.20, 0.24], width: 1.02, jaw: 1.05, nose: 1.5, cheeks: 1.2, blush: 0.6 };
const STRIPES = [['#7d1d1a', 5], ['#d8cfb8', 1], ['#1f3a28', 4], ['#c8952e', 1], ['#1b2747', 5], ['#d8cfb8', 1], ['#1f3a28', 3], ['#c8952e', 1]];
const APRON = { across: 40, down: 20, top: 0.190, hem: -0.400 };

// At his size one sees the threads.
const pars = 'varying vec3 vCloth;';
const threads = /* glsl */ `
{
  vec2 at = vec2(vCloth.x + 0.7 * vCloth.z, vCloth.y);
  float wool = texture2D(uNoise, at * vec2(5.0, 1.7)).b * 0.55 + texture2D(uNoise, at.yx * vec2(1.1, 2.3)).g * 0.45;
  diffuseColor.rgb *= mix(0.62, 1.38, smoothstep(0.28, 0.72, wool));
}
`;
// Without a rim of moonlight he would be a dark man in front of a dark sky.
const againstSky = /* glsl */ `
{
  float edge = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
  float fromBehind = 0.35 + 0.65 * smoothstep(-0.2, 0.9, (vec4(normal, 0.0) * viewMatrix).y);
  outgoingLight += edge * fromBehind * vec3(0.055, 0.075, 0.120);
}
`;
const clothing = () => villageMaterial({ vertexColors: true, roughness: 0.95 }, { wrap: 0.3, ambient: 1.7, vertexPars: pars, vertexPosition: 'vCloth = position;', fragmentPars: pars, fragmentColor: threads, fragmentFinish: againstSky });

// A young spruce, where others wear a feather. It has not been told that it was pulled up.
function hatWithSpruce(figure, clothes) {
  HATS.felt(figure, clothes);
  const foot = v3(0.098, 0.070, 0.010);
  const lean = new THREE.Matrix4().makeRotationZ(-0.22).setPosition(foot);
  figure.add(new THREE.CylinderGeometry(0.0020, 0.0045, 0.20, 6).translate(0, 0.085, 0), LEATHER, lean);
  for (let i = 0; i < 6; i++) {
    const needles = new THREE.ConeGeometry(0.044 - 0.0062 * i, 0.050, 9).translate(0, 0.030 + 0.025 * i, 0);
    figure.add(needles, (p) => (Math.hypot(p.x - foot.x, p.z - foot.z) > 0.024 - 0.003 * i ? [0.55, 0.59, 0.66] : [0.020, 0.052, 0.030]), lean);
  }
  return figure;
}

function beardWithMoss(figure, colour) {
  longBeard(figure, colour);
  for (const [x, y, z, size] of [[0.045, -0.150, 0.118, 0.016], [-0.050, -0.215, 0.140, 0.020], [0.015, -0.265, 0.150, 0.013]]) figure.sculpt(v3(x, y, z), (p) => ellipsoid(x, y, z, size, size * 0.8, size * 0.6)(p) - 0.006 * valueNoise(p.x * 260 + 30, p.y * 260 + p.z * 200 + 30), MOSS, { across: 18, down: 14, reach: 0.1 });
  return figure;
}

// Patterned stockings, and shoes cut from one piece of leather and laced up.
function laced() {
  const calf = blend(0.03, taperedCapsule(v3(0, 0, 0), v3(0, -0.40, 0), 0.068, 0.046), ellipsoid(0, -0.13, -0.018, 0.064, 0.11, 0.066));
  const knitted = (p) => {
    const row = Math.floor((p.y + 1) * 52);
    const stitch = Math.floor((Math.atan2(p.x, p.z) + Math.PI) * 5.4);
    return row % 6 === 0 || (row % 6 > 1 && (stitch + row) % 4 === 0) ? [0.42, 0.055, 0.045] : [0.52, 0.49, 0.42];
  };
  const shoe = blend(0.025, ellipsoid(0, -0.430, 0.058, 0.060, 0.050, 0.130), ellipsoid(0, -0.425, -0.020, 0.052, 0.050, 0.062));
  const puckered = (p) => 0.004 * Math.sin(p.z * 210) * step01(-0.425, -0.395, p.y);
  const figure = new Figure()
    .sculpt(v3(0, -0.20, 0), calf, knitted, { across: 54, down: 62, reach: 0.5 })
    .sculpt(v3(0, -0.425, 0.045), (p) => Math.max(shoe(p) - puckered(p), -0.470 - p.y), LEATHER, { across: 44, down: 26 });
  for (const [y, tilt] of [[-0.365, 0.35], [-0.330, -0.35], [-0.295, 0.35]]) figure.add(new THREE.TorusGeometry(0.0505, 0.0055, 6, 26).rotateX(Math.PI / 2 + tilt).translate(0, y, -0.004), LEATHER);
  return figure;
}

function stripedLinen() {
  const canvas = document.createElement('canvas');
  const threadsIn = STRIPES.reduce((sum, [, threadCount]) => sum + threadCount, 0);
  const repeats = 3;
  const [thread, height] = [8, 128];
  canvas.width = threadsIn * repeats * thread;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  let x = 0;
  for (let i = 0; i < repeats; i++) {
    for (const [colour, threadCount] of STRIPES) {
      ctx.fillStyle = colour;
      ctx.fillRect(x, 0, threadCount * thread, height);
      x += threadCount * thread;
    }
  }
  for (let y = 0; y < height; y += 4) {
    ctx.fillStyle = `rgb(0 0 0 / ${0.10 + 0.10 * ((y / 4) % 2)})`;
    ctx.fillRect(0, y, canvas.width, 2);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

// How it hangs, and how it looks with a stone in it. In between it is somewhere in between.
const hanging = (u, v) => {
  const turn = u * 1.12;
  const flare = 1 + 0.16 * v;
  const fold = 0.010 * v * Math.cos(u * 17);
  return v3(Math.sin(turn) * (0.262 * flare + fold), lerp(APRON.top, APRON.hem, v) + 0.020 * u * u * v, Math.cos(turn) * (0.226 * flare + fold) + 0.004);
};
const loaded = (u, v) => {
  const sag = Math.sin(Math.PI * Math.min(1, v * 1.04));
  const gathers = 0.010 * Math.cos(u * 15) * (1 - sag);
  return v3(u * lerp(0.245, 0.262, sag), lerp(0.175, 0.232, v) - sag * (0.310 - 0.115 * u * u) + gathers - 0.030 * (1 - u * u) * v, lerp(0.170, 0.560, v) - 0.030 * u * u * v);
};

function apronShape() {
  const { across, down } = APRON;
  const shape = new THREE.PlaneGeometry(1, 1, across, down);
  const { uv, position, normal } = shape.attributes;
  const fill = (of, into, upright) => {
    const e = 1e-3;
    for (let i = 0; i < position.count; i++) {
      const [u, v] = [uv.getX(i) * 2 - 1, 1 - uv.getY(i)];
      into.setXYZ(i, ...of(u, v).toArray());
      const n = v3().crossVectors(of(u + e, v).sub(of(u - e, v)), of(u, v - e).sub(of(u, v + e))).normalize();
      upright.setXYZ(i, n.x, n.y, n.z);
    }
  };
  fill(hanging, position, normal);
  const [full, fullNormal] = [0, 1].map(() => new THREE.Float32BufferAttribute(new Float32Array(position.count * 3), 3));
  fill(loaded, full, fullNormal);
  shape.setAttribute('full', full);
  shape.setAttribute('fullNormal', fullNormal);
  shape.boundingSphere = new THREE.Sphere(v3(0, 0, 0.3), 0.9);
  return shape;
}

// Each side on its own, because one string always goes first. Torn: how far it has slipped to the other hip.
const apronPars = 'attribute vec3 full; attribute vec3 fullNormal; uniform vec2 uLoaded; uniform float uTorn;';
const filled = 'mix(uLoaded.y, uLoaded.x, smoothstep(0.1, 0.9, uv.x))';
const apronHangs = /* glsl */ `
transformed = mix(position, full, ${filled});
{
  float loose = uTorn * (1.0 - uv.x);
  transformed.y -= loose * (0.30 + 0.05 * sin(uv.y * 9.0));
  transformed.z += loose * (0.05 + 0.04 * sin(uv.x * 14.0 + uv.y * 5.0));
  transformed.x += loose * 0.10;
}
`;

class Apron {
  constructor() {
    this.load = { value: new THREE.Vector2() };
    this.torn = { value: 0 };
    const uniforms = { uLoaded: this.load, uTorn: this.torn };
    const material = villageMaterial({ map: stripedLinen(), roughness: 0.95, side: THREE.DoubleSide }, {
      wrap: 0.35, ambient: 1.15, uniforms, vertexPars: apronPars, vertexNormal: `objectNormal = normalize(mix(normal, fullNormal, ${filled}));`, vertexPosition: apronHangs,
      silhouette: { vertexPars: apronPars, vertexPosition: apronHangs },
    });
    this.mesh = new THREE.Mesh(apronShape(), material);
  }
}

// Two woven bands that were meant to hold. They are only ever seen while they fly.
class ApronStrings {
  constructor() {
    this.flown = { value: 0 };
    const band = (side) => {
      const shape = new THREE.PlaneGeometry(1, 0.016, 22, 1).translate(0.5, 0, 0);
      shape.setAttribute('side', new THREE.Float32BufferAttribute(new Array(shape.attributes.position.count).fill(side), 1));
      return shape;
    };
    const pars = 'attribute float side; uniform float uFlown;';
    const whips = /* glsl */ `
    {
      float along = position.x, t = uFlown;
      float far = t * (0.35 + 0.45 * side * side), curl = 9.0 * along - 16.0 * t;
      transformed = vec3(side * (0.24 + far * 1.1 + 0.42 * along * cos(1.6 * t)), 0.21 + 0.9 * t - 1.5 * t * t + 0.42 * along * sin(1.9 - 4.5 * t) + 0.05 * sin(curl) * along, 0.24 + 0.55 * t + 0.07 * cos(curl) * along + position.y);
      transformed.y += position.y;
    }
    `;
    this.mesh = new THREE.Group().add(...[-1, 1].map((side) => new THREE.Mesh(band(side), villageMaterial({ color: 0xd8b45a, roughness: 0.9, side: THREE.DoubleSide }, { wrap: 0.5, ambient: 2, uniforms: { uFlown: this.flown }, vertexPars: pars, vertexPosition: whips }))));
    for (const one of this.mesh.children) one.frustumCulled = false;
  }
}

// Old enough to have thrown most of the stones in the county. He sleeps badly, and it is the bell that wakes him.
export class Giant {
  constructor(scene) {
    this.person = new Villager(clothing(), { cloth: SHEEPSKIN, trim: [0.200, 0.140, 0.090], trousers: [0.052, 0.060, 0.085], length: 0.26, belly: 0.035, beard: RUST, beardShape: beardWithMoss, looks: LOOKS, hair: RUST, hat: 'spruce', hatColor: [0.060, 0.056, 0.052], hatBand: [0.082, 0.075, 0.066], mitten: SKIN, hand: grippingHand, shin: laced });
    this.root = this.person.root;
    this.root.scale.setScalar(GIANT);
    this.apron = new Apron();
    this.strings = new ApronStrings();
    this.person.body.add(this.apron.mesh, this.strings.mesh);
    scene.add(this.root);
    this.feet = [v3(), v3()];
    this.reset();
  }

  reset() {
    Object.assign(this, { speed: 0, squat: 0, grip: 0, holdsUp: 0, covers: 0, load: [0, 0], torn: 0, snapped: 0, heading: 0 });
    this.root.visible = false;
  }

  // Comes into the world at a place, and faces another.
  appearAt({ x, z }, towards) {
    this.root.visible = true;
    this.heading = Math.atan2(towards.x - x, towards.z - z);
    this.root.position.set(x, groundHeight(x, z), z);
  }

  // Returns whether he is there.
  walkTo({ x, z }, pace, dt) {
    const { position } = this.root;
    const [dx, dz] = [x - position.x, z - position.z];
    const left = Math.hypot(dx, dz);
    const wanted = left < 0.15 ? 0 : Math.min(pace, 1.2 + left * 1.3);
    this.speed = damp(this.speed, wanted, 2.5, dt);
    if (left < 0.15) return true;
    this.turnTo(Math.atan2(dx, dz), 2.6, dt);
    const step = Math.min(left, this.speed * dt);
    position.x += (dx / left) * step;
    position.z += (dz / left) * step;
    return false;
  }

  turnTo(heading, rate, dt) {
    this.heading += wrapAngle(heading - this.heading) * (1 - Math.exp(-rate * dt));
  }

  // Where his hands are to be: at ease, round the stone, at the corners of the apron or over his ears.
  armsFor(stone) {
    const { person, grip, holdsUp, covers } = this;
    return [0, 1].map((i) => {
      if (covers > 0.01) return person.reachFor(i, person.body.localToWorld(ON_EARS[i].clone()), 0.9);
      if (holdsUp > 0.5) return person.reachFor(i, person.body.localToWorld(CORNERS[i].clone()), 0.25);
      if (grip > 0.01) return person.reachFor(i, stone.localToWorld(ON_STONE[i].clone()), 0.15);
      return AT_EASE.arms[i];
    });
  }

  // Returns true whenever a foot lands. stone: what he may have his hands on.
  update(dt, stone) {
    const { person, squat } = this;
    const { position } = this.root;
    position.y = damp(position.y, groundHeight(position.x, position.z) - SINKS, 6, dt);
    this.root.rotation.y = this.heading;
    const lean = 0.34 * squat + 0.07 * (this.holdsUp - squat);
    person.wanted = { ...AT_EASE, lean, arms: this.armsFor(stone) };
    const hasLanded = person.update(dt, this.speed / GIANT);
    if (squat > 0.001 || this.speed < 0.2) this.standOn(smoothstep(0, 1, squat));
    this.apron.load.value.fromArray(this.load);
    this.apron.torn.value = this.torn;
    this.strings.flown.value = this.snapped;
    this.strings.mesh.visible = this.snapped > 0 && this.snapped < 1;
    return hasLanded && this.speed > 0.5;
  }

  // Feet flat and a little apart, however low he goes.
  standOn(squat) {
    const { person, feet, root } = this;
    person.body.position.y = lerp(HIPS.up, HIPS.squatting, squat);
    person.body.position.z = -HIPS.back * squat;
    root.updateMatrixWorld(true);
    for (const [i, side] of [[0, 1], [1, -1]]) person.stepOn(i, root.localToWorld(feet[i].set(side * lerp(...FEET.apart, squat), 0, FEET.ahead * squat)));
  }

  // Where the stone lies when it is in his lap.
  get lap() {
    this.root.updateMatrixWorld(true);
    return this.person.body.localToWorld(LAP.clone());
  }
}

HATS.spruce = hatWithSpruce;
