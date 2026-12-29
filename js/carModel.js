import * as THREE from 'three';
import { villageMaterial, shared } from './lighting.js';
import { clamp, lerp, smoothstep, makeRandom, valueNoise } from './util.js';
import { signTexture } from './buildings.js';
import { Occupants } from './occupants.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const WHEELS = [
  { x: 0.655, z: 1.16, front: true }, { x: -0.655, z: 1.16, front: true },
  { x: 0.655, z: -1.13, front: false }, { x: -0.655, z: -1.13, front: false },
];
export const WHEEL_RADIUS = 0.292;
const ARCH_RADIUS = 0.352;
const ARCH_Y = 0.30;
const SILL = 0.215;
const NOSE = 1.83;
const TAIL = -1.80;
const DECK_ROUNDING = 0.085;
const REAR_BUMPER = 0.445;
const PLATE_HEIGHT = 0.565;
const REVERSING_LIGHT = new THREE.Color(7, 6.2, 4.8);

function planWidth(z) {
  const t = z > 0 ? z / NOSE : z / TAIL;
  const taper = 0.772 * (1 - 0.055 * t ** 2.4);
  const corner = clamp((Math.abs(t) - 0.925) / 0.075, 0, 1);
  return taper - 0.085 * (1 - Math.sqrt(Math.max(0, 1 - corner * corner)));
}

export function deckHeight(z) {
  const hood = lerp(0.775, 0.875, smoothstep(NOSE, 0.72, z));
  const boot = lerp(0.80, 0.880, smoothstep(TAIL, -1.0, z));
  const nose = clamp((z - 1.70) / 0.13, 0, 1);
  const rear = clamp((-1.70 - z) / 0.10, 0, 1);
  return (z > 0 ? hood : boot) - 0.045 * (1 - Math.sqrt(1 - nose * nose)) - 0.035 * (1 - Math.sqrt(1 - rear * rear));
}

export function deckPoint(z, k) {
  const edge = sideX(z, deckHeight(z) - DECK_ROUNDING * 0.85) - DECK_ROUNDING;
  const crease = 0.010 * smoothstep(0.62, 0.52, k) * (z > 0.6 ? 1 : 0.3);
  return v3(edge * k, deckHeight(z) + 0.032 * (1 - k * k) + crease, z);
}

function sideX(z, y) {
  const belt = (y - 0.50) / 0.36;
  let x = planWidth(z) * (1 - 0.045 * belt * belt);
  for (const wheel of [WHEELS[0], WHEELS[2]]) {
    const d = Math.hypot(z - wheel.z, y - ARCH_Y);
    x += 0.026 * Math.exp(-(((d - ARCH_RADIUS) / 0.055) ** 2));
  }
  return x;
}

function bodySection(z, u, low = SILL) {
  const top = deckHeight(z);
  const r = DECK_ROUNDING;
  const shoulder = top - r * 0.85;
  if (u <= 1) {
    const y = lerp(low, shoulder, u);
    return v3(sideX(z, y), y, z);
  }
  const edge = sideX(z, shoulder);
  if (u <= 2) {
    const a = ((u - 1) * Math.PI) / 2;
    return v3(edge - r + r * Math.cos(a), shoulder + r * 0.85 * Math.sin(a), z);
  }
  return deckPoint(z, 3 - u);
}

const CABIN_FRONT = 0.76;
const CABIN_REAR = -1.12;
const WINDSCREEN = [0.700, 0.296, 0.955];
const REAR_SCREEN = [-1.066, -0.760, 0.93];
function roofLine(z) {
  const screen = lerp(0.855, 1.335, clamp((CABIN_FRONT - z) / 0.50, 0, 1));
  const back = lerp(0.865, 1.335, clamp((z - CABIN_REAR) / 0.38, 0, 1));
  const crown = 1.335 + 0.042 * Math.max(0, 1 - ((z + 0.24) / 0.52) ** 2);
  const soft = (a, b, k) => {
    const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1);
    return lerp(b, a, h) - k * h * (1 - h);
  };
  return soft(soft(screen, back, 0.05), crown, 0.07);
}

function cabinX(z, y) {
  const lean = clamp((y - 0.85) / 0.50, 0, 1.1);
  const plan = 1 - 0.05 * ((z + 0.18) / 0.95) ** 2;
  return lerp(0.690, 0.545, lean) * plan;
}

function cabinSection(z, u) {
  const top = roofLine(z);
  const low = 0.835;
  const r = Math.min(0.085, Math.max(0.012, (top - low) * 0.45));
  const shoulder = top - r;
  if (u <= 1) {
    const y = lerp(low, shoulder, u);
    return v3(cabinX(z, y), y, z);
  }
  const edge = cabinX(z, shoulder);
  if (u <= 2) {
    const a = ((u - 1) * Math.PI) / 2;
    return v3(edge - r + r * Math.cos(a), shoulder + r * Math.sin(a), z);
  }
  const k = 3 - u;
  return v3((edge - r) * k, top + 0.022 * (1 - k * k), z);
}

class PartMesh {
  constructor() {
    this.position = [];
    this.normal = [];
    this.uv = [];
    this.index = [];
  }

