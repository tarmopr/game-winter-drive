import * as THREE from 'three';
import { groundHeight } from './layout.js';
import { villageMaterial, shared, grainPars, MAX_GROUPS } from './lighting.js';
import * as surfaces from './textures.js';
import { keepOnce } from './keptOnce.js';

const CHUNK = 60;
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

const SNOW_WHITE = new THREE.Color(1, 1, 1);

export const TILE = { boardV: 1.6, boardH: 1.5, log: 1.5, sootyLog: 1.5, brick: 1.5, plaster: 3, stone: 2.2, eternit: 1.4, thatch: 2.4, chaff: 1.6, paint: 1.5, snow: 2, metal: 1, logEnds: 1.2, signs: 1, glow: 1, window: 1, ice: 1, varnish: 1.5, polish: 1, cloth: 1 };

function logEndSurface() {
  const size = 256;
  const noise = surfaces.tileFbm(size, 16, 3, 111);
  const circles = [];
  const cells = 7;
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) circles.push({ x: (i + 0.5 + (j % 2) * 0.5) / cells, y: (j + 0.5) / cells, r: (0.40 + 0.09 * Math.sin(i * 7.1 + j * 3.7)) / cells, tone: 0.8 + 0.2 * Math.sin(i * 3.3 + j * 5.1), split: Math.sin(i * 9 + j * 4) > 0.1, angle: i * 2.1 + j });
  return surfaces.surfaceFromFields(size, (u, v, i) => {
    let result = { c: [0.035, 0.03, 0.028], h: 0 };
    for (const c of circles) {
      const dx = u - c.x - Math.round(u - c.x);
      const dy = v - c.y - Math.round(v - c.y);
      const d = Math.hypot(dx, dy) / c.r;
      if (d > 1.02) continue;
      const cut = c.split && dx * Math.cos(c.angle) + dy * Math.sin(c.angle) > c.r * 0.35;
      if (cut) continue;
      const ring = 0.9 + 0.1 * Math.sin(d * 22);
      const bark = d > 0.88 ? 0.35 : 1;
      const tone = c.tone * ring * bark * (0.8 + noise[i] * 0.4);
      result = { c: [0.62 * tone, 0.47 * tone, 0.32 * tone], h: 1 - d * 0.2 };
    }
    return result;
  }, { strength: 2 });
}

