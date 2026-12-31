import * as THREE from 'three';
import { villageMaterial } from './lighting.js';
import { PlantMesh, twigCard } from './plantMesh.js';
import { clamp, lerp, makeRandom, smoothstep, valueNoise } from './util.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

const TRUNK = { radius: 1.08, height: 3.3, across: 200, down: 130 };
// Where the hollow opens: at which height, how wide and how high, and how deep it goes. It looks along z.
export const HOLLOW = { y: 1.18, halfWidth: 0.30, halfHeight: 0.66, depth: 0.80 };
const FOOT_REACHES = 0.7;
// Where the trunk ends and the limbs part.
const CROTCH = { domeFrom: 0.76, rises: 0.95 };
const LUMPS = [[1.25, 2.5, 0.26, 0.42], [-1.15, 1.7, 0.22, 0.36], [2.6, 1.5, 0.20, 0.44], [-2.3, 2.9, 0.26, 0.5], [0.62, 3.15, 0.16, 0.3], [-0.72, 3.3, 0.20, 0.34], [-0.95, 0.75, 0.15, 0.26]];
const BARK = new THREE.Color(0.150, 0.132, 0.112);
const HEARTWOOD = new THREE.Color(0.110, 0.066, 0.036);
const LITTER = new THREE.Color(0.090, 0.056, 0.030);
const MOSS = new THREE.Color(0.075, 0.095, 0.036);

// Each a line through the crown: where it leaves the trunk and how thick it is there.
const LIMBS = [
  { path: [[0.05, 2.62, 0.05], [-1.15, 3.05, 0.85], [-2.1, 2.86, 1.45], [-3.1, 2.42, 2.05], [-4.15, 2.30, 2.55], [-5.2, 2.75, 3.0], [-5.9, 3.5, 3.2]], from: 0.36, to: 0.05 },
  { path: [[0.05, 2.95, -0.05], [1.7, 3.9, 0.3], [2.9, 4.0, 0.9], [4.3, 5.0, 1.1], [5.4, 5.1, 1.9], [6.5, 6.2, 2.0]], from: 0.42, to: 0.05 },
  { path: [[-0.2, 3.6, -0.3], [-1.3, 4.9, -0.9], [-2.7, 5.5, -1.0], [-3.7, 6.9, -1.7], [-5.1, 7.4, -1.6], [-5.8, 8.6, -2.1]], from: 0.52, to: 0.05 },
  { path: [[0.2, 3.7, -0.3], [0.9, 5.2, -1.2], [1.0, 6.4, -2.6], [2.3, 7.5, -3.3], [2.6, 8.9, -4.4]], from: 0.40, to: 0.05 },
  { path: [[0.0, 3.8, 0.1], [0.3, 5.6, 0.3], [-0.3, 7.2, 0.7], [0.5, 8.9, 0.6], [0.2, 10.6, 1.2], [0.8, 12.2, 1.0]], from: 0.56, to: 0.06 },
  { path: [[0.3, 3.7, 0.2], [1.3, 5.6, 0.9], [2.0, 7.1, 0.7], [3.2, 8.3, 1.5], [3.6, 9.9, 1.4]], from: 0.38, to: 0.05 },
  { path: [[-0.05, 2.45, -0.05], [-0.80, 5.1, 1.20], [-0.8, 6.7, 2.7], [-1.9, 7.9, 3.4], [-2.0, 9.4, 4.3]], from: 0.50, to: 0.05 },
  // Where lightning took one, a long time ago.
  { path: [[0.75, 2.45, -0.45], [1.45, 2.85, -0.8], [1.95, 3.45, -0.95]], from: 0.32, to: 0.20 },
].map(({ path, from, to }) => ({ curve: new THREE.CatmullRomCurve3(path.map((point) => v3(...point))), from, to }));
const [LOW_LIMB] = LIMBS;
const BROKEN = LIMBS.length - 1;

// Somewhere on the limbs: which, and how far out, both from 0 to 1.
export const onLimb = (which, t) => LIMBS[Math.floor(which * BROKEN)].curve.getPointAt(t);
export const alongLowLimb = (t) => ({ at: LOW_LIMB.curve.getPointAt(t), along: LOW_LIMB.curve.getTangentAt(t), radius: thicknessOf(LOW_LIMB, t) });