  patch(nu, nv, point, { mirror = true, sides = mirror ? [1, -1] : [1], offset = 0, flip = false, minUp = -1 } = {}) {
    for (const s of sides) {
      const base = this.position.length / 3;
      const e = 1e-3;
      for (let j = 0; j <= nv; j++) {
        for (let i = 0; i <= nu; i++) {
          const a = i / nu;
          const b = j / nv;
          const p = point(a, b);
          const du = point(Math.min(1, a + e), b).sub(point(Math.max(0, a - e), b));
          const dv = point(a, Math.min(1, b + e)).sub(point(a, Math.max(0, b - e)));
          const n = du.cross(dv);
          if (n.lengthSq() < 1e-16) n.set(0, 1, 0);
          n.normalize();
          if (flip) n.negate();
          if (minUp > -1 && n.y < minUp) n.setY(minUp).normalize();
          p.addScaledVector(n, offset);
          this.position.push(p.x * s, p.y, p.z);
          this.normal.push(n.x * s, n.y, n.z);
          this.uv.push(a, b);
        }
      }
      for (let j = 0; j < nv; j++) {
        for (let i = 0; i < nu; i++) {
          const q = base + j * (nu + 1) + i;
          const r = q + nu + 1;
          if ((s > 0) !== flip) this.index.push(q, q + 1, r, q + 1, r + 1, r);
          else this.index.push(q, r, q + 1, q + 1, r, r + 1);
        }
      }
    }
    return this;
  }

  add(geometry, matrix) {
    const g = geometry.clone().applyMatrix4(matrix ?? new THREE.Matrix4());
    const base = this.position.length / 3;
    this.position.push(...g.attributes.position.array);
    this.normal.push(...g.attributes.normal.array);
    this.uv.push(...g.attributes.uv.array);
    const index = g.index ? g.index.array : Array.from({ length: g.attributes.position.count }, (_, i) => i);
    for (const i of index) this.index.push(base + i);
    return this;
  }

  box(x, y, z, w, h, d, radius = 0.01, tilt = [0, 0, 0]) {
    return this.add(roundedBox(w, h, d, radius), new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...tilt)).setPosition(x, y, z));
  }

  ring(count, outer, inner, options) {
    return this.patch(count * 4, 1, (a, b) => {
      const t = (a % 1) * 4;
      const side = Math.floor(t);
      const f = t - side;
      const [x, y] = [[f, 0], [1, f], [1 - f, 1], [0, 1 - f]][side];
      return inner(x, y).lerp(outer(x, y), b);
    }, options);
  }

  tube(points, radius, sides = 8, squash = 1) {
    const curve = new THREE.CatmullRomCurve3(points);
    const g = new THREE.TubeGeometry(curve, points.length * 6, radius, sides);
    if (squash !== 1) {
      const p = g.attributes.position;
      const c = curve.getSpacedPoints(4)[2].y;
      for (let i = 0; i < p.count; i++) p.setY(i, c + (p.getY(i) - c) * squash);
      g.computeVertexNormals();
    }
    return this.add(g);
  }

  build(material) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geometry.setIndex(this.index);
    return new THREE.Mesh(geometry, material);
  }
}

function roundedBox(w, h, d, r) {
  const radius = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
  const g = new THREE.BoxGeometry(1, 1, 1, 6, 6, 6);
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const half = v3(w / 2, h / 2, d / 2);
  const inner = half.clone().subScalar(radius);
  const map = (t, full, core) => (Math.abs(t) > 0.49 ? Math.sign(t) * full : Math.sign(t) * (Math.abs(t) > 0.3 ? full - radius * 0.35 : core * (Math.abs(t) / 0.1667)));
  for (let i = 0; i < p.count; i++) {
    const q = v3(map(p.getX(i), half.x, inner.x), map(p.getY(i), half.y, inner.y), map(p.getZ(i), half.z, inner.z));
    const c = v3(clamp(q.x, -inner.x, inner.x), clamp(q.y, -inner.y, inner.y), clamp(q.z, -inner.z, inner.z));
    const out = q.clone().sub(c);
    if (out.lengthSq() > 1e-12) {
      out.normalize();
      q.copy(c).addScaledVector(out, radius);
      n.setXYZ(i, out.x, out.y, out.z);
    }
    p.setXYZ(i, q.x, q.y, q.z);
  }
  return g;
}

function valanceEdge(z) {
  return SILL + 0.155 * smoothstep(-1.40, -1.60, z) + 0.035 * smoothstep(1.56, 1.78, z);
}

function archLow(z) {
  let low = valanceEdge(z);
  for (const wheel of [WHEELS[0], WHEELS[2]]) {
    const d = z - wheel.z;
    if (Math.abs(d) < ARCH_RADIUS) low = Math.max(low, ARCH_Y + Math.sqrt(ARCH_RADIUS ** 2 - d * d));
  }
  return low;
}

function bodyColumns() {
  const columns = [];
  const push = (from, to, count) => {
    for (let i = 0; i < count; i++) columns.push(lerp(from, to, i / count));
  };
  const front = WHEELS[0].z;
  const rear = WHEELS[2].z;
  push(TAIL, TAIL + 0.13, 8);
  push(TAIL + 0.13, rear - ARCH_RADIUS, 6);
  const arc = (centre) => {
    for (let i = 0; i <= 26; i++) columns.push(centre - Math.cos((i / 26) * Math.PI) * (ARCH_RADIUS - 1e-5));
  };
  arc(rear);
  push(rear + ARCH_RADIUS + 1e-4, front - ARCH_RADIUS - 1e-4, 24);
  arc(front);
  push(front + ARCH_RADIUS + 1e-4, NOSE - 0.13, 5);
  push(NOSE - 0.13, NOSE, 8);
  columns.push(NOSE);
  return columns;
}