const windowVertexPars = 'attribute vec4 room; attribute vec2 pane; varying vec4 vRoom; varying vec2 vPane; varying vec2 vWindowUv; varying vec3 vOut;';
const windowPars = /* glsl */ `
varying vec4 vRoom; varying vec2 vPane; varying vec2 vWindowUv; varying vec3 vOut;
float windowHash(float n) { return fract(sin(n * 91.345) * 47453.5453); }
vec3 roomColor(vec3 p, vec3 dir, vec3 tint, float seed) {
  vec3 lo = vec3(-1.9 + (windowHash(seed) - 0.5) * 1.2, 0.0, 0.0);
  vec3 hi = lo + vec3(3.8, 2.55, 3.4);
  vec3 inv = 1.0 / (dir + vec3(1e-5));
  vec3 far = max((lo - p) * inv, (hi - p) * inv);
  float t = min(min(far.x, far.y), far.z);
  vec3 hit = p + dir * t;
  vec3 lamp = vec3(lo.x + 1.9, 1.95, 1.7);
  vec3 toLamp = lamp - hit;
  float falloff = 1.0 / (0.55 + dot(toLamp, toLamp));
  vec3 surface;
  if (t == far.z) {
    float stripe = 0.93 + 0.07 * step(0.5, fract(hit.x * 5.0));
    surface = tint * stripe;
    vec2 pictureAt = abs(hit.xy - vec2(lo.x + 0.8 + windowHash(seed + 3.0) * 2.0, 1.55)) - vec2(0.30, 0.22);
    if (max(pictureAt.x, pictureAt.y) < 0.0) surface = mix(vec3(0.30, 0.24, 0.16), vec3(0.20, 0.30, 0.30), step(max(pictureAt.x, pictureAt.y), -0.04));
    if (hit.y < 0.95 && hit.x > lo.x + 2.2) surface = vec3(0.26, 0.15, 0.08);
  } else if (t == far.y) {
    surface = dir.y > 0.0 ? vec3(0.85, 0.82, 0.74) : vec3(0.35, 0.22, 0.12);
  } else {
    surface = tint * 0.82;
    if (hit.y < 1.9 && abs(hit.z - 2.2) < 0.45) surface = vec3(0.30, 0.18, 0.09);
  }
  vec3 color = surface * falloff * 1.75;
  vec3 closest = lamp - p;
  float along = dot(closest, dir);
  float miss = length(closest - dir * along);
  if (along > 0.0) color += vec3(1.0, 0.80, 0.50) * (smoothstep(0.17, 0.13, miss) * 2.6 + 0.10 / (0.3 + miss * miss * 9.0));
  return color;
}
vec3 shopColor(vec3 p, vec3 dir) {
  float forward = max(dir.z, 0.05);
  vec3 counter = p + dir * ((1.5 - p.z) / forward);
  if (counter.y < 0.98 && counter.x > 0.2) return mix(vec3(0.30, 0.17, 0.08), vec3(0.75, 0.62, 0.42), smoothstep(0.93, 0.95, counter.y)) * (0.55 + 0.45 * smoothstep(0.0, 1.0, counter.y));
  vec2 till = abs(counter.xy - vec2(0.75, 1.10)) - vec2(0.17, 0.12);
  if (max(till.x, till.y) < 0.0) return vec3(0.10, 0.11, 0.12);
  vec3 shelf = p + dir * ((2.9 - p.z) / forward);
  if (shelf.y > 2.45) return vec3(0.85, 0.82, 0.74) + vec3(0.9, 0.85, 0.7) * step(abs(fract(shelf.x * 0.45) - 0.5), 0.16);
  float row = floor(shelf.y / 0.40);
  float height = fract(shelf.y / 0.40);
  vec3 back = vec3(0.42, 0.36, 0.27);
  if (height < 0.07) return vec3(0.80, 0.74, 0.60);
  float width = mix(0.085, 0.19, windowHash(row * 3.1 + 7.0));
  float slot = floor(shelf.x / width);
  float kind = windowHash(floor(slot / 3.0) * 1.7 + row * 5.3);
  float tall = 0.42 + 0.45 * windowHash(floor(slot / 3.0) + row * 9.1);
  float within = abs(fract(shelf.x / width) - 0.5);
  if (height > tall + 0.07 || within > 0.42 || windowHash(slot * 2.3 + row * 1.9) < 0.10) return back * 0.6;
  vec3 packet = kind < 0.2 ? vec3(0.72, 0.13, 0.08) : kind < 0.38 ? vec3(0.86, 0.66, 0.18) : kind < 0.54 ? vec3(0.13, 0.30, 0.52) : kind < 0.70 ? vec3(0.18, 0.42, 0.20) : kind < 0.86 ? vec3(0.86, 0.82, 0.72) : vec3(0.48, 0.24, 0.10);
  float label = step(abs(height - 0.07 - tall * 0.5), tall * 0.16) * step(within, 0.30);
  return mix(packet, vec3(0.92, 0.88, 0.76), label * 0.7) * (0.75 + 0.35 * (1.0 - within * 2.0));
}
vec3 chapelGlass(vec2 at, float seed) {
  vec2 lattice = vec2(at.x + at.y * 0.6, at.x - at.y * 0.6) * 5.2;
  vec2 inside = abs(fract(lattice) - 0.5);
  float soft = length(fwidth(lattice)) * 0.5;
  float lead = smoothstep(0.47 - soft, 0.47 + soft * 0.5, max(inside.x, inside.y)) * clamp(0.35 / max(soft, 0.02), 0.0, 1.0);
  float pane = windowHash(dot(floor(lattice), vec2(1.0, 7.3)) + seed);
  vec3 glow = mix(vec3(1.0, 0.56, 0.22), vec3(1.0, 0.70, 0.36), pane) * (0.30 + 0.62 * exp(-at.y * 0.42)) * (0.82 + 0.30 * pane);
  return glow * (1.0 - 0.75 * lead);
}
float starShape(vec2 p, float r) {
  float a = atan(p.x, p.y);
  float sector = 6.2831853 / 7.0;
  a = abs(mod(a + sector * 0.5, sector) - sector * 0.5) / (sector * 0.5);
  return length(p) - r * mix(1.0, 0.45, a);
}
`;
const windowEmissive = /* glsl */ `
{
  float seed = vRoom.x;
  vec3 outN = normalize(vOut);
  vec3 across = normalize(cross(vec3(0.0, 1.0, 0.0), outN));
  vec3 ray = normalize(vWorldPoint - cameraPosition);
  vec3 dir = vec3(dot(ray, across), ray.y, -dot(ray, outN));
  vec2 inPane = (vWindowUv - 0.5) * vPane;
  vec3 p = vec3(inPane.x, 0.9 + vWindowUv.y * vPane.y, 0.02);
  float level = vRoom.y;
  vec3 tint = vColor.rgb;
  vec3 inside = vec3(0.0);
  if (level > 0.0) {
    if (vRoom.z > 4.5) inside = chapelGlass(vec2(inPane.x, vWindowUv.y * vPane.y), seed);
    else inside = (vRoom.z > 3.5 ? shopColor(p, dir) * 0.85 : roomColor(p, dir, tint, seed)) * vec3(1.0, 0.80, 0.56);
    vec3 behind = p + dir * (0.13 / max(dir.z, 0.05));
    vec2 q = vec2(behind.x / vPane.x + 0.5, (behind.y - 0.9) / vPane.y);
    float open = 0.20 + 0.10 * windowHash(seed + 1.7);
    float fold = sin(q.x * vPane.x * 46.0 + sin(q.y * 5.0) * 0.8);
    float gather = open * (1.0 - 0.35 * smoothstep(0.55, 0.15, q.y) * step(0.5, windowHash(seed + 4.4)));
    float drawn = step(0.86, windowHash(seed + 8.1));
    float cloth = max(smoothstep(gather + 0.015, gather, q.x) + smoothstep(1.0 - gather - 0.015, 1.0 - gather, q.x), drawn);
    float valance = smoothstep(0.80 + 0.025 * sin(q.x * vPane.x * 24.0), 0.83 + 0.025 * sin(q.x * vPane.x * 24.0), q.y);
    cloth = clamp(max(cloth, valance), 0.0, 1.0) * step(vRoom.z, 2.5);
    vec3 fabric = mix(vec3(0.95, 0.82, 0.60), vec3(0.88, 0.46, 0.27), step(0.62, windowHash(seed + 2.9)));
    inside = mix(inside, fabric * (0.40 + 0.09 * fold) * vec3(1.0, 0.80, 0.55), cloth * 0.86);
    vec3 sill = p + dir * (0.06 / max(dir.z, 0.05));
    vec2 s = vec2(sill.x, sill.y - 0.9);
    if (vRoom.z > 0.5 && vRoom.z < 1.5) {
      float width = min(vPane.x * 0.36, 0.34);
      float arch = max(abs(s.x) / width - 1.0, 0.0);
      float frame = smoothstep(0.018, 0.010, abs(s.y - 0.10 - 0.17 * (1.0 - abs(s.x) / width))) * step(arch, 0.0) + step(s.y, 0.045) * step(abs(s.x), width);
      inside = mix(inside, vec3(0.05, 0.03, 0.02), clamp(frame, 0.0, 1.0));
      for (int i = -3; i <= 3; i++) {
        float x = float(i) / 3.0 * width * 0.94;
        float y = 0.19 + 0.17 * (1.0 - abs(float(i)) / 3.0);
        vec2 d = s - vec2(x, y);
        inside = mix(inside, vec3(0.9, 0.85, 0.75) * 0.7, smoothstep(0.010, 0.006, abs(d.x)) * step(d.y, 0.0) * step(-0.075, d.y));
        inside += vec3(1.0, 0.72, 0.36) * (7.0 * smoothstep(0.019, 0.006, length(d * vec2(1.0, 0.6))) + 0.0022 / (dot(d, d) + 0.0016));
      }
    } else if (vRoom.z > 1.5 && vRoom.z < 2.5) {
      vec2 d = s - vec2(0.0, vPane.y * 0.56);
      float star = starShape(d, 0.27);
      float ribs = 0.62 + 0.38 * smoothstep(0.0, 0.9, abs(sin(atan(d.x, d.y) * 3.5)));
      inside = mix(inside, vec3(1.0, 0.24, 0.10) * 2.1 * ribs * (1.0 - length(d) * 1.6), smoothstep(0.006, -0.006, star));
      inside += vec3(1.0, 0.30, 0.12) * 0.016 / (0.02 + dot(d, d));
    }
    inside *= level;
    if (vRoom.w >= 0.0) inside *= mix(0.12, 1.0, uGroupLevel[int(vRoom.w)]);
  }
  vec2 border = min(vWindowUv, 1.0 - vWindowUv) * vPane;
  float frost = smoothstep(0.17, 0.0, min(border.x, border.y * 1.2) + 0.13 * texture2D(uNoise, vWorldPoint.xy * 1.7 + vWorldPoint.z).g - 0.04) * 0.55;
  totalEmissiveRadiance += inside * (1.0 - frost * 0.45);
  diffuseColor.rgb = mix(vec3(0.015), vec3(0.62, 0.68, 0.76), frost);
  roughnessFactor = mix(0.06, 0.7, frost);
}
`;