function thicknessOf({ from, to }, t) {
  return lerp(from, to, t ** 0.72) * (1 + 0.85 * (1 - smoothstep(0, 0.17, t)) ** 1.5);
}

// Bark with ridges that run up the tree and split and meet again.
const barkPars = /* glsl */ `
varying vec2 vBark;
varying float vInside;
float barkHeight(vec2 at) {
  float wander = texture2D(uNoise, at * vec2(0.10, 0.045)).g - 0.5;
  float ridges = texture2D(uNoise, vec2(at.x * 1.15 + wander * 0.55, at.y * 0.17)).g;
  float cracks = texture2D(uNoise, vec2(at.x * 0.55 + 0.37, at.y * 0.42 + wander)).b;
  return smoothstep(0.30, 0.66, ridges) * (0.72 + 0.28 * smoothstep(0.34, 0.5, cracks)) + 0.16 * texture2D(uNoise, at * vec2(1.9, 1.1)).b;
}
`;
const barkColor = /* glsl */ `
float bark = mix(barkHeight(vBark), 0.22 + 0.62 * barkHeight(vBark * vec2(1.5, 0.55)), vInside);
diffuseColor.rgb *= mix(0.30, 1.32, bark);
vec3 dryBark = diffuseColor.rgb;
`;
const barkSurface = /* glsl */ `
diffuseColor.rgb = mix(diffuseColor.rgb, dryBark, vInside);
{
  vec3 acrossX = dFdx(-vViewPosition), acrossY = dFdy(-vViewPosition);
  float rise = bark * 0.030 * (1.0 - smoothstep(9.0, 22.0, length(vViewPosition))) * (1.0 - smoothstep(0.006, 0.020, length(fwidth(vBark))));
  float riseX = dFdx(rise), riseY = dFdy(rise);
  vec3 r1 = cross(acrossY, normal), r2 = cross(normal, acrossX);
  float area = dot(acrossX, r1);
  normal = normalize(abs(area) * normal - sign(area) * (riseX * r1 + riseY * r2));
  ambientVisibility *= mix(0.45, 1.0, bark) * mix(1.0, 0.35, vInside);
}
`;
const barkMaterial = (snowOnLimbs) => villageMaterial({ vertexColors: true, roughness: 0.93 }, {
  snowCover: 1, uniforms: { uSnowCover: snowOnLimbs }, wrap: 0.05,
  vertexPars: 'attribute vec2 bark; attribute float inside; varying vec2 vBark; varying float vInside;', vertexPosition: 'vBark = bark; vInside = inside;',
  fragmentPars: barkPars, fragmentColor: barkColor, fragmentSurface: barkSurface,
});

class BarkMesh {
  constructor() {
    this.position = [];
    this.bark = [];
    this.inside = [];
    this.color = [];
    this.index = [];
  }