const paintColor = /* glsl */ `
vec3 bodyAt = (uCarInverse * vec4(vWorldPoint, 1.0)).xyz;
float speckle = texture2D(uNoise, bodyAt.zy * vec2(6.0, 7.0) + bodyAt.x * 3.0).r;
float film = texture2D(uNoise, bodyAt.zy * vec2(0.9, 0.5) + bodyAt.x).g;
float salt = smoothstep(0.66, 0.16, bodyAt.y + (film - 0.5) * 0.18) * (0.42 + 0.30 * speckle);
float behindWheel = max(smoothstep(0.34, 0.0, abs(bodyAt.z - 0.62)), smoothstep(0.30, 0.0, abs(bodyAt.z + 1.62)));
salt += behindWheel * smoothstep(0.62, 0.25, bodyAt.y) * 0.22;
salt += smoothstep(-1.70, -1.82, bodyAt.z) * smoothstep(0.92, 0.40, bodyAt.y) * (0.16 + 0.24 * speckle);
salt = clamp(salt, 0.0, 0.78) * uSalt;
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.285, 0.27), salt);
`;
const shutLines = /* glsl */ `
{
  vec3 at = vec3(abs(bodyAt.x), bodyAt.yz);
  float side = step(0.62, at.x) * step(at.y, 0.80);
  float lid = step(0.77, at.y);
  float doors = max(max(shutLine(at.z - 0.655, at.y, 0.30, 0.80), shutLine(at.z + 0.165, at.y, 0.30, 0.80)), max(shutLine(at.z + 0.80, at.y, 0.62, 0.80), shutLine(at.y - 0.30, at.z, -0.80, 0.655)));
  float lids = max(max(shutLine(at.x - 0.615, at.z, 0.80, 1.74), shutLine(at.z - 0.80, at.x, -1.0, 0.615)), max(shutLine(at.x - 0.605, at.z, -1.74, -1.16), shutLine(at.z + 1.16, at.x, -1.0, 0.605)));
  float gap = max(doors * side, lids * lid);
  bool underCabin = at.y > 0.82 && at.x < 0.655 && at.z > -1.08 && at.z < 0.725;
  if (underCabin) { gap = 1.0; }
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.004), gap);
  salt = max(salt, gap);
}
`;
const lacquerWear = 'material.clearcoat *= 1.0 - min(salt * 1.35, 1.0);';
const paintSurface = /* glsl */ `
roughnessFactor = mix(roughnessFactor, 0.88, salt);
ambientVisibility *= smoothstep(0.02, 0.42, bodyAt.y) * 0.75 + 0.25;
`;

const vec3Of = (values) => `vec3(${values.map((v) => v.toFixed(4)).join(', ')})`;
const partPars = 'varying vec2 vPart;';
const shutLinePars = /* glsl */ `
float shutLine(float offset, float along, float from, float to) {
  float soft = fwidth(offset) + 0.0008;
  return smoothstep(0.0035 + soft, 0.0035 - soft * 0.4, abs(offset)) * step(from, along) * step(along, to) * min(1.0, 0.0075 / soft);
}
`;
const windowCutout = /* glsl */ `
float sectionU = vPart.y * 3.0;
float lean = (bodyAt.y - 0.885) / 0.385;
bool sidePane = sectionU < 1.0 && bodyAt.y > 0.880 && bodyAt.y < 1.267 && ((bodyAt.z > -0.130 && bodyAt.z < 0.590 - lean * 0.37) || (bodyAt.z > -0.970 + lean * 0.235 && bodyAt.z < -0.210));
vec3 screenA = ${vec3Of(WINDSCREEN)};
vec3 screenB = ${vec3Of(REAR_SCREEN)};
float across = 3.0 - sectionU;
bool screenPane = sectionU > 2.0 && ((bodyAt.z < screenA.x + 0.004 && bodyAt.z > screenA.y - 0.004 && across < screenA.z + 0.008) || (bodyAt.z > screenB.x - 0.004 && bodyAt.z < screenB.y + 0.004 && across < screenB.z + 0.008));
if (sidePane || screenPane) discard;
`;
const glassColor = /* glsl */ `
vec2 rim = min(vPart, 1.0 - vPart);
vec2 paneAt = abs(bodyAt.x) > 0.62 - (bodyAt.y - 0.85) * 0.3 ? bodyAt.zy : bodyAt.xy;
float ferns = texture2D(uNoise, paneAt * 2.1).g * 0.6 + texture2D(uNoise, paneAt * 5.3).g * 0.4;
float frost = smoothstep(0.10, 0.0, min(rim.x, rim.y) + (ferns - 0.5) * 0.24);
frost = max(frost, smoothstep(0.96, 0.90, bodyAt.y + (ferns - 0.5) * 0.16));
frost *= 0.45 + 0.55 * speckle;
diffuseColor = vec4(mix(vec3(0.004), vec3(0.50, 0.56, 0.62), frost), mix(0.34, 0.90, frost));
`;
const glassFinish = /* glsl */ `
float facing = abs(dot(normalize(vViewPosition), normal));
diffuseColor.a = max(diffuseColor.a, 0.75 * pow(max(1.0 - facing, 0.0), 4.0));
`;

function lensMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uLevel: { value: 1 }, uCarInverse: shared.uCarInverse },
    vertexShader: /* glsl */ `
      varying vec3 vBody;
      varying vec3 vToEye;
      uniform mat4 uCarInverse;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vBody = (uCarInverse * world).xyz;
        vToEye = (uCarInverse * vec4(cameraPosition, 1.0)).xyz - vBody;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uLevel;
      varying vec3 vBody;
      varying vec3 vToEye;
      void main() {
        vec2 p = vec2(abs(vBody.x) - 0.545, vBody.y - 0.618) / 0.092;
        float r = length(p);
        float forward = pow(clamp(normalize(vToEye).z, 0.0, 1.0), 3.0);
        float flutes = 0.72 + 0.28 * cos(p.x * 34.0);
        float bulb = exp(-r * r * 9.0);
        float bowl = (1.0 - smoothstep(0.55, 1.0, r)) * flutes;
        vec3 warm = vec3(1.0, 0.80, 0.52);
        vec3 lit = warm * uLevel * (0.10 + 0.90 * forward) * (bulb * 1.6 + bowl * 0.30 + 0.035);
        gl_FragColor = vec4(lit + vec3(0.010, 0.013, 0.018) * flutes, 1.0);
      }`,
  });
}

function tailLampMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uLevel: { value: 0 }, uCarInverse: shared.uCarInverse },
    vertexShader: /* glsl */ `
      varying vec3 vBody;
      uniform mat4 uCarInverse;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vBody = (uCarInverse * world).xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uLevel;
      varying vec3 vBody;
      void main() {
        vec2 p = vec2(abs(vBody.x) - 0.602, vBody.y - 0.635);
        vec2 prism = abs(fract(p * 64.0) - 0.5) * 2.0;
        float relief = 0.72 + 0.34 * (1.0 - max(prism.x, prism.y));
        relief = mix(relief, 0.86, smoothstep(0.20, 0.55, length(fwidth(p * 64.0))));
        float bulb = exp(-dot(p, p) * 340.0);
        float glow = uLevel * (0.30 + 1.15 * bulb) * relief;
        gl_FragColor = vec4(vec3(1.0, 0.010 + 0.022 * bulb, 0.006) * glow + vec3(0.030, 0.002, 0.002) * relief, 1.0);
      }`,
  });
}

const PAINT = 0x9e2016;
const LACQUER = { roughness: 0.42, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.07, envMapIntensity: 1.8 };

function carMaterials() {
  const lit = (parameters, { salt = 1, ...options } = {}) => {
    const material = villageMaterial(parameters, {
      isCar: true, wrap: 0, ...options,
      vertexPars: partPars, vertexAfter: 'vPart = uv;',
      fragmentPars: `${partPars}\n${shutLinePars}\nuniform float uSalt;`,
      uniforms: { uSalt: { value: salt } },
      fragmentColor: paintColor + (options.fragmentColor ?? ''), fragmentSurface: paintSurface,
    });
    return material;
  };
  const glass = lit({ color: 0x06090c, roughness: 0.05, metalness: 0, envMapIntensity: 2.1, transparent: true }, { salt: 0, fragmentColor: glassColor, fragmentFinish: glassFinish });
  glass.blending = THREE.CustomBlending;
  glass.blendSrc = THREE.OneFactor;
  glass.blendDst = THREE.OneMinusSrcAlphaFactor;
  return {
    paint: lit({ color: PAINT, ...LACQUER }, { fragmentColor: shutLines, fragmentMaterial: lacquerWear }),
    cabin: lit({ color: PAINT, ...LACQUER }, { fragmentColor: windowCutout, fragmentMaterial: lacquerWear }),
    lining: lit({ color: 0x14110f, roughness: 0.95, side: THREE.BackSide }, { salt: 0, ambient: 0.25, fragmentColor: windowCutout }),
    dark: lit({ color: 0x0b0c0d, roughness: 0.7 }, { salt: 0.7 }),
    rubber: lit({ color: 0x0e0e0f, roughness: 0.86 }, { salt: 0.6 }),
    chrome: lit({ color: 0xc9ccd0, roughness: 0.16, metalness: 1, envMapIntensity: 2.2 }, { salt: 0.6 }),
    glass,
    mirror: lit({ color: 0x06090c, roughness: 0.05, metalness: 0, envMapIntensity: 2.1 }, { salt: 0.10 }),
    underside: lit({ color: 0x030303, roughness: 1 }, { salt: 0, ambient: 0.3 }),
    dashboard: lit({ color: 0x100e0d, roughness: 0.9 }, { salt: 0, ambient: 0.3 }),
    seat: lit({ color: 0x5a4030, roughness: 0.9, emissive: 0x0a0503 }, { salt: 0, ambient: 1.0 }),
    figure: lit({ vertexColors: true, roughness: 0.92, emissive: 0x040302 }, { salt: 0, wrap: 0.25, ambient: 1.3 }),
    snow: lit({ color: new THREE.Color(0.80, 0.84, 0.90), roughness: 0.86 }, { salt: 0, wrap: 0.3 }),
    slush: lit({ color: new THREE.Color(0.30, 0.33, 0.38), roughness: 0.9 }, { salt: 0, wrap: 0.3 }),
    rim: lit({ color: 0xa9acae, roughness: 0.45, metalness: 0.1, envMapIntensity: 1.2 }, { salt: 0.35 }),
    wood: lit({ color: 0x99764a, roughness: 0.8 }, { salt: 0 }),
    paper: lit({ color: 0xa57c4c, roughness: 0.85 }, { salt: 0 }),
    ribbon: lit({ color: 0xa31818, roughness: 0.5 }, { salt: 0 }),
    lens: lensMaterial(),
    tail: tailLampMaterial(),
    amber: lit({ color: 0xc46a10, roughness: 0.25, emissive: 0x3a1a02 }, { salt: 0.3 }),
    reverse: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.1, 0.1, 0.1) }),
  };
}

function windowOutline(part, y) {
  const lean = (y - 0.885) / 0.385;
  if (part === 'front') return [-0.125, 0.585 - lean * 0.37];
  return [-0.965 + lean * 0.235, -0.215];
}