const retroFinish = /* glsl */ `
{
  vec3 beamDirection;
  vec3 lit = headIrradiance(vWorldPoint, beamDirection) * headVisibility(vWorldPoint);
  outgoingLight += diffuseColor.rgb * vec3(1.0, 0.92, 0.76) * 0.75 * (1.0 - exp(-lit.g * 70.0)) * step(0.0, dot(nonPerturbedNormal, geometryViewDir));
}
`;

// While driving, a pole in front of the lens or between it and the car is only a ghost of itself.
const ghostlyFinish = /* glsl */ `
if (uSightline.w > 0.5) {
  vec2 sight = uSightline.xz - cameraPosition.xz;
  vec2 at = vWorldPoint.xz - cameraPosition.xz;
  float along = clamp(dot(at, sight) / dot(sight, sight), 0.0, 0.8);
  float solid = mix(0.2, 1.0, smoothstep(0.7, 1.9, distance(at, sight * along)));
  if (solid < 1.0) diffuseColor.a = floor(solid * uCoverageSamples + screenGrain()) / uCoverageSamples;
  if (diffuseColor.a < 0.02) discard;
}
`;

function switchableGlow() {
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uGroupLevel = shared.uGroupLevel;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float glowGroup;\nuniform float uGroupLevel[${MAX_GROUPS}];`)
      .replace('#include <color_vertex>', '#include <color_vertex>\nif (glowGroup >= 0.0) vColor.rgb *= max(uGroupLevel[int(glowGroup + 0.5)], 0.01);');
  };
  return material;
}

export function makeMaterials(environment) {
  const board = (vertical) => surfaces.makeBoardSurface(vertical);
  const logs = surfaces.makeLogSurface();
  const plain = { map: null, normalMap: null };
  const textured = (surface, parameters = {}, options = {}) => villageMaterial({ ...surface, vertexColors: true, roughness: 0.88, ...parameters }, { snowCover: 1, wrap: 0.05, ...options });
  const snowGrain = /* glsl */ `
  {
    vec2 q = vWorldPoint.xz + vWorldPoint.y * vec2(0.83, -0.61);
    float a = texture2D(uNoise, q * 0.12).g;
    vec2 slope = vec2(texture2D(uNoise, (q + vec2(0.10, 0.0)) * 0.12).g - a, texture2D(uNoise, (q + vec2(0.0, 0.10)) * 0.12).g - a) * 0.9;
    float fine = texture2D(uNoise, q * 0.83).b;
    float closeUp = 1.0 - smoothstep(4.0, 14.0, length(vViewPosition));
    slope += vec2(texture2D(uNoise, (q + vec2(0.012, 0.0)) * 0.83).b - fine, texture2D(uNoise, (q + vec2(0.0, 0.012)) * 0.83).b - fine) * 0.35 * closeUp;
    vec3 n = normalize((vec4(normal, 0.0) * viewMatrix).xyz + vec3(-slope.x, 0.0, -slope.y));
    normal = normalize((viewMatrix * vec4(n, 0.0)).xyz);
  }`;
  // Snow painted warmer than white has a candle behind it.
  const candlelitSnow = 'totalEmissiveRadiance += vec3(3.4, 1.55, 0.42) * max(0.0, vColor.r - vColor.b);';
  return {
    boardV: textured(board(true)),
    boardH: textured(board(false)),
    log: textured(logs),
    sootyLog: textured(logs, {}, { snowCover: 0 }),
    brick: textured(surfaces.makeBrickSurface()),
    plaster: textured(surfaces.makePlasterSurface()),
    stone: textured(surfaces.makeStoneSurface(), { normalScale: new THREE.Vector2(0.6, 0.6) }, { snowCover: 0.75 }),
    eternit: textured(surfaces.makeEternitSurface()),
    thatch: textured(surfaces.makeThatchSurface(), { roughness: 1 }, { snowCover: 0.35 }),
    chaff: textured(surfaces.makeChaffSurface(), { roughness: 1 }, { snowCover: 0 }),
    paint: textured(plain, { roughness: 0.62 }),
    pole: textured(plain, { roughness: 0.62, alphaToCoverage: true }, { fragmentPars: grainPars, fragmentFinish: ghostlyFinish }),
    logEnds: textured(logEndSurface(), {}, { snowCover: 0.6 }),
    metal: textured(plain, { roughness: 0.42, metalness: 0.7, envMap: environment }),
    snow: textured(plain, { color: new THREE.Color(0.80, 0.838, 0.895), roughness: 0.85 }, { snowCover: 0, wrap: 0.25, fragmentSurface: snowGrain, fragmentEmissive: candlelitSnow }),
    ice: villageMaterial({ vertexColors: true, color: new THREE.Color(0.55, 0.66, 0.78), roughness: 0.12, envMap: environment }, { snowCover: 0, wrap: 0.6 }),
    glow: switchableGlow(),
    window: villageMaterial({ vertexColors: true, color: 0xffffff, roughness: 0.06, envMap: environment }, {
      snowCover: 0, vertexPars: windowVertexPars, vertexPosition: 'vRoom = room; vPane = pane; vWindowUv = uv; vOut = mat3(modelMatrix) * normal;', fragmentPars: windowPars, fragmentEmissive: windowEmissive,
    }),
  };
}

// A piece of everything, for the shaders to be tried on.
export function sampleOf(materials) {
  const kit = new Kit().setFrame(0, 0, 0, 0);
  const color = new THREE.Color();
  for (const material of Object.keys(materials).filter((name) => name !== 'window')) kit.triangle(material, v3(0, 0, 0), v3(1, 0, 0), v3(0, 1, 0), color);
  kit.pane(0, 0, 0, v3(0, 0, 1), 1, 1, { seed: 0, level: 0, type: 0, group: 0, tint: color });
  return kit.finish(new THREE.Group(), materials);
}

export function makeSignMaterial(canvas, reflective) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return villageMaterial({ map: texture, roughness: 0.5 }, { snowCover: 0, wrap: 0.05, fragmentFinish: reflective ? retroFinish : '' });
}

export class Kit {
  // With a name, its pieces can be left out where nobody sees them.
  constructor(name = '') {
    this.name = name;
    this.chunks = new Map();
    this.lightGroup = -1;
    this.piece = null;
    this.windowGroup = -1;
    this.frame = new THREE.Matrix4();
    this.rotation = new THREE.Matrix3();
  }

  setFrame(x, y, z, yaw) {
    this.frame.makeRotationY(yaw).setPosition(x, y, z);
    this.rotation.setFromMatrix4(this.frame);
    this.chunkKey = `${Math.floor(x / CHUNK)}:${Math.floor(z / CHUNK)}`;
    return this;
  }

  toWorld(x, y, z) {
    return v3(x, y, z).applyMatrix4(this.frame);
  }

  directionToWorld(x, y, z) {
    return v3(x, y, z).applyMatrix3(this.rotation);
  }

  // Notes down everything the callback builds, bit by bit, so that it can come apart later.
  asPiece(build) {
    const piece = { bits: [], isWhole: false, open: null };
    this.piece = piece;
    build();
    this.closeBit();
    this.piece = null;
    return piece.bits;
  }

  // Everything the callback builds stays together when the piece comes apart.
  asOneBit(build) {
    const { piece } = this;
    this.startBit();
    piece.isWhole = true;
    build();
    piece.isWhole = false;
    this.closeBit();
    return piece.bits.at(-1);
  }

  // Which corners the callback builds.
  rangesOf(build) {
    const before = new Map([...this.chunks.values()].map((bucket) => [bucket, bucket.index.length]));
    build();
    return [...this.chunks.values()].map((bucket) => ({ bucket, start: before.get(bucket) ?? 0, end: bucket.index.length })).filter(({ start, end }) => end > start);
  }

  startBit(isLeftStanding = false) {
    if (!this.piece || this.piece.isWhole) return;
    this.closeBit();
    this.piece.open = { startsAt: new Map(), isLeftStanding };
  }

  closeBit() {
    const { piece } = this;
    if (!piece?.open) return;
    const { startsAt, isLeftStanding } = piece.open;
    piece.open = null;
    if (isLeftStanding || !startsAt.size) return;
    for (const bucket of startsAt.keys()) bucket.comesApart = true;
    piece.bits.push([...startsAt].map(([bucket, start]) => ({ bucket, start, end: bucket.index.length })));
  }

  bucket(material) {
    const key = `${material}|${this.chunkKey}`;
    let bucket = this.chunks.get(key);
    if (!bucket) {
      bucket = { material, position: [], normal: [], uv: [], color: [], index: [], room: [], pane: [], glowGroup: [] };
      this.chunks.set(key, bucket);
    }
    const startsAt = this.piece?.open?.startsAt;
    if (startsAt && !startsAt.has(bucket)) startsAt.set(bucket, bucket.index.length);
    return bucket;
  }

  addVertex(bucket, p, n, uv, color) {
    const wp = p.clone().applyMatrix4(this.frame);
    const wn = n.clone().applyMatrix3(this.rotation).normalize();
    bucket.position.push(wp.x, wp.y, wp.z);
    bucket.normal.push(wn.x, wn.y, wn.z);
    bucket.uv.push(uv[0], uv[1]);
    bucket.color.push(color.r, color.g, color.b);
    if (bucket.material === 'glow') bucket.glowGroup.push(this.lightGroup);
    return bucket.position.length / 3 - 1;
  }

  quad(material, a, b, c, d, color, uvs) {
    const bucket = this.bucket(material);
    const n = v3().crossVectors(b.clone().sub(a), d.clone().sub(a)).normalize();
    const tile = TILE[material];
    const w = a.distanceTo(b) / tile;
    const h = a.distanceTo(d) / tile;
    const flat = Math.abs(n.y) > 0.7;
    const u0 = flat ? 0 : (Math.abs(n.z) > Math.abs(n.x) ? a.x : a.z) / tile;
    const v0 = flat ? 0 : a.y / tile;
    const uv = uvs ?? [[u0, v0], [u0 + w, v0], [u0 + w, v0 + h], [u0, v0 + h]];
    const i = [a, b, c, d].map((p, k) => this.addVertex(bucket, p, n, uv[k], color));
    bucket.index.push(i[0], i[1], i[2], i[0], i[2], i[3]);
    return bucket;
  }

  triangle(material, a, b, c, color) {
    const bucket = this.bucket(material);
    const n = v3().crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize();
    const tile = TILE[material];
    const along = (p) => (Math.abs(n.z) > Math.abs(n.x) ? p.x : p.z) / tile;
    const i = [a, b, c].map((p) => this.addVertex(bucket, p, n, [along(p), p.y / tile], color));
    bucket.index.push(...i);
  }

  box(material, cx, cy, cz, w, h, d, color, { tilt = null, skipBottom = true } = {}) {
    this.startBit();
    const corner = (i, j, k) => {
      const p = v3(i * w * 0.5, j * h * 0.5, k * d * 0.5);
      if (tilt) p.applyEuler(tilt);
      return p.add(v3(cx, cy, cz));
    };
    const face = (a, b, c, e) => this.quad(material, corner(...a), corner(...b), corner(...c), corner(...e), color);
    face([-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]);
    face([1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]);
    face([1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]);
    face([-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]);
    face([-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]);
    if (!skipBottom) face([-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]);
  }

  grid(material, nu, nv, point, color, { flip = false, uvScale = 1, tiles: [across, up] = [uvScale, uvScale] } = {}) {
    this.startBit();
    const bucket = this.bucket(material);
    const points = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) points.push(point(i / nu, j / nv));
    const at = (i, j) => points[Math.max(0, Math.min(nv, j)) * (nu + 1) + Math.max(0, Math.min(nu, i))];
    const base = bucket.position.length / 3;
    for (let j = 0; j <= nv; j++) {
      for (let i = 0; i <= nu; i++) {
        const around = (row) => at(i + 1, row).clone().sub(at(i - 1, row));
        const du = [j, j + 1, j - 1].map(around).find((d) => d.lengthSq() > 1e-10) ?? v3(1, 0, 0);
        const dv = at(i, j + 1).clone().sub(at(i, j - 1));
        const n = du.cross(dv).normalize();
        if (flip) n.negate();
        this.addVertex(bucket, at(i, j), n, [(i / nu) * across, (j / nv) * up], typeof color === 'function' ? color(at(i, j), n) : color);
      }
    }
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const a = base + j * (nu + 1) + i;
        const b = a + 1;
        const c = a + nu + 1;
        const d = c + 1;
        if (flip) bucket.index.push(a, c, b, b, c, d);
        else bucket.index.push(a, b, c, b, d, c);
      }
    }
  }

  cylinder(material, from, to, r0, r1, sides, color, { caps = true } = {}) {
    this.startBit();
    const axis = to.clone().sub(from);
    const length = axis.length();
    axis.normalize();
    const side = Math.abs(axis.y) > 0.9 ? v3(1, 0, 0) : v3(0, 1, 0).cross(axis).normalize();
    const u = v3().crossVectors(axis, side).normalize();
    const w = v3().crossVectors(u, axis).normalize();
    const bucket = this.bucket(material);
    const tile = TILE[material];
    const base = bucket.position.length / 3;
    for (let s = 0; s <= sides; s++) {
      const angle = (s / sides) * Math.PI * 2;
      const n = w.clone().multiplyScalar(Math.cos(angle)).addScaledVector(u, Math.sin(angle));
      this.addVertex(bucket, from.clone().addScaledVector(n, r0), n, [(s / sides) * 0.7, 0], color);
      this.addVertex(bucket, to.clone().addScaledVector(n, r1), n, [(s / sides) * 0.7, length / tile], color);
    }
    for (let s = 0; s < sides; s++) {
      const a = base + s * 2;
      bucket.index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    if (!caps) return;
    for (const [centre, radius, normal, order] of [[from, r0, axis.clone().negate(), 0], [to, r1, axis, 1]]) {
      if (radius < 0.004) continue;
      const hub = this.addVertex(bucket, centre, normal, [0.5, 0.5], color);
      const ring = [];
      for (let s = 0; s <= sides; s++) {
        const angle = (s / sides) * Math.PI * 2;
        ring.push(this.addVertex(bucket, centre.clone().addScaledVector(w, Math.cos(angle) * radius).addScaledVector(u, Math.sin(angle) * radius), normal, [0.5 + Math.cos(angle) * 0.4, 0.5 + Math.sin(angle) * 0.4], color));
      }
      for (let s = 0; s < sides; s++) bucket.index.push(hub, order ? ring[s] : ring[s + 1], order ? ring[s + 1] : ring[s]);
    }
  }

  blob(material, x, y, z, rx, ry, rz, color, segments = 10) {
    this.grid(material, segments, Math.max(4, segments >> 1), (u, v) => {
      const theta = u * Math.PI * 2;
      const phi = v * Math.PI;
      return v3(x + Math.sin(phi) * Math.cos(theta) * rx, y + Math.cos(phi) * ry, z + Math.sin(phi) * Math.sin(theta) * rz);
    }, color, { flip: false });
  }

  snowRidge(from, to, width, height) {
    const along = to.clone().sub(from);
    const length = along.length();
    const side = v3(-along.z, 0, along.x).normalize();
    this.grid('snow', Math.max(4, Math.round(length / 0.22)), 5, (u, v) => {
      const end = Math.min(1, Math.min(u, 1 - u) * length / 0.10 + 0.05);
      const lump = 0.72 + 0.5 * Math.abs(Math.sin(u * length * 2.9 + from.x * 5)) * Math.abs(Math.cos(u * length * 1.3 + from.z));
      const angle = v * Math.PI;
      return from.clone().addScaledVector(along, u).addScaledVector(side, Math.cos(angle) * width * 0.5 * end).add(v3(0, Math.sin(angle) * height * lump * Math.sqrt(end), 0));
    }, SNOW_WHITE);
  }

  // Follows the ground and runs out level with it.
  mound(x, z, radius, height) {
    this.startBit(true);
    const turn = x * 3.1 + z * 1.7;
    this.grid('snow', 16, 7, (u, v) => {
      const theta = u * Math.PI * 2;
      const lobed = radius * (1 + 0.16 * Math.sin(theta * 2 + turn) + 0.10 * Math.sin(theta * 3 + turn * 2));
      const across = x + Math.cos(theta) * lobed * v;
      const along = z + Math.sin(theta) * lobed * v;
      const under = this.toWorld(across, 0, along);
      return v3(across, groundHeight(under.x, under.z) - under.y + height * (1 - v * v) ** 2 - 0.012 * v, along);
    }, SNOW_WHITE);
  }

  pane(x, y, z, facing, width, height, { seed, level, type, group, tint }) {
    const bucket = this.bucket('window');
    const n = v3(facing.x, 0, facing.z);
    const across = v3(n.z, 0, -n.x);
    const corners = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
    const i = corners.map(([a, b]) => {
      const p = v3(x, y, z).addScaledVector(across, a * width).add(v3(0, b * height, 0));
      bucket.room.push(seed, level, type, group);
      bucket.pane.push(width, height);
      return this.addVertex(bucket, p, n, [a + 0.5, b + 0.5], tint);
    });
    bucket.index.push(i[0], i[1], i[2], i[0], i[2], i[3]);
  }

  // Whatever may still come apart reads its corners from the same numbers that are drawn.
  slimDown(bucket, geometry) {
    if (bucket.comesApart) for (const name of ['position', 'normal', 'uv', 'color']) bucket[name] = geometry.attributes[name].array;
    else if (this.name) keepOnce(geometry);
  }

  finish(scene, materials) {
    const group = new THREE.Group();
    for (const [key, bucket] of this.chunks) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(bucket.position, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(bucket.normal, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(bucket.uv, 2));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(bucket.color, 3));
      if (bucket.room.length) {
        geometry.setAttribute('room', new THREE.Float32BufferAttribute(bucket.room, 4));
        geometry.setAttribute('pane', new THREE.Float32BufferAttribute(bucket.pane, 2));
      }
      if (bucket.glowGroup.length) geometry.setAttribute('glowGroup', new THREE.Float32BufferAttribute(bucket.glowGroup, 1));
      geometry.setIndex(bucket.index);
      const mesh = new THREE.Mesh(geometry, materials[bucket.material]);
      bucket.mesh = mesh;
      mesh.matrixAutoUpdate = false;
      if (bucket.material === 'glow') mesh.layers.set(1);
      if (this.name) mesh.name = `${this.name} ${key}`;
      this.slimDown(bucket, geometry);
      group.add(mesh);
    }
    this.chunks.clear();
    scene.add(group);
    return group;
  }
}