  // A closed tube of rings. at: the point for how far round and how far along, both from 0 to 1.
  wrap(across, along, at) {
    const base = this.position.length / 3;
    for (let j = 0; j <= along; j++) {
      for (let i = 0; i <= across; i++) {
        const { point, bark, inside = 0, color } = at((i % across) / across, j / along, i / across);
        this.position.push(point.x, point.y, point.z);
        this.bark.push(...bark);
        this.inside.push(inside);
        this.color.push(color.r, color.g, color.b);
      }
    }
    for (let j = 0; j < along; j++) {
      for (let i = 0; i < across; i++) {
        const [a, b] = [base + j * (across + 1) + i, base + (j + 1) * (across + 1) + i];
        this.index.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
    this.seams ??= [];
    for (let j = 0; j <= along; j++) this.seams.push([base + j * (across + 1), base + j * (across + 1) + across]);
  }

  build(material) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('bark', new THREE.Float32BufferAttribute(this.bark, 2));
    geometry.setAttribute('inside', new THREE.Float32BufferAttribute(this.inside, 1));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    geometry.setIndex(this.index);
    geometry.computeVertexNormals();
    const { normal } = geometry.attributes;
    for (const [first, last] of this.seams) {
      const [a, b] = [first, last].map((i) => v3().fromBufferAttribute(normal, i));
      a.add(b).normalize();
      for (const i of [first, last]) normal.setXYZ(i, a.x, a.y, a.z);
    }
    return new THREE.Mesh(geometry, material);
  }
}

// How far into the hollow, from 0 on the bark to 1 at its back.
function hollowAt(turn, y) {
  const across = (turn * TRUNK.radius) / HOLLOW.halfWidth;
  const up = (y - HOLLOW.y) / HOLLOW.halfHeight;
  const ragged = 0.16 * valueNoise(turn * 7 + 20, y * 4 + 20);
  const narrower = up > 0 ? 1 + 0.55 * up * up : 1;
  return Math.hypot(across * narrower, up) + ragged;
}

function trunkRadius(turn, y) {
  const lobes = 0.075 * Math.sin(turn * 3 + 1.1 + y * 0.25) + 0.055 * Math.sin(turn * 5 + 2.3 - y * 0.35) + 0.03 * Math.sin(turn * 9 + y * 0.5);
  const roots = 0.44 * Math.exp(-Math.max(y + 0.05, -0.30) / 0.30) * (0.30 + 0.90 * Math.max(0, Math.cos(turn * 2.5 + 2.6 + 0.4 * Math.sin(turn * 2))) ** 1.6);
  const crown = 0.20 * smoothstep(2.6, 4.0, y);
  const lumps = LUMPS.reduce((sum, [at, high, size, wide]) => {
    const across = Math.atan2(Math.sin(turn - at), Math.cos(turn - at)) * TRUNK.radius;
    return sum + size * Math.exp(-((across ** 2 + (y - high) ** 2) / wide ** 2));
  }, 0);
  const uneven = 0.045 * valueNoise(turn * 3 + 30, y * 1.3 + 30) + 0.018 * valueNoise(turn * 9 + 30, y * 4 + 30);
  return TRUNK.radius * (1.04 - 0.035 * y) + lobes + roots + crown + lumps + uneven;
}

// Closer together at the front, where the hollow is.
function turnAt(round) {
  const from = round * 2 - 1;
  return Math.PI * (0.38 * from + 0.62 * from ** 3);
}

function trunkInto(mesh) {
  const { domeFrom } = CROTCH;
  mesh.wrap(TRUNK.across, TRUNK.down, (round, along, uv) => {
    const turn = turnAt(round);
    const y = -FOOT_REACHES + (TRUNK.height + FOOT_REACHES) * Math.min(along / domeFrom, 1) + CROTCH.rises * Math.sin(clamp((along - domeFrom) / (1 - domeFrom), 0, 1) * Math.PI * 0.5);
    const closing = Math.cos(clamp((along - domeFrom) / (1 - domeFrom), 0, 1) * Math.PI * 0.5);
    const hollow = hollowAt(turn, y);
    const mouth = 1 - smoothstep(0.62, 1.0, hollow);
    const lip = 0.085 * Math.exp(-(((hollow - 1.14) / 0.17) ** 2));
    const radius = (trunkRadius(turn, y) + lip - (HOLLOW.depth + 0.07 * valueNoise(turn * 13 + 40, y * 1.6 + 40)) * mouth) * closing;
    const mossy = smoothstep(0.15, 0.75, valueNoise(turn * 2 + 50, y * 1.1 + 50) + 0.5 * Math.cos(turn - 2.7)) * smoothstep(3.2, 0.4, y);
    const color = BARK.clone().lerp(MOSS, mossy * 0.75).lerp(HEARTWOOD, mouth).lerp(LITTER, mouth && smoothstep(HOLLOW.y - 0.22, HOLLOW.y - 0.50, y));
    return { point: v3(Math.sin(turn) * radius - 0.03 * y, y, Math.cos(turn) * radius), bark: [(turnAt(uv) / Math.PI + 1) * 3.5, y], inside: 1 - smoothstep(0.90, 1.16, hollow), color };
  });
}

function limbInto(mesh, limb, order) {
  const { curve } = limb;
  const length = curve.getLength();
  const frames = curve.computeFrenetFrames(60);
  mesh.wrap(16, 60, (round, along, uv) => {
    const turn = round * Math.PI * 2;
    const k = Math.round(along * 60);
    const knots = 1 + 0.10 * valueNoise(along * length * 1.9 + order * 7, Math.cos(turn) + 9) + 0.07 * Math.sin(turn * 2 + along * 9 + order);
    const isEnd = along === 1;
    const radius = isEnd ? 0.001 : thicknessOf(limb, along) * knots;
    const out = frames.normals[k].clone().multiplyScalar(Math.cos(turn) * radius).addScaledVector(frames.binormals[k], Math.sin(turn) * radius);
    return { point: curve.getPointAt(along).add(out), bark: [uv * 2 + order * 0.31, along * length], color: order === BROKEN && along > 0.93 ? HEARTWOOD : BARK };
  });
}

function crownInto(plant, random) {
  const branch = (start, heading, length, radius, depth) => {
    const steps = depth ? 4 : 6;
    const path = [start.clone()];
    const radii = [radius];
    const headings = [heading.clone()];
    const direction = heading.clone();
    for (let i = 1; i <= steps; i++) {
      direction.add(v3(random.range(-1, 1), random.range(-0.35, 0.75), random.range(-1, 1)).multiplyScalar(0.34)).normalize();
      path.push(path[i - 1].clone().addScaledVector(direction, length / steps));
      headings.push(direction.clone());
      radii.push(Math.max(0.005, radius * (1 - 0.93 * (i / steps))));
    }
    plant.tube(path, radii, depth ? 3 : 5, 'darkBark', 0.8, 0.9, true);
    const sideways = (k) => headings[k].clone().add(v3(random.range(-1, 1), random.range(-0.25, 0.8), random.range(-1, 1))).normalize();
    if (depth < 2) for (let i = 0; i < (depth ? 3 : 6); i++) {
      const k = 1 + Math.floor(random() * (steps - 1));
      branch(path[k], sideways(k), length * random.range(0.42, 0.66), radii[k] * 0.62, depth + 1);
    }
    for (let i = 0; i < (depth ? 3 : 2); i++) {
      const k = Math.max(1, steps - i);
      twigCard(plant, random, path[k], i ? sideways(k) : headings[k], { length: random.range(0.8, 1.25), width: random.range(0.75, 1.1), sag: random.range(-0.05, 0.12), shade: random.range(0.75, 1.0) });
    }
  };
  LIMBS.slice(0, BROKEN).forEach((limb, order) => {
    const count = order ? 8 : 5;
    const from = order ? 0.34 : 0.66;
    for (let i = 0; i < count; i++) {
      const t = from + (1 - from) * ((i + 0.8 * random()) / count);
      const tangent = limb.curve.getTangentAt(t);
      const turn = i * 2.399 + order;
      const out = v3(Math.cos(turn), 0.45 + 0.4 * random(), Math.sin(turn));
      branch(limb.curve.getPointAt(t), out.addScaledVector(tangent, 0.7).normalize(), random.range(1.5, 2.6) * (1.1 - 0.35 * t), thicknessOf(limb, t) * 0.52, 0);
    }
    const tip = limb.curve.getTangentAt(1);
    for (let i = 0; i < 3; i++) twigCard(plant, random, limb.curve.getPointAt(1 - i * 0.05), tip.clone().add(v3(random.range(-0.5, 0.5), 0.2, random.range(-0.5, 0.5))), { length: 1.2, width: 1.0, sag: 0.05, shade: 0.9 });
  });
}

// Older than the church, with room for somebody inside.
export function growOldOak(vegetation, snowOnLimbs) {
  const mesh = new BarkMesh();
  trunkInto(mesh);
  LIMBS.forEach((limb, order) => limbInto(mesh, limb, order));
  const crown = new PlantMesh();
  crownInto(crown, makeRandom(1343));
  const root = new THREE.Group();
  root.add(mesh.build(barkMaterial(snowOnLimbs)), new THREE.InstancedMesh(crown.build(), vegetation.bareMaterial, 1));
  root.children[1].setMatrixAt(0, new THREE.Matrix4());
  return root;
}