function buildBody(materials, root) {
  const columns = bodyColumns();
  const paint = new PartMesh();
  const column = (a) => columns[Math.round(a * (columns.length - 1))];
  const surface = (section, rows, rowU, lowAt) => {
    for (const s of [1, -1]) {
      const base = paint.position.length / 3;
      for (const z of columns) {
        const low = lowAt ? lowAt(z) : SILL;
        for (let j = 0; j <= rows; j++) {
          const u = rowU(j / rows);
          const p = section(z, u, low);
          const e = 2e-3;
          const byY = (dz, du) => (u <= 1 ? v3(sideX(z + dz, p.y + du), p.y + du, z + dz) : section(z + dz, u + du, low));
          const zLo = z - e < TAIL ? 0 : -e;
          const zHi = z + e > NOSE ? 0 : e;
          const du = byY(0, e).sub(byY(0, u >= 3 ? -e : u <= 1 ? -e : -e));
          const dz = byY(zHi, 0).sub(byY(zLo, 0));
          const n = du.cross(dz).normalize();
          if (n.x < 0 && u < 2.5) n.negate();
          if (n.y < 0 && u >= 2.5) n.negate();
          paint.position.push(p.x * s, p.y, p.z);
          paint.normal.push(n.x * s, n.y, n.z);
          paint.uv.push(0, 0);
        }
      }
      for (let i = 0; i < columns.length - 1; i++) {
        for (let j = 0; j < rows; j++) {
          const q = base + i * (rows + 1) + j;
          const r = q + rows + 1;
          if (s > 0) paint.index.push(q, q + 1, r, q + 1, r + 1, r);
          else paint.index.push(q, r, q + 1, q + 1, r, r + 1);
        }
      }
    }
  };
  surface(bodySection, 34, (t) => (t < 0.55 ? t / 0.55 : t < 0.75 ? 1 + (t - 0.55) / 0.2 : 2 + (t - 0.75) / 0.25), archLow);

  const cap = (z, sign) => (a, b) => {
    const u = b * 3;
    const p = bodySection(z, u, valanceEdge(z));
    const k = 1 - a;
    const centre = v3(0, 0.50, z);
    return v3(p.x * k, lerp(centre.y, p.y, k), z + sign * 0.012 * (1 - k ** 3));
  };
  const valance = (z, sign) => (a, b) => {
    const k = 1 - a;
    return v3(sideX(z, valanceEdge(z)) * b * k, lerp(0.50, valanceEdge(z), k), z + sign * 0.012 * (1 - k ** 3));
  };
  for (const [z, sign, flip] of [[NOSE, 1, true], [TAIL, -1, false]]) {
    paint.patch(8, 40, cap(z, sign), { flip });
    paint.patch(8, 8, valance(z, sign), { flip });
  }
  root.add(paint.build(materials.paint));

  const cabin = (a, b) => cabinSection(lerp(CABIN_REAR, CABIN_FRONT, a), b * 3);
  root.add(new PartMesh().patch(80, 48, cabin, { flip: true }).build(materials.cabin));
  root.add(new PartMesh().patch(80, 48, cabin, { offset: -0.016, flip: true }).build(materials.lining));

  const rubber = new PartMesh();
  const glass = new PartMesh();
  const passengerGlass = new PartMesh();
  const chrome = new PartMesh();
  const dark = new PartMesh();
  const arches = new PartMesh();
  const screenAt = ([from, to, half]) => (a, b) => {
    const q = (b * 2 - 1) * half;
    const p = cabinSection(lerp(from, to, a), 3 - Math.abs(q));
    p.x *= Math.sign(q) || 1;
    return p;
  };
  for (const [outer, middle, clear, flip] of [
    [[0.728, 0.262, 1.0], [0.716, 0.276, 0.985], WINDSCREEN, true],
    [[-1.092, -0.728, 0.98], [-1.080, -0.742, 0.965], REAR_SCREEN, false],
  ]) {
    chrome.ring(14, screenAt(outer), screenAt(middle), { mirror: false, offset: 0.006, flip: !flip });
    rubber.ring(14, screenAt(middle), screenAt(clear), { mirror: false, offset: 0.004, flip: !flip });
    glass.patch(14, 28, screenAt(clear), { mirror: false, offset: -0.004, flip });
  }
  for (const part of ['front', 'rear']) {
    const pane = (grow) => (a, b) => {
      const y = lerp(0.885 - grow, 1.262 + grow, b);
      const [z0, z1] = windowOutline(part, y);
      const z = lerp(z0 - grow, z1 + grow, a);
      return v3(cabinX(z, y), y, z);
    };
    chrome.ring(8, pane(0.025), pane(0.014), { offset: 0.005, flip: false });
    rubber.ring(8, pane(0.014), pane(0), { offset: 0.004, flip: false });
    const windsDown = part === 'front';
    glass.patch(10, 10, pane(0), { sides: windsDown ? [1] : [1, -1], offset: -0.004, flip: true });
    if (windsDown) passengerGlass.patch(10, 10, pane(0), { sides: [-1], offset: -0.004, flip: true });
  }

  chrome.patch(60, 2, (a, b) => {
    const z = lerp(-1.70, 1.70, a);
    const y = 0.668 + (b - 0.5) * 0.017;
    return v3(sideX(z, y), y, z);
  }, { offset: 0.006, flip: true });
  dark.patch(40, 2, (a, b) => {
    const z = lerp(WHEELS[2].z + ARCH_RADIUS + 0.015, WHEELS[0].z - ARCH_RADIUS - 0.015, a);
    const y = lerp(SILL, 0.285, b);
    return v3(sideX(z, y), y, z);
  }, { offset: 0.004, flip: true });
  for (const wheel of [WHEELS[0], WHEELS[2]]) {
    chrome.patch(30, 1, (a, b) => {
      const angle = lerp(0.02, Math.PI - 0.02, a);
      const r = ARCH_RADIUS + 0.004 + b * 0.014;
      const z = wheel.z - Math.cos(angle) * r;
      const y = ARCH_Y + Math.sin(angle) * r;
      return v3(sideX(z, y), y, z);
    }, { offset: 0.004, flip: true });
    arches.patch(24, 6, (a, b) => {
      const angle = a * Math.PI;
      const z = wheel.z - Math.cos(angle) * ARCH_RADIUS;
      const y = ARCH_Y + Math.sin(angle) * ARCH_RADIUS;
      return v3(lerp(sideX(z, y) - 0.002, 0.40, b), y, z);
    }, { flip: false });
    for (const s of [-1, 1]) arches.box(s * 0.40, 0.44, wheel.z, 0.02, 0.44, 0.74, 0.004);
  }
  arches.box(0, 0.27, 0.08, 1.30, 0.10, 3.06, 0.02);

  const bumper = (z, sign, height) => {
    const points = [[0.735, -0.30], [0.752, -0.10], [0.70, 0.045], [0.45, 0.075], [0, 0.085], [-0.45, 0.075], [-0.70, 0.045], [-0.752, -0.10], [-0.735, -0.30]].map(([x, d]) => v3(x, height, z + sign * d));
    chrome.tube(points, 0.047, 10, 1.25);
    for (const s of [-1, 1]) rubber.box(s * 0.36, height, z + sign * 0.128, 0.055, 0.125, 0.045, 0.015);
  };
  bumper(NOSE + 0.02, 1, 0.395);
  bumper(TAIL - 0.02, -1, REAR_BUMPER);

  dark.box(0, 0.618, NOSE + 0.020, 0.80, 0.190, 0.05, 0.012);
  for (let i = 0; i < 7; i++) chrome.box(0, 0.546 + i * 0.024, NOSE + 0.046, 0.80, 0.0065, 0.012, 0.003);
  for (const y of [0.522, 0.714]) chrome.box(0, y, NOSE + 0.046, 0.84, 0.014, 0.018, 0.005);
  chrome.box(0, 0.618, NOSE + 0.055, 0.075, 0.055, 0.012, 0.006);
  const ring = new THREE.TorusGeometry(0.091, 0.0145, 10, 36);
  const lens = new PartMesh();
  const tail = new PartMesh();
  const amber = new PartMesh();
  const reverse = new PartMesh();
  const mirror = new PartMesh();
  for (const s of [-1, 1]) {
    chrome.add(ring, new THREE.Matrix4().setPosition(s * 0.545, 0.618, NOSE + 0.040));
    chrome.add(new THREE.CylinderGeometry(0.098, 0.105, 0.06, 32, 1, true).rotateX(Math.PI / 2), new THREE.Matrix4().setPosition(s * 0.545, 0.618, NOSE + 0.012));
    lens.add(new THREE.SphereGeometry(0.095, 24, 12, 0, Math.PI * 2, 0, 1.15).rotateX(Math.PI / 2), new THREE.Matrix4().makeScale(1, 1, 0.42).setPosition(s * 0.545, 0.618, NOSE + 0.023));
    amber.box(s * 0.545, 0.478, NOSE + 0.032, 0.15, 0.042, 0.03, 0.010);
    tail.box(s * 0.602, 0.635, TAIL - 0.030, 0.125, 0.125, 0.030, 0.012);
    amber.box(s * 0.602, 0.735, TAIL - 0.028, 0.125, 0.055, 0.028, 0.010);
    reverse.box(s * 0.602, 0.545, TAIL - 0.028, 0.125, 0.040, 0.028, 0.010);
    chrome.box(s * 0.602, 0.64, TAIL - 0.016, 0.148, 0.262, 0.028, 0.012);
    chrome.box(s * 0.772, 0.755, 0.02, 0.020, 0.020, 0.135, 0.008);
    chrome.box(s * 0.760, 0.755, -0.70, 0.020, 0.020, 0.115, 0.008);
    chrome.tube([v3(s * 0.650, 0.868, 0.585), v3(s * 0.735, 0.915, 0.595), v3(s * 0.835, 0.945, 0.60)], 0.0085, 8);
    chrome.box(s * 0.865, 0.955, 0.605, 0.135, 0.082, 0.045, 0.022);
    mirror.box(s * 0.865, 0.955, 0.580, 0.115, 0.064, 0.006, 0.002);
    dark.tube([v3(s * 0.10 + 0.14, 0.892, 0.735), v3(s * 0.18 + 0.12, 0.985, 0.638), v3(s * 0.27 + 0.10, 1.065, 0.560)], 0.0045, 5);
    rubber.box(s * 0.655, 0.385, WHEELS[2].z - 0.372, 0.18, 0.06, 0.010, 0.004);
  }
  dark.box(0, PLATE_HEIGHT, TAIL - 0.026, 0.60, 0.135, 0.014, 0.004);
  chrome.box(0, PLATE_HEIGHT + 0.093, TAIL - 0.040, 0.16, 0.022, 0.034, 0.008);
  chrome.tube([v3(-0.42, 0.245, -1.45), v3(-0.42, 0.235, -1.70), v3(-0.42, 0.230, -1.86)], 0.021, 9);
  chrome.tube([v3(0.60, 0.88, 0.80), v3(0.61, 1.20, 0.66), v3(0.62, 1.62, 0.48)], 0.0035, 5);

  for (const [mesh, key] of [[rubber, 'rubber'], [glass, 'glass'], [mirror, 'mirror'], [chrome, 'chrome'], [dark, 'dark'], [arches, 'underside'], [amber, 'amber']]) root.add(mesh.build(materials[key]));
  for (const [mesh, key] of [[lens, 'lens'], [tail, 'tail'], [reverse, 'reverse']]) {
    const m = mesh.build(materials[key]);
    m.layers.set(1);
    root.add(m);
  }
  const passengerWindow = passengerGlass.build(materials.glass);
  root.add(passengerWindow);
  return passengerWindow;
}

function buildSnowAndRack(materials, root) {
  const snow = new PartMesh();
  const cover = (section, z0, z1, k, thickness, seed) => {
    snow.patch(46, 44, (a, b) => {
      const q = b * 2 - 1;
      const z = lerp(z0, z1, a);
      const p = section(z, 3 - Math.abs(q) * k);
      p.x *= Math.sign(q) || 1;
      const halfWidth = 0.6 * (1 - Math.abs(q));
      const length = Math.abs(z1 - z0);
      const inset = Math.min(a * length, (1 - a) * length, halfWidth);
      const wander = (valueNoise(p.x * 4 + seed, p.z * 4) - 0.35) * 0.08 + (valueNoise(p.x * 13 + seed, p.z * 13) - 0.5) * 0.012;
      const depth = clamp((inset - Math.max(0, wander)) / 0.075, 0, 1);
      const lumps = 0.8 + 0.4 * valueNoise(p.x * 6, p.z * 6 + seed);
      p.y += thickness * Math.sqrt(1 - (1 - depth) ** 2) * lumps - 0.012 * (1 - depth) - 0.002;
      return p;
    }, { mirror: false, minUp: 0.45 });
  };
  cover(cabinSection, -0.76, 0.28, 1.04, 0.062, 1);
  cover(bodySection, -1.77, -1.10, 1.03, 0.040, 5);
  cover(bodySection, 0.76, 1.02, 0.98, 0.020, 9);
  root.add(snow.build(materials.snow));

  const chrome = new PartMesh();
  const wood = new PartMesh();
  for (const z of [-0.60, -0.24, 0.12]) {
    chrome.tube([v3(-0.545, 1.29, z), v3(-0.540, 1.40, z), v3(-0.49, 1.447, z), v3(0, 1.452, z), v3(0.49, 1.447, z), v3(0.540, 1.40, z), v3(0.545, 1.29, z)], 0.011, 7);
  }
  for (const s of [-1, 1]) chrome.tube([v3(s * 0.50, 1.462, -0.72), v3(s * 0.50, 1.462, -0.24), v3(s * 0.50, 1.462, 0.24)], 0.011, 7);
  for (let i = 0; i < 7; i++) wood.box(-0.42 + i * 0.14, 1.470, -0.24, 0.075, 0.016, 0.98, 0.004);
  const crate = { x: 0, z: -0.24, w: 0.84, d: 0.80 };
  for (const h of [1.522, 1.597]) {
    for (const s of [-1, 1]) {
      wood.box(crate.x, h, crate.z + (s * crate.d) / 2, crate.w, 0.058, 0.014, 0.003);
      wood.box(crate.x + (s * crate.w) / 2, h, crate.z, 0.014, 0.058, crate.d, 0.003);
    }
  }
  root.add(chrome.build(materials.chrome), wood.build(materials.wood));

  const random = makeRandom(4);
  const parcels = [];
  const spots = [[-0.27, 0.24], [0.02, 0.25], [0.28, 0.22], [-0.26, -0.06], [0.03, -0.04], [0.29, -0.07], [-0.14, -0.29], [0.14, -0.29]];
  spots.forEach(([x, z], i) => {
    const w = random.range(0.21, 0.26);
    const h = random.range(0.13, 0.21);
    const d = random.range(0.19, 0.25);
    const parcel = new THREE.Group();
    const paper = new PartMesh().box(0, h / 2, 0, w, h, d, 0.008);
    const ribbon = new PartMesh().box(0, h / 2, 0, w + 0.006, h + 0.006, 0.022, 0.003).box(0, h / 2, 0, 0.022, h + 0.006, d + 0.006, 0.003);
    for (const s of [-1, 1]) ribbon.box(s * 0.028, h + 0.014, 0, 0.05, 0.016, 0.026, 0.007, [0, s * 0.5, s * 0.5]);
    parcel.add(paper.build(materials.paper), ribbon.build(materials.ribbon));
    parcel.position.set(x, 1.480, crate.z + z);
    parcel.rotation.y = random.range(-0.2, 0.2);
    root.add(parcel);
    parcels[i] = parcel;
  });
  return parcels;
}

function buildWheel(materials) {
  const group = new THREE.Group();
  const tyreProfile = [[0.175, -0.072], [0.215, -0.083], [0.262, -0.082], [0.284, -0.070], [0.292, -0.045], [0.292, 0.045], [0.284, 0.070], [0.262, 0.082], [0.215, 0.083], [0.175, 0.072]].map(([r, w]) => new THREE.Vector2(r, w));
  const tyre = new PartMesh().add(new THREE.LatheGeometry(tyreProfile, 44).rotateZ(-Math.PI / 2));
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    for (const s of [-1, 1]) tyre.add(new THREE.BoxGeometry(0.055, 0.010, 0.026), new THREE.Matrix4().makeRotationX(a + s * 0.04).multiply(new THREE.Matrix4().makeTranslation(s * 0.042, 0.293, 0)).multiply(new THREE.Matrix4().makeRotationY(s * 0.4)));
  }
  const packedTread = [[0.284, -0.058], [0.2945, -0.050], [0.2945, 0.050], [0.284, 0.058]].map(([r, w]) => new THREE.Vector2(r, w));
  const slush = new PartMesh().add(new THREE.LatheGeometry(packedTread, 44).rotateZ(-Math.PI / 2));
  group.add(tyre.build(materials.rubber), slush.build(materials.slush));
  const rimProfile = [[0.0, 0.040], [0.075, 0.040], [0.085, 0.022], [0.120, 0.018], [0.148, 0.045], [0.168, 0.062], [0.183, 0.066], [0.183, -0.05]].reverse().map(([r, w]) => new THREE.Vector2(r, w));
  const rim = new PartMesh().add(new THREE.LatheGeometry(rimProfile, 40).rotateZ(-Math.PI / 2));
  group.add(rim.build(materials.rim));
  const cap = new PartMesh().add(new THREE.SphereGeometry(0.078, 24, 10, 0, Math.PI * 2, 0, 1.2).rotateZ(-Math.PI / 2), new THREE.Matrix4().makeScale(0.42, 1, 1).setPosition(0.033, 0, 0));
  const holes = new PartMesh();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    holes.add(new THREE.CylinderGeometry(0.0125, 0.0125, 0.01, 10).rotateZ(Math.PI / 2), new THREE.Matrix4().setPosition(0.030, Math.cos(a) * 0.118, Math.sin(a) * 0.118));
  }
  group.add(cap.build(materials.chrome), holes.build(materials.dark));
  return group;
}

function buildInterior(materials, root) {
  const at = (x, y, z, sx = 1, sy = 1, sz = 1, tilt = [0, 0, 0]) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...tilt)).scale(v3(sx, sy, sz)).setPosition(x, y, z);
  const dark = new PartMesh();
  dark.box(0, 0.914, -0.19, 1.26, 0.02, 1.52, 0.004);
  dark.box(0, 0.935, 0.50, 1.18, 0.07, 0.20, 0.03);
  dark.add(new THREE.TorusGeometry(0.17, 0.012, 8, 36), at(0.32, 0.93, 0.31, 1, 1, 1, [-0.45, 0, 0]));
  dark.box(0, 1.235, 0.27, 0.19, 0.045, 0.02, 0.01);

  const seat = new PartMesh();
  for (const x of [0.32, -0.32]) {
    seat.box(x, 0.965, -0.21, 0.44, 0.19, 0.10, 0.045, [-0.2, 0, 0]);
  }
  seat.box(0, 0.94, -0.83, 1.10, 0.14, 0.12, 0.05, [-0.25, 0, 0]);

  root.add(dark.build(materials.dashboard), seat.build(materials.seat));
}

function numberPlate() {
  const plate = signTexture(['572 HRM'], { w: 512, h: 112, background: '#eceae2', ink: '#101010', border: false, font: '800 92px "Overpass", "DIN Alternate", Arial, sans-serif' });
  const ctx = plate.getContext('2d');
  ctx.fillStyle = '#1d3f94';
  ctx.fillRect(0, 0, 50, 112);
  ctx.fillStyle = '#ffd83a';
  for (let i = 0; i < 12; i++) ctx.fillRect(23 + Math.cos(i * Math.PI / 6) * 14, 34 + Math.sin(i * Math.PI / 6) * 14, 4, 4);
  ctx.fillStyle = '#fff';
  ctx.font = '700 20px Arial';
  ctx.fillText('EST', 25, 90);
  return plate;
}

export class CarModel {
  constructor(scene, environment, fontsReady) {
    this.materials = carMaterials();
    for (const key of ['paint', 'chrome', 'glass', 'rim', 'amber']) this.materials[key].envMap = environment;
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    this.passengerWindow = buildBody(this.materials, this.body);
    buildInterior(this.materials, this.body);
    this.occupants = new Occupants(this.materials.figure, this.body);
    this.parcels = buildSnowAndRack(this.materials, this.body);
    const texture = new THREE.CanvasTexture(numberPlate());
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    fontsReady.then(() => {
      texture.image = numberPlate();
      texture.needsUpdate = true;
    });
    const plateMaterial = villageMaterial({ map: texture, roughness: 0.5, emissive: 0xffe2b0, emissiveMap: texture, emissiveIntensity: 0.05 }, { isCar: true });
    this.plateMaterial = plateMaterial;
    const rearPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.50, 0.108), plateMaterial);
    rearPlate.position.set(0, PLATE_HEIGHT, TAIL - 0.0345);
    rearPlate.rotation.y = Math.PI;
    const frontPlate = new THREE.Mesh(rearPlate.geometry, plateMaterial);
    frontPlate.position.set(0, 0.405, NOSE + 0.165);
    this.body.add(rearPlate, frontPlate);

    const wheel = buildWheel(this.materials);
    this.wheels = WHEELS.map(({ x, z }) => {
      const steer = new THREE.Group();
      const spin = wheel.clone();
      const side = new THREE.Group();
      side.add(spin);
      if (x < 0) side.rotation.y = Math.PI;
      steer.add(side);
      steer.position.set(x, WHEEL_RADIUS, z);
      this.root.add(steer);
      return { steer, spin, side: Math.sign(x) };
    });
    scene.add(this.root);
  }

  setLamps({ low, high, brake, reversing }) {
    const level = low ? (high ? 60 : 42) : 0.12;
    this.materials.lens.uniforms.uLevel.value = level;
    this.materials.tail.uniforms.uLevel.value = brake ? 3.6 : low ? 1.4 : 0;
    this.materials.reverse.color.setScalar(reversing ? 6 : 0.10);
    this.plateMaterial.emissiveIntensity = low ? 0.30 : 0.01;
    shared.uHeadLevel.value.set(low ? 1 : 0, low && high ? 1 : 0);
    shared.uTailLight.value.setRGB(1, 0.028, 0.012).multiplyScalar(brake ? 2.8 : low ? 0.42 : 0);
    if (reversing) shared.uTailLight.value.add(REVERSING_LIGHT);
  }

  showParcels(count) {
    this.parcels.forEach((parcel, i) => { parcel.visible = i < count; });
  }

  pose(state, passenger) {
    const { root, body } = this;
    root.position.set(state.x, state.y, state.z);
    root.rotation.set(0, 0, 0);
    root.quaternion.copy(state.orientation);
    body.rotation.set(state.bodyPitch, 0, state.bodyRoll);
    body.position.y = state.bodyHeave;
    this.wheels.forEach((wheel, i) => {
      wheel.steer.position.y = WHEEL_RADIUS + state.suspension[i];
      wheel.steer.rotation.y = WHEELS[i].front ? state.steer : 0;
      wheel.spin.rotation.x = state.spin[i] * wheel.side;
    });
    this.passengerWindow.position.set(passenger.window * 0.045, -passenger.window * 0.39, 0);
    this.occupants.pose(state, passenger);
    root.updateMatrixWorld(true);
    shared.uCarInverse.value.copy(body.matrixWorld).invert();
    const m = body.matrixWorld;
    shared.uHeadPosition.value.set(0, 0.62, NOSE + 0.09).applyMatrix4(m);
    shared.uHeadForward.value.set(0, 0, 1).transformDirection(m);
    shared.uHeadUp.value.set(0, 1, 0).transformDirection(m);
    shared.uHeadRight.value.set(-1, 0, 0).transformDirection(m);
    shared.uTailPosition.value.set(0, 0.62, TAIL - 0.25).applyMatrix4(m);
    shared.uTailBackward.value.set(0, 0, -1).transformDirection(m);
  }
}
